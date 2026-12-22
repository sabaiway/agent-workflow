import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { execPath } from 'node:process';
import { it } from 'node:test';
import { fileURLToPath, URL } from 'node:url';
import { writeFixtureText } from '../references/scripts/test-support/index.mjs';
import { EMPTY_TEXT, LINE_FEED, SPACE, SUCCESS_EXIT, TEXT_ENCODING } from '../../scripts/testing/process-text/index.mjs';
import { makeEnvironment, makeTemporaryDirectory } from '../../scripts/testing/repository-builders/index.mjs';
import * as taskBrief from './task-brief.mjs';
import {
  ACCEPTANCE_BEFORE_READS_BRIEF, BRIEF_FIELDS, BRIEF_HEADINGS, BRIEF_REFUSALS, DOUBLED_READS_BRIEF,
  DIFFERENT_WIDGET_STORY, FENCE, GROUP_SEPARATOR, HEADING_FAULTS, HEADING_PREFIX, IMPLEMENTATION_GROUP, LEGACY_BUDGET,
  formatBullet, formatHeadingDetail, formatLedgerRow, formatTaggedLine, MISSING_READS, MISSING_STORY_BRIEF, PIN_GROUP,
  RAW_FILE_LINES_BRIEF, SHA256_PREFIX, TEST_GROUP, UNKNOWN_WIDGET_ROW, WIDGET_ACCEPTANCE_OUTCOME, WIDGET_MODULE,
  WIDGET_READ, WIDGET_TEST, appendWidgetPlanLine, assertBriefRefusal, assertShapeRefusal, fixturePlan, makePlanPath,
  makeWidgetLedgerRow, readWidgetBrief, renderWidgetBrief, reviseWidgetModule, reviseWidgetRead, widgetAttemptPath,
  widgetFiles, widgetSources, writeWidgetAttempt, writeWidgetBrief, writeWidgetDocuments, writeWidgetPlan,
  writeWidgetReads, formatFencedBlock,
} from './dispatch.test/dispatch-files.test.mjs';
import {
  AI_DIRECTORY, BASE_PATH, BETA_STEM, CODE_AND_TRIAGE, COMMITTED_KIND, EMPTY_LIST, FIRST_BRIEF, FIRST_CHANGE,
  PATH_SEPARATOR, SECOND_BRIEF, SECOND_CHANGE, UNBORN_SHAPE, USAGE_EXIT, FUNCTION_TYPE, assertSuccess, freezeFixture,
  hashBytes, loadDispatchWorkspace, makeCheckpointFixture, makeLiteralPattern, makeTextStartPattern,
  makePlainDirectory, assertExitReasons, normalizeSpawnOutcome,
} from './dispatch.test/harness.test.mjs';
import {
  LOCAL_EXCLUDE, NEXT_CHECKPOINT, advanceHead, readCheckpointState, readHeadCommit, snapshotTree, writeCheckpointExclude,
} from './dispatch.test/repository-tree.test.mjs';
import { MALFORMED_LEDGER_LINE } from './dispatch.test/ledger-records.test.mjs';
import {
  CHECK_VERB, DISPATCH_FILE_FLAG, PLAN_FLAG, PRUNE_VERB, STAMP_VERB, widgetAttemptFlags, degradeDispatch, mintWidgetCheckpoint, openTask,
  registerWave, runCheckpoint, runTaskBrief, runWidgetBriefWithoutWrite,
} from './dispatch.test/verb-drivers.test.mjs';
import { RECURSIVE } from './ensure.test/harness.test.mjs';

