import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { makeFixtureRepo } from '../../../../scripts/testing/fixture-repo.mjs';
import { describe, it } from 'node:test';
import * as ignoresModule from './ignores.mjs';

const hermeticEnv = (home) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name))),
  HOME: home, XDG_CONFIG_HOME: home, GIT_CONFIG_GLOBAL: join(home, 'gitconfig'),
  GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_SYSTEM: '/dev/null', GIT_ATTR_NOSYSTEM: '1', LC_ALL: 'C',
});

const ALL = {
  'prefer-const': 'error', 'no-var': 'error', 'agent-workflow/no-let': 'error',
  'agent-workflow/no-class': 'error', 'agent-workflow/arrow-functions': 'error',
  'max-params': ['error', { max: 2 }], 'agent-workflow/no-default-export': 'error',
  'no-throw-literal': 'error', 'no-empty': 'error', 'no-use-before-define': 'error',
  'no-else-return': ['error', { allowElseIf: false }], 'no-lonely-if': 'error',
  'no-nested-ternary': 'error', 'max-depth': ['error', { max: 2 }],
  'agent-workflow/env-in-entry-files': 'error', 'import-x/no-cycle': ['error', { commonjs: true }],
  'import-x/no-self-import': 'error', 'agent-workflow/import-through-index': 'error',
};
const TS = {
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  '@typescript-eslint/no-non-null-assertion': 'error',
  '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true }],
  '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
  '@typescript-eslint/no-use-before-define': 'error',
};
const TYPED = {
  '@typescript-eslint/no-floating-promises': 'error',
  '@typescript-eslint/switch-exhaustiveness-check': 'error',
  '@typescript-eslint/only-throw-error': 'error',
};

