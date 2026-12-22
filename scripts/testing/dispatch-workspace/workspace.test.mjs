import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { EVIDENCE_BASENAME } from '../../../agent-workflow-kit/tools/core-evidence-store-read.mjs';
import { DELEGATION_STORE_BASENAME, readDelegationStore } from '../../../agent-workflow-kit/tools/dispatch-store.mjs';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT } from '../process-text/index.mjs';
import {
  GIT_DIRECTORY, GIT_HEAD, GIT_IGNORE_FILE, GIT_QUIET_OPTION, GIT_REVISION_COMMAND, GIT_SHOW_COMMAND,
  GIT_STATUS_ARGUMENTS, GIT_WORKING_DIRECTORY_OPTION, makeTemporaryDirectory, runGit,
} from '../repository-builders/index.mjs';

const DOOR = './index.mjs';
const SOURCE_PATH = 'source.txt';
const SOURCE_TEXT = 'dispatch workspace\n';
const FILES = Object.freeze([Object.freeze({ relativePath: SOURCE_PATH, text: SOURCE_TEXT })]);
const COMMITTED_SHAPE = Object.freeze({ kind: 'committed', files: FILES });
const UNBORN_SHAPE = Object.freeze({ kind: 'unborn' });
const IGNORED_PATH = 'ignored.txt';
const IGNORING_SHAPE = Object.freeze({ kind: 'ignoring', files: FILES, ignoreText: IGNORED_PATH + LINE_FEED });

const TEMPLATE_WAVE = 'template-wave';
const COPY_WAVE = 'copy-wave';
const REGISTER_COMMAND = 'register';
const WAVE_OPTION = '--wave';
const REGISTRATION_OPTIONS = Object.freeze([
  '--step-classes', 'code', '--pairing-key', 'stepClass', '--min-per-class', '1', '--mean-l-threshold', '1',
  '--first-pass-num', '0', '--first-pass-den', '1',
]);
const DEGRADE_COMMAND = 'degrade';
const PRE_DISPATCH_NONCE = null;
const OTHER_NONCE = 'absent-nonce';
const DEGRADE_OPTIONS = Object.freeze(['--step-class', 'code', '--rationale', 'a pre-dispatch degrade']);
const DEGRADE_KIND = 'degrade';
const REMOVE_OPTIONS = Object.freeze({ recursive: true });
const GIT_HEAD_TIME_ARGUMENTS = Object.freeze(['log', '-1', '--format=%ct']);
const GIT_VERIFY_OPTION = '--verify';
const GIT_MISSING_HEAD_EXIT = 1;
const GIT_CHECK_IGNORE_COMMAND = 'check-ignore';
const MILLISECONDS_PER_SECOND = 1000;
const FIRST_HOST_INSTANT = '2026-08-08T12:00:00.000Z';
const SECOND_HOST_INSTANT = '2026-08-10T12:00:00.000Z';

const makeRegistrationArguments = (wave) => [REGISTER_COMMAND, WAVE_OPTION, wave, ...REGISTRATION_OPTIONS];
const readStoreBytes = ({ storePath }) => readFileSync(storePath);
const makeWorkspaceGitRunner = (home) => ({ root }, argumentsList) =>
  runGit(home, [GIT_WORKING_DIRECTORY_OPTION, root, ...argumentsList]);

