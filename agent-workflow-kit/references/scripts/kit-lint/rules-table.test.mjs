import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeFixtureGit } from '../../../../scripts/testing/fixture-git.mjs';
import { makeFixtureRepo } from '../../../../scripts/testing/fixture-repo.mjs';
import { describe, it } from 'node:test';
import { GIT_DIR, GITIGNORE } from '../shared/index.mjs';
import { assertDeepFrozen, writeFixtureText } from '../test-support/index.mjs';
import * as ignoresModule from './ignores.mjs';

const FIXTURE_SOURCE = 'export const fixture = 1;';
const TEXT_ENCODING = 'utf8';
const ARROW_FUNCTIONS = 'agent-workflow/arrow-functions';
const NO_DEFAULT_EXPORT = 'agent-workflow/no-default-export';
const NO_THROW_LITERAL = 'no-throw-literal';
const NO_USE_BEFORE_DEFINE = 'no-use-before-define';
const ONLY_THROW_ERROR = '@typescript-eslint/only-throw-error';
const TYPESCRIPT_NO_USE_BEFORE_DEFINE = '@typescript-eslint/no-use-before-define';
const NO_IMPORT_TYPE_SIDE_EFFECTS = '@typescript-eslint/no-import-type-side-effects';
const LAYER_KEYS = Object.freeze(['name', 'extensions', 'rules']);
const KIT_CONFIG_FILE = './kit-config.mjs';
const RULES_TABLE_FILE = './rules-table.mjs';
const IMPORT_DEFAULT_EXPORT = 'import/prefer-default-export';
const IMPORT_X_DEFAULT_EXPORT = 'import-x/prefer-default-export';
const IMPORT_SPECIFIER_STYLE = 'import/consistent-type-specifier-style';
const IMPORT_X_SPECIFIER_STYLE = 'import-x/consistent-type-specifier-style';
const LEGACY_FUNC_STYLE = 'func-style';
const DECLARATION_OPTION = 'declaration';
const NON_LINT_FILE = 'readme.txt';
const PREFER_INLINE = 'prefer-inline';
const EXCLUDED_FILE = 'excluded.ts';
const EDITED_FILE = 'edit.js';
const STAGED_FILE = 'staged.mjs';
const NEW_FILE = 'new.js';
const IGNORED_FILE = 'ignored.js';
const KEPT_FILE = 'kept.js';
const TRACKED_FIXTURES = Object.freeze(['clean.cjs', EDITED_FILE, STAGED_FILE, 'nested/a.jsx', 'a.ts', 'a.mts', 'a.cts', 'a.tsx', EXCLUDED_FILE]);
const ERROR = 'error';
const MAXIMUM_PARAMETER_COUNT = 2;
const MAXIMUM_DEPTH = 2;
const PLUGIN_PREFIX = 'agent-workflow/';
const ADD_COMMAND = 'add';
const COMMIT_COMMAND = 'commit';
const CONFIGURATION_FLAG = '-c';
const MESSAGE_FLAG = '-m';
const ALL_FILES_PATH = '.';
const TEMPORARY_ROOT_PREFIX = 'lint-reader-';
const PROJECT_DIRECTORY = 'project';
const CHANGED_SOURCE = 'export const changed = 2;';
const EXCLUSION_REASON = 'Generated';
const FIXTURE_AUTHOR = 'user.name=Fixture';
const FIXTURE_AUTHOR_EMAIL = 'user.email=fixture@example.test';
const COMMIT_MESSAGE = 'Fixture';
const OFF = 'off';
const ALL_LAYER = 'all';
const JAVASCRIPT_LAYER = 'js';
const TYPESCRIPT_LAYER = 'ts';
const TYPED_LAYER = 'typed';
const JAVASCRIPT_EXTENSIONS = Object.freeze(['.js', '.mjs', '.cjs', '.jsx']);
const TYPESCRIPT_EXTENSIONS = Object.freeze(['.ts', '.mts', '.cts', '.tsx']);

