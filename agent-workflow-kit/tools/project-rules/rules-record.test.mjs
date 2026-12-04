// The record writer: a write when every condition holds, the other themes' entries kept, and every
// stop case naming its condition while the tree stays byte for byte as it was.

import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  LAYOUT_EFFECTIVE_FILE, LAYOUT_KIT_FILE, KIT_TEXT, LAYOUT_LOCAL_FILE, LOCAL_TEXT, MERGED_FATES, MERGED_TEXT, RECORD_FILE,
  makeKitCopyProject, composeEntry, composeLegacyEntry, makeProject, makeMergedProject, requireExport, composeRecordText, removeProject, digestOf, snapshotTree,
} from './rules-harness.test.mjs';

const THEME = 'project-layout';
const OTHER = Object.freeze({ name: 'other-theme', template: 'x', readWhen: 'y' });
const TWO_THEMES = Object.freeze([
  Object.freeze({ name: THEME, template: 'references/rules/project-layout.md', readWhen: 'Creating, moving or naming a file, a module or a spec' }),
  OTHER,
]);
const NO_FRONTMATTER = '# Project layout\n\nA module is a directory. Tests live in test/.\n';

const roots = [];
const track = (root) => {
  roots.push(root);
  return root;
};
after(() => {
  for (const root of roots) removeProject(root);
});

const writeRecordOf = async () => requireExport('./rules-record.mjs', 'writeRecord');
const recordOf = (root) => JSON.parse(readFileSync(join(root, RECORD_FILE), 'utf8'));
const place = (root, rel, body) => {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), body);
};
const link = (root, target, rel) => {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  symlinkSync(target, join(root, rel));
};
const copyPassed = () => composeEntry({ kit: KIT_TEXT, effective: KIT_TEXT });
const mergePassed = () => composeEntry({ kit: KIT_TEXT, local: LOCAL_TEXT, effective: MERGED_TEXT, fates: MERGED_FATES });

