import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { symlinkSync } from 'node:fs';
import { basename, join } from 'node:path';
import { execPath } from 'node:process';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { writeFixtureJson, writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { GIT_ADD_ARGUMENTS, GIT_DIRECTORY, makeEnvironment, runGit } from '../../../scripts/testing/repository-builders/index.mjs';
import { NODE_COMMAND } from '../../../codex-cli-bridge/bin/codex-wrapper-vocabulary.test.mjs';
import { main as runCommitGuard } from '../commit-guard.mjs';
import { FINAL_CORE_CHECKS, GATES_REL } from '../gates-declaration.mjs';
import { CONFIG_REL } from '../orchestration-config.mjs';
import { main as runReviewState } from '../review-state.mjs';
import { FIRST_SOURCE_PATHS, makePlanPath } from './dispatch-files.test.mjs';
import {
  EMPTY_LIST, FIRST_SOURCE, FIRST_SOURCE_CHANGE, FIRST_TASK, SECOND_SESSION, SECOND_SOURCE, SECOND_SOURCE_CHANGE,
  SECOND_SOURCE_REVISION, SECOND_TASK, assertSuccess, freezeFixture, loadDispatchWorkspace, PATH_SEPARATOR,
  prependSearchPath,
} from './harness.test.mjs';
import { DEGRADE_KIND, FOLD_KIND, RETURN_KIND } from './ledger-records.test.mjs';
import { snapshotTree } from './repository-tree.test.mjs';
import {
  foldDispatch, openTaskPair, returnDispatch, foldTaskPair, prepareTaskWorkspace,
} from './verb-drivers.test.mjs';

const wavePlan = makePlanPath('fixture-wave');
const WAVE_PLAN_TEXT = '# Plan: fixture wave\n';
const ORCHESTRATION = Object.freeze({ 'plan-execution': Object.freeze({ execute: 'delegated', review: 'solo' }) });
const CHECK_FLAG = '--check';
const finalChecks = freezeFixture(FINAL_CORE_CHECKS.map(({ name, canonical }) => (
  { name, canonical, relativePath: GIT_DIRECTORY + PATH_SEPARATOR + basename(canonical) })));
const gateDeclaration = freezeFixture({
  gates: finalChecks.map(({ name, relativePath }) => ({ id: name, title: name, cmd: `${NODE_COMMAND} ${relativePath} ${CHECK_FLAG}` })),
});
// A child process: run-gates.mjs resolves its Git directory through its own process environment.
const gatesEntryPath = fileURLToPath(new URL('../run-gates.mjs', import.meta.url));
const FINAL_FLAG = '--final';
const CHECK_ARGUMENTS = Object.freeze([CHECK_FLAG]);
const JSON_ARGUMENTS = Object.freeze(['--json']);
const PLAN_COUNT = 1;
const CHAIN_COUNT = 2;
const CHAIN_SUMMARY = `held sessions: ${CHAIN_COUNT} chain(s)`;
const TASK_NONCES = Object.freeze([FIRST_TASK, SECOND_TASK]);

const prepareWaveWorkspace = async (context) => {
  const workspace = await prepareTaskWorkspace(context, { plan: wavePlan });
  writeFixtureJson(workspace.root, { relativePath: CONFIG_REL, document: ORCHESTRATION });
  writeFixtureText(workspace.root, { relativePath: wavePlan, text: WAVE_PLAN_TEXT });
  await openTaskPair(workspace, snapshotTree(workspace));
  writeFixtureText(workspace.root, { relativePath: FIRST_SOURCE, text: FIRST_SOURCE_CHANGE });
  writeFixtureText(workspace.root, { relativePath: SECOND_SOURCE, text: SECOND_SOURCE_CHANGE });
  return workspace;
};

const assertFoldedTasks = async (workspace) => {
  const { findLedgerRecord } = await loadDispatchWorkspace();
  for (const nonce of TASK_NONCES) assert.ok(findLedgerRecord(workspace, { kind: FOLD_KIND, nonce }), nonce);
};

const makeReviewContext = (workspace) => ({ cwd: workspace.root, env: workspace.environment });

const assertReviewReportsBothChains = (workspace) => {
  const reviewContext = makeReviewContext(workspace);
  const state = JSON.parse(assertSuccess(runReviewState(JSON_ARGUMENTS, reviewContext)).stdout);
  assert.equal(state.plans.length, PLAN_COUNT);
  assert.ok(state.heldSession);
  assert.equal(state.heldSession.chains.length, CHAIN_COUNT);
  assert.equal(state.heldSession.substitution, null);
  assert.ok(assertSuccess(runReviewState(EMPTY_LIST, reviewContext)).stdout.includes(CHAIN_SUMMARY));
};

const recordFinalRun = ({ root, gitDirectory, environment }) => {
  writeFixtureJson(root, { relativePath: GATES_REL, document: gateDeclaration });
  for (const { canonical, relativePath } of finalChecks) symlinkSync(canonical, join(root, relativePath));
  symlinkSync(execPath, join(gitDirectory, NODE_COMMAND));
  runGit(root, GIT_ADD_ARGUMENTS);
  const outcome = spawnSync(execPath, [gatesEntryPath, FINAL_FLAG], {
    cwd: root, encoding: TEXT_ENCODING, env: prependSearchPath(environment, GIT_DIRECTORY),
  });
  assert.ifError(outcome.error);
  assert.equal(outcome.status, SUCCESS_EXIT, outcome.stdout + outcome.stderr);
};

describe('a task wave on one checkpoint — spec:task-thread/S8', () => {
  it('two file-disjoint task threads on one checkpoint fold on two sessions with no degrade', async (context) => {
    const workspace = await prepareWaveWorkspace(context);
    const { readLedgerRecords } = await loadDispatchWorkspace();
    await foldTaskPair(workspace, SECOND_SOURCE_REVISION);

    await assertFoldedTasks(workspace);
    assert.equal(readLedgerRecords(workspace).some((record) => record.kind === DEGRADE_KIND), false);
    assertReviewReportsBothChains(workspace);
    const environment = makeEnvironment(workspace.root);
    recordFinalRun({ ...workspace, environment });
    assertSuccess(runCommitGuard(CHECK_ARGUMENTS, { cwd: workspace.root, env: environment }));
  });

  it('each return counts only its own Files', async (context) => {
    const workspace = await prepareWaveWorkspace(context);
    const { findLedgerRecord } = await loadDispatchWorkspace();
    assertSuccess(await returnDispatch(workspace, { nonce: FIRST_TASK }));
    const returned = findLedgerRecord(workspace, { kind: RETURN_KIND, nonce: FIRST_TASK });
    assert.deepEqual(returned.metric.components.map((component) => component.path), FIRST_SOURCE_PATHS);
  });

  it('the folds may cross the returns', async (context) => {
    const workspace = await prepareWaveWorkspace(context);
    assertSuccess(await returnDispatch(workspace, { nonce: SECOND_TASK, sessionId: SECOND_SESSION }));
    assertSuccess(await returnDispatch(workspace, { nonce: FIRST_TASK }));
    assertSuccess(await foldDispatch(workspace, SECOND_TASK));
    assertSuccess(await foldDispatch(workspace, FIRST_TASK));
    await assertFoldedTasks(workspace);
    assertSuccess(runReviewState(CHECK_ARGUMENTS, makeReviewContext(workspace)));
  });
});
