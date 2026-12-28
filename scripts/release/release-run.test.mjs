import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { EMPTY_TEXT, LINE_FEED, SPACE, TEXT_ENCODING } from '../testing/process-text/index.mjs';
import { GIT_CONFIGURATION_COMMAND, makeTemporaryDirectory } from '../testing/repository-builders/index.mjs';
import { buildReceipt, fingerprint, lockPath, readReceipt, receiptPath, RELEASE_RUN_RECEIPT_BASENAME } from './release-receipt.mjs';
import { EXIT, STAGES } from './release-stages.mjs';
import {
  CACHED_DIFF, EXPECT, LOCK_FILE, MESSAGE_FILE, NEW_HEAD, OLD_HEAD, PORCELAIN, RECEIPT_FILE, TOKEN_FILE,
  makeResumeReceipt, makeWorld,
} from './release-run-harness.test.mjs';

const exitCodeBeforeImport = process.exitCode;
const releaseRun = await import('./release-run.mjs');
const exitCodeAfterImport = process.exitCode;
const { parseArgs, renderPlan, runRelease, writeAtomic } = releaseRun;

const COMMIT = 'commit';
const PREFLIGHT = 'preflight-remote';
const PUSH = 'push';
const SMOKE_CANDIDATE = 'smoke-candidate';
const AWAIT_CI = 'await-ci';
const LIVE = 'live';
const VERIFY = 'verify';
const SMOKE_INIT = 'smoke-init';
const PASSED = 'pass';
const FAILED = 'fail';
const RUNNING = 'running';
const UNKNOWN = 'unknown';
const UNPROVEN_LIVE_EXIT = 8;
const FROM_FLAG = '--from';
const PLAN_FLAG = '--plan';
const EXPECT_FLAG = '--expect';
const MESSAGE_FLAG = '--message-file';
const TOKEN_FLAG = '--token-file';
const APPROVED_FLAG = '--approved';
const REF_FLAG = '--ref';
const HEAD_FLAG = '--head';
const SMOKE_LINE_FLAG = '--smoke-line';
const SMOKE_FILE_FLAG = '--smoke-file';
const NODE_COMMAND = 'node';
const DIFF_COMMAND = 'diff';
const NO_PAGER_FLAG = '--no-pager';
const RELEASE_BRANCH = 'main';
const RELEASE_BRANCH_REFERENCE = 'refs/heads/main';
const RELEASE_REMOTE = 'origin';
const OTHER_APPROVAL = 'x';
const APPROVED_OPENING = 'approved:';
const RESUME_LINE_OPENING = "'node' 'scripts/release/release-run.mjs' '--from'";
const START_LINE_OPENING = "'node' 'scripts/release/release-run.mjs' '--message-file' '/repo/release message.txt' "
  + "'--expect' 'memory=7.1.2' '--expect' 'engine=4.4.0' '--expect' 'kit=10.5.0' '--token-file' '/repo/token file' "
  + "'--smoke-line' 'it'\\''s ready' '--smoke-file' 'state.json=ready' '--approved'";
