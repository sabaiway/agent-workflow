import { posix, win32, isAbsolute, join } from 'node:path';
import { KIT_LINT_SETTINGS } from '../shared/index.mjs';
import { createRefusal, readJsonDocument, checkObjectKeys, freezeDocument, REFUSAL_CAUSES, STRING_TYPE } from './json-document.mjs';
import { RULE_LAYERS, RULE_LEVELS, LAYER_NAMES } from './rules-table.mjs';

const LEGACY_SCHEMA = 1;
const CURRENT_SCHEMA = 2;
const SCHEMA_KEY = 'schema';
const OPTIONS_KEY = 'options';
const EXCEPTIONS_KEY = 'exceptions';
const IGNORES_KEY = 'ignores';
export const ENVIRONMENT_ENTRY_FILES_KEY = 'envEntryFiles';
export const ALLOWED_BASE_CLASSES_KEY = 'allowedBaseClasses';
export const DEFAULT_EXPORT_FILES_KEY = 'defaultExportFiles';
const TSCONFIG_KEY = 'tsconfig';
const DRIVE_LETTER_PATTERN = Object.freeze(/^[A-Za-z]:/);
const WINDOWS_SEPARATOR = '\\';
const POSIX_SEPARATOR = '/';
const PARENT_DIRECTORY = '..';
const NEGATION_PREFIX = '!';
const SETTING_LEVEL_INDEX = 0;
const FILES_KEY = 'files';
const FILE_KIND_KEY = 'fileKind';
const REASON_KEY = 'reason';
const RULE_IDENTIFIER_KEY = 'id';
const SETTING_KEY = 'setting';
const PATTERN_KEY = 'pattern';
const LIST_OPTIONS = Object.freeze([ENVIRONMENT_ENTRY_FILES_KEY, ALLOWED_BASE_CLASSES_KEY, DEFAULT_EXPORT_FILES_KEY]);
const ruleIdentifiers = Object.freeze(RULE_LAYERS.flatMap((layer) => Object.keys(layer.rules)));

export const SETTINGS_DEFAULTS = Object.freeze({
  [SCHEMA_KEY]: CURRENT_SCHEMA,
  [OPTIONS_KEY]: Object.freeze({
    [ENVIRONMENT_ENTRY_FILES_KEY]: Object.freeze([]),
    [ALLOWED_BASE_CLASSES_KEY]: Object.freeze([]),
    [DEFAULT_EXPORT_FILES_KEY]: Object.freeze([]),
  }),
  [EXCEPTIONS_KEY]: Object.freeze([]),
  [IGNORES_KEY]: Object.freeze([]),
});

const checkText = (text, { field, refuse, isPath = false }) => {
  if (typeof text !== STRING_TYPE) refuse(field, REFUSAL_CAUSES.STRING);
  if (!text.trim()) refuse(field, REFUSAL_CAUSES.NON_EMPTY);
  if (!isPath) return;
  if (isAbsolute(text) || win32.isAbsolute(text) || DRIVE_LETTER_PATTERN.test(text)) refuse(field, 'must be relative, not absolute');
  const normalizedPath = posix.normalize(text.replaceAll(WINDOWS_SEPARATOR, POSIX_SEPARATOR));
  if (normalizedPath === PARENT_DIRECTORY || normalizedPath.startsWith(PARENT_DIRECTORY + POSIX_SEPARATOR)) refuse(field, 'path climbs outside root');
  if (text.startsWith(NEGATION_PREFIX)) refuse(field, 'negated paths and patterns are not allowed');
};

const checkList = (listTexts, { field, refuse, isPath = false, nonEmpty = false }) => {
  if (!Array.isArray(listTexts)) refuse(field, REFUSAL_CAUSES.ARRAY);
  if (nonEmpty && !listTexts.length) refuse(field, REFUSAL_CAUSES.NON_EMPTY);
  listTexts.forEach((listText, index) => checkText(listText, { field: `${field}[${index}]`, refuse, isPath }));
  if (new Set(listTexts).size !== listTexts.length) refuse(field, 'duplicate list item');
};

