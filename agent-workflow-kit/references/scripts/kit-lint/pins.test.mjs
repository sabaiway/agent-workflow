import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { NODE_MODULES, PACKAGE_JSON } from '../shared/index.mjs';

const UTF8 = 'utf8';
const TEMPORARY_ROOT_PREFIX = 'lint-pins-';
const DIRECTORY = 'directory';
const STRING_TYPE = 'string';
const ESLINT_PACKAGE = 'eslint';
const TYPESCRIPT_PACKAGE = 'typescript';
const TYPESCRIPT_ESLINT_PACKAGE = 'typescript-eslint';
const TYPESCRIPT_SCOPE = 'ts';
const SCOPES = {
  [ESLINT_PACKAGE]: 'all', 'eslint-plugin-import-x': 'all', [TYPESCRIPT_ESLINT_PACKAGE]: TYPESCRIPT_SCOPE,
  'eslint-import-resolver-typescript': TYPESCRIPT_SCOPE, [TYPESCRIPT_PACKAGE]: TYPESCRIPT_SCOPE,
};
const SCHEMA = 2;
const LEGACY_SCHEMA = 1;
const LOWEST_ESLINT_VERSION = '9.24.0';
const PINS_FILENAME = 'pins.json';
const ROOT_DIRECTORY = '../../../../';
const VERSION_SEPARATOR = '.';
const NEXT_MAJOR_STEP = 1;
const EXACT_VERSION_PATTERN = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const NON_BLANK_PATTERN = /\S/;
const DOCUMENT_KEYS = Object.freeze(['packages', 'schema']);
const PIN_KEYS = Object.freeze(['name', 'version', 'lowest', 'firstUnsupported', 'reason', 'scope']);
const VERSION_ANSWERS = Object.freeze({ below: 'below', inside: 'inside', above: 'above', inexact: 'inexact' });
const COMPARISON_BOUNDS = Object.freeze({ lowest: '10.9.9', firstUnsupported: '11.0.0' });
const openBounds = Object.freeze({ lowest: COMPARISON_BOUNDS.lowest });
const versionCases = Object.freeze([
  ['10.9.8', COMPARISON_BOUNDS, VERSION_ANSWERS.below],
  [COMPARISON_BOUNDS.lowest, COMPARISON_BOUNDS, VERSION_ANSWERS.inside],
  ['10.10.0', COMPARISON_BOUNDS, VERSION_ANSWERS.inside],
  [COMPARISON_BOUNDS.firstUnsupported, COMPARISON_BOUNDS, VERSION_ANSWERS.above],
  ['11.0.1', COMPARISON_BOUNDS, VERSION_ANSWERS.above],
  ['10.10.0-beta.1', COMPARISON_BOUNDS, VERSION_ANSWERS.inexact],
  ['99.0.0', openBounds, VERSION_ANSWERS.inside],
]);
const INEXACT_VERSION = '10.2.1-beta.1';
const BLANK_REASON = ' \t ';
const WRONG_TYPE = 3;
const OTHER_PACKAGE = 'other';
const FIRST_ENTRY_INDEX = 0;
const REMAINING_ENTRY_INDEX = 1;
const EMPTY_FIELD = '';
const INVALID_JSON = '{';
const MISSING_FIELD_PATTERN = /missing|required/i;
const STRING_PATTERN = /string/i;
const EXACT_PATTERN = /exact|semver/i;
const SCHEMA_PATTERN = /must be integer 2/i;
const rootDirectory = new URL(ROOT_DIRECTORY, import.meta.url);
const readDocument = (file) => JSON.parse(readFileSync(file, UTF8));
const shippedDocument = readDocument(new URL(PINS_FILENAME, import.meta.url));
const createRoot = (context) => {
  const root = mkdtempSync(join(tmpdir(), TEMPORARY_ROOT_PREFIX));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
};
const describeNextMajor = (version) => {
  const [major] = version.split(VERSION_SEPARATOR).map(Number);
  return `${major + NEXT_MAJOR_STEP}.0.0`;
};

