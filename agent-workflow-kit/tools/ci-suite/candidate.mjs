import { createHash } from 'node:crypto';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { FINGERPRINT_CACHED_DIFF_ARGV as FINGERPRINT_DIFFERENCE_ARGUMENTS } from '../core-evidence-tree.mjs';
import { ATTESTATION_BASE_VARIABLE, ATTESTATION_FINGERPRINT_VARIABLE } from '../coverage-check/index.mjs';
import { GIT_COMMAND } from '../git-process/index.mjs';
import { readPushTarget } from './preconditions.mjs';
import {
  BRANCH_REFERENCES, callProgram, describeCall, EMPTY_TEXT, ENDED, FAILED, isSuccess, isText, joinLines, LIMIT, LINE_FEED, listStreams, READ, readList,
  runBoundedChild,
} from './runs.mjs';

export const MADE = 'made';
export const PUSHED = 'pushed';
export const LEFT = 'left';

const DELETED = 'deleted';
const ABSENT = 'absent';
const COLUMN_SEPARATOR = '\t';
const FOLDER_PREFIX = 'agent-workflow-ci-suite-';
const PRIVATE_INDEX = 'index';
const MISSING_FILE = 'ENOENT';
const HASH_ALGORITHM = 'sha256';
const HASH_ENCODING = 'hex';
const CANDIDATE_MESSAGE = 'Candidate for a run of the whole suite';
const CANDIDATE_DATE = '946684800 +0000';
const CANDIDATE_DATES = Object.freeze({ GIT_AUTHOR_DATE: CANDIDATE_DATE, GIT_COMMITTER_DATE: CANDIDATE_DATE });
const BRANCH_FOLDER = 'aw-ci/';
const ONE_REFERENCE_OPTIONS = Object.freeze(['push', '--porcelain', '--no-follow-tags', '--recurse-submodules=no']);
const CREATION = Object.freeze({ flag: '*', word: 'created' });
const DELETION = Object.freeze({ flag: '-', word: 'deleted' });
const HIDDEN_PASSWORD = ':<redacted>';
const PASSWORD_SEPARATOR = ':';

const branchFields = Object.freeze([
  { field: 'ref', isHeld: ({ ref }) => isText(ref) },
  { field: 'object.sha', isHeld: ({ object }) => isText(object?.sha) },
]);

export const composeBranchName = (sha) => BRANCH_FOLDER + sha;

const captureFailure = async (action) => {
  try {
    return await action();
  } catch (error) {
    return { kind: FAILED, cause: error.message };
  }
};

const listLeftovers = (folder) => {
  try {
    rmSync(folder, { recursive: true, force: true });
    return [];
  } catch (error) {
    return [`the temporary folder ${folder} could not be removed: ${error.message}`];
  }
};

export const useTemporaryFolder = async (parentFolder, useFolder) => {
  const made = await captureFailure(() => ({ kind: MADE, folder: mkdtempSync(join(parentFolder, FOLDER_PREFIX)) }));
  if (made.kind === FAILED) return { ...made, notes: [] };
  const answer = await captureFailure(() => useFolder(made.folder));
  return { ...answer, notes: listLeftovers(made.folder) };
};

const readGitLine = async ({ argumentsList, options }, dependencies) => {
  const answer = await callProgram({ program: GIT_COMMAND, argumentsList, options }, dependencies);
  return answer.kind === ENDED ? { kind: READ, line: answer.outcome.stdout.replace(/\n$/, EMPTY_TEXT) } : answer;
};

// git write-tree writes its cache into the index it reads, so it reads a copy.
const commitIndex = async (indexFile, dependencies) => {
  const liveIndex = await readGitLine({ argumentsList: ['rev-parse', '--path-format=absolute', '--git-path', 'index'] }, dependencies);
  if (liveIndex.kind !== READ) return liveIndex;
  try {
    copyFileSync(liveIndex.line, indexFile);
  } catch (error) {
    if (error.code !== MISSING_FILE) throw error;
  }
  const tree = await readGitLine({ argumentsList: ['write-tree'], options: { extraEnv: { GIT_INDEX_FILE: indexFile } } }, dependencies);
  if (tree.kind !== READ) return tree;
  return readGitLine({
    argumentsList: ['commit-tree', tree.line, '-p', 'HEAD', '-m', CANDIDATE_MESSAGE], options: { extraEnv: CANDIDATE_DATES },
  }, dependencies);
};

