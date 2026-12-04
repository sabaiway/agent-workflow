import { lstatSync, readFileSync } from 'node:fs';

const MISSING_FILE_CODE = 'ENOENT';
const EMPTY_FIELD = '';
const OBJECT_TYPE = 'object';
export const STRING_TYPE = 'string';
const TEXT_ENCODING = 'utf8';

export const REFUSAL_CAUSES = Object.freeze({
  STRING: 'must be a string',
  ARRAY: 'must be an array',
  NON_EMPTY: 'must be non-empty',
});

export const createRefusal = (file) => (field, cause) => {
  throw new Error(`${file}: ${field ? `${field}: ` : EMPTY_FIELD}${cause}`);
};

const readText = (file, { optional, refuse }) => {
  try {
    return readFileSync(file, TEXT_ENCODING);
  } catch (error) {
    if (optional && error.code === MISSING_FILE_CODE && !lstatSync(file, { throwIfNoEntry: false })) return undefined;
    return refuse(EMPTY_FIELD, `cannot read (${error.code ?? error.message})`);
  }
};

export const readJsonDocument = (file, { optional = false } = {}) => {
  const refuse = createRefusal(file);
  const content = readText(file, { optional, refuse });
  if (content === undefined) return undefined;
  try {
    return JSON.parse(content);
  } catch (error) {
    return refuse(EMPTY_FIELD, `not JSON (${error.message})`);
  }
};

export const checkObjectKeys = (object, { field = EMPTY_FIELD, required, optional = [], refuse }) => {
  if (object === null || typeof object !== OBJECT_TYPE || Array.isArray(object)) refuse(field, 'must be an object');
  const getKeyField = (key) => field ? `${field}.${key}` : key;
  for (const key of Object.keys(object)) {
    if (![...required, ...optional].includes(key)) refuse(getKeyField(key), 'unknown key');
  }
  for (const key of required) {
    if (!Object.hasOwn(object, key)) refuse(getKeyField(key), 'missing required key');
  }
};

export const freezeDocument = (document) => {
  if (document === null || typeof document !== OBJECT_TYPE) return document;
  Object.values(document).forEach(freezeDocument);
  return Object.freeze(document);
};
