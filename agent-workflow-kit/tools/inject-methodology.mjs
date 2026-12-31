#!/usr/bin/env node
// The kit block of a deployed AGENTS.md: its finder, composer, judgement and one command.
// Contract: docs/ai/specs/kit/install/entry-pointers.md.

import * as fileSystem from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { AGENT_RULES, CLAUDE_FILE, DECISIONS, HANDOVER, INDEX, RULES_LOCAL } from '../references/scripts/shared/index.mjs';
import { SKILL_NAME } from './commands.mjs';
import { isDirectRun } from './direct-run.mjs';
import {
  AUTONOMY_FRAGMENT_REL, ENGINE_FRAGMENT_REL, EXPECTED_ENGINE_NAME, ORCHESTRATION_FRAGMENT_REL, detectEngine, readEngineFragment, resolveEngineDir,
} from './engine-source.mjs';
import { FAMILY_MEMBERS } from './family-members.mjs';
import { normalizeCanonical } from './orchestration-config.mjs';
import { PRECEDENCE_LINE, ruleThemes, deriveThemePaths } from './project-rules/index.mjs';

const findMember = (memberName) => FAMILY_MEMBERS.find(({ name }) => name === memberName);
const { installed: kitHome } = findMember(SKILL_NAME);
const { npm: enginePackage } = findMember(EXPECTED_ENGINE_NAME);
const engineInstallCommand = `npx ${enginePackage}@latest init`;

export const BLOCK_START = '<!-- workflow:kit:start -->';
export const BLOCK_END = '<!-- workflow:kit:end -->';
export const READ_LINE = `Read \`${INDEX}\` after this file; read \`${AGENT_RULES}\` before any code change.`;
export const PRIVATE_MEMORY_LINE = `Before you save a note to your own memory outside this project, ask whether it is about this project or how to work on it: a rule, a decision or a fact. What is about this person or this machine alone, a fact of the machine that affects the work included, stays in your own memory; split a mixed note first. Everything else, and anything you are unsure about, is project knowledge: save it in the first home here that fits: a code rule or a change to a kit rule that the user asks for, in its theme's file, as the first line of this block says; any other rule on how to work here, in \`${AGENT_RULES}\`; any other ruling of the user, such as what is not built, in \`${DECISIONS}\`; anything else, in the file whose "Update when" in the Memory Map fits.`;
const kitCommandsLine = `\`<kit>\` in a command is the folder of the installed \`agent-workflow-kit\` skill: the value of \`${kitHome.env}\` where it is set and nonempty, else \`${kitHome.default}\`. Run such a command yourself from the project root, with that path typed out whole: absolute, no \`~\`, no variable, and quoted only where it holds a space or another character the shell reads. A command written \`/agent-workflow-kit <command>\` is never a skill call of yours, since only the user can start the skill: where a step of yours needs it, follow \`<kit>/SKILL.md\` for that command yourself, then the mode file it names, \`<kit>\` standing for \`\${CLAUDE_SKILL_DIR}\` in every kit file. Keep the read-only fallback for an unrecognized or ambiguous command and the version check's exemption. Honor a STOP. A current stamp goes straight to the command's own mode. For a recognized command, where the check names another mode, tell the user and start that mode only on their yes. Continue with the command's own mode as far as its own preconditions allow. Before a command of the mode changes a project file, a setting or an installed tool, name every change the mode will make and wait for the user's yes, even where a mode file says no question, unless the user already asked for or approved those very changes; a change you did not name needs a yes of its own, and ask again wherever a kit file asks. Never advise changing the skill's settings.`;
export { kitCommandsLine as KIT_COMMANDS_LINE };
export const MEMORY_IMPORTS = Object.freeze([HANDOVER, AGENT_RULES]);
export const FALLBACK_LINE = 'Claude Code loads the content of the `@` files above at a start in the project root with no dialog, and at a start in a subfolder once its one-time per-repository approval was answered Yes in an interactive session; if their content is not in your context, read each `@` path above from disk before anything else.';
export const SKIP_PREFIX = 'Kit text not supplied by the installed engine:';
export const BLOCK_ROUTE = `text of your own goes outside the two workflow:kit comment lines; a change to a kit rule goes in its theme's file under ${RULES_LOCAL}/`;