describe('spec:kit-lint/S1 the rules table', () => {
  it('holds exactly the four frozen layers, ids, options and replacements', async () => {
    const table = await import('./index.mjs');
    const { EXTENSIONS } = await import('./rules-table.mjs');
    const { RULE_LAYERS, REPLACED_IDS, LINTER_OPTIONS } = table;
    assert.deepEqual(EXTENSIONS, ['.js', '.mjs', '.cjs', '.jsx', '.ts', '.mts', '.cts', '.tsx']);
    const namingId = '@typescript-eslint/naming-convention';
    assert.equal(RULE_LAYERS.length, 4);
    const naming = RULE_LAYERS[2].rules[namingId];
    assert.ok(Array.isArray(naming));
    assert.equal(naming[0], 'error');
    assert.ok(naming.slice(1).some((selector) => selector.selector === 'default' && selector.format === null));
    assert.ok(naming.slice(1).some((selector) => selector.selector === 'typeLike' && JSON.stringify(selector.format) === '["PascalCase"]'));
    assert.deepEqual(RULE_LAYERS, [
      { name: 'all', extensions: EXTENSIONS, rules: ALL },
      { name: 'js', extensions: EXTENSIONS.slice(0, 4), rules: { 'agent-workflow/names-case': 'error' } },
      { name: 'ts', extensions: EXTENSIONS.slice(4), rules: { ...TS, [namingId]: naming } },
      { name: 'typed', extensions: EXTENSIONS.slice(4), rules: TYPED },
    ]);
    assert.deepEqual(REPLACED_IDS, {
      'no-throw-literal': '@typescript-eslint/only-throw-error',
      'no-use-before-define': '@typescript-eslint/no-use-before-define',
    });
    assert.deepEqual(LINTER_OPTIONS, { noInlineConfig: true });
    for (const value of [EXTENSIONS, RULE_LAYERS, REPLACED_IDS, LINTER_OPTIONS]) assert.ok(Object.isFrozen(value));
    for (const layer of RULE_LAYERS) {
      assert.ok(Object.isFrozen(layer), layer.name);
      assert.ok(Object.isFrozen(layer.rules), layer.name);
      for (const setting of Object.values(layer.rules)) if (Array.isArray(setting)) assert.ok(Object.isFrozen(setting));
    }
    const source = readFileSync(new URL('./rules-table.mjs', import.meta.url), 'utf8');
    assert.doesNotMatch(source, /(?:^|\n)\s*import\b|\bimport\s*\(|\brequire\s*\(/);
    assert.doesNotMatch(source, /\bexport\s*(?:\*|\{[^}]*\})\s*from\b/);
  });
});

describe('spec:kit-lint/S2 opposite pairs and plugin ids', () => {
  it('names exactly the three opposites and every plugin rule once in the table', async () => {
    const { RULE_LAYERS } = await import('./index.mjs');
    const { OPPOSITE_PAIRS } = await import('./opposite-pairs.mjs');
    const { kitPlugin } = await import('../lint-plugin/index.mjs');
    assert.deepEqual(OPPOSITE_PAIRS, [
      { id: 'func-style', option: 'declaration', kitId: 'agent-workflow/arrow-functions' },
      { id: 'import/prefer-default-export', kitId: 'agent-workflow/no-default-export' },
      { id: 'import-x/prefer-default-export', kitId: 'agent-workflow/no-default-export' },
    ]);
    assert.ok(Object.isFrozen(OPPOSITE_PAIRS));
    for (const pair of OPPOSITE_PAIRS) assert.ok(Object.isFrozen(pair));
    const ids = RULE_LAYERS.flatMap((layer) => Object.keys(layer.rules));
    for (const pair of OPPOSITE_PAIRS) assert.ok(ids.includes(pair.kitId));
    assert.deepEqual(ids.filter((id) => id.startsWith('agent-workflow/')).sort(),
      Object.keys(kitPlugin.rules).map((name) => `agent-workflow/${name}`).sort());
  });
});

describe("spec:kit-lint/S12 the index re-exports exactly RULE_LAYERS, REPLACED_IDS, LINTER_OPTIONS, EXTENSIONS, readPins, readKitLintSettings, readProjectRunFiles and OPPOSITE_PAIRS, each the very export of its file, and readProjectRunFiles over a temp git repository answers what readRunFiles answers with the real git spawn and walk up bound, and also the tracked files of the eight extensions and the run files git lists as modified, staged or untracked and not ignored, kit-config.mjs calling it and holding no git discovery of its own", () => {
  const makeRoot = (context) => {
    const home = mkdtempSync(join(tmpdir(), 'lint-reader-'));
    context.after(() => rmSync(home, { recursive: true, force: true }));
    const root = join(home, 'project');
    mkdirSync(root);
    return { root, home };
  };
  const write = ({ root, path, text = 'export const fixture = 1;' }) => {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  const findGitEntry = (root) => {
    const entry = join(root, '.git');
    if (existsSync(entry)) return entry;
    const parent = dirname(root);
    return parent === root ? undefined : findGitEntry(parent);
  };

  it('re-exports precisely the eight original bindings', async () => {
    const index = await import('./index.mjs');
    const table = await import('./rules-table.mjs');
    const exports = {
      EXTENSIONS: table.EXTENSIONS, RULE_LAYERS: table.RULE_LAYERS,
      REPLACED_IDS: table.REPLACED_IDS, LINTER_OPTIONS: table.LINTER_OPTIONS,
      readPins: (await import('./pins.mjs')).readPins,
      readKitLintSettings: (await import('./settings.mjs')).readKitLintSettings,
      readProjectRunFiles: ignoresModule.readProjectRunFiles,
      OPPOSITE_PAIRS: (await import('./opposite-pairs.mjs')).OPPOSITE_PAIRS,
    };
    assert.deepEqual(Object.keys(index).sort(), Object.keys(exports).sort());
    for (const [name, binding] of Object.entries(exports)) {
      assert.notEqual(binding, undefined, name);
      assert.equal(index[name], binding, name);
    }
  });

  it('binds real git run files, all tracked extensions and only uncommitted run files', async (context) => {
    const { readRunFiles, readProjectRunFiles } = ignoresModule;
    const { SETTINGS_DEFAULTS } = await import('./settings.mjs');
    const { root, home } = makeRoot(context);
    const runGit = (args, cwd) => spawnSync('git', args, { cwd, encoding: 'utf8', env: hermeticEnv(home) });
    const checkGit = (args) => {
      const answer = runGit(args, root);
      assert.ifError(answer.error);
      assert.equal(answer.signal, null);
      assert.equal(answer.status, 0, answer.stderr);
    };
    makeFixtureRepo(checkGit, root);
    const tracked = ['clean.cjs', 'edit.js', 'staged.mjs', 'nested/a.jsx', 'a.ts', 'a.mts', 'a.cts', 'a.tsx', 'excluded.ts'].sort();
    for (const path of [...tracked, 'readme.txt']) write({ root, path });
    write({ root, path: '.gitignore', text: 'ignored.js\n' });
    checkGit(['add', '.']);
    checkGit(['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', 'commit', '-m', 'Fixture']);
    for (const path of ['edit.js', 'staged.mjs', 'excluded.ts', 'new.js', 'ignored.js']) write({ root, path, text: 'export const changed = 2;' });
    checkGit(['add', 'staged.mjs']);
    const settings = { ...SETTINGS_DEFAULTS, ignores: [{ pattern: 'excluded.ts', reason: 'Generated' }] };
    const expected = readRunFiles({ root, settings, runGit, findGitEntry });
    assert.deepEqual(readProjectRunFiles({ root, settings }), { ...expected, tracked, uncommitted: ['edit.js', 'new.js', 'staged.mjs'] });
  });

  it('answers empty git inventories without a repository', async (context) => {
    const { readProjectRunFiles } = ignoresModule;
    const { SETTINGS_DEFAULTS } = await import('./settings.mjs');
    const { root } = makeRoot(context);
    write({ root, path: 'kept.js' });
    const answer = readProjectRunFiles({ root, settings: SETTINGS_DEFAULTS });
    assert.deepEqual(answer.files, ['kept.js']);
    assert.deepEqual(answer.tracked, []);
    assert.deepEqual(answer.uncommitted, []);
  });

  it('the config delegates run discovery to the bound reader', () => {
    const source = readFileSync(new URL('./kit-config.mjs', import.meta.url), 'utf8');
    assert.match(source, /\breadProjectRunFiles\s*\(/);
    assert.doesNotMatch(source, /node:child_process|\bspawn(?:Sync)?\s*\(\s*['"]git['"]/);
  });
});
