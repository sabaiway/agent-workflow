import { join } from 'node:path';
import { hermeticGitEnv } from '../git-env.mjs';
import { createFileSystemError, NONE, LINKED } from './project-harness.test.mjs';
import { createSpawnAnswer, GIT_FAILURE_EXIT } from './spawn-harness.test.mjs';

export const CHECK_IGNORE_FAILURE = 'EAGAIN';
const CHECK_IGNORE_MESSAGE = 'check-ignore EAGAIN';
const NOT_REPOSITORY = 'fatal: not a git repository';
export const NO_WORK_TREE = 'fatal: this operation must be run in a work tree';
export const createGitEnvironment = (home) => hermeticGitEnv(process.env, home);
export const refuseCheckIgnore = () => { throw createFileSystemError(CHECK_IGNORE_FAILURE, CHECK_IGNORE_MESSAGE); };
export const createNoRepositoryAnswer = () => createSpawnAnswer({ status: GIT_FAILURE_EXIT, stderr: NOT_REPOSITORY });
export const readNoWorkTree = () => ({ state: NONE });

export const MAIN = 'main';
export const createLinkedTree = (main) => ({ state: LINKED, main });
export const createMainTree = (root) => ({ state: MAIN, main: root });
export const selectMainDirectory = (root) => join(root, MAIN);
