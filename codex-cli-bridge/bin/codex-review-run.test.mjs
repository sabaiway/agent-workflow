import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { RECURSIVE, NEWLINE } from './codex-fixtures-harness.test.mjs';
import {
  FLAG_ENABLED, HARD_TIMEOUT_FOR_TEST, ignoreUserConfiguration, MISSING_FINAL_MESSAGE,
  NON_LINUX_SYSTEM, PROBE_ENVIRONMENT, sessionLineDiagnostic, TURN_COMPLETED,
  USAGE_DIAGNOSTIC, COMMAND_NOT_FOUND_EXIT, DEFAULT_CODEX_HOME_DIRECTORY,
  HARD_TIMEOUT_SETTING, NODE_COMMAND, PLAN_MODE, CODE_MODE, NONCE_OPTION, REVIEW_ROLE,
  VERDICT_REFUSED_EXIT, PROBE_NOTICE, REFUSED_EXIT, FORCED_KILL_EXIT,
  FAKE_UNAME_ENV,
  cleanOutputArgument, jsonArgument, hideReasoningArgument, THREAD_STARTED, SESSION_SIDECAR, EFFORT_SETTING, LOW_EFFORT,
  CODEX_HOME_ENV, commonPreflightRows,
  HOME_DIRECTORY,
  PATH_ENV, CODEX_FAKE_EXIT_ENV, CODEX_FAKE_NO_OUT_ENV, CODEX_FAKE_NO_THREAD_ENV,
  formatArgumentLinePattern,
  REVIEW_FAILURE_TEXT, VERSION_FLAG,
  NODE_MODULES_DIRECTORY, NODE_FLOOR_MAJOR, NODE_FLOOR_MINOR, NODE_FLOOR_VERSION,
} from './codex-wrapper-vocabulary.test.mjs';
import {
  EMPTY, ENCODING, REVIEW_PLAN_ARGUMENTS, SUCCESS,
  assertDelegationTimeout, assertForcedKill, assertPreSpendRefusal, configureDelegationTimeout, createWrapperSuite, finalMessagePattern, joinPath,
  readCapturedEnvironment, reviewWrapperPath, runReview, writeExecutable,
  missingAgentsDiagnostic, assertSuccess, BILLING_CAPTURE_KEYS, BILLING_KEYS, captureKeyUnset,
  FAKE_DELEGATION_FAILURE_EXIT, PREFLIGHT_KIND, readReviewReceipts, escapeRegex,
  sessionDiagnostic,
  formatDelegationFailurePattern,
} from './codex-wrapper-harness.test.mjs';

const { makeReviewSandbox, getPathFarm, buildUncappedPath, preparePreflight } = createWrapperSuite();
const outdatedFloorPattern = new RegExp(String.raw`\bNode(?:\.js)?\s*(?:>=\s*|\u2265\s*)?${NODE_FLOOR_MAJOR}(?!\.${NODE_FLOOR_MINOR}\b)(?=\D|$)`);
const nodeFloorDiagnostic = new RegExp(String.raw`family floor[^\n]*Node[^\n]*${escapeRegex(NODE_FLOOR_VERSION)}\b`);
const reviewFailureDiagnostic = formatDelegationFailurePattern(REVIEW_FAILURE_TEXT);
const missingNodeDiagnostic = new RegExp(`'${NODE_COMMAND}' is not on ${PATH_ENV}`);

const BELOW_NODE_FLOOR_WARNING = /below the family floor/;
const NO_TIMEOUT_REFUSAL = /hard-timeout preflight fails CLOSED/;
const NODE_VERSIONS = [['v22.3.0', false], ['v22.20.0', false], ['v22.21.0', true], ['v23.0.0', true]];
const BRIDGE_MARKDOWN = '.md';
const BRIDGE_ENTRY = /^bin\/[^/]+\.sh$/;

const configureVersion = (fixture, nodeVersion) => {
  const nodeExecutable = process.execPath.replaceAll("'", "'\\''");
  writeExecutable(join(fixture.binaryDirectory, NODE_COMMAND), `#!/bin/sh\nif [ "$1" = ${VERSION_FLAG} ]; then echo ${nodeVersion}; else exec '${nodeExecutable}' "$@"; fi\n`);
};

const assertNodeVersion = (nodeVersion, admitted) => {
  const fixture = makeReviewSandbox();
  configureVersion(fixture, nodeVersion);
  const path = joinPath(fixture.binaryDirectory, fixture.cappingDirectory, getPathFarm([NODE_COMMAND]));
  const execution = runReview(fixture, { path });
  if (!admitted) {
    assertPreSpendRefusal(execution, { status: COMMAND_NOT_FOUND_EXIT, diagnostic: nodeFloorDiagnostic });
    return;
  }
  assert.equal(execution.status, SUCCESS, execution.stderr);
  assert.doesNotMatch(execution.stderr, BELOW_NODE_FLOOR_WARNING);
  assert.notEqual(execution.capturedInput, EMPTY, 'codex runs after the floor check');
};

