import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { SPACE } from '../../../scripts/testing/process-text/index.mjs';
import { EXEC_RECEIPT_SCHEMA_VERSION, EXEC_RECEIPT_KIND, TERMINAL_ONLY_FIELDS, execReceiptBasename, execReportBasename } from '../exec-receipt.mjs';
import { contractDigest } from '../dispatch-record.mjs';
import { makeEnvironment } from '../../../scripts/testing/repository-builders/index.mjs';
import { main as checkpointMain } from '../checkpoint.mjs';
import { main as taskBriefMain } from '../task-brief.mjs';
import {
  CONTRACT_NONCE, TEMPORARY_CONTRACT, widgetAttemptPath, dispatchContract, makeDispatchContract, makePlanPath,
  readWidgetBrief, writeDispatchContract, writeTaskPair,
} from './dispatch-files.test.mjs';
import {
  ALPHA_STEM, BACKEND, CHECKPOINT_REPLY_PREFIX, CLEAN_WORD, COMMITTED_BASE_SHAPE, EMPTY_LIST, FIRST_BRIEF,
  FIRST_SESSION, FIRST_TASK, RATIONALE, SECOND_BRIEF, SECOND_TASK, STEP_CLASS, LANE_CHANGE_PATH, LANE_CHANGE_TEXT,
  NO_RECEIPT_FLAG, ONE_SECOND, THREAD_NONCE, UNTASKED_THREAD, WAVE, addSeconds, assertRefusalWithoutWrite,
  assertSuccess, hashBytes, loadDispatchWorkspace, makeVerificationLine, CODE_AND_TRIAGE, COMMITTED_TASK_SHAPE,
  FIXTURE_PLAN_STEM, SECOND_SESSION, SECOND_SOURCE,
} from './harness.test.mjs';
import {
  DISPATCH_KIND, FOLD_VERDICT, KILL_GRACE_SECONDS, KILLED_EXIT_STATUS, RECEIPT_FIELDS, RETURN_KIND, STEP_CLASS_KEY,
  SUCCESS_OUTCOME, TRANSPORT_FAILURE, WAVE_THRESHOLDS, WITHDRAWAL, WRAPPER_CAP_SECONDS, formatLedgerLines,
} from './ledger-records.test.mjs';
import { readCheckpointReply, snapshotTree } from './repository-tree.test.mjs';

export const UNKNOWN_FLAG_OPERAND = 'x';
export const UNKNOWN_FLAG = '--frobnicate';
export const CWD_FLAG = '--cwd';
export const HELP_FLAG = '--help';
export const HELP_ARGUMENTS = Object.freeze([HELP_FLAG]);
const AGGREGATE_VERB = 'aggregate';
export const CHECK_VERB = 'check';
export const AGGREGATE_ARGUMENTS = Object.freeze([AGGREGATE_VERB]);
export const RATIONALE_FLAG = '--rationale';
export const NONCE_FLAG = '--nonce';
export const WAVE_FLAG = '--wave';
export const REGISTER_VERB = 'register';
export const STEP_CLASSES_FLAG = '--step-classes';
export const PAIRING_KEY_FLAG = '--pairing-key';
export const MIN_PER_CLASS_FLAG = '--min-per-class';
export const MEAN_THRESHOLD_FLAG = '--mean-l-threshold';
export const FIRST_PASS_NUMERATOR_FLAG = '--first-pass-num';
export const FIRST_PASS_DENOMINATOR_FLAG = '--first-pass-den';
export const makeRegisterArguments = ({
  wave = WAVE, stepClasses = STEP_CLASS, pairingKey = STEP_CLASS_KEY, thresholds = WAVE_THRESHOLDS,
} = {}) => Object.freeze([
  REGISTER_VERB, WAVE_FLAG, wave, STEP_CLASSES_FLAG, stepClasses, PAIRING_KEY_FLAG, pairingKey,
  MIN_PER_CLASS_FLAG, String(thresholds.minPerClass), MEAN_THRESHOLD_FLAG, String(thresholds.meanLThreshold),
  FIRST_PASS_NUMERATOR_FLAG, String(thresholds.firstPassNum), FIRST_PASS_DENOMINATOR_FLAG, String(thresholds.firstPassDen),
]);

export const registerWave = async (workspace, options) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  return assertSuccess(runDispatchVerb(workspace, makeRegisterArguments(options)));
};

export const makeRegisteredLaneTemplate = async (context) => {
  const { makeDispatchTemplate } = await loadDispatchWorkspace();
  const template = makeDispatchTemplate(context, COMMITTED_BASE_SHAPE);
  await registerWave(template);
  return template;
};

