import assert from 'node:assert/strict';
import { lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter } from '../../references/scripts/docs-size/index.mjs';
import { DOCS_TREE, tokenizeMarkdown } from '../../references/scripts/shared/index.mjs';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { EXPECTED_MEMORY_NAME } from '../delegation.mjs';
import { ENGINE_ENV, EXPECTED_ENGINE_NAME } from '../engine-source.mjs';
import { makeEngine as buildEngine, tempDir } from '../inject-methodology.test/engine-harness.test.mjs';
import { digestOf, readRuleUnits } from './rules-check.mjs';

export { digestOf };

export const PROJECT_LAYOUT_THEME_NAME = 'project-layout';
export const COMMUNICATION_THEME_NAME = 'communication';
export const STORY_SESSIONS_THEME_NAME = 'story-sessions';
export const LENS_THEME_NAME = 'lens';
export const CORE_RULES_THEME_NAME = 'code-rules';
export const JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME = 'code-rules-js-ts';
export const KIT_HOME = 'kit';
export const ENGINE_HOME = 'engine';
const START_READ_WHEN = '**Start of every session**';
const BEFORE_READ_WHEN = '**Before any code change**';

export const THEME_NAMES = Object.freeze([PROJECT_LAYOUT_THEME_NAME, COMMUNICATION_THEME_NAME, STORY_SESSIONS_THEME_NAME, LENS_THEME_NAME, CORE_RULES_THEME_NAME, JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME]);
const PROJECT_LAYOUT_ENTRY = Object.freeze({ name: PROJECT_LAYOUT_THEME_NAME, home: KIT_HOME, template: 'references/rules/project-layout.md', readWhen: START_READ_WHEN });
const COMMUNICATION_ENTRY = Object.freeze({ name: COMMUNICATION_THEME_NAME, home: KIT_HOME, template: 'references/rules/communication.md', readWhen: BEFORE_READ_WHEN });
const STORY_SESSIONS_ENTRY = Object.freeze({ name: STORY_SESSIONS_THEME_NAME, home: KIT_HOME, template: 'references/rules/story-sessions.md', readWhen: BEFORE_READ_WHEN });
const LENS_ENTRY = Object.freeze({ name: LENS_THEME_NAME, home: ENGINE_HOME, template: 'references/rules/lens.md', readWhen: BEFORE_READ_WHEN });
const CORE_RULES_ENTRY = Object.freeze({ name: CORE_RULES_THEME_NAME, home: KIT_HOME, template: 'references/rules/code-rules.md', readWhen: BEFORE_READ_WHEN });
const JAVASCRIPT_TYPESCRIPT_RULES_ENTRY = Object.freeze({ name: JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME, home: KIT_HOME, template: 'references/rules/code-rules-js-ts.md', readWhen: BEFORE_READ_WHEN });
export const THEME_ENTRIES = Object.freeze([PROJECT_LAYOUT_ENTRY, COMMUNICATION_ENTRY, STORY_SESSIONS_ENTRY, LENS_ENTRY, CORE_RULES_ENTRY, JAVASCRIPT_TYPESCRIPT_RULES_ENTRY]);
export const ONE_THEME = Object.freeze([PROJECT_LAYOUT_ENTRY]);
export const CODE_THEME_NAMES = Object.freeze([CORE_RULES_THEME_NAME, JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME]);