const BRIEF_ENTRY_MODULE = './task-brief.mjs';
const briefEntryPath = fileURLToPath(new URL(BRIEF_ENTRY_MODULE, import.meta.url));
const BRIEF_EXPORT_NAMES = Object.freeze(['main', 'parseBrief', 'stampBrief', 'checkBrief']);
const BINDING_INFO = 'aw-task-binding';
const EVERY_LINE_FLAGS = 'gmu';
const BLANKS = '[ \\t]*';
const FENCE_START = '^' + FENCE + '`*';
const fenceLinePattern = new RegExp(FENCE_START + '.*$', EVERY_LINE_FLAGS);
const BINDING_BODY = '\\r?\\n([^\\r\\n]+)\\r?\\n';
const FENCE_END = BLANKS + '(?:\\r?\\n|$)';
const bindingPattern = new RegExp(
  FENCE_START + BLANKS + BINDING_INFO + BLANKS + BINDING_BODY + FENCE_START + FENCE_END, EVERY_LINE_FLAGS,
);
const BINDING_FENCE_COUNT = 2;
const SINGLE_BINDING = 1;
const BINDING_SCHEMA = 1;
const ABSENT_COUNT = 0;
const DIGEST_LINE = 'task-brief digest ';
const USAGE_TEXT = /^usage: task-brief /u;
const MALFORMED_LEDGER = /malformed|JSON|line/iu;
const ACCEPTANCE_WITH_DETAIL = WIDGET_ACCEPTANCE_OUTCOME + ' with valid syntax';
const OTHER_TEST_ROW = 'T2';
const TEST_ROW = 'T1';
const PIN_ROW = 'P1';
const SWEEP_ROW = 'W1';
const UNKNOWN_GROUP = 'unknown';
const REVERSED_GROUPING = IMPLEMENTATION_GROUP + GROUP_SEPARATOR + TEST_GROUP;
const NESTED_TEST = 'src/widget.test/basic.test.mjs';
const ANCHOR = 'src/anchor.mjs';
const PIN = 'agent-workflow-kit/test/package-content.test.mjs';
const OTHER = 'src/other.mjs';
const OTHER_TEST = 'src/other.test.mjs';
const ESCAPED_TEST = 'src/widget.test/../../other.mjs';
const ROOT_OTHER = 'other.mjs';
const SWEEP = 'src/sweep/*.mjs';
const SWEEP_FILE = 'src/sweep/one.mjs';
const SWEEP_OTHER = 'src/sweep/two.mjs';
const SWEEP_TEST = 'src/sweep/one.test.mjs';
const SWEEP_OTHER_TEST = 'src/sweep/two.test.mjs';
const EXTRA_READ = AI_DIRECTORY + PATH_SEPARATOR + 'notes.md';
const ADDED_READ = AI_DIRECTORY + PATH_SEPARATOR + 'extra.md';
const BAD_READ = AI_DIRECTORY + PATH_SEPARATOR + 'bad.md';
const BUDGETS_FIELD = 'budgets';
const SIBLING_NONCE = 'sibling-task';
const UNKNOWN_ARGUMENT = 'unknown';
const EXTRA_ARGUMENT = 'extra';
const WORKING_DIRECTORY_READ_ERROR = 'usage read cwd';
const otherPlan = makePlanPath(BETA_STEM);
const READ_PATHS = Object.freeze([WIDGET_READ, EXTRA_READ]);
const SNAPSHOT_READ_PATHS = Object.freeze([...READ_PATHS, ADDED_READ]);
const briefReads = Object.freeze(READ_PATHS.map(formatBullet));
const widgetShape = freezeFixture({ kind: COMMITTED_KIND, files: [...widgetSources,
  ...[NESTED_TEST, ANCHOR, PIN, OTHER, OTHER_TEST, SWEEP_FILE, SWEEP_OTHER].map((relativePath) => ({ relativePath, text: FIRST_CHANGE })),
] });
const otherLedgerRows = Object.freeze([
  { row: TEST_ROW, path: WIDGET_TEST, change: 'Cover the widget' },
  { row: OTHER_TEST_ROW, path: NESTED_TEST, change: 'Cover nested cases' },
  { row: PIN_ROW, path: PIN, change: 'Pin package contents' },
  { row: SWEEP_ROW, path: SWEEP, change: 'Revise sweep members', anchor: ANCHOR },
].map(formatLedgerRow));
const unrelatedTestFiles = freezeFixture([[OTHER_TEST, TEST_GROUP], [WIDGET_MODULE, IMPLEMENTATION_GROUP]]);
const ledgerRows = Object.freeze([makeWidgetLedgerRow({ anchor: ANCHOR }), ...otherLedgerRows]);
const legacyLedgerRows = Object.freeze([makeWidgetLedgerRow({ anchor: ANCHOR, columns: [LEGACY_BUDGET] }), ...otherLedgerRows]);
const grammarRefusals = freezeFixture([
  { name: 'second pin line', reason: BRIEF_REFUSALS.grouping, brief: { row: PIN_ROW, files: [[PIN, PIN_GROUP], [OTHER, PIN_GROUP]] } },
  { name: 'pin on a module row', reason: BRIEF_REFUSALS.grouping, brief: { files: [...widgetFiles, [PIN, PIN_GROUP]] } },
  { name: 'pin row without a pin', reason: BRIEF_REFUSALS.grouping, brief: { row: PIN_ROW, files: [[PIN, TEST_GROUP]] } },
  { name: 'unknown tag', reason: BRIEF_REFUSALS.grouping, brief: { files: [...widgetFiles, [OTHER, UNKNOWN_GROUP]] } },
  { name: 'tag order reversed', reason: BRIEF_REFUSALS.grouping, brief: { grouping: REVERSED_GROUPING } },
  { name: 'tag omitted from Grouping', reason: BRIEF_REFUSALS.grouping, brief: { grouping: IMPLEMENTATION_GROUP } },
  { name: 'unrelated test path beside an impl', reason: BRIEF_REFUSALS.row, brief: { files: unrelatedTestFiles } },
  { name: 'anchor path as impl', reason: BRIEF_REFUSALS.row, brief: { files: [[ANCHOR, IMPLEMENTATION_GROUP]] } },
  { name: 'impl outside the sweep', reason: BRIEF_REFUSALS.row, brief: { row: SWEEP_ROW, files: [[OTHER, IMPLEMENTATION_GROUP]] } },
  { name: 'unknown ledger row', reason: BRIEF_REFUSALS.row, brief: { row: UNKNOWN_WIDGET_ROW } },
  { name: 'absent brief story', reason: BRIEF_REFUSALS.story, brief: { kind: MISSING_STORY_BRIEF } },
  { name: 'unequal stories', reason: BRIEF_REFUSALS.story, brief: { story: DIFFERENT_WIDGET_STORY } },
  { name: 'absent plan story', reason: BRIEF_REFUSALS.story, brief: {}, plan: { story: EMPTY_TEXT } },
]);
const unrelatedSuites = freezeFixture([
  { name: 'unrelated test on a module row', reason: BRIEF_REFUSALS.row, brief: { files: [[OTHER_TEST, TEST_GROUP]] } },
  { name: 'unrelated test on a test-only row', reason: BRIEF_REFUSALS.row, brief: { row: TEST_ROW, files: [[OTHER_TEST, TEST_GROUP]] } },
  { name: 'test for a sibling sweep expansion', reason: BRIEF_REFUSALS.row, brief: { row: SWEEP_ROW, files: [[SWEEP_OTHER_TEST, TEST_GROUP], [SWEEP_FILE, IMPLEMENTATION_GROUP]] } },
]);
const shapeCells = freezeFixture([
  { name: 'doubled Reads section', brief: { kind: DOUBLED_READS_BRIEF }, detail: formatHeadingDetail(BRIEF_HEADINGS.reads, HEADING_FAULTS.repeated) },
  { name: 'Acceptance before Reads', brief: { kind: ACCEPTANCE_BEFORE_READS_BRIEF }, detail: 'headings out of order' },
  { name: 'Files line without separator', brief: { kind: RAW_FILE_LINES_BRIEF, fileLines: [formatBullet(WIDGET_TEST + SPACE + TEST_GROUP),
    formatTaggedLine([WIDGET_MODULE, IMPLEMENTATION_GROUP])] }, detail: `a ${BRIEF_FIELDS.files} line is not` },
]);
const wiredShapeCells = freezeFixture([
  { name: 'check refuses the missing Reads heading', verb: CHECK_VERB, brief: MISSING_READS, reason: BRIEF_REFUSALS.shape },
  { name: 'stamp refuses a malformed brief without writing', verb: STAMP_VERB, brief: MISSING_READS, reason: BRIEF_REFUSALS.shape },
]);
const acceptedSlices = freezeFixture([
  { name: 'co-located directory tests group repeated tags as a set', brief: { files: [[WIDGET_TEST, TEST_GROUP], [NESTED_TEST, TEST_GROUP], [WIDGET_MODULE, IMPLEMENTATION_GROUP]] } },
  { name: 'co-located file on a test-only row', brief: { row: TEST_ROW, files: [[WIDGET_TEST, TEST_GROUP]] } },
  { name: 'co-located directory on a test-only row', brief: { row: OTHER_TEST_ROW, files: [[NESTED_TEST, TEST_GROUP]] } },
  { name: 'exactly one pin on the package-content row', brief: { row: PIN_ROW, files: [[PIN, PIN_GROUP]] } },
  { name: 'impl path from the sweep expansion', brief: { row: SWEEP_ROW, files: [[SWEEP_FILE, IMPLEMENTATION_GROUP]] } },
  { name: 'lone file suite on a module row', brief: { files: [[WIDGET_TEST, TEST_GROUP]] } },
  { name: 'lone directory suite on a module row', brief: { files: [[NESTED_TEST, TEST_GROUP]] } },
  { name: 'lone suite on a sweep row', brief: { row: SWEEP_ROW, files: [[SWEEP_TEST, TEST_GROUP]] } },
]);
const usageCells = freezeFixture([[], [UNKNOWN_ARGUMENT], [STAMP_VERB], [CHECK_VERB], [STAMP_VERB, FIRST_BRIEF, EXTRA_ARGUMENT],
  [CHECK_VERB, FIRST_BRIEF, EXTRA_ARGUMENT], [CHECK_VERB, FIRST_BRIEF, DISPATCH_FILE_FLAG], [STAMP_VERB, FIRST_BRIEF, ...widgetAttemptFlags]]);

