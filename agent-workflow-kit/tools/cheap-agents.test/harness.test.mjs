import assert from 'node:assert/strict';
import { cpSync, lstatSync, mkdirSync, readFileSync, readdirSync, symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { LINE_FEED, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { makeTemporaryDirectory } from '../../../scripts/testing/repository-builders/index.mjs';
import { ORCHESTRATION, VEHICLES } from '../../references/scripts/shared/index.mjs';
import { writeFixtureJson, writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { AGENTS_DIR, BUNDLED_AGENTS_DIR, EXPECTED_WORKFLOW_VERSION, WORKFLOW_STAMP, main, writeCheapAgents } from '../cheap-agents.mjs';

export const AUTHOR_FILE = 'author.md';
export const CHANGELOG_FILE = 'changelog-skeleton.md';
export const EXECUTOR_FILE = 'executor.md';
export const TRIAGE_FILE = 'gate-triage.md';
export const SWEEP_FILE = 'mechanical-sweep.md';
export const LENS_FILE = 'review-lens.md';
export const BUNDLED_FILES = Object.freeze([AUTHOR_FILE, CHANGELOG_FILE, EXECUTOR_FILE, TRIAGE_FILE, SWEEP_FILE, LENS_FILE]);
export const FALLBACK_FILE = 'executor-fallback.md';
const DERIVED_STEM = 'review-lens-sonnet-low';
export const DERIVED_LENS = Object.freeze({ stem: DERIVED_STEM, model: 'sonnet', effort: 'low' });
export const DERIVED_FILE = `${DERIVED_STEM}.md`;
export const KIT_FILES = Object.freeze([...BUNDLED_FILES, FALLBACK_FILE]);
export const PLANNED_FILES = Object.freeze([...KIT_FILES, DERIVED_FILE]);
export const CLAUDE_ENTRY = '.claude';
export const AGENTS_ENTRY = '.claude/agents';
export const EXECUTOR_ENTRY = '.claude/agents/executor.md';
export const DERIVED_ENTRY = '.claude/agents/review-lens-sonnet-low.md';
export const TRIAGE_ENTRY = '.claude/agents/gate-triage.md';
export const DERIVED_REVIEW = Object.freeze({ 'plan-execution': Object.freeze({ review: Object.freeze(['review-lens:sonnet:low']) }) });
export const OTHER_FILE = 'other.md';
export const BUNDLED_OFFER = '6 bundled subagent vehicle(s) not current (Claude Code) — 4 read-only, 1 author, 1 full-tool executor; the apply PREVIEWS first';
export const OWN_FILE = 'doc-research.md';
export const OWN_BODY = 'a vehicle of the user\n';
export const EARLIER_BODY = 'an earlier body\n';
export const PLACE = 'place';
export const CURRENT = 'already-current';
export const REDERIVE = 're-derive';
export const PLACED = 'placed';
export const MISSING = 'missing';
export const CUSTOMIZED = 'customized';
export const UNUSABLE = 'unusable';

export const LINK_CODE = 'CHEAP_AGENTS_SYMLINK';
export const BUNDLE_CODE = 'CHEAP_AGENTS_BUNDLE';
export const REFUSED_EXIT = 1;
export const USAGE_EXIT = 2;
export const WORKING_DIRECTORY_FLAG = '--cwd';
export const DRY_RUN_FLAG = '--dry-run';
export const APPLY_FLAG = '--apply';
export const HELP_FLAG = '--help';
export const RUN_MODES = Object.freeze([
  Object.freeze({ mode: 'a dry run', dryRun: true, flag: DRY_RUN_FLAG }),
  Object.freeze({ mode: 'an apply', dryRun: false, flag: APPLY_FLAG }),
]);
export const runMain = (argumentsList, dependencies = {}) => {
  const output = [];
  const errors = [];
  const exit = main(argumentsList, { ...dependencies, log: (line) => output.push(line), errlog: (line) => errors.push(line) });
  return { exit, output, errors };
};

export const ITEM_LEAD = '  - ';
export const DERIVED_TAIL = ' differs from the body derived from the vehicle settings — written with that body; its model and effort are set in docs/ai/vehicles.json';
export const DERIVED_DRY_TAIL = ' differs from the body derived from the vehicle settings — would be written with that body; its model and effort are set in docs/ai/vehicles.json';
export const CLAUDE_LINK_REFUSAL = '[agent-workflow-kit] .claude is a symlink — refusing to write through it';
export const CLAUDE_FILE_REFUSAL = '[agent-workflow-kit] .claude exists but is not a directory — refusing to write through it';
export const AGENTS_LINK_REFUSAL = '[agent-workflow-kit] .claude/agents is a symlink — refusing to write through it';
export const AGENTS_FILE_REFUSAL = '[agent-workflow-kit] .claude/agents exists but is not a directory — refusing to write through it';

export const EXECUTOR_SECTION = 'executor';
export const LENS_SECTION = 'review-lens';
export const AUTHOR_SECTION = 'author';
export const CHEAP_SECTION = 'cheap';
export const BUNDLED_SECTIONS = Object.freeze({
  [AUTHOR_FILE]: AUTHOR_SECTION,
  [CHANGELOG_FILE]: CHEAP_SECTION,
  [EXECUTOR_FILE]: EXECUTOR_SECTION,
  [TRIAGE_FILE]: CHEAP_SECTION,
  [SWEEP_FILE]: CHEAP_SECTION,
  [LENS_FILE]: LENS_SECTION,
});
export const SECTION_DEFAULTS = Object.freeze({
  [EXECUTOR_SECTION]: Object.freeze({ model: 'opus', effort: 'high', fallback: 'sonnet' }),
  [LENS_SECTION]: Object.freeze({ model: 'opus', effort: 'high' }),
  [AUTHOR_SECTION]: Object.freeze({ model: 'opus', effort: 'high' }),
  [CHEAP_SECTION]: Object.freeze({ model: 'haiku', effort: 'low' }),
});
export const EXECUTOR_SETTINGS = Object.freeze({ [EXECUTOR_SECTION]: Object.freeze({ model: 'sonnet', effort: 'medium', fallback: 'claude-haiku-5-5' }) });
export const EXECUTOR_POSTURE_LINE = 'executor posture: model=sonnet effort=medium fallback=claude-haiku-5-5 (source: file) — set in docs/ai/vehicles.json';
export const EXECUTOR_AND_LENS_SETTINGS = Object.freeze({
  ...EXECUTOR_SETTINGS,
  [LENS_SECTION]: Object.freeze({ model: 'haiku', effort: 'max' }),
});
export const VEHICLE_SETTINGS = Object.freeze({
  ...EXECUTOR_AND_LENS_SETTINGS,
  [AUTHOR_SECTION]: Object.freeze({ model: 'claude-opus-5-6', effort: 'xhigh' }),
  [CHEAP_SECTION]: Object.freeze({ model: 'fable', effort: 'high' }),
});

export const mapActions = (plan) => plan.map(({ name, action }) => [name, action]);

const composeAgentEntry = (file) => `${AGENTS_DIR}/${file}`;
export const composeAgentPath = (root, file) => join(root, AGENTS_DIR, file);
export const readAgentBody = (root, file) => readFileSync(composeAgentPath(root, file), TEXT_ENCODING);
export const readAgentFiles = (root) => readdirSync(join(root, AGENTS_DIR)).sort();
export const readBundledBody = (file) => readFileSync(join(BUNDLED_AGENTS_DIR, file), TEXT_ENCODING);

const LENS_NAME_LINE = '\nname: review-lens\n';
const EXECUTOR_NAME_LINE = '\nname: executor\n';
const FALLBACK_NAME_LINE = '\nname: executor-fallback\n';
const DESCRIPTION_KEY = 'description: ';
const FALLBACK_DESCRIPTION = 'description: The executor on its fallback model, for the one retry after its model\'s quota limit and for a dispatch the orchestrator names; never picked in place of executor.';
const replaceText = (body, { replacedText, replacement }) => {
  assert.ok(body.includes(replacedText), `the bundled body does not hold the text to replace: ${replacedText}`);
  return body.replace(replacedText, () => replacement);
};
const composePostureLines = ({ model, effort }) => `\nmodel: ${model}\neffort: ${effort}\n`;
const composePosturedBody = (file, posture) => replaceText(readBundledBody(file), {
  replacedText: composePostureLines(SECTION_DEFAULTS[BUNDLED_SECTIONS[file]]),
  replacement: composePostureLines(posture),
});
export const composeDerivedLensBody = ({ stem, model, effort }) =>
  replaceText(composePosturedBody(LENS_FILE, { model, effort }), { replacedText: LENS_NAME_LINE, replacement: `\nname: ${stem}\n` });
const composeFallbackBody = ({ effort, fallback }) => {
  const body = composePosturedBody(EXECUTOR_FILE, { model: fallback, effort });
  const renamedBody = replaceText(body, { replacedText: EXECUTOR_NAME_LINE, replacement: FALLBACK_NAME_LINE });
  const description = body.split(LINE_FEED).find((line) => line.startsWith(DESCRIPTION_KEY));
  return replaceText(renamedBody, { replacedText: description, replacement: FALLBACK_DESCRIPTION });
};
export const composePlannedBody = (file, vehicles = {}) => {
  if (file === DERIVED_FILE) return composeDerivedLensBody(DERIVED_LENS);
  const postures = { ...SECTION_DEFAULTS, ...vehicles };
  if (file === FALLBACK_FILE) return composeFallbackBody(postures[EXECUTOR_SECTION]);
  return composePosturedBody(file, postures[BUNDLED_SECTIONS[file]]);
};

export const makeProject = (context, { review = {}, vehicles } = {}) => {
  const root = makeTemporaryDirectory(context);
  writeFixtureText(root, { relativePath: WORKFLOW_STAMP, text: EXPECTED_WORKFLOW_VERSION });
  writeFixtureJson(root, { relativePath: ORCHESTRATION, document: review });
  if (vehicles !== undefined) writeFixtureJson(root, { relativePath: VEHICLES, document: vehicles });
  return root;
};
export const writeAgentFile = (root, { file, body }) => writeFixtureText(root, { relativePath: composeAgentEntry(file), text: body });
export const runWriter = (root, dryRun) => writeCheapAgents({ cwd: root, dryRun });

export const fillComponent = (root, { vehicles, differingFiles = [], currentFiles = [] }) => {
  for (const file of differingFiles) writeAgentFile(root, { file, body: EARLIER_BODY });
  for (const file of currentFiles) writeAgentFile(root, { file, body: composePlannedBody(file, vehicles) });
};

const OTHER_BODY = 'another template\n';
export const makeSingleFileBundle = (context, { file = OTHER_FILE, text = OTHER_BODY } = {}) => {
  const bundleDirectory = makeTemporaryDirectory(context);
  writeFixtureText(bundleDirectory, { relativePath: file, text });
  return bundleDirectory;
};

const BUNDLE_COPY = 'bundle';
export const composeBundlePath = (root) => join(root, BUNDLE_COPY);
export const copyBundle = (root) => cpSync(BUNDLED_AGENTS_DIR, composeBundlePath(root), { recursive: true });

export const FILE_KIND = 'a regular file';
export const LINK_KIND = 'a symlink';
export const DIRECTORY_KIND = 'a directory';
export const PIPE_KIND = 'a fifo';
export const UNREADABLE_KIND = 'an unreadable file';
export const UNREADABLE_FOLDER_KIND = 'a folder of unreadable files';
export const UNPROBED_KIND = 'a path whose probe is refused';
export const ACCESS_DENIED = 'EACCES';
export const ELSEWHERE_FILE = 'elsewhere.md';
export const ELSEWHERE_BODY = 'a file the link points at\n';
export const placeEntry = (root, { file, kind }) => {
  const target = composeAgentPath(root, file);
  if (kind === DIRECTORY_KIND) return mkdirSync(target, { recursive: true });
  if (kind !== LINK_KIND) return writeAgentFile(root, { file, body: EARLIER_BODY });
  mkdirSync(join(root, AGENTS_DIR), { recursive: true });
  writeFixtureText(root, { relativePath: ELSEWHERE_FILE, text: ELSEWHERE_BODY });
  return symlinkSync(join(root, ELSEWHERE_FILE), target);
};

const pipeStatus = Object.freeze({ isSymbolicLink: () => false, isFile: () => false, isDirectory: () => false, isFIFO: () => true });
const READ_OPERATION = 'open';
const PROBE_OPERATION = 'lstat';
const makeAccessError = (operation, path) =>
  Object.assign(new Error(`${ACCESS_DENIED}: permission denied, ${operation} '${path}'`), { code: ACCESS_DENIED });
const makeRefusingRead = (isRefused) => (path, ...options) => {
  if (isRefused(path)) throw makeAccessError(READ_OPERATION, path);
  return readFileSync(path, ...options);
};
const makeRefusingProbe = (target) => (path) => {
  if (path === target) throw makeAccessError(PROBE_OPERATION, path);
  return lstatSync(path);
};
export const makeStopDependencies = ({ target, kind }) => {
  if (kind === PIPE_KIND) return { lstat: (path) => (path === target ? pipeStatus : lstatSync(path)) };
  if (kind === UNPROBED_KIND) return { lstat: makeRefusingProbe(target) };
  if (kind === UNREADABLE_KIND) return { readFile: makeRefusingRead((path) => path === target) };
  if (kind === UNREADABLE_FOLDER_KIND) return { readFile: makeRefusingRead((path) => dirname(path) === target) };
  return {};
};
