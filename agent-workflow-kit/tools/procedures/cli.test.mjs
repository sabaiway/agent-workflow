import { it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ENGINE_ENV } from '../engine-source.mjs';
import { CONFIG_ERROR, EXECUTION, HELP_FLAG, LINE_END, MALFORMED_JSON, SUCCESS, UNKNOWN_FLAG, USAGE_ERROR, buildProject, listModuleSources, makeFixedEngine } from './harness.test.mjs';

const entry = join(import.meta.dirname, 'cli.mjs');
const CANON = '## plan-execution\nSlots: execute, review\nFixed recipe steps.\n';
const processReader = /\bprocess\s*\.|\bhomedir\b/;
const cases = [
  { name: 'help', commandArguments: [HELP_FLAG], code: SUCCESS },
  { name: 'render over malformed autonomy', commandArguments: [EXECUTION], code: CONFIG_ERROR },
  { name: 'usage error', commandArguments: [UNKNOWN_FLAG], code: USAGE_ERROR },
];

it('spec:procedures/S2 — cli is the sole process reader and forwards all three exit wires', async (testContext) => {
  const { runProcedures } = await import('./index.mjs');
  const project = buildProject(testContext);
  project.writeAutonomy(MALFORMED_JSON);
  const engine = makeFixedEngine(CANON, testContext);
  const { workingDirectory } = project;
  const environment = { [ENGINE_ENV]: engine, HOME: workingDirectory, XDG_CONFIG_HOME: workingDirectory, PATH: '' };
  for (const { name, commandArguments, code } of cases) {
    const expected = runProcedures(commandArguments, { workingDirectory, environment, home: workingDirectory });
    assert.equal(expected.code, code, name);
    if (code === CONFIG_ERROR) {
      assert.ok(expected.stdout, name);
      assert.ok(expected.stderr, name);
    }
    const child = spawnSync(process.execPath, [entry, ...commandArguments], { cwd: workingDirectory, env: environment, encoding: 'utf8' });
    assert.ifError(child.error);
    assert.equal(child.status, expected.code, name);
    assert.equal(child.stdout, expected.stdout ? `${expected.stdout}${LINE_END}` : '', name);
    assert.equal(child.stderr, expected.stderr ? `${expected.stderr}${LINE_END}` : '', name);
  }
  const files = listModuleSources(import.meta.dirname);
  assert.ok(files.includes(entry));
  for (const path of files.filter((path) => path !== entry)) assert.doesNotMatch(readFileSync(path, 'utf8'), processReader, path);
});
