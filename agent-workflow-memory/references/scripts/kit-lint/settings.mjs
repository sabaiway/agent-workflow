import { posix, win32, isAbsolute, join } from 'node:path';
import { KIT_LINT_SETTINGS } from '../shared/index.mjs';
import { createRefusal, readJsonDocument, checkObjectKeys, freezeDocument } from './pins.mjs';
import { RULE_LAYERS } from './rules-table.mjs';

const SCHEMA = 1;
const RULE_IDS = new Set(RULE_LAYERS.flatMap((layer) => Object.keys(layer.rules)));
const LIST_OPTIONS = ['envEntryFiles', 'allowedBaseClasses', 'defaultExportFiles'];

export const SETTINGS_DEFAULTS = freezeDocument({
  schema: SCHEMA,
  options: { envEntryFiles: [], allowedBaseClasses: [], defaultExportFiles: [] },
  exceptions: [],
  ignores: [],
});

const checkText = (text, { field, refuse, path = false }) => {
  if (typeof text !== 'string') refuse(field, 'must be a string');
  if (!text.trim()) refuse(field, 'must be non-empty');
  if (!path) return;
  if (isAbsolute(text) || win32.isAbsolute(text) || /^[A-Za-z]:/.test(text)) refuse(field, 'must be relative, not absolute');
  const normalized = posix.normalize(text.replaceAll('\\', '/'));
  if (normalized === '..' || normalized.startsWith('../')) refuse(field, 'path climbs outside root');
  if (text.startsWith('!')) refuse(field, 'negated paths and patterns are not allowed');
};

const checkList = (items, { field, refuse, path = false, nonEmpty = false }) => {
  if (!Array.isArray(items)) refuse(field, 'must be an array');
  if (nonEmpty && !items.length) refuse(field, 'must be non-empty');
  items.forEach((item, index) => checkText(item, { field: `${field}[${index}]`, refuse, path }));
  if (new Set(items).size !== items.length) refuse(field, 'duplicate list item');
};

const checkOptions = (options, refuse) => {
  checkObjectKeys(options, { field: 'options', required: [], optional: [...LIST_OPTIONS, 'tsconfig'], refuse });
  for (const key of LIST_OPTIONS) {
    if (Object.hasOwn(options, key)) checkList(options[key], { field: `options.${key}`, refuse, path: key !== 'allowedBaseClasses' });
  }
  if (Object.hasOwn(options, 'tsconfig')) checkText(options.tsconfig, { field: 'options.tsconfig', refuse, path: true });
};

const checkException = (exception, { field, refuse }) => {
  checkObjectKeys(exception, { field, required: ['id', 'setting', 'reason'], optional: ['files'], refuse });
  checkText(exception.id, { field: `${field}.id`, refuse });
  if (!RULE_IDS.has(exception.id)) refuse(`${field}.id`, 'unknown rule id in table');
  const { setting } = exception;
  if (setting !== 'off' && !(Array.isArray(setting) && setting[0] === 'error')) refuse(`${field}.setting`, 'must be off or an array opening with error');
  checkText(exception.reason, { field: `${field}.reason`, refuse });
  if (Object.hasOwn(exception, 'files')) checkList(exception.files, { field: `${field}.files`, refuse, path: true, nonEmpty: true });
  return JSON.stringify([exception.id, exception.files && [...exception.files].sort()]);
};

const checkIgnore = (ignore, { field, refuse }) => {
  checkObjectKeys(ignore, { field, required: ['pattern', 'reason'], refuse });
  checkText(ignore.pattern, { field: `${field}.pattern`, refuse, path: true });
  checkText(ignore.reason, { field: `${field}.reason`, refuse });
  return ignore.pattern;
};

const checkEntries = (entries, { field, refuse, check }) => {
  if (!Array.isArray(entries)) refuse(field, 'must be an array');
  const seen = new Set();
  entries.forEach((entry, index) => {
    const location = `${field}[${index}]`;
    const identity = check(entry, { field: location, refuse });
    if (seen.has(identity)) refuse(location, 'duplicate entry');
    seen.add(identity);
  });
};

export const readKitLintSettings = (root) => {
  const file = join(root, KIT_LINT_SETTINGS);
  const refuse = createRefusal(file);
  const document = readJsonDocument(file, { optional: true });
  if (document === undefined) return SETTINGS_DEFAULTS;
  checkObjectKeys(document, { required: ['schema'], optional: ['options', 'exceptions', 'ignores'], refuse });
  if (document.schema !== SCHEMA) refuse('schema', `must be integer ${SCHEMA}`);
  const settings = { ...SETTINGS_DEFAULTS, ...document };
  checkOptions(settings.options, refuse);
  checkEntries(settings.exceptions, { field: 'exceptions', refuse, check: checkException });
  checkEntries(settings.ignores, { field: 'ignores', refuse, check: checkIgnore });
  return freezeDocument({ ...settings, options: { ...SETTINGS_DEFAULTS.options, ...settings.options } });
};
