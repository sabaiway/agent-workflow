import assert from 'node:assert/strict';
import { spawnSync as realSpawn } from 'node:child_process';
import { join } from 'node:path';
import { KIT_LINT_CONFIG } from '../../references/scripts/shared/index.mjs';
import {
  SUPPRESSIONS_PATH, quoteShellArgument, write, createFileSystemError, RUN_IDENTIFIERS,
  prunedSuppressions, ACCESS_ERROR, PERMISSION_ERROR, ESLINT_PACKAGE, FAILED_STATE, NPM, SUCCESS_EXIT, COMMAND_SEPARATOR, EMPTY_COMMAND_PART, PNPM, YARN,
  KILL_SIGNAL, MISSING_FILE, SIGNAL_LABEL, killOrSignalPattern, accessErrorPattern, missingFilePattern, permissionErrorPattern
} from './project-harness.test.mjs';

export const SHELL = 'bash';
export const SHELL_COMMAND_FLAG = '-c';
export const OFF_SEVERITY = 0;
export { FAILED_STATE as FAILED_RUN };
export const REFUSED_RUN = 'refused';
export { ESLINT_PACKAGE as ESLINT_COMMAND };
export const EMPTY_STREAM = '';
const SUPPRESSIONS_FLAG = '--suppressions-location';
const SHIPPED_EMPTY_SUPPRESSIONS_PATH = './run/empty-suppressions.json';
const emptySuppressionsPath = join(import.meta.dirname, SHIPPED_EMPTY_SUPPRESSIONS_PATH);
const PROJECT_FILES = '.';
const COMMAND_INDEX = 1;
const FIXTURE_DURATION = 1;
const NO_FIX_PASSES = 0;
const BUFFER_ERROR = 'ENOBUFS';
const ESLINT_PREFIX = ESLINT_PACKAGE + COMMAND_SEPARATOR;
const OTHER_MODE = 'other';
export const CONFIG_FLAG = '--config';
export const PRINT_CONFIG_FLAG = '--print-config';
export const GIT_FAILURE_EXIT = 128;
const RUNNER_THROW_MESSAGE = 'runner threw';
export const ERROR_SEVERITY = 2;
export const WARNING_SEVERITY = 1;
export const WARN_WORD = 'warn';
export const ERROR_WORD = 'error';
export const OFF_WORD = 'off';
export const JSON_ANSWER = '[]';

export const createSpawnAnswer = (patch = {}) => ({ status: SUCCESS_EXIT, signal: null, stdout: EMPTY_STREAM, stderr: EMPTY_STREAM, error: undefined, ...patch });

export const recordSpawn = (answer = () => createSpawnAnswer()) => {
  const calls = [];
  const spawnSync = (file, commandArguments, options) => {
    const call = { file, commandArguments, options };
    calls.push(call);
    return answer(call);
  };
  return { calls, spawnSync };
};

export const COUNT_MODE = 'count';
export const GATE_MODE = 'gate';
export const SUPPRESS_ALL_MODE = 'suppress-all';
export const SUPPRESS_RULE_MODE = 'suppress-rule';
export const PRUNE_MODE = 'prune';
export const PRINT_CONFIG_MODE = 'print-config';
export const COUNT_ARGUMENTS = '--format json --stats';
export const SUPPRESS_RULE_FLAG = '--suppress-rule';
export const PRUNE_ARGUMENTS = '--prune-suppressions';
export const SUPPRESS_ALL_ARGUMENTS = '--suppress-all';
export const composeExpectedBody = ({ suppressionsPath = SUPPRESSIONS_PATH, arguments: modeArguments = EMPTY_COMMAND_PART } = {}) =>
  [ESLINT_PACKAGE, CONFIG_FLAG, KIT_LINT_CONFIG, SUPPRESSIONS_FLAG, quoteShellArgument(suppressionsPath), modeArguments, PROJECT_FILES].filter(Boolean).join(COMMAND_SEPARATOR);
export const gateBody = composeExpectedBody();
const suppressRuleArguments = RUN_IDENTIFIERS.map((identifier) => `${SUPPRESS_RULE_FLAG} ${identifier}`).join(COMMAND_SEPARATOR);
export const modeCases = Object.freeze([
  { mode: COUNT_MODE, packageManager: NPM, arguments: COUNT_ARGUMENTS, flag: COUNT_ARGUMENTS, suppressionsPath: emptySuppressionsPath },
  { mode: SUPPRESS_ALL_MODE, packageManager: PNPM, arguments: SUPPRESS_ALL_ARGUMENTS, flag: SUPPRESS_ALL_ARGUMENTS, suppressionsPath: SUPPRESSIONS_PATH },
  { mode: SUPPRESS_RULE_MODE, packageManager: YARN, arguments: suppressRuleArguments, flag: SUPPRESS_RULE_FLAG, suppressionsPath: SUPPRESSIONS_PATH },
  { mode: PRUNE_MODE, packageManager: NPM, arguments: PRUNE_ARGUMENTS, flag: PRUNE_ARGUMENTS, suppressionsPath: SUPPRESSIONS_PATH },
  { mode: GATE_MODE, packageManager: PNPM, arguments: EMPTY_COMMAND_PART, flag: undefined, suppressionsPath: SUPPRESSIONS_PATH },
]);
export const readShellCommand = ({ file, commandArguments }) => file === SHELL ? String(commandArguments[COMMAND_INDEX] ?? EMPTY_COMMAND_PART) : EMPTY_COMMAND_PART;
export const selectEslintMode = (call) => {
  const command = readShellCommand(call);
  if (!command.includes(ESLINT_PREFIX) && call.file !== ESLINT_PACKAGE) return OTHER_MODE;
  if (command.includes(PRINT_CONFIG_FLAG)) return PRINT_CONFIG_MODE;
  const mode = modeCases.find(({ flag }) => flag && command.includes(flag))?.mode;
  if (mode) return mode;
  if (command.endsWith(gateBody)) return GATE_MODE;
  return assert.fail(`unrecognized ESLint command: ${command || [call.file, ...call.commandArguments].join(COMMAND_SEPARATOR)}`);
};

