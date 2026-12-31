import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DELETE_BYTE, escapeByte, isRoot, NEWLINE, NO_FILE_ACCESS, NUL_BYTE, openSuiteScopes } from './codex-fixtures-harness.test.mjs';
import { runExtractedBash } from './codex-source-extract.test.mjs';
import {
  CODE_MODE, CODEX_FAKE_EXIT_ENV, COMMAND_NOT_FOUND_EXIT, COMPLETED_ITEM, ERROR_LABEL, EXEC_NAME, EXEC_ROLE, FAKE_POST_TURN_EVENTS_ENV, FAKE_PRE_TURN_EVENTS_ENV,
  FAKE_SCHEMA_FAILURE_ENV, FAKE_SCHEMA_PRE_TURN_EVENTS_ENV, FAKE_UNAME_ENV, FLAG_ENABLED, HELP, HIGH_EFFORT, HOST_PROFILE_MODEL, ITEM_COMPLETED, LOCALE_OVERRIDE_ENV,
  MODEL_FLAG, MODEL_SETTING, NONCE_OPTION, NON_LINUX_SYSTEM, PROBE_NONCE, REVIEW_NAME, REVIEW_ROLE, SANDBOX_FLAG, SESSION_SIDECAR,
  SHIP_VERDICT, SHIP_VERDICT_VALUE, TASK_FILE, TIMEOUT_EXIT, WAITING_CHANGE_FILE,
} from './codex-wrapper-vocabulary.test.mjs';
import {
  AGENT_MESSAGE_ITEM_TYPE, assertPreSpendRefusal, assertReviewReceiptKeys, assertSuccess, BACKEND, createWrapperSuite, DEFAULT_SESSION, EMPTY, ENCODING, escapeRegex, EXEC_RECEIPT_KEYS, execWrapperPath,
  EXPLICIT_RESUME_ARGUMENTS, FAKE_DELEGATION_FAILURE_EXIT, FINAL_MESSAGE, formatCommandItem, formatItem, GIT_DIRECTORY, hashBytes, PENDING_TEXT, readExecReceipt,
  readPostureBanner, readReviewReceipts, REVIEW_DEFAULT_ARGUMENTS, REVIEW_SCHEMA_ENV, reviewWrapperPath, SIDECAR_SESSION, SUCCESS, SUCCESS_OUTCOME,
  TERMINAL_STATE, TRACE_ITEM_IDENTIFIER, TURN_STARTED_EVENT, writeApprovedProbeTask, writeSession, writeSettings,
} from './codex-wrapper-harness.test.mjs';
import {
  copyLinkedWrapper, DEFAULT_PERMISSIONS_KEY, formatUnrecognizedFilesystemPath, JEV_PROFILE_NAME, MODEL_REPORT_SCRIPT, PROFILE_REFUSED_EXIT, readArgumentOverrides,
  ROOT_PERMISSION, runJev,
} from './codex-jev-harness.test.mjs';

const SCOPE_NAME = 'codex-model-report';
const { repositoryScope, temporaryDirectory, profileSkip } = await openSuiteScopes(SCOPE_NAME);
const { makeSandbox, makeReviewSandbox } = createWrapperSuite();

const REPORT_PREFIX = 'agent model report: ';
const NO_CHANGE = 'the CLI reports no model it ran on, and no change of model';
const UNREADABLE_STREAM = "the run's stream could not be read";
const ASKED_MODEL = 'gpt-asked';
const formatReport = ({ wrapper = EXEC_NAME, model = ASKED_MODEL, outcome }) => `${REPORT_PREFIX}${wrapper}, asked for ${model}; ${outcome}`;
const formatChange = (message) => `the CLI reports a change of model: ${message}`;

const REROUTE_WORDS = 'model rerouted: ';
const REROUTE_ARROW = ' -> ';
const OTHER_MODEL = 'gpt-other';
const REROUTE_MESSAGE = `${REROUTE_WORDS}${ASKED_MODEL}${REROUTE_ARROW}${OTHER_MODEL} (HighRiskCyberActivity)`;
const QUOTED_MESSAGE = `${REROUTE_WORDS}${OTHER_MODEL}${REROUTE_ARROW}\\"gpt-third\\" \\\\`;
const ITEM_OPENING = `{"type":"${ITEM_COMPLETED}","item":{"type":"${ERROR_LABEL}","message":"`;
const ITEM_END = '"}}';
const formatRawItem = (message) => ITEM_OPENING + message + ITEM_END;
const formatErrorItem = (message) => formatItem({ id: TRACE_ITEM_IDENTIFIER, type: ERROR_LABEL, message });
const formatStream = (...lines) => lines.map((line) => line + NEWLINE).join(EMPTY);
const rerouteItem = formatErrorItem(REROUTE_MESSAGE);
const extendItemIdentifier = (ending) => rerouteItem.replace(TRACE_ITEM_IDENTIFIER, TRACE_ITEM_IDENTIFIER + ending);

