import assert from 'node:assert/strict';

import { join } from 'node:path';
import { PACKAGE_JSON } from '../../references/scripts/shared/index.mjs';
import { after, describe, it } from 'node:test';

import {
  OTHER_FINGERPRINT, breakInstalledManifest, breakRecord, breakSettings, placeBunLockfile, composeExpectedCommandLine,
  createProjectCopies, createModuleTest, addRetiredIdentifier, writeRecord, writeMovablePin, CURRENT, REFRESH_FLAG,
  breakManifest, linkManifest, placeRecord, refuseSuppressions, removeDeployment, removeManifest, removeNeededPin,
  VARIANTS, SKIP, VARIANT, NO_MANIFEST, NO_FILES, describeRunFilesStop, refuseRunFiles, doNothing, createTrackedRun,
  createEmptyRun, createEmptyTrackedRun, READ_STATE, FIXTURE_NAME, MIGRATE_FLAG,
  selectImportPin, typescriptRunFiles, placeMovablePin, placeUnsupportedTypescript,
  assertStop, describeSettingsStop, describeManifestStop, describeInstalledStop, describeBunStop,
  STATE_PATH, SUPPRESSIONS_PATH, EMPTY_TRACKED_CAUSE, prepareInstalledProject,
  accessErrorPattern, BUN_PATTERN, FIRST_INDEX, JSON_PATTERN, manifestNamePattern, recordNamePattern, suppressionsNamePattern
} from './project-harness.test.mjs';
import { recordSpawn } from './spawn-harness.test.mjs';
import { createGitEnvironment } from './git-harness.test.mjs';
import { checkLintDeployment } from './state/index.mjs';

const FUNCTION_TYPE = 'function';
const EXPECTED_SKIP_COUNT = 1;
const BELOW_LOWEST_PATTERN = /below the lowest version the kit's lint runs on/;
const NOTHING_ELSE_PATTERN = /^$/;
const testProbe = createModuleTest(() => import('./probe.mjs'));
const runFiles = createTrackedRun();
const kitLintItem = VARIANTS.offer;
const copyProject = createProjectCopies({ after }, prepareInstalledProject);
const writeCurrentRecord = (root, edit) => writeRecord(root, { files: runFiles, edit });
const createProbeSeams = (root, files) => {
  const { calls, spawnSync } = recordSpawn();
  return { calls, seams: { spawnSync, env: createGitEnvironment(root), readProjectRunFiles: typeof files === FUNCTION_TYPE ? files : () => files } };
};
const judge = (judgeProject, { root, files = runFiles, seams = {} }) => {
  const { calls, seams: defaults } = createProbeSeams(root, files);
  const answer = judgeProject({ root, seams: { ...defaults, ...seams } });
  assert.deepEqual(calls, []);
  return answer;
};
const renderProbe = (probeKitLint, { root, files = runFiles }) => {
  const added = [];
  const skipped = [];
  const { calls, seams } = createProbeSeams(root, files);
  probeKitLint({
    root,
    deps: seams,
    add: (key, what, apply, variant = key, detail) => {
      added.push({ key, what, apply, variant, detail });
      return true;
    },
    skip: (key, cause) => skipped.push({ key, message: String(cause?.message ?? cause) }),
  });
  assert.deepEqual(calls, []);
  assert.ok(added.every(({ key }) => key === kitLintItem), JSON.stringify(added));
  return { added, skipped, variants: added.map(({ variant }) => variant) };
};
const changeFirst = (checked) => ({ ...checked, [Object.keys(checked)[FIRST_INDEX]]: OTHER_FINGERPRINT });
const emptyFiles = createEmptyRun();
const emptyTrackedFiles = createEmptyTrackedRun();

