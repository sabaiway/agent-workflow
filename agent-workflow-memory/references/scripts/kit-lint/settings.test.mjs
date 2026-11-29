import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';

const DEFAULTS = { schema: 1, options: { envEntryFiles: [], allowedBaseClasses: [], defaultExportFiles: [] }, exceptions: [], ignores: [] };
const EXCEPTION = { id: 'max-params', setting: ['error', { max: 3 }], reason: 'Local parameter rule', files: ['src/*.js', 'entry.js'] };
const IGNORE = { pattern: 'generated/**', reason: 'Generated sources' };
const FULL = {
  schema: 1,
  options: { envEntryFiles: ['entry.js'], tsconfig: 'config/tsconfig.json', allowedBaseClasses: ['Component'], defaultExportFiles: ['pages/*.js'] },
  exceptions: [EXCEPTION, { id: 'no-empty', setting: 'off', reason: 'Local block rule' }],
  ignores: [IGNORE],
};
const omitKey = (object, key) => Object.fromEntries(Object.entries(object).filter(([name]) => name !== key));
const makeOptions = (patch) => ({ schema: 1, options: patch });
const makeException = (patch) => ({ schema: 1, exceptions: [{ ...EXCEPTION, ...patch }] });
const makeIgnore = (patch) => ({ schema: 1, ignores: [{ ...IGNORE, ...patch }] });
const assertFrozen = (value) => {
  if (value && typeof value === 'object') {
    assert.ok(Object.isFrozen(value));
    for (const child of Object.values(value)) assertFrozen(child);
  }
};

