import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { after, describe, it } from 'node:test';

import { STATE_PATH, SUPPRESSIONS_PATH, breakRecord, placeBunLockfile, composeExpectedCommandLine, createProjectCopies,
  deploy, snapshotTree, createModuleTest, write, DEFAULT_SOURCE, LINKED, NONE, NOT_ADOPTED, UTF8,
  keptSuppressions, prunedSuppressions, EMPTY_RECORD, STOPPED_STATE, assertTreeUnchanged, breakManifest, placeRecord,
  refuseSuppressions, removeDeployment, removeManifest, doNothing, PRUNE_FLAG, LINE_SEPARATOR, SUCCESS_EXIT, STOP_EXIT, ESLINT_VIOLATIONS_EXIT,
  ABSENT_MANIFEST_LABEL, accessErrorPattern, BUN_PATTERN, FAILED_SUPPRESSIONS_ENTRY_LABEL, KILL_SIGNAL, MAIN_WORK_TREE_PATTERN, UPGRADE_PATTERN, VARIANTS, deployedFileNamePattern, killOrSignalPattern, lostVariantPattern, manifestNamePattern, REGEXP_IGNORE_CASE,
  recordNamePattern, suppressionsNamePattern
} from './project-harness.test.mjs';
import {
  createEslintSpawn, selectEslintModes, createSignalledSpawn, createSpawnAnswer, writeSuppressions,
  createPartialFailure, GATE_MODE, PRUNE_MODE,
} from './spawn-harness.test.mjs';
import { createGitEnvironment, readNoWorkTree, refuseCheckIgnore, CHECK_IGNORE_FAILURE, createLinkedTree, selectMainDirectory } from './git-harness.test.mjs';

const testPrune = createModuleTest(() => import('./prune.mjs'));
const PRUNED_OUTCOME = 'pruned';
const STOP_LINE_COUNT = 2;
const WORK_TREE_QUERIED = 'work tree queried';
const WORK_TREE_STOP = 'work tree query refused EIO';
const removeRecord = (root) => rmSync(join(root, STATE_PATH));
const removeSuppressions = (root) => rmSync(join(root, SUPPRESSIONS_PATH));
const runPrune = (applyPrune, { root, seams = {}, answers = {} }) => {
  const { calls, spawnSync } = createEslintSpawn({ [PRUNE_MODE]: writeSuppressions(prunedSuppressions), ...answers });
  const answer = applyPrune({ root, seams: { spawnSync, env: createGitEnvironment(root), readWorkTree: readNoWorkTree, ...seams } });
  return { answer, calls, modes: selectEslintModes(calls), text: answer.lines.join(LINE_SEPARATOR) };
};
const assertPruned = ({ root, answer, modes }) => {
  assert.equal(answer.outcome, PRUNED_OUTCOME);
  assert.equal(answer.code, SUCCESS_EXIT);
  assert.deepEqual(modes, [PRUNE_MODE, GATE_MODE]);
  assert.deepEqual(JSON.parse(readFileSync(join(root, SUPPRESSIONS_PATH), UTF8)), prunedSuppressions);
  assert.equal(readFileSync(join(root, STATE_PATH), UTF8), JSON.stringify(EMPTY_RECORD));
};

