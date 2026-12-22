import assert from 'node:assert/strict';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { isTreeClean } from '../core-evidence.mjs';
import { DELEGATION_STORE_BASENAME } from '../dispatch-store.mjs';
import { contractDigest } from '../dispatch-record.mjs';
import {
  CONTRACT_NONCE, FIRST_ATTEMPT, FIRST_RETRY, MISSING_CONTRACT_FILENAME, REPOSITORY_CONTRACT_DESTINATION,
  dispatchContract, makeDispatchContract, writeDispatchContract,
} from './dispatch-files.test.mjs';
import {
  BACKEND, BASE_PATH, COMMITTED_BASE_SHAPE, LANE_CHANGE_PATH, LANE_CHANGE_TEXT, NOTHING_WRITTEN, ONE_SECOND,
  REFUSAL_EXIT, STEP_CLASS, USAGE_EXIT, WAVE, assertRefusalWithoutWrite, assertSuccess, cleanBaselinePattern,
  freezeFixture, loadDispatchWorkspace, makeFormViolationPattern, makeIneligiblePattern, makeLiteralPattern,
  makePlainDirectory, makeReadRefusal, makeUnknownArgumentRefusal, FLAG_SEPARATOR, assertExitReasons, assertRefused,
  copyTemplateWorkspace, overrideStore, verifyOnWorkspaceCopy,
} from './harness.test.mjs';
import {
  CONTRACT_REFUSAL, DISPATCH_KIND, EXTRACTION_CLASS, KILL_GRACE_SECONDS, RETURN_KIND, SECOND_WAVE, STEP_CLASS_KEY,
  WAVE_THRESHOLDS, WRAPPER_CAP_SECONDS, DIRTY_BASELINE, LEDGER_FILENAME, makeDispatchRecord, makeRegistrationRecord,
  makeReturnRecord,
} from './ledger-records.test.mjs';
import {
  RETRY_OF_FLAG, attemptReturn, foldDispatch, makeArtifactPaths, makeRegisterArguments, UNKNOWN_FLAG,
  UNKNOWN_FLAG_OPERAND, WRAPPER_CAP_FLAG, makeOpenArguments, makeWrapperFloorArguments, openDispatch, registerWave,
  returnDispatch, writeLedgerRecords,
} from './verb-drivers.test.mjs';
import { hideTrackedPath, indexBitRefusal } from './repository-tree.test.mjs';

const OPEN_CLASSES = Object.freeze([STEP_CLASS, EXTRACTION_CLASS]);
const NO_RETRY_BUDGET = 0;
const DEADLINE_FLOOR = WRAPPER_CAP_SECONDS + KILL_GRACE_SECONDS;
const AT_FLOOR_NONCE = 'floor-1';
const INVALID_CLASS = 'freestyle';
const DIRTY_PATH = 'stray.txt';
const DIRTY_TEXT = 'the orchestrator left this behind\n';
const ORIGIN_NONCE = 'origin-1';
const RETRY_NONCE = 'retry-1';
const SUCCESSOR_NONCE = 'taken-1';
const CONTRACT_REFUSAL_STATUS = 3;
const RETRY_FLAGS = Object.freeze([RETRY_OF_FLAG, ORIGIN_NONCE]);

const dirtyBaselineEcho = makeLiteralPattern(`baseline DIRTY — the return will be metric-INELIGIBLE (${DIRTY_BASELINE})`);
const dirtyReturnEcho = makeIneligiblePattern(DIRTY_BASELINE);
const MINIMUM_NUMERATOR = 0;
const COUNTED_BYTES_MESSAGE = 'the bytes are still counted and recorded';
const BASELINE_UNDECIDABLE = /the baseline is undecidable/u;
const readRefusal = makeReadRefusal();
const invalidClassRefusal = makeFormViolationPattern(STEP_CLASS_KEY);
const DEADLINE_BELOW_FLOOR = DEADLINE_FLOOR - ONE_SECOND;
const deadlineRefusal = makeLiteralPattern(
  `deadlineS ${DEADLINE_BELOW_FLOOR} is below the wrapper cap ${WRAPPER_CAP_SECONDS} plus the kill grace ${KILL_GRACE_SECONDS} (${DEADLINE_FLOOR})`,
);
const makeThreadOpenedPattern = (nonce) => makeLiteralPattern(`thread "${nonce}" opened in wave "${WAVE}"`);
const mintedThreadEcho = makeThreadOpenedPattern(CONTRACT_NONCE);
const retryThreadEcho = makeThreadOpenedPattern(RETRY_NONCE);
const ONE_DISPATCH = 1;
const ONE_REGISTRATION = 1;
const STANDARD_ORIGIN_KIND = 'standard';
const SUCCESSOR_ORIGIN_KIND = 'with-successor';
const CAPPED_ORIGIN_KIND = 'capped';
const SECOND_WAVE_ORIGIN_KIND = 'second-wave';
const REFUSED_ORIGIN_KIND = 'contract-refused';

