import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { LINTER_OPTIONS, REPLACED_IDS, RULE_LAYERS, readPins } from '../../../references/scripts/kit-lint/index.mjs';
import { FIXTURE_FINGERPRINT as HASH, OTHER_FINGERPRINT, createRunFiles, incrementPatchVersion, mirrorDirectory, createModuleTest, ALL_SCOPE, DEFAULT_SOURCE, DEPLOYED_FILE, SCHEMA, TYPESCRIPT_SOURCE, noVarIdentifier, noLetIdentifier, createPinAnswer, ESLINT_PACKAGE, IMPORT_PACKAGE, RESOLVER_PACKAGE, TYPESCRIPT_LAYER, RULES_TABLE_FILE, LINT_CONFIG_FILE,
  LINE_SEPARATOR, MOVABLE_VERSION, PLUGIN_PREFIX, STRING_TYPE, UNSUPPORTED_VERSION
} from '../project-harness.test.mjs';

import { ERROR_WORD, WARN_WORD, ERROR_SEVERITY, WARNING_SEVERITY } from '../spawn-harness.test.mjs';

const testFingerprint = createModuleTest(() => import('./fingerprint.mjs'));
const FINGERPRINT_PATTERN = /^[a-f0-9]{64}$/u;
const IMPORT_PREFIX = 'import-x/';
const FIXED_DIGEST = '74746bc92840fa1771e9030a880fd5a0780b3ce2ba8f79a826ca1d7c5684c653';
const FIXED_MIRROR_BYTES = 'fixed mirror bytes';
const PINS_FILE_PATH = 'kit-lint/pins.json';
const PLUGIN_INDEX_FILE = 'lint-plugin/index.mjs';
const FIXED_FAMILY_PATHS = Object.freeze([
  LINT_CONFIG_FILE, 'kit-lint/kit-config.mjs', RULES_TABLE_FILE, PINS_FILE_PATH,
  'kit-lint/pins.mjs', 'kit-lint/json-document.mjs', 'kit-lint/settings.mjs', 'kit-lint/ignores.mjs', PLUGIN_INDEX_FILE,
]);
const JAVASCRIPT_LAYER = 'js';
const JAVASCRIPT_EXTENSION = '.js';
const REMAINING_EXTENSIONS_START_INDEX = 1;
const FIXTURE_IDENTIFIERS = Object.freeze({ first: 'first', second: 'second', third: 'third', fourth: 'fourth', firstRetired: 'retiredZ', secondRetired: 'retiredA' });
const fixedLayers = Object.freeze([{ name: JAVASCRIPT_LAYER, extensions: [JAVASCRIPT_EXTENSION], rules: { [noVarIdentifier]: ERROR_WORD } }]);
const FIXED_VERSIONS = Object.freeze([{ name: ESLINT_PACKAGE, installed: '10.2.3' }]);
const FIXED_OPTIONS = Object.freeze({ noInlineConfig: true });
const CHANGED_PIN_REASON = 'Compatibility bounds changed';

const createVersions = (hasTypescript) => readPins().map((pin) => createPinAnswer(pin, { needed: pin.scope === ALL_SCOPE || hasTypescript }));
const createFingerprintInput = (hasTypescript = true) => ({
  versions: createVersions(hasTypescript),
  runFiles: createRunFiles(hasTypescript ? [DEFAULT_SOURCE, TYPESCRIPT_SOURCE] : [DEFAULT_SOURCE]),
});
const selectDifferences = (before, after) => Object.keys(before).filter((identifier) => before[identifier] !== after[identifier]);
const changeMirrorFile = (relativePath) => ({
  readFile: (file, ...rest) => {
    const bytes = readFileSync(file, ...rest);
    if (file !== join(mirrorDirectory, relativePath)) return bytes;
    return typeof bytes === STRING_TYPE ? `${bytes}${LINE_SEPARATOR}` : Buffer.concat([bytes, Buffer.from(LINE_SEPARATOR)]);
  },
});
const isImportIdentifier = (identifier) => identifier.startsWith(IMPORT_PREFIX);
const selectPackageIdentifiers = (name, { hasTypescript, expectedIdentifiers }) => {
  if (name === ESLINT_PACKAGE) return expectedIdentifiers;
  if (name === IMPORT_PACKAGE) return expectedIdentifiers.filter(isImportIdentifier);
  if (name === RESOLVER_PACKAGE) return hasTypescript ? expectedIdentifiers.filter(isImportIdentifier) : [];
  return hasTypescript ? expectedIdentifiers : [];
};

