// The read-only core of the subagent vehicles (contract: kit/carriers, part agent-files); it imports no module that writes.

import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { AGENTS_DIR, CLAUDE_DIR } from '../references/scripts/shared/index.mjs';
import { refuseDirectRun } from './direct-run.mjs';
import { lstatNoFollowRead } from './fs-read-nofollow.mjs';
import { deriveLensTemplate } from './review-roster-resolve.mjs';
import { VEHICLES_REL, readVehicles, resolveAuthor, resolveCheap, resolveExecutor, resolveReviewLens } from './vehicle-settings.mjs';

const BUNDLE_PATH = '../references/agents';
const bundledAgentsDirectory = resolve(import.meta.dirname, BUNDLE_PATH);

export { AGENTS_DIR, CLAUDE_DIR, WORKFLOW_STAMP } from '../references/scripts/shared/index.mjs';
export { bundledAgentsDirectory as BUNDLED_AGENTS_DIR };
export const EXPECTED_WORKFLOW_VERSION = '5.0.0';

const TEXT_ENCODING = 'utf8';
export const LINE_FEED = '\n';
const NOT_FOUND = -1;
export const TEMPLATE_SUFFIX = '.md';
const ERROR_PREFIX = '[agent-workflow-kit]';
const ERROR_NAME = 'CheapAgentsError';
export const EXIT_PRECONDITION = 1;

export const CHEAP_AGENTS_STAMP = 'CHEAP_AGENTS_STAMP';
export const CHEAP_AGENTS_SYMLINK = 'CHEAP_AGENTS_SYMLINK';
export const CHEAP_AGENTS_BUNDLE = 'CHEAP_AGENTS_BUNDLE';
export const CHEAP_AGENTS_CONFIG = 'CHEAP_AGENTS_CONFIG';
export const CHEAP_AGENTS_VEHICLES = 'CHEAP_AGENTS_VEHICLES';

export const PLACE_ACTION = 'place';
export const CURRENT_ACTION = 'already-current';
export const REDERIVE_ACTION = 're-derive';

const MISSING = 'missing';
const PLACED = 'placed';
const CUSTOMIZED = 'customized';
const UNUSABLE = 'unusable';
const STALE = 'stale';
const WIDENED = 'widened';

export const makeCheapAgentsError = (code, message) =>
  Object.assign(new Error(`${ERROR_PREFIX} ${message}`), { name: ERROR_NAME, code, exitCode: EXIT_PRECONDITION });
export const describeFailure = (error) => error?.message ?? String(error);

export const readFsDeps = ({ exists = existsSync, lstat = lstatSync, readFile = readFileSync, readdir = readdirSync } = {}) =>
  ({ exists, lstat, readFile, readdir });

const isRegularFile = (entry) => entry !== null && !entry.isSymbolicLink() && entry.isFile();

export const AUTHOR_VEHICLE = 'author.md';
export const EXECUTOR_VEHICLE = 'executor.md';
export const EXECUTOR_FALLBACK_VEHICLE = 'executor-fallback.md';
const REVIEW_LENS_VEHICLE = 'review-lens.md';
export const AUTHOR_VEHICLE_REL = `${AGENTS_DIR}/${AUTHOR_VEHICLE}`;
export const EXECUTOR_VEHICLE_REL = `${AGENTS_DIR}/${EXECUTOR_VEHICLE}`;
export const REVIEW_LENS_VEHICLE_REL = `${AGENTS_DIR}/${REVIEW_LENS_VEHICLE}`;

