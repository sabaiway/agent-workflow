import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const readIds = (text) => [...text.matchAll(/`([^`\s]*[-/][^`\s]*)`/g)].map((match) => match[1]);

describe('spec:kit-lint/S11 the theme and the table say the same', () => {
  it('matches both ways, checks the layer kinds, replacements and linter option', async () => {
    const { RULE_LAYERS, REPLACED_IDS, LINTER_OPTIONS } = await import('../references/scripts/kit-lint/index.mjs');
    const theme = readFileSync(new URL('../references/rules/code-rules-js-ts.md', import.meta.url), 'utf8');
    const rules = theme.split('\n').filter((line) => line.startsWith('- ') || line.startsWith('For JS and TS files these ids'));
    const ids = new Set(readIds(theme));
    const tableIds = new Set();
    for (const layer of RULE_LAYERS) {
      for (const [id, setting] of Object.entries(layer.rules)) {
        assert.equal(Array.isArray(setting) ? setting[0] : setting, 'error', id);
        assert.ok(ids.has(id), `${layer.name}: ${id} is missing from the theme`);
        assert.equal(['ts', 'typed'].includes(layer.name), id.startsWith('@typescript-eslint/'), id);
        tableIds.add(id);
      }
    }
    assert.deepEqual([...ids].sort(), [...tableIds].sort());
    for (const [id, replacement] of Object.entries(REPLACED_IDS)) {
      assert.ok(rules.some((rule) => {
        const ruleIds = readIds(rule);
        return ruleIds.includes(id) && ruleIds.includes(replacement);
      }), `${id} and ${replacement} must name one rule`);
    }
    assert.equal(LINTER_OPTIONS.noInlineConfig, true);
    assert.ok(theme.includes('`linterOptions.noInlineConfig`'));
  });
});