const AWAIT_CI_SCRIPT = 'scripts/release/await-ci.mjs';
const AWAIT_CI_NOT_PASSED = 'stage await-ci is not pass before --from live';
const FAILED_COMMIT_ACCOUNTING = 'release-run: 0/8 stages passed · 1s · 1 invocation(s)';
const RED_CI_ACCOUNTING = 'release-run: 4/8 stages passed · 5s · 1 invocation(s)';
const COMPLETED_ACCOUNTING = 'release-run: 8/8 stages passed · 8s · 1 invocation(s)';
const SKIPPED_ENDING = ': skipped';
const STAGES_SKIPPED_BEFORE_VERIFY = Object.freeze([
  '1. commit: skipped', '2. preflight-remote: skipped', '3. push: skipped', '4. smoke-candidate: skipped',
  '5. await-ci: skipped', '6. live: skipped',
]);
const RELATIVE_MESSAGE = 'relative message.txt';
const RELATIVE_TOKEN = 'relative token';
const MISSING_MESSAGE = '/repo/missing.txt';
const SPLIT_PATH = 'bad\npath';
const UNSTAGED_STATUS = ' M unstaged\n';
const CHANGED_STATUS = ' M changed\n';
const QUESTION_MARK = '?';
const ESCAPED_QUESTION_MARK = '\\?';
const STATUS_READS_PER_STAGE = 2;
const OTHER_TREE = 'dddddddddddddddddddddddddddddddddddddddd';
const SECOND_PARENT = 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee';
const MERGE_REFERENCE = 'MERGE_HEAD';
const SEQUENCER_REFERENCES = Object.freeze([MERGE_REFERENCE, 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'REBASE_HEAD']);
const OUTSIDE_INDEX_STATUSES = Object.freeze([UNSTAGED_STATUS, 'MM half staged\n', '?? untracked\n', 'UU conflicted\n']);
const COMMON_DIRECTORY_QUERY = 'rev-parse --path-format=absolute --git-common-dir';
const STATUS_QUERY = 'git:status --porcelain --untracked-files=all';
const TREE_QUERY = 'git:write-tree';
const DIFF_QUERY = 'git:diff --cached --binary --no-ext-diff --no-textconv --ignore-submodules=none';
const HEAD_QUERY = 'git:rev-parse HEAD';
const LOCK_CALL = 'lock';
const HELD_LOCK = '{"pid":99,"startedAt":"then"}';
const LOCATION_VARIABLE_COUNT = 8;
const INHERITED_LOCATION = '/elsewhere';
const CHANNEL_VARIABLES = Object.freeze(['GIT_CONFIG_PARAMETERS', 'GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0']);
const CONFIGURATION_FILE_VARIABLE = 'GIT_CONFIG';
const CONFIGURATION_VARIABLES = Object.freeze([CONFIGURATION_FILE_VARIABLE, ...CHANNEL_VARIABLES, 'GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM']);
const NULL_DEVICE = '/dev/null';
const SWITCHED_ON = '1';
const KEPT_ENVIRONMENT = Object.freeze({ PATH: '/bin', GIT_AUTHOR_DATE: 'kept' });
const FILE_DEPENDENCIES = Object.freeze(['writeFileAtomic', 'createLock', 'removeLock']);
const STAGE_DEPENDENCIES = Object.freeze(['exec']);
const STAGE_CHILD_STREAMS = Object.freeze(['ignore', 'inherit', 'inherit']);
const ERROR_EVENT = 'error';
const THROWN_SPAWN_ERROR = 'spawn denied';
const EMITTED_SPAWN_ERROR = 'spawn emitted error';
const ENTRY_FILE = 'release-run.mjs';
const ENTRY_LINK = 'release-run-link.mjs';
const REMOVAL_ERROR = 'unlink denied';
const COMPLETED_WORDS = 'release itself completed';
const CLOCK_METHOD = 'now';
const FIXED_TIME = 123;
const RECEIPT_NAME = 'receipt.json';
const RECEIPT_BYTES = 'bytes';
const OCCUPIED = 'occupied';
const TEMPORARY_SUFFIX = '.tmp';
const UNSUPPORTED_SYNC_CODE = 'EINVAL';
const BROKEN_SYNC_CODE = 'EIO';
const RENAME_REFUSAL_CODES = Object.freeze(['EISDIR', 'ENOTEMPTY', 'EEXIST']);

const joinLines = (lines) => lines.join(LINE_FEED);
const startRelease = (world, options) => runRelease(world.args(options), world.deps);
const resumeRelease = (world, from) => startRelease(world, { from, approved: null });
const readStage = (receiptText, name) => JSON.parse(receiptText).stages.find((stage) => stage.name === name);
const readRecordedStage = (world, name) => readStage(world.files.get(RECEIPT_FILE), name);
const listChildren = (world) => world.calls.exec.map(({ stage }) => stage);
const findChild = (world, name) => world.calls.exec.find(({ stage }) => stage === name);
const omitDependencies = (dependencies, names) =>
  Object.fromEntries(Object.entries(dependencies).filter(([name]) => !names.includes(name)));
const makeStartArguments = (approved) => [
  FROM_FLAG, PREFLIGHT, ...Object.entries(EXPECT).flatMap(([name, version]) => [EXPECT_FLAG, `${name}=${version}`]),
  TOKEN_FLAG, TOKEN_FILE, APPROVED_FLAG, approved,
];
const makeCleanStartArguments = () => makeStartArguments(fingerprint({
  head: OLD_HEAD, porcelain: EMPTY_TEXT, cachedDiff: CACHED_DIFF, messageBytes: Buffer.alloc(0),
  ref: RELEASE_BRANCH, expect: EXPECT, smoke: [], tokenFile: TOKEN_FILE,
}));
const makeCleanStatuses = (count) => Array(count).fill(EMPTY_TEXT);
const makeResumedWorld = (from, options = {}) => makeWorld({ receipt: makeResumeReceipt(from), ...options });
const placeInDirectory = (world, directory) => ({
  ...omitDependencies(world.deps, FILE_DEPENDENCIES),
  git: async (commandArguments, options) => commandArguments.join(SPACE) === COMMON_DIRECTORY_QUERY
    ? { status: 0, stdout: directory, stderr: EMPTY_TEXT, error: null, signal: null }
    : world.deps.git(commandArguments, options),
});
const replaceMessageFile = (commandArguments, path) =>
  commandArguments.map((value) => value === MESSAGE_FILE ? path : value);