const EXECUTOR_SECTION = 'executor';
const REVIEW_LENS_SECTION = 'review-lens';
const AUTHOR_SECTION = 'author';
const CHEAP_SECTION = 'cheap';
const BUNDLED_FILE_SECTIONS = Object.freeze({
  [AUTHOR_VEHICLE]: AUTHOR_SECTION,
  'changelog-skeleton.md': CHEAP_SECTION,
  [EXECUTOR_VEHICLE]: EXECUTOR_SECTION,
  'gate-triage.md': CHEAP_SECTION,
  'mechanical-sweep.md': CHEAP_SECTION,
  [REVIEW_LENS_VEHICLE]: REVIEW_LENS_SECTION,
});
const sectionResolvers = Object.freeze({
  [EXECUTOR_SECTION]: resolveExecutor,
  [REVIEW_LENS_SECTION]: resolveReviewLens,
  [AUTHOR_SECTION]: resolveAuthor,
  [CHEAP_SECTION]: resolveCheap,
});

export const isDerivedFromSettings = (file) => file === EXECUTOR_FALLBACK_VEHICLE || Object.hasOwn(BUNDLED_FILE_SECTIONS, file);

export const resolvePostures = (answer) =>
  Object.fromEntries(Object.entries(sectionResolvers).map(([section, resolvePosture]) => [section, resolvePosture(answer).posture]));

const readPosture = (projectDir, { file, deps }) =>
  sectionResolvers[BUNDLED_FILE_SECTIONS[file]](readVehicles(projectDir, readFsDeps(deps)));
export const readExecutorPosture = (projectDir, deps) => readPosture(projectDir, { file: EXECUTOR_VEHICLE, deps });
export const readReviewLensPosture = (projectDir, deps) => readPosture(projectDir, { file: REVIEW_LENS_VEHICLE, deps });

const findBundleDirectory = ({ bundleDir = bundledAgentsDirectory } = {}) => bundleDir;

const listBundleEntries = (deps) => {
  const bundleDirectory = findBundleDirectory(deps);
  try {
    return readFsDeps(deps).readdir(bundleDirectory);
  } catch (error) {
    throw makeCheapAgentsError(CHEAP_AGENTS_BUNDLE, `bundled agents dir unreadable (${error.code ?? error.message}): ${bundleDirectory}`);
  }
};

export const listBundledFiles = (deps) => {
  const files = listBundleEntries(deps).filter((name) => name.endsWith(TEMPLATE_SUFFIX)).sort();
  if (files.length > 0) return files;
  throw makeCheapAgentsError(CHEAP_AGENTS_BUNDLE, `no bundled agent templates found in ${findBundleDirectory(deps)} — the kit install is incomplete`);
};

const readTemplates = (files, deps) => {
  const { readFile } = readFsDeps(deps);
  return files.map((name) => ({ name, content: readFile(join(findBundleDirectory(deps), name), TEXT_ENCODING) }));
};

export const readBundledAgents = (deps) => readTemplates(listBundledFiles(deps), deps);

const makeMissingTemplateError = (file) => makeCheapAgentsError(CHEAP_AGENTS_BUNDLE, `${file} is missing from the bundle`);
export const findTemplate = (templates, file) => {
  const template = templates.find(({ name }) => name === file);
  if (template === undefined) throw makeMissingTemplateError(file);
  return template;
};

export const readCheckedBundle = (deps) => {
  const files = listBundledFiles(deps);
  const strayFile = files.find((file) => !Object.hasOwn(BUNDLED_FILE_SECTIONS, file));
  if (strayFile !== undefined) {
    throw makeCheapAgentsError(CHEAP_AGENTS_BUNDLE, `${strayFile} is in the bundle and has no section of ${VEHICLES_REL} — the kit install is not whole`);
  }
  const missingFile = Object.keys(BUNDLED_FILE_SECTIONS).find((file) => !files.includes(file));
  if (missingFile !== undefined) throw makeMissingTemplateError(missingFile);
  return readTemplates(files, deps);
};

const FULL_TOOL_POLICY = 'full';
const AUTHOR_TOOL_POLICY = 'author';
const WRITING_TOOL_POLICIES = Object.freeze([FULL_TOOL_POLICY, AUTHOR_TOOL_POLICY]);

