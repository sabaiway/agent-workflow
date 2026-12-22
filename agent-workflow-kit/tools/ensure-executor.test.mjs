import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeTemporaryDirectory } from '../../scripts/testing/repository-builders/index.mjs';
import { LINE_FEED, SPACE, SUCCESS_EXIT, TEXT_ENCODING, TEXT_TYPE } from '../../scripts/testing/process-text/index.mjs';
import { DOCS_TREE, PACKAGE_JSON } from '../references/scripts/shared/index.mjs';
import {
  AGENTS_DIR, CLAUDE_DIR, EXECUTOR_VEHICLE, EXECUTOR_VEHICLE_REL, EXPECTED_WORKFLOW_VERSION,
  WORKFLOW_STAMP, executorBodyDiffers, readBundledAgents,
} from './cheap-agents-read.mjs';
import { main as reconcileConfigs } from './ensure-configs.mjs';
import { EXECUTOR_OP, ensureExecutor } from './ensure-executor.mjs';
import { DRY_RUN_TOKENS, ENSURE_OPS, ENSURE_TOKENS, RELAYED_ENSURE_TOKENS, WRITE_TOKENS } from './ensure-vocabulary.mjs';
import {
  ACCESS_DENIED, BUNDLE_UNREADABLE_CAUSE, CURRENT, EMPTY_LENGTH, FAILED, FIRST_ENTRY, MALFORMED_JSON, NO_CALL_COUNT, OUTCOME_SEPARATOR,
  PACKAGE_MANIFEST, RECURSIVE, SINGLE_CALL_COUNT, UNICODE_PATTERN, WRONG_NODE_CAUSE,
  copyProject, denyAccessToPath, freezeRows, kitRoot, recordSpawn, testRows,
} from './ensure.test/harness.test.mjs';
import { buildRecommendations, formatRecommendations } from './recommendations.mjs';
import { escapeRegExp } from './repo-lex.mjs';
import { snapshotTree, writeFixture } from '../test/tier-walk-harness.test.mjs';
import { VEHICLES_REL } from './vehicle-settings.mjs';

