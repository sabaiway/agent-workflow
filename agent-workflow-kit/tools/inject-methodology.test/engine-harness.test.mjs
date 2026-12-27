// The engine fixture and the expected kit block shared by the kit block suites and the engine-homed theme
// suite; it holds no case. Contract: docs/ai/specs/kit/install/entry-pointers.md.
import { after } from 'node:test';
import { chmodSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';

export const inject = await import('../inject-methodology.mjs');
export const rules = await import('../project-rules/index.mjs');
export const LF = '\n';
export const CRLF = '\r\n';
export const INSTALL = 'npx @sabaiway/agent-workflow-engine@latest init';

export const PARTS = Object.freeze([
  Object.freeze({ id: 'methodology', file: 'references/methodology-slot.md', text: '> **Workflow methodology (fixture)** — plan, execute, review.' }),
  Object.freeze({ id: 'orchestration', file: 'references/orchestration-slot.md', text: '> **Orchestration recipes (fixture)** — pick one with `/agent-workflow-kit recipes`.', name: 'the orchestration recipes' }),
  Object.freeze({ id: 'autonomy', file: 'references/autonomy-slot.md', text: '> **Autonomy policy (fixture)** — read `docs/ai/autonomy.json` at session start.\n> Its second line.', name: 'the autonomy policy' }),
]);
export const LENS_FILE = 'references/rules/lens.md';
export const PRIVATE_MEMORY_LINE = 'Before you save a note to your own memory outside this project, ask whether it is about this project or how to work on it: a rule, a decision or a fact. What is about this person or this machine alone, a fact of the machine that affects the work included, stays in your own memory; split a mixed note first. Everything else, and anything you are unsure about, is project knowledge: save it in the first home here that fits: a code rule or a change to a kit rule that the user asks for, in its theme\'s file, as the first line of this block says; any other rule on how to work here, in `docs/ai/agent_rules.md`; any other ruling of the user, such as what is not built, in `docs/ai/decisions.md`; anything else, in the file whose "Update when" in the Memory Map fits.';

const tmpDirs = [];
after(() => tmpDirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
export const tempDir = (prefix) => tmpDirs[tmpDirs.push(mkdtempSync(join(tmpdir(), prefix))) - 1];
const HOME = tempDir('kit-block-home-');

// makeEngine({ omit, files, unreadable, kind }) → a valid engine dir; omit drops a part id or 'lens', files
// replaces a file's bytes by its path, unreadable makes a present file unreadable, kind breaks the manifest.
export const makeEngine = ({ omit = [], files = {}, unreadable = [], kind = 'methodology-engine' } = {}) => {
  const dir = tempDir('kit-block-engine-');
  const manifest = { family: 'agent-workflow', schema: 1, name: 'agent-workflow-engine', kind, version: '1.0.0', available: true, provides: ['plan'], roles: {} };
  writeFileSync(join(dir, 'capability.json'), JSON.stringify(manifest, null, 2));
  writeFileSync(join(dir, 'SKILL.md'), ['---', 'name: agent-workflow-engine', 'metadata:', "  version: '1.0.0'", '---', '# engine', ''].join(LF));
  const lens = ['---', 'maxLines: 80', '---', '', '# Planning, review and process-fidelity invariants', '', String(rules.PRECEDENCE_LINE), '', '- A lens bullet.', ''].join(LF);
  const bytes = { ...Object.fromEntries(PARTS.map((part) => [part.file, `${LF}${part.text}${LF}${LF}`])), [LENS_FILE]: lens, ...files };
  for (const [rel, text] of Object.entries(bytes)) {
    const id = PARTS.find((part) => part.file === rel)?.id ?? (rel === LENS_FILE ? 'lens' : rel);
    if (omit.includes(id)) continue;
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), text);
    if (unreadable.includes(rel)) chmodSync(join(dir, rel), 0o000);
  }
  return dir;
};
export const NO_ENGINE = join(tempDir('kit-block-none-'), 'absent-engine');

// skipLine(name) and noteLine(name) → the two lines a text the engine does not supply leaves behind.
export const skipLine = (name) => `${inject.SKIP_PREFIX} ${name} — refresh it with ${INSTALL}`;
export const noteLine = (name) => `[inject-methodology] note: ${name} was not written — the installed engine does not supply it; refresh it with ${INSTALL}.`;

// expectedBlock({ omit, eol, texts }) → the block with imports and fallback; texts replaces a part's text by its id.
export const expectedBlock = ({ omit = [], eol = LF, texts = {} } = {}) => {
  const themePath = (theme) => rules.deriveThemePaths(theme.name).effective;
  const shipped = (theme) => theme.home !== 'engine' || !omit.includes(theme.name);
  const table = ['| Rules theme | Read when |', '|---|---|',
    ...rules.ruleThemes.filter(shipped).map((theme) => `| [\`${themePath(theme)}\`](./${themePath(theme)}) | ${theme.readWhen} |`)].join(LF);
  const lacking = rules.ruleThemes.filter((theme) => !shipped(theme)).map((theme) => skipLine(`the ${theme.name} rules theme`));
  const imports = [...inject.MEMORY_IMPORTS, ...rules.ruleThemes.filter(shipped).map(themePath)].map((path) => `@${path}`).join(LF);
  const parts = [inject.BLOCK_START, rules.PRECEDENCE_LINE, inject.READ_LINE, PRIVATE_MEMORY_LINE,
    ...PARTS.map((part) => (omit.includes(part.id) ? skipLine(part.name) : (texts[part.id] ?? part.text))), table, ...lacking,
    imports, inject.FALLBACK_LINE, inject.BLOCK_END];
  return parts.join(LF + LF).split(LF).join(eol);
};

// reconcile(text, { engine, path, claude, arg, deps }) → result, final bytes and names; claude lays the relative link.
export const reconcile = async (text, {
  engine = makeEngine(), path = join(tempDir('kit-block-'), 'AGENTS.md'), claude = true, arg = path, deps = {},
} = {}) => {
  writeFileSync(path, text);
  const claudePath = join(dirname(path), 'CLAUDE.md');
  if (claude && !lstatSync(claudePath, { throwIfNoEntry: false })) symlinkSync(basename(path), claudePath);
  const result = await inject.runCli(['reconcile', arg], { env: { AGENT_WORKFLOW_ENGINE_DIR: engine }, home: HOME, ...deps });
  return { ...result, path, after: readFileSync(path, 'utf8'), names: readdirSync(dirname(path)).sort() };
};
