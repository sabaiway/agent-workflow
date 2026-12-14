import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { DENIED_ACCESS, NO_PERMISSIONS, OPEN_ACCESS, makeTemporaryDirectory, skipWhereRootReads } from '../../../scripts/testing/repository-builders/index.mjs';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { checkExactKeys, isCleanRepositoryPath, parseStrictConfiguration, readConfigurationFileBytes, stripTreeSuffix } from './configuration-file.mjs';

const FILE_PATH = 'docs/ai/example.json';
const CONFIGURATION_NAME = 'configuration.json';
const LINK_TARGET = 'target.json';
const CONFIGURATION_TEXT = '{"schema":1}';
const KEYS = Object.freeze(['schema', 'pairs']);
const NON_UTF8_STRING_BYTES = Object.freeze([0x7b, 0x22, 0x61, 0x22, 0x3a, 0x22, 0xff, 0x22, 0x7d]);
const BYTE_ORDER_MARK = '\uFEFF';
const EXPECTED_OBJECT = 'expected an object';
const MALFORMED_JSON = 'malformed JSON';

const writeConfiguration = (root, name) => writeFixtureText(root, { relativePath: name, text: CONFIGURATION_TEXT });
const prepareConfigurationPath = (context, row) => {
  const root = makeTemporaryDirectory(context);
  row.prepare(root);
  return join(root, CONFIGURATION_NAME);
};
const answerRows = [
  { name: 'a regular file answers its bytes', prepare: (root) => writeConfiguration(root, CONFIGURATION_NAME), expected: Buffer.from(CONFIGURATION_TEXT) },
  { name: 'an absent file answers nothing', prepare: () => undefined, expected: undefined },
];
const refusalRows = [
  { access: OPEN_ACCESS, name: 'a symbolic link to a regular file is refused', defect: 'symbolic link at the file', prepare: (root) => {
    writeConfiguration(root, LINK_TARGET);
    symlinkSync(join(root, LINK_TARGET), join(root, CONFIGURATION_NAME));
  } },
  { access: OPEN_ACCESS, name: 'a folder is refused', defect: 'unreadable: expected a regular file, found a directory', prepare: (root) => mkdirSync(join(root, CONFIGURATION_NAME)) },
  { access: OPEN_ACCESS, name: 'a regular file that is not UTF-8 is refused', defect: 'unreadable (invalid UTF-8', prepare: (root) => writeFixtureText(root, {
    relativePath: CONFIGURATION_NAME, text: Buffer.from(NON_UTF8_STRING_BYTES),
  }) },
  { access: DENIED_ACCESS, name: 'an unreadable file names its error', defect: 'unreadable (EACCES)', prepare: (root) => {
    writeConfiguration(root, CONFIGURATION_NAME);
    chmodSync(join(root, CONFIGURATION_NAME), NO_PERMISSIONS);
  } },
];

const assertRefusal = (action, defect) => assert.throws(action, (error) => {
  assert.ok(error instanceof Error);
  assert.equal(error.message.startsWith(`${FILE_PATH}: `), true, error.message);
  assert.ok(error.message.includes(defect), error.message);
  return true;
});

describe('spec:strict-configuration/S1 readConfigurationFileBytes over a temp folder answers the bytes of a regular file and nothing for an absent one, and refuses, naming the ' +
  'file, a symbolic link to a regular file, a folder, a regular file that is not UTF-8 and an unreadable file with its error code', () => {
  for (const row of answerRows) {
    it(row.name, (context) => assert.deepEqual(readConfigurationFileBytes(prepareConfigurationPath(context, row), FILE_PATH), row.expected));
  }
  for (const row of refusalRows) {
    it(row.name, (context) => {
      if (skipWhereRootReads(context, row)) return;
      assertRefusal(() => readConfigurationFileBytes(prepareConfigurationPath(context, row), FILE_PATH), row.defect);
    });
  }
});

const parseRows = [
  { name: 'a duplicate key', bytes: [...Buffer.from('{"schema":1,"schema":1}')] },
  { name: 'a leading byte-order mark', bytes: [...Buffer.from(`${BYTE_ORDER_MARK}${CONFIGURATION_TEXT}`)] },
  { name: 'bytes that are not UTF-8 inside a JSON string', bytes: NON_UTF8_STRING_BYTES },
];
const KEY_ROWS = [
  { name: 'null', record: null, defect: EXPECTED_OBJECT },
  { name: 'an array', record: [], defect: EXPECTED_OBJECT },
  { name: 'text', record: CONFIGURATION_TEXT, defect: EXPECTED_OBJECT },
  { name: 'an unknown key before a missing one', record: { schema: 1, strayKey: true }, defect: 'unknown key "strayKey"' },
  { name: 'a missing key', record: { schema: 1 }, defect: 'missing key "pairs"' },
];
const pathRows = [
  { path: 'a/b.mjs', clean: true },
  { path: 'a/b/', clean: true },
  { path: undefined, clean: false },
  { path: 'a//b/', clean: false },
  { path: './a/', clean: false },
  { path: 'a/../b/', clean: false },
  { path: 'a\\b/', clean: false },
  { path: 'a/\0b/', clean: false },
];
const SUFFIX_ROWS = [
  { path: 'a/b//', stripped: 'a/b/' },
  { path: 'a/b', stripped: 'a/b' },
];

describe('spec:strict-configuration/S2 the pure checks over literal values: parseStrictConfiguration answers the record of valid JSON and refuses, naming the file as malformed ' +
  'JSON, a duplicate key, a leading byte-order mark and a byte that is not UTF-8 inside a JSON string; checkExactKeys accepts the exact keys and refuses, naming the file, null, an ' +
  'array and text, an unknown key before a missing one, and a missing key; isCleanRepositoryPath accepts a relative file path and a folder path and refuses a non-string, an empty ' +
  'segment, a . segment, a .. segment, a backslash and a NUL character; stripTreeSuffix drops exactly one trailing / and leaves a path with none as it is', () => {
  it('parses valid JSON', () => assert.deepEqual(parseStrictConfiguration(Buffer.from(CONFIGURATION_TEXT), FILE_PATH), { schema: 1 }));
  for (const row of parseRows) {
    it(`refuses ${row.name}`, () => assertRefusal(() => parseStrictConfiguration(Buffer.from(row.bytes), FILE_PATH), MALFORMED_JSON));
  }
  it('accepts the exact keys', () => assert.doesNotThrow(() => checkExactKeys({ schema: 1, pairs: [] }, { keys: KEYS, filePath: FILE_PATH })));
  for (const row of KEY_ROWS) {
    it(`refuses ${row.name}`, () => assertRefusal(() => checkExactKeys(row.record, { keys: KEYS, filePath: FILE_PATH }), row.defect));
  }
  for (const row of pathRows) {
    it(`judges ${JSON.stringify(row.path)}`, () => assert.equal(isCleanRepositoryPath(row.path), row.clean));
  }
  for (const row of SUFFIX_ROWS) {
    it(`strips ${row.path}`, () => assert.equal(stripTreeSuffix(row.path), row.stripped));
  }
});