const readDifference = async ({ sha, parent, indexFile }, dependencies) => {
  const top = await readGitLine({ argumentsList: ['rev-parse', '--show-toplevel'] }, dependencies);
  if (top.kind !== READ) return top;
  const options = { cwd: top.line, extraEnv: { GIT_INDEX_FILE: indexFile } };
  const filled = await callProgram({ program: GIT_COMMAND, argumentsList: ['read-tree', sha], options }, dependencies);
  if (filled.kind !== ENDED) return filled;
  return callProgram({
    program: GIT_COMMAND, argumentsList: [...FINGERPRINT_DIFFERENCE_ARGUMENTS, parent], options: { ...options, encoding: null },
  }, dependencies);
};

const judgeCandidate = async ({ sha, parent, fingerprint, indexFile }, dependencies) => {
  const parents = await readGitLine({ argumentsList: ['rev-parse', `${sha}^@`] }, dependencies);
  if (parents.kind !== READ) return parents;
  if (parents.line !== parent) {
    return { kind: FAILED, cause: `the parent of the candidate ${sha} is ${parents.line}, not ${parent}, the one of this final run (${ATTESTATION_BASE_VARIABLE})` };
  }
  const difference = await readDifference({ sha, parent, indexFile }, dependencies);
  if (difference.kind !== ENDED) return difference;
  const candidateFingerprint = createHash(HASH_ALGORITHM).update(difference.outcome.stdout).digest(HASH_ENCODING);
  if (candidateFingerprint === fingerprint) return { kind: MADE, sha };
  return {
    kind: FAILED,
    cause: `the fingerprint of the candidate ${sha} is ${candidateFingerprint}, not ${fingerprint}, the one of this final run (${ATTESTATION_FINGERPRINT_VARIABLE})`,
  };
};

const commitAndJudge = async ({ parent, fingerprint, indexFile }, dependencies) => {
  const commit = await commitIndex(indexFile, dependencies);
  return commit.kind === READ ? judgeCandidate({ sha: commit.line, parent, fingerprint, indexFile }, dependencies) : commit;
};

export const makeCandidate = async ({ parent, fingerprint }, dependencies) => {
  const { notes, ...answer } = await useTemporaryFolder(dependencies.temporaryDirectory, (folder) => (
    commitAndJudge({ parent, fingerprint, indexFile: join(folder, PRIVATE_INDEX) }, dependencies)
  ));
  if (notes.length === 0) return answer;
  return { kind: answer.kind === LIMIT ? LIMIT : FAILED, cause: joinLines([answer.cause ?? EMPTY_TEXT, ...notes]) };
};

// git repeats the user part of an address whole, with its password hidden, and by its name alone.
const listUserForms = (pushUser) => {
  const [userName] = pushUser.split(PASSWORD_SEPARATOR);
  return [pushUser, userName + HIDDEN_PASSWORD, userName].filter((form) => form !== EMPTY_TEXT);
};

const removeUsers = (text, pushUsers) => pushUsers.filter((pushUser) => pushUser !== undefined).flatMap(listUserForms)
  .reduce((cleanedText, form) => cleanedText.replaceAll(`${form}@`, EMPTY_TEXT), text);

const hasReferenceLine = (output, { flag, reference }) => output.split(LINE_FEED).some((line) => {
  const [lineFlag, references] = line.split(COLUMN_SEPARATOR);
  return lineFlag === flag && references === reference;
});

