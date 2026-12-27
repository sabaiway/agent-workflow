import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CHECK_FLAG, DRIFTED_FACTS, EXIT_FAILURE, EXIT_SUCCESS, FACTS_FILE, LINE_BREAK, MEMORY_NOTE_FOLDERS_FAMILY, MEMORY_NOTE_PATH,
  POSTURE_DEFAULTS_FAMILY, REFUSAL, STAGE_GUARD_PATH, TEXT_ENCODING, assertRefused, assertUnchanged, describeRun,
  makeSeededTreeCopier, repeatLine, run, snapshotFiles,
} from './fixture.mjs';
import { renderHarnessFolders } from './harness-folder-regions.mjs';
import { decodePath, findConfigFolder, findNativePath, followSegment, listSegmentsUnder, resolveRealPath } from './harness-folders.mjs';
import { BRIDGE_DIRECTORIES, repositoryRoot } from './manifest.mjs';

const DEFINITION_PATH = 'scripts/sync-mirrors/harness-folders.mjs';
const MEMORY_NOTE_BEGIN = '// generated from scripts/sync-mirrors/harness-folders.mjs by scripts/sync-mirrors.mjs; do not edit';
const MEMORY_NOTE_END = '// end of the generated folders';
const STAGE_GUARD_BEGIN_START = '// generated from ';
const STAGE_GUARD_END = '// end of the generated locations';
const LINE_ABOVE = '// kept above the generated region';
const LINE_BELOW = '// kept below the generated region';
const DRIFTED_LINE = '// drifted generated region';
const PREVIEW_MARK = ': would ';
const SUMMARY_MARK = ' change(s), ';
const FAMILY_SEPARATOR = ': ';
const KIT_COMMAND_LOCATIONS_FAMILY = 'kit-command-locations';
const ORDERED_FAMILIES = Object.freeze([POSTURE_DEFAULTS_FAMILY, MEMORY_NOTE_FOLDERS_FAMILY, KIT_COMMAND_LOCATIONS_FAMILY]);
const START_INDEX = 0;
const NEXT_LINE_OFFSET = 1;

const splitAtRegion = (text, { beginStart, end }) => {
  const lines = text.split(LINE_BREAK);
  const beginIndex = lines.findIndex((line) => line.startsWith(beginStart));
  const nextIndex = lines.indexOf(end) + NEXT_LINE_OFFSET;
  return { above: lines.slice(START_INDEX, beginIndex), region: lines.slice(beginIndex, nextIndex), below: lines.slice(nextIndex) };
};

const readRepositoryRegion = (path, markers) => splitAtRegion(readFileSync(join(repositoryRoot, path), TEXT_ENCODING), markers).region;

const rewriteMemoryNoteHook = (root, rewrite) => {
  const path = join(root, MEMORY_NOTE_PATH);
  writeFileSync(path, rewrite(readFileSync(path, TEXT_ENCODING)));
};

describe('spec:memory-note-check/S11 the shared region of the two hooks', () => {
  const copySeededTree = makeSeededTreeCopier({ after });

  it('the rendered text holds each function by its own source text, not by a second writing of it', () => {
    const rendered = renderHarnessFolders();
    for (const definedFunction of [decodePath, findNativePath, followSegment, resolveRealPath, findConfigFolder, listSegmentsUnder]) {
      assert.ok(rendered.includes(definedFunction.toString()), definedFunction.name);
    }
  });

  it('the region of the memory note check holds the rendered text and nothing else', () => {
    const region = readRepositoryRegion(MEMORY_NOTE_PATH, { beginStart: MEMORY_NOTE_BEGIN, end: MEMORY_NOTE_END });
    assert.equal(region.join(LINE_BREAK), [MEMORY_NOTE_BEGIN, renderHarnessFolders(), MEMORY_NOTE_END].join(LINE_BREAK));
  });

  it('the region of the stage guard ends with the same rendered text, not with a copy of its own, and names its source', () => {
    const region = readRepositoryRegion(STAGE_GUARD_PATH, { beginStart: STAGE_GUARD_BEGIN_START, end: STAGE_GUARD_END });
    const expectedLines = [...renderHarnessFolders().split(LINE_BREAK), STAGE_GUARD_END];
    assert.equal(region.slice(-expectedLines.length).join(LINE_BREAK), expectedLines.join(LINE_BREAK));
    const [beginLine] = region;
    assert.ok(beginLine.includes(DEFINITION_PATH), beginLine);
  });

  it('--check names the family and the file of a drifted region and writes nothing, then one run restores the region alone', (testContext) => {
    const root = copySeededTree(testContext);
    const path = join(root, MEMORY_NOTE_PATH);
    const { above, region, below } = splitAtRegion(readFileSync(path, TEXT_ENCODING), { beginStart: MEMORY_NOTE_BEGIN, end: MEMORY_NOTE_END });
    const composeHook = (regionLines) => [...above, LINE_ABOVE, ...regionLines, LINE_BELOW, ...below].join(LINE_BREAK);
    writeFileSync(path, composeHook([MEMORY_NOTE_BEGIN, DRIFTED_LINE, MEMORY_NOTE_END]));
    const previousFiles = snapshotFiles(root);
    const check = run([CHECK_FLAG], root);
    assertUnchanged(root, previousFiles);
    assert.equal(check.code, EXIT_FAILURE, describeRun(check));
    assert.deepEqual(check.outputLines.filter((line) => line.includes(PREVIEW_MARK)), [`${MEMORY_NOTE_FOLDERS_FAMILY}: would write ${MEMORY_NOTE_PATH}`]);
    const apply = run([], root);
    assert.equal(apply.code, EXIT_SUCCESS, describeRun(apply));
    assert.equal(readFileSync(path, TEXT_ENCODING), composeHook(region));
  });

  it('the family is planned after posture-defaults and before kit-command-locations, not at the end of the generated families', (testContext) => {
    const check = run([CHECK_FLAG], copySeededTree(testContext));
    const families = check.outputLines.filter((line) => line.includes(SUMMARY_MARK)).map((line) => line.split(FAMILY_SEPARATOR).at(START_INDEX));
    assert.deepEqual(families.filter((family) => ORDERED_FAMILIES.includes(family)), ORDERED_FAMILIES, describeRun(check));
  });

  it('a memory note check with two begin lines stops the run by its name before the drifted family ahead of it writes', (testContext) => {
    const root = copySeededTree(testContext);
    const [firstBridge] = BRIDGE_DIRECTORIES;
    writeFileSync(join(root, firstBridge, FACTS_FILE), DRIFTED_FACTS);
    rewriteMemoryNoteHook(root, (text) => repeatLine(text, MEMORY_NOTE_BEGIN));
    assertRefused(root, { path: MEMORY_NOTE_PATH, wording: `${MEMORY_NOTE_PATH}: ${REFUSAL}` });
  });
});
