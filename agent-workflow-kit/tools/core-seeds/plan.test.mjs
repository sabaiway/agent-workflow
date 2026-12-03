import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { spawnSync } from 'node:child_process';
import { lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { listModuleSources } from '../../../scripts/testing/module-sources.mjs';
import { BUNDLED_HOOK_PATH, HOOK_FILE_REL, HOOKS_DIR, PRE_TOOL_USE_EVENT } from '../gate-hook.mjs';
import { BRIDGE_REVIEW_MODE, BRIDGE_REVIEW_WRAPPERS, CLAUDE_DIR, SETTINGS_FILE, SETTINGS_LOCAL_FILE, UNSAFE_BYPASS_MODE, deriveKitToolsAllowlist } from '../velocity-profile.mjs';
import {
  ABSENT, CURRENT, DIFFERING, EMPTY, FOREIGN_ENTRY, INVALID_SHAPE, LF, MALFORMED_TEXT, SUCCESS, TEXT_ENCODING,
  assertApplied, assertStop, bundleContent, entryPath, firstCore, secondCore, formatFixture, interleaveForeign, localEntries,
  makeProject, makeSettings, makeTemporaryDirectory, moveToLink, projectEntries, readSettings, rejectReads, settingsPaths, snapshotTree,
  wiringStates, writeFixture,
} from './harness.test.mjs';

const moduleDirectory = import.meta.dirname;
const IMPORT_COMPLETED = 'import completed';
const evaluationFlags = ['--input-type=module', '--eval'];
const processReader = /\b(?:process|console)\.|['"]node:process['"]/u;
const directEntry = /^#!|\bisDirectRun\s*\(/mu;
const staticSpecifier = /^\s*(?:import|export\s*(?=[{*]))\s+(?:[^'";]*?\bfrom\s*)?['"](\.{1,2}\/[^'"]+)['"]/gmu;
const doorExports = ['planCoreSeeds'];
const moduleExports = [['./plan.mjs', 'planCoreSeeds'], ['./apply.mjs', 'applyCoreSeeds'], ['./run.mjs', 'runCoreSeeds']];
const moduleFiles = ['./index.mjs', './cli.mjs', ...moduleExports.map(([specifier]) => specifier)];

const isInsideModule = (path) => path.startsWith(moduleDirectory + sep);
const readImports = (path) => [...readFileSync(path, TEXT_ENCODING).matchAll(staticSpecifier)]
  .map((match) => resolve(dirname(path), match[1]));

const collectReachable = (paths, known = new Set()) => paths.reduce(
  (reached, path) => reached.has(path) ? reached : collectReachable(readImports(path), new Set([...reached, path])), known);

describe('spec:core-seeds/S1 the door, side-effect-free imports and dependency direction', () => {
  it('the door exports exactly its one name', async () => {
    assert.deepEqual(Object.keys(await import('./index.mjs')), doorExports);
  });
  for (const [specifier, name] of moduleExports) {
    it(`${specifier} exports ${name}`, async () => {
      assert.equal(typeof (await import(specifier))[name], 'function');
    });
  }
  it('importing every file of the module has no effect', (testContext) => {
    const directory = makeTemporaryDirectory(testContext);
    const imports = moduleFiles.map((specifier) => `await import(${JSON.stringify(new URL(specifier, import.meta.url).href)});`).join(LF);
    const child = spawnSync(process.execPath, [...evaluationFlags, `${imports} console.log(${JSON.stringify(IMPORT_COMPLETED)})`], {
      cwd: directory, env: { HOME: directory, TMPDIR: directory, XDG_CONFIG_HOME: directory }, encoding: TEXT_ENCODING,
    });
    assert.ifError(child.error);
    assert.equal(child.status, SUCCESS, child.stderr);
    assert.equal(child.stdout, IMPORT_COMPLETED + LF);
    assert.equal(child.stderr, EMPTY);
    assert.deepEqual(readdirSync(directory, { recursive: true }), []);
  });
  it('has one entry and no static import returning through an external dependency', async () => {
    await import('./index.mjs');
    const sources = listModuleSources(moduleDirectory);
    assert.ok(sources.includes(entryPath));
    const externalImports = sources.flatMap(readImports).filter((path) => !isInsideModule(path));
    assert.deepEqual([...collectReachable(externalImports)].filter(isInsideModule), []);
    for (const path of sources.filter((source) => source !== entryPath)) {
      const source = readFileSync(path, TEXT_ENCODING);
      assert.doesNotMatch(source, processReader, path);
      assert.doesNotMatch(source, directEntry, path);
    }
  });
});

const DIRECTORY = 'directory';
const UNREADABLE_HOOK = 'unreadable hook';
const UNREADABLE_BUNDLE = 'unreadable bundle';
const hookStates = [CURRENT, DIFFERING, ABSENT];
const presenceStates = [false, true];
const table = presenceStates.flatMap((projectPresent) => presenceStates.flatMap((localPresent) =>
  wiringStates.flatMap((wiring) => hookStates.map((hook) => ({ projectPresent, localPresent, ...wiring, hook })))));

const makeTableProject = (testContext, cell) => makeProject(testContext, {
  project: makeSettings({ allow: cell.projectPresent ? interleaveForeign(projectEntries) : [FOREIGN_ENTRY], wired: cell.projectWired }),
  local: makeSettings({ allow: cell.localPresent ? interleaveForeign(localEntries) : [FOREIGN_ENTRY], wired: cell.localWired }),
  hook: cell.hook,
});

const countHookReads = (hookPath) => {
  const calls = [];
  return { calls, dependencies: {
    readFile: (path, options) => {
      if (path === hookPath) calls.push(path);
      return readFileSync(path, options);
    },
    lstat: (path) => {
      if (path === hookPath) calls.push(path);
      return lstatSync(path);
    },
  } };
};

const assertTableAnswer = (answer, { cell, hookPath }) => {
  const hookWired = cell.projectWired || cell.localWired;
  const hookCurrent = hookWired && cell.hook === CURRENT;
  const hookChange = cell.projectPresent && hookWired && !hookCurrent ? { path: hookPath, content: bundleContent } : undefined;
  assert.equal(answer.stampCurrent, true);
  assert.deepEqual(answer.projectEntries, cell.projectPresent ? projectEntries : []);
  assert.deepEqual(answer.localEntries, cell.localPresent ? localEntries : []);
  assert.equal(answer.hookWired, hookWired);
  assert.equal(answer.hookCurrent, hookCurrent);
  assert.deepEqual(answer.hookChange, hookChange);
};

describe('spec:core-seeds/S2 the complete P L W C table is read-only', () => {
  for (const cell of table) {
    it(`P=${cell.projectPresent} L=${cell.localPresent} ${cell.name} ${cell.hook}`, async (testContext) => {
      const { planCoreSeeds } = await import('./plan.mjs');
      const { root, hookPath } = makeTableProject(testContext, cell);
      const before = snapshotTree(root);
      const { calls, dependencies } = countHookReads(hookPath);
      assertTableAnswer(planCoreSeeds({ root }, dependencies), { cell, hookPath });
      if (!cell.projectWired && !cell.localWired) assert.deepEqual(calls, []);
      assert.deepEqual(snapshotTree(root), before);
    });
  }
  for (const [name, project, local] of [
    ['both absent', ABSENT, ABSENT],
    ['project absent', ABSENT, makeSettings({ allow: localEntries, wired: true })],
    ['local absent', makeSettings({ allow: projectEntries, wired: true }), ABSENT],
  ]) {
    it(name, async (testContext) => {
      const { planCoreSeeds } = await import('./plan.mjs');
      const { root, hookPath } = makeProject(testContext, { project, local, hook: CURRENT });
      const before = snapshotTree(root);
      const cell = {
        projectPresent: project !== ABSENT, localPresent: local !== ABSENT, hook: CURRENT,
        projectWired: project !== ABSENT, localWired: local !== ABSENT,
      };
      assertTableAnswer(planCoreSeeds({ root }), { cell, hookPath });
      assert.deepEqual(snapshotTree(root), before);
    });
  }
  for (const kind of [DIRECTORY, UNREADABLE_HOOK, UNREADABLE_BUNDLE]) {
    it(`no P: ${kind} is not current and does not stop`, async (testContext) => {
      const { planCoreSeeds } = await import('./plan.mjs');
      const { root, hookPath } = makeProject(testContext, { project: makeSettings({ wired: true }), hook: CURRENT });
      if (kind === DIRECTORY) {
        rmSync(hookPath);
        mkdirSync(hookPath);
      }
      const unreadablePath = kind === UNREADABLE_HOOK ? hookPath : BUNDLED_HOOK_PATH;
      const dependencies = kind === DIRECTORY ? {} : { readFile: rejectReads(unreadablePath) };
      const before = snapshotTree(root);
      assertTableAnswer(planCoreSeeds({ root }, dependencies), {
        cell: { projectPresent: false, localPresent: false, projectWired: true, localWired: false, hook: DIFFERING }, hookPath,
      });
      assert.deepEqual(snapshotTree(root), before);
    });
  }
});

it('spec:core-seeds/S3 only byte-equal allow entries are removed', async (testContext) => {
  const { planCoreSeeds } = await import('./plan.mjs');
  const { applyCoreSeeds } = await import('./apply.mjs');
  const { root, projectPath, localPath } = makeProject(testContext);
  const [kitEntry] = deriveKitToolsAllowlist({ projectDir: root });
  const [wrapper] = BRIDGE_REVIEW_WRAPPERS;
  const bridgeEntry = `Bash(${wrapper} ${BRIDGE_REVIEW_MODE})`;
  const foreignEntries = [firstCore + ' ', firstCore.replace('Bash', 'bash'), kitEntry, bridgeEntry];
  const expected = { permissions: { allow: foreignEntries, ask: [firstCore], deny: [secondCore] } };
  const worktrees = { sandbox: { filesystem: { allowWrite: [join(root, 'worktrees')] } } };
  writeFixture(projectPath, formatFixture({ ...expected, permissions: { ...expected.permissions, allow: [firstCore, ...foreignEntries, secondCore] } }));
  writeFixture(localPath, formatFixture(worktrees));
  const localBefore = readFileSync(localPath);
  const answer = planCoreSeeds({ root });
  assert.deepEqual(answer.projectEntries, [firstCore, secondCore]);
  assert.deepEqual(answer.localEntries, []);
  assertApplied(applyCoreSeeds({ root }));
  assert.deepEqual(readSettings(projectPath), expected);
  assert.deepEqual(readFileSync(localPath), localBefore);
});

const malformedCases = [
  ['unreadable bytes', undefined], ['malformed JSON', MALFORMED_TEXT], ['root', formatFixture([])],
  ['permissions', formatFixture({ permissions: INVALID_SHAPE })],
  ...['allow', 'ask', 'deny'].map((key) => [key, formatFixture({ permissions: { [key]: INVALID_SHAPE } })]),
  ['sandbox', formatFixture({ sandbox: INVALID_SHAPE })],
  ['excludedCommands', formatFixture({ sandbox: { excludedCommands: INVALID_SHAPE } })],
];
const assertBothStop = ({ planCoreSeeds, applyCoreSeeds, root, dependencies, subjects }) => {
  const before = snapshotTree(root);
  assertStop(() => planCoreSeeds({ root }, dependencies), { subjects });
  assert.deepEqual(snapshotTree(root), before);
  assertStop(() => applyCoreSeeds({ root }, dependencies), { subjects, applying: true });
  assert.deepEqual(snapshotTree(root), before);
};
const replaceWithDirectory = (path) => {
  rmSync(path, { recursive: true });
  mkdirSync(path);
};
const unsafeModes = [UNSAFE_BYPASS_MODE, 'unknown-mode'];
const oldStamp = '0.0.0';
const claudeFolderName = /\.claude(?![/\w])/u;
const upgradeRoute = /upgrade/iu;
const malformedHooks = [
  { hooks: INVALID_SHAPE }, { hooks: { [PRE_TOOL_USE_EVENT]: INVALID_SHAPE } },
  { hooks: { [PRE_TOOL_USE_EVENT]: [INVALID_SHAPE] } },
  { hooks: { [PRE_TOOL_USE_EVENT]: [{ hooks: [INVALID_SHAPE] }] } },
];
const DIRECTORY_SETTINGS = 'directory project settings';
const pathStops = [
  ['linked project settings', SETTINGS_FILE, (fixture) => moveToLink(fixture.projectPath, fixture.root)],
  [DIRECTORY_SETTINGS, SETTINGS_FILE, (fixture) => replaceWithDirectory(fixture.projectPath)],
  ['readable non-regular project settings', SETTINGS_FILE, (fixture) => ({
    lstat: (path) => lstatSync(path === fixture.projectPath ? join(fixture.root, CLAUDE_DIR) : path),
  })],
  ['linked Claude folder', claudeFolderName, (fixture) => moveToLink(join(fixture.root, CLAUDE_DIR), fixture.root)],
  ['non-directory Claude folder', claudeFolderName, (fixture) => ({
    lstat: (path) => lstatSync(path === join(fixture.root, CLAUDE_DIR) ? fixture.projectPath : path),
  })],
  ['missing no-follow', SETTINGS_FILE, () => ({ noFollow: undefined })],
  ['linked hooks folder', HOOKS_DIR, (fixture) => moveToLink(fixture.hooksPath, fixture.root)],
  ['non-directory hooks folder', HOOKS_DIR, (fixture) => {
    rmSync(fixture.hooksPath, { recursive: true });
    writeFileSync(fixture.hooksPath, INVALID_SHAPE);
  }],
  ['linked hook', HOOK_FILE_REL, (fixture) => moveToLink(fixture.hookPath, fixture.root)],
  ['directory hook', HOOK_FILE_REL, (fixture) => replaceWithDirectory(fixture.hookPath)],
  ['unreadable hook', HOOK_FILE_REL, (fixture) => ({ readFile: rejectReads(fixture.hookPath) })],
  ['unreadable bundle', BUNDLED_HOOK_PATH, () => ({ readFile: rejectReads(BUNDLED_HOOK_PATH) })],
  ...malformedHooks.map((hooks, index) => [`malformed project hooks ${index}`, SETTINGS_FILE, (fixture) => {
    writeFixture(fixture.projectPath, formatFixture({ ...readSettings(fixture.projectPath), ...hooks }));
  }]),
];

const assertNoProjectChange = ({ planCoreSeeds, applyCoreSeeds, root, dependencies }) => {
  const before = snapshotTree(root);
  assert.deepEqual(planCoreSeeds({ root }, dependencies).projectEntries, []);
  const answer = applyCoreSeeds({ root }, dependencies);
  assertApplied(answer);
  assert.match(answer.lines.join(LF), /nothing to remove/iu);
  assert.deepEqual(snapshotTree(root), before);
};

describe('spec:core-seeds/S7 typed stops before mutation and stamp-only apply refusal', () => {
  const malformedSettings = settingsPaths.flatMap((path) => malformedCases.flatMap((cell) =>
    (path === SETTINGS_LOCAL_FILE ? presenceStates : [false]).map((projectPresent) => ({ path, cell, projectPresent }))));
  for (const { path, cell: [name, bytes], projectPresent } of malformedSettings) {
    it(`${path}: ${name} P=${projectPresent}`, async (testContext) => {
      const { planCoreSeeds } = await import('./plan.mjs');
      const { applyCoreSeeds } = await import('./apply.mjs');
      const { root } = makeProject(testContext, { project: makeSettings({ allow: projectPresent ? projectEntries : [] }) });
      const absolute = join(root, path);
      if (bytes !== undefined) writeFixture(absolute, bytes);
      const dependencies = bytes === undefined ? { readFile: rejectReads(absolute) } : {};
      assertBothStop({ planCoreSeeds, applyCoreSeeds, root, dependencies, subjects: [path] });
    });
  }
  for (const [path, mode] of settingsPaths.flatMap((path) => unsafeModes.map((mode) => [path, mode]))) {
    it(`${path}: unsafe mode ${mode}`, async (testContext) => {
      const { planCoreSeeds } = await import('./plan.mjs');
      const { applyCoreSeeds } = await import('./apply.mjs');
      const { root } = makeProject(testContext);
      const absolute = join(root, path);
      const settings = readSettings(absolute);
      writeFixture(absolute, formatFixture({ ...settings, permissions: { ...settings.permissions, defaultMode: mode } }));
      assertBothStop({ planCoreSeeds, applyCoreSeeds, root, subjects: [path] });
    });
    it(`no P: ${path}: unsafe mode ${mode} is no stop`, async (testContext) => {
      const { planCoreSeeds } = await import('./plan.mjs');
      const { applyCoreSeeds } = await import('./apply.mjs');
      const { root } = makeProject(testContext, { project: makeSettings({ wired: true }), hook: DIFFERING });
      const absolute = join(root, path);
      const settings = readSettings(absolute);
      writeFixture(absolute, formatFixture({ ...settings, permissions: { ...settings.permissions, defaultMode: mode } }));
      assertNoProjectChange({ planCoreSeeds, applyCoreSeeds, root });
    });
  }
  for (const [name, path, prepare] of pathStops) {
    it(name, async (testContext) => {
      const { planCoreSeeds } = await import('./plan.mjs');
      const { applyCoreSeeds } = await import('./apply.mjs');
      const fixture = makeProject(testContext, { local: makeSettings({ wired: true }), hook: DIFFERING });
      const dependencies = prepare(fixture) ?? {};
      assertBothStop({ planCoreSeeds, applyCoreSeeds, root: fixture.root, dependencies, subjects: [path] });
    });
  }
  for (const [name, , prepare] of pathStops.filter(([name]) => name !== DIRECTORY_SETTINGS)) {
    it(`no P: ${name} is no stop`, async (testContext) => {
      const { planCoreSeeds } = await import('./plan.mjs');
      const { applyCoreSeeds } = await import('./apply.mjs');
      const fixture = makeProject(testContext, { project: makeSettings(), local: makeSettings({ wired: true }), hook: DIFFERING });
      const dependencies = prepare(fixture) ?? {};
      assertNoProjectChange({ planCoreSeeds, applyCoreSeeds, root: fixture.root, dependencies });
    });
  }
  for (const stamp of [ABSENT, oldStamp]) {
    it(`stamp ${stamp} is a stop only on apply`, async (testContext) => {
      const { planCoreSeeds } = await import('./plan.mjs');
      const { applyCoreSeeds } = await import('./apply.mjs');
      const { root } = makeProject(testContext, { stamp });
      const before = snapshotTree(root);
      const plan = planCoreSeeds({ root });
      assert.equal(plan.stampCurrent, false);
      assert.deepEqual(plan.projectEntries, projectEntries);
      assertStop(() => applyCoreSeeds({ root }), { subjects: [upgradeRoute], applying: true });
      assert.deepEqual(snapshotTree(root), before);
    });
    it(`no P: stamp ${stamp} is no stop`, async (testContext) => {
      const { planCoreSeeds } = await import('./plan.mjs');
      const { applyCoreSeeds } = await import('./apply.mjs');
      const { root } = makeProject(testContext, { stamp, project: makeSettings() });
      assertNoProjectChange({ planCoreSeeds, applyCoreSeeds, root });
    });
  }
  for (const [wired, hook, stops] of [[false, DIFFERING, false], [true, CURRENT, false], [true, DIFFERING, true]]) {
    it(`linked local file: wired=${wired} ${hook}`, async (testContext) => {
      const { planCoreSeeds } = await import('./plan.mjs');
      const { applyCoreSeeds } = await import('./apply.mjs');
      const { root, localPath } = makeProject(testContext, { local: makeSettings({ allow: localEntries, wired }), hook });
      moveToLink(localPath, root);
      const localBefore = readFileSync(localPath);
      assert.deepEqual(planCoreSeeds({ root }).localEntries, localEntries);
      const apply = () => applyCoreSeeds({ root });
      if (stops) assertStop(apply, { subjects: [SETTINGS_LOCAL_FILE, ...localEntries], applying: true });
      else assertApplied(apply());
      assert.deepEqual(readFileSync(localPath), localBefore);
      assert.ok(lstatSync(localPath).isSymbolicLink());
    });
  }
  it('a linked malformed local file is still refused', async (testContext) => {
    const { planCoreSeeds } = await import('./plan.mjs');
    const { applyCoreSeeds } = await import('./apply.mjs');
    const { root, localPath } = makeProject(testContext);
    writeFixture(localPath, MALFORMED_TEXT);
    moveToLink(localPath, root);
    assertBothStop({ planCoreSeeds, applyCoreSeeds, root, subjects: [SETTINGS_LOCAL_FILE] });
  });
});