const TEXT_ENCODING = 'utf8';
const BYTE_ENCODING = 'latin1';
const EMPTY_TEXT = '';
const LINE_FEED = '\n';
const CARRIAGE_RETURN = '\r';
const CARRIAGE_RETURN_LINE_FEED = `${CARRIAGE_RETURN}${LINE_FEED}`;
const BYTE_ORDER_MARK = '\uFEFF';
const PART_BREAK = `${LINE_FEED}${LINE_FEED}`;
const NOT_FOUND = -1;

const MARKERS = Object.freeze([BLOCK_START, BLOCK_END]);
const FOUND_STATE = 'ok';
const ABSENT_STATE = 'absent';
const MALFORMED_STATE = 'malformed';

// The fence rules of references/scripts/shared/markdown-blocks.mjs, whose door does not export them.
const FENCE_PATTERN = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const BACKTICK = '`';
const parseFence = (line) => {
  const [, run, info] = FENCE_PATTERN.exec(line.trimEnd()) ?? [];
  return run === undefined ? undefined : { character: run[0], length: run.length, info };
};
const parseFenceOpener = (line) => {
  const fence = parseFence(line);
  return fence?.character === BACKTICK && fence.info.includes(BACKTICK) ? undefined : fence;
};
const closesFence = (line, opener) => {
  const fence = parseFence(line);
  return fence?.character === opener.character && fence.length >= opener.length && fence.info.trim() === EMPTY_TEXT;
};
const findFenceEnd = (lines, openerIndex) => {
  const opener = parseFenceOpener(lines[openerIndex]);
  return opener === undefined ? NOT_FOUND : lines.findIndex((line, index) => index > openerIndex && closesFence(line, opener));
};

const listUnfencedLines = (text) => {
  const lines = text.split(LINE_FEED);
  const unfencedLines = [];
  const lastFence = { endIndex: NOT_FOUND };
  for (const [index, line] of lines.entries()) {
    if (index <= lastFence.endIndex) continue;
    lastFence.endIndex = findFenceEnd(lines, index);
    if (lastFence.endIndex === NOT_FOUND) unfencedLines.push({ number: index + 1, content: line });
  }
  return unfencedLines;
};

export const findKitBlock = (text) => {
  const markerLines = listUnfencedLines(text)
    .map(({ number, content }) => ({ number, marker: content.trim() }))
    .filter(({ marker }) => MARKERS.includes(marker));
  if (markerLines.length === 0) return { state: ABSENT_STATE };
  const [first, second] = markerLines;
  const isOnePair = markerLines.length === MARKERS.length && first.marker === BLOCK_START && second.marker === BLOCK_END;
  if (isOnePair) return { state: FOUND_STATE, start: first.number, end: second.number };
  return { state: MALFORMED_STATE, lines: markerLines.map(({ number }) => number) };
};

const ENGINE_FRAGMENTS = Object.freeze([
  Object.freeze({ id: 'methodology', path: ENGINE_FRAGMENT_REL, isRequired: true }),
  Object.freeze({ id: 'orchestration', path: ORCHESTRATION_FRAGMENT_REL, isRequired: false, name: 'the orchestration recipes' }),
  Object.freeze({ id: 'autonomy', path: AUTONOMY_FRAGMENT_REL, isRequired: false, name: 'the autonomy policy' }),
]);
const TABLE_HEAD = Object.freeze(['| Rules theme | Read when |', '|---|---|']);

const describeTheme = (themeName) => `the ${themeName} rules theme`;
const composeSkipLine = (textName) => `${SKIP_PREFIX} ${textName} — refresh it with ${engineInstallCommand}`;
const composeImportLine = (path) => `@${path}`;

export const composeKitBlock = ({ fragments, themes, lacking = [] }) => {
  const fragmentTexts = ENGINE_FRAGMENTS.map(({ id, name }) => (fragments[id] === undefined ? composeSkipLine(name) : normalizeCanonical(fragments[id])));
  const suppliedThemes = themes.filter(({ name }) => !lacking.includes(name))
    .map(({ name, readWhen }) => ({ path: deriveThemePaths(name).effective, readWhen }));
  const tableRows = suppliedThemes.map(({ path, readWhen }) => `| [\`${path}\`](./${path}) | ${readWhen} |`);
  const themeSkipLines = themes.filter(({ name }) => lacking.includes(name)).map(({ name }) => composeSkipLine(describeTheme(name)));
  const importLines = [...MEMORY_IMPORTS, ...suppliedThemes.map(({ path }) => path)].map(composeImportLine);
  return [
    BLOCK_START, PRECEDENCE_LINE, READ_LINE, PRIVATE_MEMORY_LINE, kitCommandsLine, ...fragmentTexts, [...TABLE_HEAD, ...tableRows].join(LINE_FEED),
    ...themeSkipLines, importLines.join(LINE_FEED), FALLBACK_LINE, BLOCK_END,
  ].join(PART_BREAK);
};

