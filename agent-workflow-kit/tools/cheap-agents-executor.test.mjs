import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import {
  AGENTS_DIR, CLAUDE_DIR, EXECUTOR_VEHICLE_REL, WORKFLOW_STAMP, EXPECTED_WORKFLOW_VERSION,
  CHEAP_AGENTS_BUNDLE, CHEAP_AGENTS_SYMLINK, preflightCheapAgents, readBundledAgents,
  surveyExecutorVehicle, writeCheapAgents, formatResult, main,
} from './cheap-agents.mjs';

import {
  readExecutorPosture, executorVehicleSpec, deriveExecutorBody, executorTemplate,
  CHEAP_AGENTS_VEHICLES, readReviewLensPosture, reviewLensTemplate,
} from './cheap-agents-read.mjs';

import { fileLine } from './distribution-files/index.mjs';
import { escapeRegExp } from './repo-lex.mjs';
import { normalizeWhitespace } from '../test/mode-doc-harness.test.mjs';

const SETTINGS_PATH = 'docs/ai/vehicles.json';
const CONFIGURATION_PATH = 'docs/ai/orchestration.json';
const ACCESS_DENIED = 'EACCES';
const SYMBOLIC_LINK = 'symlink';
const READ_FAILURE = 'read';
const JSON_FAILURE = 'json';
const REGULAR_FILE = 'file';
const DIRECTORY = 'directory';
const STATUS_FAILURE = 'lstat';
const LSTAT_EVENT = 'lstat';
const READ_EVENT = 'read';
const EVENT_SEPARATOR = ':';
const RE_DERIVE = 're-derive';
const ALREADY_CURRENT = 'already-current';
const PLACE = 'place';
const UNUSABLE = 'unusable';
const NOT_A_DIRECTORY_TEXT = 'Not a directory\n';
const EXECUTOR_NAME = 'executor.md';
const EXECUTOR_STEM = 'executor';
const REVIEW_LENS_NAME = 'review-lens.md';
const DRY_RUN_MODES = [true, false];
const APPLY_MODES = [false, true];
const BROKEN_CONFIGURATION_MODES = [false, true];
const UNICODE_FLAG = 'u';
const MULTILINE_UNICODE_FLAG_TEXT = 'mu';
const LINE_FEED = '\n';
const EMPTY_TEXT = '';
const PATH_SEPARATOR = '/';
const CURRENT_FOLDER = '.';
const TEXT_ENCODING = 'utf8';
const DIRECTORY_LINK = 'dir';
const CWD_ARGUMENT = '--cwd';
const DRY_RUN_ARGUMENT = '--dry-run';
const APPLY_ARGUMENT = '--apply';
const EXECUTOR_ARGUMENT = '--executor';
const HELP_ARGUMENT = '--help';
const UNKNOWN_EXECUTOR_LINE = `unknown argument: ${EXECUTOR_ARGUMENT}`;
const SUCCESS_EXIT = 0;
const FAILURE_EXIT = 1;
const USAGE_EXIT = 2;
const SINGLE_ERROR_COUNT = 1;
const SINGLE_PLAN_ENTRY_COUNT = 1;
const SINGLE_POSTURE_LINE_COUNT = 1;
const MISSING = 'missing';
const PLACED = 'placed';
const CUSTOMIZED = 'customized';
const DERIVED = 'derived';
const FULL_TOOL_ACCESS = 'full';
const WRITTEN_VERB = 'written';
const DRY_VERB = 'would be written';
const EXPECTED_VEHICLES_CODE = 'CHEAP_AGENTS_VEHICLES';
const DENIED_MESSAGE = 'denied';
const MKDIR_CALL = 'mkdir';
const WRITE_FILE_CALL = 'writeFile';
const PROJECT_PREFIX = 'cheap-agents-executor-';
const OUTER_PREFIX = 'cheap-agents-root-';
const BUNDLE_FOLDER = 'bundle';
const OTHER_TEMPLATE_FILE = 'other.md';
const OTHER_TEMPLATE_TEXT = 'Other template\n';
const LINKED_FOLDER = 'linked';
const SHARED_FILE = 'shared.md';
const KEPT_FILE = 'kept.md';
const LINK_NAME = 'link';
const PARENT_LINK = 'parent';
const PROJECT_FOLDER = 'project';
const ABSENT_FOLDER = 'absent';
const MODEL_PREFIX = 'model: ';
const EFFORT_PREFIX = 'effort: ';
const HAIKU_MODEL = 'haiku';
const CUSTOMIZED_PREFIX = 'Customized ';
const SET_IN_PHRASE = 'set in';
const UNREADABLE_PHRASE = 'unreadable';
const ROOT_REFUSAL_PHRASE = 'root symlink refusing write through';
const NOT_A_DIRECTORY_PHRASE = 'unreadable ENOTDIR';
const WOULD_PLACE_PHRASE = 'would place';
const BUNDLED_EXECUTOR_MESSAGE = 'bundled executor exists';
const FILE_LINE_MESSAGE = 'fileLine of the index';
const POSTURE_KEYS = ['model', 'effort', 'fallback'];
const MODEL_LINE = /^model:.*$/mu;
const EFFORT_LINE = /^effort:.*$/mu;
const FALLBACK_LINE = /^fallback:/mu;
const WORD_PATTERN = /[A-Za-z0-9_]+(?:[.-][A-Za-z0-9_]+)*/gu;
const POSTURE_LINE_PATTERN = /^executor posture:/u;
const EXECUTOR_LINE_PATTERN = /^executor is\b/u;
const APPLY_LINE_PATTERN = /^to apply, run exactly: node\b/u;
const ATTRIBUTION_PATTERN = /hand edit|\b(?:you|user) edited\b/iu;
const DRY_RUN_PATTERN = /DRY RUN/u;
const settingsPathPattern = new RegExp(`\\b${escapeRegExp(SETTINGS_PATH)}\\b`, UNICODE_FLAG);
const NAME_PREFIX = 'name: ';
const BULLET_LEAD = '  - ';
const executorNamePattern = new RegExp(`^${NAME_PREFIX}${EXECUTOR_STEM}$`, MULTILINE_UNICODE_FLAG_TEXT);
const executorArgumentPattern = new RegExp(`${escapeRegExp(EXECUTOR_ARGUMENT)}\\b`, UNICODE_FLAG);
const DEFAULT_POSTURE = { model: 'opus', effort: 'high', fallback: 'sonnet', source: 'default' };
const FILE_POSTURE = { model: 'sonnet', effort: 'medium', fallback: 'opus', source: REGULAR_FILE };
const settingsText = JSON.stringify({ executor: { model: FILE_POSTURE.model, effort: FILE_POSTURE.effort, fallback: FILE_POSTURE.fallback } });
const settingsModes = [undefined, settingsText];
const MALFORMED = '{ not json';
const TOOLS_LINE = `tools: Read, Bash${LINE_FEED}`;
const CUSTOM = `---${LINE_FEED}${NAME_PREFIX}${EXECUTOR_STEM}${LINE_FEED}${TOOLS_LINE}---${LINE_FEED}Hand edit${LINE_FEED}`;
const INVALID = 'Hand edit without frontmatter\n';
const LENS_MODEL = 'opus';
const LENS_EFFORT = 'xhigh';
const LENS_NAME = `review-lens-${LENS_MODEL}-${LENS_EFFORT}.md`;
const REVIEW = { 'plan-execution': { review: [`review-lens:${LENS_MODEL}:${LENS_EFFORT}`] } };
const lensModelPattern = new RegExp(`^${MODEL_PREFIX}${LENS_MODEL}$`, MULTILINE_UNICODE_FLAG_TEXT);
const lensEffortPattern = new RegExp(`^${EFFORT_PREFIX}${LENS_EFFORT}$`, MULTILINE_UNICODE_FLAG_TEXT);
const VEHICLE_LEAD = `${BULLET_LEAD}${EXECUTOR_VEHICLE_REL}:`;
const composeDerivedLine = (verb) => `${EXECUTOR_VEHICLE_REL}: differs from the body derived from the vehicle settings — ${verb} with that body; its model and effort are set in ${SETTINGS_PATH}`;
const derivedReports = { written: composeDerivedLine(WRITTEN_VERB), dry: composeDerivedLine(DRY_VERB) };
const makeTemporaryRoot = (context, prefix) => {
  const root = mkdtempSync(join(tmpdir(), prefix));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
};
const makeProject = (context, { settings, review = {} } = {}) => {
  const root = makeTemporaryRoot(context, PROJECT_PREFIX);
  mkdirSync(join(root, dirname(SETTINGS_PATH)), { recursive: true });
  writeFileSync(join(root, WORKFLOW_STAMP), `${EXPECTED_WORKFLOW_VERSION}${LINE_FEED}`);
  writeFileSync(join(root, CONFIGURATION_PATH), JSON.stringify(review));
  if (settings !== undefined) writeFileSync(join(root, SETTINGS_PATH), settings);
  return root;
};
const makeProjectSource = (context, prepare) => {
  const baselines = new Map();
  return (options = {}) => {
    const optionsKey = JSON.stringify(options);
    if (!baselines.has(optionsKey)) {
      const baseline = makeProject(context, options);
      prepare?.(baseline);
      baselines.set(optionsKey, baseline);
    }
    const projectCopy = makeTemporaryRoot(context, PROJECT_PREFIX);
    cpSync(baselines.get(optionsKey), projectCopy, { recursive: true });
    return projectCopy;
  };
};
const placeExecutor = (root, content) => {
  mkdirSync(join(root, AGENTS_DIR), { recursive: true });
  writeFileSync(join(root, EXECUTOR_VEHICLE_REL), content);
};
const readExecutor = (root) => readFileSync(join(root, EXECUTOR_VEHICLE_REL), TEXT_ENCODING);
const readBundledExecutor = () => {
  const executor = readBundledAgents().find((item) => item.name === EXECUTOR_NAME);
  assert.ok(executor, BUNDLED_EXECUTOR_MESSAGE);
  return executor.content;
};
const findExecutor = (placement) => placement.plan.find((item) => item.name === EXECUTOR_NAME);
const splitWords = (text) => String(text).match(WORD_PATTERN) ?? [];
const assertWords = (actual, expectedPhrase) => {
  const words = splitWords(actual);
  for (const word of splitWords(expectedPhrase)) assert.ok(words.includes(word), `missing word ${word}: ${actual}`);
};
const assertSettingsReason = (actual, expectedPhrase) => {
  assert.match(actual, settingsPathPattern);
  assertWords(actual, expectedPhrase);
};
const composeEvent = (kind, path) => `${kind}${EVENT_SEPARATOR}${path}`;
const traceReads = (overrides = {}) => {
  const events = [];
  return { events, dependencies: {
    lstat: (path) => { events.push(composeEvent(LSTAT_EVENT, path)); return (overrides.lstat ?? lstatSync)(path); },
    readFile: (path, encoding) => { events.push(composeEvent(READ_EVENT, path)); return (overrides.readFile ?? readFileSync)(path, encoding); },
  } };
};
const denyPath = (target, fallback) => (path, ...argumentsList) => {
  if (path === target) throw Object.assign(new Error(DENIED_MESSAGE), { code: ACCESS_DENIED });
  return fallback(path, ...argumentsList);
};
const makeOuter = (context) => makeTemporaryRoot(context, OUTER_PREFIX);
const assertTargetKept = ({ kind, target, project, kept }) => {
  assert.equal(readFileSync(kept, TEXT_ENCODING), CUSTOM);
  if (kind === READ_FAILURE) return assert.equal(readExecutor(project), CUSTOM);
  assert.equal(kind === SYMBOLIC_LINK ? lstatSync(target).isSymbolicLink() : lstatSync(target).isDirectory(), true);
};
const runMain = (argumentsList, dependencies = {}) => {
  const output = [];
  const errors = [];
  const exit = main(argumentsList, { ...dependencies, log: (line) => output.push(line), errlog: (line) => errors.push(line) });
  return { exit, output, errors };
};
const assertPostureReport = (placement, posture) => {
  assert.deepEqual(placement.posture, posture);
  const lines = formatResult(placement).split(LINE_FEED);
  const postureLines = lines.filter((line) => POSTURE_LINE_PATTERN.test(line));
  assert.equal(postureLines.length, SINGLE_POSTURE_LINE_COUNT);
  const executorLine = lines.findIndex((line) => EXECUTOR_LINE_PATTERN.test(line));
  assert.ok(executorLine >= 0 && lines.indexOf(postureLines[0]) > executorLine);
  for (const key of POSTURE_KEYS) assert.match(postureLines[0], new RegExp(`\\b${key}=${posture[key]}\\b`, UNICODE_FLAG));
  assert.match(postureLines[0], new RegExp(`\\(source: ${posture.source}\\)`, UNICODE_FLAG));
  assertSettingsReason(postureLines[0], SET_IN_PHRASE);
};

