import { accessSync, constants, statSync } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';
import { GIT_COMMAND } from '../repository-builders/index.mjs';

const SKIP_REASON = 'git is not on PATH — every real-git fixture skips by name';
const EMPTY_PATH = '';
const SKIPPED_ERROR_CODES = Object.freeze(['ENOENT', 'ENOTDIR', 'EACCES']);

const checkExecutableAccess = (candidate) => accessSync(candidate, constants.X_OK);
const defaultChecks = Object.freeze({ stat: statSync, access: checkExecutableAccess });

const isExecutableFile = (candidate, { stat, access }) => {
  try {
    if (!stat(candidate).isFile()) return false;
    access(candidate);
    return true;
  } catch (error) {
    if (SKIPPED_ERROR_CODES.includes(error?.code)) return false;
    throw new Error(`could not check git executable ${candidate}`, { cause: error });
  }
};

export const findGit = (pathText, checks = defaultChecks) => {
  for (const pathEntry of pathText.split(delimiter)) {
    if (!isAbsolute(pathEntry)) continue;
    const candidate = join(pathEntry, GIT_COMMAND);
    if (isExecutableFile(candidate, checks)) return candidate;
  }
  return undefined;
};

export const realGit = findGit(process.env.PATH ?? EMPTY_PATH);
export const skipWithoutGit = realGit === undefined ? SKIP_REASON : false;
