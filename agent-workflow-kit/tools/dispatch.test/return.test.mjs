import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { it } from 'node:test';
import { EMPTY_TEXT } from '../../../scripts/testing/process-text/index.mjs';
import { allowedRecordedOutcomes, ORCHESTRATOR_OUTCOMES, treeDriftRefusal } from '../dispatch.mjs';
import { RETURN_OUTCOMES, SESSION_ID_NULLABLE_OUTCOMES, contractDigest, expectedBundleLength } from '../dispatch-record.mjs';
import { WRAPPER_OUTCOMES } from '../exec-receipt.mjs';
import { CONTRACT_IDENTITY, CONTRACT_NONCE, dispatchContract } from './dispatch-files.test.mjs';
import {
  BACKEND, DUPLICATE_LEDGER_REFUSAL, FAILED_ARTIFACT_PROBE, INVALID_UTF8_BYTES, LANE_CHANGE_PATH, LANE_CHANGE_TEXT,
  MALFORMED_RECEIPT_REFUSAL, NEVER_OPENED_NONCE, NOTHING_WRITTEN, ONE_SECOND, RECEIPT_FILENAME_REFUSAL, USAGE_EXIT,
  addSeconds, assertSuccess, freezeFixture, hashBytes, loadDispatchWorkspace, makeForeignReceiptPattern,
  makeIneligiblePattern, makeLiteralPattern, unopenedDispatchRefusal, makePlainDirectory, makeSuccessfulReturnPattern,
  reservedRecoveryPattern, terminalSessionPattern, verifyOnWorkspaceCopy, assertExitReasons, copyTemplateWorkspace,
} from './harness.test.mjs';
import {
  ACCEPTANCE_FAILURE, CONTRACT_REFUSAL, EMPTY_BYTES, EXECUTE_ROLE, FAILED_DELEGATE_EXIT, KILLED_EXIT_STATUS,
  NEW_COMPONENT_KIND, NO_OP_DIFF, PARTIAL_EDIT, RECEIPT_FIELDS, SUCCESS_OUTCOME, TRANSPORT_FAILURE, WAVE_THRESHOLDS,
  WRAPPER_PROVENANCE, STORE_FAILURE, makeDispatchRecord, makeRegistrationRecord, formatRetryPrefix, makeDigest,
  NEW_IMAGE_ID_PREFIX,
} from './ledger-records.test.mjs';
import {
  AGGREGATE_ARGUMENTS, EXIT_STATUS_FLAG, FOREIGN_NONCE, NO_RECEIPT_FLAG, OUTCOME_FLAG, REPORT_TEXT, RESERVED_RECEIPT,
  appendDuplicateDispatch, assertReturnRefusal, attemptReturn, degradeDispatch, fixtureContractDigest,
  makeArtifactPaths, makeNoReceiptFlags, makeRegisteredLaneTemplate, makeReturnArguments, openChangedLane,
  openRecordedDispatch, readReturn, recoveryArguments, returnArguments, writeLaneReceipt, writeLedgerRecords,
  writeMalformedReceipt,
} from './verb-drivers.test.mjs';

