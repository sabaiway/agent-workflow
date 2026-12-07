import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import {
  CHECK_FLAG, EXECUTABLE_BITS, EXECUTABLE_MODE, KIT_BRIDGES, KIT_SCRIPTS, KIT_TEMPLATES, MEMORY_SCRIPTS, MEMORY_TEMPLATES,
  BIN_DIRECTORY, BRIDGE_FAMILY_PREFIX, EXTRA_TEMPLATE, LINE_BREAK, NO_PERMISSIONS, PAYLOAD_PRUNE_FAMILY, PLAIN_MODE, PRUNE_CANON,
  PRUNE_COPY, REFERENCE_SCRIPTS_FAMILY, RUN_SCRIPT, SKILL_FILE, STRAY_TEXT, TEXT_ENCODING, TOOL_FILE, describeRun, makeRoot, run,
  seedFamily,
} from './fixture.mjs';
import { BRIDGE_DIRS, TEMPLATE_HARD_EXCLUDES } from './manifest.mjs';
import { planAllMirrors } from './mirrors.mjs';

const SHARED_MODULE = 'shared/markdown-blocks.mjs';
const NESTED_SCRIPT = 'archives/archive-decisions.mjs';
const EDITED_CANON = '# edited canon\n';
const EDITED_TOOL = 'export const tool = 2;\n';
const GATES_TEMPLATE = 'gates.json';
const EDITED_TEMPLATE = '{"edited":true}\n';
const NEW_TOOL = `${BIN_DIRECTORY}/new-tool.sh`;
const NODE_MODULES = 'node_modules';
const GIT_DIRECTORY = '.git';
const strayDependency = join(NODE_MODULES, 'dep');
const FAMILY_JSON = 'family.json';
const FAMILY_MODULE = 'family.mjs';
const flatCopy = basename(NESTED_SCRIPT);
const DROPPED_MODULE = 'stale/old.mjs';
const EMPTY_FAMILY = '{"schema":1,"entries":[]}\n';
const FLAT_STAND_IN = '// flat stand-in, drifted\n';

describe('canon drift → sync restores byte-identity (all three families)', () => {
  it('bridge canon edit is copied to the mirror', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    writeFileSync(join(root, BRIDGE_DIRS[0], SKILL_FILE), EDITED_CANON);
    const { code, text } = run([], root);
    assert.equal(code, 0);
    assert.match(text, new RegExp(`${BRIDGE_FAMILY_PREFIX}${BRIDGE_DIRS[0]}: copied .*SKILL\\.md`));
    assert.equal(readFileSync(join(root, KIT_BRIDGES, BRIDGE_DIRS[0], SKILL_FILE), TEXT_ENCODING), EDITED_CANON);
  });
  it('reference-scripts canon edit is copied to the kit fallback', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    writeFileSync(join(root, MEMORY_SCRIPTS, TOOL_FILE), EDITED_TOOL);
    const { code } = run([], root);
    assert.equal(code, 0);
    assert.equal(readFileSync(join(root, KIT_SCRIPTS, TOOL_FILE), TEXT_ENCODING), EDITED_TOOL);
  });
  it('a manifest template edit is copied; --check reports it with exit 1 first', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    writeFileSync(join(root, MEMORY_TEMPLATES, GATES_TEMPLATE), EDITED_TEMPLATE);
    const check = run([CHECK_FLAG], root);
    assert.equal(check.code, 1, '--check exits 1 on a would-be change');
    assert.match(check.text, /templates: would copy .*gates\.json/);
    const apply = run([], root);
    assert.equal(apply.code, 0);
    assert.equal(readFileSync(join(root, KIT_TEMPLATES, GATES_TEMPLATE), TEXT_ENCODING), EDITED_TEMPLATE);
  });
});
describe('set-equality (full-tree families)', () => {
  it('an extraneous bridge-mirror file is DELETED', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const stray = join(root, KIT_BRIDGES, BRIDGE_DIRS[1], 'leftover.md');
    writeFileSync(stray, 'stale mirror-only file\n');
    const { code, text } = run([], root);
    assert.equal(code, 0);
    assert.match(text, /deleted .*leftover\.md/);
    assert.ok(!existsSync(stray), 'the extraneous mirror file is gone');
  });
  it('node_modules/.git on the canon side never enter the mirror (walk exclusions)', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const canon = join(root, BRIDGE_DIRS[0]);
    const mirror = join(root, KIT_BRIDGES, BRIDGE_DIRS[0]);
    mkdirSync(join(canon, strayDependency), { recursive: true });
    writeFileSync(join(canon, strayDependency, 'index.js'), STRAY_TEXT);
    mkdirSync(join(canon, GIT_DIRECTORY), { recursive: true });
    writeFileSync(join(canon, GIT_DIRECTORY, 'HEAD'), 'ref\n');
    const { code } = run([], root);
    assert.equal(code, 0);
    assert.ok(!existsSync(join(mirror, NODE_MODULES)), 'node_modules never copied');
    assert.ok(!existsSync(join(mirror, GIT_DIRECTORY)), '.git never copied');
  });
});
describe('template exclusions (D1)', () => {
  it('hard-excluded divergence is NEVER copied — a run leaves both sides as they were', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const kitSide = join(root, KIT_TEMPLATES);
    const before = TEMPLATE_HARD_EXCLUDES.map((template) => readFileSync(join(kitSide, template), TEXT_ENCODING));
    const { code } = run([], root);
    assert.equal(code, 0);
    TEMPLATE_HARD_EXCLUDES.forEach((template, index) => {
      assert.equal(readFileSync(join(kitSide, template), TEXT_ENCODING), before[index], `${template} stays divergent (deliberate)`);
    });
  });
  it('a template file OUTSIDE the manifest is untouched even when divergent', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const kitExtra = join(root, KIT_TEMPLATES, EXTRA_TEMPLATE);
    const before = readFileSync(kitExtra, TEXT_ENCODING);
    const { code } = run([], root);
    assert.equal(code, 0);
    assert.equal(readFileSync(kitExtra, TEXT_ENCODING), before);
  });
  it('a manifest template missing on the canon side fails LOUD naming the file', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    rmSync(join(root, MEMORY_TEMPLATES, GATES_TEMPLATE));
    const { code, errorText } = run([CHECK_FLAG], root);
    assert.equal(code, 1);
    assert.match(errorText, /missing on the canon side: agent-workflow-memory\/references\/templates\/gates\.json/);
  });
});
describe('mode preservation (D2)', () => {
  it('a canon-executable file synced into a NEW mirror path keeps the executable bit', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const newTool = join(root, BRIDGE_DIRS[0], NEW_TOOL);
    writeFileSync(newTool, '#!/bin/sh\necho new\n');
    chmodSync(newTool, EXECUTABLE_MODE);
    const { code } = run([], root);
    assert.equal(code, 0);
    const mirrored = join(root, KIT_BRIDGES, BRIDGE_DIRS[0], NEW_TOOL);
    assert.ok(existsSync(mirrored));
    assert.notEqual(statSync(mirrored).mode & EXECUTABLE_BITS, 0, 'the executable bit survives the copy');
  });
  it('an exec-bit drift alone (same bytes) is detected and repaired', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const mirrorTool = join(root, KIT_BRIDGES, BRIDGE_DIRS[0], RUN_SCRIPT);
    chmodSync(mirrorTool, PLAIN_MODE);
    const check = run([CHECK_FLAG], root);
    assert.equal(check.code, 1, 'mode drift is a would-be change');
    const apply = run([], root);
    assert.equal(apply.code, 0);
    assert.notEqual(statSync(mirrorTool).mode & EXECUTABLE_BITS, 0, 'the executable bit is restored');
  });
});