const plant = (workspace, { relativePath, text = FIRST_CHANGE }) => writeFixtureText(workspace.root, { relativePath, text });
const readPath = ({ root }, relativePath) => readFileSync(join(root, relativePath));
const readBriefText = (workspace) => readWidgetBrief(workspace).toString(TEXT_ENCODING);
const writeBriefText = (workspace, text) => plant(workspace, { relativePath: FIRST_BRIEF, text });
const editBriefText = (workspace, { from, to }) => writeBriefText(workspace, readBriefText(workspace).replace(from, to));
const writeSliceDocuments = (workspace, { brief, plan } = {}) =>
  writeWidgetDocuments(workspace, { plan: { rows: ledgerRows, ...plan }, brief: { reads: briefReads, ...brief }, readPaths: EMPTY_LIST });
const prepareSnapshotReads = (workspace) => {
  mkdirSync(join(workspace.gitDirectory, dirname(LOCAL_EXCLUDE)), RECURSIVE);
  writeCheckpointExclude(workspace);
  writeWidgetReads(workspace, SNAPSHOT_READ_PATHS);
};
const refuse = (workspace, { reason, ...attempt }) =>
  assertBriefRefusal(runWidgetBriefWithoutWrite(workspace, attempt), reason);
const makeBriefRepository = async (context, shape = widgetShape) => {
  const { makeDispatchWorkspace } = await loadDispatchWorkspace();
  const workspace = makeDispatchWorkspace(context, shape);
  prepareSnapshotReads(workspace);
  writeSliceDocuments(workspace);
  return workspace;
};
const checkRefusalTable = (rows) => async (context) => {
  const workspace = await makeBriefRepository(context);
  const verify = ({ brief, plan, reason, verb }) => {
    writeSliceDocuments(workspace, { brief, plan });
    refuse(workspace, { reason, verb });
  };
  for (const row of rows) await context.test(row.name, () => verify(row));
};

