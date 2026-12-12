import assert from 'node:assert/strict';

import { spawnSync as runProcess } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import { escapeRegExp } from '../repo-lex.mjs';
import { execCmdFor, TRUST_CHAIN_DISCLOSURE } from '../gates-init.mjs';

import { GATES, KIT_LINT_SETTINGS, NODE_MODULES, PLUG_AND_PLAY_LOADER, TSCONFIG, WORKFLOW_STAMP } from '../../references/scripts/shared/index.mjs';
import {
  DIRECTIVE, PARSE_ERROR, STATE_PATH, SUPPRESSIONS_PATH, selectAllScopePins, buildFileNamePattern, placeBunLockfile,
  composeExpectedCommandLine, declareNotInstalled, declareDependenciesWithoutModules, createFailingSeams,
  createConditionalReadFailure, createEffectiveRenameFailure, linkModules, prepareNamedStop, createProjectCopies,
  composeNpmInstallLine, createRecord, createRunFiles, createModuleTest, write, ACCESS_ERROR, DEFAULT_SOURCE,
  BAD_SOURCE_BODY, FLAT_CONFIG, GATE_VIOLATION, IO_ERROR, LEFT_OUT, NPM, SOURCE_BODY, UNCOMMITTED, UTF8,
  noVarIdentifier, placeRecord, removeManifest, REAL_ESLINT_TIMEOUT, APPLY_FLAG, BAD_SOURCE, VARIANTS, BROKEN_OBJECT,
  PERMISSION_ERROR, changeDeployment, removeDeployment, createFailingRead, SECOND_SOURCE, prepareInstalledProject,
  breakManifest, placeManifestDirectory, LINE_SEPARATOR, STOPPED_STATE, SUCCESS_EXIT, STOP_EXIT,
  ESLINT_VIOLATIONS_EXIT, ABSENT_MANIFEST_LABEL, COMMIT_GUARD_PATTERN, DEPENDENCIES_WITHOUT_MODULES_LABEL,
  DIFF_REVIEW_PATTERN, EMPTY_FILE_BODY, FIRST_INDEX, HIDDEN_DEPLOYMENT_PATTERN, KILL_SIGNAL, LAST_INDEX,
  LOCKFILE_PATTERN, NOT_COMPARED_PATTERN, OWN_CONFIGURATION_PATTERN, RESTORE_PATTERN, INSTALL_CHANGE_PATTERNS,
  UNDEPLOYED_HOST_PATTERN, UPGRADE_PATTERN, deployedFileNamePattern, killOrSignalPattern, manifestNamePattern,
  recordNamePattern, suppressionsNamePattern, permissionErrorPattern, ioErrorPattern, REGEXP_IGNORE_CASE,
  RULES_TABLE_FILE, placeNpmLockfile, selectImportPin, removeNeededPin, typescriptRunFiles,
  RULES_NOT_APPLIED_PATTERN, INSTALL_COMMANDS, placeMovableStop, placeUnsupportedStop, placeFlatConfigStop,
  FLAT_CONFIG_OFF, createUnchangedTreeRun,
} from './project-harness.test.mjs';
import {
  createSignalledSpawn, createEslintMessage, selectEslintMode, selectEslintModes, createEslintResult,
  createEslintSpawn, createRealEslintSpawn, createSpawnAnswer, createPartialFailure, COUNT_MODE, GATE_MODE,
  SUPPRESS_ALL_MODE, PRINT_CONFIG_MODE, EMPTY_STREAM, WARNING_SEVERITY, WARN_WORD, createNpmAnswers, selectNpmModes,
  checkPlacements, assertCheckPlacement, assertNoInstallCheck,
} from './spawn-harness.test.mjs';
import { describeUnknownWorkTreeState } from './run/index.mjs';
import { createGitEnvironment, createNoRepositoryAnswer, refuseCheckIgnore, createMainTree, CHECK_IGNORE_FAILURE } from './git-harness.test.mjs';