const withSettings = async (value, check) => {
  const { KIT_LINT_SETTINGS } = await import('../shared/index.mjs');
  const { SETTINGS_DEFAULTS, readKitLintSettings } = await import('./settings.mjs');
  const root = mkdtempSync(join(tmpdir(), 'lint-settings-'));
  const path = join(root, KIT_LINT_SETTINGS);
  try {
    mkdirSync(dirname(path), { recursive: true });
    if (value === 'directory') mkdirSync(path);
    else if (value !== undefined) writeFileSync(path, typeof value === 'string' ? value : JSON.stringify(value));
    check({ path, read: () => readKitLintSettings(root), defaults: SETTINGS_DEFAULTS });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

describe('spec:kit-lint/S4 settings reader', () => {
  it('returns deep-frozen defaults for an absent file', async () => {
    await withSettings(undefined, ({ read, defaults }) => {
      assert.deepEqual(defaults, DEFAULTS);
      assert.deepEqual(read(), DEFAULTS);
      assertFrozen(defaults);
      assertFrozen(read());
    });
  });
  it('reads every key and fills omitted defaults', async () => {
    await withSettings(FULL, ({ read }) => {
      const result = read();
      assert.deepEqual(result, FULL);
      assertFrozen(result);
    });
    await withSettings(makeOptions({ envEntryFiles: ['entry.js'] }), ({ read }) => {
      assert.deepEqual(read(), { ...DEFAULTS, options: { ...DEFAULTS.options, envEntryFiles: ['entry.js'] } });
    });
  });

  const listKeys = ['envEntryFiles', 'allowedBaseClasses', 'defaultExportFiles'];
  const refusals = [
    ['unreadable file', 'directory', '', /read|directory|EISDIR/i],
    ['invalid JSON', '{', '', /JSON/i],
    ['non-object', [], '', /object/i],
    ['missing schema', {}, 'schema', /missing|required/i],
    ['wrong schema', { schema: 2 }, 'schema', /1|integer/i],
    ['non-numeric schema', { schema: '1' }, 'schema', /1|integer|number/i],
    ['unknown top key', { schema: 1, extra: true }, 'extra', /unknown|unexpected/i],
    ['unknown option', makeOptions({ extra: true }), 'options.extra', /unknown|unexpected/i],
    ['unknown exception key', makeException({ extra: true }), 'exceptions[0].extra', /unknown|unexpected/i],
    ['unknown ignore key', makeIgnore({ extra: true }), 'ignores[0].extra', /unknown|unexpected/i],
    ['non-object options', { schema: 1, options: [] }, 'options', /object/i],
    ['non-array exceptions', { schema: 1, exceptions: {} }, 'exceptions', /array/i],
    ['non-array ignores', { schema: 1, ignores: {} }, 'ignores', /array/i],
    ['non-object exception', { schema: 1, exceptions: [1] }, 'exceptions[0]', /object/i],
    ['non-object ignore', { schema: 1, ignores: [1] }, 'ignores[0]', /object/i],
    ...listKeys.map((key) => [`non-array ${key}`, makeOptions({ [key]: 'x' }), `options.${key}`, /array/i]),
    ...listKeys.map((key) => [`non-string ${key} item`, makeOptions({ [key]: [1] }), `options.${key}[0]`, /string/i]),
    ['non-string tsconfig', makeOptions({ tsconfig: 1 }), 'options.tsconfig', /string/i],
    ...['id', 'setting', 'reason'].map((key) => [`missing exception ${key}`, { schema: 1, exceptions: [omitKey(EXCEPTION, key)] }, `exceptions[0].${key}`, /missing|required/i]),
    ...['pattern', 'reason'].map((key) => [`missing ignore ${key}`, { schema: 1, ignores: [omitKey(IGNORE, key)] }, `ignores[0].${key}`, /missing|required/i]),
    ['non-string id', makeException({ id: 1 }), 'exceptions[0].id', /string/i],
    ['unknown id', makeException({ id: 'not-a-rule' }), 'exceptions[0].id', /rule|unknown|table/i],
    ['setting warn', makeException({ setting: 'warn' }), 'exceptions[0].setting', /off|error/i],
    ['setting array warn', makeException({ setting: ['warn'] }), 'exceptions[0].setting', /off|error/i],
    ['empty setting', makeException({ setting: [] }), 'exceptions[0].setting', /off|error/i],
    ['non-string or array setting', makeException({ setting: 1 }), 'exceptions[0].setting', /off|error|array/i],
    ['non-array files', makeException({ files: 'file.js' }), 'exceptions[0].files', /array/i],
    ['empty files', makeException({ files: [] }), 'exceptions[0].files', /empty|non-empty/i],
    ['non-string file', makeException({ files: [1] }), 'exceptions[0].files[0]', /string/i],
    ['non-string exception reason', makeException({ reason: 2 }), 'exceptions[0].reason', /string/i],
    ['non-string ignore reason', makeIgnore({ reason: 2 }), 'ignores[0].reason', /string/i],
    ['non-string pattern', makeIgnore({ pattern: 2 }), 'ignores[0].pattern', /string/i],
    ...['', '  '].flatMap((blank) => [
      ...listKeys.map((key) => [`blank ${key} item ${JSON.stringify(blank)}`, makeOptions({ [key]: [blank] }), `options.${key}[0]`, /empty|blank|non-empty/i]),
      ['blank tsconfig', makeOptions({ tsconfig: blank }), 'options.tsconfig', /empty|blank|non-empty/i],
      ['blank file', makeException({ files: [blank] }), 'exceptions[0].files[0]', /empty|blank|non-empty/i],
      ['blank exception reason', makeException({ reason: blank }), 'exceptions[0].reason', /empty|blank|non-empty/i],
      ['blank ignore reason', makeIgnore({ reason: blank }), 'ignores[0].reason', /empty|blank|non-empty/i],
      ['blank pattern', makeIgnore({ pattern: blank }), 'ignores[0].pattern', /empty|blank|non-empty/i],
    ]),
    ...['/absolute.js', '../outside.js', 'src/../../outside.js', '!negative.js'].flatMap((path) => [
      ['invalid entry path ' + path, makeOptions({ envEntryFiles: [path] }), 'options.envEntryFiles[0]', /absolute|relative|outside|root|negative|negat|!/i],
      ['invalid tsconfig ' + path, makeOptions({ tsconfig: path }), 'options.tsconfig', /absolute|relative|outside|root|negative|negat|!/i],
      ['invalid export path ' + path, makeOptions({ defaultExportFiles: [path] }), 'options.defaultExportFiles[0]', /absolute|relative|outside|root|negative|negat|!/i],
      ['invalid exception path ' + path, makeException({ files: [path] }), 'exceptions[0].files[0]', /absolute|relative|outside|root|negative|negat|!/i],
      ['invalid ignore path ' + path, makeIgnore({ pattern: path }), 'ignores[0].pattern', /absolute|relative|outside|root|negative|negat|!/i],
    ]),
    ...listKeys.map((key) => [`duplicate ${key}`, makeOptions({ [key]: ['same', 'same'] }), `options.${key}`, /duplicate/i]),
    ['duplicate files', makeException({ files: ['a.js', 'a.js'] }), 'exceptions[0].files', /duplicate/i],
    ['duplicate exception scope', { schema: 1, exceptions: [EXCEPTION, { ...EXCEPTION, files: [...EXCEPTION.files].reverse() }] }, 'exceptions[1]', /duplicate/i],
    ['duplicate unscoped exception', { schema: 1, exceptions: [omitKey(EXCEPTION, 'files'), omitKey(EXCEPTION, 'files')] }, 'exceptions[1]', /duplicate/i],
    ['duplicate ignore', { schema: 1, ignores: [IGNORE, IGNORE] }, 'ignores[1]', /duplicate/i],
  ];
  for (const [label, value, key, cause] of refusals) {
    it(`refuses ${label}`, async () => {
      await withSettings(value, ({ read, path }) => {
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