const UNKNOWN_OUTCOME = 'frobnicated';
const EMPTY_REPORT_REASON = 'empty-report';
const ALTERNATE_SCOPE = 'a different job entirely';
const DIFFERENT_REPORT = 'the report was rewritten after the run\n';
const DEGRADE_RATIONALE = 'the wrapper published no reservation; nothing about the run is knowable';
const DIGEST_START = 0;
const SHORT_DIGEST_WIDTH = 12;
const OPENING_DIGEST_PAIR = 'aa';
const CLOSING_DIGEST_PAIR = 'bb';
const DIGEST_ELLIPSIS = '…';
const DRIFT_SEPARATOR = ' → ';
const EARLY_OFFSET = -ONE_SECOND;
const missingRecoveryArguments = Object.freeze([...returnArguments, ...makeNoReceiptFlags(FAILED_DELEGATE_EXIT, STORE_FAILURE)]);
const MISSING_RECEIPT = /no exec receipt at /u;
const terminalOutcomeEcho = makeSuccessfulReturnPattern(CONTRACT_NONCE);
const EARLY_RECEIPT_REASONS = Object.freeze([/BEFORE this dispatch was opened/u, /cannot answer a dispatch that did not exist yet/u]);
const LATE_RECEIPT_REASONS = Object.freeze([/a LATE return/u, /measured from the dispatch record, not from whenever the wrapper happened to start/u]);
const CONTRADICTORY_REPORT_REASONS = Object.freeze([/contradicts the terminal receipt/u]);
const MISSING_REPORT_REASONS = Object.freeze([/no report artifact is at /u, /published BEFORE the receipt replaces the reservation/u]);
const missingReceiptReasons = Object.freeze([MISSING_RECEIPT, makeLiteralPattern(`${NO_RECEIPT_FLAG} reads the same path and would refuse the same way`), /close the thread with degrade/u]);
const DUPLICATE_PREFIX_REASONS = Object.freeze([DUPLICATE_LEDGER_REFUSAL, /refusing a duplicate dispatch/u]);
const inventedSuccessRefusal = makeLiteralPattern(`"${SUCCESS_OUTCOME}" is recordable only from a receipt that already says ${SUCCESS_OUTCOME}`);
const terminalRecoveryReasons = Object.freeze([makeLiteralPattern(`${NO_RECEIPT_FLAG} absorbs a RESERVATION, and the artifact at `, { suffixSource: '.* is TERMINAL' }), /discard proven facts and skip the report check/u]);
const RETURN_NO_WORK_TREE = /not inside a git work tree — a return is enumerated against a repository/u;
const alternateContractDigest = contractDigest({ ...dispatchContract, scope: ALTERNATE_SCOPE });
const DEGRADE_CLOSED = /and CLOSED the thread/u;
const CLOSED_THREAD_REFUSAL = /is already closed by/u;
const OUTCOME_LIST_SEPARATOR = ' | ';
const zeroClosureEcho = makeLiteralPattern(`${formatRetryPrefix(CONTRACT_NONCE)}degrade-closed · L = 0.000`);
const expectedDelegatedComponent = Object.freeze({
  kind: NEW_COMPONENT_KIND, path: LANE_CHANGE_PATH, objectId: NEW_IMAGE_ID_PREFIX + LANE_CHANGE_PATH,
  bytes: Buffer.byteLength(LANE_CHANGE_TEXT),
});

const verifyTerminalReturn = async (workspace) => {
  const dispatch = await openChangedLane(workspace);
  writeLaneReceipt(workspace, { dispatch });
  const absorbed = assertSuccess(await attemptReturn(workspace));
  assert.match(absorbed.stdout, terminalOutcomeEcho);
  assert.match(absorbed.stdout, terminalSessionPattern);
  const record = await readReturn(workspace);
  assert.partialDeepStrictEqual(record, {
    role: EXECUTE_ROLE, backend: dispatch.backend, contractDigest: dispatch.contractDigest, preTreeDigest: dispatch.preTreeDigest,
    diffDigest: record.postTreeDigest, reportLength: Buffer.byteLength(REPORT_TEXT), reportDigest: hashBytes(REPORT_TEXT),
    bundleLength: expectedBundleLength(record.diffLength, record.reportLength), wrapperVersion: RECEIPT_FIELDS.wrapperVersion,
    posture: RECEIPT_FIELDS.posture, metric: { denominatorBytes: record.bundleLength, provenance: WRAPPER_PROVENANCE, eligible: true },
  });
  assert.deepEqual(record.metric.components.find(({ path }) => path === LANE_CHANGE_PATH), expectedDelegatedComponent);
  assert.equal(record.metric.numeratorBytes, record.metric.components.reduce((sum, { bytes }) => sum + bytes, EMPTY_BYTES));
};

