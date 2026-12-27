#!/usr/bin/env node
// memory-note-check.mjs — docs/ai/specs/kit/memory-note-check/index.md

import { isUtf8 } from 'node:buffer';
import {
  closeSync, constants as fileConstants, existsSync, fstatSync, lstatSync, openSync, readFileSync, readlinkSync, realpathSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, isAbsolute, join, parse, relative, resolve, sep } from 'node:path';
import { buffer as readStreamBytes } from 'node:stream/consumers';

// generated from scripts/sync-mirrors/harness-folders.mjs by scripts/sync-mirrors.mjs; do not edit
const EMPTY_TEXT = "";
const PARENT_SEGMENT = "..";
const NO_ENTRY_CODE = "ENOENT";
const PATH_BYTES = "buffer";
const PATH_ENCODING = "utf-8";
const CONFIGURATION_FOLDER = ".claude";
const PROJECTS_FOLDER = "projects";
const MEMORY_FOLDER = "memory";
const decodePath = (pathBytes) => new TextDecoder(PATH_ENCODING, { fatal: true, ignoreBOM: true }).decode(pathBytes);
const findNativePath = (path) => decodePath(realpathSync.native(path, PATH_BYTES));
const followSegment = (folder, segment) => {
  if (segment === PARENT_SEGMENT) return { reachedFolder: findNativePath(`${folder}${sep}${segment}`), linkSegments: [] };
  const entryPath = join(folder, segment);
  const entry = lstatSync(entryPath, { throwIfNoEntry: false });
  if (entry === undefined) return { reachedFolder: entryPath, linkSegments: [] };
  if (!entry.isSymbolicLink()) return { reachedFolder: findNativePath(entryPath), linkSegments: [] };
  const linkTarget = decodePath(readlinkSync(entryPath, PATH_BYTES));
  const { root } = parse(linkTarget);
  return { reachedFolder: root === EMPTY_TEXT ? folder : root, linkSegments: linkTarget.slice(root.length).split(sep) };
};
const resolveRealPath = (path) => {
  const wholePath = resolve(path);
  try {
    return findNativePath(wholePath);
  } catch (error) {
    if (error.code !== NO_ENTRY_CODE) throw error;
  }
  const { root } = parse(wholePath);
  const walk = { folder: findNativePath(root), pendingSegments: wholePath.slice(root.length).split(sep).reverse() };
  while (walk.pendingSegments.length) {
    const { reachedFolder, linkSegments } = followSegment(walk.folder, walk.pendingSegments.pop());
    walk.folder = reachedFolder;
    walk.pendingSegments.push(...linkSegments.reverse());
  }
  return walk.folder;
};
const findConfigFolder = (environment, findHomeFolder) => {
  const { CLAUDE_CONFIG_DIR: configuredFolder = EMPTY_TEXT, HOME: homeFolder = EMPTY_TEXT } = environment;
  if (isAbsolute(configuredFolder)) return resolve(configuredFolder);
  return join(isAbsolute(homeFolder) ? homeFolder : findHomeFolder(), CONFIGURATION_FOLDER);
};
const listSegmentsUnder = (folder, path) => {
  const relativePath = relative(folder, path);
  const segments = relativePath.split(sep);
  const [firstSegment] = segments;
  if (relativePath === EMPTY_TEXT || firstSegment === PARENT_SEGMENT || isAbsolute(relativePath)) return undefined;
  return segments;
};
// end of the generated folders

const CHECK_NAME = 'memory note check';
const HOOK_EVENT_NAME = 'PreToolUse';
const DENIED_DECISION = 'deny';
const WRITE_TOOL = 'Write';
const EDIT_TOOL = 'Edit';
const MULTI_EDIT_TOOL = 'MultiEdit';
const TEXT_ENCODING = 'utf8';
const FAILURE_EXIT = 1;