export const LAYOUT_KIT_FILE = 'docs/ai/rules/project-layout.md';
export const LAYOUT_LOCAL_FILE = 'docs/ai/rules/local/project-layout.md';
export const LAYOUT_EFFECTIVE_FILE = 'docs/ai/rules/effective/project-layout.md';
export const RECORD_FILE = 'docs/ai/rules/effective/sources.json';
export const DERIVED_PATHS = Object.freeze({
  [PROJECT_LAYOUT_THEME_NAME]: Object.freeze({ kit: LAYOUT_KIT_FILE, local: LAYOUT_LOCAL_FILE, effective: LAYOUT_EFFECTIVE_FILE, record: RECORD_FILE }),
  [COMMUNICATION_THEME_NAME]: Object.freeze({ kit: 'docs/ai/rules/communication.md', local: 'docs/ai/rules/local/communication.md', effective: 'docs/ai/rules/effective/communication.md', record: RECORD_FILE }),
  [STORY_SESSIONS_THEME_NAME]: Object.freeze({ kit: 'docs/ai/rules/story-sessions.md', local: 'docs/ai/rules/local/story-sessions.md', effective: 'docs/ai/rules/effective/story-sessions.md', record: RECORD_FILE }),
  [LENS_THEME_NAME]: Object.freeze({ kit: 'docs/ai/rules/lens.md', local: 'docs/ai/rules/local/lens.md', effective: 'docs/ai/rules/effective/lens.md', record: RECORD_FILE }),
  [CORE_RULES_THEME_NAME]: Object.freeze({ kit: 'docs/ai/rules/code-rules.md', local: 'docs/ai/rules/local/code-rules.md', effective: 'docs/ai/rules/effective/code-rules.md', record: RECORD_FILE }),
  [JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME]: Object.freeze({ kit: 'docs/ai/rules/code-rules-js-ts.md', local: 'docs/ai/rules/local/code-rules-js-ts.md', effective: 'docs/ai/rules/effective/code-rules-js-ts.md', record: RECORD_FILE }),
});

export const UPGRADE_ADVICE = 'run /agent-workflow-kit upgrade';
export const KIT_TEXT = '---\ntype: rules\nmaxLines: 80\n---\n\n# Project layout\n\nA module is a directory.\n';
export const LOCAL_TEXT = '---\ntype: rules\n---\n\n# Project layout\n\nTests live in test/.\n';
export const MERGED_FATES = Object.freeze(['K1 rewritten-as E1 because-of L1', 'L1 folded-into E1']);
export const MERGED_TEXT = '---\ntype: rules\nmaxLines: 80\n---\n\n# Project layout\n\nA module is a directory. Tests live in test/.\n';
export const UNKNOWN_THEMES = Object.freeze({ 'newer-theme': Object.freeze({ kit: 'not-a-digest', extra: Object.freeze([1, Object.freeze({ deep: true })]) }), 'another-newer-theme': 'a value of its own' });

const KIT_ROOT_PATH = '../../';
export const kitRoot = fileURLToPath(new URL(KIT_ROOT_PATH, import.meta.url));
export const repositoryRoot = dirname(resolve(kitRoot));
export const engineRoot = join(repositoryRoot, EXPECTED_ENGINE_NAME);
export const memoryRoot = join(repositoryRoot, EXPECTED_MEMORY_NAME);
export const TEXT_ENCODING = 'utf8';

