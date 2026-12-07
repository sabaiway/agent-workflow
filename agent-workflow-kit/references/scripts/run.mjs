#!/usr/bin/env node
import { appendFileSync, globSync, lstatSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { setTimeout as wait } from 'node:timers/promises';
import { performance } from 'node:perf_hooks';

// generated from agent-workflow-memory/references/scripts/shared/locations.mjs by scripts/sync-mirrors.mjs; do not edit
const TEST_BOUNDS = "docs/ai/test-bounds.json";
// end of the generated locations

export const KIT_COMMANDS = Object.freeze({
  'docs-size': 'docs-size/check-docs-size.mjs',
  'archive-changelog': 'archives/archive-changelog.mjs',
  'archive-issues': 'archives/archive-issues.mjs',
  'archive-decisions': 'archives/archive-decisions.mjs',
  'install-git-hooks': 'git-hooks/install-git-hooks.mjs',
});
export const UNIT_TESTS_NAME = 'unit-tests';
export const UNIT_TESTS_REPORTER = 'test-reporter/reporter.mjs';

const commandFile = fileURLToPath(import.meta.url);
const commandDirectory = dirname(commandFile);
const commandNames = Object.freeze([...Object.keys(KIT_COMMANDS), UNIT_TESTS_NAME]);
const DIAGNOSTIC_PREFIX = '[run]';
const SUCCESS = 0;
const FAILURE = 1;
const REFUSAL = 2;
const FIRST_LINE_INDEX = 0;
const START_INDEX = 0;
const NOT_FOUND = -1;
const LAST_INDEX = -1;
const NO_TIME_LEFT = 0;
const ENTRY_ARGUMENT_INDEX = 1;
const CAPTURED_NUMBER_INDEX = 1;
const SEPARATOR_LENGTH = 1;
const ARGUMENT_OFFSET = 2;
const MINIMUM_CONCURRENCY = 1;
const RUNNER_RESERVED_CORES = 1;
const DEFAULT_NESTED_FACTOR = 1;
const BOUNDS_SCHEMA = 1;
const MINIMUM_HEAP_MIB = 1;
const MINIMUM_GUARD_SECONDS = 60;
const MAXIMUM_GUARD_SECONDS = 86400;
const NATIVE_RESERVE_MIB = 256;
const BYTES_PER_MEBIBYTE = 1024 * 1024;
const MILLISECONDS_PER_SECOND = 1000;
const SETTLE_WAIT_MILLISECONDS = 100;
const GROUP_POLL_MILLISECONDS = 20;
const COMPLETION_BOUND_MILLISECONDS = 2000;
const LINE_BREAK = '\n';
const LINE_BREAK_PATTERN = /\r?\n/;
const SPACE = ' ';
const EMPTY_TEXT = '';
const ARGUMENTS_SEPARATOR = '--';
const FLAG_PREFIX = '-';
const CONCURRENCY_FLAG = '--test-concurrency';
const CONCURRENCY_PREFIX = CONCURRENCY_FLAG + '=';
const DECIMAL_PATTERN = /^[1-9][0-9]*$/;
const NESTED_PATTERN = /\bconcurrency\s*:\s*([1-9][0-9]*)(?![\w.])/g;
const HELP_FLAGS = Object.freeze(['--help', '-h']);
const SCHEMA_FIELD = 'schema';
const HEAP_FIELD = 'heapMiB';
const GUARD_FIELD = 'hangGuardSeconds';
const BOUNDS_FIELDS = Object.freeze([SCHEMA_FIELD, HEAP_FIELD, GUARD_FIELD]);
const OBJECT_TYPE = 'object';
const NUMBER_TYPE = 'number';
const EXPECTED_OBJECT = 'expected a JSON object';
const LATER_SCHEMA = 'file of a later kit; upgrade the kit';
const UNKNOWN_KEY = 'unknown key';
const MISSING_KEY = 'missing key';
const EXPECTED_SCHEMA = `expected schema ${BOUNDS_SCHEMA}`;
const EXPECTED_HEAP = 'expected a positive safe integer';
const EXPECTED_GUARD = `expected an integer from ${MINIMUM_GUARD_SECONDS} to ${MAXIMUM_GUARD_SECONDS}`;
const EXPECTED_FILE = 'expected a regular file, not a link or other kind';
const NO_FILE = 'ENOENT';
const NO_PROCESS = 'ESRCH';
const NO_PERMISSION = 'EPERM';
const KILL_SIGNAL = 'SIGKILL';
const PROBE_SIGNAL = 0;
const FORWARDED_SIGNALS = Object.freeze(['SIGINT', 'SIGTERM', 'SIGHUP']);
const WINDOWS = 'win32';
const EXIT_EVENT = 'exit';
const ERROR_EVENT = 'error';
const CLOSE_EVENT = 'close';
const ENCODING = 'utf8';
const REPORT_FILE = 'agent-workflow-test-report.txt';
const TEST_FLAG = '--test';
const COVERAGE_FLAGS = Object.freeze(['--experimental-test-coverage', '--test-reporter=lcov']);
const REPORTER_PREFIX = '--test-reporter=';
const DESTINATION_PREFIX = '--test-reporter-destination=';
const STDOUT_DESTINATION = DESTINATION_PREFIX + 'stdout';
const ALL_FILES_QUERY = '?all-files';
const HEAP_PREFIX = '--max-old-space-size=';
const INHERIT = 'inherit';
const VALID = 'valid';
const REGULAR_FILE = 'regular-file';
const INVALID = 'invalid';
const ABSENT = 'absent';
const FITS = 'fits';
const LOWERED = 'lowered';
const REFUSED = 'refused';
const READABLE = 'readable';
const UNREADABLE = 'unreadable';
const GUARD = 'guard';
const SIGNAL = 'signal';
const GUARD_EXPIRED = 'hang guard expired';
const GROUP_NOT_ENDED = 'the test runner group could not be ended';
const GROUP_NOT_CHECKED = 'the test runner group could not be checked';
const PROCESSES_LEFT = 'processes were left by the test runner';
const CHECK_DESCRIPTION = 'the check';
const RUNNER_DESCRIPTION = 'the test runner';
const SENT = 'sent';
const NOT_SENT = 'not-sent';
const SIGNAL_NOT_SENT = 'signal was not delivered';
const ENDED = 'ended';
const SETTLED = 'settled';
const INTERRUPTED = 'interrupted';
const LEFT = 'left';
const UNCHECKED = 'unchecked';
const NOT_ENDED = 'not-ended';
const SPAWNED = 'spawned';
const NOT_SPAWNED = 'not-spawned';
const GROUP_LEFT = 'group-left';
const DEPLOYED_FOLDER = 'scripts/agent-workflow';
const LIST_SEPARATOR = ', ';
const isWindowsHost = process.platform === WINDOWS;
const nameListText = commandNames.join(LIST_SEPARATOR);
const usage = `Usage: node ${DEPLOYED_FOLDER}/run.mjs <name> [arguments...]
Runs the named kit check with every argument after the name, unchanged; ${UNIT_TESTS_NAME} runs the Node test runner
with the kit test reporter over the arguments. Names: ${nameListText}.
`;

const describeError = (error) => String(error?.message ?? error).split(LINE_BREAK_PATTERN)[FIRST_LINE_INDEX];
const isRegularFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile() === true;
const readText = (path) => readFileSync(path, ENCODING);
const removeFile = (path) => rmSync(path, { force: true });
const composeInvalidBounds = (field, cause) => ({ kind: INVALID, field, cause });
const convertToMebibytes = (bytes) => bytes / BYTES_PER_MEBIBYTE;

const judgeBoundsObject = (bounds) => {
  if (!bounds || typeof bounds !== OBJECT_TYPE || Array.isArray(bounds)) return composeInvalidBounds(undefined, EXPECTED_OBJECT);
  if (typeof bounds.schema === NUMBER_TYPE && bounds.schema > BOUNDS_SCHEMA) return composeInvalidBounds(SCHEMA_FIELD, LATER_SCHEMA);
  const unexpectedField = Object.keys(bounds).find((field) => !BOUNDS_FIELDS.includes(field));
  if (unexpectedField !== undefined) return composeInvalidBounds(unexpectedField, UNKNOWN_KEY);
  const missingField = BOUNDS_FIELDS.find((field) => !Object.hasOwn(bounds, field));
  if (missingField !== undefined) return composeInvalidBounds(missingField, MISSING_KEY);
  if (bounds.schema !== BOUNDS_SCHEMA) return composeInvalidBounds(SCHEMA_FIELD, EXPECTED_SCHEMA);
  if (!Number.isSafeInteger(bounds.heapMiB) || bounds.heapMiB < MINIMUM_HEAP_MIB) return composeInvalidBounds(HEAP_FIELD, EXPECTED_HEAP);
  if (!Number.isInteger(bounds.hangGuardSeconds) || bounds.hangGuardSeconds < MINIMUM_GUARD_SECONDS || bounds.hangGuardSeconds > MAXIMUM_GUARD_SECONDS) {
    return composeInvalidBounds(GUARD_FIELD, EXPECTED_GUARD);
  }
  return { kind: VALID, heapMiB: bounds.heapMiB, hangGuardSeconds: bounds.hangGuardSeconds };
};

export const judgeTestBounds = (body) => {
  try {
    return judgeBoundsObject(JSON.parse(body));
  } catch (error) {
    return composeInvalidBounds(undefined, `invalid JSON: ${describeError(error)}`);
  }
};

const inspectBoundsFile = (path, lstatBounds) => {
  try {
    const fileStatus = lstatBounds(path);
    if (fileStatus.isFile()) return { kind: REGULAR_FILE };
    return composeInvalidBounds(undefined, EXPECTED_FILE);
  } catch (error) {
    if (error.code === NO_FILE) return { kind: ABSENT };
    return composeInvalidBounds(undefined, describeError(error));
  }
};

const loadBounds = (path, { lstatBounds, readBounds }) => {
  const inspection = inspectBoundsFile(path, lstatBounds);
  if (inspection.kind !== REGULAR_FILE) return inspection;
  try {
    return judgeTestBounds(readBounds(path));
  } catch (error) {
    return composeInvalidBounds(undefined, describeError(error));
  }
};

export const admitConcurrency = ({ heapMiB, nestedFactor, concurrency, availableBytes }) => {
  const needMiB = heapMiB + nestedFactor * NATIVE_RESERVE_MIB;
  const fittingConcurrency = Math.floor(convertToMebibytes(availableBytes) / needMiB);
  if (fittingConcurrency < MINIMUM_CONCURRENCY) return { kind: REFUSED, needMiB };
  if (concurrency <= fittingConcurrency) return { kind: FITS, needMiB, concurrency };
  return { kind: LOWERED, needMiB, concurrency: fittingConcurrency };
};

const separateArguments = (argumentsList) => {
  const separatorIndex = argumentsList.indexOf(ARGUMENTS_SEPARATOR);
  if (separatorIndex === NOT_FOUND) return { before: argumentsList, after: [] };
  return { before: argumentsList.slice(START_INDEX, separatorIndex), after: argumentsList.slice(separatorIndex) };
};

export const rewriteConcurrency = (argumentsList, concurrency) => {
  const { before, after } = separateArguments(argumentsList);
  const flag = CONCURRENCY_PREFIX + concurrency;
  if (!before.some((argument) => argument.startsWith(CONCURRENCY_PREFIX))) return [flag, ...argumentsList];
  return [...before.map((argument) => argument.startsWith(CONCURRENCY_PREFIX) ? flag : argument), ...after];
};

export const readNestedConcurrency = (texts) => texts.reduce((largest, body) =>
  Array.from(body.matchAll(NESTED_PATTERN), (match) => Number(match[CAPTURED_NUMBER_INDEX])).reduce((maximum, concurrency) => Math.max(maximum, concurrency), largest), DEFAULT_NESTED_FACTOR);

const readConcurrency = (before, readParallelism) => {
  const flags = before.filter((argument) => argument === CONCURRENCY_FLAG || argument.startsWith(CONCURRENCY_PREFIX));
  const invalidFlag = flags.find((flag) => !DECIMAL_PATTERN.test(flag.slice(CONCURRENCY_PREFIX.length)));
  if (invalidFlag !== undefined) return { kind: INVALID, flag: invalidFlag };
  const lastFlag = flags.at(LAST_INDEX);
  const concurrency = lastFlag === undefined ? Math.max(MINIMUM_CONCURRENCY, readParallelism() - RUNNER_RESERVED_CORES) : Number(lastFlag.slice(CONCURRENCY_PREFIX.length));
  return { kind: VALID, concurrency };
};

const readTestPath = (path, { isFile, readTestFile, directory }) => {
  const absolutePath = resolve(directory, path);
  try {
    if (!isFile(absolutePath)) return { kind: UNREADABLE, path };
    return { kind: READABLE, nestedFactor: readNestedConcurrency([readTestFile(absolutePath)]) };
  } catch (error) {
    return { kind: UNREADABLE, path: `${path} (${describeError(error)})` };
  }
};

const inspectTestPattern = (pattern, dependencies) => {
  try {
    const paths = dependencies.glob(pattern, { cwd: dependencies.directory });
    return (paths.length ? paths : [pattern]).map((path) => readTestPath(path, dependencies));
  } catch (error) {
    return [{ kind: UNREADABLE, path: `${pattern} (${describeError(error)})` }];
  }
};

const inspectTestPaths = (paths, dependencies) => {
  const inspections = paths.flatMap((path) => inspectTestPattern(path, dependencies));
  return {
    nestedFactor: Math.max(DEFAULT_NESTED_FACTOR, ...inspections.filter((inspection) => inspection.kind === READABLE).map((inspection) => inspection.nestedFactor)),
    unreadablePaths: inspections.filter((inspection) => inspection.kind === UNREADABLE).map((inspection) => inspection.path),
  };
};

const prepareAdmission = (argumentsList, { dependencies, bounds }) => {
  const { before, after } = separateArguments(argumentsList);
  const concurrencyReading = readConcurrency(before, dependencies.availableParallelism);
  if (concurrencyReading.kind === INVALID) return { kind: INVALID, message: `invalid concurrency argument ${concurrencyReading.flag}` };
  const paths = [...before.filter((argument) => !argument.startsWith(FLAG_PREFIX)), ...after.slice(SEPARATOR_LENGTH)];
  const { nestedFactor, unreadablePaths } = inspectTestPaths(paths, dependencies);
  const availableBytes = dependencies.readAvailableMemory();
  const admission = admitConcurrency({ heapMiB: bounds.heapMiB, nestedFactor, concurrency: concurrencyReading.concurrency, availableBytes });
  if (admission.kind === FITS) return { kind: FITS, argumentsList };
  const memoryText = `available memory ${Math.floor(convertToMebibytes(availableBytes))} MiB, need per file ${admission.needMiB} MiB`;
  const unreadableText = unreadablePaths.length ? `; unreadable paths: ${unreadablePaths.join(LIST_SEPARATOR)}` : EMPTY_TEXT;
  if (admission.kind === REFUSED) return { kind: REFUSED, message: `run refused for memory: ${memoryText}; a lower cap or more free memory lets it run${unreadableText}` };
  return {
    kind: LOWERED,
    message: `${memoryText}; concurrency lowered from ${concurrencyReading.concurrency} to ${admission.concurrency}${unreadableText}`,
    argumentsList: rewriteConcurrency(argumentsList, admission.concurrency),
  };
};

const createDiagnostic = (name, stderr) => {
  const lines = [];
  const write = (message) => {
    const line = `${DIAGNOSTIC_PREFIX} ${name}: ${message}${LINE_BREAK}`;
    lines.push(line);
    stderr.write(line);
  };
  return { lines, write, description: name === UNIT_TESTS_NAME ? RUNNER_DESCRIPTION : CHECK_DESCRIPTION };
};

const buildRunnerFlags = (file, { environment, reportPath }) => {
  const reporter = pathToFileURL(file).href;
  return [
    TEST_FLAG,
    ...(environment.AW_LCOV_FILE ? [...COVERAGE_FLAGS, DESTINATION_PREFIX + environment.AW_LCOV_FILE] : []),
    REPORTER_PREFIX + reporter, STDOUT_DESTINATION,
    ...(reportPath ? [REPORTER_PREFIX + reporter + ALL_FILES_QUERY, DESTINATION_PREFIX + reportPath] : []),
  ];
};

const buildLaunch = (argumentList, { directory, environment, detached }) => ({
  command: process.execPath, argumentList, options: { cwd: directory, env: environment, stdio: INHERIT, ...(detached === undefined ? {} : { detached }) },
});
const spawnLaunch = ({ command, argumentList, options }) => spawnSync(command, argumentList, options);
const startLaunch = ({ command, argumentList, options }) => spawn(command, argumentList, options);

const answerChild = (outcome, diagnostic) => {
  if (outcome.error) {
    diagnostic.write(`cannot run ${diagnostic.description} (${describeError(outcome.error)})`);
    return FAILURE;
  }
  if (outcome.signal) {
    diagnostic.write(`${diagnostic.description} was killed by ${outcome.signal}`);
    return FAILURE;
  }
  return outcome.status ?? FAILURE;
};

const sendGroupSignal = (processId, { signal, kill }) => {
  try {
    if (kill(processId, signal) === false) return { kind: NOT_SENT, cause: SIGNAL_NOT_SENT };
    return { kind: SENT };
  } catch (error) {
    if (error.code === NO_PROCESS) return { kind: SENT };
    return { kind: NOT_SENT, cause: describeError(error) };
  }
};

const isGroupGone = (processId, probeGroup) => {
  try {
    return probeGroup(processId) === false;
  } catch (error) {
    if (error.code === NO_PROCESS) return true;
    if (error.code === NO_PERMISSION) return false;
    throw error;
  }
};

const pollUntil = async (isConditionMet, { milliseconds, dependencies }) => {
  const deadline = dependencies.readMonotonicTime() + milliseconds;
  while (!isConditionMet()) {
    const remaining = deadline - dependencies.readMonotonicTime();
    if (remaining <= NO_TIME_LEFT) return false;
    await dependencies.wait(Math.min(remaining, dependencies.groupPollMilliseconds));
  }
  return true;
};

const observeChild = (child) => {
  const terminal = Promise.withResolvers();
  const closed = Promise.withResolvers();
  const lifecycle = { outcome: undefined, terminal: terminal.promise, closed: closed.promise };
  child.once(EXIT_EVENT, (status, signal) => {
    lifecycle.outcome = { status, signal };
    terminal.resolve();
  });
  child.once(ERROR_EVENT, (error) => {
    lifecycle.outcome = { error };
    terminal.resolve();
  });
  child.once(CLOSE_EVENT, () => closed.resolve());
  return lifecycle;
};

const observeInterruption = (dependencies, hangGuardSeconds) => {
  const interrupted = Promise.withResolvers();
  const interruption = { reason: undefined, notification: interrupted.promise };
  const interrupt = (reason) => {
    if (interruption.reason !== undefined) return;
    interruption.reason = reason;
    interrupted.resolve();
  };
  const signals = isWindowsHost ? [] : FORWARDED_SIGNALS;
  const listeners = signals.map((signal) => [signal, () => interrupt({ kind: SIGNAL, signal })]);
  for (const [signal, interruptOnSignal] of listeners) dependencies.addSignalListener(signal, interruptOnSignal);
  const guard = { timer: dependencies.setGuardTimeout(() => interrupt({ kind: GUARD }), hangGuardSeconds * MILLISECONDS_PER_SECOND) };
  return {
    interruption,
    disarm: () => {
      if (guard.timer === undefined) return;
      dependencies.clearGuardTimeout(guard.timer);
      guard.timer = undefined;
    },
    release: () => {
      for (const [signal, interruptOnSignal] of listeners) dependencies.removeSignalListener(signal, interruptOnSignal);
    },
  };
};

const endGroup = async ({ processId, lifecycle, dependencies, isGroupEnded }) => {
  const sent = sendGroupSignal(processId, { signal: KILL_SIGNAL, kill: dependencies.kill });
  if (sent.kind === NOT_SENT) return { kind: NOT_ENDED, message: `${GROUP_NOT_ENDED}: ${sent.cause}` };
  try {
    const ended = await pollUntil(() => lifecycle.outcome !== undefined && isGroupEnded(), { milliseconds: dependencies.completionBoundMilliseconds, dependencies });
    if (ended) return { kind: ENDED };
    return { kind: NOT_ENDED, message: GROUP_NOT_ENDED };
  } catch (error) {
    return { kind: NOT_ENDED, message: `${GROUP_NOT_ENDED}: ${describeError(error)}` };
  }
};

const forwardInterruption = (reason, { processId, dependencies }) => {
  if (reason.kind === GUARD) return GUARD_EXPIRED;
  const forwarded = sendGroupSignal(processId, { signal: reason.signal, kill: dependencies.kill });
  const detail = forwarded.kind === NOT_SENT ? `: forwarding failed (${forwarded.cause})` : EMPTY_TEXT;
  return `received ${reason.signal}${detail}`;
};

const waitForSettle = async ({ dependencies, isGroupEnded }, interruption) => {
  try {
    const settled = await pollUntil(() => interruption.reason !== undefined || isGroupEnded(), { milliseconds: dependencies.settleWaitMilliseconds, dependencies });
    return settled ? { kind: SETTLED } : { kind: LEFT };
  } catch (error) {
    return { kind: UNCHECKED, cause: describeError(error) };
  }
};

// An interruption, on entry or during the wait, wins over what the wait answered.
const settleGroup = async (state, interruption) => {
  if (interruption.reason) return { kind: INTERRUPTED, reason: interruption.reason };
  const settlement = await waitForSettle(state, interruption);
  if (interruption.reason) return { kind: INTERRUPTED, reason: interruption.reason };
  return settlement;
};

const composeSettleMessage = (settlement, { processId, dependencies }) => {
  if (settlement.kind === INTERRUPTED) return forwardInterruption(settlement.reason, { processId, dependencies });
  if (settlement.kind === LEFT) return PROCESSES_LEFT;
  return `${GROUP_NOT_CHECKED}: ${settlement.cause}`;
};

const cleanUpGroup = async (state, interruption) => {
  const { processId, lifecycle, dependencies, diagnostic } = state;
  const settlement = await settleGroup(state, interruption);
  if (settlement.kind === SETTLED) return { kind: ENDED, code: answerChild(lifecycle.outcome, diagnostic) };
  const message = composeSettleMessage(settlement, { processId, dependencies });
  const cleanup = await endGroup(state);
  diagnostic.write(message);
  if (cleanup.kind === NOT_ENDED) diagnostic.write(cleanup.message);
  return { kind: cleanup.kind, code: FAILURE };
};

const runGuarded = async (launch, { dependencies, bounds, diagnostic }) => {
  const child = dependencies.start(launch);
  const lifecycle = observeChild(child);
  const control = observeInterruption(dependencies, bounds.hangGuardSeconds);
  try {
    await Promise.race([lifecycle.terminal, control.interruption.notification]);
    control.disarm();
    if (lifecycle.outcome?.error) return { kind: NOT_SPAWNED, code: answerChild(lifecycle.outcome, diagnostic) };
    const processId = launch.options.detached ? -child.pid : child.pid;
    const isGroupEnded = () => !launch.options.detached || isGroupGone(processId, dependencies.probeGroup);
    const cleanup = await cleanUpGroup({ processId, lifecycle, dependencies, diagnostic, isGroupEnded }, control.interruption);
    if (cleanup.kind === ENDED) await lifecycle.closed;
    else child.unref?.();
    return { kind: cleanup.kind === ENDED ? SPAWNED : GROUP_LEFT, code: cleanup.code };
  } finally {
    control.disarm();
    control.release();
  }
};

const runPlain = (launch, { dependencies, diagnostic }) => {
  const outcome = dependencies.spawn(launch);
  return { kind: outcome.error ? NOT_SPAWNED : SPAWNED, code: answerChild(outcome, diagnostic) };
};

const runBounded = async (argumentsList, { dependencies, bounds, diagnostic, flags }) => {
  const admission = prepareAdmission(argumentsList, { dependencies, bounds });
  if (admission.kind === INVALID || admission.kind === REFUSED) {
    diagnostic.write(admission.message);
    return { kind: NOT_SPAWNED, code: admission.kind === INVALID ? REFUSAL : FAILURE };
  }
  if (admission.kind === LOWERED) diagnostic.write(admission.message);
  const environment = { ...dependencies.environment, NODE_OPTIONS: [dependencies.environment.NODE_OPTIONS, HEAP_PREFIX + bounds.heapMiB].filter(Boolean).join(SPACE) };
  const launch = buildLaunch([...flags, ...admission.argumentsList], { ...dependencies, environment, detached: !isWindowsHost });
  return runGuarded(launch, { dependencies, bounds, diagnostic });
};

const checkTarget = (target, { dependencies, diagnostic }) => {
  const file = join(commandDirectory, target);
  if (dependencies.isFile(file)) return file;
  diagnostic.write(`${DEPLOYED_FOLDER}/${target} is not a file of this deployment`);
  return undefined;
};

const runUnitTests = async (argumentsList, { dependencies, diagnostic, reportPath }) => {
  const file = checkTarget(UNIT_TESTS_REPORTER, { dependencies, diagnostic });
  if (file === undefined) return { kind: NOT_SPAWNED, code: FAILURE };
  const boundsPath = join(dependencies.directory, TEST_BOUNDS);
  const bounds = loadBounds(boundsPath, dependencies);
  if (bounds.kind === INVALID) {
    diagnostic.write(`${TEST_BOUNDS}: ${[bounds.field, bounds.cause].filter(Boolean).join(SPACE)}`);
    return { kind: NOT_SPAWNED, code: REFUSAL };
  }
  const flags = buildRunnerFlags(file, { environment: dependencies.environment, reportPath });
  if (bounds.kind === ABSENT) return runPlain(buildLaunch([...flags, ...argumentsList], dependencies), { dependencies, diagnostic });
  return runBounded(argumentsList, { dependencies, bounds, diagnostic, flags });
};

const clearReport = (reportPath, { dependencies, diagnostic }) => {
  try {
    if (reportPath) dependencies.removeReport(reportPath);
    return true;
  } catch (error) {
    if (error.code === NO_FILE) return true;
    diagnostic.write(`cannot remove ${reportPath}: ${describeError(error)}`);
    return false;
  }
};

const finishReport = (reportPath, { dependencies, diagnostic, outcome }) => {
  try {
    if (reportPath && outcome.kind === SPAWNED && diagnostic.lines.length) dependencies.appendReport(reportPath, diagnostic.lines.join(EMPTY_TEXT));
    return outcome.code;
  } catch (error) {
    diagnostic.write(`cannot append ${reportPath}: ${describeError(error)}`);
    return FAILURE;
  }
};

const executeUnitTests = async (argumentsList, { dependencies, diagnostic }) => {
  const reportPath = dependencies.environment.AW_GIT_DIR ? resolve(dependencies.directory, dependencies.environment.AW_GIT_DIR, REPORT_FILE) : undefined;
  if (!clearReport(reportPath, { dependencies, diagnostic })) return FAILURE;
  const outcome = await runUnitTests(argumentsList, { dependencies, diagnostic, reportPath });
  return finishReport(reportPath, { dependencies, diagnostic, outcome });
};

const executeCheck = (argumentsList, { name, dependencies, diagnostic }) => {
  const file = checkTarget(KIT_COMMANDS[name], { dependencies, diagnostic });
  if (file === undefined) return FAILURE;
  return answerChild(dependencies.spawn(buildLaunch([file, ...argumentsList], dependencies)), diagnostic);
};

const resolveDependencies = (overrides) => {
  const {
    environment = process.env, workingDirectory = process.cwd, spawn: spawnChild = spawnLaunch, start = startLaunch,
    isFile = isRegularFile, lstatBounds = lstatSync, readBounds = readText, removeReport = removeFile, appendReport = appendFileSync,
    readAvailableMemory = process.availableMemory, availableParallelism: readParallelism = availableParallelism, glob = globSync,
    readTestFile = readText, kill = process.kill, probeGroup = (processId) => process.kill(processId, PROBE_SIGNAL),
    setGuardTimeout = setTimeout, clearGuardTimeout = clearTimeout, settleWaitMilliseconds = SETTLE_WAIT_MILLISECONDS,
    groupPollMilliseconds = GROUP_POLL_MILLISECONDS, completionBoundMilliseconds = COMPLETION_BOUND_MILLISECONDS,
    wait: waitForPoll = wait, readMonotonicTime = () => performance.now(),
    addSignalListener = (signal, listener) => process.on(signal, listener), removeSignalListener = (signal, listener) => process.off(signal, listener),
  } = overrides;
  return {
    environment, directory: workingDirectory(), spawn: spawnChild, start, isFile, lstatBounds, readBounds, removeReport, appendReport,
    readAvailableMemory, availableParallelism: readParallelism, glob, readTestFile, kill, probeGroup, setGuardTimeout, clearGuardTimeout,
    settleWaitMilliseconds, groupPollMilliseconds, completionBoundMilliseconds, wait: waitForPoll, readMonotonicTime, addSignalListener, removeSignalListener,
  };
};

export const runCommand = async (commandArguments = process.argv.slice(ARGUMENT_OFFSET), overrides = {}) => {
  const [name, ...argumentsList] = commandArguments;
  const { stderr = process.stderr, stdout = process.stdout } = overrides;
  if (name === undefined) {
    stderr.write(usage);
    return REFUSAL;
  }
  if (HELP_FLAGS.includes(name)) {
    stdout.write(usage);
    return SUCCESS;
  }
  if (name !== UNIT_TESTS_NAME && !Object.hasOwn(KIT_COMMANDS, name)) {
    stderr.write(`${DIAGNOSTIC_PREFIX} unknown name ${JSON.stringify(name)} — the known names are ${nameListText}${LINE_BREAK}`);
    return REFUSAL;
  }
  const diagnostic = createDiagnostic(name, stderr);
  try {
    const dependencies = resolveDependencies(overrides);
    if (name === UNIT_TESTS_NAME) return await executeUnitTests(argumentsList, { dependencies, diagnostic });
    return executeCheck(argumentsList, { name, dependencies, diagnostic });
  } catch (error) {
    diagnostic.write(describeError(error));
    return FAILURE;
  }
};

const isDirectRun = () => {
  const invoked = process.argv[ENTRY_ARGUMENT_INDEX];
  if (!invoked) return false;
  try {
    return realpathSync(invoked) === realpathSync(commandFile);
  } catch {
    return false;
  }
};

if (isDirectRun()) process.exitCode = await runCommand();