describe('spec:project-rules/S3 record writes the closed entry, keeps every other theme and replaces an unreadable record', () => {
  it('writes schema 2 with the local absent stated for a kit copy with no record', async () => {
    const writeRecord = await writeRecordOf();
    const root = track(makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT }));
    const result = writeRecord(root, THEME, copyPassed());
    assert.equal(result.ok, true);
    assert.equal(result.path, RECORD_FILE);
    assert.deepEqual(result.entry, copyPassed());
    assert.equal(readFileSync(join(root, RECORD_FILE), 'utf8'), composeRecordText({ [THEME]: copyPassed() }));
    assert.equal(recordOf(root).themes[THEME].local, 'absent');
    assert.equal(result.changes.length, 1);
    assert.match(result.changes[0], /the kit file word for word/);
  });

  it('writes the merge entry with normalized fates', async () => {
    const writeRecord = await writeRecordOf();
    const root = track(makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_LOCAL_FILE]: LOCAL_TEXT, [LAYOUT_EFFECTIVE_FILE]: MERGED_TEXT }));
    const result = writeRecord(root, THEME, { ...mergePassed(), fates: MERGED_FATES.map((fate) => '  ' + fate.replaceAll(' ', '  ') + ' ') });
    assert.equal(result.ok, true);
    assert.deepEqual(result.entry, mergePassed());
    assert.deepEqual(recordOf(root), { schema: 2, themes: { [THEME]: mergePassed() } });
    assert.equal(readFileSync(join(root, RECORD_FILE), 'utf8'), composeRecordText({ [THEME]: mergePassed() }));
  });

  it('replaces the theme entry of an existing record on a re-record', async () => {
    const writeRecord = await writeRecordOf();
    const root = track(makeKitCopyProject());
    place(root, LAYOUT_LOCAL_FILE, LOCAL_TEXT);
    place(root, LAYOUT_EFFECTIVE_FILE, MERGED_TEXT);
    const result = writeRecord(root, THEME, mergePassed());
    assert.equal(result.ok, true);
    assert.deepEqual(result.entry, mergePassed());
    assert.equal(readFileSync(join(root, RECORD_FILE), 'utf8'), composeRecordText({ [THEME]: mergePassed() }));
  });

  it('keeps another theme entry with its values and its place first', async () => {
    const writeRecord = await writeRecordOf();
    const other = composeEntry({ kit: 'other kit', local: 'other local', effective: 'other effective', fates: ['K1 replaced-by L1'] });
    const root = track(makeProject({
      [LAYOUT_KIT_FILE]: KIT_TEXT,
      [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT,
      [RECORD_FILE]: composeRecordText({ [OTHER.name]: other }),
    }));
    const result = writeRecord(root, THEME, copyPassed(), { themes: TWO_THEMES });
    assert.equal(result.ok, true);
    const written = recordOf(root);
    assert.deepEqual(result.entry, written.themes[THEME]);
    assert.deepEqual(written.themes[OTHER.name], other);
    assert.deepEqual(Object.keys(written.themes), [OTHER.name, THEME]);
    assert.equal(readFileSync(join(root, RECORD_FILE), 'utf8'), composeRecordText({ [OTHER.name]: other, [THEME]: copyPassed() }));
  });

  it('carries a schema 1 other entry unchanged as legacy into schema 2', async () => {
    const writeRecord = await writeRecordOf();
    const other = composeLegacyEntry(composeEntry({ kit: 'other kit', local: 'other local', effective: 'other effective' }));
    const root = track(makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT, [RECORD_FILE]: composeRecordText({ [OTHER.name]: other }, 1) }));
    const result = writeRecord(root, THEME, copyPassed(), { themes: TWO_THEMES });
    assert.equal(result.ok, true);
    assert.deepEqual(result.entry, copyPassed());
    assert.deepEqual(recordOf(root), { schema: 2, themes: { [OTHER.name]: other, [THEME]: copyPassed() } });
    assert.equal(readFileSync(join(root, RECORD_FILE), 'utf8'), composeRecordText({ [OTHER.name]: other, [THEME]: copyPassed() }));
  });

  it('replaces a record that is not JSON with one holding only the written entry', async () => {
    const writeRecord = await writeRecordOf();
    const root = track(makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT, [RECORD_FILE]: '{ not json\n' }));
    const result = writeRecord(root, THEME, copyPassed());
    assert.equal(result.ok, true);
    assert.deepEqual(result.entry, copyPassed());
    assert.equal(readFileSync(join(root, RECORD_FILE), 'utf8'), composeRecordText({ [THEME]: copyPassed() }));
  });

  it('replaces a record with schema 3 with one holding only the written entry', async () => {
    const writeRecord = await writeRecordOf();
    const root = track(makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT, [RECORD_FILE]: composeRecordText({ [THEME]: copyPassed() }, 3) }));
    const result = writeRecord(root, THEME, copyPassed());
    assert.equal(result.ok, true);
    assert.deepEqual(result.entry, copyPassed());
    assert.equal(readFileSync(join(root, RECORD_FILE), 'utf8'), composeRecordText({ [THEME]: copyPassed() }));
  });

  it('replaces a record whose kit digest is wrapped in an array with one holding only the written entry', async () => {
    const writeRecord = await writeRecordOf();
    const entry = { ...composeLegacyEntry(copyPassed()), kit: [copyPassed().kit] };
    const root = track(makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT, [RECORD_FILE]: JSON.stringify({ schema: 1, themes: { [THEME]: entry } }) }));
    const result = writeRecord(root, THEME, copyPassed());
    assert.equal(result.ok, true);
    assert.deepEqual(result.entry, copyPassed());
    assert.equal(readFileSync(join(root, RECORD_FILE), 'utf8'), composeRecordText({ [THEME]: copyPassed() }));
  });
});

// refuses(root, theme, passed, condition, deps?) → the refusal, asserted to name the condition and to
// leave the tree as it was.
const refuses = async (root, theme, passed, condition, deps = {}) => {
  const writeRecord = await writeRecordOf();
  track(root);
  const before = snapshotTree(root);
  const result = writeRecord(root, theme, passed, deps);
  assert.equal(result.ok, false);
  assert.equal(result.condition, condition);
  assert.equal(typeof result.message, 'string');
  assert.deepEqual(snapshotTree(root), before);
  return result;
};

