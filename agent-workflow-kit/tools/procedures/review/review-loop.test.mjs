import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { READY, NEEDS_SKILL } from '../../detect-backends.mjs';
import { AGY_REVIEW, AUTHORING, CODEX_REVIEW, EPIC, EXECUTION, FEEDBACK_TRIAGE, GROUNDING_BLOCK, JSON_FLAG, LINE_END, OVERRIDE, REVIEW_LENS, REVIEW_SLOT, SUCCESS, buildProject, councilOverride, emptyFlow, flowConfig, lensPlaced, makeFixedEngine, readBlock, reviewReadinessCases, run, tierCanon, SOLO_REVIEW } from '../harness.test.mjs';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG_REL } from '../../orchestration-config.mjs';

const REVIEW_BLOCK = 'reviewLoop';
const { council: ready, reviewed: singleReady, solo: unavailable } = Object.fromEntries(reviewReadinessCases);
const economicsPattern = /Review-loop economics/;

describe('procedures CLI — review-loop economics block (§2.2, M1/M6): prints for reviewed|council, omits solo', () => {
  const economicsCases = [
    ['PRINTS the block for council (carries the ≤2-round cap, divergence stop, and the M6 emission)', councilOverride, ready, [economicsPattern, /≤2 rounds/, /backend divergence/i, /finding-origin tally/, /diff-review/, /self-consistency/]],
    ['PRINTS the block for reviewed (single-backend review still runs the loop economics)', [], singleReady, [/review: reviewed/, economicsPattern]],
    ['OMITS the block for solo (non-vacuous — the same activity flips when review resolves solo)', [], unavailable, [/review: solo/]],
  ];
  for (const [name, commandArguments, readiness, patterns] of economicsCases) {
    it(name, async (testContext) => {
      const project = buildProject(testContext);
      const render = await run([AUTHORING, ...commandArguments], { workingDirectory: project.workingDirectory, ...readiness });
      assert.equal(render.code, SUCCESS, render.stderr);
      for (const pattern of patterns) assert.match(render.stdout, pattern);
      if (readiness === unavailable) assert.ok(!economicsPattern.test(render.stdout), 'solo omits the review-loop economics block');
    });
  }

  it('--json carries the structured reviewLoop counterpart (present for council, empty for solo)', async (testContext) => {
    const project = buildProject(testContext);
    const inputs = { workingDirectory: project.workingDirectory };
    const council = JSON.parse((await run([AUTHORING, ...councilOverride, JSON_FLAG], { ...inputs, codex: READY, agy: READY })).stdout);
    assert.ok(Array.isArray(council.reviewLoop) && council.reviewLoop.length > 0, 'council carries a non-empty reviewLoop');
    assert.ok(council.reviewLoop.some((line) => /finding-origin/.test(line)), 'the M6 per-round emission is in the structured block');
    const solo = JSON.parse((await run([AUTHORING, JSON_FLAG], { ...inputs, codex: NEEDS_SKILL, agy: NEEDS_SKILL })).stdout);
    assert.deepEqual(solo.reviewLoop, [], 'solo → empty reviewLoop');
  });

  it('prints for plan-execution too when its review slot resolves council (not only plan-authoring)', async (testContext) => {
    const project = buildProject(testContext);
    const inputs = { workingDirectory: project.workingDirectory };
    const render = await run([EXECUTION, ...councilOverride], { ...inputs, codex: READY, agy: READY });
    assert.match(render.stdout, economicsPattern);
  });
});

