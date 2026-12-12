import assert from 'node:assert/strict';
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { ABSENT_STATE, STOPPED_STATE, RETIRED_IDENTIFIER, STATE_PATH, SUPPRESSIONS_PATH, FIXTURE_FINGERPRINT as HASH, createDocsRoot, createFileSystemError, serializeRecord, createModuleTest, write, ACCESS_ERROR, IO_ERROR, OTHER_FINGERPRINT, SCHEMA, UTF8, noVarIdentifier, INVALID_JSON, assertStop, createFailingRead, refuseAccess, refuseSuppressions, LINE_SEPARATOR, doNothing,
  FIRST_INDEX, MISSING_FILE, OBJECT_PATTERN, accessErrorPattern, NON_TEXT_FIXTURE
} from '../project-harness.test.mjs';

const testRecord = createModuleTest(() => import('./record.mjs'));
const LINK_OR_NONREGULAR_PATTERN = /link|regular file/i;
const MISSING_KEY_PATTERN = /missing/i;
const HASH_LENGTH = 64;
const recordFixture = Object.freeze({ schema: SCHEMA, checked: Object.freeze({ [noVarIdentifier]: HASH, [RETIRED_IDENTIFIER]: OTHER_FINGERPRINT }) });
const nextRecord = Object.freeze({ schema: SCHEMA, checked: Object.freeze({ [noVarIdentifier]: OTHER_FINGERPRINT }) });
const RECORDED_STATE = 'recorded';
const STANDING_STATE = 'standing';
const LINK_TARGET = 'target.json';
const UNSUPPORTED_SYNC = 'EINVAL';
const EXCLUSIVE_FLAG = 'wx';
const writeStateBody = (root, body) => write(root, { path: STATE_PATH, body });
const prepareBody = (body) => (root) => { writeStateBody(root, body); return {}; };
const prepareDirectory = (root) => { mkdirSync(join(root, STATE_PATH)); return {}; };
const prepareOpenFailure = (code) => (root) => {
  const file = writeStateBody(root, recordFixture);
  return { open: createFailingRead({ file, code, read: openSync }) };
};
const prepareCloseFailureAfterDisappearance = (root) => {
  writeStateBody(root, recordFixture);
  return {
    fstat: () => { throw createFileSystemError(MISSING_FILE); },
    close: (descriptor) => {
      closeSync(descriptor);
      throw createFileSystemError(IO_ERROR);
    },
  };
};
const prepareInspectionFailure = (root) => {
  const file = writeStateBody(root, recordFixture);
  return { lstat: createFailingRead({ file, read: lstatSync }) };
};
const prepareLink = (relativePath, dangling) => (root) => {
  const target = join(root, LINK_TARGET);
  if (!dangling) write(root, { path: LINK_TARGET, body: recordFixture });
  symlinkSync(target, join(root, relativePath));
  return {};
};
const RECORD_FIELD_NAMES = Object.freeze({ schema: 'schema', checked: 'checked', unknown: 'ready' });
const EMPTY_IDENTIFIER = '';
const noVarFingerprintKey = `${RECORD_FIELD_NAMES.checked}.${noVarIdentifier}`;
const NULL_RECORD_BODY = 'null';
const WRONG_SCHEMA = 2;
const NON_HEX_CHARACTER = 'z';
const SHORT_HASH_START_INDEX = 1;
const RECORD_CHANGED_BEFORE_PUBLICATION = 'record changed before publication';
const refusalCases = [
  ['not JSON', prepareBody(INVALID_JSON), undefined, /JSON|unexpected token/i],
  ['null', prepareBody(NULL_RECORD_BODY), undefined, OBJECT_PATTERN],
  ['array', prepareBody([]), undefined, OBJECT_PATTERN],
  ['unknown key', prepareBody({ ...recordFixture, [RECORD_FIELD_NAMES.unknown]: true }), RECORD_FIELD_NAMES.unknown, /unknown/i],
  ['missing schema', prepareBody({ checked: recordFixture.checked }), RECORD_FIELD_NAMES.schema, MISSING_KEY_PATTERN],
  ['missing checked', prepareBody({ schema: SCHEMA }), RECORD_FIELD_NAMES.checked, MISSING_KEY_PATTERN],
  ['wrong schema', prepareBody({ ...recordFixture, schema: WRONG_SCHEMA }), RECORD_FIELD_NAMES.schema, /integer\s+1|must be\s+1/i],
  ['string schema', prepareBody({ ...recordFixture, schema: String(SCHEMA) }), RECORD_FIELD_NAMES.schema, /integer|number/i],
  ['array checked', prepareBody({ ...recordFixture, checked: [] }), RECORD_FIELD_NAMES.checked, OBJECT_PATTERN],
  ['null checked', prepareBody({ ...recordFixture, checked: null }), RECORD_FIELD_NAMES.checked, OBJECT_PATTERN],
  ['empty id', prepareBody({ ...recordFixture, checked: { [EMPTY_IDENTIFIER]: HASH } }), RECORD_FIELD_NAMES.checked, /empty/i],
  ['short hash', prepareBody({ ...recordFixture, checked: { [noVarIdentifier]: HASH.slice(SHORT_HASH_START_INDEX) } }), noVarFingerprintKey, /sha256|hex|fingerprint|64/i],
  ['uppercase hash', prepareBody({ ...recordFixture, checked: { [noVarIdentifier]: HASH.toUpperCase() } }), noVarFingerprintKey, /sha256|hex|fingerprint|lowercase/i],
  ['non-hex hash', prepareBody({ ...recordFixture, checked: { [noVarIdentifier]: NON_HEX_CHARACTER.repeat(HASH_LENGTH) } }), noVarFingerprintKey, /sha256|hex|fingerprint/i],
  ['non-string hash', prepareBody({ ...recordFixture, checked: { [noVarIdentifier]: NON_TEXT_FIXTURE } }), noVarFingerprintKey, /string|sha256|hex|fingerprint/i],
  ['a directory at the record path', prepareDirectory, undefined, /regular file/i],
  ['a read failure rather than absent', prepareOpenFailure(ACCESS_ERROR), undefined, new RegExp(`cannot read regular file \\(${ACCESS_ERROR}\\)`)],
  ['a descriptor close failure after the open file disappears', prepareCloseFailureAfterDisappearance, undefined, new RegExp(`descriptor close failed \\(${IO_ERROR}\\)`)],
  ['an inspection failure', prepareInspectionFailure, undefined, new RegExp(`cannot read \\(${ACCESS_ERROR}\\)`)],
  ['a standing link at the record path', prepareLink(STATE_PATH, false), undefined, LINK_OR_NONREGULAR_PATTERN],
  ['a dangling link at the record path', prepareLink(STATE_PATH, true), undefined, LINK_OR_NONREGULAR_PATTERN],
];