it('spec:executor-vehicle/S1 derives only the model and effort from the resolved posture', (context) => {
  for (const [settings, expectedPosture] of [[undefined, DEFAULT_POSTURE], [settingsText, FILE_POSTURE]]) {
    const root = makeProject(context, { settings });
    const postureAnswer = readExecutorPosture(root);
    assert.deepEqual(postureAnswer, { posture: expectedPosture, reason: null });
    const { posture } = postureAnswer;
    const bundled = readBundledExecutor();
    const expectedBody = bundled.replace(MODEL_LINE, `${MODEL_PREFIX}${posture.model}`).replace(EFFORT_LINE, `${EFFORT_PREFIX}${posture.effort}`);
    assert.deepEqual(executorVehicleSpec(posture), {
      stem: EXECUTOR_STEM, template: EXECUTOR_STEM, model: posture.model, effort: posture.effort, tools: FULL_TOOL_ACCESS, derived: true,
    });
    const body = deriveExecutorBody(bundled, posture);
    assert.equal(body, expectedBody);
    assert.match(body, executorNamePattern);
    assert.doesNotMatch(body, FALLBACK_LINE);
    if (settings === undefined) assert.equal(body, bundled);
    assert.deepEqual(executorTemplate(posture), { name: EXECUTOR_NAME, content: expectedBody, rederive: true });
    const bundleDirectory = join(root, BUNDLE_FOLDER);
    mkdirSync(bundleDirectory);
    writeFileSync(join(bundleDirectory, OTHER_TEMPLATE_FILE), OTHER_TEMPLATE_TEXT);
    assert.throws(() => executorTemplate(posture, { bundleDir: bundleDirectory }), { code: CHEAP_AGENTS_BUNDLE });
  }
  const unreadable = readExecutorPosture(makeProject(context, { settings: MALFORMED }));
  assert.equal(unreadable.posture, null);
  assertSettingsReason(unreadable.reason, UNREADABLE_PHRASE);
});

