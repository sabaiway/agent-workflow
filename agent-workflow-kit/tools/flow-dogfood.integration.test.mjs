import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { makeFixtureRepo as makeFixtureRepository } from '../../scripts/testing/fixture-repo.mjs';
import { skipWithoutGit } from '../../scripts/testing/hostile-git/index.mjs';
import { SUCCESS_EXIT, TEXT_ENCODING } from '../../scripts/testing/process-text/index.mjs';
import {
  copyRepositoryTemplate, makeTemporaryDirectory, GIT_ADD_ARGUMENTS, GIT_ADD_COMMAND, GIT_COMMAND, GIT_COMMIT_ARGUMENTS, GIT_DIRECTORY,
  GIT_LIST_FILES_COMMAND, GIT_WORKING_DIRECTORY_OPTION, QUIET_INIT_ARGUMENTS,
} from '../../scripts/testing/repository-builders/index.mjs';
import { writeFixtureJson, writeFixtureText } from '../references/scripts/test-support/index.mjs';
import { computeTreeFingerprint, readEvidence, EVIDENCE_BASENAME, EVIDENCE_SCHEMA_VERSION, RECEIPTS_BASENAME } from './core-evidence.mjs';
import { hashBytes, AGY_BACKEND as AGY, BACKEND as CODEX, EMPTY_LIST, REFUSAL_EXIT } from './dispatch.test/harness.test.mjs';
import { computeFlowDecision } from './flow-check.mjs';
import { canonicalFlowDigest, CHAIN_KIND, FLOW_SCHEMA_VERSION } from './flow-record.mjs';
import { appendFlowRecord, mintBookkeepingDelta } from './flow-store.mjs';
import {
  appendEvidence, appendReceipt, composeEnvironment, readFlowRecords, readLastRound, runInEnvironment, writeManifest, WRAPPER_MANIFEST_SCHEMA,
} from './flow-writer.test/harness.test.mjs';
import { GIT_MAX_BUFFER as GIT_MAXIMUM_BUFFER } from './git-env.mjs';

const SUITE_NAME = 'flow dogfood: the real command lines over a tracked docs/ai, in hermetic repositories';
const RUN_TITLE = 'each case takes its own copy of one built repository';
const PIPELINE_CASE = 'drives arming, adoption, attempts, rounds, the bookkeeping move, the terminals, --final and commit-guard, then refuses a later append';
const DEADLOCK_CASE = 'a caused red at the current tree reaches a green final in one run, and commit-guard then passes (#65)';
const INTERRUPTED_CASE = 'after an interrupted final the gate lane passes while the guard consumer and the real guard both refuse (D4)';

const locateTool = (name) => fileURLToPath(new URL(name, import.meta.url));
const setFlowTool = locateTool('set-flow.mjs');
const flowWriterTool = locateTool('flow-writer.mjs');
const runGatesTool = locateTool('run-gates.mjs');
const commitGuardTool = locateTool('commit-guard.mjs');
const flowCheckTool = locateTool('flow-check.mjs');
const reviewStateTool = locateTool('review-state.mjs');
const coverageCheckTool = locateTool('coverage-check.mjs');

const PLAN_ID = 'dogfood-e2e-plan';
const PLAN_FILE = 'docs/plans/dogfood-plan.md';
const GATES_FILE = 'docs/ai/gates.json';
const CONFIGURATION_FILE = 'docs/ai/orchestration.json';
const DEBT_FILE = 'docs/debt.md';
const WORK_FILE = 'app.txt';
const FIRST_WORK = 'ok work\n';
const BROKEN_WORK = 'red-state\n';
const FIXED_WORK = 'ok fixed\n';
const DEBT_NOTE = '- queued: dogfood residual note\n';
const COUNCIL = Object.freeze([CODEX, AGY]);
const MAIN_OWNER = 'main';
const STEP = '4.1';
const FIRST_ROUND = 1;
const SECOND_ROUND = 2;
const PRESET = 'council';
const ADOPTION = 'adoption';
const ROUND = 'round';
const FINAL_KIND = 'final';
const FINAL_START_KIND = 'final-start';
const ATTEMPT_KIND = 'subset-attempt';
const GREEN = 'green';
const RED = 'red';

