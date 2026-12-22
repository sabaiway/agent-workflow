import assert from 'node:assert/strict';
import { spawnSync as spawnProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { EVIDENCE_BASENAME } from '../../../agent-workflow-kit/tools/core-evidence-store-read.mjs';
import { main as runDispatchMain } from '../../../agent-workflow-kit/tools/dispatch.mjs';
import { DELEGATION_STORE_BASENAME, readDelegationStore } from '../../../agent-workflow-kit/tools/dispatch-store.mjs';
import { GIT_MAX_BUFFER as GIT_MAXIMUM_BUFFER } from '../../../agent-workflow-kit/tools/git-env.mjs';
import { SPACE, SUCCESS_EXIT, TEXT_ENCODING } from '../process-text/index.mjs';
import {
  GIT_COMMAND, GIT_DIRECTORY, GIT_IGNORE_FILE, copyRepositoryTemplate, gitIdentityOptions,
  initializeRepositoryWithIdentity, makeEnvironment, makeRepositoryTemplate, makeTemporaryDirectory,
} from '../repository-builders/index.mjs';

const REPOSITORY_DIRECTORY = 'repository';
const GIT_INFO_DIRECTORY = 'info';
const COMMIT_INSTANT = '2026-08-09T11:00:00.000Z';
const CLOCK_SEED = '2026-08-09T12:00:00.000Z';
const TICK_MILLISECONDS = 1000;
const NO_INIT_TEMPLATES = '';
const BUILD_ENVIRONMENT = Object.freeze({
  GIT_AUTHOR_DATE: COMMIT_INSTANT, GIT_COMMITTER_DATE: COMMIT_INSTANT, GIT_TEMPLATE_DIR: NO_INIT_TEMPLATES,
});
const COMMITTED_KIND = 'committed';
const UNBORN_KIND = 'unborn';
const IGNORING_KIND = 'ignoring';
const ERROR_OUTCOME = 'error';
const AT_MOST_ONE_RECORD = 1;
const seedMilliseconds = Date.parse(CLOCK_SEED);

const makeBuildGitRunner = (home) => (argumentsList) => {
  const gitArguments = [...gitIdentityOptions, ...argumentsList];
  const gitOutcome = spawnProcess(GIT_COMMAND, gitArguments, {
    cwd: home, env: makeEnvironment(home, BUILD_ENVIRONMENT), encoding: TEXT_ENCODING, maxBuffer: GIT_MAXIMUM_BUFFER,
  });
  const commandDescription = `${GIT_COMMAND} ${gitArguments.join(SPACE)} in ${home}`;
  assert.equal(gitOutcome.error, undefined, `could not start ${commandDescription}: ${gitOutcome.error?.message}`);
  assert.equal(gitOutcome.status, SUCCESS_EXIT, `${commandDescription} failed: ${gitOutcome.stderr}`);
  return gitOutcome.stdout;
};

const makeRepositoryLocation = (context) => {
  const home = makeTemporaryDirectory(context);
  return { root: join(home, REPOSITORY_DIRECTORY), runner: makeBuildGitRunner(home) };
};

const buildCommittedRepository = ({ root, runner }, files) => {
  makeRepositoryTemplate({ directory: root, runner, files });
  initializeRepositoryWithIdentity(runner, root);
};

const repositoryBuilders = Object.freeze({
  [COMMITTED_KIND]: (location, { files }) => buildCommittedRepository(location, files),
  [UNBORN_KIND]: ({ root, runner }) => initializeRepositoryWithIdentity(runner, root),
  [IGNORING_KIND]: (location, { files, ignoreText }) =>
    buildCommittedRepository(location, [...files, { relativePath: GIT_IGNORE_FILE, text: ignoreText }]),
});

const buildRepository = (location, shape) => {
  const buildShape = repositoryBuilders[shape.kind];
  assert.ok(buildShape, `no dispatch workspace shape of kind ${shape.kind}`);
  buildShape(location, shape);
  mkdirSync(join(location.root, GIT_DIRECTORY, GIT_INFO_DIRECTORY));
};

const makeClock = (startMilliseconds) => {
  const reading = { milliseconds: startMilliseconds };
  return {
    now: () => {
      reading.milliseconds += TICK_MILLISECONDS;
      return new Date(reading.milliseconds).toISOString();
    },
    readLastTick: () => reading.milliseconds,
  };
};

const makeWorkspaceRecord = (root, clock) => {
  const gitDirectory = join(root, GIT_DIRECTORY);
  const storePath = join(gitDirectory, DELEGATION_STORE_BASENAME);
  const evidencePath = join(gitDirectory, EVIDENCE_BASENAME);
  const environment = { AW_DELEGATION_STORE: storePath, AW_CORE_EVIDENCE: evidencePath };
  return { root, gitDirectory, storePath, evidencePath, environment, ...clock };
};

export const makeDispatchWorkspace = (context, shape) => {
  const location = makeRepositoryLocation(context);
  buildRepository(location, shape);
  return makeWorkspaceRecord(location.root, makeClock(seedMilliseconds));
};

export const makeDispatchTemplate = makeDispatchWorkspace;

export const copyDispatchWorkspace = (context, template) => {
  const { root, runner } = makeRepositoryLocation(context);
  copyRepositoryTemplate({ template: template.root, directory: root, runner });
  return makeWorkspaceRecord(root, makeClock(template.readLastTick()));
};

export const readLedgerRecords = ({ storePath }) => {
  const storeRead = readDelegationStore(storePath);
  if (storeRead.outcome === ERROR_OUTCOME) assert.fail(`cannot read the delegation store ${storePath}: ${storeRead.reason}`);
  return storeRead.records;
};

export const findLedgerRecord = (workspace, { kind, nonce }) => {
  const matches = readLedgerRecords(workspace).filter((record) => record.kind === kind && record.nonce === nonce);
  assert.ok(matches.length <= AT_MOST_ONE_RECORD, `${matches.length} ledger records of kind ${kind} and nonce ${nonce}`);
  const [match] = matches;
  return match;
};

export const runDispatchVerb = ({ root, environment, now }, argumentsList) =>
  runDispatchMain(argumentsList, { cwd: root, env: environment, now });
