// The ladder of the tier-guide suites: one repository per stage E1 to E5 and S1 to S4, per leftover of a landed
// story, per rendered state and per residual cell. It declares no test and imports nothing under test.
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { makeRepository } from '../../scripts/testing/hostile-git/index.mjs';
import { LINE_FEED, TEXT_ENCODING } from '../../scripts/testing/process-text/index.mjs';
import {
  GIT_ADD_COMMAND, GIT_DIRECTORY, GIT_HEAD, GIT_REVISION_COMMAND, NO_PERMISSIONS,
} from '../../scripts/testing/repository-builders/index.mjs';
import { shellQuoteArg } from './repo-lex.mjs';
import {
  EPIC_VALUES, MODULE, MODULE_ROW, PLAN, TASK_VALUES, addResultLine, landStory, renderLines, renderPlan, renderTemplate,
} from '../test/tier-walk-harness.test.mjs';

export const EPICS_DIRECTORY = 'docs/ai/epics';
export const PLANS_DIRECTORY = 'docs/plans';
export const LINKED_EPIC = `${EPICS_DIRECTORY}/LINK.md`;
export const LOCKED_EPIC = `${EPICS_DIRECTORY}/LOCKED.md`;
export const NOTES_PATH = `${EPICS_DIRECTORY}/NOTES.md`;
export const COPIED_PLAN = `${PLANS_DIRECTORY}/greet-copy.md`;
const PREFIX_PLAN = `${PLANS_DIRECTORY}/greet-x.md`;
const EARLIER_BRIEF = `${PLANS_DIRECTORY}/TASK-greet-T1.md`;
const TODAY = '2026-09-22';
const LABEL_PREFIX = 'tier-guide-';
const MARKDOWN = '.md';
const SIZE_RECORD = 'docs/ai/source-size.json';
const SHARED_MODULE = 'src/shared.txt';
const EPIC_LINK_TARGET = '../../../src/greet.mjs';
const PROMPT_LINK_TARGET = '../../src/greet.mjs';
const INDEX_FILE = `${GIT_DIRECTORY}/index`;
const OBJECTS_DIRECTORY = `${GIT_DIRECTORY}/objects`;
const OBJECT_DIRECTORY_LENGTH = 2;
const WRITABLE_FILE = 0o644;
const DELETE_HEAD_ARGUMENTS = Object.freeze(['update-ref', '-d', GIT_HEAD]);
const MODULE_LINE = "export const greet = () => 'Hello';";
const INVALID_TEXT_BYTES = Object.freeze([0x23, 0x20, 0xff, 0x0a]);
const BROKEN_INDEX = 'not an index';
const BROKEN_OBJECT = 'not a zlib stream';
const NOTES_LINE = '# Notes';
const NOT_A_DIRECTORY_LINE = 'not a directory';
const NOT_JSON_LINE = 'not json';
const FENCE = '```';
const CARRIAGE_RETURN = '\r';
const PLAN_TITLE_START = '# Plan: ';
const PLAN_TITLE = `${PLAN_TITLE_START}Greet the reader`;
const VERIFICATION_HEADING = '## Verification';
const CLEANUP_HEADING = '## Phase: Cleanup';
const NO_STORY_LINE = 'Scope: the greeting.';
const OPEN_STATE = 'state: open';
const LANDED_STATE = 'state: landed';
const NO_SHARED_FILE = 'shared: none';
const FIELD_SEPARATOR = ' | ';
const FIRST_ROW_ID = 'M1';
const SECOND_ROW_ID = 'M2';
const FIRST_STORY_ID = 'S1';
const SECOND_STORY_ID = 'S2';
const NO_DEPENDENCY = 'none';
const LOCKED_EPIC_ID = 'LOCKED';
const OTHER_EPIC_VALUES = Object.freeze({ EPIC_ID: 'OTHER', OWNED_PATHS: 'src/other.mjs' });
const THIRD_EPIC_VALUES = Object.freeze({ EPIC_ID: 'THIRD', OWNED_PATHS: 'src/third.mjs' });
const INTENT_PLACEHOLDER = '{{INTENT}}';
const SCENARIO_PLACEHOLDER = '{{SCENARIO_LINE}}';
const PLAN_PLACEHOLDER_STEP = '- None {{PLAN_NOTE}}.';
const TOTAL_LINE = 'total: 0 → 0 lines';
const SECOND_MODULE = 'src/farewell.mjs';
const SECOND_STORY_MODULE = 'src/twice.mjs';
const OLD_FORM_ROW = `M2 | create | ${SECOND_MODULE} | Bid the reader farewell | n/a | ${MODULE}:1`;
const SECOND_STORY_ROW = `M1 | create | ${SECOND_STORY_MODULE} | Greet twice | ${MODULE}:1`;