const refusedBeforeAnyChildRows = [
  {
    title: 'a HEAD moved before the resumed stage, named by the head seen and not by the expected one alone,', options: { receipt: makeResumeReceipt(SMOKE_CANDIDATE), headReads: [NEW_HEAD, OLD_HEAD], statusReads: makeCleanStatuses(2) },
    makeArguments: (world) => world.args({ from: SMOKE_CANDIDATE, approved: null }), reported: new RegExp(`HEAD.*${OLD_HEAD}`, 'u'),
  },
  {
    title: 'a tree dirtied before the resumed stage, named by the status line seen,', options: { receipt: makeResumeReceipt(SMOKE_CANDIDATE), headReads: [NEW_HEAD, NEW_HEAD], statusReads: [EMPTY_TEXT, CHANGED_STATUS] },
    makeArguments: (world) => world.args({ from: SMOKE_CANDIDATE, approved: null }), reported: /\bM changed\b/u,
  },
  ...SEQUENCER_REFERENCES.flatMap((sequencerRef) => [
    {
      title: `a committing START under ${sequencerRef}`, options: { sequencerRef },
      makeArguments: (world) => world.args(), reported: new RegExp(`in progress \\(${sequencerRef}`, 'u'),
    },
    {
      title: `a render under ${sequencerRef}`, options: { sequencerRef },
      makeArguments: (world) => world.args({ plan: true, approved: null }), reported: new RegExp(`in progress \\(${sequencerRef}`, 'u'),
    },
    {
      title: `a receipt-free START under ${sequencerRef}`, options: { sequencerRef, statusReads: makeCleanStatuses(1) },
      makeArguments: () => makeStartArguments(OTHER_APPROVAL), reported: new RegExp(`in progress \\(${sequencerRef}`, 'u'),
    },
  ]),
  {
    title: 'a RESUME under a merge', options: { receipt: makeResumeReceipt(PUSH), sequencerRef: MERGE_REFERENCE },
    makeArguments: (world) => world.args({ from: PUSH, approved: null }), reported: /in progress \(MERGE_HEAD/u,
  },
  {
    title: 'a sequencer probe that breaks', options: { probeFails: true },
    makeArguments: (world) => world.args(), reported: /rev-parse -q --verify/u,
  },
  ...OUTSIDE_INDEX_STATUSES.map((status) => ({
    title: `a change outside the index, ${status.trim()}`, options: { statusReads: [status] },
    makeArguments: (world) => world.args(), reported: new RegExp(status.trim().replaceAll(QUESTION_MARK, ESCAPED_QUESTION_MARK), 'u'),
  })),
];

// spec:release-run/S10
for (const { title, options, makeArguments, reported } of refusedBeforeAnyChildRows) {
  test(`${title} refuses before any child starts`, async () => {
    const world = makeWorld(options);
    assert.equal(await runRelease(makeArguments(world), world.deps), EXIT.refusal);
    assert.match(joinLines(world.errors), reported);
    assert.deepEqual(listChildren(world), []);
  });
}

const LANDED_COMMIT = `commit ${NEW_HEAD} landed over ${OLD_HEAD}`;
const refusedAfterCommitRows = [
  { title: 'a tree dirtied by the commit', options: { statusReads: [PORCELAIN, CHANGED_STATUS] }, reported: /dirty after commit/u },
  {
    title: 'a receipt that cannot be written', options: { writeFails: true },
    reported: new RegExp(`disk full.*${LANDED_COMMIT}.*--from preflight-remote.*render --plan --from preflight-remote again$`, 'mu'),
  },
  {
    title: 'a commit with another message', options: { logMessage: 'another message\n' },
    reported: new RegExp(`${LANDED_COMMIT}.*reset --soft ${OLD_HEAD}`, 'u'),
  },
  { title: 'a commit of another tree', options: { treeAfter: OTHER_TREE }, reported: /approved index/u },
  { title: 'a commit on another parent', options: { parentAfter: NEW_HEAD }, reported: /approved index/u },
  { title: 'a commit with two parents', options: { parentAfter: `${OLD_HEAD} ${SECOND_PARENT}` }, reported: /approved index/u },
];
for (const { title, options, reported } of refusedAfterCommitRows) {
  test(`${title} refuses with no receipt left`, async () => {
    const world = makeWorld(options);
    assert.equal(await startRelease(world), EXIT.refusal);
    assert.match(joinLines(world.errors), reported);
    assert.equal(world.files.has(RECEIPT_FILE), false);
  });
}

const refusedAfterStageRows = [
  {
    title: 'a tree dirtied by the last stage', stage: SMOKE_INIT, status: PASSED, reported: /dirtied/u,
    options: { statusReads: [PORCELAIN, ...makeCleanStatuses(STATUS_READS_PER_STAGE * (STAGES.length - 1)), ' M dirtied\n'] },
  },
  {
    title: 'a tree that cannot be read after a stage', stage: SMOKE_CANDIDATE, status: PASSED, reported: /read failed/u,
    options: { failReadAfter: SMOKE_CANDIDATE },
  },
  {
    title: 'a tree dirtied by a failed stage', stage: PUSH, status: FAILED, reported: /leaked/u,
    options: { exits: { [PUSH]: 1 }, statusReads: [PORCELAIN, ...makeCleanStatuses(4), ' M leaked\n'] },
  },
];
for (const { title, stage, status, reported, options } of refusedAfterStageRows) {
  test(`${title} refuses once the outcome is recorded, with no resume line`, async () => {
    const world = makeWorld(options);
    assert.equal(await startRelease(world), EXIT.refusal);
    assert.match(joinLines(world.errors), reported);
    assert.equal(readRecordedStage(world, stage).status, status);
    assert.equal(world.logs.some((line) => line.includes(FROM_FLAG)), false);
  });
}

test('a START reads the status, the tree and the diff in that order and binds a HEAD read with its line feed', async () => {
  const world = makeWorld({ headSuffix: LINE_FEED });
  assert.equal(await startRelease(world), EXIT.ok);
  assert.equal(JSON.parse(world.files.get(RECEIPT_FILE)).head, NEW_HEAD);
  const { order } = world.calls;
  assert.ok(order.indexOf(STATUS_QUERY) < order.indexOf(TREE_QUERY));
  assert.ok(order.indexOf(TREE_QUERY) < order.indexOf(DIFF_QUERY));
});

// spec:release-run/S12
test('a plan renders every stage of the approved run without writing', async () => {
  const world = makeWorld();
  const { ref, expect, tokenFile, smoke, messageFile, from } = parseArgs(world.args({ plan: true, approved: null }));
  const record = { ref, expect, tokenFile, smoke, messageFile };
  const lines = renderPlan({ record, from, approved: world.approval() });
  assert.equal(lines.filter((line) => /^\d+[.] /u.test(line)).length, STAGES.length);
  assert.match(joinLines(lines), /'it'\\''s ready'/u);
  assert.equal(lines.at(-1), `${APPROVED_OPENING} ${world.approval()}`);
  assert.equal(renderPlan({ record, from: VERIFY, approved: world.approval() }).some((line) => line.startsWith(APPROVED_OPENING)), false);
  assert.equal(await startRelease(world, { plan: true, approved: null }), EXIT.ok);
  assert.deepEqual([...world.calls.writes, ...world.calls.locks], []);
  assert.equal(world.calls.logArgs.every((logged) => logged.length === 1), true);
});

test('a plan of a resume marks every stage before the cut and no other, await-ci among them, and asks for no approval', async () => {
  const world = makeResumedWorld(VERIFY);
  assert.equal(await startRelease(world, { plan: true, from: VERIFY, approved: null }), EXIT.ok);
  assert.equal(world.logs.some((line) => line.startsWith(APPROVED_OPENING)), false);
  assert.deepEqual(world.logs.filter((line) => line.endsWith(SKIPPED_ENDING)), STAGES_SKIPPED_BEFORE_VERIFY);
});

const planArguments = makeWorld().args({ plan: true, approved: null });
const releasedStages = STAGES.map((name) => ({ name, status: PASSED, exit: 0, startedAt: null, durationS: 1 }));
const killedDiff = Object.freeze({
  status: null, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0), error: null, signal: 'SIGTERM', killedByDeadline: true,
});
const FAILED_READ = Object.freeze({ status: 1, stdout: EMPTY_TEXT, stderr: 'cannot read', error: null, signal: null });
const nothingRenderedRows = [
  {
    title: 'a render with an unreadable message', commandArguments: replaceMessageFile(planArguments, MISSING_MESSAGE),
    exit: EXIT.usage, reported: /missing\.txt cannot be read/u,
  },
  {
    title: 'a run with an unreadable message', commandArguments: replaceMessageFile(makeWorld().args(), MISSING_MESSAGE),
    exit: EXIT.usage, reported: /missing\.txt cannot be read/u,
  },
  {
    title: 'a render of a receipt-free START with no operand', commandArguments: [PLAN_FLAG, FROM_FLAG, PREFLIGHT],
    exit: EXIT.usage, reported: /^usage: /u,
  },
  {
    title: 'a render at a released HEAD', commandArguments: planArguments, exit: EXIT.refusal, reported: /already released at HEAD/u,
    options: { receipt: makeResumeReceipt(SMOKE_INIT, { stages: releasedStages }) },
  },
  {
    title: 'a render over an unstaged change', commandArguments: planArguments, exit: EXIT.refusal, reported: /outside the index/u,
    options: { statusReads: [UNSTAGED_STATUS] },
  },
  {
    title: 'a render of a resume with no receipt', commandArguments: [PLAN_FLAG, FROM_FLAG, VERIFY],
    exit: EXIT.refusal, reported: /without a receipt/u,
  },
  {
    title: 'a render whose diff is killed', commandArguments: planArguments, exit: EXIT.refusal, reported: /killed at the deadline/u,
    replaceGit: (git) => async (gitArguments, options) => gitArguments[0] === DIFF_COMMAND ? killedDiff : git(gitArguments, options),
  },
  {
    title: 'a render whose git cannot read', commandArguments: planArguments, exit: EXIT.refusal, reported: /cannot read/u,
    replaceGit: () => async () => FAILED_READ,
  },
];
for (const { title, commandArguments, exit, reported, options, replaceGit = (git) => git } of nothingRenderedRows) {
  test(`${title} prints no line of a plan and no accounting`, async () => {
    const world = makeWorld(options);
    assert.equal(await runRelease(commandArguments, { ...world.deps, git: replaceGit(world.deps.git) }), exit);
    assert.match(joinLines(world.errors), reported);
    assert.deepEqual(world.logs, []);
  });
}

const RESUME_LINE_ROWS = [
  { title: 'a failed stage resumes at itself', options: { exits: { [SMOKE_CANDIDATE]: 1 } }, stage: SMOKE_CANDIDATE, from: SMOKE_CANDIDATE },
  { title: 'an unproven live resumes at verify, where a resume at live publishes twice', options: { exits: { [LIVE]: UNPROVEN_LIVE_EXIT } }, stage: LIVE, dispatched: UNKNOWN, from: VERIFY },
  { title: 'a live that never started resumes at itself', options: { throwStage: LIVE }, stage: LIVE, from: LIVE },
];
// spec:release-run/S13
for (const { title, options, stage, dispatched, from } of RESUME_LINE_ROWS) {
  test(title, async () => {
    const world = makeWorld(options);
    assert.equal(await startRelease(world), EXIT.failed);
    assert.equal(world.logs.at(-2), `${RESUME_LINE_OPENING} '${from}'`);
    assert.equal(readRecordedStage(world, stage).dispatched, dispatched);
  });
}

test('a verify that passes proves an unknown live, every receipt on the way readable', async () => {
  const base = makeResumeReceipt(VERIFY);
  const receipt = buildReceipt({ ...base, stages: base.stages.map((stage) => stage.name === LIVE
    ? { ...stage, status: FAILED, exit: UNPROVEN_LIVE_EXIT, dispatched: UNKNOWN } : stage) });
  const world = makeResumedWorld(VERIFY, { receipt });
  assert.equal(await resumeRelease(world, VERIFY), EXIT.ok);
  assert.equal(readRecordedStage(world, LIVE).provenBy, VERIFY);
  for (const text of [...world.calls.snapshots, world.files.get(RECEIPT_FILE)]) {
    assert.equal(readReceipt(RECEIPT_FILE, () => text).refusal, undefined);
  }
});

test('a failed commit prints its whole START line again, each operand quoted, and leaves no receipt', async () => {
  const world = makeWorld({ exits: { [COMMIT]: 1 } });
  assert.equal(await startRelease(world), EXIT.failed);
  assert.equal(world.logs.at(-2), `${START_LINE_OPENING} '${world.approval()}'`);
  assert.equal(world.files.has(RECEIPT_FILE), false);
});

test('a failed commit counts no stage of the receipt it supersedes, out of eight', async () => {
  const world = makeWorld({ exits: { [COMMIT]: 1 }, receipt: makeResumeReceipt(LIVE), statusReads: [PORCELAIN], headReads: [OLD_HEAD] });
  assert.equal(await startRelease(world), EXIT.failed);
  assert.equal(world.logs.at(-1), FAILED_COMMIT_ACCOUNTING);
});

// spec:release-run/S23
test('a red CI answer stops the run before live and resumes at await-ci, where a table without the wait dispatches on a red commit', async () => {
  const red = makeWorld({ exits: { [AWAIT_CI]: 1 } });
  assert.equal(await startRelease(red), EXIT.failed);
  assert.deepEqual(listChildren(red), [COMMIT, PREFLIGHT, PUSH, SMOKE_CANDIDATE, AWAIT_CI]);
  const { command, argv } = findChild(red, AWAIT_CI);
  assert.deepEqual([command, ...argv], [NODE_COMMAND, AWAIT_CI_SCRIPT, REF_FLAG, RELEASE_BRANCH, HEAD_FLAG, NEW_HEAD, TOKEN_FLAG, TOKEN_FILE]);
  assert.deepEqual(red.logs, [`${RESUME_LINE_OPENING} '${AWAIT_CI}'`, RED_CI_ACCOUNTING]);

  const skipped = makeResumedWorld(LIVE, { receipt: JSON.parse(red.files.get(RECEIPT_FILE)) });
  assert.equal(await resumeRelease(skipped, LIVE), EXIT.refusal);
  assert.deepEqual(skipped.errors, [AWAIT_CI_NOT_PASSED]);
  assert.deepEqual(listChildren(skipped), []);
});

const startArguments = makeWorld().args();
const kitExpectation = `kit=${EXPECT.kit}`;
const kitExpectationAt = startArguments.indexOf(kitExpectation);
const INVALID_REFERENCES = Object.freeze(['refs/heads/main', '/main', 'foo/.bar', '@', 'foo]bar', 'release+1', 'a;b', 'bad ref']);
const usageErrorRows = [
  { title: 'an inline message beside every operand', commandArguments: [...startArguments, '--message', 'inline'] },
  { title: 'an unknown flag with a value, passed over', commandArguments: [...startArguments, '--unknown', 'word'] },
  { title: 'an expectation left out', commandArguments: startArguments.toSpliced(kitExpectationAt - 1, 2) },
  { title: 'an expectation given twice', commandArguments: [...startArguments, EXPECT_FLAG, kitExpectation] },
  { title: 'an expected version of two parts', commandArguments: startArguments.with(kitExpectationAt, 'kit=1.0') },
  ...INVALID_REFERENCES.map((reference) => ({
    title: `the ref ${reference}`, commandArguments: [...startArguments, REF_FLAG, reference],
  })),
  { title: 'a resume at commit', commandArguments: [FROM_FLAG, COMMIT] },
  { title: 'a resume at an unknown stage', commandArguments: [FROM_FLAG, 'missing'] },
  { title: 'an operand beside a resume', commandArguments: [FROM_FLAG, VERIFY, TOKEN_FLAG, TOKEN_FILE] },
  { title: 'an approval beside a resume', commandArguments: [FROM_FLAG, VERIFY, APPROVED_FLAG, OTHER_APPROVAL] },
  {
    title: 'a message file at a receipt-free START, which a parser that takes it at either START accepts',
    commandArguments: [...makeCleanStartArguments(), MESSAGE_FLAG, MESSAGE_FILE],
  },
  { title: 'a START with no approval', commandArguments: makeWorld().args({ approved: null }) },
  { title: 'a message path of two lines in a run', commandArguments: replaceMessageFile(startArguments, SPLIT_PATH) },
  { title: 'a message path of two lines in a render', commandArguments: replaceMessageFile(planArguments, SPLIT_PATH) },
  { title: 'a smoke file with no text', commandArguments: [...startArguments, SMOKE_FILE_FLAG, 'missing-equals'] },
  { title: 'an empty smoke line', commandArguments: [...startArguments, SMOKE_LINE_FLAG, EMPTY_TEXT] },
  { title: 'an absolute smoke path', commandArguments: [...startArguments, SMOKE_FILE_FLAG, '/abs/path=x'] },
  { title: 'a smoke file with an empty text', commandArguments: [...startArguments, SMOKE_FILE_FLAG, 'a='] },
];
// spec:release-run/S14
test('invalid command forms are usage errors', () => {
  for (const { title, commandArguments } of usageErrorRows) {
    assert.throws(() => parseArgs(commandArguments), { exitCode: EXIT.usage, message: /^usage: .*--smoke-file[^\n]*$/u }, title);
  }
});

test('a relative message or token path is resolved where the command was typed', () => {
  assert.equal(parseArgs(replaceMessageFile(startArguments, RELATIVE_MESSAGE)).messageFile, resolve(RELATIVE_MESSAGE));
  assert.equal(parseArgs(startArguments.with(startArguments.indexOf(TOKEN_FILE), RELATIVE_TOKEN)).tokenFile, resolve(RELATIVE_TOKEN));
});

// spec:release-run/S15
test('the run hands on the token path unread and finishes with accounting over eight stages', async () => {
  const world = makeWorld();
  assert.equal(await startRelease(world), EXIT.ok);
  const { argv } = findChild(world, LIVE);
  assert.equal(argv[argv.indexOf(TOKEN_FLAG) + 1], TOKEN_FILE);
  assert.deepEqual(findChild(world, PUSH).argv, [PUSH, RELEASE_REMOTE, `${NEW_HEAD}:${RELEASE_BRANCH_REFERENCE}`]);
  assert.equal(world.calls.reads.includes(TOKEN_FILE), false);
  assert.equal(world.logs.at(-1), COMPLETED_ACCOUNTING);
});

test('an inherited git location or configuration reaches no child, and the transport is read once', async () => {
  assert.equal(releaseRun.GIT_LOCATION_VARS.length, LOCATION_VARIABLE_COUNT);
  const hostileNames = [...releaseRun.GIT_LOCATION_VARS, ...CONFIGURATION_VARIABLES];
  const env = { ...KEPT_ENVIRONMENT, ...Object.fromEntries(hostileNames.map((name) => [name, INHERITED_LOCATION])) };
  const world = makeWorld();
  assert.equal(await runRelease(world.args(), { ...world.deps, env }), EXIT.ok);
  const gitReads = world.calls.git.map(([first, second], index) => ({
    environment: world.calls.gitEnvs[index], readsTransport: first === NO_PAGER_FLAG && second === GIT_CONFIGURATION_COMMAND,
  }));
  const keptEnvironments = [
    ...world.calls.exec.map(({ options }) => options.env),
    ...gitReads.filter(({ readsTransport }) => !readsTransport).map(({ environment }) => environment),
  ];
  for (const environment of keptEnvironments) {
    assert.deepEqual(hostileNames.filter((name) => environment[name] !== undefined), []);
    assert.deepEqual({ PATH: environment.PATH, GIT_AUTHOR_DATE: environment.GIT_AUTHOR_DATE }, KEPT_ENVIRONMENT);
  }
  const transportReads = gitReads.filter(({ readsTransport }) => readsTransport);
  assert.equal(transportReads.length, 1);
  const [{ environment: transport }] = transportReads;
  for (const name of CHANNEL_VARIABLES) assert.equal(transport[name], INHERITED_LOCATION);
  assert.equal(transport.GIT_CONFIG_GLOBAL, NULL_DEVICE);
  assert.equal(transport.GIT_CONFIG_NOSYSTEM, SWITCHED_ON);
  assert.deepEqual([CONFIGURATION_FILE_VARIABLE, ...releaseRun.GIT_LOCATION_VARS].filter((name) => Object.hasOwn(transport, name)), []);
});

test('a stage child gets no standard input', async () => {
  const world = makeResumedWorld(SMOKE_INIT);
  assert.equal(await runRelease(world.args({ from: SMOKE_INIT, approved: null }), omitDependencies(world.deps, STAGE_DEPENDENCIES)), EXIT.ok);
  assert.deepEqual(world.calls.spawn[0].options.stdio, STAGE_CHILD_STREAMS);
});

const emitSpawnError = () => {
  const child = new EventEmitter();
  queueMicrotask(() => child.emit(ERROR_EVENT, new Error(EMITTED_SPAWN_ERROR)));
  return child;
};
const failedSpawnRows = [
  { title: 'thrown at once', spawnImpl: () => { throw new Error(THROWN_SPAWN_ERROR); }, reported: new RegExp(THROWN_SPAWN_ERROR, 'u') },
  { title: 'emitted later', spawnImpl: emitSpawnError, reported: new RegExp(EMITTED_SPAWN_ERROR, 'u') },
];
for (const { title, spawnImpl, reported } of failedSpawnRows) {
  test(`a spawn failure ${title} fails the stage, where an unheard one never settles the run`, async () => {
    const world = makeResumedWorld(SMOKE_INIT);
    const dependencies = { ...omitDependencies(world.deps, STAGE_DEPENDENCIES), spawnImpl };
    assert.equal(await runRelease(world.args({ from: SMOKE_INIT, approved: null }), dependencies), EXIT.failed);
    assert.match(joinLines(world.errors), reported);
  });
}

const entryPath = join(import.meta.dirname, ENTRY_FILE);

// spec:release-run/S16
test('the entry guard is inert on import and recognizes a symlink', (context) => {
  assert.equal(exitCodeAfterImport, exitCodeBeforeImport);
  const link = join(makeTemporaryDirectory(context), ENTRY_LINK);
  symlinkSync(entryPath, link);
  const { status, stdout, stderr } = spawnSync(process.execPath, [link], { encoding: TEXT_ENCODING });
  assert.deepEqual({ status, stdout }, { status: EXIT.usage, stdout: EMPTY_TEXT });
  assert.match(stderr, /^usage: node scripts\/release\/release-run\.mjs [^\n]+\n$/u);
});

test('the entry hands its arguments on, where a run with none answers usage, and with no git to find it refuses at its first read', (context) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [entryPath, PLAN_FLAG, FROM_FLAG, VERIFY],
    { encoding: TEXT_ENCODING, env: { PATH: makeTemporaryDirectory(context) } });
  assert.deepEqual({ status, stdout }, { status: EXIT.refusal, stdout: EMPTY_TEXT });
  assert.ok(stderr.includes(COMMON_DIRECTORY_QUERY), stderr);
});

