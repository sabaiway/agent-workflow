import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { makeFixtureRepo } from '../../scripts/testing/fixture-repo.mjs';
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

export const initializeRepository = (root, initArguments = QUIET_INIT_ARGUMENTS) =>
  makeFixtureRepo((argumentsList) => runGit(root, argumentsList), root, initArguments);
