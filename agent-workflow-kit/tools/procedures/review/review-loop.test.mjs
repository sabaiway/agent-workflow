import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AGY_REVIEW, AUTHORING, CODEX_REVIEW, EPIC, EXECUTION, GROUNDING_BLOCK, JSON_FLAG, LINE_END, OVERRIDE, REVIEW_LENS, REVIEW_SLOT, SUCCESS, buildProject, councilOverride, emptyFlow, flowConfig, lensPlaced, makeFixedEngine, readBlock, reviewReadinessCases, run, tierCanon, SOLO_REVIEW } from '../harness.test.mjs';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG_REL } from '../../orchestration-config.mjs';

const REVIEW_BLOCK = 'reviewLoop';
const { council: ready, reviewed: singleReady, solo: unavailable } = Object.fromEntries(reviewReadinessCases);
const ECONOMICS_PATTERN = /Review-loop economics/;
const COUNCIL = 'council';
const REVIEWED = 'reviewed';
const PLAN_NAME = 'my-feature.md';
const FINAL_RUN_COMMAND = 'run-gates --final';
const INSTRUMENT_TOKENS = ['degrade', 'commit-guard --check'];
const INSTRUMENT_PATTERNS = [
  ['the proof of an added or changed test by pointer', /\btest a code fold adds or changes\b[^;]*\bproof\b[^;]*\bcode rules' Tests section sets for its kind\b/i],
  ['the red run of a fix that changes checked behaviour', /\bfix that changes checked behaviour\b[^;]*\bred\b[^;]*\bbefore the fix\b/i],
  ['the session record naming that run', /\bsession record\b[^;]*\bnam(?:es|ing)\b[^;]*\brun\b|\brun\b[^;]*\bnamed in the session record\b/i],
];
const RETIRED_PROOF_PATTERN = /red-proof|\bcode fold is shown red\b/i;
const FINDING_ORIGIN = 'finding-origin';
const economicsCases = [
  ['PRINTS the block for council (carries the ≤2-round cap, divergence stop, and the M6 emission)', councilOverride, ready, [ECONOMICS_PATTERN, /≤2 rounds/, /backend divergence/i, /finding-origin tally/, /diff-review/, /self-consistency/]],
  ['PRINTS the block for reviewed (single-backend review still runs the loop economics)', [], singleReady, [/review: reviewed/, ECONOMICS_PATTERN]],
  ['OMITS the block for solo (non-vacuous — the same activity flips when review resolves solo)', [], unavailable, [/review: solo/]],
];

describe('procedures CLI — review-loop economics block (§2.2, M1/M6): prints for reviewed|council, omits solo', () => {
  for (const [name, commandArguments, readiness, patterns] of economicsCases) {
    it(name, async (testContext) => {
      const project = buildProject(testContext);
      const render = await run([AUTHORING, ...commandArguments], { workingDirectory: project.workingDirectory, ...readiness });
      assert.equal(render.code, SUCCESS, render.stderr);
      for (const pattern of patterns) assert.match(render.stdout, pattern);
      if (readiness === unavailable) assert.ok(!ECONOMICS_PATTERN.test(render.stdout), 'solo omits the review-loop economics block');
    });
  }

  it('--json carries the structured reviewLoop counterpart (present for council with no plan-execution instrument on plan-authoring, empty for solo)', async (testContext) => {
    const project = buildProject(testContext);
    const inputs = { workingDirectory: project.workingDirectory };
    const council = JSON.parse((await run([AUTHORING, ...councilOverride, JSON_FLAG], { ...inputs, ...ready })).stdout);
    assert.ok(Array.isArray(council.reviewLoop) && council.reviewLoop.length > 0, 'council carries a non-empty reviewLoop');
    assert.ok(council.reviewLoop.some((line) => line.includes(FINDING_ORIGIN)), 'the M6 per-round emission is in the structured block');
    assert.ok(!council.reviewLoop.some((line) => line.includes(FINAL_RUN_COMMAND)), 'plan-authoring reviewLoop carries no instrument line');
    const solo = JSON.parse((await run([AUTHORING, JSON_FLAG], { ...inputs, ...unavailable })).stdout);
    assert.deepEqual(solo.reviewLoop, [], 'solo → empty reviewLoop');
  });
});

describe('procedures CLI — activity-aware instrument pointer: plan-execution names the D3 loop, plan-authoring never does', () => {
  it('plan-execution (council) names the D3 instruments (degrade / --final / commit-guard) and each kind of proof by pointer, never every fold shown red nor a red-proof record', async (testContext) => {
    const project = buildProject(testContext);
    const inputs = { workingDirectory: project.workingDirectory };
    // The structured reviewLoop is the assertion target: the verbatim canon section names the instruments too, so a bare stdout match could stay green with the bullet deleted.
    const jsonRender = JSON.parse((await run([EXECUTION, ...councilOverride, JSON_FLAG], { ...inputs, ...ready })).stdout);
    const instrumentLine = jsonRender.reviewLoop.find((line) => line.includes(FINAL_RUN_COMMAND));
    assert.ok(instrumentLine, 'plan-execution reviewLoop carries the computed-instrument line');
    for (const token of INSTRUMENT_TOKENS) {
      assert.ok(instrumentLine.includes(token), `the instrument line carries "${token}"`);
    }
    for (const [clause, pattern] of INSTRUMENT_PATTERNS) assert.match(instrumentLine, pattern, `S16: the instrument line lacks ${clause}`);
    assert.doesNotMatch(instrumentLine, RETIRED_PROOF_PATTERN, 'S16: the instrument line still names a red-proof record or shows every code fold red');
  });

  it('plan-authoring (council) does NOT name the plan-execution instruments', async (testContext) => {
    const project = buildProject(testContext);
    const inputs = { workingDirectory: project.workingDirectory };
    const render = await run([AUTHORING, ...councilOverride], { ...inputs, ...ready });
    assert.equal(render.code, SUCCESS, render.stderr);
    assert.ok(!render.stdout.includes(FINAL_RUN_COMMAND), 'plan-authoring must not point at the plan-execution loop instruments');
  });

  it('solo omits the instrument pointer with the whole block (non-vacuous)', async (testContext) => {
    const project = buildProject(testContext);
    const inputs = { workingDirectory: project.workingDirectory };
    // The canon SECTION legitimately names the instruments for plan-execution — the solo invariant lives in the structured ADVICE block, which must be empty.
    const render = JSON.parse((await run([EXECUTION, OVERRIDE, SOLO_REVIEW, JSON_FLAG], { ...inputs, ...ready })).stdout);
    assert.deepEqual(render.reviewLoop, [], 'solo → empty reviewLoop (no instrument pointer)');
  });
});

const REVIEW_ACTIVITIES = [AUTHORING, EXECUTION];
const COUNCIL_CONFIG = { [AUTHORING]: { review: COUNCIL }, [EXECUTION]: { review: COUNCIL } };
const RETIRED_PATTERN = /review-rounds-cli|Round render|the table judges|plan discovery|fixable-bug|inherent-layer-residual|classify every surviving|red-proof/;
const FOLD_ASK_PATTERNS = [
  ['one ask per member', /\bONE ask\b/i],
  ['one ask per round', /\bper round\b/i],
  ["all of the member's findings with their proposed folds", /\ball\b[^;]*\bfindings\b[^;]*\bproposed folds\b/i],
  ['the decision each finding settles', /\beach finding with\b[^.]*\bdecision\b[^.]*\bsettles\b/i],
  ['the exact fold of each finding', /\beach finding with\b[^.]*\bexact fold\b/i],
  ['every place the search found', /\beach finding with\b[^.]*\bevery place\b(?=[^.]*\bsearch\b)(?=[^.]*\bfound\b)/i],
];
const FOLD_ASK_ORDER = ['ASK', 'WAIT', 'READ', 'accepted or corrected'];
const FOLD_ASK_TOKENS = ['raised by a review member (a bridge backend or a placed lens)', ...FOLD_ASK_ORDER, 'agy-review --continue --decided @f', 'codex-review plan <consult-brief>', 'a placed lens: re-dispatch the same lens vehicle', 'replacement invariant', 'A self-review finding, or any finding when no review member ran, is folded directly'];
const FOLD_ASK_LEAD = 'Before every fold';
const CAP_LEAD = '≤2 rounds';
const PLAN_REVIEW_PATTERN = /\bplan[- ]review\b/i;
const EXCERPT_LENGTH = 80;
const CAP_PATTERNS = [['a surviving blocker or major', /\bsurviving blocker or major\b/i], ['one fold', /\bone fold\b|\bfolded once\b/i], ['an acceptance invariant', /\bacceptance invariant\b/i], ['the diff', /\bdiff\b/i], ['the fold ask', /\bfold ask\b/i], ["its raiser's re-read", /\braiser's re-read\b/i], ['the maintainer', /\bmaintainer\b/i]];
const sourceCases = [
  ['config council', [], ready],
  ['override', councilOverride, ready],
  ['degraded to reviewed', [], singleReady],
  ['degraded to solo', [], unavailable],
];
const ROSTERS = [[CODEX_REVIEW, AGY_REVIEW], [CODEX_REVIEW, REVIEW_LENS], [REVIEW_LENS]];
const SPEC_REVIEW_LINE = '  then: agy-review plan <spec-review-file> --facts @/tmp/review-facts.md';

const ROUND_RENDER_COMMAND = 'review-rounds-cli';
const LAST_ROUND_PATTERN = /\blast round\b/i;
const RE_READ_PATTERN = /\bre-read/i;
const RECHECK_LEAD_PATTERN = /\bre-check/i;
const ONLY_THE_MOVE_PATTERN = /reads only the move/i;
const FACTS_FLAG_TEXT = '--constraints --autonomy --rules';
const PLAN_FILE_REVIEW_PATTERN = /agy-review plan docs\/plans\//u;
const CHAIN_LEAD = '  chain: UNARMED';
const NO_FLOW_STORE_PATTERN = /no flow store file yet/;
const ARMING_COMMAND_PATTERN = /flow-writer|adoption <plan-file>|arms it/;
const ROUND_EMISSION_LEAD = 'Each round MUST emit';
const RECHECK_PATTERNS = [
  /\bmov(?:es|ed)\b/, /\bevery member\b/, /\blens\b/,
  /reads the move/i, /diff from the tree (?:it|they) judged to the staged tree/i,
  /every first-level file[^.]*move changes[^.]*whole/i, /with the (?:decided )?register/i,
];
const OLD_RULES_PATTERN = /effective[^.]*rules files|--rules/i;

const assertFoldAsk = (ask, activity) => {
  for (const [reason, pattern] of FOLD_ASK_PATTERNS) assert.match(ask, pattern, `S16: ${activity} fold ask lacks ${reason}`);
  for (const token of FOLD_ASK_TOKENS) assert.ok(ask.includes(token), `S16: ${activity} fold ask names ${token}`);
  const positions = FOLD_ASK_ORDER.map((token) => ask.indexOf(token));
  assert.deepEqual(positions, [...positions].sort((left, right) => left - right), `S16: ${activity} fold ask order`);
};
const assertCap = (loop, activity) => {
  const cap = loop.find((line) => line.includes(CAP_LEAD));
  for (const [reason, pattern] of CAP_PATTERNS) assert.match(cap, pattern, `S16: ${activity} two-round bullet lacks ${reason}`);
  for (const line of loop) assert.doesNotMatch(line, PLAN_REVIEW_PATTERN, `S16: ${activity} still names a plan review: ${line.slice(0, EXCERPT_LENGTH)}`);
};
const assertNoRetired = (lines, label) => {
  assert.ok(lines.some((line) => line.includes(FOLD_ASK_LEAD)), `S16: ${label} renders no review-loop block`);
  for (const line of lines) assert.doesNotMatch(line, RETIRED_PATTERN, `S16: ${label} still renders a retired instrument: ${line.slice(0, EXCERPT_LENGTH)}`);
};
const assertSourceCases = async (project, activity) => {
  for (const [label, commandArguments, readiness] of sourceCases) {
    assertNoRetired(await readBlock([activity, ...commandArguments], { ...project, block: REVIEW_BLOCK, ...readiness }), `${activity} ${label}`);
  }
};
const assertRoster = async (project, review) => {
  project.writeConfig({ [AUTHORING]: { review }, [EXECUTION]: { review } });
  for (const activity of REVIEW_ACTIVITIES) {
    assertNoRetired(await readBlock([activity], { ...project, block: REVIEW_BLOCK, ...ready }), `${activity} roster ${review.join('+')}`);
  }
};
describe('spec:story-flow/S16 the review-loop block renders the fold ask, the last-round re-read and the re-check; no round render, cap triage, plan review or red-proof record', () => {
  it('renders one fold ask per member per round before the edit, each finding with its decision, fold and places found, never the finding and its fold alone', async (testContext) => {
    const project = buildProject(testContext);
    for (const activity of REVIEW_ACTIVITIES) {
      const ask = (await readBlock([activity, ...councilOverride], { ...project, block: REVIEW_BLOCK, ...ready })).find((line) => line.includes(FOLD_ASK_LEAD));
      assertFoldAsk(ask, activity);
    }
  });
  it('renders the last-round re-read for both activities and the re-check, every member and the lens included, for plan-execution alone', async (testContext) => {
    const project = buildProject(testContext);
    for (const activity of REVIEW_ACTIVITIES) {
      assert.ok((await readBlock([activity, ...councilOverride], { ...project, block: REVIEW_BLOCK, ...ready })).some((line) => LAST_ROUND_PATTERN.test(line) && RE_READ_PATTERN.test(line)), `S16: ${activity} renders no last-round re-read`);
    }
    const recheckLine = (await readBlock([EXECUTION, ...councilOverride], { ...project, block: REVIEW_BLOCK, ...ready })).find((line) => RECHECK_LEAD_PATTERN.test(line));
    for (const pattern of RECHECK_PATTERNS) assert.match(recheckLine, pattern, `S16: the plan-execution re-check line lacks ${pattern}`);
    assert.doesNotMatch(recheckLine, ONLY_THE_MOVE_PATTERN);
    assert.ok(!(await readBlock([AUTHORING, ...councilOverride], { ...project, block: REVIEW_BLOCK, ...ready })).some((line) => RECHECK_LEAD_PATTERN.test(line)), 'S16: plan-authoring renders a re-check');
  });
  it("its two-round bullet sends a surviving blocker or major to one fold through the fold ask and its raiser's re-read, or to the maintainer, and names no plan review", async (testContext) => {
    const project = buildProject(testContext);
    for (const activity of REVIEW_ACTIVITIES) assertCap(await readBlock([activity, ...councilOverride], { ...project, block: REVIEW_BLOCK, ...ready }), activity);
  });
  it('names no round render, cap triage or red-proof record under any source or roster (spec:plan-review-loop/S19)', async (testContext) => {
    const project = buildProject(testContext);
    project.addPlan(PLAN_NAME);
    project.writeConfig(COUNCIL_CONFIG);
    for (const activity of REVIEW_ACTIVITIES) await assertSourceCases(project, activity);
    rmSync(join(project.workingDirectory, CONFIG_REL), { force: true });
    assertNoRetired(await readBlock([AUTHORING], { ...project, block: REVIEW_BLOCK, ...ready }), 'silent computed default');
    for (const review of ROSTERS) await assertRoster(project, review);
    assert.ok(!(await run([AUTHORING], { workingDirectory: project.workingDirectory, ...ready })).stdout.includes(ROUND_RENDER_COMMAND), 'S16: the human render still names the round render');
  });
  it('its agy grounding pre-step for plan-authoring reviews the spec review file', async (testContext) => {
    const project = buildProject(testContext);
    project.writeConfig({ [AUTHORING]: { review: COUNCIL } });
    assert.ok((await readBlock([AUTHORING], { ...project, block: GROUNDING_BLOCK, ...ready })).includes(SPEC_REVIEW_LINE), 'S16: with no plan in flight the agy review is not of the spec review file');
    project.addPlan(PLAN_NAME);
    const groundingLines = await readBlock([AUTHORING], { ...project, block: GROUNDING_BLOCK, ...ready });
    assert.ok(groundingLines.some((line) => line.includes(FACTS_FLAG_TEXT)));
    assert.ok(groundingLines.includes(SPEC_REVIEW_LINE), 'S16: with a plan in flight the agy review is not of the spec review file');
    assert.ok(!groundingLines.some((line) => PLAN_FILE_REVIEW_PATTERN.test(line)), 'S16: the agy review still reads the plan file');
  });
  it('the unarmed chain line names no command that arms the chain', async (testContext) => {
    const project = buildProject(testContext);
    project.writeConfig({ flow: flowConfig });
    const render = await run([EXECUTION], { workingDirectory: project.workingDirectory, ...ready, seams: { probeFlowStore: () => emptyFlow } });
    assert.equal(render.code, SUCCESS, render.stderr);
    const chain = render.stdout.split(LINE_END).find((line) => line.startsWith(CHAIN_LEAD));
    assert.match(chain, NO_FLOW_STORE_PATTERN, 'S16: the unarmed chain line is gone');
    assert.doesNotMatch(chain, ARMING_COMMAND_PATTERN, 'S16: the unarmed chain line still names the arming command');
  });
});

it('a lens-only roster still renders the review-loop block with the consult line', async (testContext) => {
  const project = buildProject(testContext);
  project.writeConfig({ [AUTHORING]: { review: [REVIEW_LENS] } });
  const reviewLoop = await readBlock([AUTHORING], { ...project, block: REVIEW_BLOCK, ...unavailable });
  assert.ok(reviewLoop.some((line) => line.includes(FOLD_ASK_LEAD)), 'the consult line renders for a roster');
  assert.ok(reviewLoop.some((line) => line.includes(ROUND_EMISSION_LEAD)), 'the round emission renders for a roster');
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
      const inputs = { workingDirectory: project.workingDirectory, engine, ...ready, lens: lensPlaced };
      assertEpicStructured(await run([EPIC, JSON_FLAG], inputs), label);
      assertEpicHuman(await run([EPIC], inputs), label);
    });
  }
});

for (const activity of REVIEW_ACTIVITIES) {
  it(`${activity} review loop carries no rules brief`, async (testContext) => {
    const project = buildProject(testContext);
    const lines = await readBlock([activity, ...councilOverride], { ...project, block: REVIEW_BLOCK, ...ready });
    assert.match(lines[0], ECONOMICS_PATTERN);
    for (const line of lines) assert.doesNotMatch(line, OLD_RULES_PATTERN);
  });
}