const ACCENTED_LETTER_CODE = 233;
const nulByte = String.fromCharCode(NUL_BYTE);
const deleteByte = String.fromCharCode(DELETE_BYTE);
const accentedLetter = String.fromCharCode(ACCENTED_LETTER_CODE);

const reportScript = join(dirname(execWrapperPath), MODEL_REPORT_SCRIPT);
const CALLER_WENT_ON = 'the caller went on';
const reportCaller = [
  'set -euo pipefail',
  `{ export ${LOCALE_OVERRIDE_ENV}=C.UTF-8; } 2>/dev/null`,
  'source "$1"',
].join(NEWLINE);
const STREAM_DIRECTORY_PREFIX = 'stream-';
const STREAM_FILE = 'events.jsonl';
const makeStreamPath = () => join(mkdtempSync(join(temporaryDirectory, STREAM_DIRECTORY_PREFIX)), STREAM_FILE);
const callReport = (stream, { model = ASKED_MODEL, setup = EMPTY } = {}) => {
  const { status, stdout, stderr } = runExtractedBash({
    source: { file: MODEL_REPORT_SCRIPT, text: reportCaller },
    call: [setup, 'report_codex_model "$2" "$3" "$4"', `printf '%s\\n' '${CALLER_WENT_ON}'`].join(NEWLINE),
    argumentsList: [reportScript, EXEC_NAME, model, stream],
  });
  return { status, stdout, stderr };
};
const callReportOver = (content, options) => {
  const stream = makeStreamPath();
  writeFileSync(stream, content);
  return callReport(stream, options);
};
const assertReported = (execution, lines) => assert.deepEqual(execution, { status: SUCCESS, stdout: CALLER_WENT_ON + NEWLINE, stderr: formatStream(...lines) });

const changedRows = [
  { title: 'a scan that stops at turn.started, drops a repeat, needs an id or ends a message at an escaped quote',
    content: formatStream(rerouteItem, TURN_STARTED_EVENT, formatRawItem(QUOTED_MESSAGE), rerouteItem), messages: [REROUTE_MESSAGE, QUOTED_MESSAGE, REROUTE_MESSAGE] },
  { title: 'a scan that refuses a DEL byte, which JSON lets stand raw, in the id',
    content: formatStream(extendItemIdentifier(deleteByte)), messages: [REROUTE_MESSAGE] },
];

describe('every reroute item of a codex stream gives its change line — spec:bridge-model-report/S1', () => {
  for (const { title, content, messages } of changedRows) {
    it(`${title} is caught`, () => assertReported(callReportOver(content), messages.map((message) => formatReport({ outcome: formatChange(message) }))));
  }
});

const LOG_PREFIX = '2026-12-29T00:00:00Z WARN codex_core: ';
const FALLBACK_WARNING = 'This request was flagged for possible cybersecurity risk and went to a fallback model.';
const unchangedRows = [
  ['a match of the words in a command output', formatStream(formatCommandItem({ output: rerouteItem, exitCode: SUCCESS, status: COMPLETED_ITEM }))],
  ['a match of the words in the final message', formatStream(formatItem({ id: TRACE_ITEM_IDENTIFIER, type: AGENT_MESSAGE_ITEM_TYPE, text: REROUTE_MESSAGE }))],
  ['a match away from the start of a line', formatStream(LOG_PREFIX + rerouteItem)],
  ['a match of the words later in an error message', formatStream(formatErrorItem(`the server said ${REROUTE_MESSAGE}`))],
  ['a reader that drops a NUL byte from the opening', formatStream(rerouteItem.replace(ERROR_LABEL, `err${nulByte}or`))],
  ['a reader that marks a NUL byte inside the id', formatStream(extendItemIdentifier(nulByte))],
  ['a reader that takes a NUL byte after a backslash inside the id', formatStream(extendItemIdentifier(`\\${nulByte}`))],
  ['a match of a part of the opening', ITEM_OPENING + REROUTE_WORDS.trimEnd()],
  ['a match of any error item', formatStream(formatErrorItem(FALLBACK_WARNING))],
  ['an empty stream taken for an unreadable one', EMPTY],
];

