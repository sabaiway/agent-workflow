import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { digestOf } from '../classify.mjs';
import { KIT_PACKAGE, MEMORY_PACKAGE, deriveKitFolderSet } from './derive.mjs';

const RUN_PATH = 'run.mjs';
const PACKAGE_PATH = 'shared/package.mjs';
const RETURN_PATH = 'shared/return.mjs';
const STABLE_PATH = 'shared/stable.mjs';
const RETIRED_PATH = 'shared/retired.mjs';
const NEW_PATH = 'shared/new.mjs';
const OLD_VERSION = '1.0.0';
const START_VERSION = '2.0.0';
const NEXT_VERSION = '3.0.0';
const RETURN_VERSION = '4.0.0';
const BUMP_VERSION = '5.0.0';
const OLDEST_COMMIT = '1111111111111111111111111111111111111111';
const BEFORE_COMMIT = '2222222222222222222222222222222222222222';
const START_COMMIT = '3333333333333333333333333333333333333333';
const KIT_COMMIT = '4444444444444444444444444444444444444444';
const RETURN_COMMIT = '5555555555555555555555555555555555555555';
const MEMORY_COMMIT = '6666666666666666666666666666666666666666';
const HEAD_COMMIT = '7777777777777777777777777777777777777777';
const OFF_CHAIN_COMMIT = '8888888888888888888888888888888888888888';
const STABLE_BODY = 'identical body across releases';
const START_KIT_BODY = 'start kit';
const START_MEMORY_BODY = 'start memory';
const KIT_RELEASE_BODY = 'kit-only release';
const MEMORY_RELEASE_BODY = 'memory-only release';
const RETURN_RELEASE_BODY = 'return release';
const FIRST_RETURN_BODY = 'first return path';
const RETURNED_BODY = 'returned body';
const KIT_WORKING_BODY = 'kit working edit';
const MEMORY_WORKING_BODY = 'memory working edit';
const PACKAGE_WORKING_BODY = 'working package path';
const RETURN_WORKING_BODY = 'working return path';
const NEW_WORKING_BODY = 'new working path';
const OLDEST_KIT_BODY = 'oldest kit';
const OLDEST_MEMORY_BODY = 'oldest memory';
const PRE_START_KIT_BODY = 'pre-start kit release';
const PRE_START_MEMORY_BODY = 'pre-start memory release';
const RETIRED_BODY = 'retired body';
const UNDEPLOYED_BODY = 'not yet deployed';
const ABSENT_RETURN_BODY = 'absent at kit release';
const MEMORY_AT_KIT_RELEASE_BODY = 'memory edit at kit release';
const MEMORY_AT_RETURN_RELEASE_BODY = 'memory edit at return release';
const KIT_AT_MEMORY_RELEASE_BODY = 'kit edit at memory release';
const UNRELEASED_KIT_BODY = 'unreleased kit commit';
const UNRELEASED_MEMORY_BODY = 'unreleased memory commit';
const RETIRED_MEMORY_WORKING_BODY = 'retired memory working edit';

const makeSnapshot = (packages) => ({
  readVersion: (packageFolder) => packages[packageFolder].version,
  readDeployedPaths: (packageFolder) => Object.keys(packages[packageFolder].deployed),
  readBody: ({ packageFolder, path }) => Buffer.from(packages[packageFolder].deployed[path] ?? packages[packageFolder].undeployed?.[path]),
});
const makeCommit = (kit, memory) => makeSnapshot({ [KIT_PACKAGE]: kit, [MEMORY_PACKAGE]: memory });

const makeViews = ({ kitVersion = RETURN_VERSION, memoryVersion = NEXT_VERSION } = {}) => {
  const snapshots = {
    [OLDEST_COMMIT]: makeCommit(
      { version: OLD_VERSION, deployed: { [RUN_PATH]: OLDEST_KIT_BODY } },
      { version: OLD_VERSION, deployed: { [RUN_PATH]: OLDEST_MEMORY_BODY } },
    ),
    [BEFORE_COMMIT]: makeCommit(
      { version: START_VERSION, deployed: { [RUN_PATH]: PRE_START_KIT_BODY } },
      { version: START_VERSION, deployed: { [RUN_PATH]: PRE_START_MEMORY_BODY } },
    ),
    [START_COMMIT]: makeCommit(
      { version: START_VERSION, deployed: { [RUN_PATH]: START_KIT_BODY, [RETURN_PATH]: FIRST_RETURN_BODY, [STABLE_PATH]: STABLE_BODY, [RETIRED_PATH]: RETIRED_BODY }, undeployed: { [NEW_PATH]: UNDEPLOYED_BODY } },
      { version: START_VERSION, deployed: { [RUN_PATH]: START_MEMORY_BODY } },
    ),
    [KIT_COMMIT]: makeCommit(
      { version: NEXT_VERSION, deployed: { [PACKAGE_PATH]: KIT_RELEASE_BODY, [STABLE_PATH]: STABLE_BODY }, undeployed: { [RETURN_PATH]: ABSENT_RETURN_BODY } },
      { version: START_VERSION, deployed: { [PACKAGE_PATH]: MEMORY_AT_KIT_RELEASE_BODY } },
    ),
    [RETURN_COMMIT]: makeCommit(
      { version: RETURN_VERSION, deployed: { [PACKAGE_PATH]: RETURN_RELEASE_BODY, [RETURN_PATH]: RETURNED_BODY, [STABLE_PATH]: STABLE_BODY } },
      { version: START_VERSION, deployed: { [PACKAGE_PATH]: MEMORY_AT_RETURN_RELEASE_BODY } },
    ),
    [MEMORY_COMMIT]: makeCommit(
      { version: RETURN_VERSION, deployed: { [PACKAGE_PATH]: KIT_AT_MEMORY_RELEASE_BODY } },
      { version: NEXT_VERSION, deployed: { [PACKAGE_PATH]: MEMORY_RELEASE_BODY } },
    ),
    [HEAD_COMMIT]: makeCommit(
      { version: RETURN_VERSION, deployed: { [RUN_PATH]: UNRELEASED_KIT_BODY } },
      { version: NEXT_VERSION, deployed: { [RUN_PATH]: UNRELEASED_MEMORY_BODY } },
    ),
  };
  return {
    chain: [HEAD_COMMIT, MEMORY_COMMIT, RETURN_COMMIT, KIT_COMMIT, START_COMMIT, BEFORE_COMMIT, OLDEST_COMMIT],
    readCommit: (commit) => snapshots[commit],
    workingTree: makeCommit(
      { version: kitVersion, deployed: { [RUN_PATH]: KIT_WORKING_BODY, [PACKAGE_PATH]: PACKAGE_WORKING_BODY, [RETURN_PATH]: RETURN_WORKING_BODY, [STABLE_PATH]: STABLE_BODY, [NEW_PATH]: NEW_WORKING_BODY } },
      { version: memoryVersion, deployed: { [RUN_PATH]: MEMORY_WORKING_BODY, [RETIRED_PATH]: RETIRED_MEMORY_WORKING_BODY } },
    ),
  };
};

