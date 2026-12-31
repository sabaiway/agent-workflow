import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LINE_FEED, UTF8, declareClauseGroups, normalize, referencesRoot } from './canon-text.test.mjs';

const SLOT_FILE = 'methodology-slot.md';
const COMMENT_OPENING = '<!--';
const MARKER_LEAD = 'workflow:';
const PROCEDURES_CANON = 'references/procedures.md';
const SIX_ACTIVITY_LIST = '(plan-authoring, plan-execution, routine, feedback-triage, epic, task)';
const COMMUNICATION_CLAUSE = /Communication/;
const INLINE_WORD = /inline/;

const slot = readFileSync(join(referencesRoot, SLOT_FILE), UTF8);

declareClauseGroups([{
  name: 'methodology-slot.md — each route an agent takes from the fragment stands there once',
  rows: [
    { wrongText: 'the procedures command is a slash command only the user can start', text: slot, clause: '`node <kit>/tools/procedures/cli.mjs <activity>`' },
    { wrongText: '<kit> is left without a meaning', text: slot, clause: '`<kit>` is the folder of the installed `agent-workflow-kit` skill' },
    { wrongText: 'the plan shape is sent to a skill that may not exist, or its file is named with no folder', text: slot, clause: '`planning.md` in the `references` folder of the installed `agent-workflow-engine` skill' },
  ],
}]);

describe('methodology-slot.md — bounded fragment carries the procedures route', () => {
  it('is exactly one content line', () => {
    assert.equal(slot.split(LINE_FEED).map((line) => line.trim()).filter(Boolean).length, 1, 'the methodology slot fragment must be exactly one content line');
  });

  it('carries no marker text (the kit frames it with the markers, the fragment must not)', () => {
    assert.ok(!slot.includes(COMMENT_OPENING), 'the fragment must not contain an HTML comment / marker');
    assert.ok(!slot.includes(MARKER_LEAD), 'the fragment must not contain a workflow marker name');
  });

  it('never points at the engine-internal procedures canon', () => {
    assert.ok(!slot.includes(PROCEDURES_CANON), 'the slot must never point at the engine-internal canon (absent from a user project)');
  });

  it('names all six activities in order', () => {
    assert.ok(normalize(slot).includes(SIX_ACTIVITY_LIST), 'the slot names all six activities in order');
  });

  it('carries the §1.9 communication-contract clause', () => {
    assert.match(slot, COMMUNICATION_CLAUSE, 'the methodology slot carries the Communication clause');
    assert.match(slot, INLINE_WORD, 'the clause says deliver the artifact inline');
  });
});
