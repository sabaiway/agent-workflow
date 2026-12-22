import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT } from '../../../scripts/testing/process-text/index.mjs';
import {
  GIT_HEAD, GIT_QUIET_OPTION, makeTemporaryDirectory, runGit,
} from '../../../scripts/testing/repository-builders/index.mjs';
import {
  contractDigest, frameIntegrationBundle, HEAD_BASELINE,
  validateDelegationRecord,
} from '../dispatch-record.mjs';
import {
  auditDelegationStoreSemantics, DELEGATION_STORE_STOP, delegationSemanticPreflight, readDelegationLedger,
  readDelegationStore, readHeadInstant,
} from '../dispatch-store-read.mjs';
import { readsInsideEpoch } from '../task-thread.mjs';
import { BOTH_SOURCE_PATHS, FIRST_SOURCE_PATHS, makeDispatchContract } from './dispatch-files.test.mjs';
import {
  COMMITTED_TASK_SHAPE, EMPTY_LIST, FIRST_BRIEF, FIRST_CHANGE, FIRST_SESSION, FIRST_SOURCE, FIRST_TASK,
  INITIAL_SOURCE, LEDGER_READ_OK, ONE_SECOND, SECOND_BRIEF, SECOND_TASK, STEP_CLASS, TRIAGE_CLASS, UNTASKED_THREAD,
  addSeconds, assertRefusalWithoutWrite, assertSuccess, freezeFixture, hashBytes, loadDispatchWorkspace,
  makeCheckpointFixture,
} from './harness.test.mjs';
import {
  DEGRADE_KIND, DISPATCH_KIND, FOLD_KIND, MODIFIED_COMPONENT_KIND, PARTIAL_EDIT, RETURN_KIND, SUCCESS_OUTCOME, WAVE_THRESHOLDS,
  WRAPPER_PROVENANCE, makeDegradeRecord, makeDispatchRecord, makeFoldRecord, makeRegistrationRecord,
  makeReturnRecord,
} from './ledger-records.test.mjs';
import { commitAllAt, readCommittedTree, snapshotTree } from './repository-tree.test.mjs';
import {
  CHECKPOINT_FLAG, CWD_FLAG, foldDispatch, makeCheckpointBaseline, makeTaskFlags, openDispatch, openTask,
  returnDispatch, writeLedgerRecords, prepareTaskWorkspace,
} from './verb-drivers.test.mjs';

const PREFIX_DIRECTORY = 'src/lib';
const PREFIX_CHILD = `${PREFIX_DIRECTORY}/x.mjs`;
const UNTASKED_TRIAGE = 'untasked-triage';
const REPEATED_TASK = 'task-a-again';
const HEAD_PARENT = `${GIT_HEAD}~1`;
const RESTORE_HEAD_ARGUMENTS = Object.freeze(['reset', GIT_QUIET_OPTION, '--soft', HEAD_PARENT]);
const COMMIT_MESSAGE = 'accept first task';
const ADVANCE_AFTER_COMMIT_SECONDS = 2 * ONE_SECOND;
const DIFF_TEXT = `the change to ${FIRST_SOURCE}${LINE_FEED}`;
const REPORT = 'reported edits' + LINE_FEED;
const diffLength = Buffer.byteLength(DIFF_TEXT);
const reportLength = Buffer.byteLength(REPORT);
const numeratorBytes = Buffer.byteLength(INITIAL_SOURCE);
const describeBundle = (bundle) => ({ bundleDigest: hashBytes(bundle), bundleLength: bundle.length });
const { bundleDigest, bundleLength } = describeBundle(frameIntegrationBundle(DIFF_TEXT, REPORT));
const FILES_OVERLAP = /\bfiles-overlap\b/u;
const MIXED_OPEN = /\bmixed-open\b/u;
const HEAD_READ_OK = 'ok';
const AUDIT_OK = Object.freeze({ ok: true });
const VALID_RECORD = Object.freeze({ ok: true });

const ADMITTED_KIND = 'admitted';
const REFUSED_KIND = 'refused';
const ADMITTED = Object.freeze({ kind: ADMITTED_KIND });
const OVERLAP_REFUSAL = Object.freeze({ kind: REFUSED_KIND, reason: FILES_OVERLAP, paths: FIRST_SOURCE_PATHS });
const MIXED_OPEN_REFUSAL = Object.freeze({ kind: REFUSED_KIND, reason: MIXED_OPEN, paths: EMPTY_LIST });

