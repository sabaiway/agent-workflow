import { AUTONOMY_REL, loadAutonomy, REDLINES_SECTION } from '../autonomy-config.mjs';
import { decideIndexLag } from '../commit-guard.mjs';
import { computeWorkingState, readHeadCommit } from '../core-evidence-tree.mjs';
import { ATTESTATION_BASE_VARIABLE, ATTESTATION_FINGERPRINT_VARIABLE } from '../coverage-check/index.mjs';
import { GIT_MAX_BUFFER } from '../git-env.mjs';
import { FORCE_SIGNAL, GIT_COMMAND } from '../git-process/index.mjs';
import {
  BRANCH_REFERENCES, callProgram, describeFailedCall, EMPTY_TEXT, ENDED, FAILED, isSuccess, LIMIT, LINE_FEED, NONE, READ, REFUSED, runBoundedChild,
} from './runs.mjs';

export const PROVEN = 'proven';

const COVERAGE_VARIABLE = 'AW_LCOV_FILE';
const LINK_FOLDER_VARIABLE = 'AW_GIT_DIR';
const COMMIT_STATE = 'commit';
const UNBORN_STATE = 'unborn';
const NEGATIVE_EXIT = 1;
const DENIED = 'deny';
const USED_REDLINES = Object.freeze(['push', 'network', 'credentials']);
const DEFAULT_REMOTE = 'origin';
const GITHUB_HOST = 'github.com';
const USER_IN_ADDRESS = /:\/\/[^/\s]*@/g;
const ADDRESS_OPENING = '://';
const GITHUB_ADDRESS = /^(?:https:\/\/(?:(?<pushUser>[^/]+)@)?github\.com\/|ssh:\/\/(?:[^/@]+@)?github\.com\/|(?:[^/@:]+@)?github\.com:)(?<owner>[\w-]+)\/(?!\.{0,2}(?:\.git)?$)(?<name>[\w.-]+?)(?:\.git)?$/;

const refuse = (lines) => ({ kind: REFUSED, lines });
const splitLines = (text) => text.split(LINE_FEED).filter((line) => line !== EMPTY_TEXT);
const removeAddressUsers = (text) => text.replace(USER_IN_ADDRESS, ADDRESS_OPENING);

export const omitLinkFolder = (environment) => Object.fromEntries(Object.entries(environment).filter(([variable]) => variable !== LINK_FOLDER_VARIABLE));

const readAddress = (url) => GITHUB_ADDRESS.exec(url)?.groups ?? {};

export const parseGitHubRepository = (url) => {
  const { owner, name } = readAddress(url);
  return owner === undefined ? undefined : { owner, name };
};

const refuseUnsetVariables = (environment, variables) => {
  const unsetVariables = variables.filter((variable) => !environment[variable]);
  if (unsetVariables.length === 0) return undefined;
  return unsetVariables.map((variable) => `${variable} is not set or is empty: this command answers only as the recognised row of run-gates --final`);
};

// The readers hand their runner four arguments in a row, and they take a throw for a failed call.
const makeSynchronousGit = ({ spawnSynchronously, readTimeLeft }) => (...[argumentsList, cwd, input, env]) => {
  const timeout = readTimeLeft();
  if (timeout <= 0) throw new Error('no time was left to start it');
  return spawnSynchronously(GIT_COMMAND, argumentsList, { cwd, input, env, timeout, killSignal: FORCE_SIGNAL, maxBuffer: GIT_MAX_BUFFER, windowsHide: true });
};

const refuseUnreadableHead = ({ state, cause }) => {
  if (state === COMMIT_STATE) return undefined;
  return [state === UNBORN_STATE ? 'HEAD names no commit yet: a candidate needs one as its parent' : `HEAD could not be read: ${cause}`];
};

const refuseDeniedRedlines = (directory) => {
  try {
    const { config } = loadAutonomy(directory);
    const deniedRedlines = USED_REDLINES.filter((redline) => config?.[REDLINES_SECTION]?.[redline] === DENIED);
    if (deniedRedlines.length === 0) return undefined;
    return deniedRedlines.map((redline) => `${AUTONOMY_REL} sets ${REDLINES_SECTION}.${redline} to ${DENIED}, and this command needs it`);
  } catch (error) {
    return splitLines(error.message);
  }
};

const refuseCall = (fact, { kind, cause }) => refuse(kind === LIMIT ? [`${fact} was not read: no time was left`] : splitLines(`${fact} could not be read: ${cause}`));