// spec:release-run/S18
test('the exclusive lock surrounds every persisted stage transition', async () => {
  const world = makeWorld();
  assert.equal(await startRelease(world), EXIT.ok);
  const { calls, files } = world;
  assert.deepEqual({ locks: calls.locks, removes: calls.removes }, { locks: [LOCK_FILE], removes: [LOCK_FILE] });
  assert.equal(files.has(LOCK_FILE), false);
  const lockAt = calls.order.indexOf(LOCK_CALL);
  assert.ok(lockAt !== -1 && lockAt < calls.order.indexOf(`read:${RECEIPT_FILE}`));
  assert.ok(lockAt < calls.order.indexOf(HEAD_QUERY));
  const [, ...stagesAfterCommit] = listChildren(world);
  const [, ...snapshots] = calls.snapshots;
  assert.deepEqual(snapshots.map((text, index) => readStage(text, stagesAfterCommit[index]).status), stagesAfterCommit.map(() => RUNNING));
});

test('a held lock refuses, names its holder, reads no state and stays', async () => {
  const world = makeWorld({ lock: HELD_LOCK });
  assert.equal(await startRelease(world), EXIT.refusal);
  assert.match(joinLines(world.errors), /pid 99, started then/u);
  assert.equal(world.files.has(LOCK_FILE), true);
  assert.equal(world.calls.reads.includes(RECEIPT_FILE), false);
  assert.equal(world.calls.order.includes(HEAD_QUERY), false);
});

