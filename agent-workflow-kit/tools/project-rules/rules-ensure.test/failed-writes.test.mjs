// The writes of the op rules that fail and the seeds that lose their race. Contract: docs/ai/specs/kit/project-rules/rules-ensure.md.

import assert from 'node:assert/strict';
import { linkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { readFileBytesNoFollow } from '../../fs-read-nofollow.mjs';
import {
  COMMUNICATION_THEME_NAME, DERIVED_PATHS, KIT_TEXT, LAYOUT_EFFECTIVE_FILE, LAYOUT_KIT_FILE, PROJECT_LAYOUT_THEME_NAME, RECORD_FILE,
} from '../rules-harness.test.mjs';
import {
  COPIED_PATHS, effectiveDirectory, NOTHING_LANDED, NOT_JSON_TEXT, NO_WRITES, rulesDirectory, RUN_TOKENS, assertFailedRun, composeFailureLine, composeLandedNote,
  composeRefusedWriteText, composeSeedRaceText,
  composeStuckTemporaryFile, composeTemporaryFileNote, composeUnvouchedRecordText, currentTree, findThemes, layoutLines, runRulesOperation,
} from './harness.test.mjs';

const FAILED_WRITE_SCENARIO = 'spec:project-rules/S21 a refused write and a record refusal fail write-refused or race-unresolved, naming the files already written, a seed that lost its race to other bytes fails race-unresolved and one that lost it to the same bytes stands, and a failed run prints its failure and the notes on temp files alone';
const LATE_FAILURE_CASE = 'a refused write after an unreadable record was replaced and an earlier seed left its temp file: the failure and that note alone, never a theme line nor the note dropped';
const WRITE_REFUSED = 'write-refused';
const RACE_UNRESOLVED = 'race-unresolved';
const DISK_FULL = 'disk full';
const OTHER_TEXT = 'someone else\n';
const KIT_MOVED = `kit-moved: ${LAYOUT_KIT_FILE} no longer hashes to the passed kit digest`;
const SECOND_READ_COUNT = 2;

const refuseWriteOf = (refusedPath) => (root) => ({
  writeFile: (temporaryPath, ...content) => {
    if (temporaryPath.startsWith(join(root, refusedPath))) throw new Error(DISK_FULL);
    writeFileSync(temporaryPath, ...content);
  },
});
const refuseRecordWrite = () => ({
  write: () => {
    throw new Error(DISK_FULL);
  },
});
const moveKitDuringCopyWrite = (root) => ({
  writeFile: (temporaryPath, ...content) => {
    writeFileSync(temporaryPath, ...content);
    if (temporaryPath.startsWith(join(root, LAYOUT_EFFECTIVE_FILE))) writeFileSync(join(root, LAYOUT_KIT_FILE), OTHER_TEXT);
  },
});
const moveKitOnSecondRead = (root) => {
  const kitReads = [];
  return {
    read: (path) => {
      if (path !== join(root, LAYOUT_KIT_FILE)) return readFileBytesNoFollow(path);
      kitReads.push(path);
      return kitReads.length === SECOND_READ_COUNT ? { outcome: 'ok', bytes: Buffer.from(OTHER_TEXT) } : readFileBytesNoFollow(path);
    },
  };
};
const loseSeedOf = (lostPath, standingText) => (root) => ({
  link: (temporaryPath, path) => {
    if (path === join(root, lostPath)) writeFileSync(path, standingText);
    linkSync(temporaryPath, path);
  },
});

const composeRefusal = (path, landedPaths) => composeFailureLine(
  WRITE_REFUSED, composeRefusedWriteText({ path, message: DISK_FULL, landedNote: composeLandedNote(landedPaths) }),
);

const KIT_ONLY_TREE = { [LAYOUT_KIT_FILE]: KIT_TEXT };
const UNRECORDED_TREE = { [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT };
const failureRows = [
  {
    label: 'write-refused: the effective write after the kit seed, never naming the refused file as written',
    composeDependencies: refuseWriteOf(LAYOUT_EFFECTIVE_FILE),
    failure: composeRefusal(LAYOUT_EFFECTIVE_FILE, [LAYOUT_KIT_FILE]),
    writes: { changedPaths: [rulesDirectory, effectiveDirectory, LAYOUT_KIT_FILE], writtenPaths: [LAYOUT_KIT_FILE, LAYOUT_EFFECTIVE_FILE] },
    filesAfter: KIT_ONLY_TREE,
  },
  {
    label: 'write-refused: the record writer refuses with its condition write, never called a race',
    composeDependencies: refuseRecordWrite,
    failure: composeRefusal(RECORD_FILE, [LAYOUT_KIT_FILE, LAYOUT_EFFECTIVE_FILE]),
    writes: { changedPaths: [rulesDirectory, effectiveDirectory, LAYOUT_EFFECTIVE_FILE, LAYOUT_KIT_FILE], writtenPaths: COPIED_PATHS },
    filesAfter: UNRECORDED_TREE,
  },
  {
    label: 'race-unresolved: the kit file moved during the effective write, after both seeds, never recorded',
    composeDependencies: moveKitDuringCopyWrite,
    failure: composeFailureLine(RACE_UNRESOLVED, composeUnvouchedRecordText(KIT_MOVED, composeLandedNote([LAYOUT_KIT_FILE, LAYOUT_EFFECTIVE_FILE]))),
    writes: { changedPaths: [rulesDirectory, effectiveDirectory, LAYOUT_EFFECTIVE_FILE, LAYOUT_KIT_FILE], writtenPaths: [LAYOUT_KIT_FILE, LAYOUT_EFFECTIVE_FILE] },
    filesAfter: { [LAYOUT_KIT_FILE]: OTHER_TEXT, [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT },
  },
  {
    label: 'race-unresolved: the record writer reads other kit bytes with nothing written before it, never write-refused',
    files: UNRECORDED_TREE, composeDependencies: moveKitOnSecondRead,
    failure: composeFailureLine(RACE_UNRESOLVED, composeUnvouchedRecordText(KIT_MOVED, NOTHING_LANDED)),
    writes: NO_WRITES,
    filesAfter: UNRECORDED_TREE,
  },
  {
    label: 'race-unresolved: a kit seed that met other bytes, never standing and never copied',
    composeDependencies: loseSeedOf(LAYOUT_KIT_FILE, OTHER_TEXT),
    failure: composeFailureLine(RACE_UNRESOLVED, composeSeedRaceText(LAYOUT_KIT_FILE, NOTHING_LANDED)),
    writes: { changedPaths: [rulesDirectory, LAYOUT_KIT_FILE], writtenPaths: [LAYOUT_KIT_FILE] },
    filesAfter: { [LAYOUT_KIT_FILE]: OTHER_TEXT },
  },
  {
    label: 'race-unresolved: an effective seed that met other bytes, never standing and never recorded',
    files: KIT_ONLY_TREE, composeDependencies: loseSeedOf(LAYOUT_EFFECTIVE_FILE, OTHER_TEXT),
    failure: composeFailureLine(RACE_UNRESOLVED, composeSeedRaceText(LAYOUT_EFFECTIVE_FILE, NOTHING_LANDED)),
    writes: { changedPaths: [effectiveDirectory, LAYOUT_EFFECTIVE_FILE], writtenPaths: [LAYOUT_EFFECTIVE_FILE] },
    filesAfter: { [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: OTHER_TEXT },
  },
];

const standingSeedRows = [
  {
    label: 'a kit seed that met the same bytes stands, never a race and never called this run\'s own seed',
    composeDependencies: loseSeedOf(LAYOUT_KIT_FILE, KIT_TEXT),
    lines: [layoutLines.kitStood, layoutLines.copyCreated, layoutLines.recordWritten],
  },
  {
    label: 'an effective seed that met the same bytes stands, never a race and never called this run\'s own copy',
    files: KIT_ONLY_TREE, composeDependencies: loseSeedOf(LAYOUT_EFFECTIVE_FILE, KIT_TEXT),
    lines: [layoutLines.kitCurrent, layoutLines.copyStood, layoutLines.recordWritten],
  },
];

const composeTextsOf = (tree) => Object.fromEntries(COPIED_PATHS.map((path) => [path, tree[path]]));

describe(FAILED_WRITE_SCENARIO, () => {
  for (const { label, failure, writes, filesAfter, ...options } of failureRows) {
    it(label, () => {
      const run = runRulesOperation(options);
      assertFailedRun(run, [failure]);
      assert.deepEqual(run.writes, writes);
      assert.deepEqual(run.readTexts(COPIED_PATHS), composeTextsOf(filesAfter));
    });
  }

  for (const { label, lines, ...options } of standingSeedRows) {
    it(label, () => {
      const run = runRulesOperation(options);
      assert.deepEqual({ token: run.token, lines: run.lines }, { token: RUN_TOKENS.regenerated, lines });
      assert.deepEqual(run.readTexts(COPIED_PATHS), currentTree);
    });
  }

  it(LATE_FAILURE_CASE, () => {
    const { kit: refusedPath } = DERIVED_PATHS[COMMUNICATION_THEME_NAME];
    const run = runRulesOperation({
      files: { [RECORD_FILE]: NOT_JSON_TEXT },
      composeDependencies: (root) => ({
        themes: findThemes([PROJECT_LAYOUT_THEME_NAME, COMMUNICATION_THEME_NAME]),
        ...composeStuckTemporaryFile(LAYOUT_KIT_FILE)(root),
        ...refuseWriteOf(refusedPath)(root),
      }),
    });
    assertFailedRun(run, [
      composeRefusal(refusedPath, COPIED_PATHS),
      composeTemporaryFileNote(run.root, LAYOUT_KIT_FILE),
    ]);
  });
});
