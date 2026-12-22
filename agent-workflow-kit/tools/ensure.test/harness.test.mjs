import { spawnSync } from 'node:child_process';
import { cpSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeEnvironment, makeTemporaryDirectory } from '../../../scripts/testing/repository-builders/index.mjs';

export const kitRoot = fileURLToPath(new URL('../../', import.meta.url));
export const RECURSIVE = Object.freeze({ recursive: true });
export const ACCESS_DENIED = 'EACCES';
export const MISSING_PATH_CODE = 'ENOENT';
export const FAILED = 'failed';
export const CURRENT = 'already-current';
export const WRONG_NODE_CAUSE = 'wrong-node-kind';
export const BUNDLE_UNREADABLE_CAUSE = 'bundle-unreadable';
export const OUTCOME_SEPARATOR = ' — ';
export const UNICODE_PATTERN = 'u';
export const PACKAGE_MANIFEST = Object.freeze({ name: 'ensure-fixture' });
export const MALFORMED_JSON = '{ this is not json';
export const FIRST_ENTRY = 0;
export const NO_CALL_COUNT = 0;
export const EMPTY_LENGTH = 0;
export const SINGLE_CALL_COUNT = 1;

export const freezeRows = (rows) => Object.freeze(rows.map(Object.freeze));
const readRowName = ({ name }) => name;
export const testRows = async (context, { rows, readName = readRowName, check }) => {
  for (const row of rows) await context.test(readName(row), (caseContext) => check(row, caseContext));
};

export const copyProject = (context, template) => {
  const root = makeTemporaryDirectory(context);
  cpSync(template, root, RECURSIVE);
  return root;
};

export const makeCodedError = (code, message = code) => Object.assign(new Error(message), { code });

export const FILE_KIND = 'file';
export const DIRECTORY_KIND = 'directory';
const SYMLINK_NODE_KIND = 'symlink';
export const CHAR_DEVICE = 'char';
export const BLOCK_DEVICE = 'block';
export const FIFO_KIND = 'fifo';
export const SOCKET_KIND = 'socket';
export const makeStat = (kind) => ({
  isSymbolicLink: () => kind === SYMLINK_NODE_KIND,
  isFile: () => kind === FILE_KIND,
  isDirectory: () => kind === DIRECTORY_KIND,
  isCharacterDevice: () => kind === CHAR_DEVICE,
  isBlockDevice: () => kind === BLOCK_DEVICE,
  isFIFO: () => kind === FIFO_KIND,
  isSocket: () => kind === SOCKET_KIND,
});

const confirmEveryDenial = () => true;
export const denyAccessToPath = (target, { message = ACCESS_DENIED, accessUnblockedPath = readFileSync, shouldDeny = confirmEveryDenial } = {}) => {
  const denial = makeCodedError(ACCESS_DENIED, message);
  const accessPath = (path, ...options) => {
    if (path === target && shouldDeny()) throw denial;
    return accessUnblockedPath(path, ...options);
  };
  return { denial, accessPath };
};

export const recordSpawn = (root, answer = () => undefined) => {
  const calls = [];
  const spawn = (command, argumentsList, options) => {
    const launch = { command, argumentsList, options };
    calls.push(launch);
    return answer(launch, calls) ?? spawnSync(command, argumentsList, { ...options, env: makeEnvironment(root) });
  };
  return { calls, spawnSync: spawn };
};