const makeRows = (bodiesByPath) => Object.entries(bodiesByPath).flatMap(([path, bodies]) =>
  bodies.map((body) => ({ path, sha256: digestOf(Buffer.from(body)) })));
const sortRows = (rows) => [...rows].sort((first, second) => first.path.localeCompare(second.path) || first.sha256.localeCompare(second.sha256));

const RELEASE_BODIES = {
  [RUN_PATH]: [START_KIT_BODY, START_MEMORY_BODY],
  [PACKAGE_PATH]: [KIT_RELEASE_BODY, RETURN_RELEASE_BODY, MEMORY_RELEASE_BODY],
  [RETURN_PATH]: [FIRST_RETURN_BODY, RETURNED_BODY],
  [STABLE_PATH]: [STABLE_BODY],
};
const kitWorkingBodies = {
  ...RELEASE_BODIES,
  [RUN_PATH]: [...RELEASE_BODIES[RUN_PATH], KIT_WORKING_BODY],
  [PACKAGE_PATH]: [...RELEASE_BODIES[PACKAGE_PATH], PACKAGE_WORKING_BODY],
  [RETURN_PATH]: [...RELEASE_BODIES[RETURN_PATH], RETURN_WORKING_BODY],
  [NEW_PATH]: [NEW_WORKING_BODY],
};

describe('spec:script-priors/S5 — derivation over literal release views', () => {
  const cases = [
    {
      name: 'counts the start even without a bump and excludes older releases and non-release commits',
      paths: [RUN_PATH], expected: { [RUN_PATH]: RELEASE_BODIES[RUN_PATH] },
    },
    {
      name: 'kit-only and memory-only releases take only the package that moved',
      paths: [PACKAGE_PATH], expected: { [PACKAGE_PATH]: RELEASE_BODIES[PACKAGE_PATH] },
    },
    {
      name: 'requires deployment in both the release manifest and today\'s kit manifest',
      paths: [RETIRED_PATH, NEW_PATH], expected: {},
    },
    {
      name: 'derives a deployed path again after it leaves and returns',
      paths: [RETURN_PATH], expected: { [RETURN_PATH]: RELEASE_BODIES[RETURN_PATH] },
    },
    {
      name: 'keeps a pair shipped in several releases only once',
      paths: [STABLE_PATH], expected: { [STABLE_PATH]: RELEASE_BODIES[STABLE_PATH] },
    },
  ];
  for (const { name, paths, expected } of cases) {
    it(name, () => {
      const derived = deriveKitFolderSet({ startCommit: START_COMMIT, views: makeViews() });
      assert.deepEqual(sortRows(derived.filter(({ path }) => paths.includes(path))), sortRows(makeRows(expected)));
    });
  }

  const workingCases = [
    { name: 'equal working versions add no development edits', versions: {}, expected: RELEASE_BODIES },
    {
      name: 'a kit working version bump adds only the kit working bodies', versions: { kitVersion: BUMP_VERSION },
      expected: kitWorkingBodies,
    },
    {
      name: 'a memory working version bump adds only memory working bodies still deployed today', versions: { memoryVersion: BUMP_VERSION },
      expected: { ...RELEASE_BODIES, [RUN_PATH]: [...RELEASE_BODIES[RUN_PATH], MEMORY_WORKING_BODY] },
    },
    {
      name: 'two working version bumps add both packages working bodies',
      versions: { kitVersion: BUMP_VERSION, memoryVersion: BUMP_VERSION },
      expected: { ...kitWorkingBodies, [RUN_PATH]: [...kitWorkingBodies[RUN_PATH], MEMORY_WORKING_BODY] },
    },
  ];
  for (const { name, versions, expected } of workingCases) {
    it(name, () => {
      const derived = deriveKitFolderSet({ startCommit: START_COMMIT, views: makeViews(versions) });
      assert.deepEqual(sortRows(derived), sortRows(makeRows(expected)));
    });
  }

  it('refuses a start commit off the first-parent chain and names it', () => {
    assert.throws(() => deriveKitFolderSet({ startCommit: OFF_CHAIN_COMMIT, views: makeViews() }),
      (error) => error instanceof Error && error.message.includes(OFF_CHAIN_COMMIT));
  });
});