const SUCCESS_RETURN = Object.freeze({ kind: RETURN_KIND, outcome: SUCCESS_OUTCOME });
const PARTIAL_EDIT_RETURN = Object.freeze({ kind: RETURN_KIND, outcome: PARTIAL_EDIT });
const FOLD_SUCCESSOR = Object.freeze({ kind: FOLD_KIND });
const DEGRADE_SUCCESSOR = Object.freeze({ kind: DEGRADE_KIND });

const FIRST_CLAIM = Object.freeze({ nonce: FIRST_TASK, task: Object.freeze({ brief: FIRST_BRIEF, files: FIRST_SOURCE_PATHS }) });
const SECOND_CLAIM = Object.freeze({ nonce: SECOND_TASK, task: Object.freeze({ brief: SECOND_BRIEF, files: FIRST_SOURCE_PATHS }) });
const WIDER_CLAIM = Object.freeze({ ...SECOND_CLAIM, task: Object.freeze({ brief: SECOND_BRIEF, files: BOTH_SOURCE_PATHS }) });
const SAME_BRIEF_CLAIM = Object.freeze({ ...FIRST_CLAIM, nonce: REPEATED_TASK });
const UNTASKED_CODE_CLAIM = Object.freeze({ nonce: UNTASKED_THREAD });
const UNTASKED_TRIAGE_CLAIM = Object.freeze({ nonce: UNTASKED_TRIAGE, stepClass: TRIAGE_CLASS });

const claimCases = freezeFixture([
  {
    name: 'success return without a fold keeps its Files claimed',
    prior: FIRST_CLAIM, successor: SUCCESS_RETURN, proposed: SECOND_CLAIM, expectation: OVERLAP_REFUSAL,
  },
  {
    name: 'fold keeps Files claimed against a different brief',
    prior: FIRST_CLAIM, successor: FOLD_SUCCESSOR, proposed: WIDER_CLAIM, expectation: OVERLAP_REFUSAL,
  },
  {
    name: 'fold allows a new thread of the same brief',
    prior: FIRST_CLAIM, successor: FOLD_SUCCESSOR, proposed: SAME_BRIEF_CLAIM, expectation: ADMITTED,
  },
  {
    name: 'degrade frees the Files',
    prior: FIRST_CLAIM, successor: DEGRADE_SUCCESSOR, proposed: SECOND_CLAIM, expectation: ADMITTED,
  },
  {
    name: 'terminal partial-edit return frees the Files without a fold',
    prior: FIRST_CLAIM, successor: PARTIAL_EDIT_RETURN, proposed: SECOND_CLAIM, expectation: ADMITTED,
  },
  {
    name: 'an open task refuses untasked triage',
    prior: FIRST_CLAIM, proposed: UNTASKED_TRIAGE_CLAIM, expectation: MIXED_OPEN_REFUSAL,
  },
  {
    name: 'an open untasked checkpoint code thread refuses a task',
    prior: UNTASKED_CODE_CLAIM, proposed: FIRST_CLAIM, expectation: MIXED_OPEN_REFUSAL,
  },
  {
    name: 'a folded task refuses untasked codex code',
    prior: FIRST_CLAIM, successor: FOLD_SUCCESSOR, proposed: UNTASKED_CODE_CLAIM, expectation: MIXED_OPEN_REFUSAL,
  },
  {
    name: 'a folded task allows untasked triage',
    prior: FIRST_CLAIM, successor: FOLD_SUCCESSOR, proposed: UNTASKED_TRIAGE_CLAIM, expectation: ADMITTED,
  },
]);

const CLAIM_CLASSES = Object.freeze([STEP_CLASS, TRIAGE_CLASS]);

const makeClaimDispatch = (workspace, { nonce, task, stepClass = STEP_CLASS, treeOid }) => {
  const contract = makeDispatchContract({ nonce, fields: { stepClass } });
  return makeDispatchRecord({
    nonce, stepClass, contractDigest: contractDigest(contract), preTreeDigest: hashBytes(EMPTY_TEXT),
    timestamp: workspace.now(), baseline: stepClass === TRIAGE_CLASS ? HEAD_BASELINE : makeCheckpointBaseline(treeOid),
    ...(task === undefined ? {} : { task }),
  });
};