describe('a codex stream that names no change gives the one no-change line — spec:bridge-model-report/S2', () => {
  for (const [title, content] of unchangedRows) {
    it(`${title} is caught`, () => assertReported(callReportOver(content), [formatReport({ outcome: NO_CHANGE })]));
  }
});

const VALUE_LIMIT = 200;
const CUT_MARK = '...';
const FILL = 'x';
const UNPRINTABLE_MODEL_START = '??';
const UNPRINTABLE_MESSAGE_START = `${REROUTE_WORDS}???`;
const modelFill = FILL.repeat(VALUE_LIMIT - UNPRINTABLE_MODEL_START.length);
const messageFill = FILL.repeat(VALUE_LIMIT - UNPRINTABLE_MESSAGE_START.length);
const wholeModel = accentedLetter + modelFill;
const wholeMessage = REROUTE_WORDS + nulByte + accentedLetter + messageFill;
const shownModel = UNPRINTABLE_MODEL_START + modelFill;
const shownMessage = UNPRINTABLE_MESSAGE_START + messageFill;
const CUT_MESSAGE = `${REROUTE_WORDS}${ASKED_MODEL}${REROUTE_ARROW}gpt-\\`;
const valueRows = [
  { title: 'a scan that needs a line end, a closing quote or a finished escape', content: ITEM_OPENING + CUT_MESSAGE,
    model: ASKED_MODEL, expected: { model: ASKED_MODEL, message: CUT_MESSAGE } },
  { title: 'a raw control byte, one mark per letter or a dropped NUL byte', model: `gpt-${accentedLetter}${escapeByte}~`,
    content: formatStream(formatRawItem(`${REROUTE_WORDS}a${escapeByte}b${deleteByte}c${accentedLetter}d${nulByte}e ~`)),
    expected: { model: 'gpt-???~', message: `${REROUTE_WORDS}a?b?c??d?e ~` } },
  { title: 'a cut one byte early', model: wholeModel, content: formatStream(formatRawItem(wholeMessage)),
    expected: { model: shownModel, message: shownMessage } },
  { title: 'a cut one byte late or a length that counts letters or skips a NUL byte', model: wholeModel + FILL, content: formatStream(formatRawItem(wholeMessage + FILL)),
    expected: { model: shownModel + CUT_MARK, message: shownMessage + CUT_MARK } },
];

describe('how a model and a message are printed — spec:bridge-model-report/S3', () => {
  for (const { title, model, content, expected } of valueRows) {
    it(`${title} is caught`, () => {
      assertReported(callReportOver(content, { model }), [formatReport({ model: expected.model, outcome: formatChange(expected.message) })]);
    });
  }
});

const writeRerouteStream = (file) => writeFileSync(file, formatStream(rerouteItem));
const makeUnreadable = (file) => {
  writeRerouteStream(file);
  chmodSync(file, NO_FILE_ACCESS);
};
// Bash hands every external command to this hook, so whichever one reads the stream gives its output and then fails.
const failStreamReaders = [
  'stream="$4"',
  'host_path="$PATH"',
  'PATH=/absent',
  'command_not_found_handle() {',
  '  local operand reader_status=0',
  '  for operand in /dev/stdin "$@"; do',
  '    if [[ "$operand" -ef "$stream" ]]; then reader_status=2; fi',
  '  done',
  '  PATH="$host_path" "$@" || return',
  '  return "$reader_status"',
  '}',
].join(NEWLINE);
const unreadableRows = [
  { title: 'an absent stream taken for one that names no change' },
  { title: 'a folder taken for a stream', prepare: (file) => mkdirSync(file) },
  { title: 'a refused read taken for an empty stream', prepare: makeUnreadable, skip: isRoot },
  { title: 'a change line printed before the read has reached its end', prepare: writeRerouteStream, setup: failStreamReaders },
];
const readableRows = [
  { title: 'a stream that names a change twice', prepare: (file) => writeFileSync(file, formatStream(rerouteItem, rerouteItem)) },
  { title: 'an empty stream', prepare: (file) => writeFileSync(file, EMPTY) },
];
const lostOutputRows = [
  ['a print that fails on a closed standard error', 'exec 2>&-'],
  ['a print that is killed on a pipe whose reader has gone', ['exec 2> >(:)', 'wait "$!" 2>/dev/null || :'].join(NEWLINE)],
];
const callOverRow = ({ prepare, setup = EMPTY }, loseOutput = EMPTY) => {
  const stream = makeStreamPath();
  prepare?.(stream);
  return callReport(stream, { setup: [setup, loseOutput].join(NEWLINE) });
};