const testAdoption = createModuleTest(() => import('./adopt.mjs'));
const composeExpectedApplyLine = (root) => composeExpectedCommandLine([APPLY_FLAG], root);
const assertNoDeclaration = (answer) => {
  assert.equal(answer.code, STOP_EXIT);
  assert.match(answer.lines.join(LINE_SEPARATOR), RULES_NOT_APPLIED_PATTERN);
};
const HOOKS = '.git/hooks';
const PRE_COMMIT = 'pre-commit';
const COMMIT_GUARD_MODULE = '../commit-guard.mjs';
const guardTool = resolve(import.meta.dirname, COMMIT_GUARD_MODULE);
const createSeams = (root, { env, ...seams }) => ({
  env: { ...createGitEnvironment(root), ...env }, gitSpawn: createNoRepositoryAnswer,
  gitHooksPath: () => join(root, HOOKS), ...seams,
});
const ownConfigBody = `export default [{ rules: { '${noVarIdentifier}': '${WARN_WORD}' } }];\n`;
const OLD_STAMP = '0.0.0\n';
const runFiles = createRunFiles([DEFAULT_SOURCE]);
const ADOPTED_GATE_INDEX = 1;
const CONTINUOUS_INTEGRATION_LINE_COUNTS = Object.freeze({ shown: 1, omitted: 0 });
const CONTINUOUS_INTEGRATION_STEP_PREFIX = 'optional CI step';
const CONTINUOUS_INTEGRATION_VISIBILITY_FAILURE = 'could not be read';
const DOUBLE_VIOLATION_PATTERN = /\b2\b/;
const VISIBLE_DEPLOYMENT_PATTERN = /visible deployment/;
const UNREADABLE_HOOKS_PATH = 'hooks path unreadable';
const GUARD_READ_FAILURE_PREFIX = 'commit guard: whether it is armed here could not be read';
const SECOND_WORK_TREE_STOP = 'the work-tree read was repeated';
const FIRST_READ_COUNT = 1;
const OTHER_WORK_TREE_STATE = 'other';
const COMMIT_GUARD_ITEM_PATTERN = /commit-guard/;
const INLINE_PATTERN = /inline/i;
const WORKFLOW_STAMP_PATTERN = /workflow-version|stamp/i;
const COVERAGE_PRODUCER_PATTERN = /coverage-check|producer/i;
const RESTORE_COMPLETE = 'what this run changed stands as it did before it; the next run starts from the preview';
const RESTORE_INCOMPLETE = 'one restore or more failed, each named above; those files may stand as the failed step left them';
const NOTHING_DECLARED_PATTERN = /nothing was declared/i;
const SINGLE_LINE_COUNT = 1;
const restoreCompletePattern = new RegExp(escapeRegExp(RESTORE_COMPLETE));
const restoreIncompletePattern = new RegExp(escapeRegExp(RESTORE_INCOMPLETE));
const createMainThen = (secondTree) => (root) => {
  const reads = [];
  return () => reads.push(root) === FIRST_READ_COUNT ? createMainTree(root) : secondTree;
};
const createMainThenStopped = createMainThen({ state: STOPPED_STATE, stop: SECOND_WORK_TREE_STOP });
const createMainThenUnknown = createMainThen({ state: OTHER_WORK_TREE_STATE });
const VIOLATIONS = 'var a = 1;\nvar b = a;\nexport const c = b;\n';
const PRODUCER = { id: 'suite', title: 'Suite', cmd: 'node scripts/agent-workflow/run.mjs unit-tests' };
const COVERAGE_GATE = Object.freeze({ id: 'coverage-check', title: 'Coverage', path: '../coverage-check.mjs' });
const coverageEntry = { id: COVERAGE_GATE.id, title: COVERAGE_GATE.title, cmd: `node "${resolve(import.meta.dirname, COVERAGE_GATE.path)}" --check` };
const createCountAnswer = (call) => createSpawnAnswer({ status: ESLINT_VIOLATIONS_EXIT, stdout: JSON.stringify([
  createEslintResult({ root: call.options.cwd, path: DEFAULT_SOURCE, messages: [createEslintMessage(noVarIdentifier), createEslintMessage(noVarIdentifier), createEslintMessage(null, { severity: WARNING_SEVERITY, message: DIRECTIVE })], identifiers: [noVarIdentifier] }),
  createEslintResult({ root: call.options.cwd, path: BAD_SOURCE, messages: [createEslintMessage(null, { fatal: true, message: PARSE_ERROR })] }),
]) });
const createParsedAnswer = (call) => createSpawnAnswer({ status: ESLINT_VIOLATIONS_EXIT, stdout: JSON.stringify([
  createEslintResult({ root: call.options.cwd, path: DEFAULT_SOURCE, messages: [createEslintMessage(noVarIdentifier), createEslintMessage(noVarIdentifier)], identifiers: [noVarIdentifier] }),
]) });
const copyProject = createProjectCopies({ after }, (root) => prepareInstalledProject(root, { body: VIOLATIONS }));
const createReadyProject = (context, { gates, installed = true } = {}) => {
  const root = copyProject(context);
  if (!installed) rmSync(join(root, NODE_MODULES), { recursive: true });
  if (gates) write(root, { path: GATES, body: { gates } });
  return root;
};
const runFlow = (flow, { root, files = runFiles, answers = { [COUNT_MODE]: createParsedAnswer }, seams = {}, prepareSeams = () => ({ seams }), npmModes = [] }) => {
  const { calls, spawnSync } = createEslintSpawn({ ...createNpmAnswers(), ...answers });
  const { hits, seams: prepared } = prepareSeams({ root, calls });
  const answer = flow({ root, seams: createSeams(root, { spawnSync, readProjectRunFiles: () => files, ...prepared }) });
  assert.deepEqual(selectNpmModes(calls), npmModes);
  return { answer, calls, hits, text: answer.lines.join(LINE_SEPARATOR) };
};
const runAndAssertTreeUnchanged = createUnchangedTreeRun(runFlow);
const NO_WRITES_PATTERN = /the kit writes nothing/;
const installEffects = [manifestNamePattern, LOCKFILE_PATTERN, /\b(?:network|registry)\b/i];
const installLinePattern = new RegExp(Object.values(INSTALL_COMMANDS).map(escapeRegExp).join('|'));
const DEFER_COUNTS_PATTERN = /(?=.*apply)(?=.*count)(?=.*before)/i;

