import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { GATES, PACKAGE_JSON } from '../../references/scripts/shared/index.mjs';
import { kebabIdOf } from '../gates-init.mjs';
import { NPM_RUN, deploy, npmEntry, snapshotTree, write } from './project-harness.test.mjs';

const BODY = 'eslint --flag unstable_native_nodejs_ts_config';
const emptyDeclaration = { gates: [] };
const pmCases = [
  ['npm@10.0.0', 'npm', NPM_RUN],
  ['pnpm@9.0.0', 'pnpm', 'COREPACK_ENABLE_NETWORK=0 pnpm run'],
  ['yarn@1.22.0', 'yarn', 'COREPACK_ENABLE_NETWORK=0 yarn run'],
];

const projectWithScripts = (context, scripts) => deploy(context, {
  manifest: { scripts }, declaration: emptyDeclaration,
});

const nameClasses = ['lint', 'type-check', 'typecheck', 'types'];
const qualifyingNames = nameClasses.flatMap((name) => [
  name, `${name}:ci`, `${name}.check`, `${name}_all`, `${name}-strict`, name.toUpperCase(),
]);
const excludedNames = ['test', 'build', 'tsc', 'check', 'lint-staged', 'lint:release', 'lint all', 'lint:fix', 'lint:watch'];
const nameCases = [
  ...qualifyingNames.map((name) => [name, BODY, true]),
  ...excludedNames.map((name) => [name, BODY, false]),
  ...['', 42, null, {}].map((body) => ['lint', body, false]),
];

describe('spec:script-gate/S1 which scripts qualify, over temp projects: lint, type-check, typecheck and types, alone and with a :, ., _ and - suffix and in upper case, qualify; test, build, tsc, check, lint-staged, lint:release, a name with a space, lint:fix and lint:watch never; a value that is not a non-empty string never; the first script of a derived id qualifies and a later one of the same id does not', () => {
  it('screens the names and non-string or empty bodies over separate projects', async (context) => {
    const { readScriptGates } = await import('./read.mjs');
    for (const [name, body, qualifies] of nameCases) {
      const root = projectWithScripts(context, { [name]: body });
      const reading = readScriptGates({ root });
      assert.equal(reading.outcome, 'read', name);
      assert.deepEqual(reading.scripts.map((script) => [script.name, script.state]), qualifies ? [[name, 'offered']] : [], JSON.stringify([name, body]));
    }
  });

  it('keeps the first qualifying script for a derived id', async (context) => {
    const { readScriptGates } = await import('./read.mjs');
    const root = projectWithScripts(context, { 'lint:ci': BODY, 'lint.ci': 'eslint .' });
    const reading = readScriptGates({ root });
    assert.equal(reading.outcome, 'read');
    assert.deepEqual(reading.scripts.map(({ name, id, state }) => ({ name, id, state })), [
      { name: 'lint:ci', id: 'lint-ci', state: 'offered' },
    ]);
  });
});

describe('spec:script-gate/S2 the entry by table: id, the title Project script <name> with no body, and the cmd for npm (run --if-present=false), pnpm and yarn, each with the COREPACK_ENABLE_NETWORK=0 prefix and the bare name', () => {
  it('composes the exact entry for each package manager and a suffixed name', async (context) => {
    const { readScriptGates } = await import('./read.mjs');
    for (const [packageManager, pm, command] of pmCases) {
      const root = deploy(context, {
        manifest: { packageManager, scripts: { lint: BODY, 'type-check:ci': BODY } },
        declaration: emptyDeclaration,
      });
      const reading = readScriptGates({ root });
      assert.equal(reading.outcome, 'read');
      assert.equal(reading.pm, pm);
      assert.deepEqual(reading.scripts.map(({ entry }) => entry), ['lint', 'type-check:ci'].map((name) => ({
        id: kebabIdOf(name), title: `Project script ${name}`, cmd: `${command} ${name}`,
      })), packageManager);
    }
  });
});

describe('spec:script-gate/S3 gated or not: a declared gate carrying the derived id with another cmd and one with another id and the byte-equal composed cmd each make the script gated; a gate under another id whose cmd runs the script by another form leaves it ungated', () => {
  it('judges only the derived id or the byte-equal command', async (context) => {
    const { readScriptGates, SCRIPT_STATES: scriptStates } = await import('./read.mjs');
    assert.deepEqual(scriptStates, ['gated', 'offered']);
    assert.ok(Object.isFrozen(scriptStates));
    for (const [id, cmd, state] of [
      ['lint', 'npm run check', 'gated'],
      ['own-lint', npmEntry('lint').cmd, 'gated'],
      ['own-lint', 'npm run lint', 'offered'],
      ['own-lint', 'COREPACK_ENABLE_NETWORK=0 npm exec -- eslint .', 'offered'],
    ]) {
      const root = deploy(context, {
        manifest: { scripts: { lint: 'eslint .' } },
        declaration: { gates: [{ id, title: 'Existing gate', cmd }] },
      });
      const reading = readScriptGates({ root });
      assert.equal(reading.outcome, 'read');
      const script = { name: 'lint', id: 'lint', body: 'eslint .', state };
      const expected = state === 'offered' ? { ...script, entry: npmEntry('lint') } : script;
      assert.deepEqual(reading.scripts, [expected], JSON.stringify([id, cmd]));
    }
  });
});

