import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { chmodSync } from 'node:fs';
import { basename, join } from 'node:path';
import process from 'node:process';
import { it } from 'node:test';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { EMPTY_TEXT, LINE_FEED } from '../../../scripts/testing/process-text/index.mjs';
import { NAMES, parseBrief } from '../task-brief.mjs';
import {
  BRIEF_FIELDS, BRIEF_HEADINGS, BRIEF_REFUSALS, DIFFERENT_WIDGET_STORY, BUDGET_HEADING, HEADING_FAULTS,
  HEADING_PREFIX, GROUPING_FIELD_NAME, IMPLEMENTATION_GROUP, UNKNOWN_WIDGET_ROW, MISSING_GROUPING_BRIEF,
  MISSING_READS, MISSING_SLICE_BRIEF, WIDGET_CHANGE, widgetFiles, widgetSources, appendWidgetPlanLine,
  assertBriefRefusal, assertShapeRefusal, formatBullet, formatHeadingDetail, makeBudgetSection, makePlanPath,
  renderWidgetBrief, reviseWidgetModule, reviseWidgetRead, writeWidgetAttempt, writeWidgetBrief, writeWidgetDocuments,
  writeWidgetPlan,
} from '../dispatch.test/dispatch-files.test.mjs';
import {
  AI_DIRECTORY, COMMITTED_KIND, EMPTY_LIST, FIRST_BRIEF, PATH_SEPARATOR, PLANS_DIRECTORY, UNBORN_SHAPE, freezeFixture,
  assertSuccess, makeCheckpointFixture, makeLiteralPattern, makePlainDirectory, makeWholeTextPattern,
  FIXTURE_PLAN_STEM, BRIEF_NAME_PREFIX,
} from '../dispatch.test/harness.test.mjs';
import { CAT_TYPE_ARGUMENTS, NEXT_CHECKPOINT, advanceHead, watchCheckpointGit } from '../dispatch.test/repository-tree.test.mjs';
import {
  MINT_VERB, STAMP_VERB, widgetAttemptFlags, mintWidgetCheckpoint, runWidgetBriefWithoutWrite, runTaskBrief,
} from '../dispatch.test/verb-drivers.test.mjs';
import { makeDigest } from '../dispatch.test/ledger-records.test.mjs';

const bornShape = Object.freeze({ kind: COMMITTED_KIND, files: widgetSources });
const ABSENT_READ = AI_DIRECTORY + PATH_SEPARATOR + 'missing.md';
const SCRATCH_PLAN_STEM = BRIEF_NAME_PREFIX + 'stem';
const scratchPlan = makePlanPath(SCRATCH_PLAN_STEM);
const BROKEN_PATH_START = 'a';
const BROKEN_PATH_END = 'b';
const brokenBriefPath = makePlanPath(BROKEN_PATH_START + LINE_FEED + BROKEN_PATH_END);
const brokenPathTail = basename(makePlanPath(BROKEN_PATH_END));
const TREE_FAILURE = 'fatal: injected tree failure';
const GIT_FAILURE = 128;
const EMPTY_BYTE_COUNT = 0;
const ZERO_DIGEST_PAIR = '00';
const wrongDigest = makeDigest(ZERO_DIGEST_PAIR);
const NON_TEXT_BRIEF = 42;
const ROOT_USER = 0;
const ROOT_WRITE_SKIP = 'root bypasses read-only file permissions';
const READ_ONLY = 0o444;
const READ_WRITE = 0o644;
const INVALID_TITLE = '# Tusk: ' + WIDGET_CHANGE;
const STRAY_LINE = 'Note: stray line';
const FOREIGN_HEADING = HEADING_PREFIX + 'Extra';
const foreignBullet = formatBullet('extra');
const NON_BULLET = 'not a bullet';
const mintRemedy = makeLiteralPattern(MINT_VERB);
const stampRemedy = makeLiteralPattern(STAMP_VERB);
const EXPECTED_STEM_DETAIL = 'expected a readable regular plan directly under ' + PLANS_DIRECTORY;
const NOT_A_REPOSITORY = /^fatal: not a git repository/u;
const OUTSIDE_SENTENCE = 'fatal: not a git repository (or any of the parent directories): .git';
const DENIED_WRITE = /^EACCES/u;
const STAMP_ATTEMPT = Object.freeze({ verb: STAMP_VERB });