const CURRENT_STATUS = 'current';
const WRITTEN_STATUS = 'written';
const INSERTED_STATUS = 'inserted';
const REFUSED_STATUS = 'refused';
const FIRST_LINE_BREAK_PATTERN = /\r?\n/u;

const findLineBreak = (text) => {
  const [lineBreak = LINE_FEED] = FIRST_LINE_BREAK_PATTERN.exec(text) ?? [];
  return lineBreak;
};
const readByteOrderMark = (text) => (text.startsWith(BYTE_ORDER_MARK) ? BYTE_ORDER_MARK : EMPTY_TEXT);
const measureLines = (lines) => lines.reduce((length, line) => length + line.length + LINE_FEED.length, 0);

const cutAtBlock = (text, { found: { state, start, end }, byteOrderMark }) => {
  if (state === ABSENT_STATE) return { above: byteOrderMark, foundBlock: EMPTY_TEXT, below: text.slice(byteOrderMark.length) };
  const lines = text.split(LINE_FEED);
  const blockStart = Math.max(measureLines(lines.slice(0, start - 1)), byteOrderMark.length);
  const lineEnding = lines[end - 1].endsWith(CARRIAGE_RETURN) ? CARRIAGE_RETURN_LINE_FEED : LINE_FEED;
  const blockEnd = measureLines(lines.slice(0, end)) - lineEnding.length;
  return { above: text.slice(0, blockStart), foundBlock: text.slice(blockStart, blockEnd), below: text.slice(blockEnd) };
};

const judgeKitBlock = (text, block) => {
  const found = findKitBlock(text);
  if (found.state === MALFORMED_STATE) return { status: REFUSED_STATUS, lines: found.lines };
  const byteOrderMark = readByteOrderMark(text);
  const lineBreak = findLineBreak(text);
  const convertedBlock = block.replaceAll(LINE_FEED, lineBreak);
  if (found.state === ABSENT_STATE) return { status: INSERTED_STATUS, edit: { found, byteOrderMark, newText: `${convertedBlock}${lineBreak}${lineBreak}` } };
  const { foundBlock } = cutAtBlock(text, { found, byteOrderMark });
  if (normalizeCanonical(foundBlock) === normalizeCanonical(block)) return { status: CURRENT_STATUS };
  return { status: WRITTEN_STATUS, edit: { found, byteOrderMark, newText: convertedBlock } };
};
const applyEdit = (text, { found, byteOrderMark, newText }) => {
  const { above, below } = cutAtBlock(text, { found, byteOrderMark });
  return `${above}${newText}${below}`;
};

export const reconcileKitBlock = (text, block) => {
  const { edit, ...judgement } = judgeKitBlock(text, block);
  return { ...judgement, text: edit === undefined ? text : applyEdit(text, edit) };
};

// One character per byte, so an edit judged on the decoded text cuts the file's own bytes at the same line feeds.
const convertToByteText = (bytes) => bytes.toString(BYTE_ENCODING);
const reconcileKitBytes = (bytes, block) => {
  const { edit, ...judgement } = judgeKitBlock(bytes.toString(TEXT_ENCODING), block);
  if (edit === undefined) return { ...judgement, bytes };
  const [byteOrderMark, newText] = [edit.byteOrderMark, edit.newText].map((part) => convertToByteText(Buffer.from(part, TEXT_ENCODING)));
  const editedText = applyEdit(convertToByteText(bytes), { found: edit.found, byteOrderMark, newText });
  return { ...judgement, bytes: Buffer.from(editedText, BYTE_ENCODING) };
};

