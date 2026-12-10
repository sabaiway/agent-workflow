import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import {
  CHECK_FLAG, EXIT_FAILURE, EXIT_SUCCESS, LINE_BREAK, makeRoot, seedFamily,
  run, snapshotFiles, assertUnchanged, assertRefused, REFUSAL, describeRun, KIT_SCRIPTS, TOOL_FILE, FACTS_FILE, DRIFTED_FACTS,
} from './fixture.mjs';
import { AGY_BRIDGE } from './agy-facts.mjs';

const TARGET_PATH = 'docs/ai/coverage-mirrors.json';
const DOCS_DIRECTORY = 'docs';
const DOCS_TREE = 'docs/ai';
const LINK_TARGET = 'linked-target';
const STALE_TEXT = 'stale';
const SCHEMA = 1;
const INDENTATION = 2;
const NO_ARGUMENTS = [];
const EMPTY_COUNT = 0;
const ABSENT_ROOT_ROWS = [
  { name: 'no docs folder', folders: [] },
  { name: 'docs folder without docs/ai', folders: [DOCS_DIRECTORY] },
];
const LINK_KIND = 'link';
const FILE_KIND = 'file';
const FOLDER_KIND = 'folder';
const REFUSAL_ROWS = [
  { name: 'linked docs', path: DOCS_DIRECTORY, kind: LINK_KIND },
  { name: 'docs is a file', path: DOCS_DIRECTORY, kind: FILE_KIND },
  { name: 'linked docs/ai', path: DOCS_TREE, kind: LINK_KIND },
  { name: 'docs/ai is a file', path: DOCS_TREE, kind: FILE_KIND },
  { name: 'linked target', path: TARGET_PATH, kind: LINK_KIND },
  { name: 'target is a folder', path: TARGET_PATH, kind: FOLDER_KIND },
];
const placeLinkedTarget = (root, path) => {
  const target = join(root, LINK_TARGET);
  if (path === join(root, TARGET_PATH)) writeFileSync(target, STALE_TEXT);
  else mkdirSync(target);
  symlinkSync(target, path);
};

const composeExpected = (pairs) => JSON.stringify({ schema: SCHEMA, pairs }, null, INDENTATION) + LINE_BREAK;
const makeSeededRoot = (context) => {
  const root = makeRoot(context);
  seedFamily(root);
  return root;
};
const makeDocsTree = (root) => mkdirSync(join(root, DOCS_TREE), { recursive: true });
const placeRefusal = (root, row) => {
  const path = join(root, row.path);
  mkdirSync(dirname(path), { recursive: true });
  if (row.kind === FILE_KIND) return writeFileSync(path, STALE_TEXT);
  if (row.kind === LINK_KIND) return placeLinkedTarget(root, path);
  return mkdirSync(path);
};
describe('spec:coverage-check/S12 the mirror sync\'s coverage-mirrors family over a temp root: the rendered file is the JSON of MIRROR_PAIRS with schema 1; a default run writes docs/ai/coverage-mirrors.json and ' +
  'a following --check exits 0; a stale file makes --check exit 1 naming it and writing nothing; a root with no docs/ai plans nothing and --check exits 0; a linked docs, a docs that is a file, a linked ' +
  'docs/ai, a docs/ai that is a file, a symbolic link at the target and a folder at the target each refuse by name with nothing written by any family', () => {
  it('renders the manifest pairs as schema 1 JSON', async () => {
    const { renderCoverageMirrors } = await import('./coverage-mirrors.mjs');
    const { MIRROR_PAIRS: pairs } = await import('./manifest.mjs');
    assert.equal(renderCoverageMirrors(pairs), composeExpected(pairs));
  });
  it('writes the rendered pairs and checks clean', async (context) => {
    const { MIRROR_PAIRS: pairs } = await import('./manifest.mjs');
    const { readMirrorPairs } = await import('../../agent-workflow-kit/tools/coverage-check/index.mjs');
    const root = makeSeededRoot(context);
    makeDocsTree(root);
    const applyRun = run(NO_ARGUMENTS, root);
    assert.equal(applyRun.code, EXIT_SUCCESS, describeRun(applyRun));
    assert.ok(readFileSync(join(root, TARGET_PATH)).equals(Buffer.from(composeExpected(pairs))), TARGET_PATH);
    const readPairs = readMirrorPairs(root);
    assert.ok(readPairs.length > EMPTY_COUNT);
    assert.deepEqual(readPairs, pairs);
    const checkRun = run([CHECK_FLAG], root);
    assert.equal(checkRun.code, EXIT_SUCCESS, describeRun(checkRun));
  });
  it('checks stale pairs without writing', (context) => {
    const root = makeSeededRoot(context);
    makeDocsTree(root);
    const applyRun = run(NO_ARGUMENTS, root);
    assert.equal(applyRun.code, EXIT_SUCCESS, describeRun(applyRun));
    writeFileSync(join(root, TARGET_PATH), STALE_TEXT);
    const beforeFiles = snapshotFiles(root);
    const checkRun = run([CHECK_FLAG], root);
    assertUnchanged(root, beforeFiles);
    assert.equal(checkRun.code, EXIT_FAILURE, `--check must refuse stale ${TARGET_PATH}`);
    assert.ok(checkRun.text.includes(TARGET_PATH), `--check must name ${TARGET_PATH}`);
  });
  for (const row of ABSENT_ROOT_ROWS) {
    it(`plans nothing and checks clean with ${row.name}`, async (context) => {
      const { planCoverageMirrors } = await import('./coverage-mirrors.mjs');
      const root = makeSeededRoot(context);
      for (const folder of row.folders) mkdirSync(join(root, folder));
      assert.deepEqual(planCoverageMirrors(root).changes, []);
      const checkRun = run([CHECK_FLAG], root);
      assert.equal(checkRun.code, EXIT_SUCCESS, describeRun(checkRun));
    });
  }
  for (const row of REFUSAL_ROWS) {
    it(`refuses ${row.name} before any family writes`, (context) => {
      const root = makeSeededRoot(context);
      writeFileSync(join(root, AGY_BRIDGE, FACTS_FILE), DRIFTED_FACTS);
      writeFileSync(join(root, KIT_SCRIPTS, TOOL_FILE), STALE_TEXT);
      placeRefusal(root, row);
      assertRefused(root, { path: row.path, wording: `${row.path}: ${REFUSAL}` });
    });
  }
});
