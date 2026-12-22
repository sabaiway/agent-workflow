import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { accessSync, constants as fileConstants, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { constants as operatingSystemConstants } from 'node:os';
import { delimiter, join } from 'node:path';
import { kill } from 'node:process';
import { it } from 'node:test';
import {
  GIT_COMMAND, GIT_DIRECTORY, copyRepositoryTemplate, makeCommittedRepository, makeEnvironment, makeTemporaryDirectory, runGit,
} from '../../scripts/testing/repository-builders/index.mjs';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../../scripts/testing/process-text/index.mjs';
import {
  BASH, MISSING_FILE, composeApprovalBlock, requireSpawnOutcome, writeStubCheck,
} from '../../codex-cli-bridge/bin/codex-fixtures-harness.test.mjs';
import {
  AGENTS_FILE, BINARY_DIRECTORY, CATALOG_SUBCOMMAND, CODEX as FAKE_CLI_FILENAME, CODEX_CLI_NAME,
  FIXTURE_REPOSITORY_DIRECTORY, HARD_TIMEOUT_SETTING, HIGH_EFFORT, JEV_MINIMUM_VERSION, OUTPUT_FLAG,
  TEMPORARY_DIRECTORY_ENV, VERSION_FLAG,
} from '../../codex-cli-bridge/bin/codex-wrapper-vocabulary.test.mjs';
import {
  LOGIN_PHASE, SHELL_HEAD, codexManifest, execWrapperPath, formatCatalogEntry, writeExecutable,
} from '../../codex-cli-bridge/bin/codex-wrapper-harness.test.mjs';
import { main, mainAwait } from './dispatch.mjs';
import { DELEGATION_STORE_BASENAME, readDelegationStore } from './dispatch-store.mjs';
import {
  CONTRACT_FILENAME, FIRST_ATTEMPT, makeDispatchContract, makePlanPath, renderDispatchContract,
} from './dispatch.test/dispatch-files.test.mjs';
import {
  ARRIVED_TERMINAL, BACKEND, FIRST_SESSION, LANE_CHANGE_PATH, LANE_CHANGE_TEXT, LEDGER_READ_OK,
  MILLISECONDS_PER_SECOND, NO_WRITER_SLOT, ONE_SECOND, REFUSAL_EXIT, RESERVED_PENDING, STEP_CLASS, UNANSWERED_EXIT,
  cleanBaselinePattern, makeFoldedThreadPattern, makeLiteralPattern, makeSuccessfulReturnPattern, prependSearchPath,
  reservedRecoveryPattern, terminalArrivalDetailPattern, terminalSessionPattern, assertExitReasons, assertSuccess,
  normalizeSpawnOutcome,
} from './dispatch.test/harness.test.mjs';
import {
  DISPATCH_KIND, FOLD_KIND, KILLED_EXIT_STATUS, REGISTRATION_KIND, RETURN_KIND, SUCCESS_OUTCOME, TRANSPORT_FAILURE,
  WRAPPER_CAP_SECONDS, makeDigest, formatPilotEvidence, formatRetryPrefix,
} from './dispatch.test/ledger-records.test.mjs';
import {
  AGGREGATE_ARGUMENTS, CHECK_VERB, NONCE_FLAG, RESERVED_RECEIPT, WAVE_FLAG, makeArtifactPaths,
  makeAwaitArguments, makeFoldArguments, makeNoReceiptFlags, makeOpenArguments, makeRegisterArguments,
  makeReturnArguments, makeTimeoutArguments,
} from './dispatch.test/verb-drivers.test.mjs';

const WAVE = 'lane-e2e';
const SUCCESS_NONCE = 'lane-1';
const KILLED_NONCE = 'lane-2';
const RETRY_CAP = 1;
const PILOT_SAMPLE_COUNT = 1;
const BRIEF_TITLE = '# A bounded sub-task';
const APPROVED_PLAN_STEM = 'approved-plan';
const APPROVED_DIGEST_PAIR = 'cc';
const AGENTS_TEXT = '# AGENTS\n\nHard Constraints: none (lane fixture).\n';
const SIDECAR_FILENAME = 'last-session';
const SESSION_FILE_SETTING = 'CODEX_SESSION_FILE';
const WRAPPER_LOG = 'wrapper.log';
const CONTRACT_OPTIONS = Object.freeze({ wave: WAVE });
const REPOSITORY_FILES = Object.freeze([Object.freeze({ relativePath: AGENTS_FILE, text: AGENTS_TEXT })]);
const registerArguments = makeRegisterArguments(CONTRACT_OPTIONS);
const AGGREGATE_LANE_ARGUMENTS = Object.freeze([...AGGREGATE_ARGUMENTS, WAVE_FLAG, WAVE]);

const TIMEOUT_COMMAND = 'timeout';
const PYTHON = 'python3';
const PYTHON_COMMAND_FLAG = '-c';
const PYTHON_REQUIREMENT = 'python3 with pidfd_open, prctl and /proc';
const VERSION_ARGUMENTS = Object.freeze([VERSION_FLAG]);
const SUCCESS_TOOLS = Object.freeze([GIT_COMMAND, BASH, TIMEOUT_COMMAND]);
const KILLED_TOOLS = Object.freeze([...SUCCESS_TOOLS, PYTHON]);
const EXECUTABLE_VERSION = `${CODEX_CLI_NAME} ${JEV_MINIMUM_VERSION}`;
const LOGIN_MESSAGE = 'Logged in using ChatGPT';
const DELEGATE_REPORT = 'the delegate reports what it changed';
const FIRST_SHELL_ARGUMENT = '${1:-}';
const CATALOG_PRIORITY = 1;
const catalog = JSON.stringify({ models: [formatCatalogEntry({
  slug: codexManifest.posture.model, priority: CATALOG_PRIORITY, level: HIGH_EFFORT, efforts: [HIGH_EFFORT],
})] });
const sessionEvent = JSON.stringify({ type: 'thread.started', thread_id: FIRST_SESSION });
const preflightScript = [
  SHELL_HEAD,
  'set -eu',
  `case "${FIRST_SHELL_ARGUMENT}" in`,
  `  ${LOGIN_PHASE}) printf '%s\\n' '${LOGIN_MESSAGE}'; exit ${SUCCESS_EXIT} ;;`,
  `  ${VERSION_FLAG}) printf '%s\\n' '${EXECUTABLE_VERSION}'; exit ${SUCCESS_EXIT} ;;`,
  `  ${CATALOG_SUBCOMMAND}) printf '%s\\n' '${catalog}'; exit ${SUCCESS_EXIT} ;;`,
  'esac',
  'cat >/dev/null',
].join(LINE_FEED);
const successfulDelegate = [
  preflightScript,
  'output=',
  'previous=',
  'for argument in "$@"; do',
  `  if [[ "$previous" == "${OUTPUT_FLAG}" ]]; then output="$argument"; fi`,
  '  previous="$argument"',
  'done',
  `printf '%s' '${LANE_CHANGE_TEXT}' > ${LANE_CHANGE_PATH}`,
  `printf '%s\\n' '${DELEGATE_REPORT}' > "$output"`,
  `printf '%s\\n' '${sessionEvent}'`,
  EMPTY_TEXT,
].join(LINE_FEED);

const READY_DESCRIPTOR = 9;
const WRAPPER_STATUS_KEY = 'wrapperStatus';
const GROUP_KEY = 'group';
const HOLD_DESCRIPTOR = 8;
const waitingDelegate = [
  preflightScript,
  `printf '%s\\n' "$$" >&${READY_DESCRIPTOR}`,
  `read -r -u ${HOLD_DESCRIPTOR}`,
  EMPTY_TEXT,
].join(LINE_FEED);

const PROCESS_MISSING = 'ESRCH';
const killedWrapperStatus = -operatingSystemConstants.signals.SIGKILL;
// A Linux subreaper owns the orphans of the SIGKILLed wrapper, so group absence does not depend on when PID 1 reaps them.
const SUBREAPER_SUPPORT = `
import ctypes
import os

SET_CHILD_SUBREAPER = 36
ENABLE_SUBREAPER = 1
NO_FLAGS = 0
CHILDREN_PATH = "/proc/self/task/{supervisor}/children"
CHILDREN_ENCODING = "ascii"

def enable_child_subreaper():
    standard_library = ctypes.CDLL(None, use_errno=True)
    empty_argument = ctypes.c_ulong(NO_FLAGS)
    if standard_library.prctl(SET_CHILD_SUBREAPER, ctypes.c_ulong(ENABLE_SUBREAPER),
                              empty_argument, empty_argument, empty_argument) != ${SUCCESS_EXIT}:
        message = f"prctl(PR_SET_CHILD_SUBREAPER) failed for supervisor PID {os.getpid()}"
        raise OSError(ctypes.get_errno(), message)

def get_children_path():
    return CHILDREN_PATH.format(supervisor=os.getpid())
`;
const PYTHON_SUPPORT_CHECK = `${SUBREAPER_SUPPORT}
enable_child_subreaper()
os.close(os.pidfd_open(os.getpid()))
with open(get_children_path(), encoding=CHILDREN_ENCODING) as children:
    children.read()
`;
const PYTHON_SUPPORT_ARGUMENTS = Object.freeze([PYTHON_COMMAND_FLAG, PYTHON_SUPPORT_CHECK]);
const SUPERVISOR_BOUND_SECONDS = 120;
const READY_READ_BYTES = 4096;
const PYTHON_LINE_FEED = 'b"\\n"';
const SUPERVISOR_SCRIPT = `${SUBREAPER_SUPPORT}
import json
import select
import signal
import subprocess
import sys
import time

LOG_ARGUMENT = 1
COMMAND_START = 2
WAIT_FOR_EXIT = 0
WRITE_BINARY = "wb"
READ_BINARY = "rb"
SUPERVISOR_BOUND_SECONDS = ${SUPERVISOR_BOUND_SECONDS}
READY_READ_BYTES = ${READY_READ_BYTES}
READY_LINE_END = ${PYTHON_LINE_FEED}
NO_TIME_LEFT = 0

def start_wrapper(command, log_path):
    with open(log_path, WRITE_BINARY) as log:
        return subprocess.Popen(
            command, stdin=subprocess.DEVNULL, stdout=log, stderr=log,
            pass_fds=(${READY_DESCRIPTOR}, ${HOLD_DESCRIPTOR}), start_new_session=True,
        )

def read_delegate_line(wrapper, descriptors):
    ready_descriptor, wrapper_exit = descriptors
    deadline = time.monotonic() + SUPERVISOR_BOUND_SECONDS
    watched_descriptors = [ready_descriptor, wrapper_exit]
    received = bytearray()
    remaining = deadline - time.monotonic()
    while remaining > NO_TIME_LEFT:
        readable_descriptors, _, _ = select.select(watched_descriptors, [], [], remaining)
        if not readable_descriptors:
            break
        if wrapper_exit in readable_descriptors or wrapper.poll() is not None:
            raise RuntimeError(f"wrapper PID {wrapper.pid} exited before its delegate readiness was read (status {wrapper.wait()})")
        received_bytes = os.read(ready_descriptor, READY_READ_BYTES)
        if not received_bytes:
            watched_descriptors.remove(ready_descriptor)
        received.extend(received_bytes)
        delegate_line, ending, _ = received.partition(READY_LINE_END)
        if ending:
            return delegate_line.strip()
        remaining = deadline - time.monotonic()
    raise TimeoutError(f"wrapper PID {wrapper.pid} gave no delegate readiness within {SUPERVISOR_BOUND_SECONDS} s")

def wait_for_delegate_group(wrapper, ready):
    ready_descriptor = ready.fileno()
    os.set_blocking(ready_descriptor, False)
    wrapper_exit = os.pidfd_open(wrapper.pid)
    try:
        delegate_line = read_delegate_line(wrapper, (ready_descriptor, wrapper_exit))
    finally:
        os.close(wrapper_exit)
    if not delegate_line.isdigit():
        raise RuntimeError(f"wrapper PID {wrapper.pid} sent an invalid delegate PID: {delegate_line!r}")
    delegate = int(delegate_line)
    delegate_group = os.getpgid(delegate)
    delegate_session = os.getsid(delegate)
    if delegate_session != wrapper.pid or delegate_group == wrapper.pid:
        raise RuntimeError(
            f"delegate PID {delegate} has group {delegate_group} and session {delegate_session}; "
            f"expected a separate group in wrapper PID {wrapper.pid}'s session and group {wrapper.pid}"
        )
    return delegate_group

def reap_descendants():
    while True:
        with open(get_children_path(), encoding=CHILDREN_ENCODING) as children:
            descendants = [int(child) for child in children.read().split()]
        if not descendants:
            return
        for child in descendants:
            os.kill(child, signal.SIGKILL)
            os.waitpid(child, WAIT_FOR_EXIT)

def stop_wrapper_tree(wrapper, group):
    try:
        wrapper.kill()
        wrapper_status = wrapper.wait()
        if group is not None:
            os.killpg(group, signal.SIGKILL)
        return wrapper_status
    finally:
        reap_descendants()

def watch_wrapper(wrapper, ready_read):
    group = None
    try:
        os.close(${READY_DESCRIPTOR})
        os.close(${HOLD_DESCRIPTOR})
        with os.fdopen(ready_read, READ_BINARY) as ready:
            group = wait_for_delegate_group(wrapper, ready)
    finally:
        wrapper_status = stop_wrapper_tree(wrapper, group)
    return {"${WRAPPER_STATUS_KEY}": wrapper_status, "${GROUP_KEY}": group}

def supervise_wrapper(command, log_path):
    ready_read, ready_write = os.pipe()
    hold_read, hold_write = os.pipe()
    os.dup2(ready_write, ${READY_DESCRIPTOR})
    os.dup2(hold_read, ${HOLD_DESCRIPTOR})
    os.close(ready_write)
    os.close(hold_read)
    with os.fdopen(hold_write, WRITE_BINARY):
        wrapper = start_wrapper(command, log_path)
        return watch_wrapper(wrapper, ready_read)

enable_child_subreaper()
print(json.dumps(supervise_wrapper(sys.argv[COMMAND_START:], sys.argv[LOG_ARGUMENT])))
`;

const STARTUP_LEDGER = Object.freeze([REGISTRATION_KIND, DISPATCH_KIND]);
const RECOVERED_LEDGER = Object.freeze([...STARTUP_LEDGER, RETURN_KIND]);
const FOLDED_LEDGER = Object.freeze([...RECOVERED_LEDGER, FOLD_KIND]);
const successForm = makeLiteralPattern(`FORM OK — nonce "${SUCCESS_NONCE}"`);
const successReceipt = makeLiteralPattern(`exec receipt: nonce=${SUCCESS_NONCE} outcome=${SUCCESS_OUTCOME}`);
const returnPattern = makeSuccessfulReturnPattern(SUCCESS_NONCE);
const foldedThread = makeFoldedThreadPattern(SUCCESS_NONCE);
const ELIGIBLE_LEVERAGE = /L = \d+\.\d{3}/u;
const eligibleRatio = new RegExp(ELIGIBLE_LEVERAGE.source + / \(\d+ B \/ \d+ B\)/u.source, ELIGIBLE_LEVERAGE.flags);
const successAggregate = makeLiteralPattern(`${formatRetryPrefix(SUCCESS_NONCE)}folded ${SUCCESS_OUTCOME} · `, {
  suffixSource: ELIGIBLE_LEVERAGE.source,
});
const recoveredAggregate = makeLiteralPattern(
  `${formatRetryPrefix(KILLED_NONCE)}failure-terminal (${TRANSPORT_FAILURE}) · L = 0.000`,
);
const pilotAcceptance = makeLiteralPattern(`acceptance, class "${STEP_CLASS}": ${formatPilotEvidence(PILOT_SAMPLE_COUNT)}`);
const timeoutPattern = makeLiteralPattern(`TIMEOUT after ${ONE_SECOND}s`);
const EARLY_WRAPPER_EXIT = 'the wrapper died mid-run';
const FAILED_FOLD = 'a failure-terminal return closes the thread';
const MISSING_DISPATCH = 'the fixture must have opened this dispatch';
const EXTRA_SLEEP = 'the waiter attempted another interval after its timeout';
const TERMINAL_SLEEP = 'the waiter attempted to sleep despite the terminal receipt';
const TOOL_SEPARATOR = ', ';
const NO_MISSING_TOOLS = 0;
const EXISTENCE_PROBE_SIGNAL = 0;
const POLL_INTERVAL_MILLISECONDS = ONE_SECOND * MILLISECONDS_PER_SECOND;

const isToolMissing = (command) => {
  const argumentsList = command === PYTHON ? PYTHON_SUPPORT_ARGUMENTS : VERSION_ARGUMENTS;
  const execution = spawnSync(command, argumentsList, { env: makeEnvironment(import.meta.dirname), encoding: TEXT_ENCODING });
  if (execution.error?.code === MISSING_FILE) return true;
  const { status, stderr } = requireSpawnOutcome(command, execution);
  if (command === PYTHON) return status !== SUCCESS_EXIT;
  assert.equal(status, SUCCESS_EXIT, `${command}: ${stderr}`);
  return false;
};
const makeSkipReason = (missingTools) =>
  missingTools.length > NO_MISSING_TOOLS && `requires ${missingTools.join(TOOL_SEPARATOR)} on PATH`;

const runWrapper = ({ root, environment }, { command, argumentsList, timeout }) => normalizeSpawnOutcome(requireSpawnOutcome(
  command, spawnSync(command, argumentsList, { cwd: root, env: environment, encoding: TEXT_ENCODING, timeout }),
));
const runDispatch = ({ root, environment }, argumentsList) => main(argumentsList, { cwd: root, env: environment });
const runSuccessfulDispatch = (fixture, argumentsList) => assertSuccess(runDispatch(fixture, argumentsList)).stdout;
const makeWrapperArguments = (nonce, contract) => [execWrapperPath, NONCE_FLAG, nonce, contract];

const copyLaneFixture = (context, { template, delegateScript }) => {
  const outside = makeTemporaryDirectory(context);
  const root = join(outside, FIXTURE_REPOSITORY_DIRECTORY);
  copyRepositoryTemplate({ template, directory: root, runner: (argumentsList) => runGit(outside, argumentsList) });
  const binaryDirectory = join(outside, BINARY_DIRECTORY);
  assert.ok(!binaryDirectory.includes(delimiter), `the fake CLI needs a directory PATH can carry whole: ${binaryDirectory}`);
  mkdirSync(binaryDirectory);
  const fakeCliPath = join(binaryDirectory, FAKE_CLI_FILENAME);
  writeExecutable(fakeCliPath, delegateScript);
  accessSync(fakeCliPath, fileConstants.X_OK);
  const environment = {
    ...prependSearchPath(makeEnvironment(root), binaryDirectory),
    [TEMPORARY_DIRECTORY_ENV]: outside,
    [SESSION_FILE_SETTING]: join(outside, SIDECAR_FILENAME),
    [HARD_TIMEOUT_SETTING]: String(WRAPPER_CAP_SECONDS),
  };
  const gitDirectory = join(root, GIT_DIRECTORY);
  return { root, outside, environment, gitDirectory, storePath: join(gitDirectory, DELEGATION_STORE_BASENAME) };
};

const LANE_RETRY = Object.freeze({ cap: RETRY_CAP, index: FIRST_ATTEMPT });
const LANE_CONTRACT_FIELDS = Object.freeze({ retry: LANE_RETRY });
const writeLaneBrief = ({ outside }, nonce) => {
  const briefPath = join(outside, CONTRACT_FILENAME);
  const contract = makeDispatchContract({ nonce, fields: LANE_CONTRACT_FIELDS });
  const approval = composeApprovalBlock({
    plan: makePlanPath(APPROVED_PLAN_STEM), approval: makeDigest(APPROVED_DIGEST_PAIR), check: writeStubCheck(outside),
  });
  writeFileSync(briefPath, [BRIEF_TITLE, EMPTY_TEXT, renderDispatchContract(contract), approval].join(LINE_FEED));
  return briefPath;
};

const readLedger = ({ storePath }) => {
  const { records, outcome, reason } = readDelegationStore(storePath);
  assert.equal(outcome, LEDGER_READ_OK, reason ?? storePath);
  return records;
};
const readLedgerKinds = (fixture) => readLedger(fixture).map(({ kind }) => kind);

const verifySuccessfulLane = async (fixture, { nonce, contract }) => {
  assert.match(runSuccessfulDispatch(fixture, [CHECK_VERB, contract]), successForm);
  assert.match(runSuccessfulDispatch(fixture, makeOpenArguments(contract, CONTRACT_OPTIONS)), cleanBaselinePattern);

  const wrapperExecution = runWrapper(fixture, {
    command: BASH, argumentsList: makeWrapperArguments(nonce, contract), timeout: SUPERVISOR_BOUND_SECONDS * MILLISECONDS_PER_SECOND,
  });
  assertExitReasons(wrapperExecution, { code: SUCCESS_EXIT, reasons: [successReceipt] });
  assert.equal(readFileSync(join(fixture.root, LANE_CHANGE_PATH), TEXT_ENCODING), LANE_CHANGE_TEXT);

  const { stdout: arrival } = assertSuccess(await mainAwait(makeAwaitArguments(nonce), {
    cwd: fixture.root, env: fixture.environment, sleep: () => assert.fail(TERMINAL_SLEEP),
  }));
  assert.match(arrival, ARRIVED_TERMINAL);
  assert.match(arrival, terminalArrivalDetailPattern);
  assert.deepEqual(readLedgerKinds(fixture), STARTUP_LEDGER);

  const returned = runSuccessfulDispatch(fixture, makeReturnArguments(nonce));
  assert.match(returned, returnPattern);
  assert.match(returned, terminalSessionPattern);
  assert.match(returned, eligibleRatio);

  assert.match(runSuccessfulDispatch(fixture, makeFoldArguments(nonce)), foldedThread);
  assert.deepEqual(readLedgerKinds(fixture), FOLDED_LEDGER);

  const aggregate = runSuccessfulDispatch(fixture, AGGREGATE_LANE_ARGUMENTS);
  assert.match(aggregate, successAggregate);
  assert.match(aggregate, pilotAcceptance);
};

const killRunningWrapper = (fixture, { nonce, contract }) => {
  const logPath = join(fixture.outside, WRAPPER_LOG);
  writeFileSync(logPath, EMPTY_TEXT);
  const supervision = runWrapper(fixture, {
    command: PYTHON, argumentsList: [PYTHON_COMMAND_FLAG, SUPERVISOR_SCRIPT, logPath, BASH, ...makeWrapperArguments(nonce, contract)],
  });
  const log = readFileSync(logPath, TEXT_ENCODING);
  assert.equal(supervision.code, SUCCESS_EXIT, supervision.stderr + LINE_FEED + log);
  const { [WRAPPER_STATUS_KEY]: wrapperStatus, [GROUP_KEY]: group } = JSON.parse(supervision.stdout);
  assert.equal(wrapperStatus, killedWrapperStatus, EARLY_WRAPPER_EXIT);
  assert.throws(() => kill(-group, EXISTENCE_PROBE_SIGNAL), { code: PROCESS_MISSING });
  return log;
};

const verifyReservedTimeout = async (fixture, nonce) => {
  const dispatch = readLedger(fixture).find((record) => record.kind === DISPATCH_KIND && record.nonce === nonce);
  assert.ok(dispatch, MISSING_DISPATCH);
  const started = Date.parse(dispatch.timestamp);
  const clock = { instant: started };
  const awaitOutcome = await mainAwait(makeAwaitArguments(nonce, makeTimeoutArguments(ONE_SECOND)), {
    cwd: fixture.root,
    env: fixture.environment,
    now: () => new Date(clock.instant).toISOString(),
    sleep: async (milliseconds) => {
      assert.equal(clock.instant, started, EXTRA_SLEEP);
      clock.instant += milliseconds;
    },
    pollMs: POLL_INTERVAL_MILLISECONDS,
  });
  assertExitReasons(awaitOutcome, { code: UNANSWERED_EXIT, reasons: [RESERVED_PENDING, timeoutPattern, NO_WRITER_SLOT] });
};

const verifyKilledLane = async (fixture, { nonce, contract }) => {
  runSuccessfulDispatch(fixture, makeOpenArguments(contract, CONTRACT_OPTIONS));
  const log = killRunningWrapper(fixture, { nonce, contract });
  const { receiptPath } = makeArtifactPaths(fixture, { backend: BACKEND, nonce });
  const receipt = JSON.parse(readFileSync(receiptPath, TEXT_ENCODING));
  assert.equal(receipt.state, RESERVED_RECEIPT.state, log);
  assert.equal(receipt.sessionId, null);

  await verifyReservedTimeout(fixture, nonce);

  const flags = makeNoReceiptFlags(KILLED_EXIT_STATUS, TRANSPORT_FAILURE);
  assert.match(runSuccessfulDispatch(fixture, makeReturnArguments(nonce, flags)), reservedRecoveryPattern);
  assert.equal(runDispatch(fixture, makeFoldArguments(nonce)).code, REFUSAL_EXIT, FAILED_FOLD);
  assert.deepEqual(readLedgerKinds(fixture), RECOVERED_LEDGER);
  assert.match(runSuccessfulDispatch(fixture, AGGREGATE_LANE_ARGUMENTS), recoveredAggregate);
};

const laneCases = Object.freeze([
  Object.freeze({
    name: 'check → open → codex-exec --nonce → await → return → fold, and aggregate computes the thread\'s L',
    nonce: SUCCESS_NONCE, tools: SUCCESS_TOOLS, delegateScript: successfulDelegate, verify: verifySuccessfulLane,
  }),
  Object.freeze({
    name: 'a KILLED wrapper leaves only its reservation: await waits, --no-receipt closes the thread, nothing follows',
    nonce: KILLED_NONCE, tools: KILLED_TOOLS, delegateScript: waitingDelegate, verify: verifyKilledLane,
  }),
]);

const readLaneSkipReason = (tools) => makeSkipReason(tools
  .filter((command) => command !== GIT_COMMAND && isToolMissing(command))
  .map((command) => command === PYTHON ? PYTHON_REQUIREMENT : command));

it('the delegated exec lane, end to end', { skip: isToolMissing(GIT_COMMAND) && makeSkipReason([GIT_COMMAND]) }, async (context) => {
  const template = makeCommittedRepository(context, REPOSITORY_FILES);
  runSuccessfulDispatch({ root: template, environment: makeEnvironment(template) }, registerArguments);
  for (const { name, nonce, tools, delegateScript, verify } of laneCases) {
    await context.test(name, { skip: readLaneSkipReason(tools) }, (caseContext) => {
      const fixture = copyLaneFixture(caseContext, { template, delegateScript });
      return verify(fixture, { nonce, contract: writeLaneBrief(fixture, nonce) });
    });
  }
});
