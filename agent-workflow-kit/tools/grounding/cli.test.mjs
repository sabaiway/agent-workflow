import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listModuleSources } from '../../../scripts/testing/module-sources.mjs';
import {
  BUDGET_SETTING, EMPTY, EXTRA_FLAG, EXTRA_PATH, FACT_TEXT, HELP_FLAG, LINE_END, MISSING_PATH, OUTSIDE_PATH, STOP,
  SUCCESS, TRIM_BUDGET, UNKNOWN_FLAG, USAGE_ERROR, TEXT_ENCODING, buildContext, extraReference, findGitDirectory, longFact,
  makeTemporaryDirectory, writeFixture,
} from './harness.test.mjs';

const entry = join(import.meta.dirname, 'cli.mjs');
const processReader = /\bprocess\b|\bconsole\b|\bglobalThis\b|['"](?:node:)?os['"]/u;
const exactFact = FACT_TEXT.trimEnd();
const exactBudget = Buffer.byteLength(exactFact);
const assertTrimmed = (answer, budget) => {
  assert.ok(answer.stdout);
  assert.ok(answer.stderr);
  assert.ok(Buffer.byteLength(answer.stdout) <= budget);
};
const assertExact = (answer, budget) => {
  assert.equal(answer.stdout, exactFact);
  assert.equal(Buffer.byteLength(answer.stdout), budget);
  assert.equal(answer.stderr, EMPTY);
};
const assertNamed = (subject) => (answer) => {
  assert.equal(answer.stdout, EMPTY);
  assert.ok(answer.stderr.includes(subject), answer.stderr);
};
const cases = [
  { name: 'help', commandArguments: [HELP_FLAG], code: SUCCESS, check: (answer) => assert.ok(answer.stdout) },
  { name: 'trimmed payload of a file in the working directory', commandArguments: [EXTRA_FLAG, extraReference], code: SUCCESS, check: assertTrimmed },
  { name: 'payload exactly at budget', commandArguments: [EXTRA_FLAG, exactFact], code: SUCCESS, budget: exactBudget, check: assertExact },
  { name: 'STOP naming the temporary directory', commandArguments: [EXTRA_FLAG, `@${OUTSIDE_PATH}`], code: STOP, temporaryName: MISSING_PATH, check: assertNamed(MISSING_PATH) },
  { name: 'usage error', commandArguments: [UNKNOWN_FLAG], code: USAGE_ERROR, check: assertNamed(UNKNOWN_FLAG) },
];

const terminateLine = (text) => text && !text.endsWith(LINE_END) ? `${text}${LINE_END}` : text;

describe('spec:grounding/S2 — cli forwards both channels and all exit codes with only the necessary newline', () => {
  for (const { name, commandArguments, code, budget = TRIM_BUDGET, temporaryName, check } of cases) {
    it(name, async (testContext) => {
      const { runGrounding } = await import('./index.mjs');
      const directory = makeTemporaryDirectory(testContext);
      writeFixture(join(directory, EXTRA_PATH), longFact);
      // TMP alone reaches only the process's temporary directory: the context's environment names its root by TMPDIR.
      const temporaryVariables = temporaryName === undefined ? { TMPDIR: directory } : { TMP: join(directory, temporaryName) };
      const [temporaryDirectory] = Object.values(temporaryVariables);
      const environment = { PATH: findGitDirectory(), HOME: directory, ...temporaryVariables, [BUDGET_SETTING]: String(budget) };
      const expected = runGrounding(commandArguments, buildContext({ workingDirectory: directory, temporaryDirectory, environment }));
      assert.equal(expected.code, code, expected.stderr);
      check(expected, budget);
      const child = spawnSync(process.execPath, [entry, ...commandArguments], {
        cwd: directory, env: environment, encoding: TEXT_ENCODING,
      });
      assert.ifError(child.error);
      assert.equal(child.status, expected.code, name);
      assert.equal(child.stdout, terminateLine(expected.stdout), name);
      assert.equal(child.stderr, terminateLine(expected.stderr), name);
    });
  }
});

it('cli is the only module source allowed to access the process', () => {
  const paths = listModuleSources(import.meta.dirname);
  assert.ok(paths.includes(entry), entry);
  for (const path of paths.filter((source) => source !== entry)) {
    assert.doesNotMatch(readFileSync(path, TEXT_ENCODING), processReader, path);
  }
});
