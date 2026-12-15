import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import {
  GIT, RECURSIVE, composeApprovalBlock, writeStubCheck, writeStubCheckWithStatus, CHECK_CALLS_FILE, CONTRACT_FENCE, formatFencedBlock, NEWLINE, MISSING_FILE,
  NODE_EVAL_FLAG,
  APPROVAL_CHECK,
} from './codex-fixtures-harness.test.mjs';
import { composeBashSource, extractFunction, readWrapperSource, runExtractedBash } from './codex-source-extract.test.mjs';
import {
  APPROVED_PLAN, ARGUMENT_SEPARATOR, FLAG_ENABLED, NONCE_OPTION, RESUME, RESUME_LAST, RESUME_SUBCOMMAND, CODEX_EXEC_SUBCOMMAND, STANDARD_INPUT,
  SUBSCRIPTION_DIAGNOSTIC, SUBSCRIPTION_REFUSED_EXIT, HARD_TIMEOUT_FOR_TEST, TRANSPORT_FAILURE, NODE_COMMAND, CODE_MODE, EXEC_NAME,
  PROBE_NONCE, MODEL_SETTING, DISPATCH_CONTRACT_HEADER, HARD_TIMEOUT_SETTING, COMMAND_NOT_FOUND_EXIT,
  PLAN_APPROVAL_HEADER, REFUSED_EXIT, TIMEOUT_EXIT, EXEC_DEFAULT_TIMEOUT_SECONDS, SESSION_SIDECAR, DELEGATION_KILL_GRACE_SECONDS,
  SCHEMA_KEY, NONCE_KEY, INDEX_NAME, MODEL_KEY, FRESH_SESSION, SPACED_IDENTIFIER, STRING_TYPE, MISSING_FINAL_MESSAGE, EXEC_FAILURE_TEXT,
  DISPATCH_NONCE_ENV, NODE_OPTIONS_ENV, CODEX_FAKE_EMPTY_OUT_ENV, CODEX_FAKE_EXIT_ENV, CODEX_FAKE_LOGIN_ENV, CODEX_FAKE_MAKE_DIRECTORY_ENV,
  CODEX_FAKE_NO_OUT_ENV, CODEX_FAKE_NO_THREAD_ENV, CODEX_FAKE_SNAPSHOT_DESTINATION_ENV, CODEX_FAKE_SNAPSHOT_SOURCE_ENV,
  CODEX_FAKE_TAMPER_ENV, CODEX_FAKE_TAMPER_NONCE_ENV, EXEC_FINAL_MESSAGE_FILE, MISSING_IDENTITY_OUTCOME,
  formatArgumentLinePattern,
  NODE_REQUIRE_FLAG,
  formatUnexpectedArgumentPattern,
  SAFE_NONCE_GRAMMAR_TEXT, missingNonceValueDiagnostic, formatDuplicateNoncePattern, formatDisagreeingNoncePattern, JSON_EXTENSION,
} from './codex-wrapper-vocabulary.test.mjs';
import {
  formatExecArtifactName, formatExecShim, DEFAULT_SESSION, EMPTY, ENCODING, FINAL_MESSAGE,
  RESUME_SESSION, SIDECAR_SESSION,
  assertDelegationTimeout, assertPreSpendRefusal, buildFixtureEnvironment, codexManifest, configureDelegationTimeout,
  createWrapperSuite, execWrapperPath, formatExecReceiptName, hashBytes, joinPath, listExecArtifacts, readExecReceipt, runExec,
  writeExecutable, writeFakeCommands, STANDARD_INPUT_TASK, SUCCESS, GIT_DIRECTORY,
  FAKE_DELEGATION_FAILURE_EXIT, SHA256_HEX_LENGTH, sha256HexPattern, SHELL_HEAD, missingAgentsDiagnostic, escapeRegex,
  formatFilesystemPreload, formatHookError, RESERVATION_TERMINAL_FIELDS, RESERVED_STATE, TERMINAL_STATE, SUCCESS_OUTCOME, FOREIGN_RUN_OWNER, SNAPSHOT_ABSENT,
  LOGIN_PHASE, PREFLIGHT_KIND, ABSENT_MARKER, TRANSFER_PARAMETER_LIST,
  formatDelegationFailurePattern,
} from './codex-wrapper-harness.test.mjs';

const { makeSandbox, makeBareSandbox, getPathFarm, buildUncappedPath } = createWrapperSuite();
const STORE_DIRECTORY = 'store';
const EXEC_RECEIPT_PREFIX = 'exec receipt:';
const execReceiptPattern = new RegExp(EXEC_RECEIPT_PREFIX);
const REPORT_ONLY_DIAGNOSTIC = /The REPORT is published; the terminal receipt was NOT completed/;
const NO_PUBLICATION_DIAGNOSTIC = /NOTHING was published/;
const FAILED_CAPTURE_PROBE = /is a FAILED probe, not an absent one/;
const CORRUPT_CAPTURE_PROBE = /is a symlink, not a regular file — a CORRUPT capture is a FAILED probe/;
const TERMINAL_RECEIPT_PUBLICATION_FAILED = /the terminal exec receipt could not be published/;
const FOREIGN_TERMINAL_RESERVATION = /is not this run’s reservation immediately before the terminal replace: its owner token belongs to ANOTHER run/;
const NONCED_STANDARD_INPUT_REFUSAL = /a nonced dispatch runs a contract FILE, not stdin/;
const TRAILING_SEPARATOR_REFUSAL = /must not end with a path separator/;
const ALREADY_EXISTS_TEXT = 'already exists at ';
const duplicateReservationRefusal = new RegExp(`${ALREADY_EXISTS_TEXT}.* one nonce, one dispatch: refusing PRE-SPEND`);
const UNCAPPED_DISPATCH_REFUSAL = /a nonced dispatch refuses to run uncapped/;
const REPORT_PUBLICATION_FAILURE = /the delegate’s report could not be published/;
const RESERVATION_ONLY_DIAGNOSTIC = /Nothing beyond the reservation was published/;
const PARTIAL_EDIT_WARNING = 'PARTIALLY EDITED';
const partialEditPattern = new RegExp(PARTIAL_EDIT_WARNING);
const partialEditWarningWithContext = new RegExp('the working tree may be ' + PARTIAL_EDIT_WARNING);
const FOREIGN_RESERVATION_REFUSAL = /is not this run’s reservation before any publication/;
const NO_ARTIFACTS_PUBLISHED = /NOTHING was published — not the report, not the receipt/;
const RETURN_NO_RECEIPT_FLAG = '--no-receipt';
const RETURN_EXIT_STATUS_FLAG = '--exit-status';
const RETURN_OUTCOME_FLAG = '--outcome';
const noReceiptReturnOptionText = [RETURN_NO_RECEIPT_FLAG, RETURN_EXIT_STATUS_FLAG].join(' ');
const noReceiptReturnPattern = new RegExp(noReceiptReturnOptionText);
const BREAK_RECEIPT_PRELOAD = 'break-receipt.cjs';
const REFUSING_APPROVAL_DIRECTORY = 'refusing';
const WRONG_APPROVAL_CHECK = 'tools/plan-approval/check.mjs';
const DURING_RUN_RECEIPT_FILE = 'receipt-during-the-run.json';
const APPROVAL_CHECK_SUBCOMMAND = 'check';
const APPROVAL_DIGEST_FLAG = '--digest';
const execFailureDiagnostic = formatDelegationFailurePattern(EXEC_FAILURE_TEXT, 'error: ');
const formatReceiptlessReturnPattern = (nonce, status) => new RegExp(`dispatch return ${NONCE_OPTION} ${escapeRegex(nonce)} ${noReceiptReturnOptionText} ${status} ${RETURN_OUTCOME_FLAG} <o>`);
const formatSuccessfulReceiptPattern = (nonce) => new RegExp(`${EXEC_RECEIPT_PREFIX} nonce=${escapeRegex(nonce)} outcome=${SUCCESS_OUTCOME} exit=${SUCCESS} session=${escapeRegex(DEFAULT_SESSION)}`);
const formatNonceMismatchPattern = (actual, header) => new RegExp(`the dispatch nonce '${escapeRegex(actual)}' does not match the contract header's nonce '${escapeRegex(header)}'`);