const receiptRefusals = freezeFixture([
  { name: 'reservation needs supervision', receipt: RESERVED_RECEIPT,
    reasons: [/still RESERVED/u, /SUPERVISION question, not a timeout/u, makeLiteralPattern(`${NO_RECEIPT_FLAG} ${EXIT_STATUS_FLAG} <n> ${OUTCOME_FLAG} <o>`)] },
  { name: 'foreign receipt identity', receipt: { fields: { nonce: FOREIGN_NONCE } },
    reasons: [makeForeignReceiptPattern(BACKEND, FOREIGN_NONCE), RECEIPT_FILENAME_REFUSAL] },
  { name: 'different contract', receipt: { fields: { contractDigest: alternateContractDigest } },
    reasons: [/executed a DIFFERENT contract than the one this thread opened/u] },
  { name: 'wrapper floor exceeds deadline', receipt: { fields: { capS: dispatchContract.deadlineS } },
    reasons: [/could outlive the deadline this thread was opened under/u] },
]);
const verifyReceiptRefusal = async (workspace, { receipt, reasons }) => {
  const dispatch = await openChangedLane(workspace);
  writeLaneReceipt(workspace, { dispatch, ...receipt });
  await assertReturnRefusal(workspace, { reasons });
};

const verifyWindow = async (context, template) => {
  const workspace = await copyTemplateWorkspace(context, template);
  const opening = await openChangedLane(workspace);
  writeLaneReceipt(workspace, { dispatch: opening, fields: { timestamp: addSeconds(opening.timestamp, EARLY_OFFSET) } });
  await assertReturnRefusal(workspace, { reasons: EARLY_RECEIPT_REASONS });
  writeLaneReceipt(workspace, { dispatch: opening, fields: { timestamp: opening.timestamp } });
  assertSuccess(await attemptReturn(workspace));

  const deadlineWorkspace = await copyTemplateWorkspace(context, template);
  const closing = await openChangedLane(deadlineWorkspace);
  writeLaneReceipt(deadlineWorkspace, { dispatch: closing, fields: { timestamp: addSeconds(closing.timestamp, closing.deadlineS) } });
  assertSuccess(await attemptReturn(deadlineWorkspace));
};

const verifyLateReceipt = async (workspace) => {
  const dispatch = await openChangedLane(workspace);
  writeLaneReceipt(workspace, { dispatch, fields: { timestamp: addSeconds(dispatch.timestamp, dispatch.deadlineS + ONE_SECOND) } });
  await assertReturnRefusal(workspace, { reasons: LATE_RECEIPT_REASONS });
};

const verifyReportArtifacts = async (workspace) => {
  const dispatch = await openChangedLane(workspace);
  const { reportPath } = makeArtifactPaths(workspace, dispatch);
  writeLaneReceipt(workspace, { dispatch });
  writeFileSync(reportPath, DIFFERENT_REPORT);
  await assertReturnRefusal(workspace, { reasons: CONTRADICTORY_REPORT_REASONS });
  writeLaneReceipt(workspace, { dispatch, report: EMPTY_TEXT });
  rmSync(reportPath);
  await assertReturnRefusal(workspace, { reasons: MISSING_REPORT_REASONS });
};

const makeReceiptDirectory = ({ receiptPath }) => {
  rmSync(receiptPath);
  mkdirSync(receiptPath);
};
const writeInvalidReport = ({ reportPath }) => writeFileSync(reportPath, Buffer.from(INVALID_UTF8_BYTES));
const artifactRefusals = freezeFixture([
  { name: 'directory receipt', prepare: makeReceiptDirectory, reasons: [/is a directory, not a regular file/u] },
  { name: 'malformed receipt', prepare: writeMalformedReceipt, reasons: [MALFORMED_RECEIPT_REFUSAL] },
  { name: 'unreadable report', prepare: writeInvalidReport, reasons: [FAILED_ARTIFACT_PROBE] },
]);
const verifyReceiptArtifacts = async (context, template) => {
  const workspace = await copyTemplateWorkspace(context, template);
  const dispatch = await openChangedLane(workspace);
  const paths = makeArtifactPaths(workspace, dispatch);
  const verifyArtifact = async ({ prepare, reasons }) => {
    writeLaneReceipt(workspace, { dispatch });
    try {
      prepare(paths);
      await assertReturnRefusal(workspace, { reasons });
    } finally {
      rmSync(paths.receiptPath, { recursive: true, force: true });
    }
  };
  for (const row of artifactRefusals) await context.test(row.name, () => verifyArtifact(row));
  rmSync(paths.reportPath);
  const ordinary = await assertReturnRefusal(workspace, { reasons: missingReceiptReasons });
  const recovered = await assertReturnRefusal(workspace, { argumentsList: missingRecoveryArguments, reasons: [MISSING_RECEIPT] });
  assert.equal(recovered.stderr, ordinary.stderr);
};

