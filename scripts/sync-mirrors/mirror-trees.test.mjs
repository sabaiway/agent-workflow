import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import {
  CHECK_FLAG, EXECUTABLE_BITS, EXECUTABLE_MODE, KIT_BRIDGES, KIT_SCRIPTS, KIT_TEMPLATES, MEMORY_SCRIPTS, MEMORY_TEMPLATES,
  BIN_DIRECTORY, BRIDGE_FAMILY_PREFIX, EXTRA_TEMPLATE, LINE_BREAK, NO_PERMISSIONS, PAYLOAD_PRUNE_FAMILY, PLAIN_MODE, PRUNE_CANON,
  PRUNE_COPY, REFERENCE_SCRIPTS_FAMILY, EXIT_FAILURE, EXIT_SUCCESS, RUN_SCRIPT, SKILL_FILE, STRAY_TEXT, TEXT_ENCODING, TOOL_FILE, assertRefused, describeRun,
  LINK_LOOP_CODE, NOT_REGULAR_TEXT, makeRoot, replaceWithLinkLoop, run, seedFamily,
} from './fixture.mjs';
import { BRIDGE_DIRECTORIES, TEMPLATE_HARD_EXCLUDES } from './manifest.mjs';
import { planAllMirrors } from './mirrors.mjs';

const [firstBridge, secondBridge] = BRIDGE_DIRECTORIES;
const NO_EXECUTABLE_BITS = 0;
const NO_ARGUMENTS = Object.freeze([]);
const EMPTY_TEXT = '';
const MULTILINE_FLAGS = 'm';
const SHARED_MODULE = 'shared/markdown-blocks.mjs';
const NESTED_SCRIPT = 'archives/archive-decisions.mjs';
const EDITED_CANON = '# edited canon\n';
const EDITED_TOOL = 'export const tool = 2;\n';
const GATES_TEMPLATE = 'gates.json';
const EDITED_TEMPLATE = '{"edited":true}\n';
const NEW_TOOL = `${BIN_DIRECTORY}/new-tool.sh`;
const NEW_TOOL_SOURCE = '#!/bin/sh\necho new\n';
const NODE_MODULES = 'node_modules';
const GIT_DIRECTORY = '.git';
const strayDependency = join(NODE_MODULES, 'dep');
const STRAY_DEPENDENCY_FILE = 'index.js';
const GIT_HEAD_FILE = 'HEAD';
const GIT_HEAD_TEXT = 'ref\n';
const LEFTOVER_FILE = 'leftover.md';
const LEFTOVER_TEXT = 'stale mirror-only file\n';
const FAMILY_JSON = 'family.json';
const FAMILY_MODULE = 'family.mjs';
const flatCopy = basename(NESTED_SCRIPT);
const DROPPED_MODULE = 'stale/old.mjs';
const EMPTY_FAMILY = '{"schema":1,"entries":[]}\n';
const FLAT_STAND_IN = '// flat stand-in, drifted\n';
const CANON_FAMILY_SOURCE = `export const FAMILY_FILE = "${FAMILY_JSON}";\n`;
const STALE_FAMILY_SOURCE = 'export const FAMILY_FILE = "stale";\n';
const SHARED_MODULE_SOURCE = 'export const blocks = 1;\n';
const NESTED_SCRIPT_SOURCE = '#!/usr/bin/env node\n';
const FLAT_COPY_TEXT = '// the old flat copy\n';
const DROPPED_MODULE_TEXT = '// a module the canon dropped\n';
const FLAT_DIRECTORY = 'scripts';
const ROOT_TOOL = 'sync-mirrors.mjs';
const ROOT_TOOL_TEXT = '// root-only tool\n';
const EDITED_PRUNE_SOURCE = 'export const prunePayload = () => ({ ok: true });\n';
const WOULD_COPY = 'would copy';
const WOULD_DELETE = 'would delete';
const COPIED = 'copied';
const NOT_A_DIRECTORY_CODE = 'ENOTDIR';
const LISTED_FOLDER = 'adr';
const LISTED_FOLDER_TEMPLATE = `${LISTED_FOLDER}/log.md`;
const replaceFolderWithFile = (path) => {
  rmSync(path, { recursive: true });
  writeFileSync(path, STRAY_TEXT);
};
const unreadablePathCases = Object.freeze([
  Object.freeze({ name: 'a canon dir that is a link loop', path: MEMORY_SCRIPTS, edited: MEMORY_SCRIPTS, edit: replaceWithLinkLoop, wording: LINK_LOOP_CODE }),
  Object.freeze({
    name: 'a canon file that is a link', path: `${MEMORY_SCRIPTS}/${TOOL_FILE}`, edited: `${MEMORY_SCRIPTS}/${TOOL_FILE}`,
    edit: replaceWithLinkLoop, wording: NOT_REGULAR_TEXT,
  }),
  Object.freeze({
    name: 'a mirror file that is a link', path: `${KIT_SCRIPTS}/${TOOL_FILE}`, edited: `${KIT_SCRIPTS}/${TOOL_FILE}`,
    edit: replaceWithLinkLoop, wording: NOT_REGULAR_TEXT,
  }),
  Object.freeze({
    name: 'a mirror file under a path that is no directory', path: `${KIT_TEMPLATES}/${LISTED_FOLDER_TEMPLATE}`,
    edited: `${KIT_TEMPLATES}/${LISTED_FOLDER}`, edit: replaceFolderWithFile, wording: NOT_A_DIRECTORY_CODE,
  }),
]);
const COPIED_SKILL_PATTERN = /copied .*SKILL\.md/;
const WOULD_COPY_GATES_PATTERN = /templates: would copy .*gates\.json/;
const DELETED_LEFTOVER_PATTERN = /deleted .*leftover\.md/;
const MISSING_GATES_PATTERN = /missing on the canon side: agent-workflow-memory\/references\/templates\/gates\.json/;
const FLAT_PATH_PATTERN = /root-scripts|(?:copy|copied|delete|deleted) scripts\//;
const MISSING_SCRIPTS_CANON_PATTERN = /canon dir is missing: agent-workflow-memory\/references\/scripts/;
const MISSING_PRUNE_CANON_PATTERN = /canon file is missing: agent-workflow-memory\/bin\/payload-prune\.mjs/;
const CHECK_EXIT_MESSAGE = '--check exits 1 on a would-be change';
const LEFTOVER_GONE_MESSAGE = 'the extraneous mirror file is gone';
const NODE_MODULES_MESSAGE = 'node_modules never copied';
const GIT_DIRECTORY_MESSAGE = '.git never copied';
const EXECUTABLE_KEPT_MESSAGE = 'the executable bit survives the copy';
const MODE_DRIFT_MESSAGE = 'mode drift is a would-be change';
const EXECUTABLE_RESTORED_MESSAGE = 'the executable bit is restored';
const NOTHING_UNREAD_MESSAGE = 'the check read nothing it could not';
const NESTED_EXECUTABLE_MESSAGE = 'the nested copy keeps the exec bit';
const EXTRANEOUS_GONE_MESSAGE = 'the extraneous mirror files are gone';
const NO_FLAT_PATH_MESSAGE = 'no flat scripts/ path is planned';
const NO_FLAT_ADDITION_MESSAGE = 'no canon file is added to the flat scripts/';

