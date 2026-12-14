import assert from 'node:assert/strict';
import { chmodSync, rmSync, renameSync, symlinkSync, truncateSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  makeTemporaryDirectory, DENIED_ACCESS, NO_PERMISSIONS, OPEN_ACCESS, skipWhereRootReads,
} from '../../../scripts/testing/repository-builders/index.mjs';
import {
  PAIRS_PATH, TREE_PAIR, CANON_FILE, MIRROR_FILE, CANON_FOLDER, MIRROR_FOLDER, composePairsText, writePairs,
} from '../coverage-check-harness.test.mjs';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';

const FILE_PAIR = { canon: 'original.mjs', mirror: 'copy.mjs' };
const PAIRS = [TREE_PAIR, FILE_PAIR];
const OTHER_FILE = 'other.mjs';
const LINK_TARGET = 'linked';
const MALFORMED = 'malformed';
const SCHEMA_KEY = 'schema';
const PAIRS_KEY = 'pairs';
const EXTRA_KEY = 'strayKey';
const WRONG_SCHEMA = 2;
const SYMBOLIC_LINK = 'symbolic link';
const UNCLEAN_END = 'a/../b/';
const PARENT_SEGMENT = '../';
const IDENTICAL_BYTES = [0x65, 0x00, 0xc3];
const DIFFERENT_BYTES = [0x65, 0x00, 0xc2];
const EMPTY_TEXT = '';
const OVER_CAP_BYTES = 1;

const validText = composePairsText({ pairs: PAIRS });
const writeBytes = (root, { path, bytes }) => writeFixtureText(root, { relativePath: path, text: Buffer.from(bytes) });
const replaceWithLink = (root, path) => {
  const target = join(root, LINK_TARGET);
  renameSync(join(root, path), target);
  symlinkSync(target, join(root, path));
};
const linkPairs = (root) => replaceWithLink(root, PAIRS_PATH);
const OVERLAP_PAIRS = [
  { name: 'equal ends', pairs: [{ canon: 'a/', mirror: 'a/' }], path: 'a/' },
  { name: 'mirror inside canon', pairs: [{ canon: 'a/', mirror: 'a/b/' }], path: 'a/b/' },
  { name: 'canon inside mirror', pairs: [{ canon: 'a/b/', mirror: 'a/' }], path: 'a/' },
  { name: 'another canon inside a mirror', pairs: [TREE_PAIR, { canon: 'mirror/nested/', mirror: 'other/' }], path: 'mirror/nested/' },
  { name: 'nested mirrors', pairs: [TREE_PAIR, { canon: 'other/', mirror: 'mirror/nested/' }], path: 'mirror/nested/' },
  { name: 'duplicate mirror', pairs: [TREE_PAIR, { canon: 'other/', mirror: 'mirror/' }], path: 'mirror/' },
];
const refusalRows = [
  { name: 'duplicate key', text: '{"schema":1,"schema":1,"pairs":[]}', defect: MALFORMED },
  { name: 'unknown top key', text: composePairsText({ pairs: PAIRS, [EXTRA_KEY]: true }), defect: JSON.stringify(EXTRA_KEY) },
  { name: 'unknown pair key', text: composePairsText({ pairs: [{ ...TREE_PAIR, [EXTRA_KEY]: true }] }), defect: JSON.stringify(EXTRA_KEY) },
  { name: 'wrong type', text: composePairsText({ pairs: true }), defect: JSON.stringify(PAIRS_KEY) },
  { name: 'wrong schema', text: composePairsText({ schema: WRONG_SCHEMA }), defect: SCHEMA_KEY },
  { name: 'unclean canon end', text: composePairsText({ pairs: [{ canon: UNCLEAN_END, mirror: TREE_PAIR.mirror }] }), defect: JSON.stringify(UNCLEAN_END) },
  { name: 'unclean mirror end', text: composePairsText({ pairs: [{ canon: TREE_PAIR.canon, mirror: UNCLEAN_END }] }), defect: JSON.stringify(UNCLEAN_END) },
  { name: 'mixed pair ends', text: composePairsText({ pairs: [{ canon: TREE_PAIR.canon, mirror: FILE_PAIR.mirror }] }), defect: JSON.stringify(FILE_PAIR.mirror) },
  ...OVERLAP_PAIRS.map(({ name, pairs, path }) => ({ name, text: composePairsText({ pairs }), defect: JSON.stringify(path) })),
  { name: 'symbolic link at pairs file', text: validText, prepare: linkPairs, defect: SYMBOLIC_LINK },
];

