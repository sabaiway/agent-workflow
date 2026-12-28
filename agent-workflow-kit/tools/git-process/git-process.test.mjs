import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { EventEmitter, once } from 'node:events';
import { describe, it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING, TEXT_TYPE } from '../../../scripts/testing/process-text/index.mjs';
import { makeEnvironment, makeTemporaryDirectory } from '../../../scripts/testing/repository-builders/index.mjs';

const PROCESS_LEAF = './git-process.mjs';
const GIT_RUNNER = 'runGitProcess';
const GH_RUNNER = 'runGhProcess';
const GIT_COMMAND = 'git';
const GH_COMMAND = 'gh';
const TERMINATE_SIGNAL = 'SIGTERM';
const FORCE_SIGNAL = 'SIGKILL';
const EXPECTED_DEFAULT_DEADLINE = 30_000;
const EXPECTED_DEFAULT_ESCALATION = 2_000;
const NON_INTERACTIVE_SETTINGS = Object.freeze({
  GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: EMPTY_TEXT, SSH_ASKPASS: EMPTY_TEXT, GIT_SSH_COMMAND: 'ssh -o BatchMode=yes',
});
const CONTRACT_CONSTANTS = Object.freeze({
  PROCESS_DEADLINE_MS: EXPECTED_DEFAULT_DEADLINE, KILL_ESCALATION_MS: EXPECTED_DEFAULT_ESCALATION,
  TERMINATE_SIGNAL, FORCE_SIGNAL, NON_INTERACTIVE_ENV: NON_INTERACTIVE_SETTINGS, GIT_COMMAND,
});
const STUB_PROCESS_IDENTIFIER = 4242;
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
const VERSION_ARGUMENTS = Object.freeze(['--version']);
const VERSION_PREFIX = /^git version /u;
const ENVIRONMENT_FIELD = /\benv\b/u;
const ANCESTRY_OUTPUT = 'partial out';
const ANCESTRY_ERROR_OUTPUT = 'fatal: not a valid commit name\n';
const PARTIAL_FETCH_OUTPUT = 'remote: counting';
const PARENT_OUTPUT_LINE = `parent done${LINE_FEED}`;
const PIPED_STREAMS = Object.freeze(['ignore', 'pipe', 'pipe']);
const INHERITED_OUTPUT = Object.freeze(['ignore', 'inherit', 'inherit']);
const WORKING_DIRECTORY = '/work/project';
const CALLER_ENVIRONMENT = Object.freeze({ PATH: '/usr/bin', LANG: 'en_US.UTF-8', HOME: '/home/someone' });
const EXTRA_CONFIGURATION = Object.freeze({ GIT_CONFIG_COUNT: '0' });
const CALLER_OVERRIDES = Object.freeze({
  GIT_TERMINAL_PROMPT: '1', GIT_ASKPASS: '/askpass', SSH_ASKPASS: '/askpass', GIT_SSH_COMMAND: 'ssh',
});
const GH_PROMPT_VARIABLE = 'GH_PROMPT_DISABLED';
const CALLER_PROMPT_TEXT = 'chosen by the caller';
const RUNNER_CASES = Object.freeze([
  Object.freeze({ runnerName: GIT_RUNNER, command: GIT_COMMAND }),
  Object.freeze({ runnerName: GH_RUNNER, command: GH_COMMAND }),
]);
const ENVIRONMENT_CASES = Object.freeze([
  Object.freeze({ title: 'adds the four settings and nothing of its own to what the caller hands', env: CALLER_ENVIRONMENT, extraEnv: EXTRA_CONFIGURATION }),
  Object.freeze({ title: 'pins the four settings over the env of the caller',
    env: Object.freeze({ ...CALLER_ENVIRONMENT, ...CALLER_OVERRIDES }), extraEnv: EXTRA_CONFIGURATION }),
  Object.freeze({ title: 'pins the four settings over the extraEnv of the caller',
    env: CALLER_ENVIRONMENT, extraEnv: Object.freeze({ ...EXTRA_CONFIGURATION, ...CALLER_OVERRIDES }) }),
]);
const PROMPT_CASES = Object.freeze([
  Object.freeze({ title: 'where the caller hands none', env: CALLER_ENVIRONMENT }),
  Object.freeze({ title: 'over the env of the caller', env: Object.freeze({ ...CALLER_ENVIRONMENT, [GH_PROMPT_VARIABLE]: CALLER_PROMPT_TEXT }) }),
  Object.freeze({ title: 'over an empty one in the extraEnv of the caller',
    env: CALLER_ENVIRONMENT, extraEnv: Object.freeze({ [GH_PROMPT_VARIABLE]: EMPTY_TEXT }) }),
]);
const DEADLINE_CASES = Object.freeze([
  Object.freeze({ title: 'arms the default deadline when no override is given', options: Object.freeze({}), expected: Object.freeze([EXPECTED_DEFAULT_DEADLINE]) }),
  Object.freeze({ title: 'arms only the caller deadline when one is given', options: Object.freeze({ deadlineMs: OVERRIDE_DEADLINE }), expected: Object.freeze([OVERRIDE_DEADLINE]) }),
  Object.freeze({ title: 'arms no deadline when the caller hands zero', options: Object.freeze({ deadlineMs: NO_DEADLINE }), expected: Object.freeze([]) }),
]);
const DEADLINE_EVENT = 'deadline';
const ESCALATION_EVENT = 'escalation';
const MISSING_DEADLINE_TIMER = 'The deadline timer was never armed';
const MISSING_ESCALATION_TIMER = 'The escalation timer was never armed';
const MISSING_TIMERS = Object.freeze([MISSING_DEADLINE_TIMER, MISSING_ESCALATION_TIMER]);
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