const causeCases = [
  [NO_MANIFEST, removeManifest, refuseRunFiles],
  [NO_FILES, linkManifest, emptyFiles],
  [CURRENT, writeCurrentRecord, runFiles],
];
const skipCases = [
  ['a settings read that stops', (root) => { placeRecord(root); breakSettings(root); }, runFiles, describeSettingsStop],
  ['a run-files read that stops', removeDeployment, refuseRunFiles, describeRunFilesStop],
  ['the kit lint files not placed', (root) => { removeDeployment(root); breakRecord(root); }, runFiles, (root) => ({ file: checkLintDeployment(root).stop, cause: NOTHING_ELSE_PATTERN }), recordNamePattern],
  ['a record that stops', (root) => { breakRecord(root); breakManifest(root); }, runFiles, (root) => ({ file: join(root, STATE_PATH), cause: JSON_PATTERN }), manifestNamePattern],
  ['a stopped manifest', breakManifest, runFiles, describeManifestStop],
  ['a linked manifest', linkManifest, runFiles, (root) => ({ file: join(root, PACKAGE_JSON), cause: /link|regular/i })],
  ['a version read that stops', (root) => { breakInstalledManifest(root); placeBunLockfile(root); }, runFiles, describeInstalledStop, BUN_PATTERN],
  ['a layout readLayout stops on', (root) => { placeRecord(root); placeBunLockfile(root); }, emptyTrackedFiles, describeBunStop, /take every tracked/i],
  ['an empty run over tracked files', placeRecord, emptyTrackedFiles, () => ({ cause: EMPTY_TRACKED_CAUSE })],
  ['a stopped suppressions entry', placeRecord, runFiles, (root) => ({ file: join(root, SUPPRESSIONS_PATH), cause: accessErrorPattern }), undefined, false],
];

