import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { ENGINE_ENV, PROCEDURES_FRAGMENT_REL, readEngineFragment, resolveEngineDir } from '../engine-source.mjs';
import { PLANS_REL } from '../plan-files.mjs';
import { main } from './cli.mjs';
import { FIXED_LINES, RECORD_GATED_STAGES, STAGES_REL, loadStages, stepsOf } from './index.mjs';
import { extractSection } from '../procedures-canon/index.mjs';
import { makeTree, write, writeJson } from '../plan-shape-harness.test.mjs';

const KIT_FROM_HERE = '../..';
const ENGINE_FROM_KIT = '../agent-workflow-engine';
const STAGE_TABLE_FILE = 'stages.json';
const kitRoot = resolve(import.meta.dirname, KIT_FROM_HERE);
const engineRoot = resolve(kitRoot, ENGINE_FROM_KIT);
const stageTablePath = join(import.meta.dirname, STAGE_TABLE_FILE);
const TEXT_ENCODING = 'utf8';
const LINE_END = '\n';
const EMPTY_TEXT = '';
const SCHEMA = 1;
const CANNOT_RENDER_EXIT = 2;
const SLOT_DATE = '2026-11-25';
const SLOT = `${PLANS_REL}/next-session.json`;
const PLAN = `${PLANS_REL}/guide.md`;
const NOTES_PATH = `${PLANS_REL}/notes.md`;
const PLAN_TEXT = '# Guide\n';
const NOTES_TEXT = '## Decisions\nKeep the scope.\n';
const PLAN_SLOT = 'plan';
const SLOT_ENTRIES = { [PLAN_SLOT]: PLAN, 'queue-row': 'GUIDE', decisions: [{ path: NOTES_PATH, heading: 'Decisions' }] };
const TESTS_STAGE = 'tests';
const CODE = 'code';
const EPIC = 'epic';
const DESIGN_CONSULT = 'design-consult';
const PLAN_AUTHORING = 'plan-authoring';
const PLAN_EXECUTION = 'plan-execution';
const DIFF_REVIEW = 'diff-review';
const SPLIT_MODULES = 'split-modules';
const SPLIT_EDITS = 'split-edits';
const PAUSE = 'pause';
const EMPTY_QUEUE = 'empty-queue';
const WAITING_STAGES = [PAUSE, EMPTY_QUEUE];
const GATED_STAGES = [TESTS_STAGE, CODE, DIFF_REVIEW, SPLIT_EDITS];
const ADDRESSES = {
  [EPIC]: [{ activity: EPIC, part: null, from: 1, to: 6 }],
  [DESIGN_CONSULT]: [{ activity: EPIC, part: 'Design consult', from: 1, to: 4 }],
  'spec-and-plan': [{ activity: PLAN_AUTHORING, part: null, from: 1, to: 5 }],
  'waiting-on-approval': [{ activity: PLAN_AUTHORING, part: null, from: 6, to: 6 }],
  [TESTS_STAGE]: [{ activity: PLAN_EXECUTION, part: null, from: 1, to: 4 }],
  [CODE]: [{ activity: PLAN_EXECUTION, part: null, from: 1, to: 4 }],
  [DIFF_REVIEW]: [{ activity: PLAN_EXECUTION, part: null, from: 5, to: 8 }],
  [SPLIT_MODULES]: [{ activity: PLAN_EXECUTION, part: 'Split', from: 1, to: 2 }],
  [SPLIT_EDITS]: [{ activity: PLAN_EXECUTION, part: 'Split', from: 3, to: 4 }],
  [PAUSE]: [],
  [EMPTY_QUEUE]: [],
};
const stageIds = Object.keys(ADDRESSES);
const FIXTURE_TEXTS = { goal: 'Keep the guide current.', doNot: ['Publish.'], output: 'A guide.', done: 'The guide is current.' };
const makeFixture = () => ({
  schema: SCHEMA,
  stages: Object.fromEntries(Object.entries(ADDRESSES).map(([stage, steps]) => [stage, {
    ...structuredClone(FIXTURE_TEXTS), title: `${stage} session`, steps: structuredClone(steps), next: stageIds.slice(),
    slots: GATED_STAGES.includes(stage) ? { [PLAN_SLOT]: PLAN_SLOT } : {},
  }])),
});
const TABLE_KEYS = ['schema', 'stages'];
const STAGE_KEYS = ['doNot', 'done', 'goal', 'next', 'output', 'slots', 'steps', 'title'];
const TEXT_KIND = 'string';
const FREE_WORDED_FIELDS = ['doNot', 'output'];
const TESTS_DONE = "Every test shows the proof the code rules' Tests section sets for its kind.";
const CODE_GOAL = "Write the plan's code by the project's rules, from what each row names, until its tests and run-gates --pre-review pass.";
const CODE_DONE = 'The staged tests and run-gates --pre-review pass, and the self-review leaves no rule break in a first-level file neither fixed nor reasoned.';
const FIELD_CASES = [
  { name: 'tests goal names the one test-making order', stage: TESTS_STAGE, field: 'goal',
    patterns: [/write only the plan's tests/i, /order.*code rules' Tests section/i],
    forbidden: [/existing case.*unchanged.*tightened case|new row of the table.*new case only/i] },
  { name: 'tests doNot forbids code, prototypes and prematurely green new behaviour', stage: TESTS_STAGE, field: 'doNot',
    patterns: [/Write code\./, /Write a prototype\./, /test of new behaviour.*passes before its code exists/i],
    forbidden: [/^Write a test that passes before its code exists\.$/m] },
  { name: 'tests output records staged tests and their kind-specific proof', stage: TESTS_STAGE, field: 'output',
    patterns: [/plan's tests, staged/i, /proof.*kind/i, /session record/i], forbidden: [/each red for its stated reason/i] },
  { name: 'code doNot returns an unasked branch to tests only', stage: CODE, field: 'doNot',
    patterns: [/^Write a branch no test of the plan asks for: its test returns to a tests-only session, with an amendment entry only where its file is in no approved row\.$/m],
    forbidden: [] },
  { name: 'code can return to tests', stage: CODE, field: 'next', patterns: [/^tests$/m], forbidden: [] },
  { name: 'pause waits', stage: PAUSE, field: 'goal', patterns: [/wait/i], forbidden: [] },
  { name: 'empty-queue waits', stage: EMPTY_QUEUE, field: 'goal', patterns: [/wait/i], forbidden: [] },
  { name: 'split-modules names recorded violations and read-only lens findings for each moved file', stage: SPLIT_MODULES, field: 'goal',
    patterns: [/(?:each|per|every) moved file/i, /recorded violations/i, /rule breaks/i, /read-only lens/i], forbidden: [] },
  { name: 'split-edits carries the moved files fixes without changing a contract, case or printed text', stage: SPLIT_EDITS, field: 'goal',
    patterns: [/moved files?/i, /fixes/i, /(?:no|without).*contract.*case.*printed text/i], forbidden: [] },
  { name: 'split-edits refuses new logic, a new case and fixes that change contracts, cases or printed text', stage: SPLIT_EDITS, field: 'doNot',
    patterns: [/new logic/i, /new (?:test )?case/i, /fix.*chang.*contract.*case.*printed text/i], forbidden: [] },
];
const stopRouteCases = [DIFF_REVIEW, SPLIT_EDITS].flatMap((stage) => [
  { name: `${stage} puts the step 5 route of a stop before the general line on what cannot proceed`, stage, field: 'doNot',
    patterns: [/^Take an open finding, or a verdict still missing, to the maintainer: for such a stop the route plan-execution step 5 states stands in place of the "Cannot proceed" line\.$/m], forbidden: [] },
  { name: `${stage} can go to the design consult its stop names`, stage, field: 'next', patterns: [/^design-consult$/m], forbidden: [] },
]);
const PART_HEADING = /^### /m;
const STEP_NUMBER = /^(\d+)\. /;
const UNKNOWN_KEY = 'gated';
const UNKNOWN_SCHEMA = 2;
const refusedChanges = [
  ['title', (table) => { delete table.stages.epic.title; }],
  ['title', (table) => { table.stages.epic.title = ''; }],
  ['title', (table) => { table.stages.epic.title = 'First line\nSecond line'; }],
  ['title', (table) => { table.stages.epic.title = 'Epic session.'; }],
  ['title', (table) => { table.stages.epic.title = 1; }],
  ['title', (table) => { table.stages.epic.title = table.stages.tests.title; }],
  ['schema', (table) => { table.schema = UNKNOWN_SCHEMA; }],
  ['schema', (table) => { delete table.schema; }],
  ['stages', (table) => { table.stages = []; }],
  ['extra', (table) => { table.extra = true; }],
  [EPIC, (table) => { delete table.stages.epic; }],
  ['unknown', (table) => { table.stages.unknown = table.stages.epic; }],
  [UNKNOWN_KEY, (table) => { table.stages.tests[UNKNOWN_KEY] = true; }],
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
const repeatedKeys = [
  ['schema', '"schema":1', '"schema":1,"schema":1'],
  [EPIC, '"epic":', `"epic":${JSON.stringify(makeFixture().stages.epic)},"epic":`],
  ['goal', '"goal":', '"goal":"Repeated.","goal":'],
  ['part', '"part":null', '"part":null,"part":null'],
  ['plan', '"plan":"plan"', '"plan":"plan","plan":"plan"'],
];
const REFUSAL_ADVICE = /upgrade/i;
const ROOT_PREFIX = 'stage-render-refusal';
const ENGINE_PREFIX = 'stage-render-engine';
const ENGINE_IDENTITY_FILES = ['capability.json', 'SKILL.md'];
const realTable = loadStages(readFileSync(stageTablePath, TEXT_ENCODING));
const engineSource = resolveEngineDir({ env: { [ENGINE_ENV]: engineRoot } });
const canonText = readEngineFragment(engineSource.dir, { source: engineSource.source, rel: PROCEDURES_FRAGMENT_REL });
const makeRoot = (context, prefix) => {
  const root = makeTree(prefix);
  context.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
};
const writeSlot = (root, stage) => {
  write(root, PLAN, PLAN_TEXT);
  write(root, NOTES_PATH, NOTES_TEXT);
  const slots = Object.fromEntries(Object.entries(realTable.stages[stage].slots).map(([name, kind]) => [name, SLOT_ENTRIES[kind]]));
  writeJson(root, SLOT, { schema: SCHEMA, stage, date: SLOT_DATE, ...slots });
};
const runStage = (root, { engine = engineRoot, stagesPath = stageTablePath } = {}) => {
  const stdout = [];
  const stderr = [];
  const status = main([SLOT], {
    cwd: root, env: { [ENGINE_ENV]: engine }, stagesPath,
    stdout: (text) => stdout.push(text), stderr: (text) => stderr.push(text),
  });

  return { status, output: [...stdout, ...stderr].join(EMPTY_TEXT) };
};
const expectCannotRender = ({ status, output }, { name, stage }) => {
  assert.equal(status, CANNOT_RENDER_EXIT, output);
  assert.ok(output.includes(name), output);
  assert.match(output, REFUSAL_ADVICE);
  for (const fragment of [...FIXED_LINES, realTable.stages[stage].goal]) assert.ok(!output.includes(fragment), output);
};
const makeEngine = (context, canon) => {
  const engine = makeRoot(context, ENGINE_PREFIX);
  for (const file of ENGINE_IDENTITY_FILES) copyFileSync(join(engineRoot, file), join(engine, file));
  if (canon === undefined) mkdirSync(join(engine, PROCEDURES_FRAGMENT_REL), { recursive: true });
  else write(engine, PROCEDURES_FRAGMENT_REL, canon);
  return engine;
};
const engineDefects = [
  { stage: EPIC, canon: canonText.replace(/^## epic$/m, '## other'), name: EPIC },
  { stage: DESIGN_CONSULT, canon: canonText.replace(/^### Design consult$/m, '### Other'), name: 'Design consult' },
  { stage: EPIC, canon: canonText.replace(/^6\. \*\*Land\*\*/m, '9. **Land**'), name: '6' },
  { stage: EPIC, canon: undefined, name: PROCEDURES_FRAGMENT_REL },
];

describe('spec:stage-render/S5 strict stage table and live engine addresses', () => {
  it('loads only the eleven stage ids, exact keys and addresses and pins the four gated stages', () => {
    assert.equal(resolve(kitRoot, STAGES_REL), realpathSync(stageTablePath));
    assert.deepEqual(Object.keys(realTable).sort(), TABLE_KEYS);
    assert.equal(realTable.schema, SCHEMA);
    assert.deepEqual(Object.keys(realTable.stages).sort(), stageIds.slice().sort());
    assert.deepEqual([...RECORD_GATED_STAGES].sort(), GATED_STAGES.slice().sort());
    for (const [stage, entry] of Object.entries(realTable.stages)) {
      assert.deepEqual(Object.keys(entry).sort(), STAGE_KEYS);
      assert.equal(typeof entry.title, TEXT_KIND);
      assert.deepEqual(entry.steps, ADDRESSES[stage], stage);
      if (GATED_STAGES.includes(stage)) assert.ok(Object.values(entry.slots).includes(PLAN_SLOT), stage);
      assert.ok(entry.next.every((next) => stageIds.includes(next)), stage);
    }
    for (const stage of WAITING_STAGES) assert.deepEqual(realTable.stages[stage].next.slice().sort(), stageIds.slice().sort());
    for (const key of FREE_WORDED_FIELDS) assert.notDeepEqual(realTable.stages.tests[key], realTable.stages.code[key], key);
  });

  it("the tests done is one pointer to the Tests section's proof, never a proof restated beside it", () => {
    assert.equal(realTable.stages.tests.done, TESTS_DONE);
  });

  for (const { name, stage, field, patterns, forbidden } of [...FIELD_CASES, ...stopRouteCases]) {
    it(name, () => {
      const entry = realTable.stages[stage][field];
      const wording = Array.isArray(entry) ? entry.join(LINE_END) : entry;
      for (const pattern of patterns) assert.match(wording, pattern);
      for (const pattern of forbidden) assert.doesNotMatch(wording, pattern);
    });
  }

  for (const stage of stageIds.filter((stageName) => !WAITING_STAGES.includes(stageName))) {
    it(`resolves ${stage} against the sibling engine override`, () => {
      for (const step of realTable.stages[stage].steps) {
        const items = stepsOf(canonText, step);
        const [section, ...parts] = extractSection(canonText, step.activity).split(PART_HEADING);
        const part = step.part === null ? section : parts.find((text) => text.startsWith(`${step.part}${LINE_END}`));
        assert.ok(part, `${step.activity}: ${step.part}`);
        assert.deepEqual(items.map((item) => Number(STEP_NUMBER.exec(item)?.[1])),
          Array.from(Array(step.to - step.from + 1).keys(), (index) => step.from + index));
        for (const item of items) assert.ok(part.includes(item), item);
      }
    });
  }

  it('refuses unknown, missing, repeated and mistyped keys throughout the strict table', () => {
    const valid = makeFixture();
    assert.deepEqual(loadStages(JSON.stringify(valid)), valid);
    for (const [name, mutate] of refusedChanges) {
      const table = makeFixture();
      mutate(table);
      assert.throws(() => loadStages(JSON.stringify(table)), new RegExp(name), JSON.stringify(table));
    }
    for (const [name, single, repeated] of repeatedKeys) {
      assert.throws(() => loadStages(JSON.stringify(valid).replace(single, repeated)), new RegExp(name));
    }
  });

  it('names the absent engine section, part and step and an unreadable engine at exit 2 without a template', (context) => {
    const root = makeRoot(context, ROOT_PREFIX);
    for (const { stage, canon, name } of engineDefects) {
      writeSlot(root, stage);
      expectCannotRender(runStage(root, { engine: makeEngine(context, canon) }), { name, stage });
    }
  });

  it('refuses a defect in an unselected stage before printing any template at exit 2', (context) => {
    const root = makeRoot(context, ROOT_PREFIX);
    writeSlot(root, PAUSE);
    const broken = structuredClone(realTable);
    broken.stages.tests[UNKNOWN_KEY] = true;
    writeJson(root, STAGES_REL, broken);
    expectCannotRender(runStage(root, { stagesPath: join(root, STAGES_REL) }), { name: UNKNOWN_KEY, stage: PAUSE });
  });
});

it('spec:stage-render/S17 the code goal and done name the project rules, the rows and the self-review, never the tests and gates alone', () => {
  const { goal, done } = realTable.stages.code;
  assert.deepEqual({ goal, done }, { goal: CODE_GOAL, done: CODE_DONE });
});
