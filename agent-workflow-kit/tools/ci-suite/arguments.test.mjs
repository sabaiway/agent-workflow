import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EMPTY_TEXT } from '../../../scripts/testing/process-text/index.mjs';
import {
  ARTIFACT, ARTIFACT_FLAG, assertHoldsTexts, COMMAND_ARGUMENTS, LIMIT_FLAG, makeGitHubWorld, REFUSED_EXIT, runCommandIn, WORKFLOW, WORKFLOW_FLAG, WORKFLOW_PATH,
} from './ci-suite-harness.test.mjs';

const UNKNOWN_FLAG = '--verbose';
const STRAY_WORD = 'extra';
const FLAGS = Object.freeze([WORKFLOW_FLAG, ARTIFACT_FLAG, LIMIT_FLAG, UNKNOWN_FLAG]);
const DEFAULT_LIMIT_MINUTES = 60;
const GIVEN_LIMIT_MINUTES = 90;
const GIVEN_LIMIT = '90';
const LONGEST_LIMIT_MINUTES = 35_791;
const LONGEST_LIMIT = '35791';
const REFUSED_LIMITS = Object.freeze(['0', '-1', '1.5', 'ten', '35792']);
const ARGUMENT_BREAK = /[^\w./-]+/;
const FINAL_DOTS = /\.+$/;
const CONTROL_CHARACTER = /\p{Cc}/u;

const readArgumentWords = (line) => line.split(ARGUMENT_BREAK).map((word) => word.replace(FINAL_DOTS, EMPTY_TEXT));
const listNamedFlags = (line) => FLAGS.filter((flag) => readArgumentWords(line).includes(flag));

const PARSED_ROWS = Object.freeze([
  { name: 'no limit is 60 minutes, not endless', argumentsList: COMMAND_ARGUMENTS, limitMinutes: DEFAULT_LIMIT_MINUTES },
  {
    name: 'the longest limit one timer holds is no usage error', argumentsList: [...COMMAND_ARGUMENTS, LIMIT_FLAG, LONGEST_LIMIT],
    limitMinutes: LONGEST_LIMIT_MINUTES,
  },
  {
    name: 'the flags are read by their names, not their places, and a limit of 90 is the number, not its text',
    argumentsList: [LIMIT_FLAG, GIVEN_LIMIT, ARTIFACT_FLAG, ARTIFACT, WORKFLOW_FLAG, WORKFLOW], limitMinutes: GIVEN_LIMIT_MINUTES,
  },
]);

const refusedRows = Object.freeze([
  { name: 'an artifact missing beside the workflow is named, not the flag given', argumentsList: [WORKFLOW_FLAG, WORKFLOW], namedFlags: [ARTIFACT_FLAG] },
  { name: 'a workflow missing beside the artifact is named, not the flag given', argumentsList: [ARTIFACT_FLAG, ARTIFACT], namedFlags: [WORKFLOW_FLAG] },
  { name: 'an unknown flag is not passed over', argumentsList: [...COMMAND_ARGUMENTS, UNKNOWN_FLAG], namedFlags: [UNKNOWN_FLAG] },
  {
    name: 'a stray word is not passed over', argumentsList: [WORKFLOW_FLAG, WORKFLOW, STRAY_WORD, ARTIFACT_FLAG, ARTIFACT],
    namedFlags: [], values: [STRAY_WORD],
  },
  { name: 'a flag given twice does not let the last one win', argumentsList: [...COMMAND_ARGUMENTS, WORKFLOW_FLAG, WORKFLOW], namedFlags: [WORKFLOW_FLAG] },
  { name: 'a flag with nothing after it does not take undefined as its value', argumentsList: [ARTIFACT_FLAG, ARTIFACT, WORKFLOW_FLAG], namedFlags: [WORKFLOW_FLAG] },
  { name: 'an empty value is no value', argumentsList: [WORKFLOW_FLAG, WORKFLOW, ARTIFACT_FLAG, EMPTY_TEXT], namedFlags: [ARTIFACT_FLAG] },
  {
    name: 'a path is not cut down to its file name', argumentsList: [WORKFLOW_FLAG, WORKFLOW_PATH, ARTIFACT_FLAG, ARTIFACT],
    namedFlags: [WORKFLOW_FLAG], values: [WORKFLOW_PATH],
  },
  {
    name: 'a line break in a value does not reach the line, and the value is not cut there',
    argumentsList: [WORKFLOW_FLAG, WORKFLOW, ARTIFACT_FLAG, 'suite\nlcov'], namedFlags: [ARTIFACT_FLAG], values: ['suite'], parts: ['lcov'],
  },
  {
    name: 'a line separator in a value is refused and named escaped, where code that knows the ASCII line breaks alone takes it',
    argumentsList: [WORKFLOW_FLAG, WORKFLOW, ARTIFACT_FLAG, 'suite\u2028lcov'], namedFlags: [ARTIFACT_FLAG], parts: ['suite\\u2028lcov'],
  },
  {
    name: 'an ESC byte in an unknown flag does not reach the line, where code that escapes the line feed alone prints it',
    argumentsList: [...COMMAND_ARGUMENTS, '--co\u001blour'], namedFlags: [], parts: ['--co', 'lour'],
  },
  ...REFUSED_LIMITS.map((limit) => ({
    name: `a limit of ${limit} is not rounded, defaulted or handed on`, argumentsList: [...COMMAND_ARGUMENTS, LIMIT_FLAG, limit],
    namedFlags: [LIMIT_FLAG], values: [limit],
  })),
]);

// spec:ci-suite/S4
describe('the arguments of the ci-suite row', () => {
  for (const { name, argumentsList, limitMinutes } of PARSED_ROWS) {
    it(name, async () => {
      const { parseArguments } = await import('./arguments.mjs');

      assert.deepEqual(parseArguments(argumentsList), { kind: 'parsed', workflow: WORKFLOW, artifact: ARTIFACT, limitMinutes });
    });
  }

  for (const { name, argumentsList, namedFlags, values = [], parts = [] } of refusedRows) {
    it(name, async () => {
      const { parseArguments } = await import('./arguments.mjs');

      const { line, ...answer } = parseArguments(argumentsList);

      assert.deepEqual(answer, { kind: 'refused' });
      assert.deepEqual(listNamedFlags(line), namedFlags);
      assert.deepEqual(values.filter((value) => !readArgumentWords(line).includes(value)), []);
      assertHoldsTexts(line, parts);
      assert.equal(CONTROL_CHARACTER.test(line), false, JSON.stringify(line));
    });
  }

  it('a command with no argument exits 2 on one line that names a required flag, and starts no git and no gh', async (context) => {
    const world = makeGitHubWorld(context);

    const exitCode = await runCommandIn(world, []);

    assert.equal(exitCode, REFUSED_EXIT);
    assert.deepEqual(world.calls, []);
    assert.deepEqual(world.outputLines, []);
    assert.equal(world.errorLines.length, 1);
    assert.notDeepEqual(listNamedFlags(world.errorLines[0]), []);
  });
});