const DISPATCH_FILE_SUFFIX = '-dispatch.md';
const REPORT_EXTENSION = '.txt';
const STORE_BASENAME = 'agent-workflow-delegation.jsonl';
const NONCE_MAXIMUM_LENGTH = 64;
const FOREIGN_RESERVATION_EXIT = 70;
const PUBLICATION_FAILED_EXIT = 71;
const APPROVAL_REASON = /error: plan approval —/;
const CHECK_REFUSED_EXIT = 1;
const SHORT_GIT_QUERY = SHELL_HEAD + '\n[[ "$*" == "rev-parse --is-inside-work-tree" ]] || exit ' + COMMAND_NOT_FOUND_EXIT + '\nprintf "true\\n"\n';
const CONTRACT_BODY = {
  schema: 1, stepClass: CODE_MODE, vehicle: { requested: EXEC_NAME, selected: EXEC_NAME },
  scope: 'the bounded sub-task', inputs: 'the files it may touch', acceptance: 'the named tests',
  returnShape: 'a diff plus a report', producerContract: 'wrapper-git', deadlineS: 3700,
  retry: { cap: 1, index: 0 },
};
const contractKeys = [SCHEMA_KEY, NONCE_KEY, 'stepClass', 'vehicle', 'requested', 'selected', 'scope', 'inputs',
  'acceptance', 'returnShape', 'producerContract', 'deadlineS', 'retry', 'cap', INDEX_NAME].sort();
const EXEC_NONCES = {
  approval: 'appr',
  preflight: 'preflight',
  lateFlag: 'late',
  agreed: 'same',
  disagreeingFlag: 'flagnonce',
  disagreeingEnvironment: 'envnonce',
  grammar: 'grammar',
  duplicateFlag: 'dup',
  store: STORE_DIRECTORY,
  header: 'header',
  duringRun: 'midflight',
  singleDispatch: 'once',
  newlineStore: 'nlstore',
  takenReport: 'leftover',
  uncapped: 'uncapped',
  reservation: 'resv',
  plainPrompt: 'plain',
  successfulRun: 'ok',
  failedRun: 'boom',
  absentCapture: 'noout',
  emptyCapture: 'emptyout',
  unreadableCapture: 'unread',
  danglingCapture: 'dangle',
  missingIdentity: 'anon',
  hardTimeout: 'slow',
  foreignOwner: 'tamper',
  failedReplacement: 'postr',
  forgedOwner: 'forge',
  inheritedNodeOptions: 'envopt',
};

const approvalDigest = hashBytes('the approved essence');
const formatReportName = (nonce) => formatExecArtifactName({ kind: 'report', nonce, extension: REPORT_EXTENSION });
const resolveStoreDirectory = ({ repository }) => join(repository, GIT_DIRECTORY);

const makeApproval = (fixture, overrides = {}) => ({
  plan: APPROVED_PLAN, approval: approvalDigest, ...overrides, check: overrides.check ?? writeStubCheck(fixture.root),
});
const formatApprovalBlock = (fixture, overrides) => composeApprovalBlock(makeApproval(fixture, overrides));
const formatContract = (nonce) =>
  '# sub-task\n\n' + formatFencedBlock(DISPATCH_CONTRACT_HEADER, JSON.stringify({ nonce, ...CONTRACT_BODY }, null, 2));
const writeContract = (fixture, { nonce, approval = formatApprovalBlock(fixture) }) => {
  const file = nonce + DISPATCH_FILE_SUFFIX;
  writeFileSync(join(fixture.repository, file), formatContract(nonce) + approval);
  return file;
};

const runNonced = (fixture, { nonce, file = writeContract(fixture, { nonce }), ...options }) =>
  runExec(fixture, { ...options, argumentsList: [NONCE_OPTION, nonce, file] });

const writeNodeShim = (fixture, { name, body: sourceText }) => {
  const hook = join(fixture.root, name);
  writeFileSync(hook, sourceText);
  writeExecutable(join(fixture.binaryDirectory, NODE_COMMAND), `${SHELL_HEAD}\nset -u\n` + formatExecShim(process.execPath, `${NODE_REQUIRE_FLAG} "${hook}"`));
};

const preparePreflightFixture = (fixture) => {
  writeFakeCommands(fixture);
  writeExecutable(join(fixture.binaryDirectory, GIT), SHORT_GIT_QUERY);
};

const prepareBarePreflightFixture = () => {
  const fixture = makeBareSandbox();
  preparePreflightFixture(fixture);
  return fixture;
};
const WRONG_LOGIN = 'Not logged in';
const ONE_OFF_MODEL = 'gpt-5.4-mini';
const preflightRows = [
  { kind: LOGIN_PHASE, makeFixture: prepareBarePreflightFixture, environment: { [CODEX_FAKE_LOGIN_ENV]: WRONG_LOGIN },
    status: SUBSCRIPTION_REFUSED_EXIT, diagnostic: SUBSCRIPTION_DIAGNOSTIC },
  { kind: PREFLIGHT_KIND.agents, makeFixture: prepareBarePreflightFixture, environment: {},
    status: REFUSED_EXIT, diagnostic: missingAgentsDiagnostic },
  { kind: MODEL_KEY, makeFixture: makeSandbox, environment: { [MODEL_SETTING]: ONE_OFF_MODEL },
    status: REFUSED_EXIT, diagnostic: new RegExp(escapeRegex(ONE_OFF_MODEL)) },
];

