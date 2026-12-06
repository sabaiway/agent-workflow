import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parityCases } from './parity-fixture.test.mjs';
import {
  HELP_ALIAS, HELP_FLAG, RELATIVE_COMMAND, UNREADABLE, UNREADABLE_PATH, WORD_GAP, buildParityInputs, buildParityProject,
  ceilingWording, includesFlag, readDestination, run, skipAsRoot, summarizeAnswer, workingDirectoryWording, ruleTexts, rulePaths, LINE_END, RULES_FLAG, SUCCESS,
} from './harness.test.mjs';

const unreadablePresets = Object.freeze([UNREADABLE, UNREADABLE_PATH]);
const EXPECTED_CASE_COUNT = 119;
const helpCases = Object.freeze(['help', 'help-alias']);
const CEILING_CASE = 'budget-ceiling';
const oldHelpDelta = /grounding\.mjs|slice the root AGENTS\.md|may only tighten|OS argv ceiling it is rejected/;
const ceilingPattern = /ceiling|ARGV_HARD_MAX/;
const isNewHelpSubject = (line) => line.includes(RELATIVE_COMMAND) ||
  [HELP_FLAG, HELP_ALIAS].some((flag) => includesFlag(line, flag)) || [workingDirectoryWording, ceilingPattern].some((pattern) => pattern.test(line));
const OLD_BUDGET_CLAUSE = 'may only tighten';
const WRITER_HONESTY = 'Writer honesty: --out writes ONE scratch file; nothing else is ever written';
const UNCHANGED_LINES_CLAUSE = 'only the four help subjects may change';
const KEPT_SENTENCE_CLAUSE = 'the sentence beside the ceiling stays';
const lineBreak = /\s+/g;
const newBudgetClause = /may not exceed (?:the )?(?:OS (?:single-)?argv ceiling|ceiling|ARGV_HARD_MAX)(?: \(~\d+\))?/;

const RULES_HELP_START = /^\s+--rules\s/;
const PLAN_HELP_START = /^\s+--plan\s/;
const splitRulesHelp = (lines) => {
  const start = lines.findIndex((line) => RULES_HELP_START.test(line));
  const end = lines.findIndex((line) => PLAN_HELP_START.test(line));
  assert.ok(start >= 0 && end > start);
  return { rules: lines.slice(start, end).join(WORD_GAP).replace(lineBreak, WORD_GAP), remainder: [...lines.slice(0, start), ...lines.slice(end)] };
};

const assertHelpDelta = (actual, expected) => {
  const oldLines = expected.filter((line) => !oldHelpDelta.test(line));
  const newLines = actual.filter((line) => !isNewHelpSubject(line));
  // The unaffected lines remain in order even if one also mentions the ceiling.
  const unchanged = actual.filter((line) => oldLines.includes(line));
  assert.deepEqual(unchanged, oldLines);
  assert.ok(newLines.every((line) => oldLines.includes(line)), UNCHANGED_LINES_CLAUSE);
  assert.ok(actual.some((line) => line.includes(RELATIVE_COMMAND)));
  assert.ok(actual.some((line) => includesFlag(line, HELP_FLAG)));
  assert.ok(actual.some((line) => includesFlag(line, HELP_ALIAS)));
  assert.ok(actual.some((line) => workingDirectoryWording.test(line)));
  assert.ok(actual.some((line) => ceilingWording.test(line)));
  assert.ok(!actual.some((line) => line.includes(OLD_BUDGET_CLAUSE)));
  assert.ok(actual.join(WORD_GAP).replace(lineBreak, WORD_GAP).includes(WRITER_HONESTY), KEPT_SENTENCE_CLAUSE);
};

const assertRulesHelpDelta = (actual, expected) => {
  const current = splitRulesHelp(actual);
  const captured = splitRulesHelp(expected);
  assert.match(current.rules, /append the effective themes a touched file meets.*layout.*then.*code themes/i);
  assert.match(current.rules, /git top, verbatim; missing themes name the upgrade, unreadable or over-budget rules STOP$/);
  assertHelpDelta(current.remainder, captured.remainder);
};

