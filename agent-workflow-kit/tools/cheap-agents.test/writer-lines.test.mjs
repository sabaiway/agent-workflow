import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LINE_FEED } from '../../../scripts/testing/process-text/index.mjs';
import { formatResult } from '../cheap-agents.mjs';
import { DERIVED_ENTRY, DERIVED_REVIEW, TRIAGE_ENTRY, ageComponent, makeProject, runWriter } from './harness.test.mjs';

const SWEEP_LEAD = '  - .claude/agents/mechanical-sweep.md:';
const DERIVED_LEAD = `  - ${DERIVED_ENTRY}:`;
const TRIAGE_LEAD = `  - ${TRIAGE_ENTRY}:`;
const CHANGELOG_LEAD = '  - .claude/agents/changelog-skeleton.md:';
const DIFFERING_ROWS = Object.freeze([
  Object.freeze({ duty: 'a differing cheap vehicle prints the agent line whole', lead: SWEEP_LEAD }),
  Object.freeze({ duty: 'a differing roster-derived lens prints the agent line, never the vehicle settings one', lead: DERIVED_LEAD }),
]);
const MODE_ROWS = Object.freeze([
  Object.freeze({
    mode: 'a dry run', dryRun: true, placeLine: `${TRIAGE_LEAD} would place`,
    agentTail: ' differs from the body the kit writes for it — would be written with that body; a vehicle of your own goes in .claude/agents/<name>.local.md with a name: of its own',
  }),
  Object.freeze({
    mode: 'an apply', dryRun: false, placeLine: `${TRIAGE_LEAD} place`,
    agentTail: ' differs from the body the kit writes for it — written with that body; a vehicle of your own goes in .claude/agents/<name>.local.md with a name: of its own',
  }),
]);
const AUTHOR_LEAD = 'author ';
const AUTHOR_LINE = 'author writes files with no shell and carries authoring slices.';
const CURRENT_LINE = `${CHANGELOG_LEAD} already current`;
const STATEMENT_ROWS = Object.freeze([
  Object.freeze({ statement: 'the fleet line counts the read-only vehicles without the author and the executor', pattern: /^5 vehicles\b[^\n]*\bREAD-ONLY tools\b[^\n]*\bNO shell\b[^\n]*\bas the kit writes them\b/mu }),
  Object.freeze({ statement: 'the executor line names execution and routine slices, never an authoring one', pattern: /^executor\b(?![^\n]*\bauthoring\b)[^\n]*\bone FULL-TOOL\b[^\n]*\bexecution\b[^\n]*\bwrite-capable routine slice\b/mu }),
]);
const ATTRIBUTION_PATTERN = /\bcustomized\b|\bpreserved\b|delete the file|earlier body|\b(?:you|user) edited\b|hand edit/iu;

describe('the writer lines (spec:carriers/S24)', () => {
  for (const { mode, dryRun, placeLine, agentTail } of MODE_ROWS) {
    it(`${mode} over an aged component`, async (context) => {
      const root = makeProject(context, { review: DERIVED_REVIEW });
      ageComponent(root);
      const report = formatResult(runWriter(root, dryRun));
      const lines = report.split(LINE_FEED);
      const findLines = (lead) => lines.filter((line) => line.startsWith(lead));
      for (const { duty, lead } of DIFFERING_ROWS) {
        await context.test(duty, () => assert.deepEqual(findLines(lead), [`${lead}${agentTail}`]));
      }
      await context.test('an absent file prints its place line, in the form of the mode', () => assert.deepEqual(findLines(TRIAGE_LEAD), [placeLine]));
      await context.test('a current file prints already current, never a written form', () => assert.deepEqual(findLines(CHANGELOG_LEAD), [CURRENT_LINE]));
      await context.test('one line says the author writes files with no shell and carries authoring slices', () => assert.deepEqual(findLines(AUTHOR_LEAD), [AUTHOR_LINE]));
      for (const { statement, pattern } of STATEMENT_ROWS) await context.test(statement, () => assert.match(report, pattern));
      await context.test('no line says that a file was customized, kept or edited by the user', () =>
        assert.deepEqual(lines.filter((line) => ATTRIBUTION_PATTERN.test(line)), []));
    });
  }
});
