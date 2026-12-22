import assert from 'node:assert/strict';
import { it } from 'node:test';
import { dirname, join } from 'node:path';
import { DELEGATION_KEY_SETS } from '../dispatch-record.mjs';
import { BOTH_SOURCE_PATHS, BRIEF_REFUSALS, BUDGET_HEADING, FIRST_RETRY, HEADING_FAULTS, formatHeadingDetail, makeBudgetSection, makePlanPath, makeTestFileEntries, writeTaskBrief, writeTaskPair } from './dispatch-files.test.mjs';
import {
  COMMITTED_TASK_SHAPE, EMPTY_LIST, FIRST_BRIEF, FIRST_SOURCE, INITIAL_SOURCE, REFUSAL_SEPARATOR, SECOND_BRIEF, THIRD_SOURCE,
  UNTASKED_THREAD, assertRefusalWithoutWrite, assertSuccess, freezeFixture, loadDispatchWorkspace, makeCheckpointFixture, makeLiteralPattern,
} from './harness.test.mjs';
import { DISPATCH_KIND } from './ledger-records.test.mjs';
import { makeCleanCheckpointMatcher, snapshotTree } from './repository-tree.test.mjs';
import {
  CHECKPOINT_FLAG, CHECKPOINT_KIND, RETRY_OF_FLAG, TASK_FLAG, BASELINE_FIELD, degradeDispatch, makeCheckpointBaseline,
  makeTaskFlags, openDispatch, openTask, openUntaskedCheckpoint, registerWave, removeRecordedBaseline,
} from './verb-drivers.test.mjs';

const templateShape = Object.freeze({
  ...COMMITTED_TASK_SHAPE,
  files: Object.freeze([...COMMITTED_TASK_SHAPE.files, Object.freeze({ relativePath: THIRD_SOURCE, text: INITIAL_SOURCE })]),
});
const subdirectory = dirname(FIRST_SOURCE);
const SUBDIRECTORY_THREAD = 'task-subdirectory';
const BYTE_ORDER_THREAD = 'task-byte-order';
const PRIVATE_USE_PATH = 'src/a\u{E000}.mjs';
const SUPPLEMENTARY_PATH = 'src/a\u{10000}.mjs';
const foreignBrief = makePlanPath('fixture-brief');
const PARENT_PATH = 'src/../x.mjs';
const budgetRefusal = makeLiteralPattern(formatHeadingDetail(BUDGET_HEADING, HEADING_FAULTS.foreign), {
  prefixSource: String.raw`\b` + BRIEF_REFUSALS.shape + REFUSAL_SEPARATOR,
});
const budgetSection = makeBudgetSection(BOTH_SOURCE_PATHS);
const TASK_FIELD = 'task';
const REQUIRED_RECORD_FIELDS = Object.freeze(['schema', 'kind']);
const ORIGIN_THREAD = 'origin';
const RETRY_THREAD = 'retry-same';
const RETRY_REFUSAL = /\brefusing a retry: its task\b/u;
const LEGACY_THREAD = 'legacy';
const POST_LEGACY_THREAD = 'after-legacy';

const writeBrief = (workspace, { relativePath = FIRST_BRIEF, paths = BOTH_SOURCE_PATHS, extraSections } = {}) =>
  writeTaskBrief(workspace, { relativePath, files: makeTestFileEntries(paths), extraSections });

const openFirstBrief = async (workspace, { nonce, dispatchWorkspace = workspace }) => {
  const { findLedgerRecord } = await loadDispatchWorkspace();
  const treeOid = snapshotTree(workspace);
  await openTask(dispatchWorkspace, { nonce, treeOid, brief: FIRST_BRIEF });
  const dispatch = findLedgerRecord(workspace, { kind: DISPATCH_KIND, nonce });
  return { dispatch, treeOid };
};

const checkSubdirectory = async (workspace) => {
  writeBrief(workspace);
  const nested = { ...workspace, root: join(workspace.root, subdirectory) };
  writeBrief(nested, { paths: [THIRD_SOURCE] });
  const { dispatch } = await openFirstBrief(workspace, { nonce: SUBDIRECTORY_THREAD, dispatchWorkspace: nested });
  assert.deepEqual(dispatch.task, { brief: FIRST_BRIEF, files: BOTH_SOURCE_PATHS });
};

const checkByteOrder = async (workspace) => {
  writeBrief(workspace, { paths: [SUPPLEMENTARY_PATH, PRIVATE_USE_PATH] });
  const { dispatch, treeOid } = await openFirstBrief(workspace, { nonce: BYTE_ORDER_THREAD });
  assert.deepEqual(dispatch.task, { brief: FIRST_BRIEF, files: [PRIVATE_USE_PATH, SUPPLEMENTARY_PATH] });
  assert.deepEqual(dispatch.baseline, makeCheckpointBaseline(treeOid));
};

const checkUntasked = async (workspace) => {
  const { findLedgerRecord } = await loadDispatchWorkspace();
  const { opened, treeOid } = await openUntaskedCheckpoint(workspace);
  const dispatch = findLedgerRecord(workspace, { kind: DISPATCH_KIND, nonce: UNTASKED_THREAD });
  assert.deepEqual(Object.keys(dispatch).sort(),
    [...REQUIRED_RECORD_FIELDS, ...DELEGATION_KEY_SETS.dispatch.filter((field) => field !== TASK_FIELD)].sort());
  assert.deepEqual(dispatch.baseline, makeCheckpointBaseline(treeOid));
  assert.match(opened.stdout, makeCleanCheckpointMatcher(treeOid));
};

