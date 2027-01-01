import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as lanes from '../tools/write-lanes.mjs';
import { kindOf } from '../tools/commands.mjs';
import { AGENT_STEP_OPENING, AGENT_STEP_WRITER, OWN_STEP_OPENING, agentStepVariants } from '../../scripts/testing/agent-steps.mjs';

const need = (mod, name) => {
  if (!(name in mod)) {
    throw new Error(`${name} is absent`);
  }
  return mod[name];
};

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const facts = {
  toolsDir: join(KIT, 'tools'),
  root: '/project',
  env: {},
  home: '/home/example',
  platform: 'linux',
  tuple: 'apt-get:x',
};
const readTable = () => readFileSync(join(KIT, 'references', 'advisor-writers.md'), 'utf8');

const readRows = (text) => {
  const lines = text.split('\n');
  const separator = lines.indexOf('| --- | --- | --- |');
  assert.notEqual(separator, -1, 'table separator is absent');
  return lines.slice(separator + 1).filter((line) => line.startsWith('| ')).map((line) => {
    const [variant, lane, writer] = line.split('|').map((cell) => cell.trim()).slice(1, -1);
    return { variant, lane, writer };
  });
};

const tableMismatches = (rows, variantLanes) => {
  const expected = Object.keys(variantLanes);
  const variants = rows.map(({ variant }) => variant);
  const actual = new Set(variants);
  const missing = expected.filter((variant) => !actual.has(variant));
  const extra = [...actual].filter((variant) => !Object.hasOwn(variantLanes, variant));
  const duplicated = [...actual].filter((variant) => variants.filter((value) => value === variant).length > 1);
  return [
    ...missing.map((variant) => `missing variant: ${variant}`),
    ...extra.map((variant) => `extra variant: ${variant}`),
    ...duplicated.map((variant) => `duplicated variant: ${variant}`),
    ...(rows.length === expected.length ? [] : [`row count: ${rows.length}, expected: ${expected.length}`]),
  ];
};