const ENGINE_HOME_PREFIX = 'project-rules-home-';
const PROJECT_PREFIX = 'project-rules-';
const ABSENT_LOCAL = 'absent';
const RECORD_SCHEMA = 2;
const JSON_INDENTATION = 2;
export const LINE_SEPARATOR = '\n';
const PATH_SEPARATOR = '/';
const SNAPSHOT_SEPARATOR = '\t';
const LINK_KIND = 'link';
const DIRECTORY_KIND = 'dir';
const FILE_KIND = 'file';
export const EMPTY_TEXT = '';
export const EMPTY_COUNT = 0;
export const NEXT_LINE_OFFSET = 1;
export const MISSING_INDEX = -1;
export const FIXTURES_DIRECTORY = 'fixtures';
export const THEMES_MODULE = './themes.mjs';
export const ENSURE_MODULE = './rules-ensure.mjs';
const REGISTRY_EXPORT = 'ruleThemes';
const DERIVE_PATHS_EXPORT = 'deriveThemePaths';
const PRECEDENCE_EXPORT = 'PRECEDENCE_LINE';
const ENSURE_EXPORT = 'ensureRules';
const KIT_UNIT_PREFIX = 'K';
export const TITLE_PREFIX = '# ';
const RULES_TYPE = 'rules';
const POSITIVE_INTEGER_PATTERN = Object.freeze(/^[1-9][0-9]*$/);
const PLACEHOLDER_TOKENS = Object.freeze(['{{', '}}', '${']);
const CONST_SYNTAX = '`<const>`';
const PLACEHOLDER_WORD_PATTERN = Object.freeze(/<[A-Za-z][\w-]*>/);
const PLACEHOLDER_MARKER_PATTERN = Object.freeze(/\b(TODO|TBD|XXX)\b/);
export const KIT_PATH_PATTERN = Object.freeze(/<kit>|\$\{CLAUDE_SKILL_DIR\}|agent-workflow-kit|references\/|tools\//);
const PRIOR_REFRESH_LINE = 'held the body an earlier release shipped — refreshed to the bundled template';
const REPLACED_LINE_LEAD = 'differs from every body this kit knows it shipped — replaced by the bundled template; a rule meant to last goes in';
const REPLACED_LINE_TAIL = 'where it wins';

export const loadModule = async (file) => {
  const moduleUrl = new URL(file, import.meta.url);
  if (!lstatSync(moduleUrl, { throwIfNoEntry: false })) return {};
  return import(moduleUrl);
};

export const requireExport = async (file, name) => {
  const loadedModule = await loadModule(file);
  if (!(name in loadedModule)) throw new Error(`${name} is absent from ${file}`);
  return loadedModule[name];
};

export const requireThemesExport = (name) => requireExport(THEMES_MODULE, name);
export const loadRuleThemes = () => requireThemesExport(REGISTRY_EXPORT);
export const loadDeriveThemePaths = () => requireThemesExport(DERIVE_PATHS_EXPORT);
export const loadPrecedenceLine = () => requireThemesExport(PRECEDENCE_EXPORT);

export const readKitUnits = (text) => readRuleUnits(text, KIT_UNIT_PREFIX);

export const makeEngine = ({ lens = true } = {}) => {
  const engineDirectory = buildEngine({ omit: lens ? [] : [LENS_THEME_NAME] });
  return { env: { [ENGINE_ENV]: engineDirectory }, home: tempDir(ENGINE_HOME_PREFIX), directory: engineDirectory };
};

export const composeEntry = ({ kit, local, effective, fates = [] }) =>
  ({ kit: digestOf(kit), local: local === undefined ? ABSENT_LOCAL : digestOf(local), effective: digestOf(effective), fates });

export const composeLegacyEntry = ({ kit, local, effective }) => ({ kit, local, effective });

export const composeRecordText = (themes, schema = RECORD_SCHEMA) => `${JSON.stringify({ schema, themes }, null, JSON_INDENTATION)}${LINE_SEPARATOR}`;

export const makeProject = (files = {}) => {
  const root = mkdtempSync(join(tmpdir(), PROJECT_PREFIX));
  mkdirSync(join(root, DOCS_TREE), { recursive: true });
  for (const [relativePath, body] of Object.entries(files)) writeFixtureText(root, { relativePath, text: body });
  return root;
};

export const makeKitCopyProject = () => makeProject({
  [LAYOUT_KIT_FILE]: KIT_TEXT,
  [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT,
  [RECORD_FILE]: composeRecordText({ [PROJECT_LAYOUT_THEME_NAME]: composeEntry({ kit: KIT_TEXT, effective: KIT_TEXT }) }),
});

export const makeMergedProject = () => makeProject({
  [LAYOUT_KIT_FILE]: KIT_TEXT,
  [LAYOUT_LOCAL_FILE]: LOCAL_TEXT,
  [LAYOUT_EFFECTIVE_FILE]: MERGED_TEXT,
  [RECORD_FILE]: composeRecordText({ [PROJECT_LAYOUT_THEME_NAME]: composeEntry({ kit: KIT_TEXT, local: LOCAL_TEXT, effective: MERGED_TEXT, fates: MERGED_FATES }) }),
});

export const removeProject = (root) => rmSync(root, { recursive: true, force: true });

const snapshotDirectory = (root, relativeDirectory) => readdirSync(join(root, relativeDirectory)).sort().flatMap((name) => {
  const relativePath = relativeDirectory === EMPTY_TEXT ? name : `${relativeDirectory}${PATH_SEPARATOR}${name}`;
  const absolutePath = join(root, relativePath);
  const entryStatus = lstatSync(absolutePath);
  const prefix = `${relativePath}${SNAPSHOT_SEPARATOR}`;
  if (entryStatus.isSymbolicLink()) return [`${prefix}${LINK_KIND}${SNAPSHOT_SEPARATOR}${readlinkSync(absolutePath)}`];
  if (entryStatus.isDirectory()) return [`${prefix}${DIRECTORY_KIND}`, ...snapshotDirectory(root, relativePath)];
  return [`${prefix}${FILE_KIND}${SNAPSHOT_SEPARATOR}${digestOf(readFileSync(absolutePath))}`];
});

export const snapshotTree = (root) => snapshotDirectory(root, EMPTY_TEXT);

export const addUnknownThemes = (root) => {
  const recordPath = join(root, RECORD_FILE);
  const { schema, themes } = JSON.parse(readFileSync(recordPath, TEXT_ENCODING));
  writeFileSync(recordPath, composeRecordText({ ...UNKNOWN_THEMES, ...themes }, schema));
};

export const readThemeTemplate = async (name) => {
  const themes = await loadRuleThemes();
  const theme = themes.find((entry) => entry.name === name);
  if (!theme) throw new Error(`No theme template registered for ${name}`);
  return readFileSync(join(theme.home === ENGINE_HOME ? engineRoot : kitRoot, theme.template));
};

export const readThemeTemplateText = async (name) => (await readThemeTemplate(name)).toString(TEXT_ENCODING);

const isTitleLine = (line) => line.startsWith(TITLE_PREFIX);

export const readTitleLine = (text) => tokenizeMarkdown(text).lines.find(isTitleLine);

export const readLinesAfterTitle = (text) => {
  const { lines } = tokenizeMarkdown(text);
  const titleIndex = lines.findIndex(isTitleLine);
  if (titleIndex === MISSING_INDEX) throw new Error(`No title line in theme template: ${text}`);
  return lines.slice(titleIndex + NEXT_LINE_OFFSET).filter((line) => line.trim() !== EMPTY_TEXT);
};

export const readLayoutFrontmatterKeys = () => {
  const layoutPath = join(kitRoot, PROJECT_LAYOUT_ENTRY.template);
  const fields = parseFrontmatter(readFileSync(layoutPath, TEXT_ENCODING));
  if (fields === null) throw new Error(`${layoutPath}: missing frontmatter`);
  return Object.freeze(Object.keys(fields).sort());
};

export const assertKitFrontmatter = (text, layoutKeys) => {
  const fields = parseFrontmatter(text);
  const title = readTitleLine(text);
  assert.ok(fields !== null && tokenizeMarkdown(text).frontmatter.length > EMPTY_COUNT, `${title}: missing frontmatter`);
  assert.deepEqual(Object.keys(fields).sort(), layoutKeys, `${title}: frontmatter keys`);
  assert.deepEqual([fields.type, fields.owner], [RULES_TYPE, KIT_HOME], `${title}: frontmatter type and owner`);
  assert.match(fields.maxLines, POSITIVE_INTEGER_PATTERN, `${title}: maxLines must be a positive integer`);
};

export const assertNoPlaceholders = (text) => {
  for (const token of PLACEHOLDER_TOKENS) assert.ok(!text.includes(token), `no ${token}`);
  assert.doesNotMatch(text.replaceAll(CONST_SYNTAX, EMPTY_TEXT), PLACEHOLDER_WORD_PATTERN, 'no <word> placeholder');
  assert.doesNotMatch(text, PLACEHOLDER_MARKER_PATTERN, 'no TODO, TBD or XXX');
};

export const listFilesUnder = (root, isPrunedDirectory) => readdirSync(resolve(root), { withFileTypes: true }).flatMap((entry) => {
  const path = resolve(root, entry.name);
  if (entry.isDirectory() && !isPrunedDirectory(path)) return listFilesUnder(path, isPrunedDirectory);
  return entry.isFile() ? [path] : [];
});

export const composeReplacedLine = async (theme) => {
  const deriveThemePaths = await loadDeriveThemePaths();
  const { kit, local } = deriveThemePaths(theme);
  return `${kit}: ${REPLACED_LINE_LEAD} ${local}, ${REPLACED_LINE_TAIL}`;
};

export const composeRefreshedLine = (kitFile) => `${kitFile}: ${PRIOR_REFRESH_LINE}`;

export const runEnsure = async (testContext, files) => {
  const ensureRules = await requireExport(ENSURE_MODULE, ENSURE_EXPORT);
  const engine = makeEngine();
  const root = makeProject(files);
  testContext.after(() => [root, engine.directory, engine.home].forEach(removeProject));
  const { lines } = ensureRules({ cwd: root, kitRoot, deps: { env: engine.env, home: engine.home } });
  return { lines, root, engineDirectory: engine.directory };
};