const seedTree = (root) => {
  const canon = join(root, MEMORY_SCRIPTS);
  const mirror = join(root, KIT_SCRIPTS);
  const folders = [join(canon, dirname(SHARED_MODULE)), join(canon, dirname(NESTED_SCRIPT)), join(mirror, dirname(DROPPED_MODULE))];
  for (const directory of folders) mkdirSync(directory, { recursive: true });
  writeFileSync(join(canon, FAMILY_JSON), EMPTY_FAMILY);
  writeFileSync(join(mirror, FAMILY_JSON), EMPTY_FAMILY);
  writeFileSync(join(canon, FAMILY_MODULE), `export const FAMILY_FILE = "${FAMILY_JSON}";\n`);
  writeFileSync(join(mirror, FAMILY_MODULE), 'export const FAMILY_FILE = "stale";\n');
  writeFileSync(join(canon, SHARED_MODULE), 'export const blocks = 1;\n');
  writeFileSync(join(canon, NESTED_SCRIPT), '#!/usr/bin/env node\n');
  chmodSync(join(canon, NESTED_SCRIPT), EXECUTABLE_MODE);
  writeFileSync(join(mirror, flatCopy), '// the old flat copy\n');
  writeFileSync(join(mirror, DROPPED_MODULE), '// a module the canon dropped\n');
  const flat = join(root, 'scripts');
  mkdirSync(flat, { recursive: true });
  const standIns = { [FAMILY_MODULE]: FLAT_STAND_IN, [TOOL_FILE]: FLAT_STAND_IN, 'sync-mirrors.mjs': '// root-only tool\n' };
  for (const [name, body] of Object.entries(standIns)) writeFileSync(join(flat, name), body);
  return { canon, mirror, flat, standIns };
};

