import assert from 'node:assert/strict';
import { lstatSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { KIT_LINT_SETTINGS, NODE_MODULES, PACKAGE_JSON } from '../../../references/scripts/shared/index.mjs';
import {
  ABSENT_STATE as ABSENT, READ_STATE as READ, READY_STATE as READY, STOPPED_STATE as STOPPED, breakInstalledManifest,
  breakSettings, createRoot, createRunFiles, placeBunLockfile, createModuleTest, write, ACCESS_ERROR, DEFAULT_SOURCE,
  LEFT_OUT, SCHEMA, UNCOMMITTED, breakManifest, linkManifest, placeManifestDirectory, writeManifest, refuseAccess,
  refuseRunFiles, doNothing, createTrackedRun, createEmptyTrackedRun, createEmptyRun, describeRunFilesStop, assertStop,
  describeSettingsStop, describeManifestStop, describeBunStop, describeInstalledStop, placeMovablePin, placeUnsupportedPin,
  EMPTY_TRACKED_CAUSE, EMPTY_RUN_CAUSE, NPM, RUN_FILE_READ_COUNTS
} from '../project-harness.test.mjs';

const INVENTORY_LINE_COUNT = 2;
const testSurvey = createModuleTest(() => import('./survey.mjs'));
const FIXTURE_EXCLUSION = 'fixture exclusion';
const NOTICE_KEYS = Object.freeze({ movable: 'movableNotice', unsupported: 'unsupportedNotice' });

describe('project run facts and file descriptions', () => {
  for (const [label, prepare, expected] of [
    ['absent entry', doNothing, false],
    ['regular file', writeManifest, true],
    ['directory', placeManifestDirectory, false],
    ['symbolic link', linkManifest, false],
  ]) {
    it(`isRegularFile answers for a ${label}`, testSurvey(({ isRegularFile }, context) => {
      const root = createRoot(context);
      prepare(root);
      assert.equal(isRegularFile(join(root, PACKAGE_JSON)), expected);
    }));
  }

  it('isRegularFile relays an unreadable entry rather than treating it as absent', testSurvey(({ isRegularFile }, context) => {
    const file = join(createRoot(context), PACKAGE_JSON);
    const lstat = refuseAccess;
    assert.throws(() => isRegularFile(file, { lstat }), { code: ACCESS_ERROR });
  }));

  it('readRunFacts returns the files from the run-files reader with checked settings', testSurvey(({ readRunFacts }, context) => {
    const root = createRoot(context);
    const ignores = [{ pattern: LEFT_OUT, reason: FIXTURE_EXCLUSION }];
    write(root, { path: KIT_LINT_SETTINGS, body: { schema: SCHEMA, ignores } });
    const runFiles = createTrackedRun();
    const readProjectRunFiles = (input) => {
      assert.equal(input.root, root);
      assert.deepEqual(input.settings.ignores, ignores);
      return runFiles;
    };
    assert.deepEqual(readRunFacts({ root, seams: { readProjectRunFiles } }), { state: READ, runFiles });
  }));

  for (const [label, prepare, readFiles, describeStop, expectedCallCount] of [
    ['a settings file that stops', breakSettings, createTrackedRun, describeSettingsStop, RUN_FILE_READ_COUNTS.none],
    ['a run-files read that stops', doNothing, refuseRunFiles, describeRunFilesStop, RUN_FILE_READ_COUNTS.once],
  ]) {
    it(`readRunFacts names ${label}`, testSurvey(({ readRunFacts }, context) => {
      const root = createRoot(context);
      prepare(root);
      const calls = [];
      const readProjectRunFiles = (input) => { calls.push(input.root); return readFiles(); };
      const answer = readRunFacts({ root, seams: { readProjectRunFiles } });
      assertStop(answer, describeStop(root));
      assert.equal(calls.length, expectedCallCount);
    }));
  }

  for (const [label, makeRun, patterns] of [
    ['neither tracked nor untracked lint files', createEmptyRun, [EMPTY_RUN_CAUSE]],
    ['tracked files with an empty run file set', createEmptyTrackedRun, [/empty/i, EMPTY_TRACKED_CAUSE]],
  ]) {
    it(`describeEmptyRun names ${label}`, testSurvey(({ describeEmptyRun }) => {
      const notice = describeEmptyRun(makeRun());
      for (const pattern of patterns) assert.match(notice, pattern);
    }));
  }

  it('describeFiles names uncommitted run files and left-out tracked files as an inventory', testSurvey(({ describeFiles }) => {
    const runFiles = createRunFiles([DEFAULT_SOURCE, UNCOMMITTED], { tracked: [DEFAULT_SOURCE, LEFT_OUT], uncommitted: [UNCOMMITTED] });
    const lines = describeFiles(runFiles);
    assert.equal(lines.length, INVENTORY_LINE_COUNT);
    const [uncommitted, inventory] = lines;
    assert.match(uncommitted, /uncommitted/i);
    assert.ok(uncommitted.includes(UNCOMMITTED));
    assert.match(inventory, /inventory.*never an ESLint result/i);
    assert.ok(inventory.includes(LEFT_OUT));
    assert.ok(!inventory.includes(DEFAULT_SOURCE));
  }));
});

const surveyCases = [
  ['absent manifest ends alone', doNothing, createTrackedRun, ABSENT, undefined, RUN_FILE_READ_COUNTS.none],
  ['stopped run-files read ends beside a read manifest', writeManifest, refuseRunFiles, READ, STOPPED, RUN_FILE_READ_COUNTS.once, describeRunFilesStop],
  ['stopped run-files read ends beside a stopped manifest', breakManifest, refuseRunFiles, STOPPED, STOPPED, RUN_FILE_READ_COUNTS.once, describeRunFilesStop],
  ['stopped settings read ends beside a read manifest', (root) => { writeManifest(root); breakSettings(root); }, createTrackedRun, READ, STOPPED, RUN_FILE_READ_COUNTS.none, describeSettingsStop],
  ['stopped manifest carries the layout after reading the run files', breakManifest, createEmptyTrackedRun, STOPPED, READ, RUN_FILE_READ_COUNTS.once, undefined, NPM],
];
const recordEarlySurveySeams = (readRun) => {
  const runCalls = [];
  const laterCalls = [];
  const readProjectRunFiles = (input) => { runCalls.push(input.root); return readRun(); };
  const lstat = (file, ...rest) => {
    if (file.includes(NODE_MODULES)) laterCalls.push(file);
    return lstatSync(file, ...rest);
  };
  const exists = (file) => { laterCalls.push(file); return false; };
  return { runCalls, laterCalls, seams: { readProjectRunFiles, lstat, exists } };
};

const assertEarlyFacts = ({ survey, root, runCause }) => {
  if (survey.manifest.state === ABSENT) assert.deepEqual(survey, { manifest: { state: ABSENT } });
  if (survey.manifest.state === READ) assert.deepEqual(survey.manifest.manifest, {});
  if (survey.manifest.state === STOPPED) assertStop(survey.manifest, describeManifestStop(root));
  if (survey.run?.state === STOPPED) assertStop(survey.run, runCause(root));
  if (survey.run?.state !== READ) return;
  assert.deepEqual(survey.run.runFiles, createEmptyTrackedRun());
  assert.match(survey.emptyRunNotice, EMPTY_TRACKED_CAUSE);
};

describe('surveyProject preserves the part answers and stops at the specified boundary', () => {
  for (const [label, prepare, readFiles, manifestState, runState, expectedCallCount, runCause, packageManager] of surveyCases) {
    it(label, testSurvey(({ surveyProject }, context) => {
      const root = createRoot(context);
      prepare(root);
      const { seams, runCalls, laterCalls } = recordEarlySurveySeams(readFiles);
      const survey = surveyProject({ root, seams });
      assert.equal(survey.manifest.state, manifestState);
      assert.equal(survey.run?.state, runState);
      const expectedLayout = packageManager === undefined ? undefined : { ...survey.manifest, packageManager };
      assert.deepEqual(survey.layout, expectedLayout);
      assert.equal(survey.versions, undefined);
      assert.equal(runCalls.length, expectedCallCount);
      assert.deepEqual(laterCalls, []);
      assertEarlyFacts({ survey, root, runCause });
    }));
  }

  it('past a read manifest and run files reads both the stopped layout and stopped versions', testSurvey(({ surveyProject }, context) => {
    const root = createRoot(context);
    writeManifest(root);
    placeBunLockfile(root);
    breakInstalledManifest(root);
    const runFiles = createTrackedRun();
    const survey = surveyProject({ root, seams: { readProjectRunFiles: () => runFiles } });
    assert.equal(survey.manifest.state, READ);
    assert.deepEqual(survey.run, { state: READ, runFiles });
    assertStop(survey.layout, describeBunStop(root));
    assertStop(survey.versions, describeInstalledStop(root));
  }));

  for (const [noticeKey, otherNoticeKey, placePin] of [
    [NOTICE_KEYS.movable, NOTICE_KEYS.unsupported, placeMovablePin],
    [NOTICE_KEYS.unsupported, NOTICE_KEYS.movable, placeUnsupportedPin],
  ]) {
    it(`names only ${noticeKey} beside the read layout and versions`, testSurvey(({ surveyProject }, context) => {
      const root = createRoot(context);
      writeManifest(root);
      const patterns = placePin(root);
      const runFiles = createTrackedRun();
      const survey = surveyProject({ root, seams: { readProjectRunFiles: () => runFiles } });
      assert.equal(survey.manifest.state, READ);
      assert.deepEqual(survey.run, { state: READ, runFiles });
      assert.equal(survey.layout.state, READY);
      assert.equal(survey.versions.state, READ);
      const notice = survey[noticeKey];
      assert.ok(notice, noticeKey);
      for (const pattern of patterns) assert.match(notice, pattern);
      assert.ok(!survey[otherNoticeKey], otherNoticeKey);
    }));
  }
});

