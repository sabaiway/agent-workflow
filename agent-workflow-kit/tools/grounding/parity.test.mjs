import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parityCases } from './parity-fixture.test.mjs';
import {
  HELP_ALIAS, HELP_FLAG, RELATIVE_COMMAND, UNREADABLE, UNREADABLE_PATH, WORD_GAP, buildParityInputs, buildParityProject,
  ceilingWording, includesFlag, readDestination, run, skipAsRoot, summarizeAnswer, workingDirectoryWording,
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

const assertBudgetDelta = (actual, expected) => {
  assert.equal(actual.length, expected.length);
  assert.equal(actual.length, 1);
  assert.match(actual[0], newBudgetClause);
  assert.equal(actual[0].replace(newBudgetClause, OLD_BUDGET_CLAUSE), expected[0]);
};

const assertParity = (entry, actual) => {
  const expected = entry.answer;
  assert.equal(actual.code, expected.code, entry.id);
  if (helpCases.includes(entry.id)) {
    assertHelpDelta(actual.stdout, expected.stdout);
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