describe('spec:kit-lint-adopt/S10 adopt preview', () => {
  for (const { label, printed, checkPattern, npmModes } of checkPlacements) {
    it(`prints install, check and apply in order with the check ${label}, writing nothing`, testAdoption(({ previewAdopt }, context) => {
      const root = createReadyProject(context);
      removeNeededPin(root);
      write(root, { path: FLAT_CONFIG, body: ownConfigBody });
      if (printed) placeNpmLockfile(root);
      const { answer, calls, text } = runAndAssertTreeUnchanged(previewAdopt, { root, npmModes });
      assert.equal(answer.code, SUCCESS_EXIT, text);
      assert.match(answer.lines[FIRST_INDEX], NO_WRITES_PATTERN);
      const applyLine = composeExpectedApplyLine(root);
      assertCheckPlacement(answer.lines, { installLine: composeNpmInstallLine([selectImportPin()]), applyLine, printed, checkPattern });
      assert.ok(answer.lines.at(LAST_INDEX).includes(applyLine), text);
      assert.match(text, NOT_COMPARED_PATTERN);
      assert.ok(answer.lines.some((line) => DEFER_COUNTS_PATTERN.test(line)), text);
      assert.ok(answer.lines.includes(TRUST_CHAIN_DISCLOSURE), text);
      for (const pattern of installEffects) assert.match(text, pattern);
      assert.ok(answer.lines.some((line) => INSTALL_CHANGE_PATTERNS.every((pattern) => pattern.test(line))), text);
      assert.deepEqual(selectEslintModes(calls), []);
    }));
  }

  it('names the guarantee, the guard, both limits, the inline-disables note, the three places and both file lists', testAdoption(async (adoption, context) => {
    const root = createReadyProject(context, { installed: false });
    const files = createRunFiles([DEFAULT_SOURCE, UNCOMMITTED], { tracked: [DEFAULT_SOURCE, LEFT_OUT], uncommitted: [UNCOMMITTED] });
    for (const path of [UNCOMMITTED, LEFT_OUT]) write(root, { path, body: VIOLATIONS });
    write(root, { path: join(HOOKS, PRE_COMMIT), body: `node "${guardTool}" --check\n` });
    const { text } = runFlow(adoption.previewAdopt, { root, files });
    for (const pattern of [COMMIT_GUARD_PATTERN, COMMIT_GUARD_ITEM_PATTERN, /commit guard: armed here/i, /only\b.*\bsuppress step/i, DIFF_REVIEW_PATTERN, HIDDEN_DEPLOYMENT_PATTERN, UNDEPLOYED_HOST_PATTERN, INLINE_PATTERN, /disable/i, /tries to restore what the run changed and names each restore that fails/]) {
      assert.match(text, pattern);
    }
    for (const named of [UNCOMMITTED, LEFT_OUT, SUPPRESSIONS_PATH, STATE_PATH, GATES]) assert.ok(text.includes(named), named);
  }));

  it('prints counts, parse failures and inline directives when every pin is installed, with no install or check', testAdoption(({ previewAdopt }, context) => {
    const root = createReadyProject(context);
    placeNpmLockfile(root);
    write(root, { path: BAD_SOURCE, body: BAD_SOURCE_BODY });
    const { answer, calls, text } = runAndAssertTreeUnchanged(previewAdopt, { root, files: createRunFiles([BAD_SOURCE, DEFAULT_SOURCE]), answers: { [COUNT_MODE]: createCountAnswer } });
    assert.equal(answer.code, SUCCESS_EXIT, text);
    assert.ok(answer.lines.some((line) => line.includes(noVarIdentifier) && DOUBLE_VIOLATION_PATTERN.test(line)), text);
    assert.ok(answer.lines.some((line) => line.includes(BAD_SOURCE)), text);
    assert.ok(answer.lines.some((line) => /directive/i.test(line) && /\b1\b/.test(line)), text);
    assert.ok(answer.lines.at(LAST_INDEX).includes(composeExpectedApplyLine(root)), text);
    assert.doesNotMatch(text, installLinePattern);
    assertNoInstallCheck(text);
    assert.deepEqual(selectEslintModes(calls), [COUNT_MODE]);
  }));

  it('names each unmet precondition, the rules not yet applied here and why, and exits 1 with no install line, check or apply line over a missing pin', testAdoption(async (adoption, context) => {
    const root = createReadyProject(context);
    write(root, { path: WORKFLOW_STAMP, body: OLD_STAMP });
    placeRecord(root);
    removeNeededPin(root);
    placeNpmLockfile(root);
    const { answer, calls, text } = runFlow(adoption.previewAdopt, { root });
    assertNoDeclaration(answer);
    assert.doesNotMatch(text, installLinePattern);
    assertNoInstallCheck(text);
    assert.match(text, WORKFLOW_STAMP_PATTERN);
    assert.ok(text.includes(STATE_PATH), text);
    assert.ok(!text.includes(composeExpectedApplyLine(root)), text);
    assert.deepEqual(selectEslintModes(calls), []);
  }));
});