const seedFiles = (root) => {
  for (const path of [CANON_FILE, MIRROR_FILE, FILE_PAIR.canon, FILE_PAIR.mirror, OTHER_FILE]) {
    writeBytes(root, { path, bytes: IDENTICAL_BYTES });
  }
};
const judgeRows = [
  { access: OPEN_ACCESS, name: 'tree pair', relativePath: MIRROR_FILE, expected: CANON_FILE },
  { access: OPEN_ACCESS, name: 'file pair', relativePath: FILE_PAIR.mirror, expected: FILE_PAIR.canon },
  { access: OPEN_ACCESS, name: 'divergent undecodable bytes', relativePath: MIRROR_FILE, prepare: (root) => writeBytes(root, { path: MIRROR_FILE, bytes: DIFFERENT_BYTES }) },
  { access: OPEN_ACCESS, name: 'missing canon', relativePath: MIRROR_FILE, prepare: (root) => rmSync(join(root, CANON_FILE)) },
  { access: OPEN_ACCESS, name: 'linked mirror', relativePath: MIRROR_FILE, prepare: (root) => replaceWithLink(root, MIRROR_FILE) },
  { access: OPEN_ACCESS, name: 'linked canon', relativePath: MIRROR_FILE, prepare: (root) => replaceWithLink(root, CANON_FILE) },
  { access: OPEN_ACCESS, name: 'linked mirror folder', relativePath: MIRROR_FILE, prepare: (root) => replaceWithLink(root, MIRROR_FOLDER) },
  { access: OPEN_ACCESS, name: 'linked canon folder', relativePath: MIRROR_FILE, prepare: (root) => replaceWithLink(root, CANON_FOLDER) },
  { access: DENIED_ACCESS, name: 'unreadable canon', relativePath: MIRROR_FILE, prepare: (root) => chmodSync(join(root, CANON_FILE), NO_PERMISSIONS) },
  { access: OPEN_ACCESS, name: 'counterparts over the compare cap', relativePath: MIRROR_FILE, prepare: (root, { COMPARED_FILE_CAP: comparedFileCap }) => {
    for (const path of [CANON_FILE, MIRROR_FILE]) truncateSync(join(root, path), comparedFileCap + OVER_CAP_BYTES);
  } },
  { access: OPEN_ACCESS, name: 'mirror path holding a .. segment', relativePath: `${TREE_PAIR.mirror}${PARENT_SEGMENT}${CANON_FILE}` },
  { access: OPEN_ACCESS, name: 'no pair', relativePath: OTHER_FILE },
];

describe('spec:coverage-check/S10 readMirrorPairs and findIdenticalCanon called directly over a temp root: no pairs file answers no pair; a valid file holding a tree pair and a file ' +
  'pair answers both; a duplicate key, an unknown key at the top and in a pair, a value of the wrong type, schema 2, an unclean canon end, an unclean mirror end, a pair with only one ' +
  'end ending in /, a mirror equal to its canon, a mirror inside its canon, a canon inside its own mirror, a canon of one pair inside another pair\'s mirror, two mirrors where one ' +
  'lies inside the other, a duplicate mirror and a symbolic link at the pairs file each throw an error naming docs/ai/coverage-mirrors.json and the defect; findIdenticalCanon ' +
  'answers the canon path for a mirror file under a tree pair and for a file pair\'s mirror, each byte-equal to its canon, and nothing for a divergent mirror, a mirror with no canon ' +
  'file, a mirror or canon that is a symbolic link, a mirror under a linked folder, an unreadable canon, a byte-equal mirror and canon each one byte over the compare cap, a mirror ' +
  'path holding a .. segment and a path under no pair', () => {
  it('answers no pairs when the file is absent', async (context) => {
    const { readMirrorPairs } = await import('./mirror-pairs.mjs');
    assert.deepEqual(readMirrorPairs(makeTemporaryDirectory(context)), []);
  });
  it('reads a tree pair and a file pair', async (context) => {
    const { readMirrorPairs } = await import('./mirror-pairs.mjs');
    const root = makeTemporaryDirectory(context);
    writePairs(root, validText);
    assert.deepEqual(readMirrorPairs(root), PAIRS);
  });
  for (const row of refusalRows) {
    it(`refuses ${row.name}`, async (context) => {
      const { readMirrorPairs } = await import('./mirror-pairs.mjs');
      const root = makeTemporaryDirectory(context);
      writePairs(root, row.text);
      row.prepare?.(root);
      assert.throws(() => readMirrorPairs(root), (error) => {
        assert.ok(error instanceof Error);
        assert.ok(error.message.includes(PAIRS_PATH), error.message);
        assert.ok(error.message.replaceAll(PAIRS_PATH, EMPTY_TEXT).includes(row.defect), error.message);
        return true;
      });
    });
  }
  for (const row of judgeRows) {
    it(`judges ${row.name}`, async (context) => {
      const mirrorPairs = await import('./mirror-pairs.mjs');
      if (skipWhereRootReads(context, row)) return;
      const root = makeTemporaryDirectory(context);
      seedFiles(root);
      row.prepare?.(root, mirrorPairs);
      assert.equal(mirrorPairs.findIdenticalCanon(root, { pairs: PAIRS, relativePath: row.relativePath }), row.expected);
    });
  }
});