const changeRuleSetting = () => ({
  ruleLayers: RULE_LAYERS.map((layer) => Object.hasOwn(layer.rules, noVarIdentifier)
    ? { ...layer, rules: { ...layer.rules, [noVarIdentifier]: WARN_WORD } } : layer),
});
const typescriptLayer = RULE_LAYERS.find(({ name }) => name === TYPESCRIPT_LAYER);
const changeLayerExtensions = () => ({
  ruleLayers: RULE_LAYERS.map((layer) => layer === typescriptLayer ? { ...layer, extensions: layer.extensions.slice(REMAINING_EXTENSIONS_START_INDEX) } : layer),
});
const [[original, replacement], ...remainingPairs] = Object.entries(REPLACED_IDS);
const changeReplacementPair = () => ({ replacedIdentifiers: Object.fromEntries(remainingPairs) });
const selectPairIdentifiers = (expectedIdentifiers) => expectedIdentifiers.filter((identifier) => [original, replacement].includes(identifier));
const plainLayers = RULE_LAYERS.map((layer) => ({
  ...layer, rules: Object.fromEntries(Object.entries(layer.rules).filter(([identifier]) => !identifier.startsWith(PLUGIN_PREFIX))),
}));
const seamCases = [
  ['moves only the id whose table setting changed', changeRuleSetting, () => [noVarIdentifier]],
  ['moves the ids whose layer extensions changed', changeLayerExtensions, () => Object.keys(typescriptLayer.rules)],
  ['moves ids belonging to the changed replacement pair and no unrelated id', changeReplacementPair, selectPairIdentifiers],
  ['moves only the plugin id when its rule file changes', () => changeMirrorFile(DEPLOYED_FILE), () => [noLetIdentifier]],
  ['moves all ids when an unfingerprinted plugin rule file changes', () => changeMirrorFile(DEPLOYED_FILE), (expectedIdentifiers) => expectedIdentifiers, { ruleLayers: plainLayers }],
  ['moves no id on a byte change to kit-lint/rules-table.mjs', () => changeMirrorFile(RULES_TABLE_FILE), () => []],
  ['moves no ids on a byte change to kit-lint/pins.json', () => changeMirrorFile(PINS_FILE_PATH), () => []],
  ['moves all ids on a byte change to kit-lint/config.mjs', () => changeMirrorFile(LINT_CONFIG_FILE), (expectedIdentifiers) => expectedIdentifiers],
  ['moves all ids on a byte change to lint-plugin/index.mjs', () => changeMirrorFile(PLUGIN_INDEX_FILE), (expectedIdentifiers) => expectedIdentifiers],
  ['moves every id when LINTER_OPTIONS changes', () => ({ linterOptions: { ...LINTER_OPTIONS, noInlineConfig: false } }), (expectedIdentifiers) => expectedIdentifiers],
];
const packageCases = [false, true].flatMap((hasTypescript) => readPins().map(({ name }) => [name, hasTypescript]));

