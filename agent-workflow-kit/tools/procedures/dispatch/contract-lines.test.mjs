import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { READY, NEEDS_SKILL } from '../../detect-backends.mjs';
import { allowedLabel } from '../../bridge-settings-read.mjs';
import { AGY_REVIEW, AUTHORING, CODEX_EXEC, CODEX_REVIEW, CONTRACT_HEADER, EXECUTE_SLOT, EXECUTION, JSON_FLAG, LINE_END, REVIEW_SLOT, SUCCESS, antigravityBridge, buildProject, codexBridge, councilOverride, delegatedOverride, run } from '../harness.test.mjs';

const repositoryRoot = join(import.meta.dirname, '../../../../');
const CAPABILITY_FILE = 'capability.json';
const ADVICE_HEADER = 'resolved recipes for';
const nextBlock = /^\s{0,6}\S/;

const readManifest = (bridge) => JSON.parse(readFileSync(join(repositoryRoot, bridge, CAPABILITY_FILE), 'utf8'));
const readManifestContract = (bridge, role) => readManifest(bridge).roles[role].contract;
const readManifestSettings = (bridge, command) => (readManifest(bridge).settings ?? [])
  .filter((setting) => (setting.appliesTo ?? []).includes(command))
  .map((setting) => ({ key: setting.key, allowed: allowedLabel(setting), retired: setting.retired ?? null }));
const normalizeLine = (line) => line.replace(/\s+/g, ' ').trim();
const collectCommandLines = (stdout, command) => stdout.slice(stdout.indexOf(ADVICE_HEADER)).split(LINE_END)
  .map((line) => line.trim()).filter((line) => line.startsWith(`${command} `) && !line.includes(CONTRACT_HEADER))
  .map(normalizeLine);
const collectDescriptors = (contract) => [...contract.invocations, ...(contract.continue ?? [])].map(normalizeLine).sort();
const collectContractBlock = (stdout, command) => {
  const lines = stdout.split(LINE_END);
  const start = lines.findIndex((line) => line.trim().startsWith(`${command} ${CONTRACT_HEADER}`));
  assert.notEqual(start, -1, `${command} contract block present`);
  const body = lines.slice(start + 1);
  const end = body.findIndex((line) => !line.trim() || nextBlock.test(line));
  return [lines[start], ...body.slice(0, end === -1 ? body.length : end)].join(LINE_END);
};

it('council (both READY): each backend exact descriptors render, set-EQUAL to its manifest', async (testContext) => {
  const project = buildProject(testContext);
  const answer = await run([AUTHORING, ...councilOverride], { ...project, codex: READY, agy: READY });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  const agy = readManifestContract(antigravityBridge, REVIEW_SLOT);
  const codex = readManifestContract(codexBridge, REVIEW_SLOT);
  assert.ok(agy.invocations.length && codex.invocations.length, 'manifest descriptor sets are non-empty');
  assert.deepEqual(collectCommandLines(answer.stdout, AGY_REVIEW).sort(), collectDescriptors(agy), 'agy-review descriptors ⟷ manifest');
  assert.deepEqual(collectCommandLines(answer.stdout, CODEX_REVIEW).sort(), collectDescriptors(codex), 'codex-review descriptors ⟷ manifest');
  const agyBlock = collectContractBlock(answer.stdout, AGY_REVIEW);
  const agyFlagLines = agyBlock.split(LINE_END).map(normalizeLine).filter((line) => line.startsWith('--'));
  assert.deepEqual(agyFlagLines.sort(), agy.flags.map(normalizeLine).sort(), 'rendered flag lines ⟷ manifest flags');
  assert.ok(normalizeLine(agyBlock).includes(normalizeLine(agy.grounding)), 'the agy grounding note renders verbatim');
  assert.match(agyBlock, /agy-review --continue/);
  const codexBlock = collectContractBlock(answer.stdout, CODEX_REVIEW);
  assert.ok(normalizeLine(codexBlock).includes(normalizeLine(codex.grounding)), 'the codex grounding note renders verbatim');
  assert.doesNotMatch(codexBlock, /--facts|--decided|--continue/);
});