const changeEntry = (document, change) => ({
  ...document,
  packages: [change(document.packages[FIRST_ENTRY_INDEX]), ...document.packages.slice(REMAINING_ENTRY_INDEX)],
});
const testPins = (body) => async (context) => body(await import('./pins.mjs'), context);
const writeFixture = (file, document) => {
  if (document === undefined) return;
  if (document === DIRECTORY) return mkdirSync(file);
  return writeFileSync(file, typeof document === STRING_TYPE ? document : JSON.stringify(document));
};
const checkRefusal = (file, { field, cause }) => (error) => {
  assert.ok(error.message.includes(file), error.message);
  const detail = error.message.replace(file, EMPTY_FIELD);
  if (field) assert.ok(detail.includes(field), error.message);
  assert.match(field ? detail.replace(field, EMPTY_FIELD) : detail, cause);
  return true;
};

const createKeyRefusals = (key) => {
  const field = `packages[${FIRST_ENTRY_INDEX}].${key}`;
  return [
    [`missing entry key ${key}`, changeEntry(shippedDocument, (entry) => ({ ...entry, [key]: undefined })), field, MISSING_FIELD_PATTERN],
    [`non-string ${key}`, changeEntry(shippedDocument, (entry) => ({ ...entry, [key]: WRONG_TYPE })), field, STRING_PATTERN],
  ];
};

const refusalCases = [
  ['missing file', undefined, EMPTY_FIELD, /read|ENOENT|missing|not found/i],
  ['directory', DIRECTORY, EMPTY_FIELD, /read|directory|EISDIR/i],
  ['invalid JSON', INVALID_JSON, EMPTY_FIELD, /JSON/i],
  ['non-object', [], EMPTY_FIELD, /object/i],
  ['unknown key', { ...shippedDocument, extra: true }, 'extra', /unknown|unexpected|extra/i],
  ['missing key', { ...shippedDocument, packages: undefined }, 'packages', MISSING_FIELD_PATTERN],
  ['missing schema', { ...shippedDocument, schema: undefined }, 'schema', MISSING_FIELD_PATTERN],
  ['schema 1', { ...shippedDocument, schema: LEGACY_SCHEMA }, 'schema', SCHEMA_PATTERN],
  ['non-numeric schema', { ...shippedDocument, schema: String(SCHEMA) }, 'schema', SCHEMA_PATTERN],
  ['non-array', { ...shippedDocument, packages: {} }, 'packages', /array/i],
  ['empty array', { ...shippedDocument, packages: [] }, 'packages', /empty|non-empty|required/i],
  ['non-object entry', changeEntry(shippedDocument, () => ESLINT_PACKAGE), 'packages', /object/i],
  ['unknown entry key', changeEntry(shippedDocument, (entry) => ({ ...entry, extra: true })), 'extra', /unknown|unexpected|extra/i],
  ...PIN_KEYS.flatMap(createKeyRefusals),
  ['inexact version', changeEntry(shippedDocument, (entry) => ({ ...entry, version: INEXACT_VERSION })), 'version', EXACT_PATTERN],
  ['inexact lowest', changeEntry(shippedDocument, (entry) => ({ ...entry, lowest: INEXACT_VERSION })), 'lowest', EXACT_PATTERN],
  ['inexact firstUnsupported', changeEntry(shippedDocument, (entry) => ({ ...entry, firstUnsupported: INEXACT_VERSION })), 'firstUnsupported', EXACT_PATTERN],
  ['lowest above version', changeEntry(shippedDocument, (entry) => ({ ...entry, lowest: describeNextMajor(entry.version) })), 'lowest', /above|higher|greater|exceed|at or below/i],
  ['firstUnsupported at version', changeEntry(shippedDocument, (entry) => ({ ...entry, firstUnsupported: entry.version })), 'firstUnsupported', /above|higher|greater|equal|at or below|after/i],
  ['blank reason', changeEntry(shippedDocument, (entry) => ({ ...entry, reason: BLANK_REASON })), 'reason', /blank|empty|text/i],
  ['unknown scope', changeEntry(shippedDocument, (entry) => ({ ...entry, scope: OTHER_PACKAGE })), 'scope', /\ball\b|\bts\b/i],
  ['duplicate', { ...shippedDocument, packages: [...shippedDocument.packages, shippedDocument.packages[FIRST_ENTRY_INDEX]] }, 'name', /duplicate/i],
  ['missing package', { ...shippedDocument, packages: shippedDocument.packages.slice(REMAINING_ENTRY_INDEX) }, 'packages', /missing package/i],
  ['unexpected package', { ...shippedDocument, packages: [...shippedDocument.packages, { ...shippedDocument.packages[FIRST_ENTRY_INDEX], name: OTHER_PACKAGE }] }, 'packages', /unexpected|unknown|other/i],
  ['wrong package scope', changeEntry(shippedDocument, (entry) => ({ ...entry, scope: TYPESCRIPT_SCOPE })), 'scope', /eslint must have.*all/i],
];