const DELEGATION_STORE_ENV = 'AW_DELEGATION_STORE';
const assertPreflightUnspent = ({ makeFixture, environment, status, diagnostic }) => {
  const fixture = makeFixture();
  const directory = join(fixture.root, STORE_DIRECTORY);
  mkdirSync(directory);
  const execution = runNonced(fixture, {
    nonce: EXEC_NONCES.preflight, environment: { ...environment, [DELEGATION_STORE_ENV]: join(directory, STORE_BASENAME) },
  });
  assertPreSpendRefusal(execution, { status, diagnostic, directory });
};

const overlongNonce = 'x'.repeat(NONCE_MAXIMUM_LENGTH + 1);
const OTHER_NONCE = 'other';
const PLAIN_PROMPT_FILE = 'plain.md';
const PLAIN_PROMPT = '# just a plan\n\nno contract block here\n';
const formatGrammarDiagnostic = (name) => new RegExp(`${name} fails the ${SAFE_NONCE_GRAMMAR_TEXT}`);
const flagGrammarDiagnostic = formatGrammarDiagnostic(NONCE_OPTION);
const environmentGrammarDiagnostic = formatGrammarDiagnostic(DISPATCH_NONCE_ENV);
const nonceGrammarRows = [
  { nonce: '../x', useFlag: false }, { nonce: SPACED_IDENTIFIER, useFlag: false },
  { nonce: overlongNonce, useFlag: true }, { nonce: EMPTY, useFlag: true },
];
const unexpectedNonceArgument = formatUnexpectedArgumentPattern(NONCE_OPTION);
const disagreeingNonceDiagnostic = formatDisagreeingNoncePattern(NONCE_OPTION, DISPATCH_NONCE_ENV);
const duplicateNonceDiagnostic = formatDuplicateNoncePattern(' — one dispatch carries one nonce');
const formatMissingBlockPattern = (headerPattern) => new RegExp(`no top-level ${headerPattern} block found`);
const missingDispatchHeaderDiagnostic = formatMissingBlockPattern(CONTRACT_FENCE + DISPATCH_CONTRACT_HEADER);
const relativeStoreDiagnostic = new RegExp(`${DELEGATION_STORE_ENV} must be an ABSOLUTE path`);
const formatTakenReportPattern = (nonce) => new RegExp(`${ALREADY_EXISTS_TEXT}.*${escapeRegex(formatReportName(nonce))}`);

const nonceRefusalRows = [
  {
    title: 'a --nonce after the prompt operand refuses without the passthrough separator',
    run: (fixture) => runExec(fixture, { argumentsList: [writeContract(fixture, { nonce: EXEC_NONCES.lateFlag }), NONCE_OPTION, EXEC_NONCES.lateFlag] }),
    diagnostic: unexpectedNonceArgument,
  },
  {
    title: 'disagreeing flag and environment nonces refuse pre-spend',
    run: (fixture) => runNonced(fixture, { nonce: EXEC_NONCES.disagreeingFlag, environment: { [DISPATCH_NONCE_ENV]: EXEC_NONCES.disagreeingEnvironment } }),
    diagnostic: disagreeingNonceDiagnostic,
  },
  ...nonceGrammarRows.map(({ nonce, useFlag }) => ({
    title: `an unsafe ${useFlag ? NONCE_OPTION : DISPATCH_NONCE_ENV} value ${JSON.stringify(nonce)} refuses pre-spend`,
    run: (fixture) => {
      const file = writeContract(fixture, { nonce: EXEC_NONCES.grammar });
      return runExec(fixture, useFlag ? { argumentsList: [NONCE_OPTION, nonce, file] } : { argumentsList: [file], environment: { [DISPATCH_NONCE_ENV]: nonce } });
    },
    diagnostic: useFlag ? flagGrammarDiagnostic : environmentGrammarDiagnostic,
  })),
  {
    title: 'a duplicate --nonce refuses pre-spend',
    run: (fixture) => runExec(fixture, { argumentsList: [NONCE_OPTION, EXEC_NONCES.duplicateFlag, NONCE_OPTION, OTHER_NONCE, writeContract(fixture, { nonce: EXEC_NONCES.duplicateFlag })] }),
    diagnostic: duplicateNonceDiagnostic,
  },
  {
    title: 'a --nonce with no value refuses pre-spend',
    run: (fixture) => runExec(fixture, { argumentsList: [NONCE_OPTION] }),
    diagnostic: missingNonceValueDiagnostic,
  },
  {
    title: 'a nonce with stdin refuses pre-spend',
    run: (fixture) => runExec(fixture, { argumentsList: [NONCE_OPTION, PROBE_NONCE, STANDARD_INPUT], input: STANDARD_INPUT_TASK }),
    diagnostic: NONCED_STANDARD_INPUT_REFUSAL,
  },
  {
    title: 'a nonce with a header-less file refuses pre-spend',
    run: (fixture) => {
      writeFileSync(join(fixture.repository, PLAIN_PROMPT_FILE), PLAIN_PROMPT);
      return runExec(fixture, { argumentsList: [NONCE_OPTION, PROBE_NONCE, PLAIN_PROMPT_FILE] });
    },
    diagnostic: missingDispatchHeaderDiagnostic,
  },
];

describe('codex-exec.sh — the nonce seam (D11)', () => {
  it('a nonce-LESS run writes NO artifact into the store directory', () => {
    const fixture = makeSandbox();
    const file = writeContract(fixture, { nonce: EXEC_NONCES.header });
    const execution = runExec(fixture, { argumentsList: [file] });
    const artifacts = listExecArtifacts(resolveStoreDirectory(fixture));
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.deepEqual(artifacts, [], 'a nonce-less invocation is byte-unchanged — no reservation, no receipt');
    assert.doesNotMatch(execution.stderr, execReceiptPattern, 'and it says nothing about a receipt either');
  });

  it('a --nonce after the passthrough separator reaches codex as payload without minting a dispatch identity', () => {
    const fixture = makeSandbox();
    const file = writeContract(fixture, { nonce: EXEC_NONCES.lateFlag });
    const passthrough = runExec(fixture, { argumentsList: [file, ARGUMENT_SEPARATOR, NONCE_OPTION, EXEC_NONCES.lateFlag] });
    const artifacts = listExecArtifacts(resolveStoreDirectory(fixture));
    assert.equal(passthrough.status, SUCCESS, passthrough.stderr);
    assert.match(passthrough.capturedArgumentText, formatArgumentLinePattern(NONCE_OPTION), 'after -- it reaches codex argv as payload');
    assert.deepEqual(artifacts, [], 'and it never minted a dispatch identity');
  });

  it('agreeing flag and environment nonces reach a terminal receipt', () => {
    const fixture = makeSandbox();
    const execution = runNonced(fixture, { nonce: EXEC_NONCES.agreed, environment: { [DISPATCH_NONCE_ENV]: EXEC_NONCES.agreed } });
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.equal(readExecReceipt(resolveStoreDirectory(fixture), EXEC_NONCES.agreed).state, TERMINAL_STATE);
  });

  for (const { title, run, diagnostic } of nonceRefusalRows) {
    it(title, () => {
      const fixture = makeSandbox();
      assertPreSpendRefusal(run(fixture), { diagnostic, directory: resolveStoreDirectory(fixture) });
    });
  }
});