it('spec:dispatch-workspace/S2 starts after HEAD and continues the template clock independently in each copy', async (context) => {
  const readHostTime = context.mock.method(Date, 'now', () => Date.parse(SECOND_HOST_INSTANT));
  const { makeDispatchWorkspace, makeDispatchTemplate, copyDispatchWorkspace } = await import(DOOR);
  const runInWorkspace = makeWorkspaceGitRunner(makeTemporaryDirectory(context));
  const fresh = makeDispatchWorkspace(context, COMMITTED_SHAPE);
  readHostTime.mock.mockImplementation(() => Date.parse(FIRST_HOST_INSTANT));
  const otherFresh = makeDispatchWorkspace(context, COMMITTED_SHAPE);
  const committerSecond = Number(runInWorkspace(fresh, GIT_HEAD_TIME_ARGUMENTS));
  const freshSeed = fresh.readLastTick();
  const firstFreshTick = Date.parse(fresh.now());
  assert.equal(firstFreshTick, Date.parse(otherFresh.now()), 'fresh workspaces share a fixed clock seed');
  const secondFreshTick = Date.parse(fresh.now());
  const template = makeDispatchTemplate(context, COMMITTED_SHAPE);
  const firstSetupTick = Date.parse(template.now());
  const lastSetupTick = Date.parse(template.now());
  const firstCopy = copyDispatchWorkspace(context, template);
  const secondCopy = copyDispatchWorkspace(context, template);
  const untouchedCopy = copyDispatchWorkspace(context, template);
  const secondCopyTick = Date.parse(secondCopy.now());
  const firstCopyTick = Date.parse(firstCopy.now());
  const nextFirstCopyTick = Date.parse(firstCopy.now());
  const nextSecondCopyTick = Date.parse(secondCopy.now());
  const untouchedTick = Date.parse(untouchedCopy.now());
  const nextUntouchedTick = Date.parse(untouchedCopy.now());

  const orderedTicks = [
    [Date.parse(SECOND_HOST_INSTANT), freshSeed, 'the seed is earlier than a host clock reading'],
    [firstFreshTick, freshSeed, 'first tick follows the initial clock reading'],
    [Math.floor(firstFreshTick / MILLISECONDS_PER_SECOND), committerSecond, 'first tick second follows HEAD'],
    [secondFreshTick, firstFreshTick, 'fresh ticks increase'],
    [lastSetupTick, firstSetupTick, 'template setup ticks increase'],
    [firstCopyTick, lastSetupTick, 'first copy continues past setup'],
    [secondCopyTick, lastSetupTick, 'second copy continues past setup'],
    [nextFirstCopyTick, firstCopyTick, 'copy ticks increase'],
  ];
  for (const [later, earlier, description] of orderedTicks) assert.ok(later > earlier, description);
  assert.equal(nextSecondCopyTick - secondCopyTick, nextUntouchedTick - untouchedTick,
    'ticks taken in one copy do not move another copy\'s next tick');
});

it('spec:dispatch-workspace/S1 copies the template ledger into independently addressed stores', async (context) => {
  const { makeDispatchTemplate, copyDispatchWorkspace, readLedgerRecords, findLedgerRecord, runDispatchVerb } = await import(DOOR);
  const template = makeDispatchTemplate(context, COMMITTED_SHAPE);
  const runSuccessfully = (workspace, argumentsList) => {
    const { code, stderr } = runDispatchVerb(workspace, argumentsList);
    assert.equal(code, SUCCESS_EXIT, stderr);
  };
  runSuccessfully(template, makeRegistrationArguments(TEMPLATE_WAVE));
  runSuccessfully(template, [DEGRADE_COMMAND, WAVE_OPTION, TEMPLATE_WAVE, ...DEGRADE_OPTIONS]);
  const templateBytes = readStoreBytes(template);
  const { records: templateRecords } = readDelegationStore(template.storePath);
  const templateRecord = templateRecords.find(({ kind }) => kind === DEGRADE_KIND);
  const templateQuery = { kind: DEGRADE_KIND, nonce: PRE_DISPATCH_NONCE };
  const copies = [copyDispatchWorkspace(context, template), copyDispatchWorkspace(context, template)];

  for (const copy of copies) {
    const gitDirectory = join(copy.root, GIT_DIRECTORY);
    const storePath = join(gitDirectory, DELEGATION_STORE_BASENAME);
    const evidencePath = join(gitDirectory, EVIDENCE_BASENAME);
    assert.equal(copy.storePath, storePath);
    assert.equal(copy.evidencePath, evidencePath);
    assert.deepEqual(copy.environment, { AW_DELEGATION_STORE: storePath, AW_CORE_EVIDENCE: evidencePath });
    assert.deepEqual(readLedgerRecords(copy), templateRecords);
    assert.deepEqual(findLedgerRecord(copy, templateQuery), templateRecord);
    assert.equal(findLedgerRecord(copy, { kind: DEGRADE_KIND, nonce: OTHER_NONCE }), undefined);
  }

  const [writingCopy, otherCopy] = copies;
  const otherBytes = readStoreBytes(otherCopy);
  runSuccessfully(writingCopy, makeRegistrationArguments(COPY_WAVE));
  assert.ok(readDelegationStore(writingCopy.storePath).records.some(({ waveId }) => waveId === COPY_WAVE));
  assert.deepEqual(readStoreBytes(template), templateBytes);
  assert.deepEqual(readStoreBytes(otherCopy), otherBytes);
});

