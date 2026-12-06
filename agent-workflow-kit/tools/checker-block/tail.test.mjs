import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as door from './index.mjs';
import * as place from './place.mjs';
import * as tail from './tail.mjs';

const { runCheckerTail } = door;

const CHECKER_NAME = 'demo-check';
const EXIT_CODE = 2;
const REMEDY_TEXT = 'restore the declared entry';
const TAIL_OPTIONS = { name: CHECKER_NAME, exitCode: EXIT_CODE, remedy: REMEDY_TEXT };
const MODULE_FILES = ['place.mjs', 'tail.mjs', 'index.mjs'];
const SHARED_MODULE = '../../references/scripts/shared/index.mjs';
const TAIL_NAME = 'runCheckerTail';
const FUNCTION_TYPE = 'function';
const IGNORED_STDERR = 'ignored';
const UNTERMINATED_LINES = 'first\nsecond';
const LINE_FEED = '\n';
const TERMINATED_LINES = UNTERMINATED_LINES + LINE_FEED;
const allowedImports = new Set([SHARED_MODULE, ...MODULE_FILES.map((file) => `./${file}`)]);
const STATIC_IMPORT = /\b(?:import|export)\s*(?:[^'";]*?\bfrom\s*)?['"]([^'"]+)['"]/g;
const DYNAMIC_IMPORT = /\b(?:import|require)\s*\(/;
const DOOR_NAMES = ['composeCheckerBlock', 'escapeLineText', 'placeFinding', TAIL_NAME];
const LINE_SPLIT = /\r\n|[\r\n]/;

const createHost = () => {
  const stdoutWrites = [];
  const stderrWrites = [];
  const host = {
    stdout: { write: (text) => stdoutWrites.push(text) },
    stderr: { write: (text) => stderrWrites.push(text) },
    exitCode: undefined,
  };
  return { host, stdoutWrites, stderrWrites };
};

const assertHost = ({ host, stdoutWrites, stderrWrites }, { expectedWrites, code, label }) => {
  assert.equal(stdoutWrites.length, expectedWrites.length, label);
  assert.deepEqual(stdoutWrites, expectedWrites, label);
  assert.deepEqual(stderrWrites, [], label);
  assert.equal(host.exitCode, code, label);
};

it('spec:checker-block/S4 writes each tail answer once and guards unexpected errors', async () => {
  assert.equal(typeof runCheckerTail, FUNCTION_TYPE);
  const answerRows = [
    { label: 'lines', answer: { code: 1, lines: ['first line', 'second line'] },
      writes: ['first line\nsecond line\n'] },
    { label: 'stdout without final line feed', answer: { code: 3, stdout: UNTERMINATED_LINES, stderr: IGNORED_STDERR },
      writes: [TERMINATED_LINES] },
    { label: 'stdout with final line feed', answer: { code: 0, stdout: TERMINATED_LINES, stderr: IGNORED_STDERR },
      writes: [TERMINATED_LINES] },
    { label: 'empty lines', answer: { code: 4, lines: [] }, writes: [] },
    { label: 'empty stdout', answer: { code: 5, stdout: '' }, writes: [] },
  ];
  for (const row of answerRows) {
    const direct = createHost();
    assert.equal(runCheckerTail(TAIL_OPTIONS, () => row.answer, direct.host), row.answer.code, row.label);
    assertHost(direct, { expectedWrites: row.writes, code: row.answer.code, label: row.label });
    const promised = createHost();
    const answer = runCheckerTail(TAIL_OPTIONS, () => Promise.resolve(row.answer), promised.host);
    assert.ok(answer instanceof Promise, row.label);
    assert.equal(await answer, row.answer.code, row.label);
    assertHost(promised, { expectedWrites: row.writes, code: row.answer.code, label: row.label });
  }
  const error = new Error('broken input\r\nmore context');
  const errorLines = [
    `${CHECKER_NAME}: FAIL \u2014 unexpected error: broken input`,
    `${CHECKER_NAME}: REMEDY \u2014 ${REMEDY_TEXT}`,
    ...error.stack.split(LINE_SPLIT),
  ];
  const thrown = createHost();
  const thrownAnswer = runCheckerTail(TAIL_OPTIONS, () => { throw error; }, thrown.host);
  assert.equal(thrownAnswer, EXIT_CODE);
  const expectedWrites = [errorLines.join(LINE_FEED) + LINE_FEED];
  assertHost(thrown, { expectedWrites, code: EXIT_CODE, label: 'thrown error' });
  const rejected = createHost();
  const rejectedAnswer = runCheckerTail(TAIL_OPTIONS, () => Promise.reject(error), rejected.host);
  assert.ok(rejectedAnswer instanceof Promise);
  assert.equal(await rejectedAnswer, EXIT_CODE);
  assertHost(rejected, { expectedWrites, code: EXIT_CODE, label: 'rejected error' });
  const refusalRows = [
    { name: 'Bad Name' }, { remedy: '' }, { exitCode: 0 },
  ];
  for (const fields of refusalRows) {
    const calls = [];
    const refused = createHost();
    assert.throws(() => runCheckerTail({ ...TAIL_OPTIONS, ...fields }, () => {
      calls.push('run');
      return answerRows[0].answer;
    }, refused.host), TypeError, JSON.stringify(fields));
    assert.deepEqual(calls, []);
    assertHost(refused, { expectedWrites: [], code: undefined, label: JSON.stringify(fields) });
  }
});

it('spec:checker-block/S5 keeps module imports pure and exports exactly the four door names', () => {
  for (const file of MODULE_FILES) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.equal(source.split(LINE_SPLIT)[0].startsWith('#!'), false, file);
    assert.doesNotMatch(source, /\b(?:isDirectRun|process|readFileSync|spawn)\b/, file);
    assert.doesNotMatch(source, DYNAMIC_IMPORT, file);
    const specifiers = Array.from(source.matchAll(STATIC_IMPORT), (match) => match[1]);
    for (const specifier of specifiers) {
      assert.ok(allowedImports.has(specifier) && specifier !== `./${file}`, `${file}: ${specifier}`);
    }
  }
  assert.deepEqual(Object.keys(door).sort(), DOOR_NAMES);
  for (const name of DOOR_NAMES) {
    assert.equal(typeof door[name], FUNCTION_TYPE);
    assert.equal(door[name], name === TAIL_NAME ? tail[name] : place[name]);
  }
});
