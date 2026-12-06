import assert from 'node:assert/strict';
import { lstatSync, realpathSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import { describe, it } from 'node:test';
import {
  CODE_THEME_NAMES, DERIVED_PATHS, EMPTY_TEXT, ENGINE_HOME, engineRoot, kitRoot, LENS_THEME_NAME, LINE_SEPARATOR, loadDeriveThemePaths,
  loadModule, loadPrecedenceLine, loadRuleThemes, MISSING_INDEX, NEXT_LINE_OFFSET, readLinesAfterTitle, readThemeTemplateText, RECORD_FILE,
  PROJECT_LAYOUT_THEME_NAME, requireExport, requireThemesExport, THEME_ENTRIES, THEME_NAMES,
} from './rules-harness.test.mjs';

const REGISTRY_SCENARIO = "spec:project-rules/S1 ruleThemes holds exactly project-layout, communication, story-sessions, lens, code-rules and code-rules-js-ts in that order, each with its name, its home (engine for lens, kit for the other five), its template path references/rules/<name>.md and its read-when, Start of every session in bold for project-layout and Before any code change in bold for the other five, deriveThemePaths derives each theme's kit, local, effective and record paths, and CODE_THEMES holds exactly code-rules and code-rules-js-ts, frozen, and TOUCHED_FILE_THEMES holds exactly project-layout, code-rules and code-rules-js-ts in that order, frozen, each name of both a ruleThemes name";
const PRECEDENCE_SCENARIO = "spec:project-rules/S27 the precedence drift: the first non-blank line after the title of every theme template, the five kit templates and the engine's references/rules/lens.md, and the first body line of the kit block composeKitBlock composes, one table, each equals PRECEDENCE_LINE, which is one line naming no workflow:kit marker";
const LENS_SCENARIO = 'spec:project-rules/S36 the lens template lives only in the engine: the kit ships no references/rules/lens.md, engine-source.mjs exports the theme path constant LENS_THEME_REL and no LENS_FRAGMENT_REL or LENS_PRIORS_REL, and the engine ships no references/agent-rules-lens.md or references/agent-rules-lens-priors.md';
const REGISTRY_CASE = 'ruleThemes is exactly the six frozen oracle entries';
const THEME_LIST_CASE = 'is the frozen list of expected theme names, each a ruleThemes name';
const TOUCHED_THEME_NAMES = Object.freeze([PROJECT_LAYOUT_THEME_NAME, ...CODE_THEME_NAMES]);
const TOUCHED_THEMES_EXPORT = 'TOUCHED_FILE_THEMES';
const TEMPLATE_FILES_CASE = 'each oracle template is a regular file under its home root';
const DERIVED_PATHS_CASE = 'deriveThemePaths returns the oracle paths';
const OPENING_LINE_CASE = 'opens with PRECEDENCE_LINE';
const PRECEDENCE_LINE_CASE = 'PRECEDENCE_LINE is one line naming no workflow:kit marker';
const ABSENT_LENS_FILES_CASE = 'the kit ships no lens template and the engine ships no lens fragment or prior store';
const LENS_EXPORTS_CASE = 'engine-source.mjs exports LENS_THEME_REL and neither retired lens export';

const CODE_THEMES_EXPORT = 'CODE_THEMES';
const COMPOSER_MODULE = '../inject-methodology.mjs';
const COMPOSE_BLOCK_EXPORT = 'composeKitBlock';
const BLOCK_START_EXPORT = 'BLOCK_START';
const ENGINE_SOURCE_MODULE = '../engine-source.mjs';
const LENS_THEME_EXPORT = 'LENS_THEME_REL';
const RETIRED_LENS_EXPORTS = Object.freeze(['LENS_FRAGMENT_REL', 'LENS_PRIORS_REL']);
const RETIRED_LENS_FILES = Object.freeze(['references/agent-rules-lens.md', 'references/agent-rules-lens-priors.md']);
const UNKNOWN_THEME = 'another-theme';
const UNKNOWN_PATHS = Object.freeze({
  kit: 'docs/ai/rules/another-theme.md',
  local: 'docs/ai/rules/local/another-theme.md',
  effective: 'docs/ai/rules/effective/another-theme.md',
  record: RECORD_FILE,
});
const FRAGMENTS = Object.freeze({ methodology: 'The methodology.', orchestration: 'The recipes.', autonomy: 'The policy.' });
const KIT_BLOCK_TITLE = 'the kit block';
const PARENT_DIRECTORY = '..';
const LINE_BREAK_PATTERN = Object.freeze(/[\r\n]/);
const KIT_MARKER_NAME = 'workflow:kit';

const lensEntry = THEME_ENTRIES.find(({ name }) => name === LENS_THEME_NAME);

const assertUnderRoot = (root, absolutePath) => {
  const relativePath = relative(root, absolutePath);
  assert.ok(relativePath !== EMPTY_TEXT && !relativePath.startsWith(PARENT_DIRECTORY) && !isAbsolute(relativePath), `${absolutePath} stays under ${root}`);
};

const readTemplateOpeningLine = async (name) => {
  const templateText = await readThemeTemplateText(name);
  const [openingLine] = readLinesAfterTitle(templateText);
  return openingLine;
};

const readBlockOpeningLine = async () => {
  const ruleThemes = await loadRuleThemes();
  const composeKitBlock = await requireExport(COMPOSER_MODULE, COMPOSE_BLOCK_EXPORT);
  const blockStart = await requireExport(COMPOSER_MODULE, BLOCK_START_EXPORT);
  const composedBlock = composeKitBlock({ fragments: FRAGMENTS, themes: ruleThemes });
  const lines = composedBlock.split(LINE_SEPARATOR);
  const markerIndex = lines.findIndex((line) => line.trim() === blockStart);
  assert.notEqual(markerIndex, MISSING_INDEX, composedBlock);
  return lines.slice(markerIndex + NEXT_LINE_OFFSET).find((line) => line.trim() !== EMPTY_TEXT);
};

describe(REGISTRY_SCENARIO, () => {
  it(REGISTRY_CASE, async () => {
    const ruleThemes = await loadRuleThemes();
    assert.ok(Array.isArray(ruleThemes));
    assert.ok(Object.isFrozen(ruleThemes));
    assert.ok(ruleThemes.every((entry) => Object.isFrozen(entry)));
    assert.deepEqual(ruleThemes, THEME_ENTRIES);
  });

  const themeListCases = [
    { name: CODE_THEMES_EXPORT, expectedNames: CODE_THEME_NAMES },
    { name: TOUCHED_THEMES_EXPORT, expectedNames: TOUCHED_THEME_NAMES },
  ];
  for (const { name, expectedNames } of themeListCases) {
    it(`${name}: ${THEME_LIST_CASE}`, async () => {
      const themeNames = await requireThemesExport(name);
      assert.ok(Object.isFrozen(themeNames));
      assert.deepEqual(themeNames, expectedNames);
      const ruleThemes = await loadRuleThemes();
      assert.ok(themeNames.every((themeName) => ruleThemes.some((entry) => entry.name === themeName)));
    });
  }

  it(TEMPLATE_FILES_CASE, () => {
    for (const { home, template } of THEME_ENTRIES) {
      const root = home === ENGINE_HOME ? engineRoot : kitRoot;
      assert.ok(!isAbsolute(template), template);
      const absolutePath = resolve(root, template);
      assertUnderRoot(root, absolutePath);
      assert.ok(lstatSync(absolutePath).isFile(), absolutePath);
      assertUnderRoot(realpathSync(root), realpathSync(absolutePath));
    }
  });

  const derivedPathCases = [
    ...THEME_NAMES.map((name) => ({ name, expectedPaths: DERIVED_PATHS[name] })),
    { name: UNKNOWN_THEME, expectedPaths: UNKNOWN_PATHS },
  ];

  for (const { name, expectedPaths } of derivedPathCases) {
    it(`${name}: ${DERIVED_PATHS_CASE}`, async () => {
      const deriveThemePaths = await loadDeriveThemePaths();
      const derivedPaths = deriveThemePaths(name);
      assert.ok(Object.isFrozen(derivedPaths));
      assert.deepEqual(derivedPaths, expectedPaths);
    });
  }
});

describe(PRECEDENCE_SCENARIO, () => {
  const precedenceCases = [
    ...THEME_NAMES.map((name) => ({ title: name, readOpeningLine: () => readTemplateOpeningLine(name) })),
    { title: KIT_BLOCK_TITLE, readOpeningLine: readBlockOpeningLine },
  ];

  for (const { title, readOpeningLine } of precedenceCases) {
    it(`${title}: ${OPENING_LINE_CASE}`, async () => {
      const precedenceLine = await loadPrecedenceLine();
      assert.equal(await readOpeningLine(), precedenceLine);
    });
  }

  it(PRECEDENCE_LINE_CASE, async () => {
    const precedenceLine = await loadPrecedenceLine();
    assert.doesNotMatch(precedenceLine, LINE_BREAK_PATTERN);
    assert.ok(!precedenceLine.includes(KIT_MARKER_NAME));
  });
});

describe(LENS_SCENARIO, () => {
  it(ABSENT_LENS_FILES_CASE, () => {
    const retiredPaths = [resolve(kitRoot, lensEntry.template), ...RETIRED_LENS_FILES.map((template) => resolve(engineRoot, template))];
    for (const retiredPath of retiredPaths) assert.equal(lstatSync(retiredPath, { throwIfNoEntry: false }), undefined, retiredPath);
  });

  it(LENS_EXPORTS_CASE, async () => {
    const engineSource = await loadModule(ENGINE_SOURCE_MODULE);
    assert.equal(engineSource[LENS_THEME_EXPORT], lensEntry.template);
    assert.deepEqual(RETIRED_LENS_EXPORTS.filter((name) => Object.hasOwn(engineSource, name)), []);
  });
});