it('spec:executor-vehicle/S2 surveys directories before settings and derived bytes', (context) => {
  const takeProject = makeProjectSource(context);
  for (const settings of settingsModes) {
    const root = takeProject({ settings });
    const { posture } = readExecutorPosture(root);
    assert.deepEqual(surveyExecutorVehicle(root), { state: MISSING, reason: null, rel: EXECUTOR_VEHICLE_REL });
    placeExecutor(root, executorTemplate(posture).content);
    const { events, dependencies } = traceReads();
    assert.deepEqual(surveyExecutorVehicle(root, dependencies), { state: PLACED, reason: null, rel: EXECUTOR_VEHICLE_REL });
    const surveyedPaths = [CLAUDE_DIR, AGENTS_DIR, SETTINGS_PATH];
    assert.deepEqual(events.slice(0, surveyedPaths.length), surveyedPaths.map((relativePath) => composeEvent(LSTAT_EVENT, join(root, relativePath))));
    const placedRead = events.indexOf(composeEvent(READ_EVENT, join(root, EXECUTOR_VEHICLE_REL)));
    const settingsEvent = events.indexOf(composeEvent(settings === undefined ? LSTAT_EVENT : READ_EVENT, join(root, SETTINGS_PATH)));
    assert.ok(settingsEvent >= 0 && placedRead > settingsEvent);
  }
  for (const [settings, content] of settingsModes.flatMap((settings) =>
    [CUSTOM, CUSTOM.replace(TOOLS_LINE, EMPTY_TEXT)].map((content) => [settings, content]))) {
    const root = takeProject({ settings });
    placeExecutor(root, content);
    assert.deepEqual(surveyExecutorVehicle(root), { state: CUSTOMIZED, reason: null, rel: EXECUTOR_VEHICLE_REL });
  }
  for (const [ancestor, kind] of [CLAUDE_DIR, AGENTS_DIR].flatMap((ancestor) => [SYMBOLIC_LINK, REGULAR_FILE].map((kind) => [ancestor, kind]))) {
    const root = takeProject({ settings: MALFORMED });
    const blocked = join(root, ancestor);
    mkdirSync(dirname(blocked), { recursive: true });
    if (kind === SYMBOLIC_LINK) {
      const target = join(root, LINKED_FOLDER);
      mkdirSync(target);
      symlinkSync(target, blocked, DIRECTORY_LINK);
    } else writeFileSync(blocked, NOT_A_DIRECTORY_TEXT);
    const { events, dependencies } = traceReads();
    const surveyAnswer = surveyExecutorVehicle(root, dependencies);
    assert.equal(surveyAnswer.state, UNUSABLE);
    assert.throws(() => preflightCheapAgents({ cwd: root }), (error) => {
      assert.equal(error.code, CHEAP_AGENTS_SYMLINK);
      assert.deepEqual(splitWords(surveyAnswer.reason), splitWords(error.message));
      return true;
    });
    const ancestors = ancestor === CLAUDE_DIR ? [CLAUDE_DIR] : [CLAUDE_DIR, AGENTS_DIR];
    assert.deepEqual(events, ancestors.map((relativePath) => composeEvent(LSTAT_EVENT, join(root, relativePath))));
  }
  for (const [failure, content] of [JSON_FAILURE, READ_FAILURE].flatMap((failure) => [undefined, CUSTOM].map((content) => [failure, content]))) {
    const root = takeProject({ settings: failure === JSON_FAILURE ? MALFORMED : settingsText });
    if (content !== undefined) placeExecutor(root, content);
    const overrides = failure === READ_FAILURE ? { readFile: denyPath(join(root, SETTINGS_PATH), readFileSync) } : {};
    const expectedPostureAnswer = readExecutorPosture(root, overrides);
    assert.equal(expectedPostureAnswer.posture, null);
    const { events, dependencies } = traceReads(overrides);
    const surveyAnswer = surveyExecutorVehicle(root, dependencies);
    assert.equal(surveyAnswer.state, UNUSABLE);
    assert.equal(surveyAnswer.rel, SETTINGS_PATH);
    assert.match(surveyAnswer.reason, settingsPathPattern);
    assert.deepEqual(splitWords(surveyAnswer.reason), splitWords(expectedPostureAnswer.reason));
    assert.equal(events.some((event) => event === composeEvent(READ_EVENT, join(root, EXECUTOR_VEHICLE_REL))), false);
  }
});

