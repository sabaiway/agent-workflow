import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolve } from 'node:path';
import { HOOK_FILE_REL } from '../gate-hook.mjs';
import { SETTINGS_FILE, UNIVERSAL_READONLY_ALLOWLIST } from '../velocity-profile.mjs';
import {
  ABSENT, APPLY_FLAG, CURRENT, DIFFERING, EMPTY, LF, MALFORMED_TEXT, PREVIEW_FLAG, STOP, SUCCESS, assertSubjects,
  localEntries, makeProject, makeSettings, snapshotTree, writeFixture,
} from './harness.test.mjs';

const adviceKey = 'gate-hook.not-current';
const previewSubjects = [/may[^.\n]*(?:written|added)[^.\n]*(?:hand|yourself)/iu,
  /(?:takes?[^.\n]*(?:configuration|settings)[^.\n]*away|remov\w*[^.\n]*(?:configuration|settings)|configuration[^.\n]*(?:taken away|removed))/iu,
  /core-seeds[^\n]*recommendations\.md|recommendations\.md[^\n]*core-seeds/iu];
const kitRoot = resolve(import.meta.dirname, '..', '..');
const repeatedFigures = [/2\.1\.334/u, /\b1[167]\b/u, /at least/iu, /git check-ignore/u];
const stopCases = [[], [PREVIEW_FLAG], [APPLY_FLAG]];
const stripEntryLines = (stdout) => stdout.split(LF)
  .map((line) => UNIVERSAL_READONLY_ALLOWLIST.reduce((remaining, entry) => remaining.replaceAll(entry, EMPTY), line))
  .join(LF);
const previewCases = [
  { name: 'unwired', wired: false, hook: DIFFERING, hookPlanned: false },
  { name: 'wired current', wired: true, hook: CURRENT, hookPlanned: false },
  { name: 'wired old', wired: true, hook: DIFFERING, hookPlanned: true },
  { name: 'wired absent', wired: true, hook: ABSENT, hookPlanned: true },
];
const nothingCases = [false, true].flatMap((localPresent) => [false, true].flatMap((wired) =>
  [CURRENT, DIFFERING, ABSENT].map((hook) => ({ localPresent, wired, hook }))));
const oneFinalLineEnd = /[^\n]\n$/u;
const assertSuccess = (answer) => {
  assert.equal(answer.code, SUCCESS, answer.stderr);
  assert.equal(answer.stderr, EMPTY);
  assert.match(answer.stdout, oneFinalLineEnd);
};

describe('spec:core-seeds/S12 previews name only the planned changes and point to the posture note', () => {
  for (const cell of previewCases) {
    it(cell.name, async (testContext) => {
      const { runCoreSeeds } = await import('./run.mjs');
      const { root } = makeProject(testContext, {
        project: makeSettings({ allow: UNIVERSAL_READONLY_ALLOWLIST, wired: cell.wired }), hook: cell.hook,
      });
      const before = snapshotTree(root);
      const context = { workingDirectory: root };
      const preview = runCoreSeeds([], context);
      assertSuccess(preview);
      assert.deepEqual(runCoreSeeds([PREVIEW_FLAG], context), preview);
      assertSubjects(preview.stdout, [...UNIVERSAL_READONLY_ALLOWLIST, ...previewSubjects]);
      assert.equal(preview.stdout.includes(HOOK_FILE_REL), cell.hookPlanned);
      const prose = stripEntryLines(preview.stdout.replaceAll(root, EMPTY).replaceAll(kitRoot, EMPTY));
      for (const figure of repeatedFigures) assert.doesNotMatch(prose, figure);
      assert.deepEqual(snapshotTree(root), before);
    });
  }
  for (const commandArguments of stopCases) {
    it(`a stop answers its code and its file: ${JSON.stringify(commandArguments)}`, async (testContext) => {
      const { runCoreSeeds } = await import('./run.mjs');
      const { root, projectPath } = makeProject(testContext);
      writeFixture(projectPath, MALFORMED_TEXT);
      const before = snapshotTree(root);
      const answer = runCoreSeeds(commandArguments, { workingDirectory: root });
      assert.deepEqual([answer.code, answer.stdout], [STOP, EMPTY]);
      assert.match(answer.stderr, oneFinalLineEnd);
      assertSubjects(answer.stderr, [SETTINGS_FILE]);
      assert.deepEqual(snapshotTree(root), before);
    });
  }
  for (const cell of nothingCases) {
    it(`nothing: local=${cell.localPresent} wired=${cell.wired} ${cell.hook}`, async (testContext) => {
      const { runCoreSeeds } = await import('./run.mjs');
      const { root } = makeProject(testContext, {
        project: makeSettings({ wired: cell.wired }),
        local: makeSettings({ allow: cell.localPresent ? localEntries : [] }), hook: cell.hook,
      });
      const before = snapshotTree(root);
      for (const commandArguments of [[], [APPLY_FLAG]]) {
        const answer = runCoreSeeds(commandArguments, { workingDirectory: root });
        assertSuccess(answer);
        assert.match(answer.stdout, /nothing to remove/iu);
        assert.equal(answer.stdout.includes(adviceKey), cell.wired && !cell.localPresent && cell.hook !== CURRENT);
        assert.deepEqual(snapshotTree(root), before);
      }
    });
  }
});