describe('procedures CLI — activity-aware instrument pointer: plan-execution names the D3 loop, plan-authoring never does', () => {
  it('plan-execution (council) names the D3 instruments (degrade / --final / commit-guard) and no red-proof record', async (testContext) => {
    const project = buildProject(testContext);
    const inputs = { workingDirectory: project.workingDirectory };
    // The structured reviewLoop is the assertion target: the verbatim canon section names the instruments too, so a bare stdout match could stay green with the bullet deleted.
    const jsonRender = JSON.parse((await run([EXECUTION, ...councilOverride, JSON_FLAG], { ...inputs, codex: READY, agy: READY })).stdout);
    const instrumentLine = jsonRender.reviewLoop.find((line) => line.includes('run-gates --final'));
    assert.ok(instrumentLine, 'plan-execution reviewLoop carries the computed-instrument line');
    for (const token of ['degrade', 'commit-guard --check']) {
      assert.ok(instrumentLine.includes(token), `the instrument line carries "${token}"`);
    }
    assert.doesNotMatch(instrumentLine, /red-proof/, 'the instrument line still names a red-proof record');
  });

  it('plan-authoring (council) does NOT name the plan-execution instruments', async (testContext) => {
    const project = buildProject(testContext);
    const inputs = { workingDirectory: project.workingDirectory };
    const render = await run([AUTHORING, ...councilOverride], { ...inputs, codex: READY, agy: READY });
    assert.equal(render.code, SUCCESS, render.stderr);
    assert.ok(!render.stdout.includes('run-gates --final'), 'plan-authoring must not point at the plan-execution loop instruments');
  });

  it('solo omits the instrument pointer with the whole block (non-vacuous)', async (testContext) => {
    const project = buildProject(testContext);
    const inputs = { workingDirectory: project.workingDirectory };
    // The canon SECTION legitimately names the instruments for plan-execution — the solo invariant lives in the structured ADVICE block, which must be empty.
    const render = JSON.parse((await run([EXECUTION, OVERRIDE, SOLO_REVIEW, JSON_FLAG], { ...inputs, codex: READY, agy: READY })).stdout);
    assert.deepEqual(render.reviewLoop, [], 'solo → empty reviewLoop (no instrument pointer)');
  });

  it('--json reviewLoop mirrors the activity split (instrument line present for plan-execution, absent for plan-authoring)', async (testContext) => {
    const project = buildProject(testContext);
    const inputs = { workingDirectory: project.workingDirectory };
    const execution = JSON.parse((await run([EXECUTION, ...councilOverride, JSON_FLAG], { ...inputs, codex: READY, agy: READY })).stdout);
    assert.ok(execution.reviewLoop.some((line) => /run-gates --final/.test(line)), 'plan-execution reviewLoop carries the instrument line');
    const authoring = JSON.parse((await run([AUTHORING, ...councilOverride, JSON_FLAG], { ...inputs, codex: READY, agy: READY })).stdout);
    assert.ok(!authoring.reviewLoop.some((line) => /run-gates --final/.test(line)), 'plan-authoring reviewLoop carries no instrument line');
  });
});

