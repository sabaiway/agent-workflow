import assert from 'node:assert/strict';
import { renameSync } from 'node:fs';
import { describe, it } from 'node:test';
import { LINE_FEED } from '../../../scripts/testing/process-text/index.mjs';
import { formatResult, writeCheapAgents } from '../cheap-agents.mjs';
import {
  AUTHOR_FILE, BUNDLED_FILES, CHANGELOG_FILE, CURRENT, DERIVED_FILE, DERIVED_REVIEW, EXECUTOR_FILE, LENS_FILE, OWN_BODY, OWN_FILE,
  PLACE, PLANNED_FILES, REDERIVE, SWEEP_FILE, TRIAGE_FILE,
  ageComponent, composeAgentPath, composeDerivedBody, composeDerivedLensBody, makeProject, mapActions, readAgentBody, readAgentFiles, readBundledBody,
  runWriter, writeAgentFile,
} from './harness.test.mjs';

const EXECUTOR_POSTURE = Object.freeze({ model: 'sonnet', effort: 'medium', fallback: 'opus' });
const LENS_POSTURE = Object.freeze({ model: 'haiku', effort: 'max' });
const POSTURED_PROJECT = Object.freeze({
  review: DERIVED_REVIEW,
  vehicles: Object.freeze({ executor: EXECUTOR_POSTURE, 'review-lens': LENS_POSTURE }),
});
const cellRows = Object.freeze([
  { cell: 'an absent cheap vehicle is placed with the bundled bytes', file: TRIAGE_FILE, action: PLACE, composeBody: () => readBundledBody(TRIAGE_FILE) },
  { cell: 'a differing cheap vehicle is written with the bundled bytes, not kept', file: SWEEP_FILE, action: REDERIVE, composeBody: () => readBundledBody(SWEEP_FILE) },
  { cell: 'a differing executor is written with its posture, not the bundled one', file: EXECUTOR_FILE, action: REDERIVE, composeBody: () => composeDerivedBody(EXECUTOR_FILE, EXECUTOR_POSTURE) },
  { cell: 'a differing review lens is written with its own posture, not the executor\'s', file: LENS_FILE, action: REDERIVE, composeBody: () => composeDerivedBody(LENS_FILE, LENS_POSTURE) },
  { cell: 'a differing roster-derived lens is written from its member, not from the lens posture', file: DERIVED_FILE, action: REDERIVE, composeBody: composeDerivedLensBody },
  { cell: 'a current cheap vehicle is left', file: CHANGELOG_FILE, action: CURRENT, composeBody: () => readBundledBody(CHANGELOG_FILE) },
  { cell: 'a current author is left', file: AUTHOR_FILE, action: CURRENT, composeBody: () => readBundledBody(AUTHOR_FILE) },
].map(Object.freeze));

const HIDDEN_NOTE_LEAD = 'hidden-mode note:';
const HIDDEN_NOTE_ROWS = Object.freeze([
  Object.freeze({ state: 'a dry run over a component not accepted prints none', placedFiles: Object.freeze([]), dryRun: true, noteCount: 0 }),
  Object.freeze({ state: 'an apply over a component not accepted prints one, though it is accepted after the write', placedFiles: Object.freeze([]), dryRun: false, noteCount: 1 }),
  Object.freeze({ state: 'an apply that places a missing file of an accepted component prints none', placedFiles: Object.freeze([CHANGELOG_FILE]), dryRun: false, noteCount: 0 }),
  Object.freeze({ state: 'an apply that writes nothing prints none', placedFiles: BUNDLED_FILES, dryRun: false, noteCount: 0 }),
]);

describe('the writer by cells over every kit template kind (spec:carriers/S23)', () => {
  it('each kit file is placed, written or left with the body the kit writes for it', async (context) => {
    const root = makeProject(context, POSTURED_PROJECT);
    ageComponent(root);
    await context.test('a dry run plans the action of every file, the current ones included', () =>
      assert.deepEqual(new Map(mapActions(runWriter(root, true).plan)), new Map(cellRows.map(({ file, action }) => [file, action]))));
    const publishedPaths = [];
    const rename = (temporaryPath, target) => {
      publishedPaths.push(target);
      return renameSync(temporaryPath, target);
    };
    const { wrote, plan } = writeCheapAgents({ cwd: root, dryRun: false }, { rename });
    const actions = new Map(mapActions(plan));
    for (const { cell, file, action, composeBody } of cellRows) {
      await context.test(cell, () => assert.deepEqual([actions.get(file), readAgentBody(root, file)], [action, composeBody()]));
    }
    await context.test('only the placed and the differing files are written, a current one never with its own bytes', () =>
      assert.deepEqual(publishedPaths.toSorted(), cellRows.filter(({ action }) => action !== CURRENT).map(({ file }) => composeAgentPath(root, file)).toSorted()));
    await context.test('no file beside the kit\'s is left, a copy of an earlier body included', () =>
      assert.deepEqual([wrote, readAgentFiles(root)], [true, [...PLANNED_FILES].sort()]));
    await context.test('a second run finds every derived body current and writes nothing', () => {
      const writes = [];
      const repeated = writeCheapAgents({ cwd: root, dryRun: false }, { writeFile: (...argumentsList) => writes.push(argumentsList) });
      assert.deepEqual([repeated.wrote, mapActions(repeated.plan), writes], [false, PLANNED_FILES.map((file) => [file, CURRENT]), []]);
    });
  });

  for (const { state, placedFiles, dryRun, noteCount } of HIDDEN_NOTE_ROWS) {
    it(`the hidden-mode note: ${state}`, (context) => {
      const root = makeProject(context);
      writeAgentFile(root, { file: OWN_FILE, body: OWN_BODY });
      for (const file of placedFiles) writeAgentFile(root, { file, body: readBundledBody(file) });
      const lines = formatResult(runWriter(root, dryRun)).split(LINE_FEED);
      assert.equal(lines.filter((line) => line.startsWith(HIDDEN_NOTE_LEAD)).length, noteCount);
    });
  }
});