describe('spec:project-rules/S4 record writes nothing and names the failed condition', () => {
  it('theme: a theme outside the registry', async () => {
    await refuses(makeKitCopyProject(), 'no-such-theme', copyPassed(), 'theme');
  });

  it('record-path: the record path is a directory', async () => {
    const root = makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT });
    mkdirSync(join(root, RECORD_FILE));
    await refuses(root, THEME, copyPassed(), 'record-path');
  });

  it('record-path: the record is a symlink to a valid record file', async () => {
    const root = makeProject({
      [LAYOUT_KIT_FILE]: KIT_TEXT,
      [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT,
      'elsewhere/sources.json': composeRecordText({ [THEME]: copyPassed() }),
    });
    link(root, join(root, 'elsewhere/sources.json'), RECORD_FILE);
    await refuses(root, THEME, copyPassed(), 'record-path');
  });

  it('record-path: the effective directory is a symlink to a real directory holding the files', async () => {
    const root = makeProject({
      [LAYOUT_KIT_FILE]: KIT_TEXT,
      'real-effective/project-layout.md': KIT_TEXT,
      'real-effective/sources.json': composeRecordText({ [THEME]: copyPassed() }),
    });
    link(root, join(root, 'real-effective'), 'docs/ai/rules/effective');
    await refuses(root, THEME, copyPassed(), 'record-path');
  });

  it('record-path: a node on the record path that lstat cannot inspect', async () => {
    const lstat = () => {
      throw Object.assign(new Error('permission denied'), { code: 'EACCES' });
    };
    const result = await refuses(makeKitCopyProject(), THEME, copyPassed(), 'record-path', { lstat });
    assert.match(result.message, /EACCES/);
  });

  it('write: a write door that throws', async () => {
    const write = () => {
      throw new Error('disk full');
    };
    const result = await refuses(makeKitCopyProject(), THEME, copyPassed(), 'write', { write });
    assert.match(result.message, /disk full/);
  });

  it('unreadable-file: docs/ai/rules/local is a symlink to a real directory holding a valid local', async () => {
    const root = makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: MERGED_TEXT, 'real-local/project-layout.md': LOCAL_TEXT });
    link(root, join(root, 'real-local'), dirname(LAYOUT_LOCAL_FILE));
    await refuses(root, THEME, mergePassed(), 'unreadable-file');
  });

  it('unreadable-file: the local is a directory', async () => {
    const root = makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: MERGED_TEXT });
    mkdirSync(join(root, LAYOUT_LOCAL_FILE), { recursive: true });
    await refuses(root, THEME, mergePassed(), 'unreadable-file');
  });

  it('unreadable-file: the kit is a symlink to a regular file', async () => {
    const root = makeProject({ [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT, 'elsewhere/kit.md': KIT_TEXT });
    link(root, join(root, 'elsewhere/kit.md'), LAYOUT_KIT_FILE);
    await refuses(root, THEME, copyPassed(), 'unreadable-file');
  });

  it('missing-file: the kit is missing', async () => {
    await refuses(makeProject({ [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT }), THEME, copyPassed(), 'missing-file');
  });

  it('missing-file: the effective file is missing', async () => {
    await refuses(makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [RECORD_FILE]: composeRecordText({}) }), THEME, copyPassed(), 'missing-file');
  });

  it('frontmatter: a merge whose effective text carries none', async () => {
    const root = makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_LOCAL_FILE]: LOCAL_TEXT, [LAYOUT_EFFECTIVE_FILE]: NO_FRONTMATTER });
    const passed = composeEntry({ kit: KIT_TEXT, local: LOCAL_TEXT, effective: NO_FRONTMATTER });
    await refuses(root, THEME, passed, 'frontmatter');
  });

  it('kit-moved: the passed kit digest is wrong', async () => {
    await refuses(makeKitCopyProject(), THEME, { ...copyPassed(), kit: digestOf('another kit') }, 'kit-moved');
  });

  it('effective-moved: the passed effective digest is wrong', async () => {
    await refuses(makeKitCopyProject(), THEME, { ...copyPassed(), effective: digestOf('another effective') }, 'effective-moved');
  });

  it('local-moved: the passed local digest is wrong', async () => {
    await refuses(makeMergedProject(), THEME, { ...mergePassed(), local: digestOf('another local') }, 'local-moved');
  });

  it('local-presence: a local file while the passed local is absent', async () => {
    const passed = composeEntry({ kit: KIT_TEXT, effective: MERGED_TEXT });
    await refuses(makeMergedProject(), THEME, passed, 'local-presence');
  });

  it('local-presence: no local file while the passed local is a digest', async () => {
    await refuses(makeKitCopyProject(), THEME, { ...copyPassed(), local: digestOf(LOCAL_TEXT) }, 'local-presence');
  });

  it('effective-differs-from-kit: no local file and effective bytes unequal to the kit', async () => {
    const root = makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: MERGED_TEXT });
    await refuses(root, THEME, composeEntry({ kit: KIT_TEXT, effective: MERGED_TEXT }), 'effective-differs-from-kit');
  });

  it('fate-without-local: a fate given for a kit copy with no local file', async () => {
    await refuses(makeKitCopyProject(), THEME, { ...copyPassed(), fates: ['K1 replaced-by L1'] }, 'fate-without-local');
  });

  it('a refusal never calls the write door', async () => {
    const calls = [];
    const write = (...args) => {
      calls.push(args);
    };
    await refuses(makeMergedProject(), THEME, { ...mergePassed(), kit: digestOf('another kit') }, 'kit-moved', { write });
    assert.deepEqual(calls, []);
  });
});