const protectedPaths = Object.freeze([fixturePlan, ...READ_PATHS, ADDED_READ, ...widgetShape.files.map(({ relativePath }) => relativePath)]);
const readProtected = (workspace) => ({
  files: protectedPaths.map((path) => readPath(workspace, path)),
  exclude: readFileSync(join(workspace.gitDirectory, LOCAL_EXCLUDE)),
  checkpoint: readCheckpointState(workspace),
});
const hashBrief = (workspace) => hashBytes(readWidgetBrief(workspace));
const formatBriefDigest = (workspace) => DIGEST_LINE + SHA256_PREFIX + hashBrief(workspace) + LINE_FEED;
const acceptBrief = (workspace, { verb, flags = EMPTY_LIST }) => {
  const before = readWidgetBrief(workspace);
  const protectedState = readProtected(workspace);
  const outcome = assertSuccess(runTaskBrief(workspace, { argumentsList: [verb, FIRST_BRIEF, ...flags] }));
  assert.equal(outcome.stdout, formatBriefDigest(workspace));
  assert.equal(outcome.stderr, EMPTY_TEXT);
  assert.deepEqual(readProtected(workspace), protectedState);
  if (verb === CHECK_VERB) assert.deepEqual(readWidgetBrief(workspace), before);
};
const acceptStamp = (workspace) => acceptBrief(workspace, { verb: STAMP_VERB });
const check = (workspace, flags) => acceptBrief(workspace, { verb: CHECK_VERB, flags });
const findBindings = (workspace) => [...readBriefText(workspace).matchAll(bindingPattern)];
const readBinding = (workspace) => {
  const blocks = findBindings(workspace);
  assert.equal(blocks.length, SINGLE_BINDING);
  const [[, source]] = blocks;
  return JSON.parse(source);
};
const renderBinding = (binding) => LINE_FEED + formatFencedBlock(BINDING_INFO, JSON.stringify(binding));
const editBinding = (workspace, edit) => {
  const [[block]] = findBindings(workspace);
  editBriefText(workspace, { from: block, to: renderBinding(edit(readBinding(workspace))) });
};
const assertBinding = (workspace, treeOid) => {
  const bindPath = (path) => ({ path, sha256: hashBytes(readPath(workspace, path)) });
  assert.equal([...readBriefText(workspace).matchAll(fenceLinePattern)].length, BINDING_FENCE_COUNT);
  assert.deepEqual(readBinding(workspace), { schema: BINDING_SCHEMA, plan: bindPath(fixturePlan),
    reads: READ_PATHS.map(bindPath), checkpoint: treeOid, head: readHeadCommit(workspace) });
};

