import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { EMPTY_TEXT, SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { makeEnvironment } from '../../../scripts/testing/repository-builders/index.mjs';
import { mainAwait } from '../dispatch.mjs';
import { CONTRACT_IDENTITY, CONTRACT_NONCE, dispatchContract, makeDispatchContract } from './dispatch-files.test.mjs';
import {
  ARRIVED, ARRIVED_TERMINAL, AWAIT_EXPIRED, BACKEND, DUPLICATE_LEDGER_REFUSAL, EMPTY_LIST, FAILED_ARTIFACT_PROBE,
  INVALID_UTF8_BYTES, MALFORMED_RECEIPT_REFUSAL, MILLISECONDS_PER_SECOND, NEVER_OPENED_NONCE, NO_WRITER_SLOT,
  ONE_SECOND, RECEIPT_FILENAME_REFUSAL, REFUSAL_EXIT, RESERVED_PENDING, UNANSWERED_EXIT, USAGE_EXIT, addSeconds,
  assertRefusalWithoutWrite, assertSuccess, freezeFixture, loadDispatchWorkspace, makeForeignReceiptPattern,
  makeLiteralPattern, makeMissingReceiptPattern, unopenedDispatchRefusal, makeUnknownArgumentRefusal,
  terminalArrivalDetailPattern, verifyOnWorkspaceCopy, assertExitReasons, assertRefused, copyTemplateWorkspace,
} from './harness.test.mjs';
import { MAKE_FIFO_COMMAND } from './repository-tree.test.mjs';
import {
  AWAIT_VERB, FOREIGN_NONCE, NONCE_FLAG, NO_RECEIPT_FLAG, RESERVED_RECEIPT, TIMEOUT_FLAG, appendDuplicateDispatch,
  awaitArguments, degradeDispatch, foldDispatch, makeArtifactPaths, makeAwaitArguments, makeRegisteredLaneTemplate,
  makeTimeoutArguments, openRecordedDispatch, recoveryArguments, returnArguments, writeExecFixture,
  writeMalformedReceipt,
} from './verb-drivers.test.mjs';

const WAIT_SECONDS = 60;
const LATE_START_SECONDS = 600;
const remainingSeconds = dispatchContract.deadlineS - LATE_START_SECONDS;
const beyondDeadlineSeconds = dispatchContract.deadlineS + ONE_SECOND;
const UNREPRESENTABLE_DEADLINE_SECONDS = 9007199254740885;
const INVALID_CLOCK = 'not an instant';
const ZERO_TIMEOUT = '0';
const LANE_WITHOUT_RECEIPT = 'lane-3';
const INITIAL_ELAPSED = 0;
const FIRST_POLL = 0;
const MID_WAIT_POLL = 2;
const POLL_MILLISECONDS = 2000;
const LAST_WAIT_POLL = WAIT_SECONDS * MILLISECONDS_PER_SECOND / POLL_MILLISECONDS;
const DATE_RANGE_REASON = /beyond the range a date can represent/u;
const POLL_INCREMENT = 1;
const IMPOSSIBLE_WAIT = 'the wait was ADMITTED past the deadline';
const SAFE_SLEEP_LIMIT = 200;
const REGISTERED_DISPATCH_RECORD_COUNT = 2;
const DEADLINE_REFUSAL = /reaches past this dispatch's ABSOLUTE deadline/u;
const NOTHING_WAITED = /nothing was waited on/u;
const ONLY_EXEC_RECEIPT = /only an exec receipt answers an exec dispatch/u;
const timeoutEcho = makeLiteralPattern(`TIMEOUT after ${WAIT_SECONDS}s`);
const remainingEcho = makeLiteralPattern(`still INSIDE its absolute deadline (${dispatchContract.deadlineS - WAIT_SECONDS}s remain`);
const makeRemainingPattern = (seconds) => makeLiteralPattern(`of which ${seconds}s remain`);
const neverOpenedArguments = makeAwaitArguments(NEVER_OPENED_NONCE);

const ignorePoll = () => undefined;
const makeWaitClock = ({ workspace, start, observePoll }) => {
  const timer = { elapsed: INITIAL_ELAPSED, pollCount: FIRST_POLL };
  return {
    cwd: workspace.root, env: workspace.environment, pollMs: POLL_MILLISECONDS,
    now: () => new Date(Date.parse(start) + timer.elapsed).toISOString(),
    sleep: async (milliseconds) => {
      timer.elapsed += milliseconds;
      timer.pollCount += POLL_INCREMENT;
      observePoll(timer.pollCount, timer.elapsed);
      assert.ok(timer.pollCount <= SAFE_SLEEP_LIMIT, IMPOSSIBLE_WAIT);
    },
    timer,
  };
};
const waitAt = async (workspace, {
  dispatch, offset = INITIAL_ELAPSED, timeout = EMPTY_LIST, observePoll = ignorePoll,
  argumentsList = makeAwaitArguments(dispatch.nonce, timeout),
}) => {
  const clock = makeWaitClock({ workspace, start: addSeconds(dispatch.timestamp, offset), observePoll });
  const outcome = await mainAwait(argumentsList, clock);
  return { ...outcome, pollCount: clock.timer.pollCount };
};
const waitTimeout = Object.freeze(makeTimeoutArguments(WAIT_SECONDS));
const overDeadlineTimeout = Object.freeze(makeTimeoutArguments(beyondDeadlineSeconds));
const reserveLane = async (workspace, contract) => {
  const dispatch = await openRecordedDispatch(workspace, contract);
  writeExecFixture(workspace, { dispatch, ...RESERVED_RECEIPT });
  return dispatch;
};

const reserveOnCopy = async (context, template) => {
  const workspace = await copyTemplateWorkspace(context, template);
  const dispatch = await reserveLane(workspace);
  return { workspace, dispatch, receiptPath: makeArtifactPaths(workspace, dispatch).receiptPath };
};

const verifyReservedThenTerminal = async (workspace) => {
  const { readLedgerRecords } = await loadDispatchWorkspace();
  const dispatch = await reserveLane(workspace);
  const before = readLedgerRecords(workspace);
  assert.equal(before.length, REGISTERED_DISPATCH_RECORD_COUNT);
  const pending = await waitAt(workspace, { dispatch, timeout: waitTimeout });
  assertExitReasons(pending, { code: UNANSWERED_EXIT, reasons: [RESERVED_PENDING, timeoutEcho, remainingEcho, NO_WRITER_SLOT] });
  assert.equal(pending.stdout, EMPTY_TEXT);
  assert.ok(pending.pollCount > FIRST_POLL);
  assert.deepEqual(readLedgerRecords(workspace), before);

  writeExecFixture(workspace, { dispatch });
  const arrived = assertSuccess(await waitAt(workspace, { dispatch }));
  assert.match(arrived.stdout, ARRIVED_TERMINAL);
  assert.match(arrived.stdout, terminalArrivalDetailPattern);
  assert.equal(arrived.pollCount, FIRST_POLL);
  assert.deepEqual(readLedgerRecords(workspace), before);
};

const verifyArrivalDuringWait = async (workspace, { arrivalPoll }) => {
  const dispatch = await reserveLane(workspace);
  const observePoll = (pollCount, elapsed) => {
    if (pollCount !== arrivalPoll) return;
    writeExecFixture(workspace, { dispatch, fields: {
      timestamp: addSeconds(dispatch.timestamp, elapsed / MILLISECONDS_PER_SECOND),
    } });
  };
  const arrived = assertSuccess(await waitAt(workspace, { dispatch, timeout: waitTimeout, observePoll }));
  assert.equal(arrived.pollCount, arrivalPoll);
};
const duringWaitCases = freezeFixture([
  { name: 'terminal replacement arrives on the next poll', arrivalPoll: MID_WAIT_POLL },
  { name: 'arrival exactly at the wait bound precedes timeout', arrivalPoll: LAST_WAIT_POLL },
]);
const fullWindowEcho = makeRemainingPattern(dispatchContract.deadlineS);
const remainingTimeCases = freezeFixture([
  { timeout: makeTimeoutArguments(remainingSeconds + ONE_SECOND), offset: LATE_START_SECONDS, code: REFUSAL_EXIT,
    reason: makeRemainingPattern(remainingSeconds) },
  { timeout: makeTimeoutArguments(remainingSeconds), offset: LATE_START_SECONDS, code: UNANSWERED_EXIT, reason: AWAIT_EXPIRED },
]);
const verifyRemainingTime = async (workspace) => {
  const dispatch = await reserveLane(workspace);
  for (const { timeout, offset, code, reason } of remainingTimeCases) {
    assertExitReasons(await waitAt(workspace, { dispatch, timeout, offset }), { code, reasons: [reason] });
  }
};
const verifyTimeoutPrecedence = async (workspace) => {
  const dispatch = await reserveLane(workspace);
  const refused = await waitAt(workspace, { dispatch, timeout: overDeadlineTimeout });
  assertExitReasons(refused, { code: REFUSAL_EXIT, reasons: [DEADLINE_REFUSAL, NOTHING_WAITED, fullWindowEcho] });
  assert.equal(refused.pollCount, FIRST_POLL);
  writeExecFixture(workspace, { dispatch });
  const arrived = assertSuccess(await waitAt(workspace, { dispatch, timeout: overDeadlineTimeout }));
  assert.match(arrived.stdout, ARRIVED);
  assert.equal(arrived.pollCount, FIRST_POLL);
};
const verifyExpiredPrecedence = async (workspace) => {
  const dispatch = await reserveLane(workspace);
  const expired = await waitAt(workspace, { dispatch, offset: beyondDeadlineSeconds, timeout: waitTimeout });
  assertExitReasons(expired, { code: UNANSWERED_EXIT, reasons: [AWAIT_EXPIRED] });
  assert.equal(expired.pollCount, FIRST_POLL);
  writeExecFixture(workspace, { dispatch, fields: { timestamp: addSeconds(dispatch.timestamp, beyondDeadlineSeconds) } });
  const arrived = assertSuccess(await waitAt(workspace, { dispatch, offset: beyondDeadlineSeconds }));
  assert.match(arrived.stdout, ARRIVED);
};
const expiryReasons = Object.freeze([
  /SUPERVISION question, not an outcome/u, /join or reap it/u,
  makeLiteralPattern(`return ${NO_RECEIPT_FLAG} or degrade`), NO_WRITER_SLOT,
]);
const verifyExpiry = async (workspace) => {
  const dispatch = await reserveLane(workspace);
  const waited = await waitAt(workspace, { dispatch, offset: dispatchContract.deadlineS });
  assertExitReasons(waited, { code: UNANSWERED_EXIT, reasons: expiryReasons });
  assert.equal(waited.stdout, EMPTY_TEXT);
};

const SYMLINK_TARGET = 'somewhere-else.json';
const makeReceiptLink = ({ workspace, receiptPath }) => symlinkSync(join(workspace.gitDirectory, SYMLINK_TARGET), receiptPath);
const makeReceiptFifo = ({ workspace, receiptPath }) => {
  const child = spawnSync(MAKE_FIFO_COMMAND, [receiptPath], {
    cwd: workspace.root, encoding: TEXT_ENCODING, env: makeEnvironment(workspace.root, workspace.environment),
  });
  assert.equal(child.error, undefined);
  assert.equal(child.status, SUCCESS_EXIT, child.stderr);
};
const writeUnreadableReceipt = ({ receiptPath }) => writeFileSync(receiptPath, Buffer.from(INVALID_UTF8_BYTES));
const artifactCases = freezeFixture([
  { name: 'symlink', write: makeReceiptLink, reasons: [/is a symlink, not a regular file — never followed, never read/u] },
  { name: 'FIFO', write: makeReceiptFifo, reasons: [/is a FIFO, not a regular file/u] },
  { name: 'invalid UTF-8', write: writeUnreadableReceipt, reasons: [/invalid UTF-8 in the file/u, FAILED_ARTIFACT_PROBE] },
  { name: 'malformed JSON', write: writeMalformedReceipt, reasons: [MALFORMED_RECEIPT_REFUSAL, ONLY_EXEC_RECEIPT] },
]);
const verifyArtifactRefusals = async (context, template) => {
  const { workspace, dispatch, receiptPath } = await reserveOnCopy(context, template);
  rmSync(receiptPath);
  const verifyArtifact = async ({ write, reasons: [reason, ...details] }) => {
    try {
      write({ workspace, receiptPath });
      await assertRefusalWithoutWrite(workspace, { attempt: () => waitAt(workspace, { dispatch }), reason, details });
    } finally {
      rmSync(receiptPath, { force: true });
    }
  };
  for (const row of artifactCases) await context.test(row.name, () => verifyArtifact(row));
};

const ARTIFACT_SCHEMA = 1;
const REVIEW_ARTIFACT = Object.freeze({ schema: ARTIFACT_SCHEMA, artifact: 'code', backend: BACKEND, verdict: 'ship', fingerprint: null });
const makeReviewBody = () => REVIEW_ARTIFACT;
const useDispatchBody = (dispatch) => dispatch;
const makeFindingBody = (dispatch) => ({
  schema: ARTIFACT_SCHEMA, backend: dispatch.backend, nonce: dispatch.nonce, fingerprint: dispatch.preTreeDigest, findings: EMPTY_LIST,
});
const neighboringFamilies = freezeFixture([
  { name: 'review receipt', makeBody: makeReviewBody },
  { name: 'delegation ledger line', makeBody: useDispatchBody },
  { name: 'finding manifest', makeBody: makeFindingBody },
]);
const verifyNeighboringFamilies = async (context, template) => {
  const { workspace, dispatch, receiptPath } = await reserveOnCopy(context, template);
  const verifyFamily = async (makeBody) => {
    writeFileSync(receiptPath, JSON.stringify(makeBody(dispatch)));
    const refused = await assertRefusalWithoutWrite(workspace, { attempt: () => waitAt(workspace, { dispatch }), reason: ONLY_EXEC_RECEIPT });
    assert.equal(refused.stdout, EMPTY_TEXT);
  };
  for (const { name, makeBody } of neighboringFamilies) await context.test(name, () => verifyFamily(makeBody));
  writeExecFixture(workspace, { dispatch, ...RESERVED_RECEIPT });
  const pending = await waitAt(workspace, { dispatch, timeout: makeTimeoutArguments(ONE_SECOND) });
  assertExitReasons(pending, { code: UNANSWERED_EXIT, reasons: [RESERVED_PENDING] });
};
const verifyForeignIdentity = async (workspace) => {
  const dispatch = await openRecordedDispatch(workspace);
  writeExecFixture(workspace, { dispatch, fields: { nonce: FOREIGN_NONCE } });
  const refused = await waitAt(workspace, { dispatch });
  assertExitReasons(refused, {
    code: REFUSAL_EXIT, reasons: [makeForeignReceiptPattern(BACKEND, FOREIGN_NONCE), RECEIPT_FILENAME_REFUSAL],
  });
};

const closeByRecovery = async (workspace) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  const dispatch = await reserveLane(workspace);
  assertSuccess(runDispatchVerb(workspace, recoveryArguments));
  return dispatch;
};
const closeByDegrade = async (workspace) => {
  const dispatch = await openRecordedDispatch(workspace);
  await degradeDispatch(workspace, CONTRACT_IDENTITY);
  return dispatch;
};
const closeByFold = async (workspace) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  const dispatch = await openRecordedDispatch(workspace);
  writeExecFixture(workspace, { dispatch });
  assertSuccess(runDispatchVerb(workspace, returnArguments));
  assertSuccess(await foldDispatch(workspace, CONTRACT_NONCE));
  return dispatch;
};
const verifyClosedRefusal = async (workspace, { close, reason }) => {
  const dispatch = await close(workspace);
  const refused = await waitAt(workspace, { dispatch, timeout: waitTimeout });
  assertRefused(refused, reason);
  assert.equal(refused.pollCount, FIRST_POLL);
};
const verifyFoldedArrival = async (workspace) => {
  const dispatch = await closeByFold(workspace);
  const arrived = assertSuccess(await waitAt(workspace, { dispatch }));
  assert.match(arrived.stdout, ARRIVED);
};
const closedCases = freezeFixture([
  { name: 'closed by a transport-failure return', close: closeByRecovery, reason: /is already CLOSED by its transport-failure return/u },
  { name: 'closed by degrade', close: closeByDegrade, reason: /is already CLOSED by its degrade/u },
]);

