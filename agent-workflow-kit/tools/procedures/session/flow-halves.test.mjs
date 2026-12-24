import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, lstatSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FLOW_STORE_BASENAME } from '../../flow-store-read.mjs';
import { EMPTY_TEXT } from '../../../../scripts/testing/process-text/index.mjs';
import { GIT_DIRECTORY, initializeRepository } from '../../../../scripts/testing/repository-builders/index.mjs';
import { AUTHORING, EXECUTION, JSON_FLAG, LINE_END, SUCCESS, WARNING_PREFIX, buildProject, emptyFlow, readyFlowConfig, run } from '../harness.test.mjs';
import { composeFlowHalves, FLOW_STATES, probeFlowStore } from './index.mjs';

const HEADER = 'Flow (schema 1) — armed halves (config · chain · bookkeeping):';
const CONFIG_LINE = '  config: ARMED — preset council · councilRounds 3 · kitMinVersion 5.1.0';
const TRACKED_QUEUE_LINE = '  bookkeeping.debtQueue: docs/debt.md — declared non-excluded (the tracked-file floor verifies on the set-flow arming path, #37)';
const EXCLUDED_SUMMARY_LINE = '  bookkeeping.convergenceSummary: docs/convergence.md — DECLARED-EXCLUDED (loud, #31)';
const ARMED_CHAIN_LINE = '  chain: ARMED — the flow store carries an adoption record';

const composeExpectedBlock = (chainLine) => [HEADER, CONFIG_LINE, chainLine, TRACKED_QUEUE_LINE, EXCLUDED_SUMMARY_LINE];
const assertHalves = (probe, chainLine) => assert.deepEqual(composeFlowHalves(readyFlowConfig, probe), composeExpectedBlock(chainLine));

const unarmedCases = Object.freeze([
  { name: 'no store file', probe: emptyFlow, chainLine: '  chain: UNARMED — no flow store file yet' },
  { name: 'a store with no adopted chain', probe: Object.freeze({ state: FLOW_STATES.unadopted }), chainLine: '  chain: UNARMED — a store file exists but no chain is adopted (semantic arms stay inert, #52)' },
].map(Object.freeze));
describe('spec:story-flow/S33 the unarmed chain line of the flow block names no command that arms the chain', () => {
  for (const { name, probe, chainLine } of unarmedCases) it(name, () => assertHalves(probe, chainLine));
});

const runWithProbe = async (project, { probe, activity = EXECUTION }) => {
  const probedDirectories = [];
  const probeStore = (probedDirectory) => {
    probedDirectories.push(probedDirectory);
    return probe;
  };
  const answer = await run([activity, JSON_FLAG], { ...project, seams: { probeFlowStore: probeStore } });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  return { envelope: JSON.parse(answer.stdout), probedDirectories };
};

const WARNINGS_START = `${LINE_END}warnings:${LINE_END}`;
const FAILURE_WITH_LINE_BREAK = '/work\nspace/flow.jsonl: 2 malformed line(s)';
const BROKEN_DIAGNOSIS = 'store BROKEN — /work\\u000aspace/flow.jsonl: 2 malformed line(s); every composed checker fails closed on it';
const BROKEN_WARNING = `flow ${BROKEN_DIAGNOSIS}; the fold ask is never skipped`;
const BROKEN_CHAIN_LINE = `  chain: ${BROKEN_DIAGNOSIS}`;
const brokenStore = Object.freeze({ state: FLOW_STATES.broken, failure: FAILURE_WITH_LINE_BREAK });
const readBothRenders = async (project, activity) => {
  const { envelope, probedDirectories } = await runWithProbe(project, { probe: brokenStore, activity });
  const { stdout } = await run([activity], { ...project, seams: { probeFlowStore: () => brokenStore } });
  return { envelope, probedDirectories, humanText: stdout };
};
describe('the store probe of a run', () => {
  it('plan-execution with no flow block probes the store once and still prints no flow block', async (testContext) => {
    const project = buildProject(testContext);
    const { envelope, probedDirectories } = await runWithProbe(project, { probe: { state: FLOW_STATES.armed } });
    assert.deepEqual([probedDirectories, envelope.flowHalves], [[project.workingDirectory], undefined]);
  });
  it('another activity with no flow block never probes the store', async (testContext) => {
    const { probedDirectories } = await runWithProbe(buildProject(testContext), { probe: emptyFlow, activity: AUTHORING });
    assert.deepEqual(probedDirectories, []);
  });
  it('a broken store with no flow block is one warning line naming its failure in both renders, never silence and never two lines', async (testContext) => {
    const { envelope, humanText } = await readBothRenders(buildProject(testContext), EXECUTION);
    assert.deepEqual(envelope.warnings, [BROKEN_WARNING]);
    assert.equal(humanText.slice(humanText.indexOf(WARNINGS_START)), `${WARNINGS_START}${WARNING_PREFIX}${BROKEN_WARNING}`);
  });
  it('a flow block has every activity probe the store once, a broken one told by its chain line alone in both renders', async (testContext) => {
    const project = buildProject(testContext);
    project.writeConfig({ flow: readyFlowConfig });
    const { envelope, probedDirectories, humanText } = await readBothRenders(project, AUTHORING);
    const humanLines = [...humanText.split(LINE_END), EMPTY_TEXT];
    const blockStart = humanLines.indexOf(HEADER);
    const humanBlock = humanLines.slice(blockStart, humanLines.indexOf(EMPTY_TEXT, blockStart));
    const expectedBlock = composeExpectedBlock(BROKEN_CHAIN_LINE);
    assert.deepEqual(probedDirectories, [project.workingDirectory]);
    assert.deepEqual([envelope.flowHalves, humanBlock], [expectedBlock, expectedBlock]);
    assert.deepEqual([envelope.warnings, humanText.includes(WARNINGS_START)], [[], false]);
  });
  it('plan-execution with a flow block probes once, and a probe answering null or undefined leaves the block out and the run alive', async (testContext) => {
    const project = buildProject(testContext);
    project.writeConfig({ flow: readyFlowConfig });
    const withNull = await runWithProbe(project, { probe: null });
    const withUndefined = await runWithProbe(project, { probe: undefined });
    assert.deepEqual([withNull.envelope.flowHalves, withUndefined.envelope.flowHalves], [undefined, undefined]);
    assert.deepEqual(withUndefined.probedDirectories, [project.workingDirectory]);
  });
});