const NOTE_ENDING = '.md';
const INDEX_NAME = 'MEMORY.md';
const LINE_FEED = '\n';
const CARRIAGE_RETURN_LINE_FEED = '\r\n';
const PIECE_COUNT_AROUND_ONE_PLACE = 2;
const PERSON_LINE = 'Private: person';
const MACHINE_LINE = 'Private: machine';
const PRIVATE_LINES = Object.freeze([PERSON_LINE, MACHINE_LINE]);

const PASS = 'pass';
const DENY = 'deny';
const FAILURE = 'failure';
const JUDGED_CALL = 'judged-call';
const FOUND_PATH = 'found-path';
const WHOLE_TEXT = 'whole-text';
const REPLACEMENTS = 'replacements';
const READ_TEXT = 'read-text';

const STRING_TYPE = 'a string';
const BOOLEAN_TYPE = 'a boolean';
const LIST_TYPE = 'a list';
const OBJECT_TYPE = 'an object';
const TOOL_INPUT_FIELD = 'tool_input';
const PATH_FIELD = 'file_path';
const CONTENT_FIELD = 'content';
const EDITS_FIELD = 'edits';
const NO_JSON_OBJECT = 'the payload is not a JSON object';
const NO_ABSOLUTE_CWD = 'file_path is relative and the payload names no absolute cwd';
const CONFIGURATION_SUBJECT = 'the configuration folder';
const UNREADABLE_NOTE = 'the note could not be read';
const NO_REGULAR_FILE = 'the note is not a regular file';
const NO_UTF8_TEXT = 'the note is not UTF-8 text';

const LINE_BREAKING_CHARACTER = /[\p{Cc}\u2028\u2029]/gu;
const HEXADECIMAL = 16;
const ESCAPE_LENGTH = 4;
const ESCAPE_PADDING = '0';

// The entry can change after its path was resolved: the open follows no link where the platform can refuse one, and waits on no pipe.
const openNoLink = fileConstants.O_RDONLY | fileConstants.O_NOFOLLOW | fileConstants.O_NONBLOCK;

const isPlainObject = (candidate) => candidate !== null && typeof candidate === 'object' && !Array.isArray(candidate);
const isText = (candidate) => typeof candidate === 'string';
const isOptionalBoolean = (candidate) => candidate === undefined || typeof candidate === 'boolean';
const isBlank = (text) => text.trim() === EMPTY_TEXT;

const composePass = () => ({ kind: PASS });
const composeFailure = (reason) => ({ kind: FAILURE, reason });
const composeTypeFailure = (field, type) => composeFailure(`${field} is not ${type}`);
const composeErrorFailure = (description, error) => composeFailure(error?.code === undefined ? description : `${description} (${String(error.code)})`);
const composeCheckFailure = (error) => composeErrorFailure(`the ${CHECK_NAME} failed`, error);

const escapeCharacter = (character) => `\\u${character.charCodeAt(0).toString(HEXADECIMAL).padStart(ESCAPE_LENGTH, ESCAPE_PADDING)}`;
const composeDenyReason = (target) => `${CHECK_NAME}: ${target.replace(LINE_BREAKING_CHARACTER, escapeCharacter)} was not saved. `
  + 'This is a check, not a ban. Project knowledge goes where the kit block of AGENTS.md says. '
  + 'If this note is only about this person or this machine, write it again with one of these two lines, exactly as printed, '
  + `on a line of its own below the frontmatter: "${PERSON_LINE}" or "${MACHINE_LINE}". `
  + `If its knowledge has moved to its home, empty the note and remove its line from ${INDEX_NAME}.`;
const composeDeny = (target) => ({
  kind: DENY,
  output: {
    hookSpecificOutput: {
      hookEventName: HOOK_EVENT_NAME, permissionDecision: DENIED_DECISION, permissionDecisionReason: composeDenyReason(target),
    },
  },
});