const originDigest = contractDigest(makeDispatchContract({ nonce: ORIGIN_NONCE }));
const retryContract = freezeFixture(makeDispatchContract({ nonce: RETRY_NONCE, retryIndex: FIRST_RETRY }));
const retryDigest = contractDigest(retryContract);
const copyDisagreements = freezeFixture([
  {
    nonce: 'p3-a2', flags: [RETRY_OF_FLAG, CONTRACT_NONCE],
    reason: makeLiteralPattern(`retryIndex ${FIRST_ATTEMPT} is the FIRST attempt and carries retryOf null`),
  },
  { nonce: 'p3-a3', retryIndex: FIRST_RETRY, reason: makeLiteralPattern(`retryIndex ${FIRST_RETRY} requires retryOf`) },
]);

const openUsageRefusals = freezeFixture([
  {
    name: 'zero wrapper cap', floor: makeWrapperFloorArguments('0'),
    reason: makeLiteralPattern(`${WRAPPER_CAP_FLAG} must be at least 1`),
  },
  {
    name: 'non-integer wrapper cap', floor: makeWrapperFloorArguments('ten'),
    reason: makeLiteralPattern(`${WRAPPER_CAP_FLAG} must be a non-negative decimal integer`),
  },
  { name: 'unknown flag', flags: [UNKNOWN_FLAG, UNKNOWN_FLAG_OPERAND], reason: makeUnknownArgumentRefusal(UNKNOWN_FLAG) },
]);

const retryRefusals = freezeFixture([
  { name: 'a second successor', kind: SUCCESSOR_ORIGIN_KIND, wave: WAVE, stepClass: STEP_CLASS,
    reason: makeLiteralPattern(`already has the retry successor "${SUCCESSOR_NONCE}"`) },
  { name: 'an exhausted origin budget', kind: CAPPED_ORIGIN_KIND, wave: WAVE, stepClass: STEP_CLASS,
    reason: makeLiteralPattern(`exceeds the retryCap ${NO_RETRY_BUDGET} recorded on the thread's ORIGIN dispatch`) },
  { name: 'a different wave', kind: SECOND_WAVE_ORIGIN_KIND, wave: SECOND_WAVE, stepClass: STEP_CLASS,
    reason: /a retry stays in its origin's wave/u },
  { name: 'a different class', kind: STANDARD_ORIGIN_KIND, wave: WAVE, stepClass: EXTRACTION_CLASS,
    reason: /the pairing key is the step class/u },
  { name: 'an unchanged refused contract', kind: REFUSED_ORIGIN_KIND, wave: WAVE, stepClass: STEP_CLASS,
    reason: /must carry a DIFFERENT contractDigest/u },
]);

const verifyMintedFields = async (workspace) => {
  const { findLedgerRecord, readLedgerRecords } = await loadDispatchWorkspace();
  const opened = assertSuccess(await openDispatch(workspace, { nonce: CONTRACT_NONCE, contract: dispatchContract }));
  assert.match(opened.stdout, mintedThreadEcho);
  assert.match(opened.stdout, cleanBaselinePattern);
  const record = findLedgerRecord(workspace, { kind: DISPATCH_KIND, nonce: CONTRACT_NONCE });
  assert.partialDeepStrictEqual(record, {
    nonce: dispatchContract.nonce, stepClass: dispatchContract.stepClass, deadlineS: dispatchContract.deadlineS,
    retryIndex: dispatchContract.retry.index, retryCap: dispatchContract.retry.cap, vehicle: dispatchContract.vehicle,
    contractDigest: contractDigest(dispatchContract), backend: BACKEND, retryOf: null, baselineClean: true,
  });

  for (const { nonce, flags, retryIndex, reason } of copyDisagreements) {
    const attempt = () => openDispatch(workspace, { nonce, flags, retryIndex });
    await assertRefusalWithoutWrite(workspace, { attempt, reason });
  }
  assert.equal(readLedgerRecords(workspace).filter(({ kind }) => kind === DISPATCH_KIND).length, ONE_DISPATCH);
};

const verifyDeadlineFloor = async (workspace) => {
  const { findLedgerRecord } = await loadDispatchWorkspace();
  const belowFloor = makeDispatchContract({ nonce: CONTRACT_NONCE, fields: { deadlineS: DEADLINE_BELOW_FLOOR } });
  const attempt = () => openDispatch(workspace, { nonce: CONTRACT_NONCE, contract: belowFloor });
  await assertRefusalWithoutWrite(workspace, { attempt, reason: deadlineRefusal, details: [NOTHING_WRITTEN] });

  const atFloor = makeDispatchContract({ nonce: AT_FLOOR_NONCE, fields: { deadlineS: DEADLINE_FLOOR } });
  assertSuccess(await openDispatch(workspace, { nonce: AT_FLOOR_NONCE, contract: atFloor }));
  assert.equal(findLedgerRecord(workspace, { kind: DISPATCH_KIND, nonce: AT_FLOOR_NONCE }).deadlineS, DEADLINE_FLOOR);
};

const verifyUsageRefusal = async (workspace, { flags, floor, reason }) => {
  const { readLedgerRecords, runDispatchVerb } = await loadDispatchWorkspace();
  const path = writeDispatchContract(workspace, { contract: dispatchContract });
  const refused = runDispatchVerb(workspace, makeOpenArguments(path, { flags, floor }));
  assertExitReasons(refused, { code: USAGE_EXIT, reasons: [reason] });
  assert.equal(readLedgerRecords(workspace).length, ONE_REGISTRATION);
};

const verifyUnreadableContract = async (workspace) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  const path = join(workspace.gitDirectory, MISSING_CONTRACT_FILENAME);
  const attempt = () => runDispatchVerb(workspace, makeOpenArguments(path));
  await assertRefusalWithoutWrite(workspace, { attempt, reason: readRefusal });
};