const TYPED_SOURCE = 'src/three.ts';
const TYPED_SOURCE_BODY = 'export const typed: number = 1;\n';
const realFiles = { [FLAT_CONFIG]: ownConfigBody, [DEFAULT_SOURCE]: VIOLATIONS, [TYPED_SOURCE]: TYPED_SOURCE_BODY, [SECOND_SOURCE]: SOURCE_BODY };
const realRunFiles = createRunFiles(Object.keys(realFiles).sort());
const createRealProject = (context, gates) => {
  const root = createReadyProject(context);
  rmSync(join(root, NODE_MODULES), { recursive: true });
  linkModules(root);
  for (const [path, body] of Object.entries(realFiles)) write(root, { path, body });
  write(root, { path: GATES, body: { gates } });
  return root;
};
const emptyTypedLayerPattern = new RegExp(`^typed layer: empty .*options\\.tsconfig in ${escapeRegExp(KIT_LINT_SETTINGS)} .*else .*root ${escapeRegExp(TSCONFIG)}`);
const runRealAdopt = ({ applyAdopt }, root) => {
  const { calls, answers, spawnSync } = createRealEslintSpawn();
  const lstat = createFailingRead({ file: join(root, TSCONFIG), read: lstatSync });
  const answer = applyAdopt({ root, seams: createSeams(root, { spawnSync, readProjectRunFiles: () => realRunFiles, lstat }) });
  return { answer, calls, answers, text: answer.lines.join(LINE_SEPARATOR) };
};
const composeEntry = async () => {
  const { KIT_LINT_TITLE: title, KIT_LINT_GATE_ID: identifier, KIT_LINT_BODY: body } = await import('./gate.mjs');
  return { id: identifier, title, cmd: execCmdFor(NPM, body).cmd };
};