const ALL_LAYER_RULES = Object.freeze({
  'prefer-const': ERROR, 'no-var': ERROR, 'agent-workflow/no-let': ERROR,
  'agent-workflow/no-class': ERROR, [ARROW_FUNCTIONS]: ERROR,
  'max-params': Object.freeze([ERROR, Object.freeze({ max: MAXIMUM_PARAMETER_COUNT })]), [NO_DEFAULT_EXPORT]: ERROR,
  [NO_THROW_LITERAL]: ERROR, 'no-empty': ERROR, [NO_USE_BEFORE_DEFINE]: ERROR,
  'no-else-return': Object.freeze([ERROR, Object.freeze({ allowElseIf: false })]), 'no-lonely-if': ERROR,
  'no-nested-ternary': ERROR, 'max-depth': Object.freeze([ERROR, Object.freeze({ max: MAXIMUM_DEPTH })]),
  'agent-workflow/env-in-entry-files': ERROR, 'import-x/no-cycle': Object.freeze([ERROR, Object.freeze({ commonjs: true })]),
  'import-x/no-self-import': ERROR, 'agent-workflow/import-through-index': ERROR, 'agent-workflow/names-case': ERROR,
});
const TYPESCRIPT_LAYER_RULES = Object.freeze({
  '@typescript-eslint/no-explicit-any': ERROR,
  '@typescript-eslint/consistent-type-assertions': Object.freeze([ERROR, Object.freeze({ assertionStyle: 'never' })]),
  '@typescript-eslint/no-non-null-assertion': ERROR,
  '@typescript-eslint/ban-ts-comment': Object.freeze([ERROR, Object.freeze({ 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true })]),
  '@typescript-eslint/naming-convention': Object.freeze([
    ERROR,
    Object.freeze({ selector: 'default', format: null }),
    Object.freeze({ selector: Object.freeze(['interface', 'typeAlias', 'enum', 'typeParameter']), format: Object.freeze(['PascalCase']) }),
  ]),
  [NO_IMPORT_TYPE_SIDE_EFFECTS]: ERROR,
  '@typescript-eslint/consistent-type-definitions': Object.freeze([ERROR, 'type']),
  [TYPESCRIPT_NO_USE_BEFORE_DEFINE]: ERROR,
});
const TYPED_LAYER_RULES = Object.freeze({
  '@typescript-eslint/no-floating-promises': ERROR,
  '@typescript-eslint/switch-exhaustiveness-check': ERROR,
  [ONLY_THROW_ERROR]: ERROR,
});

