import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { after, describe, it } from 'node:test';
import { RULE_LAYERS } from '../../references/scripts/kit-lint/index.mjs';
import { escapeRegExp } from '../repo-lex.mjs';
import {
  OTHER_FINGERPRINT, RETIRED_IDENTIFIER, STATE_PATH, SUPPRESSIONS_PATH, breakInstalledManifest, buildFileNamePattern,
  breakRecord, breakSettings, placeBunLockfile, composeExpectedCommandLine, declareNotInstalled,
  declareDependenciesWithoutModules, createFailingSeams, createFileSystemError, createConditionalReadFailure,
  createEffectiveRenameFailure, prepareNamedStop, createProjectCopies, composeNpmInstallLine, createRunFiles,
  serializeRecord, createModuleTest, addRetiredIdentifier, write, writeRecord, ACCESS_ERROR, CURRENT, DEFAULT_SOURCE,
  DEPLOYED_FILE, FLAT_CONFIG, FLAT_CONFIG_BODY, GATE_VIOLATION, IO_ERROR, LEFT_OUT, NOT_ADOPTED, REFRESH_APPLY_FLAGS,
  UNCOMMITTED, UTF8, keptSuppressions, prunedSuppressions, STOPPED_STATE, selectImportPin, removeManifest,
  breakManifest, refuseSuppressions, PERMISSION_ERROR, changeDeployment, LINT_CONFIG_FILE, prepareInstalledProject,
  LINE_SEPARATOR, EMPTY_RUN_CAUSE, EMPTY_TRACKED_CAUSE, createEmptyRun, mirrorDirectory, removeNeededPin,
  refuseRunFiles, describeRunFilesStop, SUCCESS_EXIT, STOP_EXIT, ESLINT_VIOLATIONS_EXIT, ABSENT_MANIFEST_LABEL,
  DEPENDENCIES_WITHOUT_MODULES_LABEL, FAILED_SUPPRESSIONS_ENTRY_LABEL, FIRST_INDEX, KILL_SIGNAL,
  OWN_CONFIGURATION_PATTERN, PLUGIN_PREFIX, typescriptRunFiles, RULES_NOT_APPLIED_PATTERN, placeNpmLockfile,
  RESTORE_PATTERN, SIGNAL_LABEL, UPGRADE_PATTERN, killOrSignalPattern, lostVariantPattern, manifestNamePattern,
  MODULE_EXTENSION, REGEXP_IGNORE_CASE, suppressionsNamePattern, accessErrorPattern, ioErrorPattern,
  missingFilePattern, permissionErrorPattern, placeMovableStop, placeUnsupportedStop, placeFlatConfigStop,
  FLAT_CONFIG_OFF, createUnchangedTreeRun,
} from './project-harness.test.mjs';
import {
  createSignalledSpawn, selectEslintMode, selectEslintModes, createEslintSpawn, isKitCall, createPrintAnswer,
  createSpawnAnswer, writeSuppressions, createPartialFailure, readShellCommand, SUPPRESS_ALL_MODE, GATE_MODE,
  PRUNE_MODE, SUPPRESS_RULE_MODE, PRINT_CONFIG_MODE, ERROR_SEVERITY, WARNING_SEVERITY, SUPPRESS_RULE_FLAG,
  ERROR_WORD, createNpmAnswers, selectNpmModes, checkPlacements, assertCheckPlacement, assertNoInstallCheck,
} from './spawn-harness.test.mjs';
import { createGitEnvironment, readNoWorkTree } from './git-harness.test.mjs';