const readCommittedFile = (runInWorkspace, { workspace, relativePath }) =>
  runInWorkspace(workspace, [GIT_SHOW_COMMAND, `${GIT_HEAD}:${relativePath}`]);

const assertCommittedShape = (runInWorkspace, workspace) => {
  for (const { relativePath, text } of COMMITTED_SHAPE.files) {
    assert.equal(readCommittedFile(runInWorkspace, { workspace, relativePath }), text);
  }
  assert.equal(runInWorkspace(workspace, GIT_STATUS_ARGUMENTS), EMPTY_TEXT);
};

const assertUnbornShape = (runInWorkspace, workspace) => {
  const verifyHead = () => runInWorkspace(workspace, [GIT_REVISION_COMMAND, GIT_VERIFY_OPTION, GIT_QUIET_OPTION, GIT_HEAD]);
  assert.throws(verifyHead, { actual: GIT_MISSING_HEAD_EXIT });
};

const assertIgnoringShape = (runInWorkspace, workspace) => {
  assert.equal(readCommittedFile(runInWorkspace, { workspace, relativePath: GIT_IGNORE_FILE }), IGNORING_SHAPE.ignoreText);
  assert.equal(runInWorkspace(workspace, [GIT_CHECK_IGNORE_COMMAND, IGNORED_PATH]).trimEnd(), IGNORED_PATH);
};

const MALFORMED_RECORD = '{}' + LINE_FEED;
const INVALID_UTF8_BYTES = Object.freeze([0xff]);
const MALFORMED_MESSAGE = /line 1: missing field "schema"/;
const DIRECTORY_MESSAGE = /the store is a directory, not a regular file/;
const UTF8_MESSAGE = /invalid UTF-8 in the file/;
const writeMalformedRecord = (path) => writeFileSync(path, MALFORMED_RECORD);
const writeInvalidEncoding = (path) => writeFileSync(path, Buffer.from(INVALID_UTF8_BYTES));
const invalidStores = Object.freeze([
  Object.freeze({ prepareStore: writeMalformedRecord, reason: MALFORMED_MESSAGE }),
  Object.freeze({ prepareStore: mkdirSync, reason: DIRECTORY_MESSAGE }),
  Object.freeze({ prepareStore: writeInvalidEncoding, reason: UTF8_MESSAGE }),
]);

const assertReaderStates = (readLedgerRecords, workspace) => {
  const { storePath } = workspace;
  assert.deepEqual(readLedgerRecords(workspace), []);
  for (const { prepareStore, reason } of invalidStores) {
    prepareStore(storePath);
    try {
      assert.throws(() => readLedgerRecords(workspace), reason);
    } finally {
      rmSync(storePath, REMOVE_OPTIONS);
    }
  }
};

it('spec:dispatch-workspace/S3 builds each shape fresh and copied, and reports unreadable stores by reason', async (context) => {
  const { makeDispatchWorkspace, makeDispatchTemplate, copyDispatchWorkspace, readLedgerRecords } = await import(DOOR);
  const runInWorkspace = makeWorkspaceGitRunner(makeTemporaryDirectory(context));
  const unborn = makeDispatchWorkspace(context, UNBORN_SHAPE);
  const shapes = [
    [COMMITTED_SHAPE, makeDispatchWorkspace(context, COMMITTED_SHAPE), assertCommittedShape],
    [UNBORN_SHAPE, unborn, assertUnbornShape],
    [IGNORING_SHAPE, makeDispatchWorkspace(context, IGNORING_SHAPE), assertIgnoringShape],
  ];
  for (const [shape, fresh, assertShape] of shapes) {
    const template = makeDispatchTemplate(context, shape);
    for (const workspace of [fresh, copyDispatchWorkspace(context, template)]) assertShape(runInWorkspace, workspace);
  }
  assertReaderStates(readLedgerRecords, unborn);
});