const composeEndedPush = ({ outcome }, pushUsers) => {
  const streams = outcome === undefined ? [] : listStreams(outcome.stdout, outcome.stderr);
  return streams.length === 0 ? { kind: LIMIT } : { kind: LIMIT, cause: removeUsers(streams.join(LINE_FEED), pushUsers) };
};

const publishReference = async ({ options, remote, reference, change, pushUsers }, dependencies) => {
  const argumentsList = [...ONE_REFERENCE_OPTIONS, ...options, remote, reference];
  const child = await runBoundedChild({ program: GIT_COMMAND, argumentsList }, dependencies);
  if (child.kind === LIMIT) return composeEndedPush(child, pushUsers);
  const { outcome } = child;
  if (isSuccess(outcome) && hasReferenceLine(outcome.stdout, { flag: change.flag, reference })) return child;
  const lines = [`${describeCall(child)}, with no answer that the branch was ${change.word}`, ...listStreams(outcome.stdout, outcome.stderr)];
  return { kind: FAILED, cause: removeUsers(lines.join(LINE_FEED), pushUsers) };
};

const readRemoteBranch = async ({ target, branch }, dependencies) => {
  const answer = await readList({ target, resource: `git/matching-refs/heads/${branch}`, fields: branchFields }, dependencies);
  if (answer.kind !== READ) return answer;
  const entries = answer.entries.filter(({ ref }) => ref === BRANCH_REFERENCES + branch);
  if (entries.length > 1) return { kind: FAILED, cause: `${answer.call} answered the branch ${branch} ${entries.length} times` };
  return { kind: READ, standingSha: entries[0]?.object.sha };
};

const deleteStandingBranch = async ({ target, sha, branch }, dependencies) => {
  const { owner, name, remote } = target;
  const push = await readPushTarget(remote, dependencies);
  if (push.kind !== READ) return push;
  if (push.target.owner !== owner || push.target.name !== name) {
    return { kind: FAILED, cause: `the push URL of the remote "${remote}" no longer names ${owner}/${name}` };
  }
  return publishReference({
    options: ['--no-verify', `--force-with-lease=${BRANCH_REFERENCES}${branch}:${sha}`], remote, reference: `:${BRANCH_REFERENCES}${branch}`,
    change: DELETION, pushUsers: [target.pushUser, push.target.pushUser],
  }, dependencies);
};

const clearBranch = async ({ target, sha }, dependencies) => {
  const branch = composeBranchName(sha);
  const { kind, cause, standingSha } = await readRemoteBranch({ target, branch }, dependencies);
  if (kind === FAILED || kind === LIMIT) return { kind, cause };
  if (standingSha === undefined) return { kind: ABSENT };
  if (standingSha !== sha) return { kind: FAILED, cause: `the branch ${branch} stands at ${standingSha}, not at the candidate, and is not touched` };
  const deletion = await deleteStandingBranch({ target, sha, branch }, dependencies);
  if (deletion.kind === FAILED) return { kind: FAILED, cause: `the branch ${branch} was not deleted: ${deletion.cause}` };
  return deletion.kind === LIMIT ? deletion : { kind: DELETED };
};

export const deleteCandidateBranch = async (candidate, dependencies) => {
  const answer = await clearBranch(candidate, dependencies);
  if (answer.kind === LIMIT) return { kind: LEFT, cause: `no time was left to delete the branch ${composeBranchName(candidate.sha)}` };
  return answer.kind === FAILED ? { kind: LEFT, cause: answer.cause } : answer;
};

export const pushCandidate = async ({ target, sha }, dependencies) => {
  const cleared = await clearBranch({ target, sha }, dependencies);
  if (cleared.kind === FAILED || cleared.kind === LIMIT) return cleared;
  const reference = BRANCH_REFERENCES + composeBranchName(sha);
  const push = await publishReference({
    options: [`--force-with-lease=${reference}:`], remote: target.remote, reference: `${sha}:${reference}`, change: CREATION, pushUsers: [target.pushUser],
  }, dependencies);
  return push.kind === ENDED ? { kind: PUSHED } : push;
};