const manifestReadFailure = (root) => ({
  readFile: (file, options) => {
    if (file === join(root, PACKAGE_JSON)) throw Object.assign(new Error('EACCES: unreadable manifest'), { code: 'EACCES' });
    return readFileSync(file, options);
  },
});

const lockfileProbeFailure = () => ({
  exists: () => {
    throw Object.assign(new Error('EIO: lockfile probe failed'), { code: 'EIO' });
  },
});

const readStops = [
  { label: 'unreadable package.json', path: PACKAGE_JSON, depsFor: manifestReadFailure, cause: /unreadable|read|EACCES/i },
  { label: 'a package manager probe that throws', path: PACKAGE_JSON, depsFor: lockfileProbeFailure, cause: /EIO/ },
  ...['[]', 'null', '42'].map((body) => ({ label: `non-object package.json ${body}`, path: PACKAGE_JSON, body, cause: /object/i })),
  { label: 'malformed package.json', path: PACKAGE_JSON, body: '{', cause: /JSON|parse|malformed/i },
  ...[[], null, 42].map((scripts) => ({ label: `non-object scripts ${JSON.stringify(scripts)}`, path: PACKAGE_JSON, body: { scripts }, cause: /scripts.*object|object.*scripts/i })),
  { label: 'symlinked declaration', path: GATES, link: true, cause: /symlink/i },
  { label: 'malformed declaration', path: GATES, body: '{', cause: /malformed|JSON|parse/i },
  { label: 'invalid declaration', path: GATES, body: { gates: 'invalid' }, cause: /invalid|array/i },
];

describe('spec:script-gate/S4 readScriptGates answers no-manifest, no-declaration for an absent declaration file, stopped for an unreadable package.json, a non-object document, a scripts value that is an array or null and a symlinked, a malformed and an invalid declaration, each naming its file and cause, and read with one answer per qualifying script in package.json order, its pre and post bodies where they stand; an absent scripts key reads with no script; over a declaration holding no gate an allowlisted-body script reads offered; it writes nothing and spawns nothing', () => {
  it('distinguishes an absent or non-regular manifest from an absent declaration', async (context) => {
    const { readScriptGates } = await import('./read.mjs');
    const absentManifest = deploy(context, { declaration: emptyDeclaration });
    const directoryManifest = deploy(context, { declaration: emptyDeclaration });
    mkdirSync(join(directoryManifest, PACKAGE_JSON));
    const absentDeclaration = deploy(context, { manifest: { scripts: { lint: BODY } } });
    for (const [root, outcome] of [
      [absentManifest, 'no-manifest'], [directoryManifest, 'no-manifest'], [absentDeclaration, 'no-declaration'],
    ]) assert.equal(readScriptGates({ root }).outcome, outcome);
  });

  it('stops on unreadable, malformed and invalid inputs with the file and cause', async (context) => {
    const { readScriptGates } = await import('./read.mjs');
    for (const { label, path, body, link, depsFor, cause } of readStops) {
      const root = projectWithScripts(context, { lint: BODY });
      if (link) {
        const target = write(root, { path: 'linked-gates.json', body: emptyDeclaration });
        rmSync(join(root, path));
        symlinkSync(target, join(root, path));
      }
      if (body !== undefined) write(root, { path, body });
      const reading = readScriptGates({ root, deps: depsFor?.(root) ?? {} });
      assert.equal(reading.outcome, 'stopped', label);
      assert.ok(reading.cause.includes(path), reading.cause);
      assert.match(reading.cause, cause, label);
    }
  });

  it('reads ordered scripts and only their existing lifecycle bodies without writing or spawning', async (context) => {
    const { readScriptGates } = await import('./read.mjs');
    const root = projectWithScripts(context, {
      prelint: 'prepare lint', 'type-check': BODY, lint: 'eslint .', postlint: 'finish lint',
      test: 'node --test', prenotypes: 'unrelated', types: 'tsc --noEmit', posttypes: 'finish types',
      'pretype-check': 'prepare types',
    });
    const before = snapshotTree(root);
    const forbidden = context.mock.fn(() => assert.fail('read must not write or spawn'));
    const deps = Object.fromEntries(['writeFile', 'rename', 'link', 'rm', 'mkdir', 'spawnSync', 'spawn', 'execFileSync'].map((name) => [name, forbidden]));
    const reading = readScriptGates({ root, deps });
    assert.deepEqual(reading, {
      outcome: 'read', pm: 'npm', scripts: [
        { name: 'type-check', id: 'type-check', body: BODY, state: 'offered', entry: npmEntry('type-check'), pre: 'prepare types' },
        { name: 'lint', id: 'lint', body: 'eslint .', state: 'offered', entry: npmEntry('lint'), pre: 'prepare lint', post: 'finish lint' },
        { name: 'types', id: 'types', body: 'tsc --noEmit', state: 'offered', entry: npmEntry('types'), post: 'finish types' },
      ],
    });
    assert.equal(forbidden.mock.callCount(), 0);
    assert.deepEqual(snapshotTree(root), before);
  });

  it('reads an absent scripts key as an empty list with the detected manager', async (context) => {
    const { readScriptGates } = await import('./read.mjs');
    const root = deploy(context, { manifest: { packageManager: 'pnpm@9.0.0' }, declaration: emptyDeclaration });
    assert.deepEqual(readScriptGates({ root }), { outcome: 'read', pm: 'pnpm', scripts: [] });
  });
});
