import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, lstatSync, mkdirSync, readFileSync, readlinkSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { repositoryRoot } from './manifest.mjs';
import {
  CHECK_FLAG, COMMAND_CANON, COMMAND_COPY, EXIT_FAILURE, EXIT_SUCCESS, LINE_BREAK, NOT_REGULAR_TEXT, NO_PERMISSIONS, REFUSAL, MEMORY_SCRIPTS,
  ROOT_READS_TEXT, ROOT_USER_ID, TEXT_ENCODING,
  assertRefused, assertUnchanged, composeMarkerRefusals, describeRun, freezeTable, makeRoot, run, seedFamily,
  snapshotFiles,
} from './fixture.mjs';

const BEGIN = '// generated from agent-workflow-memory/references/scripts/shared/locations.mjs by scripts/sync-mirrors.mjs; do not edit';
const END = '// end of the generated locations';
const STALE_BOUNDS_PATH = 'docs/ai/stale-test-bounds.json';
const HEAD_LINE = 'export const head = true;';
const TAIL_LINE = 'export const tail = true;';
const SHARED_INDEX = 'shared/index.mjs';
const LINK_TARGET = 'linked-command-target.mjs';
const LINKED_COPY_TARGET = 'linked-copy-target.mjs';
const LINKED_FOLDER = 'linked-scripts-target';
const LINK_FILE = 'file';
const LINK_DIRECTORY = 'dir';
const MISSING_CANON = 'canon dir is missing:';
const STRING_TYPE = 'string';
const NO_ARGUMENTS = Object.freeze([]);
const DENIED_CODE = 'EACCES';

const sharedIndexSpecifier = pathToFileURL(join(repositoryRoot, MEMORY_SCRIPTS, SHARED_INDEX)).href;
const composeBoundsLine = (path) => `const TEST_BOUNDS = ${JSON.stringify(path)};`;
const staleLine = composeBoundsLine(STALE_BOUNDS_PATH);
const staleCommand = `${[HEAD_LINE, BEGIN, staleLine, END, TAIL_LINE].join(LINE_BREAK)}${LINE_BREAK}`;

const seedStaleRegion = (root) => {
  seedFamily(root);
  for (const commandPath of [COMMAND_CANON, COMMAND_COPY]) writeFileSync(join(root, commandPath), staleCommand);
};

const replaceWithLink = (root, { path, target, linkType }) => {
  const linkPath = join(root, path);
  const targetPath = join(root, target);
  renameSync(linkPath, targetPath);
  symlinkSync(targetPath, linkPath, linkType);
};

const makeDirectoryCopy = (root) => {
  rmSync(join(root, COMMAND_COPY));
  mkdirSync(join(root, COMMAND_COPY));
};

const makeLinkedCopy = (root) => replaceWithLink(root, { path: COMMAND_COPY, target: LINKED_COPY_TARGET, linkType: LINK_FILE });
const makeLinkedCommand = (root) => replaceWithLink(root, { path: COMMAND_CANON, target: LINK_TARGET, linkType: LINK_FILE });
const makeLinkedFolder = (root) => replaceWithLink(root, { path: MEMORY_SCRIPTS, target: LINKED_FOLDER, linkType: LINK_DIRECTORY });

const rewriteCanon = (root, rewrite) => {
  const canonPath = join(root, COMMAND_CANON);
  writeFileSync(canonPath, rewrite(readFileSync(canonPath, TEXT_ENCODING)));
};

