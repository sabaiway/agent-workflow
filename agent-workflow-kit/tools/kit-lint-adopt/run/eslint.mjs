import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { KIT_LINT_SUPPRESSIONS } from '../../../references/scripts/shared/index.mjs';
import { LAYER_NAMES, RULE_LAYERS } from '../../../references/scripts/kit-lint/index.mjs';
import { execCmdFor } from '../../gates-init.mjs';
import { GIT_MAX_BUFFER } from '../../git-env.mjs';
import { shellQuoteArg } from '../../repo-lex.mjs';
import { COMMAND_SEPARATOR, EMPTY_TEXT } from '../command-line.mjs';
import { composeLintBody, GATE_MODE } from '../gate.mjs';
import { isPlainObject, STRING_TYPE, UTF8 } from '../project/index.mjs';
import { tableIds } from '../state/index.mjs';

export const ESLINT_MODES = Object.freeze({
  count: Object.freeze({ name: 'count', arguments: '--format json --stats' }),
  suppressAll: Object.freeze({ name: 'suppress-all', arguments: '--suppress-all' }),
  suppressRule: Object.freeze({ name: 'suppress-rule', arguments: '--suppress-rule' }),
  prune: Object.freeze({ name: 'prune', arguments: '--prune-suppressions' }),
  gate: Object.freeze({ name: GATE_MODE, arguments: EMPTY_TEXT }),
});
export const RUN_STATES = Object.freeze({ ran: 'ran', refused: 'refused', failed: 'failed' });
const EMPTY_SUPPRESSIONS_FILE = 'empty-suppressions.json';
const emptySuppressionsPath = join(import.meta.dirname, EMPTY_SUPPRESSIONS_FILE);
export const ESLINT_SUCCESS = 0;
const VIOLATIONS = 1;
const CONFIG_FAILURE = 2;
const WRITING_EXITS = Object.freeze([ESLINT_SUCCESS, VIOLATIONS, CONFIG_FAILURE]);
const COUNT_EXITS = Object.freeze([ESLINT_SUCCESS, VIOLATIONS]);
const SHELL = 'bash';
const SHELL_COMMAND_FLAG = '-c';
const DIRECTIVE_MARKER = 'noInlineConfig';
const DIRECTIVE_EFFECT = 'has no effect';
const NPM_NOTICE = 'npm notice ';
const CRASH_BANNER = 'Oops! Something went wrong!';
const VERSION_BANNER = /^ESLint: \d/u;
const EXPECTED_REPORTS = 'expected an ESLint JSON array';
const NO_EXIT_STATUS = 'ESLint returned no exit status';
const PASSES_REQUIRED = 'stats.times.passes must be a list';
const PASS_OBJECT_REQUIRED = 'stats.times.passes must contain objects';
const RULES_OBJECT_REQUIRED = 'stats.times.passes rules must be an object';
const EMPTY_STREAM = '';
const LINE_BREAK = '\n';
const typedIdentifiers = Object.freeze(Object.keys(RULE_LAYERS.find(({ name }) => name === LAYER_NAMES.TYPED).rules));

const failRun = (answer, cause) => ({ ...answer, state: RUN_STATES.failed, cause });
const refuseRun = (answer, cause) => ({ ...answer, state: RUN_STATES.refused, cause });
const createEmptyAnswer = () => ({ status: null, stdout: EMPTY_STREAM, stderr: EMPTY_STREAM });
const isCauseLine = (line) => line && !line.startsWith(NPM_NOTICE) && !line.startsWith(CRASH_BANNER) && !VERSION_BANNER.test(line);
export const selectFirstCauseLine = (text) => String(text ?? EMPTY_STREAM).split(/\r?\n/u).map((line) => line.trim()).find(isCauseLine);

export const describeExit = (answer) => {
  const firstLine = selectFirstCauseLine(answer.stderr);
  return `ESLint exit ${answer.status}${firstLine ? `: ${firstLine}` : EMPTY_TEXT}`;
};

export const runEslintBody = ({ root, packageManager, body, seams = {} }) => {
  const { cmd: command, note } = execCmdFor(packageManager, body);
  if (command === null) return failRun(createEmptyAnswer(), note);
  try {
    const spawned = (seams.spawnSync ?? spawnSync)(SHELL, [SHELL_COMMAND_FLAG, command], { cwd: root, encoding: UTF8, maxBuffer: GIT_MAX_BUFFER });
    const answer = { status: spawned?.status ?? null, stdout: spawned?.stdout ?? EMPTY_STREAM, stderr: spawned?.stderr ?? EMPTY_STREAM };
    if (spawned?.error) return failRun(answer, `ESLint spawn failed: ${spawned.error.code ?? spawned.error.message}`);
    if (spawned?.signal) return failRun(answer, `ESLint stopped by signal ${spawned.signal}`);
    if (!Number.isInteger(spawned?.status)) return failRun(answer, NO_EXIT_STATUS);
    return { ...answer, state: RUN_STATES.ran };
  } catch (error) {
    return failRun(createEmptyAnswer(), `ESLint runner threw: ${error.code ?? error.message}`);
  }
};

