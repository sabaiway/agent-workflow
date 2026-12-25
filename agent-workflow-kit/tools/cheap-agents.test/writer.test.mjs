import assert from 'node:assert/strict';
import { renameSync } from 'node:fs';
import { describe, it } from 'node:test';
import { LINE_FEED } from '../../../scripts/testing/process-text/index.mjs';
import { formatResult, writeCheapAgents } from '../cheap-agents.mjs';
import {
  AUTHOR_FILE, AUTHOR_SECTION, BUNDLED_FILES, BUNDLED_SECTIONS, CHANGELOG_FILE, CHEAP_SECTION, CURRENT, DERIVED_FILE, DERIVED_REVIEW,
  EXECUTOR_AND_LENS_SETTINGS, EXECUTOR_FILE, EXECUTOR_SECTION, FALLBACK_FILE, KIT_FILES, LENS_FILE, LENS_SECTION, OWN_BODY, OWN_FILE, PLACE, PLANNED_FILES, REDERIVE, SECTION_DEFAULTS,
  SWEEP_FILE, TRIAGE_FILE, VEHICLE_SETTINGS,
  composeAgentPath, composePlannedBody, fillComponent, makeProject, mapActions, readAgentBody, readAgentFiles, readBundledBody, runWriter, writeAgentFile,
} from './harness.test.mjs';

const COMPONENT_ROWS = Object.freeze([
  Object.freeze({
    component: 'four sections, the author and the executors differing', vehicles: VEHICLE_SETTINGS,
    differingFiles: Object.freeze([AUTHOR_FILE, EXECUTOR_FILE, SWEEP_FILE, FALLBACK_FILE, DERIVED_FILE]), currentFiles: Object.freeze([LENS_FILE]),
  }),
  Object.freeze({
    component: 'four sections, the author and the executors absent', vehicles: VEHICLE_SETTINGS,
    differingFiles: Object.freeze([CHANGELOG_FILE, TRIAGE_FILE, LENS_FILE]), currentFiles: Object.freeze([DERIVED_FILE]),
  }),
  Object.freeze({
    component: 'no author and no cheap section, their files on the bundled bytes', vehicles: EXECUTOR_AND_LENS_SETTINGS,
    differingFiles: Object.freeze([TRIAGE_FILE]), currentFiles: Object.freeze([AUTHOR_FILE, CHANGELOG_FILE, EXECUTOR_FILE, LENS_FILE, FALLBACK_FILE, DERIVED_FILE]),
  }),
]);
const findAction = ({ differingFiles, currentFiles }, file) => {
  if (differingFiles.includes(file)) return REDERIVE;
  return currentFiles.includes(file) ? CURRENT : PLACE;
};
const findPlannedItem = (plan, file) => plan.filter(({ name }) => name === file).map(({ action, content }) => ({ action, content }));

const HIDDEN_NOTE_LEAD = 'hidden-mode note:';
const HIDDEN_NOTE_ROWS = Object.freeze([
  Object.freeze({ state: 'a dry run over a component not accepted prints none', placedFiles: Object.freeze([]), dryRun: true, noteCount: 0 }),
  Object.freeze({ state: 'an apply over a component not accepted prints one, though it is accepted after the write', placedFiles: Object.freeze([]), dryRun: false, noteCount: 1 }),
  Object.freeze({ state: 'an apply that places a missing file of an accepted component prints none', placedFiles: Object.freeze([CHANGELOG_FILE]), dryRun: false, noteCount: 0 }),
  Object.freeze({ state: 'an apply that writes nothing prints none', placedFiles: KIT_FILES, dryRun: false, noteCount: 0 }),
]);

