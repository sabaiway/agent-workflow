import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import {
  APPLY_FLAG, CWD_FLAG, EMPTY, HELP_FLAG, PREVIEW_FLAG, SUCCESS, TEXT_ENCODING, UNKNOWN_FLAG, USAGE,
  entryPath, firstCore, makeProject, makeSettings, makeTemporaryDirectory, makeWiredProject, normalizeAnswer, snapshotTree,
} from './harness.test.mjs';

const wireCases = [
  { name: 'preview', commandArguments: [PREVIEW_FLAG], code: SUCCESS },
  { name: 'apply', commandArguments: [APPLY_FLAG], code: SUCCESS },
  { name: 'usage error', commandArguments: [UNKNOWN_FLAG], code: USAGE },
];
const usageCases = [
  [UNKNOWN_FLAG], [APPLY_FLAG, PREVIEW_FLAG], [APPLY_FLAG, APPLY_FLAG], [PREVIEW_FLAG, PREVIEW_FLAG],
  [HELP_FLAG, HELP_FLAG], [CWD_FLAG, '.', CWD_FLAG, '.'], [CWD_FLAG], [CWD_FLAG, EMPTY], [CWD_FLAG, APPLY_FLAG],
];
const forbidAccess = () => {
  const calls = [];
  const primitiveNames = ['exists', 'lstat', 'mkdir', 'readFile', 'writeFile', 'rename', 'rm', 'rand'];
  const dependencies = Object.fromEntries(primitiveNames.map((name) => [name, () => {
    calls.push(name);
    assert.fail(`a usage error must not call ${name}`);
  }]));
  return { calls, dependencies };
};
const observeReads = () => {
  const calls = [];
  return { calls, dependencies: { readFile: (path, options) => {
    calls.push(path);
    return readFileSync(path, options);
  } } };
};

describe('spec:core-seeds/S13 command wiring, usage exits and explicit working directory', () => {
  for (const cell of wireCases) {
    it(`spawned ${cell.name}`, async (testContext) => {
      const { runCoreSeeds } = await import('./run.mjs');
      await import('./cli.mjs');
      const actual = makeWiredProject(testContext);
      const expected = makeWiredProject(testContext);
      const workingDirectory = makeTemporaryDirectory(testContext);
      const expectedAnswer = runCoreSeeds([...cell.commandArguments, CWD_FLAG, expected.root], { workingDirectory });
      const child = spawnSync(process.execPath, [entryPath, ...cell.commandArguments, CWD_FLAG, actual.root], {
        cwd: workingDirectory, encoding: TEXT_ENCODING,
      });
      assert.ifError(child.error);
      assert.equal(expectedAnswer.code, cell.code, expectedAnswer.stderr);
      assert.deepEqual(normalizeAnswer({ code: child.status, stdout: child.stdout, stderr: child.stderr }, actual.root),
        normalizeAnswer(expectedAnswer, expected.root));
    });
  }
  for (const commandArguments of usageCases) {
    it(`rejects ${JSON.stringify(commandArguments)} without access`, async (testContext) => {
      const { runCoreSeeds } = await import('./run.mjs');
      const workingDirectory = makeTemporaryDirectory(testContext);
      const { calls, dependencies } = forbidAccess();
      const answer = runCoreSeeds(commandArguments, { workingDirectory, dependencies });
      assert.equal(answer.code, USAGE, answer.stderr);
      assert.equal(answer.stdout, EMPTY);
      assert.ok(answer.stderr);
      assert.deepEqual(calls, []);
    });
  }
  it('a valid preview reads through the injected dependencies', async (testContext) => {
    const { runCoreSeeds } = await import('./run.mjs');
    const { root } = makeWiredProject(testContext);
    const { calls, dependencies } = observeReads();
    assert.equal(runCoreSeeds([PREVIEW_FLAG], { workingDirectory: root, dependencies }).code, SUCCESS);
    assert.ok(calls.length);
  });
  it('help is successful', async (testContext) => {
    const { runCoreSeeds } = await import('./run.mjs');
    const workingDirectory = makeTemporaryDirectory(testContext);
    const { calls, dependencies } = forbidAccess();
    const answer = runCoreSeeds([HELP_FLAG], { workingDirectory, dependencies });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.ok(answer.stdout);
    assert.equal(answer.stderr, EMPTY);
    assert.deepEqual(calls, []);
  });
  it('explicit cwd selects the requested project rather than the working directory', async (testContext) => {
    const { runCoreSeeds } = await import('./run.mjs');
    const target = makeWiredProject(testContext);
    const other = makeProject(testContext, { project: makeSettings() });
    const before = snapshotTree(other.root);
    const answer = runCoreSeeds([CWD_FLAG, target.root], { workingDirectory: other.root });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.ok(answer.stdout.includes(firstCore), answer.stdout);
    assert.deepEqual(snapshotTree(other.root), before);
  });
});