for (const options of [{ exits: { [PUSH]: 1 } }, { throwStage: PUSH }]) {
  test(`the lock is removed after a failed stage, ${Object.keys(options)}`, async () => {
    const world = makeWorld(options);
    assert.equal(await startRelease(world), EXIT.failed);
    assert.equal(world.files.has(LOCK_FILE), false);
  });
}

const keptLockRows = [
  { title: 'a completed release', options: {}, exit: EXIT.ok, completed: true },
  { title: 'a failed release', options: { exits: { [PUSH]: 1 } }, exit: EXIT.failed, completed: false },
];
for (const { title, options, exit, completed } of keptLockRows) {
  test(`a lock that cannot be removed after ${title} is named and keeps the exit`, async () => {
    const world = makeWorld({ ...options, removeError: new Error(REMOVAL_ERROR) });
    assert.equal(await startRelease(world), exit);
    const reported = joinLines(world.errors);
    assert.ok(reported.includes(`${LOCK_FILE}: ${REMOVAL_ERROR}`));
    assert.equal(reported.includes(COMPLETED_WORDS), completed);
  });
}

test('the receipt and the lock are real files of the common git directory', async (context) => {
  const directory = makeTemporaryDirectory(context);
  const world = makeWorld({ statusReads: makeCleanStatuses(STATUS_READS_PER_STAGE * STAGES.length) });
  assert.equal(await runRelease(makeCleanStartArguments(), placeInDirectory(world, directory)), EXIT.ok);
  assert.equal(existsSync(lockPath(directory)), false);
  assert.equal(readStage(readFileSync(receiptPath(directory), TEXT_ENCODING), COMMIT).status, PASSED);
});