const makeClaimReturn = (workspace, { dispatch, outcome }) => makeReturnRecord({
  nonce: dispatch.nonce, timestamp: workspace.now(), backend: dispatch.backend,
  contractDigest: dispatch.contractDigest, preTreeDigest: dispatch.preTreeDigest,
  postTreeDigest: hashBytes(DIFF_TEXT), diffDigest: hashBytes(DIFF_TEXT), diffLength,
  reportDigest: hashBytes(REPORT), reportLength, bundleDigest,
  bundleLength, outcome, exitStatus: SUCCESS_EXIT, sessionId: FIRST_SESSION,
  metric: {
    numeratorBytes, denominatorBytes: bundleLength, provenance: WRAPPER_PROVENANCE,
    components: [{ kind: MODIFIED_COMPONENT_KIND, path: FIRST_SOURCE, objectId: hashBytes(INITIAL_SOURCE), bytes: numeratorBytes }],
    eligible: true, ineligibleReason: null,
  },
});

const successorBuilders = Object.freeze({
  [DEGRADE_KIND]: (workspace, { dispatch }) => [makeDegradeRecord({ ...dispatch, timestamp: workspace.now() })],
  [RETURN_KIND]: (workspace, { dispatch, successor }) => [makeClaimReturn(workspace, { dispatch, outcome: successor.outcome })],
  [FOLD_KIND]: (workspace, { dispatch }) => {
    const returned = makeClaimReturn(workspace, { dispatch, outcome: SUCCESS_OUTCOME });
    return [returned, makeFoldRecord({ returned, timestamp: workspace.now() })];
  },
});

const makeSuccessors = (workspace, { dispatch, successor }) => {
  if (successor === undefined) return [];
  assert.ok(Object.hasOwn(successorBuilders, successor.kind), `unknown successor kind: ${successor.kind}`);
  return successorBuilders[successor.kind](workspace, { dispatch, successor });
};

const readAuditedPrefix = (workspace, prefix) => {
  const { storePath } = workspace;
  writeLedgerRecords(workspace, prefix);
  const { outcome, records, recordLines, reason } = readDelegationStore(storePath);
  assert.equal(outcome, LEDGER_READ_OK, reason);
  assert.deepEqual(auditDelegationStoreSemantics({ records, recordLines, storePath }), AUDIT_OK);
  return records;
};

const makePreflightInput = (workspace, { prior, successor, proposed }) => {
  const { root, storePath } = workspace;
  const treeOid = readCommittedTree(workspace);
  const registration = makeRegistrationRecord({ ...WAVE_THRESHOLDS, stepClasses: CLAIM_CLASSES, timestamp: workspace.now() });
  const dispatch = makeClaimDispatch(workspace, { ...prior, treeOid });
  const records = readAuditedPrefix(workspace, [registration, dispatch, ...makeSuccessors(workspace, { dispatch, successor })]);
  const head = readHeadInstant(root);
  assert.equal(head.state, HEAD_READ_OK, head.reason);
  assert.ok(readsInsideEpoch(dispatch, head));
  const snapshot = makeClaimDispatch(workspace, { ...proposed, treeOid });
  assert.deepEqual(validateDelegationRecord(snapshot), VALID_RECORD);
  return { records, snapshot, storePath, head };
};

const checkClaim = (workspace, { expectation, prior, ...fixture }) => {
  const input = makePreflightInput(workspace, { ...fixture, prior });
  const attempt = () => delegationSemanticPreflight(input);
  if (expectation.kind === ADMITTED_KIND) {
    assert.doesNotThrow(attempt);
    return;
  }
  assert.equal(expectation.kind, REFUSED_KIND);
  assert.throws(attempt, (error) => {
    assert.equal(error.code, DELEGATION_STORE_STOP, error.message);
    assert.match(error.message, expectation.reason);
    for (const text of [prior.nonce, ...expectation.paths]) assert.ok(error.message.includes(text), error.message);
    return true;
  });
};