const verifyHugeDeadline = async (workspace) => {
  const contract = makeDispatchContract({ nonce: CONTRACT_NONCE, fields: { deadlineS: UNREPRESENTABLE_DEADLINE_SECONDS } });
  const dispatch = await reserveLane(workspace, contract);
  const refuseSleep = () => assert.fail(IMPOSSIBLE_WAIT);
  const refused = await waitAt(workspace, { dispatch, timeout: makeTimeoutArguments(UNREPRESENTABLE_DEADLINE_SECONDS + ONE_SECOND), observePoll: refuseSleep });
  assertRefused(refused, DEADLINE_REFUSAL);
  assert.equal(refused.pollCount, FIRST_POLL);
  const waited = await waitAt(workspace, { dispatch, timeout: waitTimeout });
  assertExitReasons(waited, { code: UNANSWERED_EXIT, reasons: [DATE_RANGE_REASON] });
};
const verifyLedgerLegality = async (workspace) => {
  const unopened = await mainAwait(neverOpenedArguments, makeWaitClock({ workspace, start: workspace.now(), observePoll: ignorePoll }));
  assertRefused(unopened, unopenedDispatchRefusal);
  const dispatch = await openRecordedDispatch(workspace);
  appendDuplicateDispatch(workspace, dispatch);
  assertRefused(await waitAt(workspace, { dispatch }), DUPLICATE_LEDGER_REFUSAL);
};

