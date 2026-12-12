import { spawnSync } from 'node:child_process';
import { GIT_MAX_BUFFER } from '../../git-env.mjs';
import { EMPTY_TEXT } from '../command-line.mjs';
import { UTF8 } from '../project/index.mjs';

export const RUN_STATES = Object.freeze({ ran: 'ran', refused: 'refused', failed: 'failed' });

const SHELL = 'bash';
const SHELL_COMMAND_FLAG = '-c';

const readSpawnAnswer = (spawned) => ({
  status: spawned?.status ?? null,
  stdout: spawned?.stdout ?? EMPTY_TEXT,
  stderr: spawned?.stderr ?? EMPTY_TEXT,
});

export const failRun = (cause, answer = readSpawnAnswer()) => ({ ...answer, state: RUN_STATES.failed, cause });

export const runCommand = ({ root, command, subject, seams = {} }) => {
  try {
    const spawned = (seams.spawnSync ?? spawnSync)(SHELL, [SHELL_COMMAND_FLAG, command], {
      cwd: root,
      encoding: UTF8,
      maxBuffer: GIT_MAX_BUFFER,
    });
    const answer = readSpawnAnswer(spawned);
    if (spawned?.error) return failRun(`${subject} spawn failed: ${spawned.error.code ?? spawned.error.message}`, answer);
    if (spawned?.signal) return failRun(`${subject} stopped by signal ${spawned.signal}`, answer);
    if (!Number.isInteger(answer.status)) return failRun(`${subject} returned no exit status`, answer);
    return { ...answer, state: RUN_STATES.ran };
  } catch (error) {
    return failRun(`${subject} runner threw: ${error.code ?? error.message}`);
  }
};