describe('spec:kit-lint/S3 pin validation', () => {
  it('reads the frozen pins and bounds in file order and matches the root devDependencies', testPins(({ PINS_FILE: pinsFile, readPins }) => {
    assert.equal(pinsFile, PINS_FILENAME);
    assert.deepEqual(Object.keys(shippedDocument).sort(), DOCUMENT_KEYS);
    assert.equal(shippedDocument.schema, SCHEMA);
    const pins = readPins();
    assert.deepEqual(pins, shippedDocument.packages);
    assert.ok(Object.isFrozen(pins));
    assert.equal(pins.length, Object.keys(SCOPES).length);
    assert.deepEqual(Object.fromEntries(pins.map(({ name, scope }) => [name, scope])), SCOPES);
    for (const pin of pins) {
      assert.ok(Object.isFrozen(pin));
      assert.deepEqual(Object.keys(pin).sort(), [...PIN_KEYS].sort(), pin.name);
      assert.match(pin.version, EXACT_VERSION_PATTERN);
      assert.match(pin.reason, NON_BLANK_PATTERN);
      if (pin.name !== TYPESCRIPT_PACKAGE) assert.equal(pin.firstUnsupported, describeNextMajor(pin.version), pin.name);
      if (pin.name !== TYPESCRIPT_PACKAGE && pin.name !== ESLINT_PACKAGE) assert.equal(pin.lowest, pin.version, pin.name);
    }
    assert.equal(pins.find(({ name }) => name === ESLINT_PACKAGE).lowest, LOWEST_ESLINT_VERSION);
    const typescriptPin = pins.find(({ name }) => name === TYPESCRIPT_PACKAGE);
    const peerManifest = readDocument(new URL(`${NODE_MODULES}/${TYPESCRIPT_ESLINT_PACKAGE}/${PACKAGE_JSON}`, rootDirectory));
    assert.equal(`>=${typescriptPin.lowest} <${typescriptPin.firstUnsupported}`, peerManifest.peerDependencies[TYPESCRIPT_PACKAGE]);
    const manifest = readDocument(new URL(PACKAGE_JSON, rootDirectory));
    assert.deepEqual(manifest.devDependencies, Object.fromEntries(pins.map(({ name, version }) => [name, version])));
  }));

  it('exports the frozen four version answers', testPins(({ VERSION_ANSWERS: versionAnswers }) => {
    assert.deepEqual(versionAnswers, VERSION_ANSWERS);
    assert.ok(Object.isFrozen(versionAnswers));
  }));

  for (const [version, bounds, expected] of versionCases) {
    it(`classifies ${version} against ${JSON.stringify(bounds)} as ${expected}`, testPins(({ compareVersionToBounds }) => {
      assert.equal(compareVersionToBounds(version, bounds), expected);
    }));
  }

  for (const [label, document, field, cause] of refusalCases) {
    it(`refuses ${label}, naming the file, field and cause`, testPins(({ PINS_FILE: pinsFile, readPins }, context) => {
      const root = createRoot(context);
      const file = join(root, pinsFile);
      writeFixture(file, document);
      assert.throws(() => readPins(root), checkRefusal(file, { field, cause }));
    }));
  }
});
