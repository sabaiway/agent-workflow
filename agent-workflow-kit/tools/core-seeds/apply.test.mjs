import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chmodSync, constants, existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { HOOK_FILE_REL, HOOKS_DIR, PRE_TOOL_USE_EVENT, writeGateHook } from '../gate-hook.mjs';
import { SETTINGS_FILE, SETTINGS_LOCAL_FILE, UNSAFE_BYPASS_MODE } from '../velocity-profile.mjs';
import {
  ABSENT, CRLF, CURRENT, DIFFERING, FOREIGN_ENTRY, LF, LINK_TARGET, MALFORMED_TEXT, NON_DEFAULT_MODE, PERMISSION_CODE,
  WRITE_CODE, assertApplied, assertRemoved, assertStop, assertSubjects, bundleContent, firstCore,
  formatFixture, localEntries, makeError, makeProject, makeSettings, makeWiredProject, moveToLink, projectEntries, readOptionalBytes, readSettings,
  settingsPaths, snapshotOutsideWrites, snapshotTree, wiringStates, writeFixture,
} from './harness.test.mjs';

const anotherForeignEntry = 'Read(package.json)';
const settingsFlag = constants.O_WRONLY | constants.O_NOFOLLOW | constants.O_TRUNC;
const EXCLUSIVE_FLAG = 'wx';
const randomSuffix = 'fixture';
const tempSuffix = `.${randomSuffix}.tmp`;
const temporaryLabel = `${basename(HOOK_FILE_REL)}.*.tmp`;
const isSettingsPath = (fixture, path) => [fixture.projectPath, fixture.localPath].includes(path);
const isHookWrite = (fixture, path) => path === fixture.hookPath || path.startsWith(fixture.hookPath + '.');
const assertSettingsWrite = (options) => assert.equal(options.flag, settingsFlag);
const assertHookUnchanged = (fixture, before) => assert.deepEqual(readOptionalBytes(fixture.hookPath), before);
const removeCoreFromFixture = (settings, allow = []) => ({ ...settings, permissions: { ...settings.permissions, allow } });

const createForeignSettings = (allow) => ({
  custom: { first: true, second: false },
  permissions: { ask: [firstCore], allow, deny: [FOREIGN_ENTRY], defaultMode: 'default' },
  sandbox: { excludedCommands: ['fixture-command'], filesystem: { allowWrite: ['fixture-folder'] } },
  hooks: { [PRE_TOOL_USE_EVENT]: [{ matcher: 'Read', hooks: [] }] },
  trailing: 'kept',
});
const foreignEntries = [anotherForeignEntry, FOREIGN_ENTRY, anotherForeignEntry];
const allowCases = [
  { name: 'foreign order and repeats', before: [projectEntries[0], ...foreignEntries, ...projectEntries.slice(1)], after: foreignEntries },
  { name: 'empty allow', before: projectEntries, after: [] },
];

describe('spec:core-seeds/S4 in-place removal preserves all other settings', () => {
  for (const [ending, cell] of [LF, CRLF].flatMap((ending) => allowCases.map((cell) => [ending, cell]))) {
    it(`${JSON.stringify(ending)} ${cell.name}`, async (testContext) => {
      const { applyCoreSeeds } = await import('./apply.mjs');
      const project = createForeignSettings(cell.before);
      const fixture = makeProject(testContext, { project, ending });
      writeFixture(fixture.projectPath, formatFixture(project, ending) + ending);
      chmodSync(fixture.projectPath, NON_DEFAULT_MODE);
      const beforeStat = lstatSync(fixture.projectPath);
      const protectedBefore = snapshotOutsideWrites(fixture);
      const localBefore = readFileSync(fixture.localPath);
      const writes = [];
      const laterReads = [];
      const dependencies = {
        writeFile: (path, ...argumentsList) => {
          writes.push(path);
          assert.equal(path, fixture.projectPath);
          assertSettingsWrite(argumentsList[1]);
          return writeFileSync(path, ...argumentsList);
        },
        readFile: (path, options) => {
          if (writes.length && isSettingsPath(fixture, path)) laterReads.push(path);
          return readFileSync(path, options);
        },
      };
      assertApplied(applyCoreSeeds({ root: fixture.root }, dependencies));
      const expected = formatFixture(removeCoreFromFixture(project, cell.after), ending);
      assert.deepEqual(readFileSync(fixture.projectPath), Buffer.from(expected));
      const afterStat = lstatSync(fixture.projectPath);
      assert.equal(afterStat.ino, beforeStat.ino);
      assert.equal(afterStat.mode, beforeStat.mode);
      assert.deepEqual(readFileSync(fixture.localPath), localBefore);
      assert.equal(existsSync(fixture.hookPath), false);
      assert.equal(existsSync(fixture.hooksPath), false);
      assert.deepEqual(writes, [fixture.projectPath]);
      assert.deepEqual(laterReads, []);
      assert.deepEqual(snapshotOutsideWrites(fixture), protectedBefore);
    });
  }
});