const composeExcludedTemplateMessage = (template) => `${template} stays divergent (deliberate)`;
const composeCanonBytesMessage = (script) => `${script} is the canon's bytes`;
const composeSyncFailedMessage = (outcome) => `the sync failed:${LINE_BREAK}${describeRun(outcome)}`;
const composeUntouchedMessage = (name) => `scripts/${name} is untouched`;
const composeFamilyLinePattern = (action, script) =>
  new RegExp(`^${REFERENCE_SCRIPTS_FAMILY}: ${action} ${KIT_SCRIPTS}/${script}$`, MULTILINE_FLAGS);
const composePruneLine = (action) => `${PAYLOAD_PRUNE_FAMILY}: ${action} ${PRUNE_COPY}`;
const readExecutableBits = (path) => statSync(path).mode & EXECUTABLE_BITS;
const hasExecutableBits = (path) => readExecutableBits(path) !== NO_EXECUTABLE_BITS;
describe('canon drift → sync restores byte-identity (all three families)', () => {
  it('bridge canon edit is copied to the mirror', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    writeFileSync(join(root, firstBridge, SKILL_FILE), EDITED_CANON);
    const { code, text } = run(NO_ARGUMENTS, root);
    assert.equal(code, EXIT_SUCCESS);
    assert.match(text, new RegExp(`${BRIDGE_FAMILY_PREFIX}${firstBridge}: ${COPIED_SKILL_PATTERN.source}`));
    assert.equal(readFileSync(join(root, KIT_BRIDGES, firstBridge, SKILL_FILE), TEXT_ENCODING), EDITED_CANON);
  });
  it('reference-scripts canon edit is copied to the kit fallback', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    writeFileSync(join(root, MEMORY_SCRIPTS, TOOL_FILE), EDITED_TOOL);
    const { code } = run(NO_ARGUMENTS, root);
    assert.equal(code, EXIT_SUCCESS);
    assert.equal(readFileSync(join(root, KIT_SCRIPTS, TOOL_FILE), TEXT_ENCODING), EDITED_TOOL);
  });
  it('a manifest template edit is copied; --check reports it with exit 1 first', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    writeFileSync(join(root, MEMORY_TEMPLATES, GATES_TEMPLATE), EDITED_TEMPLATE);
    const check = run([CHECK_FLAG], root);
    assert.equal(check.code, EXIT_FAILURE, CHECK_EXIT_MESSAGE);
    assert.match(check.text, WOULD_COPY_GATES_PATTERN);
    const apply = run(NO_ARGUMENTS, root);
    assert.equal(apply.code, EXIT_SUCCESS);
    assert.equal(readFileSync(join(root, KIT_TEMPLATES, GATES_TEMPLATE), TEXT_ENCODING), EDITED_TEMPLATE);
  });
});
describe('set-equality (full-tree families)', () => {
  it('an extraneous bridge-mirror file is DELETED', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const stray = join(root, KIT_BRIDGES, secondBridge, LEFTOVER_FILE);
    writeFileSync(stray, LEFTOVER_TEXT);
    const { code, text } = run(NO_ARGUMENTS, root);
    assert.equal(code, EXIT_SUCCESS);
    assert.match(text, DELETED_LEFTOVER_PATTERN);
    assert.ok(!existsSync(stray), LEFTOVER_GONE_MESSAGE);
  });
  it('node_modules/.git on the canon side never enter the mirror (walk exclusions)', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const canon = join(root, firstBridge);
    const mirror = join(root, KIT_BRIDGES, firstBridge);
    mkdirSync(join(canon, strayDependency), { recursive: true });
    writeFileSync(join(canon, strayDependency, STRAY_DEPENDENCY_FILE), STRAY_TEXT);
    mkdirSync(join(canon, GIT_DIRECTORY), { recursive: true });
    writeFileSync(join(canon, GIT_DIRECTORY, GIT_HEAD_FILE), GIT_HEAD_TEXT);
    const { code } = run(NO_ARGUMENTS, root);
    assert.equal(code, EXIT_SUCCESS);
    assert.ok(!existsSync(join(mirror, NODE_MODULES)), NODE_MODULES_MESSAGE);
    assert.ok(!existsSync(join(mirror, GIT_DIRECTORY)), GIT_DIRECTORY_MESSAGE);
  });
});
describe('template exclusions (D1)', () => {
  it('hard-excluded divergence is NEVER copied — a run leaves both sides as they were', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const kitSide = join(root, KIT_TEMPLATES);
    const before = TEMPLATE_HARD_EXCLUDES.map((template) => readFileSync(join(kitSide, template), TEXT_ENCODING));
    const { code } = run(NO_ARGUMENTS, root);
    assert.equal(code, EXIT_SUCCESS);
    TEMPLATE_HARD_EXCLUDES.forEach((template, index) => {
      assert.equal(readFileSync(join(kitSide, template), TEXT_ENCODING), before[index], composeExcludedTemplateMessage(template));
    });
  });
  it('a template file OUTSIDE the manifest is untouched even when divergent', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const kitExtra = join(root, KIT_TEMPLATES, EXTRA_TEMPLATE);
    const before = readFileSync(kitExtra, TEXT_ENCODING);
    const { code } = run(NO_ARGUMENTS, root);
    assert.equal(code, EXIT_SUCCESS);
    assert.equal(readFileSync(kitExtra, TEXT_ENCODING), before);
  });
  it('a manifest template missing on the canon side fails LOUD naming the file', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    rmSync(join(root, MEMORY_TEMPLATES, GATES_TEMPLATE));
    const { code, errorText } = run([CHECK_FLAG], root);
    assert.equal(code, EXIT_FAILURE);
    assert.match(errorText, MISSING_GATES_PATTERN);
  });
});
describe('mode preservation (D2)', () => {
  it('a canon-executable file synced into a NEW mirror path keeps the executable bit', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const newTool = join(root, firstBridge, NEW_TOOL);
    writeFileSync(newTool, NEW_TOOL_SOURCE);
    chmodSync(newTool, EXECUTABLE_MODE);
    const { code } = run(NO_ARGUMENTS, root);
    assert.equal(code, EXIT_SUCCESS);
    const mirrored = join(root, KIT_BRIDGES, firstBridge, NEW_TOOL);
    assert.ok(existsSync(mirrored));
    assert.ok(hasExecutableBits(mirrored), EXECUTABLE_KEPT_MESSAGE);
  });
  it('an exec-bit drift alone (same bytes) is detected and repaired', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const mirrorTool = join(root, KIT_BRIDGES, firstBridge, RUN_SCRIPT);
    chmodSync(mirrorTool, PLAIN_MODE);
    const check = run([CHECK_FLAG], root);
    assert.equal(check.code, EXIT_FAILURE, MODE_DRIFT_MESSAGE);
    const apply = run(NO_ARGUMENTS, root);
    assert.equal(apply.code, EXIT_SUCCESS);
    assert.ok(hasExecutableBits(mirrorTool), EXECUTABLE_RESTORED_MESSAGE);
  });
});

