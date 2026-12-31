import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EMPTY_TEXT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { AGY_MANIFEST_PATH } from '../../../scripts/sync-mirrors/index.mjs';
import { EXPECTED_DIFF_REVIEW_LINES, EXPECTED_EPIC_REVIEW_LINES, EXPECTED_LOCATIONS_LINE, EXPECTED_RULES_BRIEF, EXPECTED_SPEC_REVIEW_LINES, JSON_INDENT } from './expected-lines.test.mjs';
import { AUTHORING, EPIC, EXECUTION, FEEDBACK_TRIAGE, HELP_FLAG, JSON_FLAG, LINE_END, RELATIVE_COMMAND, buildParityProject, run, tokenize } from './harness.test.mjs';
import { parityCases } from './parity-fixture.test.mjs';

const REPOSITORY_FROM_HERE = '../../../';
const CODEX_MANIFEST_PATH = 'codex-cli-bridge/capability.json';
const BANNER_DUTY_OPENING = 'quote the posture banner verbatim';
const readManifest = (path) => JSON.parse(readFileSync(new URL(`${REPOSITORY_FROM_HERE}${path}`, import.meta.url), TEXT_ENCODING));
const agyManifest = readManifest(AGY_MANIFEST_PATH);
const agyReviewRole = agyManifest.roles.review;
const { execute: codexExecuteRole, review: codexReviewRole } = readManifest(CODEX_MANIFEST_PATH).roles;
const agyRetiredSetting = agyManifest.settings.find((setting) => setting.retired);

const CAPTURED_TEXT_REPLACEMENTS = Object.freeze([
  ['grounding.mjs', 'grounding/cli.mjs'],
  ["the orchestrator's own shell form is ONE plain pipeline", 'a command an allow rule approves is issued as ONE plain pipeline'],
  ['(each write is its own prompt)', '(each gated write is its own prompt)'],
]);
const contractTextOpenings = [
  { role: codexExecuteRole, openings: ['side effect — a NONCED run', 'exec posture banner:', 'the exec posture banner states', BANNER_DUTY_OPENING] },
  { role: codexReviewRole, openings: ['side effect — a successful review', 'the review posture banner states', BANNER_DUTY_OPENING] },
  { role: agyReviewRole, openings: ['side effect — a successful review', 'transport: every review dispatch', 'the review posture banner appends', BANNER_DUTY_OPENING] },
];
const findContractText = ({ receipt, notes }, opening) => {
  const contractText = [receipt, ...notes].find((text) => text.startsWith(opening));
  assert.ok(contractText, `no receipt or note of the manifest contract opens with: ${opening}`);
  return contractText;
};
const lineReplacements = [
  { command: agyReviewRole.cmd, beginning: 'grounded review — agy reads', incoming: agyReviewRole.contract.grounding },
  { command: agyReviewRole.cmd, beginning: 'the --add-dir offload is retired', incoming: agyRetiredSetting.retired },
  ...contractTextOpenings.flatMap(({ role, openings }) => openings.map((opening) =>
    ({ command: role.cmd, beginning: opening, incoming: findContractText(role.contract, opening) }))),
];
const CONTRACT_COMMAND = /^\s+(?:"cmd": ")?(?<command>[a-z-]+)(?:",$| — driving contract )/u;
const COMMAND_TOKEN = 'node <command> ';
const NEW_COMMAND = `node ${RELATIVE_COMMAND} `;
const RULES_BRIEF_ACTIVITIES = Object.freeze([AUTHORING, EXECUTION]);
const REVIEW_LOOP_KEY = 'reviewLoop';
const RULES_BRIEF_KEY = 'rulesBrief';
const HUMAN_SUFFIX = /-human$/u;
const JSON_SUFFIX = '-json';
const BLOCKS_AFTER_RULES_BRIEF = Object.freeze([REVIEW_LOOP_KEY, 'foldScope', 'specCheck', 'robustnessBrief', 'costLanes']);
const JSON_QUOTE = '"';
const expectedReviewLoops = Object.freeze({
  [AUTHORING]: EXPECTED_SPEC_REVIEW_LINES,
  [EXECUTION]: EXPECTED_DIFF_REVIEW_LINES.unarmed,
  [FEEDBACK_TRIAGE]: EXPECTED_SPEC_REVIEW_LINES,
  [EPIC]: EXPECTED_EPIC_REVIEW_LINES,
});

const isStructured = (parityCase) => parityCase.arguments.includes(JSON_FLAG);

const findContractCommand = (precedingLines) =>
  precedingLines.findLast((line) => CONTRACT_COMMAND.test(line))?.match(CONTRACT_COMMAND).groups.command;

const replaceContractLine = ({ line, precedingLines, structured }) => {
  const replacement = lineReplacements.find(({ command, beginning }) =>
    line.includes(beginning) && command === findContractCommand(precedingLines));
  if (!replacement) return line;
  const prefix = line.slice(0, line.indexOf(replacement.beginning));
  if (!structured) return `${prefix}${replacement.incoming}`;
  const suffix = line.slice(line.lastIndexOf(JSON_QUOTE) + JSON_QUOTE.length);
  return `${prefix}${JSON.stringify(replacement.incoming).slice(JSON_QUOTE.length)}${suffix}`;
};

const reviseCapturedText = (parityCase) => {
  const lines = CAPTURED_TEXT_REPLACEMENTS
    .reduce((stdout, [outgoing, incoming]) => stdout.replaceAll(outgoing, incoming), parityCase.answer.stdout)
    .split(LINE_END);
  return lines
    .map((line, index) => replaceContractLine({ line, precedingLines: lines.slice(0, index), structured: isStructured(parityCase) }))
    .join(LINE_END);
};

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

const insertLocations = ({ activity, ...followingFields }) => ({ activity, locations: [EXPECTED_LOCATIONS_LINE], ...followingFields });

const insertHumanLocations = (text) => [EXPECTED_LOCATIONS_LINE, EMPTY_TEXT, text].join(LINE_END);

const composeExpectedStdout = (parityCase) => {
  const captured = reviseCapturedText(parityCase);
  if (captured === EMPTY_TEXT) return captured;
  if (parityCase.arguments.includes(HELP_FLAG)) return captured.replace(COMMAND_TOKEN, NEW_COMMAND);
  if (isStructured(parityCase)) return JSON.stringify(insertLocations(insertRulesBrief(reviseReviewLoop(JSON.parse(captured)))), null, JSON_INDENT);
  const envelope = readPairedEnvelope(parityCase);
  return insertHumanLocations(insertHumanRulesBrief(reviseHumanReviewLoop(captured, envelope), reviseReviewLoop(envelope)));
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
