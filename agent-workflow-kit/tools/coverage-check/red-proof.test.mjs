import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  judgeProbeRuns, composeCustodyReason, classifyProbeRun, resolveBoundFile, composeResolveReason,
  GREEN_RUN, RED_RUN, NO_TEST_RUN, TIMED_OUT_RUN, SIGNALLED_RUN, NOT_STARTED_RUN, FAILED_RUN,
  RESOLVED_FILE, DELETED_FILE, UNREADABLE_FILE, REFUSED_FILE,
} from './red-proof.mjs';
import { makeTemporaryDirectory } from '../../../scripts/testing/repository-builders/index.mjs';
import { makeCodedError } from '../coverage-check-harness.test.mjs';

const RUN_COUNT = 3;
const HASH_LENGTH = 64;
const RECORDED_HASH_DIGIT = 'a';
const OTHER_HASH_DIGIT = 'b';
const recordedHash = RECORDED_HASH_DIGIT.repeat(HASH_LENGTH);
const otherHash = OTHER_HASH_DIGIT.repeat(HASH_LENGTH);
const BOUND_FILE = 'bound.test.mjs';
const MODULE_SOURCE = 'export const seeded = 1;\n';
const ABSENT_CODE = 'ENOENT';
const NOT_A_DIRECTORY_CODE = 'ENOTDIR';
const DENIED_CODE = 'EACCES';
const MISSING_COMMAND_CODE = 'ENOENT';
const BUFFER_CODE = 'ENOBUFS';
const TIMEOUT_CODE = 'ETIMEDOUT';
const KILL_SIGNAL = 'SIGKILL';
const TIMEOUT_SIGNAL = 'SIGTERM';
const ONE_RUN = 1;
const STATUS_FAILED_MESSAGE = 'status failed';
const STARTED_PROCESS_ID = 4242;
const NO_PROCESS_ID = 0;
const GREEN_STATUS = 0;
const RED_STATUS = 1;
const TAP_LINE_SEPARATOR = '\n';
const SELECTED_TEST_LINES = ['TAP version 13', 'ok 1 - selected case', '1..1', '# fail 0'];
const FAILED_TEST_LINES = ['TAP version 13', 'not ok 1 - selected case', '1..1', '# fail 1'];
const WRAPPER_ONLY_LINES = ['TAP version 13', '1..0', `ok 1 - ${BOUND_FILE}`, '# fail 0'];
const LOAD_FAILURE_LINES = ['TAP version 13', `not ok 1 - ${BOUND_FILE}`, '1..1', '# fail 1'];
const LOAD_FAILURE_CAUSE = 'exit 1';
const CHANGED_HASH_PATTERN = /hash mismatch/;
const UNREADABLE_HASH_PATTERN = /^the bound test file cannot be read$/;
const ZERO_MATCH_PATTERN = /zero-match/;
const DECLARED_RED_PATTERN = /the declared fix is red/;
const UNPROVEN_PATTERN = /no run was red/;
const NOT_REGULAR_PATTERN = /is not a regular file/;
const RESOLVED_KIND_PATTERN = /"resolved"/;

const composeTap = (lines) => lines.join(TAP_LINE_SEPARATOR);
const throwWithCode = (code) => () => { throw makeCodedError(code, code); };
const makeRuns = (kind, count = RUN_COUNT) => Array.from({ length: count }, () => ({ kind }));

const probeOutcomeCases = [
  { name: 'a run whose selected test passes', outcome: { pid: STARTED_PROCESS_ID, status: GREEN_STATUS, stdout: composeTap(SELECTED_TEST_LINES) }, expected: { kind: GREEN_RUN } },
  { name: 'a run whose selected test fails', outcome: { pid: STARTED_PROCESS_ID, status: RED_STATUS, stdout: composeTap(FAILED_TEST_LINES) }, expected: { kind: RED_RUN } },
  { name: 'a run that selects no test', outcome: { pid: STARTED_PROCESS_ID, status: GREEN_STATUS, stdout: composeTap(WRAPPER_ONLY_LINES) }, expected: { kind: NO_TEST_RUN } },
  { name: 'a run whose test file fails before any test', outcome: { pid: STARTED_PROCESS_ID, status: RED_STATUS, stdout: composeTap(LOAD_FAILURE_LINES) }, expected: { kind: FAILED_RUN, cause: LOAD_FAILURE_CAUSE } },
  { name: 'a run the timeout ended', outcome: { pid: STARTED_PROCESS_ID, status: null, signal: TIMEOUT_SIGNAL, error: makeCodedError(TIMEOUT_CODE, TIMEOUT_CODE) }, expected: { kind: TIMED_OUT_RUN } },
  { name: 'a run a signal ended', outcome: { pid: STARTED_PROCESS_ID, status: null, signal: KILL_SIGNAL }, expected: { kind: SIGNALLED_RUN, cause: KILL_SIGNAL } },
  { name: 'a run that never started', outcome: { pid: NO_PROCESS_ID, status: null, error: makeCodedError(MISSING_COMMAND_CODE, MISSING_COMMAND_CODE) }, expected: { kind: NOT_STARTED_RUN, cause: MISSING_COMMAND_CODE } },
  { name: 'a started run that ended with an error', outcome: { pid: STARTED_PROCESS_ID, status: null, error: makeCodedError(BUFFER_CODE, BUFFER_CODE) }, expected: { kind: FAILED_RUN, cause: BUFFER_CODE } },
];

