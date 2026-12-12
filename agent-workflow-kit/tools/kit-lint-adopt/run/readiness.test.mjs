import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { KIT_FOLDER, NODE_MODULES, PACKAGE_JSON } from '../../../references/scripts/shared/index.mjs';
import { readPins } from '../../../references/scripts/kit-lint/index.mjs';
import { READY_STATE, STOPPED_STATE, breakInstalledManifest, breakSettings, composeNpmInstallLine, createProjectCopies,
  createRunFiles, installFixtures, placeBunLockfile, selectAllScopePins, createModuleTest, write, DEFAULT_SOURCE,
  MISSING, NPM, MOVABLE, UNSUPPORTED, TYPESCRIPT_SOURCE, removeDeployment, removeManifest, MANIFEST_READ_COUNT_NOTICE,
  TYPESCRIPT_PACKAGE, ESLINT_PACKAGE, createReadyLayout, assertStop, recordReads, refuseRunFiles, describeRunFilesStop,
  createEmptyTrackedRun, createEmptyRun, createTrackedRun, EMPTY_TRACKED_CAUSE, EMPTY_RUN_CAUSE, describeSettingsStop,
  describeBunStop, describeInstalledStop, describeNoticeFacts, LINE_SEPARATOR, PACKAGE_MANAGER, TEXT_OR_STRING_PATTERN,
  DEPLOYED_FILE, UPGRADE_PATTERN, OWN_INSTALL_PATTERN, RUN_FILE_READ_COUNTS, NO_MOVE_PATTERN, READINESS_TAIL_PATTERNS,
  ESLINT_USE_FLAT_CONFIG, FLAT_CONFIG_DISABLED, selectFirstPin, selectImportPin, selectPinNamed, writeInstalled, VARIANTS,
  writeMovablePin, MOVABLE_VERSION, UNSUPPORTED_VERSION, ESLINT_NINE_VERSION, FLAT_CONFIG_OFF, flatConfigPattern,
  RULES_NOT_APPLIED_PATTERN
} from '../project-harness.test.mjs';
import { recordSpawn } from '../spawn-harness.test.mjs';

const testReadiness = createModuleTest(() => import('./readiness.mjs'));
const INVALID_MANAGER = 123;
const EXEC_NOTE = 'no verified exec form';
const ESLINT_TEN_VERSION = '10.0.0';
const FLAT_CONFIG_ENABLED = 'true';
const BLOCKED_MOVE_PATTERN = /\bunsupported\b[^.]*\bblocks the move\b/i;
const describeInvalidManagerStop = (root) => ({ file: join(root, PACKAGE_JSON), key: PACKAGE_MANAGER, cause: TEXT_OR_STRING_PATTERN });
const describeDeploymentStop = (root) => ({ file: join(root, KIT_FOLDER, DEPLOYED_FILE), cause: UPGRADE_PATTERN });
const describeAbsentManifestStop = (root) => ({ file: join(root, PACKAGE_JSON), cause: /no regular/i });
const assertStops = (answer, expectations) => {
  assert.equal(answer.state, STOPPED_STATE);
  assert.equal(answer.stops.length, expectations.length, answer.stops.join(LINE_SEPARATOR));
  expectations.forEach((expected, position) => {
    const expectation = expected instanceof RegExp ? { cause: expected } : expected;
    assertStop({ state: answer.state, stop: answer.stops[position] }, expectation);
  });
};
const refuseManifest = (root) => write(root, { path: PACKAGE_JSON, body: { packageManager: INVALID_MANAGER } });
const assertReadyFacts = (answer, runFiles) => {
  assert.deepEqual(answer.runFiles, runFiles);
  assert.deepEqual(answer.layout, createReadyLayout(NPM));
  assert.deepEqual(answer.pins.map(({ name }) => name), readPins().map(({ name }) => name));
};
const assertEarlyFacts = (answer, { root, packageManager }) => {
  const expectedLayout = packageManager === undefined ? undefined
    : { state: STOPPED_STATE, stop: answer.stops.find((stop) => stop.startsWith(`${join(root, PACKAGE_JSON)}:`)), packageManager };
  assert.deepEqual(answer.layout, expectedLayout);
  assert.equal(answer.pins, undefined);
  assert.equal(answer.installLine, undefined);
};
const earlyCases = [
  ['absent manifest', removeManifest, createRunFiles, (root) => [describeAbsentManifestStop(root)], undefined, RUN_FILE_READ_COUNTS.none],
  ['stopped settings read', breakSettings, createRunFiles, (root) => [describeSettingsStop(root)], undefined, RUN_FILE_READ_COUNTS.none],
  ['stopped run-files read beside stopped manifest', refuseManifest, refuseRunFiles, () => [describeRunFilesStop()], undefined, RUN_FILE_READ_COUNTS.once],
  ['stopped manifest after the empty tracked run', refuseManifest, createEmptyTrackedRun, (root) => [EMPTY_TRACKED_CAUSE, describeInvalidManagerStop(root)], createEmptyTrackedRun(), RUN_FILE_READ_COUNTS.once, NPM],
];

