import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { makeTemporaryDirectory, makeEnvironment } from '../../../agent-workflow-kit/tools/coverage-check-harness.test.mjs';
import { makeRepository, composeList, GIT_ADD_ARGUMENTS, SCRIPTS_SUITE, TEST_SOURCE, EMPTY_TEXT } from './harness.test.mjs';
import { writeFixtureText } from '../../../agent-workflow-memory/references/scripts/test-support/index.mjs';

const LIST_PATH = 'scripts/testing/suite-list/suites.json';
const TEST_FILE = 'scripts/a.test.mjs';
const SECOND_TEST_FILE = 'scripts/b.test.mjs';
const UNREACHED_FILE = 'outside/stray.test.mjs';
const EMPTY_SUITE = 'empty/';
const ACCEPTED_SUITES = [SCRIPTS_SUITE];
const REFUSED_SUITES = [...ACCEPTED_SUITES, EMPTY_SUITE];
const SEPARATOR = '--';
const COMMAND = 'fixture-command';
const OWN_ARGUMENTS = ['--flag', 'own argument'];
const COMMAND_ARGUMENTS = [SEPARATOR, COMMAND, ...OWN_ARGUMENTS];
const USAGE_EXIT = 2;
const FAILURE_EXIT = 1;
const SUCCESS_EXIT = 0;
const CHILD_EXIT = 3;
const INHERIT_STREAMS = 'inherit';
const ONLY_CALL = 1;
const ONE_OCCURRENCE = 1;
const ONLY_LINE = 1;
const NO_CALLS = 0;
const FIRST_LINE = 0;
const REFUSAL_PATHS = [EMPTY_SUITE, UNREACHED_FILE];
const PREFIX = 'suite-list: ';
const SIGNAL = 'SIGTERM';
const MISSING_EXECUTABLE = 'ENOENT';
const MISSING_EXECUTABLE_TEXT = `spawnSync ${COMMAND} ${MISSING_EXECUTABLE}`;
const THROWN_TEXT = 'fixture spawn failure';
const USAGE_ROWS = [
  { name: 'missing separator', argumentsList: [COMMAND] },
  { name: 'empty command', argumentsList: [SEPARATOR] },
];
const childRows = [
  { name: 'successful command', outcome: { status: SUCCESS_EXIT, signal: null }, expectedCode: SUCCESS_EXIT, defects: [] },
  { name: 'nonzero command', outcome: { status: CHILD_EXIT, signal: null }, expectedCode: CHILD_EXIT, defects: [] },
  { name: 'signalled command', outcome: { status: null, signal: SIGNAL }, expectedCode: FAILURE_EXIT, defects: [SIGNAL] },
  { name: 'command fails to start', outcome: { status: null, signal: null, error: Object.assign(new Error(MISSING_EXECUTABLE_TEXT), { code: MISSING_EXECUTABLE }) }, expectedCode: FAILURE_EXIT, defects: [MISSING_EXECUTABLE] },
  { name: 'spawn throws', thrown: new Error(THROWN_TEXT), expectedCode: FAILURE_EXIT, defects: [`${PREFIX}${COMMAND}: ${THROWN_TEXT}`] },
];
const ABSENT_LIST_DEFECT = 'unreadable (absent)';
const checkoutRoot = fileURLToPath(new URL('../../../', import.meta.url));
const entryPath = fileURLToPath(new URL('./cli.mjs', import.meta.url));
const OWN_SUITE_PATH = 'scripts/testing/suite-list/cli.test.mjs';
const RECORD_PATH = 'record.json';
const RECORD_VARIABLE = 'SUITE_LIST_TEST_RECORD';
const NODE_COMMAND = 'node';
const EVALUATE_FLAG = '-e';
const RECORDER = `require('node:fs').writeFileSync(process.env.${RECORD_VARIABLE}, JSON.stringify({ cwd: process.cwd(), files: process.argv.slice(1) })); process.exitCode = ${CHILD_EXIT};`;
const TEXT_ENCODING = 'utf8';
const ERROR_PREFIX = 'Error:';
const LINE_BREAK_PATTERN = /\r?\n/u;

const writeList = (root, suites) => writeFixtureText(root, { relativePath: LIST_PATH, text: JSON.stringify(composeList({ suites })) });
const makeCliFixture = (context) => {
  const repository = makeRepository(context);
  const { root, check } = repository;
  for (const path of [TEST_FILE, SECOND_TEST_FILE]) writeFixtureText(root, { relativePath: path, text: TEST_SOURCE });
  writeList(root, ACCEPTED_SUITES);
  check(GIT_ADD_ARGUMENTS);
  return repository;
};
const UNEXPECTED_SPAWN = 'a refused list must not spawn';
const refuseSpawn = () => assert.fail(UNEXPECTED_SPAWN);
const describeStandardError = (outcome) => {
  const lines = outcome.stderr.split(LINE_BREAK_PATTERN);
  return lines.find((line) => line.startsWith(ERROR_PREFIX)) ?? lines[FIRST_LINE];
};
const assertChild = (outcome, row) => {
  assert.equal(outcome.code, row.expectedCode);
  assert.equal(outcome.errorLines.length, row.defects.length);
  for (const [index, defect] of row.defects.entries()) {
    assert.ok(outcome.errorLines[index].includes(defect), outcome.errorLines[index]);
  }
};

