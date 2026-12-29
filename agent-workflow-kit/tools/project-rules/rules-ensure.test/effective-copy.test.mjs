// The effective copy and its record entry where no local file stands. Contract: docs/ai/specs/kit/project-rules/rules-ensure.md.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  COMMUNICATION_THEME_NAME, KIT_TEXT, LAYOUT_EFFECTIVE_FILE, LAYOUT_KIT_FILE, LAYOUT_LOCAL_FILE, LOCAL_TEXT, MERGED_TEXT, PROJECT_LAYOUT_THEME_NAME,
  RECORD_FILE, STORY_SESSIONS_THEME_NAME, composeRecordText,
} from '../rules-harness.test.mjs';
import {
  COPIED_PATHS, EDITED_TEXT, MERGE_LINE_LEAD, NOT_JSON_TEXT, RUN_TOKENS, composeExpectedLines, currentTree, findThemes, layoutLines, runRulesOperation,
} from './harness.test.mjs';

const COPY_SCENARIO = 'spec:project-rules/S19 with no local file the effective file becomes the kit file copy and its entry is recorded, a dropped edit named only from a readable entry, an unreadable record replaced and its reason named once, and a kit file with no frontmatter replaced rather than skipped';
const REASON_ONCE_CASE = 'after a pending theme the first of two copy themes alone names the unreadable record, never the pending one, the second or both';

const copyRows = [
  {
    label: 'an absent copy: created, its entry written with the local absent, never left for the next run',
    files: { [LAYOUT_KIT_FILE]: KIT_TEXT },
    lines: [layoutLines.kitCurrent, layoutLines.copyCreated, layoutLines.recordWritten], writtenPaths: [LAYOUT_EFFECTIVE_FILE, RECORD_FILE],
  },
  {
    label: 'a readable entry and an edited copy: the dropped edit named, never a silent rebuild',
    files: { ...currentTree, [LAYOUT_EFFECTIVE_FILE]: EDITED_TEXT },
    lines: [layoutLines.kitCurrent, layoutLines.editDropped, layoutLines.recordWritten], writtenPaths: [LAYOUT_EFFECTIVE_FILE, RECORD_FILE],
  },
  {
    label: 'no record and a differing copy: rebuilt, never called a dropped edit',
    files: { [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: EDITED_TEXT },
    lines: [layoutLines.kitCurrent, layoutLines.copyRebuilt, layoutLines.recordWritten], writtenPaths: [LAYOUT_EFFECTIVE_FILE, RECORD_FILE],
  },
  {
    label: 'an unreadable record and a differing copy: rebuilt, never called a dropped edit',
    files: { [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: EDITED_TEXT, [RECORD_FILE]: NOT_JSON_TEXT },
    lines: [layoutLines.kitCurrent, layoutLines.copyRebuilt, layoutLines.unreadableRecordReplaced], writtenPaths: [LAYOUT_EFFECTIVE_FILE, RECORD_FILE],
  },
  {
    label: 'an unreadable record beside an equal copy: the record alone replaced, never the copy written again',
    files: { ...currentTree, [RECORD_FILE]: NOT_JSON_TEXT },
    lines: [layoutLines.kitCurrent, layoutLines.copyCurrent, layoutLines.unreadableRecordReplaced], writtenPaths: [RECORD_FILE],
  },
  {
    label: 'a readable record with no entry beside an equal copy: the entry alone written, never already-current',
    files: { ...currentTree, [RECORD_FILE]: composeRecordText({}) },
    lines: [layoutLines.kitCurrent, layoutLines.copyCurrent, layoutLines.recordWritten], writtenPaths: [RECORD_FILE],
  },
];

const NO_FRONTMATTER_ROWS = [
  { kind: 'plain text', text: '# Project layout\n\nMy own layout.\n' },
  { kind: 'a CRLF fence', text: '---\r\ntype: rules\r\n---\r\n\r\n# Project layout\r\n' },
  { kind: 'an unclosed fence', text: '---\ntype: rules\n\n# Project layout\n' },
];

const communicationLines = composeExpectedLines(COMMUNICATION_THEME_NAME);
const storySessionsLines = composeExpectedLines(STORY_SESSIONS_THEME_NAME);
const threeThemes = findThemes([PROJECT_LAYOUT_THEME_NAME, COMMUNICATION_THEME_NAME, STORY_SESSIONS_THEME_NAME]);

describe(COPY_SCENARIO, () => {
  for (const { label, files, lines, writtenPaths } of copyRows) {
    it(`${label} (spec:project-rules/S22 too)`, () => {
      const run = runRulesOperation({ files });
      assert.deepEqual({ token: run.token, lines: run.lines, writtenPaths: run.writes.writtenPaths }, { token: RUN_TOKENS.regenerated, lines, writtenPaths });
      assert.deepEqual(run.readTexts(COPIED_PATHS), currentTree);
    });
  }

  for (const { kind, text } of NO_FRONTMATTER_ROWS) {
    it(`a kit file with no frontmatter (${kind}): replaced with its copy and its entry, never skipped (spec:project-rules/S17 too)`, () => {
      const run = runRulesOperation({ files: { [LAYOUT_KIT_FILE]: text } });
      const lines = [layoutLines.kitReplaced, layoutLines.copyCreated, layoutLines.recordWritten];
      assert.deepEqual({ token: run.token, lines: run.lines }, { token: RUN_TOKENS.refreshed, lines });
      assert.deepEqual(run.readTexts(COPIED_PATHS), currentTree);
    });
  }

  it(REASON_ONCE_CASE, () => {
    const run = runRulesOperation({
      files: { [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_LOCAL_FILE]: LOCAL_TEXT, [LAYOUT_EFFECTIVE_FILE]: MERGED_TEXT, [RECORD_FILE]: NOT_JSON_TEXT },
      composeDependencies: () => ({ themes: threeThemes }),
    });
    assert.deepEqual(run.lines.filter((line) => !line.startsWith(MERGE_LINE_LEAD)), [
      layoutLines.kitCurrent,
      communicationLines.kitCreated, communicationLines.copyCreated, communicationLines.unreadableRecordReplaced,
      storySessionsLines.kitCreated, storySessionsLines.copyCreated, storySessionsLines.recordWritten,
    ]);
  });
});