const composeModeBody = (modeRecord, identifiers) => {
  const location = modeRecord.name === ESLINT_MODES.count.name ? emptySuppressionsPath : KIT_LINT_SUPPRESSIONS;
  const modeArguments = modeRecord.name === ESLINT_MODES.suppressRule.name
    ? identifiers.map((identifier) => `${modeRecord.arguments} ${shellQuoteArg(identifier)}`).join(COMMAND_SEPARATOR)
    : modeRecord.arguments;
  return composeLintBody({ mode: modeRecord.name, suppressionsPath: shellQuoteArg(location), arguments: modeArguments });
};

const BOOLEAN_TYPE = 'boolean';

const isMessage = (message) => isPlainObject(message) && typeof message.message === STRING_TYPE &&
  (message.ruleId === null || typeof message.ruleId === STRING_TYPE) &&
  (message.fatal === undefined || typeof message.fatal === BOOLEAN_TYPE);

const isCountEntry = (entry) => isPlainObject(entry) && typeof entry.filePath === STRING_TYPE &&
  Array.isArray(entry.messages) && entry.messages.every(isMessage);

const checkStats = (stats) => {
  if (stats === undefined) return undefined;
  if (!isPlainObject(stats) || !isPlainObject(stats.times) || !Array.isArray(stats.times.passes)) return PASSES_REQUIRED;
  for (const pass of stats.times.passes) {
    if (!isPlainObject(pass)) return PASS_OBJECT_REQUIRED;
    if (pass.rules !== undefined && !isPlainObject(pass.rules)) return RULES_OBJECT_REQUIRED;
  }
  return undefined;
};

const checkReports = (fileReports) => {
  if (!Array.isArray(fileReports) || !fileReports.every(isCountEntry)) return EXPECTED_REPORTS;
  for (const report of fileReports) {
    const cause = checkStats(report.stats);
    if (cause !== undefined) return `${report.filePath}: ${cause}`;
  }
  return undefined;
};

const readCountAnswer = (answer) => {
  if (!COUNT_EXITS.includes(answer.status)) return refuseRun(answer, describeExit(answer));
  try {
    const fileReports = JSON.parse(answer.stdout);
    const cause = checkReports(fileReports);
    if (cause !== undefined) return refuseRun(answer, `${describeExit(answer)}: ${cause}`);
    return { ...answer, fileReports };
  } catch (error) {
    return refuseRun(answer, `${describeExit(answer)}: invalid ESLint JSON (${error.message})`);
  }
};

export const runEslint = ({ root, packageManager, mode, ids = [], seams = {} }) => {
  const modeRecord = Object.values(ESLINT_MODES).find(({ name }) => name === mode);
  if (!modeRecord) return failRun(createEmptyAnswer(), `Unknown ESLint mode: ${mode}`);
  const answer = runEslintBody({ root, packageManager, body: composeModeBody(modeRecord, ids), seams });
  if (answer.state !== RUN_STATES.ran) return answer;
  if (mode === ESLINT_MODES.count.name) return readCountAnswer(answer);
  const acceptedExits = mode === ESLINT_MODES.gate.name ? [ESLINT_SUCCESS] : WRITING_EXITS;
  return acceptedExits.includes(answer.status) ? answer : refuseRun(answer, describeExit(answer));
};

export const readGateRed = (gated) => String(gated.stdout ?? EMPTY_STREAM).split(LINE_BREAK).map((line) => line.trimEnd()).filter(Boolean);

const readMessages = (fileReports) => fileReports.flatMap(({ filePath, messages }) => messages.map((message) => ({ ...message, file: filePath })));

const countMessages = (messages) => Object.fromEntries(tableIds
  .map((identifier) => [identifier, messages.filter(({ ruleId }) => ruleId === identifier).length])
  .filter(([, count]) => count));

const hasTypedRun = (report) => (report.stats?.times?.passes ?? []).some(({ rules }) =>
  typedIdentifiers.some((identifier) => Object.hasOwn(rules ?? {}, identifier)));

export const readCount = (fileReports) => {
  const messages = readMessages(fileReports);
  return {
    countByIdentifier: countMessages(messages),
    unparsed: messages.filter(({ fatal }) => fatal).map(({ file, message }) => ({ file, message })),
    directiveCount: messages.filter(({ ruleId, message }) => ruleId === null && message.includes(DIRECTIVE_MARKER) && message.includes(DIRECTIVE_EFFECT)).length,
    typedFiles: fileReports.filter(hasTypedRun).map(({ filePath }) => filePath),
  };
};
