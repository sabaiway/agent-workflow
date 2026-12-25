import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { skipWithoutGit } from '../../../scripts/testing/hostile-git/index.mjs';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_TYPE } from '../../../scripts/testing/process-text/index.mjs';
import { DENIED_ACCESS, skipWhereRootReads } from '../../../scripts/testing/repository-builders/index.mjs';
import { PLAN, PROMPT } from '../../test/tier-walk-harness.test.mjs';
import { main } from '../tier-guide.mjs';
import {
  CELL_NAMES, COPIED_PLAN, EPIC, EPICS_DIRECTORY, EPIC_STAND_IN, LINE_SEPARATOR, LINKED_EPIC, LOCKED_EPIC, NOTES_PATH, OTHER_PLAN,
  JSON_FORMAT, PLAIN_FORMAT, PLANS_DIRECTORY, PLAN_STAND_IN, RUN_KIND, SHARED_PROMPT, UNRENDERABLE_PLAN, WRITE_KIND, captureRender, composeToolCommand,
  listActions, makeStageRepository,
} from '../tier-guide-harness.test.mjs';

const EPIC_TOOL = 'epic-shape-cli.mjs';
const PLAN_TOOL = 'plan-shape-cli.mjs';
const REVIEW_TOOL = 'review-state.mjs';
const CHECK_OPTION = '--check';
const RENAMED_PLAN = 'docs/plans/renamed.md';
const ESCAPED_LINE_SEPARATOR = '\\u2028';
// A field the contract leaves to the code: any text that is not empty.
const ANY_TEXT = 'any text';
const SHARED_NAME_CAUSE = /(?=.*docs\/plans\/greet\.md)(?=.*docs\/plans\/greet-x\.md)/;
const LEDGER_READER = 'parseLedger';
const STORE_READER = 'readEpicStore';
const SIBLING_READER = 'sweepSiblings';
const PLAN_READER = 'plansInFlight';
const FILE_READER = 'readRegularFileNoFollow';
const LANDED_STAGE = 'E4';
const LANDED_ENTRY = [LANDED_STAGE, []];
const OPEN_ENTRY = ['E3', []];

const toolsDirectory = dirname(dirname(fileURLToPath(import.meta.url)));
const composeKitCommand = (commandWords) => composeToolCommand(toolsDirectory, commandWords);
const composePlanCheck = (planWord) => composeKitCommand([PLAN_TOOL, CHECK_OPTION, planWord]);
const epicCheck = composeKitCommand([EPIC_TOOL, CHECK_OPTION, EPIC]);
const epicCheckStep = [RUN_KIND, epicCheck];
const planCheckStep = [RUN_KIND, composePlanCheck(PLAN)];
const refusedEntry = ['E2', [epicCheckStep]];

const renderCell = (cell, options) => {
  const repository = makeStageRepository(cell, options);
  try {
    return {
      plain: { cell, ...captureRender(main, { repository, format: PLAIN_FORMAT }) },
      json: { cell, ...captureRender(main, { repository, format: JSON_FORMAT }) },
    };
  } finally {
    repository.remove();
  }
};
const cellRenders = Object.freeze(Object.fromEntries(
  (skipWithoutGit ? [] : CELL_NAMES).map((cell) => [cell, renderCell(cell)]),
));

const readOutput = ({ cell, code, stdout, stderr }) => {
  assert.deepEqual({ cell, code, stderr }, { cell, code: SUCCESS_EXIT, stderr: EMPTY_TEXT });
  return stdout;
};
const readLines = ({ plain }) => readOutput(plain).split(LINE_FEED);
const readEnvelope = ({ json }) => JSON.parse(readOutput(json));
const listStories = (envelope) => envelope.entries.flatMap(({ stories }) => stories);
const getFirstStory = (envelope) => {
  const [story] = listStories(envelope);
  assert.ok(story, `no story in hand: ${JSON.stringify(envelope.states)}`);
  return story;
};
const readStory = (render) => getFirstStory(readEnvelope(render));
const listCommands = (envelope) => listActions(envelope).map(({ command }) => command).filter((command) => command !== null);
const describeAction = ({ kind, command }) => [kind, command];
const describeEntry = ({ stage, actions }) => [stage, actions.map(describeAction)];