const TITLE_RULE = 'the title is not "# Task: <name>"';
const budgetSection = makeBudgetSection(widgetFiles.map(([path]) => path));
const shapeCells = freezeFixture([
  { name: 'title', brief: renderWidgetBrief({ title: INVALID_TITLE }), detail: makeWholeTextPattern(`${TITLE_RULE}: ${INVALID_TITLE}`) },
  { name: 'stray line', brief: renderWidgetBrief().replace(BRIEF_HEADINGS.slice, STRAY_LINE + LINE_FEED + BRIEF_HEADINGS.slice),
    detail: makeWholeTextPattern(`a line before ${BRIEF_HEADINGS.slice} is not a Story line: ${STRAY_LINE}`) },
  { name: 'foreign heading', brief: renderWidgetBrief({ extraSections: [[FOREIGN_HEADING, foreignBullet]] }), detail: makeWholeTextPattern(formatHeadingDetail(FOREIGN_HEADING, HEADING_FAULTS.foreign)) },
  { name: 'absent Reads', brief: renderWidgetBrief(MISSING_READS), detail: makeWholeTextPattern(formatHeadingDetail(BRIEF_HEADINGS.reads, HEADING_FAULTS.absent)) },
  { name: 'absent Slice', brief: renderWidgetBrief({ kind: MISSING_SLICE_BRIEF }), detail: makeWholeTextPattern(formatHeadingDetail(BRIEF_HEADINGS.slice, HEADING_FAULTS.absent)) },
  { name: 'absent Grouping', brief: renderWidgetBrief({ kind: MISSING_GROUPING_BRIEF }), detail: makeWholeTextPattern(`${BRIEF_HEADINGS.slice} field ${GROUPING_FIELD_NAME} ${HEADING_FAULTS.absent} before: ${BRIEF_FIELDS.files}`) },
  { name: 'Reads line grammar', brief: renderWidgetBrief({ reads: [NON_BULLET] }), detail: makeWholeTextPattern(`a ${BRIEF_HEADINGS.reads} line is not a bullet: ${NON_BULLET}`) },
  { name: 'Negative cases line grammar', brief: renderWidgetBrief({ negative: [NON_BULLET] }), detail: makeWholeTextPattern(`a ${BRIEF_HEADINGS.negative} line is not a bullet: ${NON_BULLET}`) },
  { name: 'empty Files', brief: renderWidgetBrief({ files: EMPTY_LIST }), detail: makeWholeTextPattern(`${BRIEF_FIELDS.files} lists no path`) },
  { name: 'Budget as a foreign fifth heading', brief: renderWidgetBrief({ extraSections: [budgetSection] }), detail: makeWholeTextPattern(formatHeadingDetail(BUDGET_HEADING, HEADING_FAULTS.foreign)) },
  { name: 'empty Acceptance', brief: renderWidgetBrief({ acceptance: EMPTY_LIST }), detail: makeWholeTextPattern(`${BRIEF_HEADINGS.acceptance} lists no line`) },
  { name: 'empty Negative cases', brief: renderWidgetBrief({ negative: EMPTY_LIST }), detail: makeWholeTextPattern(`${BRIEF_HEADINGS.negative} lists no line`) },
]);
const NON_TEXT_DETAIL = /the brief is not text/u;
it('identifies every malformed brief with a distinct one-line shape reason', async (context) => {
  const parsedCells = shapeCells.map(({ name, brief, detail }) => ({ name, detail, parsed: parseBrief(brief) }));
  for (const { name, detail, parsed } of parsedCells) await context.test(name, () => assertShapeRefusal(parsed, detail));
  assert.equal(new Set(parsedCells.map(({ parsed }) => parsed.reason)).size, shapeCells.length);
});
it('gives a colonless shape member the failed rule detail', () => {
  assertShapeRefusal(parseBrief(NON_TEXT_BRIEF), NON_TEXT_DETAIL);
});