describe('spec:executor-vehicle/S3 places and re-derives the executor beside every other differing kit file, and --executor retires', () => {
  it('places, reports and recognizes an already-current executor', (context) => {
    for (const settings of settingsModes) {
      const root = makeProject(context, { settings });
      const { posture } = readExecutorPosture(root);
      const template = executorTemplate(posture);
      const preview = writeCheapAgents({ cwd: root, dryRun: true });
      assert.equal(findExecutor(preview).action, PLACE);
      assert.equal(preview.wrote, false);
      assert.equal(existsSync(join(root, AGENTS_DIR)), false);
      assertPostureReport(preview, posture);
      const applied = writeCheapAgents({ cwd: root, dryRun: false });
      assert.equal(findExecutor(applied).action, PLACE);
      assert.equal(applied.wrote, true);
      assert.equal(readExecutor(root), template.content);
      assertPostureReport(applied, posture);
      const unchanged = writeCheapAgents({ cwd: root, dryRun: false });
      assert.equal(findExecutor(unchanged).action, ALREADY_CURRENT);
      assert.equal(unchanged.wrote, false);
    }
  });

  it('re-derives hand edits and invalid bodies, reports both modes without attribution', (context) => {
    const takeProject = makeProjectSource(context, (baseline) => writeCheapAgents({ cwd: baseline, dryRun: false }));
    for (const [settings, content] of settingsModes.flatMap((settings) => [CUSTOM, INVALID].map((content) => [settings, content]))) {
      const root = takeProject({ settings });
      const { posture } = readExecutorPosture(root);
      const template = executorTemplate(posture);
      placeExecutor(root, content);
      const planned = findExecutor(preflightCheapAgents({ cwd: root, derived: [template] }));
      assert.equal(planned.action, RE_DERIVE);
      assert.equal(planned.existing, content);
      const dryRunPlacement = writeCheapAgents({ cwd: root, dryRun: true });
      assert.equal(findExecutor(dryRunPlacement).action, RE_DERIVE);
      assert.equal(findExecutor(dryRunPlacement).existing, content);
      assert.equal(dryRunPlacement.wrote, false);
      assert.equal(readExecutor(root), content);
      const previewLines = formatResult(dryRunPlacement).split(LINE_FEED);
      assert.equal(previewLines.find((line) => line.startsWith(VEHICLE_LEAD)), `${BULLET_LEAD}${derivedReports.dry}`);
      assert.ok(previewLines.some((line) => APPLY_LINE_PATTERN.test(line)));
      assert.ok(dryRunPlacement.plan.filter((item) => item.name !== EXECUTOR_NAME).every((item) => item.action === ALREADY_CURRENT));
      const rewritten = writeCheapAgents({ cwd: root, dryRun: false });
      assert.equal(findExecutor(rewritten).action, RE_DERIVE);
      assert.equal(rewritten.wrote, true);
      assert.equal(readExecutor(root), template.content);
      const report = formatResult(rewritten);
      assert.equal(report.split(LINE_FEED).find((line) => line.startsWith(VEHICLE_LEAD)), `${BULLET_LEAD}${derivedReports.written}`);
      assert.doesNotMatch([report, ...previewLines].join(LINE_FEED), ATTRIBUTION_PATTERN);
    }
    const derivedFile = { rel: EXECUTOR_VEHICLE_REL, name: EXECUTOR_NAME, state: DERIVED };
    assert.deepEqual([fileLine(derivedFile, WRITTEN_VERB, false), fileLine(derivedFile, undefined, true)], [derivedReports.written, derivedReports.dry], FILE_LINE_MESSAGE);
  });

  it('re-derives all differing fleet members in their original order', (context) => {
    const root = makeProject(context, { settings: settingsText, review: REVIEW });
    const { posture } = readExecutorPosture(root);
    const seeded = writeCheapAgents({ cwd: root, dryRun: false });
    const otherPlacements = seeded.plan.filter((item) => item.name !== EXECUTOR_NAME);
    const bundledAgents = readBundledAgents();
    const bundledNames = bundledAgents.filter((item) => item.name !== EXECUTOR_NAME).map((item) => item.name);
    assert.deepEqual(otherPlacements.map((item) => item.name).sort(), [...bundledNames, LENS_NAME].sort());
    const lens = otherPlacements.find((item) => item.name === LENS_NAME);
    assert.match(lens.content, lensModelPattern);
    assert.match(lens.content, lensEffortPattern);
    const customize = (item) => `${CUSTOMIZED_PREFIX}${item.name}${LINE_FEED}`;
    for (const item of otherPlacements) writeFileSync(item.abs, customize(item));
    placeExecutor(root, CUSTOM);
    const modeRows = DRY_RUN_MODES.map((dryRun) => {
      const placement = writeCheapAgents({ cwd: root, dryRun });
      const otherAnswers = otherPlacements.map((item) => ({
        action: placement.plan.find((row) => row.name === item.name)?.action,
        content: readFileSync(item.abs, TEXT_ENCODING),
      }));
      return { dryRun, placement, otherAnswers, executorContent: readExecutor(root) };
    });
    for (const { dryRun, placement, executorContent } of modeRows) {
      assert.equal(findExecutor(placement).action, RE_DERIVE);
      assert.equal(placement.plan.filter((item) => item.name === EXECUTOR_NAME).length, SINGLE_PLAN_ENTRY_COUNT);
      assert.equal(placement.plan.findIndex((item) => item.name === EXECUTOR_NAME), bundledAgents.findIndex((item) => item.name === EXECUTOR_NAME));
      assert.equal(executorContent, dryRun ? CUSTOM : executorTemplate(posture).content);
    }
    assert.deepEqual(modeRows.flatMap(({ otherAnswers }) => otherAnswers), DRY_RUN_MODES.flatMap((dryRun) =>
      otherPlacements.map((item) => ({ action: RE_DERIVE, content: dryRun ? customize(item) : item.content }))));
    assert.equal(otherPlacements.find((item) => item.name === REVIEW_LENS_NAME).content, reviewLensTemplate(readReviewLensPosture(root).posture).content);
  });

  it('replaces a hard-linked executor without changing the shared file', (context) => {
    const project = makeProject(context, { settings: settingsText });
    const shared = join(project, SHARED_FILE);
    const { posture } = readExecutorPosture(project);
    mkdirSync(join(project, AGENTS_DIR), { recursive: true });
    writeFileSync(shared, CUSTOM);
    linkSync(shared, join(project, EXECUTOR_VEHICLE_REL));
    assert.equal(findExecutor(writeCheapAgents({ cwd: project, dryRun: false })).action, RE_DERIVE);
    assert.equal(readExecutor(project), executorTemplate(posture).content);
    assert.equal(readFileSync(shared, TEXT_ENCODING), CUSTOM);
  });

  it('refuses linked, directory and inaccessible executor targets in either mode', (context) => {
    const takeProject = makeProjectSource(context);
    for (const [kind, dryRun] of [SYMBOLIC_LINK, DIRECTORY, READ_FAILURE].flatMap((kind) => DRY_RUN_MODES.map((dryRun) => [kind, dryRun]))) {
      const project = takeProject({ settings: settingsText });
      placeExecutor(project, CUSTOM);
      const target = join(project, EXECUTOR_VEHICLE_REL);
      const kept = join(project, KEPT_FILE);
      writeFileSync(kept, CUSTOM);
      if (kind !== READ_FAILURE) rmSync(target);
      if (kind === SYMBOLIC_LINK) symlinkSync(kept, target);
      if (kind === DIRECTORY) mkdirSync(target);
      const writes = [];
      const dependencies = {
        mkdir: (...argumentsList) => writes.push(argumentsList), writeFile: (...argumentsList) => writes.push(argumentsList),
        ...(kind === READ_FAILURE ? { readFile: denyPath(target, readFileSync) } : {}),
      };
      assert.throws(() => writeCheapAgents({ cwd: project, dryRun }, dependencies), {
        code: kind === READ_FAILURE ? ACCESS_DENIED : CHEAP_AGENTS_SYMLINK,
      });
      assert.deepEqual(writes, []);
      assertTargetKept({ kind, target, project, kept });
    }
  });

  it('retires --executor without reads and refuses a linked configured derived lens', (context) => {
    const solo = makeProject(context, { settings: settingsText, review: REVIEW });
    placeExecutor(solo, CUSTOM);
    const { events, dependencies } = traceReads();
    const retired = runMain([EXECUTOR_ARGUMENT, CWD_ARGUMENT, solo], dependencies);
    assert.deepEqual([retired.exit, retired.output, retired.errors[0], events], [USAGE_EXIT, [], UNKNOWN_EXECUTOR_LINE, []]);
    assert.doesNotMatch(runMain([HELP_ARGUMENT]).output.join(LINE_FEED), executorArgumentPattern);
    symlinkSync(join(solo, CONFIGURATION_PATH), join(solo, AGENTS_DIR, LENS_NAME));
    for (const apply of APPLY_MODES) {
      const mainOutcome = runMain([...(apply ? [APPLY_ARGUMENT] : []), CWD_ARGUMENT, solo]);
      assert.deepEqual([mainOutcome.exit, mainOutcome.output, mainOutcome.errors.some((line) => line.includes(join(AGENTS_DIR, LENS_NAME)))], [FAILURE_EXIT, [], true]);
      assert.deepEqual([readExecutor(solo), readdirSync(join(solo, AGENTS_DIR)).sort()], [CUSTOM, [EXECUTOR_NAME, LENS_NAME]]);
    }
  });
});