const refusalCells = freezeTable([
  ...composeMarkerRefusals({ begin: BEGIN, end: END }).map(([name, rewrite]) => ({
    name, edit: (root) => rewriteCanon(root, rewrite), path: COMMAND_CANON, wording: REFUSAL,
  })),
  { name: 'a missing canon command', edit: (root) => rmSync(join(root, COMMAND_CANON)), path: COMMAND_CANON, wording: REFUSAL },
  { name: 'a linked canon command', edit: makeLinkedCommand, path: COMMAND_CANON, wording: REFUSAL },
  { name: 'a link in the canon command path', edit: makeLinkedFolder, path: COMMAND_CANON, wording: REFUSAL },
  { name: 'a mirror copy that is a directory', edit: makeDirectoryCopy, path: COMMAND_COPY, wording: NOT_REGULAR_TEXT },
  { name: 'a mirror copy that is a link to a regular file', edit: makeLinkedCopy, path: COMMAND_COPY, wording: NOT_REGULAR_TEXT },
  { name: 'a missing memory scripts folder', edit: (root) => rmSync(join(root, MEMORY_SCRIPTS), { recursive: true }), path: MEMORY_SCRIPTS, wording: MISSING_CANON },
]);

const readLink = (path) => lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink() ? readlinkSync(path) : undefined;

describe('spec:kit-command/S16 kit-command-locations sync and refusals', () => {
  it('checks matching stale regions without writes and names both command paths', (testContext) => {
    const root = makeRoot(testContext);
    seedStaleRegion(root);
    const previousFiles = snapshotFiles(root);
    const check = run([CHECK_FLAG], root);
    assertUnchanged(root, previousFiles);
    assert.equal(check.code, EXIT_FAILURE, describeRun(check));
    for (const path of [COMMAND_CANON, COMMAND_COPY]) assert.ok(check.text.includes(path), describeRun(check));
  });

  it('rewrites the region from TEST_BOUNDS, copies its bytes to the mirror, then checks clean', async (testContext) => {
    const root = makeRoot(testContext);
    seedStaleRegion(root);
    const apply = run(NO_ARGUMENTS, root);
    assert.equal(apply.code, EXIT_SUCCESS, describeRun(apply));
    const { TEST_BOUNDS: testBounds } = await import(sharedIndexSpecifier);
    assert.equal(typeof testBounds, STRING_TYPE);
    const expectedCommand = staleCommand.replace(staleLine, composeBoundsLine(testBounds));
    const canonBytes = readFileSync(join(root, COMMAND_CANON));
    assert.ok(canonBytes.equals(Buffer.from(expectedCommand)), COMMAND_CANON);
    assert.ok(readFileSync(join(root, COMMAND_COPY)).equals(canonBytes), COMMAND_COPY);
    const check = run([CHECK_FLAG], root);
    assert.equal(check.code, EXIT_SUCCESS, describeRun(check));
  });

  for (const { name, edit, path, wording } of refusalCells) {
    it(`refuses ${name} without writes`, (testContext) => {
      const root = makeRoot(testContext);
      seedStaleRegion(root);
      edit(root);
      const paths = [join(root, COMMAND_CANON), join(root, MEMORY_SCRIPTS), join(root, COMMAND_COPY)];
      const links = paths.map(readLink);
      assertRefused(root, { path, wording });
      assert.deepEqual(paths.map(readLink), links);
    });
  }

  it('refuses a mirror copy whose bytes cannot be read, naming it, without writes', (testContext) => {
    if (process.getuid?.() === ROOT_USER_ID) return testContext.skip(ROOT_READS_TEXT);
    const root = makeRoot(testContext);
    seedStaleRegion(root);
    const previousFiles = snapshotFiles(root);
    const copyPath = join(root, COMMAND_COPY);
    const { mode } = lstatSync(copyPath);
    for (const argumentList of [[CHECK_FLAG], NO_ARGUMENTS]) {
      chmodSync(copyPath, NO_PERMISSIONS);
      const refusal = run(argumentList, root);
      chmodSync(copyPath, mode);
      assert.equal(refusal.code, EXIT_FAILURE, describeRun(refusal));
      assert.ok(refusal.errorText.includes(COMMAND_COPY) && refusal.errorText.includes(DENIED_CODE), describeRun(refusal));
      assertUnchanged(root, previousFiles);
    }
    return undefined;
  });
});
