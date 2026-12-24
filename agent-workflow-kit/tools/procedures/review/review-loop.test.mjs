import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EXPECTED_DIFF_REVIEW_LINES, EXPECTED_SPEC_REVIEW_LINES } from '../expected-lines.test.mjs';
import { AGY_REVIEW, AUTHORING, CODEX_REVIEW, EPIC, EXECUTION, JSON_FLAG, OVERRIDE, REVIEW_LENS, REVIEW_SLOT, SOLO_REVIEW, SUCCESS, buildProject, flowConfig, lensPlaced, makeFixedEngine, readBlock, reviewReadinessCases, run, tierCanon } from '../harness.test.mjs';
import { FLOW_STATES } from '../session/index.mjs';

const REVIEW_BLOCK = 'reviewLoop';
const REVIEWED = 'reviewed';
const COUNCIL = 'council';
const SHARED_LEAD_LENGTH = 2;
const ROUND_EMISSION_LEAD = '  • Each round MUST emit {round N · finding-origin tally';
const SINGLE_LINE = 1;
const STORE_FAILURE = 'fixture store failure';
const { council: bothBridgesReady, reviewed: codexReady, solo: noBridgeReady } = Object.fromEntries(reviewReadinessCases);

const reviewCases = [
  { name: 'plan-authoring keeps the two-round loop and its second-case payload where one ready bridge degrades a configured council (spec:plan-review-loop/S19)', activity: AUTHORING, review: COUNCIL, readiness: codexReady, expectedLines: EXPECTED_SPEC_REVIEW_LINES },
  { name: 'plan-authoring keeps the loop where a configured council degrades to solo', activity: AUTHORING, review: COUNCIL, readiness: noBridgeReady, expectedLines: EXPECTED_SPEC_REVIEW_LINES },
  { name: 'plan-execution keeps the loop where a configured council degrades to solo', activity: EXECUTION, review: COUNCIL, readiness: noBridgeReady, expectedLines: EXPECTED_DIFF_REVIEW_LINES.unarmed },
  { name: 'plan-execution prints no loop for an override to solo over a configured council with both bridges ready', activity: EXECUTION, review: COUNCIL, overrideArguments: [OVERRIDE, SOLO_REVIEW], readiness: bothBridgesReady, expectedLines: [] },
];
const flowBlock = { flow: flowConfig };
const chainCases = [
  { name: 'an adopted chain binds the ask though the config holds no flow block', flowSettings: {}, probe: { state: FLOW_STATES.armed }, expectedLines: EXPECTED_DIFF_REVIEW_LINES.armed },
  { name: 'a broken store with no flow block renders neither the skip nor the armed sequence', flowSettings: {}, probe: { state: FLOW_STATES.broken, failure: STORE_FAILURE }, expectedLines: EXPECTED_DIFF_REVIEW_LINES.broken },
  { name: 'an armed chain renders its own pre-fold sequence and no skip of the ask', probe: { state: FLOW_STATES.armed }, expectedLines: EXPECTED_DIFF_REVIEW_LINES.armed },
  { name: 'a store with no adopted chain keeps the skip and renders no armed sequence', probe: { state: FLOW_STATES.unadopted }, expectedLines: EXPECTED_DIFF_REVIEW_LINES.unarmed },
  { name: 'a broken store proves no chain unarmed, so it renders neither the skip nor the armed sequence', probe: { state: FLOW_STATES.broken, failure: STORE_FAILURE }, expectedLines: EXPECTED_DIFF_REVIEW_LINES.broken },
  { name: 'a probe with no answer never reads as an armed chain', probe: undefined, expectedLines: EXPECTED_DIFF_REVIEW_LINES.unarmed },
];