describe('spec:kit-lint-adopt/S11 adopt apply', () => {
  it('counts, suppresses once, passes the gate, lists the contradiction, records and declares kit-lint before the trailing checker', { timeout: REAL_ESLINT_TIMEOUT }, testAdoption(async (adoption, context) => {
    const root = createRealProject(context, [PRODUCER, coverageEntry]);
    const { answer, calls, answers, text } = runRealAdopt(adoption, root);
    assert.equal(answer.code, SUCCESS_EXIT, text);
    assert.deepEqual(selectEslintModes(calls).filter((mode) => mode !== PRINT_CONFIG_MODE), [COUNT_MODE, SUPPRESS_ALL_MODE, GATE_MODE]);
    assert.equal(answers[calls.findIndex((call) => selectEslintMode(call) === GATE_MODE)].status, SUCCESS_EXIT);
    assert.ok(answer.lines.some((line) => line.includes(noVarIdentifier) && DOUBLE_VIOLATION_PATTERN.test(line) && !OWN_CONFIGURATION_PATTERN.test(line)), text);
    assert.ok(answer.lines.some((line) => OWN_CONFIGURATION_PATTERN.test(line) && line.includes(noVarIdentifier)), text);
    assert.deepEqual(JSON.parse(readFileSync(join(root, STATE_PATH), UTF8)), await createRecord({ root, files: realRunFiles }));
    assert.ok(existsSync(join(root, SUPPRESSIONS_PATH)));
    const declared = JSON.parse(readFileSync(join(root, GATES), UTF8)).gates;
    assert.deepEqual(declared.map(({ id: identifier }) => identifier), [PRODUCER.id, VARIANTS.offer, coverageEntry.id]);
    assert.deepEqual(declared[ADOPTED_GATE_INDEX], await composeEntry());
    assert.ok(text.includes(TRUST_CHAIN_DISCLOSURE), text);
    assert.ok(answer.lines.some((line) => emptyTypedLayerPattern.test(line)), text);
    assert.match(text, COMMIT_GUARD_ITEM_PATTERN);
  }));

  it('leaves an equal kit-lint entry as it stands with flat config disabled under ESLint 10 and runs no npm check', testAdoption(async (adoption, context) => {
    const root = createReadyProject(context, { gates: [await composeEntry()] });
    placeNpmLockfile(root);
    const declaration = readFileSync(join(root, GATES));
    const { answer, text } = runFlow(adoption.applyAdopt, { root, seams: { env: FLAT_CONFIG_OFF } });
    assert.equal(answer.code, SUCCESS_EXIT, text);
    assert.deepEqual(readFileSync(join(root, GATES)), declaration);
    assert.ok(existsSync(join(root, STATE_PATH)));
  }));

  for (const [label, querySuppressionsIgnored, lineCount, pattern, namesCommand, createWorkTreeReader = (root) => () => createMainTree(root), namesUnknownState = false] of [
    ['a visible deployment', () => false, CONTINUOUS_INTEGRATION_LINE_COUNTS.shown, VISIBLE_DEPLOYMENT_PATTERN, true],
    ['a stopped second work-tree read', () => false, CONTINUOUS_INTEGRATION_LINE_COUNTS.shown, new RegExp(`${CONTINUOUS_INTEGRATION_VISIBILITY_FAILURE}.*${SECOND_WORK_TREE_STOP}`), false, createMainThenStopped],
    ['an unknown second work-tree state', () => false, CONTINUOUS_INTEGRATION_LINE_COUNTS.shown, new RegExp(CONTINUOUS_INTEGRATION_VISIBILITY_FAILURE), false, createMainThenUnknown, true],
    ['a hidden deployment', () => true, CONTINUOUS_INTEGRATION_LINE_COUNTS.omitted],
    ['an unreadable deployment', refuseCheckIgnore, CONTINUOUS_INTEGRATION_LINE_COUNTS.shown, new RegExp(`${CONTINUOUS_INTEGRATION_VISIBILITY_FAILURE}.*${CHECK_IGNORE_FAILURE}`)],
  ]) {
    it(`prints the optional CI step for ${label}`, testAdoption(async (adoption, context) => {
      const root = createReadyProject(context, { gates: [PRODUCER] });
      const readWorkTree = createWorkTreeReader(root);
      const { answer, text } = runFlow(adoption.applyAdopt, { root, seams: { readWorkTree, querySuppressionsIgnored } });
      assert.equal(answer.code, SUCCESS_EXIT, text);
      const lines = answer.lines.filter((line) => line.startsWith(CONTINUOUS_INTEGRATION_STEP_PREFIX));
      assert.equal(lines.length, lineCount, text);
      if (pattern) assert.match(lines[FIRST_INDEX], pattern);
      if (namesUnknownState) assert.ok(lines[FIRST_INDEX].includes(describeUnknownWorkTreeState(root, OTHER_WORK_TREE_STATE)), text);
      if (!namesCommand) return;
      const declared = JSON.parse(readFileSync(join(root, GATES), UTF8)).gates.find(({ id: identifier }) => identifier === VARIANTS.offer).cmd;
      assert.ok(lines[FIRST_INDEX].endsWith(`: ${declared}`), text);
    }));
  }

  for (const [label, prepare] of [
    ['its hooks path cannot be read', () => ({
      seams: { gitHooksPath: () => { throw new Error(UNREADABLE_HOOKS_PATH); } },
      cause: UNREADABLE_HOOKS_PATH,
    })],
    ['its pre-commit hook cannot be read', (root) => {
      const file = write(root, { path: join(HOOKS, PRE_COMMIT), body: EMPTY_FILE_BODY });
      return { seams: { readFile: createFailingRead({ file }) }, cause: `${file}: ${ACCESS_ERROR}` };
    }],
  ]) {
    it(`names the commit guard state as unreadable where ${label}`, testAdoption(async (adoption, context) => {
      const root = createReadyProject(context);
      const { seams, cause } = prepare(root);
      const { answer, text } = runFlow(adoption.previewAdopt, { root, seams });
      assert.equal(answer.code, SUCCESS_EXIT, text);
      assert.ok(text.includes(`${GUARD_READ_FAILURE_PREFIX} (${cause})`), text);
    }));
  }

  it('stops naming the install line while a needed pin is missing, with no check or write despite a lockfile', testAdoption(async (adoption, context) => {
    const root = createReadyProject(context, { installed: false });
    placeNpmLockfile(root);
    const { answer, calls, text } = runAndAssertTreeUnchanged(adoption.applyAdopt, { root });
    assert.equal(answer.code, STOP_EXIT, text);
    assert.ok(text.includes(composeNpmInstallLine(selectAllScopePins())), text);
    assertNoInstallCheck(text);
    assert.deepEqual(selectEslintModes(calls), []);
  }));
});

