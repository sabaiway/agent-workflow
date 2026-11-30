import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import * as lint from '../../references/scripts/kit-lint/index.mjs';
import { DOCS_TREE } from '../../references/scripts/shared/index.mjs';
import { MIRROR, RETIRED_ID, STATE_PATH, fsError, newRoot, nextPatchVersion, runFiles, write } from './project-harness.test.mjs';

const HASH_LENGTH = 64;
const ID = 'no-var';
const HASH = 'a'.repeat(HASH_LENGTH);
const OTHER_HASH = 'b'.repeat(HASH_LENGTH);
const RECORD = { schema: 1, checked: { [ID]: HASH, [RETIRED_ID]: OTHER_HASH } };
const FINGERPRINT_PATTERN = /^[a-f0-9]{64}$/u;
const makeRoot = (context) => {
  const root = newRoot(context);
  mkdirSync(join(root, DOCS_TREE), { recursive: true });
  return root;
};
const stateFile = (root, body) => write(root, { path: STATE_PATH, body });
const checkStop = (answer, { file, key, cause }) => {
  assert.equal(answer.state, 'stopped');
  assert.ok(answer.stop.includes(file));
  if (key) assert.ok(answer.stop.includes(key), answer.stop);
  assert.match(answer.stop, cause);
};

describe("spec:kit-lint-adopt/S5 readKitLintState answers absent with no entry at the path and the record frozen over a valid file, a checked key the table no longer sets included, and stops naming the file, the key path and the cause on each refusal part state lists; writeKitLintState writes the two-space serialization with a trailing newline through the docs tree's atomic door", () => {
  it('reports absent when there is no record', async (context) => {
    const { readKitLintState } = await import('./state.mjs');
    assert.deepEqual(readKitLintState(makeRoot(context)), { state: 'absent' });
  });

  it('reads a frozen record including an id no longer set', async (context) => {
    const { readKitLintState, STATE_SCHEMA } = await import('./state.mjs');
    const root = makeRoot(context);
    stateFile(root, RECORD);
    const answer = readKitLintState(root);
    assert.equal(STATE_SCHEMA, RECORD.schema);
    assert.deepEqual(answer, { state: 'recorded', record: RECORD });
    assert.ok(Object.isFrozen(answer.record));
    assert.ok(Object.isFrozen(answer.record.checked));
  });

  for (const [label, body, key, cause] of [
    ['not JSON', '{', '', /JSON/i],
    ['null', 'null', '', /object/i],
    ['array', [], '', /object/i],
    ['unknown key', { ...RECORD, ready: true }, 'ready', /unknown/i],
    ['missing schema', { checked: RECORD.checked }, 'schema', /missing/i],
    ['missing checked', { schema: 1 }, 'checked', /missing/i],
    ['wrong schema', { ...RECORD, schema: 2 }, 'schema', /1/],
    ['string schema', { ...RECORD, schema: '1' }, 'schema', /integer|number|1/i],
    ['array checked', { ...RECORD, checked: [] }, 'checked', /object/i],
    ['null checked', { ...RECORD, checked: null }, 'checked', /object/i],
    ['empty id', { ...RECORD, checked: { '': HASH } }, 'checked', /empty/i],
    ['short hash', { ...RECORD, checked: { [ID]: HASH.slice(1) } }, `checked.${ID}`, /sha256|hex|fingerprint|64/i],
    ['uppercase hash', { ...RECORD, checked: { [ID]: HASH.toUpperCase() } }, `checked.${ID}`, /sha256|hex|fingerprint|lowercase/i],
    ['non-hex hash', { ...RECORD, checked: { [ID]: 'z'.repeat(HASH_LENGTH) } }, `checked.${ID}`, /sha256|hex|fingerprint/i],
    ['non-string hash', { ...RECORD, checked: { [ID]: 1 } }, `checked.${ID}`, /string|sha256|hex|fingerprint/i],
  ]) {
    it(`stops on ${label}`, async (context) => {
      const { readKitLintState } = await import('./state.mjs');
      const root = makeRoot(context);
      const file = stateFile(root, body);
      checkStop(readKitLintState(root), { file, key, cause });
    });
  }

  it('refuses a directory at the record path', async (context) => {
    const { readKitLintState } = await import('./state.mjs');
    const root = makeRoot(context);
    const file = join(root, STATE_PATH);
    mkdirSync(file);
    checkStop(readKitLintState(root), { file, cause: /regular file/i });
  });

  it('stops on a read failure rather than reporting absent', async (context) => {
    const { readKitLintState } = await import('./state.mjs');
    const root = makeRoot(context);
    const file = stateFile(root, RECORD);
    const readFile = (path, options) => {
      if (path === file) throw fsError('EACCES', 'permission denied');
      return readFileSync(path, options);
    };
    checkStop(readKitLintState(root, { readFile }), { file, cause: /read|EACCES/i });
  });

  it('writes the record and names it where the directory fsync is unsupported, and throws any other fsync failure', async (context) => {
    const { writeKitLintState } = await import('./state.mjs');
    const root = makeRoot(context);
    const said = [];
    const synced = [];
    const syncDirectory = (directory) => {
      synced.push(directory);
      throw fsError('EINVAL');
    };
    writeKitLintState(root, RECORD, { syncDirectory, error: (line) => said.push(line) });
    assert.deepEqual(synced, [dirname(join(root, STATE_PATH))]);
    assert.equal(readFileSync(join(root, STATE_PATH), 'utf8'), `${JSON.stringify(RECORD, null, 2)}\n`);
    assert.ok(said.some((line) => line.includes('EINVAL') && line.includes(STATE_PATH)), said.join('\n'));
    assert.throws(() => writeKitLintState(root, RECORD, { syncDirectory: () => { throw fsError('EIO'); } }), { code: 'EIO' });
  });

  it('names the failed read of the lint family as the deployment check\'s stop', async () => {
    const { checkLintDeployment } = await import('./state.mjs');
    const stop = checkLintDeployment('/project', { readLintFamilyPaths: () => { throw new Error('family.json unreadable'); } });
    assert.match(stop, /family\.json unreadable/);
    assert.match(stop, /your own step/);
  });

  it('writes exactly two-space JSON and a final newline, then removes it', async (context) => {
    const { writeKitLintState, removeKitLintState } = await import('./state.mjs');
    const root = makeRoot(context);
    const file = join(root, STATE_PATH);
    writeKitLintState(root, RECORD);
    assert.equal(readFileSync(file, 'utf8'), `${JSON.stringify(RECORD, null, 2)}\n`);
    assert.ok(lstatSync(file).isFile());
    writeKitLintState(root, { ...RECORD, checked: { [ID]: OTHER_HASH } });
    assert.equal(readFileSync(file, 'utf8'), `${JSON.stringify({ ...RECORD, checked: { [ID]: OTHER_HASH } }, null, 2)}\n`);
    removeKitLintState(root);
    assert.equal(existsSync(file), false);
  });

  it('publishes a fully written exclusive temporary file by rename', async (context) => {
    const { writeKitLintState } = await import('./state.mjs');
    const root = makeRoot(context);
    const target = stateFile(root, RECORD);
    const next = { ...RECORD, checked: { [ID]: OTHER_HASH } };
    const bytes = `${JSON.stringify(next, null, 2)}\n`;
    const temporary = [];
    const published = [];
    const deps = {
      writeFile: (...invocation) => {
        const [file, body, options] = invocation;
        assert.equal(options.flag, 'wx');
        assert.notEqual(file, target);
        temporary.push(file);
        writeFileSync(file, body, options);
      },
      rename: (file, destination) => {
        assert.deepEqual(temporary, [file]);
        assert.equal(destination, target);
        assert.equal(readFileSync(file, 'utf8'), bytes);
        assert.equal(readFileSync(target, 'utf8'), JSON.stringify(RECORD));
        renameSync(file, destination);
        published.push(destination);
      },
    };
    writeKitLintState(root, next, deps);
    assert.deepEqual(published, [target]);
    assert.equal(readFileSync(target, 'utf8'), bytes);
    assert.equal(existsSync(temporary[0]), false);
  });

  it('surfaces EEXIST on an exclusive temporary target without clobbering either file', async (context) => {
    const { writeKitLintState } = await import('./state.mjs');
    const root = makeRoot(context);
    const target = stateFile(root, RECORD);
    const occupied = 'existing temporary file';
    const temporary = [];
    const writeFile = (...invocation) => {
      const [file, body, options] = invocation;
      assert.notEqual(file, target);
      writeFileSync(file, occupied);
      temporary.push(file);
      writeFileSync(file, body, options);
    };
    assert.throws(() => writeKitLintState(root, RECORD, { writeFile }), { code: 'EEXIST' });
    assert.equal(readFileSync(target, 'utf8'), JSON.stringify(RECORD));
    assert.equal(readFileSync(temporary[0], 'utf8'), occupied);
  });

  for (const dangling of [false, true]) {
    it(`refuses a ${dangling ? 'dangling' : 'standing'} link at the record path for read, write and remove`, async (context) => {
      const { readKitLintState, writeKitLintState, removeKitLintState } = await import('./state.mjs');
      const root = makeRoot(context);
      const target = join(root, 'target.json');
      if (!dangling) write(root, { path: 'target.json', body: RECORD });
      const file = join(root, STATE_PATH);
      symlinkSync(target, file);
      checkStop(readKitLintState(root), { file, cause: /link|regular file/i });
      assert.throws(() => writeKitLintState(root, RECORD), /symlink|symbolic link/i);
      assert.throws(() => removeKitLintState(root), /symlink|symbolic link/i);
      assert.ok(lstatSync(file).isSymbolicLink());
      if (dangling) assert.equal(existsSync(target), false);
      if (!dangling) assert.equal(readFileSync(target, 'utf8'), JSON.stringify(RECORD));
    });
  }
});

