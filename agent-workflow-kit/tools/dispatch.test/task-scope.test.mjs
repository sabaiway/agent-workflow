import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { DISPATCH_CONTRACT } from '../dispatch.mjs';
import { SECOND_TASK_PATHS, writeTaskPair } from './dispatch-files.test.mjs';
import {
  COMMITTED_TASK_SHAPE, FIRST_BRIEF, FIRST_CHANGE, FIRST_SOURCE, FIRST_TASK, SECOND_BRIEF, SECOND_CHANGE,
  SECOND_SOURCE, SECOND_TASK, THIRD_SOURCE, UNTASKED_THREAD, assertRefusalWithoutWrite, assertSuccess, freezeFixture,
  makeCheckpointFixture,
} from './harness.test.mjs';
import { snapshotTree } from './repository-tree.test.mjs';
import {
  degradeDispatch, foldDispatch, openTask, openTaskPair, openUntaskedCheckpoint, registerWave, returnDispatch,
  foldTaskPair, returnAndFoldSecondTask,
} from './verb-drivers.test.mjs';

const STRAY_PATHS = Object.freeze(['stray-1.txt', 'stray-2.txt']);
const UNTASKED_STRAY = 'stray.txt';
const LATE_PATH = 'late.txt';
const OUT_OF_FILES = /\bout-of-files\b/u;
const MODE_DOCUMENT = '../../references/modes/dispatch.md';
const TASK_CLAUSE = '`open --task` records the task, a task thread is measured over its Files and '
  + '`open`, `return` and `fold` refuse `files-overlap`, `mixed-open` and `out-of-files`';

const prepareTaskBase = (workspace) => {
  writeTaskPair(workspace);
  return snapshotTree(workspace);
};

const checkNamesOnlyUnclaimedPaths = async (workspace) => {
  const treeOid = prepareTaskBase(workspace);
  await openTask(workspace, { nonce: FIRST_TASK, treeOid, brief: FIRST_BRIEF });
  for (const relativePath of [FIRST_SOURCE, ...STRAY_PATHS]) writeFixtureText(workspace.root, { relativePath, text: FIRST_CHANGE });
  const refusal = await assertRefusalWithoutWrite(workspace, {
    attempt: () => returnDispatch(workspace, { nonce: FIRST_TASK }), reason: OUT_OF_FILES, mentions: STRAY_PATHS,
  });
  assert.ok(!refusal.stderr.includes(FIRST_SOURCE), refusal.stderr);
};

const checkOpenSibling = async (workspace) => {
  const treeOid = prepareTaskBase(workspace);
  await openTaskPair(workspace, treeOid);
  writeFixtureText(workspace.root, { relativePath: FIRST_SOURCE, text: FIRST_CHANGE });
  writeFixtureText(workspace.root, { relativePath: SECOND_SOURCE, text: FIRST_CHANGE });
  await foldTaskPair(workspace, SECOND_CHANGE);
};

const openFirstTaskWithChange = async (workspace, treeOid) => {
  await openTask(workspace, { nonce: FIRST_TASK, treeOid, brief: FIRST_BRIEF });
  writeFixtureText(workspace.root, { relativePath: FIRST_SOURCE, text: FIRST_CHANGE });
};

const returnFirstTask = async (workspace) => {
  const treeOid = prepareTaskBase(workspace);
  await openFirstTaskWithChange(workspace, treeOid);
  assertSuccess(await returnDispatch(workspace, { nonce: FIRST_TASK }));
  return treeOid;
};

const checkFoldedSibling = async (workspace) => {
  const treeOid = await returnFirstTask(workspace);
  assertSuccess(await foldDispatch(workspace, FIRST_TASK));
  await openTask(workspace, { nonce: SECOND_TASK, treeOid, brief: SECOND_BRIEF });
  writeFixtureText(workspace.root, { relativePath: SECOND_SOURCE, text: SECOND_CHANGE });
  await returnAndFoldSecondTask(workspace);
  assert.equal(readFileSync(join(workspace.root, FIRST_SOURCE), TEXT_ENCODING), FIRST_CHANGE);
};

