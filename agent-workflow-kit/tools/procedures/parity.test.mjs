import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVITIES } from '../recipes.mjs';
import { isRenderableLine } from '../repo-lex.mjs';
import { readPlanEntries } from '../plan-files.mjs';
import { parityCases } from './parity-fixture.test.mjs';
import { HELP_FLAG, OVERRIDE, RELATIVE_COMMAND, buildContext, buildParityProject, run, tokenize } from './harness.test.mjs';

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

const assertParity = async (entry, inputs) => {
  const actual = await run(entry.arguments, inputs);
  const replacements = [differences.assembler, differences.shellForm].flatMap((difference) => difference.replacements);
  const captured = replacements.reduce((text, [outgoing, incoming]) => text.replaceAll(outgoing, incoming), entry.answer.stdout);
  const expected = entry.arguments.includes(HELP_FLAG) ? captured.replace(COMMAND_TOKEN, newCommand) : captured;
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