const composeVehicleSpec = ({ file, tools }, { model, effort }) => {
  const stem = basename(file, TEMPLATE_SUFFIX);
  return { stem, template: stem, model, effort, tools, derived: true };
};
const deriveTemplate = ({ name, content }, posture) => ({ name, content: deriveLensTemplate(content, composeVehicleSpec({ file: name }, posture)) });
export const executorTemplate = (posture, deps) => deriveTemplate(findTemplate(readBundledAgents(deps), EXECUTOR_VEHICLE), posture);
export const reviewLensTemplate = (posture, deps) => deriveTemplate(findTemplate(readBundledAgents(deps), REVIEW_LENS_VEHICLE), posture);

const DESCRIPTION_LINE_PATTERN = /^description:.*$/mu;
const FALLBACK_DESCRIPTION_LINE = 'description: The executor on its fallback model, for the one retry after its model\'s quota limit and for a dispatch the orchestrator names; never picked in place of executor.';

const composeFallbackTemplate = ({ content }, posture) => deriveTemplate({
  name: EXECUTOR_FALLBACK_VEHICLE,
  content: content.replace(DESCRIPTION_LINE_PATTERN, FALLBACK_DESCRIPTION_LINE),
}, { ...posture, model: posture.fallback });

export const deriveSettingsTemplates = (bundle, postures) => [
  ...bundle.map((template) => deriveTemplate(template, postures[BUNDLED_FILE_SECTIONS[template.name]])),
  composeFallbackTemplate(findTemplate(bundle, EXECUTOR_VEHICLE), postures[EXECUTOR_SECTION]),
];

export const readStamp = (path, filesystem) => {
  try {
    if (!filesystem.exists(path)) return null;
    return String(filesystem.readFile(path, TEXT_ENCODING)).trim() || null;
  } catch {
    return null; // no stamp: the preview says so and the apply stops
  }
};

const LINK_PROBLEM = 'is a symlink';
const NO_DIRECTORY_PROBLEM = 'exists but is not a directory';
const findDirectoryProblem = (entry) => {
  if (entry?.isSymbolicLink()) return LINK_PROBLEM;
  return entry === null || entry.isDirectory() ? undefined : NO_DIRECTORY_PROBLEM;
};
export const assertDirSafe = (absolutePath, { relativePath, filesystem }) => {
  const problem = findDirectoryProblem(lstatNoFollowRead(absolutePath, filesystem.lstat));
  if (problem !== undefined) throw makeCheapAgentsError(CHEAP_AGENTS_SYMLINK, `${relativePath} ${problem} — refusing to write through it`);
};
export const assertAgentsDirectorySafe = (projectDir, filesystem) => {
  for (const relativePath of [CLAUDE_DIR, AGENTS_DIR]) assertDirSafe(join(projectDir, relativePath), { relativePath, filesystem });
};

const planTemplate = (template, { projectDir, filesystem }) => {
  const rel = `${AGENTS_DIR}/${template.name}`;
  const abs = join(projectDir, rel);
  const entry = lstatNoFollowRead(abs, filesystem.lstat);
  if (entry === null) return { ...template, rel, abs, action: PLACE_ACTION };
  if (!isRegularFile(entry)) throw makeCheapAgentsError(CHEAP_AGENTS_SYMLINK, `${rel} exists but is not a regular file — refusing to touch it`);
  const existing = filesystem.readFile(abs, TEXT_ENCODING);
  if (existing === template.content) return { ...template, rel, abs, action: CURRENT_ACTION };
  return { ...template, rel, abs, action: REDERIVE_ACTION, existing };
};
export const planPlacement = (templates, { projectDir, deps }) => {
  const filesystem = readFsDeps(deps);
  return templates.map((template) => planTemplate(template, { projectDir, filesystem }));
};