const CHECK_FLAG = '--check';
const FINAL_FLAG = '--final';
const PRE_REVIEW_FLAG = '--pre-review';
const PREVIEW_ARGUMENTS = Object.freeze(['--preset', PRESET]);
const ARM_ARGUMENTS = Object.freeze([...PREVIEW_ARGUMENTS, '--write']);
const WRITE_PLAN_ID_ARGUMENTS = Object.freeze(['write-plan-id', PLAN_FILE, '--plan-id', PLAN_ID]);
const ADOPTION_ARGUMENTS = Object.freeze([ADOPTION, PLAN_FILE]);
const LABELLED_ADOPTION_ARGUMENTS = Object.freeze([...ADOPTION_ARGUMENTS, '--label', 'Dogfood plan']);
const CAUSE_FLAG = '--cause';
const REFRESH_ARGUMENTS = Object.freeze(['refresh', PLAN_ID, CAUSE_FLAG, 'bookkeeping delta re-attestation', '--refreshed-record']);
const OPEN_ROUND_ARGUMENTS = Object.freeze(['round-open', PLAN_ID, '--backend', CODEX, '--backend', AGY]);
const OPEN_STEP_ARGUMENTS = Object.freeze([...OPEN_ROUND_ARGUMENTS, '--step', STEP]);
const LAND_ROUND_ARGUMENTS = Object.freeze(['round-land', PLAN_ID]);
const FREEZE_ARGUMENTS = Object.freeze(['freeze', PLAN_ID]);
const CONVERGED_ARGUMENTS = Object.freeze(['converged', PLAN_ID]);
const COMPLETE_ARGUMENTS = Object.freeze(['complete', PLAN_ID]);
const RERUN_COMMAND = Object.freeze(['rerun-cause', '--attempt']);
const RERUN_CAUSE = Object.freeze([CAUSE_FLAG, 'the failing gate is fixed; the retry runs on the fixed tree']);
const composeRerunCause = (attempt) => [...RERUN_COMMAND, attempt, ...RERUN_CAUSE];

const MECHANICAL_GATES = Object.freeze([
  Object.freeze({ id: 'app-ok', title: 'app.txt carries ok', cmd: 'grep -q ok app.txt' }),
  Object.freeze({ id: 'noop', title: 'trivially green', cmd: 'true' }),
]);
const composeCheckGate = (id, tool) => ({ id, title: `canonical ${id}`, cmd: `node "${tool}" ${CHECK_FLAG}` });
const gates = [
  ...MECHANICAL_GATES,
  composeCheckGate('review-state', reviewStateTool),
  composeCheckGate('flow-check', flowCheckTool),
  composeCheckGate('coverage-check', coverageCheckTool),
];
const MECHANICAL_GATE_IDS = Object.freeze(['app-ok', 'noop']);
const DECLARED_GATE_IDS = Object.freeze([...MECHANICAL_GATE_IDS, 'review-state', 'flow-check', 'coverage-check']);
const GATE_HEADER = /^── (\S+) — /gmu;
const readExecutedGateIds = (output) => [...output.matchAll(GATE_HEADER)].map(([, id]) => id);

const GIT_OPTIONS = Object.freeze({ encoding: TEXT_ENCODING, stdio: 'pipe' });
const runGitCommand = (environment, argumentsList) => execFileSync(GIT_COMMAND, argumentsList, { ...GIT_OPTIONS, env: environment });
const runGit = ({ root, environment }, argumentsList) => runGitCommand(environment, [GIT_WORKING_DIRECTORY_OPTION, root, ...argumentsList]);
const commitAll = (fixture) => {
  runGit(fixture, GIT_ADD_ARGUMENTS);
  runGit(fixture, GIT_COMMIT_ARGUMENTS);
};
const stageWork = (fixture, text) => {
  writeFileSync(join(fixture.root, WORK_FILE), text);
  runGit(fixture, GIT_ADD_ARGUMENTS);
};