const LEDGER_DIRECTORY = 'ledger';
const storeRefusalRows = [
  {
    title: 'a relative store override refuses', resolve: () => join(LEDGER_DIRECTORY, STORE_BASENAME),
    diagnostic: relativeStoreDiagnostic,
  },
  {
    title: 'a store override ending with a separator refuses', resolve: ({ root }) => join(root, LEDGER_DIRECTORY) + sep,
    diagnostic: TRAILING_SEPARATOR_REFUSAL,
  },
];

describe('codex-exec.sh — the pre-spend reservation (D1/D8)', () => {
  it('the reservation EXISTS, in state reserved, while the CLI is still running', () => {
    const fixture = makeSandbox();
    const snapshot = join(fixture.root, DURING_RUN_RECEIPT_FILE);
    const execution = runNonced(fixture, {
      nonce: EXEC_NONCES.duringRun,
      environment: { [CODEX_FAKE_SNAPSHOT_SOURCE_ENV]: join(resolveStoreDirectory(fixture), formatExecReceiptName(EXEC_NONCES.duringRun)), [CODEX_FAKE_SNAPSHOT_DESTINATION_ENV]: snapshot },
    });
    const snapshotContents = readFileSync(snapshot, ENCODING);
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.notEqual(snapshotContents.trim(), SNAPSHOT_ABSENT, 'the receipt must already exist when the CLI starts');
    assert.equal(JSON.parse(snapshotContents).state, RESERVED_STATE, 'and it is the RESERVATION — the terminal receipt comes later');
  });

  it('a second dispatch on the same nonce refuses unspent, leaving the first run\'s evidence untouched', () => {
    const fixture = makeSandbox();
    const file = writeContract(fixture, { nonce: EXEC_NONCES.singleDispatch });
    const firstExecution = runNonced(fixture, { nonce: EXEC_NONCES.singleDispatch, file });
    const receiptPath = join(resolveStoreDirectory(fixture), formatExecReceiptName(EXEC_NONCES.singleDispatch));
    const afterFirst = readFileSync(receiptPath, ENCODING);
    const secondExecution = runNonced(fixture, { nonce: EXEC_NONCES.singleDispatch, file });
    const afterSecond = readFileSync(receiptPath, ENCODING);
    assert.equal(firstExecution.status, SUCCESS, firstExecution.stderr);
    assertPreSpendRefusal(secondExecution, { diagnostic: duplicateReservationRefusal });
    assert.equal(afterSecond, afterFirst, 'the first dispatch\'s evidence is byte-untouched');
  });

  it('the dispatch nonce must equal the contract header\'s nonce — a disagreement refuses unspent', () => {
    const fixture = makeSandbox();
    const file = writeContract(fixture, { nonce: EXEC_NONCES.header });
    const execution = runExec(fixture, { argumentsList: [NONCE_OPTION, OTHER_NONCE, file] });
    assertPreSpendRefusal(execution, {
      diagnostic: formatNonceMismatchPattern(OTHER_NONCE, EXEC_NONCES.header),
      directory: resolveStoreDirectory(fixture),
    });
  });

  it('a store directory whose parent name ends in a NEWLINE resolves as the kit resolves it', () => {
    const fixture = makeSandbox();
    const newlineDirectory = join(fixture.root, `${LEDGER_DIRECTORY}${NEWLINE}`);
    mkdirSync(newlineDirectory, RECURSIVE);
    const execution = runNonced(fixture, { nonce: EXEC_NONCES.newlineStore, environment: { [DELEGATION_STORE_ENV]: join(newlineDirectory, STORE_BASENAME) } });
    const publishedArtifacts = listExecArtifacts(newlineDirectory);
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.deepEqual(publishedArtifacts, [formatExecReceiptName(EXEC_NONCES.newlineStore), formatReportName(EXEC_NONCES.newlineStore)].sort(),
      'the artifacts land in the directory the kit would compute, newline and all');
  });

  it('an already-taken REPORT name refuses the reservation too — the kit refuses on either name', () => {
    const fixture = makeSandbox();
    const otherReport = 'a report from something else\n';
    writeFileSync(join(resolveStoreDirectory(fixture), formatReportName(EXEC_NONCES.takenReport)), otherReport);
    const execution = runNonced(fixture, { nonce: EXEC_NONCES.takenReport });
    assertPreSpendRefusal(execution, { diagnostic: formatTakenReportPattern(EXEC_NONCES.takenReport) });
  });

  it('a NONCED run with no capping binary refuses pre-spend', () => {
    const fixture = makeSandbox();
    const execution = runNonced(fixture, {
      nonce: EXEC_NONCES.uncapped, path: buildUncappedPath(fixture),
    });
    assertPreSpendRefusal(execution, { diagnostic: UNCAPPED_DISPATCH_REFUSAL, directory: resolveStoreDirectory(fixture) });
  });

  for (const row of preflightRows) {
    it(`preflight ${row.kind} refusal leaves no reservation`, () => assertPreflightUnspent(row));
  }

  it('the reservation carries everything knowable PRE-SPEND and nulls every terminal-only field', () => {
    const fixture = makeSandbox();
    const execution = runNonced(fixture, {
      nonce: EXEC_NONCES.reservation,
      environment: { [CODEX_FAKE_MAKE_DIRECTORY_ENV]: join(resolveStoreDirectory(fixture), formatReportName(EXEC_NONCES.reservation)) },
    });
    const reservation = readExecReceipt(resolveStoreDirectory(fixture), EXEC_NONCES.reservation);
    assert.equal(execution.status, PUBLICATION_FAILED_EXIT, execution.stderr);
    assert.equal(reservation.state, RESERVED_STATE, 'no terminal receipt EVER appears without a complete report behind it');
    assert.match(execution.stderr, REPORT_PUBLICATION_FAILURE);
    assert.match(execution.stderr, RESERVATION_ONLY_DIAGNOSTIC);
    assert.match(execution.stderr, partialEditWarningWithContext);
    assert.match(execution.stderr, formatReceiptlessReturnPattern(EXEC_NONCES.reservation, SUCCESS));
    assert.equal(reservation.wrapperVersion, codexManifest.version, 'the receipt stamps the bridge version version-sync bumps');
    assert.deepEqual(reservation.posture, codexManifest.posture);
    assert.equal(reservation.capS, EXEC_DEFAULT_TIMEOUT_SECONDS);
    assert.equal(reservation.killGraceS, DELEGATION_KILL_GRACE_SECONDS);
    assert.match(reservation.contractDigest, sha256HexPattern);
    for (const field of RESERVATION_TERMINAL_FIELDS) {
      assert.equal(reservation[field], null, `a reservation proves nothing about ${field}`);
    }
  });

  it('the absolute store override resolves as the kit resolves it', () => {
    const fixture = makeSandbox();
    const overrideDirectory = join(fixture.root, LEDGER_DIRECTORY);
    mkdirSync(overrideDirectory, RECURSIVE);
    const execution = runNonced(fixture, { nonce: EXEC_NONCES.store, environment: { [DELEGATION_STORE_ENV]: join(overrideDirectory, STORE_BASENAME) } });
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.deepEqual(listExecArtifacts(overrideDirectory), [formatExecReceiptName(EXEC_NONCES.store), formatReportName(EXEC_NONCES.store)].sort());
  });

  for (const { title, resolve, diagnostic } of storeRefusalRows) {
    it(title, () => {
      const fixture = makeSandbox();
      const execution = runNonced(fixture, { nonce: EXEC_NONCES.store, environment: { [DELEGATION_STORE_ENV]: resolve(fixture) } });
      assertPreSpendRefusal(execution, { diagnostic });
    });
  }

});

