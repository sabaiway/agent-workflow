import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  AGY_BRIDGE, AGY_MANIFEST_PATH, AGY_MODEL_CONSTANT, AGY_POSTURE_ROWS, AGY_REVIEW_WRAPPER, AGY_RUN_WRAPPER, AGY_WRAPPERS,
  LEGACY_AGY_MODEL_CONSTANT,
} from './agy-facts.mjs';
import {
  CHECK_FLAG, DRIFTED_FACTS, FACTS_FILE, FIXTURE_MODEL, GATE_HOOK_LISTS_FAMILY, KIT_BRIDGES, LINE_BREAK, NO_PERMISSIONS, ROOT_READS_TEXT, ROOT_USER_ID,
  POSTURE_BEGIN, POSTURE_DEFAULTS_FAMILY, POSTURE_END, SERVICE_FACTS_FAMILY, STAGE_GUARD_LOCATIONS_FAMILY, TEXT_ENCODING,
  composeMarkerRefusals, composePostureRegionLines, describeRun, freezeTable, makeRoot, run, seedFamily, snapshotFiles,
} from './fixture.mjs';
import { planAllMirrors } from './mirrors.mjs';
import { BRIDGE_DIRECTORIES } from './manifest.mjs';
import * as postureDefaults from './posture-defaults.mjs';

const NEXT_MODEL = 'Fixture Borealis (Low)';
const HOSTILE_MODEL = 'Fixture $ " \\ $( : > "$MARKER" ) `: > "$MARKER"`';
const UNREADABLE = 'unreadable wrapper';
const BASH = 'bash';
const editManifest = (root, edit) => {
  const path = join(root, AGY_MANIFEST_PATH);
  const manifest = JSON.parse(readFileSync(path, TEXT_ENCODING));
  edit(manifest);
  writeFileSync(path, JSON.stringify(manifest));
};
const getRender = () => {
  assert.equal(typeof postureDefaults.renderPostureDefaults, 'function', 'renderPostureDefaults export is absent');
  return postureDefaults.renderPostureDefaults;
};

describe('spec:bridge-model/S19 posture defaults render as literal shell values', () => {
  for (const row of AGY_POSTURE_ROWS) {
    it(`renders the three contract lines for ${row.wrapper}`, () => {
      assert.equal(getRender()(row, { model: FIXTURE_MODEL }), composePostureRegionLines(FIXTURE_MODEL).join(LINE_BREAK));
    });
  }
  it('bash reads the hostile model byte-for-byte without running substitutions', (testContext) => {
    const render = getRender();
    const root = makeRoot(testContext);
    const marker = join(root, 'marker');
    const path = join(root, 'region.sh');
    for (const row of AGY_POSTURE_ROWS) {
      writeFileSync(path, render(row, { model: HOSTILE_MODEL }));
      const sourced = spawnSync(BASH, ['--noprofile', '--norc', '-c', `source "$1"; printf %s "$${AGY_MODEL_CONSTANT}"`, BASH, path], { env: { MARKER: marker } });
      assert.equal(sourced.error, undefined);
      assert.equal(sourced.status, 0, sourced.stderr.toString());
      assert.deepEqual(sourced.stdout, Buffer.from(HOSTILE_MODEL));
      assert.equal(existsSync(marker), false, 'no command substitution ran');
    }
  });
});

const manifestRefusals = freezeTable([
  ['single quote', "Fixture's model"], ['control byte', 'Fixture\x01model'], ['newline', 'Fixture\nmodel'],
  ['leading space', ' Fixture'], ['trailing space', 'Fixture '], ['empty string', ''],
  ['lone surrogate', '\ud800'], ['number', 42],
].map(([name, model]) => [name, AGY_MANIFEST_PATH, (root) => editManifest(root, (manifest) => { manifest.posture.model = model; })]));
const fixtureAssignment = composePostureRegionLines(FIXTURE_MODEL)[1];
const rewriteWrapper = (rewrite) => (root) => {
  const path = join(root, AGY_RUN_WRAPPER);
  writeFileSync(path, rewrite(readFileSync(path, TEXT_ENCODING)));
};
const wrapperRefusals = freezeTable([
  ['absent wrapper', (root) => rmSync(join(root, AGY_RUN_WRAPPER))],
  ['directory at wrapper path', (root) => { const path = join(root, AGY_RUN_WRAPPER); rmSync(path); mkdirSync(path); }],
  ['symlink at wrapper path', (root) => {
    const path = join(root, AGY_RUN_WRAPPER);
    const target = join(root, 'valid-wrapper.sh');
    renameSync(path, target); symlinkSync(target, path);
  }],
  ['symlink at bin directory', (root) => {
    const bin = dirname(join(root, AGY_RUN_WRAPPER));
    const target = join(root, 'valid-bin');
    renameSync(bin, target); symlinkSync(target, bin, 'dir');
  }],
  ...composeMarkerRefusals({ begin: POSTURE_BEGIN, end: POSTURE_END }).map(([name, rewrite]) => [name, rewriteWrapper(rewrite)]),
  ['marker with trailing whitespace', rewriteWrapper((text) => text.replace(POSTURE_BEGIN, `${POSTURE_BEGIN} `))],
  ['zero lines between markers', rewriteWrapper((text) => text.replace(`${fixtureAssignment}${LINE_BREAK}`, ''))],
  ['two lines between markers', rewriteWrapper((text) => text.replace(fixtureAssignment, `${fixtureAssignment}${LINE_BREAK}${fixtureAssignment}`))],
  ['double-quoted assignment', rewriteWrapper((text) => text.replace(fixtureAssignment, fixtureAssignment.replaceAll("'", '"')))],
  ['wrong constant assignment', rewriteWrapper((text) => text.replace(fixtureAssignment, fixtureAssignment.replace(AGY_MODEL_CONSTANT, LEGACY_AGY_MODEL_CONSTANT)))],
  ['text after closing quote', rewriteWrapper((text) => text.replace(fixtureAssignment, `${fixtureAssignment} extra`))],
].map(([name, edit]) => [name, AGY_RUN_WRAPPER, edit]));
const refusalCells = freezeTable([
  ...manifestRefusals,
  ['absent posture block', AGY_MANIFEST_PATH, (root) => editManifest(root, (manifest) => { delete manifest.posture; })],
  ['absent posture.model', AGY_MANIFEST_PATH, (root) => editManifest(root, (manifest) => { delete manifest.posture.model; })],
  ['invalid UTF-8 in the manifest', AGY_MANIFEST_PATH, (root) => {
    const path = join(root, AGY_MANIFEST_PATH);
    const [head, tail] = readFileSync(path, TEXT_ENCODING).split(FIXTURE_MODEL);
    writeFileSync(path, Buffer.concat([Buffer.from(head), Buffer.from([0xff]), Buffer.from(tail)]));
  }],
  ...wrapperRefusals,
  [UNREADABLE, AGY_RUN_WRAPPER, () => undefined],
  ['absent review wrapper', AGY_REVIEW_WRAPPER, (root) => rmSync(join(root, AGY_REVIEW_WRAPPER))],
]);