const listOutdatedFloor = (root, path) => readFileSync(join(root, path), ENCODING).split(NEWLINE)
  .flatMap((line, index) => outdatedFloorPattern.test(line) ? [`${path}:${index + 1}: ${line}`] : []);
const findOutdatedFloors = () => {
  const root = dirname(dirname(reviewWrapperPath));
  const paths = readdirSync(root, RECURSIVE).filter((path) =>
    !path.split('/').includes(NODE_MODULES_DIRECTORY) && (path.endsWith(BRIDGE_MARKDOWN) || BRIDGE_ENTRY.test(path)));
  return paths.flatMap((path) => listOutdatedFloor(root, path));
};

describe('codex-review.sh — the probe one-off (1.1)', () => {
  it('CODEX_PROBE=1 runs a one-off effort and warns', () => {
    const execution = runReview(makeReviewSandbox(), { environment: { ...PROBE_ENVIRONMENT, [EFFORT_SETTING]: LOW_EFFORT } });
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.match(execution.stderr, PROBE_NOTICE);
  });
});

describe('codex-review.sh — subscription / config isolation (invariant)', () => {
  it('clears every *_API_KEY + OPENAI_BASE_URL and passes --ignore-user-config', () => {
    const execution = runReview(makeReviewSandbox(), { environment: BILLING_KEYS });
    assert.equal(execution.status, SUCCESS, execution.stderr);
    for (const key of BILLING_CAPTURE_KEYS) assert.match(execution.capturedEnvironment, formatArgumentLinePattern(`${key}=${captureKeyUnset}`));
    assert.match(execution.capturedArgumentText, ignoreUserConfiguration);
  });
});

describe('codex-review.sh — hard timeout (1.3)', () => {
  it('passes the configured cap to review delegation and reports exit 124', () => {
    const fixture = makeReviewSandbox();
    const environment = configureDelegationTimeout(fixture);
    const execution = runReview(fixture, { environment: { ...environment, [HARD_TIMEOUT_SETTING]: HARD_TIMEOUT_FOR_TEST, [FAKE_UNAME_ENV]: NON_LINUX_SYSTEM } });
    assertDelegationTimeout(execution, { environment, duration: HARD_TIMEOUT_FOR_TEST, role: REVIEW_ROLE });
  });

  it('a codex that ends with 137 keeps 137 and prints only the forced-kill lines: a wrapper that still names the cap is caught', () => {
    const execution = runReview(makeReviewSandbox(), { environment: { [CODEX_FAKE_EXIT_ENV]: String(FORCED_KILL_EXIT) } });
    assertForcedKill(execution, REVIEW_ROLE);
  });

  it('fails CLOSED when neither timeout nor gtimeout is on PATH — refuses by name, codex never runs', () => {
    const fixture = makeReviewSandbox();
    const path = buildUncappedPath(fixture);
    assertPreSpendRefusal(runReview(fixture, { path }), { status: COMMAND_NOT_FOUND_EXIT, diagnostic: NO_TIMEOUT_REFUSAL });
  });

});

describe('checks the numeric Node 22.21 floor before any run and in shipped text spec:jev-judge/S10', () => {
  it('missing node refuses before any run', () => {
    const fixture = makeReviewSandbox();
    const path = joinPath(fixture.binaryDirectory, fixture.cappingDirectory, getPathFarm([NODE_COMMAND]));
    assertPreSpendRefusal(runReview(fixture, { path }), { status: COMMAND_NOT_FOUND_EXIT, diagnostic: missingNodeDiagnostic });
  });

  for (const [nodeVersion, admitted] of NODE_VERSIONS) it(nodeVersion, () => assertNodeVersion(nodeVersion, admitted));

  it('Markdown and bin/*.sh name the full floor', () => {
    assert.deepEqual(findOutdatedFloors(), [], 'every shipped floor names the minor 21');
  });
});

const preflightRows = [
  ...commonPreflightRows,
  { title: 'STOPs (exit 2) when there is no root AGENTS.md', kind: PREFLIGHT_KIND.agents, status: REFUSED_EXIT, diagnostic: missingAgentsDiagnostic },
];

describe('codex-review.sh — environment preflight (fail fast, before a run)', () => {
  for (const row of preflightRows) {
    it(row.title, () => {
      const { fixture, options } = preparePreflight({ kind: row.kind, role: REVIEW_ROLE });
      assertPreSpendRefusal(runReview(fixture, options), row);
    });
  }
});

const RELATIVE_CODEX_HOME = 'rel/' + DEFAULT_CODEX_HOME_DIRECTORY;
const REPOSITORY_KEY = 'repository';
const HOME_ROWS = [
  ['resolves a bare ~ in CODEX_HOME to HOME', '~', HOME_DIRECTORY, EMPTY],
  ['resolves a literal ~/ in CODEX_HOME against HOME, not $PWD', '~/' + DEFAULT_CODEX_HOME_DIRECTORY, HOME_DIRECTORY, DEFAULT_CODEX_HOME_DIRECTORY],
  ['anchors a relative CODEX_HOME to $PWD', RELATIVE_CODEX_HOME, REPOSITORY_KEY, RELATIVE_CODEX_HOME],
];