const versionsFor = (hasTs) => lint.readPins().map((pin) => ({
  ...pin, needed: pin.scope === 'all' || hasTs, declared: null, installed: pin.version, state: 'fits',
}));
const filesFor = (hasTs) => runFiles(hasTs ? ['src/one.js', 'src/one.ts'] : ['src/one.js']);
const ids = () => [...new Set(lint.RULE_LAYERS.flatMap(({ rules }) => Object.keys(rules)))];
const inputFor = (hasTs = true) => ({ versions: versionsFor(hasTs), runFiles: filesFor(hasTs) });
const differences = (before, after) => Object.keys(before).filter((id) => before[id] !== after[id]);
const changedFile = (relativePath) => ({
  readFile: (file, options) => {
    const result = readFileSync(file, options);
    if (file !== join(MIRROR, relativePath)) return result;
    return typeof result === 'string' ? `${result}\n` : Buffer.concat([result, Buffer.from('\n')]);
  },
});
const allFileIds = (file) => file.startsWith('import-x/');
const expectedPackageIds = (name, hasTs) => {
  if (name === 'eslint') return ids();
  if (name === 'eslint-plugin-import-x') return ids().filter(allFileIds);
  if (name === 'eslint-import-resolver-typescript') return hasTs ? ids().filter(allFileIds) : [];
  return hasTs ? ids() : [];
};

