import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, realpathSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import {
  ALIAS_DIRECTORY, EMPTY, EXTRA_FLAG, EXTRA_PATH, FACT_TEXT, MISSING_CODE, MISSING_PATH, NOT_DIRECTORY_CODE,
  OUTSIDE_PATH, OUT_FLAG, ROOT, SUCCESS, SYSTEM_TEMPORARY, TEXT_ENCODING, addEnvironment, assertFactsStop,
  buildPathContext, causes, makeTemporaryDirectory, run, writeFixture,
} from '../harness.test.mjs';

const LOCAL_NAME = 'local';
const OTHER_NAME = 'other';
const BEFORE_WRITE = 'previous scratch text';
const ROOT_ALIAS_NAME = 'root-alias';
const REACHED_WRITER = 'outside destination reached the writer';
const refuseWrite = () => assert.fail(REACHED_WRITER);

const makeContext = (paths) => addEnvironment(
  buildPathContext({ workingDirectory: paths.workingDirectory, temporaryDirectory: paths.local }), { TMPDIR: paths.missing },
);

const prepareDirectories = (testContext) => {
  const workingDirectory = makeTemporaryDirectory(testContext);
  const local = join(workingDirectory, LOCAL_NAME);
  const other = join(workingDirectory, OTHER_NAME);
  const alias = join(workingDirectory, ALIAS_DIRECTORY);
  const rootAlias = join(workingDirectory, ROOT_ALIAS_NAME);
  mkdirSync(local);
  mkdirSync(other);
  symlinkSync(local, alias);
  symlinkSync(ROOT, rootAlias);
  const file = join(workingDirectory, EXTRA_PATH);
  writeFixture(file, FACT_TEXT);
  return { workingDirectory, local, other, alias, rootAlias, file, missing: join(workingDirectory, MISSING_PATH), system: realpathSync(SYSTEM_TEMPORARY) };
};

const rootCases = [
  ['distinct real roots in source order', (paths) => ({ temporaryDirectory: paths.local, environment: { TMPDIR: paths.other }, roots: [paths.local, paths.other, paths.system] })],
  ['absent TMPDIR', (paths) => ({ temporaryDirectory: paths.local, environment: {}, roots: [paths.local, paths.system] })],
  ['empty TMPDIR', (paths) => ({ temporaryDirectory: paths.local, environment: { TMPDIR: EMPTY }, roots: [paths.local, paths.system] })],
  ['relative TMPDIR', (paths) => ({ temporaryDirectory: paths.local, environment: { TMPDIR: OTHER_NAME }, roots: [paths.local, paths.other, paths.system] })],
  ['relative temporary directory', (paths) => ({ temporaryDirectory: LOCAL_NAME, environment: {}, roots: [paths.local, paths.system] })],
  ['symlink and duplicate roots', (paths) => ({ temporaryDirectory: paths.alias, environment: { TMPDIR: paths.local }, roots: [paths.local, paths.system] })],
  ['system root duplicated', (paths) => ({ temporaryDirectory: paths.system, environment: { TMPDIR: paths.system }, roots: [paths.system] })],
  ['filesystem root omitted', (paths) => ({ temporaryDirectory: ROOT, environment: { TMPDIR: paths.other }, roots: [paths.other, paths.system] })],
  ['symlink resolving to filesystem root omitted', (paths) => ({ temporaryDirectory: paths.local, environment: { TMPDIR: paths.rootAlias }, roots: [paths.local, paths.system] })],
  ['unresolvable TMPDIR recorded', (paths) => ({ temporaryDirectory: paths.local, environment: { TMPDIR: paths.missing }, roots: [paths.local, paths.system], unresolved: [{ directory: paths.missing, code: MISSING_CODE }] })],
  ['TMPDIR that is a regular file recorded', (paths) => ({ temporaryDirectory: paths.local, environment: { TMPDIR: paths.file }, roots: [paths.local, paths.system], unresolved: [{ directory: paths.file, code: NOT_DIRECTORY_CODE }] })],
  ['one unresolvable directory named twice recorded once', (paths) => ({ temporaryDirectory: paths.missing, environment: { TMPDIR: paths.missing }, roots: [paths.system], unresolved: [{ directory: paths.missing, code: MISSING_CODE }] })],
  ['unresolvable temporary directory recorded', (paths) => ({ temporaryDirectory: paths.missing, environment: { TMPDIR: paths.other }, roots: [paths.other, paths.system], unresolved: [{ directory: paths.missing, code: MISSING_CODE }] })],
];
const commands = [
  [OUT_FLAG, (path) => [EXTRA_FLAG, FACT_TEXT, OUT_FLAG, path], causes.outsideTemporary],
  [EXTRA_FLAG, (path) => [EXTRA_FLAG, `@${path}`], causes.outsideExtra],
];

describe('spec:grounding/S17 temporary roots resolve distinctly and name failures only on refusals', () => {
  for (const [name, choose] of rootCases) {
    it(name, async (testContext) => {
      const { resolveTemporaryRoots } = await import('./temporary-roots.mjs');
      const paths = prepareDirectories(testContext);
      const { temporaryDirectory, environment, roots, unresolved = [] } = choose(paths);
      assert.deepEqual(resolveTemporaryRoots({ workingDirectory: paths.workingDirectory, temporaryDirectory, environment }), { roots, unresolved });
    });
  }

  for (const [flag, composeArguments, cause] of commands) {
    it(`${flag} outside the temporary surface names unresolved TMPDIR`, async (testContext) => {
      const paths = prepareDirectories(testContext);
      const answer = await run(composeArguments(OUTSIDE_PATH), { ...makeContext(paths), writeFile: refuseWrite });
      assertFactsStop(answer, [flag, cause, OUTSIDE_PATH, paths.missing, MISSING_CODE]);
    });
    it(`${flag} inside the temporary surface ignores the unrelated resolution failure`, async (testContext) => {
      const paths = prepareDirectories(testContext);
      const context = makeContext(paths);
      const path = join(paths.local, EXTRA_PATH);
      writeFixture(path, flag === OUT_FLAG ? BEFORE_WRITE : FACT_TEXT);
      const answer = await run(composeArguments(path), context);
      assert.equal(answer.code, SUCCESS, answer.stderr);
      assert.equal(answer.stderr, EMPTY);
      assert.equal(flag === OUT_FLAG ? readFileSync(path, TEXT_ENCODING) : answer.stdout, FACT_TEXT);
      if (flag === OUT_FLAG) assert.ok(answer.stdout.includes(path), answer.stdout);
    });
  }
});
