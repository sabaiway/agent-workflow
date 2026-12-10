import { readFileBytesNoFollow } from '../fs-read-nofollow.mjs';
import { parseStrictJson } from '../repo-lex.mjs';

const SEPARATOR = '/';
const EMPTY_TEXT = '';
const INVALID_SEGMENTS = Object.freeze([EMPTY_TEXT, '.', '..']);
const INVALID_CHARACTERS = /[\\\0]/u;
const TEXT_ENCODING = 'utf-8';
const OK_OUTCOME = 'ok';
const ABSENT_OUTCOME = 'absent';
const FOREIGN_OUTCOME = 'foreign';
const SYMBOLIC_LINK_CLASS = 'symlink';
const FIRST_CHARACTER = 0;
const FINAL_CHARACTER = -1;
const OBJECT_TYPE = 'object';
const STRING_TYPE = 'string';

export const decodeStrictText = (bytes) => new TextDecoder(TEXT_ENCODING, { fatal: true, ignoreBOM: true }).decode(bytes);

export const parseStrictConfiguration = (bytes, filePath) => {
  try {
    return parseStrictJson(decodeStrictText(bytes));
  } catch (error) {
    throw new Error(`${filePath}: malformed JSON (${error.message})`, { cause: error });
  }
};

export const checkExactKeys = (record, { keys, filePath }) => {
  if (record === null || typeof record !== OBJECT_TYPE || Array.isArray(record)) throw new Error(`${filePath}: expected an object`);
  const unknownKey = Object.keys(record).find((key) => !keys.includes(key));
  if (unknownKey !== undefined) throw new Error(`${filePath}: unknown key ${JSON.stringify(unknownKey)}`);
  const missingKey = keys.find((key) => !Object.hasOwn(record, key));
  if (missingKey !== undefined) throw new Error(`${filePath}: missing key ${JSON.stringify(missingKey)}`);
};

export const stripTreeSuffix = (path) => path.endsWith(SEPARATOR) ? path.slice(FIRST_CHARACTER, FINAL_CHARACTER) : path;

export const isCleanRepositoryPath = (path) => typeof path === STRING_TYPE && !INVALID_CHARACTERS.test(path)
  && !stripTreeSuffix(path).split(SEPARATOR).some((segment) => INVALID_SEGMENTS.includes(segment));

export const readConfigurationFileBytes = (path, filePath) => {
  const readOutcome = readFileBytesNoFollow(path);
  if (readOutcome.outcome === OK_OUTCOME) return readOutcome.bytes;
  if (readOutcome.outcome === ABSENT_OUTCOME) return undefined;
  if (readOutcome.outcome === FOREIGN_OUTCOME && readOutcome.className === SYMBOLIC_LINK_CLASS) throw new Error(`${filePath}: symbolic link at the file`);
  if (readOutcome.outcome === FOREIGN_OUTCOME) throw new Error(`${filePath}: unreadable: expected a regular file, found a ${readOutcome.className}`);
  throw new Error(`${filePath}: unreadable (${readOutcome.code})`);
};
