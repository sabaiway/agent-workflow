import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const UTF8 = 'utf8';
const TEMPORARY_ROOT_PREFIX = 'lint-pins-';
const DIRECTORY = 'directory';
const STRING_TYPE = 'string';
const SCOPES = {
  eslint: 'all', 'eslint-plugin-import-x': 'all', 'typescript-eslint': 'ts',
  'eslint-import-resolver-typescript': 'ts', typescript: 'ts',
};
const SCHEMA = 1;
const MINIMUM_ESLINT_MAJOR = 9;
const MINIMUM_ESLINT_MINOR = 24;
const ESLINT_PACKAGE = 'eslint';
const PINS_FILENAME = 'pins.json';
const ROOT_MANIFEST = '../../../../package.json';
const FIXTURE_VERSION = '10.2.1';
const baseDocument = {
  schema: SCHEMA,
  packages: Object.entries(SCOPES).map(([name, scope]) => ({
    name, scope, version: FIXTURE_VERSION, range: `^${FIXTURE_VERSION}`,
  })),
};
const createRoot = (context) => {
  const root = mkdtempSync(join(tmpdir(), TEMPORARY_ROOT_PREFIX));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
};
const parseVersion = (version) => version.split('.').map(Number);
const omitKey = (object, key) => Object.fromEntries(Object.entries(object).filter(([name]) => name !== key));
const changeEntry = (change) => ({ ...baseDocument, packages: [change(baseDocument.packages[0]), ...baseDocument.packages.slice(1)] });

describe("spec:kit-lint/S3 pin validation", () => {
  it('reads the frozen exact pins in file order and matches the root devDependencies', async () => {
    const { PINS_FILE: pinsFile, readPins } = await import('./pins.mjs');
    assert.equal(pinsFile, PINS_FILENAME);
    const pinDocument = JSON.parse(readFileSync(new URL(pinsFile, import.meta.url), UTF8));
    const pins = readPins();
    assert.deepEqual(pins, pinDocument.packages);
    assert.ok(Object.isFrozen(pins));
    assert.equal(pins.length, Object.keys(SCOPES).length);
    assert.deepEqual(Object.fromEntries(pins.map(({ name, scope }) => [name, scope])), SCOPES);
    for (const pin of pins) {
      assert.ok(Object.isFrozen(pin));
      assert.match(pin.version, /^\d+\.\d+\.\d+$/);
      assert.match(pin.range, /^\^\d+\.\d+\.\d+$/);
      const [floorMajor, floorMinor, floorPatch] = parseVersion(pin.range.slice(1));
      const [versionMajor, versionMinor, versionPatch] = parseVersion(pin.version);
      assert.equal(floorMajor, versionMajor);
      assert.ok(floorMinor < versionMinor || (floorMinor === versionMinor && floorPatch <= versionPatch));
    }
    const [major, minor] = parseVersion(pins.find(({ name }) => name === ESLINT_PACKAGE).version);
    assert.ok(major > MINIMUM_ESLINT_MAJOR || (major === MINIMUM_ESLINT_MAJOR && minor >= MINIMUM_ESLINT_MINOR));
    const manifest = JSON.parse(readFileSync(new URL(ROOT_MANIFEST, import.meta.url), UTF8));
    assert.deepEqual(manifest.devDependencies, Object.fromEntries(pins.map(({ name, version }) => [name, version])));
  });

  for (const [version, range, expected] of [
    ['10.3.0-beta.1', '^10.2.0', 'inexact'],
  ]) {
    it(`classifies ${version} against ${range} as ${expected}`, async () => {
      const { compareToCaretRange } = await import('./pins.mjs');
      assert.equal(compareToCaretRange(version, range), expected);
    });
  }

  it('accepts a lower caret floor in the same major', async (context) => {
    const { PINS_FILE: pinsFile, readPins } = await import('./pins.mjs');
    const root = createRoot(context);
    const fixture = changeEntry((entry) => ({ ...entry, range: '^10.1.9' }));
    writeFileSync(join(root, pinsFile), JSON.stringify(fixture));
    assert.deepEqual(readPins(root), fixture.packages);
  });

  const refusals = [
    ['missing file', undefined, '', /read|ENOENT|missing|not found/i],
    ['directory', DIRECTORY, '', /read|directory|EISDIR/i],
    ['invalid JSON', '{', '', /JSON/i],
    ['non-object', [], '', /object/i],
    ['unknown key', { ...baseDocument, extra: true }, 'extra', /unknown|unexpected|extra/i],
    ['missing key', omitKey(baseDocument, 'packages'), 'packages', /missing|required/i],
    ['missing schema', omitKey(baseDocument, 'schema'), 'schema', /missing|required/i],
    ['schema', { ...baseDocument, schema: 2 }, 'schema', /must be integer 1/i],
    ['non-numeric schema', { ...baseDocument, schema: '1' }, 'schema', /must be integer 1/i],
    ['non-array', { ...baseDocument, packages: {} }, 'packages', /array/i],
    ['empty array', { ...baseDocument, packages: [] }, 'packages', /empty|non-empty|required/i],
    ['non-object entry', changeEntry(() => 'eslint'), 'packages', /object/i],
    ['unknown entry key', changeEntry((entry) => ({ ...entry, extra: true })), 'extra', /unknown|unexpected|extra/i],
    ['missing entry key', changeEntry((entry) => omitKey(entry, 'version')), 'version', /missing|required/i],
    ...['name', 'version', 'range', 'scope'].map((key) => [`non-string ${key}`, changeEntry((entry) => ({ ...entry, [key]: 3 })), key, /string/i]),
    ['inexact version', changeEntry((entry) => ({ ...entry, version: `^${FIXTURE_VERSION}` })), 'version', /exact|semver/i],
    ['floor above version', changeEntry((entry) => ({ ...entry, range: '^10.2.2' })), 'range', /above/i],
    ['floor in another major', changeEntry((entry) => ({ ...entry, range: '^9.24.0' })), 'range', /major/i],
    ['wrong range', changeEntry((entry) => ({ ...entry, range: `~${FIXTURE_VERSION}` })), 'range', /caret|\^/i],
    ['unknown scope', changeEntry((entry) => ({ ...entry, scope: 'other' })), 'scope', /\ball\b|\bts\b/i],
    ['duplicate', { ...baseDocument, packages: [...baseDocument.packages, baseDocument.packages[0]] }, 'name', /duplicate/i],
    ['missing package', { ...baseDocument, packages: baseDocument.packages.slice(1) }, 'packages', /missing package/i],
    ['unexpected package', { ...baseDocument, packages: [...baseDocument.packages, { ...baseDocument.packages[0], name: 'other' }] }, 'packages', /unexpected|unknown|other/i],
    ['wrong package scope', changeEntry((entry) => ({ ...entry, scope: 'ts' })), 'scope', /eslint must have.*all/i],
  ];
  for (const [label, document, field, cause] of refusals) {
    it(`refuses ${label}, naming the file, field and cause`, async (context) => {
      const { PINS_FILE: pinsFile, readPins } = await import('./pins.mjs');
      const root = createRoot(context);
      const path = join(root, pinsFile);
      if (document === DIRECTORY) mkdirSync(path);
      if (document !== DIRECTORY && document !== undefined) writeFileSync(path, typeof document === STRING_TYPE ? document : JSON.stringify(document));
      assert.throws(() => readPins(root), (error) => {
        assert.ok(error.message.includes(path), error.message);
        const detail = error.message.replace(path, '');
        if (field) assert.ok(detail.includes(field), error.message);
        assert.match(field ? detail.replace(field, '') : detail, cause);
        return true;
      });
    });
  }
});