const assertVehicleRefusal = (reason) => (error) => {
  assert.equal(error.code, EXPECTED_VEHICLES_CODE);
  assert.equal(CHEAP_AGENTS_VEHICLES, error.code);
  assert.equal(error.exitCode, FAILURE_EXIT);
  assertSettingsReason(error.message, reason);
  return true;
};

it('spec:executor-vehicle/S4 refuses unreadable settings before any placement', (context) => {
  const takeProject = makeProjectSource(context);
  for (const [failure, brokenConfig, dryRun] of [JSON_FAILURE, READ_FAILURE, STATUS_FAILURE].flatMap((failure) => BROKEN_CONFIGURATION_MODES.flatMap((brokenConfig) => DRY_RUN_MODES.map((dryRun) => [failure, brokenConfig, dryRun])))) {
    const root = takeProject({ settings: failure === JSON_FAILURE ? MALFORMED : settingsText });
    const writes = [];
    const dependencies = {
      mkdir: (...argumentsList) => writes.push([MKDIR_CALL, ...argumentsList]),
      writeFile: (...argumentsList) => writes.push([WRITE_FILE_CALL, ...argumentsList]),
      ...(failure === READ_FAILURE ? { readFile: denyPath(join(root, SETTINGS_PATH), readFileSync) } : {}),
      ...(failure === STATUS_FAILURE ? { lstat: denyPath(join(root, SETTINGS_PATH), lstatSync) } : {}),
    };
    const expectedPostureAnswer = readExecutorPosture(root, dependencies);
    assert.equal(expectedPostureAnswer.posture, null);
    if (brokenConfig) writeFileSync(join(root, CONFIGURATION_PATH), MALFORMED);
    assert.throws(() => writeCheapAgents({ cwd: root, dryRun }, dependencies), assertVehicleRefusal(expectedPostureAnswer.reason));
    const { exit, output, errors } = runMain([dryRun ? DRY_RUN_ARGUMENT : APPLY_ARGUMENT, CWD_ARGUMENT, root], dependencies);
    assert.equal(exit, FAILURE_EXIT);
    assert.deepEqual(output, []);
    assert.equal(errors.length, SINGLE_ERROR_COUNT);
    assertSettingsReason(errors[0], expectedPostureAnswer.reason);
    assert.deepEqual(writes, []);
    assert.equal(existsSync(join(root, AGENTS_DIR)), false);
  }
});