const stampMalformed = (workspace, fields) => {
  writeWidgetBrief(workspace, fields);
  return runWidgetBriefWithoutWrite(workspace, STAMP_ATTEMPT);
};
const mintAndStampBrief = (workspace) => {
  mintWidgetCheckpoint(workspace);
  const outcome = runTaskBrief(workspace, { argumentsList: [STAMP_VERB, FIRST_BRIEF] });
  assertSuccess(outcome);
  assert.equal(outcome.stderr, EMPTY_TEXT);
};
const checkChanged = (workspace, { change, ...attempt }) => {
  mintAndStampBrief(workspace);
  change(workspace);
  return runWidgetBriefWithoutWrite(workspace, attempt);
};
const changeCheckpoint = (workspace) => {
  reviseWidgetModule(workspace);
  mintWidgetCheckpoint(workspace, NEXT_CHECKPOINT);
};
const writeWrongAttempt = (workspace) => writeWidgetAttempt(workspace, { digest: wrongDigest });
const refuseUnstamped = (workspace) => {
  mintWidgetCheckpoint(workspace);
  return runWidgetBriefWithoutWrite(workspace);
};
const stampOnUnbornHead = (workspace) => {
  widgetSources.forEach((entry) => writeFixtureText(workspace.root, entry));
  mintWidgetCheckpoint(workspace);
  return runWidgetBriefWithoutWrite(workspace, STAMP_ATTEMPT);
};
const runOutside = (context, injections) =>
  runTaskBrief(makePlainDirectory(context), { argumentsList: [STAMP_VERB, FIRST_BRIEF], ...injections });
const OUTSIDE_KIND = 'outside';
const refusalRecipes = freezeFixture({
  shape: { kind: COMMITTED_KIND, attempt: (workspace) => stampMalformed(workspace, MISSING_READS), detailPatterns: EMPTY_LIST },
  grouping: { kind: COMMITTED_KIND, attempt: (workspace) => stampMalformed(workspace, { grouping: IMPLEMENTATION_GROUP }), detailPatterns: EMPTY_LIST },
  row: { kind: COMMITTED_KIND, attempt: (workspace) => stampMalformed(workspace, { row: UNKNOWN_WIDGET_ROW }), detailPatterns: EMPTY_LIST },
  story: { kind: COMMITTED_KIND, attempt: (workspace) => stampMalformed(workspace, { story: DIFFERENT_WIDGET_STORY }), detailPatterns: EMPTY_LIST },
  reads: { kind: COMMITTED_KIND, attempt: (workspace) => stampMalformed(workspace, { reads: [formatBullet(ABSENT_READ)] }), detailPatterns: EMPTY_LIST },
  binding: { kind: COMMITTED_KIND, attempt: refuseUnstamped, detailPatterns: EMPTY_LIST },
  plan: { kind: COMMITTED_KIND, attempt: (workspace) => checkChanged(workspace, { change: appendWidgetPlanLine }), detailPatterns: EMPTY_LIST },
  read: { kind: COMMITTED_KIND, attempt: (workspace) => checkChanged(workspace, { change: reviseWidgetRead }), detailPatterns: EMPTY_LIST },
  checkpoint: { kind: COMMITTED_KIND, attempt: (workspace) => checkChanged(workspace, { change: changeCheckpoint }), detailPatterns: EMPTY_LIST },
  stale: { kind: COMMITTED_KIND, attempt: (workspace) => checkChanged(workspace, { change: reviseWidgetModule }), detailPatterns: [mintRemedy, stampRemedy] },
  boundHead: { kind: COMMITTED_KIND, attempt: (workspace) => checkChanged(workspace, { change: advanceHead }), detailPatterns: EMPTY_LIST },
  dispatch: { kind: COMMITTED_KIND, attempt: (workspace) => checkChanged(workspace, { change: writeWrongAttempt, flags: widgetAttemptFlags }), detailPatterns: EMPTY_LIST },
  head: { kind: UNBORN_SHAPE.kind, attempt: stampOnUnbornHead, detailPatterns: EMPTY_LIST },
  environment: { kind: OUTSIDE_KIND, attempt: runOutside, detailPatterns: [NOT_A_REPOSITORY] },
});
const { noCheckpoint: handedUpCheckpoint, stem: handedUpStem, ...ownRefusals } = BRIEF_REFUSALS;
Object.freeze(ownRefusals);

