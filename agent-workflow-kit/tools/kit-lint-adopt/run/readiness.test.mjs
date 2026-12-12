import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { KIT_FOLDER, NODE_MODULES, PACKAGE_JSON } from '../../../references/scripts/shared/index.mjs';
import { readPins } from '../../../references/scripts/kit-lint/index.mjs';
import { READY_STATE, STOPPED_STATE, breakInstalledManifest, breakSettings, composeNpmInstallLine, createProjectCopies,
  createRunFiles, installFixtures, placeBunLockfile, selectAllScopePins, createModuleTest, write, DEFAULT_SOURCE,
  MISSING, NPM, OUTSIDE, TYPESCRIPT_SOURCE, removeDeployment, removeManifest, MANIFEST_READ_COUNT_NOTICE,
  TYPESCRIPT_SCOPE, createReadyLayout, assertStop, recordReads, refuseRunFiles, describeRunFilesStop,
  createEmptyTrackedRun, createEmptyRun, createTrackedRun, EMPTY_TRACKED_CAUSE, EMPTY_RUN_CAUSE, describeSettingsStop,
  describeBunStop, describeInstalledStop, placeOutsidePin, LINE_SEPARATOR, PACKAGE_MANAGER, TEXT_OR_STRING_PATTERN, DEPLOYED_FILE, UPGRADE_PATTERN,
  FIRST_INDEX, LAST_INDEX, OWN_INSTALL_PATTERN, PENULTIMATE_INDEX, RUN_FILE_READ_COUNTS
} from '../project-harness.test.mjs';
import { recordSpawn } from '../spawn-harness.test.mjs';

const testReadiness = createModuleTest(() => import('./readiness.mjs'));
const INVALID_MANAGER = 123;
const EXEC_NOTE = 'no verified exec form';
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

  it('orders outside pin notices before the own-install stop and the deployment stop', testReadiness(({ surveyReadiness }, context) => {
    const root = copyProject(context);
    installFixtures(root);
    const outsidePins = selectAllScopePins();
    const outsidePatterns = outsidePins.flatMap((pin) => placeOutsidePin(root, pin));
    const missingPin = readPins().find(({ scope }) => scope === TYPESCRIPT_SCOPE);
    rmSync(join(root, NODE_MODULES, missingPin.name), { recursive: true });
    write(root, { path: PACKAGE_JSON, body: { devDependencies: { [missingPin.name]: missingPin.version } } });
    removeDeployment(root);
    const runFiles = createRunFiles([DEFAULT_SOURCE, TYPESCRIPT_SOURCE]);
    const { calls, seams } = createReadinessSeams(() => runFiles);
    const answer = surveyReadiness({ root, seams });
    assert.equal(answer.state, STOPPED_STATE);
    const ownInstall = answer.stops.at(PENULTIMATE_INDEX);
    assert.match(ownInstall, OWN_INSTALL_PATTERN);
    assert.ok(ownInstall.includes(missingPin.name), ownInstall);
    assertStop({ state: answer.state, stop: answer.stops.at(LAST_INDEX) }, describeDeploymentStop(root));
    const notice = answer.stops.slice(FIRST_INDEX, PENULTIMATE_INDEX).join(LINE_SEPARATOR);
    for (const pattern of outsidePatterns) assert.match(notice, pattern);
    assert.deepEqual(answer.runFiles, runFiles);
    assert.deepEqual(answer.layout, createReadyLayout(NPM));
    assert.deepEqual(answer.pins.filter(({ state }) => state === OUTSIDE).map(({ name }) => name), outsidePins.map(({ name }) => name));
    assert.equal(answer.pins.find(({ name }) => name === missingPin.name).state, MISSING);
    assert.equal(answer.installLine, undefined);
    assert.deepEqual(calls, []);
  }));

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