it('spec:executor-vehicle/S8 refuses a symlinked project root before any read or write', (context) => {
  const project = makeProject(context, { settings: settingsText });
  const handEdited = executorTemplate(readExecutorPosture(project).posture).content.replace(MODEL_LINE, `${MODEL_PREFIX}${HAIKU_MODEL}`);
  placeExecutor(project, handEdited);
  const link = join(makeOuter(context), LINK_NAME);
  symlinkSync(project, link, DIRECTORY_LINK);
  const assertRefusal = (message) => {
    assert.ok(message.includes(link), message);
    assertWords(message, ROOT_REFUSAL_PHRASE);
  };
  const assertRefused = (error) => {
    assert.equal(error.code, CHEAP_AGENTS_SYMLINK);
    assert.equal(error.exitCode, FAILURE_EXIT);
    assertRefusal(error.message);
    return true;
  };
  const isUnderRoot = (event) => {
    const path = event.slice(event.indexOf(EVENT_SEPARATOR) + EVENT_SEPARATOR.length);
    return path === project || [link, project].some((top) => path.startsWith(`${top}${PATH_SEPARATOR}`));
  };
  for (const [workingDirectory, dryRun] of [link, `${link}${PATH_SEPARATOR}`, `${link}${PATH_SEPARATOR}${CURRENT_FOLDER}`].flatMap((linkedDirectory) => DRY_RUN_MODES.map((dryRun) => [linkedDirectory, dryRun]))) {
    const { events, dependencies } = traceReads();
    assert.throws(() => writeCheapAgents({ cwd: workingDirectory, dryRun }, dependencies), assertRefused);
    assert.throws(() => preflightCheapAgents({ cwd: workingDirectory }, dependencies), assertRefused);
    const { exit, output, errors } = runMain([dryRun ? DRY_RUN_ARGUMENT : APPLY_ARGUMENT, CWD_ARGUMENT, workingDirectory], dependencies);
    assert.equal(exit, FAILURE_EXIT);
    assert.deepEqual(output, []);
    assert.equal(errors.length, SINGLE_ERROR_COUNT);
    assertRefusal(errors[0]);
    assert.deepEqual(events.filter(isUnderRoot), []);
    assert.deepEqual(readdirSync(join(project, AGENTS_DIR)), [EXECUTOR_NAME]);
    assert.equal(readExecutor(project), handEdited);
  }
  for (const [relativePath, dryRun] of [CONFIGURATION_PATH, SETTINGS_PATH].flatMap((relativePath) => DRY_RUN_MODES.map((dryRun) => [relativePath, dryRun]))) {
    writeFileSync(join(project, relativePath), MALFORMED);
    assert.throws(() => writeCheapAgents({ cwd: link, dryRun }), assertRefused);
  }
});

