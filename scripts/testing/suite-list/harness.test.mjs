import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { makeFixtureRepo } from '../fixture-repo.mjs';
import { makeFixtureGit } from '../fixture-git.mjs';
import { makeTemporaryDirectory, makeEnvironment, GIT_CONFIGURATION_COMMAND, GIT_USER_SETTINGS } from '../../../agent-workflow-kit/tools/coverage-check-harness.test.mjs';

export { GIT_ADD_ARGUMENTS, GIT_COMMIT_ARGUMENTS } from '../../../agent-workflow-kit/tools/coverage-check-harness.test.mjs';
const SCHEMA = 1;
export const SCRIPTS_SUITE = 'scripts/';
export const TEST_SOURCE = 'export const fixture = true;\n';
export const EMPTY_TEXT = '';
const GIT_SETTINGS = [...GIT_USER_SETTINGS, ['status.showUntrackedFiles', 'no']];
const FIFO_COMMAND = 'mkfifo';
const TEXT_ENCODING = 'utf8';
const SUCCESS_EXIT = 0;

export const composeList = ({ suites = [SCRIPTS_SUITE], exclusions = [] } = {}) => ({ schema: SCHEMA, suites, exclusions });

export const makeFifo = (path) => {
  const outcome = spawnSync(FIFO_COMMAND, [path], { encoding: TEXT_ENCODING });
  assert.ifError(outcome.error);
  assert.equal(outcome.status, SUCCESS_EXIT, outcome.stderr);
};

export const makeRepository = (context) => {
  const root = makeTemporaryDirectory(context);
  const environment = makeEnvironment(root);
  const { checkGit, runGit } = makeFixtureGit({ environment, home: root });
  const check = (argumentsList) => checkGit(argumentsList, root);
  makeFixtureRepo(check, root);
  for (const setting of GIT_SETTINGS) check([GIT_CONFIGURATION_COMMAND, ...setting]);
  return { root, check, run: (argumentsList) => runGit(argumentsList, root), environment };
};