const testRefresh = createModuleTest(() => import('./refresh.mjs'));
const CHANGED = 'changed';
const REFRESHED = 'refreshed';
const runFiles = createRunFiles([UNCOMMITTED, DEFAULT_SOURCE], { tracked: [DEFAULT_SOURCE, LEFT_OUT], uncommitted: [UNCOMMITTED] });
const CONTRADICTED = 'no-lonely-if';
const answerContradiction = (call) => createPrintAnswer({ [CONTRADICTED]: [isKitCall(call) ? ERROR_SEVERITY : WARNING_SEVERITY] });
const CHANGED_IDENTIFIER_COUNT = 2;
const SPLIT_PREFIX_COUNT = 1;
const KEEP_READ_NUMBERS = Object.freeze({ suppressions: 1, state: 2 });
const RECORD_RENAME_COUNT_WITH_RESTORE = 2;
const NO_SUPPRESS_ALL = 'no run carries --suppress-all';
const selectPlainIdentifiers = (checked) => Object.keys(checked).filter((identifier) => /^[a-z][a-z-]*$/.test(identifier)).slice(FIRST_INDEX, CHANGED_IDENTIFIER_COUNT);
const changeTwoIdentifiers = (checked) => ({ ...checked, ...Object.fromEntries(selectPlainIdentifiers(checked).map((identifier) => [identifier, OTHER_FINGERPRINT])) });
const copyProject = createProjectCopies({ after }, (root) => {
  prepareInstalledProject(root, { files: [...runFiles.files, LEFT_OUT] });
  write(root, { path: FLAT_CONFIG, body: FLAT_CONFIG_BODY });
});
const createAdoptedProject = async (context, edit = (checked) => checked) => {
  const root = copyProject(context);
  const record = await writeRecord(root, { files: runFiles, edit, suppressions: keptSuppressions });
  return { root, record, changed: selectPlainIdentifiers(record.checked) };
};
const runRefresh = (flow, { root, files = runFiles, answers = {}, seams: { env, ...seams } = {}, npmModes = [] }) => {
  const { calls, spawnSync } = createEslintSpawn({ ...createNpmAnswers(), [PRINT_CONFIG_MODE]: answerContradiction, [PRUNE_MODE]: writeSuppressions(prunedSuppressions),
    ...answers });
  const answer = flow({ root, seams: { spawnSync, env: { ...createGitEnvironment(root), ...env }, readWorkTree: readNoWorkTree, readProjectRunFiles: () => files, ...seams } });
  assert.deepEqual(selectNpmModes(calls), npmModes);
  assert.ok(!selectEslintModes(calls).includes(SUPPRESS_ALL_MODE), NO_SUPPRESS_ALL);
  return { answer, calls, modes: selectEslintModes(calls).filter((mode) => mode !== PRINT_CONFIG_MODE), text: answer.lines.join(LINE_SEPARATOR) };
};
const assertOutcome = (answer, { outcome, code }) => {
  assert.equal(answer.outcome, outcome, answer.lines.join(LINE_SEPARATOR));
  assert.equal(answer.code, code);
};
const assertDiagnostics = ({ answer, text }) => {
  for (const named of [LEFT_OUT, UNCOMMITTED]) assert.ok(text.includes(named), named);
  assert.ok(answer.lines.some((line) => OWN_CONFIGURATION_PATTERN.test(line) && line.includes(CONTRADICTED)), text);
};
const recordStop = ['a record the reader stops on', breakRecord];
const MISSING_RULE_NAME = 'missing-fingerprint-rule';
const missingRuleFile = join(mirrorDirectory, dirname(DEPLOYED_FILE), `${MISSING_RULE_NAME}${MODULE_EXTENSION}`);
const fingerprintStop = [
  'a missing plugin rule file in the fingerprint',
  prepareNamedStop([new RegExp(escapeRegExp(missingRuleFile)), missingFilePattern]),
  () => ({ ruleLayers: [{ ...RULE_LAYERS[FIRST_INDEX], rules: { [`${PLUGIN_PREFIX}${MISSING_RULE_NAME}`]: ERROR_WORD } }] }),
];
const stops = [
  ['a failed run-files read', () => [describeRunFilesStop().cause], () => ({ readProjectRunFiles: refuseRunFiles })],
  recordStop,
  fingerprintStop,
  ['a settings file that stops', breakSettings],
  [ABSENT_MANIFEST_LABEL, prepareNamedStop([manifestNamePattern], removeManifest)],
  ['a package.json that stops', breakManifest],
  ['an installed package.json that stops', breakInstalledManifest],
  ['a suppressions file that does not stand', prepareNamedStop([lostVariantPattern], (root) => rmSync(join(root, SUPPRESSIONS_PATH)))],
  [FAILED_SUPPRESSIONS_ENTRY_LABEL, () => [suppressionsNamePattern, accessErrorPattern], (root) => ({ lstat: refuseSuppressions(root) })],
  ['an empty run with no tracked files', () => [EMPTY_RUN_CAUSE], () => ({ readProjectRunFiles: createEmptyRun })],
  ['an empty run over tracked files', () => [EMPTY_TRACKED_CAUSE], () => ({
    readProjectRunFiles: () => createRunFiles([], { tracked: runFiles.tracked }),
  })],
  ['a needed pin declared but not installed', declareNotInstalled],
  [DEPENDENCIES_WITHOUT_MODULES_LABEL, declareDependenciesWithoutModules],
  ['a needed movable pin', placeMovableStop, undefined, RULES_NOT_APPLIED_PATTERN],
  ['a needed unsupported TypeScript', placeUnsupportedStop, () => ({ readProjectRunFiles: () => typescriptRunFiles }), RULES_NOT_APPLIED_PATTERN],
  ['flat config disabled under ESLint 9', placeFlatConfigStop, () => ({ env: FLAT_CONFIG_OFF }), RULES_NOT_APPLIED_PATTERN],
  ['a layout readLayout stops on', placeBunLockfile],
  ['the kit lint files not placed', prepareNamedStop([buildFileNamePattern(LINT_CONFIG_FILE), UPGRADE_PATTERN], (root) => changeDeployment(root, LINT_CONFIG_FILE))],
];
const PREVIEW_FLOW = 'previewRefresh';
const APPLY_FLOW = 'applyRefresh';
const FLOW_CASES = Object.freeze([{ flow: PREVIEW_FLOW, diagnostics: true }, { flow: APPLY_FLOW, diagnostics: false }]);

