import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LINE_FEED } from '../../../scripts/testing/process-text/index.mjs';
import { formatResult } from '../cheap-agents.mjs';
import {
  AUTHOR_FILE, CHANGELOG_FILE, DERIVED_DRY_TAIL, DERIVED_FILE, DERIVED_REVIEW, DERIVED_TAIL, EXECUTOR_FILE, EXECUTOR_POSTURE_LINE, EXECUTOR_SETTINGS,
  FALLBACK_FILE, ITEM_LEAD, LENS_FILE, PLANNED_FILES,
  SWEEP_FILE, TRIAGE_FILE, VEHICLE_SETTINGS,
  fillComponent, makeProject, runWriter,
} from './harness.test.mjs';

const SETTINGS_FILES = Object.freeze([AUTHOR_FILE, CHANGELOG_FILE, TRIAGE_FILE, SWEEP_FILE, LENS_FILE, FALLBACK_FILE]);
const DIFFERING_FILES = Object.freeze([...SETTINGS_FILES, DERIVED_FILE]);
const CURRENT_FILES = Object.freeze([EXECUTOR_FILE]);
const MODE_ROWS = Object.freeze([
  Object.freeze({
    mode: 'a dry run', dryRun: true, placeTail: ' would place',
    settingsTail: DERIVED_DRY_TAIL,
    agentTail: ' differs from the body the kit writes for it — would be written with that body; a vehicle of your own goes in .claude/agents/<name>.local.md with a name: of its own',
  }),
  Object.freeze({
    mode: 'an apply', dryRun: false, placeTail: ' place',
    settingsTail: DERIVED_TAIL,
    agentTail: ' differs from the body the kit writes for it — written with that body; a vehicle of your own goes in .claude/agents/<name>.local.md with a name: of its own',
  }),
]);
const CURRENT_TAIL = ' already current';
const AUTHOR_LEAD = 'author ';
const AUTHOR_LINE = 'author writes files with no shell and carries authoring slices.';
const CHEAP_LEAD = 'three of those ';
const CHEAP_LINE = 'three of those ride one shared model for mechanical work, haiku at low effort by default; review-lens is an ADDITIONAL read-only review opinion, not a replacement for your plan or diff review recipe.';
const STATEMENT_ROWS = Object.freeze([
  Object.freeze({ statement: 'the fleet line counts the read-only vehicles without the author, the executor and its fallback', pattern: /^5 vehicles\b[^\n]*\bREAD-ONLY tools\b[^\n]*\bNO shell\b[^\n]*\bas the kit writes them\b/mu }),
  Object.freeze({ statement: 'the executor line names execution and routine slices, never an authoring one', pattern: /^executor\b(?![^\n]*\bauthoring\b)[^\n]*\bone FULL-TOOL\b[^\n]*\bexecution\b[^\n]*\bwrite-capable routine slice\b/mu }),
]);
const ATTRIBUTION_PATTERN = /\bcustomized\b|\bpreserved\b|delete the file|earlier body|\b(?:you|user) edited\b|hand edit/iu;
const POSTURE_PATTERN = /^\S+ posture: /u;
const POSTURE_ROWS = Object.freeze([
  Object.freeze({
    source: 'four sections, each line with the values of its own one', vehicles: VEHICLE_SETTINGS,
    postureLines: Object.freeze([
      EXECUTOR_POSTURE_LINE,
      'review-lens posture: model=haiku effort=max (source: file) — set in docs/ai/vehicles.json',
      'author posture: model=claude-opus-5-6 effort=xhigh (source: file) — set in docs/ai/vehicles.json',
      'cheap posture: model=fable effort=high (source: file) — set in docs/ai/vehicles.json',
    ]),
  }),
  Object.freeze({
    source: 'the executor section alone, the other lines with their own defaults and never the file as the source',
    vehicles: EXECUTOR_SETTINGS,
    postureLines: Object.freeze([
      EXECUTOR_POSTURE_LINE,
      'review-lens posture: model=opus effort=high (source: default) — set in docs/ai/vehicles.json',
      'author posture: model=opus effort=high (source: default) — set in docs/ai/vehicles.json',
      'cheap posture: model=haiku effort=low (source: default) — set in docs/ai/vehicles.json',
    ]),
  }),
]);

const composeItemLead = (file) => `${ITEM_LEAD}.claude/agents/${file}:`;
const reportLines = (root, dryRun) => formatResult(runWriter(root, dryRun)).split(LINE_FEED);

describe('the writer lines (spec:carriers/S24)', () => {
  for (const { mode, dryRun, placeTail, settingsTail, agentTail } of MODE_ROWS) {
    it(`${mode} over an aged component`, async (context) => {
      const root = makeProject(context, { review: DERIVED_REVIEW });
      fillComponent(root, { differingFiles: DIFFERING_FILES, currentFiles: CURRENT_FILES });
      const lines = reportLines(root, dryRun);
      const findLines = (lead) => lines.filter((line) => line.startsWith(lead));
      const findItemLines = (file) => findLines(composeItemLead(file));
      for (const file of SETTINGS_FILES) {
        await context.test(`a differing ${file} prints the vehicle settings line whole, never the agent one`, () =>
          assert.deepEqual(findItemLines(file), [`${composeItemLead(file)}${settingsTail}`]));
      }
      await context.test('a differing roster-derived lens prints the agent line, never the vehicle settings one', () =>
        assert.deepEqual(findItemLines(DERIVED_FILE), [`${composeItemLead(DERIVED_FILE)}${agentTail}`]));
      await context.test('a current file prints already current, never a written form', () =>
        assert.deepEqual(findItemLines(EXECUTOR_FILE), [`${composeItemLead(EXECUTOR_FILE)}${CURRENT_TAIL}`]));
      await context.test('one line says the author writes files with no shell and carries authoring slices', () =>
        assert.deepEqual(findLines(AUTHOR_LEAD).filter((line) => !POSTURE_PATTERN.test(line)), [AUTHOR_LINE]));
      await context.test('the line on the three cheap agents calls haiku and low effort their default, never their fixed values', () =>
        assert.deepEqual(findLines(CHEAP_LEAD), [CHEAP_LINE]));
      for (const { statement, pattern } of STATEMENT_ROWS) await context.test(statement, () => assert.match(lines.join(LINE_FEED), pattern));
      await context.test('no line says that a file was customized, kept or edited by the user', () =>
        assert.deepEqual(lines.filter((line) => ATTRIBUTION_PATTERN.test(line)), []));
    });

    it(`${mode} over a project with no kit agent file prints one place line per planned file, in the form of the mode`, (context) => {
      const lines = reportLines(makeProject(context, { review: DERIVED_REVIEW }), dryRun);
      assert.deepEqual(lines.filter((line) => line.startsWith(ITEM_LEAD)), PLANNED_FILES.map((file) => `${composeItemLead(file)}${placeTail}`));
    });

    for (const { source, vehicles, postureLines } of POSTURE_ROWS) {
      it(`${mode} prints the four posture lines in their order over ${source}`, (context) => {
        const lines = reportLines(makeProject(context, { vehicles }), dryRun);
        assert.deepEqual(lines.filter((line) => POSTURE_PATTERN.test(line)), postureLines);
      });
    }
  }
});
