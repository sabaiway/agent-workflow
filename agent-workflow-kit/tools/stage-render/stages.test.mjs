import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { ENGINE_ENV, PROCEDURES_FRAGMENT_REL, readEngineFragment, resolveEngineDir } from '../engine-source.mjs';
import { PLANS_REL } from '../plan-files.mjs';
import { main } from './cli.mjs';
import { extractSection } from '../procedures-canon/index.mjs';
import { makeTree, write, writeJson } from '../plan-shape-harness.test.mjs';

const kitRoot = resolve(import.meta.dirname, '../..');
const engineRoot = resolve(kitRoot, '../agent-workflow-engine');
const stageTable = join(import.meta.dirname, 'stages.json');
const SLOT = `${PLANS_REL}/next-session.json`;
const PLAN = `${PLANS_REL}/guide.md`;
const EPIC = 'docs/ai/epics/GUIDE.md';
const NOTES = `${PLANS_REL}/notes.md`;
const GATED = ['tests', 'code', 'diff-review', 'split-edits'];
const ADDRESSES = {
  epic: [{ activity: 'epic', part: null, from: 1, to: 6 }],
  'design-consult': [{ activity: 'epic', part: 'Design consult', from: 1, to: 4 }],
  'spec-and-plan': [{ activity: 'plan-authoring', part: null, from: 1, to: 5 }],
  'waiting-on-approval': [{ activity: 'plan-authoring', part: null, from: 6, to: 6 }],
  tests: [{ activity: 'plan-execution', part: null, from: 1, to: 4 }],
  code: [{ activity: 'plan-execution', part: null, from: 1, to: 4 }],
  'diff-review': [{ activity: 'plan-execution', part: null, from: 5, to: 8 }],
  'split-modules': [{ activity: 'plan-execution', part: 'Split', from: 1, to: 2 }],
  'split-edits': [{ activity: 'plan-execution', part: 'Split', from: 3, to: 4 }],
  pause: [],
  'empty-queue': [],
};
const stageIds = Object.keys(ADDRESSES);
const makeFixture = () => ({
  schema: 1,
  stages: Object.fromEntries(Object.entries(ADDRESSES).map(([stage, steps]) => [stage, {
    title: `${stage} session`,
    goal: 'Keep the guide current.', steps: structuredClone(steps), doNot: ['Publish.'],
    output: 'A guide.', done: 'The guide is current.', next: stageIds.slice(),
    slots: GATED.includes(stage) ? { plan: 'plan' } : {},
  }])),
});
const loadRealTable = (loadStages) => loadStages(fs.readFileSync(stageTable, 'utf8'));
const readCanon = () => {
  const { dir, source } = resolveEngineDir({ env: { [ENGINE_ENV]: engineRoot } });
  return readEngineFragment(dir, { source, rel: PROCEDURES_FRAGMENT_REL });
};
const makeRoot = (context, prefix) => {
  const root = makeTree(prefix);
  context.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
};
const writeSlot = (root, { stage, table }) => {
  write(root, PLAN, '# Guide\n');
  write(root, EPIC, '# Epic: Guide\n');
  write(root, NOTES, '## Decisions\nKeep the scope.\n');
  const slotValues = { plan: PLAN, epic: EPIC, story: 'S1', 'queue-row': 'GUIDE', file: NOTES, decisions: [{ path: NOTES, heading: 'Decisions' }] };
  const slots = Object.fromEntries(Object.entries(table.stages[stage].slots).map(([name, kind]) => [name, slotValues[kind]]));
  writeJson(root, SLOT, { schema: 1, stage, date: '2026-11-25', ...slots });
};
const runStage = (root, { engine = engineRoot, stagesPath = stageTable } = {}) => {
  const stdout = [];
  const stderr = [];
  const status = main([SLOT], {
    cwd: root, env: { [ENGINE_ENV]: engine }, stagesPath,
    stdout: (text) => stdout.push(text), stderr: (text) => stderr.push(text),
  });

  return { status, stdout: stdout.join(''), stderr: stderr.join('') };
};
const expectCannotRender = (commandAnswer, { name, stage, table, fixedLines }) => {
  const output = commandAnswer.stdout + commandAnswer.stderr;
  assert.equal(commandAnswer.status, 2, output);
  assert.ok(output.includes(name), output);
  assert.match(output, /upgrade/i);
  for (const fragment of [...fixedLines, table.stages[stage].goal]) assert.ok(!output.includes(fragment), output);
};
const makeEngine = (context, canon) => {
  const engine = makeRoot(context, 'stage-render-engine');
  for (const file of ['capability.json', 'SKILL.md']) fs.copyFileSync(join(engineRoot, file), join(engine, file));
  if (canon === undefined) fs.mkdirSync(join(engine, PROCEDURES_FRAGMENT_REL), { recursive: true });
  else write(engine, PROCEDURES_FRAGMENT_REL, canon);
  return engine;
};