const stateRows = [
  { cell: 'store-refused', reader: STORE_READER, file: EPICS_DIRECTORY, cause: /regular file/, entries: [] },
  { cell: 'entry-unreadable', reader: STORE_READER, file: LOCKED_EPIC, cause: /unreadable/,
    entries: [refusedEntry], access: DENIED_ACCESS },
  { cell: 'entry-non-regular', reader: STORE_READER, file: LINKED_EPIC, cause: /non-regular/,
    entries: [refusedEntry] },
  { cell: 'sibling-unclosed', reader: SIBLING_READER, file: NOTES_PATH, cause: /never closes/, next: epicCheckStep,
    entries: [refusedEntry] },
  { cell: 'sibling-field', reader: SIBLING_READER, file: NOTES_PATH, cause: /repeated field/, next: epicCheckStep,
    entries: [refusedEntry] },
  { cell: 'plans-unreadable', reader: 'readPlanEntries', file: PLANS_DIRECTORY,
    cause: /^docs\/plans could not be read \(ENOTDIR\)$/, entries: [] },
  { cell: 'two-plans', reader: PLAN_READER, file: COPIED_PLAN,
    cause: /greet-copy\.md.*docs\/plans\/greet\.md/, entries: [OPEN_ENTRY] },
  { cell: 'standin-epic', reader: STORE_READER, file: EPIC_STAND_IN, cause: /stand-in/, entries: [] },
  { cell: 'standin-plan', reader: PLAN_READER, file: PLAN_STAND_IN, cause: /stand-in/, entries: [OPEN_ENTRY] },
  { cell: 'plan-unreadable', reader: PLAN_READER, file: PLAN, cause: /UTF-8/, entries: [OPEN_ENTRY] },
  { cell: 'plan-unparseable', reader: LEDGER_READER, file: PLAN, cause: /fence/, next: planCheckStep, entries: [OPEN_ENTRY] },
  { cell: 'plan-no-row', caught: 'an ask to add a row beside one that is there', reader: LEDGER_READER, file: PLAN, cause: /^the plan has no valid row in its Module ledger$/, next: planCheckStep,
    nextText: /^check the plan docs\/plans\/greet\.md$/, entries: [OPEN_ENTRY] },
  { cell: 'plan-two-stories', caught: 'a leftover action for a plan whose story is unread', reader: 'readStoryLine', file: PLAN, cause: /names its story with one line/,
    next: planCheckStep, entries: [OPEN_ENTRY] },
  { cell: 'prompt-unreadable', reader: FILE_READER, file: PROMPT, cause: /EACCES/, entries: [OPEN_ENTRY],
    access: DENIED_ACCESS },
  { cell: 'prompt-non-regular', reader: FILE_READER, file: PROMPT, cause: /symlink/, entries: [OPEN_ENTRY] },
  { cell: 'prompt-shared-name', reader: ANY_TEXT, file: SHARED_PROMPT, cause: SHARED_NAME_CAUSE, entries: [OPEN_ENTRY] },
  { cell: 'prompt-gap', caught: 'a next step with a command of its own', reader: ANY_TEXT, file: ANY_TEXT, cause: /(?=.*\bM1\b)(?=.*\bM2\b)/, next: [WRITE_KIND, null],
    nextText: /remove .*EXECUTE-PROMPT-greet-M2\.md.*copy and fill .*\bM1$/, entries: [OPEN_ENTRY] },
  { cell: 'leftover-two-epics', caught: 'a leftover action beside the shared index', reader: ANY_TEXT, file: ANY_TEXT,
    cause: /(?=.*docs\/plans\/greet\.md)(?=.*docs\/plans\/other\.md)/, entries: [LANDED_ENTRY, LANDED_ENTRY] },
  { cell: 'leftover-unborn', caught: 'a removal printed with no commit to hold it', reader: ANY_TEXT, file: ANY_TEXT, cause: /unborn/, entries: [LANDED_ENTRY] },
  { cell: 'index-unreadable', caught: 'a removal printed after a refused index read', reader: ANY_TEXT, file: ANY_TEXT, cause: /index file/, entries: [LANDED_ENTRY] },
  { cell: 'leftover-shared-name', caught: 'a removal of a prompt another plan derives', reader: ANY_TEXT, file: SHARED_PROMPT, cause: SHARED_NAME_CAUSE, entries: [OPEN_ENTRY] },
  { cell: 'head-unreadable', reader: 'readGit', file: null, cause: /corrupt/, entries: [] },
];
const assertField = (actual, { expected, label }) => {
  if (expected !== ANY_TEXT) {
    assert.equal(actual, expected, label);
    return;
  }
  assert.equal(typeof actual, TEXT_TYPE, label);
  assert.notEqual(actual, EMPTY_TEXT, label);
};
const assertPlanState = (envelope, { file, asksForRow }) => {
  const states = envelope.states.filter(({ reader }) => reader === LEDGER_READER);
  assert.deepEqual(states.map((state) => state.file), [file]);
  const [{ cause, next }] = states;
  assert.match(cause, /^\S[^\n]*$/u);
  assert.deepEqual(describeAction(next), [RUN_KIND, composePlanCheck(file)]);
  assert.equal(/add a ledger row/i.test(next.text), asksForRow, next.text);
  assert.deepEqual(listStories(envelope), []);
};

