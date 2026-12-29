import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { DELETE_BYTE } from './codex-fixtures-harness.test.mjs';
import {
  EFFORT_SETTING, FLAG_ENABLED, INVALID_TIER_DIAGNOSTIC, PROBE_ENVIRONMENT, HARD_TIMEOUT_SETTING, HIGH_EFFORT, MODEL_SETTING,
  REVIEW_ROLE, TIER_SETTING,
  REVIEW_DEFAULT_TIMEOUT_SECONDS, uncappedExecBanner, REFUSED_EXIT, EXEC_DEFAULT_TIMEOUT_SECONDS, PRIORITY_TIER,
  CODEX_FAKE_NO_CATALOG_ENV, CODEX_FAKE_TIMEOUT_ARGUMENT_ZERO_ENV,
  TIMEOUT_PREFIX, formatExecTimeoutBannerPattern, formatInvalidSettingPattern,
} from './codex-wrapper-vocabulary.test.mjs';
import {
  EXPLICIT_RESUME_ARGUMENTS, formatResumeSessionPattern,
  RESUME_SESSION, SUCCESS,
  codexManifest, createWrapperSuite, joinPath, assertSuccess, readOptionalFile, readPostureBanner, readReviewReceipts,
  runExec, runReview, writeFakeCommands, writeFakeTimeout,
} from './codex-wrapper-harness.test.mjs';

const { makeSandbox, makeBareSandbox, makeReviewSandbox, buildUncappedPath } = createWrapperSuite();
const RELATIVE_BINARY_DIRECTORY = 'relbin';
const CAPPING_BINARY_CAPTURE_FILE = 'timeout-argv0';
const INVALID_TIMEOUT_VALUE = 'nonsense';
const defaultExecTimeoutBanner = formatExecTimeoutBannerPattern(`${EXEC_DEFAULT_TIMEOUT_SECONDS}s`);
const invalidTimeoutDiagnostic = formatInvalidSettingPattern(INVALID_TIMEOUT_VALUE, HARD_TIMEOUT_SETTING);
const defaultReviewTimeoutSuffix = new RegExp(`${TIMEOUT_PREFIX}${REVIEW_DEFAULT_TIMEOUT_SECONDS}s$`);

const HOSTILE_MODEL = 'we"ird \\ mo"del';
const CONTROL_MODEL = 'gpt-6.1-sol';
const CONTROL_START_BYTE = 1;
const CONTROL_EFFORT_BYTE = 2;
const CONTROL_TIER_BYTE = 3;
const CONTROL_TIMEOUT_BYTE = 4;
const CONTROL_DIAGNOSTIC = /control/i;
const execControlFields = [
  [MODEL_SETTING, CONTROL_MODEL, CONTROL_START_BYTE],
  [EFFORT_SETTING, HIGH_EFFORT, CONTROL_EFFORT_BYTE],
  [TIER_SETTING, PRIORITY_TIER, CONTROL_TIER_BYTE],
  [HARD_TIMEOUT_SETTING, String(EXEC_DEFAULT_TIMEOUT_SECONDS), CONTROL_TIMEOUT_BYTE],
  [MODEL_SETTING, CONTROL_MODEL, DELETE_BYTE],
];
const SHADOW_CASES = [
  ['an EXPORTED shell function shadowing timeout never fools the banner (type -P discipline)', { 'BASH_FUNC_timeout%%': '() { return ' + SUCCESS + '; }' }],
  ['an EXPORTED `type` function faking a path never fools the resolver (builtin type discipline)', { 'BASH_FUNC_type%%': '() { echo /fake/timeout; }' }],
];

const makeControlFixture = () => {
  const fixture = makeBareSandbox();
  writeFakeCommands(fixture);
  return fixture;
};
const assertControlRefusal = (execution) => {
  assert.equal(execution.status, REFUSED_EXIT, execution.stderr);
  assert.deepEqual(execution.phases, [], 'no codex phase runs before the control-byte refusal');
  assert.match(execution.stderr, CONTROL_DIAGNOSTIC);
};

