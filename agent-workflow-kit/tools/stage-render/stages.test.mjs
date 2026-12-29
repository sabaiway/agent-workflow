import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { makeTemporaryDirectory } from '../../../scripts/testing/repository-builders/index.mjs';
import { ENGINE_ENV, PROCEDURES_FRAGMENT_REL, readEngineFragment, resolveEngineDir } from '../engine-source.mjs';
import { PLANS_REL } from '../plan-files.mjs';
import { main } from './cli.mjs';
import {
  CODE_STAGE, composeSlots, DESIGN_CONSULT_STAGE, DIFF_REVIEW_STAGE, EMPTY_QUEUE_STAGE, engineRoot, EPIC_STAGE, GATED_STAGES, kitRoot, NOTES_DOCUMENT, NOTES_TEXT,
  PAUSE_STAGE, PLAN, PLAN_TEXT, readSteps, SPEC_AND_PLAN_STAGE, SPLIT_EDITS_STAGE, SPLIT_MODULES_STAGE, TESTS_STAGE, WAITING_ON_APPROVAL_STAGE,
} from './harness.test.mjs';
import { FIXED_LINES, RECORD_GATED_STAGES, SLOT_FILE_NAME, STAGES_REL, loadStages, stepsOf } from './index.mjs';
import { writeFixtureJson, writeFixtureText } from '../../references/scripts/test-support/index.mjs';