describe('spec:kit-lint-adopt/S15 prune outcomes, ordered stops and its linked work tree boundary', () => {
  const createProject = createProjectCopies({ after }, (root) => {
    deploy(root);
    placeRecord(root);
    write(root, { path: SUPPRESSIONS_PATH, body: keptSuppressions });
  });

  for (const [label, prepare, prepareSeams = () => ({})] of [
    ['a green gate', doNothing],
    ['a hidden linked work tree', doNothing, (root) => ({ readWorkTree: () => createLinkedTree(selectMainDirectory(root)), querySuppressionsIgnored: () => true })],
    [ABSENT_MANIFEST_LABEL, removeManifest],
  ]) {
    it(`runs prune and gate over ${label}`, testPrune(({ applyPrune }, context) => {
      const root = createProject(context);
      prepare(root);
      const seams = prepareSeams(root);
      assertPruned({ root, ...runPrune(applyPrune, { root, seams }) });
    }));
  }

  {
    const status = ESLINT_VIOLATIONS_EXIT;
    it(`answers stopped with the red gate at exit ${status} and keeps the pruned file`, testPrune(({ applyPrune }, context) => {
      const root = createProject(context);
      const gateFailureOutput = `${DEFAULT_SOURCE}: red gate at exit ${status}`;
      const { answer, modes, text } = runPrune(applyPrune, { root, answers: { [GATE_MODE]: () => createSpawnAnswer({ status, stdout: gateFailureOutput, stderr: gateFailureOutput }) } });
      assert.equal(answer.outcome, STOPPED_STATE);
      assert.equal(answer.code, STOP_EXIT);
      assert.ok(text.includes(gateFailureOutput), text);
      assert.deepEqual(modes, [PRUNE_MODE, GATE_MODE]);
      assert.deepEqual(JSON.parse(readFileSync(join(root, SUPPRESSIONS_PATH), UTF8)), prunedSuppressions);
    }));
  }

  it('answers stopped when the prune run fails on signal, running no gate', testPrune(({ applyPrune }, context) => {
    const root = createProject(context);
    const prune = createPartialFailure(createSignalledSpawn(KILL_SIGNAL));
    const { answer, modes, text } = runPrune(applyPrune, { root, answers: { [PRUNE_MODE]: prune } });
    assert.equal(answer.outcome, STOPPED_STATE);
    assert.equal(answer.code, STOP_EXIT);
    assert.match(text, new RegExp(`prune.*(?:${killOrSignalPattern.source})`, REGEXP_IGNORE_CASE));
    assert.deepEqual(modes, [PRUNE_MODE]);
  }));

  it('answers not adopted over no record, running nothing', testPrune(({ applyPrune }, context) => {
    const root = createProject(context);
    removeRecord(root);
    const before = snapshotTree(root);
    const { answer, calls } = runPrune(applyPrune, { root, seams: { readWorkTree: () => assert.fail(WORK_TREE_QUERIED) } });
    assert.equal(answer.outcome, NOT_ADOPTED);
    assert.equal(answer.code, SUCCESS_EXIT);
    assert.deepEqual(calls, []);
    assertTreeUnchanged(root, before);
  }));

  const stopCases = [
    ['a stopped record', (root) => { breakRecord(root); removeSuppressions(root); }, NONE, [recordNamePattern]],
    [VARIANTS.lost, removeSuppressions, STOPPED_STATE, [lostVariantPattern]],
    [FAILED_SUPPRESSIONS_ENTRY_LABEL, doNothing, STOPPED_STATE, [suppressionsNamePattern, accessErrorPattern], (root) => ({ lstat: refuseSuppressions(root) })],
    ['a failed work-tree query', breakManifest, STOPPED_STATE, [new RegExp(WORK_TREE_STOP)]],
    ['a visible linked work tree', breakManifest, LINKED, [MAIN_WORK_TREE_PATTERN, /land/i], () => ({ querySuppressionsIgnored: () => false }), true],
    ['a failed exclusion query', breakManifest, LINKED, [new RegExp(`check-ignore.*${CHECK_IGNORE_FAILURE}`)], () => ({ querySuppressionsIgnored: refuseCheckIgnore })],
    ['a stopped manifest', (root) => { breakManifest(root); placeBunLockfile(root); }, NONE, [manifestNamePattern]],
    ['a stopped layout', (root) => { placeBunLockfile(root); removeDeployment(root); }, NONE, [BUN_PATTERN]],
    ['lint files not placed', removeDeployment, NONE, [deployedFileNamePattern, UPGRADE_PATTERN]],
  ];
  for (const [label, prepare, treeState, patterns, prepareSeams = () => ({}), namesMain = false] of stopCases) {
    it(`stops on ${label} before any run or write`, testPrune(({ applyPrune }, context) => {
      const root = createProject(context);
      prepare(root);
      const main = selectMainDirectory(root);
      const tree = { [NONE]: { state: NONE }, [STOPPED_STATE]: { state: STOPPED_STATE, stop: WORK_TREE_STOP }, [LINKED]: createLinkedTree(main) }[treeState];
      const readWorkTree = () => tree;
      const before = snapshotTree(root);
      const { answer, calls, text } = runPrune(applyPrune, { root, seams: { readWorkTree, ...prepareSeams(root) } });
      assert.equal(answer.outcome, STOPPED_STATE);
      assert.equal(answer.code, STOP_EXIT);
      assert.equal(answer.lines.length, STOP_LINE_COUNT, text);
      for (const pattern of patterns) assert.match(text, pattern);
      if (namesMain) assert.ok(text.includes(composeExpectedCommandLine([PRUNE_FLAG], main)), text);
      assert.deepEqual(calls, []);
      assertTreeUnchanged(root, before);
    }));
  }
});