export const OPEN_VERB = 'open';
export const RETURN_VERB = 'return';
export const FOLD_VERB = 'fold';
export const DEGRADE_VERB = 'degrade';
export const CONTRACT_FLAG = '--contract';
const BACKEND_FLAG = '--backend';
export const WRAPPER_CAP_FLAG = '--wrapper-cap-s';
export const KILL_GRACE_FLAG = '--kill-grace-s';
export const makeWrapperFloorArguments = (capText) =>
  Object.freeze([WRAPPER_CAP_FLAG, capText, KILL_GRACE_FLAG, String(KILL_GRACE_SECONDS)]);
const wrapperArguments = makeWrapperFloorArguments(String(WRAPPER_CAP_SECONDS));

export const makeOpenArguments = (path, { wave = WAVE, backend = BACKEND, rationale = RATIONALE, floor = wrapperArguments, flags = EMPTY_LIST } = {}) =>
  Object.freeze([OPEN_VERB, CONTRACT_FLAG, path, WAVE_FLAG, wave, BACKEND_FLAG, backend, RATIONALE_FLAG, rationale, ...floor, ...flags]);

export const openDispatch = async (workspace, {
  nonce, flags = EMPTY_LIST, retryIndex, stepClass = STEP_CLASS,
  contract = makeDispatchContract({ nonce, retryIndex, fields: { stepClass } }),
  backend = BACKEND, rationale = RATIONALE, wave = WAVE, destination = TEMPORARY_CONTRACT,
}) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  const path = writeDispatchContract(workspace, { contract, destination });
  const argumentsList = makeOpenArguments(path, { wave, backend, rationale, flags });
  return runDispatchVerb(workspace, argumentsList);
};

export const openRecordedDispatch = async (workspace, contract = dispatchContract) => {
  const { findLedgerRecord } = await loadDispatchWorkspace();
  const { nonce } = contract;
  assertSuccess(await openDispatch(workspace, { nonce, contract }));
  return findLedgerRecord(workspace, { kind: DISPATCH_KIND, nonce });
};

export const writeDelegatedChange = ({ root }) => writeFileSync(join(root, LANE_CHANGE_PATH), LANE_CHANGE_TEXT);
export const openChangedLane = async (workspace) => {
  const dispatch = await openRecordedDispatch(workspace);
  writeDelegatedChange(workspace);
  return dispatch;
};

export const CHECKPOINT_FLAG = '--checkpoint';
export const RETRY_OF_FLAG = '--retry-of';
export const TASK_FLAG = '--task';
export const CHECKPOINT_KIND = 'checkpoint';

export const makeCheckpointBaseline = (treeOid) => ({ kind: CHECKPOINT_KIND, treeOid });
export const makeTaskFlags = ({ treeOid, brief }) => Object.freeze([CHECKPOINT_FLAG, treeOid, TASK_FLAG, brief]);

export const openCheckpoint = async (workspace, { nonce, treeOid = snapshotTree(workspace), backend }) => {
  const flags = Object.freeze([CHECKPOINT_FLAG, treeOid]);
  const opened = assertSuccess(await openDispatch(workspace, { nonce, flags, backend }));
  return { treeOid, opened };
};

export const openUntaskedCheckpoint = (workspace) => openCheckpoint(workspace, { nonce: UNTASKED_THREAD });

export const openTask = async (workspace, { nonce, treeOid, brief }) =>
  assertSuccess(await openDispatch(workspace, { nonce, flags: makeTaskFlags({ treeOid, brief }) }));

export const openTaskPair = async (workspace, treeOid) => {
  await openTask(workspace, { nonce: FIRST_TASK, treeOid, brief: FIRST_BRIEF });
  await openTask(workspace, { nonce: SECOND_TASK, treeOid, brief: SECOND_BRIEF });
};

export const STEP_CLASS_FLAG = '--step-class';
const VERDICT_FLAG = '--verdict';

export const makeDegradeArguments = ({ nonce, wave = WAVE, rationale = WITHDRAWAL } = {}) => Object.freeze([
  DEGRADE_VERB, WAVE_FLAG, wave, ...(nonce === undefined ? EMPTY_LIST : [NONCE_FLAG, nonce]),
  STEP_CLASS_FLAG, STEP_CLASS, RATIONALE_FLAG, rationale,
]);

export const degradeDispatch = async (workspace, options) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  return assertSuccess(runDispatchVerb(workspace, makeDegradeArguments(options)));
};

export const makeFoldArguments = (nonce) => Object.freeze([FOLD_VERB, NONCE_FLAG, nonce, VERDICT_FLAG, FOLD_VERDICT]);

export const foldDispatch = async (workspace, nonce) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  return runDispatchVerb(workspace, makeFoldArguments(nonce));
};

