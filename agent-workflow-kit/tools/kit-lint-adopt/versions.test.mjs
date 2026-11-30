import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import * as lint from '../../references/scripts/kit-lint/index.mjs';
import { GATES, NODE_MODULES, PACKAGE_JSON, NPM_LOCK, PNPM_LOCK, YARN_LOCK, PNPM_WORKSPACE, BUN_LOCK, BUN_LOCKB } from '../../references/scripts/shared/index.mjs';
import { assertNoDeclaration, deploy, installFixtures, newRoot, nextPatchVersion, recordSpawn, runFiles, write, writeInstalled } from './project-harness.test.mjs';

const readPins = () => lint.readPins();
const TS_FILES = runFiles(['src/one.ts']);
const JS_FILES = runFiles();
const INSTALLED = 'installed';
const versionOf = (pin, position) => {
  const [major, minor, patch] = pin.range.slice(1).split('.').map(Number);
  if (position === 'floor') return pin.range.slice(1);
  if (position === 'below floor' && patch > 0) return `${major}.${minor}.${patch - 1}`;
  if (position === 'below floor' && minor > 0) return `${major}.${minor - 1}.0`;
  if (position === 'below floor') return `${major - 1}.0.0`;
  if (position === 'below') return `${major - 1}.0.0`;
  if (position === 'above') return `${major + 1}.0.0`;
  return nextPatchVersion(pin.version);
};

