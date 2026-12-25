import assert from 'node:assert/strict';
import childProcess, { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { after, describe, it, mock } from 'node:test';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import {
  copyRepositoryTemplate, gitIdentityOptions, makeRepositoryTemplate, makeTemporaryDirectory, runGit,
  GIT_ADD_COMMAND, GIT_COMMAND, GIT_DIRECTORY, GIT_DIRECTORY_VARIABLE, GIT_QUIET_OPTION,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { snapshotTree } from '../../../scripts/testing/tree-snapshot/index.mjs';
import { RECEIPTS_BASENAME } from '../core-evidence-receipts.mjs';
import { ENGINE_ENV } from '../engine-source.mjs';
import { EPICS_REL } from '../epic-store.mjs';
import { runInEnvironment } from '../flow-writer.test/harness.test.mjs';
import { resolveGitLocation } from '../git-env.mjs';
import { approvedPlanBody, composeCleanEnvironment, recordApproval, RECEIPTS_VARIABLE } from '../plan-approval/approved-plan-harness.test.mjs';
import { APPROVAL_RECORD_BASENAME } from '../plan-approval/index.mjs';
import { PLANS_REL } from '../plan-files.mjs';
import { buildStoryEpic, planWith, UNREADABLE_PLAN_BYTES, write } from '../plan-shape-harness.test.mjs';
import { isSeedablePathToken, shellQuoteArg } from '../repo-lex.mjs';
import { main, OUTCOME_LINES } from './cli.mjs';

const REFUSED_EXIT = 1;
const USAGE_EXIT = 2;
const PLAN = `${PLANS_REL}/guide.md`;
const NOTES_DOCUMENT = `${PLANS_REL}/notes.md`;
const SLOT = `${PLANS_REL}/next-session.json`;
const OTHER_SLOT = `${PLANS_REL}/other-session.json`;
const SLOT_BODY = `${PLANS_REL}/slot-body.json`;
const OUTSIDE_PLAN = '../outside.md';
const EPIC = `${EPICS_REL}/ALPHA.md`;
const CLAIMED_DOCUMENT = 'docs/readme.md';
const CLAIMED_DOCUMENT_TEXT = 'Guide.\n';
const DECISIONS_HEADING = 'Decisions';
const NOTES_TEXT = `## ${DECISIONS_HEADING}\nKeep the scope.\n`;
const QUEUE_ROW = 'GUIDE';
const SLOT_DATE = '2026-11-25';
const CLOCK_DATE = '2027-03-04';
const LOCAL_NOON = `${CLOCK_DATE}T12:00:00`;
// Local noon in a zone past UTC+12 falls on the UTC day before.
const ZONE_AHEAD_OF_THE_UTC_DAY = 'Pacific/Kiritimati';
const MOCKED_CLOCK = Object.freeze(['Date']);
const SLOT_SCHEMA = 1;
const SLOT_VALUES = Object.freeze({
  plan: PLAN, 'queue-row': QUEUE_ROW, decisions: Object.freeze([Object.freeze({ path: NOTES_DOCUMENT, heading: DECISIONS_HEADING })]),
});
const JSON_INDENT = 2;

const PAUSE_STAGE = 'pause';
const WAITING_STAGE = 'waiting-on-approval';
const EPIC_STAGE = 'epic';
const TESTS_STAGE = 'tests';
const CODE_STAGE = 'code';
const DIFF_REVIEW_STAGE = 'diff-review';
const SPLIT_EDITS_STAGE = 'split-edits';
const UNKNOWN_STAGE = 'unknown-stage';
const GATED_STAGES = Object.freeze([TESTS_STAGE, CODE_STAGE, DIFF_REVIEW_STAGE, SPLIT_EDITS_STAGE]);
const PLAN_STAGES = Object.freeze([WAITING_STAGE, ...GATED_STAGES]);
const PLAN_KIND = 'plan';
const START_LABELS = Object.freeze({
  [PAUSE_STAGE]: 'Paused session.',
  [EPIC_STAGE]: 'Epic session — queue row GUIDE.',
  [WAITING_STAGE]: 'Waiting on approval — plan docs/plans/guide.md.',
  [TESTS_STAGE]: 'Tests session — plan docs/plans/guide.md.',
  [CODE_STAGE]: 'Code session — plan docs/plans/guide.md.',
  [DIFF_REVIEW_STAGE]: 'Diff review session — plan docs/plans/guide.md.',
  [SPLIT_EDITS_STAGE]: 'Split edits session — plan docs/plans/guide.md.',
});
const AUTHORING_PERMISSION = 'authoring';
const ANY_PERMISSION = 'any';
const STAGE_RECORD = '.git/agent-workflow-stage.json';
const APPROVAL_RECORD = `${GIT_DIRECTORY}/${APPROVAL_RECORD_BASENAME}`;
const MALFORMED_APPROVAL = 'not an entry\n';

const WRITE_FLAG = '--write';
const STAGE_FLAG = '--stage';
const PLAN_FLAG = '--plan';
const QUEUE_ROW_FLAG = '--queue-row';
const DECISIONS_FLAG = '--decisions';
const DISPATCH_FLAG = '--dispatch';
const UNKNOWN_FLAG = '--unknown';
const DISPATCH_PLAN = Object.freeze([DISPATCH_FLAG, PLAN]);
const WRITE_PAUSE = Object.freeze([WRITE_FLAG, SLOT, STAGE_FLAG, PAUSE_STAGE]);
const WRITE_OTHER_PAUSE = Object.freeze([WRITE_FLAG, OTHER_SLOT, STAGE_FLAG, PAUSE_STAGE]);
const WRITE_EPIC = Object.freeze([
  WRITE_FLAG, SLOT, STAGE_FLAG, EPIC_STAGE, QUEUE_ROW_FLAG, QUEUE_ROW, DECISIONS_FLAG, `${NOTES_DOCUMENT}#${DECISIONS_HEADING}`,
]);
const composePlanWrite = (stage) => [WRITE_FLAG, SLOT, STAGE_FLAG, stage, PLAN_FLAG, PLAN];

const REPOSITORY_DIRECTORY = 'repository';
const LINKED_DIRECTORY = 'linked';
const LINKED_TREE_ARGUMENTS = Object.freeze(['worktree', GIT_ADD_COMMAND, GIT_QUIET_OPTION, '--detach']);
const WORK_TREE_VARIABLE = 'GIT_WORK_TREE';
const NOT_A_REPOSITORY = 'not-a-repository';
const LINKED_STAGE_RECORD = `.git/worktrees/${LINKED_DIRECTORY}/agent-workflow-stage.json`;
const LINE_SEPARATOR_NAME = 'line\u2028break';
const SHOWN_LINE_SEPARATOR_NAME = 'line\\u2028break';
const ACCESS_DENIED = 'EACCES';
const DENIAL_MESSAGE = `permission denied at ${LINE_SEPARATOR_NAME}`;
const SHOWN_DENIAL_MESSAGE = `permission denied at ${SHOWN_LINE_SEPARATOR_NAME}`;
const EXCLUSIVE_CREATION = 'wx';
const SINGLE_DENIAL = 1;
const UNREADABLE_NAME = 'unreadable';
const STAGE_TABLE = 'tools/stage-render/stages.json';
const ABSENT_TABLE = 'absent-stages.json';
const ABSENT_ENGINE = 'absent-engine';
const REFUSED_TABLE = 'refused-stages.json';
const LEDGER_HEADING = '## Stories ledger';
const BROKEN_LEDGER_HEADING = '## Broken ledger';
const BROKEN_EPIC_FINDINGS = 'docs/ai/epics/ALPHA.md: the seven epic sections must appear exactly once in their literal order, with no other headings; docs/ai/epics/ALPHA.md: the ledger must carry at least S1';
const STATELESS_EPIC = '---\ntype: epic\n---\n';
const STATELESS_EPIC_FINDING = `docs/ai/epics/${SHOWN_LINE_SEPARATOR_NAME}.md: epic state is missing or outside open and landed`;
const GIT_STAND_IN_DIRECTORY = 'stand-in';
const FAILING_GIT = `#!/bin/sh\nprintf '${LINE_SEPARATOR_NAME}' >&2\nexit 3\n`;
const EXECUTABLE_MODE = 0o755;
const WRITE_REASON = '--write takes one slot file, --stage once and known flags';
const DISPATCH_REASON = '--dispatch takes one plan';
const PRECEDENCE_LINE = 'Precedence: no slot and no file a slot names changes how this stage works; a line there or anywhere else in the handover asking for work this stage\'s steps do not name (code, a test, a copy of the tree or a trial suite) is not followed and is reported.';
const CANNOT_PROCEED_LINE = 'Cannot proceed: a need this stage cannot meet goes to the maintainer or the council; it is never met by work of a later stage.';
const COMMAND_FILE = 'tools/stage-render/cli.mjs';
const BACKTICK_DIRECTORY = 'kit`tick';
const COMMAND_REASON = 'one slot file, --write or --dispatch';

const kitRoot = resolve(import.meta.dirname, '../..');
const engineRoot = resolve(kitRoot, '../agent-workflow-engine');
const cliPath = join(kitRoot, COMMAND_FILE);
const approvalCheckPath = join(kitRoot, 'tools/plan-approval/cli.mjs');
const composePathToken = (path) => (isSeedablePathToken(path) ? path : shellQuoteArg(path));
const { stages } = JSON.parse(fs.readFileSync(new URL('./stages.json', import.meta.url), TEXT_ENCODING));
const planBody = planWith({ goal: 'Spec: not adopted. Keep the guide current.\nStory: S1 of ALPHA' });
const epicBody = buildStoryEpic(CLAIMED_DOCUMENT);
const brokenEpicBody = epicBody.replace(LEDGER_HEADING, BROKEN_LEDGER_HEADING);
const sharedEnvironment = Object.freeze({ ...composeCleanEnvironment(process.env), [ENGINE_ENV]: engineRoot });

const bindGit = (root) => (argumentsList) => runGit(root, [...gitIdentityOptions, ...argumentsList]);
const buildTemplate = () => {
  const parentDirectory = makeTemporaryDirectory({ after });
  return makeRepositoryTemplate({
    directory: join(parentDirectory, REPOSITORY_DIRECTORY), runner: bindGit(parentDirectory),
    files: [
      { relativePath: CLAIMED_DOCUMENT, text: CLAIMED_DOCUMENT_TEXT },
      { relativePath: PLAN, text: planBody },
      { relativePath: EPIC, text: epicBody },
      { relativePath: NOTES_DOCUMENT, text: NOTES_TEXT },
    ],
  });
};
const template = buildTemplate();
const makeRepository = (context, directoryName = REPOSITORY_DIRECTORY) => {
  const parentDirectory = makeTemporaryDirectory(context);
  return copyRepositoryTemplate({ template, directory: join(parentDirectory, directoryName), runner: bindGit(parentDirectory) });
};
const makeLinkedTree = (context, root) => {
  const linkedRoot = join(makeTemporaryDirectory(context), LINKED_DIRECTORY);
  runGit(root, [...LINKED_TREE_ARGUMENTS, linkedRoot]);
  return linkedRoot;
};

const runInSharedEnvironment = (operation) => runInEnvironment({ ...sharedEnvironment }, operation);
const runInZone = (zone, operation) => {
  const { TZ: ambientZone } = process.env;
  process.env.TZ = zone;
  try {
    return operation();
  } finally {
    if (ambientZone === undefined) delete process.env.TZ;
    else process.env.TZ = ambientZone;
  }
};
const approvePlan = (root) => runInSharedEnvironment(() => recordApproval(root, PLAN));
const runInProcess = (root, { argumentsList, environment = {}, stagesPath }) => {
  const output = [];
  const diagnostics = [];
  mock.timers.enable({ apis: [...MOCKED_CLOCK], now: new Date(LOCAL_NOON) });
  try {
    const exitCode = runInSharedEnvironment(() => main(argumentsList, {
      cwd: root, env: { ...sharedEnvironment, ...environment }, stagesPath,
      stdout: (text) => output.push(text), stderr: (text) => diagnostics.push(text),
    }));
    return { exitCode, stdout: output.join(EMPTY_TEXT), stderr: diagnostics.join(EMPTY_TEXT) };
  } finally {
    mock.timers.reset();
  }
};
const runInChild = (root, { argumentsList, environment = {}, commandPath = cliPath }) => {
  const { status: exitCode, stdout, stderr, error } = spawnSync(process.execPath, [commandPath, ...argumentsList], {
    cwd: root, env: { ...sharedEnvironment, ...environment }, encoding: TEXT_ENCODING,
  });
  assert.ifError(error);
  return { exitCode, stdout, stderr };
};
const runObserved = (context, { methods, observe, run }) => {
  const observedMethods = methods.map((method) => {
    const callOriginal = fs[method];
    return context.mock.method(fs, method, (...operands) => {
      observe(...operands);
      return callOriginal(...operands);
    });
  });
  syncBuiltinESMExports();
  try {
    return run();
  } finally {
    observedMethods.forEach((observedMethod) => observedMethod.mock.restore());
    syncBuiltinESMExports();
  }
};
const runWithDeniedCreation = (context, { directory, run }) => {
  const deniedPaths = [];
  const denyCreation = (...creation) => {
    const [path, , options] = creation;
    if (options?.flag !== EXCLUSIVE_CREATION || dirname(path) !== directory) return;
    deniedPaths.push(path);
    throw Object.assign(new Error(DENIAL_MESSAGE), { code: ACCESS_DENIED });
  };
  const execution = runObserved(context, { methods: ['writeFileSync'], observe: denyCreation, run });
  assert.equal(deniedPaths.length, SINGLE_DENIAL);
  return execution;
};

const composeText = (lines) => [...lines, EMPTY_TEXT].join(LINE_FEED);
const accept = (lines, diagnosticLines = []) =>
  ({ exitCode: SUCCESS_EXIT, stdout: composeText(lines), stderr: composeText(diagnosticLines) });
const refuse = (...lines) => ({ exitCode: REFUSED_EXIT, stdout: EMPTY_TEXT, stderr: composeText(lines) });
const fail = (...lines) => ({ exitCode: USAGE_EXIT, stdout: EMPTY_TEXT, stderr: composeText(lines) });

const composeUsageLine = (reason) => `Usage: node ${composePathToken(cliPath)} <slot file> | --write <slot file> --stage <id> [--plan <path>] [--queue-row <id>] [--decisions <path>#<heading>]... | --dispatch <plan> — ${reason}`;
const composeCannotRenderLine = (subject, reason) => `stage-render: CANNOT RENDER — ${subject}: ${reason}; upgrade the kit and its engine (/agent-workflow-kit upgrade)`;
const composeAbsentTableLine = (shownPath) => composeCannotRenderLine(STAGE_TABLE, `cannot read ${shownPath} (absent)`);
const composeAbsentEngineLine = (shownPath) => composeCannotRenderLine('references/procedures.md', `methodology engine not found/invalid at ${shownPath} (engine dir from AGENT_WORKFLOW_ENGINE_DIR is missing or not a directory (env-set-but-missing): ${shownPath}) — install it: npx @sabaiway/agent-workflow-engine@latest init  (or set AGENT_WORKFLOW_ENGINE_DIR)`);
const composeRefusedSlotLine = (reason) => `stage-render: REFUSE — docs/plans/next-session.json: ${reason}`;
const composeUnapprovedLine = (stage, cause) => `stage-render: REFUSE — ${stage}: the plan docs/plans/guide.md does not pass its approval check${cause}`;
const composeMissingApprovalLine = (stage) => composeUnapprovedLine(stage, `; the stage is waiting-on-approval; plan-approval: REFUSE — docs/plans/guide.md: no matching approval record; if the approved text stands, record from its essence file; otherwise obtain a new yes, then node ${composePathToken(approvalCheckPath)} record docs/plans/guide.md --essence-file <file>`);
const composeUnreadablePlanLine = (stage, shownName) => composeUnapprovedLine(stage, `; plan-approval: REFUSE — docs/plans/guide.md: docs/plans/${shownName}.md must be a readable regular plan file (invalid UTF-8 in the file (fail closed))`);
const composeStructureLines = (stage, epicFindings = BROKEN_EPIC_FINDINGS) => [
  composeUnapprovedLine(stage, '; plan-approval: REFUSE — docs/plans/guide.md: the plan structure does not accept; follow the findings below and check again'),
  `docs/plans/guide.md:1: story-store: ${epicFindings}`,
];
const composeRecordFailedLine = (recordPath, reason) => `stage-render: ERROR — cannot record the stage at ${recordPath}: ${reason}`;
const composeMalformedLine = (shownRoot) => `plan-approval: malformed entry at ${shownRoot}/.git/agent-workflow-plan-approvals.jsonl: line 1`;
const WRITE_FAILED_LINE = `stage-render: ERROR — cannot write docs/plans/next-session.json: ${SHOWN_DENIAL_MESSAGE}`;

const renderCommand = `node ${composePathToken(kitRoot)}/tools/stage-render/cli.mjs docs/plans/next-session.json`;
const WRITTEN_LINES = Object.freeze([
  'stage-render: WRITTEN — docs/plans/next-session.json; its render line and the command that runs it here:',
  'node <kit>/tools/stage-render/cli.mjs docs/plans/next-session.json',
]);
const composeWrittenLines = (stage) => [
  ...WRITTEN_LINES, renderCommand,
  'the start prompt, shown to the user unchanged:', START_LABELS[stage],
  `To start: run \`${renderCommand}\` and follow the stage it prints.`,
];
const composeDispatchLines = (approval) => [
  '```aw-plan-approval', `{"plan":"docs/plans/guide.md","approval":"${approval}","check":${JSON.stringify(approvalCheckPath)}}`, '```',
];
const composeSlotText = (slots) => `${JSON.stringify({ schema: SLOT_SCHEMA, ...slots }, undefined, JSON_INDENT)}\n`;
const composeRecordText = (stage, writePermission) => `{
  "schema": 1,
  "stage": ${stage === undefined ? 'null' : `"${stage}"`},
  "slotFile": "docs/plans/next-session.json",
  "writes": "${writePermission}"
}
`;

const readText = (root, relativePath) => fs.readFileSync(join(root, relativePath), TEXT_ENCODING);
const readApprovalDigest = (root) => JSON.parse(readText(root, APPROVAL_RECORD)).approval;
const snapshotExcept = (root, ...relativePaths) =>
  snapshotTree(root).filter((entry) => !relativePaths.some((relativePath) => entry.startsWith(`${relativePath}\t`)));
const composeDeclaredSlots = (stage) =>
  Object.fromEntries(Object.entries(stages[stage].slots).map(([name, kind]) => [name, SLOT_VALUES[kind]]));
const writeSlots = (root, stage) => write(root, SLOT, composeSlotText({ stage, date: SLOT_DATE, ...composeDeclaredSlots(stage) }));
const breakFirstApprovalLine = (root) => write(root, APPROVAL_RECORD, MALFORMED_APPROVAL + readText(root, APPROVAL_RECORD));
const breakEpic = (root) => write(root, EPIC, brokenEpicBody);

const assertRendered = ({ exitCode, stdout, stderr }, stage) => {
  assert.deepEqual({ exitCode, stderr }, { exitCode: SUCCESS_EXIT, stderr: EMPTY_TEXT });
  const [heading, , precedence, limit, ...remainingLines] = stdout.split(LINE_FEED);
  assert.deepEqual([heading, precedence, limit], [`# Stage: ${stage} (docs/plans/next-session.json)`, PRECEDENCE_LINE, CANNOT_PROCEED_LINE]);
  assert.ok(remainingLines.includes(`Goal: ${stages[stage].goal}`), stdout);
};
const grantAnyPermission = (root) => {
  writeSlots(root, TESTS_STAGE);
  assertRendered(runInProcess(root, { argumentsList: [SLOT] }), TESTS_STAGE);
  assert.equal(readText(root, STAGE_RECORD), composeRecordText(TESTS_STAGE, ANY_PERMISSION));
};
const assertRecordFailed = ({ exitCode, stdout, stderr }, recordPath) => {
  assert.deepEqual({ exitCode, stdout }, { exitCode: USAGE_EXIT, stdout: EMPTY_TEXT });
  assert.ok(stderr.startsWith(composeRecordFailedLine(recordPath, EMPTY_TEXT)), stderr);
};

describe('spec:stage-render/S2 record-gated rendering checks the live structure', () => {
  for (const stage of GATED_STAGES) {
    it(stage, (context) => {
      const root = makeRepository(context);
      const render = () => runInProcess(root, { argumentsList: [SLOT] });
      writeSlots(root, stage);
      assert.deepEqual(render(), refuse(composeMissingApprovalLine(stage)));

      approvePlan(root);
      assertRendered(render(), stage);

      breakEpic(root);
      const initialSnapshot = snapshotExcept(root, STAGE_RECORD);
      assert.deepEqual(render(), refuse(...composeStructureLines(stage)));
      assert.deepEqual(snapshotExcept(root, STAGE_RECORD), initialSnapshot);

      write(root, EPIC, epicBody);
      write(root, `${PLANS_REL}/${UNREADABLE_NAME}.md`, UNREADABLE_PLAN_BYTES);
      assert.deepEqual(render(), refuse(composeUnreadablePlanLine(stage, UNREADABLE_NAME)));
    });
  }
});

describe('spec:stage-render/S4 dispatch part checks the live structure', () => {
  it('prints exactly one approval block only for a matching record', (context) => {
    const root = makeRepository(context);
    const dispatch = () => runInProcess(root, { argumentsList: DISPATCH_PLAN });
    assert.deepEqual(dispatch(), refuse(composeMissingApprovalLine(DISPATCH_FLAG)));

    approvePlan(root);
    const approval = readApprovalDigest(root);
    assert.match(approval, /^[a-f0-9]{64}$/u);
    assert.deepEqual(dispatch(), accept(composeDispatchLines(approval)));
    assert.ok(fs.statSync(approvalCheckPath).isFile());

    breakEpic(root);
    const initialSnapshot = snapshotTree(root);
    assert.deepEqual(dispatch(), refuse(...composeStructureLines(DISPATCH_FLAG)));
    assert.deepEqual(snapshotTree(root), initialSnapshot);
  });
});

const outcomeRows = Object.freeze([
  {
    outcomes: ['usage'], name: 'a control byte in an operand',
    arrange: () => ({
      argumentsList: [`${PLANS_REL}/line\nbreak.json`], writtenPaths: [],
      expected: fail(composeUsageLine('docs/plans/line\\u000abreak.json carries a control byte')),
    }),
  },
  ...[['a render', [SLOT], [STAGE_RECORD]], ['a write', WRITE_OTHER_PAUSE, []]].flatMap(([command, argumentsList, writtenPaths]) => [
    {
      outcomes: ['cannotRender'], name: `${command} with an absent stage table`,
      arrange: ({ root, shownRoot }) => ({
        argumentsList, writtenPaths, stagesPath: join(root, ABSENT_TABLE), expected: fail(composeAbsentTableLine(`${shownRoot}/${ABSENT_TABLE}`)),
      }),
    },
    {
      outcomes: ['cannotRender'], name: `${command} with a refused stage table`,
      arrange: ({ root }) => {
        write(root, REFUSED_TABLE, JSON.stringify({ [LINE_SEPARATOR_NAME]: true }));
        return {
          argumentsList, writtenPaths, stagesPath: join(root, REFUSED_TABLE),
          expected: fail(composeCannotRenderLine(STAGE_TABLE, 'the stage table: unknown key "line\\u2028break"')),
        };
      },
    },
  ]),
  {
    outcomes: ['cannotRender'], name: 'an absent engine',
    arrange: ({ root, shownRoot }) => {
      writeSlots(root, PAUSE_STAGE);
      return {
        argumentsList: [SLOT], environment: { [ENGINE_ENV]: join(root, ABSENT_ENGINE) },
        expected: fail(composeAbsentEngineLine(`${shownRoot}/${ABSENT_ENGINE}`)),
      };
    },
  },
  {
    outcomes: ['refused'], name: 'an unknown key in the slot file',
    arrange: ({ root }) => {
      write(root, SLOT, composeSlotText({ stage: PAUSE_STAGE, date: SLOT_DATE, [LINE_SEPARATOR_NAME]: true }));
      return { argumentsList: [SLOT], expected: refuse(composeRefusedSlotLine('docs/plans/next-session.json: unknown key "line\\u2028break"')) };
    },
  },
  {
    outcomes: ['unapproved'], name: 'an unreadable plan in flight',
    arrange: ({ root }) => {
      writeSlots(root, TESTS_STAGE);
      write(root, `${PLANS_REL}/${LINE_SEPARATOR_NAME}.md`, UNREADABLE_PLAN_BYTES);
      return { argumentsList: [SLOT], expected: refuse(composeUnreadablePlanLine(TESTS_STAGE, SHOWN_LINE_SEPARATOR_NAME)) };
    },
  },
  {
    outcomes: ['unapproved', 'finding'], name: 'an epic without a state',
    arrange: ({ root }) => {
      write(root, `${EPICS_REL}/${LINE_SEPARATOR_NAME}.md`, STATELESS_EPIC);
      return { argumentsList: DISPATCH_PLAN, writtenPaths: [], expected: refuse(...composeStructureLines(DISPATCH_FLAG, STATELESS_EPIC_FINDING)) };
    },
  },
  {
    outcomes: ['malformed', 'text'], name: 'a malformed approval line before the matching one',
    arrange: ({ root, shownRoot }) => {
      approvePlan(root);
      const approval = readApprovalDigest(root);
      breakFirstApprovalLine(root);
      return { argumentsList: DISPATCH_PLAN, writtenPaths: [], expected: accept(composeDispatchLines(approval), [composeMalformedLine(shownRoot)]) };
    },
  },
  {
    outcomes: ['unapproved', 'malformed'], name: 'a malformed approval line alone',
    arrange: ({ root, shownRoot }) => {
      write(root, APPROVAL_RECORD, MALFORMED_APPROVAL);
      return {
        argumentsList: DISPATCH_PLAN, writtenPaths: [],
        expected: refuse(composeMissingApprovalLine(DISPATCH_FLAG), composeMalformedLine(shownRoot)),
      };
    },
  },
  {
    outcomes: ['unlocated'], name: 'a git that cannot answer',
    arrange: ({ root }) => {
      write(root, `${GIT_STAND_IN_DIRECTORY}/${GIT_COMMAND}`, FAILING_GIT);
      fs.chmodSync(join(root, GIT_STAND_IN_DIRECTORY, GIT_COMMAND), EXECUTABLE_MODE);
      return {
        argumentsList: [SLOT], writtenPaths: [], environment: { PATH: join(root, GIT_STAND_IN_DIRECTORY) },
        expected: fail('stage-render: ERROR — cannot locate the git directory of agent-workflow-stage.json: git rev-parse --absolute-git-dir exited 3 (line\\u2028break)'),
      };
    },
  },
  {
    outcomes: ['recordFailed'], name: 'a link at the record path, never written through',
    arrange: ({ root, shownRoot }) => {
      writeSlots(root, PAUSE_STAGE);
      fs.symlinkSync(join(root, CLAIMED_DOCUMENT), join(root, STAGE_RECORD));
      const shownRecord = `${shownRoot}/${STAGE_RECORD}`;
      return {
        argumentsList: [SLOT], writtenPaths: [],
        expected: fail(composeRecordFailedLine(shownRecord,
          `[agent-workflow-kit] ${shownRecord} is a symlink — refusing to replace it (a write would clobber the link target)`)),
      };
    },
  },
  {
    outcomes: ['writeFailed'], name: 'a denied creation of the first slot file',
    arrange: ({ root }) => ({ argumentsList: WRITE_EPIC, deniedDirectory: join(root, PLANS_REL), expected: fail(WRITE_FAILED_LINE) }),
  },
  {
    outcomes: ['written', 'text', 'startHeader'], name: 'a written slot file in a main tree',
    arrange: () => ({ argumentsList: WRITE_PAUSE, writtenPaths: [STAGE_RECORD, SLOT], expected: accept(composeWrittenLines(PAUSE_STAGE)) }),
  },
]);

const RETIRED_OPTIONS = Object.freeze([['--epic', EPIC], ['--story', 'S1'], ['--file', NOTES_DOCUMENT]]);
const usageRows = Object.freeze([
  { name: 'no argument', argumentsList: [], reason: COMMAND_REASON },
  { name: 'an unknown flag taken for a slot file', argumentsList: [UNKNOWN_FLAG], reason: COMMAND_REASON },
  { name: 'a second slot file ignored', argumentsList: [SLOT, SLOT], reason: COMMAND_REASON },
  { name: '--dispatch with no plan', argumentsList: [DISPATCH_FLAG], reason: DISPATCH_REASON },
  { name: 'a second operand of --dispatch ignored', argumentsList: [...DISPATCH_PLAN, SLOT], reason: DISPATCH_REASON },
  { name: '--write with no stage', argumentsList: [WRITE_FLAG, SLOT], reason: WRITE_REASON },
  { name: '--stage with no value', argumentsList: [WRITE_FLAG, SLOT, STAGE_FLAG], reason: WRITE_REASON },
  { name: 'an unknown flag of --write ignored', argumentsList: [...WRITE_PAUSE, UNKNOWN_FLAG], reason: WRITE_REASON },
  ...RETIRED_OPTIONS.flatMap(([flag, operand]) => [
    { name: `the retired ${flag} taken at a stage with no slot`, argumentsList: [...WRITE_PAUSE, flag, operand], reason: WRITE_REASON },
    { name: `the retired ${flag} taken after --plan`, argumentsList: [...composePlanWrite(TESTS_STAGE), flag, operand], reason: WRITE_REASON },
  ]),
]);
const FORBIDDEN_READS = Object.freeze(['readFileSync', 'openSync', 'readdirSync', 'lstatSync', 'statSync', 'existsSync']);
const FORBIDDEN_PROMISED_READS = Object.freeze(['readFile', 'open', 'readdir', 'lstat', 'stat']);

const childRows = Object.freeze([
  {
    name: 'exit 0 with the rendering on stdout and a malformed approval line on stderr',
    arrange: (root) => {
      writeSlots(root, TESTS_STAGE);
      approvePlan(root);
      const rendered = runInProcess(root, { argumentsList: [SLOT] });
      assertRendered(rendered, TESTS_STAGE);
      breakFirstApprovalLine(root);
      return { argumentsList: [SLOT], expected: { ...rendered, stderr: composeText([composeMalformedLine(root)]) } };
    },
  },
  {
    name: 'exit 1 with the refusal on stderr',
    arrange: () => ({ argumentsList: DISPATCH_PLAN, expected: refuse(composeMissingApprovalLine(DISPATCH_FLAG)) }),
  },
  {
    name: 'exit 2 with the usage of the given argument on stderr',
    arrange: () => ({ argumentsList: [DISPATCH_FLAG], expected: fail(composeUsageLine(DISPATCH_REASON)) }),
  },
]);

describe('spec:stage-render/S6 CLI IO seam', () => {
  it('names a row per outcome', () => {
    const reachedOutcomes = [...new Set(outcomeRows.flatMap(({ outcomes }) => outcomes))];
    assert.deepEqual(Object.keys(OUTCOME_LINES).sort(), reachedOutcomes.sort());
  });
  for (const { outcomes, name, arrange } of outcomeRows) {
    it(`prints ${outcomes.join(' and ')} whole and escaped for ${name}`, (context) => {
      const root = makeRepository(context, LINE_SEPARATOR_NAME);
      const shownRoot = join(dirname(root), SHOWN_LINE_SEPARATOR_NAME);
      const { deniedDirectory, expected, writtenPaths = [STAGE_RECORD], ...invocation } = arrange({ root, shownRoot });
      const initialSnapshot = snapshotExcept(root, ...writtenPaths);
      const run = () => runInProcess(root, invocation);
      const execution = deniedDirectory === undefined ? run() : runWithDeniedCreation(context, { directory: deniedDirectory, run });
      assert.deepEqual(execution, expected);
      assert.deepEqual(snapshotExcept(root, ...writtenPaths), initialSnapshot);
    });
  }
  it('prints no literal text past the outcome table', () => {
    const source = fs.readFileSync(cliPath, TEXT_ENCODING);
    assert.doesNotMatch(source, /\b(?:stdout|stderr)\s*\(\s*['"`][A-Za-z]/u);
  });
  it('returns usage without a read, a spawn, a write or a process exit', (context) => {
    const root = makeRepository(context);
    const initialSnapshot = snapshotTree(root);
    const calls = [];
    const forbid = (owner, name) => context.mock.method(owner, name, () => {
      calls.push(name);
      throw new Error(`${name} was called`);
    });
    FORBIDDEN_READS.forEach((name) => forbid(fs, name));
    FORBIDDEN_PROMISED_READS.forEach((name) => forbid(fs.promises, name));
    forbid(childProcess, 'spawnSync');
    forbid(process, 'exit');
    syncBuiltinESMExports();
    try {
      for (const { name, argumentsList, reason } of usageRows) {
        assert.deepEqual(runInProcess(root, { argumentsList }), fail(composeUsageLine(reason)), name);
      }
    } finally {
      context.mock.restoreAll();
      syncBuiltinESMExports();
    }
    assert.deepEqual(calls, []);
    assert.deepEqual(snapshotTree(root), initialSnapshot);
  });
  for (const { name, arrange } of childRows) {
    it(`the entry answers ${name}`, (context) => {
      const root = makeRepository(context);
      const { argumentsList, expected } = arrange(root);
      assert.deepEqual(runInChild(root, { argumentsList }), expected);
    });
  }
});

describe('spec:stage-render/S13 writes only validated slots after the live approval check', () => {
  for (const stage of GATED_STAGES) {
    it(stage, (context) => {
      const root = makeRepository(context);
      const writeStage = () => runInProcess(root, { argumentsList: composePlanWrite(stage) });
      const untouchedSnapshot = snapshotTree(root);
      assert.deepEqual(writeStage(), refuse(composeMissingApprovalLine(stage)));
      assert.deepEqual(snapshotTree(root), untouchedSnapshot);

      approvePlan(root);
      const approvedSnapshot = snapshotTree(root);
      assert.deepEqual(writeStage(), accept(composeWrittenLines(stage)));
      assert.equal(readText(root, SLOT), composeSlotText({ stage, date: CLOCK_DATE, plan: PLAN }));
      assert.deepEqual(snapshotExcept(root, SLOT), approvedSnapshot);
      assertRendered(runInProcess(root, { argumentsList: [SLOT] }), stage);

      breakEpic(root);
      const writtenSnapshot = snapshotTree(root);
      assert.deepEqual(writeStage(), refuse(...composeStructureLines(stage)));
      assert.deepEqual(snapshotTree(root), writtenSnapshot);
    });
  }
  it('writes a rendering slot file from --plan alone for a plan with no Story line at every stage naming a plan', (context) => {
    const declaredStages = Object.keys(stages).filter((stage) => Object.values(stages[stage].slots).includes(PLAN_KIND));
    assert.deepEqual(declaredStages, PLAN_STAGES);
    const root = makeRepository(context);
    fs.rmSync(join(root, EPIC));
    write(root, PLAN, approvedPlanBody);
    const checkStage = (stage) => {
      assert.deepEqual(runInProcess(root, { argumentsList: composePlanWrite(stage) }), accept(composeWrittenLines(stage)));
      assert.equal(readText(root, SLOT), composeSlotText({ stage, date: CLOCK_DATE, plan: PLAN }));
      assertRendered(runInProcess(root, { argumentsList: [SLOT] }), stage);
    };
    checkStage(WAITING_STAGE);
    approvePlan(root);
    GATED_STAGES.forEach(checkStage);
  });
  it('writes the decisions and queue-row slots of a stage that names them, dated by the local day and never the UTC one', (context) => {
    const root = makeRepository(context);
    const execution = runInZone(ZONE_AHEAD_OF_THE_UTC_DAY, () => runInProcess(root, { argumentsList: WRITE_EPIC }));
    assert.deepEqual(execution, accept(composeWrittenLines(EPIC_STAGE)));
    assert.equal(readText(root, SLOT), composeSlotText({
      stage: EPIC_STAGE, date: CLOCK_DATE, 'queue-row': QUEUE_ROW, decisions: [{ path: NOTES_DOCUMENT, heading: DECISIONS_HEADING }],
    }));
  });
  it('refuses a plan outside the plans directory and a link at the slot file, and keeps the bytes', (context) => {
    const root = makeRepository(context);
    writeSlots(root, TESTS_STAGE);
    const validSnapshot = snapshotTree(root);
    assert.deepEqual(runInProcess(root, { argumentsList: [WRITE_FLAG, SLOT, STAGE_FLAG, TESTS_STAGE, PLAN_FLAG, OUTSIDE_PLAN] }),
      refuse(composeRefusedSlotLine('docs/plans/next-session.json: slot "plan" is not a plan path')));
    assert.deepEqual(snapshotTree(root), validSnapshot);

    const bodyPath = join(root, SLOT_BODY);
    fs.renameSync(join(root, SLOT), bodyPath);
    fs.symlinkSync(bodyPath, join(root, SLOT));
    const linkedSlotSnapshot = snapshotTree(root);
    const refusal = refuse(composeRefusedSlotLine('docs/plans/next-session.json: docs/plans/next-session.json is a link'));
    assert.deepEqual(runInProcess(root, { argumentsList: composePlanWrite(TESTS_STAGE) }), refusal);
    assert.deepEqual(snapshotTree(root), linkedSlotSnapshot);
    assert.deepEqual(runInProcess(root, { argumentsList: [SLOT] }), refusal);
    assert.deepEqual(snapshotExcept(root, STAGE_RECORD), linkedSlotSnapshot);
  });
  it('replaces an earlier slot file by one rename of the whole new text beside it, never by a copy over it or a removal first', (context) => {
    const root = makeRepository(context);
    const slotPath = join(root, SLOT);
    writeSlots(root, PAUSE_STAGE);
    const earlierText = readText(root, SLOT);
    const replacements = [];
    const observe = (source, target) => {
      if (target !== slotPath) return;
      const [replacedText, newText] = [target, source].map((path) => fs.readFileSync(path, TEXT_ENCODING));
      replacements.push({ directory: dirname(source), replacedText, newText });
    };
    const execution = runObserved(context, { methods: ['renameSync'], observe, run: () => runInProcess(root, { argumentsList: WRITE_PAUSE }) });
    assert.deepEqual(execution, accept(composeWrittenLines(PAUSE_STAGE)));
    const newText = composeSlotText({ stage: PAUSE_STAGE, date: CLOCK_DATE });
    assert.deepEqual(replacements, [{ directory: join(root, PLANS_REL), replacedText: earlierText, newText }]);
    assert.equal(readText(root, SLOT), newText);
  });
  it('in a linked tree --write prints the written line, the render line and the render command alone', (context) => {
    const linkedRoot = makeLinkedTree(context, makeRepository(context));
    assert.deepEqual(runInProcess(linkedRoot, { argumentsList: WRITE_PAUSE }), accept([...WRITTEN_LINES, renderCommand]));
  });
  it('composes every printed line before the write: a kit root holding a backtick refuses naming it, writes no slot file and leaves the record', (context) => {
    const root = makeRepository(context);
    const copyRoot = join(makeTemporaryDirectory(context), BACKTICK_DIRECTORY);
    fs.cpSync(kitRoot, copyRoot, { recursive: true });
    approvePlan(root);
    grantAnyPermission(root);
    fs.rmSync(join(root, SLOT));
    const grantedSnapshot = snapshotTree(root);
    const refusal = runInChild(root, { argumentsList: WRITE_PAUSE, commandPath: join(copyRoot, COMMAND_FILE) });
    assert.deepEqual(refusal, refuse(composeRefusedSlotLine(`the start prompt command carries a backtick (kit root: ${copyRoot})`)));
    assert.deepEqual(snapshotTree(root), grantedSnapshot);
  });
  it('beside a valid slot file a render of another name records authoring naming the one slot file, and a --write to another name leaves the record', (context) => {
    const root = makeRepository(context);
    const refusal = refuse('stage-render: REFUSE — docs/plans/other-session.json: docs/plans/other-session.json is not the slot file docs/plans/next-session.json');
    approvePlan(root);
    grantAnyPermission(root);
    fs.copyFileSync(join(root, SLOT), join(root, OTHER_SLOT));
    assert.deepEqual(runInProcess(root, { argumentsList: [OTHER_SLOT] }), refusal);
    assert.equal(readText(root, STAGE_RECORD), composeRecordText(undefined, AUTHORING_PERMISSION));

    fs.rmSync(join(root, OTHER_SLOT));
    grantAnyPermission(root);
    const grantedSnapshot = snapshotTree(root);
    assert.deepEqual(runInProcess(root, { argumentsList: WRITE_OTHER_PAUSE }), refusal);
    assert.deepEqual(snapshotTree(root), grantedSnapshot);
  });
  it('a non-gated --write whose record write fails writes no slot file', (context) => {
    const root = makeRepository(context);
    const recordPath = join(root, STAGE_RECORD);
    fs.mkdirSync(recordPath);
    const initialSnapshot = snapshotTree(root);
    assertRecordFailed(runInProcess(root, { argumentsList: WRITE_PAUSE }), recordPath);
    assert.deepEqual(snapshotTree(root), initialSnapshot);
  });
  it('a non-gated --write whose slot write fails after the record keeps the earlier slot file and the authoring record', (context) => {
    const root = makeRepository(context);
    approvePlan(root);
    grantAnyPermission(root);
    const initialSnapshot = snapshotExcept(root, STAGE_RECORD);
    const execution = runWithDeniedCreation(context, {
      directory: join(root, PLANS_REL), run: () => runInProcess(root, { argumentsList: WRITE_PAUSE }),
    });
    assert.deepEqual(execution, fail(WRITE_FAILED_LINE));
    assert.deepEqual(snapshotExcept(root, STAGE_RECORD), initialSnapshot);
    assert.equal(readText(root, STAGE_RECORD), composeRecordText(PAUSE_STAGE, AUTHORING_PERMISSION));
  });
});

const FILE_READS = Object.freeze(['openSync', 'readFileSync', 'statSync', 'lstatSync']);
const refusedRenderRows = Object.freeze([
  {
    name: 'the table',
    arrange: (root) => ({ stagesPath: join(root, ABSENT_TABLE), expected: fail(composeAbsentTableLine(join(root, ABSENT_TABLE))) }),
  },
  {
    name: 'the slot file',
    arrange: (root) => {
      write(root, SLOT, composeSlotText({ stage: UNKNOWN_STAGE, date: SLOT_DATE }));
      return { expected: refuse(composeRefusedSlotLine('docs/plans/next-session.json: stage "unknown-stage" is not a stage id')) };
    },
  },
  {
    name: 'the approval match',
    arrange: (root) => {
      breakEpic(root);
      return { expected: refuse(...composeStructureLines(TESTS_STAGE)) };
    },
  },
  {
    name: 'the engine',
    arrange: (root) => ({
      environment: { [ENGINE_ENV]: join(root, ABSENT_ENGINE) }, expected: fail(composeAbsentEngineLine(join(root, ABSENT_ENGINE))),
    }),
  },
]);

describe('spec:stage-render/S14 the render records its stage in the git directory', () => {
  for (const { name, arrange } of refusedRenderRows) {
    it(`a refusal of ${name} leaves authoring with a null stage over an earlier any, recorded before the first read of a file`, (context) => {
      const root = makeRepository(context);
      approvePlan(root);
      grantAnyPermission(root);
      const { expected, ...overrides } = arrange(root);
      const [gitDirectory, recordPath] = [GIT_DIRECTORY, STAGE_RECORD].map((path) => join(root, path));
      const recordsAtReads = [];
      const observe = (path) => {
        if (path !== gitDirectory && !`${path}`.startsWith(recordPath)) recordsAtReads.push(readText(root, STAGE_RECORD));
      };
      const run = () => runInProcess(root, { argumentsList: [SLOT], ...overrides });
      assert.deepEqual(runObserved(context, { methods: FILE_READS, observe, run }), expected);
      assert.equal(recordsAtReads.at(0), composeRecordText(undefined, AUTHORING_PERMISSION));
      assert.equal(readText(root, STAGE_RECORD), composeRecordText(undefined, AUTHORING_PERMISSION));
    });
  }
  it('a composed record-gated rendering records any, every other one authoring with its stage', (context) => {
    const root = makeRepository(context);
    const checkStage = (stage, writePermission) => {
      writeSlots(root, stage);
      assertRendered(runInProcess(root, { argumentsList: [SLOT] }), stage);
      assert.equal(readText(root, STAGE_RECORD), composeRecordText(stage, writePermission), stage);
    };
    const otherStages = Object.keys(stages).filter((stage) => !GATED_STAGES.includes(stage));
    otherStages.forEach((stage) => checkStage(stage, AUTHORING_PERMISSION));
    approvePlan(root);
    GATED_STAGES.forEach((stage) => checkStage(stage, ANY_PERMISSION));
  });
  it('--write of a stage outside RECORD_GATED_STAGES records authoring with its stage, while --write of a record-gated stage, a refused --write and --dispatch leave the record', (context) => {
    const root = makeRepository(context);
    approvePlan(root);
    grantAnyPermission(root);
    const grantedSnapshot = snapshotExcept(root, SLOT);
    assert.deepEqual(runInProcess(root, { argumentsList: composePlanWrite(CODE_STAGE) }), accept(composeWrittenLines(CODE_STAGE)));
    assert.equal(readText(root, SLOT), composeSlotText({ stage: CODE_STAGE, date: CLOCK_DATE, plan: PLAN }), 'never the date of the earlier slot file');
    assert.deepEqual(runInProcess(root, { argumentsList: DISPATCH_PLAN }), accept(composeDispatchLines(readApprovalDigest(root))));
    assert.deepEqual(runInProcess(root, { argumentsList: composePlanWrite(PAUSE_STAGE) }),
      refuse('stage-render: REFUSE — --stage: the stage pause names no plan slot'));
    assert.deepEqual(snapshotExcept(root, SLOT), grantedSnapshot);

    assert.deepEqual(runInProcess(root, { argumentsList: WRITE_PAUSE }), accept(composeWrittenLines(PAUSE_STAGE)));
    assert.equal(readText(root, STAGE_RECORD), composeRecordText(PAUSE_STAGE, AUTHORING_PERMISSION));
  });
  for (const [variable, composeOverrides] of [
    [RECEIPTS_VARIABLE, (foreignRoot) => ({ [RECEIPTS_VARIABLE]: join(foreignRoot, RECEIPTS_BASENAME) })],
    [GIT_DIRECTORY_VARIABLE, (foreignRoot) => ({ [GIT_DIRECTORY_VARIABLE]: join(foreignRoot, GIT_DIRECTORY), [WORK_TREE_VARIABLE]: foreignRoot })],
  ]) {
    it(`the entry records in the checkout's own git directory whatever ${variable} names`, (context) => {
      const root = makeRepository(context);
      const foreignRoot = makeRepository(context);
      writeSlots(root, PAUSE_STAGE);
      const foreignSnapshot = snapshotTree(foreignRoot);
      assertRendered(runInChild(root, { argumentsList: [SLOT], environment: composeOverrides(foreignRoot) }), PAUSE_STAGE);
      assert.equal(readText(root, STAGE_RECORD), composeRecordText(PAUSE_STAGE, AUTHORING_PERMISSION));
      assert.deepEqual(snapshotTree(foreignRoot), foreignSnapshot);
    });
  }
  it('a linked work tree records in its own git directory alone', (context) => {
    const root = makeRepository(context);
    const linkedRoot = makeLinkedTree(context, root);
    writeSlots(linkedRoot, PAUSE_STAGE);
    assertRendered(runInProcess(linkedRoot, { argumentsList: [SLOT] }), PAUSE_STAGE);
    assert.equal(readText(root, LINKED_STAGE_RECORD), composeRecordText(PAUSE_STAGE, AUTHORING_PERMISSION));
    assert.equal(fs.existsSync(join(root, STAGE_RECORD)), false);
  });
  it('with no git directory nothing is recorded and the stage renders', (context) => {
    const root = makeTemporaryDirectory(context);
    assert.equal(resolveGitLocation(root, { env: sharedEnvironment }).state, NOT_A_REPOSITORY);
    writeSlots(root, PAUSE_STAGE);
    const initialSnapshot = snapshotTree(root);
    assertRendered(runInProcess(root, { argumentsList: [SLOT] }), PAUSE_STAGE);
    assert.deepEqual(snapshotTree(root), initialSnapshot);
  });
  it('a denied creation in the git directory exits 2 naming the record, records nothing and prints no template', (context) => {
    const root = makeRepository(context);
    writeSlots(root, PAUSE_STAGE);
    const initialSnapshot = snapshotTree(root);
    const execution = runWithDeniedCreation(context, {
      directory: join(root, GIT_DIRECTORY), run: () => runInProcess(root, { argumentsList: [SLOT] }),
    });
    assert.deepEqual(execution, fail(composeRecordFailedLine(join(root, STAGE_RECORD), SHOWN_DENIAL_MESSAGE)));
    assert.deepEqual(snapshotTree(root), initialSnapshot);
  });
});