describe('spec:story-flow/S16 the review-loop block of plan-authoring and plan-execution', () => {
  for (const { name, activity, review, overrideArguments = [], readiness, expectedLines } of reviewCases) {
    it(name, async (testContext) => {
      const project = buildProject(testContext);
      project.writeConfig({ [activity]: { review } });
      assert.deepEqual(await readBlock([activity, ...overrideArguments], { ...project, block: REVIEW_BLOCK, ...readiness }), expectedLines);
    });
  }
  it('plan-authoring keeps the loop, its ask and its one round emission for a lens-only roster that resolves solo with no bridge ready', async (testContext) => {
    const project = buildProject(testContext);
    project.writeConfig({ [AUTHORING]: { review: [REVIEW_LENS] } });
    const lines = await readBlock([AUTHORING], { ...project, block: REVIEW_BLOCK, ...noBridgeReady });
    assert.deepEqual(lines.slice(0, SHARED_LEAD_LENGTH), EXPECTED_SPEC_REVIEW_LINES.slice(0, SHARED_LEAD_LENGTH));
    assert.equal(lines.filter((line) => line.startsWith(ROUND_EMISSION_LEAD)).length, SINGLE_LINE);
  });
  for (const { name, flowSettings = flowBlock, probe, expectedLines } of chainCases) {
    it(name, async (testContext) => {
      const project = buildProject(testContext);
      project.writeConfig({ [EXECUTION]: { review: COUNCIL }, ...flowSettings });
      assert.deepEqual(await readBlock([EXECUTION], { ...project, block: REVIEW_BLOCK, seams: { probeFlowStore: () => probe } }), expectedLines);
    });
  }
});

const EPIC_CASES = [['a reviewed shorthand', REVIEWED], ['a council shorthand', COUNCIL], ['a bridge roster', [CODEX_REVIEW, AGY_REVIEW]], ['a mixed roster', [CODEX_REVIEW, REVIEW_LENS]]];
const EPIC_SLOT_NAMES = ['author', REVIEW_SLOT];
const EPIC_LENS_REVIEW_PATTERN = /^ {2}review: [^\n]*\blens\b/mu;
const emptyEpicFields = [
  ['bridge wrappers', ({ slots }) => slots.review.backends],
  ['a driving contract', ({ slots }) => slots.review.contracts],
  ['a grounding pre-step', ({ groundingPreStep }) => groundingPreStep],
  ['a warning', ({ warnings }) => warnings],
];
const FORBIDDEN_EPIC_TEXTS = ['driving contract', 'Grounding pre-step', 'run every backend every round', 'codex-review plan', 'agy-review plan'];

const assertEpicStructured = (render, label) => {
  assert.equal(render.code, SUCCESS, render.stderr);
  const epicRender = JSON.parse(render.stdout);
  assert.deepEqual(Object.keys(epicRender.slots), EPIC_SLOT_NAMES, 'S17: the epic slot keys changed');
  for (const [field, readField] of emptyEpicFields) assert.deepEqual(readField(epicRender), [], `S17: ${label} still renders ${field}`);
};
const assertEpicHuman = (render, label) => {
  assert.equal(render.code, SUCCESS, render.stderr);
  for (const text of FORBIDDEN_EPIC_TEXTS) assert.ok(!render.stdout.includes(text), `S17: ${label} still renders ${text}`);
  assert.match(render.stdout, EPIC_LENS_REVIEW_PATTERN, `S17: ${label}: the review slot line renders no lens review`);
};

describe('spec:story-flow/S17 procedures epic renders the lens review whatever epic.review resolves to', () => {
  for (const [label, review] of EPIC_CASES) {
    it(`${label}: no bridge wrapper set, driving contract or grounding pre-step, and the lens review renders`, async (testContext) => {
      const project = buildProject(testContext);
      const engine = makeFixedEngine(tierCanon, testContext);
      project.writeConfig({ epic: { review } });
      const inputs = { workingDirectory: project.workingDirectory, engine, ...bothBridgesReady, lens: lensPlaced };
      assertEpicStructured(await run([EPIC, JSON_FLAG], inputs), label);
      assertEpicHuman(await run([EPIC], inputs), label);
    });
  }
});