const assertBudgetDelta = (actual, expected) => {
  assert.equal(actual.length, expected.length);
  assert.equal(actual.length, 1);
  assert.match(actual[0], newBudgetClause);
  assert.equal(actual[0].replace(newBudgetClause, OLD_BUDGET_CLAUSE), expected[0]);
};

const LAYOUT_RULE_INDEX = 0;
const CORE_RULE_INDEX = 1;
const JAVASCRIPT_RULE_INDEX = 2;
const OVER_BUDGET_CASE = 'rules-over-budget';
const FIRST_ABSENT_CASE = 'rules-firstAbsent';
const PATH_SEPARATOR = '/';
const MARKDOWN_EXTENSION = '.md';
const NOT_LAID_TAIL = 'rules are not laid in this project — run /agent-workflow-kit upgrade';
const MISSING_POSITION = -1;

const describeAbsentRule = (path) => `${path}: ${path.split(PATH_SEPARATOR).at(MISSING_POSITION).replace(MARKDOWN_EXTENSION, '')} ${NOT_LAID_TAIL}`;
const buildRuleLines = (index) => [rulePaths[index], ...ruleTexts[index].split(LINE_END)];
const reviseRefusedRules = ({ entry, expected }) => {
  const [outgoing, incoming] = entry.id === OVER_BUDGET_CASE
    ? [rulePaths[JAVASCRIPT_RULE_INDEX], rulePaths[CORE_RULE_INDEX]] : [rulePaths[CORE_RULE_INDEX], rulePaths[LAYOUT_RULE_INDEX]];
  return { ...expected, stderr: expected.stderr.map((line) => line.replace(outgoing, incoming)) };
};
const reviseRulesAnswer = (entry) => {
  const expected = entry.answer;
  if (!entry.arguments.includes(RULES_FLAG)) return expected;
  if (expected.code !== SUCCESS) return reviseRefusedRules({ entry, expected });
  if (entry.id === FIRST_ABSENT_CASE) {
    return { ...expected, stdout: [describeAbsentRule(rulePaths[LAYOUT_RULE_INDEX]), ...buildRuleLines(CORE_RULE_INDEX), describeAbsentRule(rulePaths[JAVASCRIPT_RULE_INDEX])] };
  }
  const position = expected.stdout.findIndex((line) => line.startsWith(rulePaths[CORE_RULE_INDEX]));
  assert.notEqual(position, MISSING_POSITION, entry.id);
  const layout = expected.stdout[position] === rulePaths[CORE_RULE_INDEX] ? buildRuleLines(LAYOUT_RULE_INDEX) : [describeAbsentRule(rulePaths[LAYOUT_RULE_INDEX])];
  return { ...expected, stdout: [...expected.stdout.slice(0, position), ...layout, ...expected.stdout.slice(position)] };
};

const assertParity = (entry, actual) => {
  const expected = reviseRulesAnswer(entry);
  assert.equal(actual.code, expected.code, entry.id);
  if (helpCases.includes(entry.id)) {
    assertRulesHelpDelta(actual.stdout, expected.stdout);
    assert.deepEqual(actual.stderr, expected.stderr);
    return;
  }
  if (entry.id === CEILING_CASE) {
    assertBudgetDelta(actual.stderr, expected.stderr);
    assert.deepEqual(actual.stdout, expected.stdout);
    return;
  }
  assert.deepEqual(actual, expected);
};

describe('spec:grounding/S21 the captured answers and destination states stay byte-for-byte except the named help and budget differences', () => {
  before(() => {
    assert.equal(parityCases.length, EXPECTED_CASE_COUNT);
    assert.equal(new Set(parityCases.map((entry) => entry.id)).size, parityCases.length);
  });
  for (const entry of parityCases) {
    it(entry.id, skipAsRoot([entry.project.rules, entry.project.surface].some((preset) => unreadablePresets.includes(preset))), async (testContext) => {
      const project = buildParityProject(entry.project, testContext);
      const { commandArguments, context } = buildParityInputs(entry, project);
      assert.equal(readDestination(commandArguments, project), entry.destination?.before);
      const answer = await run(commandArguments, context);
      assertParity(entry, summarizeAnswer(answer, project));
      assert.equal(readDestination(commandArguments, project), entry.destination?.after);
    });
  }
});
