#!/usr/bin/env node
// agent-model-report.mjs — docs/ai/specs/kit/agent-model-report/index.md

import {
  closeSync, constants as fileConstants, existsSync, fstatSync, lstatSync, openSync, readFileSync, realpathSync, statSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { text as readStreamText } from 'node:stream/consumers';

const REPORT_NAME = 'agent model report';
const HOOK_EVENT_NAME = 'PostToolUse';
const AGENT_TOOL = 'Agent';
const UNNAMED_AGENT = '(no type named)';
const AGENTS_FOLDER_NAME = 'agents';
const AGENT_FILE_ENDINGS = Object.freeze(['.md', '.local.md']);
const TEXT_ENCODING = 'utf8';
const LINE_FEED = '\n';
const NO_ENTRY_CODE = 'ENOENT';
const FAILURE_EXIT = 1;

const SETTING_KEY = 'agent-model-report';
const DIFFERENCE_MODE = 'differences';
const EVERY_RUN_MODE = 'every-run';
export const AGENT_MODEL_REPORT_SETTING = Object.freeze({ key: SETTING_KEY, values: Object.freeze([DIFFERENCE_MODE, EVERY_RUN_MODE]) });

const FILE_MISSING = 'missing';
const FILE_FAILED = 'failed';
const FILE_READ = 'read';

const ASK_BY_CALL = 'by-call';
const ASK_BY_FILE = 'by-file';
const ASK_NO_MODEL = 'no-model';
const ASK_UNREADABLE = 'unreadable';
const ASK_UNTAKEN = 'untaken';

const SETTING_TAKEN = 'taken';
const SETTING_NOT_READ = 'not-read';

const NO_PAYLOAD_JSON = 'the payload is no JSON';
const NO_REGULAR_FILE = 'it is no regular file';
const NOT_CLOSED = 'its frontmatter is not closed';
const REPEATED_MODEL_LINE = 'it holds more than one model line';
const NO_ONE_VALUE = 'its model line gives no one value';
const NO_START_REPORTED = 'no model it started on';
const NO_JSON = 'it is no JSON';
const NO_JSON_OBJECT = 'it holds no JSON object';
const NEITHER_VALUE = `its value is neither ${DIFFERENCE_MODE} nor ${EVERY_RUN_MODE}`;

// An entry can change after it was looked at: the open waits on no pipe, follows no link where none is allowed and the
// platform can refuse one, and what it opened is judged again.
const openThroughLinks = fileConstants.O_RDONLY | fileConstants.O_NONBLOCK;
const openNoLink = openThroughLinks | fileConstants.O_NOFOLLOW;

const PLAIN_NAME = /^[A-Za-z0-9_-]+$/u;
const LINE_END = /\r?\n/u;
const FENCE = '---';
const NAME_FIELD = 'name:';
const MODEL_FIELD = 'model:';
const COMMENT = /(?:^|[ \t])#.*$/su;
const SURROUNDING_BLANK = /^[ \t]+|[ \t]+$/gu;
const QUOTED_TEXT = /^(["'])(.*)\1$/su;
const QUOTED_CONTENT = '$2';
const BARE_FIELD = /^[ \t]*$/u;
const ONE_VALUE = /^[^ "'#]+$/u;
const TRAILING_SUFFIX = /\[[^[\]]*\]$/u;
const DIGIT = /[0-9]/u;

const PRINTED_LENGTH = 100;
const CUT_MARK = '\u2026';
const LINE_BREAKING_CHARACTER = /[\p{Cc}\u2028\u2029]/gu;
const HEXADECIMAL = 16;
const ESCAPE_LENGTH = 4;
const ESCAPE_PADDING = '0';
const LIST_SEPARATOR = ', ';

const isPlainObject = (candidate) => candidate !== null && typeof candidate === 'object' && !Array.isArray(candidate);
const isFilledText = (candidate) => typeof candidate === 'string' && candidate !== '';

const escapeCharacter = (character) => `\\u${character.charCodeAt(0).toString(HEXADECIMAL).padStart(ESCAPE_LENGTH, ESCAPE_PADDING)}`;
const cutText = (text) => {
  const codePoints = [...text];
  return codePoints.length > PRINTED_LENGTH ? `${codePoints.slice(0, PRINTED_LENGTH).join('')}${CUT_MARK}` : text;
};
const formatPrinted = (text) => cutText(text).replace(LINE_BREAKING_CHARACTER, escapeCharacter);

const findEntry = (path) => {
  try {
    return lstatSync(path);
  } catch (error) {
    if (error.code === NO_ENTRY_CODE) return undefined;
    throw error;
  }
};

const readOpened = (path, flag) => {
  const descriptor = openSync(path, flag);
  try {
    if (!fstatSync(descriptor).isFile()) return { kind: FILE_FAILED, reason: NO_REGULAR_FILE };
    return { kind: FILE_READ, text: readFileSync(descriptor, TEXT_ENCODING) };
  } finally {
    closeSync(descriptor);
  }
};

const readEntry = (path, { followsLinks }) => {
  try {
    const entry = findEntry(path);
    if (entry === undefined) return { kind: FILE_MISSING };
    const judgedEntry = followsLinks ? statSync(path) : entry;
    if (!judgedEntry.isFile()) return { kind: FILE_FAILED, reason: NO_REGULAR_FILE };
    return readOpened(path, followsLinks ? openThroughLinks : openNoLink);
  } catch (error) {
    return { kind: FILE_FAILED, reason: error.code };
  }
};

const listFieldTexts = (lines, field) => lines.filter((line) => line.startsWith(field)).map((line) => line.slice(field.length));
const readFieldValue = (fieldText) => fieldText.replace(COMMENT, '').replace(SURROUNDING_BLANK, '').replace(QUOTED_TEXT, QUOTED_CONTENT);

const isNamed = (frontmatter, agent) => {
  const nameTexts = listFieldTexts(frontmatter, NAME_FIELD);
  return nameTexts.length === 1 && readFieldValue(nameTexts[0]) === agent;
};

const readFileModel = (frontmatter) => {
  const modelTexts = listFieldTexts(frontmatter, MODEL_FIELD);
  if (modelTexts.length > 1) return { kind: ASK_UNREADABLE, reason: REPEATED_MODEL_LINE };
  if (modelTexts.every((modelText) => BARE_FIELD.test(modelText))) return { kind: ASK_NO_MODEL };
  const model = readFieldValue(modelTexts[0]);
  return ONE_VALUE.test(model) ? { kind: ASK_BY_FILE, model } : { kind: ASK_UNREADABLE, reason: NO_ONE_VALUE };
};

const readAgentFile = (path, agent) => {
  const file = readEntry(path, { followsLinks: true });
  if (file.kind === FILE_MISSING) return { kind: ASK_UNTAKEN };
  if (file.kind === FILE_FAILED) return { kind: ASK_UNREADABLE, reason: file.reason };
  const [firstLine, ...laterLines] = file.text.split(LINE_END);
  if (firstLine !== FENCE) return { kind: ASK_UNTAKEN };
  if (!laterLines.includes(FENCE)) return { kind: ASK_UNREADABLE, reason: NOT_CLOSED };
  const frontmatter = laterLines.slice(0, laterLines.indexOf(FENCE));
  return isNamed(frontmatter, agent) ? readFileModel(frontmatter) : { kind: ASK_UNTAKEN };
};

const findAsk = ({ agent, callModel, agentsFolder }) => {
  const namedModel = isFilledText(callModel) ? callModel.trim() : undefined;
  if (namedModel) return { kind: ASK_BY_CALL, model: namedModel };
  if (!PLAIN_NAME.test(agent)) return { kind: ASK_UNTAKEN };
  for (const ending of AGENT_FILE_ENDINGS) {
    const ask = readAgentFile(join(agentsFolder, `${agent}${ending}`), agent);
    if (ask.kind !== ASK_UNTAKEN) return ask;
  }
  return { kind: ASK_UNTAKEN };
};

const parseSettings = (settingsText) => {
  try {
    return { kind: SETTING_TAKEN, settings: JSON.parse(settingsText) };
  } catch {
    return { kind: SETTING_NOT_READ, reason: NO_JSON };
  }
};

const readSetting = (settingsFile) => {
  const file = readEntry(settingsFile, { followsLinks: false });
  if (file.kind === FILE_MISSING) return { kind: SETTING_TAKEN, reportMode: DIFFERENCE_MODE };
  if (file.kind === FILE_FAILED) return { kind: SETTING_NOT_READ, reason: file.reason };
  const parsed = parseSettings(file.text);
  if (parsed.kind === SETTING_NOT_READ) return parsed;
  if (!isPlainObject(parsed.settings)) return { kind: SETTING_NOT_READ, reason: NO_JSON_OBJECT };
  const { [SETTING_KEY]: reportMode = DIFFERENCE_MODE } = parsed.settings;
  if (!AGENT_MODEL_REPORT_SETTING.values.includes(reportMode)) return { kind: SETTING_NOT_READ, reason: NEITHER_VALUE };
  return { kind: SETTING_TAKEN, reportMode };
};

const readReportedModels = ({ resolvedModel, modelsUsed }) => ({
  startedOn: isFilledText(resolvedModel) ? resolvedModel : undefined,
  modelsUsed: Array.isArray(modelsUsed) && modelsUsed.every(isFilledText) ? modelsUsed : [],
});

const dropSuffix = (model) => model.replace(TRAILING_SUFFIX, '');
const hasDifference = (ask, { startedOn, modelsUsed }) => {
  if (ask.kind !== ASK_BY_CALL && ask.kind !== ASK_BY_FILE) return false;
  const askedModel = dropSuffix(ask.model);
  return DIGIT.test(askedModel) && [startedOn, ...modelsUsed].some((model) => model === undefined || dropSuffix(model) !== askedModel);
};

const formatReport = ({ startedOn, modelsUsed }) => {
  const start = startedOn === undefined ? NO_START_REPORTED : `it started on ${formatPrinted(startedOn)}`;
  return modelsUsed.length === 0 ? start : `${start}, and the models used: ${formatPrinted(modelsUsed.join(LIST_SEPARATOR))}`;
};

const askFormatters = Object.freeze({
  [ASK_BY_CALL]: ({ model }) => `${formatPrinted(model)} (named by the call)`,
  [ASK_BY_FILE]: ({ model }) => `${formatPrinted(model)} (named by its agent file)`,
  [ASK_NO_MODEL]: () => 'no model (its agent file names none)',
  [ASK_UNREADABLE]: ({ reason }) => `an unknown model (its agent file gives no readable model: ${formatPrinted(reason)})`,
  [ASK_UNTAKEN]: () => 'an unknown model (the call names none, and no project agent file was taken for this name)',
});

const differenceFormatters = Object.freeze({
  [ASK_BY_CALL]: (agent, model) => `agent ${agent} was asked to run on ${model}`,
  [ASK_BY_FILE]: (agent, model) => `agent ${agent} names ${model} in its agent file`,
});

const formatSettingNote = (setting) => (setting.kind === SETTING_TAKEN
  ? ''
  : `; the setting ${SETTING_KEY} was not read (${formatPrinted(setting.reason)}), so the user sees differences alone`);

const composeUserPart = ({ agent, ask, reported, setting, line }) => {
  if (hasDifference(ask, reported)) {
    return { systemMessage: `${differenceFormatters[ask.kind](agent, formatPrinted(ask.model))}; the CLI reports ${formatReport(reported)}` };
  }
  return setting.kind === SETTING_TAKEN && setting.reportMode === EVERY_RUN_MODE ? { systemMessage: line } : {};
};

export const composeAgentModelReport = (payload, { agentsFolder, settingsFile }) => {
  if (payload?.tool_name !== AGENT_TOOL || !isPlainObject(payload.tool_response)) return undefined;
  const agentType = payload.tool_input?.subagent_type;
  const agentName = isFilledText(agentType) ? agentType : UNNAMED_AGENT;
  const ask = findAsk({ agent: agentName, callModel: payload.tool_input?.model, agentsFolder });
  const reported = readReportedModels(payload.tool_response);
  const setting = readSetting(settingsFile);
  const agent = formatPrinted(agentName);
  const line = `${REPORT_NAME}: ${agent}, asked for ${askFormatters[ask.kind](ask)}; the CLI reports ${formatReport(reported)}${formatSettingNote(setting)}`;
  return {
    hookSpecificOutput: { hookEventName: HOOK_EVENT_NAME, additionalContext: line },
    ...composeUserPart({ agent, ask, reported, setting, line }),
  };
};

const parsePayload = (payloadText) => {
  try {
    return JSON.parse(payloadText);
  } catch (error) {
    throw new Error(NO_PAYLOAD_JSON, { cause: error });
  }
};

const runHook = async () => {
  try {
    const payload = parsePayload(await readStreamText(process.stdin));
    const agentsFolder = join(dirname(import.meta.dirname), AGENTS_FOLDER_NAME);
    const [, , settingsFile] = process.argv;
    const answer = composeAgentModelReport(payload, { agentsFolder, settingsFile });
    if (answer !== undefined) process.stdout.write(`${JSON.stringify(answer)}${LINE_FEED}`);
  } catch (error) {
    process.stderr.write(`${REPORT_NAME}: ${formatPrinted(error.message)}${LINE_FEED}`);
    process.exitCode = FAILURE_EXIT;
  }
};

// Node 23, 24.0 and 24.1 have no import.meta.main; there an entry path given to an evaluated text is no program.
const isProgramByPath = ([, entryPath]) => process._eval === undefined && entryPath !== undefined && existsSync(entryPath) && realpathSync(entryPath) === realpathSync(import.meta.filename);

if (import.meta.main ?? isProgramByPath(process.argv)) await runHook();
