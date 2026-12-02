import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACTIVITIES, SLOT_RECIPES } from '../recipes.mjs';
import { HELP_FLAG, RELATIVE_COMMAND, UNKNOWN_FLAG, LINE_END, SUCCESS, buildProject, buildThrowingReadSeams, modeDocument, run } from './harness.test.mjs';

const usage = `  node ${RELATIVE_COMMAND} <activity> [--override <slot>=<value>]... [--json]`;
const slotsLine = `Slots:      ${Object.entries(ACTIVITIES).map(([activity, definition]) => `${activity} → ${Object.keys(definition.slots).join(', ')}`).join(';  ')}`;
const accepted = `Accepted values: ${Object.entries(SLOT_RECIPES).map(([type, recipes]) => `${type} accepts ${recipes.join('|')}`).join(';  ')}`;
const helpFlags = [HELP_FLAG, '-h'];

it('spec:procedures/S3 — help bypasses argument and context checks and mirrors the registry', async () => {
  const { runProcedures, kitToolPaths } = await import('./index.mjs');
  assert.equal(kitToolPaths.relativeCommand, RELATIVE_COMMAND);
  const cases = helpFlags.flatMap((flag) => [[flag, UNKNOWN_FLAG], [UNKNOWN_FLAG, flag]]);
  for (const commandArguments of cases) {
    const { calls, seams } = buildThrowingReadSeams();
    const answer = runProcedures(commandArguments, seams);
    assert.deepEqual(calls, []);
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.equal(answer.stderr, '');
    const lines = answer.stdout.split(LINE_END);
    for (const line of [usage, slotsLine, accepted]) assert.ok(lines.includes(line), line);
    assert.match(answer.stdout, /plan-authoring → author, fold, review;  plan-execution → execute, review;  routine → carrier, parallel/);
    assert.match(answer.stdout, /carrier accepts solo\|subagent/);
    assert.match(answer.stdout, /switch accepts on\|off/);
  }
  assert.ok(readFileSync(modeDocument, 'utf8').includes(RELATIVE_COMMAND));
});

it('prints the activity summary, readiness sources and read-only promise, and exits 0', async (testContext) => {
  const project = buildProject(testContext);
  const answer = await run([HELP_FLAG], project);
  assert.equal(answer.code, SUCCESS);
  assert.match(answer.stdout, /Activities: plan-authoring, plan-execution, routine/);
  assert.match(answer.stdout, /the read-only backend detector plus the executor-vehicle survey/, 'readiness names BOTH sources');
  assert.match(answer.stdout, /never commits/);
});

it('names every activity, every slot and every value set of the live table', () => {
  const document = readFileSync(modeDocument, 'utf8');
  for (const [activity, definition] of Object.entries(ACTIVITIES)) {
    assert.ok(document.includes(`\`${activity}\``), `the mode doc names ${activity}`);
    for (const slot of Object.keys(definition.slots)) assert.ok(document.includes(`\`${slot}\``), `the mode doc names the ${slot} slot`);
  }
  for (const recipes of Object.values(SLOT_RECIPES)) assert.ok(document.includes(recipes.join(' | ')), `the mode doc names ${recipes.join(' | ')}`);
  assert.ok(!/two v1 activities/u.test(document), 'the two-activity wording is gone');
});

it('every execute value list in the mode doc names subagent', () => {
  const document = readFileSync(modeDocument, 'utf8');
  assert.doesNotMatch(document, /solo \| delegated`(?! \| subagent)|solo\|delegated`(?!\|subagent)/u);
  assert.match(document, /Subagent → Solo when the executor vehicle is missing or unusable/u);
  assert.ok(document.includes('.claude/agents/author.md'));
  const degradation = document.split(LINE_END).find((line) => line.includes('**Degradation:**')).split('**Degradation:**')[1];
  assert.match(degradation, /author vehicle/u);
  assert.match(degradation, /author(?:-role)? slot|plan-authoring\.author/u);
  assert.match(degradation, /author vehicle[^;]*\b(?:placed|missing|stale|widened|unusable)\b|\b(?:placed|missing|stale|widened|unusable)\b[^;]*author vehicle/u);
});
