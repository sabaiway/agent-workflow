import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { ENGINE_ENV, PROCEDURES_FRAGMENT_REL, readEngineFragment, resolveEngineDir } from '../engine-source.mjs';
import { PLANS_REL } from '../plan-files.mjs';
import { main } from './cli.mjs';
import { FIXED_LINES, RECORD_GATED_STAGES, STAGES_REL, loadStages, stepsOf } from './index.mjs';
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
const realTable = loadStages(fs.readFileSync(stageTable, 'utf8'));
const engineSource = resolveEngineDir({ env: { [ENGINE_ENV]: engineRoot } });
const canonText = readEngineFragment(engineSource.dir, { source: engineSource.source, rel: PROCEDURES_FRAGMENT_REL });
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
  it('loads only the eleven stage ids, exact keys and addresses and pins the four gated stages', () => {
    assert.equal(resolve(kitRoot, STAGES_REL), fs.realpathSync(stageTable));
    assert.deepEqual(Object.keys(realTable).sort(), ['schema', 'stages']);
    assert.equal(realTable.schema, 1);
    assert.deepEqual(Object.keys(realTable.stages).sort(), stageIds.slice().sort());
    assert.deepEqual([...RECORD_GATED_STAGES].sort(), GATED.slice().sort());
    for (const [stage, entry] of Object.entries(realTable.stages)) {
      assert.deepEqual(Object.keys(entry).sort(), ['doNot', 'done', 'goal', 'next', 'output', 'slots', 'steps', 'title']);
      assert.equal(typeof entry.title, 'string');
      assert.deepEqual(entry.steps, ADDRESSES[stage], stage);
      if (GATED.includes(stage)) assert.ok(Object.values(entry.slots).includes('plan'), stage);
      assert.ok(entry.next.every((next) => stageIds.includes(next)), stage);
    }
    for (const stage of ['pause', 'empty-queue']) assert.deepEqual(realTable.stages[stage].next.slice().sort(), stageIds.slice().sort());
    for (const key of ['goal', 'doNot', 'output', 'done']) assert.notDeepEqual(realTable.stages.tests[key], realTable.stages.code[key], key);
  });

  for (const { name, stage, field, patterns, forbidden } of [
    { name: 'tests goal names the one test-making order', stage: 'tests', field: 'goal',
      patterns: [/write only the plan's tests/i, /order.*code rules' Tests section/i],
      forbidden: [/existing case.*unchanged.*tightened case|new row of the table.*new case only/i] },
    { name: 'tests doNot forbids code, prototypes and prematurely green new behaviour', stage: 'tests', field: 'doNot',
      patterns: [/Write code\./, /Write a prototype\./, /test of new behaviour.*passes before its code exists/i],
      forbidden: [/^Write a test that passes before its code exists\.$/m] },
    { name: 'tests output records staged tests and their kind-specific proof', stage: 'tests', field: 'output',
      patterns: [/plan's tests, staged/i, /proof.*kind/i, /session record/i], forbidden: [/each red for its stated reason/i] },
    { name: 'tests done distinguishes each kind of proof', stage: 'tests', field: 'done',
      patterns: [/new behaviour.*fails.*scenario.*reason.*absence.*name.*plan adds/i, /characterization pin.*rewrite.*checked contract.*pass/i,
        /unintended change/i, /replaced case.*break.*still caught/i, /marker-only.*passing.*existing case.*assertion.*break/i],
      forbidden: [/^Every new test fails/i] },
    { name: 'code doNot returns an unasked branch to tests only', stage: 'code', field: 'doNot',
      patterns: [/^Write a branch no test of the plan asks for: its test returns to a tests-only session, with an amendment entry only where its file is in no approved row\.$/m],
      forbidden: [] },
    { name: 'code can return to tests', stage: 'code', field: 'next', patterns: [/^tests$/m], forbidden: [] },
    { name: 'pause waits', stage: 'pause', field: 'goal', patterns: [/wait/i], forbidden: [] },
    { name: 'empty-queue waits', stage: 'empty-queue', field: 'goal', patterns: [/wait/i], forbidden: [] },
    { name: 'split-modules names recorded violations and read-only lens findings for each moved file', stage: 'split-modules', field: 'goal',
      patterns: [/(?:each|per|every) moved file/i, /recorded violations/i, /rule breaks/i, /read-only lens/i], forbidden: [] },
    { name: 'split-edits carries the moved files fixes without changing a contract, case or printed text', stage: 'split-edits', field: 'goal',
      patterns: [/moved files?/i, /fixes/i, /(?:no|without).*contract.*case.*printed text/i], forbidden: [] },
    { name: 'split-edits refuses new logic, a new case and fixes that change contracts, cases or printed text', stage: 'split-edits', field: 'doNot',
      patterns: [/new logic/i, /new (?:test )?case/i, /fix.*chang.*contract.*case.*printed text/i], forbidden: [] },
  ]) {
    it(name, () => {
      const entry = realTable.stages[stage][field];
      const wording = Array.isArray(entry) ? entry.join('\n') : entry;
      for (const pattern of patterns) assert.match(wording, pattern);
      for (const pattern of forbidden) assert.doesNotMatch(wording, pattern);
    });
  }

  for (const stage of stageIds) {
    it(`resolves ${stage} against the sibling engine override`, () => {
      for (const step of realTable.stages[stage].steps) {
        const items = stepsOf(canonText, step);
        const [section, ...parts] = extractSection(canonText, step.activity).split(/^### /m);
        const part = step.part === null ? section : parts.find((text) => text.startsWith(step.part + '\n'));
        assert.ok(part, `${step.activity}: ${step.part}`);
        assert.deepEqual(items.map((item) => Number(/^(\d+)\. /.exec(item)?.[1])),
          Array.from(Array(step.to - step.from + 1).keys(), (index) => step.from + index));
        for (const item of items) assert.ok(part.includes(item), item);
      }
    });
  }

  it('refuses unknown, missing, repeated and mistyped keys throughout the strict table', () => {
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

  it('names the absent engine section, part and step and an unreadable engine at exit 2 without a template', (context) => {
    const root = makeRoot(context, 'stage-render-refusal');
    for (const [stage, malformed, name] of [
      ['epic', canonText.replace(/^## epic$/m, '## other'), 'epic'],
      ['design-consult', canonText.replace(/^### Design consult$/m, '### Other'), 'Design consult'],
      ['epic', canonText.replace(/^6\. \*\*Land\*\*/m, '9. **Land**'), '6'],
      ['epic', undefined, PROCEDURES_FRAGMENT_REL],
    ]) {
      const engine = makeEngine(context, malformed);
      writeSlot(root, { stage, table: realTable });
      expectCannotRender(runStage(root, { engine }), { name, stage, table: realTable, fixedLines: FIXED_LINES });
    }
  });

  it('refuses a defect in an unselected stage before printing any template at exit 2', (context) => {
    const root = makeRoot(context, 'stage-render-table-refusal');
    const stage = 'pause';
    writeSlot(root, { stage, table: realTable });
    const broken = structuredClone(realTable);
    broken.stages.tests.gated = true;
    writeJson(root, STAGES_REL, broken);
    expectCannotRender(runStage(root, { stagesPath: join(root, STAGES_REL) }), { name: 'gated', stage, table: realTable, fixedLines: FIXED_LINES });
  });
});
