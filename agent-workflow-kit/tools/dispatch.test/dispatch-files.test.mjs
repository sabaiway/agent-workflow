import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { EMPTY_TEXT, LINE_FEED, SPACE } from '../../../scripts/testing/process-text/index.mjs';
import { DISPATCH_CONTRACT_HEADER } from '../../../codex-cli-bridge/bin/codex-wrapper-vocabulary.test.mjs';
import {
  AI_DIRECTORY, ALPHA_STEM, BASE_PATH, EMPTY_LIST, FIRST_BRIEF, FIRST_CHANGE, FIRST_SOURCE, PATH_SEPARATOR,
  PLANS_PREFIX, REFUSAL_EXIT, REFUSAL_SEPARATOR, SECOND_BRIEF, SECOND_CHANGE, SECOND_SOURCE, STEP_CLASS,
  freezeFixture, FIXTURE_PLAN_STEM,
} from './harness.test.mjs';

const SYNTHETIC_PLAN = '# Synthetic plan\n';
const MARKDOWN_SUFFIX = '.md';
export const makePlanPath = (stem) => PLANS_PREFIX + stem + MARKDOWN_SUFFIX;
export const fixturePlan = makePlanPath(FIXTURE_PLAN_STEM);
export const alphaPlan = makePlanPath(ALPHA_STEM);
export const writeCheckpointPlan = ({ root }, stem = ALPHA_STEM) =>
  writeFixtureText(root, { relativePath: makePlanPath(stem), text: SYNTHETIC_PLAN });

export const RETRY_CAP = 2;
export const FIRST_ATTEMPT = 0;
export const FIRST_RETRY = 1;
export const CONTRACT_VEHICLE = 'codex-exec';
export const MISSING_CONTRACT_FILENAME = 'nowhere.md';
const REPOSITORY_CONTRACT_KIND = 'repository';
export const CONTRACT_NONCE = 'p3-a1';
const TASK_TITLE_PREFIX = '# Task: ';
const STORY_PREFIX = 'Story: ';
const BRIEF_TITLE = TASK_TITLE_PREFIX + 'fixture task';
const BRIEF_STORY = STORY_PREFIX + 'S1 of FIXTURE-EPIC';
const FIXTURE_ROW = 't1';
export const TEST_GROUP = 'test';
const BRIEF_BULLET = '- ';
const TAG_SEPARATOR = ' :: ';
export const formatBullet = (text) => BRIEF_BULLET + text;
export const formatTaggedLine = ([text, tag]) => formatBullet(text + TAG_SEPARATOR + tag);
export const GROUPING_FIELD_NAME = 'Grouping';
export const BRIEF_FIELDS = Object.freeze({ plan: 'Plan: ', row: 'Row: ', grouping: GROUPING_FIELD_NAME + ': ', files: 'Files:' });
const defaultAcceptance = Object.freeze([formatTaggedLine(['node --test fixture.test.mjs', 'green'])]);
const defaultNegativeCases = Object.freeze([formatBullet('none')]);
const defaultReads = Object.freeze([formatBullet(BASE_PATH)]);
export const HEADING_PREFIX = '## ';
export const BRIEF_HEADINGS = Object.freeze({
  slice: HEADING_PREFIX + 'Slice', reads: HEADING_PREFIX + 'Reads', acceptance: HEADING_PREFIX + 'Acceptance',
  negative: HEADING_PREFIX + 'Negative cases',
});
const SECTION_BREAK = LINE_FEED + LINE_FEED;
const STANDARD_BRIEF = 'standard';
export const MISSING_STORY_BRIEF = 'missing-story';
export const MISSING_SLICE_BRIEF = 'missing-slice';
export const MISSING_GROUPING_BRIEF = 'missing-grouping';
const MISSING_READS_BRIEF = 'missing-reads';
export const MISSING_READS = Object.freeze({ kind: MISSING_READS_BRIEF });
export const DOUBLED_READS_BRIEF = 'doubled-reads';
export const ACCEPTANCE_BEFORE_READS_BRIEF = 'acceptance-before-reads';
export const RAW_FILE_LINES_BRIEF = 'raw-file-lines';