describe('files-overlap and mixed-open at append time — spec:task-thread/S6', () => {
  it('refuses the later open whose Files overlap an open task by prefix', async (context) => {
    const { findLedgerRecord } = await loadDispatchWorkspace();
    const workspace = await prepareTaskWorkspace(context, { firstPaths: [PREFIX_DIRECTORY], secondPaths: [PREFIX_CHILD] });
    const treeOid = snapshotTree(workspace);
    const directory = join(workspace.root, PREFIX_DIRECTORY);
    assert.equal(existsSync(directory), false);
    await openTask(workspace, { nonce: FIRST_TASK, treeOid, brief: FIRST_BRIEF });
    const dispatch = findLedgerRecord(workspace, { kind: DISPATCH_KIND, nonce: FIRST_TASK });
    assert.deepEqual(dispatch.task, { brief: FIRST_BRIEF, files: [PREFIX_DIRECTORY] });
    await assertRefusalWithoutWrite(workspace, {
      attempt: () => openDispatch(workspace, { nonce: SECOND_TASK, flags: makeTaskFlags({ treeOid, brief: SECOND_BRIEF }) }),
      reason: FILES_OVERLAP, mentions: [FIRST_TASK, PREFIX_DIRECTORY],
    });
    assert.equal(existsSync(directory), false);
  });

  it('ends claims at a commit, honors cwd, and keeps the ledger readable after HEAD moves back', async (context) => {
    const { findLedgerRecord } = await loadDispatchWorkspace();
    const workspace = await prepareTaskWorkspace(context, { secondPaths: FIRST_SOURCE_PATHS });
    await openTask(workspace, { nonce: FIRST_TASK, treeOid: snapshotTree(workspace), brief: FIRST_BRIEF });
    writeFileSync(join(workspace.root, FIRST_SOURCE), FIRST_CHANGE);
    assertSuccess(await returnDispatch(workspace, { nonce: FIRST_TASK }));
    assertSuccess(await foldDispatch(workspace, FIRST_TASK));
    const folded = findLedgerRecord(workspace, { kind: FOLD_KIND, nonce: FIRST_TASK });
    const commitTimestamp = addSeconds(folded.timestamp, ONE_SECOND);
    commitAllAt(workspace, { timestamp: commitTimestamp, message: COMMIT_MESSAGE });
    const treeOid = snapshotTree(workspace);
    const outside = {
      ...workspace, root: makeTemporaryDirectory(context),
      now: () => addSeconds(workspace.now(), ADVANCE_AFTER_COMMIT_SECONDS),
    };
    const flags = [CWD_FLAG, workspace.root, ...makeTaskFlags({ treeOid, brief: SECOND_BRIEF })];
    assertSuccess(await openDispatch(outside, { nonce: SECOND_TASK, flags }));
    const dispatch = findLedgerRecord(workspace, { kind: DISPATCH_KIND, nonce: SECOND_TASK });
    assert.deepEqual(dispatch.task, SECOND_CLAIM.task);
    assert.deepEqual(dispatch.baseline, makeCheckpointBaseline(treeOid));
    assert.ok(Date.parse(dispatch.timestamp) > Date.parse(commitTimestamp));
    runGit(workspace.root, RESTORE_HEAD_ARGUMENTS);
    const ledger = readDelegationLedger(workspace.root, workspace.environment);
    assert.equal(ledger.state, LEDGER_READ_OK, ledger.reason);
  });

  it('refuses an untasked checkpoint open over an open task without writing', async (context) => {
    const workspace = await prepareTaskWorkspace(context);
    const treeOid = snapshotTree(workspace);
    await openTask(workspace, { nonce: FIRST_TASK, treeOid, brief: FIRST_BRIEF });
    await assertRefusalWithoutWrite(workspace, {
      attempt: () => openDispatch(workspace, { nonce: UNTASKED_THREAD, flags: [CHECKPOINT_FLAG, treeOid] }),
      reason: MIXED_OPEN, mentions: [FIRST_TASK],
    });
  });

  it('checks task and untasked claims over an audited ledger prefix', async (context) => {
    const { checkCopy } = await makeCheckpointFixture(context, COMMITTED_TASK_SHAPE);
    for (const row of claimCases) await checkCopy(row.name, (workspace) => checkClaim(workspace, row));
  });
});
