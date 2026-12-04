import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { describe, it } from 'node:test';
import { execCmdFor as getExecutableCommand } from '../gates-init.mjs';
import { shellQuoteArg as quoteShellArgument } from '../review-state.mjs';
import * as lint from '../../references/scripts/kit-lint/index.mjs';
import { CONFIG_PATH, deploy, isKitCall, newRoot, printAnswer, recordSpawn, runFiles, spawnAnswer, write, writeInstalled } from './project-harness.test.mjs';

const PACKAGE_MANAGER = 'npm';
const CONTRADICTIONS_MODULE = './contradictions.mjs';
const KIT_SIDE = 'kit';
const OWN_SIDE = 'own';
const BASH_COMMAND = 'bash';
const SHELL_COMMAND_FLAG = '-c';
const SUCCESS_STATUS = 0;
const EMPTY_ITEM_COUNT = 0;
const FIRST_ITEM_INDEX = 0;
const SHELL_FLAG_INDEX = 0;
const SHELL_COMMAND_INDEX = 1;
const PROJECT_PARAMETER_LIMIT = 3;
const KIT_PARAMETER_LIMIT = 2;
const COMMAND_SEPARATOR = ' ';
const EMPTY_COMMAND_PART = '';
const NONE = 'none';
const OWN_CONFIG = 'eslint.config.mjs';
const OWN_CONFIG_BODY = 'export default [];';
const RULE_IDENTIFIER = 'no-var';
const OTHER_RULE_IDENTIFIER = 'max-params';
const PRINT_CONFIG = '--print-config';
const FIRST_FILE = 'src/a file.js';
const FIRST_TYPESCRIPT_FILE = 'src/a.ts';
const freezeRunFiles = (runFileInventory) => Object.freeze(Object.fromEntries(
  Object.entries(runFileInventory).map(([field, entries]) => [field, Object.freeze(entries)]),
));
const fixtureFileInventory = freezeRunFiles(runFiles(['src/z.js', 'src/z.ts', FIRST_FILE, FIRST_TYPESCRIPT_FILE]));
const singleFileInventory = freezeRunFiles(runFiles([FIRST_FILE]));
const typescriptFileInventory = freezeRunFiles(runFiles([FIRST_TYPESCRIPT_FILE]));
const TYPE_SIDE_EFFECTS = '@typescript-eslint/no-import-type-side-effects';
const SPECIFIER_STYLE_RULES = Object.freeze(['import/consistent-type-specifier-style', 'import-x/consistent-type-specifier-style']);
const PREFER_INLINE = 'prefer-inline';
const LISTED = 'listed';
const FAILED = 'failed';
const CONFIG_ERROR = 'config error';
const OFF_WORD = 'off';
const WARN_WORD = 'warn';
const ERROR_WORD = 'error';
const OFF_SEVERITY = 0;
const WARN_SEVERITY = 1;
const ERROR_SEVERITY = 2;
const FAILED_EXIT_STATUS = 2;
const EXTENSION_COUNT = 2;
const SHELL_COMMAND_ARGUMENT_COUNT = 2;
const EXPECTED_SINGLE_ITEM_COUNT = 1;
const TEXT_ENCODING = 'utf8';
const LINE_SEPARATOR = '\n';
const ESLINT_COMMAND = 'eslint';
const ACCESS_DENIED = 'EACCES';
const OPPOSITE_PATTERN = Object.freeze(/opposite/i);
const EMPTY_COMPARISON = Object.freeze({ state: LISTED, items: Object.freeze([]), notes: Object.freeze([]) });
const NO_PROBE_COMPARISON = Object.freeze({ ...EMPTY_COMPARISON, state: NONE });
const composeCommand = (path, { withKitConfig }) => getExecutableCommand(PACKAGE_MANAGER, [ESLINT_COMMAND, withKitConfig ? `--config ${CONFIG_PATH}` : EMPTY_COMMAND_PART, PRINT_CONFIG, quoteShellArgument(path)].filter(Boolean).join(COMMAND_SEPARATOR)).cmd;
const makeProject = (context, name = OWN_CONFIG) => {
  const root = deploy(newRoot(context));
  write(root, { path: name, body: OWN_CONFIG_BODY });
  for (const path of fixtureFileInventory.files) write(root, { path, body: 'export const VALUE = 1;' });
  return root;
};
const compareConfigs = (probeContradictions, { root, fileInventory = singleFileInventory, printConfig }) => {
  const { calls, spawnSync } = recordSpawn(printConfig);
  const comparison = probeContradictions({ root, pm: PACKAGE_MANAGER, runFiles: fileInventory, deps: { spawnSync } });
  return { comparison, calls };
};
const assertCommands = ({ calls, root, paths }) => {
  const actualCommands = calls.map(({ file, args: commandArguments, options }) => {
    assert.equal(file, BASH_COMMAND);
    assert.equal(options.cwd, root);
    assert.equal(options.encoding, TEXT_ENCODING);
    assert.equal(commandArguments[SHELL_FLAG_INDEX], SHELL_COMMAND_FLAG);
    assert.equal(commandArguments.length, SHELL_COMMAND_ARGUMENT_COUNT);
    return commandArguments[SHELL_COMMAND_INDEX];
  });
  const expectedCommands = paths.flatMap((path) => [composeCommand(path, { withKitConfig: false }), composeCommand(path, { withKitConfig: true })]);
  assert.deepEqual(actualCommands.sort(), expectedCommands.sort());
};