const briefVariants = Object.freeze({
  [STANDARD_BRIEF]: (sections) => sections,
  [MISSING_STORY_BRIEF]: ([[title], ...sections]) => [[title], ...sections],
  [MISSING_SLICE_BRIEF]: ([title, , ...sections]) => [title, ...sections],
  [MISSING_GROUPING_BRIEF]: ([title, slice, ...sections]) => [title, slice.filter((line) => !line.startsWith(BRIEF_FIELDS.grouping)), ...sections],
  [MISSING_READS_BRIEF]: ([title, slice, , ...sections]) => [title, slice, ...sections],
  [DOUBLED_READS_BRIEF]: ([title, slice, reads, ...sections]) => [title, slice, reads, reads, ...sections],
  [ACCEPTANCE_BEFORE_READS_BRIEF]: ([title, slice, reads, acceptance, negative]) => [title, slice, acceptance, reads, negative],
  [RAW_FILE_LINES_BRIEF]: ([title, slice, ...sections], fileLines) => [title, [...slice.filter((line) => !line.startsWith(BRIEF_BULLET)), ...fileLines], ...sections],
});

const renderTaskBrief = ({
  kind = STANDARD_BRIEF, title = BRIEF_TITLE, story = BRIEF_STORY, plan = fixturePlan, row = FIXTURE_ROW, grouping = TEST_GROUP,
  files = EMPTY_LIST, fileLines = EMPTY_LIST, reads = defaultReads, acceptance = defaultAcceptance,
  negative = defaultNegativeCases, extraSections = EMPTY_LIST,
} = {}) => {
  if (!Object.hasOwn(briefVariants, kind)) throw new Error(`unknown task brief kind: ${String(kind)}`);
  const slice = [BRIEF_HEADINGS.slice, BRIEF_FIELDS.plan + plan, BRIEF_FIELDS.row + row, BRIEF_FIELDS.grouping + grouping, BRIEF_FIELDS.files];
  const renderedFiles = files.map(formatTaggedLine);
  const sections = [[title, story], [...slice, ...renderedFiles], [BRIEF_HEADINGS.reads, ...reads],
    [BRIEF_HEADINGS.acceptance, ...acceptance], [BRIEF_HEADINGS.negative, ...negative]];
  const variant = briefVariants[kind](sections, fileLines);
  return [...variant, ...extraSections].map((lines) => lines.join(LINE_FEED)).join(SECTION_BREAK) + LINE_FEED;
};

export const writeTaskBrief = (workspace, { relativePath, ...fields }) =>
  writeFixtureText(workspace.root, { relativePath, text: renderTaskBrief(fields) });

export const makeTestFileEntries = (paths) => paths.map((path) => [path, TEST_GROUP]);

export const FIRST_SOURCE_PATHS = Object.freeze([FIRST_SOURCE]);
export const SECOND_TASK_PATHS = Object.freeze([SECOND_SOURCE]);
export const BOTH_SOURCE_PATHS = Object.freeze([FIRST_SOURCE, SECOND_SOURCE]);

export const writeTaskPair = (workspace, { plan = fixturePlan, firstPaths = FIRST_SOURCE_PATHS, secondPaths = SECOND_TASK_PATHS } = {}) => {
  writeTaskBrief(workspace, { relativePath: FIRST_BRIEF, plan, files: makeTestFileEntries(firstPaths) });
  writeTaskBrief(workspace, { relativePath: SECOND_BRIEF, plan, files: makeTestFileEntries(secondPaths) });
};