const hookCases = [
  { name: 'old file', hook: DIFFERING, hooksFolder: true },
  { name: 'absent file', hook: ABSENT, hooksFolder: true },
  { name: 'absent file and folder', hook: ABSENT, hooksFolder: false },
  { name: 'current file', hook: CURRENT, hooksFolder: true },
];
const wireCases = wiringStates.filter((wiring) => wiring.projectWired || wiring.localWired);
const observePublishing = (fixture, writes) => ({
  rand: () => randomSuffix,
  writeFile: (path, ...argumentsList) => {
    writes.push(path);
    if (path === fixture.projectPath) {
      assertSettingsWrite(argumentsList[1]);
    } else {
      assert.equal(path, fixture.hookPath + tempSuffix);
      assert.equal(argumentsList[1].flag, EXCLUSIVE_FLAG);
      assertRemoved(fixture.projectPath);
    }
    return writeFileSync(path, ...argumentsList);
  },
  rename: (source, destination) => {
    assert.equal(source, fixture.hookPath + tempSuffix);
    assert.equal(destination, fixture.hookPath);
    assertRemoved(fixture.projectPath);
    writes.push(destination);
    return renameSync(source, destination);
  },
});
const rejectMutation = () => assert.fail('unexpected write on a completed run');
const noWrites = { writeFile: rejectMutation, rename: rejectMutation, mkdir: rejectMutation, rm: rejectMutation };

describe('spec:core-seeds/S5 removal precedes atomic hook publication and reruns do nothing', () => {
  for (const [wiring, cell] of wireCases.flatMap((wiring) => hookCases.map((cell) => [wiring, cell]))) {
    it(`${wiring.name}: ${cell.name}`, async (testContext) => {
      const { applyCoreSeeds } = await import('./apply.mjs');
      const project = makeSettings({ allow: projectEntries, wired: wiring.projectWired });
      const local = makeSettings({ wired: wiring.localWired });
      const fixture = makeProject(testContext, { project, local, hook: cell.hook, hooksFolder: cell.hooksFolder });
      const localBefore = readFileSync(fixture.localPath);
      const hookBefore = readOptionalBytes(fixture.hookPath);
      const protectedBefore = snapshotOutsideWrites(fixture);
      const writes = [];
      assertApplied(applyCoreSeeds({ root: fixture.root }, observePublishing(fixture, writes)));
      assert.deepEqual(readFileSync(fixture.projectPath), Buffer.from(formatFixture(removeCoreFromFixture(project))));
      assert.deepEqual(readFileSync(fixture.localPath), localBefore);
      assert.deepEqual(readFileSync(fixture.hookPath), Buffer.from(bundleContent));
      const expectedWrites = cell.hook === CURRENT ? [fixture.projectPath] :
        [fixture.projectPath, fixture.hookPath + tempSuffix, fixture.hookPath];
      assert.deepEqual(writes, expectedWrites);
      assert.deepEqual(snapshotOutsideWrites(fixture), protectedBefore);
      if (cell.hook === CURRENT) assertHookUnchanged(fixture, hookBefore);
      const before = snapshotTree(fixture.root);
      const answer = applyCoreSeeds({ root: fixture.root }, noWrites);
      assertApplied(answer);
      assert.match(answer.lines.join(LF), /nothing to remove/iu);
      assert.deepEqual(snapshotTree(fixture.root), before);
    });
  }
});

