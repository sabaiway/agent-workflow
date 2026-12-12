import { KIT_LINT_CONFIG } from '../../references/scripts/shared/index.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, symlinkSync } from 'node:fs';
import { extname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { execCmdFor as getExecutableCommand } from '../gates-init.mjs';
import { OPPOSITE_PAIRS } from '../../references/scripts/kit-lint/index.mjs';
import { createRoot, createProjectCopies, createRunFiles, write, ACCESS_ERROR, FLAT_CONFIG, FLAT_CONFIG_BODY, INVALID_JSON,
  MISSING, NONE, NPM, UTF8, noVarIdentifier, quoteShellArgument, SOURCE_BODY, createModuleTest, createReadyLayout,
  refuseAccess, createPinAnswer, selectFirstPin, FAILED_STATE, LINE_SEPARATOR, COMMAND_SEPARATOR, EMPTY_COMMAND_PART,
  EMPTY_JSON_OBJECT, EMPTY_MATCH_REPLACEMENT, ESLINTRC_JSON, FIRST_INDEX, JSON_PATTERN, NOT_COMPARED_PATTERN,
  OWN_CONFIGURATION_PATTERN, REGEXP_IGNORE_CASE, SPAWN_ERROR_LABEL, accessErrorPattern
} from './project-harness.test.mjs';
import { isKitCall, createPrintAnswer, recordSpawn, createSpawnAnswer, createFailedSpawn, SHELL, ERROR_SEVERITY, WARNING_SEVERITY,
  readShellCommand, SHELL_COMMAND_FLAG, OFF_SEVERITY, PRINT_CONFIG_FLAG, ESLINT_COMMAND, CONFIG_FLAG, WARN_WORD, ERROR_WORD, OFF_WORD } from './spawn-harness.test.mjs';

const PROJECT_CONFIGURATION_REWRITTEN = 'the probe rewrote the project config';
const testContradictions = createModuleTest(() => import('./contradictions.mjs'));
const FLAT_CONFIGURATION_EXTENSIONS = Object.freeze(['js', 'mjs', 'cjs', 'ts', 'mts', 'cts']);
const PROBED_EXTENSIONS = Object.freeze(['.js', '.ts']);
const PREFER_CONST_IDENTIFIER = 'prefer-const';
const LINK_TARGET = 'target.mjs';
const KIT_SETTING_PATTERN = /kit/i;
const OWN_SETTING_PATTERN = /own|project|your/i;
const OTHER_CONFIGURATION_NAMES = Object.freeze([ESLINTRC_JSON, 'biome.json', '.oxlintrc.json']);
const FUNC_STYLE = 'func-style';
const EXPRESSION = 'expression';
const INVALID_SETTING = 'bad';
const INVALID_SETTING_LABEL = 'invalid setting';
const KIT_SIDE = 'kit';
const OWN_SIDE = 'own';

const PROJECT_PARAMETER_LIMIT = 3;
const KIT_PARAMETER_LIMIT = 2;
const OTHER_RULE_IDENTIFIER = 'max-params';
const FIRST_FILE = 'src/a file.js';
const FIRST_TYPESCRIPT_FILE = 'src/a.ts';
const freezeRunFiles = (runFileInventory) => Object.freeze(Object.fromEntries(
  Object.entries(runFileInventory).map(([field, entries]) => [field, Object.freeze(entries)]),
));
const LATER_FILES = Object.freeze(['src/z.js', 'src/z.ts']);
const fixtureFileInventory = freezeRunFiles(createRunFiles([...LATER_FILES, FIRST_FILE, FIRST_TYPESCRIPT_FILE]));
const singleFileInventory = freezeRunFiles(createRunFiles([FIRST_FILE]));
const typescriptFileInventory = freezeRunFiles(createRunFiles([FIRST_TYPESCRIPT_FILE]));
const TYPE_SIDE_EFFECTS = '@typescript-eslint/no-import-type-side-effects';
const SPECIFIER_STYLE_RULES = Object.freeze(['import/consistent-type-specifier-style', 'import-x/consistent-type-specifier-style']);
const PREFER_INLINE = 'prefer-inline';
const LISTED = 'listed';
const CONFIG_ERROR = 'config error';
const NON_ZERO_LABEL = 'non-zero';
const NON_JSON_LABEL = 'non-JSON';
const EMPTY_ANSWER_LABEL = 'ignored empty answer';
const EMPTY_ANSWER_PATTERN = /ignored|empty|no.*(config|answer)/i;
const TYPESCRIPT_EXTENSION_PATTERN = /\.ts/;
const configurationErrorPattern = new RegExp(CONFIG_ERROR, REGEXP_IGNORE_CASE);
const FAILED_EXIT_STATUS = 2;
const EXTENSION_COUNT = 2;
const SHELL_COMMAND_ARGUMENT_COUNT = 2;
const EXPECTED_SINGLE_ITEM_COUNT = 1;
const OPPOSITE_PATTERN = Object.freeze(/opposite/i);
const EMPTY_COMPARISON = Object.freeze({ state: LISTED, items: Object.freeze([]), notes: Object.freeze([]) });
const NO_PROBE_COMPARISON = Object.freeze({ ...EMPTY_COMPARISON, state: NONE });
const composeCommand = (path, { withKitConfiguration }) => getExecutableCommand(NPM, [ESLINT_COMMAND, withKitConfiguration ? `${CONFIG_FLAG} ${KIT_LINT_CONFIG}` : EMPTY_COMMAND_PART, PRINT_CONFIG_FLAG, quoteShellArgument(path)].filter(Boolean).join(COMMAND_SEPARATOR)).cmd;
const copyProject = createProjectCopies({ after }, (root) => {
  write(root, { path: FLAT_CONFIG, body: FLAT_CONFIG_BODY });
  for (const path of fixtureFileInventory.files) write(root, { path, body: SOURCE_BODY });
});
const compareConfigurations = ({ probeContradictions }, { root, fileInventory = singleFileInventory, printConfiguration }) => {
  const { calls, spawnSync } = recordSpawn(printConfiguration);
  const comparison = probeContradictions({ root, packageManager: NPM, runFiles: fileInventory, seams: { spawnSync } });
  return { comparison, calls };
};
const assertCommands = ({ calls, root, paths }) => {
  const actualCommands = calls.map(({ file, commandArguments, options }) => {
    assert.equal(file, SHELL);
    assert.equal(options.cwd, root);
    assert.equal(options.encoding, UTF8);
    assert.equal(commandArguments[FIRST_INDEX], SHELL_COMMAND_FLAG);
    assert.equal(commandArguments.length, SHELL_COMMAND_ARGUMENT_COUNT);
    return readShellCommand({ file, commandArguments });
  });
  const expectedCommands = paths.flatMap((path) => [composeCommand(path, { withKitConfiguration: false }), composeCommand(path, { withKitConfiguration: true })]);
  assert.deepEqual(actualCommands.sort(), expectedCommands.sort());
};

const composePairCase = ({ id: identifier, kitId: kitIdentifier, option }, { ownSeverity, kitSeverity, active }) => ({
  label: `${identifier} with own ${ownSeverity} and kit ${kitSeverity}`,
  projectRules: { [identifier]: [ownSeverity, ...(option ? [option] : [])] },
  kitRules: { [kitIdentifier]: [kitSeverity] },
  inventory: kitIdentifier === TYPE_SIDE_EFFECTS ? typescriptFileInventory : singleFileInventory,
  expected: active ? [{ id: identifier, kitId: kitIdentifier }] : [],
});

describe('spec:kit-lint-adopt/S9 configuration contradictions', () => {
  it('compares exactly the first path per extension, through separate own and kit configs', testContradictions((contradictions, context) => {
    const root = copyProject(context);
    const ownConfiguration = join(root, FLAT_CONFIG);
    const keptBytes = readFileSync(ownConfiguration);
    const printConfiguration = (call) => createPrintAnswer(isKitCall(call) ? { [noVarIdentifier]: [ERROR_SEVERITY] } : { [noVarIdentifier]: [WARN_WORD] });
    const { comparison, calls } = compareConfigurations(contradictions, { root, fileInventory: fixtureFileInventory, printConfiguration });
    assertCommands({ calls, root, paths: [FIRST_FILE, FIRST_TYPESCRIPT_FILE] });
    assert.equal(comparison.state, LISTED);
    assert.equal(comparison.items.length, EXTENSION_COUNT);
    assert.deepEqual(comparison.notes, []);
    for (const extension of PROBED_EXTENSIONS) {
      const contradictionLine = comparison.items.find((line) => line.includes(extension));
      assert.ok(contradictionLine, extension);
      assert.ok(contradictionLine.includes(noVarIdentifier));
      assert.match(contradictionLine, OWN_CONFIGURATION_PATTERN);
      assert.match(contradictionLine, /kit.s check sets/i);
      assert.match(contradictionLine, new RegExp(`${WARN_WORD}|\\b${WARNING_SEVERITY}\\b`, REGEXP_IGNORE_CASE));
      assert.match(contradictionLine, new RegExp(`${ERROR_WORD}|\\b${ERROR_SEVERITY}\\b`, REGEXP_IGNORE_CASE));
    }
    assert.ok(readFileSync(ownConfiguration).equals(keptBytes), PROJECT_CONFIGURATION_REWRITTEN);
  }));

  it('compares severity words and numbers alike, but lists a differing option', testContradictions((contradictions, context) => {
    const root = copyProject(context);
    const projectRules = { [noVarIdentifier]: ERROR_WORD, [OTHER_RULE_IDENTIFIER]: [ERROR_WORD, { max: PROJECT_PARAMETER_LIMIT }] };
    const kitRules = { [noVarIdentifier]: [ERROR_SEVERITY], [OTHER_RULE_IDENTIFIER]: [ERROR_SEVERITY, { max: KIT_PARAMETER_LIMIT }], [PREFER_CONST_IDENTIFIER]: [ERROR_SEVERITY] };
    const printConfiguration = (call) => createPrintAnswer(isKitCall(call) ? kitRules : projectRules);
    const { comparison } = compareConfigurations(contradictions, { root, printConfiguration });
    assert.equal(comparison.state, LISTED);
    assert.equal(comparison.items.length, EXPECTED_SINGLE_ITEM_COUNT);
    assert.ok(comparison.items[FIRST_INDEX].includes(OTHER_RULE_IDENTIFIER));
    assert.match(comparison.items[FIRST_INDEX], new RegExp(`max.*${PROJECT_PARAMETER_LIMIT}`));
    assert.match(comparison.items[FIRST_INDEX], new RegExp(`max.*${KIT_PARAMETER_LIMIT}`));
    assert.deepEqual(comparison.notes, []);
  }));

  const severityPair = OPPOSITE_PAIRS[FIRST_INDEX];
  const pairCases = [
    ...OPPOSITE_PAIRS.map((pair) => composePairCase(pair, { ownSeverity: ERROR_SEVERITY, kitSeverity: ERROR_SEVERITY, active: true })),
    ...[[OFF_WORD, ERROR_SEVERITY, false], [ERROR_SEVERITY, OFF_WORD, false], [WARN_WORD, ERROR_SEVERITY, true], [ERROR_SEVERITY, WARN_WORD, false]]
      .map(([ownSeverity, kitSeverity, active]) => composePairCase(severityPair, { ownSeverity, kitSeverity, active })),
    {
      label: 'both inline type specifier pairs on one TS file',
      projectRules: Object.fromEntries(SPECIFIER_STYLE_RULES.map((identifier) => [identifier, [ERROR_SEVERITY, PREFER_INLINE]])),
      kitRules: { [TYPE_SIDE_EFFECTS]: [ERROR_SEVERITY] },
      inventory: typescriptFileInventory,
      expected: SPECIFIER_STYLE_RULES.map((identifier) => ({ id: identifier, kitId: TYPE_SIDE_EFFECTS })),
    },
    {
      label: 'func-style with an option that does not demand the opposite form',
      projectRules: { [FUNC_STYLE]: [ERROR_SEVERITY, EXPRESSION] },
      kitRules: { [OPPOSITE_PAIRS.find(({ id: identifier }) => identifier === FUNC_STYLE).kitId]: [ERROR_SEVERITY] },
      inventory: singleFileInventory,
      expected: [],
    },
  ];
  for (const { label, projectRules, kitRules, inventory, expected } of pairCases) {
    it(`lists exactly the active opposite pairs: ${label}`, testContradictions((contradictions, context) => {
      const root = copyProject(context);
      const printConfiguration = (call) => createPrintAnswer(isKitCall(call) ? kitRules : projectRules);
      const { comparison } = compareConfigurations(contradictions, { root, fileInventory: inventory, printConfiguration });
      assert.equal(comparison.state, LISTED);
      assert.deepEqual(comparison.notes, []);
      assert.equal(comparison.items.length, expected.length);
      for (const pair of expected) {
        const line = comparison.items.find((item) => item.includes(pair.id));
        assert.ok(line, pair.id);
        assert.match(line, OPPOSITE_PATTERN);
        assert.ok(line.includes(pair.kitId));
      }
    }));
  }

  it('does not list a table id turned off by a kit exception', testContradictions((contradictions, context) => {
    const root = copyProject(context);
    const printConfiguration = (call) => createPrintAnswer(isKitCall(call) ? { [noVarIdentifier]: [OFF_SEVERITY] } : { [noVarIdentifier]: [ERROR_SEVERITY] });
    assert.deepEqual(compareConfigurations(contradictions, { root, printConfiguration }).comparison, EMPTY_COMPARISON);
  }));

  const failedCases = [
    { label: SPAWN_ERROR_LABEL, createFailure: createFailedSpawn(ACCESS_ERROR), cause: accessErrorPattern },
    { label: NON_ZERO_LABEL, createFailure: () => createSpawnAnswer({ status: FAILED_EXIT_STATUS, stderr: CONFIG_ERROR }), cause: configurationErrorPattern },
    { label: NON_JSON_LABEL, createFailure: () => createSpawnAnswer({ stdout: INVALID_JSON }), cause: JSON_PATTERN },
    { label: EMPTY_ANSWER_LABEL, createFailure: () => createSpawnAnswer({ stdout: EMPTY_COMMAND_PART }), cause: EMPTY_ANSWER_PATTERN },
    { label: INVALID_SETTING_LABEL, createFailure: () => createPrintAnswer({ [noVarIdentifier]: INVALID_SETTING }), cause: new RegExp(noVarIdentifier), invalidSetting: true },
  ].flatMap((row) => [OWN_SIDE, KIT_SIDE].map((side) => ({ ...row, side })));
  for (const { label, createFailure, cause, side, invalidSetting } of failedCases) {
    it(`reports a single note for ${side} ${label} and keeps the other extension's result`, testContradictions((contradictions, context) => {
      const root = copyProject(context);
      const printConfiguration = (call) => {
        if (readShellCommand(call).includes(quoteShellArgument(FIRST_FILE)) && isKitCall(call) === (side === KIT_SIDE)) return createFailure(call);
        return createPrintAnswer(isKitCall(call) ? { [noVarIdentifier]: [ERROR_SEVERITY] } : { [noVarIdentifier]: [WARNING_SEVERITY] });
      };
      const { comparison } = compareConfigurations(contradictions, { root, fileInventory: fixtureFileInventory, printConfiguration });
      assert.equal(comparison.state, LISTED);
      assert.equal(comparison.notes.length, EXPECTED_SINGLE_ITEM_COUNT);
      const note = comparison.notes[FIRST_INDEX];
      assert.ok(note.includes(FIRST_FILE));
      assert.ok(note.includes(extname(FIRST_FILE)));
      assert.match(note.replace(FIRST_FILE, EMPTY_MATCH_REPLACEMENT), cause);
      if (invalidSetting) assert.match(note, side === KIT_SIDE ? KIT_SETTING_PATTERN : OWN_SETTING_PATTERN);
      assert.equal(comparison.items.length, EXPECTED_SINGLE_ITEM_COUNT);
      assert.match(comparison.items[FIRST_INDEX], TYPESCRIPT_EXTENSION_PATTERN);
      assert.ok(comparison.items[FIRST_INDEX].includes(noVarIdentifier));
    }));
  }

  it('answers failed with the cause when the flat config cannot be read', testContradictions((contradictions, context) => {
    const root = copyProject(context);
    const { calls, spawnSync } = recordSpawn();
    const comparison = contradictions.probeContradictions({ root, packageManager: NPM, runFiles: singleFileInventory, seams: { spawnSync, stat: refuseAccess } });
    assert.equal(comparison.state, FAILED_STATE);
    assert.deepEqual(comparison.items, []);
    assert.ok(comparison.notes.some((note) => note.includes(ACCESS_ERROR)), comparison.notes.join(LINE_SEPARATOR));
    assert.deepEqual(calls, []);
  }));

  it('answers failed when every extension probe fails', testContradictions((contradictions, context) => {
    const root = copyProject(context);
    const printConfiguration = () => createSpawnAnswer({ status: FAILED_EXIT_STATUS, stderr: CONFIG_ERROR });
    const { comparison, calls } = compareConfigurations(contradictions, { root, fileInventory: fixtureFileInventory, printConfiguration });
    assert.equal(comparison.state, FAILED_STATE);
    assert.deepEqual(comparison.items, []);
    assert.equal(calls.length, EXTENSION_COUNT);
    assert.equal(comparison.notes.length, EXTENSION_COUNT);
    for (const note of comparison.notes) assert.match(note, configurationErrorPattern);
  }));

  for (const name of [undefined, ...OTHER_CONFIGURATION_NAMES]) {
    it(`does not probe without a flat config (${name ?? NONE})`, testContradictions((contradictions, context) => {
      const root = createRoot(context);
      if (name) write(root, { path: name, body: EMPTY_JSON_OBJECT });
      const { comparison, calls } = compareConfigurations(contradictions, { root });
      assert.deepEqual(comparison, NO_PROBE_COMPARISON);
      assert.deepEqual(calls, []);
    }));
  }

  const flatConfigurationCases = [
    ...FLAT_CONFIGURATION_EXTENSIONS.map((extension) => ({
      label: extension, prepare: (root) => write(root, { path: `eslint.config.${extension}`, body: FLAT_CONFIG_BODY }), expected: true,
    })),
    { label: 'link', prepare: (root) => symlinkSync(write(root, { path: LINK_TARGET, body: FLAT_CONFIG_BODY }), join(root, FLAT_CONFIG)), expected: true },
    { label: 'directory', prepare: (root) => mkdirSync(join(root, FLAT_CONFIG)), expected: false },
  ];
  for (const { label, prepare, expected } of flatConfigurationCases) {
    it(`checks flat config: ${label}`, testContradictions(({ hasFlatConfig }, context) => {
      const root = createRoot(context);
      prepare(root);
      assert.equal(hasFlatConfig(root, {}), expected);
    }));
  }

  it('describes why settings were not compared when a needed pin is missing', testContradictions(({ describeContradictions }, context) => {
    const root = copyProject(context);
    const pin = selectFirstPin();
    const { calls, spawnSync } = recordSpawn();
    const survey = { layout: createReadyLayout(), runFiles: singleFileInventory,
      pins: [createPinAnswer(pin, { installed: undefined, state: MISSING })] };
    const lines = describeContradictions({ root, survey, seams: { spawnSync } });
    assert.equal(lines.length, EXPECTED_SINGLE_ITEM_COUNT);
    assert.match(lines[FIRST_INDEX], NOT_COMPARED_PATTERN);
    assert.match(lines[FIRST_INDEX], /missing|not installed|pin/i);
    assert.deepEqual(calls, []);
  }));
});
