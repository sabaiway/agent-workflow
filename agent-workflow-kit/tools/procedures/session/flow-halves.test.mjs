import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EXECUTION, JSON_FLAG, SUCCESS, buildContext, buildProject, emptyFlow, readyFlowConfig, run } from '../harness.test.mjs';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FLOW_STORE_BASENAME } from '../../flow-store-read.mjs';
import { hermeticGitEnv } from '../../git-env.mjs';
import { makeFixtureRepo } from '../../../../scripts/testing/fixture-repo.mjs';
import { FLOW_ARMED_HALVES_HEADER, runProcedures } from '../index.mjs';
import { flowStates, probeFlowStore } from './index.mjs';

const ARMED_BLOCK_LENGTH = 5;
const armedProbe = { state: flowStates.armed };
const unadoptedProbe = { state: flowStates.unadopted };
const malformedProbe = { state: flowStates.broken, failure: 'malformed' };
const chainWordingCases = [
  [armedProbe, /chain: ARMED — the flow store carries an adoption record/],
  [unadoptedProbe, /chain: UNARMED — a store file exists but no chain is adopted \(semantic arms stay inert, #52\)/],
  [{ state: flowStates.broken, failure: '2 malformed line(s)' }, /chain: store BROKEN — 2 malformed line\(s\); every composed checker fails closed on it/],
];

describe('procedures CLI — the flow armed-halves block (P8)', () => {
  const runWithProbe = async (commandArguments, { workingDirectory, probe }) => {
    const calls = [];
    const answer = await run(commandArguments, { workingDirectory, seams: {
      probeFlowStore: (probeDirectory) => { calls.push(probeDirectory); return probe; },
    } });
    return { ...answer, calls };
  };

  it('no flow block → byte-neutral: no armed-halves header and NO store probe', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const answer = await runWithProbe([EXECUTION], { workingDirectory, probe: emptyFlow });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.ok(!answer.stdout.includes(FLOW_ARMED_HALVES_HEADER), 'an unarmed config renders no flow block');
    assert.deepEqual(answer.calls, [], 'the store probe never runs without a flow block');
  });

  it('a flow block renders the three halves — config, chain (probe-driven), bookkeeping tracked/declared-excluded', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    project.writeConfig(JSON.stringify({ flow: readyFlowConfig }));
    const answer = await runWithProbe([EXECUTION], { workingDirectory, probe: emptyFlow });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.ok(answer.stdout.includes(FLOW_ARMED_HALVES_HEADER));
    assert.match(answer.stdout, /config: ARMED — preset council · councilRounds 3 · kitMinVersion 5\.1\.0/);
    assert.match(answer.stdout, /chain: UNARMED — no flow store file yet/);
    assert.match(answer.stdout, /bookkeeping\.debtQueue: docs\/debt\.md — declared non-excluded \(the tracked-file floor verifies on the set-flow arming path, #37\)/);
    assert.match(answer.stdout, /bookkeeping\.convergenceSummary: docs\/convergence\.md — DECLARED-EXCLUDED \(loud, #31\)/);
    assert.deepEqual(answer.calls, [workingDirectory], 'the probe runs exactly once, on the config cwd');
  });

  it('the chain half tracks the probe: armed, unadopted, and fail-closed BROKEN wordings', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    project.writeConfig(JSON.stringify({ flow: readyFlowConfig }));
    for (const [probe, wording] of chainWordingCases) {
      assert.match((await runWithProbe([EXECUTION], { workingDirectory, probe })).stdout, wording);
    }
  });
  for (const probe of [null, undefined]) {
    it(`a probe answering ${probe} omits the armed halves and the armed sequence in both renders`, async (testContext) => {
      const project = buildProject(testContext);
      const { workingDirectory } = project;
      project.writeConfig(JSON.stringify({ flow: readyFlowConfig }));
      const human = await runWithProbe([EXECUTION], { workingDirectory, probe });
      const json = await runWithProbe([EXECUTION, JSON_FLAG], { workingDirectory, probe });
      for (const answer of [human, json]) {
        assert.equal(answer.code, SUCCESS, answer.stderr);
        assert.ok(!answer.stdout.includes(FLOW_ARMED_HALVES_HEADER));
      }
      const { flowHalves, reviewLoop } = JSON.parse(json.stdout);
      assert.equal(flowHalves, undefined);
      assert.ok(!reviewLoop.some((line) => line.includes('consult-attestation')));
    });
  }
  it('the pre-fold attestation sequence renders only for an armed chain', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    project.writeConfig(JSON.stringify({ flow: readyFlowConfig }));
    const sequence = JSON.parse((await runWithProbe([EXECUTION, JSON_FLAG], { workingDirectory, probe: armedProbe })).stdout).reviewLoop.find((line) => line.includes('consult-attestation')) ?? '';
    for (const token of ['for a bridge-raised finding', 'round is open', 'nonce', 'WAIT', 'READ', 'accepted or corrected', 'flow-writer consult-attestation', '--proposed-fix-digest', 'then edit', 'A lens-raised finding re-dispatches the lens without a nonce']) assert.ok(sequence.includes(token), `armed sequence names ${token}`);
    const lensBranch = sequence.slice(sequence.indexOf('A lens-raised finding'));
    assert.ok(!lensBranch.includes('consult-attestation') && lensBranch.includes('no attestation'), 'the lens branch mints nothing');
    for (const probe of [emptyFlow, unadoptedProbe, malformedProbe]) {
      const reviewLoop = JSON.parse((await runWithProbe([EXECUTION, JSON_FLAG], { workingDirectory, probe })).stdout).reviewLoop;
      assert.ok(!reviewLoop.some((line) => line.includes('consult-attestation')), JSON.stringify(probe));
    }
  });

  it('the DEFAULT probe reads the real store on the checker path — absent, broken, unadopted and armed lanes', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const runGit = (argumentsList) => {
      const answer = spawnSync('git', argumentsList, { cwd: workingDirectory, encoding: 'utf8', env: hermeticGitEnv({}, workingDirectory) });
      assert.equal(answer.status, 0, answer.stderr);
    };
    makeFixtureRepo(runGit, workingDirectory, ['-q', '-b', 'main']);
    project.writeConfig(JSON.stringify({ flow: readyFlowConfig }));
    const renderProbe = () => runProcedures([EXECUTION], buildContext({ workingDirectory }));
    assert.match(renderProbe().stdout, /chain: UNARMED — no flow store file yet/, 'absent store → the no-store lane');
    const store = join(workingDirectory, '.git', FLOW_STORE_BASENAME);
    writeFileSync(store, 'not json\n');
    assert.match(renderProbe().stdout, /chain: store BROKEN — 1 malformed line/, 'malformed store → the fail-closed lane');
    writeFileSync(store, '');
    assert.match(renderProbe().stdout, /chain: UNARMED — a store file exists but no chain is adopted/, 'empty store → the unadopted lane');
    const adoption = {
      schema: 1, kind: 'chain', purpose: 'adoption', planId: 'p1', cycle: 1, round: 0, commitEpoch: 0,
      owner: 'main', base: null, timestamp: '2026-08-01T00:00:00.000Z', stepId: null,
      fingerprint: 'a1'.repeat(32), planLabel: 'p1', createdAt: '2026-08-01T00:00:00.000Z', planDigest: '1a'.repeat(32),
    };
    writeFileSync(store, `${JSON.stringify(adoption)}\n`);
    assert.match(renderProbe().stdout, /chain: ARMED — the flow store carries an adoption record/, 'adopted store → the armed lane');
    const unstatable = probeFlowStore(workingDirectory, () => { throw Object.assign(new Error('EACCES'), { code: 'EACCES' }); });
    assert.deepEqual(unstatable, { state: flowStates.broken, failure: 'the store leaf cannot be stat-ed (fail closed)' }, 'a non-ENOENT stat failure reads as present-but-broken (fail closed)');
  });

  it('--json carries the structured flowHalves (empty without a flow block)', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const empty = await runWithProbe([EXECUTION, JSON_FLAG], { workingDirectory, probe: emptyFlow });
    assert.equal('flowHalves' in JSON.parse(empty.stdout), false, 'no flow block → no flowHalves key (unarmed JSON neutrality)');
    project.writeConfig(JSON.stringify({ flow: readyFlowConfig }));
    const armed = await runWithProbe([EXECUTION, JSON_FLAG], { workingDirectory, probe: armedProbe });
    const halves = JSON.parse(armed.stdout).flowHalves;
    assert.equal(halves[0], FLOW_ARMED_HALVES_HEADER);
    assert.equal(halves.length, ARMED_BLOCK_LENGTH, 'header + config + chain + two bookkeeping lines');
  });
});