const APPROVAL_MODES = [
  { label: FRESH_SESSION, selector: [], session: DEFAULT_SESSION },
  { label: RESUME + ' <id>', selector: [RESUME, RESUME_SESSION], session: RESUME_SESSION },
  { label: RESUME_LAST, selector: [RESUME_LAST], session: SIDECAR_SESSION },
];
const CONTRACT_DIGEST_MESSAGE = 'contract digest for the valid approval header';
const REQUIRE_CORE_FUNCTION = 'aw_require_core';
const READ_DISPATCH_BLOCKS_FUNCTION = 'aw_read_dispatch_blocks';

const APPROVAL_CALL = `IFS= read -r -d "" task || true\n${READ_DISPATCH_BLOCKS_FUNCTION} "$task" approval`;
const noApprovalDiagnostic = formatMissingBlockPattern(`.*${escapeRegex(PLAN_APPROVAL_HEADER)}`);
const APPROVAL_KEYS = /must be ONE JSON object of exactly plan, approval and check/;
const approvalCheckFormat = new RegExp(`approval must be ${SHA256_HEX_LENGTH} lower-case hex`);
const PLAN_FORMAT = /plan must be a non-empty path that does not start with/;
const checkPathPattern = new RegExp('check must be an absolute path ending ' + escapeRegex(APPROVAL_CHECK));
const approvalWrapper = readWrapperSource(execWrapperPath);
const approvalReader = composeBashSource(approvalWrapper,
  [REQUIRE_CORE_FUNCTION, READ_DISPATCH_BLOCKS_FUNCTION].map((name) => extractFunction(approvalWrapper, name)));
const expectedContractDigest = hashBytes(JSON.stringify({ nonce: EXEC_NONCES.approval, ...CONTRACT_BODY }, contractKeys));
const readApprovalCalls = (fixture) => readFileSync(join(fixture.root, CHECK_CALLS_FILE), ENCODING)
  .split(NEWLINE).filter(Boolean).map((line) => JSON.parse(line));
const runApproval = (mode, { fixture, approval }) => {
  writeFileSync(join(fixture.repository, SESSION_SIDECAR), `${SIDECAR_SESSION}\n`);
  const file = writeContract(fixture, { nonce: EXEC_NONCES.approval, approval });
  return runExec(fixture, { argumentsList: [...mode.selector, NONCE_OPTION, EXEC_NONCES.approval, file] });
};

const writeRelativeCheck = (fixture) => {
  writeStubCheck(fixture.repository);
  return formatApprovalBlock(fixture, { check: APPROVAL_CHECK });
};
const writeDirectoryCheck = (fixture) => {
  const directory = join(fixture.root, APPROVAL_CHECK);
  mkdirSync(directory, RECURSIVE);
  return formatApprovalBlock(fixture, { check: directory });
};
const writeWrongCheckName = (fixture) => {
  const path = join(fixture.root, WRONG_APPROVAL_CHECK);
  cpSync(writeStubCheck(fixture.root), path);
  return formatApprovalBlock(fixture, { check: path });
};

const refusedApprovals = [
  ['an absent block', () => EMPTY, noApprovalDiagnostic],
  ['a doubled block', (fixture) => formatApprovalBlock(fixture).repeat(2), new RegExp(`2 .*${escapeRegex(PLAN_APPROVAL_HEADER)} blocks found`)],
  ['a block with an extra key', (fixture) => formatFencedBlock(PLAN_APPROVAL_HEADER, JSON.stringify({ ...makeApproval(fixture), extra: 'x' })), APPROVAL_KEYS],
  ['a block without check', () => formatFencedBlock(PLAN_APPROVAL_HEADER, JSON.stringify({ plan: APPROVED_PLAN, approval: approvalDigest })), APPROVAL_KEYS],
  ['a block holding an array', (fixture) => formatFencedBlock(PLAN_APPROVAL_HEADER, JSON.stringify([makeApproval(fixture)])), APPROVAL_KEYS],
  ['a block that is no JSON', () => formatFencedBlock(PLAN_APPROVAL_HEADER, `plan: ${APPROVED_PLAN}`), /block body is not valid JSON/],
  ['an approval of 63 hex', (fixture) => formatApprovalBlock(fixture, { approval: approvalDigest.slice(1) }), approvalCheckFormat],
  ['an upper-case approval', (fixture) => formatApprovalBlock(fixture, { approval: approvalDigest.toUpperCase() }), approvalCheckFormat],
  ['an approval that is not hex', (fixture) => formatApprovalBlock(fixture, { approval: 'g'.repeat(SHA256_HEX_LENGTH) }), approvalCheckFormat],
  ['a plan starting with -', (fixture) => formatApprovalBlock(fixture, { plan: `-${APPROVED_PLAN}` }), PLAN_FORMAT],
  ['an empty plan', (fixture) => formatApprovalBlock(fixture, { plan: EMPTY }), PLAN_FORMAT],
  ['a relative check path', writeRelativeCheck, checkPathPattern],
  ['a check path that does not exist', (fixture) => formatApprovalBlock(fixture, { check: join(fixture.root, ABSENT_MARKER, APPROVAL_CHECK) }), new RegExp(String.raw`cannot be read \(${MISSING_FILE}\)`)],
  ['a check path that is a directory', writeDirectoryCheck, /is not a regular file/],
  ['a check file not named cli.mjs', writeWrongCheckName, checkPathPattern],
  ['a check that exits non-zero', (fixture) => formatApprovalBlock(fixture, { check: writeStubCheckWithStatus({ directory: fixture.root, status: CHECK_REFUSED_EXIT }) }), /no approval record matches the plan .* its check exited 1/],
  ['a block standing only inside another fence', (fixture) => `${CONTRACT_FENCE}\x60md\n${formatApprovalBlock(fixture)}${CONTRACT_FENCE}\x60\n`, noApprovalDiagnostic],
];

