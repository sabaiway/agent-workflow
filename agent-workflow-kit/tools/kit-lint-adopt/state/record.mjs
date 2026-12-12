import { closeSync, fsyncSync, lstatSync, openSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { KIT_LINT_STATE, KIT_LINT_SUPPRESSIONS } from '../../../references/scripts/shared/index.mjs';
import { assertDocsAiDeployment, lstatNoFollow, writeDocsAiFileAtomic } from '../../atomic-write.mjs';
import { readRegularFileNoFollow } from '../../fs-read-nofollow.mjs';
import { describeReadFailure, isPlainObject, isRegularFile, NOT_REGULAR, STRING_TYPE, UTF8 } from '../project/index.mjs';

export const STATE_SCHEMA = 1;
export const RECORD_STATES = Object.freeze({ absent: 'absent', recorded: 'recorded', stopped: 'stopped' });
export const SUPPRESSIONS_STATES = Object.freeze({ standing: 'standing', absent: 'absent', stopped: 'stopped' });
export const describeUnknownRecordState = (state) => `${KIT_LINT_STATE}: unknown record state ${state}`;
export const describeUnknownSuppressionsState = (state) => `${KIT_LINT_SUPPRESSIONS}: unknown suppressions state ${state}`;
const RECORD_KEYS = Object.freeze(['schema', 'checked']);
const FINGERPRINT_PATTERN = /^[a-f0-9]{64}$/u;
const JSON_INDENT = 2;
const UNSUPPORTED_DIRECTORY_SYNC = Object.freeze(['EINVAL', 'ENOTSUP', 'EOPNOTSUPP']);
const RECORD_OBJECT_REQUIRED = 'the record must be an object';
const CHECKED_OBJECT_REQUIRED = 'checked: must be an object';
const EMPTY_IDENTIFIER_MESSAGE = 'checked: empty id';
const READ_MODE = 'r';
const READ_OK = 'ok';
const READ_ABSENT = 'absent';
const regularReadFailureTag = Symbol();
const createRegularReadFailure = (cause) => Object.assign(new Error(cause), { [regularReadFailureTag]: true });

const stopReading = (file, cause) => ({ state: RECORD_STATES.stopped, stop: `${file}: ${cause}` });

const checkRecord = (record) => {
  if (!isPlainObject(record)) return RECORD_OBJECT_REQUIRED;
  const unknownKey = Object.keys(record).find((key) => !RECORD_KEYS.includes(key));
  if (unknownKey !== undefined) return `${unknownKey}: unknown key`;
  const missingKey = RECORD_KEYS.find((key) => !Object.hasOwn(record, key));
  if (missingKey !== undefined) return `${missingKey}: missing key`;
  if (record.schema !== STATE_SCHEMA) return `schema: must be integer ${STATE_SCHEMA}`;
  if (!isPlainObject(record.checked)) return CHECKED_OBJECT_REQUIRED;
  for (const [identifier, fingerprint] of Object.entries(record.checked)) {
    if (!identifier) return EMPTY_IDENTIFIER_MESSAGE;
    if (typeof fingerprint !== STRING_TYPE || !FINGERPRINT_PATTERN.test(fingerprint)) return `checked.${identifier}: expected a SHA-256 fingerprint in lowercase hex`;
  }
  return undefined;
};

const unwrapRegularRead = (read) => {
  if (read.closeFailure) throw createRegularReadFailure(`descriptor close failed (${read.closeFailure})`);
  if (read.outcome !== READ_OK) throw createRegularReadFailure(read.className ?? read.code ?? read.outcome);
  return read;
};

export const readRegularLeaf = (file, seams) => {
  const leaf = lstatNoFollow(file, seams.lstat ?? lstatSync);
  if (!leaf) return undefined;
  if (!leaf.isFile()) throw createRegularReadFailure(NOT_REGULAR);
  return leaf;
};

const readRecordContent = (file, seams) => {
  if (!readRegularLeaf(file, seams)) return undefined;
  if (seams.readFile) return seams.readFile(file, UTF8);
  const read = readRegularFileNoFollow(file, seams);
  if (read.outcome === READ_ABSENT && !read.closeFailure) return undefined;
  return unwrapRegularRead(read).content;
};

export const readKitLintState = (root, seams = {}) => {
  const file = join(root, KIT_LINT_STATE);
  try {
    const content = readRecordContent(file, seams);
    if (content === undefined) return { state: RECORD_STATES.absent };
    const record = JSON.parse(content);
    const cause = checkRecord(record);
    if (cause !== undefined) return stopReading(file, cause);
    Object.freeze(record.checked);
    return { state: RECORD_STATES.recorded, record: Object.freeze(record) };
  } catch (error) {
    if (error instanceof SyntaxError) return stopReading(file, `not JSON (${error.message})`);
    if (error[regularReadFailureTag]) return stopReading(file, `cannot read regular file (${error.message})`);
    return { state: RECORD_STATES.stopped, stop: describeReadFailure(file, error) };
  }
};

export const readSuppressionsStanding = (root, seams = {}) => {
  const file = join(root, KIT_LINT_SUPPRESSIONS);
  try {
    return { state: isRegularFile(file, seams) ? SUPPRESSIONS_STATES.standing : SUPPRESSIONS_STATES.absent };
  } catch (error) {
    return { state: SUPPRESSIONS_STATES.stopped, stop: describeReadFailure(file, error) };
  }
};

const syncDirectoryDescriptor = (directory) => {
  const descriptor = openSync(directory, READ_MODE);
  try {
    fsyncSync(descriptor);
  } finally {
    closeSync(descriptor);
  }
};

const syncDirectory = (file, seams) => {
  try {
    (seams.syncDirectory ?? syncDirectoryDescriptor)(dirname(file));
  } catch (error) {
    if (!UNSUPPORTED_DIRECTORY_SYNC.includes(error.code)) throw error;
    (seams.reportError ?? console.error)(`${file}: directory fsync unsupported (${error.code}); directory durability depends on the filesystem`);
  }
};

const assertRecordFile = (file, seams) => {
  const leaf = lstatNoFollow(file, seams.lstat ?? lstatSync);
  if (!leaf) return;
  if (leaf.isSymbolicLink()) throw new Error(`${file}: refusing a symlink`);
  if (!leaf.isFile()) throw new Error(`${file}: ${NOT_REGULAR}`);
};

const writeDurableFile = ({ root, relativePath, body, seams }) => {
  const write = seams.writeFile ?? writeFileSync;
  const published = writeDocsAiFileAtomic(root, relativePath, body, { ...seams,
    writeFile: (path, content, options) => write(path, content, { ...options, flush: true }) });
  syncDirectory(join(root, relativePath), seams);
  return published;
};

export const writeKitLintState = ({ root, record, seams = {} }) => {
  const file = join(root, KIT_LINT_STATE);
  assertDocsAiDeployment(root, seams);
  assertRecordFile(file, seams);
  const body = `${JSON.stringify(record, undefined, JSON_INDENT)}\n`;
  return writeDurableFile({ root, relativePath: KIT_LINT_STATE, body, seams });
};
