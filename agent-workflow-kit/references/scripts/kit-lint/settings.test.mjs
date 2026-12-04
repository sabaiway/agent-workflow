import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { assertDeepFrozen, writeFixtureDocument } from '../test-support/index.mjs';

const ROOT_FIELD = '';
const EXCEPTION_PARAMETER_LIMIT = 3;
const INVALID_TEXT_NUMBER = 1;
const INVALID_REASON_NUMBER = 2;
const UNSUPPORTED_SCHEMA = 3;
const SCHEMA_PATH = 'schema';
const RULE_IDENTIFIER_KEY = 'id';
const SETTING_KEY = 'setting';
const PATTERN_KEY = 'pattern';
const FILES_KEY = 'files';
const REASON_KEY = 'reason';
const DIRECTORY = 'directory';
const FILE_KIND_PATH = 'exceptions[0].fileKind';
const SETTING_PATH = 'exceptions[0].setting';
const FILES_PATH = 'exceptions[0].files';
const FILE_PATH = 'exceptions[0].files[0]';
const EXCEPTION_REASON_PATH = 'exceptions[0].reason';
const IDENTIFIER_PATH = 'exceptions[0].id';
const IGNORE_REASON_PATH = 'ignores[0].reason';
const PATTERN_PATH = 'ignores[0].pattern';
const TSCONFIG_PATH = 'options.tsconfig';
const DUPLICATE_EXCEPTION_PATH = 'exceptions[1]';
const DUPLICATE_TEXT = 'same';
const WARNING = 'warn';
const DUPLICATE_FILE = 'a.js';
const UNKNOWN_CAUSE = Object.freeze(/unknown|unexpected/i);
const MISSING_CAUSE = Object.freeze(/missing|required/i);
const OBJECT_CAUSE = Object.freeze(/object/i);
const ARRAY_CAUSE = Object.freeze(/array/i);
const STRING_CAUSE = Object.freeze(/string/i);
const SETTING_CAUSE = Object.freeze(/off|error/i);
const BLANK_CAUSE = Object.freeze(/empty|blank|non-empty/i);
const PATH_CAUSE = Object.freeze(/absolute|relative|outside|root|negative|negat|!/i);
const DUPLICATE_CAUSE = Object.freeze(/duplicate/i);
const FILE_KIND_CAUSE = Object.freeze(/\bjs\b[\s\S]*\bts\b/);
const LEGACY_SCHEMA = 1;
const CURRENT_SCHEMA = 2;
const ENTRY_FILE = 'entry.js';
const JAVASCRIPT_KIND = 'js';
const TYPESCRIPT_KIND = 'ts';
const DEFAULTS = Object.freeze({ schema: CURRENT_SCHEMA, options: Object.freeze({ envEntryFiles: Object.freeze([]), allowedBaseClasses: Object.freeze([]), defaultExportFiles: Object.freeze([]) }), exceptions: Object.freeze([]), ignores: Object.freeze([]) });
const EXCEPTION = Object.freeze({ id: 'max-params', setting: Object.freeze(['error', Object.freeze({ max: EXCEPTION_PARAMETER_LIMIT })]), reason: 'Local parameter rule', files: Object.freeze(['src/*.js', ENTRY_FILE]) });
const IGNORE = Object.freeze({ pattern: 'generated/**', reason: 'Generated sources' });
const BLOCK_EXCEPTION = Object.freeze({ id: 'no-empty', setting: 'off', reason: 'Local block rule' });
const LEGACY_FULL = Object.freeze({
  schema: LEGACY_SCHEMA,
  options: Object.freeze({ envEntryFiles: Object.freeze([ENTRY_FILE]), tsconfig: 'config/tsconfig.json', allowedBaseClasses: Object.freeze(['Component']), defaultExportFiles: Object.freeze(['pages/*.js']) }),
  exceptions: Object.freeze([EXCEPTION, BLOCK_EXCEPTION]),
  ignores: Object.freeze([IGNORE]),
});
const FULL = Object.freeze({ ...LEGACY_FULL, schema: CURRENT_SCHEMA, exceptions: Object.freeze([
  Object.freeze({ ...EXCEPTION, fileKind: JAVASCRIPT_KIND }),
  Object.freeze({ ...BLOCK_EXCEPTION, fileKind: TYPESCRIPT_KIND }),
]) });
const omitKey = (object, key) => Object.fromEntries(Object.entries(object).filter(([name]) => name !== key));
const makeOptions = (patch) => ({ schema: LEGACY_SCHEMA, options: patch });
const makeException = (patch, schema = LEGACY_SCHEMA) => ({ schema, exceptions: [{ ...EXCEPTION, ...patch }] });
const makeIgnore = (patch) => ({ schema: LEGACY_SCHEMA, ignores: [{ ...IGNORE, ...patch }] });