const replacementFields = Object.freeze([
  Object.freeze({ field: 'old_string', type: STRING_TYPE, isOfType: isText }),
  Object.freeze({ field: 'new_string', type: STRING_TYPE, isOfType: isText }),
  Object.freeze({ field: 'replace_all', type: BOOLEAN_TYPE, isOfType: isOptionalBoolean }),
]);
const findReplacementFailure = (replacement, fieldPrefix) => {
  const wrongField = replacementFields.find(({ field, isOfType }) => !isOfType(replacement[field]));
  return wrongField === undefined ? undefined : composeTypeFailure(`${fieldPrefix}${wrongField.field}`, wrongField.type);
};
const findElementFailure = (element, index) => {
  const elementName = `${EDITS_FIELD}[${index}]`;
  return isPlainObject(element) ? findReplacementFailure(element, `${elementName}.`) : composeTypeFailure(elementName, OBJECT_TYPE);
};

const readWriteChange = ({ content }) => (isText(content) ? { kind: WHOLE_TEXT, content } : composeTypeFailure(CONTENT_FIELD, STRING_TYPE));
const readEditChange = (toolInput) => findReplacementFailure(toolInput, EMPTY_TEXT) ?? { kind: REPLACEMENTS, edits: [toolInput] };
const readMultiEditChange = ({ edits }) => {
  if (!Array.isArray(edits)) return composeTypeFailure(EDITS_FIELD, LIST_TYPE);
  const elementFailure = edits.map(findElementFailure).find((failure) => failure !== undefined);
  return elementFailure ?? { kind: REPLACEMENTS, edits };
};
const changeReaders = Object.freeze({
  [WRITE_TOOL]: readWriteChange,
  [EDIT_TOOL]: readEditChange,
  [MULTI_EDIT_TOOL]: readMultiEditChange,
});

const findTarget = (path, workingFolder) => {
  if (isAbsolute(path)) return resolve(path);
  return isText(workingFolder) && isAbsolute(workingFolder) ? resolve(workingFolder, path) : undefined;
};

const readCall = (payload) => {
  if (!isPlainObject(payload)) return composeFailure(NO_JSON_OBJECT);
  const { tool_name: toolName, tool_input: toolInput, cwd: workingFolder } = payload;
  if (!Object.keys(changeReaders).includes(toolName)) return composePass();
  if (!isPlainObject(toolInput)) return composeTypeFailure(TOOL_INPUT_FIELD, OBJECT_TYPE);
  const { file_path: path = EMPTY_TEXT } = toolInput;
  if (!isText(path)) return composeTypeFailure(PATH_FIELD, STRING_TYPE);
  if (path === EMPTY_TEXT) return composePass();
  const target = findTarget(path, workingFolder);
  return target === undefined ? composeFailure(NO_ABSOLUTE_CWD) : { kind: JUDGED_CALL, toolName, toolInput, target };
};

const findRealPath = (path, subject) => {
  try {
    return { kind: FOUND_PATH, realPath: resolveRealPath(path) };
  } catch (error) {
    return composeErrorFailure(`${subject} has no real path`, error);
  }
};

const isJudgedNote = (configFolder, realTarget) => {
  const [topFolder, , memoryFolder] = listSegmentsUnder(configFolder, realTarget) ?? [];
  return topFolder === PROJECTS_FOLDER && memoryFolder === MEMORY_FOLDER
    && realTarget.endsWith(NOTE_ENDING) && basename(realTarget) !== INDEX_NAME;
};

const readOpenedNote = (path) => {
  const descriptor = openSync(path, openNoLink);
  try {
    if (!fstatSync(descriptor).isFile()) return composeFailure(NO_REGULAR_FILE);
    const bytes = readFileSync(descriptor);
    return isUtf8(bytes) ? { kind: READ_TEXT, text: bytes.toString(TEXT_ENCODING) } : composeFailure(NO_UTF8_TEXT);
  } finally {
    closeSync(descriptor);
  }
};

const readNote = (path) => {
  try {
    return readOpenedNote(path);
  } catch (error) {
    if (error.code === NO_ENTRY_CODE) return { kind: READ_TEXT, text: EMPTY_TEXT };
    return composeErrorFailure(UNREADABLE_NOTE, error);
  }
};

const unifyLineEnds = (text) => text.replaceAll(CARRIAGE_RETURN_LINE_FEED, LINE_FEED);