const runAndAssertTreeUnchanged = createUnchangedTreeRun(runRefresh);

describe('spec:kit-lint-adopt/S14 refresh outcomes', () => {
  for (const { flow } of FLOW_CASES) {
    it(`${flow} answers not adopted over no record, running and writing nothing`, testRefresh(async (refreshing, context) => {
      const root = copyProject(context);
      const { answer, calls } = runAndAssertTreeUnchanged(refreshing[flow], { root });
      assertOutcome(answer, { outcome: NOT_ADOPTED, code: SUCCESS_EXIT });
      assert.deepEqual(selectEslintModes(calls), []);
    }));

  }
  for (const [flow, rows] of [[PREVIEW_FLOW, stops], [APPLY_FLOW, [recordStop, fingerprintStop]]]) {
    for (const [label, setUp, prepareSeams = () => ({}), excluded] of rows) {
      it(`${flow} answers stopped on ${label} with its cause line at exit 1`, testRefresh(async (refreshing, context) => {
        const { root } = await createAdoptedProject(context);
        const patterns = setUp(root);
        const { answer, calls, text } = runAndAssertTreeUnchanged(refreshing[flow], { root, seams: prepareSeams(root) });
        assertOutcome(answer, { outcome: STOPPED_STATE, code: STOP_EXIT });
        for (const pattern of patterns) assert.match(text, pattern);
        if (excluded) assert.doesNotMatch(text, excluded);
        assert.deepEqual(calls, []);
      }));
    }

  }

  for (const { label, printed, checkPattern, npmModes } of checkPlacements) {
    it(`answers changed over a missing pin with install, check and apply in order, with the check ${label}`, testRefresh(async ({ previewRefresh }, context) => {
      const { root } = await createAdoptedProject(context);
      removeNeededPin(root);
      if (printed) placeNpmLockfile(root);
      const { answer } = runAndAssertTreeUnchanged(previewRefresh, { root, npmModes });
      assertOutcome(answer, { outcome: CHANGED, code: SUCCESS_EXIT });
      const installLine = composeNpmInstallLine([selectImportPin()]);
      assertCheckPlacement(answer.lines, { installLine, applyLine: composeExpectedCommandLine(REFRESH_APPLY_FLAGS, root), printed, checkPattern });
    }));
  }

  it('stops applying over a missing pin with the install line and no check despite a lockfile', testRefresh(async ({ applyRefresh }, context) => {
    const { root } = await createAdoptedProject(context);
    removeNeededPin(root);
    placeNpmLockfile(root);
    const { answer, modes, text } = runAndAssertTreeUnchanged(applyRefresh, { root });
    assertOutcome(answer, { outcome: STOPPED_STATE, code: STOP_EXIT });
    assert.ok(text.includes(composeNpmInstallLine([selectImportPin()])), text);
    assertNoInstallCheck(text);
    assert.deepEqual(modes, []);
  }));

  for (const { flow, diagnostics } of FLOW_CASES) {
    it(`${flow} answers current with no writing run`, testRefresh(async (refreshing, context) => {
      const { root } = await createAdoptedProject(context);
      placeNpmLockfile(root);
      const answered = runAndAssertTreeUnchanged(refreshing[flow], { root });
      assertOutcome(answered.answer, { outcome: CURRENT, code: SUCCESS_EXIT });
      assert.deepEqual(answered.modes, []);
      assertNoInstallCheck(answered.text);
      if (diagnostics) assertDiagnostics(answered);
    }));
  }

  for (const [label, edit, changedNamed, removedNamed] of [['a changed id', changeTwoIdentifiers, true, false], ['a removed id', addRetiredIdentifier, false, true], ['both', (checked) => addRetiredIdentifier(changeTwoIdentifiers(checked)), true, true]]) {
    it(`previews ${label} as changed, naming each in table order with the exact apply line, writing nothing`, testRefresh(async (refreshing, context) => {
      const { root, changed } = await createAdoptedProject(context, edit);
      placeNpmLockfile(root);
      const answered = runAndAssertTreeUnchanged(refreshing.previewRefresh, { root });
      assertOutcome(answered.answer, { outcome: CHANGED, code: SUCCESS_EXIT });
      const positions = (changedNamed ? changed : []).map((identifier) => answered.text.indexOf(identifier));
      assert.ok(positions.every((position) => position >= FIRST_INDEX), answered.text);
      assert.deepEqual(positions, [...positions].sort((left, right) => left - right));
      assert.equal(answered.text.includes(RETIRED_IDENTIFIER), removedNamed, answered.text);
      assert.ok(answered.text.includes(composeExpectedCommandLine(REFRESH_APPLY_FLAGS, root)), answered.text);
      assertNoInstallCheck(answered.text);
      assert.deepEqual(answered.modes, []);
      assertDiagnostics(answered);
    }));
  }

  it('applies a removed id alone as the prune and the gate run with no suppress run, rewriting the record', testRefresh(async (refreshing, context) => {
    const { root, record } = await createAdoptedProject(context, addRetiredIdentifier);
    const { answer, modes } = runRefresh(refreshing.applyRefresh, { root });
    assertOutcome(answer, { outcome: REFRESHED, code: SUCCESS_EXIT });
    assert.deepEqual(modes, [PRUNE_MODE, GATE_MODE]);
    assert.equal(readFileSync(join(root, STATE_PATH), UTF8), serializeRecord(record));
  }));

  it('applies changed ids as the prune, one --suppress-rule run carrying every changed id, then the gate run, and rewrites the record', testRefresh(async (refreshing, context) => {
    const { root, record, changed } = await createAdoptedProject(context, (checked) => addRetiredIdentifier(changeTwoIdentifiers(checked)));
    placeNpmLockfile(root);
    const { answer, calls, modes } = runRefresh(refreshing.applyRefresh, { root });
    assertOutcome(answer, { outcome: REFRESHED, code: SUCCESS_EXIT });
    assert.deepEqual(modes, [PRUNE_MODE, SUPPRESS_RULE_MODE, GATE_MODE]);
    const suppress = readShellCommand(calls.find((call) => selectEslintMode(call) === SUPPRESS_RULE_MODE));
    assert.equal(suppress.split(`${SUPPRESS_RULE_FLAG} `).length - SPLIT_PREFIX_COUNT, changed.length);
    for (const identifier of changed) assert.ok(suppress.includes(`${SUPPRESS_RULE_FLAG} ${identifier} `), suppress);
    assert.ok(!suppress.includes(RETIRED_IDENTIFIER), suppress);
    assert.equal(readFileSync(join(root, STATE_PATH), UTF8), serializeRecord(record));
  }));

  const failures = [
    [PRUNE_MODE, SIGNAL_LABEL, createPartialFailure(createSignalledSpawn(KILL_SIGNAL), {}), killOrSignalPattern, [PRUNE_MODE]],
    [SUPPRESS_RULE_MODE, SIGNAL_LABEL, createPartialFailure(createSignalledSpawn(KILL_SIGNAL), {}), killOrSignalPattern, [PRUNE_MODE, SUPPRESS_RULE_MODE]],
    [GATE_MODE, `exit ${ESLINT_VIOLATIONS_EXIT}`, () => createSpawnAnswer({ status: ESLINT_VIOLATIONS_EXIT, stdout: GATE_VIOLATION }), new RegExp(GATE_VIOLATION), [PRUNE_MODE, SUPPRESS_RULE_MODE, GATE_MODE]],
    [GATE_MODE, 'signal with partial output', () => createSpawnAnswer({ status: null, signal: KILL_SIGNAL, stdout: GATE_VIOLATION }), killOrSignalPattern, [PRUNE_MODE, SUPPRESS_RULE_MODE, GATE_MODE], true],
  ];
  for (const [step, label, failure, cause, expectedModes, printsOutput = false] of failures) {
    it(`restores the suppressions file and keeps the record when the ${step} run fails on ${label}`, testRefresh(async (refreshing, context) => {
      const { root } = await createAdoptedProject(context, changeTwoIdentifiers);
      const { answer, modes, text } = runAndAssertTreeUnchanged(refreshing.applyRefresh, { root, answers: { [step]: failure } });
      assertOutcome(answer, { outcome: STOPPED_STATE, code: STOP_EXIT });
      assert.deepEqual(modes, expectedModes);
      assert.ok(text.includes(step), text);
      assert.match(text, cause);
      if (printsOutput) assert.match(text, new RegExp(GATE_VIOLATION));
    }));
  }

  for (const [kept, keepRead] of [[SUPPRESSIONS_PATH, KEEP_READ_NUMBERS.suppressions], [STATE_PATH, KEEP_READ_NUMBERS.state]]) {
    it(`answers stopped, running and writing nothing, when keeping ${kept} fails`, testRefresh(async (refreshing, context) => {
      const { root } = await createAdoptedProject(context, changeTwoIdentifiers);
      const { seams } = createConditionalReadFailure({ file: join(root, kept), refuses: (readNumber) => readNumber === keepRead });
      const writes = [];
      const refuseWrite = (path, ...rest) => {
        writes.push([path, ...rest]);
        throw createFileSystemError(IO_ERROR);
      };
      const { answer, calls, text } = runAndAssertTreeUnchanged(refreshing.applyRefresh, { root, seams: { ...seams, writeFile: refuseWrite, rename: refuseWrite, rm: refuseWrite } });
      assertOutcome(answer, { outcome: STOPPED_STATE, code: STOP_EXIT });
      assert.match(text, new RegExp(`keep.*${IO_ERROR}|${IO_ERROR}.*keep`, REGEXP_IGNORE_CASE));
      assert.ok(text.includes(kept), text);
      assert.deepEqual(calls, []);
      assert.deepEqual(writes, []);
    }));
  }

  it('restores the record and the suppressions file when the record\'s rename takes effect and then reports an error', testRefresh(async (refreshing, context) => {
    const { root } = await createAdoptedProject(context, changeTwoIdentifiers);
    const { hits, seams } = createEffectiveRenameFailure({ file: join(root, STATE_PATH), code: IO_ERROR });
    const { answer, text } = runAndAssertTreeUnchanged(refreshing.applyRefresh, { root, seams });
    assertOutcome(answer, { outcome: STOPPED_STATE, code: STOP_EXIT });
    assert.equal(hits.length, RECORD_RENAME_COUNT_WITH_RESTORE);
    assert.match(text, ioErrorPattern);
  }));

  it('reports a failed restore of the suppressions file on its own line, the record kept', testRefresh(async (refreshing, context) => {
    const { root } = await createAdoptedProject(context, changeTwoIdentifiers);
    const record = readFileSync(join(root, STATE_PATH));
    const suppressionsBefore = readFileSync(join(root, SUPPRESSIONS_PATH));
    const { hits, seams } = createFailingSeams({ root, targets: { writeFile: [SUPPRESSIONS_PATH], rename: [SUPPRESSIONS_PATH] }, code: ACCESS_ERROR });
    const { answer, text } = runRefresh(refreshing.applyRefresh, { root, answers: { [GATE_MODE]: () => createSpawnAnswer({ status: ESLINT_VIOLATIONS_EXIT }) }, seams });
    assertOutcome(answer, { outcome: STOPPED_STATE, code: STOP_EXIT });
    assert.ok(hits.length, text);
    assert.ok(answer.lines.some((line) => line.includes(SUPPRESSIONS_PATH) && RESTORE_PATTERN.test(line)), text);
    assert.ok(readFileSync(join(root, STATE_PATH)).equals(record));
    assert.ok(!readFileSync(join(root, SUPPRESSIONS_PATH)).equals(suppressionsBefore), text);
  }));
  it('reports a failed restore of the record on its own line without claiming it stands as before', testRefresh(async (refreshing, context) => {
    const { root } = await createAdoptedProject(context, changeTwoIdentifiers);
    const recordFile = join(root, STATE_PATH);
    const before = readFileSync(recordFile);
    const suppressions = readFileSync(join(root, SUPPRESSIONS_PATH));
    const { hits, seams } = createEffectiveRenameFailure({ file: recordFile, code: IO_ERROR, laterCode: PERMISSION_ERROR });
    const { answer, text } = runRefresh(refreshing.applyRefresh, { root, seams });
    assertOutcome(answer, { outcome: STOPPED_STATE, code: STOP_EXIT });
    assert.equal(hits.length, RECORD_RENAME_COUNT_WITH_RESTORE);
    const line = answer.lines.find((entry) => entry.includes(STATE_PATH) && RESTORE_PATTERN.test(entry));
    assert.ok(line, text);
    assert.match(line, permissionErrorPattern);
    assert.ok(!line.includes(SUPPRESSIONS_PATH), line);
    assert.doesNotMatch(text, /the record stands as it did before/);
    assert.ok(!readFileSync(recordFile).equals(before));
    assert.ok(readFileSync(join(root, SUPPRESSIONS_PATH)).equals(suppressions));
  }));
});
