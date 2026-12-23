import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AGY_MANIFEST_PATH } from '../../../scripts/sync-mirrors/index.mjs';
import { ACTIVITIES } from '../recipes.mjs';
import { isRenderableLine } from '../repo-lex.mjs';
import { readPlanEntries } from '../plan-files.mjs';
import { parityCases } from './parity-fixture.test.mjs';
import { AUTHORING, EXECUTION, HELP_FLAG, JSON_FLAG, LINE_END, OVERRIDE, RELATIVE_COMMAND, buildContext, buildParityProject, run, tokenize } from './harness.test.mjs';
import { kitToolPaths } from './tool-paths.mjs';

const TEXT_ENCODING = 'utf8';
const TEXT_KIND = 'string';
const REPOSITORY_FROM_HERE = '../../../';
const PARITY_SUITE = 'parity.test.mjs';
const MAIN_SUITE = 'main.test.mjs';
const REVIEW_LOOP_SUITE = 'review/review-loop.test.mjs';
const agyManifest = JSON.parse(readFileSync(new URL(`${REPOSITORY_FROM_HERE}${AGY_MANIFEST_PATH}`, import.meta.url), TEXT_ENCODING));
const agyReviewContract = agyManifest.roles.review.contract;
const [agyTransportNote, , agyBannerNote] = agyReviewContract.notes;
const agyRetiredSetting = agyManifest.settings.find((setting) => setting.retired);

const differences = Object.freeze({
  registry: { name: 'registry load failure', suite: 'dispatch/slots.test.mjs' },
  operand: { name: 'refused plan name', suite: MAIN_SUITE },
  listing: { name: 'plan listing failure', suite: MAIN_SUITE },
  inherited: { name: 'inherited activity or slot name', suite: 'arguments.test.mjs' },
  command: { name: 'command path', suite: 'help.test.mjs' },
  assembler: { name: 'facts assembler path and name', suite: 'review/grounding-step.test.mjs', replacements: [['grounding.mjs', 'grounding/cli.mjs']] },
  shellForm: {
    name: 'cost lanes shell form and gated write',
    suite: PARITY_SUITE,
    replacements: [
      ["the orchestrator's own shell form is ONE plain pipeline", 'a command an allow rule approves is issued as ONE plain pipeline'],
      ['(each write is its own prompt)', '(each gated write is its own prompt)'],
    ],
  },
  agyGrounding: {
    name: 'agy review grounding',
    suite: PARITY_SUITE,
    beginning: 'grounded review — agy reads',
    incoming: agyReviewContract.grounding,
  },
  agyTransport: {
    name: 'agy review transport note',
    suite: PARITY_SUITE,
    beginning: 'transport: every review dispatch',
    incoming: agyTransportNote,
  },
  agyBanner: {
    name: 'agy review banner note',
    suite: PARITY_SUITE,
    beginning: 'the review posture banner appends a banner-only source=model:<s> field',
    incoming: agyBannerNote,
  },
  agyRetired: {
    name: 'agy retired setting text',
    suite: PARITY_SUITE,
    beginning: 'the --add-dir offload is retired',
    incoming: agyRetiredSetting.retired,
  },
  rulesBrief: { name: 'rules brief before review loop, rulesBrief key, no old rules bullet', suite: 'review/rules-brief.test.mjs' },
  recheck: { name: 'moved-tree re-check reads the diff and changed first-level files whole', suite: REVIEW_LOOP_SUITE },
  foldEvidence: {
    name: 'fold ask payload and instrument line opening',
    suite: REVIEW_LOOP_SUITE,
    replacements: [
      ['<each finding with its exact fold>', '<each finding with the decision it settles, its exact fold and every place the search found>'],
      [
        "a code fold is shown red by its test's run before the fix, the run named in the session record;",
        "a test a code fold adds or changes shows the proof the code rules' Tests section sets for its kind, and a fix that changes checked behaviour is run red before the fix, the session record naming that run;",
      ],
    ],
  },
});
const OPERAND_SEPARATOR = '=';
const OVERRIDE_PREFIX = `${OVERRIDE}${OPERAND_SEPARATOR}`;
const COMMAND_TOKEN = 'node <command> ';
const NEW_COMMAND = `node ${RELATIVE_COMMAND} `;
const EXPECTED_CASE_COUNT = 53;

