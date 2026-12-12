import assert from 'node:assert/strict';
import { existsSync, lstatSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { GATES } from '../../../references/scripts/shared/index.mjs';
import { SUPPRESSIONS_PATH, createDocsRoot, createFailingSeams, createModuleTest, write, ACCESS_ERROR, IO_ERROR, UTF8, createFailingRead, PERMISSION_ERROR, FAILED_STATE, STOPPED_STATE, createFileSystemError,
  LAST_INDEX, MISSING_FILE, RESTORE_PATTERN
} from '../project-harness.test.mjs';

const testRestore = createModuleTest(() => import('./restore.mjs'));
const RESTORED = 'restored';
const UNCHANGED = 'unchanged';
const BEFORE = '{"before":true}\n';
const AFTER = '{"after":true}\n';
const writePresentFile = (root, { relativePath, content }) => {
  if (content !== undefined) write(root, { path: relativePath, body: content });
};
const assertFileContents = (file, expected) => {
  if (expected === undefined) return assert.equal(existsSync(file), false);
  assert.equal(readFileSync(file, UTF8), expected);
};
const encodeKeptBytes = (content) => content === undefined ? undefined : Buffer.from(content);
const UNCHANGED_WRITE_MESSAGE = 'an unchanged restore must not write';
const refuseMutation = () => { throw new Error(UNCHANGED_WRITE_MESSAGE); };
const unchangedSeams = Object.freeze({ writeFile: refuseMutation, rename: refuseMutation, rm: refuseMutation });

describe('keepFile keeps bytes or absence and names a failed keep', () => {
  for (const [label, content, seams] of [
    ['its bytes without usable no-follow open flags', BEFORE, { constants: {} }],
    ['its absence', undefined],
  ]) {
    it(`keeps ${label}`, testRestore(({ keepFile }, context) => {
      const root = createDocsRoot(context);
      writePresentFile(root, { relativePath: GATES, content });
      assert.deepEqual(keepFile({ root, relativePath: GATES, seams }), encodeKeptBytes(content));
    }));
  }

  it(`stops keeping ${GATES} when its read fails with ${MISSING_FILE}`, testRestore(({ keepFiles }, context) => {
    const root = createDocsRoot(context);
    const file = write(root, { path: GATES, body: BEFORE });
    const seams = { readFile: createFailingRead({ file, code: MISSING_FILE }) };
    const answer = keepFiles({ root, relativePaths: [GATES], seams });
    assert.equal(answer.state, STOPPED_STATE);
    assert.ok(answer.stop.includes(GATES), answer.stop);
    assert.ok(answer.stop.includes(MISSING_FILE), answer.stop);
    assertFileContents(file, BEFORE);
  }));
});

const FLUSH_OPTION = 'flush';
const refuseDirectorySync = () => { throw createFileSystemError(IO_ERROR); };
const createRestoreSeams = (options) => ({
  syncDirectory: refuseDirectorySync,
  writeFile: (file, ...argumentsList) => {
    options.push(argumentsList.at(LAST_INDEX));
    writeFileSync(file, ...argumentsList);
  },
});
const restoreCases = [
  ['restores original absence after a file appeared', undefined, AFTER, RESTORED, undefined, createRestoreSeams],
  ['restores original bytes after a file disappeared', BEFORE, undefined, RESTORED, BEFORE],
  ['restores original bytes over changed bytes', BEFORE, AFTER, RESTORED, BEFORE, createRestoreSeams],
  ['leaves an absent file unchanged', undefined, undefined, UNCHANGED, undefined],
  ['leaves equal bytes unchanged', BEFORE, BEFORE, UNCHANGED, BEFORE],
];
const refuseOperation = (targets) => ({ root, code }) => createFailingSeams({ root, targets, code });
const removeAfterInspection = ({ file }) => {
  const hits = [];
  const lstat = (path) => {
    const leaf = lstatSync(path);
    if (path !== file) return leaf;
    hits.push(path);
    rmSync(file);
    return leaf;
  };
  return { hits, seams: { lstat } };
};

describe('restoreFile answers restored, unchanged or failed', () => {
  for (const [label, kept, current, state, expected, prepareSeams] of restoreCases) {
    it(label, testRestore(({ restoreFile }, context) => {
      const root = createDocsRoot(context);
      const file = join(root, SUPPRESSIONS_PATH);
      writePresentFile(root, { relativePath: SUPPRESSIONS_PATH, content: current });
      const writeOptions = [];
      const seams = prepareSeams?.(writeOptions) ?? (state === UNCHANGED ? unchangedSeams : {});
      const answer = restoreFile({ root, relativePath: SUPPRESSIONS_PATH, kept: encodeKeptBytes(kept), seams });
      assert.equal(answer.state, state);
      assertFileContents(file, expected);
      if (prepareSeams && kept !== undefined) assert.deepEqual(writeOptions.map((options) => Object.hasOwn(options, FLUSH_OPTION)), [false]);
      if (state === UNCHANGED) return assert.equal(answer.line, undefined);
      assert.ok(answer.line.includes(SUPPRESSIONS_PATH), answer.line);
      assert.match(answer.line, RESTORE_PATTERN);
      assert.match(answer.line, kept === undefined ? /absence/i : /bytes/i);
    }));
  }

  for (const [label, kept, prepareSeams, code, standing] of [
    ['removal is refused', undefined, refuseOperation({ rm: [SUPPRESSIONS_PATH] }), PERMISSION_ERROR, AFTER],
    ['writing the kept bytes is refused', BEFORE, refuseOperation({ writeFile: [SUPPRESSIONS_PATH] }), ACCESS_ERROR, AFTER],
    ['publishing the kept bytes is refused', BEFORE, refuseOperation({ rename: [SUPPRESSIONS_PATH] }), ACCESS_ERROR, AFTER],
    ['the file disappears before its read', BEFORE, removeAfterInspection, MISSING_FILE, undefined],
  ]) {
    it(`reports failed restore when ${label}`, testRestore(({ restoreFile }, context) => {
      const root = createDocsRoot(context);
      const file = write(root, { path: SUPPRESSIONS_PATH, body: AFTER });
      const { hits, seams } = prepareSeams({ root, file, code });
      const answer = restoreFile({ root, relativePath: SUPPRESSIONS_PATH, kept: encodeKeptBytes(kept), seams });
      assert.equal(answer.state, FAILED_STATE);
      assert.ok(hits.length);
      assert.ok(answer.line.includes(SUPPRESSIONS_PATH), answer.line);
      assert.ok(answer.line.includes(code), answer.line);
      assert.match(answer.line, /may stand as the failed step left it/i);
      assertFileContents(file, standing);
    }));
  }
});