export const DIRECTORY_OPTION = '--dir';
export const JSON_OPTION = '--json';
export const PLAIN_FORMAT = 'plain';
export const JSON_FORMAT = 'json';
export const FORMAT_ARGUMENTS = Object.freeze({ [PLAIN_FORMAT]: Object.freeze([]), [JSON_FORMAT]: Object.freeze([JSON_OPTION]) });
export const RUN_KIND = 'run';
export const WRITE_KIND = 'write';
export const FACT_KIND = 'fact';
export const LINE_SEPARATOR = '\u2028';
export const EPIC = `${EPICS_DIRECTORY}/WALK-EPIC.md`;
export const EPIC_STAND_IN = `${EPICS_DIRECTORY}/NEW-EPIC.md`;
export const SCRATCH_EPIC = 'FEEDBACK-LOOP';
export const DOTTED_EPIC = 'WALK..EPIC';
export const PLAN_STAND_IN = `${PLANS_DIRECTORY}/WALK-EPIC-S1.md`;
export const OTHER_PLAN = `${PLANS_DIRECTORY}/other.md`;
export const UNRENDERABLE_PLAN = `docs/plans/greet${LINE_SEPARATOR}note.md`;
export const SECOND_ROW = `M2 | create | ${SECOND_MODULE} | Bid the reader farewell | ${MODULE}:1`;
// A contract row: a LEDGER ROW lies outside docs/ai/, so no prompt is ever owed for it.
export const DOCS_ROW = 'D1 | modify | docs/ai/specs/greet.md | State the greeting | docs/ai/specs/greet.md:1';
// A sweep row: its stage line names the paths the glob expands to on disk, never a git add of the glob.
export const SWEEP_ROW = `M1 | modify | src/*.mjs | Greet the reader by name | ${MODULE}:1`;
export const SECOND_PROMPT = 'docs/plans/EXECUTE-PROMPT-greet-M2.md';
// Plan greet row x-M1 and plan greet-x row M1 derive this one name.
export const SHARED_PROMPT = 'docs/plans/EXECUTE-PROMPT-greet-x-M1.md';
export const STAGE_CELLS = ['E1-absent', 'E1-empty', 'E2', 'E3', 'E4', 'E5', 'E4-shared', 'epic-crlf', 'standin-scratch',
  'standin-dotted', 'E5-foreign', 'S1', 'S2', 'S3', 'S4', 'S2-docs-row', 'S4-docs-only', 'S4-sweep', 'plan-refused-premint',
  'plan-facts-refused', 'prompt-offname', 'E3-leftover', 'E3-leftover-staged', 'E4-leftover', 'E5-leftover',
  'leftover-barrier'];
export const STATE_CELLS = ['store-refused', 'entry-unreadable', 'entry-non-regular', 'sibling-unclosed', 'sibling-field',
  'plans-unreadable', 'two-plans', 'standin-epic', 'standin-plan', 'plan-unreadable', 'plan-unparseable',
  'plan-two-stories', 'plan-no-row', 'prompt-unreadable', 'prompt-non-regular', 'prompt-shared-name', 'prompt-gap',
  'leftover-two-epics', 'leftover-unborn', 'index-unreadable', 'leftover-shared-name', 'head-unreadable'];
export const RESIDUAL_CELLS = ['residual-epic', 'residual-prompt'];
export const CELL_NAMES = [...STAGE_CELLS, ...STATE_CELLS, ...RESIDUAL_CELLS, 'head-unborn'];

