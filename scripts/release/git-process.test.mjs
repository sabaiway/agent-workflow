import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { EventEmitter, once } from 'node:events';
import { describe, it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../testing/process-text/index.mjs';
import {
  FORCE_SIGNAL,
  GIT_COMMAND,
  KILL_ESCALATION_MS as KILL_ESCALATION_MILLISECONDS,
  NON_INTERACTIVE_ENV as NON_INTERACTIVE_ENVIRONMENT,
  PROCESS_DEADLINE_MS as PROCESS_DEADLINE_MILLISECONDS,
  TERMINATE_SIGNAL,
  runGitProcess,
  runProcess,
} from './git-process.mjs';

const STUB_PROCESS_IDENTIFIER = 4242;
const EXPECTED_DEFAULT_DEADLINE = 30_000;
const EXPECTED_DEFAULT_ESCALATION = 2_000;
const OVERRIDE_DEADLINE = 500;
const STUB_DEADLINE = 10;
const STUB_ESCALATION = 5;
const REAL_DEADLINE = 400;
const REAL_ESCALATION = 250;
const NO_DEADLINE = 0;
const DEADLINE_TIMER_POSITION = 0;
const ESCALATION_TIMER_POSITION = 1;
const NOT_ANCESTOR_EXIT = 1;
const LATE_SPAWN_ERROR_NUMBER = -13;
const INPUT_OUTPUT_ERROR_NUMBER = -5;
const CLOSE_EVENT = 'close';
const DATA_EVENT = 'data';
const ERROR_EVENT = 'error';
const EXIT_EVENT = 'exit';
const MISSING_EXECUTABLE_CODE = 'ENOENT';
const INPUT_OUTPUT_CODE = 'EIO';
const GROUP_PERMISSION_CODE = 'EPERM';
const PROCESS_GONE_CODE = 'ESRCH';
const MISSING_EXECUTABLE_MESSAGE = 'spawn git ENOENT';
const INPUT_OUTPUT_MESSAGE = 'spawn EIO';
const GROUP_PERMISSION_MESSAGE = 'kill EPERM';
const PROCESS_GONE_MESSAGE = 'kill ESRCH';
const SYSTEM_SPAWN = 'spawn';
const STATUS_ARGUMENTS = Object.freeze(['status']);
const REMOTE_FETCH_ARGUMENTS = Object.freeze(['fetch', 'origin', 'main']);
const VERSION_ARGUMENTS = Object.freeze(['--version']);
const VERSION_PREFIX = /^git version /u;
const ANCESTRY_OUTPUT = 'partial out';
const ANCESTRY_ERROR_OUTPUT = 'fatal: not a valid commit name\n';
const PARTIAL_FETCH_OUTPUT = 'remote: counting';
const PARENT_OUTPUT_LINE = `parent done${LINE_FEED}`;
const PIPED_STREAMS = Object.freeze(['ignore', 'pipe', 'pipe']);
const INHERITED_OUTPUT = Object.freeze(['ignore', 'inherit', 'inherit']);
const CALLER_ENVIRONMENT = Object.freeze({ PATH: '/usr/bin', LANG: 'en_US.UTF-8', HOME: '/home/someone' });
const EXTRA_CONFIGURATION = Object.freeze({ GIT_CONFIG_COUNT: '0' });
const NON_INTERACTIVE_CASES = Object.freeze([
  Object.freeze({ variable: 'GIT_TERMINAL_PROMPT', expected: '0', override: '1' }),
  Object.freeze({ variable: 'GIT_ASKPASS', expected: EMPTY_TEXT, override: '/askpass' }),
  Object.freeze({ variable: 'SSH_ASKPASS', expected: EMPTY_TEXT, override: '/askpass' }),
  Object.freeze({ variable: 'GIT_SSH_COMMAND', expected: 'ssh -o BatchMode=yes', override: 'ssh' }),
]);
const DEADLINE_CASES = Object.freeze([
  Object.freeze({ title: 'arms the default deadline when no override is given', options: Object.freeze({}), expected: EXPECTED_DEFAULT_DEADLINE }),
  Object.freeze({ title: 'arms only the caller deadline when one is given', options: Object.freeze({ deadlineMs: OVERRIDE_DEADLINE }), expected: OVERRIDE_DEADLINE }),
]);
const DEADLINE_EVENT = 'deadline';
const ESCALATION_EVENT = 'escalation';
const MISSING_DEADLINE_TIMER = 'The deadline timer was never armed';
const MISSING_ESCALATION_TIMER = 'The escalation timer was never armed';
const EARLY_CLOSE = 'The run closed before descendant readiness and parent exit';
const REAL_GROUP_DELIVERY = 'Both signals must be delivered to the leader group before close';
const REAL_ESCALATION_TITLE = 'kills the pipe-holding descendant after its parent exits successfully';
const READINESS_LINE = /^[1-9][0-9]*\n/mu;
const DECIMAL_RADIX = 10;
const EVALUATE_SCRIPT = '-e';
const CHILD_PROCESS_MODULE = 'node:child_process';
const LIVENESS_PROBE_SIGNAL = 0;
const WATCH_TEST_PROCESS_INTERVAL = 250;

const makeChild = (overrides = {}) => Object.assign(new EventEmitter(), {
  pid: STUB_PROCESS_IDENTIFIER,
  stdout: new EventEmitter(),
  stderr: new EventEmitter(),
  kill: () => true,
}, overrides);

const recordTimers = () => {
  const armedTimers = [];
  const clearedTimers = [];
  return {
    armedTimers,
    clearedTimers,
    setTimer: (fire, delay) => {
      const timer = { fire, delay };
      armedTimers.push(timer);
      return timer;
    },
    clearTimer: (timer) => clearedTimers.push(timer),
  };
};

const recordKills = (deliver) => {
  const killCalls = [];
  const kill = (target, signal) => {
    const call = { target, signal, delivered: false };
    killCalls.push(call);
    deliver?.(target, signal);
    call.delivered = true;
  };
  return { killCalls, kill };
};

const fireTimer = (timer, missingMessage) => {
  assert.ok(timer, missingMessage);
  timer.fire();
};

const startStub = (options = {}, child = makeChild()) => {
  const { setTimer, clearTimer, armedTimers, clearedTimers } = recordTimers();
  const running = runProcess(GIT_COMMAND, STATUS_ARGUMENTS, { spawnImpl: () => child, setTimer, clearTimer, ...options });
  return { child, running, armedTimers, clearedTimers };
};

const closeChild = (child, { status = SUCCESS_EXIT, signal = null } = {}) => child.emit(CLOSE_EVENT, status, signal);
const emitOutput = (stream, output) => stream.emit(DATA_EVENT, Buffer.from(output));
const describeDelivery = (target, signal) => ({ target, signal, delivered: true });
const describeStubDelivery = (signal) => describeDelivery(-STUB_PROCESS_IDENTIFIER, signal);

describe('git-process deadline intervals', () => {
  it('pins both public deadline intervals', () => {
    assert.equal(PROCESS_DEADLINE_MILLISECONDS, EXPECTED_DEFAULT_DEADLINE);
    assert.equal(KILL_ESCALATION_MILLISECONDS, EXPECTED_DEFAULT_ESCALATION);
  });

  for (const { title, options, expected } of DEADLINE_CASES) {
    it(title, async () => {
      const { child, running, armedTimers } = startStub(options);
      closeChild(child);
      await running;
      assert.deepEqual(armedTimers.map(({ delay }) => delay), [expected]);
    });
  }
});

const captureGitSpawn = async (extraEnvironment = {}) => {
  const child = makeChild();
  const spawnCalls = [];
  const recordSpawn = (...parameters) => {
    spawnCalls.push(parameters);
    return child;
  };
  const running = runGitProcess(REMOTE_FETCH_ARGUMENTS, {
    env: { ...CALLER_ENVIRONMENT }, extraEnv: extraEnvironment, spawnImpl: recordSpawn, deadlineMs: NO_DEADLINE,
  });
  closeChild(child);
  await running;
  const [[command, , options]] = spawnCalls;
  return { command, options };
};

describe('git-process non-interactive environment', () => {
  it('pins all four non-interactive settings after caller overrides', async () => {
    const overrides = Object.fromEntries(NON_INTERACTIVE_CASES.map(({ variable, override }) => [variable, override]));
    const expectedSettings = Object.fromEntries(NON_INTERACTIVE_CASES.map(({ variable, expected }) => [variable, expected]));
    const { options: { env: defaultEnvironment } } = await captureGitSpawn();
    const { options: { env: overriddenEnvironment } } = await captureGitSpawn(overrides);
    assert.deepEqual(NON_INTERACTIVE_ENVIRONMENT, expectedSettings);
    for (const { variable, expected } of NON_INTERACTIVE_CASES) {
      assert.equal(defaultEnvironment[variable], expected);
      assert.equal(overriddenEnvironment[variable], expected);
    }
  });

  it('preserves unrelated caller and extra environment entries', async () => {
    const { options: { env: receivedEnvironment } } = await captureGitSpawn({ ...EXTRA_CONFIGURATION });
    const expectedEnvironment = { ...CALLER_ENVIRONMENT, ...EXTRA_CONFIGURATION };
    const receivedEntries = Object.keys(expectedEnvironment).map((variable) => [variable, receivedEnvironment[variable]]);
    assert.deepEqual(Object.fromEntries(receivedEntries), expectedEnvironment);
  });

  it('spawns git in its own group with stdin ignored', async () => {
    const { command, options } = await captureGitSpawn();
    assert.deepEqual(options.stdio, PIPED_STREAMS);
    assert.equal(options.detached, true);
    assert.equal(command, GIT_COMMAND);
  });
});

const makeMissingExecutableError = () => Object.assign(new Error(MISSING_EXECUTABLE_MESSAGE), { code: MISSING_EXECUTABLE_CODE });
const makeInputOutputError = () => Object.assign(new Error(INPUT_OUTPUT_MESSAGE), {
  code: INPUT_OUTPUT_CODE, errno: INPUT_OUTPUT_ERROR_NUMBER, syscall: SYSTEM_SPAWN,
});

const startWithSpawnError = (failure) => {
  const stub = startStub({}, makeChild({ pid: undefined }));
  stub.child.emit(ERROR_EVENT, failure);
  return stub;
};

const startWithLateClose = (failure) => {
  const stub = startWithSpawnError(failure);
  closeChild(stub.child, { status: LATE_SPAWN_ERROR_NUMBER });
  return stub;
};

const startWithThrownError = (failure) => startStub({ spawnImpl: () => { throw failure; } });

const spawnFailureCases = Object.freeze([
  Object.freeze({ title: 'settles a missing executable on its error alone', makeFailure: makeMissingExecutableError, start: startWithSpawnError }),
  Object.freeze({ title: 'returns a synchronous spawn throw as a process outcome', makeFailure: makeInputOutputError, start: startWithThrownError }),
  Object.freeze({ title: 'preserves a spawn failure when close later carries an errno', makeFailure: makeMissingExecutableError, start: startWithLateClose }),
]);

describe('git-process lossless outcomes', () => {
  it('returns a nonzero exit with both streams intact', async () => {
    const { child, running } = startStub();
    emitOutput(child.stdout, ANCESTRY_OUTPUT);
    emitOutput(child.stderr, ANCESTRY_ERROR_OUTPUT);
    closeChild(child, { status: NOT_ANCESTOR_EXIT });
    assert.deepEqual(await running, {
      status: NOT_ANCESTOR_EXIT, stdout: ANCESTRY_OUTPUT, stderr: ANCESTRY_ERROR_OUTPUT,
      error: null, signal: null, killedByDeadline: false,
    });
  });

  for (const { title, makeFailure, start } of spawnFailureCases) {
    it(title, async () => {
      const spawnFailure = makeFailure();
      const { running, armedTimers } = start(spawnFailure);
      const { error: reportedFailure, ...processOutcome } = await running;
      assert.equal(reportedFailure, spawnFailure);
      assert.deepEqual(processOutcome, {
        status: null, stdout: EMPTY_TEXT, stderr: EMPTY_TEXT, signal: null, killedByDeadline: false,
      });
      assert.deepEqual(armedTimers, []);
    });
  }
});

const startTimedStub = (deliver) => {
  const { killCalls, kill } = recordKills(deliver);
  const options = { deadlineMs: STUB_DEADLINE, escalationMs: STUB_ESCALATION, kill };
  return { ...startStub(options), killCalls };
};

const TERMINATED_CASES = Object.freeze([
  Object.freeze({ title: 'reports forced termination and keeps partial output', status: null, signal: FORCE_SIGNAL, output: PARTIAL_FETCH_OUTPUT }),
  Object.freeze({ title: 'reports deadline termination even when close carries exit zero', status: SUCCESS_EXIT, signal: TERMINATE_SIGNAL, output: PARENT_OUTPUT_LINE }),
]);

describe('git-process deadline termination', () => {
  for (const { title, status, signal, output } of TERMINATED_CASES) {
    it(title, async () => {
      const { child, running, armedTimers, killCalls } = startTimedStub();
      emitOutput(child.stdout, output);
      fireTimer(armedTimers[DEADLINE_TIMER_POSITION], MISSING_DEADLINE_TIMER);
      assert.deepEqual(killCalls, [describeStubDelivery(TERMINATE_SIGNAL)]);
      if (signal === FORCE_SIGNAL) {
        const escalation = armedTimers[ESCALATION_TIMER_POSITION];
        fireTimer(escalation, MISSING_ESCALATION_TIMER);
        assert.equal(escalation.delay, STUB_ESCALATION);
        assert.deepEqual(killCalls, [describeStubDelivery(TERMINATE_SIGNAL), describeStubDelivery(FORCE_SIGNAL)]);
      }
      closeChild(child, { status, signal: status === null ? signal : null });
      const processOutcome = await running;
      assert.equal(processOutcome.status, null);
      assert.equal(processOutcome.signal, signal);
      assert.equal(processOutcome.stdout, output);
      assert.equal(processOutcome.error, null);
    });
  }
});

const refuseGroupKill = () => { throw Object.assign(new Error(GROUP_PERMISSION_MESSAGE), { code: GROUP_PERMISSION_CODE }); };
const refuseChildKill = () => { throw Object.assign(new Error(PROCESS_GONE_MESSAGE), { code: PROCESS_GONE_CODE }); };
const fallbackCases = Object.freeze([
  Object.freeze({ title: 'signals the child when the group refuses both signals', deliver: () => true, status: null, signal: FORCE_SIGNAL }),
  Object.freeze({ title: 'reports the original exit when the child kill throws', deliver: refuseChildKill, status: SUCCESS_EXIT, signal: null }),
  Object.freeze({ title: 'reports the original exit when the child kill returns false', deliver: () => false, status: SUCCESS_EXIT, signal: null }),
]);

describe('git-process group kill fallback', () => {
  for (const { title, deliver, status, signal } of fallbackCases) {
    it(title, async () => {
      const { child, running, armedTimers } = startTimedStub(refuseGroupKill);
      const childSignals = [];
      child.kill = (childSignal) => {
        childSignals.push(childSignal);
        return deliver();
      };
      fireTimer(armedTimers[DEADLINE_TIMER_POSITION], MISSING_DEADLINE_TIMER);
      assert.deepEqual(childSignals, [TERMINATE_SIGNAL]);
      if (signal === FORCE_SIGNAL) {
        fireTimer(armedTimers[ESCALATION_TIMER_POSITION], MISSING_ESCALATION_TIMER);
        assert.deepEqual(childSignals, [TERMINATE_SIGNAL, FORCE_SIGNAL]);
      }
      closeChild(child, { status, signal });
      const processOutcome = await running;
      assert.equal(processOutcome.status, status);
      assert.equal(processOutcome.signal, signal);
      assert.equal(processOutcome.error, null);
    });
  }
});

const DISARM_CASES = Object.freeze([
  Object.freeze({ title: 'clears the deadline on normal close', status: SUCCESS_EXIT, signal: null }),
  Object.freeze({ title: 'clears the deadline and pending escalation on close during grace', status: null, signal: TERMINATE_SIGNAL }),
]);

describe('git-process timer disarm', () => {
  for (const { title, status, signal } of DISARM_CASES) {
    it(title, async () => {
      const { child, running, armedTimers, clearedTimers, killCalls } = startTimedStub();
      const deadline = armedTimers[DEADLINE_TIMER_POSITION];
      assert.ok(deadline, MISSING_DEADLINE_TIMER);
      if (signal === TERMINATE_SIGNAL) deadline.fire();
      closeChild(child, { status, signal });
      await running;
      const escalation = armedTimers[ESCALATION_TIMER_POSITION];
      assert.deepEqual(clearedTimers, signal === TERMINATE_SIGNAL ? [deadline, escalation] : [deadline]);
      assert.deepEqual(killCalls, signal === TERMINATE_SIGNAL ? [describeStubDelivery(TERMINATE_SIGNAL)] : []);
    });
  }
});

const killIfPresent = (target) => {
  try {
    process.kill(target, FORCE_SIGNAL);
    return true;
  } catch (failure) {
    if (failure.code !== PROCESS_GONE_CODE) throw failure;
    return false;
  }
};

const descend = ({ testProcessIdentifier, terminateSignal, goneCode, probeSignal, interval, lineFeed }) => {
  process.on(terminateSignal, () => undefined);
  setInterval(() => {
    try {
      process.kill(testProcessIdentifier, probeSignal);
    } catch (failure) {
      if (failure.code !== goneCode) throw failure;
      process.exit();
    }
  }, interval);
  process.stdout.write(String(process.pid) + lineFeed);
};

const makeParentScript = () => {
  const descendantOptions = {
    testProcessIdentifier: process.pid, terminateSignal: TERMINATE_SIGNAL, goneCode: PROCESS_GONE_CODE,
    probeSignal: LIVENESS_PROBE_SIGNAL, interval: WATCH_TEST_PROCESS_INTERVAL, lineFeed: LINE_FEED,
  };
  const descendantScript = `(${descend})(${JSON.stringify(descendantOptions)})`;
  return `process.getBuiltinModule(${JSON.stringify(CHILD_PROCESS_MODULE)}).spawn(process.execPath,
    ${JSON.stringify([EVALUATE_SCRIPT, descendantScript])}, { stdio: ${JSON.stringify(INHERITED_OUTPUT)} });
    process.stdout.write(${JSON.stringify(PARENT_OUTPUT_LINE)}, () => process.exit(${SUCCESS_EXIT}));`;
};

const readReadiness = (leader, descendantIdentifiers) => new Promise((resolve, reject) => {
  const chunks = [];
  const readChunk = (chunk) => {
    chunks.push(chunk);
    const [readyLine] = Buffer.concat(chunks).toString(TEXT_ENCODING).match(READINESS_LINE) ?? [];
    if (readyLine === undefined) return;
    leader.stdout.off(DATA_EVENT, readChunk);
    descendantIdentifiers.push(Number.parseInt(readyLine, DECIMAL_RADIX));
    resolve(readyLine);
  };
  leader.once(ERROR_EVENT, reject);
  leader.stdout.on(DATA_EVENT, readChunk);
});

const rejectEarlyClose = (processOutcome) => {
  assert.ifError(processOutcome.error);
  assert.fail(EARLY_CLOSE);
};

describe('git-process real subprocesses', () => {
  it(REAL_ESCALATION_TITLE, async (context) => {
    const children = [];
    const descendantIdentifiers = [];
    const events = [];
    const launchLeader = (...parameters) => {
      const child = spawn(...parameters);
      children.push(child);
      return child;
    };
    const killProcess = context.mock.method(process, process.kill.name);
    const isGroupKilled = (group) => killProcess.mock.calls.some(({ arguments: [target, signal], error: deliveryError }) =>
      target === group && signal === FORCE_SIGNAL && deliveryError === undefined);
    context.after(() => {
      const [leader] = children;
      if (leader?.pid === undefined) return;
      const group = -leader.pid;
      if (events.some(([eventName]) => eventName === CLOSE_EVENT) || isGroupKilled(group)) return;
      if (!killIfPresent(group)) descendantIdentifiers.forEach(killIfPresent);
    });
    const { setTimer, clearTimer, armedTimers } = recordTimers();
    const running = runProcess(process.execPath, [EVALUATE_SCRIPT, makeParentScript()], {
      spawnImpl: launchLeader, setTimer, clearTimer, deadlineMs: REAL_DEADLINE, escalationMs: REAL_ESCALATION,
    });
    const [leader] = children;
    assert.ok(leader);
    leader.once(CLOSE_EVENT, (...closeArguments) => events.push([CLOSE_EVENT, ...closeArguments]));
    const [[parentStatus], readyLine] = await Promise.race([
      Promise.all([once(leader, EXIT_EVENT), readReadiness(leader, descendantIdentifiers)]),
      running.then(rejectEarlyClose),
    ]);
    assert.equal(parentStatus, SUCCESS_EXIT);
    const group = -leader.pid;
    events.push([DEADLINE_EVENT]);
    fireTimer(armedTimers[DEADLINE_TIMER_POSITION], MISSING_DEADLINE_TIMER);
    events.push([ESCALATION_EVENT]);
    fireTimer(armedTimers[ESCALATION_TIMER_POSITION], MISSING_ESCALATION_TIMER);
    const killCalls = killProcess.mock.calls.map(({ arguments: [target, signal], error: deliveryError }) => ({
      ...describeDelivery(target, signal), delivered: deliveryError === undefined,
    }));
    assert.deepEqual(killCalls, [
      describeDelivery(group, TERMINATE_SIGNAL), describeDelivery(group, FORCE_SIGNAL),
    ], REAL_GROUP_DELIVERY);

    const processOutcome = await running;
    assert.deepEqual(events, [[DEADLINE_EVENT], [ESCALATION_EVENT], [CLOSE_EVENT, SUCCESS_EXIT, null]]);
    assert.equal(processOutcome.signal, FORCE_SIGNAL);
    assert.equal(processOutcome.status, null);
    assert.equal(processOutcome.killedByDeadline, true);
    assert.ok(processOutcome.stdout.includes(PARENT_OUTPUT_LINE));
    assert.ok(processOutcome.stdout.includes(readyLine));
  });

  it('returns the unclassified output of real git', async () => {
    const processOutcome = await runGitProcess(VERSION_ARGUMENTS, { deadlineMs: NO_DEADLINE });
    assert.equal(processOutcome.status, SUCCESS_EXIT);
    assert.equal(processOutcome.signal, null);
    assert.equal(processOutcome.error, null);
    assert.match(processOutcome.stdout, VERSION_PREFIX);
  });
});
