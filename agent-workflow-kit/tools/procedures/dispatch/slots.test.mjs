import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { READY, NEEDS_SKILL, NEEDS_CLI } from '../../detect-backends.mjs';
import { loadRegistry } from '../../bridge-settings-read.mjs';
import { PROCEDURES_FRAGMENT_REL } from '../../engine-source.mjs';
import { AGY_REVIEW, AUTHORING, CODEX_EXEC, CODEX_REVIEW, CONTRACT_HEADER, EPIC, EXECUTE_SLOT, EXECUTION, JSON_FLAG, LINE_END, MISSING, PLACED, REVIEW_LENS, REVIEW_SLOT, SUCCESS, TASK, WARNING_PREFIX, buildProject, councilOverride, delegatedOverride, executorPlaced, lensMissing, lensPlaced, makeFixedEngine, repositoryEngine, run, surveyLens, tierCanon } from '../harness.test.mjs';

const REGISTRY_FAILURE = 'fixture registry cannot be read';
const settingsBlockPattern = /^        host settings \(survive kit upgrades[^\n]*\n(?: {10}[^\n]*\n)+/gm;
const collectSkewWarnings = (answer) => JSON.parse(answer.stdout).warnings.filter((warning) => warning.includes('canon lists slots'));

it('the same override in human mode prints a ⚠ warning line', async (testContext) => {
  const project = buildProject(testContext);
  const answer = await run([AUTHORING, ...councilOverride], { ...project, codex: READY, agy: NEEDS_SKILL });
  assert.equal(answer.code, SUCCESS);
  assert.match(answer.stdout, /warnings:/);
  assert.match(answer.stdout, /⚠/);
});

it('a satisfiable override holds with no warning (exit 0)', async (testContext) => {
  const project = buildProject(testContext);
  const answer = await run([AUTHORING, ...councilOverride, JSON_FLAG], { ...project, codex: READY, agy: READY });
  assert.equal(answer.code, SUCCESS);
  const envelope = JSON.parse(answer.stdout);
  assert.equal(envelope.slots.review.recipe, 'council');
  assert.equal(envelope.warnings.length, 0);
});

it('a canon whose Slots line differs from the registry WARNS at exit 0; a section without one stays silent', async (testContext) => {
  const project = buildProject(testContext);
  const canon = readFileSync(join(repositoryEngine, PROCEDURES_FRAGMENT_REL), 'utf8');
  const engine = makeFixedEngine(canon.replace('Slots: author, fold, review', 'Slots: author, review'), testContext);
  const inputs = { ...project, engine };
  const answer = await run([AUTHORING, JSON_FLAG], inputs);
  assert.equal(answer.code, SUCCESS, answer.stderr);
  const warnings = collectSkewWarnings(answer);
  assert.equal(warnings.length, 1);
  for (const token of ['canon lists slots (author, review) for plan-authoring', 'registry names (author, fold, review)', 'out of step', 'upgrade that one']) assert.ok(warnings[0].includes(token), token);
  writeFileSync(join(engine, PROCEDURES_FRAGMENT_REL), canon.replace('Slots: author, fold, review\n', ''));
  const silent = await run([AUTHORING, JSON_FLAG], inputs);
  assert.equal(silent.code, SUCCESS, silent.stderr);
  assert.deepEqual(collectSkewWarnings(silent), [], 'no Slots line — a customized canon, never a skew claim');
  assert.deepEqual(collectSkewWarnings(await run([AUTHORING, JSON_FLAG], project)), [], 'the repo engine matches the registry');
});

it('a codex-only roster with codex not ready never dispatches agy and carries the roster in the envelope', async (testContext) => {
  const project = buildProject(testContext);
  project.writeConfig({ [EXECUTION]: { review: [CODEX_REVIEW, REVIEW_LENS] } });
  const answer = await run([EXECUTION, JSON_FLAG], {
    ...project, codex: NEEDS_CLI, agy: READY,
    seams: { surveyLens: surveyLens({ lens: lensMissing, other: executorPlaced }) },
  });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  const review = JSON.parse(answer.stdout).slots.review;
  assert.deepEqual(
    [review.recipe, review.source, review.degradedFrom, review.backends, review.contracts],
    ['reviewed', 'config', null, [], []],
  );
  assert.deepEqual(review.roster.map(({ member, kind, state }) => ({ member, kind, state })), [
    { member: CODEX_REVIEW, kind: 'bridge', state: NEEDS_CLI },
    { member: REVIEW_LENS, kind: 'lens', state: MISSING },
  ]);
});

describe('procedures on the epic and task rows [spec:carriers/S16]', () => {
  it('epic on a lens-only roster resolves solo, dispatches no bridge and carries the roster', async (testContext) => {
    const project = buildProject(testContext);
    project.writeConfig({ epic: { review: [REVIEW_LENS] } });
    const answer = await run([EPIC, JSON_FLAG], { ...project, engine: makeFixedEngine(tierCanon, testContext), lens: lensPlaced });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    const { slots, groundingPreStep, warnings } = JSON.parse(answer.stdout);
    assert.deepEqual(Object.keys(slots), ['author', REVIEW_SLOT]);
    assert.deepEqual([slots.review.recipe, slots.review.source, slots.review.backends, slots.review.contracts], ['solo', 'config', [], []]);
    assert.deepEqual(slots.review.roster.map(({ member, kind, state }) => ({ member, kind, state })), [{ member: REVIEW_LENS, kind: 'lens', state: PLACED }]);
    assert.deepEqual([slots.author.recipe, slots.author.source], ['solo', 'default']);
    assert.deepEqual(groundingPreStep, []);
    assert.deepEqual(warnings, []);
  });
  it('epic on a shorthand naming agy renders no grounding pre-step and no driving contract', async (testContext) => {
    const project = buildProject(testContext);
    project.writeConfig({ epic: { review: 'reviewed' } });
    const answer = await run([EPIC, JSON_FLAG], { ...project, engine: makeFixedEngine(tierCanon, testContext), codex: NEEDS_SKILL, agy: READY, lens: lensPlaced });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    const { slots, groundingPreStep, warnings } = JSON.parse(answer.stdout);
    assert.deepEqual(warnings, []);
    for (const [field, content] of [['a grounding pre-step', groundingPreStep], ['a driving contract', slots.review.contracts]]) assert.deepEqual(content, [], `carriers S16: the epic still renders ${field}`);
  });
  it('task renders the driving contract for a delegated slot and has no review slot', async (testContext) => {
    const project = buildProject(testContext);
    project.writeConfig({ task: { author: 'delegated', execute: 'delegated' } });
    const inputs = { ...project, engine: makeFixedEngine(tierCanon, testContext), codex: READY, agy: NEEDS_SKILL, lens: lensPlaced };
    const answer = await run([TASK, JSON_FLAG], inputs);
    assert.equal(answer.code, SUCCESS, answer.stderr);
    const { slots, groundingPreStep, warnings } = JSON.parse(answer.stdout);
    assert.deepEqual(Object.keys(slots), ['author', EXECUTE_SLOT]);
    for (const slot of Object.values(slots)) {
      assert.equal(slot.recipe, 'delegated');
      assert.deepEqual(slot.backends, [CODEX_EXEC]);
      assert.equal(slot.contracts[0].cmd, CODEX_EXEC);
    }
    assert.deepEqual(groundingPreStep, []);
    assert.deepEqual(warnings, []);
    const human = await run([TASK], inputs);
    assert.equal(human.code, SUCCESS, human.stderr);
    assert.ok(human.stdout.includes(`${CODEX_EXEC} ${CONTRACT_HEADER}`));
  });
});

const registryCases = [
  ['throw', () => { throw new Error(REGISTRY_FAILURE); }, new RegExp(REGISTRY_FAILURE)],
  ['plain object', () => ({}), /map/i],
  ['array', () => [], /map/i],
  ['null', () => null, /map/i],
];
const removeSettings = (envelope) => ({
  ...envelope,
  slots: Object.fromEntries(Object.entries(envelope.slots).map(([name, slot]) => [
    name, { ...slot, contracts: slot.contracts.map((contract) => ({ ...contract, settings: [] })) },
  ])),
});
const runWithRegistry = async (commandArguments, { inputs, load }) => {
  const calls = [];
  const loadBridgeSettingsRegistry = () => {
    calls.push(true);
    return load();
  };
  const answer = await run(commandArguments, { ...inputs, seams: { loadBridgeSettingsRegistry } });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  assert.equal(answer.stderr, '');
  assert.equal(calls.length, 1);
  return answer.stdout;
};

describe('spec:procedures/S4 — registry load failure keeps contracts and all other warnings', () => {
  for (const [name, load, failure] of registryCases) {
    it(name, async (testContext) => {
      const project = buildProject(testContext);
      const engine = makeFixedEngine('## plan-execution\nSlots: review\nFixed steps.\n', testContext);
      const commandArguments = [EXECUTION, ...councilOverride, ...delegatedOverride];
      for (const agy of [READY, NEEDS_SKILL]) {
        const inputs = { ...project, engine, codex: READY, agy };
        const baselineLoader = { inputs, load: () => loadRegistry({}) };
        const failedLoader = { inputs, load };
        const baseline = JSON.parse(await runWithRegistry([...commandArguments, JSON_FLAG], baselineLoader));
        const failed = JSON.parse(await runWithRegistry([...commandArguments, JSON_FLAG], failedLoader));
        const contracts = Object.values(baseline.slots).flatMap((slot) => slot.contracts);
        assert.deepEqual(contracts.map((contract) => contract.cmd), agy === READY ? [CODEX_EXEC, CODEX_REVIEW, AGY_REVIEW] : [CODEX_EXEC, CODEX_REVIEW]);
        assert.ok(contracts.every((contract) => contract.settings.length > 0));
        assert.ok(baseline.warnings.some((warning) => /canon lists slots/.test(warning)));
        assert.equal(baseline.warnings.some((warning) => /could not be satisfied/.test(warning)), agy === NEEDS_SKILL);
        const added = failed.warnings.filter((warning) => !baseline.warnings.includes(warning));
        assert.equal(added.length, 1);
        assert.match(added[0], /registry/i);
        assert.match(added[0], failure);
        assert.deepEqual({ ...failed, warnings: failed.warnings.filter((warning) => warning !== added[0]) }, removeSettings(baseline));
        const baselineHuman = await runWithRegistry(commandArguments, baselineLoader);
        const failedHuman = await runWithRegistry(commandArguments, failedLoader);
        assert.match(baselineHuman, /host settings \(survive kit upgrades/);
        const warningLine = `${WARNING_PREFIX}${added[0]}`;
        assert.equal(failedHuman.split(LINE_END).filter((line) => line === warningLine).length, 1);
        assert.equal(failedHuman.split(LINE_END).filter((line) => line !== warningLine).join(LINE_END), baselineHuman.replace(settingsBlockPattern, ''));
      }
    });
  }
});
