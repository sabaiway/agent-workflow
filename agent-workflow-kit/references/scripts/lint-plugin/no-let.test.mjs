import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';

const getImportSource = (node) => {
  if (node.type === 'ImportDeclaration' || node.type === 'ImportExpression' || node.type.startsWith('Export')) return node.source;
  if (node.type === 'CallExpression' && node.callee.name === 'require') return node.arguments[0];
  return undefined;
};
const checkImports = (node, name) => {
  if (!node || typeof node !== 'object') return;
  const source = getImportSource(node);
  if (source !== undefined && source !== null) {
    assert.equal(source.type, 'Literal', name);
    assert.ok(typeof source.value === 'string' && source.value.startsWith('node:') && isBuiltin(source.value), name);
  }
  for (const child of Object.values(node)) {
    if (Array.isArray(child)) {
      for (const item of child) if (item?.type) checkImports(item, name);
    } else if (child?.type) checkImports(child, name);
  }
};

describe('spec:lint-plugin/S1 no-let', () => {
  it('reports let declarations including loop heads, not const or var', async () => {
    const { kitPlugin } = await import('./index.mjs');
    new RuleTester().run('no-let', kitPlugin.rules['no-let'], {
      valid: ['const value = 1;', 'var value = 1;'],
      invalid: ['let value = 1;', 'for (let index = 0; index < 2; index++) {}']
        .map((code) => ({ code, errors: [{ message: /let/i }] })),
    });
  });
});

describe('spec:lint-plugin/S8 the plugin index', () => {
  it('exports only the plugin and the seven original rules', async () => {
    const plugin = await import('./index.mjs');
    const rules = {
      'no-let': (await import('./no-let.mjs')).noLet,
      'no-class': (await import('./no-class.mjs')).noClass,
      'arrow-functions': (await import('./arrow-functions.mjs')).arrowFunctions,
      'env-in-entry-files': (await import('./env-in-entry-files.mjs')).envInEntryFiles,
      'no-default-export': (await import('./no-default-export.mjs')).noDefaultExport,
      'names-case': (await import('./names-case.mjs')).namesCase,
      'import-through-index': (await import('./import-through-index.mjs')).importThroughIndex,
    };
    assert.deepEqual(Object.keys(plugin), ['kitPlugin']);
    assert.equal(plugin.kitPlugin.meta.name, 'agent-workflow');
    assert.deepEqual(Object.keys(plugin.kitPlugin.rules).sort(), Object.keys(rules).sort());
    for (const [name, rule] of Object.entries(rules)) {
      assert.ok(rule && typeof rule.create === 'function', name);
      assert.equal(plugin.kitPlugin.rules[name], rule, name);
      const source = readFileSync(new URL(`./${name}.mjs`, import.meta.url), 'utf8');
      checkImports(tseslint.parser.parseForESLint(source, { sourceType: 'module' }).ast, name);
    }
  });
});