const readInvalidClock = () => INVALID_CLOCK;
const selectFixtureClock = (clock) => clock.now;
const selectInvalidClock = () => readInvalidClock;
const usageCases = freezeFixture([
  { argumentsList: [AWAIT_VERB, CONTRACT_NONCE], selectNow: selectFixtureClock,
    reason: makeUnknownArgumentRefusal(CONTRACT_NONCE + ' — await takes flags only') },
  { argumentsList: [AWAIT_VERB], selectNow: selectFixtureClock, reason: makeLiteralPattern(`${NONCE_FLAG} is required`) },
  { argumentsList: [...awaitArguments, TIMEOUT_FLAG, ZERO_TIMEOUT], selectNow: selectFixtureClock,
    reason: makeLiteralPattern(`${TIMEOUT_FLAG} must be at least ${ONE_SECOND}`) },
  { argumentsList: awaitArguments, selectNow: selectInvalidClock, reason: /did not produce an instant/u },
]);
const verifyUsage = async (workspace) => {
  const dispatch = await openRecordedDispatch(workspace);
  writeExecFixture(workspace, { dispatch });
  const clock = makeWaitClock({ workspace, start: dispatch.timestamp, observePoll: ignorePoll });
  for (const { argumentsList, selectNow, reason } of usageCases) {
    const refused = await mainAwait(argumentsList, { ...clock, now: selectNow(clock) });
    assertExitReasons(refused, { code: USAGE_EXIT, reasons: [reason] });
  }
};

