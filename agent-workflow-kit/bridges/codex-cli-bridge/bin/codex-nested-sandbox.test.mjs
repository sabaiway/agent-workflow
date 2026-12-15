import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  NEWLINE, buildCLocaleEnvironment,
} from './codex-fixtures-harness.test.mjs';
import { composeBashSource, extractAssignment, extractFunction, readWrapperSource, runExtractedBash } from './codex-source-extract.test.mjs';
import { FAILED_ITEM,
  NESTED_WARNING,
  ITEM_COMPLETED,
  CODEX_FAKE_EVENT_ENV, CODEX_FAKE_EXIT_ENV, CODEX_FAKE_STANDARD_ERROR_ENV,
  EXEC_NAME, SHELL_EXTENSION,
} from './codex-wrapper-vocabulary.test.mjs';
import {
  SUCCESS, assertSuccess, createWrapperSuite, finalMessagePattern, formatCommandItem, runExec,
  execWrapperPath, COMMAND_EXECUTION_ITEM_TYPE, AGENT_MESSAGE_ITEM_TYPE,
  AGGREGATED_OUTPUT_KEY, EXIT_CODE_KEY,
} from './codex-wrapper-harness.test.mjs';

const { makeBareSandbox, makeSandbox } = createWrapperSuite();
const NESTED_ASSIGNMENTS = ['AW_NS_MECHANISM', 'AW_NS_FAILURE'];
const SCAN_FUNCTION = 'aw_scan_nested_sandbox';
const NESTED_FUNCTIONS = ['aw_ns_both_tokens', 'aw_ns_is_string_content', 'aw_ns_item_evidence', SCAN_FUNCTION];
const CALL_SCAN = SCAN_FUNCTION + ' "$1" "$2"';
const SCAN_CPU_LABEL = 'scan-cpu';
const TIME_SCAN = `TIMEFORMAT='${SCAN_CPU_LABEL} %3U %3S'\ntime `;
const cpuLinePattern = new RegExp(`^${SCAN_CPU_LABEL} ([0-9.]+) ([0-9.]+)$`, 'm');

const readNestedSandboxScan = () => {
  const wrapperSource = readWrapperSource(execWrapperPath);
  return composeBashSource(wrapperSource, [
    ...NESTED_ASSIGNMENTS.map((name) => extractAssignment(wrapperSource, name)),
    ...NESTED_FUNCTIONS.map((name) => extractFunction(wrapperSource, name)),
  ]);
};

const runNestedSandboxScan = (source, { trace: traceFile, status, measure = false }) => runExtractedBash({
  source, call: measure ? TIME_SCAN + CALL_SCAN : CALL_SCAN, argumentsList: [String(status), traceFile],
  environment: buildCLocaleEnvironment(dirname(traceFile)),
});

// Bash's time builtin reports user and system CPU independently of elapsed time.
const readScanCpuSeconds = (stderr) => {
  const shellMatch = stderr.match(cpuLinePattern);
  if (!shellMatch) throw new Error(`Missing scan CPU statistics: ${stderr}`);
  return Number(shellMatch[1]) + Number(shellMatch[2]);
};

const scanSource = readNestedSandboxScan();
const AGENT_ITEM_IDENTIFIER = 'item_9';
const SECOND_COMMAND_IDENTIFIER = 'item_2';
const TRACE_FILE = 'events.jsonl';
const RUN_FAILED = 1;
const NESTED_MECHANISM = 'bwrap: setting up sandbox';
const NESTED_FAILURE = 'mkdir /newroot: Read-only file system';
const NESTED_SIGNATURE = `${NESTED_MECHANISM}: ${NESTED_FAILURE}\n`;
const LONG_TRACE_BYTES = 200000;
const SCAN_CPU_LIMIT = 8;
const ORDINARY_FAILURE = 3;
const SINGLE_TOKEN_FAILURE = 2;
const MECHANISM_ONLY = `${NESTED_MECHANISM} version 0.11.0\n`;
const FAILURE_ONLY = `curl: (7) ${NESTED_FAILURE}\n`;
const signatureText = NESTED_SIGNATURE.trimEnd();
const BLANKET_DISABLE_WARNING = /Do NOT blanket-disable/;
const UNGROUNDED_WARNING = /UNGROUNDED/;
const RECOVERY = /excludedCommands|per-run consented bypass/;
const DECOY_TYPE = `{"type":"${ITEM_COMPLETED}","decoy":{"type":"${COMMAND_EXECUTION_ITEM_TYPE}"},"item":{"type":"${AGENT_MESSAGE_ITEM_TYPE}","${AGGREGATED_OUTPUT_KEY}":"bwrap: operation not permitted","${EXIT_CODE_KEY}":0,"status":"${FAILED_ITEM}"}}`;
const DECOY_COMMAND = `{"type":"${ITEM_COMPLETED}","decoy":{"type":"${COMMAND_EXECUTION_ITEM_TYPE}","command":"x"},"item":{"type":"${AGENT_MESSAGE_ITEM_TYPE}","${AGGREGATED_OUTPUT_KEY}":"${NESTED_MECHANISM}: operation not permitted","${EXIT_CODE_KEY}":1,"status":"${FAILED_ITEM}"}}`;

