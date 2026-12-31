import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EMPTY_TEXT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { CONFIG_REL } from '../orchestration-config.mjs';
import { JSON_INDENT, collectWarnings } from './expected-lines.test.mjs';
import { AUTHORING, EPIC, EXECUTE_SLOT, EXECUTION, GROUNDING_BLOCK, JSON_FLAG, LINE_END, MISSING, OVERRIDE, PLACED, REVIEW_SLOT, ROUTINE, SUCCESS, WARNING_PREFIX, buildProject, councilOverride, delegatedOverride, listModuleSources, run } from './harness.test.mjs';

const ACTIVITY = 'sentinel-activity';
const LOCATIONS = ['sentinel-locations-line'];
const SECTION = 'sentinel-section';
const CONFIG_SOURCE = 'sentinel-config-source';
const HEADER = `resolved recipes for "${ACTIVITY}" (read-only — the orchestrator runs the recipe via the bridge skills, the executor vehicle for carry or the author vehicle for author, and owns any commit; every other carrier never commits):`;
const COST_LANES = 'costLanes';
const FLOW_HALVES = 'flowHalves';
const BLOCK_NAMES = ['rulesBrief', 'reviewLoop', 'readersSweep', GROUNDING_BLOCK, 'feedbackTriage', COST_LANES, 'foldScope', 'specCheck', 'robustnessBrief', 'foldLane', 'autonomy', 'declaredPractice'];
const WARNINGS = ['sentinel-warning-one', 'sentinel-warning-two'];

const buildRecord = (populated) => {
  const blocks = Object.fromEntries(BLOCK_NAMES.map((name) => [name, populated || name === COST_LANES ? [`sentinel-${name}-one`, `sentinel-${name}-two`] : []]));
  const flowBlock = populated ? { [FLOW_HALVES]: ['sentinel-flow-one', 'sentinel-flow-two'] } : {};
  const slots = [
    { name: 'author-slot', lines: ['sentinel-author', 'sentinel-author-reason', 'sentinel-author-dispatch'], fields: { recipe: 'sentinel-author-recipe', dispatchForm: ['sentinel-author-json-dispatch'] } },
    { name: 'review-slot', lines: ['sentinel-review', ...blocks.feedbackTriage, 'sentinel-driving-contract'], fields: { recipe: 'sentinel-review-recipe', contracts: ['sentinel-json-contract'] } },
    { name: 'execute-slot', lines: ['sentinel-execute', ...(populated ? [EMPTY_TEXT, ...blocks.foldLane] : [])], fields: { recipe: 'sentinel-execute-recipe' } },
  ];
  return { activity: ACTIVITY, locations: LOCATIONS, section: SECTION, configSource: CONFIG_SOURCE, slots, blocks: { ...blocks, ...flowBlock }, warnings: populated ? WARNINGS : [] };
};
const FILLED_HUMAN_LINES = [
  'sentinel-locations-line', '', 'sentinel-section', '', HEADER,
  'sentinel-author', 'sentinel-author-reason', 'sentinel-author-dispatch',
  'sentinel-review', 'sentinel-feedbackTriage-one', 'sentinel-feedbackTriage-two', 'sentinel-driving-contract',
  'sentinel-execute', '', 'sentinel-foldLane-one', 'sentinel-foldLane-two',
  '', 'sentinel-flow-one', 'sentinel-flow-two',
  '', 'sentinel-autonomy-one', 'sentinel-autonomy-two',
  '', 'sentinel-readersSweep-one', 'sentinel-readersSweep-two',
  '', 'sentinel-groundingPreStep-one', 'sentinel-groundingPreStep-two',
  '', 'sentinel-rulesBrief-one', 'sentinel-rulesBrief-two',
  '', 'sentinel-reviewLoop-one', 'sentinel-reviewLoop-two',
  '', 'sentinel-foldScope-one', 'sentinel-foldScope-two',
  '', 'sentinel-specCheck-one', 'sentinel-specCheck-two',
  '', 'sentinel-robustnessBrief-one', 'sentinel-robustnessBrief-two',
  '', 'sentinel-costLanes-one', 'sentinel-costLanes-two',
  '', 'sentinel-declaredPractice-one', 'sentinel-declaredPractice-two',
  '', 'warnings:', '  ⚠ sentinel-warning-one', '  ⚠ sentinel-warning-two',
];
const EMPTY_HUMAN_LINES = [
  'sentinel-locations-line', '', 'sentinel-section', '', HEADER,
  'sentinel-author', 'sentinel-author-reason', 'sentinel-author-dispatch', 'sentinel-review', 'sentinel-driving-contract', 'sentinel-execute',
  '', 'sentinel-costLanes-one', 'sentinel-costLanes-two',
];
const JSON_SLOTS = {
  'author-slot': { recipe: 'sentinel-author-recipe', dispatchForm: ['sentinel-author-json-dispatch'] },
  'review-slot': { recipe: 'sentinel-review-recipe', contracts: ['sentinel-json-contract'] },
  'execute-slot': { recipe: 'sentinel-execute-recipe' },
};
const FILLED_JSON = {
  activity: 'sentinel-activity', locations: ['sentinel-locations-line'], section: 'sentinel-section', slots: JSON_SLOTS,
  rulesBrief: ['sentinel-rulesBrief-one', 'sentinel-rulesBrief-two'],
  reviewLoop: ['sentinel-reviewLoop-one', 'sentinel-reviewLoop-two'],
  readersSweep: ['sentinel-readersSweep-one', 'sentinel-readersSweep-two'],
  groundingPreStep: ['sentinel-groundingPreStep-one', 'sentinel-groundingPreStep-two'],
  feedbackTriage: ['sentinel-feedbackTriage-one', 'sentinel-feedbackTriage-two'],
  costLanes: ['sentinel-costLanes-one', 'sentinel-costLanes-two'],
  foldScope: ['sentinel-foldScope-one', 'sentinel-foldScope-two'],
  specCheck: ['sentinel-specCheck-one', 'sentinel-specCheck-two'],
  robustnessBrief: ['sentinel-robustnessBrief-one', 'sentinel-robustnessBrief-two'],
  foldLane: ['sentinel-foldLane-one', 'sentinel-foldLane-two'],
  autonomy: ['sentinel-autonomy-one', 'sentinel-autonomy-two'],
  declaredPractice: ['sentinel-declaredPractice-one', 'sentinel-declaredPractice-two'],
  flowHalves: ['sentinel-flow-one', 'sentinel-flow-two'],
  configSource: 'sentinel-config-source', warnings: ['sentinel-warning-one', 'sentinel-warning-two'],
};
const EMPTY_JSON = {
  activity: 'sentinel-activity', locations: ['sentinel-locations-line'], section: 'sentinel-section', slots: JSON_SLOTS,
  rulesBrief: [],
  reviewLoop: [],
  readersSweep: [],
  groundingPreStep: [],
  feedbackTriage: [],
  costLanes: ['sentinel-costLanes-one', 'sentinel-costLanes-two'],
  foldScope: [],
  specCheck: [],
  robustnessBrief: [],
  foldLane: [],
  autonomy: [],
  declaredPractice: [],
  configSource: 'sentinel-config-source', warnings: [],
};

