import { spawn } from 'node:child_process';

export const PROCESS_DEADLINE_MS = 30_000;
export const KILL_ESCALATION_MS = 2_000;
export const TERMINATE_SIGNAL = 'SIGTERM';
export const FORCE_SIGNAL = 'SIGKILL';
export const NON_INTERACTIVE_ENV = Object.freeze({
  GIT_TERMINAL_PROMPT: '0',
  GIT_ASKPASS: '',
  SSH_ASKPASS: '',
  GIT_SSH_COMMAND: 'ssh -o BatchMode=yes',
});
export const GIT_COMMAND = 'git';

const GH_COMMAND = 'gh';
const GH_NON_INTERACTIVE_ENV = Object.freeze({ ...NON_INTERACTIVE_ENV, GH_PROMPT_DISABLED: '1' });
const DEFAULT_ENCODING = 'utf8';
const PIPED_OUTPUT = Object.freeze(['ignore', 'pipe', 'pipe']);
const DATA_EVENT = 'data';
const CLOSE_EVENT = 'close';
const ERROR_EVENT = 'error';
const STARTED = 'started';
const NOT_STARTED = 'not-started';
const NO_EXIT = Object.freeze({ status: null, signal: null });

const sendSignal = (target, signal) => process.kill(target, signal);

// An exited child answers its kill with false and does not throw, so only a true is a delivery.
const signalChild = (child, signal) => {
  try {
    return child.kill(signal);
  } catch {
    return false;
  }
};

// The child leads its own group, so the negative identifier reaches every descendant; where the group cannot be signalled, the child alone is.
const deliverSignal = ({ child, signal, kill }) => {
  try {
    kill(-child.pid, signal);
    return true;
  } catch {
    return signalChild(child, signal);
  }
};

const decodeOutput = (chunks, encoding) => {
  const bytes = Buffer.concat(chunks);
  return encoding === null ? bytes : bytes.toString(encoding);
};

// A parent may exit with 0 while a descendant holds the pipe past the deadline: the delivered signal, not that exit, is then the answer.
const describeOutcome = ({ exit = NO_EXIT, error = null, deliveredSignal, stdoutChunks = [], stderrChunks = [], encoding }) => {
  const killedByDeadline = deliveredSignal !== undefined;
  const { status, signal } = killedByDeadline ? { status: null, signal: deliveredSignal } : exit;
  return {
    status, stdout: decodeOutput(stdoutChunks, encoding), stderr: decodeOutput(stderrChunks, encoding), error, signal, killedByDeadline,
  };
};

const startChild = ({ command, args, cwd, env, extraEnv, startProcess }) => {
  if (!env) return { kind: NOT_STARTED, error: new Error(`${command} was not started: the call hands no env`) };
  try {
    return { kind: STARTED, child: startProcess(command, args, { cwd, env: { ...env, ...extraEnv }, stdio: PIPED_OUTPUT, detached: true }) };
  } catch (error) {
    return { kind: NOT_STARTED, error };
  }
};

const watchChild = ({ child, encoding, deadlineMs, escalationMs, setTimer, clearTimer, kill }) => new Promise((resolve) => {
  const stdoutChunks = [];
  const stderrChunks = [];
  const timers = [];
  const observed = { error: undefined, deliveredSignal: undefined };

  const settle = (exit) => {
    timers.forEach((timer) => clearTimer(timer));
    resolve(describeOutcome({ ...observed, exit, stdoutChunks, stderrChunks, encoding }));
  };
  const endGroup = (signal) => {
    if (deliverSignal({ child, signal, kill })) observed.deliveredSignal = signal;
  };
  const armTimer = (fire, delay) => timers.push(setTimer(fire, delay));

  // Node gives a child no streams when the process is out of file descriptors.
  child.stdout?.on(DATA_EVENT, (chunk) => stdoutChunks.push(chunk));
  child.stderr?.on(DATA_EVENT, (chunk) => stderrChunks.push(chunk));
  child.on(CLOSE_EVENT, (status, signal) => settle({ status, signal }));
  // After a failed start Node may never emit close, and a close it does emit carries an errno, not an exit.
  child.on(ERROR_EVENT, (error) => {
    observed.error = error;
    if (child.pid === undefined) settle();
  });

  if (child.pid === undefined || deadlineMs <= 0) return;
  armTimer(() => {
    endGroup(TERMINATE_SIGNAL);
    armTimer(() => endGroup(FORCE_SIGNAL), escalationMs);
  }, deadlineMs);
});

export const runProcess = async ({
  command, args, cwd, env, extraEnv, deadlineMs = PROCESS_DEADLINE_MS, escalationMs = KILL_ESCALATION_MS, encoding = DEFAULT_ENCODING,
  startProcess = spawn, setTimer = setTimeout, clearTimer = clearTimeout, kill = sendSignal,
}) => {
  const start = startChild({ command, args, cwd, env, extraEnv, startProcess });
  if (start.kind === NOT_STARTED) return describeOutcome({ error: start.error, encoding });
  return watchChild({ child: start.child, encoding, deadlineMs, escalationMs, setTimer, clearTimer, kill });
};

const runNonInteractively = ({ command, args, options, settings }) =>
  runProcess({ ...options, command, args, extraEnv: { ...options.extraEnv, ...settings } });

export const runGitProcess = (args, options = {}) => runNonInteractively({ command: GIT_COMMAND, args, options, settings: NON_INTERACTIVE_ENV });

export const runGhProcess = (args, options = {}) => runNonInteractively({ command: GH_COMMAND, args, options, settings: GH_NON_INTERACTIVE_ENV });