const verifyInvalidHeader = async (workspace) => {
  const attempt = () => openDispatch(workspace, { nonce: CONTRACT_NONCE, stepClass: INVALID_CLASS });
  await assertRefusalWithoutWrite(workspace, { attempt, reason: invalidClassRefusal });
};

const verifyDirtyBaseline = async (workspace) => {
  const { findLedgerRecord } = await loadDispatchWorkspace();
  writeFixtureText(workspace.root, { relativePath: DIRTY_PATH, text: DIRTY_TEXT });
  const opened = assertSuccess(await openDispatch(workspace, { nonce: CONTRACT_NONCE, contract: dispatchContract }));
  assert.match(opened.stdout, dirtyBaselineEcho);
  assert.equal(findLedgerRecord(workspace, { kind: DISPATCH_KIND, nonce: CONTRACT_NONCE }).baselineClean, false);

  writeFixtureText(workspace.root, { relativePath: LANE_CHANGE_PATH, text: LANE_CHANGE_TEXT });
  const returned = assertSuccess(await returnDispatch(workspace, { nonce: CONTRACT_NONCE, contractDigest: contractDigest(dispatchContract) }));
  assert.match(returned.stdout, dirtyReturnEcho);
  const record = findLedgerRecord(workspace, { kind: RETURN_KIND, nonce: CONTRACT_NONCE });
  assert.equal(record.metric.eligible, false);
  assert.equal(record.metric.ineligibleReason, DIRTY_BASELINE);
  assert.ok(record.metric.numeratorBytes > MINIMUM_NUMERATOR, COUNTED_BYTES_MESSAGE);
};

const REFUSED_RETURN_FIELDS = Object.freeze({ outcome: CONTRACT_REFUSAL, exitStatus: CONTRACT_REFUSAL_STATUS });
const CAPPED_DISPATCH_FIELDS = Object.freeze({ retryCap: NO_RETRY_BUDGET });
const standardOrigin = freezeFixture({ digest: originDigest, dispatchFields: {}, returnFields: {} });
const cappedOrigin = freezeFixture({ ...standardOrigin, dispatchFields: CAPPED_DISPATCH_FIELDS });
const refusedOrigin = freezeFixture({ ...standardOrigin, digest: retryDigest, returnFields: REFUSED_RETURN_FIELDS });

const buildRetryOrigin = (workspace, { digest, dispatchFields, returnFields }) => [
  makeDispatchRecord({ nonce: ORIGIN_NONCE, contractDigest: digest, timestamp: workspace.now(), ...dispatchFields }),
  makeReturnRecord({ nonce: ORIGIN_NONCE, contractDigest: digest, timestamp: workspace.now(), ...returnFields }),
];