const applyReplacement = (text, { old_string: oldString, new_string: newString, replace_all: replacesAll }) => {
  const oldText = unifyLineEnds(oldString);
  const newText = unifyLineEnds(newString);
  if (oldText === EMPTY_TEXT) return text === EMPTY_TEXT ? newText : undefined;
  const pieces = text.split(oldText);
  const isReplayable = pieces.length === PIECE_COUNT_AROUND_ONE_PLACE || (replacesAll === true && pieces.length > PIECE_COUNT_AROUND_ONE_PLACE);
  return isReplayable ? pieces.join(newText) : undefined;
};

const replayEdits = (noteText, edits) => edits.reduce(
  (text, edit) => (text === undefined ? undefined : applyReplacement(text, edit)),
  unifyLineEnds(noteText),
);

const listAddedTexts = (change) => (change.kind === WHOLE_TEXT ? [change.content] : change.edits.map(({ new_string: newText }) => newText));
const holdsPrivateLine = (text) => text.split(LINE_FEED).some((line) => PRIVATE_LINES.includes(line.trimEnd()));
const judgeText = (text, target) => (holdsPrivateLine(text) ? composePass() : composeDeny(target));

const judgeChange = (change, { target, realTarget }) => {
  if (listAddedTexts(change).every(isBlank)) return composePass();
  if (change.kind === WHOLE_TEXT) return judgeText(change.content, target);
  const note = readNote(realTarget);
  if (note.kind === FAILURE) return note;
  const textAfter = replayEdits(note.text, change.edits);
  return textAfter === undefined ? composePass() : judgeText(textAfter, target);
};

const judgeCall = ({ toolName, toolInput, target }, { environment, findHomeFolder }) => {
  const foundTarget = findRealPath(target, PATH_FIELD);
  if (foundTarget.kind === FAILURE) return foundTarget;
  const foundConfigFolder = findRealPath(findConfigFolder(environment, findHomeFolder), CONFIGURATION_SUBJECT);
  if (foundConfigFolder.kind === FAILURE) return foundConfigFolder;
  if (!isJudgedNote(foundConfigFolder.realPath, foundTarget.realPath)) return composePass();
  const change = changeReaders[toolName](toolInput);
  return change.kind === FAILURE ? change : judgeChange(change, { target, realTarget: foundTarget.realPath });
};

export const judgeMemoryNoteWrite = (payload, { environment, findHomeFolder }) => {
  try {
    const call = readCall(payload);
    return call.kind === JUDGED_CALL ? judgeCall(call, { environment, findHomeFolder }) : call;
  } catch (error) {
    return composeCheckFailure(error);
  }
};

// Bytes that are no UTF-8 or no JSON are no payload, which the judge names.
const parsePayload = (payloadBytes) => {
  try {
    return JSON.parse(new TextDecoder(TEXT_ENCODING, { fatal: true }).decode(payloadBytes));
  } catch {
    return undefined;
  }
};

const judgePayloadBytes = (payloadBytes) => judgeMemoryNoteWrite(parsePayload(payloadBytes), {
  environment: process.env, findHomeFolder: homedir,
});
const judgeInput = () => readStreamBytes(process.stdin).then(judgePayloadBytes, composeCheckFailure);

const printOutcome = (outcome) => {
  if (outcome.kind === DENY) process.stdout.write(`${JSON.stringify(outcome.output)}${LINE_FEED}`);
  if (outcome.kind !== FAILURE) return;
  process.stderr.write(`${CHECK_NAME}: ${outcome.reason}${LINE_FEED}`);
  process.exitCode = FAILURE_EXIT;
};

// Node 23, 24.0 and 24.1 have no import.meta.main; there an entry path given to an evaluated text is no program.
const isProgramByPath = ([, entryPath]) => process._eval === undefined && entryPath !== undefined && existsSync(entryPath) && realpathSync(entryPath) === realpathSync(import.meta.filename);

if (import.meta.main ?? isProgramByPath(process.argv)) printOutcome(await judgeInput());