describe('a codex stream that cannot be read never stops the caller — spec:bridge-model-report/S4', () => {
  for (const row of unreadableRows) {
    it(`${row.title} is caught`, { skip: row.skip }, () => assertReported(callOverRow(row), [formatReport({ outcome: UNREADABLE_STREAM })]));
  }
  for (const [title, loseOutput] of lostOutputRows) {
    for (const row of [...unreadableRows, ...readableRows]) {
      it(`${title} is caught over ${row.title}`, { skip: row.skip }, () => assertReported(callOverRow(row, loseOutput), []));
    }
  }
});

const RUN_MODEL = HOST_PROFILE_MODEL;
const RUN_POSTURE = { model: RUN_MODEL, effort: HIGH_EFFORT, tier: null };
const RUN_SETTING = `${MODEL_SETTING}=${RUN_MODEL}${NEWLINE}`;
const FINAL_MESSAGE_TEXT = FINAL_MESSAGE + NEWLINE;
const FINAL_REVIEW_TEXT = FINAL_MESSAGE_TEXT + SHIP_VERDICT + NEWLINE;
const readSidecar = ({ repository }) => readFileSync(join(repository, SESSION_SIDECAR), ENCODING);
const assertExecKept = ({ repository }, { stdout }) => {
  assert.equal(stdout, FINAL_MESSAGE_TEXT);
  const receipt = readExecReceipt(join(repository, GIT_DIRECTORY), PROBE_NONCE);
  assert.deepEqual(Object.keys(receipt), EXEC_RECEIPT_KEYS);
  const { state, sessionId, exitStatus, outcome, reportDigest, posture } = receipt;
  assert.deepEqual({ state, sessionId, exitStatus, outcome, reportDigest, posture }, {
    state: TERMINAL_STATE, sessionId: DEFAULT_SESSION, exitStatus: SUCCESS, outcome: SUCCESS_OUTCOME, reportDigest: hashBytes(FINAL_MESSAGE_TEXT), posture: RUN_POSTURE,
  });
  assert.equal(readSidecar({ repository }), DEFAULT_SESSION + NEWLINE);
};
const UNTRACKED_RECORD_PREFIX = 'untracked:';
const expectedFingerprint = hashBytes(UNTRACKED_RECORD_PREFIX + WAITING_CHANGE_FILE + NEWLINE + PENDING_TEXT);
const assertReviewKept = (fixture, { stdout }) => {
  assert.equal(stdout, FINAL_REVIEW_TEXT);
  const receipts = readReviewReceipts(fixture);
  assert.equal(receipts.length, 1);
  const [receipt] = receipts;
  assertReviewReceiptKeys(receipt);
  assert.deepEqual([receipt.backend, receipt.artifact, receipt.fingerprint], [BACKEND, CODE_MODE, expectedFingerprint]);
  const { verdict, fresh, grounded, probe, posture } = receipt;
  assert.deepEqual({ verdict, fresh, grounded, probe, posture }, { verdict: SHIP_VERDICT_VALUE, fresh: true, grounded: true, probe: false, posture: RUN_POSTURE });
};
const makeExecFixture = () => {
  const fixture = makeSandbox({ directory: repositoryScope, isolatedHome: true });
  writeApprovedProbeTask(fixture);
  writeSettings(fixture, RUN_SETTING);
  return fixture;
};
const makeReviewFixture = () => {
  const fixture = makeReviewSandbox({ isolatedHome: true });
  writeSettings(fixture, RUN_SETTING);
  return fixture;
};
const execMode = {
  name: EXEC_NAME, role: EXEC_ROLE, wrapper: execWrapperPath, argumentsList: [NONCE_OPTION, PROBE_NONCE, TASK_FILE],
  makeFixture: makeExecFixture, assertKept: assertExecKept, skipProfile: profileSkip,
};
const reviewMode = {
  name: REVIEW_NAME, role: REVIEW_ROLE, wrapper: reviewWrapperPath, argumentsList: REVIEW_DEFAULT_ARGUMENTS,
  makeFixture: makeReviewFixture, assertKept: assertReviewKept, skipProfile: false,
};
const wrapperModes = [execMode, reviewMode];
const copyModeWrapper = ({ makeFixture, wrapper }) => {
  const fixture = copyLinkedWrapper(makeFixture(), { wrapper, transformFacts: (lines) => lines });
  return { ...fixture, copiedScript: join(dirname(fixture.wrapper), MODEL_REPORT_SCRIPT) };
};
const runMode = ({ role, argumentsList: modeArguments }, { fixture, environment, argumentsList = modeArguments }) => runJev(fixture, { role, argumentsList, environment });
const readReportLines = ({ stderr }) => stderr.split(NEWLINE).filter((line) => line.startsWith(REPORT_PREFIX));
const readLinesAfterBanner = (execution, { role, count }) => {
  const lines = execution.stderr.split(NEWLINE);
  const start = lines.indexOf(readPostureBanner(execution, { role, unique: true })) + 1;
  return lines.slice(start, start + count);
};
// The banner is the last line before the run, so the report comes first of all that follows the run.
const assertOneReport = (execution, { mode, outcome }) => {
  const report = formatReport({ wrapper: mode.name, model: RUN_MODEL, outcome });
  assert.deepEqual(readReportLines(execution), [report], execution.stderr);
  assert.deepEqual(readLinesAfterBanner(execution, { role: mode.role, count: 1 }), [report], execution.stderr);
};
const changeOutcome = formatChange(REROUTE_MESSAGE);
const profileRefusalItem = formatErrorItem(formatUnrecognizedFilesystemPath(ROOT_PERMISSION));
const reroutedRun = { [FAKE_POST_TURN_EVENTS_ENV]: rerouteItem };
const PROFILE_OFF = { [FAKE_UNAME_ENV]: NON_LINUX_SYSTEM };
const runRows = [
  { title: 'succeeds under the profile: a report left to the failure branch', status: SUCCESS, hasProfile: true, environment: reroutedRun },
  { title: 'fails without the profile: a report made on a profile run or a success alone', status: FAKE_DELEGATION_FAILURE_EXIT, hasProfile: false,
    environment: { ...reroutedRun, ...PROFILE_OFF, [CODEX_FAKE_EXIT_ENV]: String(FAKE_DELEGATION_FAILURE_EXIT) } },
  { title: 'reaches its cap without the profile: a report placed after the cap message', status: TIMEOUT_EXIT, hasProfile: false,
    environment: { ...reroutedRun, ...PROFILE_OFF, [CODEX_FAKE_EXIT_ENV]: String(TIMEOUT_EXIT) } },
  { title: 'is refused its profile: a report placed after the refusal', status: PROFILE_REFUSED_EXIT, hasProfile: true,
    environment: { [FAKE_PRE_TURN_EVENTS_ENV]: rerouteItem + NEWLINE + profileRefusalItem } },
];