const toolsRoot = fileURLToPath(new URL('./', import.meta.url));
const SETTINGS = Object.freeze({ executor: Object.freeze({ model: 'sonnet', effort: 'medium', fallback: 'opus' }) });
const CUSTOM_BODY = '---\nname: executor\nmodel: hand-edit\neffort: low\n---\nKeep until re-derived\n';
const FILE_SETTINGS_LABEL = 'file settings';
const MALFORMED_SETTINGS_LABEL = 'malformed settings';
const runModes = freezeRows([{ name: 'preview', dryRun: true }, { name: 'run', dryRun: false }]);
const settingsStates = freezeRows([
  { name: 'default settings' }, { name: FILE_SETTINGS_LABEL, settings: SETTINGS },
]);
const DIRECTORY_NODE = 'directory-node';
const SYMBOLIC_LINK_NODE = 'symbolic-link-node';
const REGULAR_FILE_NODE = 'regular-file-node';
const UNSAFE_ANCESTOR = 'unsafe-ancestor';
const UNSAFE_EXECUTOR = 'unsafe-executor';
const INVALID_SETTINGS = 'invalid-settings';
const DENIED_SETTINGS = 'denied-settings';
const DIRECTORY_WORD = 'directory';
const SYMBOLIC_LINK_WORD = 'symlink';
const UNREADABLE_WORD = 'unreadable';
const MISSING = 'missing';
const SOURCE = 'source';
const STAT_SEAM = 'lstat';
const READ_SEAM = 'readFile';
const NO_DIFFERENCE = 'no-difference';
const DIFFERS = 'differs';
const PROPAGATES_ERROR = 'propagates-error';
const SETTINGS_UNREADABLE = 'vehicle-settings-unreadable';
const NOT_PLACED = 'not-placed';
const PENDING = 'pending';
const NOTHING_WRITTEN = Object.freeze(['nothing', 'written']);
const EXPECTED_EXECUTOR = 'executor';
const VEHICLES_OPERATION = 'vehicles';
const VEHICLES_SLOT = 3;
const EXECUTOR_SLOT = 4;
const RETIRED_TOKENS = Object.freeze(['re-derived', 'would-re-derive']);
const LINK_TARGET = 'link-target';
const DIRECTORY_CONTENT = 'keep';
const OTHER_TEMPLATE = 'references/agents/other.md';
const OTHER_BODY = 'Other template\n';
const RECOMMENDATIONS_SOURCE = 'recommendations.mjs';
const EXECUTOR_SOURCE = 'ensure-executor.mjs';
const READ_CORE_SOURCE = 'cheap-agents-read.mjs';
const MODULE_SUFFIX = '.mjs';
const SUITE_SUFFIX = '.test.mjs';
const RECONCILE = '--reconcile';
const WORKING_DIRECTORY = '--cwd';
const AGENTS_VARIANT = 'agents.not-current';
const GLOBAL_FOOTPRINT = 'footprint-global';
const GLOBAL_REMOVAL = Object.freeze({ source: '/h/.gitignore_global', before: 'x', after: '', removedLines: Object.freeze(['x']) });
const DERIVED_FIELDS = Object.freeze(['model: sonnet', 'effort: medium']);
const DEFAULT_FIELDS = Object.freeze(['model=opus', 'effort=high', 'default']);
const FILE_FIELDS = Object.freeze(['model=sonnet', 'effort=medium', 'file']);
const MODEL_LINE = /^model:.*$/mu;
const EFFORT_LINE = /^effort:.*$/mu;
const TERM_BOUNDARY = '[\\w./-]';
const TERM_PREFIX = `(?<!${TERM_BOUNDARY})`;
const TERM_SUFFIX = `(?!${TERM_BOUNDARY})`;
const ADVISOR_PROBE_DETAIL = 'no advisor probe calls it';
const DETECTOR_NAME = /\bexecutorBodyDiffers\b/u;
const DETECTOR_IMPORT = /import\s*\{[^}]*\bexecutorBodyDiffers\b[^}]*\}\s*from\s*['"]\.\/cheap-agents-read\.mjs['"]/u;
const WRITER_IMPORT = /import[^;]*atomic-write/u;
const DETECTOR_DECLARATION = /\b(?:const|function)\s+executorBodyDiffers\b/u;
const DETECTOR_EXPORT = /export const executorBodyDiffers\b/u;
const OPERATION_LINE = /^ {2}([a-z-]+): ([a-z-]+)$/u;

const bundledBody = readBundledAgents().find(({ name }) => name === EXECUTOR_VEHICLE).content;
const [modelField, effortField] = DERIVED_FIELDS;
const configuredBody = bundledBody.replace(MODEL_LINE, modelField).replace(EFFORT_LINE, effortField);
const settingsChoices = freezeRows([...settingsStates, { name: MALFORMED_SETTINGS_LABEL, settings: MALFORMED_JSON }]);
const carrierWriteDetail = `${OUTCOME_SEPARATOR}${NOTHING_WRITTEN.join(SPACE)}; the advisor's agents item`;
const carrierLines = Object.freeze({
  [NOT_PLACED]: `${EXECUTOR_VEHICLE_REL}: not placed${carrierWriteDetail} places it`,
  [PENDING]: `${EXECUTOR_VEHICLE_REL}: differs from the body derived from ${VEHICLES_REL}${carrierWriteDetail} writes the derived body`,
});

const makeProject = (context) => {
  const root = makeTemporaryDirectory(context);
  mkdirSync(join(root, DOCS_TREE), RECURSIVE);
  return root;
};

const makeExecutorFixture = ({ context, template }, { settings, body } = {}) => {
  const root = copyProject(context, template);
  if (settings !== undefined) writeFixture(join(root, VEHICLES_REL), typeof settings === TEXT_TYPE ? settings : JSON.stringify(settings));
  if (body !== undefined) writeFixture(join(root, EXECUTOR_VEHICLE_REL), body);
  return root;
};

const placeWrongNode = (root, { path, nodeKind }) => {
  const target = join(root, path);
  if (nodeKind === SYMBOLIC_LINK_NODE) {
    const linkTarget = join(root, LINK_TARGET);
    writeFixture(linkTarget, CUSTOM_BODY);
    mkdirSync(dirname(target), RECURSIVE);
    symlinkSync(linkTarget, target);
    return;
  }
  const bodyPath = nodeKind === DIRECTORY_NODE ? join(path, DIRECTORY_CONTENT) : path;
  writeFixture(join(root, bodyPath), CUSTOM_BODY);
};

const runExecutor = (root, { dryRun, deps: dependencies, kitRoot: bundleRoot = kitRoot }) =>
  ensureExecutor({ cwd: root, kitRoot: bundleRoot, dryRun, deps: dependencies });
const buildTermPattern = (term) => new RegExp(TERM_PREFIX + escapeRegExp(term) + TERM_SUFFIX, UNICODE_PATTERN);

const assertTerms = (line, terms) => {
  for (const term of terms) assert.match(line, buildTermPattern(term));
};

const assertUnchanged = (root, { options, token, cause, terms = [] }) => {
  const before = snapshotTree(root);
  const answer = runExecutor(root, options);
  assert.equal(answer.op, EXPECTED_EXECUTOR);
  assert.equal(answer.token, token);
  assert.equal(answer.failed, token === FAILED);
  assert.ok(answer.lines.length > EMPTY_LENGTH);
  assert.ok(answer.lines.every((line) => typeof line === TEXT_TYPE));
  if (cause !== undefined) assert.ok(answer.lines[FIRST_ENTRY].startsWith(cause + OUTCOME_SEPARATOR), answer.lines[FIRST_ENTRY]);
  assertTerms(answer.lines.join(LINE_FEED), terms);
  assert.deepEqual(snapshotTree(root), before);
  return answer.lines;
};

const MALFORMED_SETTINGS_CASE = Object.freeze({ name: MALFORMED_SETTINGS_LABEL, settings: MALFORMED_JSON });
const NODE_SETTINGS_CASES = Object.freeze({
  [UNSAFE_ANCESTOR]: Object.freeze([MALFORMED_SETTINGS_CASE]),
  [UNSAFE_EXECUTOR]: Object.freeze([Object.freeze({ name: FILE_SETTINGS_LABEL, settings: SETTINGS }), MALFORMED_SETTINGS_CASE]),
});
const unsafeNodes = freezeRows([
  { kind: UNSAFE_ANCESTOR, path: CLAUDE_DIR, nodeKind: SYMBOLIC_LINK_NODE, name: 'symlink', terms: Object.freeze([CLAUDE_DIR, SYMBOLIC_LINK_WORD]) },
  { kind: UNSAFE_ANCESTOR, path: AGENTS_DIR, nodeKind: REGULAR_FILE_NODE, name: 'file', terms: Object.freeze([AGENTS_DIR, DIRECTORY_WORD]) },
  ...[
    { nodeKind: SYMBOLIC_LINK_NODE, word: SYMBOLIC_LINK_WORD },
    { nodeKind: DIRECTORY_NODE, word: DIRECTORY_WORD },
  ].map(({ nodeKind, word }) => ({
    kind: UNSAFE_EXECUTOR, path: EXECUTOR_VEHICLE_REL, nodeKind, name: word, terms: Object.freeze([EXECUTOR_VEHICLE_REL, word, ...NOTHING_WRITTEN]),
  })),
]);

const checkUnsafeNode = ({ context, template }, { node, settings, mode }) => {
  const root = makeExecutorFixture({ context, template }, { settings });
  placeWrongNode(root, node);
  const readFile = context.mock.fn(readFileSync);
  assertUnchanged(root, { options: { ...mode, deps: { readFile } }, token: FAILED, cause: WRONG_NODE_CAUSE, terms: node.terms });
  if (node.kind === UNSAFE_ANCESTOR) assert.equal(readFile.mock.callCount(), NO_CALL_COUNT);
};

const settingsRefusals = freezeRows([
  { kind: INVALID_SETTINGS, name: MALFORMED_SETTINGS_LABEL, settings: MALFORMED_JSON },
  { kind: DENIED_SETTINGS, name: 'unreadable settings', settings: SETTINGS },
]);
const checkBadSettings = ({ context, template }, { row, mode }) => {
  const root = makeExecutorFixture({ context, template }, { settings: row.settings, body: CUSTOM_BODY });
  const target = join(root, VEHICLES_REL);
  const readFile = context.mock.fn(denyAccessToPath(target).accessPath);
  const deniesRead = row.kind === DENIED_SETTINGS;
  const terms = [VEHICLES_REL, UNREADABLE_WORD, ...NOTHING_WRITTEN, ...(deniesRead ? [ACCESS_DENIED] : [])];
  assertUnchanged(root, {
    options: { ...mode, deps: deniesRead ? { readFile } : {} }, token: FAILED, cause: SETTINGS_UNREADABLE, terms,
  });
  if (deniesRead) assert.equal(readFile.mock.calls.filter(({ arguments: [path] }) => path === target).length, SINGLE_CALL_COUNT);
};

const [defaultSettingsState, fileSettingsState] = settingsStates;
const currentBodies = freezeRows([
  { ...defaultSettingsState, body: bundledBody, fields: DEFAULT_FIELDS },
  { ...fileSettingsState, body: configuredBody, fields: FILE_FIELDS },
]);
const deniedPaths = freezeRows([
  { seam: STAT_SEAM, path: CLAUDE_DIR, accessUnblockedPath: lstatSync },
  { seam: STAT_SEAM, path: AGENTS_DIR, accessUnblockedPath: lstatSync },
  { seam: STAT_SEAM, path: EXECUTOR_VEHICLE_REL, accessUnblockedPath: lstatSync },
  { seam: READ_SEAM, path: EXECUTOR_VEHICLE_REL, accessUnblockedPath: readFileSync },
]);

const checkReadError = ({ context, template }, { row, mode }) => {
  const root = makeExecutorFixture({ context, template }, { settings: SETTINGS, body: CUSTOM_BODY });
  const { denial, accessPath } = denyAccessToPath(join(root, row.path), { accessUnblockedPath: row.accessUnblockedPath });
  const dependencies = { [row.seam]: accessPath };
  const before = snapshotTree(root);
  assert.throws(() => runExecutor(root, { ...mode, deps: dependencies }), (error) => error === denial);
  assert.deepEqual(snapshotTree(root), before);
};

const carrierStates = freezeRows([
  ...settingsChoices.map((row) => ({ ...row, token: NOT_PLACED, body: undefined })),
  ...settingsStates.map((row) => ({ ...row, token: PENDING, body: CUSTOM_BODY })),
]);

const checkCarrierState = ({ context, template }, { row, mode }) => {
  const root = makeExecutorFixture({ context, template }, row);
  const dependencies = { rename: context.mock.fn(), writeFile: context.mock.fn() };
  assert.deepEqual(assertUnchanged(root, { options: { ...mode, deps: dependencies }, token: row.token }), [carrierLines[row.token]]);
  assert.equal(dependencies.rename.mock.callCount(), NO_CALL_COUNT);
  assert.equal(dependencies.writeFile.mock.callCount(), NO_CALL_COUNT);
  if (row.token === NOT_PLACED) assert.equal(existsSync(join(root, AGENTS_DIR)), false);
};

const checkMissingBundle = ({ context, template, alternateKit, bundleBefore }, mode) => {
  const root = makeExecutorFixture({ context, template }, { settings: SETTINGS, body: CUSTOM_BODY });
  assertUnchanged(root, {
    options: { ...mode, kitRoot: alternateKit }, token: FAILED, cause: BUNDLE_UNREADABLE_CAUSE,
    terms: [EXECUTOR_VEHICLE_REL, EXECUTOR_VEHICLE, MISSING],
  });
  assert.deepEqual(snapshotTree(alternateKit), bundleBefore);
};

const checkCurrentBody = (fixture, { row, mode }) => {
  const root = makeExecutorFixture(fixture, row);
  assertUnchanged(root, {
    options: mode, token: CURRENT,
    terms: [EXECUTOR_VEHICLE_REL, VEHICLES_REL, SOURCE, ...row.fields, ...NOTHING_WRITTEN],
  });
};

const makeUnsafeNodeRows = (node) => {
  return NODE_SETTINGS_CASES[node.kind].map(({ name, settings }) => ({
    name: `refuses ${node.name} at ${node.path} with ${name}`,
    check: (fixture, mode) => checkUnsafeNode(fixture, { node, settings, mode }),
  }));
};
const executorRows = freezeRows([
  ...unsafeNodes.flatMap(makeUnsafeNodeRows),
  ...settingsRefusals.map((row) => ({
    name: `refuses ${row.name}`, check: (fixture, mode) => checkBadSettings(fixture, { row, mode }),
  })),
  { name: 'refuses a bundle without the executor template', check: checkMissingBundle },
  ...currentBodies.map((row) => ({
    name: `recognizes the derived body with ${row.name}`, check: (fixture, mode) => checkCurrentBody(fixture, { row, mode }),
  })),
  ...deniedPaths.map((row) => ({
    name: `propagates ${row.seam} failure at ${row.path}`, check: (fixture, mode) => checkReadError(fixture, { row, mode }),
  })),
]);
const pairWithRunModes = (rows) => freezeRows(runModes.flatMap((mode) => rows.map((row) => ({ mode, row }))));
const executorCells = pairWithRunModes(executorRows);

const checkExecutorStates = async (context) => {
  const template = makeProject(context);
  const alternateKit = makeTemporaryDirectory(context);
  writeFixture(join(alternateKit, OTHER_TEMPLATE), OTHER_BODY);
  const bundleBefore = snapshotTree(alternateKit);
  await testRows(context, {
    rows: executorCells, readName: ({ row, mode }) => `${mode.name} ${row.name}`,
    check: ({ row, mode }, caseContext) => row.check({ context: caseContext, template, alternateKit, bundleBefore }, mode),
  });
};

const carrierCells = pairWithRunModes(carrierStates);
const checkCarrierStates = async (context) => {
  const template = makeProject(context);
  await testRows(context, {
    rows: carrierCells, readName: ({ row, mode }) => `${mode.name} answers ${row.token} with ${row.name}`,
    check: (cell, caseContext) => checkCarrierState({ context: caseContext, template }, cell),
  });
};

const checkExecutorTokens = () => {
  assert.equal(EXECUTOR_OP, EXPECTED_EXECUTOR);
  assert.equal(ENSURE_OPS[EXECUTOR_SLOT], EXPECTED_EXECUTOR);
  assert.equal(ENSURE_OPS[VEHICLES_SLOT], VEHICLES_OPERATION);
  for (const tokens of [WRITE_TOKENS, DRY_RUN_TOKENS]) assert.deepEqual(tokens.filter((token) => RETIRED_TOKENS.includes(token)), []);
  for (const tokens of [ENSURE_TOKENS, RELAYED_ENSURE_TOKENS]) assert.ok(tokens.includes(PENDING));
};

const readToolSource = (name) => readFileSync(join(toolsRoot, name), TEXT_ENCODING);

const checkDetectorWiring = () => {
  const source = readToolSource(EXECUTOR_SOURCE);
  assert.match(source, DETECTOR_IMPORT);
  assert.doesNotMatch(source, WRITER_IMPORT);
  assert.doesNotMatch(readToolSource(RECOMMENDATIONS_SOURCE), DETECTOR_NAME, ADVISOR_PROBE_DETAIL);
  const declarations = readdirSync(toolsRoot).filter((name) => name.endsWith(MODULE_SUFFIX) && !name.endsWith(SUITE_SUFFIX))
    .filter((name) => DETECTOR_DECLARATION.test(readToolSource(name)));
  assert.deepEqual(declarations, [READ_CORE_SOURCE]);
  assert.match(readToolSource(READ_CORE_SOURCE), DETECTOR_EXPORT);
};

describe('spec:executor-vehicle/S5 judges each body and settings state without writing', () => {
  it('checks executor states on preview and run', checkExecutorStates);
  it('spec:carriers/S27 the not-placed and pending lines name the agents item, their tokens unchanged and nothing written', checkCarrierStates);
  it('owns the fifth slot and the matching write and preview tokens', checkExecutorTokens);
  it('cell 6 keeps executorBodyDiffers of the read core, no advisor probe calls it, and the ensure imports no atomic write', checkDetectorWiring);
});

const useDefaultReads = () => ({ dependencies: {} });
const placeDetectorNode = (nodeKind) => (root) => {
  placeWrongNode(root, { path: EXECUTOR_VEHICLE_REL, nodeKind });
  return useDefaultReads();
};
const denyDetectorRead = (path) => (root) => {
  const { denial, accessPath } = denyAccessToPath(join(root, path));
  return { denial, dependencies: { readFile: accessPath } };
};
const detectorRows = freezeRows([
  { name: 'absent', kind: NO_DIFFERENCE, prepare: useDefaultReads },
  { name: 'symlink', kind: NO_DIFFERENCE, prepare: placeDetectorNode(SYMBOLIC_LINK_NODE) },
  { name: 'directory', kind: NO_DIFFERENCE, prepare: placeDetectorNode(DIRECTORY_NODE) },
  { name: 'malformed', kind: NO_DIFFERENCE, settings: MALFORMED_JSON, body: CUSTOM_BODY, prepare: useDefaultReads },
  { name: 'unreadable', kind: NO_DIFFERENCE, body: CUSTOM_BODY, prepare: denyDetectorRead(VEHICLES_REL) },
  { name: 'custom', kind: DIFFERS, body: CUSTOM_BODY, prepare: useDefaultReads },
  { name: 'derived', kind: NO_DIFFERENCE, body: configuredBody, prepare: useDefaultReads },
  { name: 'read-error', kind: PROPAGATES_ERROR, body: CUSTOM_BODY, prepare: denyDetectorRead(EXECUTOR_VEHICLE_REL) },
]);

const checkDetector = ({ context, template }, row) => {
  const root = makeExecutorFixture({ context, template }, { settings: SETTINGS, ...row });
  const { denial, dependencies } = row.prepare(root);
  const before = snapshotTree(root);
  if (row.kind === PROPAGATES_ERROR) assert.throws(() => executorBodyDiffers(root, dependencies), (error) => error === denial);
  else assert.equal(executorBodyDiffers(root, dependencies), row.kind === DIFFERS);
  assert.deepEqual(snapshotTree(root), before);
};

it('executorBodyDiffers judges the placed body without writing', async (context) => {
  const template = makeProject(context);
  await testRows(context, { rows: detectorRows, check: (row, caseContext) => checkDetector({ context: caseContext, template }, row) });
});

const readTokens = (output) => output.split(LINE_FEED).map((line) => line.match(OPERATION_LINE))
  .filter(Boolean).map(([, operation, token]) => ({ operation, token }));
const runConfigs = (root) => reconcileConfigs([RECONCILE, WORKING_DIRECTORY, root], {
  kitRoot,
  deps: { spawnSync: recordSpawn(root).spawnSync },
});
const isOtherOperation = ({ operation }) => operation !== EXPECTED_EXECUTOR;

it('spec:init-project/S51 keeps all other configs tokens and renders both the agents kit item and the global-footprint item', (context) => {
  const template = makeProject(context);
  writeFixture(join(template, PACKAGE_JSON), JSON.stringify(PACKAGE_MANIFEST));
  writeFixture(join(template, WORKFLOW_STAMP), EXPECTED_WORKFLOW_VERSION);
  writeFixture(join(template, VEHICLES_REL), JSON.stringify(SETTINGS));
  const baseline = runConfigs(copyProject(context, template));
  const root = makeExecutorFixture({ context, template }, { body: CUSTOM_BODY });
  const differing = runConfigs(root);
  for (const { code, stderr } of [baseline, differing]) assert.equal(code, SUCCESS_EXIT, stderr);
  const tokens = readTokens(differing.stdout);
  assert.deepEqual(tokens.map(({ operation }) => operation), ENSURE_OPS);
  assert.deepEqual(tokens.find(({ operation }) => operation === EXPECTED_EXECUTOR), { operation: EXPECTED_EXECUTOR, token: PENDING });
  assert.deepEqual(tokens.filter(isOtherOperation), readTokens(baseline.stdout).filter(isOtherOperation));
  assert.equal(readFileSync(join(root, EXECUTOR_VEHICLE_REL), TEXT_ENCODING), CUSTOM_BODY);
  const home = makeTemporaryDirectory(context);
  const recommendations = buildRecommendations({ cwd: root, deps: { home, planGlobalRemoval: () => GLOBAL_REMOVAL } });
  const differingItem = recommendations.items.find(({ variant }) => variant === AGENTS_VARIANT);
  const globalItem = recommendations.items.find(({ key }) => key === GLOBAL_FOOTPRINT);
  assert.ok(differingItem?.detail.includes(EXECUTOR_VEHICLE_REL), JSON.stringify(recommendations.skips));
  assert.ok(globalItem, JSON.stringify(recommendations.skips));
  const rendered = formatRecommendations(recommendations);
  assert.ok(rendered.includes(differingItem.what));
  assert.ok(rendered.includes(globalItem.what));
});