const assertRegistryAndPlans = (inputs, descriptor) => {
  const context = buildContext(inputs);
  assert.ok(context.loadBridgeSettingsRegistry() instanceof Map, differences.registry.name);
  const entries = readPlanEntries(context.workingDirectory);
  assert.ok(Array.isArray(entries), differences.listing.name);
  assert.deepEqual(entries.map((entry) => entry.name).sort(), [...(descriptor.plans ?? [])].sort());
  assert.ok(entries.every((entry) => isRenderableLine(entry.name)), differences.operand.name);
};

const assertOwnNames = (argumentsList) => {
  const [activity] = argumentsList;
  assert.ok(!Object.hasOwn(Object.prototype, activity), differences.inherited.name);
  const slots = ACTIVITIES[activity]?.slots ?? {};
  const operands = argumentsList.flatMap((argument, index) => {
    if (argument === OVERRIDE) return [argumentsList[index + 1]];
    if (argument.startsWith(OVERRIDE_PREFIX)) return [argument.slice(OVERRIDE_PREFIX.length)];
    return [];
  });
  for (const operand of operands) {
    const [slot] = operand.split(OPERAND_SEPARATOR);
    assert.ok(Object.hasOwn(slots, slot) || !Object.hasOwn(Object.prototype, slot), differences.inherited.name);
  }
};

const RULES_BRIEF_ACTIVITIES = Object.freeze([AUTHORING, EXECUTION]);
const REVIEW_LOOP_KEY = 'reviewLoop';
const RULES_BRIEF_KEY = 'rulesBrief';
const OLD_RULES_FLAG = '--rules';
const RECHECK_LEAD = 'The re-check of a moved staged tree';
const COUNCIL_SLOTS = Object.freeze([Object.freeze({ recipe: 'council' })]);
const HUMAN_SUFFIX = /-human$/u;
const JSON_SUFFIX = '-json';
const BLOCK_BREAK = `${LINE_END}${LINE_END}`;
const JSON_INDENT = 2;
const BLOCKS_AFTER_REVIEW_LOOP = Object.freeze(['foldScope', 'specCheck', 'robustnessBrief', 'costLanes']);
const JSON_QUOTE = '"';
const EMPTY_TEXT = '';
const agyDifferences = [differences.agyGrounding, differences.agyTransport, differences.agyBanner, differences.agyRetired];

const replaceAgyContractLine = (line, structured) => {
  const difference = agyDifferences.find(({ beginning }) => line.includes(beginning));
  if (!difference) return line;
  assert.equal(typeof difference.incoming, TEXT_KIND, difference.name);
  const prefix = line.slice(0, line.indexOf(difference.beginning));
  if (!structured) return `${prefix}${difference.incoming}`;
  const suffix = line.slice(line.lastIndexOf(JSON_QUOTE) + JSON_QUOTE.length);
  return `${prefix}${JSON.stringify(difference.incoming).slice(JSON_QUOTE.length)}${suffix}`;
};

const reviseCapturedRender = (entry) => {
  const replacements = [differences.assembler, differences.shellForm, differences.foldEvidence].flatMap((difference) => difference.replacements);
  const captured = replacements.reduce((stdout, [outgoing, incoming]) => stdout.replaceAll(outgoing, incoming), entry.answer.stdout);
  const structured = entry.arguments.includes(JSON_FLAG);
  return captured.split(LINE_END).map((line) => replaceAgyContractLine(line, structured)).join(LINE_END);
};

