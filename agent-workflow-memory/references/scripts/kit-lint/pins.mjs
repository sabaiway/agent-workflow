import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const PINS_FILE = 'pins.json';

const SCHEMA = 1;
const EXACT_VERSION = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const PACKAGE_SCOPES = Object.freeze({
  eslint: 'all',
  'eslint-plugin-import-x': 'all',
  'typescript-eslint': 'ts',
  'eslint-import-resolver-typescript': 'ts',
  typescript: 'ts',
});
const PIN_KEYS = ['name', 'version', 'range', 'scope'];

export const createRefusal = (file) => (field, cause) => {
  throw new Error(`${file}: ${field ? `${field}: ` : ''}${cause}`);
};

export const readJsonDocument = (file, { optional = false } = {}) => {
  const refuse = createRefusal(file);
  const isAbsent = () => !lstatSync(file, { throwIfNoEntry: false });
  const readText = () => {
    try {
      return readFileSync(file, 'utf8');
    } catch (error) {
      if (optional && error.code === 'ENOENT' && isAbsent()) return undefined;
      return refuse('', `cannot read (${error.code ?? error.message})`);
    }
  };
  const content = readText();
  if (content === undefined) return undefined;
  try {
    return JSON.parse(content);
  } catch (error) {
    return refuse('', `not JSON (${error.message})`);
  }
};

export const checkObjectKeys = (object, { field = '', required, optional = [], refuse }) => {
  if (object === null || typeof object !== 'object' || Array.isArray(object)) refuse(field, 'must be an object');
  const nameField = (key) => field ? `${field}.${key}` : key;
  for (const key of Object.keys(object)) {
    if (![...required, ...optional].includes(key)) refuse(nameField(key), 'unknown key');
  }
  for (const key of required) {
    if (!Object.hasOwn(object, key)) refuse(nameField(key), 'missing required key');
  }
};

export const freezeDocument = (document) => {
  if (document === null || typeof document !== 'object') return document;
  Object.values(document).forEach(freezeDocument);
  return Object.freeze(document);
};

const checkPin = (pin, { field, refuse }) => {
  checkObjectKeys(pin, { field, required: PIN_KEYS, refuse });
  for (const key of PIN_KEYS) {
    if (typeof pin[key] !== 'string') refuse(`${field}.${key}`, 'must be a string');
  }
  if (!EXACT_VERSION.test(pin.version)) refuse(`${field}.version`, 'must be an exact version');
  if (pin.range !== `^${pin.version}`) refuse(`${field}.range`, 'must be the caret range of version');
  if (!['all', 'ts'].includes(pin.scope)) refuse(`${field}.scope`, 'must be all or ts');
  if (!Object.hasOwn(PACKAGE_SCOPES, pin.name)) refuse(`${field}.name`, `unexpected package ${pin.name}`);
  if (pin.scope !== PACKAGE_SCOPES[pin.name]) refuse(`${field}.scope`, `${pin.name} must have scope ${PACKAGE_SCOPES[pin.name]}`);
};

export const readPins = (directory = import.meta.dirname) => {
  const file = join(directory, PINS_FILE);
  const refuse = createRefusal(file);
  const document = readJsonDocument(file);
  checkObjectKeys(document, { required: ['schema', 'packages'], refuse });
  if (document.schema !== SCHEMA) refuse('schema', `must be integer ${SCHEMA}`);
  if (!Array.isArray(document.packages)) refuse('packages', 'must be an array');
  if (!document.packages.length) refuse('packages', 'must be non-empty');
  const names = new Set();
  document.packages.forEach((pin, index) => {
    const field = `packages[${index}]`;
    checkPin(pin, { field, refuse });
    if (names.has(pin.name)) refuse(`${field}.name`, `duplicate ${pin.name}`);
    names.add(pin.name);
  });
  for (const name of Object.keys(PACKAGE_SCOPES)) {
    if (!names.has(name)) refuse('packages', `missing package ${name}`);
  }
  return freezeDocument(document.packages);
};