const seedTree = (root) => {
  const canon = join(root, MEMORY_SCRIPTS);
  const mirror = join(root, KIT_SCRIPTS);
  const folders = [join(canon, dirname(SHARED_MODULE)), join(canon, dirname(NESTED_SCRIPT)), join(mirror, dirname(DROPPED_MODULE))];
  for (const directory of folders) mkdirSync(directory, { recursive: true });
  writeFileSync(join(canon, FAMILY_JSON), EMPTY_FAMILY);
  writeFileSync(join(mirror, FAMILY_JSON), EMPTY_FAMILY);
  writeFileSync(join(canon, FAMILY_MODULE), CANON_FAMILY_SOURCE);
  writeFileSync(join(mirror, FAMILY_MODULE), STALE_FAMILY_SOURCE);
  writeFileSync(join(canon, SHARED_MODULE), SHARED_MODULE_SOURCE);
  writeFileSync(join(canon, NESTED_SCRIPT), NESTED_SCRIPT_SOURCE);
  chmodSync(join(canon, NESTED_SCRIPT), EXECUTABLE_MODE);
  writeFileSync(join(mirror, flatCopy), FLAT_COPY_TEXT);
  writeFileSync(join(mirror, DROPPED_MODULE), DROPPED_MODULE_TEXT);
  const flat = join(root, FLAT_DIRECTORY);
  mkdirSync(flat, { recursive: true });
  const standIns = { [FAMILY_MODULE]: FLAT_STAND_IN, [TOOL_FILE]: FLAT_STAND_IN, [ROOT_TOOL]: ROOT_TOOL_TEXT };
  for (const [name, body] of Object.entries(standIns)) writeFileSync(join(flat, name), body);
  return { canon, mirror, flat, standIns };
};

