import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeEngine, tempDir } from '../inject-methodology.test/engine-harness.test.mjs';
import { READY, NEEDS_SKILL } from '../detect-backends.mjs';
import { PROCEDURES_FRAGMENT_REL, ENGINE_ENV } from '../engine-source.mjs';
import { CONFIG_REL } from '../orchestration-config.mjs';
import { AUTONOMY_REL } from '../autonomy-config.mjs';
import { SOURCE_SIZE_CONFIG_REL } from '../source-size-core.mjs';
import { escapeForDisplay } from '../repo-lex.mjs';
import { PLANS_REL } from '../plan-files.mjs';
import { readRegistration, mergeMcpJson, mergeSettings, formatJson, MCP_JSON_REL, SETTINGS_REL, CLAUDE_DIR_REL } from '../mcp-registration.mjs';
import { REVIEW_CMD_ALIASES } from '../carriers.mjs';
import { loadRegistry } from '../bridge-settings-read.mjs';
import { flowStates } from './session/index.mjs';

export const kitRoot = join(import.meta.dirname, '../..');
export const repositoryEngine = join(kitRoot, '../agent-workflow-engine');
export const REVIEW_LENS = 'review-lens';
export const CODEX_REVIEW = 'codex-review';
export const AGY_REVIEW = 'agy-review';
export const [codexBridge, antigravityBridge] = [CODEX_REVIEW, AGY_REVIEW].map((command) => REVIEW_CMD_ALIASES[command].backend);
export const CODEX_EXEC = 'codex-exec';
export const REVIEW_SLOT = 'review';
export const EXECUTE_SLOT = 'execute';
export const CONTRACT_HEADER = '— driving contract';
export const LINE_SEPARATOR = '\u2028';
const EXECUTOR_PATH = '.claude/agents/executor.md';
const AUTHOR_PATH = '.claude/agents/author.md';
const LENS_PATH = '.claude/agents/review-lens.md';
export const MISSING = 'missing';
export const PLACED = 'placed';
const UNUSABLE = 'unusable';
const PROJECT_PREFIX = 'procedures-project-';
const DOCUMENTS_DIRECTORY = 'docs/ai';
const PLAN_TEXT = '# plan\n';
export const LINE_END = '\n';
const ENGINE_TOKEN = '<engine>';
const PROJECT_TOKEN = '<project>';
const KIT_TOKEN = '<kit>';
export const emptyFlow = Object.freeze({ state: flowStates.absent });

export const AUTHORING = 'plan-authoring';
export const EXECUTION = 'plan-execution';
export const ROUTINE = 'routine';
export const FEEDBACK_TRIAGE = 'feedback-triage';
export const EPIC = 'epic';
export const TASK = 'task';
export const JSON_FLAG = '--json';
export const OVERRIDE = '--override';
export const HELP_FLAG = '--help';
export const WARNING_PREFIX = '  ⚠ ';
export const PLAN_PLACEHOLDER = '<plan-file>';
export const DISCOVERY_PREFIX = '  ↳ plan discovery:';
export const NO_PLAN_ACTION = 'populate --plan with the plan in flight.';
export const GROUNDING_ACTION = 'substitute the plan file you are reviewing against, or drop --plan for constraints+autonomy facts.';
export const GROUNDING_BLOCK = 'groundingPreStep';
export const MALFORMED_JSON = '{ not json';
export const SUCCESS = 0;
export const CONFIG_ERROR = 1;
export const USAGE_ERROR = 2;
export const councilOverride = Object.freeze([OVERRIDE, 'review=council']);
export const delegatedOverride = Object.freeze([OVERRIDE, 'execute=delegated']);
export const RELATIVE_COMMAND = 'tools/procedures/cli.mjs';
export const PLAN_FLAG = '--plan';
export const UNKNOWN_FLAG = '--unknown';
export const SOLO_REVIEW = 'review=solo';
export const modeDocument = new URL('../../references/modes/procedures.md', import.meta.url);
export const tierCanon = ['# Procedures', '', '## epic', '', 'Slots: author, review', '', '1. Brief', '', '## task', '', 'Slots: author, execute', '', '1. Mint', ''].join(LINE_END);
export const flowConfig = Object.freeze({ schema: 1, preset: 'council', councilRounds: 3, kitMinVersion: '5.1.0' });
export const DEBT_QUEUE = 'docs/debt.md';
export const readyFlowConfig = Object.freeze({ ...flowConfig, debtQueue: DEBT_QUEUE, convergenceSummary: 'docs/convergence.md', convergenceSummaryExcluded: true });
const PRESENT = 'present';
const ABSENT = 'absent';
const INITIAL_ADOPTION = 'initial adoption';

