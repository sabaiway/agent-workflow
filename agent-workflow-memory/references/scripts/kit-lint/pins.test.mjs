import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const SCOPES = {
  eslint: 'all', 'eslint-plugin-import-x': 'all', 'typescript-eslint': 'ts',
  'eslint-import-resolver-typescript': 'ts', typescript: 'ts',
};
const FIXTURE_VERSION = '10.0.0';
const BASE = {
  schema: 1,
  packages: Object.entries(SCOPES).map(([name, scope]) => ({
    name, scope, version: FIXTURE_VERSION, range: `^${FIXTURE_VERSION}`,
  })),
};
const omitKey = (object, key) => Object.fromEntries(Object.entries(object).filter(([name]) => name !== key));
const changeEntry = (change) => ({ ...BASE, packages: [change(BASE.packages[0]), ...BASE.packages.slice(1)] });

describe('spec:kit-lint/S3 pins', () => {
  it('reads the frozen exact pins in file order and matches the root devDependencies', async () => {
    const { PINS_FILE, readPins } = await import('./pins.mjs');
    assert.equal(PINS_FILE, 'pins.json');
    const raw = JSON.parse(readFileSync(new URL(PINS_FILE, import.meta.url), 'utf8'));
    const pins = readPins();
    assert.deepEqual(pins, raw.packages);
    assert.ok(Object.isFrozen(pins));
    assert.equal(pins.length, Object.keys(SCOPES).length);
    assert.deepEqual(Object.fromEntries(pins.map(({ name, scope }) => [name, scope])), SCOPES);
    for (const pin of pins) {
      assert.ok(Object.isFrozen(pin));
      assert.match(pin.version, /^\d+\.\d+\.\d+$/);
      assert.equal(pin.range, `^${pin.version}`);
    }
    const [major, minor] = pins.find(({ name }) => name === 'eslint').version.split('.').map(Number);
    assert.ok(major > 9 || (major === 9 && minor >= 24));
    const pkg = JSON.parse(readFileSync(new URL('../../../../package.json', import.meta.url), 'utf8'));
    assert.deepEqual(pkg.devDependencies, Object.fromEntries(pins.map(({ name, version }) => [name, version])));
  });

  const refusals = [
    ['missing file', undefined, '', /read|ENOENT|missing|not found/i],
    ['directory', 'directory', '', /read|directory|EISDIR/i],
    ['invalid JSON', '{', '', /JSON/i],
    ['non-object', [], '', /object/i],
    ['unknown key', { ...BASE, extra: true }, 'extra', /unknown|unexpected|extra/i],
    ['missing key', omitKey(BASE, 'packages'), 'packages', /missing|required/i],
    ['missing schema', omitKey(BASE, 'schema'), 'schema', /missing|required/i],
    ['schema', { ...BASE, schema: 2 }, 'schema', /1|integer/i],
    ['non-numeric schema', { ...BASE, schema: '1' }, 'schema', /1|integer|number/i],
    ['non-array', { ...BASE, packages: {} }, 'packages', /array/i],
    ['empty array', { ...BASE, packages: [] }, 'packages', /empty|non-empty|required/i],
    ['non-object entry', changeEntry(() => 'eslint'), 'packages', /object/i],
    ['unknown entry key', changeEntry((entry) => ({ ...entry, extra: true })), 'extra', /unknown|unexpected|extra/i],
    ['missing entry key', changeEntry((entry) => omitKey(entry, 'version')), 'version', /missing|required/i],
    ...['name', 'version', 'range', 'scope'].map((key) => [`non-string ${key}`, changeEntry((entry) => ({ ...entry, [key]: 3 })), key, /string/i]),
    ['inexact version', changeEntry((entry) => ({ ...entry, version: `^${FIXTURE_VERSION}` })), 'version', /exact|semver/i],
    ['wrong range', changeEntry((entry) => ({ ...entry, range: `~${FIXTURE_VERSION}` })), 'range', /caret|\^/i],
    ['unknown scope', changeEntry((entry) => ({ ...entry, scope: 'other' })), 'scope', /\ball\b|\bts\b/i],
    ['duplicate', { ...BASE, packages: [...BASE.packages, BASE.packages[0]] }, 'name', /duplicate/i],
    ['missing package', { ...BASE, packages: BASE.packages.slice(1) }, 'packages', /missing|eslint|required/i],
    ['unexpected package', { ...BASE, packages: [...BASE.packages, { ...BASE.packages[0], name: 'other' }] }, 'packages', /unexpected|unknown|other/i],
    ['wrong package scope', changeEntry((entry) => ({ ...entry, scope: 'ts' })), 'scope', /eslint|all/i],
  ];
  for (const [label, value, field, cause] of refusals) {
    it(`refuses ${label}, naming the file, field and cause`, async () => {
      const { PINS_FILE, readPins } = await import('./pins.mjs');
      const root = mkdtempSync(join(tmpdir(), 'lint-pins-'));
      const path = join(root, PINS_FILE);
      try {
        if (value === 'directory') mkdirSync(path);
        else if (value !== undefined) writeFileSync(path, typeof value === 'string' ? value : JSON.stringify(value));
        assert.throws(() => readPins(root), (error) => {
          assert.ok(error.message.includes(path), error.message);
          const detail = error.message.replace(path, '');
          if (field) assert.ok(detail.includes(field), error.message);
          assert.match(field ? detail.replace(field, '') : detail, cause);
          return true;
        });
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    });
  }
});