const formatFailedItem = (output = NESTED_SIGNATURE) => formatCommandItem({ output, exitCode: RUN_FAILED, status: FAILED_ITEM });
const formatLongTrace = () => formatFailedItem(NESTED_SIGNATURE + 'x'.repeat(LONG_TRACE_BYTES));
const formatSuccessfulItem = (output = NESTED_SIGNATURE) => formatCommandItem({ output, exitCode: SUCCESS });
const describeAgentTrace = () => JSON.stringify({
  type: ITEM_COMPLETED, item: { id: AGENT_ITEM_IDENTIFIER, type: AGENT_MESSAGE_ITEM_TYPE, text: `I hit ${NESTED_SIGNATURE}` },
});

const scanRows = [
  ['#6 fold: a mechanism+failure trace whose message contains the letter n (mkdir /newroot) still fires — the old [^\\n]* wrongly excluded n', 'bwrap: mkdir /newroot: operation not permitted', true, RUN_FAILED],
  ['#6 fold: a LONE mechanism token (a bwrap banner, no failure) does NOT fire — a combination is required', 'bwrap version 0.11.0', false, SINGLE_TOKEN_FAILURE],
  ['#6 fold: a LONE failure token (permission denied, no sandbox mechanism) does NOT fire', 'curl: (7) permission denied', false, SINGLE_TOKEN_FAILURE],
  ['an rc == 0 run whose trace carries a command_execution with a null exit_code and an explicitly FAILED status warns', formatCommandItem({ output: NESTED_SIGNATURE, exitCode: null, status: FAILED_ITEM }), true, SUCCESS],
  ['plain non-JSON stderr lines before and after a matching failed command_execution do not suppress the warning', `ERROR codex_core::session: failed to load skill /x/SKILL.md: missing field description\nnot json at all\n${formatFailedItem()}\nstill not json`, true, SUCCESS],
  ['a lone mechanism token in a failed item warns nothing on the rc == 0 lane', formatFailedItem(MECHANISM_ONLY), false, SUCCESS],
  ['a lone failure token in a failed item warns nothing on the rc == 0 lane', formatFailedItem(FAILURE_ONLY), false, SUCCESS],
  ['nested-sandbox text appearing ONLY inside an agent_message item never warns', describeAgentTrace(), false, SUCCESS],
  ['a SUCCESSFUL command_execution whose output merely QUOTES both tokens never warns', formatCommandItem({ command: `/bin/bash -lc grep -n bwrap ${EXEC_NAME}${SHELL_EXTENSION}`, output: NESTED_SIGNATURE, exitCode: SUCCESS }), false, SUCCESS],
  ['a command_execution with a null exit_code and no proven failed status never warns', formatCommandItem({ output: NESTED_SIGNATURE, exitCode: null, status: 'in_progress' }), false, SUCCESS],
  ['tokens split across two different items never warn', [formatFailedItem(MECHANISM_ONLY), formatCommandItem({ id: SECOND_COMMAND_IDENTIFIER, output: FAILURE_ONLY, exitCode: RUN_FAILED, status: FAILED_ITEM })].join(NEWLINE), false, SUCCESS],
  ['a decoy object carrying the type, with the failure fields on a DIFFERENT item, never warns', DECOY_TYPE, false, SUCCESS],
  ['a decoy carrying BOTH the type and a command, with the failure fields on a DIFFERENT item, never warns', DECOY_COMMAND, false, SUCCESS],
  ['a plain non-JSON log line carrying the same substrings never warns', `ERROR codex_core: replaying "type":"${COMMAND_EXECUTION_ITEM_TYPE}","command":"x","${AGGREGATED_OUTPUT_KEY}":"${signatureText}","${EXIT_CODE_KEY}":1,"status":"${FAILED_ITEM}"`, false, SUCCESS],
  ['a FOREIGN "status":"failed" elsewhere on the line never proves a SUCCESSFUL item failed', `${formatSuccessfulItem()}{"type":"turn.failed","status":"${FAILED_ITEM}"}`, false, SUCCESS],
  ['an escaped delimiter inside aggregated_output never fools the slice', formatSuccessfulItem(`${NESTED_SIGNATURE}","${EXIT_CODE_KEY}":1,"status":"${FAILED_ITEM}"`), false, SUCCESS],
  ['only the FIRST command_execution item of a line is judged — a second item on the same line is missed (a STATED false negative)', formatSuccessfulItem('all good\n') + formatCommandItem({ id: SECOND_COMMAND_IDENTIFIER, output: NESTED_SIGNATURE, exitCode: RUN_FAILED, status: FAILED_ITEM }), false, SUCCESS],
  ['a trace of plain non-JSON lines alone carrying both tokens never warns on the rc == 0 arm — while the FAILED arm warns on exactly those bytes', signatureText, false, SUCCESS],
  ['the failed arm warns on the same plain trace', signatureText, true, RUN_FAILED],
];