const CHANGED_FILES = Object.freeze([...BOTH_SOURCE_PATHS, THIRD_SOURCE]);
const FIRST_BRIEF_FLAGS = Object.freeze([TASK_FLAG, FIRST_BRIEF]);
const RETRY_REFUSALS = Object.freeze([
  Object.freeze({ nonce: 'retry-brief', flags: Object.freeze([TASK_FLAG, SECOND_BRIEF]), paths: BOTH_SOURCE_PATHS }),
  Object.freeze({ nonce: 'retry-files', flags: FIRST_BRIEF_FLAGS, paths: CHANGED_FILES }),
  Object.freeze({ nonce: 'retry-untasked', flags: EMPTY_LIST, paths: CHANGED_FILES }),
]);

const checkRetry = async (workspace) => {
  const { findLedgerRecord } = await loadDispatchWorkspace();
  writeTaskPair(workspace, { firstPaths: BOTH_SOURCE_PATHS, secondPaths: BOTH_SOURCE_PATHS });
  const { dispatch: origin, treeOid } = await openFirstBrief(workspace, { nonce: ORIGIN_THREAD });
  await degradeDispatch(workspace, { nonce: ORIGIN_THREAD });
  const retryFlags = [CHECKPOINT_FLAG, treeOid, RETRY_OF_FLAG, ORIGIN_THREAD];
  for (const { nonce, flags, paths } of RETRY_REFUSALS) {
    writeBrief(workspace, { paths });
    await assertRefusalWithoutWrite(workspace, {
      attempt: () => openDispatch(workspace, { nonce, flags: [...retryFlags, ...flags], retryIndex: FIRST_RETRY }), reason: RETRY_REFUSAL,
    });
  }
  writeBrief(workspace);
  assertSuccess(await openDispatch(workspace, {
    nonce: RETRY_THREAD, flags: [...retryFlags, ...FIRST_BRIEF_FLAGS], retryIndex: FIRST_RETRY,
  }));
  const retried = findLedgerRecord(workspace, { kind: DISPATCH_KIND, nonce: RETRY_THREAD });
  assert.deepEqual(retried.task, origin.task);
  assert.equal(retried.retryOf, ORIGIN_THREAD);
  assert.equal(retried.retryIndex, FIRST_RETRY);
};

const checkLegacy = async (workspace) => {
  const { findLedgerRecord } = await loadDispatchWorkspace();
  assertSuccess(await openDispatch(workspace, { nonce: LEGACY_THREAD }));
  await degradeDispatch(workspace, { nonce: LEGACY_THREAD });
  await removeRecordedBaseline(workspace, LEGACY_THREAD);
  const legacy = findLedgerRecord(workspace, { kind: DISPATCH_KIND, nonce: LEGACY_THREAD });
  assert.equal(Object.hasOwn(legacy, BASELINE_FIELD), false);
  assert.equal(Object.hasOwn(legacy, TASK_FIELD), false);
  writeBrief(workspace);
  const { dispatch } = await openFirstBrief(workspace, { nonce: POST_LEGACY_THREAD });
  assert.deepEqual(dispatch.task, { brief: FIRST_BRIEF, files: BOTH_SOURCE_PATHS });
};

const HEAD_KIND = 'head';
const openRefusals = Object.freeze([
  Object.freeze({ name: 'refuses task without checkpoint as task-base', nonce: 'no-checkpoint',
    kind: HEAD_KIND, reason: /\btask-base\b/u }),
  Object.freeze({ name: 'refuses a brief with Budget as shape', nonce: 'foreign-budget',
    kind: CHECKPOINT_KIND, extraSections: Object.freeze([budgetSection]), reason: budgetRefusal }),
  Object.freeze({ name: 'refuses a brief outside the TASK name form as task-brief', nonce: 'wrong-name',
    kind: CHECKPOINT_KIND, relativePath: foreignBrief, reason: /\btask-brief\b/u }),
  Object.freeze({ name: 'refuses a parent segment in Files as task-files', nonce: 'parent-path',
    kind: CHECKPOINT_KIND, paths: Object.freeze([PARENT_PATH]), reason: /\btask-files\b/u }),
]);

const openRefusalFlagBuilders = Object.freeze({
  [HEAD_KIND]: ({ brief }) => [TASK_FLAG, brief],
  [CHECKPOINT_KIND]: ({ workspace, brief }) => makeTaskFlags({ treeOid: snapshotTree(workspace), brief }),
});

const checkOpenRefusal = async (workspace, { nonce, kind, relativePath = FIRST_BRIEF, paths, extraSections, reason }) => {
  writeBrief(workspace, { relativePath, paths, extraSections });
  const flags = openRefusalFlagBuilders[kind]({ workspace, brief: relativePath });
  await assertRefusalWithoutWrite(workspace, { attempt: () => openDispatch(workspace, { nonce, flags }), reason });
};

const cases = freezeFixture([
  ['reads the brief at the git top-level when open runs from a subdirectory', checkSubdirectory],
  ['records the files in UTF-8 byte order', checkByteOrder],
  ...openRefusals.map((row) => [row.name, (workspace) => checkOpenRefusal(workspace, row)]),
  ['preserves the untasked checkpoint record and CLEAN baseline output', checkUntasked],
  ['refuses retries with a changed or absent task and accepts the restored task', checkRetry],
  ['opens a task after a pre-field dispatch was degraded and keeps the ledger readable', checkLegacy],
]);

it('dispatch open --task — spec:task-thread/S2', async (context) => {
  const { checkCopy } = await makeCheckpointFixture(context, templateShape);
  for (const [name, check] of cases) await checkCopy(name, async (workspace) => {
    await registerWave(workspace);
    await check(workspace);
  });
});
