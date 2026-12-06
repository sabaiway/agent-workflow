import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { CONFIG_REL } from '../orchestration-config.mjs';
import { READY, NEEDS_SKILL } from '../detect-backends.mjs';
import { kitToolPaths } from './tool-paths.mjs';
import { AGY_REVIEW, AUTHORING, CODEX_EXEC, CODEX_REVIEW, EPIC, EXECUTE_SLOT, EXECUTION, FEEDBACK_TRIAGE, JSON_FLAG, LINE_END, MISSING, OVERRIDE, PLACED, REVIEW_SLOT, ROUTINE, SUCCESS, buildProject, councilOverride, delegatedOverride, listModuleSources, run, surveyAuthor } from './harness.test.mjs';

const ACTIVITY = 'sentinel-activity';
const SECTION = 'sentinel-section';
const CONFIG_SOURCE = 'sentinel-config-source';
const HEADER = `resolved recipes for "${ACTIVITY}" (read-only — the orchestrator runs the recipe via the bridge skills, the executor vehicle for carry or the author vehicle for author, and owns any commit; every other carrier never commits):`;
const COST_LANES = 'costLanes';
const RULES_BRIEF = 'rulesBrief';
const BLOCK_NAMES = [RULES_BRIEF, 'reviewLoop', 'readersSweep', 'groundingPreStep', 'feedbackTriage', COST_LANES, 'foldScope', 'specCheck', 'robustnessBrief', 'foldLane', 'autonomy', 'declaredPractice'];
const HUMAN_ORDER = ['flowHalves', 'autonomy', 'readersSweep', 'groundingPreStep', RULES_BRIEF, 'reviewLoop', 'foldScope', 'specCheck', 'robustnessBrief', COST_LANES, 'declaredPractice'];
const WARNINGS = ['sentinel-warning-one', 'sentinel-warning-two'];
const FULL = true;
const EMPTY = false;
const renderPath = join(import.meta.dirname, 'render.mjs');
const COMPOSE_CALL = /\bcompose\w*\s*\(/;
const INDENT = '      ';
const DISPATCH_LINE_COUNT = 5;
const JSON_INDENT = 2;

const buildRecord = (populated) => {
  const blocks = Object.fromEntries(BLOCK_NAMES.map((name) => [name, populated || name === COST_LANES ? [`sentinel-${name}-one`, `sentinel-${name}-two`] : []]));
  if (populated) blocks.flowHalves = ['sentinel-flow-one', 'sentinel-flow-two'];
  const slots = [
    { name: 'author-slot', lines: ['sentinel-author', 'sentinel-author-reason', 'sentinel-author-dispatch'], fields: { recipe: 'sentinel-author-recipe', dispatchForm: ['sentinel-author-json-dispatch'] } },
    { name: 'review-slot', lines: ['sentinel-review', ...blocks.feedbackTriage, 'sentinel-driving-contract'], fields: { recipe: 'sentinel-review-recipe', contracts: ['sentinel-json-contract'] } },
    { name: 'execute-slot', lines: ['sentinel-execute', ...(populated ? ['', ...blocks.foldLane] : [])], fields: { recipe: 'sentinel-execute-recipe' } },
  ];
  return { activity: ACTIVITY, section: SECTION, configSource: CONFIG_SOURCE, slots, blocks, warnings: populated ? WARNINGS : [] };
};
const renderExpectedHuman = (record) => [
  SECTION, '', HEADER, ...record.slots.flatMap((slot) => slot.lines),
  ...HUMAN_ORDER.flatMap((name) => record.blocks[name]?.length || name === COST_LANES ? ['', ...record.blocks[name]] : []),
  ...(record.warnings.length ? ['', 'warnings:', ...record.warnings.map((warning) => `  ⚠ ${warning}`)] : []),
].join(LINE_END);
const renderExpectedJson = (record) => JSON.stringify({
  activity: ACTIVITY, section: SECTION,
  slots: Object.fromEntries(record.slots.map((slot) => [slot.name, slot.fields])),
  ...Object.fromEntries(BLOCK_NAMES.map((name) => [name, record.blocks[name]])),
  ...(Object.hasOwn(record.blocks, 'flowHalves') ? { flowHalves: record.blocks.flowHalves } : {}),
  configSource: CONFIG_SOURCE, warnings: record.warnings,
}, null, JSON_INDENT);

it('spec:procedures/S7 — a single composition feeds both exact renders', async () => {
  const { composeBlocks, renderHuman, renderJson } = await import('./render.mjs');
  for (const populated of [FULL, EMPTY]) {
    const record = buildRecord(populated);
    assert.equal(renderHuman(record), renderExpectedHuman(record));
    assert.equal(renderJson(record), renderExpectedJson(record));
  }
  const doors = await Promise.all([import('./dispatch/index.mjs'), import('./review/index.mjs'), import('./execution/index.mjs'), import('./session/index.mjs')]);
  for (const door of doors) assert.ok(Object.keys(door).some((name) => name.startsWith('compose')));
  const composers = doors.flatMap((door) => Object.keys(door).filter((name) => name.startsWith('compose')));
  assert.ok(composers.length > 0);
  const composerCallPattern = new RegExp(`\\b(?:${composers.join('|')})\\s*\\(`);
  const files = listModuleSources(import.meta.dirname);
  assert.ok(files.includes(renderPath));
  for (const path of files.filter((path) => path !== renderPath)) assert.doesNotMatch(readFileSync(path, 'utf8'), composerCallPattern, path);
  assert.match(composeBlocks.toString(), composerCallPattern);
  const source = readFileSync(renderPath, 'utf8');
  for (const composer of composers) {
    const callPattern = new RegExp(`\\b${composer}\\s*\\(`, 'g');
    assert.equal([...source.matchAll(callPattern)].length, 1, composer);
  }
  for (const render of [renderHuman, renderJson]) assert.doesNotMatch(render.toString(), COMPOSE_CALL);
});

const NO_COMMIT = 'the subagent is never told to commit, never a review backend, never a bridge substitute';
const EXECUTE_SLICE = 'a slice is a set of file-disjoint ledger rows; wording is copied verbatim where wording is a red line';
const executorForm = [EXECUTE_SLICE, 'dispatch: the executor vehicle (.claude/agents/executor.md — placed), in the background', 'the orchestrator verifies every returned slice by running its suites itself', NO_COMMIT, 'honest limit: a Claude Code lane — on a host that cannot dispatch the vehicle, follow this form by hand and say so'].map((line) => `${INDENT}${line}`);
const buildAuthorForm = (slice) => [slice,
  'dispatch: the author vehicle (.claude/agents/author.md — placed), in the background',
  'the orchestrator reviews every returned draft as its own',
  NO_COMMIT,
  "honest limit: a Claude Code lane loaded at session start — dispatch only when this session's agent list shows author with exactly Read, Grep, Glob, Write and Edit; otherwise, a file placed or written during this session included, carry the slice solo and say so; never another subagent",
];
const AUTHOR_SLICES = [
  [AUTHORING, 'author', 'a slice is a brief naming the goal, the governing spec(s) and the ledger constraints; the subagent drafts the plan or the contract from it, and the orchestrator reviews the draft as its own'],
  [AUTHORING, 'fold', "a slice is the round's findings with their dispositions; the subagent edits the plan or the contract in place and returns; the orchestrator runs the self-consistency read itself"],
  [EPIC, 'author', 'a slice is a brief naming the intent, the value, the non-goals and the stories in order; the subagent drafts the epic file from it, and the orchestrator runs the shape check on the draft as its own'],
];
const AUTHOR_STATES = [PLACED, MISSING, 'stale', 'widened', 'unusable'];
const authorCases = AUTHOR_SLICES.flatMap(([activity, slot, slice]) => AUTHOR_STATES.flatMap((author) => [false, true].map((override) => ({ activity, slot, slice, author, override }))));
const splitLines = (answer) => answer.stdout.split(LINE_END);
const runCarried = (project, { activity, slot, executor = PLACED }) => {
  project.writeConfig(JSON.stringify({ [activity]: { [slot]: 'subagent' } }));
  return run([activity], { workingDirectory: project.workingDirectory, executor });
};
const checkPlacedAuthor = async ({ slot, slice, label, source, resolution, answer }, { commandArguments, readiness }) => {
  const lines = splitLines(answer);
  assert.equal(lines[resolution], `  ${slot}: subagent — ${source}`, label);
  const form = buildAuthorForm(slice);
  const end = resolution + 1 + DISPATCH_LINE_COUNT;
  assert.deepEqual(lines.slice(resolution + 1, end), form.map((line) => `${INDENT}${line}`), label);
  assert.doesNotMatch(lines.slice(resolution + 1, end).join(LINE_END), /suite/);
  assert.ok(!lines[end]?.startsWith(INDENT), 'exactly five dispatch lines');
  assert.doesNotMatch(answer.stdout, /dispatch: the executor vehicle|the orchestrator verifies every returned slice by running its suites itself|follow this form by hand and say so/);
  assert.ok(!lines.includes(`${INDENT}${EXECUTE_SLICE}`), label);
  const jsonAnswer = await run([...commandArguments, JSON_FLAG], readiness);
  assert.equal(jsonAnswer.code, SUCCESS, jsonAnswer.stderr);
  const resolved = JSON.parse(jsonAnswer.stdout).slots[slot];
  assert.equal(resolved.recipe, 'subagent', label);
  assert.ok(Object.values(resolved).some((field) => Array.isArray(field) && field.length === form.length && field.every((line, index) => line === form[index])), 'the JSON slot carries the same author dispatch form');
};
const checkDegradedAuthor = ({ slot, author, label, source, resolution, answer }, override) => {
  const lines = splitLines(answer);
  assert.equal(lines[resolution], `  ${slot}: solo — ${source} (requested subagent → degraded)`, label);
  const reason = lines[resolution + 1];
  for (const fact of ['author vehicle', author, '/agent-workflow-kit agents', surveyAuthor(author)().reason].filter(Boolean)) assert.ok(reason.includes(fact), `${label}: ${fact}`);
  assert.doesNotMatch(answer.stdout, /dispatch: the (author|executor) vehicle/);
  if (override) assert.ok(answer.stdout.includes(`override "${slot}=subagent" could not be satisfied here — degraded to solo`), label);
  else assert.doesNotMatch(answer.stdout, /could not be satisfied here/);
};
const checkAuthorCase = async (project, { activity, slot, slice, author, override }) => {
  const label = `${activity}.${slot}: ${author}, override=${override}`;
  const config = JSON.stringify({ [activity]: { [slot]: override ? 'solo' : 'subagent' } });
  project.writeConfig(config);
  const commandArguments = [activity, ...(override ? [OVERRIDE, `${slot}=subagent`] : [])];
  const readiness = { workingDirectory: project.workingDirectory, author, executor: author === PLACED ? MISSING : PLACED };
  const answer = await run(commandArguments, readiness);
  assert.equal(answer.code, SUCCESS, answer.stderr);
  const resolution = splitLines(answer).findIndex((line) => line.startsWith(`  ${slot}: `));
  assert.ok(resolution >= 0, label);
  const source = override ? 'from --override' : 'from docs/ai/orchestration.json';
  const facts = { slot, author, slice, label, source, resolution, answer };
  if (author === PLACED) await checkPlacedAuthor(facts, { commandArguments, readiness });
  else checkDegradedAuthor(facts, override);
  assert.equal(readFileSync(join(project.workingDirectory, CONFIG_REL), 'utf8'), config, label);
};

it('spec:carriers/S5 — the carry and author forms follow their own surveyed role, including every author state and override', async (testContext) => {
  const project = buildProject(testContext);
  const answer = await runCarried(project, { activity: EXECUTION, slot: EXECUTE_SLOT });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  assert.match(answer.stdout, /execute: subagent — from docs\/ai\/orchestration\.json/);
  for (const line of executorForm) assert.ok(splitLines(answer).includes(line), line);
  assert.doesNotMatch(answer.stdout, /the placed subagent vehicle/, 'the form REPLACES the one-liner, it never rides beside it');
  for (const authorCase of authorCases) await checkAuthorCase(project, authorCase);
  project.writeConfig(JSON.stringify({ [EXECUTION]: { execute: 'subagent' } }));
  const missingExecutorAnswer = await run([EXECUTION], { workingDirectory: project.workingDirectory, author: PLACED, executor: MISSING });
  assert.match(missingExecutorAnswer.stdout, /execute: solo — from docs\/ai\/orchestration\.json \(requested subagent → degraded\)/);
  const reason = splitLines(missingExecutorAnswer).find((line) => line.includes('↳') && line.includes('executor'));
  for (const fact of ['executor vehicle', MISSING, '/agent-workflow-kit agents']) assert.ok(reason.includes(fact), fact);
  assert.doesNotMatch(missingExecutorAnswer.stdout, /dispatch: the (author|executor) vehicle/);
});

it('routine renders all four parallel x carrier cells', async (testContext) => {
  const project = buildProject(testContext);
  for (const [carrier, commandArguments, line] of [
    ['subagent', [], '  parallel: on — file-disjoint slices dispatch concurrently — computed default'],
    ['subagent', [OVERRIDE, 'parallel=off'], '  parallel: off — one slice at a time — from --override'],
    ['solo', [], '  parallel: on (no effect while the carrier is solo) — computed default'],
    ['solo', [OVERRIDE, 'parallel=off'], '  parallel: off — one slice at a time (no effect while the carrier is solo) — from --override'],
  ]) {
    project.writeConfig(JSON.stringify({ routine: { carrier } }));
    assert.ok(splitLines(await run([ROUTINE, ...commandArguments], { workingDirectory: project.workingDirectory, executor: PLACED })).includes(line), `carrier ${carrier} ${commandArguments.join(' ')}`);
  }
});
it('solo, delegated and a missing vehicle render today lines, and an --override leaves the config byte-identical', async (testContext) => {
  const project = buildProject(testContext);
  const missingCarrierAnswer = await runCarried(project, { activity: ROUTINE, slot: 'carrier', executor: MISSING });
  assert.match(missingCarrierAnswer.stdout, /carrier: solo — from docs\/ai\/orchestration\.json \(requested subagent → degraded\)/);
  assert.match(missingCarrierAnswer.stdout, /↳ .*executor/);
  project.writeConfig(JSON.stringify({ [EXECUTION]: { execute: 'delegated', review: 'solo' } }));
  const placedExecutorInputs = { workingDirectory: project.workingDirectory, executor: PLACED };
  const bridged = await run([EXECUTION], placedExecutorInputs);
  assert.match(bridged.stdout, /execute: delegated — from docs\/ai\/orchestration\.json → codex-exec/);
  assert.match(bridged.stdout, /codex-exec — driving contract/);
  assert.match(bridged.stdout, /review: solo — from docs\/ai\/orchestration\.json/);
  project.writeConfig(JSON.stringify({ [EXECUTION]: { execute: 'subagent' } }));
  const hashConfig = () => createHash('sha256').update(readFileSync(join(project.workingDirectory, CONFIG_REL))).digest('hex');
  const before = hashConfig();
  const solo = await run([EXECUTION, OVERRIDE, 'execute=solo'], placedExecutorInputs);
  assert.equal(solo.code, SUCCESS, solo.stderr);
  assert.match(solo.stdout, /execute: solo — from --override/);
  assert.equal(hashConfig(), before, 'a per-run override never touches the config file');
  for (const answer of [missingCarrierAnswer, bridged, solo]) assert.doesNotMatch(answer.stdout, /dispatch: the executor vehicle/, 'no form outside a resolved subagent slot');
});

it('emits activity, section, per-slot resolution, configSource, warnings', async (testContext) => {
  const { workingDirectory } = buildProject(testContext);
  const answer = await run([EXECUTION, JSON_FLAG], { workingDirectory, codex: READY, agy: NEEDS_SKILL });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  const envelope = JSON.parse(answer.stdout);
  assert.deepEqual(Object.keys(envelope).sort(), ['activity', 'autonomy', 'configSource', COST_LANES, 'declaredPractice', 'feedbackTriage', 'foldLane', 'foldScope', 'groundingPreStep', 'readersSweep', RULES_BRIEF, 'reviewLoop', 'robustnessBrief', 'section', 'slots', 'specCheck', 'warnings'].sort());
  assert.equal(Object.keys(envelope)[Object.keys(envelope).indexOf(RULES_BRIEF) + 1], 'reviewLoop');
  assert.equal(envelope.activity, EXECUTION);
  assert.match(envelope.section, /## plan-execution/);
  for (const slot of [EXECUTE_SLOT, REVIEW_SLOT]) {
    assert.ok(envelope.slots[slot], `slot ${slot} present`);
    assert.deepEqual(Object.keys(envelope.slots[slot]).sort(), ['backends', 'contracts', 'degradedFrom', 'reason', 'recipe', 'source'].sort());
  }
  assert.ok(Array.isArray(envelope.warnings));
});
it('the feedback-triage advisor block stays an empty array for the other three activities', async (testContext) => {
  const { workingDirectory } = buildProject(testContext);
  for (const activity of [AUTHORING, EXECUTION, ROUTINE]) {
    assert.deepEqual(JSON.parse((await run([activity, JSON_FLAG], { workingDirectory, codex: READY, agy: READY })).stdout).feedbackTriage, [], activity);
  }
});

const wrapperCases = [
  ['council prints BOTH dispatched wrappers (codex-review + agy-review) with the every-round reminder', [AUTHORING, ...councilOverride], { codex: READY, agy: READY }, /review: council .*→ run every backend every round: codex-review \+ agy-review/],
  ['reviewed prints the single dispatched wrapper (codex-review), no every-round reminder', [AUTHORING], { codex: READY, agy: NEEDS_SKILL }, /review: reviewed — computed default → codex-review/, /run every backend every round/],
  ['delegated prints the codex-exec executor wrapper', [EXECUTION, ...delegatedOverride], { codex: READY, agy: NEEDS_SKILL }, /execute: delegated .*→ codex-exec/],
  ['solo prints NO backend set (nothing dispatched)', [AUTHORING], { codex: NEEDS_SKILL, agy: NEEDS_SKILL }, /^  review: solo — computed default$/m],
];
for (const [name, commandArguments, readiness, pattern, excluded] of wrapperCases) {
  it(name, async (testContext) => {
    const { workingDirectory } = buildProject(testContext);
    const answer = await run(commandArguments, { workingDirectory, ...readiness });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.match(answer.stdout, pattern);
    if (excluded) assert.ok(!excluded.test(answer.stdout), 'a single-backend recipe carries no every-round set');
  });
}

it('--json carries the per-slot wrapper set, drift-guarded to the bridge manifests (non-vacuous)', async (testContext) => {
  const { workingDirectory } = buildProject(testContext);
  const council = JSON.parse((await run([AUTHORING, ...councilOverride, JSON_FLAG], { workingDirectory, codex: READY, agy: READY })).stdout);
  assert.deepEqual(council.slots.review.backends, [CODEX_REVIEW, AGY_REVIEW]);
  const delegated = JSON.parse((await run([EXECUTION, ...delegatedOverride, JSON_FLAG], { workingDirectory, codex: READY, agy: NEEDS_SKILL })).stdout);
  assert.deepEqual(delegated.slots.execute.backends, [CODEX_EXEC]);
  const solo = JSON.parse((await run([AUTHORING, JSON_FLAG], { workingDirectory, codex: NEEDS_SKILL, agy: NEEDS_SKILL })).stdout);
  assert.deepEqual(solo.slots.review.backends, [], 'solo → empty backend set');
});

it('a council degraded to reviewed prints only the surviving wrapper (set follows the EFFECTIVE recipe)', async (testContext) => {
  const { workingDirectory } = buildProject(testContext);
  const answer = await run([AUTHORING, ...councilOverride, JSON_FLAG], { workingDirectory, codex: READY, agy: NEEDS_SKILL });
  const envelope = JSON.parse(answer.stdout);
  assert.equal(envelope.slots.review.recipe, 'reviewed', 'council degraded to reviewed (only codex ready)');
  assert.deepEqual(envelope.slots.review.backends, [CODEX_REVIEW], 'the set reflects the dispatched, effective recipe');
});

const RULES_RENDER_CASES = [
  [AUTHORING, 'council', true], [AUTHORING, 'solo', true],
  [EXECUTION, 'council', true], [EXECUTION, 'solo', true],
  [EPIC, 'solo', false], [FEEDBACK_TRIAGE, 'solo', false],
];
const BLOCK_GAP = LINE_END + LINE_END;
const assertRulesPosition = (human, envelope) => {
  const before = [envelope.groundingPreStep, envelope.readersSweep, envelope.autonomy].find((lines) => lines.length);
  const following = [envelope.reviewLoop, envelope.foldScope, envelope.costLanes].find((lines) => lines.length);
  const contiguous = [before, envelope.rulesBrief, following].map((lines) => lines.join(LINE_END)).join(BLOCK_GAP);
  assert.ok(human.includes(contiguous), 'rules brief occupies the review-loop block\'s preceding place');
};

for (const [activity, recipe, expected] of RULES_RENDER_CASES) {
  it(`${activity} ${recipe}: human and JSON rules brief at its own place`, async (testContext) => {
    const project = buildProject(testContext);
    project.writeConfig({ [activity]: { review: recipe } });
    const inputs = { workingDirectory: project.workingDirectory, codex: READY, agy: READY };
    const human = await run([activity], inputs);
    const structured = await run([activity, JSON_FLAG], inputs);
    assert.equal(human.code, SUCCESS, human.stderr);
    assert.equal(structured.code, SUCCESS, structured.stderr);
    const envelope = JSON.parse(structured.stdout);
    const keys = Object.keys(envelope);
    assert.ok(keys.includes(RULES_BRIEF), 'JSON carries rulesBrief');
    assert.equal(keys[keys.indexOf(RULES_BRIEF) + 1], 'reviewLoop');
    const { composeRulesBrief } = await import('./review/index.mjs');
    if (expected) {
      assert.ok(envelope.rulesBrief.length > 0);
      assert.deepEqual(envelope.rulesBrief, composeRulesBrief({ activity, toolPaths: kitToolPaths }));
      assert.equal(envelope.reviewLoop.length > 0, recipe === 'council');
      assertRulesPosition(human.stdout, envelope);
    } else {
      assert.deepEqual(envelope.rulesBrief, []);
      const [heading] = composeRulesBrief({ activity: AUTHORING, toolPaths: kitToolPaths });
      assert.ok(!human.stdout.includes(heading));
    }
  });
}