const TWO_ROW_LEDGER = `${MODULE_ROW}${LINE_FEED}${SECOND_ROW}`;
const PREFIXED_ROW = `x-${MODULE_ROW}`;
const PROMPT_VALUES_BY_ROW = Object.freeze({
  [FIRST_ROW_ID]: Object.freeze({}),
  [SECOND_ROW_ID]: Object.freeze({ ROW_LINE: SECOND_ROW, FILE_PATH: SECOND_MODULE }),
});

const authoringDirectory = new URL('../references/authoring/', import.meta.url);
const epicTemplate = readFileSync(new URL('EPIC_TEMPLATE.md', authoringDirectory), TEXT_ENCODING);
const taskTemplate = readFileSync(new URL('TASK_TEMPLATE.md', authoringDirectory), TEXT_ENCODING);

export const composePromptPath = (planPath, rowId) =>
  `${PLANS_DIRECTORY}/EXECUTE-PROMPT-${posix.basename(planPath, MARKDOWN)}-${rowId}${MARKDOWN}`;
export const composeToolCommand = (toolsDirectory, [toolName, ...argumentsList]) =>
  ['node', shellQuoteArg(`${toolsDirectory}/${toolName}`), ...argumentsList].join(' ');
export const renderEpic = (epicValues = {}) => renderTemplate(epicTemplate, { ...EPIC_VALUES, ...epicValues });
export const renderPrompt = (taskValues = {}) => renderTemplate(taskTemplate, { ...TASK_VALUES, ...taskValues });
export const listActions = (envelope) => [
  ...envelope.states.map((state) => state.next),
  ...envelope.entries.flatMap((entry) => [entry.fact, ...entry.actions, ...entry.stories.flatMap((story) => story.actions)]),
].filter(Boolean);

// main returns its exit code and only the entry sets process.exitCode, so a run that sets it fails here.
export const captureRun = (main, { argumentsList, environment }) => {
  const output = [];
  const errors = [];
  const { exitCode } = process;
  const code = main(argumentsList, {
    log: (text) => output.push(text), error: (text) => errors.push(text), env: environment, today: TODAY,
  });
  assert.equal(process.exitCode, exitCode, `${argumentsList.join(' ')} set process.exitCode`);
  return { code, stdout: output.join(LINE_FEED), stderr: errors.join(LINE_FEED) };
};
export const captureRender = (main, { repository: { directory, environment }, format }) =>
  captureRun(main, { argumentsList: [DIRECTORY_OPTION, directory, ...FORMAT_ARGUMENTS[format]], environment });

const composeEpicPath = (epicId) => `${EPICS_DIRECTORY}/${epicId}${MARKDOWN}`;
const composeStoryLine = (storyId, epicId = EPIC_VALUES.EPIC_ID) => `Story: ${storyId} of ${epicId}`;
const closeEpic = (text) => addResultLine(landStory(text)).replace(OPEN_STATE, LANDED_STATE);
const addSecondStory = (text, dependency = FIRST_STORY_ID) => text.replace(/^- S1 \|.*$/m, (firstRow) =>
  `${firstRow}${LINE_FEED}- S2 | Greet twice | depends-on: ${dependency} | owns: ${SECOND_STORY_MODULE} | shared: none | state: planned`);
const shareModule = (text) => text.replace(NO_SHARED_FILE, `shared: ${SHARED_MODULE}`);
const keepText = (text) => text;
const leaveProject = () => {};

const createProject = (cell, { epic: epicValues = {}, task: taskValues = {}, plan: planPath = PLAN, title }) => {
  const repository = makeRepository(`${LABEL_PREFIX}${cell}`);
  const { EPIC_ID: epicId } = { ...EPIC_VALUES, ...epicValues };
  const write = repository.writeFile;
  const renderPlanText = (planValues = {}) => {
    const text = renderPlan({ story: composeStoryLine(FIRST_STORY_ID, epicId), ...planValues });
    return title === undefined ? text : text.replace(PLAN_TITLE, () => `${PLAN_TITLE_START}${title}`);
  };
  return {
    repository, planPath, write, renderPlanText,
    locate: (path) => join(repository.directory, path),
    writeEpic: (text = renderEpic(epicValues)) => write(composeEpicPath(epicId), text),
    writePlan: (planValues) => write(planPath, renderPlanText(planValues)),
    writePrompt: (rowId, promptValues = {}) => write(composePromptPath(planPath, rowId),
      renderPrompt({ PLAN_PATH: planPath, ...PROMPT_VALUES_BY_ROW[rowId], ...taskValues, ...promptValues })),
    // The module is on disk and not in the base commit, so adding it makes the index differ from HEAD.
    stageModule: () => repository.checkGit([GIT_ADD_COMMAND, '--', MODULE]),
  };
};