const startStub = async (options = {}, child = makeChild()) => {
  const { runProcess } = await import(PROCESS_LEAF);
  const { setTimer, clearTimer, armedTimers, clearedTimers } = recordTimers();
  const running = runProcess({
    command: GIT_COMMAND, args: STATUS_ARGUMENTS, env: CALLER_ENVIRONMENT, startProcess: () => child, setTimer, clearTimer, ...options,
  });
  return { child, running, armedTimers, clearedTimers };
};

const closeChild = (child, { status = SUCCESS_EXIT, signal = null } = {}) => child.emit(CLOSE_EVENT, status, signal);
const emitOutput = (stream, output) => stream.emit(DATA_EVENT, Buffer.from(output));
const describeDelivery = (target, signal) => ({ target, signal, delivered: true });
const describeStubDelivery = (signal) => describeDelivery(-STUB_PROCESS_IDENTIFIER, signal);
const describeOutcome = (fields = {}) => ({
  status: null, stdout: EMPTY_TEXT, stderr: EMPTY_TEXT, error: null, signal: null, killedByDeadline: false, ...fields,
});

describe('git-process deadline intervals', () => {
  it('exports its constants as the contract states them', async () => {
    const leaf = await import(PROCESS_LEAF);
    const exportedConstants = Object.fromEntries(Object.keys(CONTRACT_CONSTANTS).map((name) => [name, leaf[name]]));
    assert.deepEqual(exportedConstants, CONTRACT_CONSTANTS);
  });

  for (const { title, options, expected } of DEADLINE_CASES) {
    it(title, async () => {
      const { child, running, armedTimers } = await startStub(options);
      closeChild(child);
      await running;
      assert.deepEqual(armedTimers.map(({ delay }) => delay), expected);
    });
  }
});

const recordSpawns = () => {
  const spawnCalls = [];
  const startProcess = (...parameters) => {
    const child = makeChild();
    spawnCalls.push(parameters);
    queueMicrotask(() => closeChild(child));
    return child;
  };
  return { spawnCalls, startProcess };
};

const captureSpawn = async (runnerName, options) => {
  const leaf = await import(PROCESS_LEAF);
  const { spawnCalls, startProcess } = recordSpawns();
  await leaf[runnerName](STATUS_ARGUMENTS, { cwd: WORKING_DIRECTORY, deadlineMs: NO_DEADLINE, startProcess, ...options });
  const [[command, commandArguments, { env, cwd, stdio, detached }]] = spawnCalls;
  return { env, launch: { command, commandArguments, cwd, stdio, detached } };
};

