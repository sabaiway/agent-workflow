import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFixtureText } from '../../../agent-workflow-kit/references/scripts/test-support/index.mjs';
import { GIT_MAX_BUFFER, hermeticGitEnv, withGitPath } from '../../../agent-workflow-kit/tools/git-env.mjs';
import { makeFixtureRepo } from '../fixture-repo.mjs';
import { SPACE, SUCCESS_EXIT, TEXT_ENCODING } from '../process-text/index.mjs';
import { makeTemporaryDirectory } from './temporary-directory.mjs';

export const GIT_COMMAND = 'git';
export const GIT_DIRECTORY = '.git';
export const GIT_DIRECTORY_VARIABLE = 'GIT_DIR';
export const GIT_CONFIGURATION_COMMAND = 'config';
export const GIT_ADD_COMMAND = 'add';
export const GIT_COMMIT_COMMAND = 'commit';
export const GIT_REVISION_COMMAND = 'rev-parse';
export const GIT_LIST_FILES_COMMAND = 'ls-files';
export const GIT_SHOW_COMMAND = 'show';
export const GIT_HEAD = 'HEAD';
export const GIT_WORKING_DIRECTORY_OPTION = '-C';
export const GIT_CONFIGURATION_OPTION = '-c';
export const GIT_LOCAL_OPTION = '--local';
export const GIT_QUIET_OPTION = '-q';
export const GIT_LONG_QUIET_OPTION = '--quiet';
export const GIT_QUIET_MESSAGE_OPTION = '-qm';
export const GIT_ABSOLUTE_DIRECTORY_OPTION = '--absolute-git-dir';
export const GIT_STATUS_ARGUMENTS = Object.freeze(['status', '--porcelain']);
export const GIT_HIDE_UNTRACKED_SETTING = Object.freeze(['status.showUntrackedFiles', 'no']);
export const GIT_USER_SETTINGS = Object.freeze([
  Object.freeze(['user.name', 'coder-tool']),
  Object.freeze(['user.email', 'coder-tools@proton.me']),
]);
export const GIT_ADD_ARGUMENTS = Object.freeze([GIT_ADD_COMMAND, '--all']);
export const GIT_COMMIT_ARGUMENTS = Object.freeze([GIT_COMMIT_COMMAND, GIT_QUIET_MESSAGE_OPTION, 'base']);
export const QUIET_INIT_ARGUMENTS = Object.freeze([GIT_QUIET_OPTION]);

const EMPTY_ENVIRONMENT = Object.freeze({});

export const makeEnvironment = (root, extraEnvironment = EMPTY_ENVIRONMENT) => ({
  ...withGitPath(hermeticGitEnv(EMPTY_ENVIRONMENT, root)),
  ...extraEnvironment,
});

export const runGit = (root, argumentsList) => {
  const gitOutcome = spawnSync(GIT_COMMAND, argumentsList, {
    cwd: root, env: makeEnvironment(root), encoding: TEXT_ENCODING, maxBuffer: GIT_MAX_BUFFER,
  });
  const commandDescription = `${GIT_COMMAND} ${argumentsList.join(SPACE)} in ${root}`;
  assert.equal(gitOutcome.error, undefined, `could not start ${commandDescription}: ${gitOutcome.error?.message}`);
  assert.equal(gitOutcome.status, SUCCESS_EXIT, `${commandDescription} failed: ${gitOutcome.stderr}`);
  return gitOutcome.stdout;
};

export const initializeRepository = (root, initializationArguments = QUIET_INIT_ARGUMENTS) =>
  makeFixtureRepo((argumentsList) => runGit(root, argumentsList), root, initializationArguments);

export const initializeRepositoryWithIdentity = (runner, root) => {
  makeFixtureRepo(runner, root, QUIET_INIT_ARGUMENTS);
  for (const setting of GIT_USER_SETTINGS) runner([GIT_WORKING_DIRECTORY_OPTION, root, GIT_CONFIGURATION_COMMAND, ...setting]);
};

export const makeCommittedRepository = (context, files) => {
  const root = makeTemporaryDirectory(context);
  const runAtRoot = (argumentsList) => runGit(root, argumentsList);
  initializeRepositoryWithIdentity(runAtRoot, root);
  for (const file of files) writeFixtureText(root, file);
  runAtRoot(GIT_ADD_ARGUMENTS);
  runAtRoot(GIT_COMMIT_ARGUMENTS);
  return root;
};