const originBuilders = Object.freeze({
  [STANDARD_ORIGIN_KIND]: (workspace) => buildRetryOrigin(workspace, standardOrigin),
  [SUCCESSOR_ORIGIN_KIND]: (workspace) => [
    ...buildRetryOrigin(workspace, standardOrigin),
    makeDispatchRecord({ nonce: SUCCESSOR_NONCE, retryOf: ORIGIN_NONCE, retryIndex: FIRST_RETRY, timestamp: workspace.now() }),
  ],
  [CAPPED_ORIGIN_KIND]: (workspace) => buildRetryOrigin(workspace, cappedOrigin),
  [SECOND_WAVE_ORIGIN_KIND]: (workspace) => [
    ...buildRetryOrigin(workspace, standardOrigin),
    makeRegistrationRecord({ ...WAVE_THRESHOLDS, waveId: SECOND_WAVE, timestamp: workspace.now() }),
  ],
  [REFUSED_ORIGIN_KIND]: (workspace) => buildRetryOrigin(workspace, refusedOrigin),
});

const plantRetryOrigin = async (workspace, kind) => {
  const { readLedgerRecords } = await loadDispatchWorkspace();
  const records = [...readLedgerRecords(workspace), ...originBuilders[kind](workspace)];
  writeLedgerRecords(workspace, records);
};

const verifyRetryRefusal = async (workspace, { kind, wave, stepClass, reason }) => {
  await plantRetryOrigin(workspace, kind);
  const attempt = () => openDispatch(workspace, { nonce: RETRY_NONCE, retryIndex: FIRST_RETRY, stepClass, wave, flags: RETRY_FLAGS });
  await assertRefusalWithoutWrite(workspace, { attempt, reason });
};

const verifyValidRetry = async (workspace) => {
  await plantRetryOrigin(workspace, STANDARD_ORIGIN_KIND);
  const opened = assertSuccess(await openDispatch(workspace, { nonce: RETRY_NONCE, contract: retryContract, flags: RETRY_FLAGS }));
  assert.match(opened.stdout, retryThreadEcho);
};

const FIXTURE_IDENTITY = Object.freeze({ backend: BACKEND, nonce: CONTRACT_NONCE });
const CANONICAL_LEDGER_REFUSAL = /is not this repository's CANONICAL ledger/u;
const MISSING_LEDGER_DIRECTORY = 'missing-ledger-directory';
const SECOND_LEDGER_FILENAME = 'other.jsonl';
const LEFTOVER_ARTIFACT = '{"left":"over"}';
const WORK_TREE_LEDGER_REFUSAL = /measured as part of the change set it is supposed to be measuring/u;
const SECOND_LEDGER_REFUSAL = /a SECOND ledger in this git dir would share artifact names/u;
const leftoverReceiptRefusal = makeLiteralPattern(`1 exec artifact(s) for {backend "${BACKEND}", nonce "${CONTRACT_NONCE}"} already exist beside the ledger`);
const ADOPTED_ARTIFACT_REFUSAL = /absorbed as this dispatch's own evidence/u;

const verifyConcealedOpen = async (workspace) => {
  hideTrackedPath(workspace.root, BASE_PATH);
  rmSync(join(workspace.root, BASE_PATH));
  assert.equal(isTreeClean(workspace.root), true);
  await assertRefusalWithoutWrite(workspace, {
    attempt: () => openDispatch(workspace, { nonce: CONTRACT_NONCE }), reason: indexBitRefusal, details: [NOTHING_WRITTEN],
  });
};