describe("spec:init-project/S56 the completeness table by proof: references/advisor-writers.md carries exactly one row per key of VARIANT_LANES, the row count equal to the key count, the suite's own table reader fails on fixture text missing a row, with an extra row and with a duplicated row, each row's lane equals laneOf, each harness or kit row's writer equals the path under tools/ of consoleArgv(variant, facts).apply[1], " +
  "with forward slashes, a flat writer's path being its basename (revision 37), each user row reads user step and applySlot(variant, facts).apply opens with your own step, each of the seven chat rows of the agent's steps reads agent step and applySlot(variant, facts).apply opens with the agent's step on your yes, and each other chat row names only files under tools/, by their path under tools/, or writer modes under references/modes/ that exist in the package, and has a null slot; the user set four and the chat set " +
  "twenty-eight (revision 49: seven of the eleven user variants of revision 48 joining the twenty-one chat ones of revision 39), the harness set twenty-one (revision 47: memory-note joining the twenty of revision 46) and the kit set seven (revision 47: memory-note.not-current joining the six of revision 46): sixty keys (revision 48)", () => {
  it('detects missing, extra and duplicated fixture rows and accepts exactly one row per key', () => {
    const header = readTable().split('\n').find((line) => line === '| variant | lane | writer |');
    assert.ok(header, 'table header is absent');
    const variantLanes = need(lanes, 'VARIANT_LANES');
    const keys = Object.keys(variantLanes);
    const rows = keys.map((variant) => `| ${variant} | ${variantLanes[variant]} | fixture.mjs |`);
    const render = (entries) => [header, '| --- | --- | --- |', ...entries].join('\n');
    const check = (entries) => tableMismatches(readRows(render(entries)), variantLanes);
    assert.ok(check(rows.slice(1)).includes(`missing variant: ${keys[0]}`), 'missing row must be reported');
    const extra = '__fixture_extra__';
    assert.equal(Object.hasOwn(variantLanes, extra), false, 'extra fixture variant must be unregistered');
    assert.ok(check([...rows, `| ${extra} | chat | fixture.mjs |`]).includes(`extra variant: ${extra}`));
    assert.ok(check([...rows, rows[0]]).includes(`duplicated variant: ${keys[0]}`));
    assert.deepEqual(check(rows), []);
  });

  it('has exactly one row per VARIANT_LANES key, sixty in total', () => {
    const rows = readRows(readTable());
    const variantLanes = need(lanes, 'VARIANT_LANES');
    assert.deepEqual(tableMismatches(rows, variantLanes), []);
    assert.equal(Object.keys(variantLanes).length, 60);
  });

  it('gives every row the lane returned by laneOf', () => {
    const rows = readRows(readTable());
    const laneOf = need(lanes, 'laneOf');
    for (const row of rows) {
      assert.equal(row.lane, laneOf(row.variant), row.variant);
    }
  });

  it('names the consoleArgv apply file for every harness or kit row', () => {
    const rows = readRows(readTable());
    const consoleArgv = need(lanes, 'consoleArgv');
    for (const variant of ['stage-guard', 'stage-guard.not-current']) assert.ok(rows.some((row) => row.variant === variant), variant);
    for (const row of rows.filter(({ lane }) => ['harness', 'kit'].includes(lane))) {
      assert.equal(row.writer, relative(facts.toolsDir, consoleArgv(row.variant, facts).apply[1]).split(sep).join('/'), row.variant);
    }
  });

  it('marks every user row as user step with an apply opening your own step', () => {
    const rows = readRows(readTable());
    const applySlot = need(lanes, 'applySlot');
    for (const row of rows.filter(({ lane }) => lane === 'user')) {
      assert.equal(row.writer, 'user step', row.variant);
      assert.ok(applySlot(row.variant, facts).apply.startsWith(OWN_STEP_OPENING), row.variant);
    }
  });

  it("marks as agent step exactly the seven chat rows whose slot is an agent's step, never a row with a writer or a step named the user's", () => {
    const applySlot = need(lanes, 'applySlot');
    const steps = readRows(readTable()).filter(({ lane }) => lane === 'chat')
      .map(({ variant, writer }) => [variant, { writer, opening: applySlot(variant, facts)?.apply.slice(0, AGENT_STEP_OPENING.length) }])
      .filter(([, { writer, opening }]) => writer === AGENT_STEP_WRITER || opening !== undefined);
    const expected = agentStepVariants.map((variant) => [variant, { writer: AGENT_STEP_WRITER, opening: AGENT_STEP_OPENING }]);
    assert.deepEqual(Object.fromEntries(steps), Object.fromEntries(expected));
  });

  it('names only existing tool files or documented writer modes in every other chat row', () => {
    const rows = readRows(readTable());
    for (const row of rows.filter(({ lane, writer }) => lane === 'chat' && writer !== AGENT_STEP_WRITER)) {
      for (const name of row.writer.split(', ')) {
        const toolExists = existsSync(join(KIT, 'tools', name));
        const modeExists = kindOf(name) === 'writer' && existsSync(join(KIT, 'references', 'modes', `${name}.md`));
        assert.ok(toolExists || modeExists, `${row.variant}: unknown writer ${name}`);
      }
    }
  });

  it('counts four user, twenty-eight chat, twenty-one harness and seven kit rows: sixty keys', () => {
    const rows = readRows(readTable());
    assert.deepEqual([rows.length, ...['user', 'chat', 'harness', 'kit'].map((lane) => rows.filter((row) => row.lane === lane).length)], [60, 4, 28, 21, 7], 'row count, then user, chat, harness and kit rows');
    const named = ['hook-checks', 'source-size.layout', 'source-size.piles', 'agents.not-current', 'gate-hook.not-current', 'state-block.not-current', 'jev-skill.not-current', 'stage-guard', 'stage-guard.not-current', 'kit-lint', 'kit-lint.stale', 'kit-lint.versions', 'script-gate', 'core-seeds', 'agent-model', 'agent-model.not-current', 'memory-note', 'memory-note.not-current'];
    assert.deepEqual([...named, 'gate-hook.marker-stale', 'read-lane.stale', 'read-lane.missing', 'jev-skill.earlier'].map((v) => rows.find(({ variant }) => variant === v)), [
      { variant: 'hook-checks', lane: 'harness', writer: 'git-hooks.mjs' }, { variant: 'source-size.layout', lane: 'chat', writer: 'source-size-check.mjs' },
      { variant: 'source-size.piles', lane: 'chat', writer: 'source-size/piles-cli.mjs' },
      { variant: 'agents.not-current', lane: 'kit', writer: 'cheap-agents.mjs' }, { variant: 'gate-hook.not-current', lane: 'kit', writer: 'gate-hook.mjs' },
      { variant: 'state-block.not-current', lane: 'kit', writer: 'state-block-hook.mjs' }, { variant: 'jev-skill.not-current', lane: 'kit', writer: 'jev-skill.mjs' },
      { variant: 'stage-guard', lane: 'harness', writer: 'stage-write-guard/cli.mjs' },
      { variant: 'stage-guard.not-current', lane: 'kit', writer: 'stage-write-guard/cli.mjs' },
      { variant: 'kit-lint', lane: 'chat', writer: 'kit-lint-adopt/cli.mjs' },
      { variant: 'kit-lint.stale', lane: 'chat', writer: 'kit-lint-adopt/cli.mjs' },
      { variant: 'kit-lint.versions', lane: 'chat', writer: 'kit-lint-adopt/cli.mjs' },
      { variant: 'script-gate', lane: 'chat', writer: 'script-gate/cli.mjs' },
      { variant: 'core-seeds', lane: 'harness', writer: 'core-seeds/cli.mjs' },
      { variant: 'agent-model', lane: 'harness', writer: 'agent-model-report/cli.mjs' },
      { variant: 'agent-model.not-current', lane: 'kit', writer: 'agent-model-report/cli.mjs' },
      { variant: 'memory-note', lane: 'harness', writer: 'memory-note-check/cli.mjs' },
      { variant: 'memory-note.not-current', lane: 'kit', writer: 'memory-note-check/cli.mjs' },
      undefined, undefined, undefined, undefined]);
  });
});