describe('codex-exec.sh — dispatch-posture labeling (D5, AD-061)', () => {
  it('a resume banner carries the RESOLVED session id (explicit --resume)', () => {
    const execution = runExec(makeSandbox(), { argumentsList: EXPLICIT_RESUME_ARGUMENTS });
    assertSuccess(execution);
    assert.match(readPostureBanner(execution, { unique: true }), formatResumeSessionPattern(RESUME_SESSION));
  });

  for (const [key, postureValue, controlByte] of execControlFields) {
    it(`${key} with control byte ${controlByte} refuses before any codex phase`, () => {
      const environmentOverrides = { [key]: postureValue + String.fromCharCode(controlByte) };
      const execution = runExec(makeControlFixture(), { environment: environmentOverrides });
      assertControlRefusal(execution);
    });
  }

  for (const [title, environmentOverrides] of SHADOW_CASES) {
    it(title, () => {
      const fixture = makeSandbox();
      const execution = runExec(fixture, { path: buildUncappedPath(fixture), environment: environmentOverrides });
      assertSuccess(execution);
      assert.match(execution.stderr, uncappedExecBanner);
    });
  }

  it('a RELATIVE PATH entry still yields an ABSOLUTE capping binary (the stub sees an absolute $0)', () => {
    const fixture = makeSandbox();
    const directory = join(fixture.repository, RELATIVE_BINARY_DIRECTORY);
    mkdirSync(directory);
    writeFakeTimeout(directory);
    const invocationPathFile = join(fixture.root, CAPPING_BINARY_CAPTURE_FILE);
    const execution = runExec(fixture, {
      path: joinPath(RELATIVE_BINARY_DIRECTORY, buildUncappedPath(fixture)), environment: { [CODEX_FAKE_TIMEOUT_ARGUMENT_ZERO_ENV]: invocationPathFile },
    });
    assertSuccess(execution);
    assert.match(execution.stderr, defaultExecTimeoutBanner);
    const cappingBinaryPath = readOptionalFile(invocationPathFile).trim();
    assert.ok(isAbsolute(cappingBinaryPath), `the fake must be invoked by absolute path, got ${JSON.stringify(cappingBinaryPath)}`);
  });
});

const reviewControlFields = [
  ['a posture value carrying CONTROL BYTES refuses before any codex phase', MODEL_SETTING, CONTROL_MODEL, CONTROL_START_BYTE],
  ['a CODEX_HARD_TIMEOUT carrying CONTROL BYTES refuses before any codex phase', HARD_TIMEOUT_SETTING, String(REVIEW_DEFAULT_TIMEOUT_SECONDS), CONTROL_START_BYTE],
  ['a DEL (0x7f) byte in a banner field refuses before any codex phase like the C0 range', MODEL_SETTING, CONTROL_MODEL, DELETE_BYTE],
  ['a CODEX_SERVICE_TIER carrying a control byte refuses before any codex phase and without a tier warning', TIER_SETTING, PRIORITY_TIER, CONTROL_START_BYTE],
];

const assertReviewControlRefusal = ({ key, postureValue, controlByte }) => {
  const fixture = makeControlFixture();
  const execution = runReview(fixture, { environment: { [key]: postureValue + String.fromCharCode(controlByte) } });
  assertControlRefusal(execution);
  assert.deepEqual(readReviewReceipts(fixture), []);
  assert.doesNotMatch(execution.stderr, INVALID_TIER_DIAGNOSTIC);
};

describe('codex-review.sh — dispatch-posture labeling (D5)', () => {
  it('emits exactly one posture banner and records the dispatched posture', () => {
    const fixture = makeReviewSandbox();
    const execution = runReview(fixture);
    assertSuccess(execution);
    readPostureBanner(execution, { role: REVIEW_ROLE, unique: true });
    const [receipt] = readReviewReceipts(fixture);
    assert.deepEqual(receipt.posture, codexManifest.posture);
  });

  it('a HOSTILE model string (quotes + backslash) rides the receipt strictly JSON-encoded (probe lane)', () => {
    const fixture = makeReviewSandbox();
    const execution = runReview(fixture, { environment: { ...PROBE_ENVIRONMENT, [MODEL_SETTING]: HOSTILE_MODEL, [CODEX_FAKE_NO_CATALOG_ENV]: FLAG_ENABLED } });
    assertSuccess(execution);
    const [receipt] = readReviewReceipts(fixture);
    assert.equal(receipt.posture.model, HOSTILE_MODEL);
    assert.equal(receipt.probe, true);
  });

  it('an INVALID effective CODEX_HARD_TIMEOUT (env — the closed aw_settings_valid bypass) warns and the banner prints the default', () => {
    const execution = runReview(makeReviewSandbox(), { environment: { [HARD_TIMEOUT_SETTING]: INVALID_TIMEOUT_VALUE } });
    assertSuccess(execution);
    assert.match(execution.stderr, invalidTimeoutDiagnostic);
    assert.match(readPostureBanner(execution, { role: REVIEW_ROLE, unique: true }), defaultReviewTimeoutSuffix);
  });

  for (const [title, key, postureValue, controlByte] of reviewControlFields) {
    it(title, () => assertReviewControlRefusal({ key, postureValue, controlByte }));
  }
});
