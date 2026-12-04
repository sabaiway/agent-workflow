import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { hermeticGitEnv as hermeticGitEnvironment } from '../../agent-workflow-kit/tools/git-env.mjs';

const GIT_COMMAND = 'git';
const TEXT_ENCODING = 'utf8';
const SUCCESS_STATUS = 0;

export const makeFixtureGit = ({ environment, home }) => {
  const runGit = (gitArguments, workingDirectory) => spawnSync(GIT_COMMAND, gitArguments, { cwd: workingDirectory, encoding: TEXT_ENCODING, env: hermeticGitEnvironment(environment, home) });
  const checkGit = (gitArguments, workingDirectory) => {
    const gitCommandOutcome = runGit(gitArguments, workingDirectory);
    assert.ifError(gitCommandOutcome.error);
    assert.equal(gitCommandOutcome.signal, null);
    assert.equal(gitCommandOutcome.status, SUCCESS_STATUS, gitCommandOutcome.stderr);
    return gitCommandOutcome;
  };
  return { runGit, checkGit };
};