const localCoreCases = [
  { name: 'wired old hook', wired: true, hook: DIFFERING, stops: true },
  { name: 'unwired old hook', wired: false, hook: DIFFERING, stops: false },
  { name: 'wired current hook', wired: true, hook: CURRENT, stops: false },
];
describe('spec:core-seeds/S6 local seeds block only a planned hook change', () => {
  for (const cell of localCoreCases) {
    it(cell.name, async (testContext) => {
      const { applyCoreSeeds } = await import('./apply.mjs');
      const fixture = makeProject(testContext, {
        project: makeSettings({ allow: projectEntries, wired: cell.wired }),
        local: makeSettings({ allow: localEntries }), hook: cell.hook,
      });
      const before = snapshotTree(fixture.root);
      const localBefore = readFileSync(fixture.localPath);
      const hookBefore = readOptionalBytes(fixture.hookPath);
      const protectedBefore = snapshotOutsideWrites(fixture);
      const subjects = [SETTINGS_LOCAL_FILE, ...localEntries];
      if (cell.stops) {
        assertStop(() => applyCoreSeeds({ root: fixture.root }), { subjects, applying: true });
        assert.deepEqual(snapshotTree(fixture.root), before);
        return;
      }
      assertApplied(applyCoreSeeds({ root: fixture.root }));
      assertRemoved(fixture.projectPath);
      assert.deepEqual(readFileSync(fixture.localPath), localBefore);
      assertHookUnchanged(fixture, hookBefore);
      assert.deepEqual(snapshotOutsideWrites(fixture), protectedBefore);
    });
  }
});

const unfinishedWording = /may be unfinished/iu;
const unfinishedSubjects = [SETTINGS_FILE, unfinishedWording, /unfinished[^\n]*loses[^\n]*ask[^\n]*deny[^\n]*hook/iu, /until[^\n]*restor/iu];
const HALF = 2;
const writeHalf = ({ path, bytes, options }) => writeFileSync(path, Buffer.from(bytes).subarray(0, Math.floor(Buffer.byteLength(bytes) / HALF)), options);
const breakSettings = (fixture, partial) => {
  const attempted = [];
  const laterHookCalls = [];
  const recordHook = (path) => {
    if (attempted.length && isHookWrite(fixture, path)) laterHookCalls.push(path);
  };
  return { attempted, laterHookCalls, dependencies: {
    readFile: (path, options) => {
      recordHook(path);
      return readFileSync(path, options);
    },
    lstat: (path) => {
      recordHook(path);
      return lstatSync(path);
    },
    writeFile: (path, ...argumentsList) => {
      recordHook(path);
      assert.equal(path, fixture.projectPath);
      attempted.push(path);
      const [bytes, options] = argumentsList;
      if (partial) writeHalf({ path, bytes, options });
      throw makeError(WRITE_CODE);
    },
  } };
};

describe('spec:core-seeds/S8 a broken settings write stops before touching the hook', () => {
  for (const partial of [true, false]) {
    it(partial ? 'mid-write failure' : 'failure before the first byte', async (testContext) => {
      const { applyCoreSeeds } = await import('./apply.mjs');
      const fixture = makeWiredProject(testContext);
      const hookBefore = readOptionalBytes(fixture.hookPath);
      const projectBefore = readFileSync(fixture.projectPath);
      const localBefore = readFileSync(fixture.localPath);
      const { attempted, laterHookCalls, dependencies } = breakSettings(fixture, partial);
      assertStop(() => applyCoreSeeds({ root: fixture.root }, dependencies), { subjects: unfinishedSubjects, applying: true });
      assert.deepEqual(attempted, [fixture.projectPath]);
      assert.deepEqual(laterHookCalls, []);
      assertHookUnchanged(fixture, hookBefore);
      assert.deepEqual(readFileSync(fixture.localPath), localBefore);
      const projectAfter = readFileSync(fixture.projectPath);
      if (partial) assert.notDeepEqual(projectAfter, projectBefore);
      else assert.deepEqual(projectAfter, projectBefore);
    });
  }
  it('a late settings link is refused and its target remains intact', async (testContext) => {
    const { applyCoreSeeds } = await import('./apply.mjs');
    const fixture = makeWiredProject(testContext);
    const target = join(fixture.root, LINK_TARGET);
    const targetBytes = Buffer.from(formatFixture(makeSettings({ allow: localEntries })));
    writeFixture(target, targetBytes);
    const hookBefore = readOptionalBytes(fixture.hookPath);
    const dependencies = { writeFile: (path, ...argumentsList) => {
      assert.equal(path, fixture.projectPath);
      assertSettingsWrite(argumentsList[1]);
      rmSync(path);
      symlinkSync(target, path);
      return writeFileSync(path, ...argumentsList);
    } };
    assertStop(() => applyCoreSeeds({ root: fixture.root }, dependencies),
      { subjects: [SETTINGS_FILE], applying: true, forbidden: [unfinishedWording] });
    assert.deepEqual(readFileSync(target), targetBytes);
    assert.ok(lstatSync(fixture.projectPath).isSymbolicLink());
    assertHookUnchanged(fixture, hookBefore);
  });
});

