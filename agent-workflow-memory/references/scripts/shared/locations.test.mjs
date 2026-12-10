import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { inspect } from 'node:util';

const LEAF_MODULE = './locations.mjs';
const TEXT_ENCODING = 'utf8';
const TEST_BOUNDS_PATH = 'docs/ai/test-bounds.json';
const SUPPRESSIONS_PATH = 'docs/ai/kit-lint-suppressions.json';
const LINT_STATE_PATH = 'docs/ai/kit-lint-state.json';
const STAGE_GUARD_PATH = '.claude/hooks/stage-write-guard.mjs';
const COVERAGE_MIRRORS_PATH = 'docs/ai/coverage-mirrors.json';
const PINNED_VALUES = { KIT_LINT_SUPPRESSIONS: SUPPRESSIONS_PATH, KIT_LINT_STATE: LINT_STATE_PATH, STAGE_GUARD_HOOK: STAGE_GUARD_PATH, TEST_BOUNDS: TEST_BOUNDS_PATH, COVERAGE_MIRRORS: COVERAGE_MIRRORS_PATH };
const QUOTED_PLACEHOLDER = '""';
const COMMENT_PLACEHOLDER = ' ';
const PATH_SEPARATOR = '/';
const INVALID_SEGMENTS = ['', '.', '..'];
const BACKSLASH = '\\';
const NUL = '\0';
const DRIVE_FORM = /^[A-Za-z]:/;
const STRING_TYPE = 'string';
const FIRST_SEGMENT_INDEX = 0;
const REFUSED_SOURCES = [
  "import { A } from './a.mjs';",
  "import './a.mjs';",
  "await import('./a.mjs')",
  "import ('./a.mjs')",
  "export * from './a.mjs';",
  "export * as B from './a.mjs';",
  "export { A } from './a.mjs';",
];
const ACCEPTED_SOURCE = "export const DOCS = 'docs';\n" + 'export const DOCS_TREE = `${DOCS}/ai`;';
const REFUSED_LOCATIONS = [
  '', '/docs', 'docs/', 'docs//ai', 'docs/./ai', 'docs/../ai', './docs', 'docs/.', '../docs', 'docs/..',
  `docs${BACKSLASH}ai`, `docs${NUL}ai`, 'C:', 'C:relative',
];
const ACCEPTED_LOCATIONS = ['docs/ai/history/changelog.carry', '.git/info/exclude'];
const DOCS_NAME = 'DOCS';
const DEFAULT_NAME = 'default';
const MISSING_DOCS = 'missing export DOCS';
const UNEXPECTED_DEFAULT = 'unexpected export default';
const PINNED_EXPORT_NAMES = `
  DOCS SCRIPTS CLAUDE_DIR GIT_DIR PACKAGE_JSON AGENTS_FILE CLAUDE_FILE MCP_FILE GITIGNORE GITATTRIBUTES DOT_AGENTS NPM_LOCK
  PNPM_LOCK YARN_LOCK BUN_LOCKB BUN_LOCK PNPM_WORKSPACE PNPM_WORKSPACE_YML LERNA_JSON NODE_MODULES CODEX_LAST_SESSION
  VSCODE_DIR CURSOR_DIR CURSORRULES CODEIUM_DIR WINDSURF_DIR WINDSURFRULES GEMINI_FILE ANTIGRAVITY_FILE GITHUB_DIR
  AIDER_CONF AIDER_CHAT_HISTORY AIDER_INPUT_HISTORY CONTINUE_DIR BINDING_GYP
  DOCS_TREE PLANS QUEUE
  KIT_FOLDER LOCAL_HOOK SYNC_MIRRORS KIT_COMMAND
  AGENTS_SKILLS VSCODE_SETTINGS CURSOR_RULES
  SETTINGS SETTINGS_LOCAL AGENTS_DIR HOOKS_DIR SKILLS_DIR GATE_HOOK STOP_HOOK STAGE_GUARD_HOOK
  GIT_CONFIG GIT_HOOKS GIT_EXCLUDE PRE_COMMIT
  INDEX HANDOVER AGENT_RULES CHANGELOG CHANGELOG_LEGACY KNOWN_ISSUES DECISIONS HISTORY ADR_STORE SPEC_STORE EPIC_STORE
  RULES WORKFLOW_STAMP MEMORY_STAMP GATES TEST_BOUNDS LANES ORCHESTRATION AUTONOMY VEHICLES WORKTREES SOURCE_SIZE SPEC_COVERAGE
  COVERAGE_DECLARED COVERAGE_MIRRORS PROFILE_DECLINES ACKS KIT_LINT_SETTINGS KIT_LINT_SUPPRESSIONS KIT_LINT_STATE TSCONFIG
  RECENT CONDENSED_INDEX ISSUES_RESOLVED CHANGELOG_CARRY DECISIONS_ARCHIVE DECISIONS_ARCHIVE_EARLY
  ADR_LOG SPEC_STORE_INDEX EPIC_STORE_SEED RULES_LOCAL RULES_EFFECTIVE RULES_RECORD
`;
const pinnedNames = PINNED_EXPORT_NAMES.trim().split(/\s+/);
const PINNED_NAME_COUNT = 100;
const moduleUrl = new URL(LEAF_MODULE, import.meta.url);