const reviewActivities = [AUTHORING, EXECUTION];
const councilConfig = { [AUTHORING]: { review: 'council' }, [EXECUTION]: { review: 'council' } };
const retiredPattern = /review-rounds-cli|Round render|the table judges|plan discovery|fixable-bug|inherent-layer-residual|classify every surviving|red-proof/;
const foldAskPatterns = [['one ask per member', /\bONE ask\b/i], ['one ask per round', /\bper round\b/i], ["all of the member's findings with their proposed folds", /\ball\b[^;]*\bfindings\b[^;]*\bproposed folds\b/i]];
const foldAskTokens = ['raised by a review member (a bridge backend or a placed lens)', 'ASK', 'WAIT', 'READ', 'accepted or corrected', 'agy-review --continue --decided @f', 'codex-review plan <consult-brief>', 'a placed lens: re-dispatch the same lens vehicle', 'replacement invariant', 'A self-review finding, or any finding when no review member ran, is folded directly'];
const capPatterns = [['a surviving blocker or major', /\bsurviving blocker or major\b/i], ['one fold', /\bone fold\b|\bfolded once\b/i], ['an acceptance invariant', /\bacceptance invariant\b/i], ['the diff', /\bdiff\b/i], ['the fold ask', /\bfold ask\b/i], ["its raiser's re-read", /\braiser's re-read\b/i], ['the maintainer', /\bmaintainer\b/i]];
const sourceCases = [
  ['config council', [], ready],
  ['override', councilOverride, ready],
  ['degraded to reviewed', [], singleReady],
  ['degraded to solo', [], unavailable],
];
const rosters = [[CODEX_REVIEW, AGY_REVIEW], [CODEX_REVIEW, REVIEW_LENS], [REVIEW_LENS]];
const SPEC_REVIEW_LINE = '  then: agy-review plan <spec-review-file> --facts @/tmp/review-facts.md';

const assertFoldAsk = (ask, activity) => {
  for (const [reason, pattern] of foldAskPatterns) assert.match(ask, pattern, `S16: ${activity} fold ask lacks ${reason}`);
  for (const token of foldAskTokens) assert.ok(ask.includes(token), `S16: ${activity} fold ask names ${token}`);
  assert.ok(ask.indexOf('ASK') < ask.indexOf('WAIT') && ask.indexOf('WAIT') < ask.indexOf('READ') && ask.indexOf('READ') < ask.indexOf('accepted or corrected'), `S16: ${activity} fold ask order`);
};
const assertCap = (loop, activity) => {
  const cap = loop.find((line) => line.includes('≤2 rounds')) ?? '';
  for (const [reason, pattern] of capPatterns) assert.match(cap, pattern, `S16: ${activity} two-round bullet lacks ${reason}`);
  for (const line of loop) assert.doesNotMatch(line, /\bplan[- ]review\b/i, `S16: ${activity} still names a plan review: ${line.slice(0, 60)}`);
};
const assertNoRetired = (lines, label) => {
  assert.ok(lines.some((line) => line.includes('Before every fold')), `S16: ${label} renders no review-loop block`);
  for (const line of lines) assert.doesNotMatch(line, retiredPattern, `S16: ${label} still renders a retired instrument: ${line.slice(0, 80)}`);
};
const assertSourceCases = async (project, activity) => {
  for (const [label, commandArguments, readiness] of sourceCases) {
    assertNoRetired(await readBlock([activity, ...commandArguments], { ...project, block: REVIEW_BLOCK, ...readiness }), `${activity} ${label}`);
  }
};
const assertRoster = async (project, review) => {
  project.writeConfig({ [AUTHORING]: { review }, [EXECUTION]: { review } });
  for (const activity of reviewActivities) {
    assertNoRetired(await readBlock([activity], { ...project, block: REVIEW_BLOCK, ...ready }), `${activity} roster ${review.join('+')}`);
  }
};
describe('spec:story-flow/S16 the review-loop block renders the fold ask, the last-round re-read and the re-check; no round render, cap triage, plan review or red-proof record', () => {
  it('renders one fold ask per member per round, carrying all of its findings with their proposed folds, before the edit', async (testContext) => {
    const project = buildProject(testContext);
    for (const activity of reviewActivities) {
      const ask = (await readBlock([activity, ...councilOverride], { ...project, block: REVIEW_BLOCK, ...ready })).find((line) => line.includes('Before every fold')) ?? '';
      assertFoldAsk(ask, activity);
    }
  });
  it('renders the last-round re-read for both activities and the re-check, every member and the lens included, for plan-execution alone', async (testContext) => {
    const project = buildProject(testContext);
    for (const activity of reviewActivities) {
      assert.ok((await readBlock([activity, ...councilOverride], { ...project, block: REVIEW_BLOCK, ...ready })).some((line) => /\blast round\b/i.test(line) && /\bre-read/i.test(line)), `S16: ${activity} renders no last-round re-read`);
    }
    const recheck = (await readBlock([EXECUTION, ...councilOverride], { ...project, block: REVIEW_BLOCK, ...ready })).find((line) => /\bre-check/i.test(line)) ?? '';
    assert.match(recheck, /\bmov(es|ed)\b/, 'S16: plan-execution renders no re-check of a moved staged tree');
    assert.match(recheck, /\bevery member\b/, 'S16: the re-check is not run by every member');
    assert.match(recheck, /\blens\b/, 'S16: the re-check leaves the lens out');
    assert.ok(!(await readBlock([AUTHORING, ...councilOverride], { ...project, block: REVIEW_BLOCK, ...ready })).some((line) => /\bre-check/i.test(line)), 'S16: plan-authoring renders a re-check');
  });
  it("its two-round bullet sends a surviving blocker or major to one fold through the fold ask and its raiser's re-read, or to the maintainer, and names no plan review", async (testContext) => {
    const project = buildProject(testContext);
    for (const activity of reviewActivities) assertCap(await readBlock([activity, ...councilOverride], { ...project, block: REVIEW_BLOCK, ...ready }), activity);
  });
  it('names no round render, cap triage or red-proof record under any source or roster (spec:plan-review-loop/S19)', async (testContext) => {
    const project = buildProject(testContext);
    project.addPlan('my-feature.md');
    project.writeConfig(councilConfig);
    for (const activity of reviewActivities) await assertSourceCases(project, activity);
    rmSync(join(project.workingDirectory, CONFIG_REL), { force: true });
    assertNoRetired(await readBlock([AUTHORING], { ...project, block: REVIEW_BLOCK, ...ready }), 'silent computed default');
    for (const review of rosters) await assertRoster(project, review);
    assert.ok(!(await run([AUTHORING], { workingDirectory: project.workingDirectory, ...ready })).stdout.includes('review-rounds-cli'), 'S16: the human render still names the round render');
  });
  it('its agy grounding pre-step for plan-authoring reviews the spec review file', async (testContext) => {
    const project = buildProject(testContext);
    project.writeConfig({ [AUTHORING]: { review: 'council' } });
    assert.ok((await readBlock([AUTHORING], { ...project, block: GROUNDING_BLOCK, ...ready })).includes(SPEC_REVIEW_LINE), 'S16: with no plan in flight the agy review is not of the spec review file');
    project.addPlan('my-feature.md');
    const groundingLines = await readBlock([AUTHORING], { ...project, block: GROUNDING_BLOCK, ...ready });
    assert.ok(groundingLines.includes(SPEC_REVIEW_LINE), 'S16: with a plan in flight the agy review is not of the spec review file');
    assert.ok(!groundingLines.some((line) => /agy-review plan docs\/plans\//u.test(line)), 'S16: the agy review still reads the plan file');
  });
  it('the unarmed chain line names no command that arms the chain', async (testContext) => {
    const project = buildProject(testContext);
    project.writeConfig({ flow: flowConfig });
    const render = await run([EXECUTION], { workingDirectory: project.workingDirectory, ...ready, seams: { probeFlowStore: () => emptyFlow } });
    assert.equal(render.code, SUCCESS, render.stderr);
    const chain = render.stdout.split(LINE_END).find((line) => line.startsWith('  chain: UNARMED')) ?? '';
    assert.match(chain, /no flow store file yet/, 'S16: the unarmed chain line is gone');
    assert.doesNotMatch(chain, /flow-writer|adoption <plan-file>|arms it/, 'S16: the unarmed chain line still names the arming command');
  });
});

it('a lens-only roster still renders the review-loop block with the consult line', async (testContext) => {
  const project = buildProject(testContext);
  project.writeConfig({ [AUTHORING]: { review: [REVIEW_LENS] } });
  const reviewLoop = await readBlock([AUTHORING], { ...project, block: REVIEW_BLOCK, ...unavailable });
  assert.ok(reviewLoop.some((line) => line.includes('Before every fold')), 'the consult line renders for a roster');
  assert.ok(reviewLoop.some((line) => line.includes('Each round MUST emit')), 'the round emission renders for a roster');
});

const epicCases = [['a reviewed shorthand', 'reviewed'], ['a council shorthand', 'council'], ['a bridge roster', [CODEX_REVIEW, AGY_REVIEW]], ['a mixed roster', [CODEX_REVIEW, REVIEW_LENS]]];
const forbiddenEpicText = ['driving contract', 'Grounding pre-step', 'run every backend every round', 'codex-review plan', 'agy-review plan'];

const assertEpicStructured = (render, label) => {
  assert.equal(render.code, SUCCESS, render.stderr);
  const { slots, groundingPreStep, warnings } = JSON.parse(render.stdout);
  assert.deepEqual(Object.keys(slots), ['author', REVIEW_SLOT], 'S17: the epic slot keys changed');
  for (const [field, content] of [['bridge wrappers', slots.review.backends], ['a driving contract', slots.review.contracts], ['a grounding pre-step', groundingPreStep], ['a warning', warnings]]) assert.deepEqual(content, [], `S17: ${label} still renders ${field}`);
};
const assertEpicHuman = (render, label) => {
  assert.equal(render.code, SUCCESS, render.stderr);
  for (const text of forbiddenEpicText) assert.ok(!render.stdout.includes(text), `S17: ${label} still renders ${text}`);
  assert.match(render.stdout, /^ {2}review: [^\n]*\blens\b/mu, `S17: ${label}: the review slot line renders no lens review`);
};

describe('spec:story-flow/S17 procedures epic renders the lens review whatever epic.review resolves to', () => {
  for (const [label, review] of epicCases) {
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

const rulesBullet = /grounding.*--rules/;
const rulePatterns = [/every member/i, /effective code.rules/i, /codex.*focus/i, /lens.*brief/i, rulesBullet];
const ruleCases = reviewActivities.flatMap((activity) => ['council', [CODEX_REVIEW, AGY_REVIEW, REVIEW_LENS]].map((review) => ({ activity, review })));

const checkReview = async (project, { activity, review }) => {
  project.writeConfig({ [activity]: { review } });
  const render = await run([activity, JSON_FLAG], { workingDirectory: project.workingDirectory, ...ready, seams: { surveyLens: () => lensPlaced } });
  assert.equal(render.code, SUCCESS, render.stderr);
  return JSON.parse(render.stdout);
};

describe("spec:review-roster/S18 procedures renders, for plan-authoring and plan-execution with a shorthand and a roster slot alike, the rules bullet right after the review-loop heading, naming the codex focus text, the lens brief and grounding --rules, no such bullet for epic or feedback-triage, and the grounding pre-step's run line carrying --rules", () => {
  for (const { activity, review } of ruleCases) {
    it(`${activity} ${[review].flat().join('+')} names the rules in the first review bullet and grounding command`, async (testContext) => {
      const { reviewLoop, groundingPreStep } = await checkReview(buildProject(testContext), { activity, review });
      assert.match(reviewLoop[0], /Review-loop/);
      const bullet = reviewLoop[1];
      for (const pattern of rulePatterns) assert.match(bullet, pattern);
      assert.ok(groundingPreStep.some((line) => /--constraints --autonomy --rules/.test(line)));
    });
  }
  it('the rules bullet does not enter epic or feedback-triage', async (testContext) => {
    for (const activity of [EPIC, FEEDBACK_TRIAGE]) {
      const envelope = await checkReview(buildProject(testContext), { activity, review: [CODEX_REVIEW, REVIEW_LENS] });
      assert.doesNotMatch(JSON.stringify(envelope), rulesBullet);
    }
  });
});