describe('spec:kit-lint-adopt/S16 judgeProject causes, ordered skips and rendered advisor variants', () => {
  for (const [cause, prepare, files] of causeCases) {
    it(`judgeProject answers the worded cause ${cause} where nothing renders`, testProbe(async ({ judgeProject }, context) => {
      const root = copyProject(context);
      await prepare(root);
      assert.deepEqual(judge(judgeProject, { root, files }), { state: cause });
    }));
  }

  it('renders nothing without a package.json', testProbe(({ probeKitLint }, context) => {
    const root = copyProject(context);
    removeManifest(root);
    assert.deepEqual(renderProbe(probeKitLint, { root }), { added: [], skipped: [], variants: [] });
  }));

  for (const [label, prepare, files, describeStop, laterCause, excludesSuppressions = true] of skipCases) {
    it(`judgeProject states one skip for ${label} in precedence order`, testProbe(({ judgeProject }, context) => {
      const root = copyProject(context);
      prepare(root);
      const seams = { lstat: refuseSuppressions(root) };
      const answer = judge(judgeProject, { root, files, seams });
      assertStop(answer, { ...describeStop(root), state: SKIP });
      if (laterCause) assert.doesNotMatch(answer.stop, laterCause);
      if (excludesSuppressions) assert.doesNotMatch(answer.stop, suppressionsNamePattern);
    }));
  }

  it('ignores a suppressions-entry stop without a record', testProbe(({ judgeProject }, context) => {
    const root = copyProject(context);
    const answer = judge(judgeProject, { root, seams: { lstat: refuseSuppressions(root) } });
    assert.equal(answer.state, VARIANT);
    assert.equal(answer.variant, kitLintItem);
  }));

  for (const [label, prepare, files] of [
    ['a movable pin', writeMovablePin, runFiles],
    ['an unsupported TypeScript', placeUnsupportedTypescript, typescriptRunFiles],
  ]) {
    it(`renders kit-lint.lost over a record whose suppressions file does not stand, ahead of ${label}`, testProbe(({ probeKitLint, LOST_VARIANT: lostVariant }, context) => {
      const root = copyProject(context);
      placeRecord(root);
      prepare(root);
      assert.equal(lostVariant, VARIANTS.lost);
      const { variants, skipped } = renderProbe(probeKitLint, { root, files });
      assert.deepEqual(variants, [lostVariant]);
      assert.deepEqual(skipped, []);
    }));
  }

  it('renders kit-lint.versions over a needed movable pin, with its notice and the --migrate preview as its apply', testProbe(({ probeKitLint, judgeProject, VERSIONS_VARIANT: versionsVariant, KIT_LINT_BENEFITS: benefits }, context) => {
    const root = copyProject(context);
    const patterns = placeMovablePin(root);
    assert.equal(versionsVariant, VARIANTS.versions);
    const judgement = judge(judgeProject, { root });
    assert.equal(judgement.state, VARIANT);
    assert.equal(judgement.variant, versionsVariant);
    assert.deepEqual(judgement.survey.manifest, { state: READ_STATE, manifest: { name: FIXTURE_NAME } });
    const { added, skipped, variants } = renderProbe(probeKitLint, { root });
    assert.deepEqual(variants, [versionsVariant]);
    assert.deepEqual(skipped, []);
    const [{ what, detail, apply }] = added;
    assert.match(what, BELOW_LOWEST_PATTERN);
    assert.match(benefits[versionsVariant], BELOW_LOWEST_PATTERN);
    for (const pattern of patterns) assert.match(detail, pattern);
    assert.equal(apply, composeExpectedCommandLine([MIGRATE_FLAG], root));
  }));

  it('renders kit-lint.versions ahead of a changed record', testProbe(async ({ probeKitLint }, context) => {
    const root = copyProject(context);
    await writeCurrentRecord(root, changeFirst);
    writeMovablePin(root);
    assert.deepEqual(renderProbe(probeKitLint, { root }).variants, [VARIANTS.versions]);
  }));

  for (const missing of [false, true]) {
    it(`renders kit-lint with the adopt's preview line over no record (a needed pin missing: ${missing})`, testProbe(({ probeKitLint }, context) => {
      const root = copyProject(context);
      if (missing) removeNeededPin(root);
      const { added, skipped, variants } = renderProbe(probeKitLint, { root });
      assert.deepEqual(variants, [kitLintItem]);
      assert.deepEqual(skipped, []);
      assert.equal(added[FIRST_INDEX].apply, composeExpectedCommandLine([], root));
    }));
  }

  it('exports the stale variant named by the advisor', testProbe(({ STALE_VARIANT: staleVariant }) => {
    assert.equal(staleVariant, VARIANTS.stale);
  }));

  for (const [label, edit, prepare] of [
    ['a changed id', changeFirst, doNothing],
    ['a removed id', addRetiredIdentifier, doNothing],
    ['a missing needed pin', (checked) => checked, removeNeededPin],
  ]) {
    it(`renders kit-lint.stale with the refresh preview line over a record with ${label}`, testProbe(async ({ probeKitLint }, context) => {
      const root = copyProject(context);
      await writeCurrentRecord(root, edit);
      prepare(root);
      const { added, skipped, variants } = renderProbe(probeKitLint, { root });
      assert.deepEqual(variants, [VARIANTS.stale]);
      assert.deepEqual(skipped, []);
      assert.equal(added[FIRST_INDEX].apply, composeExpectedCommandLine([REFRESH_FLAG], root));
    }));
  }

  it('relays one skip with its notice, no item and no word of the movable plugin, over a needed unsupported TypeScript beside it', testProbe(({ probeKitLint }, context) => {
    const root = copyProject(context);
    const importPluginPin = selectImportPin();
    writeMovablePin(root, importPluginPin);
    const patterns = placeUnsupportedTypescript(root);
    const { added, skipped } = renderProbe(probeKitLint, { root, files: typescriptRunFiles });
    assert.deepEqual(added, []);
    assert.equal(skipped.length, EXPECTED_SKIP_COUNT);
    const [{ key, message }] = skipped;
    assert.equal(key, kitLintItem);
    for (const pattern of patterns) assert.match(message, pattern);
    assert.ok(!message.includes(importPluginPin.name), message);
  }));
});
