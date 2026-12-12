import { createHash } from 'node:crypto';
import { LINTER_OPTIONS, PACKAGE_NAMES, PINS_FILE, REPLACED_IDS, RULE_LAYERS } from '../../../references/scripts/kit-lint/index.mjs';
import { hasTypeScript } from '../project/index.mjs';
import { LINT_MODULE, LINT_PLUGIN_MODULE, readLintFamilyPaths, readMirrorBytes } from './deployment.mjs';

const HASH_ALGORITHM = 'sha256';
const HASH_ENCODING = 'hex';
const PLUGIN_PREFIX = 'agent-workflow/';
const IMPORT_PREFIX = 'import-x/';
const TABLE_FILE = 'rules-table.mjs';
const RULE_EXTENSION = '.mjs';
const ABSENT_VERSION = 'absent';

const hashInput = (input) => createHash(HASH_ALGORITHM).update(JSON.stringify(input)).digest(HASH_ENCODING);
const composeRulePath = (identifier) => `${LINT_PLUGIN_MODULE}/${identifier.slice(PLUGIN_PREFIX.length)}${RULE_EXTENSION}`;

export const selectTableIds = (layers) => [...new Set(layers.flatMap(({ rules }) => Object.keys(rules)))];

export const tableIds = Object.freeze(selectTableIds(RULE_LAYERS));

const hashSharedFiles = ({ paths, pluginPaths, seams }) => hashInput(paths
  .filter((path) => ![`${LINT_MODULE}/${TABLE_FILE}`, `${LINT_MODULE}/${PINS_FILE}`, ...pluginPaths].includes(path))
  .map((path) => [path, readMirrorBytes(path, seams)]));

const selectVersions = (identifier, { versions, hasTypeScriptFiles }) => versions.filter(({ name }) =>
  name === PACKAGE_NAMES.ESLINT || (hasTypeScriptFiles && [PACKAGE_NAMES.TYPESCRIPT, PACKAGE_NAMES.TYPESCRIPT_ESLINT].includes(name)) ||
  (identifier.startsWith(IMPORT_PREFIX) && (name === PACKAGE_NAMES.IMPORT_PLUGIN || (hasTypeScriptFiles && name === PACKAGE_NAMES.TYPESCRIPT_RESOLVER))))
  .map(({ name, installed }) => [name, installed ?? ABSENT_VERSION]);

const selectLayers = (identifier, layers) => layers.filter(({ rules }) => Object.hasOwn(rules, identifier))
  .map(({ rules, ...layer }) => ({ ...layer, setting: rules[identifier] }));

const fingerprintIdentifier = (identifier, { layers, replacementPairs, shared, linterOptions, versions, hasTypeScriptFiles, seams }) => {
  const ownRule = identifier.startsWith(PLUGIN_PREFIX) ? readMirrorBytes(composeRulePath(identifier), seams) : null;
  const entries = selectLayers(identifier, layers);
  const pairs = replacementPairs.filter((pair) => pair.includes(identifier));
  const packages = selectVersions(identifier, { versions, hasTypeScriptFiles });
  return [identifier, hashInput({ id: identifier, entries, pairs, ownRule, shared, linterOptions, packages })];
};

export const fingerprintIds = ({ versions, runFiles, seams = {} }) => {
  const layers = seams.ruleLayers ?? RULE_LAYERS;
  const replacementPairs = Object.entries(seams.replacedIdentifiers ?? REPLACED_IDS);
  const paths = readLintFamilyPaths(seams);
  const identifiers = layers === RULE_LAYERS ? tableIds : selectTableIds(layers);
  const pluginPaths = identifiers.filter((identifier) => identifier.startsWith(PLUGIN_PREFIX)).map(composeRulePath);
  const shared = hashSharedFiles({ paths, pluginPaths, seams });
  const hasTypeScriptFiles = hasTypeScript(runFiles);
  const linterOptions = seams.linterOptions ?? LINTER_OPTIONS;
  const inputs = { layers, replacementPairs, shared, linterOptions, versions, hasTypeScriptFiles, seams };
  return Object.fromEntries(identifiers.map((identifier) => fingerprintIdentifier(identifier, inputs)));
};

export const selectChangedIds = (record, fingerprints) => Object.keys(fingerprints)
  .filter((identifier) => record.checked[identifier] !== fingerprints[identifier]);
export const selectRemovedIds = (record, fingerprints) => Object.keys(record.checked)
  .filter((identifier) => !Object.hasOwn(fingerprints, identifier));