const listNames = (environment) => Object.keys(environment).sort();
const omitPromptVariable = (environment) =>
  Object.fromEntries(Object.entries(environment).filter(([name]) => name !== GH_PROMPT_VARIABLE));

describe('git-process non-interactive runners', () => {
  for (const { runnerName, command } of RUNNER_CASES) {
    for (const { title, env, extraEnv } of ENVIRONMENT_CASES) {
      it(`${runnerName} ${title}`, async () => {
        const { env: spawnEnvironment } = await captureSpawn(runnerName, { env, extraEnv });
        const receivedEnvironment = omitPromptVariable(spawnEnvironment);
        const expectedEnvironment = { ...CALLER_ENVIRONMENT, ...EXTRA_CONFIGURATION, ...NON_INTERACTIVE_SETTINGS };
        // The names go first: a leaked process environment must not print its secrets in the diff.
        assert.deepEqual(listNames(receivedEnvironment), listNames(expectedEnvironment));
        assert.deepEqual(receivedEnvironment, expectedEnvironment);
      });
    }

    it(`${runnerName} spawns ${command} with its arguments in its own group with stdin ignored`, async () => {
      const { launch } = await captureSpawn(runnerName, { env: CALLER_ENVIRONMENT });
      assert.deepEqual(launch, {
        command, commandArguments: STATUS_ARGUMENTS, cwd: WORKING_DIRECTORY, stdio: PIPED_STREAMS, detached: true,
      });
    });
  }

  for (const { title, env, extraEnv } of PROMPT_CASES) {
    it(`${GH_RUNNER} sets ${GH_PROMPT_VARIABLE} ${title}`, async () => {
      const { env: { [GH_PROMPT_VARIABLE]: promptText } } = await captureSpawn(GH_RUNNER, { env, extraEnv });
      assert.equal(typeof promptText, TEXT_TYPE);
      assert.notEqual(promptText, EMPTY_TEXT);
      assert.notEqual(promptText, CALLER_PROMPT_TEXT);
    });
  }
});

const missingEnvironmentCases = Object.freeze([
  Object.freeze({ runnerName: 'runProcess', start: ({ runProcess }, options) => runProcess({ command: GIT_COMMAND, args: STATUS_ARGUMENTS, ...options }) }),
  Object.freeze({ runnerName: GIT_RUNNER, start: ({ runGitProcess }, options) => runGitProcess(STATUS_ARGUMENTS, options) }),
  Object.freeze({ runnerName: GH_RUNNER, start: ({ runGhProcess }, options) => runGhProcess(STATUS_ARGUMENTS, options) }),
]);

describe('git-process without an environment', () => {
  for (const { runnerName, start } of missingEnvironmentCases) {
    // spec:ci-suite/S18
    it(`${runnerName} starts no child under the environment of the process or under extraEnv alone`, async () => {
      const leaf = await import(PROCESS_LEAF);
      const { spawnCalls, startProcess } = recordSpawns();
      const { error: refusal, ...processOutcome } = await start(leaf, { startProcess, deadlineMs: NO_DEADLINE, extraEnv: EXTRA_CONFIGURATION });
      assert.deepEqual(spawnCalls.map(([command]) => command), []);
      assert.deepEqual({ ...processOutcome, error: null }, describeOutcome());
      assert.ok(refusal instanceof Error);
      assert.match(refusal.message, ENVIRONMENT_FIELD);
    });
  }
});

const makeMissingExecutableError = () => Object.assign(new Error(MISSING_EXECUTABLE_MESSAGE), { code: MISSING_EXECUTABLE_CODE });
const makeInputOutputError = () => Object.assign(new Error(INPUT_OUTPUT_MESSAGE), {
  code: INPUT_OUTPUT_CODE, errno: INPUT_OUTPUT_ERROR_NUMBER, syscall: SYSTEM_SPAWN,
});

const startWithSpawnError = async (failure) => {
  const stub = await startStub({}, makeChild({ pid: undefined }));
  stub.child.emit(ERROR_EVENT, failure);
  return stub;
};