describe('spec:kit-lint-adopt/S6 fingerprints preserve their serialized form and move exactly the ids affected by each input', () => {
  it('returns one lowercase SHA-256 per id in table order', testFingerprint(({ fingerprintIds, selectTableIds }) => {
    const input = createFingerprintInput();
    const fingerprints = fingerprintIds(input);
    assert.deepEqual(Object.keys(fingerprints), selectTableIds(RULE_LAYERS));
    for (const hash of Object.values(fingerprints)) assert.match(hash, FINGERPRINT_PATTERN);
  }));

  it('keeps the recorded digest over wholly fixed fingerprint inputs', testFingerprint(({ fingerprintIds }) => {
    const seams = {
      ruleLayers: fixedLayers,
      replacedIdentifiers: {},
      linterOptions: FIXED_OPTIONS,
      readFile: () => Buffer.from(FIXED_MIRROR_BYTES),
      readLintFamilyPaths: () => FIXED_FAMILY_PATHS,
    };
    assert.deepEqual(fingerprintIds({ versions: FIXED_VERSIONS, runFiles: createRunFiles([DEFAULT_SOURCE]), seams }), { [noVarIdentifier]: FIXED_DIGEST });
  }));

  for (const [label, changeSeams, selectExpected, baseSeams = {}] of seamCases) {
    it(label, testFingerprint(({ fingerprintIds, selectTableIds }) => {
      const input = createFingerprintInput();
      const before = fingerprintIds({ ...input, seams: baseSeams });
      const after = fingerprintIds({ ...input, seams: { ...baseSeams, ...changeSeams() } });
      assert.deepEqual(selectDifferences(before, after), selectExpected(selectTableIds(baseSeams.ruleLayers ?? RULE_LAYERS)));
    }));
  }

  for (const [name, hasTypescript] of packageCases) {
    it(`moves exactly the ids loading ${name} (TS: ${hasTypescript})`, testFingerprint(({ fingerprintIds, selectTableIds }) => {
      const input = createFingerprintInput(hasTypescript);
      const before = fingerprintIds(input);
      const versions = input.versions.map((pin) => pin.name === name ? { ...pin, installed: incrementPatchVersion(pin.installed) } : pin);
      assert.deepEqual(selectDifferences(before, fingerprintIds({ ...input, versions })), selectPackageIdentifiers(name, { hasTypescript, expectedIdentifiers: selectTableIds(RULE_LAYERS) }), name);
    }));
  }

  it('moves no id for pin version, bounds and reason text alone', testFingerprint(({ fingerprintIds }) => {
    const input = createFingerprintInput();
    const versions = input.versions.map((pin) => ({
      ...pin,
      version: incrementPatchVersion(pin.version),
      lowest: MOVABLE_VERSION,
      firstUnsupported: UNSUPPORTED_VERSION,
      reason: CHANGED_PIN_REASON,
    }));
    assert.deepEqual(fingerprintIds({ ...input, versions }), fingerprintIds(input));
  }));

  it('selectTableIds returns unique ids in their first table order', testFingerprint(({ selectTableIds }) => {
    const { first, second, third } = FIXTURE_IDENTIFIERS;
    const layers = [{ rules: { [first]: ERROR_SEVERITY, [second]: ERROR_SEVERITY } }, { rules: { [third]: ERROR_SEVERITY, [second]: WARNING_SEVERITY } }];
    assert.deepEqual(selectTableIds(layers), [first, second, third]);
  }));

  it('returns new and changed ids in table order and removed ids in record order', testFingerprint(({ selectChangedIds, selectRemovedIds }) => {
    const { first, second, third, fourth, firstRetired, secondRetired } = FIXTURE_IDENTIFIERS;
    const fingerprints = { [first]: HASH, [second]: HASH, [third]: HASH, [fourth]: HASH };
    const record = { schema: SCHEMA, checked: { [fourth]: OTHER_FINGERPRINT, [firstRetired]: HASH, [third]: HASH, [secondRetired]: HASH, [first]: OTHER_FINGERPRINT } };
    assert.deepEqual(selectChangedIds(record, fingerprints), [first, second, fourth]);
    assert.deepEqual(selectRemovedIds(record, fingerprints), [firstRetired, secondRetired]);
    const current = { schema: SCHEMA, checked: fingerprints };
    assert.deepEqual(selectChangedIds(current, fingerprints), []);
    assert.deepEqual(selectRemovedIds(current, fingerprints), []);
  }));
});