describe('spec:tier-guide/S3 every rendered state names its reader, file and cause', { skip: skipWithoutGit }, () => {
  for (const { cell, caught, reader, file, cause, next = null, nextText, entries, access } of stateRows) it(caught === undefined ? cell : `${cell}, never ${caught}`, (context) => {
    if (skipWhereRootReads(context, { access })) return;
    const envelope = readEnvelope(cellRenders[cell]);
    assert.equal(envelope.states.length, 1, `rendered states: ${JSON.stringify(envelope.states)}`);
    const [state] = envelope.states;
    assertField(state.reader, { expected: reader, label: 'reader' });
    assertField(state.file, { expected: file, label: 'file' });
    assert.match(state.cause, cause);
    assert.ok(!state.cause.includes(LINE_FEED), state.cause);
    assert.deepEqual(state.next === null ? null : describeAction(state.next), next, 'the next step');
    if (nextText !== undefined) assert.match(state.next.text, nextText);
    assert.deepEqual(envelope.entries.map(describeEntry), entries, 'the whole action list of every entry');
    assert.deepEqual(listStories(envelope), [], 'no story stage renders beside the state');
  });

  it('renders only the epic check for an epic the check refuses', () => {
    const envelope = readEnvelope(cellRenders.E2);
    assert.deepEqual(envelope.states, []);
    assert.deepEqual(envelope.entries.map(describeEntry), [refusedEntry]);
  });

  for (const { cell, asksForRow } of [
    { cell: 'empty-ledger', asksForRow: true },
    { cell: 'missing-verification', asksForRow: false },
    { cell: 'mixed-ledger', asksForRow: false },
    { cell: 'ledger-with-total', asksForRow: false },
  ]) it(`${cell} renders the plan check${asksForRow ? ' after a row to add' : ' alone'}`, () => {
    const envelope = readEnvelope(renderCell(cell));
    assert.deepEqual(envelope.states.map(({ reader, file }) => [reader, file]), [[LEDGER_READER, PLAN]]);
    assertPlanState(envelope, { file: PLAN, asksForRow });
    assert.deepEqual(envelope.entries.map(describeEntry), [OPEN_ENTRY]);
  });

  it('suppresses the whole leftover of an epic when one of its two plans fails the prerequisite', () => {
    const envelope = readEnvelope(renderCell('leftover-one-failing-plan'));
    assert.deepEqual(envelope.entries.map(({ path, stage, actions }) => [path, stage, actions]), [[EPIC, LANDED_STAGE, []]]);
    assertPlanState(envelope, { file: OTHER_PLAN, asksForRow: false });
  });

  for (const { cell, index, soundActions } of [
    { cell: 'leftover-two-epics-differing-index', index: 'a differing', soundActions: [] },
    { cell: 'leftover-two-epics-equal-index', index: 'an equal', soundActions: [[WRITE_KIND, null]] },
  ]) it(`with two epics and ${index} index, keeps only allowed leftover actions`, () => {
    const envelope = readEnvelope(renderCell(cell));
    const describedEntries = envelope.entries.map(({ id, ...entry }) => [id, ...describeEntry(entry)]);
    assert.deepEqual(describedEntries.toSorted(), [['OTHER', ...LANDED_ENTRY], ['WALK-EPIC', LANDED_STAGE, soundActions]]);
    for (const { text } of envelope.entries.flatMap(({ actions }) => actions)) {
      for (const part of ['remove', PLAN, PROMPT]) assert.ok(text.includes(part), text);
    }
    assertPlanState(envelope, { file: OTHER_PLAN, asksForRow: false });
  });
});

describe('spec:tier-guide/S4 a placeholder left in an accepted epic or a prompt of the plan comes first', { skip: skipWithoutGit }, () => {
  it('names the epic span before the fact and the story list', () => {
    const render = cellRenders['residual-epic'];
    assert.deepEqual(readEnvelope(render).entries[0].residual, [{ file: EPIC, span: 'INTENT' }]);
    const lines = readLines(render);
    const residualIndex = lines.indexOf(`  placeholder INTENT in ${EPIC}`);
    assert.ok(residualIndex > 0 && residualIndex < lines.indexOf(epicCheck), 'the residual precedes the fact line');
  });

  it('names the prompt span before the stage list and never scans the plan', () => {
    const render = cellRenders['residual-prompt'];
    const story = readStory(render);
    assert.equal(story.stage, 'S4', 'the stage is unchanged by the span');
    assert.deepEqual(story.residual, [{ file: PROMPT, span: 'SCENARIO_LINE' }]);
    assert.ok(!render.json.stdout.includes('PLAN_NOTE'));
    const lines = readLines(render);
    const residualIndex = lines.indexOf(`    placeholder SCENARIO_LINE in ${PROMPT}`);
    const firstActionIndex = lines.findIndex((line) => line.startsWith('    1. '));
    assert.ok(residualIndex > 0 && residualIndex < firstActionIndex, 'the residual precedes the first action');
  });

  it('names no span of a filled prompt or of an epic the check refuses', () => {
    assert.deepEqual(readStory(cellRenders.S4).residual, []);
    assert.deepEqual(readEnvelope(cellRenders.E2).entries[0].residual, []);
  });
});

