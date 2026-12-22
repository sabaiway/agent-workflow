import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { execPath } from 'node:process';
import { setImmediate as passEventLoopTurn } from 'node:timers/promises';
import { URL, fileURLToPath } from 'node:url';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../../scripts/testing/process-text/index.mjs';
import { makeEnvironment } from '../../scripts/testing/repository-builders/index.mjs';
import {
  isEntryPoint, main, mainAwait, runCli, runCliAwait, runEntryPoint,
} from './dispatch.mjs';
import {
  CONTRACT_FILENAME, CONTRACT_NONCE, MISSING_CONTRACT_FILENAME, REPOSITORY_CONTRACT_DESTINATION,
  dispatchContract, writeDispatchContract,
} from './dispatch.test/dispatch-files.test.mjs';
import {
  ARRIVED, AWAIT_EXPIRED, BACKEND, COMMITTED_BASE_SHAPE, EMPTY_LIST, FORM_OK_PATTERN, HELP_HEADER, ONE_SECOND,
  REFUSAL_EXIT, UNANSWERED_EXIT, USAGE_EXIT, assertSuccess, freezeFixture, loadDispatchWorkspace, makeLiteralPattern,
  makeMissingReceiptPattern, makePlainDirectory, makeReadRefusal, assertExitReasons, normalizeSpawnOutcome,
} from './dispatch.test/harness.test.mjs';
import {
  CHECK_VERB, CWD_FLAG, HELP_ARGUMENTS, awaitArguments, makeAwaitArguments, makeTimeoutArguments, openRecordedDispatch,
  registerWave, writeExecFixture,
} from './dispatch.test/verb-drivers.test.mjs';
import { MISSING_PATH_CODE, makeCodedError } from './ensure.test/harness.test.mjs';

const MODULE_URL = './dispatch.mjs';
const ENTRY_LINK = 'dispatch-link.mjs';
const DIFFERENT_ENTRY = 'someone-else.mjs';
const MISSING_ENTRY = 'gone.mjs';
const UNKNOWN_VERB = 'frobnicate';
const FIRST_WRITE = 0;
const SECOND_WRITE = 1;
const NO_WRITE_COUNT = 0;
const TIMER_FUNCTION = 'setTimeout';
const DEFAULT_POLL_MILLISECONDS = 5000;
const SINGLE_WAIT = 1;
const EXTRA_WAIT = 'a second timer started: the first wait ended early, or a receipt on disk was waited for';
const EMPTY_STREAM = /^(?![\s\S])/u;
const unknownVerbReason = makeLiteralPattern(`unknown verb: ${UNKNOWN_VERB}`);
const NO_VERB_REASON = /unknown verb: \(none\)/u;
const EXPECTED_VERB_LIST_PATTERN = /check \| advise \| register \| observe \| open \| await \| return \| fold \| degrade \| handoff-return \| aggregate/u;
const AWAIT_ENTRY_REASON = /await is the one verb that WAITS, so it answers through mainAwait/u;
const cwdValueReason = makeLiteralPattern(`${CWD_FLAG} needs a value`);
const UNKNOWN_VERB_PREFIX = /unknown verb/u;
const UNKNOWN_ARGUMENTS = Object.freeze([UNKNOWN_VERB]);
const minimumAwaitArguments = makeAwaitArguments(CONTRACT_NONCE, makeTimeoutArguments(ONE_SECOND));
const missingReceiptEcho = makeMissingReceiptPattern(BACKEND, CONTRACT_NONCE);
const entryPath = fileURLToPath(new URL(MODULE_URL, import.meta.url));

const makeWriter = (chunks) => ({ write: (text) => chunks.push(text) });
const captureStreams = () => {
  const stdoutWrites = [];
  const stderrWrites = [];
  return { stdoutWrites, stderrWrites, streams: { stdout: makeWriter(stdoutWrites), stderr: makeWriter(stderrWrites) } };
};
const makeEntryLink = ({ root }) => {
  const link = join(root, ENTRY_LINK);
  symlinkSync(entryPath, link);
  return link;
};
const openLane = async (context) => {
  const { makeDispatchWorkspace } = await loadDispatchWorkspace();
  const workspace = makeDispatchWorkspace(context, COMMITTED_BASE_SHAPE);
  await registerWave(workspace);
  return { workspace, dispatch: await openRecordedDispatch(workspace) };
};