const verifyIllegalPrefix = async (workspace) => {
  await assertReturnRefusal(workspace, { argumentsList: makeReturnArguments(NEVER_OPENED_NONCE), reasons: [unopenedDispatchRefusal] });
  appendDuplicateDispatch(workspace, await openRecordedDispatch(workspace));
  await assertReturnRefusal(workspace, { reasons: DUPLICATE_PREFIX_REASONS });
};

const makeOutcomeArguments = (outcome) => makeReturnArguments(CONTRACT_NONCE, [OUTCOME_FLAG, outcome]);
const FAILED_RECEIPT_FIELDS = Object.freeze({ outcome: TRANSPORT_FAILURE, exitStatus: KILLED_EXIT_STATUS, sessionId: null });
const verifyExplicitOutcome = async (workspace, { preflight, fields, outcome }) => {
  const dispatch = await openChangedLane(workspace);
  writeLaneReceipt(workspace, { dispatch, fields });
  await preflight(workspace, dispatch);
  assertSuccess(await attemptReturn(workspace, makeOutcomeArguments(outcome)));
  assert.equal((await readReturn(workspace)).outcome, outcome);
};
const sidewaysOutcomes = freezeFixture([
  { outcome: TRANSPORT_FAILURE, reason: makeLiteralPattern(`may not be recorded over a receipt that says "${SUCCESS_OUTCOME}"`) },
  { outcome: UNKNOWN_OUTCOME, reason: makeLiteralPattern(`${OUTCOME_FLAG} must be one of ${[SUCCESS_OUTCOME, TRANSPORT_FAILURE].join(OUTCOME_LIST_SEPARATOR)}`) },
]);
const verifySidewaysOutcome = async (workspace) => {
  for (const { outcome, reason } of sidewaysOutcomes) {
    const refused = await attemptReturn(workspace, makeOutcomeArguments(outcome));
    assertExitReasons(refused, { code: USAGE_EXIT, reasons: [reason] });
    assert.equal(await readReturn(workspace), undefined);
  }
};
const verifyLiedOutcome = async (workspace, dispatch) => {
  writeLaneReceipt(workspace, { dispatch, fields: { ...FAILED_RECEIPT_FIELDS, exitStatus: FAILED_DELEGATE_EXIT } });
  const refused = await attemptReturn(workspace, makeOutcomeArguments(SUCCESS_OUTCOME));
  assertExitReasons(refused, { code: USAGE_EXIT, reasons: [inventedSuccessRefusal] });
  assert.equal(await readReturn(workspace), undefined);
  writeLaneReceipt(workspace, { dispatch, fields: FAILED_RECEIPT_FIELDS });
};
const assertAwaitingReturn = async (workspace) => assert.equal(await readReturn(workspace), undefined);
const outcomeCases = freezeFixture([
  { name: 'keeps success after sideways and unknown outcomes refuse', preflight: verifySidewaysOutcome, fields: {}, outcome: SUCCESS_OUTCOME },
  { name: 'records an acceptance judgment', preflight: assertAwaitingReturn, fields: {}, outcome: ACCEPTANCE_FAILURE },
  { name: 'records a contract refusal after invented success refuses', preflight: verifyLiedOutcome,
    fields: FAILED_RECEIPT_FIELDS, outcome: CONTRACT_REFUSAL },
]);

