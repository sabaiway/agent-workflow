import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { parseArgs } from 'node:util';
import { EMPTY_TEXT, LINE_FEED, SPACE, TEXT_ENCODING, TEXT_TYPE } from '../../../scripts/testing/process-text/index.mjs';
import {
  copyRepositoryTemplate, GIT_ADD_ARGUMENTS, GIT_COMMAND, GIT_CONFIGURATION_COMMAND, GIT_CONFIGURATION_OPTION, GIT_DIRECTORY, GIT_HEAD,
  GIT_QUIET_OPTION, GIT_REVISION_COMMAND, initializeRepository, makeCommittedRepository, makeEnvironment, makeTemporaryDirectory,
  runGit as runFixtureGit,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { computeTreeFingerprint } from '../core-evidence-tree.mjs';
import { ATTESTATION_BASE_VARIABLE, ATTESTATION_FINGERPRINT_VARIABLE } from '../coverage-check/index.mjs';
import { GIT_MAX_BUFFER as GIT_MAXIMUM_BUFFER } from '../git-env.mjs';

export const GREEN_EXIT = 0;
export const NO_ANSWER_EXIT = 1;
export const REFUSED_EXIT = 2;
export const OUTPUT_OPENING = '[ci-suite] ';
export const CLOCK_TICK = 1;
export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const CHILD_TIME_LIMIT = MINUTE;

const HOST = 'github.com';
const OWNER = 'example-owner';
const REPOSITORY_NAME = 'project.name';
const HTTPS_OPENING = 'https://';
export const REPOSITORY = `${OWNER}/${REPOSITORY_NAME}`;
export const githubTarget = Object.freeze({
  host: HOST, owner: OWNER, name: REPOSITORY_NAME, remote: 'origin', pushUser: undefined,
});
export const PLAIN_ADDRESS = `${HOST}/${REPOSITORY}.git`;
export const PUSH_URL = HTTPS_OPENING + PLAIN_ADDRESS;
export const PUSH_URL_KEY = 'remote.origin.pushurl';
export const FETCH_URL_KEY = 'remote.origin.url';
export const REMOVE_REMOTE = Object.freeze(['--remove-section', 'remote.origin']);
export const FETCH_URL = `${HTTPS_OPENING}${HOST}/${OWNER}/another-project.git`;
export const TOKEN = 'TOKEN';
export const PROJECT_BRANCH = 'topic';
export const CANDIDATE_BRANCH_PREFIX = 'aw-ci/';

export const WORKFLOW_FLAG = '--workflow';
export const ARTIFACT_FLAG = '--artifact';
export const LIMIT_FLAG = '--time-limit-minutes';
export const WORKFLOW = 'ci.yml';
export const WORKFLOW_FOLDER = '.github/workflows';
export const WORKFLOW_PATH = `${WORKFLOW_FOLDER}/${WORKFLOW}`;
export const ARTIFACT = 'suite-lcov';
export const COMMAND_ARGUMENTS = Object.freeze([WORKFLOW_FLAG, WORKFLOW, ARTIFACT_FLAG, ARTIFACT]);
export const CI_ROW_FLAGS = `${WORKFLOW_FLAG} ${WORKFLOW} ${ARTIFACT_FLAG} lcov`;
export const CI_ROW = Object.freeze({
  id: 'suite-in-ci', title: 'The suite in CI', cmd: `node "/other kit/tools/ci-suite/cli.mjs" ${CI_ROW_FLAGS}`, lcovProducer: true,
});

export const COVERAGE_VARIABLE = 'AW_LCOV_FILE';
export const LINK_FOLDER_VARIABLE = 'AW_GIT_DIR';
export const COVERAGE_FOLDER = 'coverage';
export const COVERAGE_FILE = 'suite.lcov';
export const ARTIFACT_FILE = 'lcov.info';
export const LCOV_TEXT = 'TN:\nSF:source.mjs\nDA:1,1\nend_of_record\n';
export const TRACKED_FILE = 'source.mjs';
export const LATER_TEXT = 'export const answer = 3;\n';

export const GITHUB_PAGE_SIZE = 100;
export const ONE_ENTRY_PAGE = 1;
export const RUN_LIST_FIELD = 'workflow_runs';
export const ARTIFACT_LIST_FIELD = 'artifacts';
export const API_ROOT = 'https://api.github.com/';
export const GH_COMMAND = 'gh';
export const GH_API_CALL = 'gh api';
export const CALL_KINDS = Object.freeze({
  GIT: 'git', PUSH: 'push', DELETION: 'deletion', RUN_LIST: 'run-list', RUN: 'run', ARTIFACT_LIST: 'artifact-list',
  BRANCH_LIST: 'branch-list', DOWNLOAD: 'download',
});
export const QUEUED = Object.freeze({ status: 'queued', conclusion: null });
export const GOING = Object.freeze({ status: 'in_progress', conclusion: null });
export const GREEN = Object.freeze({ status: 'completed', conclusion: 'success' });
export const FAILED_CONCLUSION = 'failure';
export const CANCELLED_CONCLUSION = 'cancelled';

export const REFUSED_CALL_EXIT = 1;
export const SERVER_REFUSAL_LINE = 'gh: Server Error (HTTP 502)';
export const NOT_FOUND_LINE = 'gh: Not Found (HTTP 404)';
export const GIT_FAILURE_EXIT = 128;
export const GIT_FAILURE_LINE = 'fatal: this call was made to fail';
export const GIT_FAILURE = Object.freeze({ status: GIT_FAILURE_EXIT, stderr: GIT_FAILURE_LINE + LINE_FEED });
export const ENDED_BY_DEADLINE = Object.freeze({ status: null, signal: 'SIGTERM', killedByDeadline: true });
export const ENDED_BY_SIGNAL = Object.freeze({ status: null, signal: 'SIGKILL' });
export const TEXT_ANSWER = Object.freeze({ stdout: '<html>' });
export const absentGh = Object.freeze({
  status: null, stdout: EMPTY_TEXT, error: Object.assign(new Error('spawn gh ENOENT'), { code: 'ENOENT' }),
});

export const LOCKED_ACCESS = 0o500;
export const OPEN_FOLDER_ACCESS = 0o700;

const SHA_LENGTH = 40;
const PROJECT_FILES = Object.freeze([
  Object.freeze({ relativePath: TRACKED_FILE, text: 'export const answer = 1;\n' }),
  Object.freeze({ relativePath: '.gitignore', text: 'docs/ai/autonomy.json\n' }),
]);
const STAGED_FILE = Object.freeze({ relativePath: TRACKED_FILE, text: 'export const answer = 2;\n' });
const CLOCK_START = 1_700_000_000_000;
const LONGEST_RUN = 24 * 60 * MINUTE;
const DEFAULT_LIMIT = 60 * MINUTE;
const WORD_BREAK = /\W+/;
const EXECUTABLE_ACCESS = 0o755;
const EXECUTABLE_OPTIONS = Object.freeze({ mode: EXECUTABLE_ACCESS });
const SHELL_HEADER = '#!/bin/sh';
const PRE_PUSH_HOOK = `${GIT_DIRECTORY}/hooks/pre-push`;
const publicationKinds = Object.freeze([CALL_KINDS.PUSH, CALL_KINDS.DELETION]);
const PUSH_WORD = 'push';
const DELETION_WORD = /^(?:--delete|-d|\+?:.+)$/;
const LOCAL_TRANSPORT_ONLY = Object.freeze({ GIT_ALLOW_PROTOCOL: 'file' });
const RAW_OUTPUT = 'buffer';
const API_PATH = /^\/repos\/([^/]+)\/([^/]+)\/(.+)$/;
const API_COMMAND = 'api';
const DOWNLOAD_COMMAND = 'run download';
const API_OPTIONS = Object.freeze({
  hostname: { type: 'string' }, paginate: { type: 'boolean', default: false }, slurp: { type: 'boolean', default: false },
});
const DOWNLOAD_OPTIONS = Object.freeze({
  repo: { type: 'string', short: 'R' }, name: { type: 'string', short: 'n' }, dir: { type: 'string', short: 'D' },
});
const apiRoutes = Object.freeze([
  { kind: CALL_KINDS.RUN_LIST, isList: true, pattern: /^actions\/runs$/ },
  { kind: CALL_KINDS.RUN, isList: false, pattern: /^actions\/runs\/(\d+)$/ },
  { kind: CALL_KINDS.ARTIFACT_LIST, isList: true, pattern: /^actions\/runs\/(\d+)\/artifacts$/ },
  { kind: CALL_KINDS.BRANCH_LIST, isList: true, pattern: /^git\/matching-refs\/heads\/(.+)$/ },
]);

export const composeOutcome = (changes) => ({
  status: 0, stdout: EMPTY_TEXT, stderr: EMPTY_TEXT, error: null, signal: null, killedByDeadline: false, ...changes,
});
export const composeJsonOutcome = (document) => composeOutcome({ stdout: JSON.stringify(document) });
export const composeRefusal = (text) => composeOutcome({ status: REFUSED_CALL_EXIT, stderr: text + LINE_FEED });

export const makeSha = (letter) => letter.repeat(SHA_LENGTH);
export const composeUserUrl = (user, url = PUSH_URL) => url.replace(HTTPS_OPENING, `${HTTPS_OPENING}${user}@`);
export const composeRunLink = (id) => `${HTTPS_OPENING}${HOST}/${REPOSITORY}/actions/runs/${id}`;
export const composeRunEntry = (changes) => ({
  event: 'push', head_branch: CANDIDATE_BRANCH_PREFIX + changes.head_sha, path: WORKFLOW_PATH, ...GREEN, html_url: composeRunLink(changes.id), ...changes,
});
export const composeAnsweredRun = (changes) => ({ ...GREEN, path: WORKFLOW_PATH, link: composeRunLink(changes.id), ...changes });
export const writeArtifactFile = (folder, text = LCOV_TEXT) => writeFixtureText(folder, { relativePath: ARTIFACT_FILE, text });
export const composeArtifactEntry = (changes) => ({
  name: ARTIFACT, expired: false, fill: (folder) => writeArtifactFile(folder), ...changes,
});

export const makeLoudRefusal = (context) => {
  const refusals = [];
  context.after(() => assert.deepEqual(refusals, []));
  return (message) => {
    refusals.push(message);
    throw new Error(message);
  };
};

export const makeClock = (refuse) => {
  const state = { elapsed: 0, stepAfterReading: 0, changes: [] };
  const pauses = [];
  const advance = (milliseconds) => {
    state.elapsed += milliseconds;
    if (state.elapsed > LONGEST_RUN) refuse('the injected clock ran past a day: the code waits without end');
    const dueChanges = state.changes.filter(({ elapsed }) => elapsed <= state.elapsed);
    state.changes = state.changes.filter(({ elapsed }) => elapsed > state.elapsed);
    for (const { change } of dueChanges) change();
  };
  const readClock = () => {
    const reading = CLOCK_START + state.elapsed;
    const step = state.stepAfterReading;
    state.stepAfterReading = 0;
    if (step > 0) advance(step);
    return reading;
  };
  return {
    pauses, advance, readClock,
    advanceAfterNextReading: (milliseconds) => { state.stepAfterReading = milliseconds; },
    readElapsed: () => state.elapsed,
    changeAt: (elapsed, change) => { state.changes.push({ elapsed, change }); },
    pause: async (milliseconds) => {
      if (!(milliseconds > 0)) refuse(`a pause of ${milliseconds} milliseconds was started`);
      pauses.push({ milliseconds, elapsed: state.elapsed });
      advance(milliseconds);
    },
  };
};

const makeRecorder = ({ clock, refuse }) => {
  const calls = [];
  const replacements = [];
  const startCall = (call, passThrough) => {
    const { argumentsList, options, bound } = call;
    if (options?.env === undefined) refuse(`no environment was handed to: ${argumentsList.join(SPACE)}`);
    if (!(bound > 0)) refuse(`the bound ${bound} was handed to: ${argumentsList.join(SPACE)}`);
    const recordedCall = { ...call, elapsed: clock.readElapsed() };
    calls.push(recordedCall);
    const position = replacements.findIndex(({ matches }) => matches(recordedCall));
    if (position === -1) return passThrough();
    const [{ answer }] = replacements.splice(position, 1);
    return answer(passThrough);
  };
  return { calls, startCall, replaceNextCall: (replacement) => { replacements.push(replacement); } };
};

const encodeOutput = (outcome, options) => {
  if (options.encoding !== null) return outcome;
  return { ...outcome, stdout: Buffer.from(outcome.stdout), stderr: Buffer.from(outcome.stderr) };
};

const readApiRequest = ({ operand, values }) => {
  const url = new URL(operand, API_ROOT);
  const [, owner, name, resource] = API_PATH.exec(url.pathname) ?? [];
  const route = apiRoutes.find(({ pattern }) => pattern.test(resource));
  if (route === undefined || values.paginate !== route.isList || values.slurp !== route.isList) return undefined;
  const [, subject] = route.pattern.exec(resource);
  return {
    kind: route.kind, repository: `${values.hostname}/${owner}/${name}`,
    subject: subject === undefined ? undefined : decodeURIComponent(subject), query: Object.fromEntries(url.searchParams),
  };
};

const readDownloadRequest = ({ operand, values }) => {
  if (values.name === undefined || values.dir === undefined || !isAbsolute(values.dir)) return undefined;
  return { kind: CALL_KINDS.DOWNLOAD, repository: values.repo, subject: operand, artifact: values.name, folder: values.dir };
};

const ghCommands = Object.freeze([
  { command: API_COMMAND, options: API_OPTIONS, readRequest: readApiRequest },
  { command: DOWNLOAD_COMMAND, options: DOWNLOAD_OPTIONS, readRequest: readDownloadRequest },
]);

const readGhRequest = (argumentsList) => {
  const ghCommand = ghCommands.find(({ command }) => argumentsList.join(SPACE).startsWith(command + SPACE));
  if (ghCommand === undefined) return undefined;
  const { positionals, values } = parseArgs({ args: argumentsList, options: ghCommand.options, allowPositionals: true });
  const commandWords = positionals.slice(0, -1).join(SPACE);
  return commandWords === ghCommand.command ? ghCommand.readRequest({ operand: positionals.at(-1), values }) : undefined;
};

const parseGhRequest = ({ argumentsList, repository, refuse }) => {
  const description = `gh ${argumentsList.join(SPACE)}`;
  try {
    const request = readGhRequest(argumentsList);
    if (request?.repository === repository) return request;
  } catch (error) {
    return refuse(`${description}: ${error.message}`);
  }
  return refuse(`the gh double knows no such call: ${description}`);
};

const composePages = ({ entries, field, pageSize }) => {
  const pageCount = Math.max(1, Math.ceil(entries.length / pageSize));
  return [...Array(pageCount).keys()].map((index) => ({
    total_count: entries.length, [field]: entries.slice(index * pageSize, (index + 1) * pageSize),
  }));
};

const listArtifacts = (server, { subject, query }) => {
  const entries = server.artifacts.filter(({ runId, name }) => String(runId) === subject && (query.name === undefined || name === query.name));
  return composeJsonOutcome(composePages({
    entries: entries.map(({ id, name, expired }) => ({ id, name, expired })), field: ARTIFACT_LIST_FIELD, pageSize: server.pageSize,
  }));
};

const readRun = (server, { subject }) => {
  const entry = server.runs.find(({ id }) => String(id) === subject);
  return entry === undefined ? composeRefusal(NOT_FOUND_LINE) : composeJsonOutcome(entry);
};

const listBranches = (server, { subject }) => composeJsonOutcome([server.readBranches()
  .filter(({ name }) => name.startsWith(subject))
  .map(({ name, sha }) => ({ ref: `refs/heads/${name}`, object: { type: 'commit', sha } }))]);

const downloadArtifact = (server, { subject, artifact, folder }) => {
  const entry = server.artifacts.find(({ runId, name, expired }) => String(runId) === subject && name === artifact && !expired);
  if (entry === undefined) return composeRefusal('no artifact matches any of the names or patterns provided');
  mkdirSync(folder, { recursive: true });
  entry.fill(folder);
  return composeOutcome({});
};

// The run list goes out unfiltered: a server that lists a run of another commit is what S2 asks about.
const ghAnswers = Object.freeze({
  [CALL_KINDS.RUN_LIST]: (server) => composeJsonOutcome(composePages({ entries: server.runs, field: RUN_LIST_FIELD, pageSize: server.pageSize })),
  [CALL_KINDS.RUN]: readRun,
  [CALL_KINDS.ARTIFACT_LIST]: listArtifacts,
  [CALL_KINDS.BRANCH_LIST]: listBranches,
  [CALL_KINDS.DOWNLOAD]: downloadArtifact,
});

const composeDependencies = ({ clock, seams, limitMilliseconds, writeOutput, writeError }) => ({
  dependencies: { ...seams, readTimeLeft: () => limitMilliseconds - clock.readElapsed(), pause: clock.pause },
  commandDependencies: { ...seams, readClock: clock.readClock, pause: clock.pause, writeOutput, writeError },
});

const makeLineCollector = (refuse) => {
  const lines = [];
  const writeLine = (line) => {
    if (typeof line !== TEXT_TYPE || line.includes(LINE_FEED)) refuse(`not one line: ${JSON.stringify(line)}`);
    lines.push(line);
  };
  return { lines, writeLine };
};

export const makeGitHubWorld = (context, { host = githubTarget.host, limitMilliseconds = DEFAULT_LIMIT, projectSeams } = {}) => {
  const refuse = makeLoudRefusal(context);
  const clock = makeClock(refuse);
  const { calls, startCall, replaceNextCall } = makeRecorder({ clock, refuse });
  const server = { runs: [], artifacts: [], pageSize: GITHUB_PAGE_SIZE, readBranches: () => [] };
  const target = { ...githubTarget, host };
  const repository = `${host}/${target.owner}/${target.name}`;
  const runGh = async (argumentsList, options) => {
    const request = parseGhRequest({ argumentsList, repository, refuse });
    const call = { kind: request.kind, request, argumentsList, options, bound: options?.deadlineMs };
    return encodeOutput(await startCall(call, () => ghAnswers[request.kind](server, request)), options);
  };
  const refuseGit = () => refuse('git was called where no repository stands');
  const seams = {
    directory: '/no-project', environment: Object.freeze({ HOME: '/no-home' }), temporaryDirectory: '/no-temporary-directory',
    runGit: refuseGit, spawnSynchronously: refuseGit,
    ...projectSeams?.(startCall), runGh,
  };
  const output = makeLineCollector(refuse);
  const errorOutput = makeLineCollector(refuse);
  return {
    clock, calls, replaceNextCall, server, target, outputLines: output.lines, errorLines: errorOutput.lines,
    ...composeDependencies({ clock, seams, limitMilliseconds, writeOutput: output.writeLine, writeError: errorOutput.writeLine }),
  };
};

const readGitKind = (argumentsList) => {
  if (!argumentsList.includes(PUSH_WORD)) return CALL_KINDS.GIT;
  return argumentsList.some((word) => DELETION_WORD.test(word)) ? CALL_KINDS.DELETION : CALL_KINDS.PUSH;
};

const runRealGit = ({ argumentsList, options, directory }) => {
  const child = spawnSync(GIT_COMMAND, argumentsList, {
    cwd: options.cwd ?? directory, env: { ...options.env, ...options.extraEnv, ...LOCAL_TRANSPORT_ONLY },
    encoding: options.encoding === null ? RAW_OUTPUT : TEXT_ENCODING, maxBuffer: GIT_MAXIMUM_BUFFER,
  });
  return composeOutcome({
    status: child.status, stdout: child.stdout ?? EMPTY_TEXT, stderr: child.stderr ?? EMPTY_TEXT, error: child.error ?? null, signal: child.signal,
  });
};

const makeGitSeams = ({ directory, environment, temporaryDirectory, remoteDirectory, pushUrl }) => (startCall) => {
  const remoteOptions = [GIT_CONFIGURATION_OPTION, `url.${remoteDirectory}.insteadOf=${pushUrl}`];
  const runGit = async (argumentsList, options) => {
    const kind = readGitKind(argumentsList);
    const realArguments = kind === CALL_KINDS.GIT ? argumentsList : [...remoteOptions, ...argumentsList];
    return encodeOutput(await startCall({ kind, argumentsList, options, bound: options?.deadlineMs },
      () => runRealGit({ argumentsList: realArguments, options, directory })), options);
  };
  const spawnSynchronously = (command, argumentsList, options) => startCall(
    { kind: CALL_KINDS.GIT, isSynchronous: true, argumentsList, options, bound: options?.timeout },
    () => spawnSync(command, argumentsList, { ...options, cwd: options.cwd ?? directory }),
  );
  return { directory, environment, temporaryDirectory, runGit, spawnSynchronously };
};

export const configure = ({ directory }, setting) => runFixtureGit(directory, [GIT_CONFIGURATION_COMMAND, ...setting]);

export const listObjects = (directory) => runFixtureGit(directory, ['cat-file', '--batch-all-objects', '--batch-check']);

export const readAttempt = (directory) => ({
  parent: runFixtureGit(directory, [GIT_REVISION_COMMAND, GIT_HEAD]).trim(),
  fingerprint: computeTreeFingerprint(directory, { env: makeEnvironment(directory) }),
});

export const makeProjectTemplate = (context) => {
  const template = makeCommittedRepository(context, PROJECT_FILES);
  runFixtureGit(template, ['branch', '-M', PROJECT_BRANCH]);
  configure({ directory: template }, [FETCH_URL_KEY, FETCH_URL]);
  writeFixtureText(template, STAGED_FILE);
  runFixtureGit(template, GIT_ADD_ARGUMENTS);
  return template;
};

const listRemoteBranches = (remoteDirectory) => runFixtureGit(remoteDirectory, ['for-each-ref', '--format=%(refname:lstrip=2) %(objectname)', 'refs/heads/'])
  .split(LINE_FEED).filter((line) => line !== EMPTY_TEXT)
  .map((line) => line.split(SPACE))
  .map(([name, sha]) => ({ name, sha }));

const makeDirectory = (parent, name) => {
  const directory = join(parent, name);
  mkdirSync(directory);
  return directory;
};

export const makeWorld = (context, { template, pushUrl = PUSH_URL, limitMilliseconds }) => {
  const root = makeTemporaryDirectory(context);
  const directory = copyRepositoryTemplate({
    template, directory: join(root, 'project'), runner: (argumentsList) => runFixtureGit(root, argumentsList),
  });
  configure({ directory }, [PUSH_URL_KEY, pushUrl]);
  const remoteDirectory = initializeRepository(makeDirectory(root, 'remote.git'), [GIT_QUIET_OPTION, '--bare']);
  const gitDirectory = makeDirectory(root, 'link-folder');
  const coveragePath = join(makeDirectory(root, COVERAGE_FOLDER), COVERAGE_FILE);
  const temporaryDirectory = makeDirectory(root, 'candidate-indexes');
  const attempt = readAttempt(directory);
  const environment = makeEnvironment(root, {
    [COVERAGE_VARIABLE]: coveragePath, [LINK_FOLDER_VARIABLE]: gitDirectory,
    [ATTESTATION_BASE_VARIABLE]: attempt.parent, [ATTESTATION_FINGERPRINT_VARIABLE]: attempt.fingerprint,
  });
  const world = makeGitHubWorld(context, {
    limitMilliseconds, projectSeams: makeGitSeams({ directory, environment, temporaryDirectory, remoteDirectory, pushUrl }),
  });
  const readRemoteBranches = () => listRemoteBranches(remoteDirectory);
  world.server.readBranches = readRemoteBranches;
  return { ...world, ...attempt, directory, remoteDirectory, gitDirectory, coveragePath, readRemoteBranches };
};

export const setRemoteBranch = ({ directory, remoteDirectory }, { name, sha }) => runFixtureGit(directory, [
  PUSH_WORD, '--quiet', '--no-verify', remoteDirectory, `+${sha}:refs/heads/${name}`,
]);

export const writeProgram = (path, scriptLines) => {
  writeFileSync(path, [SHELL_HEADER, ...scriptLines, EMPTY_TEXT].join(LINE_FEED), EXECUTABLE_OPTIONS);
};

export const plantPrePushHook = ({ directory }, text) => {
  writeFixtureText(directory, { relativePath: PRE_PUSH_HOOK, text });
  chmodSync(join(directory, PRE_PUSH_HOOK), EXECUTABLE_ACCESS);
};

export const answerNextCall = (world, { kind, answer }) => world.replaceNextCall({ matches: (call) => call.kind === kind, answer });

export const runCommandIn = async (world, argumentsList = COMMAND_ARGUMENTS) => {
  const { runCiSuite } = await import('./ci-suite.mjs');
  return runCiSuite(argumentsList, world.commandDependencies);
};

export const listPublicationCalls = ({ calls }) => calls.filter(({ kind }) => publicationKinds.includes(kind));
export const listPublications = (world) => listPublicationCalls(world).map(({ kind }) => kind);
export const listServerKinds = ({ calls }) => calls.map(({ kind }) => kind).filter((kind) => kind !== CALL_KINDS.GIT);
export const readCoverage = ({ coveragePath }) => (existsSync(coveragePath) ? readFileSync(coveragePath, TEXT_ENCODING) : undefined);
export const readWords = (text) => text.split(WORD_BREAK);
export const assertHoldsTexts = (text, expectedTexts) => {
  assert.deepEqual(expectedTexts.filter((expectedText) => !text.includes(expectedText)), [], text);
};