describe('spec:bridge-model/S20 posture defaults refuse every inadmissible state before any write', () => {
  for (const [name, path, edit] of refusalCells) {
    it(`refuses ${name} naming ${path} in both modes`, (testContext) => {
      if (name === UNREADABLE && process.getuid?.() === ROOT_USER_ID) return testContext.skip(ROOT_READS_TEXT);
      const root = makeRoot(testContext);
      seedFamily(root);
      writeFileSync(join(root, BRIDGE_DIRECTORIES[0], FACTS_FILE), DRIFTED_FACTS);
      edit(root);
      const before = snapshotFiles(root);
      const invoke = (operation) => {
        if (name !== UNREADABLE) return operation();
        const target = join(root, path);
        const mode = lstatSync(target).mode;
        chmodSync(target, NO_PERMISSIONS);
        try { return operation(); } finally { chmodSync(target, mode); }
      };
      assert.throws(() => invoke(() => planAllMirrors(root)), (error) => error.message.includes(path));
      assert.deepEqual(snapshotFiles(root), before);
      for (const argumentList of [[CHECK_FLAG], []]) {
        const refusal = invoke(() => run(argumentList, root));
        assert.equal(refusal.code, 1, describeRun(refusal));
        assert.ok(refusal.errorText.includes(path), describeRun(refusal));
        assert.deepEqual(snapshotFiles(root), before);
      }
    });
  }
});

describe('spec:bridge-model/S21 posture defaults converge with service facts and nested mirror writes', () => {
  it('plans posture-defaults immediately after stage-guard-locations', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    assert.deepEqual(planAllMirrors(root).slice(0, 4).map(({ family }) => family), [SERVICE_FACTS_FAMILY, GATE_HOOK_LISTS_FAMILY, STAGE_GUARD_LOCATIONS_FAMILY, POSTURE_DEFAULTS_FAMILY]);
  });
  it('checks both wrapper changes without writes, then one run converges canon and mirror', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const originals = AGY_WRAPPERS.map((wrapper) => readFileSync(join(root, wrapper), TEXT_ENCODING));
    const factsPath = join(AGY_BRIDGE, FACTS_FILE);
    const renderedFacts = readFileSync(join(root, factsPath));
    editManifest(root, (manifest) => { manifest.posture.model = NEXT_MODEL; });
    writeFileSync(join(root, factsPath), DRIFTED_FACTS);
    const before = snapshotFiles(root);
    const check = run([CHECK_FLAG], root);
    assert.equal(check.code, 1, check.errorText);
    for (const wrapper of AGY_WRAPPERS) {
      const expected = `${POSTURE_DEFAULTS_FAMILY}: would write ${wrapper}`;
      assert.ok(check.outputLines.includes(expected), `missing ${expected}\n${check.text}`);
    }
    assert.deepEqual(snapshotFiles(root), before);
    const apply = run([], root);
    assert.equal(apply.code, 0, apply.errorText);
    for (const [index, wrapper] of AGY_WRAPPERS.entries()) {
      const expected = originals[index].replace(composePostureRegionLines(FIXTURE_MODEL).join(LINE_BREAK), () => composePostureRegionLines(NEXT_MODEL).join(LINE_BREAK));
      assert.deepEqual(readFileSync(join(root, wrapper)), Buffer.from(expected), wrapper);
    }
    assert.deepEqual(readFileSync(join(root, factsPath)), renderedFacts);
    for (const path of [...AGY_WRAPPERS, AGY_MANIFEST_PATH, factsPath]) assert.deepEqual(readFileSync(join(root, KIT_BRIDGES, path)), readFileSync(join(root, path)), path);
    const clean = run([CHECK_FLAG], root);
    assert.equal(clean.code, 0, describeRun(clean));
  });
});