it('keeps today\'s answers for a regular-file, an unreadable, an absent and a linked-parent project root', (context) => {
  const project = makeProject(context, { settings: settingsText });
  const outer = makeOuter(context);
  const file = join(outer, REGULAR_FILE);
  writeFileSync(file, NOT_A_DIRECTORY_TEXT);
  symlinkSync(dirname(project), join(outer, PARENT_LINK), DIRECTORY_LINK);
  for (const workingDirectory of [file, join(file, PROJECT_FOLDER)]) {
    const { exit, output, errors } = runMain([CWD_ARGUMENT, workingDirectory]);
    assert.equal(exit, FAILURE_EXIT);
    assert.deepEqual(output, []);
    assert.equal(errors.length, SINGLE_ERROR_COUNT);
    assertSettingsReason(errors[0], NOT_A_DIRECTORY_PHRASE);
  }
  for (const workingDirectory of [join(outer, ABSENT_FOLDER), join(outer, PARENT_LINK, basename(project))]) {
    const { exit, output, errors } = runMain([CWD_ARGUMENT, workingDirectory]);
    assert.equal(exit, SUCCESS_EXIT);
    assert.deepEqual(errors, []);
    assert.match(output.join(LINE_FEED), DRY_RUN_PATTERN);
    assertWords(output.join(LINE_FEED), WOULD_PLACE_PHRASE);
  }
});

