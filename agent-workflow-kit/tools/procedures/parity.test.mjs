import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVITIES } from '../recipes.mjs';
import { isRenderableLine } from '../repo-lex.mjs';
import { readPlanEntries } from '../plan-files.mjs';
import { parityCases } from './parity-fixture.test.mjs';
import { AUTHORING, EXECUTION, HELP_FLAG, JSON_FLAG, LINE_END, OVERRIDE, RELATIVE_COMMAND, buildContext, buildParityProject, run, tokenize } from './harness.test.mjs';
import { kitToolPaths } from './tool-paths.mjs';

const differences = Object.freeze({
  registry: { name: 'registry load failure', suite: 'dispatch/slots.test.mjs' },
  operand: { name: 'refused plan name', suite: 'main.test.mjs' },
  listing: { name: 'plan listing failure', suite: 'main.test.mjs' },
  inherited: { name: 'inherited activity or slot name', suite: 'arguments.test.mjs' },
  command: { name: 'command path', suite: 'help.test.mjs' },
  assembler: { name: 'facts assembler path and name', suite: 'review/grounding-step.test.mjs', replacements: [['grounding.mjs', 'grounding/cli.mjs']] },
  shellForm: {
    name: 'cost lanes shell form and gated write',
    suite: 'parity.test.mjs',
    replacements: [
      ["the orchestrator's own shell form is ONE plain pipeline", 'a command an allow rule approves is issued as ONE plain pipeline'],
      ['(each write is its own prompt)', '(each gated write is its own prompt)'],
    ],
  },
  rulesBrief: { name: 'rules brief before review loop, rulesBrief key, no old rules bullet', suite: 'review/rules-brief.test.mjs' },
  recheck: { name: 'moved-tree re-check reads the diff and changed first-level files whole', suite: 'review/review-loop.test.mjs' },
});
const overridePrefix = `${OVERRIDE}=`;
const COMMAND_TOKEN = 'node <command> ';
const newCommand = `node ${RELATIVE_COMMAND} `;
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
  const activity = argumentsList[0];
  assert.ok(!Object.hasOwn(Object.prototype, activity), differences.inherited.name);
  const slots = ACTIVITIES[activity]?.slots ?? {};
  const operands = argumentsList.flatMap((argument, index) => {
    if (argument === OVERRIDE) return [argumentsList[index + 1]];
    if (argument.startsWith(overridePrefix)) return [argument.slice(overridePrefix.length)];
    return [];
  });
  for (const operand of operands) {
    const [slot] = operand.split('=');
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

const readPairedEnvelope = ({ entry, replacements }) => {
  const pairedId = entry.id.replace(HUMAN_SUFFIX, JSON_SUFFIX);
  const pairedStdout = parityCases.find((candidate) => candidate.id === pairedId).answer.stdout;
  return JSON.parse(replacements.reduce((text, [outgoing, incoming]) => text.replaceAll(outgoing, incoming), pairedStdout));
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

const applyReviewDifferences = async ({ entry, captured, replacements, inputs }) => {
  const [activity] = entry.arguments;
  const structured = entry.arguments.includes(JSON_FLAG);
  if (captured === '' || (!structured && !RULES_BRIEF_ACTIVITIES.includes(activity))) return captured;
  const { composeRulesBrief, composeReviewLoop } = await import('./review/index.mjs');
  const toolPaths = { ...kitToolPaths, grounding: tokenize(kitToolPaths.grounding, inputs) };
  const brief = composeRulesBrief({ activity, toolPaths });
  const envelope = structured ? JSON.parse(captured) : readPairedEnvelope({ entry, replacements });
  const recheckLine = activity === EXECUTION
    ? composeReviewLoop({ activity, slots: COUNCIL_SLOTS, toolPaths }).find((line) => line.includes(RECHECK_LEAD)) : undefined;
  const revisedLoop = reviseReviewLoop({ reviewLoop: envelope.reviewLoop, activity, recheckLine });
  if (structured) return JSON.stringify(insertRulesBrief({ envelope, brief, revisedLoop }), null, JSON_INDENT);
  return placeHumanBrief({ captured, envelope, brief, revisedLoop });
};

const assertParity = async (entry, inputs) => {
  const actual = await run(entry.arguments, inputs);
  const replacements = [differences.assembler, differences.shellForm].flatMap((difference) => difference.replacements);
  const captured = replacements.reduce((text, [outgoing, incoming]) => text.replaceAll(outgoing, incoming), entry.answer.stdout);
  const expected = entry.arguments.includes(HELP_FLAG) ? captured.replace(COMMAND_TOKEN, newCommand) : await applyReviewDifferences({ entry, captured, replacements, inputs });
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
