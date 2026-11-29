import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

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
    assert.deepEqual(Object.keys(table).sort(), ['LINTER_OPTIONS', 'REPLACED_IDS', 'RULE_LAYERS']);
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