const CONTRACT_DIRECTORY_PREFIX = 'dispatch-contract-';
export const CONTRACT_FILENAME = 'dispatch.md';
export const REPOSITORY_CONTRACT_DESTINATION = Object.freeze({
  kind: REPOSITORY_CONTRACT_KIND, relativePath: CONTRACT_FILENAME,
});
export const FENCE = '```';
export const CONTRACT_FENCE = FENCE + DISPATCH_CONTRACT_HEADER;
export const formatFencedBlock = (infoString, body) => [FENCE + infoString, body, FENCE, EMPTY_TEXT].join(LINE_FEED);
const CONTRACT_FIELDS = Object.freeze({
  schema: 1,
  stepClass: STEP_CLASS,
  vehicle: Object.freeze({ requested: CONTRACT_VEHICLE, selected: CONTRACT_VEHICLE }),
  scope: 'write the requested file',
  inputs: 'the current tree',
  acceptance: 'the file matches the brief',
  returnShape: 'a diff and report',
  producerContract: 'record the returned artifacts',
  deadlineS: 900,
});

export const makeDispatchContract = ({ nonce, retryIndex = FIRST_ATTEMPT, fields }) => ({
  ...CONTRACT_FIELDS, nonce, retry: { cap: RETRY_CAP, index: retryIndex }, ...fields,
});

export const CONTRACT_IDENTITY = Object.freeze({ nonce: CONTRACT_NONCE });
export const dispatchContract = freezeFixture(makeDispatchContract(CONTRACT_IDENTITY));

const TEMPORARY_CONTRACT_KIND = 'temporary';
export const TEMPORARY_CONTRACT = Object.freeze({ kind: TEMPORARY_CONTRACT_KIND });

export const renderContractBody = (body) => formatFencedBlock(DISPATCH_CONTRACT_HEADER, body);

export const renderDispatchContract = (contract) => renderContractBody(JSON.stringify(contract));

const contractWriters = Object.freeze({
  [REPOSITORY_CONTRACT_KIND]: (workspace, { relativePath, text }) => {
    writeFixtureText(workspace.root, { relativePath, text });
    return join(workspace.root, relativePath);
  },
  [TEMPORARY_CONTRACT_KIND]: (workspace, { text }) => {
    const path = join(mkdtempSync(join(workspace.gitDirectory, CONTRACT_DIRECTORY_PREFIX)), CONTRACT_FILENAME);
    writeFileSync(path, text);
    return path;
  },
});

export const writeDispatchContract = (workspace, { contract, destination = TEMPORARY_CONTRACT }) => {
  const text = renderDispatchContract(contract);
  return contractWriters[destination.kind](workspace, { ...destination, text });
};

export const WIDGET_MODULE = 'src/widget.mjs';
export const WIDGET_TEST = 'src/widget.test.mjs';
export const WIDGET_READ = AI_DIRECTORY + PATH_SEPARATOR + 'contract.md';
const WIDGET_STORY = STORY_PREFIX + 'S23 of SYNTHETIC-WIDGETS';
export const DIFFERENT_WIDGET_STORY = STORY_PREFIX + 'S24 of SYNTHETIC-WIDGETS';
const WIDGET_ROW = 'M1';
export const UNKNOWN_WIDGET_ROW = 'absent-row';
export const IMPLEMENTATION_GROUP = 'impl';
export const PIN_GROUP = 'pin';
export const GROUP_SEPARATOR = ', ';
const GROUP_ORDER = Object.freeze([TEST_GROUP, IMPLEMENTATION_GROUP, PIN_GROUP]);
export const widgetFiles = freezeFixture([[WIDGET_TEST, TEST_GROUP], [WIDGET_MODULE, IMPLEMENTATION_GROUP]]);
export const widgetSources = freezeFixture([WIDGET_MODULE, WIDGET_TEST].map((relativePath) => ({ relativePath, text: FIRST_CHANGE })));
const WIDGET_READ_TEXT = '# Synthetic contract\n';
const REVISED_WIDGET_READ = '# Revised contract\n';
const WIDGET_VERIFICATION = `node --check ${WIDGET_MODULE}`;
export const WIDGET_ACCEPTANCE_OUTCOME = 'exits 0';
const widgetReadLines = Object.freeze([formatBullet(WIDGET_READ)]);
const widgetAcceptance = Object.freeze([formatTaggedLine([WIDGET_VERIFICATION, WIDGET_ACCEPTANCE_OUTCOME])]);
const widgetNegativeCases = Object.freeze([formatTaggedLine(['wrong row', 'refuses row'])]);
export const WIDGET_CHANGE = 'Revise the widget';
const WIDGET_TITLE = TASK_TITLE_PREFIX + WIDGET_CHANGE;
const ANCHOR_LINE = ':1';
const LEDGER_SEPARATOR = ' | ';
const WIDGET_PLAN_HEADINGS = Object.freeze({ title: '# Plan: Synthetic widget revision', goal: HEADING_PREFIX + 'Goal and boundary',
  ledger: HEADING_PREFIX + 'Module ledger', verification: HEADING_PREFIX + 'Verification',
  cleanup: HEADING_PREFIX + 'Phase: Cleanup', next: HEADING_PREFIX + 'Next steps' });