describe("spec:kit-lint-adopt/S3 readVersions over temp projects: for each pin missing with no installed package.json, fits inside the pin's range and outside below or above it; declared read from dependencies or devDependencies, with its section, dependencies where a name stands under both (revision 2); a scope ts pin needed only when the run's files hold a TS file; an unreadable or non-JSON package.json and an unreadable installed package.json each stop naming the file", () => {
  it('reports all five missing pins in order, with their declarations and scopes', async (context) => {
    const { readVersions, VERSION_STATES } = await import('./versions.mjs');
    const root = newRoot(context);
    const pins = readPins();
    const [first, second] = pins;
    write(root, { path: PACKAGE_JSON, body: { dependencies: { [first.name]: first.range }, devDependencies: { [second.name]: second.version } } });
    const { calls, spawnSync } = recordSpawn();
    const declarations = { [first.name]: first.range, [second.name]: second.version };
    const sections = { [first.name]: 'dependencies', [second.name]: 'devDependencies' };
    const expected = pins.map((pin) => ({
      ...pin, needed: pin.scope === 'all', installed: null,
      declared: declarations[pin.name] ?? null, section: sections[pin.name] ?? null, state: 'missing',
    }));
    assert.deepEqual(readVersions({ root, runFiles: JS_FILES, deps: { spawnSync } }), { pins: expected });
    assert.deepEqual(VERSION_STATES, ['missing', 'fits', 'outside']);
    assert.deepEqual(calls, []);
  });

  for (const position of ['exact', 'floor', 'inside', 'below floor', 'below', 'above', 'not exact']) {
    it(`reads each installed pin: ${position}`, async (context) => {
      const { readVersions } = await import('./versions.mjs');
      const root = newRoot(context);
      write(root, { path: PACKAGE_JSON, body: {} });
      const expected = readPins().map((pin) => {
        const installed = { exact: pin.version, 'not exact': pin.range }[position] ?? versionOf(pin, position);
        writeInstalled(root, { name: pin.name, version: installed });
        return { ...pin, needed: true, declared: null, section: null, installed, state: ['exact', 'floor', 'inside'].includes(position) ? 'fits' : 'outside' };
      });
      assert.deepEqual(readVersions({ root, runFiles: TS_FILES }), { pins: expected });
    });
  }

  it('needs the ts pins for each TS extension, and only then', async (context) => {
    const { readVersions } = await import('./versions.mjs');
    const root = newRoot(context);
    write(root, { path: PACKAGE_JSON, body: {} });
    for (const extension of lint.EXTENSIONS) {
      const needed = readVersions({ root, runFiles: runFiles([`src/one${extension}`]) }).pins.map((pin) => pin.needed);
      assert.deepEqual(needed, readPins().map((pin) => pin.scope === 'all' || lint.EXTENSIONS.slice(-4).includes(extension)));
    }
  });

  it('does not mistake a package directory without its manifest for an installed version', async (context) => {
    const { readVersions } = await import('./versions.mjs');
    const root = newRoot(context);
    write(root, { path: PACKAGE_JSON, body: {} });
    for (const pin of readPins()) mkdirSync(join(root, NODE_MODULES, pin.name), { recursive: true });
    const expected = readPins().map((pin) => ({ ...pin, needed: true, declared: null, section: null, installed: null, state: 'missing' }));
    assert.deepEqual(readVersions({ root, runFiles: TS_FILES }), { pins: expected });
  });

  for (const [label, sections, declared, section] of [
    ['devDependencies', (name) => ({ devDependencies: { [name]: '^1.0.0' } }), '^1.0.0', 'devDependencies'],
    ['dependencies', (name) => ({ dependencies: { [name]: '^2.0.0' } }), '^2.0.0', 'dependencies'],
    ['both sections', (name) => ({ devDependencies: { [name]: '^1.0.0' }, dependencies: { [name]: '^2.0.0' } }), '^2.0.0', 'dependencies'],
    ['neither section', () => ({}), null, null],
  ]) {
    it(`reads the section of a name declared under ${label}`, async (context) => {
      const { readVersions } = await import('./versions.mjs');
      const root = newRoot(context);
      const [pin] = readPins();
      write(root, { path: PACKAGE_JSON, body: sections(pin.name) });
      const [answer] = readVersions({ root, runFiles: JS_FILES }).pins;
      assert.equal(answer.declared, declared);
      assert.equal(answer.section, section);
    });
  }

  for (const [label, body, cause] of [
    ['non-JSON', 'not json', /JSON/i], ['not object', [], /object/i],
  ]) {
    it(`stops on a ${label} project manifest`, async (context) => {
      const { readVersions } = await import('./versions.mjs');
      const root = newRoot(context);
      const file = write(root, { path: PACKAGE_JSON, body });
      const { stop } = readVersions({ root, runFiles: JS_FILES });
      assert.ok(stop.includes(file));
      assert.match(stop, cause);
    });
  }

  for (const target of ['project', INSTALLED]) {
    it(`stops on an unreadable ${target} manifest`, async (context) => {
      const { readVersions } = await import('./versions.mjs');
      const root = newRoot(context);
      const file = target === 'project' ? join(root, PACKAGE_JSON) : join(root, NODE_MODULES, readPins()[0].name, PACKAGE_JSON);
      if (target === INSTALLED) write(root, { path: PACKAGE_JSON, body: {} });
      mkdirSync(file, { recursive: true });
      const { stop } = readVersions({ root, runFiles: JS_FILES });
      assert.ok(stop.includes(file));
      assert.match(stop, /read|regular|EISDIR/i);
    });
  }

  for (const body of ['not json', {}, { version: 1 }]) {
    it(`stops on invalid installed manifest ${JSON.stringify(body)}`, async (context) => {
      const { readVersions } = await import('./versions.mjs');
      const root = newRoot(context);
      write(root, { path: PACKAGE_JSON, body: {} });
      const file = write(root, { path: join(NODE_MODULES, readPins()[0].name, PACKAGE_JSON), body });
      const { stop } = readVersions({ root, runFiles: JS_FILES });
      assert.ok(stop.includes(file));
      assert.match(stop, /JSON|version/i);
    });
  }
});

