import assert from 'node:assert/strict';
import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT } from '../../../scripts/testing/process-text/index.mjs';
import { GIT_CONFIGURATION_COMMAND, runGit } from '../../../scripts/testing/repository-builders/index.mjs';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import {
  FIRST_RETRY, SECOND_TASK_PATHS, fixturePlan, writeCheckpointPlan, writeTaskPair,
} from '../dispatch.test/dispatch-files.test.mjs';
import {
  BASE_PATH, COMMITTED_TASK_SHAPE, FIRST_BRIEF, FIRST_SESSION, FIRST_SOURCE, FIRST_SOURCE_CHANGE, FIRST_TASK,
  OPEN_THREAD, PLANS_PREFIX, RESTORE_PROOF, SECOND_BRIEF, SECOND_SOURCE, SECOND_SOURCE_REVISION, UNTASKED_THREAD,
  FIRST_SOURCE_REVISION, assertRefused, assertStateUnchanged, assertSuccess, loadDispatchWorkspace,
  makeCheckpointFixture, makeNamedRefusal, FIXTURE_PLAN_STEM,
} from '../dispatch.test/harness.test.mjs';
import {
  PARTIAL_EDIT, SUCCESS_OUTCOME, assertLedgerPrefix, makeDegradeRecord, makeDispatchRecord, makeFoldRecord, makeReturnRecord,
} from '../dispatch.test/ledger-records.test.mjs';
import { NEXT_CHECKPOINT, readNode, readWorkTree, writeCheckpointExclude } from '../dispatch.test/repository-tree.test.mjs';
import {
  NONCE_FLAG, RESTORE_OUTPUT, RESTORE_VERB, degradeDispatch, makeCheckpointBaseline, openTask, openTaskPair, readCheckpoint,
  registerWave, runCheckpoint, verifyReturn, writeLedgerRecords,
} from '../dispatch.test/verb-drivers.test.mjs';

const FIRST_EXTRA = 'src/a-extra.mjs';
const FIRST_TASK_PATHS = Object.freeze([FIRST_EXTRA, FIRST_SOURCE]);
const FIRST_TASK_SCOPE = Object.freeze({ brief: FIRST_BRIEF, files: FIRST_TASK_PATHS });
const LOOSE_PATH = 'loose.txt';
const NOTE_PATH = PLANS_PREFIX + 'note.md';
const keptPaths = Object.freeze([BASE_PATH, SECOND_SOURCE, LOOSE_PATH, NOTE_PATH, fixturePlan, FIRST_BRIEF, SECOND_BRIEF]);
const FIRST_EXTRA_TEXT = 'export const extra = true;\n';
const LOOSE_TEXT = 'unrelated work\n';
const NOTE_TEXT = '# Keep this note\n';
const CHANGED_BASE = 'changed base\n';
const EARLIER_TASK = 'task-a1';
const LATER_TASK = 'task-a2';
const RETRY_TASK = 'task-a-r';
const TASK_FOLDED = /\btask-folded\b/u;
const TASK_TARGET = /\btask-target\b/u;
const PROOF_MISMATCH = /\bmismatch\b/u;
const PROOF_TASK = ' task ';
const PROOF_SUFFIX = RESTORE_PROOF + 'clean' + LINE_FEED;
const ATTRIBUTES_PATH = 'info/attributes';
const SKEW_ATTRIBUTE = FIRST_SOURCE + ' filter=skew' + LINE_FEED;
const CLEAN_FILTER = Object.freeze([GIT_CONFIGURATION_COMMAND, 'filter.skew.clean', 'cat']);
const SKEW_FILTER = Object.freeze([GIT_CONFIGURATION_COMMAND, 'filter.skew.smudge', 'cat; echo skew']);
const SILENT_DIFF = 'silent.sh';
const SILENT_SCRIPT = '#!/bin/sh\nexit 0\n';
const EXECUTABLE_SCRIPT = 0o755;
const TASK_CHANGES = Object.freeze([
  Object.freeze({ relativePath: FIRST_SOURCE, text: FIRST_SOURCE_CHANGE }),
  Object.freeze({ relativePath: FIRST_EXTRA, text: FIRST_EXTRA_TEXT }),
]);
const SIBLING_CHANGES = Object.freeze([
  Object.freeze({ relativePath: SECOND_SOURCE, text: SECOND_SOURCE_REVISION }),
  Object.freeze({ relativePath: LOOSE_PATH, text: LOOSE_TEXT }),
  Object.freeze({ relativePath: NOTE_PATH, text: NOTE_TEXT }),
]);
const ALL_CHANGES = Object.freeze([...TASK_CHANGES, ...SIBLING_CHANGES]);

const writeChanges = (workspace, changes) => changes.forEach((file) => writeFixtureText(workspace.root, file));
const readPaths = (workspace, paths) => Object.fromEntries(paths.map((path) => [path, readNode(join(workspace.root, path))]));
const runTaskRestore = (workspace, { treeOid, nonce }) =>
  runCheckpoint(workspace, { argumentsList: [RESTORE_VERB, treeOid, NONCE_FLAG, nonce] });