describe('codex-exec.sh — a nonced run checks the plan approval — spec:plan-approval/S8', () => {
  for (const [label, formatBlock, expected] of refusedApprovals) {
    it(`reader refuses ${label}`, () => {
      const fixture = makeBareSandbox();
      const execution = runExtractedBash({
        source: approvalReader, call: APPROVAL_CALL, workingDirectory: fixture.repository, environment: buildFixtureEnvironment(fixture),
        input: formatContract(EXEC_NONCES.approval) + formatBlock(fixture),
      });
      assert.equal(execution.status, REFUSED_EXIT, execution.stderr);
      assert.match(execution.stderr, APPROVAL_REASON);
      assert.match(execution.stderr, expected);
    });
  }

  for (const mode of APPROVAL_MODES) {
    it(`${mode.label}: an absent approval refuses before any reservation or spend`, () => {
      const fixture = makeSandbox();
      const execution = runApproval(mode, { fixture, approval: EMPTY });
      assertPreSpendRefusal(execution, { diagnostic: noApprovalDiagnostic, directory: resolveStoreDirectory(fixture) });
    });

    it(`${mode.label}: a matching approval lets the mode proceed with the contract digest unchanged`, () => {
      const fixture = makeSandbox();
      const plan = `docs/plans/approved-${mode.session}.md`;
      const approval = hashBytes(plan);
      const execution = runApproval(mode, { fixture, approval: formatApprovalBlock(fixture, { plan, approval }) });
      assert.equal(execution.status, SUCCESS, execution.stderr);
      assert.deepEqual(readApprovalCalls(fixture), [[APPROVAL_CHECK_SUBCOMMAND, plan, APPROVAL_DIGEST_FLAG, approval]]);
      assert.match(execution.capturedArgumentText, formatArgumentLinePattern(CODEX_EXEC_SUBCOMMAND), 'codex exec was reached');
      assert.equal(formatArgumentLinePattern(RESUME_SUBCOMMAND).test(execution.capturedArgumentText), mode.selector.length > 0);
      const receipt = readExecReceipt(resolveStoreDirectory(fixture), EXEC_NONCES.approval);
      assert.equal(receipt.state, TERMINAL_STATE);
      assert.equal(receipt.nonce, EXEC_NONCES.approval);
      assert.equal(receipt.sessionId, mode.session);
      assert.equal(receipt.contractDigest, expectedContractDigest, CONTRACT_DIGEST_MESSAGE);
    });
  }

  it('a nonce-less run is byte-unchanged and needs no node', () => {
    const fixture = makeSandbox();
    const checkDirectory = join(fixture.root, REFUSING_APPROVAL_DIRECTORY);
    const check = writeStubCheckWithStatus({ directory: checkDirectory, status: CHECK_REFUSED_EXIT });
    const file = writeContract(fixture, { nonce: EXEC_NONCES.plainPrompt, approval: formatApprovalBlock(fixture, { check }) });
    const initialExecution = runExec(fixture, { argumentsList: [file] });
    const noRuntimeExecution = runExec(fixture, { argumentsList: [file], path: joinPath(fixture.binaryDirectory, fixture.cappingDirectory, getPathFarm([NODE_COMMAND])) });
    const prompt = readFileSync(join(fixture.repository, file), ENCODING);
    for (const execution of [initialExecution, noRuntimeExecution]) {
      assert.equal(execution.status, SUCCESS, execution.stderr);
      assert.ok(execution.capturedInput.includes(prompt.trimEnd()), 'the prompt reaches codex byte for byte');
    }
    assert.equal(noRuntimeExecution.stdout, initialExecution.stdout);
    assert.equal(noRuntimeExecution.capturedInput, initialExecution.capturedInput);
    assert.equal(existsSync(join(checkDirectory, CHECK_CALLS_FILE)), false, 'a nonce-less run never runs the check');
    assert.deepEqual(listExecArtifacts(resolveStoreDirectory(fixture)), []);
  });
});

const stringTarget = 'typeof target === ' + JSON.stringify(STRING_TYPE);
const finalMessagePathTest = `${stringTarget} && target.endsWith('${EXEC_FINAL_MESSAGE_FILE}')`;
const CAPTURE_PARAMETERS = 'target, ...remainingArguments';
const unreadableCaptureHook = formatFilesystemPreload([{
  method: 'readFileSync', parameters: CAPTURE_PARAMETERS, predicate: finalMessagePathTest,
  replacement: formatHookError({ code: 'EISDIR', diagnostic: 'EISDIR: injected unreadable capture' }),
}]);
const danglingCaptureHook = formatFilesystemPreload([{
  method: 'lstatSync', parameters: CAPTURE_PARAMETERS, predicate: finalMessagePathTest,
  replacement: '      return { isFile: () => false, isSymbolicLink: () => true, isDirectory: () => false };',
}]);
const formatJsonPathTest = (pathExpression) => `${pathExpression}.endsWith('${JSON_EXTENSION}')`;
const breakReceiptRename = formatFilesystemPreload([{
  method: 'renameSync', parameters: TRANSFER_PARAMETER_LIST, predicate: formatJsonPathTest('String(destination)'),
  replacement: formatHookError({ code: 'EACCES', diagnostic: 'EACCES: injected terminal-receipt failure' }),
}]);

const forgeSecondClaimPreload = formatFilesystemPreload([
  {
    method: 'renameSync', parameters: TRANSFER_PARAMETER_LIST, predicate: `String(destination).endsWith(${JSON.stringify(formatReportName(EXEC_NONCES.forgedOwner))})`,
    replacement: [
      '      const renamedReport = original(source, destination);',
      '      publication.reportPublished = true;',
      '      return renamedReport;',
    ].join(NEWLINE),
  },
  {
    method: 'readFileSync', parameters: CAPTURE_PARAMETERS,
    predicate: `publication.reportPublished && ${stringTarget} && ${formatJsonPathTest('target')}`,
    replacement: [
      '      const reservation = JSON.parse(String(original(target, ...remainingArguments)));',
      `      reservation.owner = ${JSON.stringify(FOREIGN_RUN_OWNER)};`,
      '      return JSON.stringify(reservation);',
    ].join(NEWLINE),
  },
], ['const publication = { reportPublished: false };']);
const UNREADABLE_CAPTURE_PRELOAD = 'eisdir.cjs';
const DANGLING_CAPTURE_PRELOAD = 'dangling.cjs';
const failedCaptureRows = [
  {
    title: 'an UNREADABLE final message is a failed probe — exit 71, never a silent empty report',
    nonce: EXEC_NONCES.unreadableCapture, name: UNREADABLE_CAPTURE_PRELOAD, body: unreadableCaptureHook,
    diagnostic: FAILED_CAPTURE_PROBE, receiptMessage: 'nothing terminal was published over a probe that failed',
  },
  {
    title: 'a DANGLING SYMLINK at the capture path is a failed probe, never a clean empty report',
    nonce: EXEC_NONCES.danglingCapture, name: DANGLING_CAPTURE_PRELOAD, body: danglingCaptureHook,
    diagnostic: CORRUPT_CAPTURE_PROBE, receiptMessage: 'nothing terminal was published over a corrupt capture',
  },
];