const judgedRunCases = [
  { name: 'every run green', runs: makeRuns(GREEN_RUN), expected: undefined },
  { name: 'no run selected a test', runs: makeRuns(NO_TEST_RUN), expected: [ZERO_MATCH_PATTERN] },
  { name: 'every run red', runs: makeRuns(RED_RUN), expected: [/\(0\/3 green, 3 red\)/, DECLARED_RED_PATTERN] },
  { name: 'one green run beside red runs', runs: [{ kind: GREEN_RUN }, ...makeRuns(RED_RUN, RUN_COUNT - ONE_RUN)], expected: [/\(1\/3 green, 2 red\)/, DECLARED_RED_PATTERN] },
  { name: 'every run timed out', runs: makeRuns(TIMED_OUT_RUN), expected: [/\(0\/3 green, 3 timed out\)/, UNPROVEN_PATTERN], absent: [DECLARED_RED_PATTERN, ZERO_MATCH_PATTERN] },
  {
    name: 'runs that never started',
    runs: makeRuns(NOT_STARTED_RUN).map((run) => ({ ...run, cause: MISSING_COMMAND_CODE })),
    expected: [/\(0\/3 green, 3 not started \(ENOENT\)\)/, UNPROVEN_PATTERN],
    absent: [DECLARED_RED_PATTERN, ZERO_MATCH_PATTERN],
  },
  {
    name: 'a mixed outcome',
    runs: [{ kind: GREEN_RUN }, { kind: SIGNALLED_RUN, cause: KILL_SIGNAL }, { kind: FAILED_RUN, cause: BUFFER_CODE }],
    expected: [/\(1\/3 green, 1 ended by a signal \(SIGKILL\), 1 ended with an error \(ENOBUFS\)\)/, UNPROVEN_PATTERN],
    absent: [DECLARED_RED_PATTERN],
  },
];

const custodyCases = [
  { name: 'the recorded bytes', currentHash: recordedHash, expected: undefined },
  { name: 'changed bytes', currentHash: otherHash, expected: CHANGED_HASH_PATTERN },
  { name: 'an unreadable file', currentHash: null, expected: UNREADABLE_HASH_PATTERN },
];

const failingLstatCases = [
  { name: 'a vanished file', lstat: throwWithCode(ABSENT_CODE), expected: { kind: DELETED_FILE } },
  { name: 'a file under a path that is no directory', lstat: throwWithCode(NOT_A_DIRECTORY_CODE), expected: { kind: DELETED_FILE } },
  { name: 'a file whose state cannot be read', lstat: throwWithCode(DENIED_CODE), expected: { kind: UNREADABLE_FILE, cause: DENIED_CODE } },
  { name: 'a status failure with no code', lstat: () => { throw new Error(STATUS_FAILED_MESSAGE); }, expected: { kind: UNREADABLE_FILE, cause: STATUS_FAILED_MESSAGE } },
];

const RESOLVE_REASON_CASES = [
  { name: 'a deleted file', resolution: { kind: DELETED_FILE, reason: 'file "x" does not exist' }, expected: /^the bound test file was deleted — file "x" does not exist$/ },
  { name: 'an unreadable file', resolution: { kind: UNREADABLE_FILE, cause: DENIED_CODE }, expected: /^the bound test file cannot be read \(EACCES\)$/ },
  { name: 'a refused path', resolution: { kind: REFUSED_FILE, reason: '"x" is not a regular file' }, expected: /^the bound test file "x" is not a regular file$/ },
];

const assertReason = (judged, expected) => {
  if (expected === undefined) return assert.equal(judged, undefined);
  return assert.match(judged, expected);
};

describe('the red-proof arm names each probe run, each bound-file state and each custody reading by what it is', () => {
  for (const { name, outcome, expected } of probeOutcomeCases) {
    it(`probe run: ${name}`, () => {
      assert.deepEqual(classifyProbeRun({ outcome, testFile: BOUND_FILE }), expected);
    });
  }
  for (const { name, runs, expected, absent = [] } of judgedRunCases) {
    it(`judged runs: ${name}`, () => {
      const judged = judgeProbeRuns(runs);
      if (expected === undefined) return assert.equal(judged, undefined);
      for (const pattern of expected) assert.match(judged, pattern);
      for (const pattern of absent) assert.doesNotMatch(judged, pattern);
      return undefined;
    });
  }
  for (const { name, currentHash, expected } of custodyCases) {
    it(`custody: ${name}`, () => {
      assertReason(composeCustodyReason({ currentHash, fileHash: recordedHash }), expected);
    });
  }
  for (const { name, lstat, expected } of failingLstatCases) {
    it(`bound file: ${name}`, () => {
      const resolution = resolveBoundFile({ root: tmpdir(), file: BOUND_FILE }, lstat);
      assert.deepEqual({ kind: resolution.kind, cause: resolution.cause }, { cause: undefined, ...expected });
    });
  }
  it('bound file: a regular file inside the root resolves to its real path', (context) => {
    const root = makeTemporaryDirectory(context);
    writeFileSync(join(root, BOUND_FILE), MODULE_SOURCE);
    assert.deepEqual(resolveBoundFile({ root, file: BOUND_FILE }), { kind: RESOLVED_FILE, absolutePath: join(root, BOUND_FILE) });
  });
  it('bound file: a directory at the bound path is refused with its reason, its state read', (context) => {
    const root = makeTemporaryDirectory(context);
    mkdirSync(join(root, BOUND_FILE));
    const resolution = resolveBoundFile({ root, file: BOUND_FILE });
    assert.equal(resolution.kind, REFUSED_FILE);
    assert.match(resolution.reason, NOT_REGULAR_PATTERN);
  });
  for (const { name, resolution, expected } of RESOLVE_REASON_CASES) {
    it(`bound file reason: ${name}`, () => {
      assert.match(composeResolveReason(resolution), expected);
    });
  }
  it('bound file reason: a resolved file has none, and asking for one names its kind', () => {
    assert.throws(() => composeResolveReason({ kind: RESOLVED_FILE }), RESOLVED_KIND_PATTERN);
  });
});