const WIDGET_PLAN_BOUNDARY = 'Outcome: revise the widget. Governing spec: not adopted. Non-goals: unrelated files.';
const widgetCleanup = formatBullet('Remove the temporary plan.');
const widgetNextStep = formatBullet('None.');
const MODIFY_OPERATION = 'modify';
export const LEGACY_BUDGET = 100;
export const BUDGET_HEADING = HEADING_PREFIX + 'Budget';
export const makeBudgetSection = (paths) =>
  Object.freeze([BUDGET_HEADING, ...paths.map((path) => formatTaggedLine([path, LEGACY_BUDGET]))]);
export const formatLedgerRow = ({ row, path, change, columns = EMPTY_LIST, anchor = path }) =>
  [row, MODIFY_OPERATION, path, change, ...columns, anchor + ANCHOR_LINE].join(LEDGER_SEPARATOR);
export const makeWidgetLedgerRow = (fields) =>
  formatLedgerRow({ row: WIDGET_ROW, path: WIDGET_MODULE, change: WIDGET_CHANGE, ...fields });

const renderWidgetPlan = ({ story = WIDGET_STORY, rows = [makeWidgetLedgerRow()] } = {}) => [
  WIDGET_PLAN_HEADINGS.title, WIDGET_PLAN_HEADINGS.goal, story, WIDGET_PLAN_BOUNDARY, WIDGET_PLAN_HEADINGS.ledger, ...rows,
  WIDGET_PLAN_HEADINGS.verification, formatBullet(WIDGET_VERIFICATION + SPACE + WIDGET_ACCEPTANCE_OUTCOME),
  WIDGET_PLAN_HEADINGS.cleanup, widgetCleanup, WIDGET_PLAN_HEADINGS.next, widgetNextStep,
].join(SECTION_BREAK) + LINE_FEED;

const makeWidgetBriefFields = ({ files = widgetFiles, ...fields } = {}) => ({
  title: WIDGET_TITLE, story: WIDGET_STORY, row: WIDGET_ROW, reads: widgetReadLines, acceptance: widgetAcceptance,
  negative: widgetNegativeCases, files, grouping: GROUP_ORDER.filter((tag) => files.some(([, fileTag]) => tag === fileTag)).join(GROUP_SEPARATOR),
  ...fields,
});
export const renderWidgetBrief = (fields) => renderTaskBrief(makeWidgetBriefFields(fields));
export const writeWidgetBrief = (workspace, { relativePath = FIRST_BRIEF, ...fields } = {}) =>
  writeTaskBrief(workspace, { relativePath, ...makeWidgetBriefFields(fields) });
export const readWidgetBrief = ({ root }) => readFileSync(join(root, FIRST_BRIEF));

export const writeWidgetPlan = ({ root }, { relativePath = fixturePlan, ...fields } = {}) =>
  writeFixtureText(root, { relativePath, text: renderWidgetPlan(fields) });