describe('spec:suite-list/S4 the entry: no -- and nothing after it each exit 2 naming the usage error; a refused list prints each finding prefixed suite-list: on standard error, runs nothing and exits 1; an ' +
  'accepted list runs the command once with the files appended after its own arguments, inherits its streams, and exits with the command\'s status, 0 and 3 both; run from another working directory it runs ' +
  'the same files, the command\'s working directory the checkout root; a command killed by a signal and one that fails to start each exit 1 naming the signal or the error', () => {
  for (const row of USAGE_ROWS) {
    it(row.name, async (context) => {
      const { runSuiteList } = await import('./cli.mjs');
      const repository = makeCliFixture(context);
      const spawn = context.mock.fn(refuseSpawn);
      const outcome = runSuiteList(row.argumentsList, { ...repository, spawn });
      assert.equal(spawn.mock.callCount(), NO_CALLS);
      assert.equal(outcome.code, USAGE_EXIT);
      assert.equal(outcome.errorLines.length, ONLY_LINE);
      assert.ok(outcome.errorLines[FIRST_LINE].includes(SEPARATOR), outcome.errorLines[FIRST_LINE]);
    });
  }
  it('reports every refusal and does not spawn', async (context) => {
    const { runSuiteList } = await import('./cli.mjs');
    const repository = makeCliFixture(context);
    writeList(repository.root, REFUSED_SUITES);
    mkdirSync(join(repository.root, EMPTY_SUITE));
    writeFixtureText(repository.root, { relativePath: UNREACHED_FILE, text: TEST_SOURCE });
    const spawn = context.mock.fn(refuseSpawn);
    const outcome = runSuiteList(COMMAND_ARGUMENTS, { ...repository, spawn });
    assert.equal(spawn.mock.callCount(), NO_CALLS);
    assert.equal(outcome.code, FAILURE_EXIT);
    assert.equal(outcome.errorLines.length, REFUSAL_PATHS.length);
    for (const path of REFUSAL_PATHS) {
      const matchingLines = outcome.errorLines.filter((line) => line.startsWith(PREFIX) && line.includes(path));
      assert.equal(matchingLines.length, ONLY_LINE, path);
    }
  });
  it('a missing list exits 1 naming it and does not spawn', async (context) => {
    const { runSuiteList } = await import('./cli.mjs');
    const repository = makeCliFixture(context);
    rmSync(join(repository.root, LIST_PATH));
    const spawn = context.mock.fn(refuseSpawn);
    const outcome = runSuiteList(COMMAND_ARGUMENTS, { ...repository, spawn });
    assert.equal(spawn.mock.callCount(), NO_CALLS);
    assert.equal(outcome.code, FAILURE_EXIT);
    assert.equal(outcome.errorLines.length, ONLY_LINE);
    const [line] = outcome.errorLines;
    assert.ok(line.startsWith(PREFIX), line);
    assert.ok([LIST_PATH, ABSENT_LIST_DEFECT].every((token) => line.includes(token)), line);
  });
  for (const row of childRows) {
    it(row.name, async (context) => {
      const { runSuiteList } = await import('./cli.mjs');
      const repository = makeCliFixture(context);
      const calls = [];
      const spawn = (...argumentsList) => {
        calls.push(argumentsList);
        if (row.thrown) throw row.thrown;
        return row.outcome;
      };
      const outcome = runSuiteList(COMMAND_ARGUMENTS, { ...repository, spawn });
      assert.equal(calls.length, ONLY_CALL);
      const [[command, argumentsList, options]] = calls;
      assert.equal(command, COMMAND);
      assert.deepEqual(argumentsList, [...OWN_ARGUMENTS, TEST_FILE, SECOND_TEST_FILE]);
      assert.equal(options.cwd, repository.root);
      assert.equal(options.stdio, INHERIT_STREAMS);
      assert.deepEqual(options.env, repository.environment);
      assertChild(outcome, row);
    });
  }
  it('the real entry runs from another cwd at the checkout root with the suite file once', (context) => {
    const root = makeTemporaryDirectory(context);
    const recordPath = join(root, RECORD_PATH);
    const environment = makeEnvironment(root, { [RECORD_VARIABLE]: recordPath });
    const outcome = spawnSync(NODE_COMMAND, [entryPath, SEPARATOR, NODE_COMMAND, EVALUATE_FLAG, RECORDER],
      { cwd: root, env: environment, encoding: TEXT_ENCODING });
    assert.ifError(outcome.error);
    assert.equal(outcome.signal, null);
    assert.equal(outcome.status, CHILD_EXIT, describeStandardError(outcome));
    assert.equal(outcome.stderr, EMPTY_TEXT);
    const record = JSON.parse(readFileSync(recordPath, TEXT_ENCODING));
    assert.equal(realpathSync(record.cwd), realpathSync(checkoutRoot));
    assert.equal(record.files.filter((path) => path === OWN_SUITE_PATH).length, ONE_OCCURRENCE);
  });
  it('the real entry reports usage once on stderr and exits 2', (context) => {
    const root = makeTemporaryDirectory(context);
    const outcome = spawnSync(NODE_COMMAND, [entryPath], { cwd: root, env: makeEnvironment(root), encoding: TEXT_ENCODING });
    assert.ifError(outcome.error);
    assert.equal(outcome.signal, null);
    assert.equal(outcome.status, USAGE_EXIT, describeStandardError(outcome));
    assert.equal(outcome.stdout, EMPTY_TEXT);
    const errorLines = outcome.stderr.trimEnd().split(LINE_BREAK_PATTERN);
    assert.equal(errorLines.length, ONLY_LINE);
    assert.ok(errorLines[FIRST_LINE].includes(SEPARATOR), errorLines[FIRST_LINE]);
  });
});
