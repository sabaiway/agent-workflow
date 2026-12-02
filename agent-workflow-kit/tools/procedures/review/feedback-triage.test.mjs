import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { READY, NEEDS_CLI, NEEDS_SKILL } from '../../detect-backends.mjs';
import { AGY_REVIEW, CODEX_REVIEW, FEEDBACK_TRIAGE, JSON_FLAG, LINE_END, REVIEW_LENS, SUCCESS, buildProject, executorMissing, executorPlaced, lensMissing, lensPlaced, makeFixedEngine, run, surveyLens } from '../harness.test.mjs';

const steps = ['1. Record', '2. Verify', '3. Check', '4. review {recipe}', '5. Rows', '6. Fold'];
const canon = ['# Procedures', '', '## feedback-triage', '', 'Slots: review', '', ...steps, ''].join(LINE_END);
const alwaysLines = ['feedback-record-cli.mjs --check <record> --excerpts <facts>', 'review-rounds-cli.mjs --artifact <record> --activity feedback-triage'];
const bridgeLines = ['codex-review plan <record>', 'agy-review plan <record> --facts @<facts>'];
const forbiddenLines = ['agy-review code', 'grounding/cli.mjs', '--plan', 'fold-scope-cli', 'core-evidence red-proof', 'codex-exec --resume'];
const FIRST_MEMBER_INDEX = 1;
const ROUND_LINES_START = -2;
const NO_BRIDGE_LINE_START = -1;
const FACT = 'the table judges the obligation review-rounds-cli resolves from';
const shorthandCases = [
  [[CODEX_REVIEW], { codex: READY, agy: NEEDS_SKILL }, [bridgeLines[0]]],
  [[AGY_REVIEW], { codex: NEEDS_SKILL, agy: READY }, [bridgeLines[1]]],
  ['council', { codex: READY, agy: READY }, bridgeLines],
  ['council', { codex: NEEDS_CLI, agy: NEEDS_SKILL }, [], true],
];
const rosterCases = [
  {
    review: [CODEX_REVIEW, REVIEW_LENS], setup: { codex: READY, agy: NEEDS_SKILL, lens: lensPlaced },
    present: [bridgeLines[0], 'review-lens — the Agent tool', '<record> plus <facts>', alwaysLines[1]], absent: [bridgeLines[1]],
  },
  {
    review: [CODEX_REVIEW, REVIEW_LENS], setup: { codex: NEEDS_CLI, agy: NEEDS_SKILL, lens: lensPlaced },
    present: ['codex-review — skipped this round', 'review-lens — the Agent tool', alwaysLines[1]], absent: bridgeLines,
  },
  {
    review: [REVIEW_LENS], setup: { codex: NEEDS_SKILL, agy: NEEDS_SKILL, lens: lensPlaced },
    present: ['review-lens — the Agent tool', 'a roster with no bridge mints no receipt'], absent: [...bridgeLines, alwaysLines[1]],
  },
  {
    review: [AGY_REVIEW, REVIEW_LENS], setup: { codex: NEEDS_SKILL, agy: READY, lens: lensMissing },
    present: [bridgeLines[1], 'review-lens — skipped this round', alwaysLines[1]], absent: [bridgeLines[0]],
  },
  {
    review: [CODEX_REVIEW, REVIEW_LENS], setup: { codex: READY, agy: NEEDS_SKILL, lens: lensMissing, vehicle: executorPlaced },
    present: [bridgeLines[0], 'review-lens — skipped this round', alwaysLines[1]], absent: [bridgeLines[1]],
  },
];

const makeFeedbackFixture = (testContext) => {
  const project = buildProject(testContext);
  const engine = makeFixedEngine(canon, testContext);
  return { project, engine };
};
const getViews = async ({ project, engine }, { review, setup }) => {
  const { codex, agy, lens = lensMissing, vehicle = executorMissing } = setup;
  project.writeConfig({ [FEEDBACK_TRIAGE]: { review } });
  const inputs = {
    workingDirectory: project.workingDirectory, engine, codex, agy,
    seams: { surveyExecutorVehicle: () => vehicle, surveyLens: surveyLens({ lens, other: executorMissing }) },
  };
  const human = await run([FEEDBACK_TRIAGE], inputs);
  const jsonRender = await run([FEEDBACK_TRIAGE, JSON_FLAG], inputs);
  assert.equal(human.code, SUCCESS, human.stderr);
  assert.equal(jsonRender.code, SUCCESS, jsonRender.stderr);
  const envelope = JSON.parse(jsonRender.stdout);
  const advice = envelope.feedbackTriage;
  return { human: human.stdout, advice, slots: envelope.slots, views: [human.stdout, advice.join(LINE_END)] };
};

const assertRoundFact = (view, round) => {
  const lines = view.split(LINE_END);
  const index = lines.findIndex((line) => line.includes(alwaysLines[1]));
  if (round) assert.ok(lines[index + 1].includes(FACT));
  else assert.equal(view.includes(FACT), false);
};
const assertShorthandView = (view, expected) => {
  for (const line of [...alwaysLines, ...expected]) assert.ok(view.includes(line), line);
  for (const line of bridgeLines) assert.equal(view.includes(line), expected.includes(line), line);
  for (const line of forbiddenLines) assert.ok(!view.includes(line), line);
  assertRoundFact(view, true);
};
const assertDegraded = ({ human, slots }) => {
  assert.equal(typeof slots.review.reason, 'string');
  assert.ok(slots.review.reason.length > 0);
  const lines = human.split(LINE_END);
  const reasonIndex = lines.findIndex((line) => line.startsWith('      ↳ '));
  const runIndex = lines.findIndex((line) => line.includes('run:  node'));
  assert.ok(reasonIndex >= 0 && runIndex >= 0 && reasonIndex < runIndex);
};
const assertRosterView = (view, { present, absent, round }) => {
  for (const line of present) assert.ok(view.includes(line), line);
  for (const line of absent) assert.ok(!view.includes(line), line);
  assertRoundFact(view, round);
};

describe('feedback-triage advisor [spec:feedback-triage/S13]', () => {
  it('renders only the record-bound review lines for the shorthand rosters', async (testContext) => {
    const fixture = makeFeedbackFixture(testContext);
    for (const [review, setup, expected, degraded = false] of shorthandCases) {
      const { human, advice, slots, views } = await getViews(fixture, { review, setup });
      assert.match(human, /Slots: review/u);
      for (const step of steps) assert.ok(human.includes(step), `verbatim: ${step}`);
      assert.equal(human.match(/^  review:/gmu)?.length, 1);
      assert.doesNotMatch(human, /Autonomy for/u);
      for (const view of views) assertShorthandView(view, expected);
      assert.equal(advice.some((line) => line.includes(alwaysLines[1])), true);
      if (degraded) assertDegraded({ human, slots });
    }
  });

  it("renders one line per roster member — a ready bridge's command, a ready lens's brief, a skipped line for a not-ready member, and no round table for a lens-only roster", async (testContext) => {
    const fixture = makeFeedbackFixture(testContext);
    for (const entry of rosterCases) {
      const { advice, views } = await getViews(fixture, entry);
      const round = entry.present.includes(alwaysLines[1]);
      assert.equal(advice.slice(FIRST_MEMBER_INDEX, round ? ROUND_LINES_START : NO_BRIDGE_LINE_START).length, entry.review.length);
      for (const view of views) assertRosterView(view, { ...entry, round });
    }
  });
});