describe("spec:kit-lint-adopt/S4 readLayout over temp projects: npm, pnpm and yarn by the packageManager field and by the lockfile, a workspace root by pnpm-workspace.yaml and by a workspaces key, and Yarn 2 or later, a root .pnp.cjs, a bun lockfile and a packageManager field naming another manager each its stop; and the notice: a needed pin outside names the package, its installed version and the range the kit needs, and declares nothing", () => {
  for (const [pm, field, lock] of [['npm', 'npm@10.0.0', NPM_LOCK], ['pnpm', 'pnpm@9.0.0', PNPM_LOCK], ['yarn', 'yarn@1.22.0', YARN_LOCK]]) {
    it(`detects ${pm} by field before the lockfile`, async (context) => {
      const { readLayout } = await import('./versions.mjs');
      const root = newRoot(context);
      write(root, { path: PACKAGE_JSON, body: { packageManager: field } });
      write(root, { path: pm === 'pnpm' ? YARN_LOCK : PNPM_LOCK, body: '' });
      assert.deepEqual(readLayout({ root }), { pm, workspaceRoot: false, stop: null });
    });
    it(`detects ${pm} by lockfile`, async (context) => {
      const { readLayout } = await import('./versions.mjs');
      const root = newRoot(context);
      write(root, { path: PACKAGE_JSON, body: {} });
      write(root, { path: lock, body: '' });
      assert.deepEqual(readLayout({ root }), { pm, workspaceRoot: false, stop: null });
    });
  }

  it('defaults to npm with no lock or packageManager', async (context) => {
    const { readLayout } = await import('./versions.mjs');
    const root = newRoot(context);
    write(root, { path: PACKAGE_JSON, body: {} });
    assert.deepEqual(readLayout({ root }), { pm: 'npm', workspaceRoot: false, stop: null });
  });

  for (const workspace of [PNPM_WORKSPACE, 'workspaces']) {
    it(`recognizes workspace root from ${workspace}`, async (context) => {
      const { readLayout } = await import('./versions.mjs');
      const root = newRoot(context);
      write(root, { path: PACKAGE_JSON, body: workspace === 'workspaces' ? { workspaces: ['packages/*'] } : {} });
      if (workspace === PNPM_WORKSPACE) write(root, { path: workspace, body: 'packages: []' });
      assert.equal(readLayout({ root }).workspaceRoot, true);
    });
  }

  for (const [path, body, cause] of [
    [PACKAGE_JSON, { packageManager: 'yarn@2.0.0' }, /yarn/i],
    [PACKAGE_JSON, { packageManager: 'yarn@4.0.0' }, /yarn/i],
    ['.yarnrc.yml', '', /yarn/i], ['.pnp.cjs', '', /pnp|plug.n.play/i],
    [BUN_LOCK, '', /bun/i], [BUN_LOCKB, '', /bun/i],
    [PACKAGE_JSON, { packageManager: 'bun@1.3.0' }, /bun/i],
  ]) {
    it(`stops unsupported layout ${path} ${JSON.stringify(body)}`, async (context) => {
      const { readLayout } = await import('./versions.mjs');
      const root = newRoot(context);
      write(root, { path: PACKAGE_JSON, body: {} });
      write(root, { path, body });
      assert.match(readLayout({ root }).stop, cause);
    });
  }

  it('names the outside needed pin and leaves the gate undeclared', async (context) => {
    const { applyAdopt } = await import('./adopt.mjs');
    const root = deploy(newRoot(context));
    installFixtures(root);
    const pin = readPins().find(({ scope }) => scope === 'all');
    write(root, { path: JS_FILES.files[0], body: 'export const value = 1;' });
    const version = versionOf(pin, 'above');
    const file = writeInstalled(root, { name: pin.name, version });
    const { calls, spawnSync } = recordSpawn();
    const answer = applyAdopt({ root, deps: { spawnSync, readProjectRunFiles: () => JS_FILES } });
    assertNoDeclaration(answer);
    for (const value of [pin.name, pin.range, version]) assert.ok(answer.lines.join('\n').includes(value));
    assert.equal(existsSync(join(root, GATES)), false);
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).version, version);
    assert.deepEqual(calls, []);
  });
});