const DIFFERING_GATE = Object.freeze({ title: 'Lint', cmd: 'npm run lint' });
const ABSENT_LINK_TARGET = 'absent-target';
const FIFO_COMMAND = 'mkfifo';
const declarationNamePattern = buildFileNamePattern(GATES);
const declarationParseStop = new RegExp(`${declarationNamePattern.source}.*malformed JSON`, REGEXP_IGNORE_CASE);
const rulesTableNamePattern = buildFileNamePattern(RULES_TABLE_FILE);
const differingEntryStop = new RegExp(`${declarationNamePattern.source}.*differs`, REGEXP_IGNORE_CASE);
const placeUnsupportedBesideMissing = (root) => {
  removeNeededPin(root);
  return placeUnsupportedStop(root);
};
const refuseRecordRead = (root) => ({ lstat: createFailingRead({ file: join(root, STATE_PATH), read: lstatSync }) });
const recordReadPattern = new RegExp(`${recordNamePattern.source}.*cannot be read.*${ACCESS_ERROR}`);
const prepareManifestAndDeclarationStop = (prepareManifest, manifestCause) => prepareNamedStop([manifestCause, declarationParseStop], (root) => {
  removeManifest(root);
  prepareManifest(root);
  write(root, { path: GATES, body: BROKEN_OBJECT });
});
const preconditions = [
  [ABSENT_MANIFEST_LABEL, prepareNamedStop([manifestNamePattern], removeManifest), runFiles, true],
  ['a malformed manifest and a malformed gate declaration', prepareManifestAndDeclarationStop(breakManifest, new RegExp(`${manifestNamePattern.source}.*not JSON`, REGEXP_IGNORE_CASE))],
  ['a directory at the manifest path and a malformed gate declaration', prepareManifestAndDeclarationStop(placeManifestDirectory, new RegExp(`${manifestNamePattern.source}.*not a regular file`, REGEXP_IGNORE_CASE))],
  ['a stopped layout (a bun lockfile)', placeBunLockfile],
  ['a root .pnp.cjs and a malformed gate declaration', prepareNamedStop([/pnp|plug/i, declarationParseStop], (root) => {
    write(root, { path: PLUG_AND_PLAY_LOADER, body: EMPTY_FILE_BODY });
    write(root, { path: GATES, body: BROKEN_OBJECT });
  })],
  ['a needed movable pin', placeMovableStop, runFiles, true],
  ['flat config disabled under ESLint 9', placeFlatConfigStop, runFiles, true, () => ({ env: FLAT_CONFIG_OFF })],
  ['a needed unsupported TypeScript beside a missing undeclared plugin', placeUnsupportedBesideMissing, typescriptRunFiles, true],
  ['a declared pin not installed', declareNotInstalled],
  [DEPENDENCIES_WITHOUT_MODULES_LABEL, declareDependenciesWithoutModules],
  ['an unreadable gate declaration', prepareNamedStop([declarationNamePattern], (root) => write(root, { path: GATES, body: BROKEN_OBJECT }))],
  ['a differing kit-lint entry', prepareNamedStop([differingEntryStop], (root) => write(root, { path: GATES, body: { gates: [{ id: VARIANTS.offer, ...DIFFERING_GATE }] } }))],
  ['a merged declaration the validators refuse', prepareNamedStop([COVERAGE_PRODUCER_PATTERN], (root) => write(root, { path: GATES, body: { gates: [coverageEntry] } }))],
  ['an equal kit-lint entry in a declaration the validators refuse', async (root) => {
    write(root, { path: GATES, body: { gates: [await composeEntry(), coverageEntry] } });
    return [COVERAGE_PRODUCER_PATTERN];
  }],
  ['a stamp behind the head beside a missing pin', prepareNamedStop([WORKFLOW_STAMP_PATTERN], (root) => {
    write(root, { path: WORKFLOW_STAMP, body: OLD_STAMP });
    removeNeededPin(root);
  })],
  ['a kit lint file that differs from the mirror', prepareNamedStop([rulesTableNamePattern, UPGRADE_PATTERN], changeDeployment)],
  ['a kit lint file that is absent', prepareNamedStop([deployedFileNamePattern], removeDeployment)],
  ['a suppressions file standing', prepareNamedStop([suppressionsNamePattern], (root) => write(root, { path: SUPPRESSIONS_PATH, body: {} }))],
  ['a link standing at the suppressions path (O_NOFOLLOW)', prepareNamedStop([suppressionsNamePattern], (root) => symlinkSync(ABSENT_LINK_TARGET, join(root, SUPPRESSIONS_PATH)))],
  ['a FIFO standing at the suppressions path (O_NONBLOCK)', prepareNamedStop([suppressionsNamePattern], (root) => {
    assert.equal(runProcess(FIFO_COMMAND, [join(root, SUPPRESSIONS_PATH)]).status, SUCCESS_EXIT);
  })],
  ['a record standing', prepareNamedStop([recordNamePattern], (root) => placeRecord(root))],
  ['a record path that cannot be read', () => [recordReadPattern], runFiles, false, refuseRecordRead],
];