it('unknown and absent verbs are usage and name the supported verbs', () => {
  assertExitReasons(main(UNKNOWN_ARGUMENTS), { code: USAGE_EXIT, reasons: [unknownVerbReason, EXPECTED_VERB_LIST_PATTERN] });
  assertExitReasons(main(EMPTY_LIST), { code: USAGE_EXIT, reasons: [NO_VERB_REASON] });
});

it('main directs await to mainAwait, which delegates immediate verbs', async () => {
  assertExitReasons(main(awaitArguments), { code: USAGE_EXIT, reasons: [AWAIT_ENTRY_REASON] });
  const helped = assertSuccess(await mainAwait(HELP_ARGUMENTS));
  assert.match(helped.stdout, HELP_HEADER);
  assert.match((await mainAwait(UNKNOWN_ARGUMENTS)).stderr, unknownVerbReason);
});

it('runCliAwait writes the waiting lane and runEntryPoint routes both lanes', async (context) => {
  const { stdoutWrites, streams } = captureStreams();
  assert.equal(await runCliAwait(HELP_ARGUMENTS, streams), SUCCESS_EXIT);
  assert.match(stdoutWrites[FIRST_WRITE], HELP_HEADER);
  assert.ok(stdoutWrites[FIRST_WRITE].endsWith(LINE_FEED));

  const { workspace, dispatch } = await openLane(context);
  const waits = [];
  const assertSingleWait = () => assert.equal(waits.length, SINGLE_WAIT, EXTRA_WAIT);
  context.mock.method(globalThis, TIMER_FUNCTION, (wake, delay) => {
    waits.push({ wake, delay });
    assertSingleWait();
  });
  const waitingStreams = { ...streams, ctx: { cwd: workspace.root, env: workspace.environment, now: workspace.now } };
  const pendingExitCode = runCliAwait(awaitArguments, waitingStreams);
  await passEventLoopTurn();
  const [{ wake, delay }] = waits;
  assert.equal(delay, DEFAULT_POLL_MILLISECONDS);
  writeExecFixture(workspace, { dispatch });
  wake();
  assert.equal(await pendingExitCode, SUCCESS_EXIT);
  assert.match(stdoutWrites[SECOND_WRITE], ARRIVED);

  const codes = [];
  const recordExit = (code) => codes.push(code);
  await runEntryPoint(awaitArguments, recordExit, waitingStreams);
  runEntryPoint(HELP_ARGUMENTS, recordExit, streams);
  assert.deepEqual(codes, [SUCCESS_EXIT, SUCCESS_EXIT]);
  assertSingleWait();
});

it('--cwd relocates a relative check and needs a value', async (context) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  const outside = makePlainDirectory(context);
  const workspace = makePlainDirectory(context);
  writeDispatchContract(workspace, { contract: dispatchContract, destination: REPOSITORY_CONTRACT_DESTINATION });
  const checked = assertSuccess(runDispatchVerb(outside, [CHECK_VERB, CONTRACT_FILENAME, CWD_FLAG, workspace.root]));
  assert.match(checked.stdout, FORM_OK_PATTERN);
  const valueless = runDispatchVerb(outside, [CHECK_VERB, CONTRACT_FILENAME, CWD_FLAG]);
  assertExitReasons(valueless, { code: USAGE_EXIT, reasons: [cwdValueReason] });
});