const buildS1 = (project) => project.writeEpic();
const buildS2 = (project) => {
  project.writeEpic();
  project.writePlan();
};
const writeFirstPrompt = (project) => project.writePrompt(FIRST_ROW_ID);
const extendS1 = (extend) => (project) => {
  buildS1(project);
  extend(project);
};
const extendS2 = (extend) => (project) => {
  buildS2(project);
  extend(project);
};
const writeSharedNamePlans = (project, changeEpic = keepText) => {
  project.writeEpic(changeEpic(addSecondStory(renderEpic(), NO_DEPENDENCY)));
  project.writePlan({ row: PREFIXED_ROW });
  project.write(PREFIX_PLAN, project.renderPlanText({ story: composeStoryLine(SECOND_STORY_ID), row: SECOND_STORY_ROW }));
};
const makeLeftoverBuilder = (epicText, extend = leaveProject) => (project) => {
  project.writeEpic(epicText);
  project.writePlan();
  extend(project);
};
const makeLedgerBuilder = (row, extend = leaveProject) => (project) => {
  project.writeEpic();
  project.writePlan({ row });
  extend(project);
};
const makeFailingLeftoverBuilder = ({ epicText, failingStory, extend }) => makeLeftoverBuilder(epicText, (project) => {
  writeFirstPrompt(project);
  project.write(OTHER_PLAN, renderPlan({ story: failingStory, row: OLD_FORM_ROW }));
  extend(project);
});

const landedEpic = landStory(renderEpic());
const closedEpic = closeEpic(renderEpic());
const halfLandedEpic = landStory(addSecondStory(renderEpic()));
const writeOtherLandedEpic = (project) =>
  project.write(composeEpicPath(OTHER_EPIC_VALUES.EPIC_ID), landStory(renderEpic(OTHER_EPIC_VALUES)));
const twoEpicsLeftover = { epicText: landedEpic, failingStory: composeStoryLine(FIRST_STORY_ID, OTHER_EPIC_VALUES.EPIC_ID) };