const verifyCanonicalLedger = async (context, template) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  const workspace = await copyTemplateWorkspace(context, template);
  const foreignWorkspace = await copyTemplateWorkspace(context, template);
  const path = writeDispatchContract(workspace, { contract: dispatchContract });
  const inTreeLedgerWorkspace = overrideStore(workspace, join(workspace.root, LEDGER_FILENAME));
  const secondLedgerWorkspace = overrideStore(workspace, join(workspace.gitDirectory, SECOND_LEDGER_FILENAME));
  const missingLedgerWorkspace = overrideStore(workspace, join(workspace.root, MISSING_LEDGER_DIRECTORY, DELEGATION_STORE_BASENAME));
  const argumentsList = makeOpenArguments(path);
  assertSuccess(runDispatchVerb(inTreeLedgerWorkspace, makeRegisterArguments()));
  await assertRefusalWithoutWrite(inTreeLedgerWorkspace, {
    attempt: () => runDispatchVerb(inTreeLedgerWorkspace, argumentsList), reason: CANONICAL_LEDGER_REFUSAL,
    details: [WORK_TREE_LEDGER_REFUSAL],
  });
  assertSuccess(runDispatchVerb(secondLedgerWorkspace, makeRegisterArguments()));
  await assertRefusalWithoutWrite(secondLedgerWorkspace, {
    attempt: () => runDispatchVerb(secondLedgerWorkspace, argumentsList), reason: SECOND_LEDGER_REFUSAL,
  });
  const foreignLedgerWorkspace = overrideStore(foreignWorkspace, inTreeLedgerWorkspace.storePath);
  const foreignAttempts = [() => attemptReturn(foreignLedgerWorkspace), () => foldDispatch(foreignLedgerWorkspace, CONTRACT_NONCE)];
  for (const attempt of foreignAttempts) {
    await assertRefusalWithoutWrite(foreignLedgerWorkspace, { attempt, reason: CANONICAL_LEDGER_REFUSAL });
  }
  assertRefused(runDispatchVerb(missingLedgerWorkspace, argumentsList), CANONICAL_LEDGER_REFUSAL);
  assert.equal(existsSync(missingLedgerWorkspace.storePath), false);
};

const verifyLeftoverReceipt = async (workspace) => {
  const { receiptPath } = makeArtifactPaths(workspace, FIXTURE_IDENTITY);
  writeFileSync(receiptPath, LEFTOVER_ARTIFACT);
  await assertRefusalWithoutWrite(workspace, {
    attempt: () => openDispatch(workspace, { nonce: CONTRACT_NONCE }), reason: leftoverReceiptRefusal,
    details: [ADOPTED_ARTIFACT_REFUSAL],
  });
  rmSync(receiptPath);
  assertSuccess(await openDispatch(workspace, { nonce: CONTRACT_NONCE }));
};

const workspaceCases = freezeFixture([
  { name: 'open refuses a falsely clean baseline', verify: verifyConcealedOpen },
  { name: 'leftover receipt blocks open until removed', verify: verifyLeftoverReceipt },
  { name: 'copies the header fields and refuses retry flag disagreement', verify: verifyMintedFields },
  { name: 'enforces the deadline floor and accepts exact equality', verify: verifyDeadlineFloor },
  ...openUsageRefusals.map((row) => ({ ...row, name: `refuses usage: ${row.name}`, verify: verifyUsageRefusal })),
  { name: 'refuses an unreadable contract', verify: verifyUnreadableContract },
  { name: 'refuses an invalid contract header', verify: verifyInvalidHeader },
  { name: 'records a dirty baseline and ineligible return', verify: verifyDirtyBaseline },
  ...retryRefusals.map((row) => ({ ...row, name: `refuses retry with ${row.name}`, verify: verifyRetryRefusal })),
  { name: 'accepts a valid retry against the closed origin', verify: verifyValidRetry },
].map(({ name, verify, ...row }) => ({
  name,
  verify: verifyOnWorkspaceCopy(async (workspace) => {
    await registerWave(workspace, { stepClasses: OPEN_CLASSES.join(FLAG_SEPARATOR) });
    await verify(workspace, row);
  }),
})));
const openCases = freezeFixture([
  ...workspaceCases,
  { name: 'open, return and fold require the canonical ledger path', verify: verifyCanonicalLedger },
]);

it('open in a committed workspace', async (context) => {
  const { makeDispatchTemplate } = await loadDispatchWorkspace();
  const template = makeDispatchTemplate(context, COMMITTED_BASE_SHAPE);
  for (const { name, verify } of openCases) await context.test(name, (caseContext) => verify(caseContext, template));
});

it('open outside a Git work tree refuses by name even with a store override', async (context) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  const workspace = makePlainDirectory(context);
  const path = writeDispatchContract(makePlainDirectory(context), { contract: dispatchContract, destination: REPOSITORY_CONTRACT_DESTINATION });
  const refused = runDispatchVerb(workspace, makeOpenArguments(path));
  assertExitReasons(refused, { code: REFUSAL_EXIT, reasons: [BASELINE_UNDECIDABLE, NOTHING_WRITTEN] });
  assert.equal(existsSync(workspace.storePath), false);
});