const runTool = ({ root, environment }, { tool, argumentsList }) => {
  const { status: code, stdout, stderr } = spawnSync(process.execPath, [tool, ...argumentsList], {
    cwd: root, env: environment, encoding: TEXT_ENCODING, maxBuffer: GIT_MAXIMUM_BUFFER,
  });
  return { code, stdout, stderr };
};
const expectExit = (fixture, { tool, argumentsList, code }) => {
  const outcome = runTool(fixture, { tool, argumentsList });
  assert.equal(outcome.code, code, `${tool} ${argumentsList}: ${outcome.stdout}${outcome.stderr}`);
  return outcome;
};
const expectAccepted = (fixture, { tool, argumentsList }) => expectExit(fixture, { tool, argumentsList, code: SUCCESS_EXIT });
const runWriter = (fixture, argumentsList) => expectAccepted(fixture, { tool: flowWriterTool, argumentsList });
const checkGuardPasses = (fixture) => {
  const { stdout } = expectAccepted(fixture, { tool: commitGuardTool, argumentsList: [CHECK_FLAG] });
  assert.match(stdout, /commit-guard: PASS/u);
  return stdout;
};
const checkGuardRefuses = (fixture) => expectExit(fixture, { tool: commitGuardTool, argumentsList: [CHECK_FLAG], code: REFUSAL_EXIT }).stdout;

const computeFingerprint = ({ root, environment }) => runInEnvironment(environment, () => computeTreeFingerprint(root));
const readFinals = ({ root }) => readEvidence(join(root, GIT_DIRECTORY, EVIDENCE_BASENAME)).records.filter(({ kind }) => kind === FINAL_KIND);
const readAttempts = ({ root }) => readFlowRecords(root).filter(({ kind }) => kind === ATTEMPT_KIND);
const measureReceipts = ({ root }) => statSync(join(root, GIT_DIRECTORY, RECEIPTS_BASENAME)).size;
const findBackend = (entries, name) => entries.find(({ backend }) => backend === name);

const HOSTILE_DIRECTORY = 'xdg-hostile';
const BASE_DIRECTORY = 'base';
const ARMED_DIRECTORY = 'armed';
const HOSTILE_FILES = Object.freeze([
  Object.freeze({ relativePath: 'git/ignore', text: 'docs/\napp.txt\n' }),
  Object.freeze({ relativePath: 'git/attributes', text: '*.md -text\n' }),
]);
const CONFIGURATION = Object.freeze({ 'plan-execution': Object.freeze({ review: PRESET }) });
const FIXTURE_TEXTS = Object.freeze([
  Object.freeze({ relativePath: DEBT_FILE, text: '# Debt queue\n' }),
  Object.freeze({ relativePath: 'docs/convergence.md', text: '# Convergence\n' }),
  Object.freeze({ relativePath: PLAN_FILE, text: '# Dogfood plan\n\nStep 4.1 exercises the armed flow end to end.\n' }),
  Object.freeze({ relativePath: WORK_FILE, text: 'ok\n' }),
]);
const LIST_TRACKED_ARGUMENTS = Object.freeze([GIT_LIST_FILES_COMMAND, '--error-unmatch', GATES_FILE, CONFIGURATION_FILE]);