const runSealed = (root, sealedPaths) => {
  for (const path of sealedPaths) chmodSync(path, NO_PERMISSIONS);
  try {
    return { check: run([CHECK_FLAG], root), apply: run(NO_ARGUMENTS, root) };
  } finally {
    for (const path of sealedPaths) chmodSync(path, PLAIN_MODE);
  }
};

describe('spec:script-family/S6 the reference-scripts tree syncs whole and leaves the flat scripts/ alone', () => {
  it('copies a changed or absent canon file, deletes an extraneous mirror file, and reads and writes no file of the flat scripts/', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const { canon, mirror, flat, standIns } = seedTree(root);
    const { check, apply } = runSealed(root, Object.keys(standIns).map((name) => join(flat, name)));
    assert.equal(check.errorText, EMPTY_TEXT, NOTHING_UNREAD_MESSAGE);
    for (const script of [FAMILY_MODULE, SHARED_MODULE, NESTED_SCRIPT]) assert.match(check.text, composeFamilyLinePattern(WOULD_COPY, script));
    for (const script of [flatCopy, DROPPED_MODULE]) assert.match(check.text, composeFamilyLinePattern(WOULD_DELETE, script));
    assert.doesNotMatch(`${check.text}${LINE_BREAK}${apply.text}`, FLAT_PATH_PATTERN, NO_FLAT_PATH_MESSAGE);
    assert.equal(apply.code, EXIT_SUCCESS, composeSyncFailedMessage(apply));
    for (const script of [FAMILY_JSON, FAMILY_MODULE, SHARED_MODULE, NESTED_SCRIPT]) {
      assert.ok(readFileSync(join(mirror, script)).equals(readFileSync(join(canon, script))), composeCanonBytesMessage(script));
    }
    assert.ok(hasExecutableBits(join(mirror, NESTED_SCRIPT)), NESTED_EXECUTABLE_MESSAGE);
    assert.ok(!existsSync(join(mirror, flatCopy)) && !existsSync(join(mirror, DROPPED_MODULE)), EXTRANEOUS_GONE_MESSAGE);
    for (const [name, body] of Object.entries(standIns)) assert.equal(readFileSync(join(flat, name), TEXT_ENCODING), body, composeUntouchedMessage(name));
    assert.ok(!existsSync(join(flat, dirname(SHARED_MODULE))) && !existsSync(join(flat, basename(SHARED_MODULE))), NO_FLAT_ADDITION_MESSAGE);
  });

  it('a missing memory canon scripts dir fails loud (never treats a missing canon as empty)', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    rmSync(join(root, MEMORY_SCRIPTS), { recursive: true });
    assert.throws(() => planAllMirrors(root), MISSING_SCRIPTS_CANON_PATTERN);
  });
});
describe('a path that cannot be read is never read as absent', () => {
  for (const { name, path, edited, edit, wording } of unreadablePathCases) {
    it(`${name} is refused by its path and cause, never read as absent`, (testContext) => {
      const root = makeRoot(testContext);
      seedFamily(root);
      edit(join(root, edited));
      assertRefused(root, { path, wording });
    });
  }
});
describe('spec:upgrade-delivery/S20 payload-prune mirror', () => {
  for (const absent of [false, true]) {
    it(`${absent ? 'an absent copy' : 'an edited canon'} is reported without writes and restored by a run`, (testContext) => {
      const root = makeRoot(testContext);
      seedFamily(root);
      const before = readFileSync(join(root, PRUNE_COPY));
      if (absent) rmSync(join(root, PRUNE_COPY));
      else writeFileSync(join(root, PRUNE_CANON), EDITED_PRUNE_SOURCE);
      const check = run([CHECK_FLAG], root);
      assert.equal(check.code, EXIT_FAILURE);
      assert.ok(check.outputLines.includes(composePruneLine(WOULD_COPY)), check.text);
      if (absent) assert.equal(existsSync(join(root, PRUNE_COPY)), false);
      else assert.deepEqual(readFileSync(join(root, PRUNE_COPY)), before);
      const apply = run(NO_ARGUMENTS, root);
      assert.equal(apply.code, EXIT_SUCCESS, apply.errorText);
      assert.ok(apply.outputLines.includes(composePruneLine(COPIED)), apply.text);
      assert.deepEqual(readFileSync(join(root, PRUNE_COPY)), readFileSync(join(root, PRUNE_CANON)));
    });
  }
  it('detects and restores exec-bit drift with identical bytes', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    chmodSync(join(root, PRUNE_CANON), EXECUTABLE_MODE);
    const check = run([CHECK_FLAG], root);
    assert.equal(check.code, EXIT_FAILURE);
    assert.equal(readExecutableBits(join(root, PRUNE_COPY)), NO_EXECUTABLE_BITS);
    assert.equal(run(NO_ARGUMENTS, root).code, EXIT_SUCCESS);
    assert.equal(readExecutableBits(join(root, PRUNE_COPY)), EXECUTABLE_BITS);
  });
  it('fails loud when the canon is missing and writes nothing', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const before = readFileSync(join(root, PRUNE_COPY));
    rmSync(join(root, PRUNE_CANON));
    const missingCanon = run([CHECK_FLAG], root);
    assert.equal(missingCanon.code, EXIT_FAILURE);
    assert.match(missingCanon.errorText, MISSING_PRUNE_CANON_PATTERN);
    assert.deepEqual(readFileSync(join(root, PRUNE_COPY)), before);
    assert.equal(existsSync(join(root, PRUNE_CANON)), false);
  });
});