const findLoadProblem = (source) => {
  const blankedSource = source.replace(/('(?:\\[\s\S]|[^'\\])*'|"(?:\\[\s\S]|[^"\\])*")|\/\/[^\r\n\u2028\u2029]*|\/\*[\s\S]*?\*\//gu,
    (matchedText, quotedString) => (quotedString === undefined ? COMMENT_PLACEHOLDER : QUOTED_PLACEHOLDER));
  const importSyntax = blankedSource.match(/(?<![.$\p{ID_Continue}])import(?![$\p{ID_Continue}])\s*(?=[("*{$_\\\p{ID_Start}])/u);
  const reExportSyntax = blankedSource.match(/\bexport\s*(?:\*|\{[^}]*\}\s*from\s*")/u);
  return importSyntax?.[0] ?? reExportSyntax?.[0];
};

const findNameProblems = (names) => [
  ...names.filter((name) => !pinnedNames.includes(name)).map((name) => `unexpected export ${name}`),
  ...pinnedNames.filter((name) => !names.includes(name)).map((name) => `missing export ${name}`),
];

const findCanonicalProblem = (location) => {
  if (typeof location !== STRING_TYPE) return `${inspect(location, { customInspect: false })} is not a string`;
  const segments = location.split(PATH_SEPARATOR);
  if (segments.some((segment) => INVALID_SEGMENTS.includes(segment))
    || location.includes(BACKSLASH) || location.includes(NUL) || DRIVE_FORM.test(segments[FIRST_SEGMENT_INDEX])) {
    return `${JSON.stringify(location)} is not a canonical location`;
  }
  return undefined;
};

describe('spec:locations/S1 the definition over the canon: the module\'s own exported names equal exactly the set the suite pins, a name it exports beyond that set or one of it it lacks failing the suite; every value is a string the suite\'s canonical judge accepts; and the module loads no other module: no static import, dynamic import or re-export from another module', () => {
  it('loads no other module and exports exactly the pinned names with canonical string values', async () => {
    const source = readFileSync(moduleUrl, TEXT_ENCODING);
    assert.equal(findLoadProblem(source), undefined);
    const definition = await import(moduleUrl.href);
    const names = Object.keys(definition);
    assert.deepEqual(findNameProblems(names), []);
    for (const [name, location] of Object.entries(PINNED_VALUES)) assert.equal(definition[name], location, name);
    for (const name of names) {
      const problem = findCanonicalProblem(definition[name]);
      assert.equal(problem, undefined, `${name}: ${problem}`);
    }
  });

  it('the load judge refuses static imports, dynamic imports and re-exports, and accepts derived constants', () => {
    for (const source of REFUSED_SOURCES) assert.notEqual(findLoadProblem(source), undefined, source);
    assert.equal(findLoadProblem(ACCEPTED_SOURCE), undefined, ACCEPTED_SOURCE);
  });

  it(`the pin has ${PINNED_NAME_COUNT} unique names and the names judge reports a stray default and a missing DOCS`, () => {
    assert.equal(pinnedNames.length, PINNED_NAME_COUNT);
    assert.equal(new Set(pinnedNames).size, PINNED_NAME_COUNT);
    assert.deepEqual(findNameProblems(pinnedNames), []);
    assert.deepEqual(findNameProblems([...pinnedNames, DEFAULT_NAME]), [UNEXPECTED_DEFAULT]);
    assert.deepEqual(findNameProblems(pinnedNames.filter((name) => name !== DOCS_NAME)), [MISSING_DOCS]);
  });
});

describe('spec:locations/S2 the canonical judge, the one S1 uses, over literal values refuses each of an empty value, a leading /, a trailing /, an empty segment, a . or .. segment in the middle and at either edge, a backslash, a NUL and the drive forms C: and C:relative, each with the value named, and accepts docs/ai/history/changelog.carry and .git/info/exclude', () => {
  it('the canonical judge names every refused literal and accepts both canonical literals', () => {
    for (const location of REFUSED_LOCATIONS) {
      const namedLocation = JSON.stringify(location);
      const problem = findCanonicalProblem(location);
      assert.ok(problem?.includes(namedLocation), `${namedLocation}: ${problem}`);
    }
    for (const location of ACCEPTED_LOCATIONS) assert.equal(findCanonicalProblem(location), undefined, location);
  });
});
