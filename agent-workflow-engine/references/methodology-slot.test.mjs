import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ACTIVITY, LINE_FEED, UTF8, normalize, referencesRoot } from './canon-text.test.mjs';

describe('methodology-slot.md — bounded fragment carries the procedures route', () => {
  const slot = readFileSync(join(referencesRoot, 'methodology-slot.md'), UTF8);

  it('is exactly one content line', () => {
    assert.equal(slot.split(LINE_FEED).map((line) => line.trim()).filter(Boolean).length, 1, 'the methodology slot fragment must be exactly one content line');
  });

  it('carries no marker text (the kit frames it with the markers, the fragment must not)', () => {
    assert.ok(!slot.includes('<!--'), 'the fragment must not contain an HTML comment / marker');
    assert.ok(!slot.includes('workflow:'), 'the fragment must not contain a workflow marker name');
  });

  it('routes to the in-project /agent-workflow-kit procedures surface (auto-discovery clause)', () => {
    assert.match(slot, /\/agent-workflow-kit procedures/, 'the slot must route to the in-project procedures advisor');
    assert.ok(!slot.includes('references/procedures.md'), 'the slot must never point at the engine-internal canon (absent from a user project)');
  });

  it('names both v1 activities so a reader knows which activities have procedures', () => {
    for (const activity of [ACTIVITY.authoring, ACTIVITY.execution]) {
      assert.ok(slot.includes(activity), `the slot names the "${activity}" activity`);
    }
  });

  it('names all six activities in order', () => {
    assert.ok(normalize(slot).includes('(plan-authoring, plan-execution, routine, feedback-triage, epic, task)'), 'the slot names all six activities in order');
  });

  it('carries the §1.9 communication-contract clause', () => {
    assert.match(slot, /Communication/, 'the methodology slot carries the Communication clause');
    assert.match(slot, /inline/, 'the clause says deliver the artifact inline');
  });
});