const checkOptions = (options, refuse) => {
  checkObjectKeys(options, { field: OPTIONS_KEY, required: [], optional: [...LIST_OPTIONS, TSCONFIG_KEY], refuse });
  for (const key of LIST_OPTIONS) {
    if (Object.hasOwn(options, key)) checkList(options[key], { field: `${OPTIONS_KEY}.${key}`, refuse, isPath: key !== ALLOWED_BASE_CLASSES_KEY });
  }
  if (Object.hasOwn(options, TSCONFIG_KEY)) checkText(options.tsconfig, { field: `${OPTIONS_KEY}.${TSCONFIG_KEY}`, refuse, isPath: true });
};

const checkException = (exception, { field, refuse, schema }) => {
  const optionalKeys = schema === CURRENT_SCHEMA ? [FILES_KEY, FILE_KIND_KEY] : [FILES_KEY];
  checkObjectKeys(exception, { field, required: [RULE_IDENTIFIER_KEY, SETTING_KEY, REASON_KEY], optional: optionalKeys, refuse });
  const identifierField = `${field}.${RULE_IDENTIFIER_KEY}`;
  checkText(exception.id, { field: identifierField, refuse });
  if (!ruleIdentifiers.includes(exception.id)) refuse(identifierField, 'unknown rule id in table');
  const { setting } = exception;
  if (setting !== RULE_LEVELS.OFF && !(Array.isArray(setting) && setting[SETTING_LEVEL_INDEX] === RULE_LEVELS.ERROR)) {
    refuse(`${field}.${SETTING_KEY}`, `must be ${RULE_LEVELS.OFF} or an array opening with ${RULE_LEVELS.ERROR}`);
  }
  checkText(exception.reason, { field: `${field}.${REASON_KEY}`, refuse });
  if (Object.hasOwn(exception, FILES_KEY)) checkList(exception.files, { field: `${field}.${FILES_KEY}`, refuse, isPath: true, nonEmpty: true });
  if (Object.hasOwn(exception, FILE_KIND_KEY) && ![LAYER_NAMES.JAVASCRIPT, LAYER_NAMES.TYPESCRIPT].includes(exception.fileKind)) {
    refuse(`${field}.${FILE_KIND_KEY}`, `must be ${LAYER_NAMES.JAVASCRIPT} or ${LAYER_NAMES.TYPESCRIPT}`);
  }
  return JSON.stringify([exception.id, exception.files && [...exception.files].sort(), exception.fileKind]);
};

const checkIgnore = (ignore, { field, refuse }) => {
  checkObjectKeys(ignore, { field, required: [PATTERN_KEY, REASON_KEY], refuse });
  checkText(ignore.pattern, { field: `${field}.${PATTERN_KEY}`, refuse, isPath: true });
  checkText(ignore.reason, { field: `${field}.${REASON_KEY}`, refuse });
  return ignore.pattern;
};

const checkEntries = (entries, { field, refuse, check }) => {
  if (!Array.isArray(entries)) refuse(field, REFUSAL_CAUSES.ARRAY);
  const identities = new Set();
  entries.forEach((entry, index) => {
    const location = `${field}[${index}]`;
    const identity = check(entry, { field: location, refuse });
    if (identities.has(identity)) refuse(location, 'duplicate entry');
    identities.add(identity);
  });
};

export const readKitLintSettings = (root) => {
  const file = join(root, KIT_LINT_SETTINGS);
  const refuse = createRefusal(file);
  const document = readJsonDocument(file, { optional: true });
  if (document === undefined) return SETTINGS_DEFAULTS;
  checkObjectKeys(document, { required: [SCHEMA_KEY], optional: [OPTIONS_KEY, EXCEPTIONS_KEY, IGNORES_KEY], refuse });
  if (![LEGACY_SCHEMA, CURRENT_SCHEMA].includes(document.schema)) refuse(SCHEMA_KEY, `must be integer ${LEGACY_SCHEMA} or ${CURRENT_SCHEMA}`);
  const settings = { ...SETTINGS_DEFAULTS, ...document };
  checkOptions(settings.options, refuse);
  const checkSettingsException = (exception, context) => checkException(exception, { ...context, schema: settings.schema });
  checkEntries(settings.exceptions, { field: EXCEPTIONS_KEY, refuse, check: checkSettingsException });
  checkEntries(settings.ignores, { field: IGNORES_KEY, refuse, check: checkIgnore });
  return freezeDocument({ ...settings, options: { ...SETTINGS_DEFAULTS.options, ...settings.options } });
};