export const appendWidgetPlanLine = ({ root }) => appendFileSync(join(root, fixturePlan), LINE_FEED);
const WIDGET_READ_PATHS = Object.freeze([WIDGET_READ]);
export const writeWidgetReads = ({ root }, paths) => {
  for (const relativePath of paths) writeFixtureText(root, { relativePath, text: WIDGET_READ_TEXT });
};
export const writeWidgetDocuments = (workspace, { plan, brief, readPaths = WIDGET_READ_PATHS } = {}) => {
  writeWidgetReads(workspace, readPaths);
  writeWidgetPlan(workspace, plan);
  writeWidgetBrief(workspace, brief);
};
export const reviseWidgetRead = ({ root }) => writeFixtureText(root, { relativePath: WIDGET_READ, text: REVISED_WIDGET_READ });
export const reviseWidgetModule = ({ root }) => writeFixtureText(root, { relativePath: WIDGET_MODULE, text: SECOND_CHANGE });

const ATTEMPT_SUFFIX = '-a0';
const FIRST_CHARACTER = 0;
export const widgetAttemptPath = FIRST_BRIEF.slice(FIRST_CHARACTER, -MARKDOWN_SUFFIX.length) + ATTEMPT_SUFFIX + MARKDOWN_SUFFIX;
export const BRIEF_REFUSALS = Object.freeze({ shape: 'shape', grouping: 'grouping', row: 'row', story: 'story', reads: 'reads',
  binding: 'binding', plan: 'binding-plan', read: 'binding-read', checkpoint: 'binding-checkpoint', stale: 'checkpoint-stale',
  head: 'head', boundHead: 'binding-head', dispatch: 'dispatch-inputs', environment: 'environment', noCheckpoint: 'no-checkpoint', stem: 'stem' });
export const HEADING_FAULTS = Object.freeze({ foreign: 'is foreign', repeated: 'is repeated', absent: 'is absent' });
export const formatHeadingDetail = (heading, fault) => `heading ${heading} ${fault}`;
const REFUSAL_NAME_PATTERN = /^[a-z]+(?:-[a-z]+)*$/u;
const SINGLE_REASON_LINE = /^[^\r\n]+$/u;
const UNDEFINED_DETAIL = 'undefined';

const assertBriefRefusalReason = (reason, name) => {
  assert.match(name, REFUSAL_NAME_PATTERN);
  assert.match(reason, SINGLE_REASON_LINE);
  const prefix = name + REFUSAL_SEPARATOR;
  assert.ok(reason.startsWith(prefix), reason);
  const detail = reason.slice(prefix.length);
  assert.ok(detail.trim(), reason);
  assert.ok(!detail.includes(UNDEFINED_DETAIL), reason);
  return detail;
};

export const assertBriefRefusal = (outcome, name) => {
  assert.equal(outcome.code, REFUSAL_EXIT, outcome.stderr);
  assert.equal(outcome.stdout, EMPTY_TEXT);
  assert.ok(outcome.stderr.endsWith(LINE_FEED), outcome.stderr);
  return assertBriefRefusalReason(outcome.stderr.slice(FIRST_CHARACTER, -LINE_FEED.length), name);
};

export const assertShapeRefusal = (parsed, detailPattern) => {
  assert.deepEqual([parsed.ok, parsed.code], [false, REFUSAL_EXIT]);
  assert.match(assertBriefRefusalReason(parsed.reason, BRIEF_REFUSALS.shape), detailPattern);
};
export const SHA256_PREFIX = 'sha256:';
const ATTEMPT_INPUT_PREFIX = 'Read ';
const ATTEMPT_DIGEST_SEPARATOR = ' at ';
export const writeWidgetAttempt = (workspace, { brief = FIRST_BRIEF, digest, relativePath = widgetAttemptPath }) =>
  writeDispatchContract(workspace, {
    contract: makeDispatchContract({ nonce: CONTRACT_NONCE, fields: { inputs: ATTEMPT_INPUT_PREFIX + brief + ATTEMPT_DIGEST_SEPARATOR + SHA256_PREFIX + digest } }),
    destination: { kind: REPOSITORY_CONTRACT_KIND, relativePath },
  });