describe('spec:tier-guide/S5 every printed command is runnable as printed', { skip: skipWithoutGit }, () => {
  it('quotes a path with a space as one shell word', () => {
    const [planCheck, copy] = readStory(renderCell('S2', { plan: 'docs/plans/greet copy.md' })).actions;
    assert.equal(planCheck.command, composePlanCheck("'docs/plans/greet copy.md'"));
    assert.ok(copy.command.endsWith(" 'docs/plans/EXECUTE-PROMPT-greet copy-M1.md'"), copy.command);
  });

  it('quotes the plan title after -m as one shell word', () => {
    const commands = listCommands(readEnvelope(renderCell('E4-leftover', { title: "Greet the reader's name" })));
    assert.deepEqual(commands.filter((command) => command.startsWith('git commit')), ["git commit -m 'Greet the reader'\\''s name'"]);
  });

  it('prints no line of a prompt: its Run commands are named in a run action with no command', () => {
    const task = { RUN_COMMAND: "node --test 'src/greet.test.mjs' && echo done", FORBIDDEN_COMMAND: 'git push --force' };
    const render = renderCell('S4', { task });
    for (const promptLine of Object.values(task)) {
      for (const output of [readOutput(render.plain), readOutput(render.json)]) assert.ok(!output.includes(promptLine), promptLine);
    }
    const unprintedRuns = readStory(render).actions.filter(({ kind, command }) => kind === RUN_KIND && command === null);
    assert.deepEqual(unprintedRuns.map(({ text }) => text.includes(PROMPT)), [true], 'one run action, naming the prompt');
  });

  it('names a value no line can carry and prints no command for it', () => {
    const [planCheck] = readStory(renderCell('S2', { plan: UNRENDERABLE_PLAN })).actions;
    assert.equal(planCheck.command, null);
    assert.ok(planCheck.text.includes(ESCAPED_LINE_SEPARATOR) && !planCheck.text.includes(LINE_SEPARATOR), planCheck.text);
  });

  it('prints no angle-bracket placeholder and the tools directory as given, in every cell', () => {
    const kitCommandStarts = [EPIC_TOOL, PLAN_TOOL, REVIEW_TOOL].map((toolName) => `${composeKitCommand([toolName])} `);
    for (const cell of CELL_NAMES) {
      const render = cellRenders[cell];
      assert.doesNotMatch(readOutput(render.plain), /<[A-Za-z_-]+>/, cell);
      const kitCommands = listCommands(readEnvelope(render)).filter((command) => command.startsWith('node '));
      for (const command of kitCommands) {
        assert.ok(kitCommandStarts.some((start) => command.startsWith(start)), `${cell}: ${command}`);
      }
    }
  });

  it('derives the plan stand-in from the epic id', () => {
    const [, authorStep] = readStory(renderCell('S1', { epic: { EPIC_ID: 'OTHER-EPIC' } })).actions;
    assert.match(authorStep.text, /docs\/plans\/OTHER-EPIC-S1\.md/);
  });

  it('finds the plan by its Story line under another name and derives the prompt name from its stem', () => {
    const { stage, plan, actions: [planCheck, copy] } = readStory(renderCell('S2', { plan: RENAMED_PLAN }));
    assert.deepEqual([stage, plan], ['S2', RENAMED_PLAN]);
    assert.equal(planCheck.command, composePlanCheck(RENAMED_PLAN));
    assert.ok(copy.command.endsWith(' docs/plans/EXECUTE-PROMPT-renamed-M1.md'), copy.command);
  });

  it('finds a prompt by its canonical name and never by its content', () => {
    const { stage, actions: [, copy] } = readStory(cellRenders['prompt-offname']);
    assert.equal(stage, 'S2', 'a TASK brief and a prompt under another plan\'s name carry no row');
    assert.ok(copy.command.endsWith(` ${PROMPT}`), copy.command);
  });
});