const createReadinessSeams = (readProjectRunFiles) => {
  const { calls, spawnSync } = recordSpawn();
  return { calls, seams: { readProjectRunFiles, spawnSync } };
};
const assertVersionNotice = (notice, { pin, installed }) => {
  for (const fact of describeNoticeFacts(pin, installed)) assert.ok(notice.includes(fact), fact);
  for (const pattern of READINESS_TAIL_PATTERNS) assert.match(notice, pattern);
  assert.doesNotMatch(notice, RULES_NOT_APPLIED_PATTERN);
};
const prepareFlatConfig = (root, version) => {
  installFixtures(root);
  if (version === undefined) return rmSync(join(root, NODE_MODULES, ESLINT_PACKAGE), { recursive: true });
  writeInstalled(root, { name: ESLINT_PACKAGE, version });
};
const FLAT_CONFIG_CASES = [
  { label: 'stops when flat config is disabled under ESLint 9', version: ESLINT_NINE_VERSION, setting: FLAT_CONFIG_DISABLED, stopped: true },
  { label: 'is ready when flat config is disabled under ESLint 10', version: ESLINT_TEN_VERSION, setting: FLAT_CONFIG_DISABLED },
  { label: 'is ready when flat config is disabled and ESLint is missing', setting: FLAT_CONFIG_DISABLED },
  { label: 'is ready when the flat-config variable has another value under ESLint 9', version: ESLINT_NINE_VERSION, setting: FLAT_CONFIG_ENABLED },
];