const startWithLateClose = async (failure) => {
  const stub = await startWithSpawnError(failure);
  closeChild(stub.child, { status: LATE_SPAWN_ERROR_NUMBER });
  return stub;
};

const startWithThrownError = (failure) => startStub({ startProcess: () => { throw failure; } });

const spawnFailureCases = Object.freeze([
  Object.freeze({ title: 'settles a missing executable on its error alone', makeFailure: makeMissingExecutableError, start: startWithSpawnError }),
  Object.freeze({ title: 'returns a synchronous spawn throw as a process outcome', makeFailure: makeInputOutputError, start: startWithThrownError }),
  Object.freeze({ title: 'preserves a spawn failure when close later carries an errno', makeFailure: makeMissingExecutableError, start: startWithLateClose }),
]);

describe('git-process lossless outcomes', () => {
  it('returns a nonzero exit with both streams intact', async () => {
    const { child, running } = await startStub();
    emitOutput(child.stdout, ANCESTRY_OUTPUT);
    emitOutput(child.stderr, ANCESTRY_ERROR_OUTPUT);
    closeChild(child, { status: NOT_ANCESTOR_EXIT });
    assert.deepEqual(await running, describeOutcome({ status: NOT_ANCESTOR_EXIT, stdout: ANCESTRY_OUTPUT, stderr: ANCESTRY_ERROR_OUTPUT }));
  });

  for (const { title, makeFailure, start } of spawnFailureCases) {
    it(title, async () => {
      const spawnFailure = makeFailure();
      const { running, armedTimers } = await start(spawnFailure);
      const processOutcome = await running;
      assert.equal(processOutcome.error, spawnFailure);
      assert.deepEqual(processOutcome, describeOutcome({ error: spawnFailure }));
      assert.deepEqual(armedTimers, []);
    });
  }
});

const startTimedStub = async (deliver) => {
  const { killCalls, kill } = recordKills(deliver);
  const stub = await startStub({ deadlineMs: STUB_DEADLINE, escalationMs: STUB_ESCALATION, kill });
  return { ...stub, killCalls };
};

const fireInTurn = ({ armedTimers, signals, readSignals }) => {
  const sentSignals = [];
  signals.forEach((signal, position) => {
    fireTimer(armedTimers[position], MISSING_TIMERS[position]);
    sentSignals.push(signal);
    assert.deepEqual(readSignals(), sentSignals);
  });
};

const TERMINATED_CASES = Object.freeze([
  Object.freeze({ title: 'reports forced termination and keeps partial output', signals: Object.freeze([TERMINATE_SIGNAL, FORCE_SIGNAL]),
    close: Object.freeze({ status: null, signal: FORCE_SIGNAL }), signal: FORCE_SIGNAL, output: PARTIAL_FETCH_OUTPUT }),
  Object.freeze({ title: 'reports deadline termination even when close carries exit zero', signals: Object.freeze([TERMINATE_SIGNAL]),
    close: Object.freeze({ status: SUCCESS_EXIT }), signal: TERMINATE_SIGNAL, output: PARENT_OUTPUT_LINE }),
]);

describe('git-process deadline termination', () => {
  for (const { title, signals, close, signal, output } of TERMINATED_CASES) {
    it(title, async () => {
      const { child, running, armedTimers, killCalls } = await startTimedStub();
      emitOutput(child.stdout, output);
      fireInTurn({ armedTimers, signals, readSignals: () => killCalls.map(({ signal: sentSignal }) => sentSignal) });
      assert.deepEqual(killCalls, signals.map(describeStubDelivery));
      assert.deepEqual(armedTimers.map(({ delay }) => delay), [STUB_DEADLINE, STUB_ESCALATION]);
      closeChild(child, close);
      assert.deepEqual(await running, describeOutcome({ stdout: output, signal, killedByDeadline: true }));
    });
  }
});