describe("spec:kit-lint-adopt/S9 the contradiction probe: with a root flat config and every needed pin fitting, the project's own ESLint prints one config per extension present, on the first run file of that extension, with no --config; a table id it sets otherwise is listed as your config sets X, the kit's check sets Y, a severity read in its numeric or word form alike; an OPPOSITE_PAIRS entry is listed only when both sides are active on the file, a kit id an exception turns off there making no line; a failed or ignored probe is said and lists nothing for it; no flat config runs no probe and says nothing; a needed pin not fitting gives the not-compared note", () => {
  it('compares exactly the first path per extension, through separate own and kit configs', async (context) => {
    const { probeContradictions } = await import(CONTRADICTIONS_MODULE);
    const root = makeProject(context);
    const printConfig = (call) => printAnswer(isKitCall(call) ? { [RULE_IDENTIFIER]: [ERROR_SEVERITY] } : { [RULE_IDENTIFIER]: [WARN_WORD] });
    const { comparison, calls } = compareConfigs(probeContradictions, { root, fileInventory: fixtureFileInventory, printConfig });
    assertCommands({ calls, root, paths: [FIRST_FILE, FIRST_TYPESCRIPT_FILE] });
    assert.equal(comparison.state, LISTED);
    assert.equal(comparison.items.length, EXTENSION_COUNT);
    assert.deepEqual(comparison.notes, []);
    for (const extension of ['.js', '.ts']) {
      const contradictionLine = comparison.items.find((line) => line.includes(extension));
      assert.ok(contradictionLine, extension);
      assert.ok(contradictionLine.includes(RULE_IDENTIFIER));
      assert.match(contradictionLine, /your config sets/i);
      assert.match(contradictionLine, /kit.s check sets/i);
      assert.match(contradictionLine, /warn|\b1\b/i);
      assert.match(contradictionLine, /error|\b2\b/i);
    }
    assert.equal(readFileSync(join(root, OWN_CONFIG), TEXT_ENCODING), OWN_CONFIG_BODY);
  });

  it('compares severity words and numbers alike, but lists a differing option', async (context) => {
    const { probeContradictions } = await import(CONTRADICTIONS_MODULE);
    const root = makeProject(context);
    const projectRules = { [RULE_IDENTIFIER]: [ERROR_WORD], [OTHER_RULE_IDENTIFIER]: [ERROR_WORD, { max: PROJECT_PARAMETER_LIMIT }] };
    const kitRules = { [RULE_IDENTIFIER]: [ERROR_SEVERITY], [OTHER_RULE_IDENTIFIER]: [ERROR_SEVERITY, { max: KIT_PARAMETER_LIMIT }], 'prefer-const': [ERROR_SEVERITY] };
    const printConfig = (call) => printAnswer(isKitCall(call) ? kitRules : projectRules);
    const { comparison } = compareConfigs(probeContradictions, { root, printConfig });
    assert.equal(comparison.state, LISTED);
    assert.equal(comparison.items.length, EXPECTED_SINGLE_ITEM_COUNT);
    assert.ok(comparison.items[FIRST_ITEM_INDEX].includes(OTHER_RULE_IDENTIFIER));
    assert.match(comparison.items[FIRST_ITEM_INDEX], /max.*3/);
    assert.match(comparison.items[FIRST_ITEM_INDEX], /max.*2/);
    assert.deepEqual(comparison.notes, []);
  });

  const pairCases = [[ERROR_SEVERITY, ERROR_SEVERITY, true], [OFF_WORD, ERROR_SEVERITY, false], [ERROR_SEVERITY, OFF_WORD, false], [WARN_WORD, ERROR_SEVERITY, true], [ERROR_SEVERITY, WARN_WORD, false]]
    .flatMap(([ownSeverity, kitSeverity, expected]) => lint.OPPOSITE_PAIRS.map((pair) => ({ ownSeverity, kitSeverity, expected, pair })));
  for (const { ownSeverity, kitSeverity, expected, pair } of pairCases) {
    it(`lists ${pair.id} only with active own ${ownSeverity} and kit ${kitSeverity}`, async (context) => {
      const { probeContradictions } = await import(CONTRADICTIONS_MODULE);
      const root = makeProject(context);
      const projectRules = { [pair.id]: [ownSeverity, ...(pair.option ? [pair.option] : [])] };
      const kitRules = { [pair.kitId]: [kitSeverity] };
      const printConfig = (call) => printAnswer(isKitCall(call) ? kitRules : projectRules);
      const fileInventory = pair.kitId === TYPE_SIDE_EFFECTS ? typescriptFileInventory : singleFileInventory;
      const { comparison } = compareConfigs(probeContradictions, { root, fileInventory, printConfig });
      assert.equal(comparison.state, LISTED);
      assert.deepEqual(comparison.notes, []);
      assert.equal(comparison.items.length, expected ? EXPECTED_SINGLE_ITEM_COUNT : EMPTY_ITEM_COUNT, pair.id);
      if (!expected) return;
      assert.ok(comparison.items[FIRST_ITEM_INDEX].includes(pair.kitId));
      assert.match(comparison.items[FIRST_ITEM_INDEX], OPPOSITE_PATTERN);
    });
  }

  it('lists both inline type specifier conflicts on TS, but none when the kit exception turns the check off for that file', async (context) => {
    const { probeContradictions } = await import(CONTRADICTIONS_MODULE);
    const root = makeProject(context);
    const projectRules = Object.fromEntries(SPECIFIER_STYLE_RULES.map((ruleIdentifier) => [ruleIdentifier, [ERROR_SEVERITY, PREFER_INLINE]]));
    const compareException = (exception) => compareConfigs(probeContradictions, {
      root, fileInventory: typescriptFileInventory,
      printConfig: (call) => {
        const isExceptionOffForFile = exception?.files.includes(FIRST_TYPESCRIPT_FILE) && exception.setting === OFF_WORD;
        const kitRules = { [TYPE_SIDE_EFFECTS]: [isExceptionOffForFile ? OFF_SEVERITY : ERROR_SEVERITY] };
        return printAnswer(isKitCall(call) ? kitRules : projectRules);
      },
    }).comparison;
    const activeComparison = compareException();
    assert.deepEqual(compareException({ setting: OFF_WORD, files: [FIRST_TYPESCRIPT_FILE] }), EMPTY_COMPARISON);
    assert.equal(activeComparison.state, LISTED);
    assert.deepEqual(activeComparison.notes, []);
    assert.equal(activeComparison.items.length, SPECIFIER_STYLE_RULES.length);
    for (const ruleIdentifier of SPECIFIER_STYLE_RULES) {
      const contradictionLine = activeComparison.items.find((line) => line.includes(ruleIdentifier));
      assert.ok(contradictionLine, ruleIdentifier);
      assert.match(contradictionLine, OPPOSITE_PATTERN);
      assert.ok(contradictionLine.includes(TYPE_SIDE_EFFECTS));
    }
  });

  it('does not list func-style when its option does not demand the opposite form', async (context) => {
    const { probeContradictions } = await import(CONTRADICTIONS_MODULE);
    const root = makeProject(context);
    const pair = lint.OPPOSITE_PAIRS.find(({ option }) => option);
    const printConfig = (call) => printAnswer(isKitCall(call) ? { [pair.kitId]: [ERROR_SEVERITY] } : { [pair.id]: [ERROR_SEVERITY, 'expression'] });
    assert.deepEqual(compareConfigs(probeContradictions, { root, printConfig }).comparison, EMPTY_COMPARISON);
  });

  it('does not list a table id turned off by a kit exception', async (context) => {
    const { probeContradictions } = await import(CONTRADICTIONS_MODULE);
    const root = makeProject(context);
    const printConfig = (call) => printAnswer(isKitCall(call) ? { [RULE_IDENTIFIER]: [OFF_SEVERITY] } : { [RULE_IDENTIFIER]: [ERROR_SEVERITY] });
    assert.deepEqual(compareConfigs(probeContradictions, { root, printConfig }).comparison, EMPTY_COMPARISON);
  });

  const failedCases = [
    ['non-zero', spawnAnswer({ status: FAILED_EXIT_STATUS, stderr: CONFIG_ERROR }), /2|config error/i],
    ['non-JSON', spawnAnswer({ stdout: 'not json' }), /JSON/i],
    ['ignored empty answer', spawnAnswer({ stdout: '' }), /ignored|empty|no.*(config|answer)/i],
    ['ignored undefined answer', spawnAnswer({ stdout: 'undefined\n' }), /ignored|undefined|JSON/i],
  ].flatMap(([label, failure, cause]) => [OWN_SIDE, KIT_SIDE].map((side) => ({ label, failure, cause, side })));
  for (const { label, failure, cause, side } of failedCases) {
    it(`reports a single note for ${side} ${label} and keeps the other extension's result`, async (context) => {
      const { probeContradictions } = await import(CONTRADICTIONS_MODULE);
      const root = makeProject(context);
      const printConfig = (call) => {
        if (call.args[SHELL_COMMAND_INDEX].includes(quoteShellArgument(FIRST_FILE)) && isKitCall(call) === (side === KIT_SIDE)) return failure;
        return printAnswer(isKitCall(call) ? { [RULE_IDENTIFIER]: [ERROR_SEVERITY] } : { [RULE_IDENTIFIER]: [WARN_SEVERITY] });
      };
      const { comparison } = compareConfigs(probeContradictions, { root, fileInventory: fixtureFileInventory, printConfig });
      assert.equal(comparison.state, LISTED);
      assert.equal(comparison.notes.length, EXPECTED_SINGLE_ITEM_COUNT);
      assert.ok(comparison.notes[FIRST_ITEM_INDEX].includes(FIRST_FILE));
      assert.ok(comparison.notes[FIRST_ITEM_INDEX].includes(extname(FIRST_FILE)));
      assert.match(comparison.notes[FIRST_ITEM_INDEX], cause);
      assert.equal(comparison.items.length, EXPECTED_SINGLE_ITEM_COUNT);
      assert.match(comparison.items[FIRST_ITEM_INDEX], /\.ts/);
      assert.ok(comparison.items[FIRST_ITEM_INDEX].includes(RULE_IDENTIFIER));
    });
  }

  it('answers failed with the cause when the flat config cannot be read', async (context) => {
    const { probeContradictions } = await import(CONTRADICTIONS_MODULE);
    const root = makeProject(context);
    const refuseStat = () => { throw Object.assign(new Error('EACCES: refused'), { code: ACCESS_DENIED }); };
    const { calls, spawnSync } = recordSpawn();
    const comparison = probeContradictions({ root, pm: PACKAGE_MANAGER, runFiles: singleFileInventory, deps: { spawnSync, stat: refuseStat } });
    assert.equal(comparison.state, FAILED);
    assert.deepEqual(comparison.items, []);
    assert.ok(comparison.notes.some((note) => note.includes(ACCESS_DENIED)), comparison.notes.join(LINE_SEPARATOR));
    assert.deepEqual(calls, []);
  });

  it('answers failed when every extension probe fails', async (context) => {
    const { probeContradictions } = await import(CONTRADICTIONS_MODULE);
    const root = makeProject(context);
    const printConfig = () => spawnAnswer({ status: FAILED_EXIT_STATUS, stderr: CONFIG_ERROR });
    const { comparison } = compareConfigs(probeContradictions, { root, fileInventory: fixtureFileInventory, printConfig });
    assert.equal(comparison.state, FAILED);
    assert.deepEqual(comparison.items, []);
    assert.equal(comparison.notes.length, EXTENSION_COUNT);
  });

  for (const name of [undefined, '.eslintrc.json', 'biome.json', '.oxlintrc.json']) {
    it(`does not probe without a flat config (${name ?? NONE})`, async (context) => {
      const { probeContradictions } = await import(CONTRADICTIONS_MODULE);
      const root = deploy(newRoot(context));
      if (name) write(root, { path: name, body: '{}' });
      const { comparison, calls } = compareConfigs(probeContradictions, { root });
      assert.deepEqual(comparison, NO_PROBE_COMPARISON);
      assert.deepEqual(calls, []);
    });
  }

  for (const extension of ['js', 'mjs', 'cjs', 'ts', 'mts', 'cts']) {
    it(`recognizes eslint.config.${extension}`, async (context) => {
      const { probeContradictions } = await import(CONTRADICTIONS_MODULE);
      const root = makeProject(context, `eslint.config.${extension}`);
      const { comparison, calls } = compareConfigs(probeContradictions, { root, printConfig: () => printAnswer({}) });
      assert.equal(comparison.state, LISTED);
      assertCommands({ calls, root, paths: [FIRST_FILE] });
    });
  }

  it('adopt preview says the settings were not compared when a needed pin is missing', async (context) => {
    const { previewAdopt } = await import('./adopt.mjs');
    const root = makeProject(context);
    const [missingPin, ...pins] = lint.readPins();
    for (const pin of pins) writeInstalled(root, pin);
    const { calls, spawnSync } = recordSpawn();
    const adoptPreview = previewAdopt({ root, deps: { spawnSync, readProjectRunFiles: () => singleFileInventory } });
    assert.equal(adoptPreview.code, SUCCESS_STATUS, adoptPreview.lines.join(LINE_SEPARATOR));
    const note = adoptPreview.lines.find((line) => /not compared/i.test(line));
    assert.ok(note);
    assert.match(note, /missing|not installed|pin/i);
    assert.match(adoptPreview.lines.join(LINE_SEPARATOR), new RegExp(missingPin.name));
    assert.deepEqual(calls, []);
  });
});