describe('spec:kit-lint-adopt/S12 adopt preconditions', () => {
  for (const [label, setUp, files = runFiles, noSpawn = false, prepareSeams = () => ({})] of preconditions) {
    it(`stops on ${label} before any write`, testAdoption(async (adoption, context) => {
      const root = createReadyProject(context);
      const patterns = await setUp(root);
      const { answer, calls, text } = runAndAssertTreeUnchanged(adoption.applyAdopt, { root, files, seams: prepareSeams(root) });
      assertNoDeclaration(answer);
      assert.doesNotMatch(text, installLinePattern);
      for (const pattern of patterns) assert.match(text, pattern);
      assert.deepEqual(selectEslintModes(calls), []);
      if (noSpawn) assert.deepEqual(calls, []);
    }));
  }
});

const stepFailures = [
  [COUNT_MODE, 'empty stdout at exit 0', () => createSpawnAnswer({ stdout: EMPTY_STREAM }), /JSON|output/i, [COUNT_MODE]],
  [SUPPRESS_ALL_MODE, 'signal after a partial write', createPartialFailure(createSignalledSpawn(KILL_SIGNAL)), killOrSignalPattern, [COUNT_MODE, SUPPRESS_ALL_MODE]],
  [GATE_MODE, 'exit 1 with printed violations', () => createSpawnAnswer({ status: ESLINT_VIOLATIONS_EXIT, stdout: GATE_VIOLATION }), new RegExp(GATE_VIOLATION), [COUNT_MODE, SUPPRESS_ALL_MODE, GATE_MODE]],
];
const WRITE_FAILURE_CASES = [
  ['the record\'s exclusive temporary file is refused (wx, EEXIST)', { writeFile: [STATE_PATH] }, 'EEXIST'],
  ['the record\'s rename is refused', { rename: [STATE_PATH] }, ACCESS_ERROR],
];
const publishDeclarationThenRefuse = ({ root }) => createEffectiveRenameFailure({ file: join(root, GATES), code: PERMISSION_ERROR });
const refuseDeclarationAfterSuppress = ({ root, calls }) => createConditionalReadFailure({
  file: join(root, GATES), refuses: () => selectEslintModes(calls).includes(SUPPRESS_ALL_MODE),
});
const KEEP_READ_NUMBER = 2;
const APPLY_MODES = Object.freeze([COUNT_MODE, SUPPRESS_ALL_MODE, GATE_MODE]);
const keepFailurePattern = new RegExp(`step keep failed.*${escapeRegExp(GATES)}.*${IO_ERROR}`);
const refuseDeclarationAtKeep = ({ root }) => createConditionalReadFailure({
  file: join(root, GATES), refuses: (readNumber) => readNumber === KEEP_READ_NUMBER,
});
const writeFailures = [
  ...WRITE_FAILURE_CASES.map(([label, targets, code]) => [label, ({ root }) => createFailingSeams({ root, targets, code }), new RegExp(code), APPLY_MODES]),
  ['the fill\'s rename of the declaration is refused', publishDeclarationThenRefuse, permissionErrorPattern, APPLY_MODES],
  ['a declaration read after suppress-all', refuseDeclarationAfterSuppress, ioErrorPattern, APPLY_MODES],
  ['the declaration read at the keep step is refused', refuseDeclarationAtKeep, keepFailurePattern, []],
];