describe('codex-review.sh — CODEX_HOME resolution arms (1.5)', () => {
  for (const [title, input, base, suffix] of HOME_ROWS) {
    it(title, () => {
      const fixture = makeReviewSandbox({ isolatedHome: true });
      const execution = runReview(fixture, { environment: { [CODEX_HOME_ENV]: input } });
      assertSuccess(execution);
      assert.equal(readCapturedEnvironment(execution, CODEX_HOME_ENV), join(fixture[base], suffix), title);
    });
  }
});

const UNKNOWN_REVIEW_MODE = 'unsupported-mode';
const MISSING_PLAN_FILE = 'nope.md';
const TRAILING_PLAN_ARGUMENTS = ['extra', 'junk'];
const modeRows = [
  ['unknown mode prints usage and STOPs (exit 2)', [UNKNOWN_REVIEW_MODE], new RegExp(String.raw`usage: .* ${PLAN_MODE} <plan-file> \[${NONCE_OPTION} <n>\] \| ${CODE_MODE} \[${NONCE_OPTION} <n>\]`)],
  ['no mode prints usage and STOPs (exit 2)', [], USAGE_DIAGNOSTIC],
  ['plan mode: STOPs (exit 2) when the plan file is missing', [PLAN_MODE, MISSING_PLAN_FILE], new RegExp(`plan file '${escapeRegex(MISSING_PLAN_FILE)}' not found`)],
  ['plan mode: STOPs (exit 2) on unexpected trailing arguments', [...REVIEW_PLAN_ARGUMENTS, ...TRAILING_PLAN_ARGUMENTS], new RegExp(`unexpected arguments after plan file: ${escapeRegex(TRAILING_PLAN_ARGUMENTS.join(' '))}`)],
];

describe('codex-review.sh — mode dispatch & plan validation', () => {
  for (const [title, argumentsList, diagnostic] of modeRows) {
    it(title, () => assertPreSpendRefusal(runReview(makeReviewSandbox(), { argumentsList }), { status: REFUSED_EXIT, diagnostic }));
  }
});

const captureFlags = [cleanOutputArgument, jsonArgument, hideReasoningArgument];

describe('codex-review.sh — clean output + session capture (1.2)', () => {
  const capture = { fixture: undefined, execution: undefined };
  before(() => {
    capture.fixture = makeReviewSandbox();
    capture.execution = runReview(capture.fixture);
    assertSuccess(capture.execution);
  });

  it('prints ONLY the final findings, not the JSON event stream', () => {
    assert.match(capture.execution.stdout, finalMessagePattern);
    assert.doesNotMatch(capture.execution.stdout, THREAD_STARTED);
  });
  it('passes the clean-output flags to codex', () => {
    for (const flag of captureFlags) assert.match(capture.execution.capturedArgumentText, flag);
  });
  it('surfaces the session id on STDERR only — never the shared resume sidecar', () => {
    assert.match(capture.execution.stderr, sessionDiagnostic);
    assert.doesNotMatch(capture.execution.stdout, sessionLineDiagnostic);
    assert.equal(existsSync(join(capture.fixture.repository, SESSION_SIDECAR)), false);
  });
  it('on a codex failure, prints the trace tail on stderr, exits with the codex status and writes no receipt', () => {
    const fixture = makeReviewSandbox();
    const execution = runReview(fixture, { environment: { [CODEX_FAKE_EXIT_ENV]: String(FAKE_DELEGATION_FAILURE_EXIT) } });
    assert.equal(execution.status, FAKE_DELEGATION_FAILURE_EXIT);
    assert.match(execution.stderr, reviewFailureDiagnostic);
    assert.match(execution.stderr, TURN_COMPLETED);
    assert.deepEqual(readReviewReceipts(fixture), []);
  });
});

describe('codex-review.sh — output edge cases', () => {
  it('warns and prints the trace tail when codex writes no final-message file (then fails the D4 arm)', () => {
    const execution = runReview(makeReviewSandbox(), { environment: { [CODEX_FAKE_NO_OUT_ENV]: FLAG_ENABLED } });
    assert.equal(execution.status, VERDICT_REFUSED_EXIT, execution.stderr);
    assert.match(execution.stderr, MISSING_FINAL_MESSAGE);
    assert.match(execution.stdout, TURN_COMPLETED);
  });

  it('prints no session line when codex emits no thread id', () => {
    const execution = runReview(makeReviewSandbox(), { environment: { [CODEX_FAKE_NO_THREAD_ENV]: FLAG_ENABLED } });
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.doesNotMatch(execution.stderr, sessionLineDiagnostic);
    assert.match(execution.stdout, finalMessagePattern);
  });
});