const checkSettingsDocument = async (document, check) => {
  const { KIT_LINT_SETTINGS: settingsPath } = await import('../shared/index.mjs');
  const { SETTINGS_DEFAULTS: settingsDefaults, readKitLintSettings } = await import('./settings.mjs');
  const root = mkdtempSync(join(tmpdir(), 'lint-settings-'));
  const path = join(root, settingsPath);
  try {
    if (document === DIRECTORY) mkdirSync(path, { recursive: true });
    else if (document !== undefined) writeFixtureDocument(root, { relativePath: settingsPath, document });
    check({ path, read: () => readKitLintSettings(root), defaults: settingsDefaults });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

describe('spec:kit-lint/S4 settings reader', () => {
  it('returns deep-frozen defaults for an absent file', async () => {
    await checkSettingsDocument(undefined, ({ read, defaults }) => {
      assert.deepEqual(defaults, DEFAULTS);
      assert.deepEqual(read(), DEFAULTS);
      assertDeepFrozen(defaults);
      assertDeepFrozen(read());
    });
  });
  for (const document of [LEGACY_FULL, FULL]) {
    it(`reads every key of schema ${document.schema} frozen`, async () => {
      await checkSettingsDocument(document, ({ read }) => {
        const settings = read();
        assert.deepEqual(settings, document);
        assertDeepFrozen(settings);
      });
    });
  }
  it('fills omitted defaults in a schema 1 file', async () => {
    await checkSettingsDocument(makeOptions({ envEntryFiles: [ENTRY_FILE] }), ({ read }) => {
      assert.deepEqual(read(), { ...DEFAULTS, schema: LEGACY_SCHEMA, options: { ...DEFAULTS.options, envEntryFiles: [ENTRY_FILE] } });
    });
  });
  it('reads exceptions differing only by fileKind', async () => {
    const exceptions = [JAVASCRIPT_KIND, TYPESCRIPT_KIND].map((fileKind) => ({ ...EXCEPTION, fileKind }));
    await checkSettingsDocument({ schema: CURRENT_SCHEMA, exceptions }, ({ read }) => {
      const settings = read();
      assert.deepEqual(settings, { ...DEFAULTS, exceptions });
      assertDeepFrozen(settings);
    });
  });

  const listOptionKeys = ['envEntryFiles', 'allowedBaseClasses', 'defaultExportFiles'];
  const refusals = [
    ['unreadable file', DIRECTORY, ROOT_FIELD, /read|directory|EISDIR/i],
    ['invalid JSON', '{', ROOT_FIELD, /JSON/i],
    ['non-object', [], ROOT_FIELD, OBJECT_CAUSE],
    ['missing schema', {}, SCHEMA_PATH, MISSING_CAUSE],
    ['wrong schema', { schema: UNSUPPORTED_SCHEMA }, SCHEMA_PATH, /1|2|integer/i],
    ['non-numeric schema', { schema: '1' }, SCHEMA_PATH, /1|integer|number/i],
    ['unknown top key', { schema: LEGACY_SCHEMA, extra: true }, 'extra', UNKNOWN_CAUSE],
    ['unknown option', makeOptions({ extra: true }), 'options.extra', UNKNOWN_CAUSE],
    ['unknown exception key', makeException({ extra: true }), 'exceptions[0].extra', UNKNOWN_CAUSE],
    ['fileKind in schema 1', makeException({ fileKind: JAVASCRIPT_KIND }), FILE_KIND_PATH, UNKNOWN_CAUSE],
    ['invalid fileKind in schema 2', makeException({ fileKind: 'all' }, CURRENT_SCHEMA), FILE_KIND_PATH, FILE_KIND_CAUSE],
    ['non-string fileKind in schema 2', makeException({ fileKind: INVALID_TEXT_NUMBER }, CURRENT_SCHEMA), FILE_KIND_PATH, FILE_KIND_CAUSE],
    ['unknown ignore key', makeIgnore({ extra: true }), 'ignores[0].extra', UNKNOWN_CAUSE],
    ['non-object options', { schema: LEGACY_SCHEMA, options: [] }, 'options', OBJECT_CAUSE],
    ['non-array exceptions', { schema: LEGACY_SCHEMA, exceptions: {} }, 'exceptions', ARRAY_CAUSE],
    ['non-array ignores', { schema: LEGACY_SCHEMA, ignores: {} }, 'ignores', ARRAY_CAUSE],
    ['non-object exception', { schema: LEGACY_SCHEMA, exceptions: [INVALID_TEXT_NUMBER] }, 'exceptions[0]', OBJECT_CAUSE],
    ['non-object ignore', { schema: LEGACY_SCHEMA, ignores: [INVALID_TEXT_NUMBER] }, 'ignores[0]', OBJECT_CAUSE],
    ...listOptionKeys.map((key) => [`non-array ${key}`, makeOptions({ [key]: 'x' }), `options.${key}`, ARRAY_CAUSE]),
    ...listOptionKeys.map((key) => [`non-string ${key} item`, makeOptions({ [key]: [INVALID_TEXT_NUMBER] }), `options.${key}[0]`, STRING_CAUSE]),
    ['non-string tsconfig', makeOptions({ tsconfig: INVALID_TEXT_NUMBER }), TSCONFIG_PATH, STRING_CAUSE],
    ...[RULE_IDENTIFIER_KEY, SETTING_KEY, REASON_KEY].map((key) => [`missing exception ${key}`, { schema: LEGACY_SCHEMA, exceptions: [omitKey(EXCEPTION, key)] }, `exceptions[0].${key}`, MISSING_CAUSE]),
    ...[PATTERN_KEY, REASON_KEY].map((key) => [`missing ignore ${key}`, { schema: LEGACY_SCHEMA, ignores: [omitKey(IGNORE, key)] }, `ignores[0].${key}`, MISSING_CAUSE]),
    ['non-string id', makeException({ id: INVALID_TEXT_NUMBER }), IDENTIFIER_PATH, STRING_CAUSE],
    ['unknown id', makeException({ id: 'not-a-rule' }), IDENTIFIER_PATH, /rule|unknown|table/i],
    ['setting warn', makeException({ setting: WARNING }), SETTING_PATH, SETTING_CAUSE],
    ['setting array warn', makeException({ setting: [WARNING] }), SETTING_PATH, SETTING_CAUSE],
    ['empty setting', makeException({ setting: [] }), SETTING_PATH, SETTING_CAUSE],
    ['non-string or array setting', makeException({ setting: INVALID_TEXT_NUMBER }), SETTING_PATH, /off|error|array/i],
    ['non-array files', makeException({ files: 'file.js' }), FILES_PATH, ARRAY_CAUSE],
    ['empty files', makeException({ files: [] }), FILES_PATH, BLANK_CAUSE],
    ['non-string file', makeException({ files: [INVALID_TEXT_NUMBER] }), FILE_PATH, STRING_CAUSE],
    ['non-string exception reason', makeException({ reason: INVALID_REASON_NUMBER }), EXCEPTION_REASON_PATH, STRING_CAUSE],
    ['non-string ignore reason', makeIgnore({ reason: INVALID_REASON_NUMBER }), IGNORE_REASON_PATH, STRING_CAUSE],
    ['non-string pattern', makeIgnore({ pattern: INVALID_REASON_NUMBER }), PATTERN_PATH, STRING_CAUSE],
    ...['', '  '].flatMap((blank) => [
      ...listOptionKeys.map((key) => [`blank ${key} item ${JSON.stringify(blank)}`, makeOptions({ [key]: [blank] }), `options.${key}[0]`, BLANK_CAUSE]),
      ['blank tsconfig', makeOptions({ tsconfig: blank }), TSCONFIG_PATH, BLANK_CAUSE],
      ['blank file', makeException({ files: [blank] }), FILE_PATH, BLANK_CAUSE],
      ['blank exception reason', makeException({ reason: blank }), EXCEPTION_REASON_PATH, BLANK_CAUSE],
      ['blank ignore reason', makeIgnore({ reason: blank }), IGNORE_REASON_PATH, BLANK_CAUSE],
      ['blank pattern', makeIgnore({ pattern: blank }), PATTERN_PATH, BLANK_CAUSE],
    ]),
    ...['/absolute.js', '../outside.js', 'src/../../outside.js', '!negative.js'].flatMap((path) => [
      ['invalid entry path ' + path, makeOptions({ envEntryFiles: [path] }), 'options.envEntryFiles[0]', PATH_CAUSE],
      ['invalid tsconfig ' + path, makeOptions({ tsconfig: path }), TSCONFIG_PATH, PATH_CAUSE],
      ['invalid export path ' + path, makeOptions({ defaultExportFiles: [path] }), 'options.defaultExportFiles[0]', PATH_CAUSE],
      ['invalid exception path ' + path, makeException({ files: [path] }), FILE_PATH, PATH_CAUSE],
      ['invalid ignore path ' + path, makeIgnore({ pattern: path }), PATTERN_PATH, PATH_CAUSE],
    ]),
    ...listOptionKeys.map((key) => [`duplicate ${key}`, makeOptions({ [key]: [DUPLICATE_TEXT, DUPLICATE_TEXT] }), `options.${key}`, DUPLICATE_CAUSE]),
    ['duplicate files', makeException({ files: [DUPLICATE_FILE, DUPLICATE_FILE] }), FILES_PATH, DUPLICATE_CAUSE],
    ['duplicate exception scope', { schema: LEGACY_SCHEMA, exceptions: [EXCEPTION, { ...EXCEPTION, files: [...EXCEPTION.files].reverse() }] }, DUPLICATE_EXCEPTION_PATH, DUPLICATE_CAUSE],
    ...[JAVASCRIPT_KIND, TYPESCRIPT_KIND].map((fileKind) => [
      `duplicate exception scope with fileKind ${fileKind}`,
      { schema: CURRENT_SCHEMA, exceptions: [{ ...EXCEPTION, fileKind }, { ...EXCEPTION, fileKind, files: [...EXCEPTION.files].reverse() }] },
      DUPLICATE_EXCEPTION_PATH, DUPLICATE_CAUSE,
    ]),
    ['duplicate unscoped exception', { schema: LEGACY_SCHEMA, exceptions: [omitKey(EXCEPTION, FILES_KEY), omitKey(EXCEPTION, FILES_KEY)] }, DUPLICATE_EXCEPTION_PATH, DUPLICATE_CAUSE],
    ['duplicate ignore', { schema: LEGACY_SCHEMA, ignores: [IGNORE, IGNORE] }, 'ignores[1]', DUPLICATE_CAUSE],
  ];
  for (const [label, document, key, cause] of refusals) {
    it(`refuses ${label}`, async () => {
      await checkSettingsDocument(document, ({ read, path }) => {
        assert.throws(read, (error) => {
          assert.ok(error.message.includes(path), error.message);
          const detail = error.message.replace(path, '');
          if (key) assert.ok(detail.includes(key), error.message);
          assert.match(key ? detail.replace(key, '') : detail, cause);
          return true;
        });
      });
    });
  }
});