const changeAfterSettingsWrite = (fixture, change) => {
  const writes = [];
  return { writes, dependencies: { writeFile: (path, ...argumentsList) => {
    writes.push(path);
    writeFileSync(path, ...argumentsList);
    if (path === fixture.projectPath) change();
  } } };
};
const amendPermissions = (path, change) => {
  const settings = readSettings(path);
  writeFixture(path, formatFixture({ ...settings, permissions: { ...settings.permissions, ...change } }));
};
const CORE_ENTRY = 'core entry';
const MALFORMED = 'malformed';
const UNSAFE_MODE = 'unsafe mode';
const UNREADABLE = 'unreadable';
const settingsAmendments = {
  [CORE_ENTRY]: (path) => amendPermissions(path, { allow: [firstCore] }),
  [MALFORMED]: (path) => writeFixture(path, MALFORMED_TEXT),
  [UNSAFE_MODE]: (path) => amendPermissions(path, { defaultMode: UNSAFE_BYPASS_MODE }),
  [UNREADABLE]: () => undefined,
};
const lateLinks = [['hook', HOOK_FILE_REL, 'hookPath'], ['hooks folder', HOOKS_DIR, 'hooksPath']];

describe('spec:core-seeds/S9 the second read refuses changed settings before the hook', () => {
  for (const [path, kind] of settingsPaths.flatMap((path) => Object.keys(settingsAmendments).map((kind) => [path, kind]))) {
    it(`${path}: ${kind}`, async (testContext) => {
      const { applyCoreSeeds } = await import('./apply.mjs');
      const fixture = makeWiredProject(testContext);
      const hookBefore = readOptionalBytes(fixture.hookPath);
      const absolute = join(fixture.root, path);
      const { writes, dependencies } = changeAfterSettingsWrite(fixture, () => settingsAmendments[kind](absolute));
      const readFile = (file, options) => {
        if (writes.length && kind === UNREADABLE && file === absolute) throw makeError(PERMISSION_CODE);
        return readFileSync(file, options);
      };
      assertStop(() => applyCoreSeeds({ root: fixture.root }, { ...dependencies, readFile }), { subjects: [path], applying: true });
      assert.deepEqual(writes, [fixture.projectPath]);
      assertHookUnchanged(fixture, hookBefore);
    });
  }
  for (const [name, path, key] of lateLinks) {
    it(`a ${name} swapped for a link`, async (testContext) => {
      const { applyCoreSeeds } = await import('./apply.mjs');
      const fixture = makeWiredProject(testContext);
      const hookBefore = readOptionalBytes(fixture.hookPath);
      const { writes, dependencies } = changeAfterSettingsWrite(fixture, () => moveToLink(fixture[key], fixture.root));
      assertStop(() => applyCoreSeeds({ root: fixture.root }, dependencies), { subjects: [path], applying: true });
      assert.deepEqual(writes, [fixture.projectPath]);
      assertHookUnchanged(fixture, hookBefore);
    });
  }
});

