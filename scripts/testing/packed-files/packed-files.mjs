import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { SUCCESS_EXIT, TEXT_ENCODING, TEXT_TYPE } from '../process-text/index.mjs';
import { removeDirectory } from '../repository-builders/index.mjs';

const NPM_COMMAND = 'npm';
const PACK_ARGUMENT = 'pack';
const DRY_RUN_OPTION = '--dry-run';
const JSON_OPTION = '--json';
const IGNORE_SCRIPTS_OPTION = '--ignore-scripts';
const OFFLINE_OPTION = '--offline';
const CACHE_OPTION = '--cache';
const DISABLE_UPDATE_NOTIFIER_OPTION = '--no-update-notifier';
const DISABLE_AUDIT_OPTION = '--no-audit';
const DISABLE_FUND_OPTION = '--no-fund';
const CACHE_DIRECTORY_PREFIX = 'packed-files-cache-';
const OBJECT_TYPE = 'object';
const REQUIRED_RECORD_COUNT = 1;
const PARENT_SEGMENT = '..';

const RUN_FAILURE = 'npm pack could not run to its end';
const SIGNAL_FAILURE = 'npm pack ended by signal';
const EXIT_FAILURE = 'npm pack exited with status';
const JSON_FAILURE = 'npm pack output is not valid JSON';
const LISTING_FAILURE = 'npm pack JSON is neither an array nor an object';
const RECORD_COUNT_FAILURE = 'npm pack JSON must hold exactly one package record';
const FILES_FAILURE = 'npm pack package record must hold a files array';
const PATH_FAILURE = 'npm pack files entries must hold a non-empty string path';
const TEMPORARY_ROOT_FAILURE = 'npm pack temporary root must be an existing directory';
const PACKAGE_DIRECTORY_FAILURE = 'npm pack package directory must be an existing directory';
const INSIDE_PACKAGE_FAILURE = 'npm pack temporary root must lie outside every package directory, and lies in';

const assertPackSucceeded = (packageDirectory, { error, signal, status, stderr }) => {
  if (error) {
    throw new Error(`${packageDirectory}: ${RUN_FAILURE}: "${error.message}"`, { cause: error });
  }
  if (signal) {
    throw new Error(`${packageDirectory}: ${SIGNAL_FAILURE} ${signal}`);
  }
  if (status !== SUCCESS_EXIT) {
    throw new Error(`${packageDirectory}: ${EXIT_FAILURE} ${status}: "${stderr}"`);
  }
};

const parsePackOutput = (packageDirectory, stdout) => {
  try {
    return JSON.parse(stdout);
  } catch (cause) {
    throw new Error(`${packageDirectory}: ${JSON_FAILURE}`, { cause });
  }
};

export const readPackListing = (packageDirectory, run) => {
  assertPackSucceeded(packageDirectory, run);
  const listing = parsePackOutput(packageDirectory, run.stdout);
  if (listing === null || typeof listing !== OBJECT_TYPE) {
    throw new Error(`${packageDirectory}: ${LISTING_FAILURE}`);
  }
  const records = Object.values(listing);
  if (records.length !== REQUIRED_RECORD_COUNT) {
    throw new Error(`${packageDirectory}: ${RECORD_COUNT_FAILURE}`);
  }
  const [packageRecord] = records;
  if (!Array.isArray(packageRecord?.files)) {
    throw new Error(`${packageDirectory}: ${FILES_FAILURE}`);
  }
  const paths = packageRecord.files.map((entry) => entry?.path);
  if (paths.some((path) => typeof path !== TEXT_TYPE || !path)) {
    throw new Error(`${packageDirectory}: ${PATH_FAILURE}`);
  }
  return Object.freeze(paths);
};

const isDirectory = (path) => statSync(path, { throwIfNoEntry: false })?.isDirectory() === true;

const isSameOrInside = (path, directory) => {
  const relation = relative(directory, path);
  return relation !== PARENT_SEGMENT && !relation.startsWith(PARENT_SEGMENT + sep) && !isAbsolute(relation);
};

const assertSeparateRoot = (packageDirectories, temporaryRoot) => {
  if (!isDirectory(temporaryRoot)) {
    throw new Error(`${temporaryRoot}: ${TEMPORARY_ROOT_FAILURE}`);
  }
  const missingDirectory = packageDirectories.find((packageDirectory) => !isDirectory(packageDirectory));
  if (missingDirectory !== undefined) {
    throw new Error(`${missingDirectory}: ${PACKAGE_DIRECTORY_FAILURE}`);
  }
  const realRoot = realpathSync(temporaryRoot);
  const holdingDirectory = packageDirectories.find((packageDirectory) => isSameOrInside(realRoot, realpathSync(packageDirectory)));
  if (holdingDirectory !== undefined) {
    throw new Error(`${temporaryRoot}: ${INSIDE_PACKAGE_FAILURE} ${holdingDirectory}`);
  }
};

const runPack = (packageDirectory, cacheDirectory) => {
  const argumentsForPack = [
    PACK_ARGUMENT, DRY_RUN_OPTION, JSON_OPTION, IGNORE_SCRIPTS_OPTION, OFFLINE_OPTION, CACHE_OPTION,
    cacheDirectory, DISABLE_UPDATE_NOTIFIER_OPTION, DISABLE_AUDIT_OPTION, DISABLE_FUND_OPTION,
  ];
  return spawnSync(NPM_COMMAND, argumentsForPack, { cwd: packageDirectory, encoding: TEXT_ENCODING });
};

export const listPackedFiles = (packageDirectories, { temporaryRoot = tmpdir() } = {}) => {
  assertSeparateRoot(packageDirectories, temporaryRoot);
  const cacheDirectory = mkdtempSync(resolve(temporaryRoot, CACHE_DIRECTORY_PREFIX));
  try {
    return Object.freeze(packageDirectories.map((packageDirectory) =>
      Object.freeze([packageDirectory, readPackListing(packageDirectory, runPack(packageDirectory, cacheDirectory))])));
  } finally {
    removeDirectory(cacheDirectory);
  }
};