export const lensPlaced = Object.freeze({ state: PLACED, model: 'opus', effort: 'xhigh', rel: LENS_PATH });
export const lensMissing = Object.freeze({ state: MISSING, reason: null, rel: LENS_PATH });
export const executorPlaced = Object.freeze({ state: PLACED, model: 'haiku', effort: 'low', rel: EXECUTOR_PATH });
export const executorMissing = Object.freeze({ state: MISSING, reason: null, rel: EXECUTOR_PATH });

export const detect = (codex = READY, antigravity = READY) => () => [
  { name: codexBridge, readiness: codex },
  { name: antigravityBridge, readiness: antigravity },
];
export const surveyExecutor = (state = MISSING) => () => ({
  state, reason: state === UNUSABLE ? 'a symlink' : null, rel: EXECUTOR_PATH,
});
export const surveyAuthor = (state = MISSING) => () => ({
  state, reason: [PLACED, MISSING].includes(state) ? null : `author template is ${state}`, rel: AUTHOR_PATH,
});
export const surveyLens = ({ lens = lensMissing, other = executorMissing } = {}) =>
  (specification) => specification.stem === REVIEW_LENS ? lens : other;

export const makeFixedEngine = (canon, testContext) => {
  const engine = makeEngine({ files: { [PROCEDURES_FRAGMENT_REL]: canon } });
  testContext.after(() => rmSync(engine, { recursive: true, force: true }));
  return engine;
};

const writeDocument = (path, content) => writeFileSync(path, typeof content === 'string' ? content : JSON.stringify(content));

export const buildProject = (testContext) => {
  const workingDirectory = tempDir(PROJECT_PREFIX);
  mkdirSync(join(workingDirectory, DOCUMENTS_DIRECTORY), { recursive: true });
  const writeConfig = (content) => writeDocument(join(workingDirectory, CONFIG_REL), content);
  const writeAutonomy = (content) => writeDocument(join(workingDirectory, AUTONOMY_REL), content);
  const writePractice = (content) => writeDocument(join(workingDirectory, SOURCE_SIZE_CONFIG_REL), content);
  const addPlan = (name) => {
    mkdirSync(join(workingDirectory, PLANS_REL), { recursive: true });
    writeFileSync(join(workingDirectory, PLANS_REL, name), PLAN_TEXT);
  };
  const writeRegistration = () => {
    const registration = readRegistration(workingDirectory);
    writeFileSync(join(workingDirectory, MCP_JSON_REL), formatJson(mergeMcpJson(registration), LINE_END));
    mkdirSync(join(workingDirectory, CLAUDE_DIR_REL), { recursive: true });
    writeFileSync(join(workingDirectory, SETTINGS_REL), formatJson(mergeSettings(registration), LINE_END));
    assert.equal(readRegistration(workingDirectory).registered, true);
  };
  const removeProject = () => rmSync(workingDirectory, { recursive: true, force: true });
  testContext?.after(removeProject);
  return { workingDirectory, writeConfig, writeAutonomy, writePractice, addPlan, writeRegistration, removeProject };
};

export const buildContext = ({
  workingDirectory, engine = repositoryEngine, codex = READY, agy = READY, executor = MISSING, author = MISSING,
  lens = lensMissing, seams = {},
}) => ({
  workingDirectory,
  environment: { [ENGINE_ENV]: engine },
  home: workingDirectory,
  detectBackends: detect(codex, agy),
  surveyExecutorVehicle: surveyExecutor(executor),
  surveyAuthorVehicle: surveyAuthor(author),
  surveyLens: surveyLens({ lens }),
  ...seams,
});

export const run = async (commandArguments, inputs) => {
  const { runProcedures } = await import('./index.mjs');
  return runProcedures(commandArguments, buildContext(inputs));
};

export const readBlock = async (commandArguments, { block, ...inputs }) =>
  JSON.parse((await run([...commandArguments, JSON_FLAG], inputs)).stdout)[block];