export const OUTCOME_FLAG = '--outcome';
export { NO_RECEIPT_FLAG };
export const EXIT_STATUS_FLAG = '--exit-status';
export const AWAIT_VERB = 'await';
export const TIMEOUT_FLAG = '--timeout';
export const makeTimeoutArguments = (seconds) => [TIMEOUT_FLAG, String(seconds)];
export const makeAwaitArguments = (nonce, timeout = EMPTY_LIST) => Object.freeze([AWAIT_VERB, NONCE_FLAG, nonce, ...timeout]);
export const makeReturnArguments = (nonce, flags = EMPTY_LIST) => Object.freeze([RETURN_VERB, NONCE_FLAG, nonce, ...flags]);
export const awaitArguments = makeAwaitArguments(CONTRACT_NONCE);
export const returnArguments = makeReturnArguments(CONTRACT_NONCE);
export const makeNoReceiptFlags = (exitStatus, outcome) =>
  [NO_RECEIPT_FLAG, EXIT_STATUS_FLAG, String(exitStatus), OUTCOME_FLAG, outcome];
export const recoveryArguments = makeReturnArguments(CONTRACT_NONCE, makeNoReceiptFlags(KILLED_EXIT_STATUS, TRANSPORT_FAILURE));

export const REPORT_TEXT = 'the requested file was written\n';
export const RESERVED_RECEIPT = Object.freeze({ state: 'reserved' });
export const FOREIGN_NONCE = 'someone-else';
const MALFORMED_RECEIPT_BODY = '{ not json';
const reservedFields = Object.freeze(Object.fromEntries(TERMINAL_ONLY_FIELDS.map((field) => [field, null])));
export const writeMalformedReceipt = ({ receiptPath }) => writeFileSync(receiptPath, MALFORMED_RECEIPT_BODY);
export const makeArtifactPaths = ({ root, gitDirectory = root }, { backend, nonce }) => ({
  receiptPath: join(gitDirectory, execReceiptBasename(backend, nonce)),
  reportPath: join(gitDirectory, execReportBasename(backend, nonce)),
});

export const writeExecFixture = (workspace, { dispatch, state = RECEIPT_FIELDS.state, report = REPORT_TEXT, fields }) => {
  const { backend, nonce } = dispatch;
  const { receiptPath, reportPath } = makeArtifactPaths(workspace, dispatch);
  const receipt = {
    schema: EXEC_RECEIPT_SCHEMA_VERSION, kind: EXEC_RECEIPT_KIND, ...RECEIPT_FIELDS,
    backend, nonce, contractDigest: dispatch.contractDigest, timestamp: dispatch.timestamp, state, sessionId: FIRST_SESSION,
  };
  if (state === RESERVED_RECEIPT.state) {
    writeFileSync(receiptPath, JSON.stringify({ ...receipt, ...reservedFields, ...fields }));
    return;
  }
  writeFileSync(reportPath, report);
  writeFileSync(receiptPath, JSON.stringify({
    ...receipt, reportDigest: hashBytes(report), reportLength: Buffer.byteLength(report), ...fields,
  }));
};

export const fixtureContractDigest = contractDigest(dispatchContract);
export const writeLaneReceipt = (workspace, { dispatch, fields, ...options }) => writeExecFixture(workspace, {
  dispatch, ...options, fields: { contractDigest: fixtureContractDigest, timestamp: addSeconds(dispatch.timestamp, ONE_SECOND), ...fields },
});

export const readReturn = async (workspace, nonce = CONTRACT_NONCE) => {
  const { findLedgerRecord } = await loadDispatchWorkspace();
  return findLedgerRecord(workspace, { kind: RETURN_KIND, nonce });
};

export const attemptReturn = async (workspace, argumentsList = returnArguments) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  return runDispatchVerb(workspace, argumentsList);
};
export const assertReturnRefusal = (workspace, { reasons: [reason, ...details], argumentsList = returnArguments }) =>
  assertRefusalWithoutWrite(workspace, { attempt: () => attemptReturn(workspace, argumentsList), reason, details });

export const returnDispatch = async (workspace, { nonce, sessionId = FIRST_SESSION, outcome = SUCCESS_OUTCOME, contractDigest }) => {
  const { findLedgerRecord } = await loadDispatchWorkspace();
  const dispatch = findLedgerRecord(workspace, { kind: DISPATCH_KIND, nonce });
  assert.ok(dispatch, `missing dispatch ${nonce}`);
  writeExecFixture(workspace, {
    dispatch, fields: { sessionId, contractDigest: contractDigest ?? dispatch.contractDigest, timestamp: workspace.now() },
  });
  const flags = outcome === SUCCESS_OUTCOME ? EMPTY_LIST : [OUTCOME_FLAG, outcome];
  return attemptReturn(workspace, makeReturnArguments(nonce, flags));
};