describe('both codex wrappers report on every way a run ends — spec:bridge-model-report/S5', () => {
  for (const mode of wrapperModes) {
    for (const { title, status, hasProfile, environment } of runRows) {
      it(`${mode.name} ${title} is caught`, { skip: hasProfile && mode.skipProfile }, () => {
        const fixture = mode.makeFixture();
        const execution = runMode(mode, { fixture, environment });
        const { capturedArguments } = execution;
        assert.equal(execution.status, status, execution.stderr);
        assert.equal(capturedArguments[capturedArguments.indexOf(MODEL_FLAG) + 1], RUN_MODEL);
        assert.equal(capturedArguments.includes(SANDBOX_FLAG), !hasProfile, 'the run carries the profile state its row names');
        assert.equal(readArgumentOverrides(capturedArguments)[DEFAULT_PERMISSIONS_KEY], hasProfile ? JEV_PROFILE_NAME : undefined, execution.stderr);
        assertOneReport(execution, { mode, outcome: changeOutcome });
        if (status === PROFILE_REFUSED_EXIT) assert.ok(execution.stderr.indexOf(formatUnrecognizedFilesystemPath(ROOT_PERMISSION)) > execution.stderr.indexOf(REPORT_PREFIX), execution.stderr);
        if (status === SUCCESS) mode.assertKept(fixture, execution);
      });
    }
    it(`${mode.name} succeeds as before with a sourced file that lacks the report function: an unguarded call is caught`, () => {
      const fixture = copyModeWrapper(mode);
      writeFileSync(fixture.copiedScript, EMPTY);
      const execution = runMode(mode, { fixture, environment: { ...reroutedRun, ...PROFILE_OFF } });
      assertSuccess(execution);
      assert.deepEqual(readReportLines(execution), []);
      mode.assertKept(fixture, execution);
    });
  }
  it('codex-exec prints its own no-change line: a report made for a change alone is caught', () => {
    const execution = runMode(execMode, { fixture: makeExecFixture(), environment: PROFILE_OFF });
    assertSuccess(execution);
    assertOneReport(execution, { mode: execMode, outcome: NO_CHANGE });
  });
  it('a resumed codex-exec prints the change line: a resume with no report or with a sidecar written over is caught', () => {
    const fixture = makeExecFixture();
    writeSession(fixture, SIDECAR_SESSION);
    const execution = runMode(execMode, { fixture, argumentsList: EXPLICIT_RESUME_ARGUMENTS, environment: { ...reroutedRun, ...PROFILE_OFF } });
    assertSuccess(execution);
    assertOneReport(execution, { mode: execMode, outcome: changeOutcome });
    assert.equal(readSidecar(fixture), SIDECAR_SESSION + NEWLINE);
  });
});

