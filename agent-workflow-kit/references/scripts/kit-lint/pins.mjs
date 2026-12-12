import { join } from 'node:path';
import { createRefusal, readJsonDocument, checkObjectKeys, freezeDocument, REFUSAL_CAUSES, STRING_TYPE } from './json-document.mjs';
import { LAYER_NAMES } from './rules-table.mjs';

export const PINS_FILE = 'pins.json';
export const PACKAGE_NAMES = Object.freeze({
  ESLINT: 'eslint',
  IMPORT_PLUGIN: 'eslint-plugin-import-x',
  TYPESCRIPT_ESLINT: 'typescript-eslint',
  TYPESCRIPT_RESOLVER: 'eslint-import-resolver-typescript',
  TYPESCRIPT: 'typescript',
});

const SCHEMA = 1;
const SCHEMA_KEY = 'schema';
const PACKAGES_KEY = 'packages';
const EXACT_VERSION = Object.freeze(/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/);
const CARET_PREFIX = '^';
const VERSION_SEPARATOR = '.';
const NAME_KEY = 'name';
const SCOPE_KEY = 'scope';
const VERSION_KEY = 'version';
const RANGE_KEY = 'range';
const INEXACT = 'inexact';
const OTHER_MAJOR = 'other-major';
const BELOW_FLOOR = 'below-floor';
const INSIDE = 'inside';
const PIN_KEYS = Object.freeze([NAME_KEY, VERSION_KEY, RANGE_KEY, SCOPE_KEY]);
const packageScopes = Object.freeze({
  [PACKAGE_NAMES.ESLINT]: LAYER_NAMES.ALL,
  [PACKAGE_NAMES.IMPORT_PLUGIN]: LAYER_NAMES.ALL,
  [PACKAGE_NAMES.TYPESCRIPT_ESLINT]: LAYER_NAMES.TYPESCRIPT,
  [PACKAGE_NAMES.TYPESCRIPT_RESOLVER]: LAYER_NAMES.TYPESCRIPT,
  [PACKAGE_NAMES.TYPESCRIPT]: LAYER_NAMES.TYPESCRIPT,
});

const parseVersion = (version) => version.split(VERSION_SEPARATOR).map(BigInt);

export const compareToCaretRange = (version, range) => {
  if (!EXACT_VERSION.test(version)) return INEXACT;
  const [major, minor, patch] = parseVersion(version);
  const [floorMajor, floorMinor, floorPatch] = parseVersion(range.slice(CARET_PREFIX.length));
  if (floorMajor !== major) return OTHER_MAJOR;
  if (floorMinor > minor || (floorMinor === minor && floorPatch > patch)) return BELOW_FLOOR;
  return INSIDE;
};

const checkRange = (pin, { field, refuse }) => {
  const floor = pin.range.slice(CARET_PREFIX.length);
  const rangeField = `${field}.${RANGE_KEY}`;
  if (!pin.range.startsWith(CARET_PREFIX) || !EXACT_VERSION.test(floor)) refuse(rangeField, 'must be a caret range on an exact floor');
  const comparison = compareToCaretRange(pin.version, pin.range);
  if (comparison === OTHER_MAJOR) refuse(rangeField, 'floor must be in the version major');
  if (comparison === BELOW_FLOOR) refuse(rangeField, 'floor is above version');
};

const checkPin = (pin, { field, refuse }) => {
  checkObjectKeys(pin, { field, required: PIN_KEYS, refuse });
  for (const key of PIN_KEYS) {
    if (typeof pin[key] !== STRING_TYPE) refuse(`${field}.${key}`, REFUSAL_CAUSES.STRING);
  }
  if (!EXACT_VERSION.test(pin.version)) refuse(`${field}.${VERSION_KEY}`, 'must be an exact version');
  checkRange(pin, { field, refuse });
  if (![LAYER_NAMES.ALL, LAYER_NAMES.TYPESCRIPT].includes(pin.scope)) refuse(`${field}.${SCOPE_KEY}`, `must be ${LAYER_NAMES.ALL} or ${LAYER_NAMES.TYPESCRIPT}`);
  if (!Object.hasOwn(packageScopes, pin.name)) refuse(`${field}.${NAME_KEY}`, `unexpected package ${pin.name}`);
  if (pin.scope !== packageScopes[pin.name]) refuse(`${field}.${SCOPE_KEY}`, `${pin.name} must have scope ${packageScopes[pin.name]}`);
};

export const readPins = (directory = import.meta.dirname) => {
  const file = join(directory, PINS_FILE);
  const refuse = createRefusal(file);
  const document = readJsonDocument(file);
  checkObjectKeys(document, { required: [SCHEMA_KEY, PACKAGES_KEY], refuse });
  if (document.schema !== SCHEMA) refuse(SCHEMA_KEY, `must be integer ${SCHEMA}`);
  if (!Array.isArray(document.packages)) refuse(PACKAGES_KEY, REFUSAL_CAUSES.ARRAY);
  if (!document.packages.length) refuse(PACKAGES_KEY, REFUSAL_CAUSES.NON_EMPTY);
  const names = new Set();
  document.packages.forEach((pin, index) => {
    const field = `${PACKAGES_KEY}[${index}]`;
    checkPin(pin, { field, refuse });
    if (names.has(pin.name)) refuse(`${field}.${NAME_KEY}`, `duplicate ${pin.name}`);
    names.add(pin.name);
  });
  for (const name of Object.keys(packageScopes)) {
    if (!names.has(name)) refuse(PACKAGES_KEY, `missing package ${name}`);
  }
  return freezeDocument(document.packages);
};