it('exports the four functions and binding info string', () => {
  for (const name of BRIEF_EXPORT_NAMES) assert.equal(typeof taskBrief[name], FUNCTION_TYPE, name);
  assert.equal(taskBrief.BRIEF_BINDING_INFO_STRING, BINDING_INFO);
});
it('rejects invalid arguments before reading cwd', async (context) => {
  const dependencies = Object.freeze({ get cwd() { assert.fail(WORKING_DIRECTORY_READ_ERROR); } });
  for (const argumentsList of usageCells) await context.test(JSON.stringify(argumentsList), () => {
    const outcome = taskBrief.main(argumentsList, dependencies);
    assertExitReasons(outcome, { code: USAGE_EXIT, reasons: [USAGE_TEXT] });
    assert.equal(outcome.stdout, EMPTY_TEXT);
  });
});
const runBriefEntry = ({ root, environment }, argumentsList) => {
  const outcome = spawnSync(execPath, [briefEntryPath, ...argumentsList], {
    cwd: root, env: makeEnvironment(root, environment), encoding: TEXT_ENCODING,
  });
  assert.ifError(outcome.error);
  return outcome;
};

it('maps usage to exit 2 and stderr in the CLI', (context) => {
  const usage = runBriefEntry(makePlainDirectory(context), EMPTY_LIST);
  assertExitReasons(normalizeSpawnOutcome(usage), { code: USAGE_EXIT, reasons: [USAGE_TEXT] });
  assert.equal(usage.stdout, EMPTY_TEXT);
});
it('parses four headings without budgets', () => {
  const parsed = taskBrief.parseBrief(renderWidgetBrief());
  assert.equal(parsed.ok, true, parsed.reason);
  assert.deepEqual(parsed.body.split(LINE_FEED).filter((line) => line.startsWith(HEADING_PREFIX)), Object.values(BRIEF_HEADINGS));
  assert.equal(Object.hasOwn(parsed, BUDGETS_FIELD), false);
});
it('rejects malformed brief shapes through the parser', async (context) => {
  for (const { name, brief, detail } of shapeCells) await context.test(name, () => {
    assertShapeRefusal(taskBrief.parseBrief(renderWidgetBrief(brief)), makeTextStartPattern(detail));
  });
});
it('refuses invalid grouping, row or story — spec:checkpoint/S7', checkRefusalTable(grammarRefusals));
it('refuses unrelated suites — spec:checkpoint/S11', checkRefusalTable(unrelatedSuites));
it('refuses malformed briefs through check and stamp', checkRefusalTable(wiredShapeCells));

it('prefers invalid ledger row over invalid grouping', async (context) => {
  const workspace = await makeBriefRepository(context);
  writeWidgetBrief(workspace, { grouping: REVERSED_GROUPING, files: unrelatedTestFiles });
  refuse(workspace, { reason: BRIEF_REFUSALS.grouping });
  writeWidgetPlan(workspace, { rows: legacyLedgerRows });
  for (const verb of [STAMP_VERB, CHECK_VERB]) refuse(workspace, { verb, reason: BRIEF_REFUSALS.row });
});