const RETRY_WARNING = 'warning: the --output-schema run failed (exit 1) \u2014 retrying once without the schema constraint.';

describe('each attempt of codex-review reports on its own stream — spec:bridge-model-report/S6', () => {
  it('one report after the retry, which has written over the first stream, is caught', () => {
    const execution = runMode(reviewMode, { fixture: makeReviewFixture(), environment: {
      ...REVIEW_SCHEMA_ENV, [FAKE_SCHEMA_FAILURE_ENV]: FLAG_ENABLED, [FAKE_SCHEMA_PRE_TURN_EVENTS_ENV]: rerouteItem,
    } });
    assertSuccess(execution);
    const [changeReport, unchangedReport] = [changeOutcome, NO_CHANGE].map((outcome) => formatReport({ wrapper: REVIEW_NAME, model: RUN_MODEL, outcome }));
    const expectedLines = [changeReport, RETRY_WARNING, unchangedReport];
    assert.deepEqual(readLinesAfterBanner(execution, { role: REVIEW_ROLE, count: expectedLines.length }), expectedLines, execution.stderr);
    assert.deepEqual(readReportLines(execution), [changeReport, unchangedReport], execution.stderr);
  });
});

const REFRESH_COMMAND = '/agent-workflow-kit setup --refresh-placed';
const HELP_USAGE = /^Usage:$/m;
const missingScriptRows = [
  { state: 'absent', prepare: (file) => rmSync(file) },
  { state: 'a folder', prepare: (file) => {
    rmSync(file);
    mkdirSync(file);
  } },
  { state: 'unreadable', prepare: (file) => chmodSync(file, NO_FILE_ACCESS), skip: isRoot },
];

describe('both codex wrappers refuse a missing report script before any run and still answer help — spec:bridge-model-report/S7', () => {
  for (const mode of wrapperModes) {
    for (const { state, prepare, skip } of missingScriptRows) {
      it(`${mode.name} with ${MODEL_REPORT_SCRIPT} ${state}: a run spent without it, or a check before --help, is caught`, { skip }, () => {
        const fixture = copyModeWrapper(mode);
        prepare(fixture.copiedScript);
        const refusal = runMode(mode, { fixture });
        for (const text of [MODEL_REPORT_SCRIPT, REFRESH_COMMAND]) {
          assertPreSpendRefusal(refusal, { status: COMMAND_NOT_FOUND_EXIT, diagnostic: new RegExp(escapeRegex(text)) });
        }
        const help = runMode(mode, { fixture, argumentsList: [HELP] });
        assertSuccess(help);
        assert.match(help.stdout, HELP_USAGE);
      });
    }
  }
});