export const selectEslintModes = (calls) => calls.map(selectEslintMode).filter((mode) => mode !== OTHER_MODE);

const runRealSpawn = (call) => {
  const spawnResult = realSpawn(call.file, call.commandArguments, call.options);
  call.result = spawnResult;
  return spawnResult;
};

export const writeSuppressions = (body = {}) => (call) => {
  write(call.options.cwd, { path: SUPPRESSIONS_PATH, body });
  return createSpawnAnswer();
};

export const createPrintAnswer = (rules) => createSpawnAnswer({ stdout: JSON.stringify({ rules }) });

export const isKitCall = (call) => readShellCommand(call).includes(CONFIG_FLAG);

const eslintAnswers = Object.freeze({
  [PRINT_CONFIG_MODE]: () => createPrintAnswer({}),
  [COUNT_MODE]: () => createSpawnAnswer({ stdout: JSON_ANSWER }),
  [SUPPRESS_ALL_MODE]: writeSuppressions(),
  [SUPPRESS_RULE_MODE]: writeSuppressions(),
  [PRUNE_MODE]: writeSuppressions(),
  [GATE_MODE]: () => createSpawnAnswer(),
  [OTHER_MODE]: (call) => assert.fail(`unexpected subprocess: ${call.file} ${call.commandArguments.join(COMMAND_SEPARATOR)}`),
});

export const createEslintSpawn = (answers = {}) => recordSpawn((call) => ({ ...eslintAnswers, ...answers })[selectEslintMode(call)](call));

export const createPartialFailure = (failure, body = prunedSuppressions) => (call) => {
  writeSuppressions(body)(call);
  return failure(call);
};

export const createRealEslintSpawn = () => recordSpawn(runRealSpawn);

export const createFailedSpawn = (code) => () => createSpawnAnswer({ status: null, error: createFileSystemError(code, code) });

export const createSignalledSpawn = (signal) => () => createSpawnAnswer({ status: null, signal });

export const throwSpawnError = () => {
  throw new Error(RUNNER_THROW_MESSAGE);
};

export const spawnFailures = Object.freeze([
  [MISSING_FILE, createFailedSpawn(MISSING_FILE), missingFilePattern, FAILED_STATE],
  [ACCESS_ERROR, createFailedSpawn(ACCESS_ERROR), accessErrorPattern, FAILED_STATE],
  [PERMISSION_ERROR, createFailedSpawn(PERMISSION_ERROR), permissionErrorPattern, FAILED_STATE],
  ['maxBuffer', createFailedSpawn(BUFFER_ERROR), /ENOBUFS/, FAILED_STATE],
  [SIGNAL_LABEL, createSignalledSpawn(KILL_SIGNAL), killOrSignalPattern, FAILED_STATE],
  ['synchronous throw', throwSpawnError, /runner threw/, FAILED_STATE],
  ['exit 128', () => createSpawnAnswer({ status: GIT_FAILURE_EXIT }), /128/, REFUSED_RUN],
  ['empty answer', () => createSpawnAnswer({ status: null }), /exit|status|signal/i, FAILED_STATE],
]);

const createRuleStats = (identifiers) => ({ times: { passes: [{ parse: { total: FIXTURE_DURATION }, rules: Object.fromEntries(identifiers.map((identifier) => [identifier, { total: FIXTURE_DURATION }])) }] }, fixPasses: NO_FIX_PASSES });

export const createEslintMessage = (ruleId, patch = {}) => ({ ruleId, severity: ERROR_SEVERITY, message: ruleId, ...patch });

export const createEslintResult = ({ root, path, messages = [], identifiers = [] }) => ({
  filePath: join(root, path), messages, suppressedMessages: [],
  errorCount: messages.filter(({ severity }) => severity === ERROR_SEVERITY).length,
  warningCount: messages.filter(({ severity }) => severity === WARNING_SEVERITY).length,
  fatalErrorCount: messages.filter(({ fatal }) => fatal).length, stats: createRuleStats(identifiers),
});