const RENDER_PATH = './render.mjs';
const BLOCK_COMPOSER_PREFIX = 'compose';
const LOCATIONS_COMPOSER = 'composeLocationLines';
const COMPOSER_MODULES = [
  { modulePath: './dispatch/index.mjs', composerPrefix: BLOCK_COMPOSER_PREFIX },
  { modulePath: './review/index.mjs', composerPrefix: BLOCK_COMPOSER_PREFIX },
  { modulePath: './execution/index.mjs', composerPrefix: BLOCK_COMPOSER_PREFIX },
  { modulePath: './session/index.mjs', composerPrefix: BLOCK_COMPOSER_PREFIX },
  { modulePath: './tool-paths.mjs', composerPrefix: LOCATIONS_COMPOSER },
];
const COMPOSE_CALL = /\bcompose\w*\s*\(/;
const SINGLE_CALL = 1;
const countCalls = (source, composer) => [...source.matchAll(new RegExp(`\\b${composer}\\s*\\(`, 'gu'))].length;
const recordCases = [
  { name: 'a record with every block filled', record: buildRecord(true), humanLines: FILLED_HUMAN_LINES, jsonDocument: FILLED_JSON },
  { name: 'a record with every optional block empty', record: buildRecord(false), humanLines: EMPTY_HUMAN_LINES, jsonDocument: EMPTY_JSON },
];
describe('spec:procedures/S7 a single composition feeds both exact renders', () => {
  for (const { name, record, humanLines, jsonDocument } of recordCases) {
    it(`${name}: the human render keeps its order and adds nothing`, async () => {
      const { renderHuman } = await import(RENDER_PATH);
      assert.equal(renderHuman(record), humanLines.join(LINE_END));
    });
    it(`${name}: the JSON render keeps its keys and their order`, async () => {
      const { renderJson } = await import(RENDER_PATH);
      assert.equal(renderJson(record), JSON.stringify(jsonDocument, null, JSON_INDENT));
    });
  }
  for (const { modulePath, composerPrefix } of COMPOSER_MODULES) {
    it(`composeBlocks alone calls each composer of ${modulePath}, once`, async () => {
      const { composeBlocks } = await import(RENDER_PATH);
      const composers = Object.keys(await import(modulePath)).filter((name) => name.startsWith(composerPrefix));
      assert.notDeepEqual(composers, []);
      const renderPath = join(import.meta.dirname, RENDER_PATH);
      const sourcePaths = listModuleSources(import.meta.dirname);
      assert.ok(sourcePaths.includes(renderPath));
      const listCallers = (composer) => sourcePaths.filter((sourcePath) => countCalls(readFileSync(sourcePath, TEXT_ENCODING), composer) > 0);
      for (const composer of composers) {
        assert.deepEqual(listCallers(composer), [renderPath], composer);
        assert.equal(countCalls(readFileSync(renderPath, TEXT_ENCODING), composer), SINGLE_CALL, composer);
        assert.equal(countCalls(composeBlocks.toString(), composer), SINGLE_CALL, composer);
      }
    });
  }
  it('neither render calls a compose function', async () => {
    const { renderHuman, renderJson } = await import(RENDER_PATH);
    for (const render of [renderHuman, renderJson]) assert.doesNotMatch(render.toString(), COMPOSE_CALL);
  });
});

const DETAIL_INDENT = '      ';
const SUBAGENT = 'subagent';
const SOLO = 'solo';
const AUTHOR_SLOT = 'author';
const FOLD_SLOT = 'fold';
const CARRIER_SLOT = 'carrier';
const PARALLEL_SLOT = 'parallel';
const NO_COMMIT = 'the subagent is never told to commit, never a review backend, never a bridge substitute';
const EXECUTOR_FORM = [
  'a slice is a set of file-disjoint ledger rows; wording is copied verbatim where wording is a red line',
  'dispatch: the executor vehicle (.claude/agents/executor.md — placed), in the background',
  'the orchestrator verifies every returned slice by running its suites itself',
  NO_COMMIT,
  'honest limit: a Claude Code lane — on a host that cannot dispatch the vehicle, follow this form by hand and say so',
];
const AUTHOR_DISPATCH = [
  'dispatch: the author vehicle (.claude/agents/author.md — placed), in the background',
  'the orchestrator reviews every returned draft as its own',
  NO_COMMIT,
  "honest limit: a Claude Code lane loaded at session start — dispatch only when this session's agent list shows author with exactly Read, Grep, Glob, Write and Edit; otherwise, a file placed or written during this session included, carry the slice solo and say so; never another subagent",
];
const PLAN_FORM = ['a slice is a brief naming the goal, the governing spec(s) and the ledger constraints; the subagent drafts the plan or the contract from it, and the orchestrator reviews the draft as its own', ...AUTHOR_DISPATCH];
const FOLD_FORM = ["a slice is the round's findings with their dispositions; the subagent edits the plan or the contract in place and returns; the orchestrator runs the self-consistency read itself", ...AUTHOR_DISPATCH];
const EPIC_FORM = ['a slice is a brief naming the intent, the value, the non-goals and the stories in order; the subagent drafts the epic file from it, and the orchestrator runs the shape check on the draft as its own', ...AUTHOR_DISPATCH];
const AUTHOR_SHORTFALL = 'Subagent needs 1 provider(s) providing author, but only 0 ready — the author vehicle is ';
const EXECUTOR_SHORTFALL = 'Subagent needs 1 provider(s) providing carry, but only 0 ready — the executor vehicle is ';
const MISSING_REMEDY = 'missing — place it with: /agent-workflow-kit agents';

const readSlotLines = (stdout, slot) => {
  const lines = stdout.split(LINE_END);
  const [slotLine, ...followingLines] = lines.slice(lines.findIndex((line) => line.startsWith(`  ${slot}: `)));
  const end = followingLines.findIndex((line) => !line.startsWith(DETAIL_INDENT));
  return [slotLine, ...followingLines.filter((line, index) => index < end)];
};
const runConfigured = async (testContext, { config, commandArguments, readiness }) => {
  const project = buildProject(testContext);
  project.writeConfig(config);
  const answer = await run(commandArguments, { ...project, ...readiness });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  return { project, stdout: answer.stdout };
};

const PLACED_CASES = [
  { name: 'the executor form for plan-execution.execute', activity: EXECUTION, slot: EXECUTE_SLOT, readiness: { executor: PLACED }, form: EXECUTOR_FORM },
  { name: 'the author form for plan-authoring.fold', activity: AUTHORING, slot: FOLD_SLOT, readiness: { author: PLACED }, form: FOLD_FORM },
  { name: 'the author form for epic.author', activity: EPIC, slot: AUTHOR_SLOT, readiness: { author: PLACED }, form: EPIC_FORM },
];
const authorFormCases = PLACED_CASES.filter(({ readiness }) => readiness.author === PLACED);
const DEGRADED_CASES = [
  { name: 'a missing author vehicle', activity: AUTHORING, slot: AUTHOR_SLOT, readiness: { author: MISSING, executor: PLACED }, reason: `${AUTHOR_SHORTFALL}${MISSING_REMEDY}` },
  { name: 'a stale author vehicle', activity: AUTHORING, slot: FOLD_SLOT, readiness: { author: 'stale', executor: PLACED }, reason: `${AUTHOR_SHORTFALL}stale (author template is stale) — write it current with: /agent-workflow-kit agents` },
  { name: 'a widened author vehicle', activity: EPIC, slot: AUTHOR_SLOT, readiness: { author: 'widened', executor: PLACED }, reason: `${AUTHOR_SHORTFALL}widened (author template is widened) — write it current with: /agent-workflow-kit agents` },
  { name: 'an unusable author vehicle', activity: AUTHORING, slot: AUTHOR_SLOT, readiness: { author: 'unusable', executor: PLACED }, reason: `${AUTHOR_SHORTFALL}unusable (author template is unusable) — fix or remove .claude/agents/author.md, then place it with: /agent-workflow-kit agents` },
  { name: 'a missing executor vehicle', activity: EXECUTION, slot: EXECUTE_SLOT, readiness: { author: PLACED, executor: MISSING }, reason: `${EXECUTOR_SHORTFALL}${MISSING_REMEDY}` },
  { name: 'a missing executor vehicle', activity: ROUTINE, slot: CARRIER_SLOT, readiness: { author: PLACED, executor: MISSING }, reason: `${EXECUTOR_SHORTFALL}${MISSING_REMEDY}` },
];
const slotLineCases = [
  { name: 'a satisfied council override names every bridge', activity: AUTHORING, slot: REVIEW_SLOT, overrideArguments: councilOverride, slotLine: '  review: council — from --override → run every backend every round: codex-review + agy-review' },
  { name: 'a satisfied delegated override names its one bridge', activity: EXECUTION, slot: EXECUTE_SLOT, overrideArguments: delegatedOverride, slotLine: '  execute: delegated — from --override → codex-exec' },
  { name: 'a configured solo dispatches no ready bridge', config: { [AUTHORING]: { [REVIEW_SLOT]: SOLO } }, activity: AUTHORING, slot: REVIEW_SLOT, slotLine: '  review: solo — from docs/ai/orchestration.json' },
  { name: 'parallel on under a subagent carrier', config: { [ROUTINE]: { [CARRIER_SLOT]: SUBAGENT } }, activity: ROUTINE, slot: PARALLEL_SLOT, slotLine: '  parallel: on — file-disjoint slices dispatch concurrently — computed default' },
  { name: 'parallel off under a subagent carrier', config: { [ROUTINE]: { [CARRIER_SLOT]: SUBAGENT } }, activity: ROUTINE, slot: PARALLEL_SLOT, overrideArguments: [OVERRIDE, 'parallel=off'], slotLine: '  parallel: off — one slice at a time — from --override' },
];

describe('spec:carriers/S5 each slot renders the form and the line of its own resolved carrier', () => {
  for (const { name, activity, slot, readiness, form } of PLACED_CASES) {
    it(`${name}, whole, with no warning`, async (testContext) => {
      const { stdout } = await runConfigured(testContext, { config: { [activity]: { [slot]: SUBAGENT } }, commandArguments: [activity], readiness });
      assert.deepEqual(readSlotLines(stdout, slot), [`  ${slot}: subagent — from docs/ai/orchestration.json`, ...form.map((line) => `${DETAIL_INDENT}${line}`)]);
      assert.deepEqual(collectWarnings(stdout), []);
    });
  }
  for (const { name, activity, slot, readiness, form } of authorFormCases) {
    it(`${name}, unindented in the JSON slot`, async (testContext) => {
      const { stdout } = await runConfigured(testContext, { config: { [activity]: { [slot]: SUBAGENT } }, commandArguments: [activity, JSON_FLAG], readiness });
      assert.deepEqual(JSON.parse(stdout).slots[slot], { recipe: SUBAGENT, source: 'config', degradedFrom: null, reason: null, backends: [], contracts: [], dispatchForm: form });
    });
  }
  it('an override to a placed author vehicle renders the author form and names its source, in both renders', async (testContext) => {
    const commandArguments = [AUTHORING, OVERRIDE, 'author=subagent'];
    const { project, stdout } = await runConfigured(testContext, { config: { [AUTHORING]: { [AUTHOR_SLOT]: SOLO } }, commandArguments, readiness: { author: PLACED } });
    const jsonAnswer = await run([...commandArguments, JSON_FLAG], { ...project, author: PLACED });
    assert.equal(jsonAnswer.code, SUCCESS, jsonAnswer.stderr);
    assert.deepEqual(JSON.parse(jsonAnswer.stdout).slots[AUTHOR_SLOT], { recipe: SUBAGENT, source: 'override', degradedFrom: null, reason: null, backends: [], contracts: [], dispatchForm: PLAN_FORM });
    assert.deepEqual(readSlotLines(stdout, AUTHOR_SLOT), ['  author: subagent — from --override', ...PLAN_FORM.map((line) => `${DETAIL_INDENT}${line}`)]);
    assert.deepEqual(collectWarnings(stdout), []);
  });
  for (const { name, activity, slot, readiness, reason } of DEGRADED_CASES) {
    it(`${name} degrades ${activity}.${slot} to solo with its remedy, no form and no warning`, async (testContext) => {
      const { stdout } = await runConfigured(testContext, { config: { [activity]: { [slot]: SUBAGENT } }, commandArguments: [activity], readiness });
      assert.deepEqual(readSlotLines(stdout, slot), [`  ${slot}: solo — from docs/ai/orchestration.json (requested subagent → degraded)`, `${DETAIL_INDENT}↳ ${reason}`]);
      assert.deepEqual(collectWarnings(stdout), []);
    });
  }
  it('an override to a missing author vehicle degrades with one warning', async (testContext) => {
    const { stdout } = await runConfigured(testContext, { config: { [AUTHORING]: { [FOLD_SLOT]: SOLO } }, commandArguments: [AUTHORING, OVERRIDE, 'fold=subagent'], readiness: { author: MISSING } });
    const reason = `${AUTHOR_SHORTFALL}${MISSING_REMEDY}`;
    assert.deepEqual(readSlotLines(stdout, FOLD_SLOT), ['  fold: solo — from --override (requested subagent → degraded)', `${DETAIL_INDENT}↳ ${reason}`]);
    assert.deepEqual(collectWarnings(stdout), [`${WARNING_PREFIX}override "fold=subagent" could not be satisfied here — degraded to solo (${reason}). Tell the user.`]);
  });
  for (const { name, config = {}, activity, slot, overrideArguments = [], slotLine } of slotLineCases) {
    it(name, async (testContext) => {
      const { stdout } = await runConfigured(testContext, { config, commandArguments: [activity, ...overrideArguments], readiness: { executor: PLACED } });
      const [renderedLine] = readSlotLines(stdout, slot);
      assert.equal(renderedLine, slotLine);
    });
  }
  it('an override to solo drops the form of a placed executor and leaves the config file as it was', async (testContext) => {
    const configText = JSON.stringify({ [EXECUTION]: { [EXECUTE_SLOT]: SUBAGENT } });
    const { project, stdout } = await runConfigured(testContext, { config: configText, commandArguments: [EXECUTION, OVERRIDE, 'execute=solo'], readiness: { executor: PLACED } });
    assert.deepEqual(readSlotLines(stdout, EXECUTE_SLOT), ['  execute: solo — from --override']);
    assert.equal(readFileSync(join(project.workingDirectory, CONFIG_REL), TEXT_ENCODING), configText);
  });
});
