import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AUTHORING, EXECUTION, JSON_FLAG, SUCCESS, buildProject, councilOverride, run } from '../harness.test.mjs';
import { READY, NEEDS_SKILL } from '../../detect-backends.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const blockHeading = /Cost lanes \(orchestration\.md §5\)/;

const canonTokens = [
  'cheapest adequate executor', 'no named guardrail', 'L0', 'L1', 'L2', 'L3', 'red lines never move',
  'forbidden lane downgrade', 'plain pipeline per call', 'vehicle mandate a host cannot satisfy',
  'stay at the frontier lane', 'no deterministic gate classifies a dispatch',
  'a task that needs to run commands keeps a full-tool subagent; an authoring slice rides the no-shell author vehicle',
  'one writer call at a time', 'host-diff', 'nested inside a harness sandbox',
];

describe('procedures CLI — cost-lane advisory block (cost-tiered execution): unconditional, canon-token-guarded', () => {
  it('PRINTS for a review-backed activity (council) with the canon tokens', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const answer = await run([AUTHORING, ...councilOverride], { workingDirectory, codex: READY, agy: READY });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.match(answer.stdout, blockHeading);
    for (const token of canonTokens) assert.ok(answer.stdout.includes(token), `advisor carries the canon token "${token}"`);
  });

  it('PRINTS for solo too — the block is UNCONDITIONAL (lanes route every step, review-backed or not)', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const answer = await run([AUTHORING], { workingDirectory, codex: NEEDS_SKILL, agy: NEEDS_SKILL });
    assert.match(answer.stdout, /review: solo/);
    assert.match(answer.stdout, blockHeading, 'solo still gets the cost-lane advisory (unlike the review-loop block)');
  });

  it('names the kit\'s own generic L0 surfaces (gates + rotation checks) and the L1 vehicles, never project publish mechanics', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const answer = await run([EXECUTION], { workingDirectory, codex: READY, agy: READY });
    assert.match(answer.stdout, /\/agent-workflow-kit gates/, 'points at the batched gate runner');
    assert.match(answer.stdout, /archive-decisions --check/, 'points at the rotation checks');
    assert.match(answer.stdout, /\/agent-workflow-kit agents/, 'points at the cheap-lane vehicle writer');
    assert.ok(!/dispatch-publish|smoke-init|version-sync/.test(answer.stdout), 'stays project-agnostic — no publish mechanics');
  });

  it('--json carries the ADDITIVE structured costLanes counterpart (present for every activity)', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    for (const readiness of [{ codex: READY, agy: READY }, { codex: NEEDS_SKILL, agy: NEEDS_SKILL }]) {
      const jsonRender = JSON.parse((await run([EXECUTION, JSON_FLAG], { workingDirectory, ...readiness })).stdout);
      assert.ok(Array.isArray(jsonRender.costLanes) && jsonRender.costLanes.length > 0, 'costLanes present + non-empty');
      assert.ok(jsonRender.costLanes.some((line) => /cheapest adequate executor/.test(line)), 'the routing rule is in the structured block');
    }
  });

  it('carries the D4 sandbox-lane bullet (AD-044 Plan 4) — surface classification + the two driving rules', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const answer = await run([EXECUTION], { workingDirectory, codex: READY, agy: READY });
    assert.match(answer.stdout, /Sandbox lanes \(under an OS sandbox\)/, 'the bullet names its scope');
    assert.match(answer.stdout, /genuinely unsandboxed \(network\)/, 'the bridge wrappers are honestly classified');
    assert.match(answer.stdout, /COMMAND-SHAPE dependent/, 'npm-cache commands are shape-classified, not blanket-moved');
    assert.match(answer.stdout, /Move ONLY the failing command out of the sandbox, never its class/, 'driving rule 1');
    assert.match(answer.stdout, /BATCH consecutive unsandboxed calls/, 'driving rule 2');
  });
  it('the four L0 checker tools carry the sandbox-lane contract line on their own surfaces', () => {
    for (const relativePath of ['run-gates.mjs', 'review-state.mjs', 'core-evidence.mjs', 'coverage-check/help.mjs']) {
      const source = readFileSync(join(import.meta.dirname, '../..', relativePath), 'utf8');
      assert.match(source, /Sandbox-safe/, `${relativePath} states its sandbox-lane contract line`);
    }
  });
});