describe('spec:kit-lint/S1 the rules table', () => {
  it('holds exactly the four frozen layers, ids, options and replacements', async () => {
    const kitLintIndex = await import('./index.mjs');
    const { EXTENSIONS: extensions, RULE_LEVELS: ruleLevels, LAYER_NAMES: layerNames, TYPESCRIPT_EXTENSIONS: typescriptExtensions } = await import('./rules-table.mjs');
    const { RULE_LAYERS: ruleLayers, REPLACED_IDS: replacedRuleIdentifiers, LINTER_OPTIONS: linterOptions } = kitLintIndex;
    assert.deepEqual(extensions, [...JAVASCRIPT_EXTENSIONS, ...TYPESCRIPT_EXTENSIONS]);
    assert.deepEqual(typescriptExtensions, TYPESCRIPT_EXTENSIONS);
    assert.deepEqual(ruleLayers, [
      { name: ALL_LAYER, extensions: extensions, rules: ALL_LAYER_RULES },
      { name: JAVASCRIPT_LAYER, extensions: JAVASCRIPT_EXTENSIONS, rules: {} },
      { name: TYPESCRIPT_LAYER, extensions: TYPESCRIPT_EXTENSIONS, rules: TYPESCRIPT_LAYER_RULES },
      { name: TYPED_LAYER, extensions: TYPESCRIPT_EXTENSIONS, rules: TYPED_LAYER_RULES },
    ]);
    assert.deepEqual(ruleLevels, { ERROR, OFF });
    assert.deepEqual(layerNames, { ALL: ALL_LAYER, JAVASCRIPT: JAVASCRIPT_LAYER, TYPESCRIPT: TYPESCRIPT_LAYER, TYPED: TYPED_LAYER });
    assert.deepEqual(replacedRuleIdentifiers, {
      [NO_THROW_LITERAL]: ONLY_THROW_ERROR,
      [NO_USE_BEFORE_DEFINE]: TYPESCRIPT_NO_USE_BEFORE_DEFINE,
    });
    assert.deepEqual(linterOptions, { noInlineConfig: true });
    [extensions, typescriptExtensions, ruleLayers, replacedRuleIdentifiers, linterOptions, ruleLevels, layerNames].forEach(assertDeepFrozen);
    for (const layer of ruleLayers) assert.deepEqual(Object.keys(layer), LAYER_KEYS);
    const source = readFileSync(new URL(RULES_TABLE_FILE, import.meta.url), TEXT_ENCODING);
    assert.doesNotMatch(source, /(?:^|\n)\s*import\b|\bimport\s*\(|\brequire\s*\(/);
    assert.doesNotMatch(source, /\bexport\s*(?:\*(?:\s+as\s+\w+)?|\{[^}]*\})\s*from\b/);
  });
});

describe('spec:kit-lint/S2 opposite pairs and plugin ids', () => {
  it('names exactly the five opposites and every plugin rule once in the table', async () => {
    const { RULE_LAYERS: ruleLayers } = await import('./index.mjs');
    const { OPPOSITE_PAIRS: oppositePairs } = await import('./opposite-pairs.mjs');
    const { kitPlugin } = await import('../lint-plugin/index.mjs');
    assert.deepEqual(oppositePairs, [
      { id: LEGACY_FUNC_STYLE, option: DECLARATION_OPTION, kitId: ARROW_FUNCTIONS },
      { id: IMPORT_DEFAULT_EXPORT, kitId: NO_DEFAULT_EXPORT },
      { id: IMPORT_X_DEFAULT_EXPORT, kitId: NO_DEFAULT_EXPORT },
      { id: IMPORT_SPECIFIER_STYLE, option: PREFER_INLINE, kitId: NO_IMPORT_TYPE_SIDE_EFFECTS },
      { id: IMPORT_X_SPECIFIER_STYLE, option: PREFER_INLINE, kitId: NO_IMPORT_TYPE_SIDE_EFFECTS },
    ]);
    assertDeepFrozen(oppositePairs);
    const ruleIdentifiers = ruleLayers.flatMap((layer) => Object.keys(layer.rules));
    for (const pair of oppositePairs) assert.ok(ruleIdentifiers.includes(pair.kitId));
    assert.deepEqual(ruleIdentifiers.filter((ruleIdentifier) => ruleIdentifier.startsWith(PLUGIN_PREFIX)).sort(),
      Object.keys(kitPlugin.rules).map((name) => `${PLUGIN_PREFIX}${name}`).sort());
  });
});

describe('spec:kit-lint/S12 the index door and the bound run-files reader', () => {
  const makeProjectRoot = (context) => {
    const home = mkdtempSync(join(tmpdir(), TEMPORARY_ROOT_PREFIX));
    context.after(() => rmSync(home, { recursive: true, force: true }));
    const root = join(home, PROJECT_DIRECTORY);
    mkdirSync(root);
    return { root, home };
  };
  it('re-exports precisely the fourteen bindings from their owning files', async () => {
    const kitLintIndex = await import('./index.mjs');
    const rulesTable = await import('./rules-table.mjs');
    const pins = await import('./pins.mjs');
    const exportedBindings = {
      EXTENSIONS: rulesTable.EXTENSIONS, RULE_LAYERS: rulesTable.RULE_LAYERS,
      REPLACED_IDS: rulesTable.REPLACED_IDS, LINTER_OPTIONS: rulesTable.LINTER_OPTIONS,
      LAYER_NAMES: rulesTable.LAYER_NAMES, TYPESCRIPT_EXTENSIONS: rulesTable.TYPESCRIPT_EXTENSIONS,
      readPins: pins.readPins, PACKAGE_NAMES: pins.PACKAGE_NAMES, PINS_FILE: pins.PINS_FILE,
      compareVersionToBounds: pins.compareVersionToBounds, VERSION_ANSWERS: pins.VERSION_ANSWERS,
      readKitLintSettings: (await import('./settings.mjs')).readKitLintSettings,
      readProjectRunFiles: ignoresModule.readProjectRunFiles,
      OPPOSITE_PAIRS: (await import('./opposite-pairs.mjs')).OPPOSITE_PAIRS,
    };
    assert.deepEqual(Object.keys(kitLintIndex).sort(), Object.keys(exportedBindings).sort());
    for (const [name, binding] of Object.entries(exportedBindings)) {
      assert.notEqual(binding, undefined, name);
      assert.equal(kitLintIndex[name], binding, name);
    }
  });

  it('binds real git run files, all tracked extensions and only uncommitted run files', async (context) => {
    const { readRunFiles, readProjectRunFiles } = ignoresModule;
    const { SETTINGS_DEFAULTS: settingsDefaults } = await import('./settings.mjs');
    const { root, home } = makeProjectRoot(context);
    const { runGit, checkGit } = makeFixtureGit({ environment: process.env, home });
    makeFixtureRepo((argumentsList) => checkGit(argumentsList, root), root);
    const trackedFiles = [...TRACKED_FIXTURES].sort();
    for (const path of [...trackedFiles, NON_LINT_FILE]) writeFixtureText(root, { relativePath: path, text: FIXTURE_SOURCE });
    writeFixtureText(root, { relativePath: GITIGNORE, text: `${IGNORED_FILE}\n` });
    checkGit([ADD_COMMAND, ALL_FILES_PATH], root);
    checkGit([CONFIGURATION_FLAG, FIXTURE_AUTHOR, CONFIGURATION_FLAG, FIXTURE_AUTHOR_EMAIL, COMMIT_COMMAND, MESSAGE_FLAG, COMMIT_MESSAGE], root);
    for (const path of [EDITED_FILE, STAGED_FILE, EXCLUDED_FILE, NEW_FILE, IGNORED_FILE]) writeFixtureText(root, { relativePath: path, text: CHANGED_SOURCE });
    checkGit([ADD_COMMAND, STAGED_FILE], root);
    const settings = { ...settingsDefaults, ignores: [{ pattern: EXCLUDED_FILE, reason: EXCLUSION_REASON }] };
    const findGitEntry = () => join(root, GIT_DIR);
    const expected = readRunFiles({ root, settings, runGit, findGitEntry });
    assert.deepEqual(readProjectRunFiles({ root, settings }), { ...expected, tracked: trackedFiles, uncommitted: [EDITED_FILE, NEW_FILE, STAGED_FILE] });
  });

  it('answers empty git inventories without a repository', async (context) => {
    const { readProjectRunFiles } = ignoresModule;
    const { SETTINGS_DEFAULTS: settingsDefaults } = await import('./settings.mjs');
    const { root } = makeProjectRoot(context);
    writeFixtureText(root, { relativePath: KEPT_FILE, text: FIXTURE_SOURCE });
    const runFileInventory = readProjectRunFiles({ root, settings: settingsDefaults });
    assert.deepEqual(runFileInventory.files, [KEPT_FILE]);
    assert.deepEqual(runFileInventory.tracked, []);
    assert.deepEqual(runFileInventory.uncommitted, []);
  });

  it('the config delegates run discovery to the bound reader', () => {
    const source = readFileSync(new URL(KIT_CONFIG_FILE, import.meta.url), TEXT_ENCODING);
    assert.match(source, /\breadProjectRunFiles\s*\(/);
    assert.doesNotMatch(source, /node:child_process|\bspawn(?:Sync)?\s*\(\s*['"]git['"]/);
  });
});