describe('codex-exec.sh — the fail-closed terminal receipt (D1/D3/3.1.d)', () => {
  it('a SUCCESSFUL run publishes a complete report and a terminal receipt that describes it', () => {
    const fixture = makeSandbox();
    const execution = runNonced(fixture, { nonce: EXEC_NONCES.successfulRun });
    const storeDirectory = resolveStoreDirectory(fixture);
    const receipt = readExecReceipt(storeDirectory, EXEC_NONCES.successfulRun);
    const reportBytes = readFileSync(join(storeDirectory, formatReportName(EXEC_NONCES.successfulRun)));
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.equal(receipt.state, TERMINAL_STATE);
    assert.equal(receipt.outcome, SUCCESS_OUTCOME);
    assert.equal(receipt.exitStatus, SUCCESS);
    assert.equal(receipt.reportLength, reportBytes.length, 'the receipt describes the bytes on disk');
    assert.equal(receipt.reportDigest, hashBytes(reportBytes));
    assert.equal(reportBytes.toString(), `${FINAL_MESSAGE}\n`, 'the report IS the delegate\'s final message');
    assert.match(execution.stderr, formatSuccessfulReceiptPattern(EXEC_NONCES.successfulRun));
  });

  it('a FAILED run still publishes a terminal receipt — with its exit status, outcome and session id', () => {
    const fixture = makeSandbox();
    const execution = runNonced(fixture, { nonce: EXEC_NONCES.failedRun, environment: { [CODEX_FAKE_EXIT_ENV]: String(FAKE_DELEGATION_FAILURE_EXIT) } });
    const receipt = readExecReceipt(resolveStoreDirectory(fixture), EXEC_NONCES.failedRun);
    assert.equal(execution.status, FAKE_DELEGATION_FAILURE_EXIT, 'the wrapper still exits with the run\'s own status');
    assert.equal(receipt.state, TERMINAL_STATE);
    assert.equal(receipt.exitStatus, FAKE_DELEGATION_FAILURE_EXIT);
    assert.equal(receipt.outcome, TRANSPORT_FAILURE);
    assert.equal(receipt.sessionId, DEFAULT_SESSION, 'the session id is captured BEFORE outcome branching — a failed run has one too');
    assert.match(execution.stderr, execFailureDiagnostic, 'the failure diagnostics still print, and BEFORE the receipt line');
    assert.ok(execution.stderr.indexOf(EXEC_FAILURE_TEXT) < execution.stderr.indexOf(EXEC_RECEIPT_PREFIX), 'a publication never swallows the trace tail');
  });

  it('an ABSENT capture and an EXISTING EMPTY one both record zero bytes — and neither is a failed probe', () => {
    const absent = makeSandbox();
    const absentRun = runNonced(absent, { nonce: EXEC_NONCES.absentCapture, environment: { [CODEX_FAKE_NO_OUT_ENV]: FLAG_ENABLED } });
    const absentReceipt = readExecReceipt(resolveStoreDirectory(absent), EXEC_NONCES.absentCapture);
    const absentReport = readFileSync(join(resolveStoreDirectory(absent), formatReportName(EXEC_NONCES.absentCapture)));
    assert.equal(absentRun.status, SUCCESS, absentRun.stderr);
    assert.match(absentRun.stderr, MISSING_FINAL_MESSAGE, 'the run says it has no answer rather than printing an empty one');
    assert.equal(absentReport.length, 0);
    assert.equal(absentReceipt.reportLength, 0);
    assert.equal(absentReceipt.reportDigest, hashBytes(Buffer.alloc(0)),
      'an absent final message is recorded as the sha256 of NO bytes, never as a failed probe');

    const empty = makeSandbox();
    const emptyRun = runNonced(empty, { nonce: EXEC_NONCES.emptyCapture, environment: { [CODEX_FAKE_EMPTY_OUT_ENV]: FLAG_ENABLED } });
    const emptyReceipt = readExecReceipt(resolveStoreDirectory(empty), EXEC_NONCES.emptyCapture);
    assert.equal(emptyRun.status, SUCCESS, emptyRun.stderr);
    assert.equal(emptyReceipt.reportLength, 0, 'an EXISTING empty capture records zero bytes too');
    assert.equal(emptyReceipt.reportDigest, absentReceipt.reportDigest,
      'DELIBERATE: the frozen D2 key set has no field that separates them, so the receipt does not pretend to');
    assert.match(emptyRun.stderr, MISSING_FINAL_MESSAGE,
      'the existing-but-EMPTY capture takes the same -s fallback — it too has no answer to print');
  });

  for (const { title, nonce, name, body, diagnostic, receiptMessage } of failedCaptureRows) {
    it(title, () => {
      const fixture = makeSandbox();
      writeNodeShim(fixture, { name, body });
      const execution = runNonced(fixture, { nonce });
      const receipt = readExecReceipt(resolveStoreDirectory(fixture), nonce);
      assert.equal(execution.status, PUBLICATION_FAILED_EXIT, execution.stderr);
      assert.match(execution.stderr, diagnostic);
      assert.equal(receipt.state, RESERVED_STATE, receiptMessage);
    });
  }

  it('a run that identified no session records sessionId null with outcome missing-identity', () => {
    const fixture = makeSandbox();
    const execution = runNonced(fixture, { nonce: EXEC_NONCES.missingIdentity, environment: { [CODEX_FAKE_NO_THREAD_ENV]: FLAG_ENABLED } });
    const receipt = readExecReceipt(resolveStoreDirectory(fixture), EXEC_NONCES.missingIdentity);
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.equal(receipt.sessionId, null);
    assert.equal(receipt.outcome, MISSING_IDENTITY_OUTCOME, 'exit 0 without an identity is never "success"');
  });

  it('a TIMEOUT publishes exitStatus 124 with outcome transport-failure', () => {
    const fixture = makeSandbox();
    const environment = configureDelegationTimeout(fixture);
    const execution = runNonced(fixture, { nonce: EXEC_NONCES.hardTimeout, environment: { ...environment, [HARD_TIMEOUT_SETTING]: HARD_TIMEOUT_FOR_TEST } });
    const receipt = readExecReceipt(resolveStoreDirectory(fixture), EXEC_NONCES.hardTimeout);
    assertDelegationTimeout(execution, { environment, duration: HARD_TIMEOUT_FOR_TEST });
    assert.equal(receipt.exitStatus, TIMEOUT_EXIT);
    assert.equal(receipt.outcome, TRANSPORT_FAILURE);
  });

  it('a FOREIGN owner refuses with NOTHING published — both artifacts stay byte-unchanged', () => {
    const fixture = makeSandbox();
    const storeDirectory = resolveStoreDirectory(fixture);
    const execution = runNonced(fixture, {
      nonce: EXEC_NONCES.foreignOwner,
      environment: { [CODEX_FAKE_TAMPER_ENV]: join(storeDirectory, formatExecReceiptName(EXEC_NONCES.foreignOwner)), [CODEX_FAKE_TAMPER_NONCE_ENV]: EXEC_NONCES.foreignOwner },
    });
    const receipt = readFileSync(join(storeDirectory, formatExecReceiptName(EXEC_NONCES.foreignOwner)), ENCODING);
    const reportExists = existsSync(join(storeDirectory, formatReportName(EXEC_NONCES.foreignOwner)));
    assert.equal(execution.status, FOREIGN_RESERVATION_EXIT, execution.stderr);
    assert.match(execution.stderr, FOREIGN_RESERVATION_REFUSAL);
    assert.equal(JSON.parse(receipt).owner, FOREIGN_RUN_OWNER, 'the foreign reservation is left exactly as it was found');
    assert.equal(reportExists, false, 'a foreign owner publishes NOTHING — not even the report');
    assert.match(execution.stderr, NO_ARTIFACTS_PUBLISHED);
    assert.doesNotMatch(execution.stderr, noReceiptReturnPattern);
    assert.match(execution.stderr, partialEditPattern, 'and the tree is named dirtied, never silently accepted');
  });

});