describe('codex-exec.sh — nested sandbox trace scan', () => {
  const scanTrace = (trace, { status, measure, warns }) => {
    const fixture = makeBareSandbox();
    const traceFile = join(fixture.root, TRACE_FILE);
    writeFileSync(traceFile, `${trace}\n`);
    const execution = runNestedSandboxScan(scanSource, { trace: traceFile, status, measure });
    assertSuccess(execution);
    assert.equal(NESTED_WARNING.test(execution.stderr), warns, execution.stderr);
    return execution;
  };
  for (const [title, trace, warns, status] of scanRows) {
    it(`scan: ${title}`, () => {
      scanTrace(trace, { status, measure: false, warns });
    });
  }
  it('scan: a genuinely failed item with a ~200KB aggregated_output still warns — and the scan does not hang', () => {
    const execution = scanTrace(formatLongTrace(), { status: SUCCESS, measure: true, warns: true });
    const seconds = readScanCpuSeconds(execution.stderr);
    assert.ok(seconds < SCAN_CPU_LIMIT, `the scan used ${seconds} CPU seconds of the ${SCAN_CPU_LIMIT} second bound`);
  });
});

describe('codex-exec.sh — nested sandbox warnings on wrapper runs', () => {
  it('on a NESTED-SANDBOX failure (bwrap/read-only trace) surfaces the stated recovery hint', () => {
    const execution = runExec(makeSandbox(), { environment: { [CODEX_FAKE_EXIT_ENV]: String(RUN_FAILED), [CODEX_FAKE_STANDARD_ERROR_ENV]: signatureText } });
    assert.equal(execution.status, RUN_FAILED);
    assert.match(execution.stderr, NESTED_WARNING);
    assert.match(execution.stderr, RECOVERY);
    assert.match(execution.stderr, BLANKET_DISABLE_WARNING);
  });

  it('a NON-nested codex failure does NOT emit the nested-sandbox hint (no false positive)', () => {
    const execution = runExec(makeSandbox(), { environment: {
      [CODEX_FAKE_EXIT_ENV]: String(ORDINARY_FAILURE), [CODEX_FAKE_STANDARD_ERROR_ENV]: 'model error: rate limited, try again later',
    } });
    assert.equal(execution.status, ORDINARY_FAILURE);
    assert.doesNotMatch(execution.stderr, NESTED_WARNING);
  });

  it('an rc == 0 run whose trace carries a command_execution with a NONZERO exit_code and the signature warns loudly and still prints the answer', () => {
    const execution = runExec(makeSandbox(), { environment: { [CODEX_FAKE_EVENT_ENV]: formatCommandItem({ output: NESTED_SIGNATURE, exitCode: RUN_FAILED }) } });
    assertSuccess(execution);
    assert.match(execution.stdout, finalMessagePattern);
    assert.match(execution.stderr, NESTED_WARNING);
    assert.match(execution.stderr, UNGROUNDED_WARNING);
    assert.match(execution.stderr, RECOVERY);
  });

  it('an rc == 0 run with a clean trace warns nothing', () => {
    const execution = runExec(makeSandbox());
    assertSuccess(execution);
    assert.doesNotMatch(execution.stderr, NESTED_WARNING);
  });
});