describe('spec:stage-render/S5 strict stage table and live engine addresses', () => {
  it('loads only the eleven stage ids, exact keys and addresses and pins the four gated stages', async () => {
    const { loadStages, RECORD_GATED_STAGES: recordGatedStages, STAGES_REL: stagesRelativePath } = await import('./index.mjs');
    const table = loadRealTable(loadStages);
    assert.equal(resolve(kitRoot, stagesRelativePath), fs.realpathSync(stageTable));
    assert.deepEqual(Object.keys(table).sort(), ['schema', 'stages']);
    assert.equal(table.schema, 1);
    assert.deepEqual(Object.keys(table.stages).sort(), stageIds.slice().sort());
    assert.deepEqual([...recordGatedStages].sort(), GATED.slice().sort());
    for (const [stage, entry] of Object.entries(table.stages)) {
      assert.deepEqual(Object.keys(entry).sort(), ['doNot', 'done', 'goal', 'next', 'output', 'slots', 'steps', 'title']);
      assert.equal(typeof entry.title, 'string');
      assert.deepEqual(entry.steps, ADDRESSES[stage], stage);
      if (GATED.includes(stage)) assert.ok(Object.values(entry.slots).includes('plan'), stage);
      assert.ok(entry.next.every((next) => stageIds.includes(next)), stage);
    }
    for (const stage of ['pause', 'empty-queue']) {
      assert.deepEqual(table.stages[stage].next.slice().sort(), stageIds.slice().sort());
      assert.match(table.stages[stage].goal, /wait/i);
    }
    const split = table.stages['split-edits'].doNot.join('\n');
    assert.match(split, /new logic/i);
    assert.match(split, /new (?:test )?case/i);
    for (const key of ['goal', 'doNot', 'output', 'done']) assert.notDeepEqual(table.stages.tests[key], table.stages.code[key], key);
  });

  for (const { name, stage, field, patterns } of [
    { name: 'split-modules names recorded violations and read-only lens findings for each moved file', stage: 'split-modules', field: 'goal',
      patterns: [/(?:each|per|every) moved file/i, /recorded violations/i, /rule breaks/i, /read-only lens/i] },
    { name: 'split-edits carries the moved files fixes without changing a contract, case or printed text', stage: 'split-edits', field: 'goal',
      patterns: [/moved files?/i, /fixes/i, /(?:no|without).*contract.*case.*printed text/i] },
    { name: 'split-edits refuses fixes that change contracts, cases or printed text', stage: 'split-edits', field: 'doNot',
      patterns: [/fix.*chang.*contract.*case.*printed text/i] },
  ]) {
    it(name, async () => {
      const { loadStages } = await import('./index.mjs');
      const entry = loadRealTable(loadStages).stages[stage][field];
      const wording = Array.isArray(entry) ? entry.join('\n') : entry;
      for (const pattern of patterns) assert.match(wording, pattern);
    });
  }

  for (const stage of stageIds) {
    it(`resolves ${stage} against the sibling engine override`, async () => {
      const { loadStages, stepsOf } = await import('./index.mjs');
      const entry = loadRealTable(loadStages).stages[stage];
      const canon = readCanon();
      assert.deepEqual(entry.steps, ADDRESSES[stage]);
      for (const step of entry.steps) {
        const items = stepsOf(canon, step);
        const [section, ...parts] = extractSection(canon, step.activity).split(/^### /m);
        const part = step.part === null ? section : parts.find((text) => text.startsWith(step.part + '\n'));
        assert.ok(part, `${step.activity}: ${step.part}`);
        assert.deepEqual(items.map((item) => Number(/^(\d+)\. /.exec(item)?.[1])),
          Array.from(Array(step.to - step.from + 1).keys(), (index) => step.from + index));
        for (const item of items) assert.ok(part.includes(item), item);
      }
    });
  }

  it('refuses unknown, missing, repeated and mistyped keys throughout the strict table', async () => {
    const { loadStages } = await import('./index.mjs');
    const valid = makeFixture();
    assert.deepEqual(loadStages(JSON.stringify(valid)), valid);
    const cases = [
      ['title', (table) => { delete table.stages.epic.title; }],
      ['title', (table) => { table.stages.epic.title = ''; }],
      ['title', (table) => { table.stages.epic.title = 'First line\nSecond line'; }],
      ['title', (table) => { table.stages.epic.title = 'Epic session.'; }],
      ['title', (table) => { table.stages.epic.title = 1; }],
      ['title', (table) => { table.stages.epic.title = table.stages.tests.title; }],
      ['schema', (table) => { table.schema = 2; }],
      ['schema', (table) => { delete table.schema; }],
      ['stages', (table) => { table.stages = []; }],
      ['extra', (table) => { table.extra = true; }],
      ['epic', (table) => { delete table.stages.epic; }],
      ['unknown', (table) => { table.stages.unknown = table.stages.epic; }],
      ['gated', (table) => { table.stages.tests.gated = true; }],
      ['plan', (table) => { table.stages.tests.slots = {}; }],
      ['plan', (table) => { delete table.stages.code.slots.plan; }],
      ['goal', (table) => { delete table.stages.epic.goal; }],
      ['goal', (table) => { table.stages.epic.goal = ['Goal']; }],
      ['doNot', (table) => { table.stages.epic.doNot = 'Publish.'; }],
      ['output', (table) => { table.stages.epic.output = null; }],
      ['done', (table) => { table.stages.epic.done = false; }],
      ['next', (table) => { table.stages.epic.next = 'pause'; }],
      ['unknown', (table) => { table.stages.epic.next = ['unknown']; }],
      ['slots', (table) => { table.stages.epic.slots = []; }],
      ['file', (table) => { table.stages.epic.slots = { file: 'free-text' }; }],
      ['steps', (table) => { table.stages.epic.steps = {}; }],
      ['activity', (table) => { delete table.stages.epic.steps[0].activity; }],
      ['part', (table) => { table.stages.epic.steps[0].part = 1; }],
      ['from', (table) => { table.stages.epic.steps[0].from = '1'; }],
      ['to', (table) => { table.stages.epic.steps[0].to = 0; }],
      ['extra', (table) => { table.stages.epic.steps[0].extra = true; }],
    ];
    for (const [name, mutate] of cases) {
      const table = makeFixture();
      mutate(table);
      assert.throws(() => loadStages(JSON.stringify(table)), new RegExp(name), JSON.stringify(table));
    }
    const raw = JSON.stringify(valid);
    for (const [name, duplicate] of [
      ['schema', raw.replace('"schema":1', '"schema":1,"schema":1')],
      ['epic', raw.replace('"epic":', `"epic":${JSON.stringify(valid.stages.epic)},"epic":`)],
      ['goal', raw.replace('"goal":', '"goal":"Repeated.","goal":')],
      ['part', raw.replace('"part":null', '"part":null,"part":null')],
      ['plan', raw.replace('"plan":"plan"', '"plan":"plan","plan":"plan"')],
    ]) assert.throws(() => loadStages(duplicate), new RegExp(name));
  });

  it('names the absent engine section, part and step and an unreadable engine at exit 2 without a template', async (context) => {
    const { loadStages, FIXED_LINES: fixedLines } = await import('./index.mjs');
    const table = loadRealTable(loadStages);
    const canon = readCanon();
    const root = makeRoot(context, 'stage-render-refusal');
    for (const [stage, malformed, name] of [
      ['epic', canon.replace(/^## epic$/m, '## other'), 'epic'],
      ['design-consult', canon.replace(/^### Design consult$/m, '### Other'), 'Design consult'],
      ['epic', canon.replace(/^6\. \*\*Land\*\*/m, '9. **Land**'), '6'],
      ['epic', undefined, PROCEDURES_FRAGMENT_REL],
    ]) {
      const engine = makeEngine(context, malformed);
      writeSlot(root, { stage, table });
      expectCannotRender(runStage(root, { engine }), { name, stage, table, fixedLines });
    }
  });

  it('refuses a defect in an unselected stage before printing any template at exit 2', async (context) => {
    const { loadStages, FIXED_LINES: fixedLines } = await import('./index.mjs');
    const table = loadRealTable(loadStages);
    const root = makeRoot(context, 'stage-render-table-refusal');
    const stage = 'pause';
    writeSlot(root, { stage, table });
    const broken = structuredClone(table);
    broken.stages.tests.gated = true;
    const relativeTable = 'tools/stage-render/stages.json';
    writeJson(root, relativeTable, broken);
    expectCannotRender(runStage(root, { stagesPath: join(root, relativeTable) }), { name: 'gated', stage, table, fixedLines });
  });
});
