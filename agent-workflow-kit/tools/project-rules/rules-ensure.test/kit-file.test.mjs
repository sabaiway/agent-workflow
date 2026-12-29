// The kit file's four classes and the survey stops of the op rules. Contract: docs/ai/specs/kit/project-rules/rules-ensure.md.

import assert from 'node:assert/strict';
import { mkdirSync, symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { MISSING_PATH_CODE, makeCodedError } from '../../ensure.test/harness.test.mjs';
import {
  COMMUNICATION_THEME_NAME, KIT_TEXT, LAYOUT_EFFECTIVE_FILE, LAYOUT_KIT_FILE, LAYOUT_LOCAL_FILE, LOCAL_TEXT, PROJECT_LAYOUT_THEME_NAME, RECORD_FILE,
} from '../rules-harness.test.mjs';
import {
  COPIED_PATHS, DIRECTORY_REASON, EDITED_TEXT, effectiveDirectory, NO_WRITES, PRIOR_TEXT, rulesDirectory, RUN_TOKENS, assertFailedRun, composeCopiedTree,
  composeFailureLine, composeKitTemplateErrorText, composeLinkedDirectoryReason, composeOccupiedPath, composePriorCatalog, composeReadErrorText, composeWrongNodeText, currentTree, findThemes, layoutLines, runRulesOperation,
} from './harness.test.mjs';

const KIT_CLASS_SCENARIO = 'spec:project-rules/S17 the kit file absent is seeded, equal is kept, a prior of an injected catalog is refreshed, and other bytes end as the template with the one replaced line, no other path created or changed, a dry run leaving the bytes';
const SURVEY_SCENARIO = 'spec:project-rules/S18 an unreadable template, a foreign read on a path and an error read each fail with their cause, writing nothing';
const UNREADABLE_TEMPLATE_CASE = 'template-unreadable: a missing bundled template of the first theme, never taken for a theme no engine supplies, and nothing read after it';
const READ_ERROR_CASE = 'unexpected-error: a read that answers error, never taken for an absent file';
const READ_REFUSED = `${MISSING_PATH_CODE}: the read is refused at`;
const READ_ERROR_CODE = 'EIO';
const SYMLINK_REASON = 'it is a symlink, not a regular file';
const CHANGED_FILES = Object.freeze([LAYOUT_EFFECTIVE_FILE, RECORD_FILE, LAYOUT_KIT_FILE]);
const REWRITES = Object.freeze({ changedPaths: CHANGED_FILES, writtenPaths: COPIED_PATHS });
const seedWrites = Object.freeze({ changedPaths: Object.freeze([rulesDirectory, effectiveDirectory, ...CHANGED_FILES]), writtenPaths: COPIED_PATHS });

const priorTree = composeCopiedTree(PRIOR_TEXT);
const editedTree = composeCopiedTree(EDITED_TEXT);
const replacedLines = [layoutLines.kitReplaced, layoutLines.copyRebuilt, layoutLines.recordWritten];

const kitClassRows = [
  {
    label: 'absent: seeded with the template bytes, never left out',
    files: {}, lines: [layoutLines.kitCreated, layoutLines.copyCreated, layoutLines.recordWritten], token: RUN_TOKENS.seeded, writes: seedWrites, filesAfter: currentTree,
  },
  {
    label: 'equal to the template beside its copy and a matching entry: kept, never rewritten with the same bytes (spec:project-rules/S19 too)',
    files: currentTree, lines: [layoutLines.kitCurrent, layoutLines.copyCurrent, layoutLines.recordCurrent], token: RUN_TOKENS.alreadyCurrent, writes: NO_WRITES, filesAfter: currentTree,
  },
  {
    label: 'an edited kit file beside an absent copy: refreshed, never regenerated',
    files: { [LAYOUT_KIT_FILE]: EDITED_TEXT },
    lines: [layoutLines.kitReplaced, layoutLines.copyCreated, layoutLines.recordWritten], token: RUN_TOKENS.refreshed,
    writes: { changedPaths: [effectiveDirectory, ...CHANGED_FILES], writtenPaths: COPIED_PATHS }, filesAfter: currentTree,
  },
  {
    label: 'a prior of the injected catalog: refreshed, never called a differing body',
    files: priorTree, composeDependencies: composePriorCatalog,
    lines: [layoutLines.kitRefreshed, layoutLines.copyRebuilt, layoutLines.recordWritten], token: RUN_TOKENS.refreshed, writes: REWRITES, filesAfter: currentTree,
  },
  {
    label: 'a prior body outside the given catalog: replaced, never called a shipped body',
    files: priorTree, lines: replacedLines, token: RUN_TOKENS.refreshed, writes: REWRITES, filesAfter: currentTree,
  },
  {
    label: 'an edit on a converged tree: replaced, never kept because its record matches it',
    files: editedTree, lines: replacedLines, token: RUN_TOKENS.refreshed, writes: REWRITES, filesAfter: currentTree,
  },
  {
    label: 'a dry run over that edit: the bytes left and the would be replaced line, never the write',
    files: editedTree, dryRun: true,
    lines: [layoutLines.kitWouldBeReplaced, layoutLines.copyWouldBeRebuilt, layoutLines.recordWouldBeWritten], token: RUN_TOKENS.wouldRefresh, writes: NO_WRITES, filesAfter: editedTree,
  },
];

describe(KIT_CLASS_SCENARIO, () => {
  for (const { label, lines, token, writes, filesAfter, ...options } of kitClassRows) {
    it(label, () => {
      const run = runRulesOperation(options);
      assert.deepEqual({ lines: run.lines, token: run.token, writes: run.writes }, { lines, token, writes });
      assert.deepEqual(run.readTexts(COPIED_PATHS), filesAfter);
    });
  }
});

const linkFrom = (path, target) => (root) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  symlinkSync(join(root, target), join(root, path));
};