it('checks slices over a minted checkpoint', async (context) => {
  const { template, checkCopy } = await makeCheckpointFixture(context, widgetShape);
  prepareSnapshotReads(template);
  const expectedTree = snapshotTree(template);
  writeSliceDocuments(template);
  const treeOid = mintWidgetCheckpoint(template);
  assert.equal(treeOid, expectedTree);
  await checkCopy('accepts a module slice and judges its absent binding separately', (workspace) => {
    refuse(workspace, { reason: BRIEF_REFUSALS.binding });
    acceptStamp(workspace);
    check(workspace);
  });
  for (const { name, brief } of acceptedSlices) await checkCopy(name, (workspace) => {
    writeWidgetBrief(workspace, { reads: briefReads, ...brief });
    acceptStamp(workspace);
    check(workspace);
  });
  await checkCopy('stamps zero blocks into one closed binding', (workspace) => {
    assert.equal(findBindings(workspace).length, ABSENT_COUNT);
    acceptStamp(workspace);
    assertBinding(workspace, treeOid);
  });
  await checkCopy('check hashes every byte of the stamped brief', (workspace) => {
    acceptStamp(workspace);
    check(workspace);
    const stampedDigest = formatBriefDigest(workspace);
    editBriefText(workspace, { from: WIDGET_ACCEPTANCE_OUTCOME, to: ACCEPTANCE_WITH_DETAIL });
    assert.notEqual(formatBriefDigest(workspace), stampedDigest);
    check(workspace);
  });
  await checkCopy('CLI writes only the stamp digest on success', (workspace) => {
    const outcome = runBriefEntry(workspace, [STAMP_VERB, FIRST_BRIEF]);
    assert.deepEqual([outcome.status, outcome.stdout, outcome.stderr], [SUCCESS_EXIT, formatBriefDigest(workspace), EMPTY_TEXT]);
  });
});

it('refuses stamp before checkpoint zero exists', async (context) =>
  refuse(await makeBriefRepository(context), { verb: STAMP_VERB, reason: BRIEF_REFUSALS.noCheckpoint }));
it('refuses stamp on an unborn HEAD after mint', async (context) => {
  const workspace = await makeBriefRepository(context, UNBORN_SHAPE);
  widgetShape.files.forEach((entry) => plant(workspace, entry));
  mintWidgetCheckpoint(workspace);
  refuse(workspace, { verb: STAMP_VERB, reason: BRIEF_REFUSALS.head });
});