const SUITES_BULLET = /^- \*\*You run the suites[^\n]*(?:\n {2}[^\n]*)*/mu;
const RETURN_BULLET = /^- \*\*Your final message[^\n]*(?:\n {2}[^\n]*)*/mu;
const VERIFY_PATTERN = /orchestrator verifies every returned slice by running its suites/i;
const RUN_RULE_PATTERN = /\b(?:re-run|rerun|run again|final run|no known red)\b/i;
const GATES_STEP_POINTER_PATTERN = /failing (?:suite or gate|gate or suite).*plan-execution.*(?:step 6|gates step)|plan-execution.*(?:step 6|gates step).*failing (?:suite or gate|gate or suite)/i;
const SENTENCE_BREAK = /(?<=\.) /u;
const PROJECT_RULES_PATTERN = /\bproject's rules\b(?! (?:that )?the brief names)/i;
const RULES_DUTY_SENTENCES = [
  ['everything the slice writes keeps the project\'s rules', [/\b(?:everything|all)\b.*\bwrites?\b.*\b(?:keeps?|follows?|obeys?)\b/i, PROJECT_RULES_PATTERN]],
  ['the rules are read before the first edit', [PROJECT_RULES_PATTERN, /\breads?\b/i, /\bbefore\b.*\bfirst edit\b/i]],
];
const SUITES_DUTY_SENTENCES = [
  ['only the suites and gate commands the brief names run', [/\bonly the suites and (?:the )?gate commands (?:that )?(?:the|your|its) brief names\b/i]],
  ['a touched code file with no mapped suite is reported unchecked', [/\breport/i, /\b(?:each|every|any)\b.*\bcode file\b/i, /\btouch/i, /\bno (?:mapped )?suite\b|\bwithout an? (?:mapped )?suite\b/i, /\bbrief\b/i, /\bunchecked\b/i]],
  ['an implementation file is never handed to node --test', [/\bnever\b.*\bimplementation file\b.*`node --test`/i]],
];
const PAIRED_SUITE_CHOICE_PATTERN = /(?<!\bnever )\b(?:run|pick|choose|take) (?:the|its|a) paired\b/i;
const readFlattenedBullet = (body, pattern) => {
  const match = body.match(pattern);
  assert.ok(match, `missing bundled executor bullet: ${pattern}`);
  return normalizeWhitespace(match[0]);
};
const assertSentences = (text, duties) => {
  const sentences = text.split(SENTENCE_BREAK);
  for (const [duty, patterns] of duties) {
    assert.ok(sentences.some((sentence) => patterns.every((pattern) => pattern.test(sentence))), `no sentence says that ${duty}: ${text}`);
  }
};

it('spec:executor-vehicle/S9 the suites bullet points a failed run to the gates step and return keeps verification', () => {
  const body = readBundledExecutor();
  const suitesBullet = readFlattenedBullet(body, SUITES_BULLET);
  const returnBullet = readFlattenedBullet(body, RETURN_BULLET);
  assert.match(returnBullet, VERIFY_PATTERN);
  assert.doesNotMatch(suitesBullet, RUN_RULE_PATTERN);
  assert.match(suitesBullet, GATES_STEP_POINTER_PATTERN);
});

it('spec:executor-vehicle/S10 the slice keeps the project rules, not only the ones its brief names, and runs no suite of its own choosing', () => {
  const body = readBundledExecutor();
  const suitesBullet = readFlattenedBullet(body, SUITES_BULLET);
  assert.doesNotMatch(suitesBullet, PAIRED_SUITE_CHOICE_PATTERN);
  assertSentences(suitesBullet, SUITES_DUTY_SENTENCES);
  assertSentences(normalizeWhitespace(body), RULES_DUTY_SENTENCES);
});