describe("spec:kit-lint-adopt/S6 fingerprintIds: a change of an id's entry, its layer's extensions or tsconfig scope, its pair or its rule file moves that id alone; a change of the installed version of eslint, typescript-eslint, typescript, eslint-plugin-import-x or eslint-import-resolver-typescript moves exactly the ids part state says it loads for, an import-x bump leaving every other id unmoved; a change of pins.json alone moves no id; a change of any other deployed kit-lint or lint-plugin file or of LINTER_OPTIONS moves every id; changedIds and removedIds answer as part state says", () => {
  it('returns one lowercase SHA-256 per id in table order', async () => {
    const { fingerprintIds } = await import('./state.mjs');
    const input = inputFor();
    const result = fingerprintIds(input);
    assert.deepEqual(Object.keys(result), ids());
    for (const hash of Object.values(result)) assert.match(hash, FINGERPRINT_PATTERN);
    assert.deepEqual(fingerprintIds(input), result);
  });

  it('moves only the id whose table setting changed', async () => {
    const { fingerprintIds } = await import('./state.mjs');
    const input = inputFor();
    const ruleLayers = lint.RULE_LAYERS.map((layer) => Object.hasOwn(layer.rules, ID)
      ? { ...layer, rules: { ...layer.rules, [ID]: 'warn' } } : layer);
    assert.deepEqual(differences(fingerprintIds(input), fingerprintIds({ ...input, deps: { ruleLayers } })), [ID]);
  });

  it('moves the id whose single-id layer extensions changed', async () => {
    const { fingerprintIds } = await import('./state.mjs');
    const input = inputFor();
    const layer = lint.RULE_LAYERS.find(({ name }) => name === 'js');
    const ruleLayers = lint.RULE_LAYERS.map((entry) => entry === layer
      ? { ...entry, extensions: entry.extensions.slice(1) } : entry);
    assert.deepEqual(differences(fingerprintIds(input), fingerprintIds({ ...input, deps: { ruleLayers } })), Object.keys(layer.rules));
  });

  it('moves ids belonging to the changed replacement pair and no unrelated id', async () => {
    const { fingerprintIds } = await import('./state.mjs');
    const input = inputFor();
    const [[original, replacement], ...remaining] = Object.entries(lint.REPLACED_IDS);
    const replacedIds = Object.fromEntries(remaining);
    const result = fingerprintIds({ ...input, deps: { replacedIds } });
    assert.deepEqual(differences(fingerprintIds(input), result), ids().filter((id) => [original, replacement].includes(id)));
  });

  it('moves only the plugin id when its rule file changes', async () => {
    const { fingerprintIds } = await import('./state.mjs');
    const input = inputFor();
    const id = 'agent-workflow/no-let';
    const deps = changedFile('lint-plugin/no-let.mjs');
    assert.deepEqual(differences(fingerprintIds(input), fingerprintIds({ ...input, deps })), [id]);
  });

  for (const hasTs of [false, true]) {
    it(`moves exactly the ids loading each installed package (TS: ${hasTs})`, async () => {
      const { fingerprintIds } = await import('./state.mjs');
      const input = inputFor(hasTs);
      const before = fingerprintIds(input);
      for (const pin of input.versions) {
        const versions = input.versions.map((entry) => entry === pin ? { ...entry, installed: nextPatchVersion(pin.installed) } : entry);
        assert.deepEqual(differences(before, fingerprintIds({ ...input, versions })), expectedPackageIds(pin.name, hasTs), pin.name);
      }
    });
  }

  for (const [file, expected] of [['kit-lint/pins.json', 'none'], ['kit-lint/config.mjs', 'all'], ['lint-plugin/index.mjs', 'all']]) {
    it(`moves ${expected} ids on a byte change to ${file}`, async () => {
      const { fingerprintIds } = await import('./state.mjs');
      const input = inputFor();
      assert.deepEqual(differences(fingerprintIds(input), fingerprintIds({ ...input, deps: changedFile(file) })), expected === 'all' ? ids() : []);
    });
  }

  it('moves no id for pin version and range text alone', async () => {
    const { fingerprintIds } = await import('./state.mjs');
    const input = inputFor();
    const versions = input.versions.map((pin) => ({ ...pin, version: nextPatchVersion(pin.version), range: `^${nextPatchVersion(pin.version)}` }));
    assert.deepEqual(fingerprintIds({ ...input, versions }), fingerprintIds(input));
  });

  it('moves every id when LINTER_OPTIONS changes', async () => {
    const { fingerprintIds } = await import('./state.mjs');
    const input = inputFor();
    const linterOptions = { ...lint.LINTER_OPTIONS, noInlineConfig: false };
    assert.deepEqual(differences(fingerprintIds(input), fingerprintIds({ ...input, deps: { linterOptions } })), ids());
  });

  it('returns new and changed ids in table order and removed ids in record order', async () => {
    const { changedIds, removedIds } = await import('./state.mjs');
    const fingerprints = { first: HASH, second: HASH, third: HASH, fourth: HASH };
    const record = { schema: 1, checked: { fourth: OTHER_HASH, retiredZ: HASH, third: HASH, retiredA: HASH, first: OTHER_HASH } };
    assert.deepEqual(changedIds(record, fingerprints), ['first', 'second', 'fourth']);
    assert.deepEqual(removedIds(record, fingerprints), ['retiredZ', 'retiredA']);
    const current = { schema: 1, checked: fingerprints };
    assert.deepEqual(changedIds(current, fingerprints), []);
    assert.deepEqual(removedIds(current, fingerprints), []);
  });
});