const failRealpath = () => { throw makeCodedError(MISSING_PATH_CODE); };
const entryPointCases = freezeFixture([
  { name: 'an undefined entry', getEntry: () => undefined, expected: false },
  { name: 'an empty entry', getEntry: () => EMPTY_TEXT, expected: false },
  { name: 'a link to the entry', getEntry: makeEntryLink, expected: true },
  { name: 'a different entry', getEntry: ({ root }) => join(root, DIFFERENT_ENTRY), expected: false },
  { name: 'the same path without a real path', getEntry: () => entryPath, realpath: failRealpath, expected: true },
  { name: 'a different path without a real path', getEntry: ({ root }) => join(root, MISSING_ENTRY), realpath: failRealpath, expected: false },
]);
it('isEntryPoint compares real paths, refuses absent entries and falls back lexically', (context) => {
  const workspace = makePlainDirectory(context);
  for (const { name, getEntry, realpath, expected } of entryPointCases) {
    assert.equal(isEntryPoint(getEntry(workspace), entryPath, realpath), expected, name);
  }
});

it('runCli writes stdout and stderr with the exit status', () => {
  const { stdoutWrites, stderrWrites, streams } = captureStreams();
  assert.equal(runCli(HELP_ARGUMENTS, streams), SUCCESS_EXIT);
  assert.match(stdoutWrites[FIRST_WRITE], HELP_HEADER);
  assert.ok(stdoutWrites[FIRST_WRITE].endsWith(LINE_FEED));
  assert.equal(stderrWrites.length, NO_WRITE_COUNT);
  const refusedCode = runCli(UNKNOWN_ARGUMENTS, streams);
  assertExitReasons({ code: refusedCode, stderr: stderrWrites[FIRST_WRITE] }, { code: USAGE_EXIT, reasons: [UNKNOWN_VERB_PREFIX] });
});

const runChild = (workspace, { entry, argumentsList }) => {
  const child = spawnSync(execPath, [entry, ...argumentsList], {
    cwd: workspace.root, encoding: TEXT_ENCODING, env: makeEnvironment(workspace.root, workspace.environment),
  });
  assert.equal(child.error, undefined);
  assert.equal(child.signal, null);
  return child;
};
const openUnansweredLane = async (context) => {
  const { workspace } = await openLane(context);
  return workspace;
};
const selectEntryPath = () => entryPath;

const shellCases = freezeFixture([
  { name: 'exit 0 writes stdout through a symlinked invocation', buildWorkspace: makePlainDirectory,
    getEntry: makeEntryLink, argumentsList: HELP_ARGUMENTS, status: SUCCESS_EXIT,
    stdoutPattern: HELP_HEADER, stderrPatterns: [EMPTY_STREAM] },
  { name: 'exit 1 writes the unreadable-file refusal to stderr', buildWorkspace: makePlainDirectory,
    getEntry: selectEntryPath, argumentsList: [CHECK_VERB, MISSING_CONTRACT_FILENAME], status: REFUSAL_EXIT,
    stdoutPattern: EMPTY_STREAM, stderrPatterns: [makeReadRefusal(MISSING_CONTRACT_FILENAME)] },
  { name: 'exit 2 writes the usage error to stderr', buildWorkspace: makePlainDirectory,
    getEntry: selectEntryPath, argumentsList: UNKNOWN_ARGUMENTS, status: USAGE_EXIT,
    stdoutPattern: EMPTY_STREAM, stderrPatterns: [unknownVerbReason] },
  { name: 'exit 3 writes the expired await to stderr', buildWorkspace: openUnansweredLane,
    getEntry: selectEntryPath, argumentsList: minimumAwaitArguments, status: UNANSWERED_EXIT,
    stdoutPattern: EMPTY_STREAM, stderrPatterns: [AWAIT_EXPIRED, missingReceiptEcho] },
]);
for (const { name, buildWorkspace, getEntry, argumentsList, status, stdoutPattern, stderrPatterns } of shellCases) {
  it(name, async (context) => {
    const workspace = await buildWorkspace(context);
    const child = runChild(workspace, { entry: getEntry(workspace), argumentsList });
    assertExitReasons(normalizeSpawnOutcome(child), { code: status, reasons: stderrPatterns });
    assert.match(child.stdout, stdoutPattern);
    assert.ok((child.stdout + child.stderr).endsWith(LINE_FEED));
  });
}