const buildBaseTemplate = (home) => {
  const hostileDirectory = join(home, HOSTILE_DIRECTORY);
  for (const file of HOSTILE_FILES) writeFixtureText(hostileDirectory, file);
  const environment = composeEnvironment({ home, inherited: { XDG_CONFIG_HOME: hostileDirectory } });
  const fixture = { root: join(home, BASE_DIRECTORY), environment };
  makeFixtureRepository((argumentsList) => runGitCommand(environment, argumentsList), fixture.root, QUIET_INIT_ARGUMENTS);
  writeFixtureJson(fixture.root, { relativePath: GATES_FILE, document: { gates } });
  writeFixtureJson(fixture.root, { relativePath: CONFIGURATION_FILE, document: CONFIGURATION });
  for (const file of FIXTURE_TEXTS) writeFixtureText(fixture.root, file);
  commitAll(fixture);
  // The inherited git/ignore names docs/, so a leak of it leaves these two files untracked.
  runGit(fixture, LIST_TRACKED_ARGUMENTS);
  return fixture;
};
const copyFixture = ({ root, environment }, directory) => ({
  root: copyRepositoryTemplate({ template: root, directory, runner: (argumentsList) => runGitCommand(environment, argumentsList) }),
  environment,
});
const buildArmedTemplate = (base, directory) => {
  const fixture = copyFixture(base, directory);
  expectAccepted(fixture, { tool: setFlowTool, argumentsList: ARM_ARGUMENTS });
  runWriter(fixture, WRITE_PLAN_ID_ARGUMENTS);
  commitAll(fixture);
  runWriter(fixture, ADOPTION_ARGUMENTS);
  return fixture;
};

const LANDED_BACKEND = /landed backend=(\S+)/gu;
const landCurrentRound = (fixture) => {
  const { root } = fixture;
  const round = readLastRound(root);
  const arrivals = round.dispatches.filter(({ receiptDigest }) => receiptDigest === null).map((dispatch) => {
    const delivery = { ...round, ...dispatch };
    return { backend: dispatch.backend, receipt: appendReceipt(root, delivery), manifestBytes: writeManifest(root, delivery) };
  });
  const recordsBefore = readFlowRecords(root);
  const { stdout } = runWriter(fixture, LAND_ROUND_ARGUMENTS);
  const recordsAfter = readFlowRecords(root);
  const revision = recordsAfter.at(-1);
  assert.deepEqual(recordsAfter.slice(0, -1), recordsBefore);
  assert.deepEqual({ ...revision, dispatches: round.dispatches, timestamp: round.timestamp }, round);
  assert.deepEqual([...stdout.matchAll(LANDED_BACKEND)].map(([, backend]) => backend), arrivals.map(({ backend }) => backend));
  return arrivals;
};
const closeStep = (fixture) => {
  runWriter(fixture, FREEZE_ARGUMENTS);
  runWriter(fixture, CONVERGED_ARGUMENTS);
};

const readConfiguration = ({ root }) => JSON.parse(readFileSync(join(root, CONFIGURATION_FILE), TEXT_ENCODING));
const checkArming = (fixture) => {
  const { stdout: preview } = expectAccepted(fixture, { tool: setFlowTool, argumentsList: PREVIEW_ARGUMENTS });
  assert.match(preview, /set-flow — preview \(nothing written\)/u);
  assert.match(preview, /arming floors: PASS/u);
  assert.deepEqual(readConfiguration(fixture), CONFIGURATION);
  const { stdout: report } = expectAccepted(fixture, { tool: setFlowTool, argumentsList: ARM_ARGUMENTS });
  assert.match(report, /wrote docs\/ai\/orchestration\.json/u);
  assert.equal(readConfiguration(fixture).flow.debtQueue, DEBT_FILE);
};

const checkAdoption = (fixture) => {
  runWriter(fixture, WRITE_PLAN_ID_ARGUMENTS);
  assert.match(readFileSync(join(fixture.root, PLAN_FILE), TEXT_ENCODING), /^---\nplanId: dogfood-e2e-plan\n/u);
  commitAll(fixture);
  runWriter(fixture, LABELLED_ADOPTION_ARGUMENTS);
  const { owner, planId } = readFlowRecords(fixture.root).find(({ purpose }) => purpose === ADOPTION);
  assert.deepEqual({ owner, planId }, { owner: MAIN_OWNER, planId: PLAN_ID });
};