const changePlanBinding = (binding) => ({ ...binding, plan: { ...binding.plan, path: otherPlan } });
const addStrayKey = (binding) => ({ ...binding, stray: true });
const appendBinding = (workspace) => writeBriefText(workspace, readBriefText(workspace) + renderBinding(readBinding(workspace)));
const formatReadBullet = (path) => formatBullet(path) + LINE_FEED;
const editReads = (workspace, to) => editBriefText(workspace, { from: formatReadBullet(EXTRA_READ), to });
const writeValidAttempt = (workspace) => writeWidgetAttempt(workspace, { digest: hashBrief(workspace) });
const corruptAttemptDigest = (workspace) => writeWidgetAttempt(workspace, { digest: hashBytes(SECOND_CHANGE) });
const corruptAttemptPath = (workspace) => writeWidgetAttempt(workspace, { brief: SECOND_BRIEF, digest: hashBrief(workspace) });
const leavePathAbsent = () => undefined;
const STAMP_AND_CHECK = Object.freeze([STAMP_VERB, CHECK_VERB]);
const CHECK_ONLY = Object.freeze([CHECK_VERB]);
const ABSENT_PATH = 'absent';
const DIRECTORY_PATH = 'directory';
const SYMLINK_PATH = 'symlink';
const pathBuilders = Object.freeze({
  [ABSENT_PATH]: leavePathAbsent,
  [DIRECTORY_PATH]: ({ target }) => mkdirSync(target),
  [SYMLINK_PATH]: ({ target, source }) => symlinkSync(source, target),
});
const pathKinds = Object.freeze(Object.keys(pathBuilders));
const changeReadsPath = (workspace, path) => editBriefText(workspace, { from: formatReadBullet(WIDGET_READ), to: formatReadBullet(path) });
const changeReadNode = (workspace, kind) => {
  pathBuilders[kind]({ target: join(workspace.root, BAD_READ), source: join(workspace.root, WIDGET_READ) });
  changeReadsPath(workspace, BAD_READ);
};
const changePlanNode = ({ root }, kind) => {
  writeFixtureText(root, { relativePath: otherPlan, text: readFileSync(join(root, fixturePlan)) });
  const target = join(root, fixturePlan);
  rmSync(target);
  pathBuilders[kind]({ target, source: join(root, otherPlan) });
};
const changeDispatchNode = (workspace, kind) => {
  const source = writeWidgetAttempt(workspace, { relativePath: SECOND_BRIEF, digest: hashBrief(workspace) });
  pathBuilders[kind]({ target: join(workspace.root, widgetAttemptPath), source });
};
const writeOutsideRead = (workspace, context) => {
  const outsideRoot = makeTemporaryDirectory(context);
  writeWidgetReads({ root: outsideRoot }, [BASE_PATH]);
  changeReadsPath(workspace, relative(workspace.root, join(outsideRoot, BASE_PATH)));
};
const stampedRefusals = freezeFixture([
  { name: 'two binding blocks', reason: BRIEF_REFUSALS.binding, verbs: STAMP_AND_CHECK, change: appendBinding },
  { name: 'a stray binding key', reason: BRIEF_REFUSALS.binding, change: (workspace) => editBinding(workspace, addStrayKey) },
  { name: 'one plan byte changes', reason: BRIEF_REFUSALS.plan, change: appendWidgetPlanLine },
  { name: 'binding names another plan path', reason: BRIEF_REFUSALS.plan, change: (workspace) => editBinding(workspace, changePlanBinding) },
  { name: 'read bytes change', reason: BRIEF_REFUSALS.read, change: reviseWidgetRead },
  { name: 'Reads path added', reason: BRIEF_REFUSALS.read, change: (workspace) => editReads(workspace, formatReadBullet(EXTRA_READ) + formatReadBullet(ADDED_READ)) },
  { name: 'Reads path removed', reason: BRIEF_REFUSALS.read, change: (workspace) => editReads(workspace, EMPTY_TEXT) },
  { name: 'scope changes and a new checkpoint is minted', reason: BRIEF_REFUSALS.checkpoint, change: (workspace) => {
    reviseWidgetModule(workspace);
    mintWidgetCheckpoint(workspace, NEXT_CHECKPOINT);
  } },
  { name: 'scope changes without a mint', reason: BRIEF_REFUSALS.stale, change: reviseWidgetModule },
  { name: 'HEAD changes alone', reason: BRIEF_REFUSALS.boundHead, change: advanceHead },
  { name: 'sequence is pruned', reason: BRIEF_REFUSALS.noCheckpoint, change: (workspace) =>
    assertSuccess(runCheckpoint(workspace, { argumentsList: [PRUNE_VERB, PLAN_FLAG, fixturePlan] })) },
  { name: 'dispatch has another digest', reason: BRIEF_REFUSALS.dispatch, flags: widgetAttemptFlags, change: corruptAttemptDigest },
  { name: 'dispatch has another brief path', reason: BRIEF_REFUSALS.dispatch, flags: widgetAttemptFlags, change: corruptAttemptPath },
  { name: 'Reads path outside the workspace', reason: BRIEF_REFUSALS.reads, verbs: STAMP_AND_CHECK, change: writeOutsideRead },
  ...pathKinds.map((kind) => ({ name: `${kind} Reads path`, reason: BRIEF_REFUSALS.reads, verbs: STAMP_AND_CHECK, change: (workspace) => changeReadNode(workspace, kind) })),
  ...pathKinds.map((kind) => ({ name: `${kind} Plan path`, reason: BRIEF_REFUSALS.reads, verbs: STAMP_AND_CHECK, change: (workspace) => changePlanNode(workspace, kind) })),
  ...pathKinds.map((kind) => ({ name: `${kind} dispatch path`, reason: BRIEF_REFUSALS.dispatch, flags: widgetAttemptFlags, change: (workspace) => changeDispatchNode(workspace, kind) })),
]);