describe('spec:kit-lint-adopt/S13 adopt rollback', () => {
  for (const [step, label, failure, cause, modes] of stepFailures) {
    it(`restores every artifact when the ${step} run fails on ${label}`, testAdoption(async (adoption, context) => {
      const root = createReadyProject(context, { gates: [PRODUCER] });
      const { answer, calls, text } = runAndAssertTreeUnchanged(adoption.applyAdopt, { root, answers: { [COUNT_MODE]: createParsedAnswer, [step]: failure } });
      assert.equal(answer.code, STOP_EXIT, text);
      assert.deepEqual(selectEslintModes(calls), modes);
      assert.ok(text.includes(step), text);
      assert.match(text, cause);
    }));
  }

  for (const [label, prepareSeams, cause, expectedModes] of writeFailures) {
    it(`restores every artifact when ${label}`, testAdoption(async (adoption, context) => {
      const root = createReadyProject(context, { gates: [PRODUCER] });
      const { answer, calls, text, hits } = runAndAssertTreeUnchanged(adoption.applyAdopt, { root, prepareSeams });
      assert.equal(answer.code, STOP_EXIT, text);
      assert.ok(hits.length, text);
      assert.match(text, cause);
      assert.deepEqual(selectEslintModes(calls), expectedModes);
    }));
  }

  it('reports each failed restore on its own line and never says nothing was declared while the declaration stands', testAdoption(async (adoption, context) => {
    const root = createReadyProject(context, { gates: [PRODUCER] });
    const { seams: removal } = createFailingSeams({ root, targets: { rm: [SUPPRESSIONS_PATH, STATE_PATH] }, code: PERMISSION_ERROR });
    const { seams: publication } = createEffectiveRenameFailure({ file: join(root, GATES), code: IO_ERROR, laterCode: PERMISSION_ERROR });
    const { answer, text } = runFlow(adoption.applyAdopt, { root, seams: { ...removal, ...publication } });
    assert.equal(answer.code, STOP_EXIT, text);
    for (const path of [SUPPRESSIONS_PATH, STATE_PATH, GATES]) {
      const restoreLines = answer.lines.filter((line) => line.startsWith(`${path}: `) && RESTORE_PATTERN.test(line));
      assert.equal(restoreLines.length, SINGLE_LINE_COUNT, text);
      assert.match(restoreLines[FIRST_INDEX], permissionErrorPattern);
    }
    for (const path of [SUPPRESSIONS_PATH, STATE_PATH]) assert.ok(existsSync(join(root, path)), path);
    assert.ok(JSON.parse(readFileSync(join(root, GATES), UTF8)).gates.some(({ id: identifier }) => identifier === VARIANTS.offer));
    assert.match(text, restoreIncompletePattern);
    assert.doesNotMatch(text, restoreCompletePattern);
    assert.doesNotMatch(text, NOTHING_DECLARED_PATTERN);
  }));

  it('stops on a file that does not parse, lists it, names the settings ignores and declares nothing', testAdoption(async (adoption, context) => {
    const root = createReadyProject(context, { gates: [PRODUCER] });
    write(root, { path: BAD_SOURCE, body: BAD_SOURCE_BODY });
    const { answer, calls, text } = runAndAssertTreeUnchanged(adoption.applyAdopt, { root, files: createRunFiles([BAD_SOURCE, DEFAULT_SOURCE]), answers: { [COUNT_MODE]: createCountAnswer } });
    assert.equal(answer.code, STOP_EXIT, text);
    assert.ok(answer.lines.some((line) => line.includes(BAD_SOURCE)), text);
    assert.match(text, /ignores/i);
    assert.deepEqual(selectEslintModes(calls), [COUNT_MODE]);
  }));
});
