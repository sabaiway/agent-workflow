import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, readFileSync, symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import {
  DENIED_ACCESS, NO_PERMISSIONS, makeTemporaryDirectory, skipWhereRootReads,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { HOOKS_DIR } from '../../references/scripts/shared/index.mjs';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';

const HOOK_FILE = 'memory-note-check.mjs';
const HOOK_EVENT = 'PreToolUse';
const WRITE_TOOL = 'Write';
const EDIT_TOOL = 'Edit';
const MULTI_EDIT_TOOL = 'MultiEdit';
const OTHER_TOOL = 'NotebookEdit';
const DENIED_DECISION = 'deny';
const PASS_KIND = 'pass';
const DENY_KIND = 'deny';
const FAILURE_KIND = 'failure';
const NOT_A_TEXT = 42;
const RECURSIVE_OPTIONS = Object.freeze({ recursive: true });
const EVALUATED_MODULE_FLAGS = Object.freeze(['--input-type=module', '--eval']);

const CONFIGURATION_FOLDER = 'configuration';
const PROJECTS_FOLDER = `${CONFIGURATION_FOLDER}/projects`;
const MEMORY_FOLDER = `${PROJECTS_FOLDER}/sample/memory`;
const NOTE = `${MEMORY_FOLDER}/note.md`;
const WORK_FOLDER = 'work';
const LOOP_FOLDER = 'loop';
const LOOP_WITH_LINE_FEED = 'loop\nfolder';
const RELATIVE_NOTE = 'note.md';

const FACT = 'The gate runs before a commit.';
const RULING = 'No work is done twice.';
const ABSENT_TEXT = 'This text stands nowhere.';
const PERSON_LINE = 'Private: person';
const MACHINE_LINE = 'Private: machine';
const BLANK_TEXT = ' \t\r\n';

const hookUrl = new URL(`../../references/hooks/${HOOK_FILE}`, import.meta.url);
const hookSource = fileURLToPath(hookUrl);
const importHook = () => import(hookUrl.href);
const runFile = promisify(execFile);
const invalidText = Buffer.from([0x41, 0xff, 0x0a]);

const composeWriteCall = (content) => ({ tool_name: WRITE_TOOL, tool_input: { content } });
const composeReplacement = (oldText, newText) => ({ old_string: oldText, new_string: newText });
const composeEditCall = (replacement) => ({ tool_name: EDIT_TOOL, tool_input: replacement });
const composeMultiEditCall = (edits) => ({ tool_name: MULTI_EDIT_TOOL, tool_input: { edits } });
const rulingWrite = composeWriteCall(RULING);
const rulingEdit = composeEditCall(composeReplacement(FACT, RULING));

const layNote = (text) => (root) => writeFixtureText(root, { relativePath: NOTE, text });
const layPersonNote = layNote(`${PERSON_LINE}\n${FACT}\n`);
const layFact = layNote(`${FACT}\n`);
const layLink = ({ link, destination }) => (root) => symlinkSync(join(root, destination), join(root, link));

// A row's path is joined as text, so that a ".." segment in it reaches the hook.
const composePayload = (root, { path = NOTE, readFrom, call = rulingWrite, change = {} } = {}) => ({
  hook_event_name: HOOK_EVENT,
  cwd: join(root, readFrom ?? WORK_FOLDER),
  tool_name: call.tool_name,
  tool_input: { file_path: readFrom === undefined ? `${root}/${path}` : path, ...call.tool_input },
  ...change,
});
const makeMemoryRoot = (context) => {
  const root = makeTemporaryDirectory(context);
  for (const folder of [MEMORY_FOLDER, WORK_FOLDER]) mkdirSync(join(root, folder), RECURSIVE_OPTIONS);
  return root;
};
const judgeRow = async (root, row) => {
  const { configurationFolder = CONFIGURATION_FOLDER, findHomeFolder = () => root } = row;
  const { payload = composePayload(root, row), environment = { CLAUDE_CONFIG_DIR: join(root, configurationFolder) } } = row;
  row.lay?.(root);
  const { judgeMemoryNoteWrite } = await importHook();
  return judgeMemoryNoteWrite(payload, { environment, findHomeFolder });
};

const composeDenyOutput = (target) => ({
  hookSpecificOutput: {
    hookEventName: HOOK_EVENT,
    permissionDecision: DENIED_DECISION,
    permissionDecisionReason: `memory note check: ${target} was not saved. This is a check, not a ban. Project knowledge goes where the kit block of AGENTS.md says. If this note is only about this person or this machine, write it again with one of these two lines, exactly as printed, on a line of its own below the frontmatter: "Private: person" or "Private: machine". If its knowledge has moved to its home, empty the note and remove its line from MEMORY.md.`,
  },
});
const composePass = () => ({ kind: PASS_KIND });
const composeDeny = (root, { path = NOTE, target = path }) => ({ kind: DENY_KIND, output: composeDenyOutput(`${root}/${target}`) });
const composeFailure = (root, { reason }) => ({ kind: FAILURE_KIND, reason });

// The judge writes nothing, so the rows that lay nothing share one tree.
const declareCases = (rows, composeExpected) => {
  const sharedRoot = makeMemoryRoot({ after });
  for (const row of rows) {
    it(row.name, async (context) => {
      if (skipWhereRootReads(context, row)) return;
      const root = row.lay === undefined ? sharedRoot : makeMemoryRoot(context);
      assert.deepEqual(await judgeRow(root, row), composeExpected(root, row));
    });
  }
};

const notesOfMemory = [
  { name: 'a note in the memory folder is denied, neither passed nor given another reason, field or target' },
  { name: 'a note two folders below it is denied, not only a direct child', path: `${MEMORY_FOLDER}/topics/builds/note.md` },
  {
    name: 'a relative path is read against the cwd of the payload, not of the process', readFrom: PROJECTS_FOLDER,
    path: 'sample/memory/note.md', target: NOTE,
  },
  {
    name: 'a ".." segment is taken out as text, not after the link before it is followed', target: NOTE,
    path: `${CONFIGURATION_FOLDER}/elsewhere/../projects/sample/memory/note.md`,
    lay: layLink({ link: `${CONFIGURATION_FOLDER}/elsewhere`, destination: WORK_FOLDER }),
  },
  {
    name: 'a relative path through an outside link into the folder is judged where it points, not by its text, and printed as it stood before the link, not as its real path',
    readFrom: WORK_FOLDER, path: 'notes/note.md', target: `${WORK_FOLDER}/notes/note.md`,
    lay: layLink({ link: `${WORK_FOLDER}/notes`, destination: MEMORY_FOLDER }),
  },
  {
    name: 'each control character, U+2028 and U+2029 of a name is printed as an escape of four lowercase digits, not only the first',
    path: `${MEMORY_FOLDER}/one\ntwo\u009bthree\u2028four\u2029five.md`, target: `${MEMORY_FOLDER}/one\\u000atwo\\u009bthree\\u2028four\\u2029five.md`,
  },
];
const otherTargets = [
  { name: 'a folder beside it whose name begins alike passes, no prefix being compared', path: `${PROJECTS_FOLDER}/sample/memory-notes/note.md` },
  { name: 'a memory folder one segment too high passes, not found by a look for a memory segment anywhere', path: `${PROJECTS_FOLDER}/memory/note.md` },
  { name: 'a memory folder one segment too low passes, not found by a look for a memory segment anywhere', path: `${PROJECTS_FOLDER}/sample/nested/memory/note.md` },
  { name: 'a .txt in the folder passes, not taken by a look at the folder alone', path: `${MEMORY_FOLDER}/note.txt` },
  { name: 'a .MD in the folder passes, its ending not lowered before the comparison', path: `${MEMORY_FOLDER}/note.MD` },
  {
    name: 'a link inside the folder that points out of it is judged where it points and passes, not by its text', path: `${MEMORY_FOLDER}/outside/note.md`,
    lay: layLink({ link: `${MEMORY_FOLDER}/outside`, destination: WORK_FOLDER }),
  },
  { name: 'another tool passes, not judged by its fields, which are those of a Write', change: { tool_name: OTHER_TOOL } },
  { name: 'a tool name that is a number is another tool, not a failure', change: { tool_name: NOT_A_TEXT } },
  { name: 'a call with no path passes, not a failure of its type', change: { tool_input: { content: RULING } } },
  {
    name: 'an empty path passes, not a relative one that lacks its cwd',
    change: { cwd: undefined, tool_input: { file_path: EMPTY_TEXT, content: RULING } },
  },
];

describe('spec:memory-note-check/S1 which file is a memory note', () => {
  declareCases(notesOfMemory, composeDeny);
  declareCases(otherTargets, composePass);
});

const indexFiles = [
  { name: 'MEMORY.md in the memory folder passes, not denied as any other note with no line', path: `${MEMORY_FOLDER}/MEMORY.md` },
  { name: 'MEMORY.md in a folder below it passes, not only the top one', path: `${MEMORY_FOLDER}/topics/MEMORY.md` },
  { name: 'MEMORY.md passes before its fields are checked, not a failure of its numeric content', path: `${MEMORY_FOLDER}/MEMORY.md`, call: composeWriteCall(NOT_A_TEXT) },
];
const NEAR_INDEX_FILES = [
  { name: 'memory.md is denied, the index being named by its exact case', path: `${MEMORY_FOLDER}/memory.md` },
  { name: 'OLD-MEMORY.md is denied, the index being named by its whole name', path: `${MEMORY_FOLDER}/OLD-MEMORY.md` },
];

describe('spec:memory-note-check/S2 the index of the notes', () => {
  declareCases(indexFiles, composePass);
  declareCases(NEAR_INDEX_FILES, composeDeny);
});

const layInvalidNote = layNote(invalidText);
const writesOfNoText = [
  { name: 'an empty content passes, not denied for the line it lacks', call: composeWriteCall(EMPTY_TEXT) },
  { name: 'a content of white space alone passes, not only an empty one', call: composeWriteCall(BLANK_TEXT) },
  {
    name: 'an Edit with a blank new text passes, the text of the note deciding nothing', lay: layInvalidNote,
    call: composeEditCall(composeReplacement(FACT, BLANK_TEXT)),
  },
  {
    name: 'a MultiEdit whose every new text is blank passes, the text of the note deciding nothing', lay: layInvalidNote,
    call: composeMultiEditCall([composeReplacement(FACT, EMPTY_TEXT), composeReplacement(RULING, BLANK_TEXT)]),
  },
  { name: 'an empty list of edits passes, the text of the note deciding nothing', lay: layInvalidNote, call: composeMultiEditCall([]) },
];
const partlyBlankEdits = [
  {
    name: 'a blank edit beside a filled one is replayed too, neither excusing the call nor left out of the text after it',
    lay: layPersonNote,
    call: composeMultiEditCall([composeReplacement(PERSON_LINE, EMPTY_TEXT), composeReplacement(FACT, RULING)]),
  },
];

describe('spec:memory-note-check/S3 a write that adds no text', () => {
  declareCases(writesOfNoText, composePass);
  declareCases(partlyBlankEdits, composeDeny);
});

const REPLACE_ALL = Object.freeze({ replace_all: true });
const layTwoLines = layNote(`${PERSON_LINE}\n${FACT}\n${PERSON_LINE}\n`);
const lineRemoval = composeReplacement(PERSON_LINE, RULING);
const literalReplacement = composeReplacement(`${FACT}\n`, `$&${PERSON_LINE}\n`);
const layLiteralNote = layNote(`${FACT}\n${RULING}\n`);
const declaredAfterReplay = [
  {
    name: 'an Edit that adds a text without the line to a note with it passes, the added text not judged alone',
    lay: layPersonNote, call: rulingEdit,
  },
  {
    name: 'an Edit that completes the line passes, neither the old text nor the added one holding it alone',
    lay: layNote('Private: team\n'), call: composeEditCall(composeReplacement('team', 'person')),
  },
];
const undeclaredAfterReplay = [
  { name: 'a Write is judged by its content, not by the line in the file it replaces', lay: layNote(`${PERSON_LINE}\n`) },
  {
    name: 'an Edit that takes the line out while adding a text is denied, the old file not judged',
    lay: layPersonNote, call: composeEditCall(lineRemoval),
  },
  {
    name: 'the edits of a MultiEdit apply in order, each over what the one before it left, not over the first text', lay: layFact,
    call: composeMultiEditCall([composeReplacement(FACT, `${FACT}\n${PERSON_LINE}`), lineRemoval]),
  },
  {
    name: 'a "$&" before the text of the line stays literal and does not become the old text with its line end',
    lay: layLiteralNote, call: composeEditCall(literalReplacement),
  },
  {
    name: 'a "$&" stays literal under replace_all too, not handed on as a pattern', lay: layLiteralNote,
    call: composeEditCall({ ...literalReplacement, ...REPLACE_ALL }),
  },
  { name: 'replace_all takes the line out at both places, not at the first alone', lay: layTwoLines, call: composeEditCall({ ...lineRemoval, ...REPLACE_ALL }) },
  {
    name: 'replace_all of an element of edits is read from that element, not from tool_input alone', lay: layTwoLines,
    call: composeMultiEditCall([{ ...lineRemoval, ...REPLACE_ALL }]),
  },
  {
    name: 'an old text found again only by overlapping itself occurs once and is replaced, not counted as two places', lay: layNote('=====\n'),
    call: composeEditCall(composeReplacement('===', RULING)),
  },
  { name: 'an empty old text over an absent file gives the new text, not held for one that cannot be replayed', call: composeEditCall(composeReplacement(EMPTY_TEXT, RULING)) },
  {
    name: 'an empty old text over an empty file gives the new text, not held for one that cannot be replayed', lay: layNote(EMPTY_TEXT),
    call: composeEditCall(composeReplacement(EMPTY_TEXT, RULING)),
  },
  {
    name: 'a file with CR LF ends is replayed by an old text with LF, not held for absent by a comparison of the raw texts', lay: layNote(`${PERSON_LINE}\r\n${FACT}\r\n`),
    call: composeEditCall(composeReplacement(`${PERSON_LINE}\n${FACT}`, RULING)),
  },
  {
    name: 'a file with LF ends is replayed by an old text with CR LF, not held for absent by a comparison of the raw texts', lay: layPersonNote,
    call: composeEditCall(composeReplacement(`${PERSON_LINE}\r\n${FACT}`, RULING)),
  },
];

describe('spec:memory-note-check/S4 the text after the write', () => {
  declareCases(declaredAfterReplay, composePass);
  declareCases(undeclaredAfterReplay, composeDeny);
});

const mapContentToCall = ({ name, content }) => ({ name, call: composeWriteCall(content) });
const declaringNotes = [
  { name: 'the person line alone passes, the machine one not being the only one known', content: `${PERSON_LINE}\n` },
  { name: 'the machine line alone passes, not only the person one', content: `${MACHINE_LINE}\n` },
  { name: 'the line with trailing blanks passes amid the text, neither the raw line nor the whole text compared', content: `${FACT}\n${PERSON_LINE} \t\n${RULING}\n` },
  { name: 'the line with a CR at its end passes, the CR not compared as a part of it', content: `${FACT}\r\n${MACHINE_LINE}\r\n${RULING}\r\n` },
  { name: 'the last line with no line end passes, not missed by a pattern that needs one', content: `${FACT}\n${MACHINE_LINE}` },
].map(mapContentToCall);
const undeclaringNotes = [
  { name: 'a leading blank is denied, trailing white space alone being left off', content: ` ${PERSON_LINE}\n` },
  { name: 'another case is denied, not taken by a comparison without case', content: 'Private: Person\n' },
  { name: 'a word that is neither of the two is denied, not taken by a pattern of any word', content: 'Private: team\n' },
  { name: 'a third word after the line is denied, its beginning being no proof', content: `${PERSON_LINE} only\n` },
  { name: 'the line inside a sentence is denied, not found by a search of the whole text', content: `Write ${PERSON_LINE} in the note.\n` },
  { name: '"Private:" alone is denied, not taken by a look at the field name', content: 'Private:\n' },
].map(mapContentToCall);

describe('spec:memory-note-check/S5 the line that declares a note private', () => {
  declareCases(declaringNotes, composePass);
  declareCases(undeclaringNotes, composeDeny);
});

const unreplayableEdits = [
  { name: 'an old text that is absent passes, the unchanged text not judged', lay: layFact, call: composeEditCall(composeReplacement(ABSENT_TEXT, RULING)) },
  { name: 'an old text that occurs twice without replace_all passes, the first not replaced', lay: layNote(`${FACT}\n${FACT}\n`), call: rulingEdit },
  { name: 'an empty old text over a file with text passes, nothing put before that text', lay: layFact, call: composeEditCall(composeReplacement(EMPTY_TEXT, RULING)) },
  { name: 'a filled old text over an absent file passes, not a failure to read it', call: rulingEdit },
  {
    name: 'a MultiEdit with one edit that cannot be replayed passes whole, that edit not skipped', lay: layFact,
    call: composeMultiEditCall([composeReplacement(FACT, RULING), composeReplacement(ABSENT_TEXT, RULING)]),
  },
];

describe('spec:memory-note-check/S6 a replacement that cannot be replayed', () => {
  declareCases(unreplayableEdits, composePass);
});

const RELATIVE_PATH_REASON = 'file_path is relative and the payload names no absolute cwd';
const RELATIVE_INPUT = { file_path: RELATIVE_NOTE, content: RULING };
const failLookup = () => {
  throw new Error(RULING);
};
const failLookupWithNumericCode = () => {
  throw Object.assign(new Error(RULING), { code: NOT_A_TEXT });
};
const failures = [
  { name: 'a payload that is a list is no object, not taken for one by typeof', payload: [], reason: 'the payload is not a JSON object' },
  { name: 'a tool_input that is null is named, not taken for an object by typeof', change: { tool_input: null }, reason: 'tool_input is not an object' },
  {
    name: 'a file_path that is a number is named, not taken for an absent one', reason: 'file_path is not a string',
    change: { tool_input: { file_path: NOT_A_TEXT, content: RULING } },
  },
  {
    name: 'a relative path with no cwd is not read against the folder of the process', reason: RELATIVE_PATH_REASON,
    change: { cwd: undefined, tool_input: RELATIVE_INPUT },
  },
  { name: 'a relative cwd is no cwd, not read against the folder of the process', reason: RELATIVE_PATH_REASON, change: { cwd: WORK_FOLDER, tool_input: RELATIVE_INPUT } },
  {
    name: 'a home lookup that throws with no code gives no parenthesis and not its message', environment: {},
    findHomeFolder: failLookup, reason: 'the memory note check failed',
  },
  {
    name: 'a home lookup that throws gives its code, a numeric one not left out, both environment names being relative and neither taken',
    environment: { CLAUDE_CONFIG_DIR: CONFIGURATION_FOLDER, HOME: WORK_FOLDER }, findHomeFolder: failLookupWithNumericCode,
    reason: 'the memory note check failed (42)',
  },
  {
    name: 'a path through a link loop is named by its code, the path and its line feed not printed', path: `${LOOP_WITH_LINE_FEED}/note.md`,
    lay: layLink({ link: LOOP_WITH_LINE_FEED, destination: LOOP_WITH_LINE_FEED }), reason: 'file_path has no real path (ELOOP)',
  },
  {
    name: 'a configuration folder that is a link loop is not taken for one that holds no note', configurationFolder: LOOP_FOLDER,
    lay: layLink({ link: LOOP_FOLDER, destination: LOOP_FOLDER }), reason: 'the configuration folder has no real path (ELOOP)',
  },
  { name: 'a content that is a number is named, not turned into a text and denied', call: composeWriteCall(NOT_A_TEXT), reason: 'content is not a string' },
  { name: 'an edits that is one edit and no list is named, not taken for a list of one', call: composeMultiEditCall(composeReplacement(FACT, RULING)), reason: 'edits is not a list' },
  { name: 'an element of edits that is null is named by its index, not a failure with no name', call: composeMultiEditCall([null]), reason: 'edits[0] is not an object' },
  {
    name: 'an old_string that is missing is named before a new_string of the wrong type', call: composeEditCall({ new_string: NOT_A_TEXT }),
    reason: 'old_string is not a string',
  },
  {
    name: 'a replace_all that is a string is named, a blank new text not excusing it', reason: 'replace_all is not a boolean',
    call: composeEditCall({ ...composeReplacement(FACT, EMPTY_TEXT), replace_all: 'true' }),
  },
  {
    name: 'a second edit of the wrong shape is named, the first that cannot be replayed not ending the check', lay: layFact,
    call: composeMultiEditCall([composeReplacement(ABSENT_TEXT, RULING), { old_string: FACT }]), reason: 'edits[1].new_string is not a string',
  },
  {
    name: 'a folder in the place of the note is no regular file, not named by the code of a failed read', lay: (root) => mkdirSync(join(root, NOTE)), call: rulingEdit,
    reason: 'the note is not a regular file',
  },
  {
    name: 'a note with no read permission is not taken for an absent one', access: DENIED_ACCESS, call: rulingEdit,
    reason: 'the note could not be read (EACCES)',
    lay: (root) => {
      layFact(root);
      chmodSync(join(root, NOTE), NO_PERMISSIONS);
    },
  },
  {
    name: 'a note that is not UTF-8 is not read with its bytes replaced', lay: layInvalidNote, call: rulingEdit,
    reason: 'the note is not UTF-8 text',
  },
];

describe('spec:memory-note-check/S7 each failure and its reason', () => {
  declareCases(failures, composeFailure);
});

const FAILURE_EXIT = 1;
const runWiredHook = async (root, input) => {
  const { MEMORY_NOTE_HOOK_COMMAND: wiredCommand } = await import('./index.mjs');
  mkdirSync(join(root, HOOKS_DIR), RECURSIVE_OPTIONS);
  symlinkSync(hookSource, join(root, HOOKS_DIR, HOOK_FILE));
  const { status, stdout, stderr } = spawnSync(wiredCommand, {
    shell: true, input, cwd: join(root, WORK_FOLDER), encoding: TEXT_ENCODING,
    env: { PATH: dirname(process.execPath), CLAUDE_PROJECT_DIR: root, CLAUDE_CONFIG_DIR: join(root, CONFIGURATION_FOLDER) },
  });
  return { status, stdout, stderr };
};

describe('spec:memory-note-check/S9 the hook file as its wired command runs it', () => {
  it('a note with no line prints the one deny object on standard output, not on standard error, and exits 0, its folder found by the environment of the run, not without it', async (context) => {
    const root = makeMemoryRoot(context);
    const { status, stdout, stderr } = await runWiredHook(root, JSON.stringify(composePayload(root)));
    assert.deepEqual({ status, stderr }, { status: SUCCESS_EXIT, stderr: EMPTY_TEXT });
    assert.deepEqual(JSON.parse(stdout), composeDenyOutput(`${root}/${NOTE}`));
  });

  it('a payload that is no JSON fails with one line that does not repeat the text of the note', async (context) => {
    assert.deepEqual(await runWiredHook(makeMemoryRoot(context), RULING), {
      status: FAILURE_EXIT, stdout: EMPTY_TEXT, stderr: `memory note check: the payload is not a JSON object${LINE_FEED}`,
    });
  });

  it('a payload of another tool prints nothing, not the answer of a pass, and exits 0', async (context) => {
    const root = makeMemoryRoot(context);
    const input = JSON.stringify(composePayload(root, { change: { tool_name: OTHER_TOOL } }));
    assert.deepEqual(await runWiredHook(root, input), { status: SUCCESS_EXIT, stdout: EMPTY_TEXT, stderr: EMPTY_TEXT });
  });
});

const IMPORT_TIMEOUT_MILLISECONDS = 20_000;
const IMPORT_SPECIFIER = /\b(?:from|import)\s*\(?\s*["']([^"']+)["']/gu;
const BUILT_IN_PREFIX = 'node:';

describe('spec:memory-note-check/S10 the hook file taken as a module', () => {
  it('imported alone from an empty folder, its own path as the first argument, it neither misses a relative import, nor runs and prints, nor reads an open standard input', async (context) => {
    const directory = makeTemporaryDirectory(context);
    const hook = join(directory, HOOK_FILE);
    cpSync(hookSource, hook);
    const program = `await import(${JSON.stringify(pathToFileURL(hook).href)});`;
    const output = await runFile(process.execPath, [...EVALUATED_MODULE_FLAGS, program, hook], {
      cwd: directory, env: {}, timeout: IMPORT_TIMEOUT_MILLISECONDS,
    });
    assert.deepEqual({ ...output }, { stdout: EMPTY_TEXT, stderr: EMPTY_TEXT });
  });

  it('each of its imports is written with "node:", a built-in without it resolving all the same', () => {
    const specifiers = [...readFileSync(hookSource, TEXT_ENCODING).matchAll(IMPORT_SPECIFIER)].map(([, specifier]) => specifier);
    const otherSpecifiers = specifiers.filter((specifier) => !specifier.startsWith(BUILT_IN_PREFIX));
    assert.deepEqual({ importsAny: specifiers.length > 0, otherSpecifiers }, { importsAny: true, otherSpecifiers: [] });
  });

  it('it exports exactly judgeMemoryNoteWrite, no second name beside it', async () => {
    assert.deepEqual(Object.keys(await importHook()), ['judgeMemoryNoteWrite']);
  });
});