const prove = (workspace, { treeOid, nonce }) => {
  const outcome = assertSuccess(runTaskRestore(workspace, { treeOid, nonce }));
  assert.equal(outcome.stdout, RESTORE_OUTPUT + treeOid + PROOF_TASK + nonce + PROOF_SUFFIX);
  assert.equal(outcome.stderr, EMPTY_TEXT);
};
const assertRefusal = (outcome, reason) => {
  assertRefused(outcome, reason);
  assert.equal(outcome.stdout, EMPTY_TEXT);
};
const refuseWithoutWrites = (workspace, { treeOid, nonce, reason }) => {
  const before = readWorkTree(workspace);
  assertStateUnchanged(() => readFileSync(workspace.storePath), () =>
    assertRefusal(runTaskRestore(workspace, { treeOid, nonce }), reason));
  assert.deepEqual(readWorkTree(workspace), before);
};

const makeTaskDispatch = (workspace, { treeOid, nonce = FIRST_TASK, ...fields }) =>
  makeDispatchRecord({ nonce, timestamp: workspace.now(), baseline: makeCheckpointBaseline(treeOid), task: FIRST_TASK_SCOPE, ...fields });
const makeUntaskedDispatch = (workspace, treeOid) =>
  makeDispatchRecord({ nonce: UNTASKED_THREAD, timestamp: workspace.now(), baseline: makeCheckpointBaseline(treeOid) });
const degrade = (workspace, dispatch) => makeDegradeRecord({ ...dispatch, timestamp: workspace.now() });
const makeFoldedSuffix = (workspace, dispatch) => {
  const returned = makeReturnRecord({ nonce: dispatch.nonce, timestamp: workspace.now(), sessionId: FIRST_SESSION,
    outcome: SUCCESS_OUTCOME, exitStatus: SUCCESS_EXIT });
  return [returned, makeFoldRecord({ returned, timestamp: workspace.now() })];
};
const makeRetryRecords = (workspace, treeOid) => {
  const original = makeTaskDispatch(workspace, { treeOid });
  const closed = degrade(workspace, original);
  const retry = makeTaskDispatch(workspace, { treeOid, nonce: RETRY_TASK, retryOf: FIRST_TASK, retryIndex: FIRST_RETRY });
  return [original, closed, retry];
};

const OPEN_TARGET = 'open target';
const FOLDED_TARGET = 'folded target';
const WRONG_TARGET = 'another checkpoint';
const EARLIER_FOLD = 'earlier same-brief fold';
const FOLDED_RETRY = 'folded retry';
const OPEN_RETRY = 'open retry';
const UNTASKED_FOLD = 'untasked fold';
const keepTarget = (workspace, treeOid) => treeOid;
const mintAnotherTarget = (workspace, treeOid) => {
  writeFixtureText(workspace.root, { relativePath: BASE_PATH, text: CHANGED_BASE });
  const nextTree = readCheckpoint(workspace, { stem: FIXTURE_PLAN_STEM, sequence: NEXT_CHECKPOINT });
  assert.notEqual(nextTree, treeOid);
  return nextTree;
};
const prefixBuilders = Object.freeze({
  [OPEN_TARGET]: (workspace, treeOid) => [makeTaskDispatch(workspace, { treeOid })],
  [FOLDED_TARGET]: (workspace, treeOid) => {
    const dispatched = makeTaskDispatch(workspace, { treeOid });
    return [dispatched, ...makeFoldedSuffix(workspace, dispatched)];
  },
  [WRONG_TARGET]: (workspace, treeOid) => {
    const dispatched = makeTaskDispatch(workspace, { treeOid });
    return [dispatched, degrade(workspace, dispatched)];
  },
  [EARLIER_FOLD]: (workspace, treeOid) => {
    const earlier = makeTaskDispatch(workspace, { treeOid, nonce: EARLIER_TASK });
    const folded = makeFoldedSuffix(workspace, earlier);
    const later = makeTaskDispatch(workspace, { treeOid, nonce: LATER_TASK });
    return [earlier, ...folded, later, degrade(workspace, later)];
  },
  [FOLDED_RETRY]: (workspace, treeOid) => {
    const [original, closed, retry] = makeRetryRecords(workspace, treeOid);
    return [original, closed, retry, ...makeFoldedSuffix(workspace, retry)];
  },
  [OPEN_RETRY]: makeRetryRecords,
  [UNTASKED_FOLD]: (workspace, treeOid) => {
    const untasked = makeUntaskedDispatch(workspace, treeOid);
    const folded = makeFoldedSuffix(workspace, untasked);
    const tasked = makeTaskDispatch(workspace, { treeOid });
    return [untasked, ...folded, tasked, degrade(workspace, tasked)];
  },
});
const REVISED_TASK = Object.freeze([Object.freeze({ relativePath: FIRST_SOURCE, text: FIRST_SOURCE_REVISION })]);
const [firstSourceChange] = TASK_CHANGES;
const firstSourceOnly = Object.freeze([firstSourceChange]);
const refusalRows = Object.freeze([
  Object.freeze({ kind: OPEN_TARGET, nonce: FIRST_TASK, reason: makeNamedRefusal(OPEN_THREAD, FIRST_TASK), changes: ALL_CHANGES, target: keepTarget }),
  Object.freeze({ kind: FOLDED_TARGET, nonce: FIRST_TASK, reason: makeNamedRefusal(TASK_FOLDED, FIRST_TASK), changes: firstSourceOnly, target: keepTarget }),
  Object.freeze({ kind: WRONG_TARGET, nonce: FIRST_TASK, reason: TASK_TARGET, changes: firstSourceOnly, target: mintAnotherTarget }),
  Object.freeze({ kind: EARLIER_FOLD, nonce: LATER_TASK, reason: makeNamedRefusal(TASK_FOLDED, EARLIER_TASK), changes: REVISED_TASK, target: keepTarget }),
  Object.freeze({ kind: FOLDED_RETRY, nonce: FIRST_TASK, reason: makeNamedRefusal(TASK_FOLDED, RETRY_TASK), changes: firstSourceOnly, target: keepTarget }),
  Object.freeze({ kind: OPEN_RETRY, nonce: FIRST_TASK, reason: makeNamedRefusal(OPEN_THREAD, RETRY_TASK), changes: firstSourceOnly, target: keepTarget }),
  Object.freeze({ kind: UNTASKED_FOLD, nonce: FIRST_TASK, reason: makeNamedRefusal(TASK_FOLDED, UNTASKED_THREAD), changes: firstSourceOnly, target: keepTarget }),
]);