const UNCOUNTED_FILES = Object.freeze([AUTHOR_VEHICLE, EXECUTOR_FALLBACK_VEHICLE]);
export const agentsAccepted = (projectDir, { names, deps }) => {
  const filesystem = readFsDeps(deps);
  return names
    .filter((name) => !UNCOUNTED_FILES.includes(name))
    .some((name) => isRegularFile(lstatNoFollowRead(join(projectDir, AGENTS_DIR, name), filesystem.lstat)));
};

export const executorBodyDiffers = (projectDir, deps) => {
  const filesystem = readFsDeps(deps);
  const path = join(projectDir, EXECUTOR_VEHICLE_REL);
  if (!isRegularFile(lstatNoFollowRead(path, filesystem.lstat))) return false;
  const { posture } = readExecutorPosture(projectDir, deps);
  if (posture === null) return false;
  return filesystem.readFile(path, TEXT_ENCODING) !== executorTemplate(posture, deps).content;
};

const READ_ONLY_TOOLS = Object.freeze(['Read', 'Grep', 'Glob']);
const AUTHOR_TOOLS = Object.freeze([...READ_ONLY_TOOLS, 'Write', 'Edit']);
const SHELL_TOOL = 'Bash';
const TOOL_SEPARATOR = ',';
const NAME_KEY = 'name';
const TOOLS_KEY = 'tools';
const MODEL_KEY = 'model';
const EFFORT_KEY = 'effort';
const POSTURE_KEYS = Object.freeze([MODEL_KEY, EFFORT_KEY]);
const EXECUTOR_KEYS = Object.freeze([NAME_KEY, TOOLS_KEY]);
const LENS_KEYS = Object.freeze([NAME_KEY, ...POSTURE_KEYS, TOOLS_KEY]);