const neverPublishedReceipt = makeMissingReceiptPattern(BACKEND, LANE_WITHOUT_RECEIPT);
const verifyNeverPublished = async (workspace) => {
  const dispatch = await openRecordedDispatch(workspace, makeDispatchContract({ nonce: LANE_WITHOUT_RECEIPT }));
  const waited = await waitAt(workspace, { dispatch, timeout: makeTimeoutArguments(ONE_SECOND) });
  assertExitReasons(waited, { code: UNANSWERED_EXIT, reasons: [neverPublishedReceipt] });
};

const awaitCases = freezeFixture([
  ...[
    { name: 'reserved then terminal without ledger writes', verify: verifyReservedThenTerminal },
    ...duringWaitCases.map((row) => ({ ...row, verify: verifyArrivalDuringWait })),
    { name: 'timeout is bounded by the remaining absolute deadline', verify: verifyRemainingTime },
    { name: 'arrival wins over an inadmissible timeout', verify: verifyTimeoutPrecedence },
    { name: 'expired dispatch answers immediately and reports a late arrival', verify: verifyExpiredPrecedence },
    { name: 'expiry names supervision and releases no writer slot', verify: verifyExpiry },
    { name: 'receipt body names another dispatch', verify: verifyForeignIdentity },
    ...closedCases.map((row) => ({ ...row, verify: verifyClosedRefusal })),
    { name: 'terminal receipt answers even after fold closes the thread', verify: verifyFoldedArrival },
    { name: 'unrepresentable deadline keeps exact bounds and unanswered status', verify: verifyHugeDeadline },
    { name: 'unopened nonce and illegal prefix refuse', verify: verifyLedgerLegality },
    { name: 'flag grammar and unreadable clock', verify: verifyUsage },
    { name: 'never-published receipt expires its wait and names the absent artifact', verify: verifyNeverPublished },
  ].map(({ name, verify, ...row }) => ({ name, verify: verifyOnWorkspaceCopy(verify, row) })),
  { name: 'receipt artifact classes refuse on one reserved thread', verify: verifyArtifactRefusals },
  { name: 'neighboring artifact families leave one reserved thread open', verify: verifyNeighboringFamilies },
]);
it('await observes receipt arrival and never writes the ledger', async (context) => {
  const template = await makeRegisteredLaneTemplate(context);
  for (const { name, verify } of awaitCases) await context.test(name, (caseContext) => verify(caseContext, template));
});