const FORGED_OWNER_PRELOAD = 'forge-owner.cjs';
const postReportFailureRows = [
  {
    title: 'a terminal-receipt write that fails AFTER the report exits 71 and says the report IS published',
    nonce: EXEC_NONCES.failedReplacement, name: BREAK_RECEIPT_PRELOAD, body: breakReceiptRename,
    diagnostic: TERMINAL_RECEIPT_PUBLICATION_FAILED,
    noPublicationMessage: 'the message must not deny bytes that are on disk',
    checkReport: (reportPath) => {
      const reportText = readFileSync(reportPath, ENCODING);
      assert.equal(reportText, `${FINAL_MESSAGE}\n`, 'the published report is complete and readable');
    },
    receiptMessage: 'the replace never happened, so the reservation is what survives here',
  },
  {
    title: 'a SECOND owner check that fails after the report exits 71 without claiming nothing was published',
    nonce: EXEC_NONCES.forgedOwner, name: FORGED_OWNER_PRELOAD, body: forgeSecondClaimPreload,
    diagnostic: FOREIGN_TERMINAL_RESERVATION,
    noPublicationMessage: 'after the report is on disk that claim is false',
    checkReport: (reportPath) => assert.equal(existsSync(reportPath), true, 'and the report really is there — which is what the message says'),
    receiptMessage: 'the refused terminal replace leaves the reservation reserved',
  },
];

describe('codex-exec.sh — the POST-report failure lanes never claim an untouched tree', () => {
  for (const { title, nonce, name, body, diagnostic, noPublicationMessage, checkReport, receiptMessage } of postReportFailureRows) {
    it(title, () => {
      const fixture = makeSandbox();
      writeNodeShim(fixture, { name, body });
      const storeDirectory = resolveStoreDirectory(fixture);
      const execution = runNonced(fixture, { nonce });
      assert.equal(execution.status, PUBLICATION_FAILED_EXIT, execution.stderr);
      assert.match(execution.stderr, diagnostic);
      assert.match(execution.stderr, REPORT_ONLY_DIAGNOSTIC);
      assert.doesNotMatch(execution.stderr, NO_PUBLICATION_DIAGNOSTIC, noPublicationMessage);
      checkReport(join(storeDirectory, formatReportName(nonce)));
      assert.equal(readExecReceipt(storeDirectory, nonce).state, RESERVED_STATE, receiptMessage);
    });
  }

  it('an inherited NODE_OPTIONS cannot reach the mint cores — the wrapper clears it', () => {
    const fixture = makeSandbox();
    const hook = join(fixture.root, BREAK_RECEIPT_PRELOAD);
    writeFileSync(hook, breakReceiptRename);
    const execution = runNonced(fixture, { nonce: EXEC_NONCES.inheritedNodeOptions, environment: { [NODE_OPTIONS_ENV]: `${NODE_REQUIRE_FLAG}=${hook}` } });
    const receipt = readExecReceipt(resolveStoreDirectory(fixture), EXEC_NONCES.inheritedNodeOptions);
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.equal(receipt.state, TERMINAL_STATE, 'the publication completed — the injected failure never reached it');
    assert.equal(receipt.outcome, SUCCESS_OUTCOME);
  });

});

const MINT_CORE_COUNT = 4;

describe('codex-exec.sh — the inline node mint cores stay intact', () => {
  it('every mint core is read by a BUILTIN, run with NODE_OPTIONS cleared, and asserted non-empty', () => {
    const source = readFileSync(execWrapperPath, ENCODING);
    assert.equal((source.match(/^ *IFS= read -r -d '' aw_js <<'AW_JS' \|\| true$/gm) ?? []).length, MINT_CORE_COUNT,
      'the four cores: the store-dir resolver, the contract header, the reservation, the terminal publication');
    assert.equal((source.match(/^AW_JS$/gm) ?? []).length, MINT_CORE_COUNT, 'each heredoc is terminated');
    assert.equal((source.match(new RegExp(String.raw`${NODE_OPTIONS_ENV}= ${NODE_COMMAND} ${NODE_EVAL_FLAG} "\$aw_js"`, 'g')) ?? []).length, MINT_CORE_COUNT, `every core runs with ${NODE_OPTIONS_ENV} cleared`);
    assert.equal((source.match(new RegExp(String.raw`${REQUIRE_CORE_FUNCTION} "\$aw_js"`, 'g')) ?? []).length, MINT_CORE_COUNT, 'and none runs before it is proven non-empty');
    assert.doesNotMatch(source, new RegExp(`${NODE_COMMAND} ${NODE_EVAL_FLAG} '`), 'no core may go back to a single-quoted -e string');
    assert.doesNotMatch(source, new RegExp(String.raw`${NODE_COMMAND} ${NODE_EVAL_FLAG} "\$\(cat`), 'no core may go back to a cat substitution');
  });
});