const assertLinkUnchanged = (root, file) => {
  assert.ok(lstatSync(file).isSymbolicLink());
  const target = join(root, LINK_TARGET);
  if (!existsSync(target)) return;
  assert.equal(readFileSync(target, UTF8), JSON.stringify(recordFixture));
};

describe('spec:kit-lint-adopt/S5 the strict record reader and atomic writer', () => {
  for (const [label, prepare] of [
    ['there is no record', doNothing],
    [`opening a record found by lstat returns ${MISSING_FILE}`, prepareOpenFailure(MISSING_FILE)],
  ]) {
    it(`reports absent when ${label}`, testRecord(({ readKitLintState }, context) => {
      const root = createDocsRoot(context);
      assert.deepEqual(readKitLintState(root, prepare(root)), { state: ABSENT_STATE });
    }));
  }

  it('reads a frozen record including an id no longer set', testRecord(({ readKitLintState }, context) => {
    const root = createDocsRoot(context);
    writeStateBody(root, recordFixture);
    const answer = readKitLintState(root);
    assert.deepEqual(answer, { state: RECORDED_STATE, record: recordFixture });
    assert.ok(Object.isFrozen(answer.record));
    assert.ok(Object.isFrozen(answer.record.checked));
  }));

  for (const [label, prepare, key, cause] of refusalCases) {
    it(`stops on ${label}`, testRecord(({ readKitLintState }, context) => {
      const root = createDocsRoot(context);
      const seams = prepare(root);
      const file = join(root, STATE_PATH);
      assertStop(readKitLintState(root, seams), { file, key, cause });
    }));
  }

  for (const dangling of [false, true]) {
    it(`refuses a ${dangling ? 'dangling' : 'standing'} link at the record path for write`, testRecord(({ writeKitLintState }, context) => {
      const root = createDocsRoot(context);
      prepareLink(STATE_PATH, dangling)(root);
      const file = join(root, STATE_PATH);
      assert.throws(() => writeKitLintState({ root, record: recordFixture }), /symlink|symbolic link/i);
      assertLinkUnchanged(root, file);
      assert.equal(existsSync(join(root, LINK_TARGET)), !dangling);
    }));
  }

  for (const [code, unsupported] of [[UNSUPPORTED_SYNC, true], [IO_ERROR, false]]) {
    it(`handles directory fsync failure ${code}`, testRecord(({ writeKitLintState }, context) => {
      const root = createDocsRoot(context);
      const file = join(root, STATE_PATH);
      const lines = [];
      const synced = [];
      const syncDirectory = (directory) => {
        synced.push(directory);
        throw createFileSystemError(code);
      };
      const writeRecord = () => writeKitLintState({ root, record: recordFixture, seams: { syncDirectory, reportError: (line) => lines.push(line) } });
      if (!unsupported) return assert.throws(writeRecord, { code });
      writeRecord();
      assert.deepEqual(synced, [dirname(file)]);
      assert.ok(lines.some((line) => line.includes(code) && line.includes(STATE_PATH)), lines.join(LINE_SEPARATOR));
    }));
  }

  it('writes exactly two-space JSON and a final newline on creation and replacement', testRecord(({ writeKitLintState }, context) => {
    const root = createDocsRoot(context);
    const file = join(root, STATE_PATH);
    for (const record of [recordFixture, nextRecord]) {
      writeKitLintState({ root, record });
      assert.equal(readFileSync(file, UTF8), serializeRecord(record));
      assert.ok(lstatSync(file).isFile());
    }
  }));

  it('publishes a flushed exclusive temporary file by rename through the atomic door', testRecord(({ writeKitLintState }, context) => {
    const root = createDocsRoot(context);
    const target = writeStateBody(root, recordFixture);
    const originalBytes = readFileSync(target);
    const temporary = [];
    const published = [];
    const synced = [];
    const writeFile = (path, ...rest) => {
      const [, options] = rest;
      assert.equal(options.flag, EXCLUSIVE_FLAG);
      assert.equal(options.flush, true);
      assert.notEqual(path, target);
      temporary.push(path);
      writeFileSync(path, ...rest);
    };
    const rename = (path, destination) => {
      assert.deepEqual(temporary, [path]);
      assert.equal(destination, target);
      assert.ok(readFileSync(target).equals(originalBytes), RECORD_CHANGED_BEFORE_PUBLICATION);
      renameSync(path, destination);
      published.push(destination);
    };
    const syncDirectory = (directory) => {
      assert.deepEqual(published, [target]);
      synced.push(directory);
    };
    writeKitLintState({ root, record: nextRecord, seams: { writeFile, rename, syncDirectory } });
    assert.deepEqual(published, [target]);
    assert.deepEqual(synced, [dirname(target)]);
    assert.equal(existsSync(temporary[FIRST_INDEX]), false);
  }));


});

const standingCases = [
  ['absent entry', () => ({}), ABSENT_STATE],
  ['regular file', (root) => {
    write(root, { path: SUPPRESSIONS_PATH, body: INVALID_JSON });
    return { readFile: refuseAccess };
  }, STANDING_STATE],
  ['directory', (root) => { mkdirSync(join(root, SUPPRESSIONS_PATH)); return {}; }, ABSENT_STATE],
  ['standing link', prepareLink(SUPPRESSIONS_PATH, false), ABSENT_STATE],
  ['dangling link', prepareLink(SUPPRESSIONS_PATH, true), ABSENT_STATE],
  ['unreadable entry', (root) => ({ lstat: refuseSuppressions(root) }), STOPPED_STATE],
];
for (const [label, prepare, state] of standingCases) {
  it(`readSuppressionsStanding answers ${state} for ${label}`, testRecord(({ readSuppressionsStanding }, context) => {
    const root = createDocsRoot(context);
    const answer = readSuppressionsStanding(root, prepare(root));
    if (state !== STOPPED_STATE) return assert.deepEqual(answer, { state });
    assertStop(answer, { file: join(root, SUPPRESSIONS_PATH), cause: accessErrorPattern });
  }));
}