const ACCESS_DENIED = 'EACCES';
const ADOPTION_TIME = '2026-08-01T00:00:00.000Z';
const ADOPTION_RECORD = Object.freeze({
  schema: 1, kind: 'chain', purpose: 'adoption', planId: 'p1', cycle: 1, round: 0, commitEpoch: 0,
  owner: 'main', base: null, timestamp: ADOPTION_TIME, stepId: null,
  fingerprint: 'a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1', planLabel: 'p1', createdAt: ADOPTION_TIME,
  planDigest: '1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a',
});
const adoptedStoreText = `${JSON.stringify(ADOPTION_RECORD)}${LINE_END}`;
const MALFORMED_STORE_TEXT = `not json${LINE_END}`;
const leaveStoreAbsent = () => undefined;
const refuseStat = () => {
  throw Object.assign(new Error(ACCESS_DENIED), { code: ACCESS_DENIED });
};
const storeCases = Object.freeze([
  { name: 'no store file is absent', placeStore: leaveStoreAbsent, readStatus: lstatSync, composeExpectedProbe: () => ({ state: 'absent' }) },
  { name: 'an empty store has no adopted chain', placeStore: (storePath) => writeFileSync(storePath, EMPTY_TEXT), readStatus: lstatSync, composeExpectedProbe: () => ({ state: 'unadopted' }) },
  { name: 'a malformed line breaks the store, the file and the line named', placeStore: (storePath) => writeFileSync(storePath, MALFORMED_STORE_TEXT), readStatus: lstatSync,
    composeExpectedProbe: (storePath) => ({ state: 'broken', failure: `${storePath}: 1 malformed line(s) (line 1: invalid JSON)` }) },
  { name: 'a folder in the place of the store is broken, the file and the cause named', placeStore: (storePath) => mkdirSync(storePath), readStatus: lstatSync,
    composeExpectedProbe: (storePath) => ({ state: 'broken', failure: `${storePath}: the store is a directory, not a regular file — refusing to read it (fail closed)` }) },
  { name: 'a store that cannot be stat-ed is broken, never absent, the file and the error code named', placeStore: leaveStoreAbsent, readStatus: refuseStat,
    composeExpectedProbe: (storePath) => ({ state: 'broken', failure: `${storePath}: cannot be stat-ed (EACCES)` }) },
].map(Object.freeze));

describe('the real store on the path the checkers read', () => {
  const repository = buildProject();
  const buildStoreProject = (testContext, placeStore) => {
    const project = buildProject(testContext);
    const gitDirectory = join(project.workingDirectory, GIT_DIRECTORY);
    cpSync(join(repository.workingDirectory, GIT_DIRECTORY), gitDirectory, { recursive: true });
    const storePath = join(realpathSync(gitDirectory), FLOW_STORE_BASENAME);
    placeStore(storePath);
    return { project, storePath };
  };
  before(() => initializeRepository(repository.workingDirectory));
  after(repository.removeProject);

  for (const { name, placeStore, readStatus, composeExpectedProbe } of storeCases) {
    it(name, (testContext) => {
      const { project, storePath } = buildStoreProject(testContext, placeStore);
      assert.deepEqual(probeFlowStore(project.workingDirectory, readStatus), composeExpectedProbe(storePath));
    });
  }
  it('a run with no injected probe reads that store, an adoption record arming the chain', async (testContext) => {
    const { project } = buildStoreProject(testContext, (storePath) => writeFileSync(storePath, adoptedStoreText));
    project.writeConfig({ flow: readyFlowConfig });
    const answer = await run([EXECUTION, JSON_FLAG], project);
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.deepEqual(JSON.parse(answer.stdout).flowHalves, composeExpectedBlock(ARMED_CHAIN_LINE));
  });
});