it('exports each refusal name under its key', () => {
  assert.deepEqual(NAMES, ownRefusals);
});
const refuseScratchPlan = (workspace) => {
  writeWidgetPlan(workspace, { relativePath: scratchPlan });
  return stampMalformed(workspace, { plan: scratchPlan });
};
const makeGitFailure = (message) => ({ status: GIT_FAILURE, stdout: Buffer.alloc(EMPTY_BYTE_COUNT), stderr: Buffer.from(message) });
const respondToTreeType = (argumentsList) => {
  if (!CAT_TYPE_ARGUMENTS.every((argument, index) => argument === argumentsList[index])) return undefined;
  return makeGitFailure(TREE_FAILURE);
};
const verifyTreeFailure = (workspace) => {
  mintAndStampBrief(workspace);
  const { runGit } = watchCheckpointGit({ respond: respondToTreeType });
  const outcome = runWidgetBriefWithoutWrite(workspace, { runGit });
  assert.match(assertBriefRefusal(outcome, BRIEF_REFUSALS.environment), makeLiteralPattern(TREE_FAILURE));
};
const verifyWriteFailure = (workspace, caseContext) => {
  if (process.getuid?.() === ROOT_USER) return caseContext.skip(ROOT_WRITE_SKIP);
  mintWidgetCheckpoint(workspace);
  const path = join(workspace.root, FIRST_BRIEF);
  chmodSync(path, READ_ONLY);
  try {
    const outcome = runWidgetBriefWithoutWrite(workspace, STAMP_ATTEMPT);
    assert.match(assertBriefRefusal(outcome, BRIEF_REFUSALS.environment), DENIED_WRITE);
  } finally {
    chmodSync(path, READ_WRITE);
  }
};
const verifyEscapedBreak = (workspace) => {
  const outcome = runTaskBrief(workspace, { argumentsList: [STAMP_VERB, brokenBriefPath] });
  const detail = assertBriefRefusal(outcome, BRIEF_REFUSALS.reads);
  assert.match(detail, makeLiteralPattern(brokenPathTail));
};
const verifyRecipe = ([key, name]) => (subject) => {
  assert.ok(Object.hasOwn(refusalRecipes, key), `no recipe for the refusal name ${key}`);
  const { attempt, detailPatterns } = refusalRecipes[key];
  const detail = assertBriefRefusal(attempt(subject), name);
  for (const pattern of detailPatterns) assert.match(detail, pattern);
};
const verifyNoCheckpoint = (workspace) => {
  const detail = assertBriefRefusal(runWidgetBriefWithoutWrite(workspace, STAMP_ATTEMPT), handedUpCheckpoint);
  assert.equal(detail, FIXTURE_PLAN_STEM);
};
const verifyScratchPlan = (workspace) =>
  assert.equal(assertBriefRefusal(refuseScratchPlan(workspace), handedUpStem), EXPECTED_STEM_DETAIL);
const respondOutside = () => makeGitFailure(OUTSIDE_SENTENCE + LINE_FEED);
const verifyWholeSentence = (context) => {
  const { runGit } = watchCheckpointGit({ respond: respondOutside });
  assert.equal(assertBriefRefusal(runOutside(context, { runGit }), BRIEF_REFUSALS.environment), OUTSIDE_SENTENCE);
};
const formCells = freezeFixture([
  ...Object.entries(NAMES).map(([key, name]) => ({ name, kind: refusalRecipes[key]?.kind ?? OUTSIDE_KIND, verify: verifyRecipe([key, name]) })),
  { name: 'keeps the whole non-repository sentence as the environment detail', kind: OUTSIDE_KIND, verify: verifyWholeSentence },
  { name: 'keeps the handed-up no-checkpoint name and detail', kind: COMMITTED_KIND, verify: verifyNoCheckpoint },
  { name: 'keeps the handed-up stem name and detail', kind: COMMITTED_KIND, verify: verifyScratchPlan },
  { name: 'wraps a nameless tree-object failure as environment', kind: COMMITTED_KIND, verify: verifyTreeFailure },
  { name: 'wraps a refused brief write and preserves its bytes', kind: COMMITTED_KIND, verify: verifyWriteFailure },
  { name: 'prints a path containing a line feed as one reads line', kind: COMMITTED_KIND, verify: verifyEscapedBreak },
]);
const verifyRepositoryRefusals = (shape) => async (context) => {
  const { template, checkCopy } = await makeCheckpointFixture(context, shape);
  writeWidgetDocuments(template);
  const shapeCases = formCells.filter(({ kind }) => kind === shape.kind);
  for (const { name, verify } of shapeCases) await checkCopy(name, verify);
};
for (const { name, verify } of formCells.filter(({ kind }) => kind === OUTSIDE_KIND)) it(name, verify);
it('keeps names and details for repository refusals — spec:checkpoint/S12', verifyRepositoryRefusals(bornShape));
it('keeps the head refusal in an unborn repository', verifyRepositoryRefusals(UNBORN_SHAPE));