const cellBuilders = {
  'E1-absent': leaveProject,
  'E1-empty': (project) => mkdirSync(project.locate(EPICS_DIRECTORY), { recursive: true }),
  E2: (project) => project.writeEpic(epicTemplate),
  E3: buildS1,
  E4: (project) => project.writeEpic(landedEpic),
  E5: (project) => project.writeEpic(closedEpic),
  'E4-shared': (project) => {
    project.write(SHARED_MODULE, renderLines(['shared']));
    project.writeEpic(landedEpic);
    for (const epicValues of [OTHER_EPIC_VALUES, THIRD_EPIC_VALUES]) {
      project.write(composeEpicPath(epicValues.EPIC_ID), shareModule(renderEpic(epicValues)));
    }
  },
  'epic-crlf': (project) => project.writeEpic(renderEpic().replaceAll(LINE_FEED, `${CARRIAGE_RETURN}${LINE_FEED}`)),
  'standin-scratch': (project) => project.write(composeEpicPath(SCRATCH_EPIC), renderEpic({ EPIC_ID: SCRATCH_EPIC })),
  'standin-dotted': (project) => project.write(composeEpicPath(DOTTED_EPIC), renderEpic({ EPIC_ID: DOTTED_EPIC })),
  'E5-foreign': (project) => {
    project.writeEpic(closedEpic);
    project.writePlan({ story: NO_STORY_LINE, next: composeStoryLine(FIRST_STORY_ID) });
  },
  S1: buildS1,
  S2: buildS2,
  S3: makeLedgerBuilder(TWO_ROW_LEDGER, writeFirstPrompt),
  S4: extendS2(writeFirstPrompt),
  'S2-docs-row': makeLedgerBuilder(`${DOCS_ROW}${LINE_FEED}${MODULE_ROW}`),
  'S4-docs-only': makeLedgerBuilder(DOCS_ROW),
  'S4-sweep': makeLedgerBuilder(SWEEP_ROW, (project) => project.writePrompt(FIRST_ROW_ID, { ROW_LINE: SWEEP_ROW })),
  // Plans the plan check refuses — a create row whose file exists, an unreadable source-size record: the guide
  // judges no plan, so each stands at S2.
  'plan-refused-premint': makeLedgerBuilder(MODULE_ROW.replace('| modify |', '| create |')),
  'plan-facts-refused': extendS2((project) => project.write(SIZE_RECORD, renderLines([NOT_JSON_LINE]))),
  // A brief an earlier kit left and a prompt under another plan's name: neither is the row's prompt.
  'prompt-offname': extendS2((project) => {
    project.write(EARLIER_BRIEF, renderPrompt());
    project.write(composePromptPath(OTHER_PLAN, FIRST_ROW_ID), renderPrompt());
  }),
  'E3-leftover': makeLeftoverBuilder(halfLandedEpic),
  'E3-leftover-staged': makeLeftoverBuilder(halfLandedEpic, (project) => project.stageModule()),
  'E4-leftover': makeLeftoverBuilder(landedEpic, (project) => {
    project.writePrompt(FIRST_ROW_ID);
    project.stageModule();
  }),
  'E5-leftover': makeLeftoverBuilder(closedEpic, writeFirstPrompt),
  'leftover-barrier': makeLeftoverBuilder(landedEpic, (project) => {
    project.write(composeEpicPath(OTHER_EPIC_VALUES.EPIC_ID), renderEpic(OTHER_EPIC_VALUES));
    project.write(composeEpicPath(THIRD_EPIC_VALUES.EPIC_ID), landStory(renderEpic(THIRD_EPIC_VALUES)));
  }),
  'store-refused': (project) => project.write(EPICS_DIRECTORY, renderLines([NOT_A_DIRECTORY_LINE])),
  'entry-unreadable': extendS1((project) => {
    project.write(LOCKED_EPIC, renderEpic({ EPIC_ID: LOCKED_EPIC_ID }));
    chmodSync(project.locate(LOCKED_EPIC), NO_PERMISSIONS);
  }),
  'entry-non-regular': extendS1((project) => symlinkSync(EPIC_LINK_TARGET, project.locate(LINKED_EPIC))),
  'sibling-unclosed': extendS1((project) => project.write(NOTES_PATH, renderLines(['---', 'type: note']))),
  'sibling-field': extendS1((project) => project.write(NOTES_PATH,
    renderLines(['---', 'type: note', 'type: note', '---', '', NOTES_LINE]))),
  'plans-unreadable': extendS1((project) => project.write(PLANS_DIRECTORY, renderLines([NOT_A_DIRECTORY_LINE]))),
  'two-plans': extendS2((project) => project.write(COPIED_PLAN, project.renderPlanText())),
  'standin-epic': (project) => project.write(EPIC_STAND_IN, renderLines([NOTES_LINE])),
  'standin-plan': extendS1((project) => project.write(PLAN_STAND_IN, renderLines([NOTES_LINE]))),
  'plan-unreadable': extendS2((project) => writeFileSync(project.locate(project.planPath), Buffer.from(INVALID_TEXT_BYTES))),
  'plan-unparseable': extendS2((project) => project.write(project.planPath,
    project.renderPlanText().replace(CLEANUP_HEADING, `${FENCE}${LINE_FEED}${CLEANUP_HEADING}`))),
  'plan-two-stories': (project) => {
    project.writeEpic(halfLandedEpic);
    project.writePlan({ story: [FIRST_STORY_ID, SECOND_STORY_ID].map((storyId) => composeStoryLine(storyId)).join(LINE_FEED) });
  },
  'plan-no-row': makeLedgerBuilder(MODULE_ROW.slice(0, MODULE_ROW.lastIndexOf(FIELD_SEPARATOR))),
  'empty-ledger': makeLedgerBuilder(''),
  'missing-verification': extendS1((project) => project.write(project.planPath,
    project.renderPlanText().replace(`${VERIFICATION_HEADING}${LINE_FEED}`, ''))),
  'mixed-ledger': makeLedgerBuilder(`${MODULE_ROW}${LINE_FEED}${OLD_FORM_ROW}`, writeFirstPrompt),
  'ledger-with-total': makeLedgerBuilder(`${MODULE_ROW}${LINE_FEED}${TOTAL_LINE}`),
  'leftover-one-failing-plan': makeFailingLeftoverBuilder({
    epicText: landStory(halfLandedEpic), failingStory: composeStoryLine(SECOND_STORY_ID), extend: leaveProject,
  }),
  'leftover-two-epics-differing-index': makeFailingLeftoverBuilder({ ...twoEpicsLeftover, extend: (project) => {
    writeOtherLandedEpic(project);
    project.stageModule();
  } }),
  'leftover-two-epics-equal-index': makeFailingLeftoverBuilder({ ...twoEpicsLeftover, extend: writeOtherLandedEpic }),
  'prompt-unreadable': extendS2((project) => {
    project.writePrompt(FIRST_ROW_ID);
    chmodSync(project.locate(composePromptPath(project.planPath, FIRST_ROW_ID)), NO_PERMISSIONS);
  }),
  'prompt-non-regular': extendS2((project) => symlinkSync(PROMPT_LINK_TARGET,
    project.locate(composePromptPath(project.planPath, FIRST_ROW_ID)))),
  'prompt-shared-name': (project) => writeSharedNamePlans(project),
  'prompt-gap': makeLedgerBuilder(TWO_ROW_LEDGER, (project) => project.writePrompt(SECOND_ROW_ID)),
  'leftover-two-epics': makeLeftoverBuilder(landedEpic, (project) => {
    writeOtherLandedEpic(project);
    project.write(OTHER_PLAN, project.renderPlanText({ story: twoEpicsLeftover.failingStory }));
    project.stageModule();
  }),
  'leftover-unborn': makeLeftoverBuilder(landedEpic, (project) => project.repository.checkGit(DELETE_HEAD_ARGUMENTS)),
  'index-unreadable': makeLeftoverBuilder(landedEpic, (project) => writeFileSync(project.locate(INDEX_FILE), BROKEN_INDEX)),
  // A landed plan whose prompt name another plan derives: its leftover would remove the other plan's prompt.
  'leftover-shared-name': (project) => {
    writeSharedNamePlans(project, landStory);
    project.write(SHARED_PROMPT, renderPrompt());
  },
  'residual-epic': (project) => project.writeEpic(renderEpic({ INTENT: INTENT_PLACEHOLDER })),
  'residual-prompt': (project) => {
    project.writeEpic();
    project.writePlan({ next: PLAN_PLACEHOLDER_STEP });
    project.writePrompt(FIRST_ROW_ID, { SCENARIO_LINE: SCENARIO_PLACEHOLDER });
  },
  'head-unborn': (project) => project.repository.checkGit(DELETE_HEAD_ARGUMENTS),
  // HEAD's commit object corrupt: rev-parse exits 128, a refusal, never the unborn HEAD's absent answer.
  'head-unreadable': extendS1((project) => {
    const objectName = project.repository.checkGit([GIT_REVISION_COMMAND, GIT_HEAD]);
    const objectPath = project.locate(posix.join(OBJECTS_DIRECTORY,
      objectName.slice(0, OBJECT_DIRECTORY_LENGTH), objectName.slice(OBJECT_DIRECTORY_LENGTH)));
    chmodSync(objectPath, WRITABLE_FILE);
    writeFileSync(objectPath, BROKEN_OBJECT);
  }),
};

// The options { epic, task, plan, title } override the rendered epic's and prompts' values, the plan's path and its title.
export const makeStageRepository = (cell, options = {}) => {
  const buildCell = cellBuilders[cell];
  if (buildCell === undefined) throw new Error(`unknown tier-guide cell: ${cell}`);
  const project = createProject(cell, options);
  try {
    project.write(MODULE, renderLines([MODULE_LINE]));
    buildCell(project);
  } catch (error) {
    project.repository.remove();
    throw error;
  }
  return project.repository;
};