const readPairedEnvelope = (entry) => {
  const pairedId = entry.id.replace(HUMAN_SUFFIX, JSON_SUFFIX);
  const paired = parityCases.find((candidate) => candidate.id === pairedId);
  return JSON.parse(reviseCapturedRender(paired));
};

const reviseReviewLoop = ({ reviewLoop, activity, recheckLine }) => reviewLoop
  .filter((line) => !RULES_BRIEF_ACTIVITIES.includes(activity) || !line.includes(OLD_RULES_FLAG))
  .map((line) => (recheckLine && line.includes(RECHECK_LEAD) ? recheckLine : line));

const insertRulesBrief = ({ envelope, brief, revisedLoop }) => Object.fromEntries(Object.entries(envelope).flatMap(([key, field]) =>
  (key === REVIEW_LOOP_KEY ? [[RULES_BRIEF_KEY, brief], [key, revisedLoop]] : [[key, field]])));

const placeHumanBrief = ({ captured, envelope, brief, revisedLoop }) => {
  const briefText = brief.join(LINE_END);
  if (envelope.reviewLoop.length) return captured.replace(envelope.reviewLoop.join(LINE_END), `${briefText}${BLOCK_BREAK}${revisedLoop.join(LINE_END)}`);
  const followingText = BLOCKS_AFTER_REVIEW_LOOP.map((key) => envelope[key]).find((lines) => lines.length).join(LINE_END);
  return captured.replace(followingText, `${briefText}${BLOCK_BREAK}${followingText}`);
};

const applyReviewDifferences = async ({ entry, captured, inputs }) => {
  const [activity] = entry.arguments;
  const structured = entry.arguments.includes(JSON_FLAG);
  if (captured === EMPTY_TEXT || (!structured && !RULES_BRIEF_ACTIVITIES.includes(activity))) return captured;
  const { composeRulesBrief, composeReviewLoop } = await import('./review/index.mjs');
  const toolPaths = { ...kitToolPaths, grounding: tokenize(kitToolPaths.grounding, inputs) };
  const brief = composeRulesBrief({ activity, toolPaths });
  const envelope = structured ? JSON.parse(captured) : readPairedEnvelope(entry);
  const recheckLine = activity === EXECUTION
    ? composeReviewLoop({ activity, slots: COUNCIL_SLOTS, toolPaths }).find((line) => line.includes(RECHECK_LEAD)) : undefined;
  const revisedLoop = reviseReviewLoop({ reviewLoop: envelope.reviewLoop, activity, recheckLine });
  if (structured) return JSON.stringify(insertRulesBrief({ envelope, brief, revisedLoop }), null, JSON_INDENT);
  return placeHumanBrief({ captured, envelope, brief, revisedLoop });
};

const assertParity = async (entry, inputs) => {
  const actual = await run(entry.arguments, inputs);
  const captured = reviseCapturedRender(entry);
  const expected = entry.arguments.includes(HELP_FLAG) ? captured.replace(COMMAND_TOKEN, NEW_COMMAND) : await applyReviewDifferences({ entry, captured, inputs });
  assert.equal(actual.code, entry.answer.code, entry.id);
  assert.equal(tokenize(actual.stdout, inputs), expected, entry.id);
  assert.equal(tokenize(actual.stderr, inputs), entry.answer.stderr, entry.id);
};

const assertUnchangedInput = (entry, inputs) => {
  assertRegistryAndPlans(inputs, entry.project);
  assertOwnNames(entry.arguments);
};

describe('spec:procedures/S12 both renders preserve the replaced render except the named differences', () => {
  before(() => {
    assert.equal(parityCases.length, EXPECTED_CASE_COUNT);
    assert.equal(new Set(parityCases.map((parityCase) => parityCase.id)).size, parityCases.length);
  });
  for (const entry of parityCases) {
    it(entry.id, async (testContext) => {
      const { inputs } = buildParityProject(entry.project, testContext);
      assertUnchangedInput(entry, inputs);
      await assertParity(entry, inputs);
    });
  }
});
