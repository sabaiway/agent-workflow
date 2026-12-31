// The engine fixture, the contract's own texts and the expected kit block, shared by the kit block suites and by the
// suites of other modules that need an engine; it holds no case. Contract: docs/ai/specs/kit/install/entry-pointers.md.
import { AsyncResource } from 'node:async_hooks';
import { after } from 'node:test';
import { chmodSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EMPTY_TEXT, LINE_FEED, SPACE, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { NO_PERMISSIONS, removeDirectory } from '../../../scripts/testing/repository-builders/index.mjs';
import { AGENTS_FILE, CLAUDE_FILE } from '../../references/scripts/shared/index.mjs';
import { BARE_INVOCATION, routeInvocation } from '../commands.mjs';
import { EXPECTED_MEMORY_NAME } from '../delegation.mjs';
import { ENGINE_ENV, EXPECTED_ENGINE_NAME } from '../engine-source.mjs';
import { runCli } from '../inject-methodology.mjs';
import { PRECEDENCE_LINE, deriveThemePaths, ruleThemes } from '../project-rules/index.mjs';

export const INSTALL = 'npx @sabaiway/agent-workflow-engine@latest init';
export const FENCE = '```';
export const LENS_THEME = 'lens';
export const LENS_FILE = 'references/rules/lens.md';
export const PARTS = Object.freeze([
  Object.freeze({ id: 'methodology', file: 'references/methodology-slot.md', text: '> **Workflow methodology (fixture)** — plan, execute, review.' }),
  Object.freeze({ id: 'orchestration', file: 'references/orchestration-slot.md', text: '> **Orchestration recipes (fixture)** — pick one with `/agent-workflow-kit recipes`.', name: 'the orchestration recipes' }),
  Object.freeze({ id: 'autonomy', file: 'references/autonomy-slot.md', text: '> **Autonomy policy (fixture)** — read `docs/ai/autonomy.json` at session start.\n> Its second line.', name: 'the autonomy policy' }),
]);

// What the contract states, written out here once for the module's suites, never taken from the module.
export const START_MARKER = '<!-- workflow:kit:start -->';
export const END_MARKER = '<!-- workflow:kit:end -->';
export const READ_LINE = 'Read `docs/ai/index.md` after this file; read `docs/ai/agent_rules.md` before any code change.';
export const PRIVATE_MEMORY_LINE = 'Before you save a note to your own memory outside this project, ask whether it is about this project or how to work on it: a rule, a decision or a fact. What is about this person or this machine alone, a fact of the machine that affects the work included, stays in your own memory; split a mixed note first. Everything else, and anything you are unsure about, is project knowledge: save it in the first home here that fits: a code rule or a change to a kit rule that the user asks for, in its theme\'s file, as the first line of this block says; any other rule on how to work here, in `docs/ai/agent_rules.md`; any other ruling of the user, such as what is not built, in `docs/ai/decisions.md`; anything else, in the file whose "Update when" in the Memory Map fits.';
export const KIT_COMMANDS_LINE = '`<kit>` in a command is the folder of the installed `agent-workflow-kit` skill: the value of `AGENT_WORKFLOW_KIT_DIR` where it is set and nonempty, else `~/.claude/skills/agent-workflow-kit`. Run such a command yourself from the project root, with that path typed out whole: absolute, no `~`, no variable, and quoted only where it holds a space or another character the shell reads. A command written `/agent-workflow-kit <command>` is never a skill call of yours, since only the user can start the skill: where a step of yours needs it, follow `<kit>/SKILL.md` for that command yourself, then the mode file it names, `<kit>` standing for `${CLAUDE_SKILL_DIR}` in every kit file. Keep the read-only fallback for an unrecognized or ambiguous command and the version check\'s exemption. Honor a STOP. A current stamp goes straight to the command\'s own mode. For a recognized command, where the check names another mode, tell the user and start that mode only on their yes. Continue with the command\'s own mode as far as its own preconditions allow. Before a command of the mode changes a project file, a setting or an installed tool, name every change the mode will make and wait for the user\'s yes, even where a mode file says no question, unless the user already asked for or approved those very changes; a change you did not name needs a yes of its own, and ask again wherever a kit file asks. Never advise changing the skill\'s settings.';
export const MEMORY_PATHS = Object.freeze(['docs/ai/handover.md', 'docs/ai/agent_rules.md']);
export const FALLBACK_LINE = 'Claude Code loads the content of the `@` files above at a start in the project root with no dialog, and at a start in a subfolder once its one-time per-repository approval was answered Yes in an interactive session; if their content is not in your context, read each `@` path above from disk before anything else.';
export const SKIP_PREFIX = 'Kit text not supplied by the installed engine:';
export const BLOCK_ROUTE = "text of your own goes outside the two workflow:kit comment lines; a change to a kit rule goes in its theme's file under docs/ai/rules/local/";

export const LINE_PREFIX = '[inject-methodology]';
export const BYTE_ORDER_MARK = '\uFEFF';
export const PART_BREAK = '\n\n';
const TABLE_HEAD = '| Rules theme | Read when |\n|---|---|';
const ENGINE_HOME = 'engine';
const ENGINE_KIND = 'methodology-engine';
const MANIFEST_FILE = 'capability.json';
const SKILL_FILE = 'SKILL.md';
const MANIFEST_INDENT = 2;
const KIT_ROOT_PATH = '../../';
const MODES_FOLDER = 'references/modes';
const KIT_PLACEHOLDER = '<kit>/';
const BACKTICK = '`';
const PATH_SEPARATOR = '/';
const CODE_SPAN = /(`[^`]*`)/u;
const PARENT_FOLDER = '..';
const COMMAND_PATTERN = /(?<![\w.~}-])\/agent-workflow-kit(?![\w@/-])(?: \s*([^\s`'"]+))?/gu;
const KIT_PATH_PATTERN = /<kit>\/([^\s`'"]*)/gu;
const TRAILING_PUNCTUATION = /[.:!?…()[\],;]+$/u;
const LINE_WRAP = /\s*\n\s*(?:>\s*)*/gu;
const MARKDOWN_MARK = /[*`]|(?<!\w)_+|_+(?!\w)/gu;
const WHITESPACE_RUN = /\s+/gu;

export const kitRoot = fileURLToPath(new URL(KIT_ROOT_PATH, import.meta.url));
export const repositoryEngine = join(kitRoot, PARENT_FOLDER, EXPECTED_ENGINE_NAME);
export const repositoryMemory = join(kitRoot, PARENT_FOLDER, EXPECTED_MEMORY_NAME);
const lensText = ['---', 'maxLines: 80', '---', '', '# Planning, review and process-fidelity invariants', '', PRECEDENCE_LINE, '', '- A lens bullet.', ''].join(LINE_FEED);
const omittableIds = Object.freeze({ ...Object.fromEntries(PARTS.map(({ file, id }) => [file, id])), [LENS_FILE]: LENS_THEME });

// Bound to the file's own context: a removal registered inside a `before` hook would otherwise run as that hook ends.
const registerAtFileEnd = AsyncResource.bind(after);
export const makeTemporaryFolder = (prefix) => {
  const folder = mkdtempSync(join(tmpdir(), prefix));
  registerAtFileEnd(() => removeDirectory(folder));
  return folder;
};
const homeFolder = makeTemporaryFolder('kit-block-home-');
export const absentEngine = join(makeTemporaryFolder('kit-block-none-'), 'absent-engine');
export { LINE_FEED as LF, absentEngine as NO_ENGINE, makeTemporaryFolder as tempDir };

export const composeDocument = (...lines) => lines.join(LINE_FEED) + LINE_FEED;
// The fixture's form of a fragment: blank lines round it, which the block must not carry.
export const padFragment = (text) => `${LINE_FEED}${text}${PART_BREAK}`;

// makeEngine({ omit, files, unreadable, kind }) → a valid engine folder; omit drops a part id or 'lens', files
// replaces a file's text by its path, unreadable makes a present file unreadable, kind breaks the manifest.
export const makeEngine = ({ omit = [], files = {}, unreadable = [], kind = ENGINE_KIND } = {}) => {
  const folder = makeTemporaryFolder('kit-block-engine-');
  const manifest = { family: 'agent-workflow', schema: 1, name: EXPECTED_ENGINE_NAME, kind, version: '1.0.0', available: true, provides: ['plan'], roles: {} };
  writeFileSync(join(folder, MANIFEST_FILE), JSON.stringify(manifest, null, MANIFEST_INDENT));
  writeFileSync(join(folder, SKILL_FILE), composeDocument('---', `name: ${EXPECTED_ENGINE_NAME}`, 'metadata:', "  version: '1.0.0'", '---', '# engine'));
  const fragmentTexts = Object.fromEntries(PARTS.map(({ file, text }) => [file, padFragment(text)]));
  const laidTexts = Object.entries({ ...fragmentTexts, [LENS_FILE]: lensText, ...files })
    .filter(([relativePath]) => !omit.includes(omittableIds[relativePath] ?? relativePath));
  for (const [relativePath, text] of laidTexts) {
    const path = join(folder, relativePath);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
    if (unreadable.includes(relativePath)) chmodSync(path, NO_PERMISSIONS);
  }
  return folder;
};

// The two lines a text the engine does not supply leaves behind: one in the block, one in the run's output.
export const composeSkipLine = (name) => `${SKIP_PREFIX} ${name} — refresh it with ${INSTALL}`;
export const composeNoteLine = (name) => `${LINE_PREFIX} note: ${name} was not written — the installed engine does not supply it; refresh it with ${INSTALL}.`;

// composeExpectedBlock({ omit, texts }) → the whole block the contract states over makeEngine({ omit }); texts
// replaces a fragment's text by its id.
export const composeExpectedBlock = ({ omit = [], texts = {} } = {}) => {
  const isSupplied = (theme) => theme.home !== ENGINE_HOME || !omit.includes(theme.name);
  const suppliedThemes = ruleThemes.filter(isSupplied).map(({ name, readWhen }) => ({ path: deriveThemePaths(name).effective, readWhen }));
  const fragments = PARTS.map(({ id, name, text }) => (omit.includes(id) ? composeSkipLine(name) : texts[id] ?? text));
  const table = [TABLE_HEAD, ...suppliedThemes.map(({ path, readWhen }) => `| [\`${path}\`](./${path}) | ${readWhen} |`)].join(LINE_FEED);
  const themeSkips = ruleThemes.filter((theme) => !isSupplied(theme)).map(({ name }) => composeSkipLine(`the ${name} rules theme`));
  const importPart = [...MEMORY_PATHS, ...suppliedThemes.map(({ path }) => path)].map((path) => `@${path}`).join(LINE_FEED);
  return [
    START_MARKER, PRECEDENCE_LINE, READ_LINE, PRIVATE_MEMORY_LINE, KIT_COMMANDS_LINE, ...fragments, table, ...themeSkips, importPart,
    FALLBACK_LINE, END_MARKER,
  ].join(PART_BREAK);
};
export const composeInsertedFile = (text, options) => `${composeExpectedBlock(options)}${PART_BREAK}${text}`;

// The engine of every run that names none: a run only reads it.
const defaultEngine = makeEngine();

// reconcile(text, options) → the run's result, the file's path and final text, and the names beside it; hasClaudeLink
// lays the relative CLAUDE.md link where none stands, targetArgument is the path the command is given.
export const reconcile = async (text, {
  engine = defaultEngine, path = join(makeTemporaryFolder('kit-block-'), AGENTS_FILE), hasClaudeLink = true, targetArgument = path, dependencies = {},
} = {}) => {
  writeFileSync(path, text);
  const claudePath = join(dirname(path), CLAUDE_FILE);
  if (hasClaudeLink && !lstatSync(claudePath, { throwIfNoEntry: false })) symlinkSync(basename(path), claudePath);
  const answer = await runCli(['reconcile', targetArgument], { env: { [ENGINE_ENV]: engine }, home: homeFolder, ...dependencies });
  return { ...answer, path, after: readFileSync(path, TEXT_ENCODING), names: readdirSync(dirname(path)).sort() };
};

const joinWrappedLines = (text) => text.replace(LINE_WRAP, SPACE);
export const foldMarkdown = (text) => joinWrappedLines(text).replace(MARKDOWN_MARK, EMPTY_TEXT).replace(WHITESPACE_RUN, SPACE);

// listUnfollowableReferences(text, kitFolder) → what of text an agent cannot follow, empty when it can follow all:
// each kit command not routed to the mode of its own first word, or whose mode file kitFolder lacks, and each
// `<kit>/` path that is no file of kitFolder or takes a `..` step. Punctuation inside a code span is part of the word.
export const listUnfollowableReferences = (text, kitFolder = kitRoot) => {
  const segments = joinWrappedLines(text).split(CODE_SPAN);
  const readWord = (segment, word) => (segment.startsWith(BACKTICK) ? word : word.replace(TRAILING_PUNCTUATION, EMPTY_TEXT));
  const listMatched = (pattern) => segments.flatMap((segment) => [...segment.matchAll(pattern)].map(([, word = EMPTY_TEXT]) => readWord(segment, word)));
  const isKitFile = (path) => !path.split(PATH_SEPARATOR).includes(PARENT_FOLDER)
    && statSync([kitFolder, path].join(PATH_SEPARATOR), { throwIfNoEntry: false })?.isFile() === true;
  const isFollowable = (word) => routeInvocation(word) === word && isKitFile(`${MODES_FOLDER}/${word}.md`);
  const commands = listMatched(COMMAND_PATTERN).filter((word) => !isFollowable(word)).map((word) => `${BARE_INVOCATION} ${word}`.trim());
  const paths = listMatched(KIT_PATH_PATTERN).filter((path) => !isKitFile(path)).map((path) => `${KIT_PLACEHOLDER}${path}`);
  return [...commands, ...paths];
};