describe('the writer by cells over every kit template kind (spec:carriers/S23)', () => {
  for (const row of COMPONENT_ROWS) {
    const { component, vehicles, differingFiles, currentFiles } = row;
    it(component, async (context) => {
      const root = makeProject(context, { review: DERIVED_REVIEW, vehicles });
      fillComponent(root, { vehicles, differingFiles, currentFiles });
      const preview = runWriter(root, true);
      const publishedPaths = [];
      const rename = (temporaryPath, target) => {
        publishedPaths.push(target);
        return renameSync(temporaryPath, target);
      };
      const applied = writeCheapAgents({ cwd: root, dryRun: false }, { rename });
      for (const file of PLANNED_FILES) {
        const action = findAction(row, file);
        const content = composePlannedBody(file, vehicles);
        await context.test(`${file}: ${action}, with the whole body of its own section or its default, never another section's`, () => {
          assert.deepEqual([findPlannedItem(preview.plan, file), findPlannedItem(applied.plan, file)], [[{ action, content }], [{ action, content }]]);
          assert.equal(readAgentBody(root, file), content);
        });
      }
      await context.test('only the placed and the differing files are written, a current one never with its own bytes', () =>
        assert.deepEqual(publishedPaths.toSorted(), PLANNED_FILES.filter((file) => !currentFiles.includes(file)).map((file) => composeAgentPath(root, file)).toSorted()));
      await context.test('no file beside the kit\'s is left, a copy of an earlier body included', () =>
        assert.deepEqual([applied.wrote, readAgentFiles(root)], [true, PLANNED_FILES.toSorted()]));
      await context.test('a second run finds every derived body current and writes nothing', () => {
        const writes = [];
        const repeated = writeCheapAgents({ cwd: root, dryRun: false }, { writeFile: (...argumentsList) => writes.push(argumentsList) });
        assert.deepEqual([repeated.wrote, mapActions(repeated.plan), writes], [false, PLANNED_FILES.map((file) => [file, CURRENT]), []]);
      });
    });
  }

  for (const { state, placedFiles, dryRun, noteCount } of HIDDEN_NOTE_ROWS) {
    it(`the hidden-mode note: ${state}`, (context) => {
      const root = makeProject(context);
      writeAgentFile(root, { file: OWN_FILE, body: OWN_BODY });
      fillComponent(root, { currentFiles: placedFiles });
      const lines = formatResult(runWriter(root, dryRun)).split(LINE_FEED);
      assert.equal(lines.filter((line) => line.startsWith(HIDDEN_NOTE_LEAD)).length, noteCount);
    });
  }
});

const SECTION_ROWS = Object.freeze([
  Object.freeze({ duty: 'the executor section moves executor.md alone of the bundled files, the author and the cheap agents on the bundled bytes', section: EXECUTOR_SECTION }),
  Object.freeze({ duty: 'the review-lens section moves review-lens.md alone, the author and the cheap agents on the bundled bytes', section: LENS_SECTION }),
  Object.freeze({ duty: 'the author section moves author.md alone', section: AUTHOR_SECTION }),
  Object.freeze({ duty: 'the cheap section moves the three cheap agents alone', section: CHEAP_SECTION }),
]);
const findChangedLines = (bundledBody, plannedBody) => {
  const bundledLines = bundledBody.split(LINE_FEED);
  const plannedLines = plannedBody.split(LINE_FEED);
  const longerLines = bundledLines.length > plannedLines.length ? bundledLines : plannedLines;
  return longerLines.map((line, index) => [bundledLines[index], plannedLines[index]]).filter(([bundledLine, plannedLine]) => bundledLine !== plannedLine);
};
const composeSectionChanges = (section) => {
  const bundled = SECTION_DEFAULTS[section];
  const configured = VEHICLE_SETTINGS[section];
  return [
    [`model: ${bundled.model}`, `model: ${configured.model}`],
    [`effort: ${bundled.effort}`, `effort: ${configured.effort}`],
  ];
};

describe('each file of the real bundle and its one settings section (spec:carriers/S31)', () => {
  for (const { duty, section } of SECTION_ROWS) {
    it(`${duty}, by its model line and its effort line and no third one`, (context) => {
      const vehicles = { [EXECUTOR_SECTION]: SECTION_DEFAULTS[EXECUTOR_SECTION], [section]: VEHICLE_SETTINGS[section] };
      const { plan } = runWriter(makeProject(context, { vehicles }), true);
      assert.deepEqual(
        plan.filter(({ name }) => name !== FALLBACK_FILE).map(({ name, content }) => [name, findChangedLines(readBundledBody(name), content)]),
        BUNDLED_FILES.map((file) => [file, BUNDLED_SECTIONS[file] === section ? composeSectionChanges(section) : []]),
      );
    });
  }
});
