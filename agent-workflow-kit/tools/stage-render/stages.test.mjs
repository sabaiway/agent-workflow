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
const SLOT_FILE_PATH = `${PLANS_REL}/next-session.json`;
const PLAN_PATH = `${PLANS_REL}/guide.md`;
const NOTES_PATH = `${PLANS_REL}/notes.md`;
const PLAN_TEXT = '# Guide\n';
const NOTES_HEADING = 'Decisions';
const NOTES_TEXT = `## ${NOTES_HEADING}\nKeep the scope.\n`;
const PLAN_SLOT = 'plan';
const SLOT_ENTRIES = { [PLAN_SLOT]: PLAN_PATH, 'queue-row': 'GUIDE', decisions: [{ path: NOTES_PATH, heading: NOTES_HEADING }] };
const TESTS_STAGE = 'tests';
const CODE = 'code';
const EPIC = 'epic';
const DESIGN_CONSULT = 'design-consult';
const SPEC_AND_PLAN = 'spec-and-plan';
const WAITING_ON_APPROVAL = 'waiting-on-approval';
const PLAN_AUTHORING = 'plan-authoring';
const PLAN_EXECUTION = 'plan-execution';
const DIFF_REVIEW = 'diff-review';
const SPLIT_MODULES = 'split-modules';
const SPLIT_EDITS = 'split-edits';
const PAUSE = 'pause';
const EMPTY_QUEUE = 'empty-queue';
const WAITING_STAGES = [PAUSE, EMPTY_QUEUE];
const GATED_STAGES = [TESTS_STAGE, CODE, DIFF_REVIEW, SPLIT_EDITS];
const DESIGN_CONSULT_PART = 'Design consult';
const SPLIT_PART = 'Split';
const ADDRESSES = {
  [EPIC]: [{ activity: EPIC, part: null, from: 1, to: 6 }],
  [DESIGN_CONSULT]: [{ activity: EPIC, part: DESIGN_CONSULT_PART, from: 1, to: 4 }],
  [SPEC_AND_PLAN]: [{ activity: PLAN_AUTHORING, part: null, from: 1, to: 5 }],
  [WAITING_ON_APPROVAL]: [{ activity: PLAN_AUTHORING, part: null, from: 6, to: 6 }],
  [TESTS_STAGE]: [{ activity: PLAN_EXECUTION, part: null, from: 1, to: 4 }],
  [CODE]: [{ activity: PLAN_EXECUTION, part: null, from: 1, to: 4 }],
  [DIFF_REVIEW]: [{ activity: PLAN_EXECUTION, part: null, from: 5, to: 8 }],
  [SPLIT_MODULES]: [{ activity: PLAN_EXECUTION, part: SPLIT_PART, from: 1, to: 2 }],
  [SPLIT_EDITS]: [{ activity: PLAN_EXECUTION, part: SPLIT_PART, from: 3, to: 4 }],
  [PAUSE]: [],
  [EMPTY_QUEUE]: [],
};
const stageIds = Object.keys(ADDRESSES);
const FIXTURE_PROHIBITION = 'Publish.';
const FIXTURE_TEXTS = { goal: 'Keep the guide current.', doNot: [FIXTURE_PROHIBITION], output: 'A guide.', done: 'The guide is current.' };
const validFixture = {
  schema: SCHEMA,
  stages: Object.fromEntries(Object.entries(ADDRESSES).map(([stage, steps]) => [stage, {
    ...structuredClone(FIXTURE_TEXTS), title: `${stage} session`, steps: structuredClone(steps), next: stageIds.slice(),
    slots: GATED_STAGES.includes(stage) ? { [PLAN_SLOT]: PLAN_SLOT } : {},
  }])),
};
const SCHEMA_KEY = 'schema';
const STAGES_KEY = 'stages';
const TITLE_FIELD = 'title';
const GOAL_FIELD = 'goal';
const DO_NOT_FIELD = 'doNot';
const OUTPUT_FIELD = 'output';
const DONE_FIELD = 'done';
const NEXT_FIELD = 'next';
const SLOTS_FIELD = 'slots';
const STEPS_FIELD = 'steps';
const PART_KEY = 'part';
const TABLE_KEYS = [SCHEMA_KEY, STAGES_KEY];
const STAGE_KEYS = [DO_NOT_FIELD, DONE_FIELD, GOAL_FIELD, NEXT_FIELD, OUTPUT_FIELD, SLOTS_FIELD, STEPS_FIELD, TITLE_FIELD];
const TEXT_KIND = 'string';
const FREE_WORDED_FIELDS = [DO_NOT_FIELD, OUTPUT_FIELD];
const FIELD_CASES = [
  { name: 'tests goal names the one test-making order', stage: TESTS_STAGE, field: GOAL_FIELD,
    patterns: [/write only the plan's tests/i, /order.*code rules' Tests section/i],
    forbidden: [/existing case.*unchanged.*tightened case|new row of the table.*new case only/i] },
  { name: 'tests doNot forbids code, prototypes and prematurely green new behaviour', stage: TESTS_STAGE, field: DO_NOT_FIELD,
    patterns: [/Write code\./, /Write a prototype\./, /test of new behaviour.*passes before its code exists/i],
    forbidden: [/^Write a test that passes before its code exists\.$/m] },
  { name: 'tests output records staged tests and their kind-specific proof', stage: TESTS_STAGE, field: OUTPUT_FIELD,
    patterns: [/plan's tests, staged/i, /proof.*kind/i, /session record/i], forbidden: [/each red for its stated reason/i] },
  { name: 'code doNot returns an unasked branch to tests only', stage: CODE, field: DO_NOT_FIELD,
    patterns: [/^Write a branch no test of the plan asks for: its test returns to a tests-only session, with an amendment entry only where its file is in no approved row\.$/m],
    forbidden: [] },
  { name: 'pause waits', stage: PAUSE, field: GOAL_FIELD, patterns: [/wait/i], forbidden: [] },
  { name: 'empty-queue waits', stage: EMPTY_QUEUE, field: GOAL_FIELD, patterns: [/wait/i], forbidden: [] },
  { name: 'split-modules names recorded violations and read-only lens findings for each moved file', stage: SPLIT_MODULES, field: GOAL_FIELD,
    patterns: [/(?:each|per|every) moved file/i, /recorded violations/i, /rule breaks/i, /read-only lens/i], forbidden: [] },
  { name: 'split-edits carries the moved files fixes without changing a contract, case or printed text', stage: SPLIT_EDITS, field: GOAL_FIELD,
    patterns: [/moved files?/i, /fixes/i, /(?:no|without).*contract.*case.*printed text/i], forbidden: [] },
  { name: 'split-edits refuses new logic, a new case and fixes that change contracts, cases or printed text', stage: SPLIT_EDITS, field: DO_NOT_FIELD,
    patterns: [/new logic/i, /new (?:test )?case/i, /fix.*chang.*contract.*case.*printed text/i], forbidden: [] },
];
const stopRouteCases = [DIFF_REVIEW, SPLIT_EDITS].map((stage) => (
  { name: `${stage} puts the step 5 route of a stop before the general line on what cannot proceed`, stage, field: DO_NOT_FIELD,
    patterns: [/^Take an open finding, or a verdict still missing, to the maintainer: for such a stop the route plan-execution step 5 states stands in place of the "Cannot proceed" line\.$/m], forbidden: [] }
));
const EXACT_TEXT_CASES = [
  { name: "S5: the tests done is one pointer to the Tests section's proof, never a proof restated beside it", stage: TESTS_STAGE, field: DONE_FIELD,
    text: "Every test shows the proof the code rules' Tests section sets for its kind." },
  { name: 'S17: the code goal names the project rules and the rows, never the tests and gates alone', stage: CODE, field: GOAL_FIELD,
    text: "Write the plan's code by the project's rules, from what each row names, until its tests and run-gates --pre-review pass." },
  { name: 'S17: the code done names the self-review, never the tests and gates alone', stage: CODE, field: DONE_FIELD,
    text: 'The staged tests and run-gates --pre-review pass, and the self-review leaves no rule break in a first-level file neither fixed nor reasoned.' },
  { name: 'S18: the epic done closes the review as its own steps state, never with the lens read carried to the maintainer', stage: EPIC, field: DONE_FIELD,
    text: "The epic shape check accepts the file and the review has closed as the epic's steps 4 and 5 state." },
  { name: 'S18: the spec-and-plan done ends the review as step 5 states, never with open findings left with the maintainer', stage: SPEC_AND_PLAN, field: DONE_FIELD,
    text: 'The spec gate and the plan-shape gate accept, and the review has ended as plan-authoring step 5 states.' },
  { name: 'S18: the design-consult goal holds for any work that waits on the question, never only for a plan not yet written', stage: DESIGN_CONSULT, field: GOAL_FIELD,
    text: 'Settle one design question with the council and Fable before the work that waits on it goes on.' },
  { name: 'S18: the design-consult output holds for any work that waits on the question, never only for an epic', stage: DESIGN_CONSULT, field: OUTPUT_FIELD,
    text: 'The design record the waiting work reads, each answer saved under the plans directory.' },
];
const MAINTAINER_OR_USER = /\b(?:maintainers?|users?)\b/iu;
const NO_TEXTS_BY_FIELD = { title: [], goal: [], doNot: [], output: [], done: [] };
const OPEN_FINDING_CASES = [
  { stage: SPEC_AND_PLAN,
    entry: 'Take an open finding of the review to the maintainer: for it the route plan-authoring step 5 states stands in place of the "Cannot proceed" line.' },
  { stage: EPIC,
    entry: 'Take an open finding of the review to the maintainer: for it the route the epic\'s step 5 states stands in place of the "Cannot proceed" line.' },
];
const SPEC_AND_PLAN_NEXT = [SPEC_AND_PLAN, WAITING_ON_APPROVAL, DESIGN_CONSULT, EPIC, PAUSE];
const NEXT_CASES = [
  { name: 'S5: code can return to tests, never a next without it', stage: CODE, target: TESTS_STAGE },
  { name: 'S5: diff-review can go to the design consult its stop names, never a next without it', stage: DIFF_REVIEW, target: DESIGN_CONSULT },
  { name: 'S5: split-edits can go to the design consult its stop names, never a next without it', stage: SPLIT_EDITS, target: DESIGN_CONSULT },
  { name: 'S18: epic keeps the design consult its stop leads to, never a next without it', stage: EPIC, target: DESIGN_CONSULT },
];
const PART_HEADING = /^### /m;
const STEP_NUMBER = /^(\d+)\. /;
const UNKNOWN_KEY = 'gated';
const EXTRA_KEY = 'extra';
const STRANGE_STAGE = 'strange-stage';
const UNKNOWN_SCHEMA = 2;
const EPIC_ENTRY = `${STAGES_KEY}.${EPIC}`;
const EPIC_TITLE = `${EPIC_ENTRY}.${TITLE_FIELD}`;
const EPIC_ADDRESS = `${EPIC_ENTRY}.${STEPS_FIELD}[0]`;
const refusedChanges = [
  { name: 'a stage with no title', refusal: `missing key "${TITLE_FIELD}"`, mutate: (table) => { delete table.stages.epic.title; } },
  { name: 'an empty title', refusal: EPIC_TITLE, mutate: (table) => { table.stages.epic.title = ''; } },
  { name: 'a title of two lines', refusal: EPIC_TITLE, mutate: (table) => { table.stages.epic.title = 'First line\nSecond line'; } },
  { name: 'a title with a final full stop', refusal: EPIC_TITLE, mutate: (table) => { table.stages.epic.title = 'Epic session.'; } },
  { name: 'a title that is a number', refusal: EPIC_TITLE, mutate: (table) => { table.stages.epic.title = 1; } },
  { name: 'two stages of one title', refusal: 'titles must be distinct', mutate: (table) => { table.stages.epic.title = table.stages.tests.title; } },
  { name: 'a table of another schema', refusal: `${SCHEMA_KEY} ${UNKNOWN_SCHEMA}`, mutate: (table) => { table.schema = UNKNOWN_SCHEMA; } },
  { name: 'a table with no schema', refusal: `missing key "${SCHEMA_KEY}"`, mutate: (table) => { delete table.schema; } },
  { name: 'stages held as a list', refusal: `${STAGES_KEY} is not an object`, mutate: (table) => { table.stages = []; } },
  { name: 'a table with a key beside its two', refusal: `unknown key "${EXTRA_KEY}"`, mutate: (table) => { table[EXTRA_KEY] = true; } },
  { name: 'a table without the epic stage', refusal: `missing key "${EPIC}"`, mutate: (table) => { delete table.stages.epic; } },
  { name: 'a table with a twelfth stage', refusal: `unknown key "${STRANGE_STAGE}"`, mutate: (table) => { table.stages[STRANGE_STAGE] = table.stages.epic; } },
  { name: 'a stage that says itself it is gated', refusal: `unknown key "${UNKNOWN_KEY}"`, mutate: (table) => { table.stages.tests[UNKNOWN_KEY] = true; } },
  { name: 'a tests stage whose slots name no plan', refusal: `stage ${TESTS_STAGE} names no ${PLAN_SLOT} slot`, mutate: (table) => { table.stages.tests.slots = {}; } },
  { name: 'a code stage whose slots name no plan', refusal: `stage ${CODE} names no ${PLAN_SLOT} slot`, mutate: (table) => { delete table.stages.code.slots.plan; } },
  { name: 'a stage with no goal', refusal: `missing key "${GOAL_FIELD}"`, mutate: (table) => { delete table.stages.epic.goal; } },
  { name: 'a goal held as a list', refusal: `${EPIC_ENTRY}.${GOAL_FIELD}`, mutate: (table) => { table.stages.epic.goal = ['Goal']; } },
  { name: 'a doNot held as one text', refusal: `${EPIC_ENTRY}.${DO_NOT_FIELD}`, mutate: (table) => { table.stages.epic.doNot = FIXTURE_PROHIBITION; } },
  { name: 'an output of null', refusal: `${EPIC_ENTRY}.${OUTPUT_FIELD}`, mutate: (table) => { table.stages.epic.output = null; } },
  { name: 'a done of false', refusal: `${EPIC_ENTRY}.${DONE_FIELD}`, mutate: (table) => { table.stages.epic.done = false; } },
  { name: 'a next held as one text', refusal: `${EPIC_ENTRY}.${NEXT_FIELD}`, mutate: (table) => { table.stages.epic.next = PAUSE; } },
  { name: 'a next that names no stage', refusal: `${EPIC_ENTRY}.${NEXT_FIELD} names "${STRANGE_STAGE}"`, mutate: (table) => { table.stages.epic.next = [STRANGE_STAGE]; } },
  { name: 'slots held as a list', refusal: `${EPIC_ENTRY}.${SLOTS_FIELD}`, mutate: (table) => { table.stages.epic.slots = []; } },
  { name: 'a slot of an unknown kind', refusal: 'slot "file"', mutate: (table) => { table.stages.epic.slots = { file: 'free-text' }; } },
  { name: 'steps held as an object', refusal: `${EPIC_ENTRY}.${STEPS_FIELD}`, mutate: (table) => { table.stages.epic.steps = {}; } },
  { name: 'an address with no activity', refusal: 'missing key "activity"', mutate: (table) => { delete table.stages.epic.steps[0].activity; } },
  { name: 'an address whose part is a number', refusal: `${EPIC_ADDRESS}.${PART_KEY}`, mutate: (table) => { table.stages.epic.steps[0].part = 1; } },
  { name: 'an address whose from is a text', refusal: `${EPIC_ADDRESS}.from`, mutate: (table) => { table.stages.epic.steps[0].from = '1'; } },
  { name: 'an address whose to is zero', refusal: `${EPIC_ADDRESS}.to`, mutate: (table) => { table.stages.epic.steps[0].to = 0; } },
  { name: 'an address with a key beside its four', refusal: `unknown key "${EXTRA_KEY}"`, mutate: (table) => { table.stages.epic.steps[0][EXTRA_KEY] = true; } },
];
const repeatedKeys = [
  { name: 'a table that repeats its schema', key: SCHEMA_KEY, earlierValue: SCHEMA },
  { name: 'a table that repeats a stage', key: EPIC, earlierValue: validFixture.stages.epic },
  { name: 'a stage that repeats its goal', key: GOAL_FIELD, earlierValue: 'Repeated.' },
  { name: 'an address that repeats its part', key: PART_KEY, earlierValue: null },
  { name: 'a stage that repeats its plan slot', key: PLAN_SLOT, earlierValue: PLAN_SLOT },
];
const REFUSAL_ADVICE = /upgrade/i;
const ROOT_PREFIX = 'stage-render-refusal';
const ENGINE_PREFIX = 'stage-render-engine';
const ENGINE_IDENTITY_FILES = ['capability.json', 'SKILL.md'];
const realTable = loadStages(readFileSync(stageTablePath, TEXT_ENCODING));
const engineSource = resolveEngineDir({ env: { [ENGINE_ENV]: engineRoot } });
const canonText = readEngineFragment(engineSource.dir, { source: engineSource.source, rel: PROCEDURES_FRAGMENT_REL });
const selectTextsNamingMaintainerOrUser = (stage) => Object.fromEntries(Object.keys(NO_TEXTS_BY_FIELD).map((field) => [
  field, [realTable.stages[stage][field]].flat().filter((text) => MAINTAINER_OR_USER.test(text)),
]));
const makeRoot = (context, prefix) => {
  const root = makeTree(prefix);
  context.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
};
const writeSlot = (root, stage) => {
  write(root, PLAN_PATH, PLAN_TEXT);
  write(root, NOTES_PATH, NOTES_TEXT);
  const slots = Object.fromEntries(Object.entries(realTable.stages[stage].slots).map(([name, kind]) => [name, SLOT_ENTRIES[kind]]));
  writeJson(root, SLOT_FILE_PATH, { schema: SCHEMA, stage, date: SLOT_DATE, ...slots });
};
const runStage = (root, { engine = engineRoot, stagesPath = stageTablePath } = {}) => {
  const stdout = [];
  const stderr = [];
  const status = main([SLOT_FILE_PATH], {
    cwd: root, env: { [ENGINE_ENV]: engine }, stagesPath,
    stdout: (text) => stdout.push(text), stderr: (text) => stderr.push(text),
  });

  return { status, stdout, refusalText: stderr.join(EMPTY_TEXT) };
};
const expectCannotRender = ({ status, stdout, refusalText }, { refusal, stage }) => {
  assert.equal(status, CANNOT_RENDER_EXIT, refusalText);
  assert.deepEqual(stdout, []);
  assert.ok(refusalText.includes(refusal), refusalText);
  assert.match(refusalText, REFUSAL_ADVICE);
  for (const fragment of [...FIXED_LINES, realTable.stages[stage].goal]) assert.ok(!refusalText.includes(fragment), refusalText);
};
const makeEngine = (context, canon) => {
  const engine = makeRoot(context, ENGINE_PREFIX);
  for (const file of ENGINE_IDENTITY_FILES) copyFileSync(join(engineRoot, file), join(engine, file));
  if (canon === undefined) mkdirSync(join(engine, PROCEDURES_FRAGMENT_REL), { recursive: true });
  else write(engine, PROCEDURES_FRAGMENT_REL, canon);
  return engine;
};
const engineDefects = [
  { name: 'an engine without the stage section', stage: EPIC, canon: canonText.replace(/^## epic$/m, '## other'), refusal: `no "## ${EPIC}" section` },
  { name: 'an engine without the stage part', stage: DESIGN_CONSULT, canon: canonText.replace(`### ${DESIGN_CONSULT_PART}${LINE_END}`, `### Other${LINE_END}`),
    refusal: `no "### ${DESIGN_CONSULT_PART}" part` },
  { name: 'an engine without a step of the range', stage: EPIC, canon: canonText.replace(/^6\. \*\*Land\*\*/m, '9. **Land**'), refusal: `no step 6 in "## ${EPIC}"` },
  { name: 'an engine whose canon is no file', stage: EPIC, canon: undefined, refusal: `missing (${PROCEDURES_FRAGMENT_REL})` },
];
const expectLoadRefusal = (text, refusal) => {
  assert.throws(() => loadStages(text), (error) => {
    assert.ok(error.message.includes(refusal), error.message);
    return true;
  }, text);
};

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

  it('loads a table of exactly the strict shape, never a refusal of a valid one', () => {
    assert.deepEqual(loadStages(JSON.stringify(validFixture)), validFixture);
  });

  for (const { name, refusal, mutate } of refusedChanges) {
    it(`refuses ${name}`, () => {
      const table = structuredClone(validFixture);
      mutate(table);
      expectLoadRefusal(JSON.stringify(table), refusal);
    });
  }

  for (const { name, key, earlierValue } of repeatedKeys) {
    it(`refuses ${name}`, () => {
      const member = `"${key}":`;
      const text = JSON.stringify(validFixture).replace(member, `${member}${JSON.stringify(earlierValue)},${member}`);
      expectLoadRefusal(text, `duplicate JSON key "${key}"`);
    });
  }

  for (const { name, stage, canon, refusal } of engineDefects) {
    it(`names what is absent in ${name} at exit 2 without a template`, (context) => {
      const root = makeRoot(context, ROOT_PREFIX);
      writeSlot(root, stage);
      expectCannotRender(runStage(root, { engine: makeEngine(context, canon) }), { refusal, stage });
    });
  }

  it('refuses a defect in an unselected stage before printing any template at exit 2', (context) => {
    const root = makeRoot(context, ROOT_PREFIX);
    writeSlot(root, PAUSE);
    const broken = structuredClone(realTable);
    broken.stages.tests[UNKNOWN_KEY] = true;
    writeJson(root, STAGES_REL, broken);
    expectCannotRender(runStage(root, { stagesPath: join(root, STAGES_REL) }), { refusal: `unknown key "${UNKNOWN_KEY}"`, stage: PAUSE });
  });
});

describe('spec:stage-render/S17 the stage texts the contract states word for word, those of S5 and S18 among them', () => {
  for (const { name, stage, field, text } of EXACT_TEXT_CASES) {
    it(name, () => {
      assert.equal(realTable.stages[stage][field], text);
    });
  }
});

describe('spec:stage-render/S18 the epic and the spec-and-plan stages take no open finding of their review to the maintainer', () => {
  for (const { stage, entry } of OPEN_FINDING_CASES) {
    it(`${stage} names the maintainer or the user only in the doNot entry on an open finding, never without it and in no other text`, () => {
      assert.deepEqual(selectTextsNamingMaintainerOrUser(stage), { ...NO_TEXTS_BY_FIELD, doNot: [entry] });
    });
  }

  it('spec-and-plan can go to the design consult and the epic its stop leads to, never only to the stages of its own story', () => {
    assert.deepEqual(realTable.stages[SPEC_AND_PLAN].next.slice().sort(), SPEC_AND_PLAN_NEXT.slice().sort());
  });
});

describe('the stage a next must hold', () => {
  for (const { name, stage, target } of NEXT_CASES) {
    it(name, () => {
      assert.ok(realTable.stages[stage].next.includes(target));
    });
  }
});