const prepareSibling = async (workspace, { path, treeOid }) => {
  writeWidgetBrief(workspace, { relativePath: SECOND_BRIEF, files: [[path, IMPLEMENTATION_GROUP]] });
  await registerWave(workspace, { stepClasses: CODE_AND_TRIAGE });
  await openTask(workspace, { nonce: SIBLING_NONCE, treeOid, brief: SECOND_BRIEF });
};
const changeSiblingPath = (workspace) => plant(workspace, { relativePath: OTHER, text: SECOND_CHANGE });
const changeAnchor = (workspace) => plant(workspace, { relativePath: ANCHOR, text: SECOND_CHANGE });
const siblingRefusals = freezeFixture([
  { name: 'own Files remain protected when a sibling claims them', path: WIDGET_MODULE, change: reviseWidgetModule, detail: makeLiteralPattern(WIDGET_MODULE) },
  { name: 'unclaimed dirt', path: OTHER, change: changeAnchor, detail: makeLiteralPattern(ANCHOR) },
  { name: 'degraded sibling claims nothing', path: OTHER, change: async (workspace) => {
    await degradeDispatch(workspace, { nonce: SIBLING_NONCE });
    changeSiblingPath(workspace);
  }, detail: makeLiteralPattern(OTHER) },
  { name: 'claim on another checkpoint never counts', path: OTHER, change: (workspace) => {
    changeAnchor(workspace);
    mintWidgetCheckpoint(workspace, NEXT_CHECKPOINT);
    acceptStamp(workspace);
    changeSiblingPath(workspace);
  }, detail: makeLiteralPattern(OTHER) },
  { name: 'unreadable ledger names its reason', path: OTHER, change: (workspace) => {
    changeSiblingPath(workspace);
    appendFileSync(workspace.storePath, MALFORMED_LEDGER_LINE);
  }, detail: MALFORMED_LEDGER },
]);

it('checks copies of a stamped brief — spec:checkpoint/S8', async (context) => {
  const { template, checkCopy } = await makeCheckpointFixture(context, widgetShape);
  prepareSnapshotReads(template);
  writeSliceDocuments(template);
  const treeOid = mintWidgetCheckpoint(template);
  acceptStamp(template);
  await checkCopy('refuses a test path escaping its co-located directory', (workspace) => {
    plant(workspace, { relativePath: ROOT_OTHER });
    writeBriefText(workspace, renderWidgetBrief({ reads: briefReads, files: [[ESCAPED_TEST, TEST_GROUP], [WIDGET_MODULE, IMPLEMENTATION_GROUP]] })
      + renderBinding(readBinding(workspace)));
    for (const verb of STAMP_AND_CHECK) refuse(workspace, { verb, reason: BRIEF_REFUSALS.row });
  });
  await checkCopy('restamp replaces the binding with current digests, newest checkpoint and HEAD', (workspace) => {
    appendWidgetPlanLine(workspace);
    reviseWidgetRead(workspace);
    advanceHead(workspace);
    const newestTree = mintWidgetCheckpoint(workspace, NEXT_CHECKPOINT);
    acceptStamp(workspace);
    assertBinding(workspace, newestTree);
    check(workspace);
  });
  await checkCopy('accepts dispatch inputs carrying the brief path and whole-file digest', (workspace) => {
    writeValidAttempt(workspace);
    check(workspace, widgetAttemptFlags);
  });
  const verifyRefusal = ({ change, reason, verbs = CHECK_ONLY, flags }) => (workspace, caseContext) => {
    change(workspace, caseContext);
    for (const verb of verbs) refuse(workspace, { reason, verb, flags });
  };
  for (const row of stampedRefusals) await checkCopy(row.name, verifyRefusal(row));
  await checkCopy('accepts dirt claimed by a sibling — spec:task-thread/S9', async (workspace) => {
    await prepareSibling(workspace, { path: OTHER, treeOid });
    changeSiblingPath(workspace);
    check(workspace);
  });
  const verifySiblingRefusal = ({ path, change, detail }) => async (workspace) => {
    await prepareSibling(workspace, { path, treeOid });
    await change(workspace);
    assert.match(refuse(workspace, { reason: BRIEF_REFUSALS.stale }), detail);
  };
  for (const row of siblingRefusals) await checkCopy(row.name, verifySiblingRefusal(row));
});
