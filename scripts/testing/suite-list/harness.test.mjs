import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { makeFixtureGit } from '../fixture-git.mjs';
import { EMPTY_TEXT, SUCCESS_EXIT, TEXT_ENCODING } from '../process-text/index.mjs';
import {
  initializeRepositoryWithIdentity, makeEnvironment, makeTemporaryDirectory, GIT_CONFIGURATION_COMMAND, GIT_HIDE_UNTRACKED_SETTING,
} from '../repository-builders/index.mjs';

const SCHEMA = 1;
export const SCRIPTS_SUITE = 'scripts/';
export const TEST_SOURCE = 'export const fixture = true;\n';
export { EMPTY_TEXT };
const FIFO_COMMAND = 'mkfifo';

export const composeList = ({ suites = [SCRIPTS_SUITE], exclusions = [] } = {}) => ({ schema: SCHEMA, suites, exclusions });

export const makeFifo = (path) => {
  const fifoCreationOutcome = spawnSync(FIFO_COMMAND, [path], { encoding: TEXT_ENCODING });
  assert.ifError(fifoCreationOutcome.error);
  assert.equal(fifoCreationOutcome.status, SUCCESS_EXIT, fifoCreationOutcome.stderr);
};

export const makeRepository = (context) => {
  const root = makeTemporaryDirectory(context);
  const environment = makeEnvironment(root);
  const { checkGit, runGit } = makeFixtureGit({ environment, home: root });
  const check = (argumentsList) => checkGit(argumentsList, root);
  initializeRepositoryWithIdentity(check, root);
  check([GIT_CONFIGURATION_COMMAND, ...GIT_HIDE_UNTRACKED_SETTING]);
  return { root, check, run: (argumentsList) => runGit(argumentsList, root), environment };
};
