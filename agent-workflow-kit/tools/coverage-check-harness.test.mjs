import assert from 'node:assert/strict';
import filesystem, { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { makeFixtureRepo } from '../../scripts/testing/fixture-repo.mjs';
import { writeFixtureText } from '../references/scripts/test-support/index.mjs';
import { GIT_MAX_BUFFER, hermeticGitEnv, withGitPath } from './git-env.mjs';

const FIXTURE_PREFIX = 'coverage-check-';
export const GIT_COMMAND = 'git';
export const GIT_DIRECTORY = '.git';
export const GIT_DIRECTORY_VARIABLE = 'GIT_DIR';
export const LCOV_VARIABLE = 'AW_LCOV_FILE';
const TEXT_ENCODING = 'utf8';
const GIT_SUCCESS_EXIT = 0;
export const QUIET_INIT_ARGUMENTS = ['-q'];

export const makeTemporaryDirectory = (context) => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), FIXTURE_PREFIX)));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
};

export const OPEN_ACCESS = 'open';
export const DENIED_ACCESS = 'denied';
export const NO_PERMISSIONS = 0o000;
const ROOT_USER = 0;
const ROOT_READS = 'root can read a mode-000 file';

export const skipWhereRootReads = (context, row) => {
  if (row.access !== DENIED_ACCESS || process.getuid?.() !== ROOT_USER) return false;
  context.skip(ROOT_READS);
  return true;
};

export const makeCodedError = (message, code) => Object.assign(new Error(message), { code });

export const makeEnvironment = (root, extraEnvironment = {}) => ({
  ...withGitPath(hermeticGitEnv({}, root)),
  ...extraEnvironment,
});

export const runGit = (root, argumentsList) => {
  const gitOutcome = spawnSync(GIT_COMMAND, argumentsList, {
    cwd: root, env: makeEnvironment(root), encoding: TEXT_ENCODING, maxBuffer: GIT_MAX_BUFFER,
  });
  assert.ifError(gitOutcome.error);
  assert.equal(gitOutcome.status, GIT_SUCCESS_EXIT, gitOutcome.stderr);
  return gitOutcome.stdout;
};

export const initializeRepository = (root, initializationArguments = QUIET_INIT_ARGUMENTS) =>
  makeFixtureRepo((argumentsList) => runGit(root, argumentsList), root, initializationArguments);

export const PAIRS_PATH = 'docs/ai/coverage-mirrors.json';
export const CANON_FOLDER = 'canon';
export const MIRROR_FOLDER = 'mirror';
export const TREE_PAIR = { canon: `${CANON_FOLDER}/`, mirror: `${MIRROR_FOLDER}/` };
export const CANON_FILE = `${CANON_FOLDER}/source.mjs`;
export const MIRROR_FILE = `${MIRROR_FOLDER}/source.mjs`;
export const PAIRS_SCHEMA = 1;
export const MALFORMED_PAIRS_TEXT = '{';
export const SOURCE = 'export const a = 1;\nexport const b = 2;\nexport const c = 3;\n';
export const SOURCE_LINES = [1, 2, 3];
const COVERED_HIT = 1;
const UNCOVERED_HIT = 0;
const LCOV_SOURCE_TAG = 'SF:';
const LCOV_LINE_TAG = 'DA:';
const LCOV_FIELD_SEPARATOR = ',';
const LCOV_RECORD_END = 'end_of_record';
export const LINE_FEED = '\n';
export const GIT_CONFIGURATION_COMMAND = 'config';
export const GIT_USER_SETTINGS = [['user.name', 'coder-tool'], ['user.email', 'coder-tools@proton.me']];
export const GIT_ADD_ARGUMENTS = ['add', '--all'];
export const GIT_COMMIT_ARGUMENTS = ['commit', '-qm', 'base'];

export const composePairsText = ({ pairs = [TREE_PAIR], schema = PAIRS_SCHEMA, ...extra } = {}) =>
  JSON.stringify({ schema, pairs, ...extra });

export const writePairs = (root, text = composePairsText()) => writeFixtureText(root, { relativePath: PAIRS_PATH, text });

export const composeLcov = (root, { path, covered }) => {
  const lineRecords = SOURCE_LINES.map((line) => `${LCOV_LINE_TAG}${line}${LCOV_FIELD_SEPARATOR}${covered.includes(line) ? COVERED_HIT : UNCOVERED_HIT}`);
  return `${LCOV_SOURCE_TAG}${join(root, path)}${LINE_FEED}${lineRecords.join(LINE_FEED)}${LINE_FEED}${LCOV_RECORD_END}${LINE_FEED}`;
};

export const makeCommittedRepository = (context, files) => {
  const root = makeTemporaryDirectory(context);
  initializeRepository(root);
  for (const setting of GIT_USER_SETTINGS) runGit(root, [GIT_CONFIGURATION_COMMAND, ...setting]);
  for (const file of files) writeFixtureText(root, file);
  runGit(root, GIT_ADD_ARGUMENTS);
  runGit(root, GIT_COMMIT_ARGUMENTS);
  return root;
};

export const patchFilesystemPath = (context, { method, path, onPath, run }) => {
  const original = filesystem[method];
  const mocked = context.mock.method(filesystem, method, (candidate, ...argumentsList) => {
    if (candidate === path) onPath(candidate);
    return original(candidate, ...argumentsList);
  });
  syncBuiltinESMExports();
  try {
    return run();
  } finally {
    mocked.mock.restore();
    syncBuiltinESMExports();
  }
};

export const swapEnvironment = (context, environment) => {
  const ambientEnvironment = process.env;
  process.env = environment;
  context.after(() => { process.env = ambientEnvironment; });
};