const foreignRows = [
  { label: 'the kit path is a directory: never taken for an absent kit file', files: composeOccupiedPath(LAYOUT_KIT_FILE), path: LAYOUT_KIT_FILE, reason: DIRECTORY_REASON },
  {
    label: 'the local path is a symlink leaf: never followed as a local file',
    files: { [LAYOUT_KIT_FILE]: KIT_TEXT, 'elsewhere.md': LOCAL_TEXT }, prepare: linkFrom(LAYOUT_LOCAL_FILE, 'elsewhere.md'), path: LAYOUT_LOCAL_FILE, reason: SYMLINK_REASON,
  },
  { label: 'the effective path is a directory: never taken for an absent copy', files: { [LAYOUT_KIT_FILE]: KIT_TEXT, ...composeOccupiedPath(LAYOUT_EFFECTIVE_FILE) }, path: LAYOUT_EFFECTIVE_FILE, reason: DIRECTORY_REASON },
  {
    label: 'the record path is a directory: never taken for an unreadable record to replace',
    files: { [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT, ...composeOccupiedPath(RECORD_FILE) }, path: RECORD_FILE, reason: DIRECTORY_REASON,
  },
  {
    label: 'docs/ai/rules is a symlink: never followed to the kit file behind it',
    files: { 'real-rules/project-layout.md': KIT_TEXT }, prepare: linkFrom(rulesDirectory, 'real-rules'),
    path: LAYOUT_KIT_FILE, reason: composeLinkedDirectoryReason(rulesDirectory),
  },
  {
    label: 'docs/ai/rules/effective is a symlink: never followed to the copy behind it',
    files: { [LAYOUT_KIT_FILE]: KIT_TEXT, 'real-effective/project-layout.md': KIT_TEXT }, prepare: linkFrom(effectiveDirectory, 'real-effective'),
    path: LAYOUT_EFFECTIVE_FILE, reason: composeLinkedDirectoryReason(effectiveDirectory),
  },
];

const composeMissingFileReaders = (requestedPaths) => ({
  readFile: (path) => {
    requestedPaths.push(path);
    throw makeCodedError(MISSING_PATH_CODE, `${READ_REFUSED} ${path}`);
  },
  read: (path) => {
    requestedPaths.push(path);
    return { outcome: 'absent' };
  },
});

describe(SURVEY_SCENARIO, () => {
  it(UNREADABLE_TEMPLATE_CASE, () => {
    const themes = findThemes([PROJECT_LAYOUT_THEME_NAME, COMMUNICATION_THEME_NAME]);
    const requestedPaths = [];
    const run = runRulesOperation({ composeDependencies: () => ({ themes, ...composeMissingFileReaders(requestedPaths) }) });
    const [{ template }] = themes;
    const templatePath = join(run.kitRoot, template);
    const text = composeKitTemplateErrorText({ kitPath: LAYOUT_KIT_FILE, template, message: `${READ_REFUSED} ${templatePath}` });
    assertFailedRun(run, [composeFailureLine('template-unreadable', text)]);
    assert.deepEqual(requestedPaths, [templatePath]);
    assert.deepEqual(run.writes, NO_WRITES);
  });

  for (const { label, path, reason, ...options } of foreignRows) {
    it(`wrong-node-kind: ${label}`, () => {
      const run = runRulesOperation(options);
      assertFailedRun(run, [composeFailureLine('wrong-node-kind', composeWrongNodeText(path, reason))]);
      assert.deepEqual(run.writes, NO_WRITES);
    });
  }

  it(READ_ERROR_CASE, () => {
    const run = runRulesOperation({ files: currentTree, composeDependencies: () => ({ read: () => ({ outcome: 'error', code: READ_ERROR_CODE }) }) });
    assertFailedRun(run, [composeFailureLine('unexpected-error', composeReadErrorText(LAYOUT_KIT_FILE, READ_ERROR_CODE))]);
    assert.deepEqual(run.writes, NO_WRITES);
  });
});