describe('spec:script-family/S6 the reference-scripts tree syncs whole and leaves the flat scripts/ alone', () => {
  it('copies a changed or absent canon file, deletes an extraneous mirror file, and reads and writes no file of the flat scripts/', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const { canon, mirror, flat, standIns } = seedTree(root);
    const sealed = Object.keys(standIns).map((name) => join(flat, name));
    for (const path of sealed) chmodSync(path, NO_PERMISSIONS);
    const { check, apply } = (() => {
      try { return { check: run([CHECK_FLAG], root), apply: run([], root) }; }
      finally { for (const path of sealed) chmodSync(path, PLAIN_MODE); }
    })();
    assert.equal(check.errorText, '', 'the check read nothing it could not');
    for (const script of [FAMILY_MODULE, SHARED_MODULE, NESTED_SCRIPT]) {
      assert.match(check.text, new RegExp(`^${REFERENCE_SCRIPTS_FAMILY}: would copy ${KIT_SCRIPTS}/${script}$`, 'm'));
    }
    for (const script of [flatCopy, DROPPED_MODULE]) {
      assert.match(check.text, new RegExp(`^${REFERENCE_SCRIPTS_FAMILY}: would delete ${KIT_SCRIPTS}/${script}$`, 'm'));
    }
    assert.doesNotMatch(`${check.text}${LINE_BREAK}${apply.text}`, /root-scripts|(?:copy|copied|delete|deleted) scripts\//, 'no flat scripts/ path is planned');
    assert.equal(apply.code, 0, `the sync failed:\n${describeRun(apply)}`);
    for (const script of [FAMILY_JSON, FAMILY_MODULE, SHARED_MODULE, NESTED_SCRIPT]) {
      assert.ok(readFileSync(join(mirror, script)).equals(readFileSync(join(canon, script))), `${script} is the canon's bytes`);
    }
    assert.notEqual(statSync(join(mirror, NESTED_SCRIPT)).mode & EXECUTABLE_BITS, 0, 'the nested copy keeps the exec bit');
    assert.ok(!existsSync(join(mirror, flatCopy)) && !existsSync(join(mirror, DROPPED_MODULE)), 'the extraneous mirror files are gone');
    for (const [name, body] of Object.entries(standIns)) assert.equal(readFileSync(join(flat, name), TEXT_ENCODING), body, `scripts/${name} is untouched`);
    assert.ok(!existsSync(join(flat, dirname(SHARED_MODULE))) && !existsSync(join(flat, basename(SHARED_MODULE))), 'no canon file is added to the flat scripts/');
  });

  it('a missing memory canon scripts dir fails loud (never treats a missing canon as empty)', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    rmSync(join(root, MEMORY_SCRIPTS), { recursive: true });
    assert.throws(() => planAllMirrors(root), /canon dir is missing: agent-workflow-memory\/references\/scripts/);
  });
});
describe('spec:upgrade-delivery/S20 payload-prune mirror', () => {
  for (const absent of [false, true]) {
    it(`${absent ? 'an absent copy' : 'an edited canon'} is reported without writes and restored by a run`, (testContext) => {
      const root = makeRoot(testContext);
      seedFamily(root);
      const before = readFileSync(join(root, PRUNE_COPY));
      if (absent) rmSync(join(root, PRUNE_COPY));
      else writeFileSync(join(root, PRUNE_CANON), 'export const prunePayload = () => ({ ok: true });\n');
      const check = run([CHECK_FLAG], root);
      assert.equal(check.code, 1);
      assert.ok(check.outputLines.includes(`${PAYLOAD_PRUNE_FAMILY}: would copy ${PRUNE_COPY}`), check.text);
      if (absent) assert.equal(existsSync(join(root, PRUNE_COPY)), false);
      else assert.deepEqual(readFileSync(join(root, PRUNE_COPY)), before);
      const apply = run([], root);
      assert.equal(apply.code, 0, apply.errorText);
      assert.ok(apply.outputLines.includes(`${PAYLOAD_PRUNE_FAMILY}: copied ${PRUNE_COPY}`), apply.text);
      assert.deepEqual(readFileSync(join(root, PRUNE_COPY)), readFileSync(join(root, PRUNE_CANON)));
    });
  }
  it('detects and restores exec-bit drift with identical bytes', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    chmodSync(join(root, PRUNE_CANON), EXECUTABLE_MODE);
    const check = run([CHECK_FLAG], root);
    assert.equal(check.code, 1);
    assert.equal(statSync(join(root, PRUNE_COPY)).mode & EXECUTABLE_BITS, 0);
    assert.equal(run([], root).code, 0);
    assert.equal(statSync(join(root, PRUNE_COPY)).mode & EXECUTABLE_BITS, EXECUTABLE_BITS);
  });
  it('fails loud when the canon is missing and writes nothing', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const before = readFileSync(join(root, PRUNE_COPY));
    rmSync(join(root, PRUNE_CANON));
    const missingCanon = run([CHECK_FLAG], root);
    assert.equal(missingCanon.code, 1);
    assert.match(missingCanon.errorText, /canon file is missing: agent-workflow-memory\/bin\/payload-prune\.mjs/);
    assert.deepEqual(readFileSync(join(root, PRUNE_COPY)), before);
    assert.equal(existsSync(join(root, PRUNE_CANON)), false);
  });
});
