import assert from 'node:assert/strict';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import {
  makeEnvironment, makeTemporaryDirectory,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { LEGACY_ROW, planWith, UNREADABLE_PLAN_BYTES, write } from '../plan-shape-harness.test.mjs';
import {
  approvalCommand, approvedPlanBody, composeAcceptedLine, composeErrorLine, composeMalformedEntryLine, composeRefusedLine,
  DIRECTORY_FLAG, makeRepository, mockEnvironment, RECEIPTS_VARIABLE, RECORD_BASENAME, REPORT, STRUCTURE_REFUSAL, writeApprovedPlan,
} from './approved-plan-harness.test.mjs';
import { main } from './cli.mjs';

const ALL_JUDGED = 0;
const NOT_JUDGED = 2;
const FIRST_PLAN = 'docs/plans/alpha.md';
const SECOND_PLAN = 'docs/plans/beta.md';
const THIRD_PLAN = 'docs/plans/gamma.md';
const UNTITLED_NOTE = 'docs/plans/delta.md';
const SCRATCH_PLAN = 'docs/plans/EXECUTE-PROMPT-alpha.md';
const NOTE_TEXT = '# Notes\n';
const DRAFT_GOAL = 'Spec: not adopted. Improve the guide.';
const GIT_DIRECTORY_RECORD = `.git/${RECORD_BASENAME}`;
const RECORD_OVERRIDE = Object.freeze({ [RECEIPTS_VARIABLE]: 'records/review-receipts.jsonl' });
const OVERRIDDEN_RECORD = `records/${RECORD_BASENAME}`;
const MALFORMED_TEXT = 'not an entry';
const OPEN_METHOD = 'openSync';
const READ_FAILURE = 'EIO';
const TARGET_NAME = 'target';
const PARENT_SUFFIX = '/..';
const ABSENT_CAUSE = /\bENOENT\b/u;
const FILE_CAUSE = /\bnot a directory\b/u;

const MALFORMED_LINE_NUMBERS = Object.freeze([1, 3]);
const ONE_UNTITLED_COUNT_LINE = 'plan-approval: no plan in flight, files with no plan title: 1';
const MIXED_COUNT_LINE = 'plan-approval: plans in flight: 3, accepted: 1, refused: 2, files with no plan title: 1';
const NONE_JUDGED_COUNT_LINE = 'plan-approval: plans in flight: 2, accepted: 0, refused: 0, files with no plan title: 0';
const ONE_ACCEPTED_COUNT_LINE = 'plan-approval: plans in flight: 2, accepted: 1, refused: 0, files with no plan title: 0';

const retiredFormLines = Object.freeze([
  composeRefusedLine(FIRST_PLAN, STRUCTURE_REFUSAL),
  'docs/plans/alpha.md:7: retired-size-field: the size field is retired: drop the fifth field, or remove a ` | ` inside the responsibility',
]);
const malformedLines = Object.freeze(MALFORMED_LINE_NUMBERS.map((line) => composeMalformedEntryLine(OVERRIDDEN_RECORD, line)));
const draftLine = composeRefusedLine(SECOND_PLAN, 'no matching approval record; if the approved text stands, record from its essence file; '
  + `otherwise obtain a new yes, then ${approvalCommand} record docs/plans/beta.md --essence-file <file>`);
const noneJudgedLines = Object.freeze([
  ...[FIRST_PLAN, SECOND_PLAN].map((plan) =>
    composeErrorLine(plan, `cannot read ${OVERRIDDEN_RECORD} (directory)`)),
  NONE_JUDGED_COUNT_LINE,
]);
const unreadablePlanLine = composeErrorLine('docs/plans',
  'docs/plans/beta.md must be a readable regular plan file (invalid UTF-8 in the file (fail closed))');

const readFirstEntryLine = (root) => fs.readFileSync(join(root, GIT_DIRECTORY_RECORD), TEXT_ENCODING).split(LINE_FEED, 1)[0];
const readApprovalDigest = (entryLine) => JSON.parse(entryLine).approval;
const makeRecordDirectory = (root) => write(root, join(OVERRIDDEN_RECORD, TARGET_NAME));

const runReport = (directory, { options = [], variables } = {}) => {
  const output = [];
  const diagnostics = [];
  const exitCode = main([REPORT, ...options], {
    cwd: directory,
    env: makeEnvironment(directory, variables),
    stdout: (text) => output.push(text),
    stderr: (text) => diagnostics.push(text),
  });
  return { exitCode, stdout: output.join(EMPTY_TEXT), stderr: diagnostics.join(EMPTY_TEXT) };
};

const checkReport = (report, { exitCode, lines }) =>
  assert.deepEqual(report, { exitCode, stdout: [...lines, EMPTY_TEXT].join(LINE_FEED), stderr: EMPTY_TEXT });

const runWithFirstOpenFailing = (context, { failingPath, run }) => {
  const openFile = fs[OPEN_METHOD];
  const failures = [];
  const failingOpen = context.mock.method(fs, OPEN_METHOD, (path, ...operands) => {
    if (path !== failingPath || failures.length > 0) return openFile(path, ...operands);
    failures.push(path);
    throw Object.assign(new Error(READ_FAILURE), { code: READ_FAILURE });
  });
  syncBuiltinESMExports();
  try {
    return { report: run(), failures };
  } finally {
    failingOpen.mock.restore();
    syncBuiltinESMExports();
  }
};

it('spec:plan-approval/S16 reports the repository --cwd names, never the directory it runs in, each malformed line once', (context) => {
  mockEnvironment(context);
  const root = makeRepository(context);
  writeApprovedPlan(root, THIRD_PLAN);
  const entryLine = readFirstEntryLine(root);
  write(root, SECOND_PLAN, planWith({ goal: DRAFT_GOAL }));
  write(root, FIRST_PLAN, planWith({ ledger: LEGACY_ROW }));
  write(root, UNTITLED_NOTE, NOTE_TEXT);
  write(root, SCRATCH_PLAN, approvedPlanBody);
  write(root, OVERRIDDEN_RECORD, [MALFORMED_TEXT, entryLine, MALFORMED_TEXT].join(LINE_FEED));

  const report = runReport(makeTemporaryDirectory(context), { options: [DIRECTORY_FLAG, root], variables: RECORD_OVERRIDE });

  checkReport(report, {
    exitCode: ALL_JUDGED,
    lines: [
      ...retiredFormLines,
      ...malformedLines,
      draftLine,
      composeAcceptedLine(THIRD_PLAN, readApprovalDigest(entryLine)),
      MIXED_COUNT_LINE,
    ],
  });
});

describe('spec:plan-approval/S17 no plan in flight is one count line', () => {
  const rows = [
    {
      name: 'an absent docs/plans outside git counts 0 files and is no missing git directory',
      prepare: () => {},
      countLine: 'plan-approval: no plan in flight, files with no plan title: 0',
    },
    {
      name: 'an untitled note alone counts 1 file and the unreadable record is never reported',
      prepare: (root) => {
        write(root, UNTITLED_NOTE, NOTE_TEXT);
        makeRecordDirectory(root);
      },
      variables: RECORD_OVERRIDE,
      countLine: ONE_UNTITLED_COUNT_LINE,
    },
    {
      name: 'a relative --cwd is taken from the directory the report runs in, not from the root or the process',
      prepare: (directory) => write(directory, join(TARGET_NAME, UNTITLED_NOTE), NOTE_TEXT),
      options: [DIRECTORY_FLAG, TARGET_NAME],
      countLine: ONE_UNTITLED_COUNT_LINE,
    },
  ];

  for (const { name, prepare, options, variables, countLine } of rows) {
    it(name, (context) => {
      const directory = makeTemporaryDirectory(context);
      prepare(directory);

      checkReport(runReport(directory, { options, variables }), { exitCode: ALL_JUDGED, lines: [countLine] });
    });
  }
});

describe('spec:plan-approval/S18 a report that cannot judge exits 2 with its cause on standard output', () => {
  it('a record that stays unreadable gives every plan its ERROR line, not the first alone, and counts none as refused', (context) => {
    const directory = makeTemporaryDirectory(context);
    write(directory, FIRST_PLAN, approvedPlanBody);
    write(directory, SECOND_PLAN, approvedPlanBody);
    makeRecordDirectory(directory);

    checkReport(runReport(directory, { variables: RECORD_OVERRIDE }), { exitCode: NOT_JUDGED, lines: noneJudgedLines });
  });

  it('a record unreadable for the first plan alone leaves the second accepted and the exit 2, not the last answer', (context) => {
    mockEnvironment(context);
    const root = makeRepository(context);
    writeApprovedPlan(root, FIRST_PLAN);
    writeApprovedPlan(root, SECOND_PLAN);
    const approval = readApprovalDigest(readFirstEntryLine(root));
    const failingPath = join(root, GIT_DIRECTORY_RECORD);

    const { report, failures } = runWithFirstOpenFailing(context, { failingPath, run: () => runReport(root) });

    checkReport(report, {
      exitCode: NOT_JUDGED,
      lines: [
        composeErrorLine(FIRST_PLAN, `cannot read ${failingPath} (${READ_FAILURE})`),
        composeAcceptedLine(SECOND_PLAN, approval),
        ONE_ACCEPTED_COUNT_LINE,
      ],
    });
    assert.deepEqual(failures, [failingPath]);
  });

  it('an unreadable plan stops the whole listing with one ERROR line, never one per plan and no count line', (context) => {
    mockEnvironment(context);
    const root = makeRepository(context);
    writeApprovedPlan(root, FIRST_PLAN);
    write(root, SECOND_PLAN, UNREADABLE_PLAN_BYTES);

    checkReport(runReport(root), { exitCode: NOT_JUDGED, lines: [unreadablePlanLine] });
  });

  const unusableTargets = [
    { name: '--cwd naming an absent path is no empty project', prepare: () => {}, cause: ABSENT_CAUSE },
    { name: '--cwd naming a regular file is no empty project', prepare: (directory) => write(directory, TARGET_NAME), cause: FILE_CAUSE },
    { name: '--cwd naming the parent of an absent path is not its directory', prepare: () => {}, suffix: PARENT_SUFFIX, cause: ABSENT_CAUSE },
    {
      name: '--cwd naming the parent of a regular file is not its directory',
      prepare: (directory) => write(directory, TARGET_NAME), suffix: PARENT_SUFFIX, cause: FILE_CAUSE,
    },
  ];

  for (const { name, prepare, suffix = EMPTY_TEXT, cause } of unusableTargets) {
    it(name, (context) => {
      const directory = makeTemporaryDirectory(context);
      prepare(directory);
      const target = `${join(directory, TARGET_NAME)}${suffix}`;

      const report = runReport(directory, { options: [DIRECTORY_FLAG, target] });

      const reason = report.stdout.split(LINE_FEED, 1)[0].slice(composeErrorLine(target, EMPTY_TEXT).length);
      checkReport(report, { exitCode: NOT_JUDGED, lines: [composeErrorLine(target, reason)] });
      assert.match(reason, cause);
    });
  }
});