it('delegated (a NON-review recipe) renders the codex-exec contract incl. resume — not gated by the review set', async (testContext) => {
  const project = buildProject(testContext);
  const answer = await run([EXECUTION, ...delegatedOverride], { ...project, codex: READY, agy: NEEDS_SKILL });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  const executionContract = readManifestContract(codexBridge, EXECUTE_SLOT);
  assert.deepEqual(collectCommandLines(answer.stdout, CODEX_EXEC).sort(), collectDescriptors(executionContract), 'codex-exec descriptors ⟷ manifest');
  const block = collectContractBlock(answer.stdout, CODEX_EXEC);
  assert.match(block, /codex-exec --resume-last/);
  assert.match(block, /passthrough after '--' is guarded/);
  assert.ok(normalizeLine(block).includes(normalizeLine(executionContract.grounding)), 'the exec grounding note renders verbatim');
  for (const pattern of [...executionContract.passthrough.blocked, ...executionContract.passthrough.probeRelaxed]) {
    assert.ok(block.includes(pattern), `passthrough pattern ${pattern} renders`);
  }
});

it('--json: the ADDITIVE contracts field deep-equals the manifests; backends keeps the stable shape', async (testContext) => {
  const project = buildProject(testContext);
  const envelope = JSON.parse((await run([AUTHORING, ...councilOverride, JSON_FLAG], { ...project, codex: READY, agy: READY })).stdout);
  assert.deepEqual(envelope.slots.review.backends, [CODEX_REVIEW, AGY_REVIEW], 'the pre-existing backends shape is unchanged');
  assert.deepEqual(envelope.slots.review.contracts, [
    { backend: codexBridge, role: REVIEW_SLOT, cmd: CODEX_REVIEW, contract: readManifestContract(codexBridge, REVIEW_SLOT), settings: readManifestSettings(codexBridge, CODEX_REVIEW) },
    { backend: antigravityBridge, role: REVIEW_SLOT, cmd: AGY_REVIEW, contract: readManifestContract(antigravityBridge, REVIEW_SLOT), settings: readManifestSettings(antigravityBridge, AGY_REVIEW) },
  ], 'the surfaced contract + settings deep-equal the bridge manifests (drift-guarded, both directions)');
  const delegated = JSON.parse((await run([EXECUTION, ...delegatedOverride, JSON_FLAG], { ...project, codex: READY, agy: NEEDS_SKILL })).stdout);
  assert.deepEqual(delegated.slots.execute.contracts, [
    { backend: codexBridge, role: EXECUTE_SLOT, cmd: CODEX_EXEC, contract: readManifestContract(codexBridge, EXECUTE_SLOT), settings: readManifestSettings(codexBridge, CODEX_EXEC) },
  ]);
  const human = (await run([AUTHORING, ...councilOverride], { ...project, codex: READY, agy: READY })).stdout;
  assert.match(human, /host settings \(survive kit upgrades/);
  assert.match(human, /CODEX_SERVICE_TIER — "priority"/);
  assert.match(human, /AGY_REVIEW_ALLOW_ADDDIR — RETIRED: recognized but arms nothing/);
  assert.match(human, /--unset clears an existing line/);
});

it('solo: no contract block in human output; contracts empty in --json (solo-omits holds)', async (testContext) => {
  const project = buildProject(testContext);
  const inputs = { ...project, codex: NEEDS_SKILL, agy: NEEDS_SKILL };
  const answer = await run([AUTHORING], inputs);
  assert.match(answer.stdout, /review: solo/);
  assert.doesNotMatch(answer.stdout, new RegExp(CONTRACT_HEADER), 'solo dispatches nothing — no contract to drive');
  const envelope = JSON.parse((await run([AUTHORING, JSON_FLAG], inputs)).stdout);
  assert.deepEqual(envelope.slots.review.contracts, []);
});

it('the advisor RENDERS bridge contract.notes (a typed key that must not silently disappear — AD-054)', async (testContext) => {
  const project = buildProject(testContext);
  const council = await run([EXECUTION, ...councilOverride], { ...project, codex: READY, agy: READY });
  assert.match(council.stdout, /note: pre-dispatch host-diff/, 'agy review contract.notes renders in the advisor');
  const delegated = await run([EXECUTION, ...delegatedOverride], { ...project, codex: READY, agy: READY });
  assert.match(delegated.stdout, /note: nested-sandbox limit/, 'codex execute contract.notes renders in the advisor');
});