describe('surveyReadiness preserves ordered stops and every fact read before them', () => {
  const copyProject = createProjectCopies({ after });

  for (const [label, prepare, readFiles, describeStops, expectedFiles, expectedCallCount, packageManager] of earlyCases) {
    it(`names ${label} before the deployment stop and keeps the facts read`, testReadiness(({ surveyReadiness }, context) => {
      const root = copyProject(context);
      prepare(root);
      removeDeployment(root);
      const reads = [];
      const readProjectRunFiles = (input) => { reads.push(input.root); return readFiles(); };
      const { calls, seams } = createReadinessSeams(readProjectRunFiles);
      const answer = surveyReadiness({ root, seams });
      assertStops(answer, [...describeStops(root), describeDeploymentStop(root)]);
      assert.equal(reads.length, expectedCallCount);
      assert.deepEqual(answer.runFiles, expectedFiles);
      assertEarlyFacts(answer, { root, packageManager });
      assert.deepEqual(calls, []);
    }));
  }

  for (const [label, makeRun, pattern] of [
    ['no tracked files', createEmptyRun, EMPTY_RUN_CAUSE],
    ['tracked files', createEmptyTrackedRun, EMPTY_TRACKED_CAUSE],
  ]) {
    it(`names an empty run with ${label} and retains the install line beside the stop`, testReadiness(({ surveyReadiness }, context) => {
      const root = copyProject(context);
      const runFiles = makeRun();
      const { calls, seams } = createReadinessSeams(() => runFiles);
      const answer = surveyReadiness({ root, seams });
      assertStops(answer, [pattern]);
      assertReadyFacts(answer, runFiles);
      assert.equal(answer.installLine, composeNpmInstallLine(selectAllScopePins()));
      assert.deepEqual(calls, []);
    }));
  }

  it('orders the stopped layout, stopped versions and deployment after the empty run', testReadiness(({ surveyReadiness }, context) => {
    const root = copyProject(context);
    placeBunLockfile(root);
    breakInstalledManifest(root);
    removeDeployment(root);
    const runFiles = createEmptyTrackedRun();
    const { calls, seams } = createReadinessSeams(() => runFiles);
    const answer = surveyReadiness({ root, seams });
    assertStops(answer, [EMPTY_TRACKED_CAUSE, describeBunStop(root), describeInstalledStop(root), describeDeploymentStop(root)]);
    assert.deepEqual(answer.runFiles, runFiles);
    assertStop(answer.layout, describeBunStop(root));
    assert.equal(answer.pins, undefined);
    assert.equal(answer.installLine, undefined);
    assert.deepEqual(calls, []);
  }));

  it('names the exec note beside a ready layout and the read pins', testReadiness(({ surveyReadiness }, context) => {
    const root = copyProject(context);
    installFixtures(root);
    const runFiles = createTrackedRun();
    const { calls, seams } = createReadinessSeams(() => runFiles);
    const answer = surveyReadiness({ root, seams: { ...seams, execCmdFor: () => ({ cmd: null, note: EXEC_NOTE }) } });
    assertStops(answer, [new RegExp(EXEC_NOTE)]);
    assertReadyFacts(answer, runFiles);
    assert.equal(answer.installLine, undefined);
    assert.deepEqual(calls, []);
  }));

  it('orders unsupported, movable, flat-config, own-install and deployment stops', testReadiness(({ surveyReadiness }, context) => {
    const root = copyProject(context);
    installFixtures(root);
    const unsupportedPin = selectPinNamed(TYPESCRIPT_PACKAGE);
    writeInstalled(root, { name: unsupportedPin.name, version: UNSUPPORTED_VERSION });
    const movablePin = selectFirstPin();
    writeMovablePin(root, movablePin);
    const missingPin = selectImportPin();
    rmSync(join(root, NODE_MODULES, missingPin.name), { recursive: true });
    write(root, { path: PACKAGE_JSON, body: { devDependencies: { [missingPin.name]: missingPin.version } } });
    removeDeployment(root);
    const runFiles = createRunFiles([DEFAULT_SOURCE, TYPESCRIPT_SOURCE]);
    const { calls, seams } = createReadinessSeams(() => runFiles);
    const answer = surveyReadiness({ root, seams: { ...seams, env: FLAT_CONFIG_OFF } });
    assertStops(answer, [new RegExp(unsupportedPin.name), new RegExp(movablePin.name), flatConfigPattern, OWN_INSTALL_PATTERN, describeDeploymentStop(root)]);
    const [unsupportedNotice, movableNotice, , ownInstall] = answer.stops;
    assertVersionNotice(unsupportedNotice, { pin: unsupportedPin, installed: UNSUPPORTED_VERSION });
    assertVersionNotice(movableNotice, { pin: movablePin, installed: MOVABLE_VERSION });
    assert.ok(!unsupportedNotice.includes(VARIANTS.versions), unsupportedNotice);
    assert.ok(movableNotice.includes(VARIANTS.versions), movableNotice);
    assert.match(movableNotice, BLOCKED_MOVE_PATTERN);
    assert.match(unsupportedNotice, NO_MOVE_PATTERN);
    assert.doesNotMatch(movableNotice, NO_MOVE_PATTERN);
    assert.ok(ownInstall.includes(missingPin.name), ownInstall);
    assertReadyFacts(answer, runFiles);
    assert.equal(answer.pins.find(({ name }) => name === unsupportedPin.name).state, UNSUPPORTED);
    assert.equal(answer.pins.find(({ name }) => name === movablePin.name).state, MOVABLE);
    assert.equal(answer.pins.find(({ name }) => name === missingPin.name).state, MISSING);
    assert.equal(answer.installLine, undefined);
    assert.deepEqual(calls, []);
  }));

  for (const { label, version, setting, stopped } of FLAT_CONFIG_CASES) {
    it(label, testReadiness(({ surveyReadiness }, context) => {
      const root = copyProject(context);
      prepareFlatConfig(root, version);
      const { calls, seams } = createReadinessSeams(() => createTrackedRun());
      const env = { [ESLINT_USE_FLAT_CONFIG]: setting };
      const answer = surveyReadiness({ root, seams: { ...seams, env } });
      assert.deepEqual(calls, []);
      if (stopped) return assertStops(answer, [flatConfigPattern]);
      assert.equal(answer.state, READY_STATE, answer.stops?.join(LINE_SEPARATOR));
    }));
  }

  it('reads package.json once apart from detection through real readiness and install-line composition', testReadiness(({ surveyReadiness }, context) => {
    const root = copyProject(context);
    const manifestFile = join(root, PACKAGE_JSON);
    const { reads, readFile } = recordReads({ include: (file) => file === manifestFile });
    const runFiles = createTrackedRun();
    const { calls, seams } = createReadinessSeams(() => runFiles);
    const answer = surveyReadiness({ root, seams: { ...seams, readFile } });
    assert.equal(answer.state, READY_STATE);
    assert.deepEqual(reads, [manifestFile, manifestFile], MANIFEST_READ_COUNT_NOTICE);
    assert.deepEqual(calls, []);
  }));
});
