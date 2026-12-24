import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AGY_MANIFEST_PATH } from '../../../scripts/sync-mirrors/index.mjs';
import { EXPECTED_DIFF_REVIEW_LINES, EXPECTED_EPIC_REVIEW_LINES, EXPECTED_RULES_BRIEF, EXPECTED_SPEC_REVIEW_LINES } from './expected-lines.test.mjs';
import { AUTHORING, EPIC, EXECUTION, FEEDBACK_TRIAGE, HELP_FLAG, JSON_FLAG, LINE_END, RELATIVE_COMMAND, buildParityProject, run, tokenize } from './harness.test.mjs';
import { parityCases } from './parity-fixture.test.mjs';

const TEXT_ENCODING = 'utf8';
const REPOSITORY_FROM_HERE = '../../../';
const agyManifest = JSON.parse(readFileSync(new URL(`${REPOSITORY_FROM_HERE}${AGY_MANIFEST_PATH}`, import.meta.url), TEXT_ENCODING));
const agyReviewContract = agyManifest.roles.review.contract;
const [agyTransportNote, , agyBannerNote] = agyReviewContract.notes;
const agyRetiredSetting = agyManifest.settings.find((setting) => setting.retired);

const CAPTURED_TEXT_REPLACEMENTS = Object.freeze([
  ['grounding.mjs', 'grounding/cli.mjs'],
  ["the orchestrator's own shell form is ONE plain pipeline", 'a command an allow rule approves is issued as ONE plain pipeline'],
  ['(each write is its own prompt)', '(each gated write is its own prompt)'],
]);
const agyLineReplacements = [
  { beginning: 'grounded review — agy reads', incoming: agyReviewContract.grounding },
  { beginning: 'transport: every review dispatch', incoming: agyTransportNote },
  { beginning: 'the review posture banner appends a banner-only source=model:<s> field', incoming: agyBannerNote },
  { beginning: 'the --add-dir offload is retired', incoming: agyRetiredSetting.retired },
];
const COMMAND_TOKEN = 'node <command> ';
const NEW_COMMAND = `node ${RELATIVE_COMMAND} `;
const RULES_BRIEF_ACTIVITIES = Object.freeze([AUTHORING, EXECUTION]);
const REVIEW_LOOP_KEY = 'reviewLoop';
const RULES_BRIEF_KEY = 'rulesBrief';
const HUMAN_SUFFIX = /-human$/u;
const JSON_SUFFIX = '-json';
const JSON_INDENT = 2;
const BLOCKS_AFTER_RULES_BRIEF = Object.freeze([REVIEW_LOOP_KEY, 'foldScope', 'specCheck', 'robustnessBrief', 'costLanes']);
const JSON_QUOTE = '"';
const EMPTY_TEXT = '';
const expectedReviewLoops = Object.freeze({
  [AUTHORING]: EXPECTED_SPEC_REVIEW_LINES,
  [EXECUTION]: EXPECTED_DIFF_REVIEW_LINES.unarmed,
  [FEEDBACK_TRIAGE]: EXPECTED_SPEC_REVIEW_LINES,
  [EPIC]: EXPECTED_EPIC_REVIEW_LINES,
});

const isStructured = (parityCase) => parityCase.arguments.includes(JSON_FLAG);

const replaceAgyLine = (line, structured) => {
  const replacement = agyLineReplacements.find(({ beginning }) => line.includes(beginning));
  if (!replacement) return line;
  const prefix = line.slice(0, line.indexOf(replacement.beginning));
  if (!structured) return `${prefix}${replacement.incoming}`;
  const suffix = line.slice(line.lastIndexOf(JSON_QUOTE) + JSON_QUOTE.length);
  return `${prefix}${JSON.stringify(replacement.incoming).slice(JSON_QUOTE.length)}${suffix}`;
};

const reviseCapturedText = (parityCase) => CAPTURED_TEXT_REPLACEMENTS
  .reduce((stdout, [outgoing, incoming]) => stdout.replaceAll(outgoing, incoming), parityCase.answer.stdout)
  .split(LINE_END)
  .map((line) => replaceAgyLine(line, isStructured(parityCase)))
  .join(LINE_END);

const readPairedEnvelope = (parityCase) => {
  const pairedId = parityCase.id.replace(HUMAN_SUFFIX, JSON_SUFFIX);
  return JSON.parse(reviseCapturedText(parityCases.find((candidate) => candidate.id === pairedId)));
};

const reviseReviewLoop = (envelope) => {
  if (!envelope.reviewLoop.length) return envelope;
  return { ...envelope, [REVIEW_LOOP_KEY]: expectedReviewLoops[envelope.activity] };
};

const insertRulesBrief = (envelope) => {
  const rulesBrief = RULES_BRIEF_ACTIVITIES.includes(envelope.activity) ? EXPECTED_RULES_BRIEF : [];
  return Object.fromEntries(Object.entries(envelope).flatMap(([key, field]) =>
    (key === REVIEW_LOOP_KEY ? [[RULES_BRIEF_KEY, rulesBrief], [key, field]] : [[key, field]])));
};

const replaceHumanBlock = (text, { outgoing, incoming }) => {
  const outgoingText = outgoing.join(LINE_END);
  assert.ok(text.includes(outgoingText), `the captured render lacks the block to replace: ${outgoingText}`);
  return text.replace(outgoingText, () => incoming.join(LINE_END));
};

const reviseHumanReviewLoop = (text, envelope) => {
  if (!envelope.reviewLoop.length) return text;
  return replaceHumanBlock(text, { outgoing: envelope.reviewLoop, incoming: reviseReviewLoop(envelope).reviewLoop });
};

const insertHumanRulesBrief = (text, envelope) => {
  if (!RULES_BRIEF_ACTIVITIES.includes(envelope.activity)) return text;
  const followingBlock = BLOCKS_AFTER_RULES_BRIEF.map((key) => envelope[key]).find((lines) => lines.length);
  return replaceHumanBlock(text, { outgoing: followingBlock, incoming: [...EXPECTED_RULES_BRIEF, EMPTY_TEXT, ...followingBlock] });
};

const composeExpectedStdout = (parityCase) => {
  const captured = reviseCapturedText(parityCase);
  if (captured === EMPTY_TEXT) return captured;
  if (parityCase.arguments.includes(HELP_FLAG)) return captured.replace(COMMAND_TOKEN, NEW_COMMAND);
  if (isStructured(parityCase)) return JSON.stringify(insertRulesBrief(reviseReviewLoop(JSON.parse(captured))), null, JSON_INDENT);
  const envelope = readPairedEnvelope(parityCase);
  return insertHumanRulesBrief(reviseHumanReviewLoop(captured, envelope), reviseReviewLoop(envelope));
};

describe('spec:procedures/S12 both renders preserve the replaced render except the named differences, the rules brief of spec:review-roster/S18 among them', () => {
  for (const parityCase of parityCases) {
    it(parityCase.id, async (testContext) => {
      const { inputs } = buildParityProject(parityCase.project, testContext);
      const answer = await run(parityCase.arguments, inputs);
      assert.deepEqual(
        { code: answer.code, stdout: tokenize(answer.stdout, inputs), stderr: tokenize(answer.stderr, inputs) },
        { code: parityCase.answer.code, stdout: composeExpectedStdout(parityCase), stderr: parityCase.answer.stderr },
      );
    });
  }
});
