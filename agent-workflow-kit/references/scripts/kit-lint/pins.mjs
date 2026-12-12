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

export const VERSION_ANSWERS = Object.freeze({ below: 'below', inside: 'inside', above: 'above', inexact: 'inexact' });

const SCHEMA = 2;
const SCHEMA_KEY = 'schema';
const PACKAGES_KEY = 'packages';
const EXACT_VERSION = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u;
const EXACT_VERSION_REQUIRED = 'must be an exact version';
const LOWEST_ABOVE_VERSION = 'must be at or below version';
const UNSUPPORTED_AT_OR_BELOW_VERSION = 'must be above version';
const REASON_REQUIRED = 'must contain text';
const VERSION_SEPARATOR = '.';
const NAME_KEY = 'name';
const SCOPE_KEY = 'scope';
const VERSION_KEY = 'version';
const LOWEST_KEY = 'lowest';
const FIRST_UNSUPPORTED_KEY = 'firstUnsupported';
const REASON_KEY = 'reason';
const VERSION_KEYS = Object.freeze([VERSION_KEY, LOWEST_KEY, FIRST_UNSUPPORTED_KEY]);
const PIN_KEYS = Object.freeze([NAME_KEY, ...VERSION_KEYS, REASON_KEY, SCOPE_KEY]);
const packageScopes = Object.freeze({
  [PACKAGE_NAMES.ESLINT]: LAYER_NAMES.ALL,
  [PACKAGE_NAMES.IMPORT_PLUGIN]: LAYER_NAMES.ALL,
  [PACKAGE_NAMES.TYPESCRIPT_ESLINT]: LAYER_NAMES.TYPESCRIPT,
  [PACKAGE_NAMES.TYPESCRIPT_RESOLVER]: LAYER_NAMES.TYPESCRIPT,
  [PACKAGE_NAMES.TYPESCRIPT]: LAYER_NAMES.TYPESCRIPT,
});

const parseVersion = (version) => version.split(VERSION_SEPARATOR).map(BigInt);

const isExactVersion = (version) => typeof version === STRING_TYPE && EXACT_VERSION.test(version);

const isEarlierVersion = (parts, boundary) => {
  const boundaryParts = parseVersion(boundary);
  for (const [index, part] of parts.entries()) {
    if (part !== boundaryParts[index]) return part < boundaryParts[index];
  }
  return false;
};

export const compareVersionToBounds = (version, { lowest, firstUnsupported }) => {
  if (!isExactVersion(version)) return VERSION_ANSWERS.inexact;
  const parts = parseVersion(version);
  if (isEarlierVersion(parts, lowest)) return VERSION_ANSWERS.below;
  if (firstUnsupported !== undefined && !isEarlierVersion(parts, firstUnsupported)) return VERSION_ANSWERS.above;
  return VERSION_ANSWERS.inside;
};

const checkBounds = (pin, { field, refuse }) => {
  for (const key of VERSION_KEYS) {
    if (!isExactVersion(pin[key])) refuse(`${field}.${key}`, EXACT_VERSION_REQUIRED);
  }
  const comparison = compareVersionToBounds(pin.version, pin);
  if (comparison === VERSION_ANSWERS.below) refuse(`${field}.${LOWEST_KEY}`, LOWEST_ABOVE_VERSION);
  if (comparison === VERSION_ANSWERS.above) refuse(`${field}.${FIRST_UNSUPPORTED_KEY}`, UNSUPPORTED_AT_OR_BELOW_VERSION);
};

const checkPin = (pin, { field, refuse }) => {
  checkObjectKeys(pin, { field, required: PIN_KEYS, refuse });
  for (const key of PIN_KEYS) {
    if (typeof pin[key] !== STRING_TYPE) refuse(`${field}.${key}`, REFUSAL_CAUSES.STRING);
  }
  checkBounds(pin, { field, refuse });
  if (!pin.reason.trim()) refuse(`${field}.${REASON_KEY}`, REASON_REQUIRED);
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
