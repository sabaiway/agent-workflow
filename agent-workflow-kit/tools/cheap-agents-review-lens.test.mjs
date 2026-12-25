import assert from 'node:assert/strict';
import { cpSync, lstatSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { hermeticAdvisorDeps } from '../../scripts/testing/foreign-fixture.mjs';
import { makeTemporaryDirectory } from '../../scripts/testing/repository-builders/index.mjs';
import { snapshotTree } from '../../scripts/testing/tree-snapshot/index.mjs';
import { ORCHESTRATION } from '../references/scripts/shared/index.mjs';
import { writeFixtureText } from '../references/scripts/test-support/index.mjs';
import { CHEAP_AGENTS_BUNDLE, CHEAP_AGENTS_VEHICLES, WORKFLOW_STAMP, writeCheapAgents } from './cheap-agents.mjs';
import { readReviewLensPosture, reviewLensTemplate } from './cheap-agents-read.mjs';
import {
  AUTHOR_FILE, BUNDLED_OFFER, EARLIER_BODY, EXECUTOR_FILE, LENS_FILE, LENS_SECTION as LENS_VEHICLE_SECTION, OWN_BODY, OWN_FILE, REFUSED_EXIT, RUN_MODES,
  SECTION_DEFAULTS, SWEEP_FILE, TRIAGE_FILE, WORKING_DIRECTORY_FLAG,
  composeAgentPath, composePlannedBody, makeProject, makeSingleFileBundle, readBundledBody, runMain, writeAgentFile,
} from './cheap-agents.test/harness.test.mjs';
import { ITEM_LINE_CAP, WHATS, buildRecommendations } from './recommendations.mjs';
import { applySlot } from './write-lanes.mjs';

const DERIVED_FILE = 'review-lens-opus-xhigh.md';

const FILE_SOURCE = 'file';
const DEFAULT_SOURCE = 'default';
const EXACT_MODEL = 'claude-opus-5-6';
const EXACT_EFFORT = 'max';
const EXECUTOR_SECTION = Object.freeze({ model: 'sonnet', effort: 'medium', fallback: 'opus' });
const { [LENS_VEHICLE_SECTION]: lensDefaults } = SECTION_DEFAULTS;
const LENS_SECTION = Object.freeze({ model: EXACT_MODEL, effort: EXACT_EFFORT });
const LENS_SETTINGS = Object.freeze({ executor: EXECUTOR_SECTION, 'review-lens': LENS_SECTION });
const MALFORMED_SETTINGS = Object.freeze({
  executor: EXECUTOR_SECTION, 'review-lens': Object.freeze({ model: 'opus\ntools: Bash', effort: 'high' }),
});
const DERIVED_REVIEW = Object.freeze({ 'plan-execution': Object.freeze({ review: Object.freeze(['review-lens:opus:xhigh']) }) });

const derivationRows = Object.freeze([
  Object.freeze({ wrongCode: 'an exact id cut or put on another line', posture: Object.freeze({ ...LENS_SECTION, source: FILE_SOURCE }) }),
  Object.freeze({ wrongCode: 'a byte of the bundled body moved by the defaults', posture: Object.freeze({ ...lensDefaults, source: DEFAULT_SOURCE }) }),
]);
const postureRows = Object.freeze([
  Object.freeze({ wrongCode: 'no settings file read as a refusal', posture: Object.freeze({ ...lensDefaults, source: DEFAULT_SOURCE }) }),
  Object.freeze({ wrongCode: 'the executor section or the defaults taken for the lens section', settings: LENS_SETTINGS, posture: Object.freeze({ ...LENS_SECTION, source: FILE_SOURCE }) }),
]);

const STOP_MESSAGE = '[agent-workflow-kit] docs/ai/vehicles.json: review-lens.model must be a bare token — the agents writer cannot derive the kit agent files — nothing is placed';
describe('the bundled review lens follows its posture (spec:review-roster/S17)', () => {
  for (const { wrongCode, posture } of derivationRows) {
    it(`the derived body is the bundled one with the two lines of the posture, never ${wrongCode}`, () => {
      const { name, content } = reviewLensTemplate(posture);
      assert.deepEqual([name, content], [LENS_FILE, composePlannedBody(LENS_FILE, { [LENS_VEHICLE_SECTION]: posture })]);
    });
  }

  it('a bundle without the lens is refused, never derived from another template', (context) => {
    assert.throws(() => reviewLensTemplate(lensDefaults, { bundleDir: makeSingleFileBundle(context) }), { code: CHEAP_AGENTS_BUNDLE });
  });

  for (const { wrongCode, settings, posture } of postureRows) {
    it(`the posture of the project carries its source, never ${wrongCode}`, (context) =>
      assert.deepEqual(readReviewLensPosture(makeProject(context, { vehicles: settings })), { posture, reason: null }));
  }

  for (const { mode, dryRun, flag } of RUN_MODES) {
    it(`${mode} over a malformed lens section stops naming the kit agent files, never two of them, with nothing placed`, (context) => {
      const root = makeProject(context, { vehicles: MALFORMED_SETTINGS });
      writeAgentFile(root, { file: LENS_FILE, body: EARLIER_BODY });
      const tree = snapshotTree(root);
      assert.throws(() => writeCheapAgents({ cwd: root, dryRun }), { code: CHEAP_AGENTS_VEHICLES, message: STOP_MESSAGE });
      assert.deepEqual(runMain([flag, WORKING_DIRECTORY_FLAG, root]), { exit: REFUSED_EXIT, output: [], errors: [STOP_MESSAGE] });
      assert.deepEqual(snapshotTree(root), tree);
    });
  }
});

const AGENTS_KEY = 'agents';
const OFFER_VARIANT = 'agents';
const KIT_VARIANT = 'agents.not-current';
const RETIRED_VARIANT = 'agents.lens-rederive';
const HARNESS_LANE = 'harness';
const KIT_LANE = 'kit';
const LINUX = 'linux';
const EARLIER_STAMP = '0.0.1';
const WIDEST_COUNT = '999';
const OFFER_WITHOUT_AUTHOR = '5 bundled subagent vehicle(s) not current (Claude Code) — 4 read-only, 0 author, 1 full-tool executor; the apply PREVIEWS first';
const composeKitText = (count) => `${count} kit agent file(s) in .claude/agents/ not current — each is written with the body the kit writes for it, with no question`;
const toolsDirectory = import.meta.dirname;
const composeSlot = (variant, root) => applySlot(variant, { toolsDir: toolsDirectory, root, env: {}, home: root, platform: LINUX });
const composeFollowUp = (root) =>
  `hidden-mode deployments only: after the --apply the preview prints, run node ${join(toolsDirectory, 'hide-footprint.mjs')} --dir ${root} --reconcile so the placed .claude/agents/ stays invisible to git status`;

const readAgentsKey = (root, dependencies = {}) => {
  const { items, skips } = buildRecommendations({ cwd: root, deps: { ...hermeticAdvisorDeps(root), ...dependencies } });
  return {
    items: items.filter(({ key }) => key === AGENTS_KEY).map(({ variant, lane, what, detail, check, apply }) => ({ variant, lane, what, detail, check, apply })),
    skipReasons: skips.filter(({ key }) => key === AGENTS_KEY).map(({ reason }) => reason),
  };
};
const ageStamp = (root) => writeFixtureText(root, { relativePath: WORKFLOW_STAMP, text: EARLIER_STAMP });
const removeDerivedLens = (root) => rmSync(composeAgentPath(root, DERIVED_FILE));

const offerRows = Object.freeze([
  Object.freeze({ state: 'a current author is not counted, nor is a planned file the kit does not bundle', authorBody: readBundledBody(AUTHOR_FILE), what: OFFER_WITHOUT_AUTHOR }),
  Object.freeze({ state: 'a differing author is counted not current', authorBody: EARLIER_BODY, what: BUNDLED_OFFER }),
]);

const notCurrentRows = Object.freeze([
  Object.freeze({
    state: 'an absent executor is the one file named', count: 1, detail: 'writes: .claude/agents/executor.md',
    prepare: (root) => rmSync(composeAgentPath(root, EXECUTOR_FILE)),
  }),
  Object.freeze({
    state: 'differing files of every kind are all counted and named, the executor and both lenses among them', count: 4,
    detail: 'writes: .claude/agents/executor.md, .claude/agents/mechanical-sweep.md, .claude/agents/review-lens.md, .claude/agents/review-lens-opus-xhigh.md',
    prepare: (root) => [EXECUTOR_FILE, SWEEP_FILE, LENS_FILE, DERIVED_FILE].forEach((file) => writeAgentFile(root, { file, body: EARLIER_BODY })),
  }),
]);

const currentRows = Object.freeze([
  Object.freeze({ state: 'a current component', prepare: () => undefined }),
  Object.freeze({ state: 'a current component under a stale stamp', prepare: ageStamp }),
]);

const deviceStatus = Object.freeze({
  isCharacterDevice: () => true, isBlockDevice: () => false, isFIFO: () => false, isSocket: () => false,
  isSymbolicLink: () => false, isDirectory: () => false, isFile: () => false,
});
const makeDeviceDependencies = (root) => ({
  lstat: (path, ...options) => (path === composeAgentPath(root, TRIAGE_FILE) ? deviceStatus : lstatSync(path, ...options)),
});
const skipRows = Object.freeze([
  Object.freeze({
    state: 'a character device at a kit agent path is named, never read as absent',
    prepare: () => undefined, makeDependencies: makeDeviceDependencies, reasonPattern: /\.claude\/agents\/gate-triage\.md/u,
  }),
  Object.freeze({
    state: 'a symlink at a derived lens path is named, never offered as a file to write',
    prepare: (root) => {
      removeDerivedLens(root);
      symlinkSync(join(root, ORCHESTRATION), composeAgentPath(root, DERIVED_FILE));
    },
    reasonPattern: /\.claude\/agents\/review-lens-opus-xhigh\.md/u,
  }),
  Object.freeze({
    state: 'a stale stamp beside a planned file asks for the upgrade first, never for an apply that would refuse',
    prepare: (root) => {
      removeDerivedLens(root);
      ageStamp(root);
    },
    reasonPattern: /run \/agent-workflow-kit upgrade first/u,
  }),
]);

const PLACEHOLDER_PATTERN = /\{[A-Za-z]+\}/gu;

describe('the agents key by its state table (spec:carriers/S26)', () => {
  const acceptedProject = makeProject({ after }, { review: DERIVED_REVIEW, vehicles: LENS_SETTINGS });
  writeCheapAgents({ cwd: acceptedProject, dryRun: false });
  const copyAcceptedProject = (context) => {
    const root = makeTemporaryDirectory(context);
    cpSync(acceptedProject, root, { recursive: true });
    return root;
  };

  for (const { state, authorBody, what } of offerRows) {
    it(`a component not accepted renders the offer: ${state}`, (context) => {
      const root = makeProject(context);
      writeAgentFile(root, { file: OWN_FILE, body: OWN_BODY });
      if (authorBody !== undefined) writeAgentFile(root, { file: AUTHOR_FILE, body: authorBody });
      const { check, apply } = composeSlot(OFFER_VARIANT, root);
      assert.deepEqual(readAgentsKey(root), {
        items: [{ variant: OFFER_VARIANT, lane: HARNESS_LANE, what, detail: composeFollowUp(root), check, apply }], skipReasons: [],
      });
    });
  }

  for (const { state, count, detail, prepare } of notCurrentRows) {
    it(`an accepted component renders the kit item alone, with no hidden-mode follow-up: ${state}`, (context) => {
      const root = copyAcceptedProject(context);
      prepare(root);
      const { check, apply } = composeSlot(KIT_VARIANT, root);
      assert.deepEqual(readAgentsKey(root), {
        items: [{ variant: KIT_VARIANT, lane: KIT_LANE, what: composeKitText(count), detail, check, apply }], skipReasons: [],
      });
    });
  }

  for (const { state, prepare } of currentRows) {
    it(`${state} renders nothing, neither an item nor a skip`, (context) => {
      const root = copyAcceptedProject(context);
      prepare(root);
      assert.deepEqual(readAgentsKey(root), { items: [], skipReasons: [] });
    });
  }

  for (const { state, prepare, makeDependencies, reasonPattern } of skipRows) {
    it(`one stated skip and no item: ${state}`, (context) => {
      const root = copyAcceptedProject(context);
      prepare(root);
      const { items, skipReasons: [reason, ...otherReasons] } = readAgentsKey(root, makeDependencies?.(root));
      assert.deepEqual([items, otherReasons], [[], []]);
      assert.match(reason, reasonPattern);
    });
  }

  it('the not-current text fits one item line at its widest count, never dropped for its length', () =>
    assert.ok(WHATS[KIT_VARIANT].replace(PLACEHOLDER_PATTERN, WIDEST_COUNT).length <= ITEM_LINE_CAP));

  it('the retired lens text is no key of the texts', () => assert.equal(Object.hasOwn(WHATS, RETIRED_VARIANT), false));
});