const RECONCILE_COMMAND = 'reconcile';
const USAGE_LINE = 'usage: inject-methodology.mjs reconcile <path/to/AGENTS.md>';
const SUCCESS_EXIT = 0;
const REFUSED_EXIT = 1;
const USAGE_EXIT = 2;
const LINE_PREFIX = '[inject-methodology]';
const OUTCOME_LINES = Object.freeze({
  [CURRENT_STATUS]: `${LINE_PREFIX} kit block: already current — nothing to do (zero-diff).`,
  [WRITTEN_STATUS]: `${LINE_PREFIX} kit block: written with the current kit text; ${BLOCK_ROUTE}.`,
  [INSERTED_STATUS]: `${LINE_PREFIX} kit block: added at the start of the file; ${BLOCK_ROUTE}.`,
});
const FALLBACK_NOTE = `${LINE_PREFIX} note: ${FALLBACK_LINE}`;
const composeRefusalLine = (lineNumbers) => `${LINE_PREFIX} kit block refused — the workflow:kit comment lines must be exactly one start line before one end line (found on lines ${lineNumbers.join(', ')}); fix them, then re-run; ${BLOCK_ROUTE}.`;
const composeSkipNote = (textName) => `${LINE_PREFIX} note: ${textName} was not written — the installed engine does not supply it; refresh it with ${engineInstallCommand}.`;
const composeFenceNote = (lineNumber) => `${LINE_PREFIX} note: an unclosed code fence on line ${lineNumber} runs over the kit block's import lines, so Claude Code reads them as code; close it.`;

const ENGINE_HOME = 'engine';
const READ_STATE = 'read';
const STOPPED_STATE = 'stopped';

const readEngineTexts = (locations) => {
  const { dir: engineFolder, source } = resolveEngineDir(locations);
  const isSupplied = (path) => detectEngine(engineFolder, { source, rel: path }).ok;
  const suppliedFragments = ENGINE_FRAGMENTS.filter(({ path, isRequired }) => isRequired || isSupplied(path));
  const lacking = ruleThemes.filter(({ home, template }) => home === ENGINE_HOME && !isSupplied(template)).map(({ name }) => name);
  try {
    const fragmentEntries = suppliedFragments.map(({ id, path }) => [id, readEngineFragment(engineFolder, { source, rel: path })]);
    return { state: READ_STATE, fragments: Object.fromEntries(fragmentEntries), lacking };
  } catch (error) {
    return { state: STOPPED_STATE, stopLine: `${LINE_PREFIX} reconcile STOP — ${error.message}` };
  }
};

const CLAUDE_LEAD = `${LINE_PREFIX} CLAUDE.md is not a symlink to AGENTS.md: automatic loading of the kit block in Claude Code is not guaranteed;`;
const CLAUDE_ABSENT_LINE = `${CLAUDE_LEAD} make CLAUDE.md the link to AGENTS.md.`;
const CLAUDE_MOVE_LINE = `${CLAUDE_LEAD} move its text into AGENTS.md outside the kit block, then make CLAUDE.md the link to AGENTS.md.`;
const ABSENT_CODE = 'ENOENT';
const NO_FILE_CODES = Object.freeze([ABSENT_CODE, 'ENOTDIR', 'ELOOP']);
const MAX_FOLLOWED_LINKS = 40;
const LINK_ENTRY = 'link';
const ABSENT_ENTRY = 'absent';
const OTHER_ENTRY = 'other';

const readEntryKind = async (path, { lstat }) => {
  try {
    const entry = await lstat(path);
    return entry.isSymbolicLink() ? LINK_ENTRY : OTHER_ENTRY;
  } catch (error) {
    if (!NO_FILE_CODES.includes(error.code)) throw error;
    return error.code === ABSENT_CODE ? ABSENT_ENTRY : OTHER_ENTRY;
  }
};

const followLink = async (path, { lstat, readlink, realpath }) => {
  try {
    const linkTarget = await readlink(path);
    // Joined without resolve(): a `..` after a directory link is the native realpath's to follow, as the kernel does.
    const nextPath = isAbsolute(linkTarget) ? linkTarget : `${dirname(path)}/${linkTarget}`;
    // Check the path as written before basename() and join() discard a trailing slash or dot component.
    await lstat(nextPath);
    return join(await realpath(dirname(nextPath)), basename(nextPath));
  } catch (error) {
    if (!NO_FILE_CODES.includes(error.code)) throw error;
    return undefined;
  }
};

const listClaudeLines = async (path, { ownPath, pathReaders, followedLinks = 0 }) => {
  if (path === ownPath) return [];
  const entryKind = await readEntryKind(path, pathReaders);
  if (entryKind === ABSENT_ENTRY && followedLinks === 0) return [CLAUDE_ABSENT_LINE];
  if (entryKind !== LINK_ENTRY) return [CLAUDE_MOVE_LINE];
  const nextPath = await followLink(path, pathReaders);
  if (nextPath === undefined || followedLinks === MAX_FOLLOWED_LINKS) return [CLAUDE_MOVE_LINE];
  return listClaudeLines(nextPath, { ownPath, pathReaders, followedLinks: followedLinks + 1 });
};