it('restore --nonce undoes one task — spec:task-thread/S10', async (context) => {
  const { readLedgerRecords } = await loadDispatchWorkspace();
  const { template, checkCopy: check } = await makeCheckpointFixture(context, COMMITTED_TASK_SHAPE);
  writeCheckpointPlan(template, FIXTURE_PLAN_STEM);
  writeCheckpointExclude(template);
  writeTaskPair(template, { plan: fixturePlan, firstPaths: FIRST_TASK_PATHS, secondPaths: SECOND_TASK_PATHS });
  const treeOid = readCheckpoint(template, { stem: FIXTURE_PLAN_STEM });
  await registerWave(template);
  await check('restores a degraded task and leaves its sibling', async (workspace) => {
    const target = readPaths(workspace, FIRST_TASK_PATHS);
    await openTaskPair(workspace, treeOid);
    writeChanges(workspace, ALL_CHANGES);
    await degradeDispatch(workspace, { nonce: FIRST_TASK });
    const kept = readPaths(workspace, keptPaths);
    prove(workspace, { treeOid, nonce: FIRST_TASK });
    assert.deepEqual(readPaths(workspace, FIRST_TASK_PATHS), target);
    assert.deepEqual(readPaths(workspace, keptPaths), kept);
  });

  await check('restores a terminal partial-edit return without a fold', async (workspace) => {
    const target = readPaths(workspace, FIRST_TASK_PATHS);
    await openTask(workspace, { nonce: FIRST_TASK, treeOid, brief: FIRST_BRIEF });
    writeChanges(workspace, TASK_CHANGES);
    await verifyReturn(workspace, { nonce: FIRST_TASK, outcome: PARTIAL_EDIT });
    prove(workspace, { treeOid, nonce: FIRST_TASK });
    assert.deepEqual(readPaths(workspace, FIRST_TASK_PATHS), target);
  });

  for (const row of refusalRows) await check(`refuses restore for ${row.kind}`, (workspace) => {
    const prefix = prefixBuilders[row.kind](workspace, treeOid);
    writeLedgerRecords(workspace, [...readLedgerRecords(workspace), ...prefix]);
    assertLedgerPrefix(workspace);
    writeChanges(workspace, row.changes);
    refuseWithoutWrites(workspace, { treeOid: row.target(workspace, treeOid), nonce: row.nonce, reason: row.reason });
  });

  await check('refuses a proof an external diff would hide', async (workspace) => {
    writeFileSync(join(workspace.gitDirectory, ATTRIBUTES_PATH), SKEW_ATTRIBUTE);
    runGit(workspace.root, SKEW_FILTER);
    runGit(workspace.root, CLEAN_FILTER);
    const script = join(workspace.gitDirectory, SILENT_DIFF);
    writeFileSync(script, SILENT_SCRIPT);
    chmodSync(script, EXECUTABLE_SCRIPT);
    await openTask(workspace, { nonce: FIRST_TASK, treeOid, brief: FIRST_BRIEF });
    writeChanges(workspace, firstSourceOnly);
    await degradeDispatch(workspace, { nonce: FIRST_TASK });
    const environment = { ...workspace.environment, GIT_EXTERNAL_DIFF: script };
    assertRefusal(runTaskRestore({ ...workspace, environment }, { treeOid, nonce: FIRST_TASK }), PROOF_MISMATCH);
  });
});