const checkAdoptionAttempt = (fixture) => {
  const { stdout } = expectAccepted(fixture, { tool: runGatesTool, argumentsList: [PRE_REVIEW_FLAG] });
  assert.match(stdout, /pre-review subset attempt #1 recorded \(green\)/u);
  assert.deepEqual(readExecutedGateIds(stdout), MECHANICAL_GATE_IDS);
  const [attempt] = readAttempts(fixture);
  assert.equal(attempt.stepId, null);
  return attempt;
};

const openFirstRound = (fixture) => {
  stageWork(fixture, FIRST_WORK);
  const { stdout } = runWriter(fixture, OPEN_STEP_ARGUMENTS);
  assert.match(stdout, /dispatch backend=codex nonce=[0-9a-f]{32} watermark=0/u);
  assert.match(stdout, /AW_REVIEW_NONCE/u);
  const { round, fingerprint, dispatches } = readLastRound(fixture.root);
  assert.deepEqual({ round, fingerprint }, { round: FIRST_ROUND, fingerprint: computeFingerprint(fixture) });
  assert.deepEqual(dispatches.map(({ receiptWatermark }) => receiptWatermark), [0, 0]);
  assert.equal(new Set(dispatches.map(({ dispatchNonce }) => dispatchNonce)).size, COUNCIL.length);
  return { fingerprint, nonces: dispatches.map(({ dispatchNonce }) => dispatchNonce) };
};

const checkFirstLanding = (fixture) => {
  const arrivals = landCurrentRound(fixture);
  const { dispatches } = readLastRound(fixture.root);
  assert.equal(dispatches.filter(({ receiptDigest }) => receiptDigest !== null).length, COUNCIL.length);
  assert.equal(findBackend(dispatches, CODEX).findingManifestDigest, hashBytes(findBackend(arrivals, CODEX).manifestBytes));
};

const checkRetry = (fixture, adoptionAttempt) => {
  stageWork(fixture, BROKEN_WORK);
  const { stdout: brokenReport } = expectExit(fixture, { tool: runGatesTool, argumentsList: [PRE_REVIEW_FLAG], code: REFUSAL_EXIT });
  assert.match(brokenReport, /attempt #1 recorded \(red\)/u);
  const brokenAttempt = readAttempts(fixture).at(-1);
  assert.equal(brokenAttempt.stepId, STEP);
  assert.notEqual(brokenAttempt.foldBatch, adoptionAttempt.foldBatch);
  stageWork(fixture, FIXED_WORK);
  const { stdout: fixedReport } = expectAccepted(fixture, { tool: runGatesTool, argumentsList: [PRE_REVIEW_FLAG] });
  assert.match(fixedReport, /attempt #2 recorded \(green\)/u);
  assert.equal(readAttempts(fixture).at(-1).foldBatch, brokenAttempt.foldBatch);
};

const openSecondRound = (fixture, firstRound) => {
  const watermark = measureReceipts(fixture);
  runWriter(fixture, OPEN_ROUND_ARGUMENTS);
  const secondRound = readLastRound(fixture.root);
  const { round, opensFrom, dispatches } = secondRound;
  assert.deepEqual({ round, opensFrom }, { round: SECOND_ROUND, opensFrom: null });
  assert.notEqual(secondRound.fingerprint, firstRound.fingerprint);
  assert.deepEqual(dispatches.map(({ backend, receiptDigest, receiptWatermark }) => ({ backend, receiptDigest, receiptWatermark })),
    COUNCIL.map((backend) => ({ backend, receiptDigest: null, receiptWatermark: watermark })));
  assert.deepEqual(dispatches.filter(({ dispatchNonce }) => firstRound.nonces.includes(dispatchNonce)), EMPTY_LIST);
  assert.equal(measureReceipts(fixture), watermark);
  return secondRound;
};

const DECOY_NONCE = 'decoy-nonce-never-dispatched';
// Both manifests are present, so a landing that ignores the nonce would have everything it needs to bind the decoy.
const checkDecoyReceipt = (fixture, secondRound) => {
  const decoy = { ...secondRound, backend: CODEX, dispatchNonce: DECOY_NONCE };
  appendReceipt(fixture.root, decoy);
  writeManifest(fixture.root, decoy);
  writeManifest(fixture.root, { ...secondRound, ...findBackend(secondRound.dispatches, CODEX) });
  const recordsBefore = readFlowRecords(fixture.root);
  const { stderr } = expectExit(fixture, { tool: flowWriterTool, argumentsList: LAND_ROUND_ARGUMENTS, code: REFUSAL_EXIT });
  assert.match(stderr, /nothing to land — no pending dispatch has an arrived receipt \(2 still pending\)/u);
  assert.deepEqual(readFlowRecords(fixture.root), recordsBefore);
};
const checkSecondLanding = (fixture) => {
  const { receipt } = findBackend(landCurrentRound(fixture), CODEX);
  assert.equal(findBackend(readLastRound(fixture.root).dispatches, CODEX).receiptDigest, canonicalFlowDigest(receipt));
};

const checkBookkeepingMove = (fixture, { fingerprint: fingerprintBefore, timestamp }) => {
  const { root, environment } = fixture;
  const debtFile = join(root, DEBT_FILE);
  const preContent = readFileSync(debtFile, TEXT_ENCODING);
  writeFileSync(debtFile, preContent + DEBT_NOTE);
  const { digest, record } = runInEnvironment(environment, () =>
    mintBookkeepingDelta({ cwd: root, path: DEBT_FILE, fingerprintBefore, preContent, timestamp }));
  assert.equal(record.fingerprintBefore, fingerprintBefore);
  assert.notEqual(record.fingerprintAfter, fingerprintBefore);
  runWriter(fixture, [...REFRESH_ARGUMENTS, digest]);
  // The delta reaches the unstaged tree; staging the same bytes must leave the fingerprint where the delta ends.
  runGit(fixture, [GIT_ADD_COMMAND, DEBT_FILE]);
  assert.equal(computeFingerprint(fixture), record.fingerprintAfter);
  return record.fingerprintAfter;
};

const checkFinalRun = (fixture, fingerprint) => {
  closeStep(fixture);
  const { stdout } = expectAccepted(fixture, { tool: runGatesTool, argumentsList: [FINAL_FLAG] });
  assert.match(stdout, /final receipt recorded \(green\)/u);
  const { status, fingerprintBefore, fingerprintAfter, declared, results: outcomes, evidenceHashes } = readFinals(fixture).at(-1);
  assert.deepEqual({ status, fingerprintBefore, fingerprintAfter }, { status: GREEN, fingerprintBefore: fingerprint, fingerprintAfter: fingerprint });
  assert.deepEqual(declared.map(({ id }) => id), DECLARED_GATE_IDS);
  assert.deepEqual(outcomes.map(({ id, ok }) => ({ id, ok })), DECLARED_GATE_IDS.map((id) => ({ id, ok: true })));
  assert.match(evidenceHashes.flow, /^[0-9a-f]{64}$/u);
};

const checkGuard = (fixture) => {
  const report = checkGuardPasses(fixture);
  assert.match(report, /flow: armed/u);
  assert.match(report, /lifted to CURRENT through an unbroken bookkeeping-delta chain/u);
};

const FOREIGN_CHAIN = Object.freeze({
  schema: FLOW_SCHEMA_VERSION, kind: CHAIN_KIND, planId: 'plan-foreign', cycle: 1, commitEpoch: 0, owner: 'worktree:elsewhere', base: null,
});
const DIGEST_PAIR_COUNT = 32;
const FOREIGN_LABEL = 'Foreign';
const FOREIGN_STEP = 's1';
const FOREIGN_DIGEST_PAIRS = Object.freeze({ adopted: 'f0', plan: 'f1', round: 'f2' });
const EMPTY_STORE_PAIR = '00';
const composeDigest = (pair) => pair.repeat(DIGEST_PAIR_COUNT);
const composeForeignChain = (timestamp) => {
  const adoption = {
    ...FOREIGN_CHAIN, purpose: ADOPTION, round: 0, timestamp, stepId: null, fingerprint: composeDigest(FOREIGN_DIGEST_PAIRS.adopted),
    planLabel: FOREIGN_LABEL, createdAt: timestamp, planDigest: composeDigest(FOREIGN_DIGEST_PAIRS.plan),
  };
  const round = {
    ...FOREIGN_CHAIN, purpose: ROUND, round: FIRST_ROUND, timestamp, stepId: FOREIGN_STEP, fingerprint: composeDigest(FOREIGN_DIGEST_PAIRS.round),
    opensFrom: canonicalFlowDigest(adoption), dispatches: [], dispositions: [],
  };
  return [adoption, round];
};
const checkForeignChain = (fixture) => {
  const { root, environment } = fixture;
  const { timestamp } = readLastRound(root);
  for (const record of composeForeignChain(timestamp)) runInEnvironment(environment, () => appendFlowRecord({ cwd: root, record }));
  const report = checkGuardPasses(fixture);
  assert.match(report, /flow advisory/u);
  assert.match(report, /foreign worktree/u);
};

const checkLateAppend = (fixture) => {
  runWriter(fixture, COMPLETE_ARGUMENTS);
  const report = checkGuardRefuses(fixture);
  assert.match(report, /the flow store moved after the final run/u);
  assert.match(report, /chain\/complete/u);
  assert.match(report, /re-run run-gates\.mjs --final/u);
};

const checkPipeline = (fixture) => {
  assert.equal(WRAPPER_MANIFEST_SCHEMA, FLOW_SCHEMA_VERSION);
  checkArming(fixture);
  checkAdoption(fixture);
  const adoptionAttempt = checkAdoptionAttempt(fixture);
  const firstRound = openFirstRound(fixture);
  checkFirstLanding(fixture);
  checkRetry(fixture, adoptionAttempt);
  const secondRound = openSecondRound(fixture, firstRound);
  checkDecoyReceipt(fixture, secondRound);
  checkSecondLanding(fixture);
  const fingerprint = checkBookkeepingMove(fixture, secondRound);
  checkFinalRun(fixture, fingerprint);
  checkGuard(fixture);
  checkForeignChain(fixture);
  checkLateAppend(fixture);
};

// The rung skips a red older than the arming, and a host clock can step back between two command lines, so a seeded record takes the arming's own instant.
const readArmingInstant = (root) => readFlowRecords(root).find(({ purpose }) => purpose === ADOPTION).timestamp;
const seedRedFinal = ({ root }, { fingerprint, attempt }) => {
  const [failed, ...passed] = gates;
  return appendEvidence(root, {
    schema: EVIDENCE_SCHEMA_VERSION, kind: FINAL_KIND, status: RED, attempt, fingerprintBefore: fingerprint, fingerprintAfter: fingerprint,
    declared: gates.map(({ id, cmd }) => ({ id, cmd })),
    results: [{ id: failed.id, ok: false, code: REFUSAL_EXIT }, ...passed.map(({ id }) => ({ id, ok: true, code: SUCCESS_EXIT }))],
    integrityFailure: null, evidenceHashes: { redProof: composeDigest(EMPTY_STORE_PAIR), degrade: composeDigest(EMPTY_STORE_PAIR) }, lcovSha256: null,
    timestamp: readArmingInstant(root),
  });
};
const seedDanglingStart = ({ root }, { fingerprint, attempt }) => appendEvidence(root, {
  schema: EVIDENCE_SCHEMA_VERSION, kind: FINAL_START_KIND, fingerprint, attempt, timestamp: readArmingInstant(root),
});

const DEADLOCKED_RED = 'deadlocked-red-1';
// #65 skips a red at the content-free fingerprint of a clean tree, so each red here belongs to a tree with staged work.
const checkDeadlock = (fixture) => {
  stageWork(fixture, FIRST_WORK);
  runWriter(fixture, OPEN_STEP_ARGUMENTS);
  landCurrentRound(fixture);
  closeStep(fixture);
  const fingerprint = computeFingerprint(fixture);
  const { attempt } = seedRedFinal(fixture, { fingerprint, attempt: DEADLOCKED_RED });
  runWriter(fixture, composeRerunCause(attempt));
  expectAccepted(fixture, { tool: runGatesTool, argumentsList: [FINAL_FLAG] });
  const newestFinal = readFinals(fixture).filter(({ fingerprintBefore }) => fingerprintBefore === fingerprint).at(-1);
  assert.equal(newestFinal.status, GREEN);
  assert.notEqual(newestFinal.attempt, attempt);
  checkGuardPasses(fixture);
};

const RED_WORK = 'the work the red ran against\n';
const INTERRUPTED_RED = 'interrupted-red-1';
const INTERRUPTED_ATTEMPT = 'interrupted-attempt-1';
const GUARD_CONSUMER = 'commit-guard';
const UNANSWERED_RED = /^a red final \(attempt "interrupted-red-1"\) on the CURRENT base .+ has no later completed retry cleared by a rerun-cause — .+ \(#65\)/u;
const landWork = (fixture, text) => {
  stageWork(fixture, text);
  runWriter(fixture, OPEN_ROUND_ARGUMENTS);
  landCurrentRound(fixture);
  return readLastRound(fixture.root).fingerprint;
};
const readGuardRefusals = ({ root, environment }) =>
  runInEnvironment(environment, () => computeFlowDecision({ cwd: root, consumer: GUARD_CONSUMER }).refusals);
const checkInterruptedRun = (fixture) => {
  runWriter(fixture, OPEN_STEP_ARGUMENTS);
  landCurrentRound(fixture);
  const redTree = landWork(fixture, RED_WORK);
  landWork(fixture, FIRST_WORK);
  closeStep(fixture);
  const fingerprint = computeFingerprint(fixture);
  assert.notEqual(fingerprint, redTree);
  // A flow record written after the final run would make the guard refuse for that move, so the cause comes first.
  runWriter(fixture, composeRerunCause(INTERRUPTED_RED));
  expectAccepted(fixture, { tool: runGatesTool, argumentsList: [FINAL_FLAG] });
  seedRedFinal(fixture, { fingerprint: redTree, attempt: INTERRUPTED_RED });
  seedDanglingStart(fixture, { fingerprint, attempt: INTERRUPTED_ATTEMPT });
  expectAccepted(fixture, { tool: flowCheckTool, argumentsList: [CHECK_FLAG] });
  const [refusal, ...otherRefusals] = readGuardRefusals(fixture);
  assert.match(refusal, UNANSWERED_RED);
  assert.deepEqual(otherRefusals, EMPTY_LIST);
  assert.match(checkGuardRefuses(fixture), /a later final attempt started and never completed/u);
};

const cases = [
  { name: PIPELINE_CASE, isArmed: false, directory: 'pipeline', check: checkPipeline },
  { name: DEADLOCK_CASE, isArmed: true, directory: 'deadlock', check: checkDeadlock },
  { name: INTERRUPTED_CASE, isArmed: true, directory: 'interrupted', check: checkInterruptedRun },
];

describe(SUITE_NAME, { skip: skipWithoutGit }, () => {
  it(RUN_TITLE, async (context) => {
    const home = makeTemporaryDirectory(context);
    const base = buildBaseTemplate(home);
    const armed = buildArmedTemplate(base, join(home, ARMED_DIRECTORY));
    for (const { name, isArmed, directory, check } of cases) {
      await context.test(name, () => check(copyFixture(isArmed ? armed : base, join(home, directory))));
    }
  });
});