const verifyReservedRecovery = async (workspace, { open, reason, verifyRecord }) => {
  const dispatch = await open(workspace);
  writeLaneReceipt(workspace, { dispatch, ...RESERVED_RECEIPT });
  const recovered = assertSuccess(await attemptReturn(workspace, recoveryArguments));
  assert.match(recovered.stdout, makeIneligiblePattern(reason));
  const record = await readReturn(workspace);
  assert.equal(record.metric.ineligibleReason, reason);
  assert.equal(record.reportLength, EMPTY_BYTES);
  verifyRecord({ recovered, record });
};
const verifyChangedRecovery = ({ recovered, record }) => {
  assert.match(recovered.stdout, reservedRecoveryPattern);
  assert.partialDeepStrictEqual(record, {
    outcome: TRANSPORT_FAILURE, exitStatus: KILLED_EXIT_STATUS, sessionId: null,
    wrapperVersion: RECEIPT_FIELDS.wrapperVersion, posture: RECEIPT_FIELDS.posture,
  });
  assert.ok(record.metric.numeratorBytes > EMPTY_BYTES);
};
const verifyUnchangedRecovery = ({ record }) => {
  assert.equal(record.diffLength, EMPTY_BYTES);
  assert.equal(record.metric.numeratorBytes, EMPTY_BYTES);
};
const recoveryCases = freezeFixture([
  { name: 'reservation supplies wrapper metadata and an empty report', open: openChangedLane, reason: EMPTY_REPORT_REASON, verifyRecord: verifyChangedRecovery },
  { name: 'unchanged tree has no-op-diff priority', open: openRecordedDispatch, reason: NO_OP_DIFF, verifyRecord: verifyUnchangedRecovery },
]);
const verifyTerminalRecovery = async (workspace) => {
  const dispatch = await openChangedLane(workspace);
  writeLaneReceipt(workspace, { dispatch });
  await assertReturnRefusal(workspace, { argumentsList: recoveryArguments, reasons: terminalRecoveryReasons });
  assertSuccess(await attemptReturn(workspace));
  assert.equal((await readReturn(workspace)).outcome, SUCCESS_OUTCOME);
};
const statusFlags = Object.freeze([EXIT_STATUS_FLAG, String(FAILED_DELEGATE_EXIT)]);
const recoveryUsage = freezeFixture([
  { flags: [NO_RECEIPT_FLAG, OUTCOME_FLAG, TRANSPORT_FAILURE], reason: makeLiteralPattern(`${EXIT_STATUS_FLAG} is required`) },
  { flags: [NO_RECEIPT_FLAG, ...statusFlags], reason: makeLiteralPattern(`${OUTCOME_FLAG} is required with ${NO_RECEIPT_FLAG}`) },
  { flags: [NO_RECEIPT_FLAG, ...statusFlags, OUTCOME_FLAG, PARTIAL_EDIT],
    reason: makeLiteralPattern(`outside the ${NO_RECEIPT_FLAG} set ${SESSION_ID_NULLABLE_OUTCOMES.join(OUTCOME_LIST_SEPARATOR)}`) },
  { flags: statusFlags, reason: makeLiteralPattern(`${EXIT_STATUS_FLAG} belongs to the ${NO_RECEIPT_FLAG} lane`) },
]);
const verifyRecoveryUsage = async (workspace) => {
  writeLaneReceipt(workspace, { dispatch: await openChangedLane(workspace), ...RESERVED_RECEIPT });
  for (const { flags, reason } of recoveryUsage) {
    const refused = await attemptReturn(workspace, [...returnArguments, ...flags]);
    assertExitReasons(refused, { code: USAGE_EXIT, reasons: [reason] });
  }
  assert.equal(await readReturn(workspace), undefined);
};
const verifyMissingRecovery = async (workspace) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  const dispatch = await openChangedLane(workspace);
  const closed = await degradeDispatch(workspace, { ...CONTRACT_IDENTITY, rationale: DEGRADE_RATIONALE });
  assert.match(closed.stdout, DEGRADE_CLOSED);
  const aggregate = assertSuccess(runDispatchVerb(workspace, AGGREGATE_ARGUMENTS));
  assert.match(aggregate.stdout, zeroClosureEcho);
  writeLaneReceipt(workspace, { dispatch });
  await assertReturnRefusal(workspace, { reasons: [CLOSED_THREAD_REFUSAL] });
};