const TEMPORARY_WRITE = 'temp write';
const RENAME = 'rename';
const FOLDER = 'mkdir';
const failureKinds = [
  [DIFFERING, TEMPORARY_WRITE], [DIFFERING, RENAME], [ABSENT, TEMPORARY_WRITE], [ABSENT, RENAME], [ABSENT, FOLDER],
];
const failHookPublication = (fixture, kind) => ({
  rand: () => randomSuffix,
  writeFile: (path, ...argumentsList) => {
    if (kind === TEMPORARY_WRITE && path === fixture.hookPath + tempSuffix) {
      const [bytes, options] = argumentsList;
      writeHalf({ path, bytes, options });
      throw makeError(WRITE_CODE);
    }
    return writeFileSync(path, ...argumentsList);
  },
  rename: (source, destination) => {
    if (kind === RENAME && destination === fixture.hookPath) throw makeError(WRITE_CODE);
    return renameSync(source, destination);
  },
  mkdir: (path, options) => {
    if (kind === FOLDER && path === fixture.hooksPath) throw makeError(WRITE_CODE);
    return mkdirSync(path, options);
  },
});
const goneWording = /entries[^\n]*(?:gone|removed)/iu;
const notWrittenWording = /not written|no longer wired|unwired/iu;
const oldWording = /hook[^\n]*\b(?:old|previous)\b|\b(?:old|previous)\b[^\n]*hook/iu;
const absentWording = /hook[^\n]*absent/iu;
const misleadingWording = /no settings change made/iu;

describe('spec:core-seeds/S10 a hook publication failure leaves the removal complete', () => {
  for (const [hook, kind] of failureKinds) {
    it(`${hook}: ${kind}`, async (testContext) => {
      const { applyCoreSeeds } = await import('./apply.mjs');
      const { planCoreSeeds } = await import('./plan.mjs');
      const fixture = makeWiredProject(testContext, hook);
      const hookBefore = readOptionalBytes(fixture.hookPath);
      const localBefore = readFileSync(fixture.localPath);
      const dependencies = failHookPublication(fixture, kind);
      const invoke = () => applyCoreSeeds({ root: fixture.root }, dependencies);
      assertStop(invoke, { subjects: [
        WRITE_CODE, goneWording, hook === ABSENT ? absentWording : oldWording, temporaryLabel,
      ], applying: true, forbidden: [misleadingWording] });
      assertRemoved(fixture.projectPath);
      assertHookUnchanged(fixture, hookBefore);
      assert.deepEqual(readFileSync(fixture.localPath), localBefore);
      const advisor = writeGateHook({ cwd: fixture.root, dryRun: true });
      assert.equal(advisor.placePlanned, hook === ABSENT);
      assert.equal(advisor.replacePlanned, hook === DIFFERING);
      assert.deepEqual(planCoreSeeds({ root: fixture.root }).projectEntries, []);
    });
  }
});

describe('spec:core-seeds/S11 changes in wiring never cause an unplanned hook write', () => {
  for (const initiallyWired of [true, false]) {
    it(initiallyWired ? 'unwired after settings removal' : 'wired after the first plan', async (testContext) => {
      const { applyCoreSeeds } = await import('./apply.mjs');
      const project = makeSettings({ allow: projectEntries, wired: initiallyWired });
      const fixture = makeProject(testContext, { project, hook: DIFFERING });
      const hookBefore = readOptionalBytes(fixture.hookPath);
      const altered = makeSettings({ wired: !initiallyWired });
      const { writes, dependencies } = changeAfterSettingsWrite(fixture, () => writeFixture(fixture.projectPath, formatFixture(altered)));
      const answer = applyCoreSeeds({ root: fixture.root }, dependencies);
      assertApplied(answer);
      if (initiallyWired) assertSubjects(answer.lines.join(LF), [HOOK_FILE_REL, notWrittenWording]);
      assert.deepEqual(writes, [fixture.projectPath]);
      assert.deepEqual(readFileSync(fixture.projectPath), Buffer.from(formatFixture(altered)));
      assertHookUnchanged(fixture, hookBefore);
    });
  }
  for (const initiallyWired of [true, false]) {
    it(`unchanged wiring: ${initiallyWired}`, async (testContext) => {
      const { applyCoreSeeds } = await import('./apply.mjs');
      const project = makeSettings({ allow: projectEntries, wired: initiallyWired });
      const fixture = makeProject(testContext, { project, hook: DIFFERING });
      const localBefore = readFileSync(fixture.localPath);
      assertApplied(applyCoreSeeds({ root: fixture.root }));
      assert.deepEqual(readFileSync(fixture.projectPath), Buffer.from(formatFixture(removeCoreFromFixture(project))));
      assert.deepEqual(readFileSync(fixture.localPath), localBefore);
    });
  }
});