export const prepareTaskWorkspace = async (context, briefs) => {
  const { makeDispatchWorkspace } = await loadDispatchWorkspace();
  const workspace = makeDispatchWorkspace(context, COMMITTED_TASK_SHAPE);
  await registerWave(workspace, { stepClasses: CODE_AND_TRIAGE });
  writeTaskPair(workspace, briefs);
  return workspace;
};
export const returnAndFoldSecondTask = async (workspace) => {
  assertSuccess(await returnDispatch(workspace, { nonce: SECOND_TASK, sessionId: SECOND_SESSION }));
  assertSuccess(await foldDispatch(workspace, SECOND_TASK));
};
export const foldTaskPair = async (workspace, secondText) => {
  assertSuccess(await returnDispatch(workspace, { nonce: FIRST_TASK }));
  writeFixtureText(workspace.root, { relativePath: SECOND_SOURCE, text: secondText });
  assertSuccess(await foldDispatch(workspace, FIRST_TASK));
  await returnAndFoldSecondTask(workspace);
};

export const appendDuplicateDispatch = (workspace, dispatch) =>
  appendFileSync(workspace.storePath, formatLedgerLines([{ ...dispatch, timestamp: workspace.now() }]));

export const writeLedgerRecords = (workspace, records) =>
  writeFileSync(workspace.storePath, formatLedgerLines(records));

export const BASELINE_FIELD = 'baseline';
export const removeRecordedBaseline = async (workspace, nonce) => {
  const { readLedgerRecords } = await loadDispatchWorkspace();
  const records = readLedgerRecords(workspace).map((record) => {
    if (record.kind !== DISPATCH_KIND || record.nonce !== nonce) return record;
    return Object.fromEntries(Object.entries(record).filter(([field]) => field !== BASELINE_FIELD));
  });
  writeLedgerRecords(workspace, records);
};

export const PLAN_FLAG = '--plan';
export const MINT_VERB = 'mint';
export const NEWEST_VERB = 'newest';
export const PRUNE_VERB = 'prune';
export const RESTORE_VERB = 'restore';
export const VERIFY_VERB = 'verify';
export const RESTORE_OUTPUT = CHECKPOINT_REPLY_PREFIX + RESTORE_VERB + SPACE;

const makeToolRunner = (runMain) => ({ root, environment }, { argumentsList, ...injections }) =>
  runMain(argumentsList, { cwd: root, env: makeEnvironment(root, environment), ...injections });
export const runCheckpoint = makeToolRunner(checkpointMain);

export const readCheckpoint = (workspace, { verb = MINT_VERB, stem = ALPHA_STEM, sequence, ...injections } = {}) =>
  readCheckpointReply(workspace, {
    outcome: runCheckpoint(workspace, { argumentsList: [verb, PLAN_FLAG, makePlanPath(stem)], ...injections }),
    stem, sequence,
  });

export const STAMP_VERB = 'stamp';
export const DISPATCH_FILE_FLAG = '--dispatch';
export const widgetAttemptFlags = Object.freeze([DISPATCH_FILE_FLAG, widgetAttemptPath]);
export const mintWidgetCheckpoint = (workspace, sequence) => readCheckpoint(workspace, { stem: FIXTURE_PLAN_STEM, sequence });
export const runTaskBrief = makeToolRunner(taskBriefMain);

export const runWidgetBriefWithoutWrite = (workspace, { verb = CHECK_VERB, flags = EMPTY_LIST, ...injections } = {}) => {
  const before = readWidgetBrief(workspace);
  const outcome = runTaskBrief(workspace, { argumentsList: [verb, FIRST_BRIEF, ...flags], ...injections });
  assert.deepEqual(readWidgetBrief(workspace), before);
  return outcome;
};

export const assertClean = (workspace, treeOid) => {
  const outcome = assertSuccess(runCheckpoint(workspace, { argumentsList: [VERIFY_VERB, treeOid] }));
  assert.equal(outcome.stdout, makeVerificationLine({ word: CLEAN_WORD, target: treeOid, recomputed: treeOid }));
};

export const openThread = async (workspace, treeOid) => {
  await registerWave(workspace);
  await openCheckpoint(workspace, { nonce: THREAD_NONCE, treeOid });
};

export const closeThread = (workspace) => degradeDispatch(workspace, { nonce: THREAD_NONCE });

export const verifyReturn = async (workspace, { nonce, outcome }) => {
  assertSuccess(await returnDispatch(workspace, { nonce, outcome }));
  assert.equal((await readReturn(workspace, nonce))?.outcome, outcome);
};