const returnCases = freezeFixture([
  ...[
    { name: 'terminal receipt binds bytes, bundle and eligible metric', verify: verifyTerminalReturn },
    ...receiptRefusals.map((row) => ({ ...row, verify: verifyReceiptRefusal })),
    { name: 'receipt past the absolute deadline', verify: verifyLateReceipt },
    { name: 'contradictory and absent reports', verify: verifyReportArtifacts },
    { name: 'unopened dispatch and duplicate ledger prefix', verify: verifyIllegalPrefix },
    ...outcomeCases.map((row) => ({ ...row, verify: verifyExplicitOutcome })),
    ...recoveryCases.map((row) => ({ ...row, verify: verifyReservedRecovery })),
    { name: 'terminal receipt refuses recovery and accepts ordinary return', verify: verifyTerminalRecovery },
    { name: 'recovery flag usage', verify: verifyRecoveryUsage },
    { name: 'absent reservation requires degrade', verify: verifyMissingRecovery },
  ].map(({ name, verify, ...row }) => ({ name, verify: verifyOnWorkspaceCopy(verify, row) })),
  { name: 'directory, invalid, unreadable and absent artifacts', verify: verifyReceiptArtifacts },
  { name: 'early receipt refuses and both bounds are inclusive', verify: verifyWindow },
]);
it('return in committed workspaces', async (context) => {
  const template = await makeRegisteredLaneTemplate(context);
  for (const { name, verify } of returnCases) await context.test(name, (caseContext) => verify(caseContext, template));
});

it('the outcome override vocabulary admits only wrapper facts and orchestrator judgments', () => {
  assert.deepEqual([...ORCHESTRATOR_OUTCOMES].sort(), RETURN_OUTCOMES.filter((outcome) => !WRAPPER_OUTCOMES.includes(outcome)).sort());
  assert.deepEqual([...allowedRecordedOutcomes(TRANSPORT_FAILURE)].sort(), [TRANSPORT_FAILURE, ...ORCHESTRATOR_OUTCOMES].sort());
});

const makeShortDigest = (digest) => digest.slice(DIGEST_START, SHORT_DIGEST_WIDTH) + DIGEST_ELLIPSIS;
const openingDigest = makeDigest(OPENING_DIGEST_PAIR);
const closingDigest = makeDigest(CLOSING_DIGEST_PAIR);
const driftDigestPattern = makeLiteralPattern(
  `the tree moved WHILE the return was being computed (${makeShortDigest(openingDigest)}${DRIFT_SEPARATOR}${makeShortDigest(closingDigest)})`,
);

it('the drift bracket includes both digests and leaves the ledger alone', () => {
  assert.equal(treeDriftRefusal(openingDigest, openingDigest), null);
  const refused = treeDriftRefusal(openingDigest, closingDigest);
  assert.match(refused, driftDigestPattern);
  assert.match(refused, NOTHING_WRITTEN);
});

it('return requires a Git work tree even with a ledger and both artifacts', async (context) => {
  const workspace = makePlainDirectory(context);
  const registration = makeRegistrationRecord({ ...WAVE_THRESHOLDS, timestamp: addSeconds(workspace.now(), EARLY_OFFSET) });
  const dispatch = makeDispatchRecord({ nonce: CONTRACT_NONCE, contractDigest: fixtureContractDigest, timestamp: workspace.now() });
  writeLedgerRecords(workspace, [registration, dispatch]);
  writeLaneReceipt(workspace, { dispatch });
  await assertReturnRefusal(workspace, { reasons: [RETURN_NO_WORK_TREE] });
});