const removeAfterFailedWrite = async (temporaryPath, writeError) => {
  try {
    await fileSystem.rm(temporaryPath, { force: true });
  } catch (removalError) {
    throw new Error(`${LINE_PREFIX} the write failed (${writeError.message}), and its temporary file ${temporaryPath} could not be removed (${removalError.message}): remove it by hand`, { cause: writeError });
  }
};
const writeAtomically = async (path, bytes) => {
  const temporaryPath = join(dirname(path), `.${basename(path)}.tmp-${process.pid}-${Date.now()}`);
  try {
    await fileSystem.writeFile(temporaryPath, bytes);
    await fileSystem.rename(temporaryPath, path);
  } catch (writeError) {
    await removeAfterFailedWrite(temporaryPath, writeError);
    throw writeError;
  }
};

const listFenceNotes = (text, block) => {
  const { start } = findKitBlock(text);
  const importLineNumber = start + block.split(LINE_FEED).lastIndexOf(composeImportLine(HANDOVER));
  const opener = listUnfencedLines(text).find(({ content }) => parseFenceOpener(content) !== undefined);
  return opener !== undefined && opener.number < importLineNumber ? [composeFenceNote(opener.number)] : [];
};
const listSkipNotes = ({ fragments, lacking }) => {
  const fragmentNames = ENGINE_FRAGMENTS.filter(({ id }) => fragments[id] === undefined).map(({ name }) => name);
  return [...fragmentNames, ...lacking.map(describeTheme)].map(composeSkipNote);
};

const composeText = (lines) => lines.map((line) => `${line}${LINE_FEED}`).join(EMPTY_TEXT);
const composeAnswer = ({ code, outputLines = [], errorLines = [] }) => ({ code, stdout: composeText(outputLines), stderr: composeText(errorLines) });

const reconcileFile = async (path, { locations, pathReaders }) => {
  const originalBytes = await fileSystem.readFile(path);
  const engineTexts = readEngineTexts(locations);
  if (engineTexts.state === STOPPED_STATE) return composeAnswer({ code: REFUSED_EXIT, errorLines: [engineTexts.stopLine] });
  const { fragments, lacking } = engineTexts;
  const block = composeKitBlock({ fragments, themes: ruleThemes, lacking });
  const judgement = reconcileKitBytes(originalBytes, block);
  if (judgement.status === REFUSED_STATUS) return composeAnswer({ code: REFUSED_EXIT, errorLines: [composeRefusalLine(judgement.lines)] });
  const folder = await pathReaders.realpath(dirname(path));
  const claudeLines = await listClaudeLines(join(folder, CLAUDE_FILE), { ownPath: join(folder, basename(path)), pathReaders });
  const isChanged = judgement.status !== CURRENT_STATUS;
  if (isChanged) await writeAtomically(path, judgement.bytes);
  const fallbackNotes = isChanged ? [FALLBACK_NOTE] : [];
  const notes = [...listSkipNotes(engineTexts), ...fallbackNotes, ...listFenceNotes(judgement.bytes.toString(TEXT_ENCODING), block)];
  return composeAnswer({ code: SUCCESS_EXIT, outputLines: [OUTCOME_LINES[judgement.status], ...notes, ...claudeLines] });
};

export const runCli = async (commandArguments, {
  env = process.env, home = homedir(), lstat = fileSystem.lstat, readlink = fileSystem.readlink, realpath = fileSystem.realpath,
} = {}) => {
  const [command, path, ...extraArguments] = commandArguments;
  if (command !== RECONCILE_COMMAND || path === undefined || extraArguments.length > 0) return composeAnswer({ code: USAGE_EXIT, errorLines: [USAGE_LINE] });
  return reconcileFile(resolve(path), { locations: { env, home }, pathReaders: { lstat, readlink, realpath } });
};

if (isDirectRun(import.meta.url)) {
  const [, , ...commandArguments] = process.argv;
  const { code, stdout, stderr } = await runCli(commandArguments);
  if (stdout) process.stdout.write(stdout);
  if (stderr) process.stderr.write(stderr);
  process.exitCode = code;
}