const refuseGroupKill = () => { throw Object.assign(new Error(GROUP_PERMISSION_MESSAGE), { code: GROUP_PERMISSION_CODE }); };
const refuseChildKill = () => { throw Object.assign(new Error(PROCESS_GONE_MESSAGE), { code: PROCESS_GONE_CODE }); };
const fallbackCases = Object.freeze([
  Object.freeze({ title: 'signals the child when the group refuses both signals', deliver: () => true,
    signals: Object.freeze([TERMINATE_SIGNAL, FORCE_SIGNAL]), close: Object.freeze({ status: null, signal: FORCE_SIGNAL }),
    expected: Object.freeze({ signal: FORCE_SIGNAL, killedByDeadline: true }) }),
  Object.freeze({ title: 'reports the original exit when the child kill throws', deliver: refuseChildKill,
    signals: Object.freeze([TERMINATE_SIGNAL]), close: Object.freeze({ status: SUCCESS_EXIT }), expected: Object.freeze({ status: SUCCESS_EXIT }) }),
  Object.freeze({ title: 'reports the original exit when the child kill returns false', deliver: () => false,
    signals: Object.freeze([TERMINATE_SIGNAL]), close: Object.freeze({ status: SUCCESS_EXIT }), expected: Object.freeze({ status: SUCCESS_EXIT }) }),
]);

describe('git-process group kill fallback', () => {
  for (const { title, deliver, signals, close, expected } of fallbackCases) {
    it(title, async () => {
      const { child, running, armedTimers } = await startTimedStub(refuseGroupKill);
      const childSignals = [];
      child.kill = (childSignal) => {
        childSignals.push(childSignal);
        return deliver();
      };
      fireInTurn({ armedTimers, signals, readSignals: () => childSignals });
      closeChild(child, close);
      assert.deepEqual(await running, describeOutcome(expected));
    });
  }
});

const DISARM_CASES = Object.freeze([
  Object.freeze({ title: 'clears the deadline on normal close', signals: Object.freeze([]),
    close: Object.freeze({ status: SUCCESS_EXIT }), delays: Object.freeze([STUB_DEADLINE]) }),
  Object.freeze({ title: 'clears the deadline and pending escalation on close during grace', signals: Object.freeze([TERMINATE_SIGNAL]),
    close: Object.freeze({ status: null, signal: TERMINATE_SIGNAL }), delays: Object.freeze([STUB_DEADLINE, STUB_ESCALATION]) }),
]);

describe('git-process timer disarm', () => {
  for (const { title, signals, close, delays } of DISARM_CASES) {
    it(title, async () => {
      const { child, running, armedTimers, clearedTimers, killCalls } = await startTimedStub();
      fireInTurn({ armedTimers, signals, readSignals: () => killCalls.map(({ signal }) => signal) });
      closeChild(child, close);
      await running;
      assert.deepEqual(armedTimers.map(({ delay }) => delay), delays);
      assert.deepEqual(clearedTimers, armedTimers);
      assert.deepEqual(killCalls, signals.map(describeStubDelivery));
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
    const { runProcess } = await import(PROCESS_LEAF);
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
    const running = runProcess({
      command: process.execPath, args: [EVALUATE_SCRIPT, makeParentScript()], env: CALLER_ENVIRONMENT, startProcess: launchLeader,
      setTimer, clearTimer, deadlineMs: REAL_DEADLINE, escalationMs: REAL_ESCALATION,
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
    assert.deepEqual({ ...processOutcome, stdout: EMPTY_TEXT }, describeOutcome({ signal: FORCE_SIGNAL, killedByDeadline: true }));
    assert.ok(processOutcome.stdout.includes(PARENT_OUTPUT_LINE));
    assert.ok(processOutcome.stdout.includes(readyLine));
  });

  it('returns the unclassified output of real git', async (context) => {
    const { runGitProcess } = await import(PROCESS_LEAF);
    const directory = makeTemporaryDirectory(context);
    const { stdout: versionText, ...processOutcome } = await runGitProcess(VERSION_ARGUMENTS, {
      cwd: directory, env: makeEnvironment(directory), deadlineMs: NO_DEADLINE,
    });
    assert.deepEqual({ ...processOutcome, stdout: EMPTY_TEXT }, describeOutcome({ status: SUCCESS_EXIT }));
    assert.match(versionText, VERSION_PREFIX);
  });
});