// git answers with exit 1 that a thing asked for is not set; every other exit but 0 is a failed call.
const readGitAnswer = async (argumentsList, dependencies) => {
  const child = await runBoundedChild({ program: GIT_COMMAND, argumentsList }, dependencies);
  if (child.kind === LIMIT) return child;
  if (isSuccess(child.outcome)) return { kind: READ, text: child.outcome.stdout.trimEnd() };
  return child.outcome.status === NEGATIVE_EXIT ? { kind: NONE } : { kind: FAILED, cause: describeFailedCall(child) };
};

const readBranchName = async (dependencies) => {
  const answer = await readGitAnswer(['symbolic-ref', '--quiet', 'HEAD'], dependencies);
  if (answer.kind === READ && answer.text.startsWith(BRANCH_REFERENCES)) return { kind: READ, text: answer.text.slice(BRANCH_REFERENCES.length) };
  if (answer.kind === READ || answer.kind === NONE) return refuse(['HEAD is detached: it stands on no branch, so no push remote belongs to it']);
  return refuseCall('the branch of HEAD', answer);
};

const readRemoteName = async (branch, dependencies) => {
  for (const key of [`branch.${branch}.pushRemote`, 'remote.pushDefault', `branch.${branch}.remote`]) {
    const answer = await readGitAnswer(['config', '--get', key], dependencies);
    if (answer.kind === READ) return answer;
    if (answer.kind !== NONE) return refuseCall(`the push remote, set by ${key},`, answer);
  }
  return { kind: READ, text: DEFAULT_REMOTE };
};

export const readPushTarget = async (remote, dependencies) => {
  const answer = await callProgram({ program: GIT_COMMAND, argumentsList: ['remote', 'get-url', '--push', '--all', remote] }, dependencies);
  if (answer.kind === LIMIT) return answer;
  const subject = `the push URL of the remote "${remote}"`;
  // git takes an address in the place of a remote's name, and repeats it in its refusal.
  if (answer.kind !== ENDED) return { kind: FAILED, cause: removeAddressUsers(`${subject} could not be read: ${answer.cause}`) };
  const urls = answer.outcome.stdout.replace(/\r?\n$/, EMPTY_TEXT).split(LINE_FEED);
  if (urls.length !== 1) return { kind: FAILED, cause: `the remote "${remote}" has ${urls.length} push URLs, and this command pushes to one push URL alone` };
  const { owner, name, pushUser } = readAddress(urls[0]);
  if (owner === undefined) return { kind: FAILED, cause: `${subject} names no owner and repository on ${GITHUB_HOST}` };
  return { kind: READ, target: { host: GITHUB_HOST, owner, name, remote, pushUser } };
};

const provePushTarget = async (branch, dependencies) => {
  const remote = await readRemoteName(branch, dependencies);
  if (remote.kind !== READ) return remote;
  const push = await readPushTarget(remote.text, dependencies);
  if (push.kind === FAILED) return refuse(splitLines(push.cause));
  return push.kind === LIMIT ? refuseCall('the push URL', push) : push;
};

export const provePreconditions = async (dependencies) => {
  const { directory, environment } = dependencies;
  const childDependencies = { ...dependencies, environment: omitLinkFolder(environment) };
  const readers = { runGit: makeSynchronousGit(dependencies), env: childDependencies.environment };
  const treeLines = refuseUnsetVariables(environment, [COVERAGE_VARIABLE, LINK_FOLDER_VARIABLE])
    ?? decideIndexLag(computeWorkingState(directory, readers))?.lines
    ?? refuseUnreadableHead(readHeadCommit(directory, readers));
  if (treeLines !== undefined) return refuse(treeLines);
  const branch = await readBranchName(childDependencies);
  if (branch.kind !== READ) return branch;
  const policyLines = refuseUnsetVariables(environment, [ATTESTATION_FINGERPRINT_VARIABLE, ATTESTATION_BASE_VARIABLE]) ?? refuseDeniedRedlines(directory);
  if (policyLines !== undefined) return refuse(policyLines);
  const push = await provePushTarget(branch.text, childDependencies);
  if (push.kind !== READ) return push;
  return {
    kind: PROVEN, target: push.target, parent: environment[ATTESTATION_BASE_VARIABLE], fingerprint: environment[ATTESTATION_FINGERPRINT_VARIABLE],
    gitDirectory: environment[LINK_FOLDER_VARIABLE], coveragePath: environment[COVERAGE_VARIABLE],
  };
};