test('a temporary name already taken refuses the run, keeps what stood there and leaves no lock', async (context) => {
  const directory = makeTemporaryDirectory(context);
  const occupied = join(directory, `.${RELEASE_RUN_RECEIPT_BASENAME}.${process.pid}.${FIXED_TIME}${TEMPORARY_SUFFIX}`);
  context.mock.method(Date, CLOCK_METHOD, () => FIXED_TIME);
  writeFileSync(occupied, OCCUPIED);
  const world = makeWorld({ statusReads: makeCleanStatuses(1) });
  assert.equal(await runRelease(makeCleanStartArguments(), placeInDirectory(world, directory)), EXIT.refusal);
  assert.equal(existsSync(lockPath(directory)), false);
  assert.equal(readFileSync(occupied, TEXT_ENCODING), OCCUPIED);
});

const refuseSync = (code) => () => { throw Object.assign(new Error(code), { code }); };

test('an unsupported directory sync warns over a complete receipt, and any other one refuses', (context) => {
  const target = join(makeTemporaryDirectory(context), RECEIPT_NAME);
  const warnings = [];
  const warn = (line) => warnings.push(line);
  writeAtomic(target, RECEIPT_BYTES, { warn, fsyncDirectory: refuseSync(UNSUPPORTED_SYNC_CODE) });
  assert.equal(readFileSync(target, TEXT_ENCODING), RECEIPT_BYTES);
  assert.match(joinLines(warnings), /EINVAL/u);
  assert.throws(() => writeAtomic(target, RECEIPT_BYTES, { warn, fsyncDirectory: refuseSync(BROKEN_SYNC_CODE) }), { code: BROKEN_SYNC_CODE });
});

test('a refused rename throws, keeps the target and leaves no temporary file', (context) => {
  const directory = makeTemporaryDirectory(context);
  const target = join(directory, RECEIPT_NAME);
  mkdirSync(target);
  assert.throws(() => writeAtomic(target, RECEIPT_BYTES, { warn: () => {} }), ({ code }) => RENAME_REFUSAL_CODES.includes(code));
  assert.deepEqual(readdirSync(directory), [RECEIPT_NAME]);
});