const closeSibling = async (workspace, treeOid) => {
  writeFixtureText(workspace.root, { relativePath: SECOND_SOURCE, text: FIRST_CHANGE });
  await degradeDispatch(workspace, { nonce: SECOND_TASK });
  await openFirstTaskWithChange(workspace, treeOid);
};

const switchBase = async (workspace, treeOid) => {
  writeFixtureText(workspace.root, { relativePath: THIRD_SOURCE, text: FIRST_CHANGE });
  const newTree = snapshotTree(workspace);
  assert.notEqual(newTree, treeOid);
  await openFirstTaskWithChange(workspace, newTree);
  writeFixtureText(workspace.root, { relativePath: SECOND_SOURCE, text: SECOND_CHANGE });
};

const DEGRADED_SIBLING = 'degraded';
const DIFFERENT_BASE_SIBLING = 'different-base';
const SIBLING_REFUSALS = Object.freeze([
  Object.freeze({ name: 'refuses return for a degraded sibling whose Files no longer claim its write', kind: DEGRADED_SIBLING }),
  Object.freeze({ name: 'refuses return when the sibling claim was recorded on another base', kind: DIFFERENT_BASE_SIBLING }),
]);
const arrangeSiblingRefusal = Object.freeze({ [DEGRADED_SIBLING]: closeSibling, [DIFFERENT_BASE_SIBLING]: switchBase });

const checkSiblingRefusal = async (workspace, kind) => {
  const originalTree = prepareTaskBase(workspace);
  await openTask(workspace, { nonce: SECOND_TASK, treeOid: originalTree, brief: SECOND_BRIEF });
  await arrangeSiblingRefusal[kind](workspace, originalTree);
  await assertRefusalWithoutWrite(workspace, {
    attempt: () => returnDispatch(workspace, { nonce: FIRST_TASK }), reason: OUT_OF_FILES, mentions: SECOND_TASK_PATHS,
  });
};

const checkLateWrite = async (workspace) => {
  await returnFirstTask(workspace);
  writeFixtureText(workspace.root, { relativePath: LATE_PATH, text: SECOND_CHANGE });
  await assertRefusalWithoutWrite(workspace, {
    attempt: () => foldDispatch(workspace, FIRST_TASK), reason: OUT_OF_FILES, mentions: [LATE_PATH],
  });
};

const checkUntasked = async (workspace) => {
  const { opened } = await openUntaskedCheckpoint(workspace);
  writeFixtureText(workspace.root, { relativePath: UNTASKED_STRAY, text: FIRST_CHANGE });
  const returned = assertSuccess(await returnDispatch(workspace, { nonce: UNTASKED_THREAD }));
  const folded = assertSuccess(await foldDispatch(workspace, UNTASKED_THREAD));
  for (const outcome of [opened, returned, folded]) assert.doesNotMatch(outcome.stderr, OUT_OF_FILES);
};

const cases = freezeFixture([
  ['refuses return naming every unclaimed path and no claimed path without writing', checkNamesOnlyUnclaimedPaths],
  ['allows an open sibling on the same base to write between return and fold', checkOpenSibling],
  ['allows a folded sibling claim on the same base while its bytes remain', checkFoldedSibling],
  ...SIBLING_REFUSALS.map(({ name, kind }) => [name, (workspace) => checkSiblingRefusal(workspace, kind)]),
  ['refuses fold naming an unclaimed write after return without writing', checkLateWrite],
  ['keeps untasked checkpoint return and fold free of out-of-files refusals', checkUntasked],
]);

describe('out-of-files at return and fold — spec:task-thread/S7', () => {
  it('checks scope on a copy of the registered wave', async (context) => {
    const { template, checkCopy } = await makeCheckpointFixture(context, COMMITTED_TASK_SHAPE);
    await registerWave(template);
    for (const [name, check] of cases) await checkCopy(name, check);
  });

  it('carries the task clause in DISPATCH_CONTRACT and the full contract in the mode doc', () => {
    const mode = readFileSync(new URL(MODE_DOCUMENT, import.meta.url), TEXT_ENCODING);
    assert.ok(DISPATCH_CONTRACT.includes(TASK_CLAUSE));
    assert.ok(mode.includes(DISPATCH_CONTRACT));
  });
});