const CARRIAGE_RETURN_PATTERN = /\r\n/gu;
const FRONTMATTER_PATTERN = /^---\n([\s\S]*?)\n---(?:\n|$)/u;
const COMMENT_PATTERN = /^((?:[^"'#]|"[^"]*"|'[^']*')*?)\s+#.*$/u;
const QUOTED_PATTERN = /^(["'])(.*)\1$/u;
const SEQUENCE_PATTERN = /^\[(.*)\]$/u;
const NON_SCALAR_PATTERN = /^[[{|>]|["']/u;
const TOOLS_LINE_PATTERN = /^tools:(.*)$/mu;
const TOOLS_LEAD_PATTERN = /^tools:/u;
const SKIPPED_LINE_PATTERN = /^[ \t]*(#.*)?$/u;
const SEQUENCE_ITEM_PATTERN = /^[ \t]+-[ \t]*(.*)$/u;
const FIRST_GROUP = '$1';
const SECOND_GROUP = '$2';
const EMPTY_TEXT = '';
const LINE_FLAGS = 'mu';
const EVERY_LINE_FLAGS = 'gmu';
const EMPTY_TOOLS_PROBLEM = 'tools: is empty';
const EMPTY_LENS_TOOLS_PROBLEM = 'tools: must grant a non-empty read-only list';

const stripComment = (text = EMPTY_TEXT) => text.replace(COMMENT_PATTERN, FIRST_GROUP).trim();
const stripWrapping = (text) => stripComment(text).replace(QUOTED_PATTERN, SECOND_GROUP).replace(SEQUENCE_PATTERN, FIRST_GROUP).trim();
const extractFrontmatter = (content) => {
  const [, frontmatter = EMPTY_TEXT] = String(content).replace(CARRIAGE_RETURN_PATTERN, LINE_FEED).match(FRONTMATTER_PATTERN) ?? [];
  return frontmatter;
};

const readScalar = (frontmatter, key) => {
  const [, text] = frontmatter.match(new RegExp(`^${key}:(.*)$`, LINE_FLAGS)) ?? [];
  const scalar = stripComment(text);
  if (QUOTED_PATTERN.test(scalar)) return scalar.replace(QUOTED_PATTERN, SECOND_GROUP).trim();
  return NON_SCALAR_PATTERN.test(scalar) ? undefined : scalar;
};

const listSequenceItems = (frontmatter) => {
  const lines = frontmatter.split(LINE_FEED);
  const toolsIndex = lines.findIndex((line) => TOOLS_LEAD_PATTERN.test(line));
  if (toolsIndex === NOT_FOUND) return [];
  const followingLines = lines.slice(toolsIndex + 1).filter((line) => !SKIPPED_LINE_PATTERN.test(line));
  const endIndex = followingLines.findIndex((line) => !SEQUENCE_ITEM_PATTERN.test(line));
  const itemLines = endIndex === NOT_FOUND ? followingLines : followingLines.slice(0, endIndex);
  return itemLines.map((line) => stripWrapping(line.replace(SEQUENCE_ITEM_PATTERN, FIRST_GROUP)));
};
const listTools = (frontmatter) => {
  const [, text] = frontmatter.match(TOOLS_LINE_PATTERN) ?? [];
  const toolList = stripWrapping(text) || listSequenceItems(frontmatter).join(TOOL_SEPARATOR);
  return toolList.split(TOOL_SEPARATOR).map(stripWrapping).filter(Boolean);
};

const countKey = (frontmatter, key) => (frontmatter.match(new RegExp(`^${key}:`, EVERY_LINE_FLAGS)) ?? []).length;
const describeAbsentKey = (key) => `frontmatter has no \`${key}:\` key`;
const describeRepeatedKey = (key) => `duplicate \`${key}:\` key in the frontmatter`;
const findKeyProblem = (frontmatter, key) => {
  const count = countKey(frontmatter, key);
  if (count === 0) return describeAbsentKey(key);
  return count > 1 ? describeRepeatedKey(key) : undefined;
};
const findNameProblem = (frontmatter, stem) =>
  (readScalar(frontmatter, NAME_KEY) === stem ? undefined : `frontmatter does not declare \`name: ${stem}\``);
const findScalarProblem = (frontmatter, key) => {
  const scalar = readScalar(frontmatter, key);
  if (scalar === undefined) return `${key}: is not a scalar`;
  return scalar === EMPTY_TEXT ? `${key}: is empty` : undefined;
};

const findAuthorProblem = (frontmatter) => {
  const keyProblem = findKeyProblem(frontmatter, TOOLS_KEY);
  if (keyProblem !== undefined) return keyProblem;
  const tools = listTools(frontmatter);
  if (tools.length === 0) return EMPTY_TOOLS_PROBLEM;
  const foreignTool = tools.find((tool) => !AUTHOR_TOOLS.includes(tool));
  return foreignTool === undefined ? undefined : `tools: grants tool outside the author's five: ${foreignTool}`;
};

const findExecutorProblem = (frontmatter, stem) => {
  const repeatedKey = EXECUTOR_KEYS.find((key) => countKey(frontmatter, key) > 1);
  if (repeatedKey !== undefined) return describeRepeatedKey(repeatedKey);
  const nameProblem = findNameProblem(frontmatter, stem);
  if (nameProblem !== undefined || countKey(frontmatter, TOOLS_KEY) === 0) return nameProblem;
  const tools = listTools(frontmatter);
  if (tools.length === 0) return `${EMPTY_TOOLS_PROBLEM} — grant a list that includes ${SHELL_TOOL}, or drop the line`;
  return tools.includes(SHELL_TOOL) ? undefined : `tools: ${tools.join(', ')} is read-only`;
};

const findLensToolsProblem = (frontmatter) => {
  const tools = listTools(frontmatter);
  if (tools.length === 0) return EMPTY_LENS_TOOLS_PROBLEM;
  const writingTool = tools.find((tool) => !READ_ONLY_TOOLS.includes(tool));
  return writingTool === undefined ? undefined : `tools: grants non-read-only tool ${writingTool}`;
};
const findLensProblem = (frontmatter, stem) =>
  [
    ...LENS_KEYS.map((key) => findKeyProblem(frontmatter, key)),
    findNameProblem(frontmatter, stem),
    ...POSTURE_KEYS.map((key) => findScalarProblem(frontmatter, key)),
    findLensToolsProblem(frontmatter),
  ].find((problem) => problem !== undefined);

const NO_TEMPLATE_REASON = 'no bundled template to derive it from';
const STALE_REASON = 'differs from the body the kit writes for it';
const composeUnusable = (reason) => ({ state: UNUSABLE, reason });

const judgeAuthor = (frontmatter) => {
  const problem = findAuthorProblem(frontmatter);
  return problem === undefined ? { state: STALE, reason: STALE_REASON } : { state: WIDENED, reason: problem };
};
const judgeExecutor = (frontmatter, stem) => {
  const problem = findExecutorProblem(frontmatter, stem);
  return problem === undefined ? { state: CUSTOMIZED, reason: null } : composeUnusable(problem);
};
const judgeLens = (frontmatter, { stem, state }) => {
  const problem = findLensProblem(frontmatter, stem);
  if (problem !== undefined) return composeUnusable(problem);
  return { state, reason: null, model: readScalar(frontmatter, MODEL_KEY), effort: readScalar(frontmatter, EFFORT_KEY) };
};

const judgePlacedFile = ({ action, content, existing }, { stem, tools }) => {
  const isCurrent = action === CURRENT_ACTION;
  const frontmatter = extractFrontmatter(isCurrent ? content : existing);
  if (!WRITING_TOOL_POLICIES.includes(tools)) return judgeLens(frontmatter, { stem, state: isCurrent ? PLACED : CUSTOMIZED });
  if (isCurrent) return { state: PLACED, reason: null };
  return tools === AUTHOR_TOOL_POLICY ? judgeAuthor(frontmatter) : judgeExecutor(frontmatter, stem);
};

const findVehicleBody = (spec, deps) => {
  if (!spec.template) return undefined;
  const { content } = findTemplate(readBundledAgents(deps), `${spec.template}${TEMPLATE_SUFFIX}`);
  return deriveLensTemplate(content, spec);
};

const judgeVehicle = (projectDir, { spec, deps }) => {
  const content = findVehicleBody(spec, deps);
  assertAgentsDirectorySafe(projectDir, readFsDeps(deps));
  const [placement] = planPlacement([{ name: `${spec.stem}${TEMPLATE_SUFFIX}`, content }], { projectDir, deps });
  if (placement.action !== PLACE_ACTION) return judgePlacedFile(placement, spec);
  return { state: MISSING, reason: content === undefined ? NO_TEMPLATE_REASON : null };
};

export const surveyVehicle = (projectDir, { spec, deps }) => {
  const rel = `${AGENTS_DIR}/${spec.stem}${TEMPLATE_SUFFIX}`;
  try {
    return { ...judgeVehicle(projectDir, { spec, deps }), rel };
  } catch (error) {
    return { ...composeUnusable(describeFailure(error)), rel };
  }
};

const surveySettingsVehicle = (projectDir, { file, tools, deps }) => {
  try {
    assertAgentsDirectorySafe(projectDir, readFsDeps(deps));
  } catch (error) {
    return { ...composeUnusable(describeFailure(error)), rel: `${AGENTS_DIR}/${file}` };
  }
  const { posture, reason } = readPosture(projectDir, { file, deps });
  if (posture === null) return { ...composeUnusable(reason), rel: VEHICLES_REL };
  return surveyVehicle(projectDir, { spec: composeVehicleSpec({ file, tools }, posture), deps });
};
export const surveyExecutorVehicle = (projectDir, deps) => surveySettingsVehicle(projectDir, { file: EXECUTOR_VEHICLE, tools: FULL_TOOL_POLICY, deps });
export const surveyAuthorVehicle = (projectDir, deps) => surveySettingsVehicle(projectDir, { file: AUTHOR_VEHICLE, tools: AUTHOR_TOOL_POLICY, deps });

refuseDirectRun(import.meta.url);