const STAGE_TABLE_FILE = 'stages.json';
const stageTablePath = join(import.meta.dirname, STAGE_TABLE_FILE);
const SCHEMA = 1;
const CANNOT_RENDER_EXIT = 2;
const SLOT_FILE_PATH = `${PLANS_REL}/${SLOT_FILE_NAME}`;
const PLAN_SLOT = 'plan';
const EPIC = 'epic';
const PLAN_AUTHORING = 'plan-authoring';
const PLAN_EXECUTION = 'plan-execution';
const WAITING_STAGES = [PAUSE_STAGE, EMPTY_QUEUE_STAGE];
const DESIGN_CONSULT_PART = 'Design consult';
const SPLIT_PART = 'Split';
const ADDRESSES = {
  [EPIC_STAGE]: [{ activity: EPIC, part: null, from: 1, to: 6 }],
  [DESIGN_CONSULT_STAGE]: [{ activity: EPIC, part: DESIGN_CONSULT_PART, from: 1, to: 4 }],
  [SPEC_AND_PLAN_STAGE]: [{ activity: PLAN_AUTHORING, part: null, from: 1, to: 5 }],
  [WAITING_ON_APPROVAL_STAGE]: [{ activity: PLAN_AUTHORING, part: null, from: 6, to: 6 }],
  [TESTS_STAGE]: [{ activity: PLAN_EXECUTION, part: null, from: 1, to: 4 }],
  [CODE_STAGE]: [{ activity: PLAN_EXECUTION, part: null, from: 1, to: 4 }],
  [DIFF_REVIEW_STAGE]: [{ activity: PLAN_EXECUTION, part: null, from: 5, to: 8 }],
  [SPLIT_MODULES_STAGE]: [{ activity: PLAN_EXECUTION, part: SPLIT_PART, from: 1, to: 2 }],
  [SPLIT_EDITS_STAGE]: [{ activity: PLAN_EXECUTION, part: SPLIT_PART, from: 3, to: 4 }],
  [PAUSE_STAGE]: [],
  [EMPTY_QUEUE_STAGE]: [],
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
const FREE_WORDED_FIELDS = [DO_NOT_FIELD, OUTPUT_FIELD];
const FIELD_CASES = [
  { name: 'tests doNot refuses code, a prototype and a test of new behaviour that passes before its code exists, never every test that passes before it', stage: TESTS_STAGE, field: DO_NOT_FIELD,
    patterns: [/Write code\./, /Write a prototype\./, /test of new behaviour.*passes before its code exists/i],
    forbidden: [/^Write a test that passes before its code exists\.$/m] },
  { name: 'tests output names the staged tests, the proof their kind shows and the session record, never a red asked of every test', stage: TESTS_STAGE, field: OUTPUT_FIELD,
    patterns: [/plan's tests, staged/i, /proof.*kind/i, /session record/i], forbidden: [/each red for its stated reason/i] },
  { name: 'code doNot returns the test of an unasked branch to the tests stage, never to a session of its own', stage: CODE_STAGE, field: DO_NOT_FIELD,
    patterns: [/^Write a branch no test of the plan asks for: its test returns to the `tests` stage, with an amendment entry only where its file is in no approved row\.$/m],
    forbidden: [] },
  { name: 'pause goal says the session waits, never a goal that leaves the wait out', stage: PAUSE_STAGE, field: GOAL_FIELD, patterns: [/wait/i], forbidden: [] },
  { name: 'empty-queue goal says the session waits, never a goal that leaves the wait out', stage: EMPTY_QUEUE_STAGE, field: GOAL_FIELD, patterns: [/wait/i], forbidden: [] },
  { name: 'split-modules goal names per moved file its recorded violations and the rule breaks the read-only lens finds, never one of the two alone', stage: SPLIT_MODULES_STAGE, field: GOAL_FIELD,
    patterns: [/(?:each|per|every) moved file/i, /recorded violations/i, /rule breaks/i, /read-only lens/i], forbidden: [] },
  { name: 'split-edits goal carries the moved files\' fixes that change no contract, case or printed text, never a bare move or fixes without that limit', stage: SPLIT_EDITS_STAGE, field: GOAL_FIELD,
    patterns: [/moved files?/i, /fixes/i, /(?:no|without).*contract.*case.*printed text/i], forbidden: [] },
  { name: 'split-edits doNot refuses new logic, a new case and a fix that changes a contract, a case or printed text, never a list that leaves one of them out', stage: SPLIT_EDITS_STAGE, field: DO_NOT_FIELD,
    patterns: [/new logic/i, /new (?:test )?case/i, /fix.*chang.*contract.*case.*printed text/i], forbidden: [] },
];
const stopRouteCases = [DIFF_REVIEW_STAGE, SPLIT_EDITS_STAGE].map((stage) => (
  { name: `${stage} doNot sends a stop by the step 5 route, never by the general line on what cannot proceed alone`, stage, field: DO_NOT_FIELD,
    patterns: [/^Take an open finding, or a verdict still missing, to the maintainer: for such a stop the route plan-execution step 5 states stands in place of the "Cannot proceed" line\.$/m], forbidden: [] }
));
const EXACT_TEXT_CASES = [
  { name: "S5: the tests goal names the project's rules and points to the Tests section's order, never that order alone or restated", stage: TESTS_STAGE, field: GOAL_FIELD,
    text: "Write only the plan's tests by the project's rules, made in the order the code rules' Tests section sets." },
  { name: "S5: the tests done points to the Tests section's proof and names the self-review, never the proof alone or restated", stage: TESTS_STAGE, field: DONE_FIELD,
    text: "Every test shows the proof the code rules' Tests section sets for its kind, and the self-review leaves no rule break in a first-level file neither fixed nor reasoned." },
  { name: 'S17: the code goal names the project rules and the rows, never the tests and gates alone', stage: CODE_STAGE, field: GOAL_FIELD,
    text: "Write the plan's code by the project's rules, from what each row names, until its tests and run-gates --pre-review pass." },
  { name: 'S17: the code done names the self-review, never the tests and gates alone', stage: CODE_STAGE, field: DONE_FIELD,
    text: 'The staged tests and run-gates --pre-review pass, and the self-review leaves no rule break in a first-level file neither fixed nor reasoned.' },
  { name: 'S18: the epic done closes the review as its own steps state, never with the lens read carried to the maintainer', stage: EPIC_STAGE, field: DONE_FIELD,
    text: "The epic shape check accepts the file and the review has closed as the epic's steps 4 and 5 state." },
  { name: 'S18: the spec-and-plan done ends the review as step 5 states, never with open findings left with the maintainer', stage: SPEC_AND_PLAN_STAGE, field: DONE_FIELD,
    text: 'The spec gate and the plan-shape gate accept, and the review has ended as plan-authoring step 5 states.' },
  { name: 'S18: the design-consult goal holds for any work that waits on the question, never only for a plan not yet written', stage: DESIGN_CONSULT_STAGE, field: GOAL_FIELD,
    text: 'Settle one design question with the council and Fable before the work that waits on it goes on.' },
  { name: 'S18: the design-consult output holds for any work that waits on the question, never only for an epic', stage: DESIGN_CONSULT_STAGE, field: OUTPUT_FIELD,
    text: 'The design record the waiting work reads, each answer saved under the plans directory.' },
];
const ONE_SESSION_ENTRY = 'Write the handover or show the start prompt where the next stage runs in this session, as planning.md, The story flow, states: there write only its slot file through the writer and render it at once. The close applies at a session\'s end alone.';
const LAST_PLACE = -1;
const ONE_SESSION_PLACES = [[TESTS_STAGE, LAST_PLACE], [CODE_STAGE, LAST_PLACE]];
const MAINTAINER_OR_USER = /\b(?:maintainers?|users?)\b/iu;
const NO_TEXTS_BY_FIELD = { title: [], goal: [], doNot: [], output: [], done: [] };
const OPEN_FINDING_CASES = [
  { stage: SPEC_AND_PLAN_STAGE,
    entry: 'Take an open finding of the review to the maintainer: for it the route plan-authoring step 5 states stands in place of the "Cannot proceed" line.' },
  { stage: EPIC_STAGE,
    entry: 'Take an open finding of the review to the maintainer: for it the route the epic\'s step 5 states stands in place of the "Cannot proceed" line.' },
];
const SPEC_AND_PLAN_NEXT = [SPEC_AND_PLAN_STAGE, WAITING_ON_APPROVAL_STAGE, DESIGN_CONSULT_STAGE, EPIC_STAGE, PAUSE_STAGE];
const NEXT_CASES = [
  { name: 'S5: code can return to tests, never a next without it', stage: CODE_STAGE, target: TESTS_STAGE },
  { name: 'S5: diff-review can go to the design consult its stop names, never a next without it', stage: DIFF_REVIEW_STAGE, target: DESIGN_CONSULT_STAGE },
  { name: 'S5: split-edits can go to the design consult its stop names, never a next without it', stage: SPLIT_EDITS_STAGE, target: DESIGN_CONSULT_STAGE },
  { name: 'S18: epic keeps the design consult its stop leads to, never a next without it', stage: EPIC_STAGE, target: DESIGN_CONSULT_STAGE },
];
const UNKNOWN_KEY = 'gated';
const EXTRA_KEY = 'extra';
const STRANGE_STAGE = 'strange-stage';
const UNKNOWN_SCHEMA = 2;
const EPIC_ENTRY = `${STAGES_KEY}.${EPIC_STAGE}`;
const EPIC_TITLE = `${EPIC_ENTRY}.${TITLE_FIELD}`;
const EPIC_ADDRESS = `${EPIC_ENTRY}.${STEPS_FIELD}[0]`;
const refusedChanges = [
  { name: 'a stage with no title', refusal: `missing key "${TITLE_FIELD}"`, mutate: (table) => { delete table.stages[EPIC_STAGE].title; } },
  { name: 'an empty title', refusal: EPIC_TITLE, mutate: (table) => { table.stages[EPIC_STAGE].title = ''; } },
  { name: 'a title of two lines', refusal: EPIC_TITLE, mutate: (table) => { table.stages[EPIC_STAGE].title = 'First line\nSecond line'; } },
  { name: 'a title with a final full stop', refusal: EPIC_TITLE, mutate: (table) => { table.stages[EPIC_STAGE].title = 'Epic session.'; } },
  { name: 'a title that is a number', refusal: EPIC_TITLE, mutate: (table) => { table.stages[EPIC_STAGE].title = 1; } },
  { name: 'two stages of one title', refusal: 'titles must be distinct', mutate: (table) => { table.stages[EPIC_STAGE].title = table.stages[TESTS_STAGE].title; } },
  { name: 'a table of another schema', refusal: `${SCHEMA_KEY} ${UNKNOWN_SCHEMA}`, mutate: (table) => { table.schema = UNKNOWN_SCHEMA; } },
  { name: 'a table with no schema', refusal: `missing key "${SCHEMA_KEY}"`, mutate: (table) => { delete table.schema; } },
  { name: 'stages held as a list', refusal: `${STAGES_KEY} is not an object`, mutate: (table) => { table.stages = []; } },
  { name: 'a table with a key beside its two', refusal: `unknown key "${EXTRA_KEY}"`, mutate: (table) => { table[EXTRA_KEY] = true; } },
  { name: 'a table without the epic stage', refusal: `missing key "${EPIC_STAGE}"`, mutate: (table) => { delete table.stages[EPIC_STAGE]; } },
  { name: 'a table with a twelfth stage', refusal: `unknown key "${STRANGE_STAGE}"`, mutate: (table) => { table.stages[STRANGE_STAGE] = table.stages[EPIC_STAGE]; } },
  { name: 'a stage that says itself it is gated', refusal: `unknown key "${UNKNOWN_KEY}"`, mutate: (table) => { table.stages[TESTS_STAGE][UNKNOWN_KEY] = true; } },
  { name: 'a tests stage whose slots name no plan', refusal: `stage ${TESTS_STAGE} names no ${PLAN_SLOT} slot`, mutate: (table) => { table.stages[TESTS_STAGE].slots = {}; } },
  { name: 'a code stage whose slots name no plan', refusal: `stage ${CODE_STAGE} names no ${PLAN_SLOT} slot`, mutate: (table) => { delete table.stages[CODE_STAGE].slots.plan; } },
  { name: 'a stage with no goal', refusal: `missing key "${GOAL_FIELD}"`, mutate: (table) => { delete table.stages[EPIC_STAGE].goal; } },
  { name: 'a goal held as a list', refusal: `${EPIC_ENTRY}.${GOAL_FIELD}`, mutate: (table) => { table.stages[EPIC_STAGE].goal = ['Goal']; } },
  { name: 'a doNot held as one text', refusal: `${EPIC_ENTRY}.${DO_NOT_FIELD}`, mutate: (table) => { table.stages[EPIC_STAGE].doNot = FIXTURE_PROHIBITION; } },
  { name: 'an output of null', refusal: `${EPIC_ENTRY}.${OUTPUT_FIELD}`, mutate: (table) => { table.stages[EPIC_STAGE].output = null; } },
  { name: 'a done of false', refusal: `${EPIC_ENTRY}.${DONE_FIELD}`, mutate: (table) => { table.stages[EPIC_STAGE].done = false; } },
  { name: 'a next held as one text', refusal: `${EPIC_ENTRY}.${NEXT_FIELD}`, mutate: (table) => { table.stages[EPIC_STAGE].next = PAUSE_STAGE; } },
  { name: 'a next that names no stage', refusal: `${EPIC_ENTRY}.${NEXT_FIELD} names "${STRANGE_STAGE}"`, mutate: (table) => { table.stages[EPIC_STAGE].next = [STRANGE_STAGE]; } },
  { name: 'slots held as a list', refusal: `${EPIC_ENTRY}.${SLOTS_FIELD}`, mutate: (table) => { table.stages[EPIC_STAGE].slots = []; } },
  { name: 'a slot of an unknown kind', refusal: 'slot "file"', mutate: (table) => { table.stages[EPIC_STAGE].slots = { file: 'free-text' }; } },
  { name: 'steps held as an object', refusal: `${EPIC_ENTRY}.${STEPS_FIELD}`, mutate: (table) => { table.stages[EPIC_STAGE].steps = {}; } },
  { name: 'an address with no activity', refusal: 'missing key "activity"', mutate: (table) => { delete table.stages[EPIC_STAGE].steps[0].activity; } },
  { name: 'an address whose part is a number', refusal: `${EPIC_ADDRESS}.${PART_KEY}`, mutate: (table) => { table.stages[EPIC_STAGE].steps[0].part = 1; } },
  { name: 'an address whose from is a text', refusal: `${EPIC_ADDRESS}.from`, mutate: (table) => { table.stages[EPIC_STAGE].steps[0].from = '1'; } },
  { name: 'an address whose to is zero', refusal: `${EPIC_ADDRESS}.to`, mutate: (table) => { table.stages[EPIC_STAGE].steps[0].to = 0; } },
  { name: 'an address whose to lies before its from', refusal: `${EPIC_ADDRESS}.to`, mutate: (table) => { Object.assign(table.stages[EPIC_STAGE].steps[0], { from: 3, to: 2 }); } },
  { name: 'an address with a key beside its four', refusal: `unknown key "${EXTRA_KEY}"`, mutate: (table) => { table.stages[EPIC_STAGE].steps[0][EXTRA_KEY] = true; } },
];
const REFUSAL_ADVICE = /upgrade/i;
const ENGINE_IDENTITY_FILES = ['capability.json', 'SKILL.md'];
const realTable = loadStages(readFileSync(stageTablePath, TEXT_ENCODING));
const engineSource = resolveEngineDir({ env: { [ENGINE_ENV]: engineRoot } });
const canonText = readEngineFragment(engineSource.dir, { source: engineSource.source, rel: PROCEDURES_FRAGMENT_REL });
const selectTextsNamingMaintainerOrUser = (stage) => Object.fromEntries(Object.keys(NO_TEXTS_BY_FIELD).map((field) => [
  field, [realTable.stages[stage][field]].flat().filter((text) => MAINTAINER_OR_USER.test(text)),
]));
const listEntryPlaces = (entry) => stageIds.flatMap((stage) => {
  const { doNot } = realTable.stages[stage];
  return doNot.flatMap((text, index) => (text === entry ? [[stage, index - doNot.length]] : []));
});
const writeSlot = (root, stage) => {
  writeFixtureText(root, { relativePath: PLAN, text: PLAN_TEXT });
  writeFixtureText(root, { relativePath: NOTES_DOCUMENT, text: NOTES_TEXT });
  writeFixtureJson(root, { relativePath: SLOT_FILE_PATH, document: composeSlots(stage, realTable.stages[stage].slots) });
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
  const engine = makeTemporaryDirectory(context);
  for (const file of ENGINE_IDENTITY_FILES) copyFileSync(join(engineRoot, file), join(engine, file));
  if (canon === undefined) mkdirSync(join(engine, PROCEDURES_FRAGMENT_REL), { recursive: true });
  else writeFixtureText(engine, { relativePath: PROCEDURES_FRAGMENT_REL, text: canon });
  return engine;
};
const engineDefects = [
  { name: 'an engine without the stage section', stage: EPIC_STAGE, canon: canonText.replace(/^## epic$/m, '## other'), refusal: `no "## ${EPIC}" section` },
  { name: 'an engine without the stage part', stage: DESIGN_CONSULT_STAGE, canon: canonText.replace(`### ${DESIGN_CONSULT_PART}${LINE_FEED}`, `### Other${LINE_FEED}`),
    refusal: `no "### ${DESIGN_CONSULT_PART}" part` },
  { name: 'an engine without a step of the range', stage: EPIC_STAGE, canon: canonText.replace(/^6\. \*\*Land\*\*/m, '9. **Land**'), refusal: `no step 6 in "## ${EPIC}"` },
  { name: 'an engine whose canon is no file', stage: EPIC_STAGE, canon: undefined, refusal: `missing (${PROCEDURES_FRAGMENT_REL})` },
];
const expectLoadRefusal = (text, refusal) => {
  assert.throws(() => loadStages(text), (error) => {
    assert.ok(error.message.includes(refusal), error.message);
    return true;
  }, text);
};

describe('spec:stage-render/S5 strict stage table and live engine addresses', () => {
  it('catches a shipped table with a changed address, a gated stage with no plan slot, a waiting stage with a stage it cannot go on to, or one text for tests and code, and a fifth gated stage or one lost', () => {
    assert.equal(resolve(kitRoot, STAGES_REL), realpathSync(stageTablePath));
    assert.deepEqual([...RECORD_GATED_STAGES].sort(), GATED_STAGES.slice().sort());
    for (const [stage, entry] of Object.entries(realTable.stages)) {
      assert.deepEqual(entry.steps, ADDRESSES[stage], stage);
      if (GATED_STAGES.includes(stage)) assert.ok(Object.values(entry.slots).includes(PLAN_SLOT), stage);
    }
    for (const stage of WAITING_STAGES) assert.deepEqual(realTable.stages[stage].next.slice().sort(), stageIds.slice().sort());
    for (const key of FREE_WORDED_FIELDS) assert.notDeepEqual(realTable.stages[TESTS_STAGE][key], realTable.stages[CODE_STAGE][key], key);
  });

  for (const { name, stage, field, patterns, forbidden } of [...FIELD_CASES, ...stopRouteCases]) {
    it(name, () => {
      const entry = realTable.stages[stage][field];
      const wording = Array.isArray(entry) ? entry.join(LINE_FEED) : entry;
      for (const pattern of patterns) assert.match(wording, pattern);
      for (const pattern of forbidden) assert.doesNotMatch(wording, pattern);
    });
  }

  for (const stage of stageIds.filter((stageName) => !WAITING_STAGES.includes(stageName) && stageName !== CODE_STAGE)) {
    it(`catches a step of ${stage} the renderer cuts, takes from another place or leaves out`, () => {
      for (const step of realTable.stages[stage].steps) assert.deepEqual(stepsOf(canonText, step), readSteps(canonText, step));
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

  it('refuses a table that repeats a key by its name, never one read with the last value winning', () => {
    const member = `"${GOAL_FIELD}":`;
    const text = JSON.stringify(validFixture).replace(member, `${member}"Repeated.",${member}`);
    expectLoadRefusal(text, `duplicate JSON key "${GOAL_FIELD}"`);
  });

  for (const { name, stage, canon, refusal } of engineDefects) {
    it(`names what is absent in ${name} at exit 2 without a template`, (context) => {
      const root = makeTemporaryDirectory(context);
      writeSlot(root, stage);
      expectCannotRender(runStage(root, { engine: makeEngine(context, canon) }), { refusal, stage });
    });
  }

  it('refuses a defect in an unselected stage before printing any template at exit 2', (context) => {
    const root = makeTemporaryDirectory(context);
    writeSlot(root, PAUSE_STAGE);
    const broken = structuredClone(realTable);
    broken.stages[TESTS_STAGE][UNKNOWN_KEY] = true;
    writeFixtureJson(root, { relativePath: STAGES_REL, document: broken });
    expectCannotRender(runStage(root, { stagesPath: join(root, STAGES_REL) }), { refusal: `unknown key "${UNKNOWN_KEY}"`, stage: PAUSE_STAGE });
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
    assert.deepEqual(realTable.stages[SPEC_AND_PLAN_STAGE].next.slice().sort(), SPEC_AND_PLAN_NEXT.slice().sort());
  });
});

describe('spec:stage-render/S20 two stages of one session', () => {
  it('the entry on a next stage of this session ends the doNot of tests and of code, never lost, reworded, moved up or given to another stage', () => {
    assert.deepEqual(listEntryPlaces(ONE_SESSION_ENTRY), ONE_SESSION_PLACES);
  });
});

describe('the stage a next must hold', () => {
  for (const { name, stage, target } of NEXT_CASES) {
    it(name, () => {
      assert.ok(realTable.stages[stage].next.includes(target));
    });
  }
});
