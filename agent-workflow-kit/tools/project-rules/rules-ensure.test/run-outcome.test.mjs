// The one token of a run of the op rules, its second run and its dry runs. Contract: docs/ai/specs/kit/project-rules/rules-ensure.md.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  COMMUNICATION_THEME_NAME, DERIVED_PATHS, KIT_TEXT, LAYOUT_EFFECTIVE_FILE, LAYOUT_KIT_FILE, LOCAL_TEXT, PROJECT_LAYOUT_THEME_NAME, RECORD_FILE,
} from '../rules-harness.test.mjs';
import {
  EDITED_TEXT, NOT_JSON_TEXT, NO_WRITES, PRIOR_TEXT, RUN_TOKENS, composeCopiedTree, composeOccupiedPath, composePriorCatalog, composeTemplateText, currentTree, findThemes, layoutLines, runRulesOperation,
} from './harness.test.mjs';

const TOKEN_SCENARIO = 'spec:project-rules/S22 one token per run by the precedence, whichever theme comes first, a second run over a converged tree writing nothing, a dry run writing nothing with the would- counterpart, and every line of a shared run user-grade';
const SECOND_RUN_CASE = 'a second run over the tree a run left writes nothing, never finding its own files or record differing';

const THEME_NAMES_IN_ORDER = Object.freeze([PROJECT_LAYOUT_THEME_NAME, COMMUNICATION_THEME_NAME]);
const composeFailedFiles = (themeName) => composeOccupiedPath(DERIVED_PATHS[themeName].kit);
const composePendingFiles = (themeName) => ({ [DERIVED_PATHS[themeName].kit]: composeTemplateText(themeName), [DERIVED_PATHS[themeName].local]: LOCAL_TEXT });
const composeSeededFiles = () => ({});
const composeRefreshedFiles = (themeName) => ({ [DERIVED_PATHS[themeName].kit]: EDITED_TEXT });
const twoThemeRows = [
  { label: 'a failed theme before a pending one: failed, never the last theme\'s token', composers: [composeFailedFiles, composePendingFiles], token: RUN_TOKENS.failed },
  { label: 'a pending theme before a failed one: failed, never the first theme\'s token', composers: [composePendingFiles, composeFailedFiles], token: RUN_TOKENS.failed },
  { label: 'a pending theme before a seeded one: pending, never the last theme\'s token', composers: [composePendingFiles, composeSeededFiles], token: RUN_TOKENS.pending },
  { label: 'a seeded theme before a pending one: pending, never the first theme\'s token', composers: [composeSeededFiles, composePendingFiles], token: RUN_TOKENS.pending },
  { label: 'a seeded theme before a refreshed one: seeded, never the last theme\'s token', composers: [composeSeededFiles, composeRefreshedFiles], token: RUN_TOKENS.seeded },
  { label: 'a refreshed theme before a seeded one: seeded, never the first theme\'s token', composers: [composeRefreshedFiles, composeSeededFiles], token: RUN_TOKENS.seeded },
];

const dryRunRows = [
  {
    label: 'a bare tree: would-seed, never the write token',
    files: {}, token: RUN_TOKENS.wouldSeed, lines: [layoutLines.kitWouldBeCreated, layoutLines.copyWouldBeCreated, layoutLines.recordWouldBeWritten],
  },
  {
    label: 'a prior kit file: would-refresh, never called a differing body',
    files: composeCopiedTree(PRIOR_TEXT), composeDependencies: composePriorCatalog,
    token: RUN_TOKENS.wouldRefresh, lines: [layoutLines.kitWouldBeRefreshed, layoutLines.copyWouldBeRebuilt, layoutLines.recordWouldBeWritten],
  },
  {
    label: 'an absent copy beside a current kit file: would-regenerate, never would-seed',
    files: { [LAYOUT_KIT_FILE]: KIT_TEXT },
    token: RUN_TOKENS.wouldRegenerate, lines: [layoutLines.kitCurrent, layoutLines.copyWouldBeCreated, layoutLines.recordWouldBeWritten],
  },
  {
    label: 'an edited copy under a readable entry: would-regenerate, the edit it would drop named, never a silent rebuild',
    files: { ...currentTree, [LAYOUT_EFFECTIVE_FILE]: EDITED_TEXT },
    token: RUN_TOKENS.wouldRegenerate, lines: [layoutLines.kitCurrent, layoutLines.editWouldBeDropped, layoutLines.recordWouldBeWritten],
  },
  {
    label: 'an unreadable record beside an equal copy: would-regenerate, the record never called replaced',
    files: { ...currentTree, [RECORD_FILE]: NOT_JSON_TEXT },
    token: RUN_TOKENS.wouldRegenerate, lines: [layoutLines.kitCurrent, layoutLines.copyCurrent, layoutLines.unreadableRecordWouldBeReplaced],
  },
];

describe(TOKEN_SCENARIO, () => {
  for (const { label, composers, token } of twoThemeRows) {
    it(label, () => {
      const files = Object.assign({}, ...composers.map((composeFiles, index) => composeFiles(THEME_NAMES_IN_ORDER[index])));
      const run = runRulesOperation({ files, composeDependencies: () => ({ themes: findThemes(THEME_NAMES_IN_ORDER) }) });
      assert.equal(run.token, token);
    });
  }

  it(SECOND_RUN_CASE, () => {
    const { root } = runRulesOperation();
    const secondRun = runRulesOperation({ root });
    assert.deepEqual({ token: secondRun.token, writes: secondRun.writes }, { token: RUN_TOKENS.alreadyCurrent, writes: NO_WRITES });
  });

  for (const { label, token, lines, ...options } of dryRunRows) {
    it(`a dry run over ${label}`, () => {
      const run = runRulesOperation({ ...options, dryRun: true });
      assert.deepEqual({ token: run.token, lines: run.lines, writes: run.writes }, { token, lines, writes: NO_WRITES });
    });
  }
});