export const composeExpectedCaveats = (plans, action) => {
  if (!action || plans.length === 1) return [];
  if (plans.length === 0) return [`${DISCOVERY_PREFIX} no plan in flight under ${PLANS_REL} — ${action}`];
  return [`${DISCOVERY_PREFIX} ${plans.length} plans in flight under ${PLANS_REL} (${[...plans].sort().map(escapeForDisplay).join(', ')}) — populate ${PLAN_FLAG} with the one under review.`];
};

export const authoredPractice = Object.freeze({
  _README: 'fixture',
  schema: 1,
  defaults: { maxLines: 400, maxLineBytes: 1000 },
  roots: ['src', 'scripts'],
  exclude: [],
  extensions: ['.mjs'],
});
const practiceBaseline = { 'src/big.mjs': { lines: 900, reason: INITIAL_ADOPTION } };
const practiceAggregate = { src: { lines: 1200, reason: INITIAL_ADOPTION }, scripts: { lines: 40, reason: INITIAL_ADOPTION } };
export const mintedPractice = Object.freeze({ ...authoredPractice, baseline: practiceBaseline, aggregate: practiceAggregate });

const practiceWriters = Object.freeze({
  absent: () => undefined,
  authored: (project) => project.writePractice(authoredPractice),
  minted: (project) => project.writePractice(mintedPractice),
  unreadable: (project) => mkdirSync(join(project.workingDirectory, SOURCE_SIZE_CONFIG_REL)),
});

export const buildParityProject = (descriptor, testContext) => {
  const project = buildProject(testContext);
  const engine = makeFixedEngine(descriptor.canon, testContext);
  if (descriptor.config !== undefined) project.writeConfig(descriptor.config);
  if (descriptor.autonomy !== undefined) project.writeAutonomy(descriptor.autonomy);
  if (descriptor.registration === PRESENT) project.writeRegistration();
  for (const name of descriptor.plans ?? []) project.addPlan(name);
  practiceWriters[descriptor.practice ?? ABSENT](project);
  const inputs = {
    workingDirectory: project.workingDirectory,
    engine,
    codex: descriptor.codex,
    agy: descriptor.agy,
    executor: descriptor.executor,
    author: descriptor.author,
    lens: descriptor.lens === PLACED ? lensPlaced : lensMissing,
    seams: {
      probeFlowStore: () => emptyFlow,
      loadBridgeSettingsRegistry: () => loadRegistry({}),
    },
  };
  return { inputs };
};

export const tokenize = (text, { workingDirectory, engine }) => [
  [engine, ENGINE_TOKEN],
  [workingDirectory, PROJECT_TOKEN],
  [kitRoot, KIT_TOKEN],
].reduce((render, [path, token]) => [realpathSync(path), path].reduce(
  (current, spelling) => current.replaceAll(spelling, token), render,
), text);

const MODULE_EXTENSION = '.mjs';
const TEST_EXTENSION = '.test.mjs';
export const listModuleSources = (directory) => readdirSync(directory, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith(MODULE_EXTENSION) && !entry.name.endsWith(TEST_EXTENSION))
  .map((entry) => join(entry.parentPath, entry.name));

const readSeamNames = ['detectBackends', 'surveyExecutorVehicle', 'surveyAuthorVehicle', 'surveyLens', 'readFile', 'lstat', 'probeFlowStore', 'readRegistration', 'readPlanEntries', 'loadBridgeSettingsRegistry'];
export const buildThrowingReadSeams = () => {
  const calls = [];
  const refuseRead = (name) => () => {
    calls.push(name);
    throw new Error(`unexpected read: ${name}`);
  };
  return { calls, seams: Object.fromEntries(readSeamNames.map((name) => [name, refuseRead(name)])) };
};

export const refusedPlanNames = ['\u0001', '\u007f', '\u0085', LINE_SEPARATOR, '\u2029'].map((character) => `plan${character}.md`);
export const makePlanEntry = (name) => ({ name, isFile: () => true });

export const reviewReadinessCases = Object.freeze([
  ['solo', { codex: NEEDS_SKILL, agy: NEEDS_SKILL }],
  ['reviewed', { codex: READY, agy: NEEDS_SKILL }],
  ['council', { codex: READY, agy: READY }],
]);
export const assertPrintedForEveryReview = async (workingDirectory, { heading, block }) => {
  for (const [recipe, readiness] of reviewReadinessCases) {
    const answer = await run([EXECUTION, OVERRIDE, `${REVIEW_SLOT}=${recipe}`], { workingDirectory, ...readiness });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.match(answer.stdout, heading, `review=${recipe} still prints the ${block} block`);
  }
};