describe('spec:project-rules/S45 a local merge is written exactly when its proof holds', () => {
  for (const [name, local, effective, fates] of [
    ['the harness merge', LOCAL_TEXT, MERGED_TEXT, MERGED_FATES],
    ['a local rule folded into the identical kit rule', KIT_TEXT, KIT_TEXT, ['L1 folded-into E1']],
    ['the local file replacing the kit rule with its heading kept', LOCAL_TEXT, LOCAL_TEXT, ['K1 replaced-by L1']],
  ]) {
    it('writes ' + name, async () => {
      const root = track(makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_LOCAL_FILE]: local, [LAYOUT_EFFECTIVE_FILE]: effective }));
      const passed = composeEntry({ kit: KIT_TEXT, local, effective, fates });
      const result = (await writeRecordOf())(root, THEME, passed);
      assert.equal(result.ok, true);
      assert.deepEqual(result.entry, passed);
      assert.deepEqual(recordOf(root), { schema: 2, themes: { [THEME]: passed } });
      assert.equal(result.changes.length, fates.length);
    });
  }
  it('refuses an unproved merge with the proof lines and nothing written', async () => {
    const root = makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_LOCAL_FILE]: LOCAL_TEXT, [LAYOUT_EFFECTIVE_FILE]: MERGED_TEXT });
    const result = await refuses(root, THEME, { ...mergePassed(), fates: [] }, 'unproved-merge');
    const proveMerge = await requireExport('./rules-check.mjs', 'proveMerge');
    const proof = proveMerge({ kit: KIT_TEXT, local: LOCAL_TEXT, effective: MERGED_TEXT, fates: [] });
    assert.equal(proof.ok, false);
    assert.match(result.message, /kit order: .*K1/);
    for (const line of proof.lines) assert.ok(result.message.includes(line), line);
  });
  it('refuses missing frontmatter before unproved-merge', async () => {
    const root = makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_LOCAL_FILE]: LOCAL_TEXT, [LAYOUT_EFFECTIVE_FILE]: NO_FRONTMATTER });
    await refuses(root, THEME, composeEntry({ kit: KIT_TEXT, local: LOCAL_TEXT, effective: NO_FRONTMATTER, fates: ['K99 replaced-by L1'] }), 'frontmatter');
  });
});
