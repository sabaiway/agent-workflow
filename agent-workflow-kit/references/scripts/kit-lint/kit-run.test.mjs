import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, it } from 'node:test';
import { writeFixtureText, writeFixtureJson, writeFixtureDocument } from '../test-support/index.mjs';
import { ESLint } from 'eslint';
import { makeFixtureGit } from '../../../../scripts/testing/fixture-git.mjs';
import { makeFixtureRepo } from '../../../../scripts/testing/fixture-repo.mjs';

const DEPENDENCIES_DIRECTORY = 'node_modules';
const JAVASCRIPT_ENTRY = 'entry.js';
const TYPESCRIPT_ENTRY = 'entry.ts';
const IGNORED_TYPESCRIPT = 'ignored.ts';
const EXCLUDED_TYPESCRIPT = 'excluded.ts';
const VARIABLE_CODE = 'const value = 1;';
const EXPORT_CODE = 'export const value = 1;';
const LET_CODE = 'let value = 1;';
const INVALID_NAME_CODE = 'const bad_name = 1;';
const CONSTANT_CODE = 'const GOOD_NAME = 1;';
const UNHANDLED_PROMISE_CODE = 'Promise.resolve(1);';
const EARLY_USE_CODE = 'read(); const read = () => 1;';
const THROW_LITERAL_CODE = 'throw "bad";';
const THROW_ERROR_CODE = 'throw new Error("bad");';
const INVALID_JSON = '{';
const IGNORE_REASON = 'Not in the run';
const LOCAL_RULE_REASON = 'Local rule';
const NAMES_CASE = 'agent-workflow/names-case';
const NO_LET = 'agent-workflow/no-let';
const NO_CLASS = 'agent-workflow/no-class';
const ENVIRONMENT_IN_ENTRY_FILES_RULE = 'agent-workflow/env-in-entry-files';
const NO_DEFAULT_EXPORT = 'agent-workflow/no-default-export';
const NO_EXPLICIT_ANY = '@typescript-eslint/no-explicit-any';
const NO_FLOATING_PROMISES_RULE = '@typescript-eslint/no-floating-promises';
const ONLY_THROW_ERROR = '@typescript-eslint/only-throw-error';
const NO_THROW_LITERAL = 'no-throw-literal';
const NO_USE_BEFORE_DEFINE = 'no-use-before-define';
const TYPESCRIPT_NO_USE_BEFORE_DEFINE = '@typescript-eslint/no-use-before-define';
const NO_IMPORT_TYPE_SIDE_EFFECTS_RULE = '@typescript-eslint/no-import-type-side-effects';
const MAXIMUM_PARAMETERS_RULE = 'max-params';
const NO_CYCLE = 'import-x/no-cycle';
const NO_SELF_IMPORT = 'import-x/no-self-import';
const ERROR_LEVEL = 'error';
const OFF_LEVEL = 'off';
const JAVASCRIPT_KIND = 'js';
const TYPESCRIPT_KIND = 'ts';
const INCLUDED_LITERAL_PATH = 'app/[slug]/a.ts';
const OTHER_JAVASCRIPT = 'other.js';
const ALLOWED_TYPESCRIPT = 'allowed.ts';
const OTHER_TYPESCRIPT = 'other.ts';
const INCLUDED_TYPESCRIPT = 'included.ts';
const OUTSIDE_TYPESCRIPT = 'outside.ts';
const ALIAS_SOURCE = 'a.ts';
const ALIAS_TARGET = 'b.ts';
const NEW_FILE = 'new.js';
const FIRST_CYCLE_FILE = 'first.ts';
const SECOND_CYCLE_FILE = 'second.ts';
const TYPE_EXPORT_AND_FORWARD_EDGE = 'import "./second.js"; export type Item = string;';
const FORWARD_EDGE = 'import "./second.js";';
const RETURN_EDGE = 'import "./first.js";';

const EMPTY_MESSAGE_COUNT = 0;
const FUNCTION_TYPE = 'function';
const EXCEPTION_PARAMETER_LIMIT = 3;
const SUCCESS_STATUS = 0;
const LINT_FAILURE_STATUS = 1;
const COMMONJS = 'commonjs';
const MODULE = 'module';
const TEXT_ENCODING = 'utf8';
const POSIX_SEPARATOR = '/';
const FIRST_REPORT_INDEX = 0;
const ALL_LAYER = 'all';
const JSON_FORMAT = 'json';
const DIRECTORY_LINK_TYPE = 'dir';
const TWO_FILE_COUNT = 2;
const FOUR_FILE_COUNT = 4;
const ERROR_SEVERITY = 2;
const NO_FATAL_ERROR_COUNT = 0;
const WORKING_DIRECTORY = '.';
const ORDERED_READ_CODE = 'const read = () => 1; read();';
const SWITCH_EXHAUSTIVENESS = '@typescript-eslint/switch-exhaustiveness-check';
const COMMONJS_EXTENSION = Object.freeze(/\.c[jt]s$/);
const TYPESCRIPT_EXTENSION = Object.freeze(/\.[cm]?tsx?$/);
const repositoryRoot = resolve(import.meta.dirname, '../../../..');
const familyRoot = dirname(import.meta.dirname);
const nodeModulesDirectory = join(repositoryRoot, DEPENDENCIES_DIRECTORY);
const eslintCommand = join(nodeModulesDirectory, 'eslint/bin/eslint.js');
const CONFIG_ENTRY = 'kit-lint/config.mjs';
const LEGACY_SCHEMA = 1;
const SETTINGS_SCHEMA = 2;
const checkFixtureProject = async (check) => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'kit-run-')));
  const root = join(home, 'project');
  mkdirSync(root);
  const { checkGit } = makeFixtureGit({ environment: process.env, home });
  try {
    makeFixtureRepo((argumentsList) => checkGit(argumentsList, root), root);
    await check(root);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
};
const loadConfig = async (root, importPackage = (name) => import(name)) => {
  const { loadKitConfig } = await import('./kit-config.mjs');
  return loadKitConfig({ root, importPackage });
};
const createLinter = (root, configEntries) => new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: configEntries });
const lintFiles = (root, { configEntries, paths = [WORKING_DIRECTORY] }) => createLinter(root, configEntries).lintFiles(paths);
const getRelativePath = (root, path) => relative(root, path).split(sep).join(POSIX_SEPARATOR);
const assertLintedPaths = (root, { lintReports, paths }) => assert.deepEqual(
  lintReports.map(({ filePath }) => getRelativePath(root, filePath)).sort(), [...paths].sort(),
);
const assertParsed = (lintReport) => assert.equal(lintReport.fatalErrorCount, NO_FATAL_ERROR_COUNT, JSON.stringify(lintReport.messages));
const checkRuleReport = (lintReport, { ruleIdentifier, expected }) => {
  assertParsed(lintReport);
  const messages = lintReport.messages.filter(({ ruleId }) => ruleId === ruleIdentifier);
  assert.equal(messages.length > EMPTY_MESSAGE_COUNT, expected, `${lintReport.filePath}: ${ruleIdentifier}: ${JSON.stringify(lintReport.messages)}`);
  for (const message of messages) assert.equal(message.severity, ERROR_SEVERITY, ruleIdentifier);
};
const placeFamily = async (root) => {
  const { readFamily } = await import('../family.mjs');
  const { KIT_FOLDER: kitFolder } = await import('../shared/index.mjs');
  const target = join(root, kitFolder);
  for (const { path } of readFamily(familyRoot).filter((entry) => entry.role === 'deployed')) {
    const file = join(target, path);
    mkdirSync(dirname(file), { recursive: true });
    copyFileSync(join(familyRoot, path), file);
  }
  return target;
};
const writeSettings = async (root, patch) => {
  const { KIT_LINT_SETTINGS: settingsPath } = await import('../shared/index.mjs');
  writeFixtureJson(root, { relativePath: settingsPath, document: { schema: LEGACY_SCHEMA, ...patch } });
};
const writeTsconfig = async (root, document) => {
  const { TSCONFIG: tsconfigPath } = await import('../shared/index.mjs');
  writeFixtureDocument(root, { relativePath: tsconfigPath, document });
};
const makeTsconfig = (include) => ({ compilerOptions: { strict: true, target: 'ES2022', module: 'NodeNext' }, include });

describe('spec:kit-lint/S7 loadKitConfig inputs', () => {
  for (const hasTypescript of [false, true]) {
    it(`asks for just the needed pinned packages (TS files: ${hasTypescript})`, async () => {
      const { readPins } = await import('./pins.mjs');
      const { loadKitConfig, buildKitConfig } = await import('./kit-config.mjs');
      assert.equal(typeof buildKitConfig, FUNCTION_TYPE);
      await checkFixtureProject(async (root) => {
        writeFixtureText(root, { relativePath: JAVASCRIPT_ENTRY, text: EXPORT_CODE });
        writeFixtureText(root, { relativePath: hasTypescript ? TYPESCRIPT_ENTRY : IGNORED_TYPESCRIPT, text: EXPORT_CODE });
        if (!hasTypescript) {
          await writeTsconfig(root, INVALID_JSON);
          await writeSettings(root, { ignores: [{ pattern: IGNORED_TYPESCRIPT, reason: IGNORE_REASON }] });
        }
        const requestedPackages = [];
        await loadKitConfig({ root, importPackage: (name) => {
          requestedPackages.push(name);
          return import(name);
        } });
        assert.deepEqual(requestedPackages.sort(), readPins().filter(({ scope }) => scope === ALL_LAYER || hasTypescript).map(({ name }) => name).sort());
      });
    });
  }

  it('rejects a missing named tsconfig even on a JS-only run', async () => {
    await checkFixtureProject(async (root) => {
      writeFixtureText(root, { relativePath: JAVASCRIPT_ENTRY, text: VARIABLE_CODE });
      const path = 'config/missing.json';
      await writeSettings(root, { options: { tsconfig: path } });
      await assert.rejects(() => loadConfig(root), (error) => error.message.includes(path));
    });
  });

  for (const [label, config] of [['malformed', INVALID_JSON], ['bad options', { compilerOptions: { target: 'not-a-target' } }]]) {
    it(`rejects a ${label} standing tsconfig on a TS run`, async () => {
      const { TSCONFIG: tsconfigPath } = await import('../shared/index.mjs');
      await checkFixtureProject(async (root) => {
        writeFixtureText(root, { relativePath: TYPESCRIPT_ENTRY, text: VARIABLE_CODE });
        await writeTsconfig(root, config);
        await assert.rejects(() => loadConfig(root), (error) => error.message.includes(tsconfigPath));
      });
    });
  }

  for (const hasConfig of [false, true]) {
    it(`has no typed entry when no run file is in a tsconfig (config: ${hasConfig})`, async () => {
      await checkFixtureProject(async (root) => {
        writeFixtureText(root, { relativePath: TYPESCRIPT_ENTRY, text: UNHANDLED_PROMISE_CODE });
        if (hasConfig) {
          writeFixtureText(root, { relativePath: EXCLUDED_TYPESCRIPT, text: EXPORT_CODE });
          await writeSettings(root, { ignores: [{ pattern: EXCLUDED_TYPESCRIPT, reason: IGNORE_REASON }] });
          await writeTsconfig(root, makeTsconfig([EXCLUDED_TYPESCRIPT]));
        }
        const configEntries = await loadConfig(root);
        assert.ok(configEntries.every((entry) => !entry.rules?.[NO_FLOATING_PROMISES_RULE]));
        const [lintReport] = await lintFiles(root, { configEntries });
        checkRuleReport(lintReport, { ruleIdentifier: NO_FLOATING_PROMISES_RULE, expected: false });
      });
    });
  }

  it('rejects a broken deployed pins file', async () => {
    const { PINS_FILE: pinsFile } = await import('./pins.mjs');
    await checkFixtureProject(async (root) => {
      const target = await placeFamily(root);
      writeFixtureText(target, { relativePath: join('kit-lint', pinsFile), text: INVALID_JSON });
      writeFixtureText(root, { relativePath: JAVASCRIPT_ENTRY, text: VARIABLE_CODE });
      const { loadKitConfig } = await import(pathToFileURL(join(target, 'kit-lint/kit-config.mjs')).href);
      await assert.rejects(() => loadKitConfig({ root, importPackage: (name) => import(name) }), (error) => error.message.includes(pinsFile));
    });
  });

  it('rejects a failed package import by name', async () => {
    await checkFixtureProject(async (root) => {
      writeFixtureText(root, { relativePath: JAVASCRIPT_ENTRY, text: VARIABLE_CODE });
      const failedPackage = 'eslint-plugin-import-x';
      await assert.rejects(() => loadConfig(root, (name) => name === failedPackage ? Promise.reject(new Error('fixture import failure')) : import(name)),
        (error) => error.message.includes(failedPackage) && /fixture import failure/.test(error.message));
    });
  });

  it('rejects malformed settings and unreadable root ignore files by name', async () => {
    const { KIT_LINT_SETTINGS: settingsPath, GITIGNORE: gitignorePath } = await import('../shared/index.mjs');
    await checkFixtureProject(async (root) => {
      writeFixtureText(root, { relativePath: JAVASCRIPT_ENTRY, text: VARIABLE_CODE });
      writeFixtureText(root, { relativePath: settingsPath, text: INVALID_JSON });
      await assert.rejects(() => loadConfig(root), (error) => error.message.includes(settingsPath));
      rmSync(join(root, settingsPath));
      mkdirSync(join(root, gitignorePath));
      await assert.rejects(() => loadConfig(root), (error) => error.message.includes(gitignorePath));
    });
  });

  it('rejects invalid exception options rather than ignoring them', async () => {
    await checkFixtureProject(async (root) => {
      writeFixtureText(root, { relativePath: JAVASCRIPT_ENTRY, text: VARIABLE_CODE });
      await writeSettings(root, { exceptions: [{ id: MAXIMUM_PARAMETERS_RULE, setting: [ERROR_LEVEL, { bogus: true }], reason: LOCAL_RULE_REASON }] });
      await assert.rejects(async () => lintFiles(root, { configEntries: await loadConfig(root) }), /max-params.*|bogus/is);
    });
  });

  it('rejects a refused git discovery instead of switching to no-git mode', async () => {
    const { GIT_DIR: gitDirectory } = await import('../shared/index.mjs');
    await checkFixtureProject(async (root) => {
      writeFixtureText(root, { relativePath: JAVASCRIPT_ENTRY, text: VARIABLE_CODE });
      rmSync(join(root, gitDirectory), { recursive: true });
      writeFixtureText(root, { relativePath: gitDirectory, text: 'gitdir: missing' });
      await assert.rejects(() => loadConfig(root), /\bgit [a-z-]+/);
    });
  });
});

describe('spec:kit-lint/S8 layer and settings scoping', () => {
  it('uses the right parser kind, JS and TS rules, and literal typed paths', async () => {
    await checkFixtureProject(async (root) => {
      const paths = ['module.js', 'module.mjs', 'module.jsx', 'common.cjs', 'common.cts', 'module.ts', 'module.mts', 'module.tsx', INCLUDED_LITERAL_PATH, 'app/s/a.ts'];
      for (const path of paths) {
        const isCommonjsFile = COMMONJS_EXTENSION.test(path);
        const isTypescriptFile = TYPESCRIPT_EXTENSION.test(path);
        const content = isCommonjsFile && !isTypescriptFile ? 'const bad_name = 1; return;' : 'export const bad_name = 1;';
        writeFixtureText(root, { relativePath: path, text: isTypescriptFile ? `${content}\nconst item: any = 1; Promise.resolve(item); throw "bad";` : content });
      }
      await writeTsconfig(root, { ...makeTsconfig([INCLUDED_LITERAL_PATH]), files: [INCLUDED_LITERAL_PATH], include: [] });
      const configEntries = await loadConfig(root);
      const linter = createLinter(root, configEntries);
      const lintReports = await linter.lintFiles([WORKING_DIRECTORY]);
      assertLintedPaths(root, { lintReports, paths });
      for (const lintReport of lintReports) {
        const path = getRelativePath(root, lintReport.filePath);
        const isTypescriptFile = TYPESCRIPT_EXTENSION.test(path);
        const fileConfig = await linter.calculateConfigForFile(lintReport.filePath);
        assert.equal(fileConfig.languageOptions.sourceType, COMMONJS_EXTENSION.test(path) ? COMMONJS : MODULE, path);
        checkRuleReport(lintReport, { ruleIdentifier: NAMES_CASE, expected: true });
        checkRuleReport(lintReport, { ruleIdentifier: NO_EXPLICIT_ANY, expected: isTypescriptFile });
        checkRuleReport(lintReport, { ruleIdentifier: NO_FLOATING_PROMISES_RULE, expected: path === INCLUDED_LITERAL_PATH });
        checkRuleReport(lintReport, { ruleIdentifier: ONLY_THROW_ERROR, expected: path === INCLUDED_LITERAL_PATH });
        checkRuleReport(lintReport, { ruleIdentifier: NO_THROW_LITERAL, expected: isTypescriptFile && path !== INCLUDED_LITERAL_PATH });
      }
    });
  });

  it('applies active exceptions after the layers only on the scoped files and forwards plugin options', async () => {
    await checkFixtureProject(async (root) => {
      const code = 'let value = process.env.PORT; class Widget extends Component {} export default value;';
      for (const path of [JAVASCRIPT_ENTRY, OTHER_JAVASCRIPT]) writeFixtureText(root, { relativePath: path, text: code });
      await writeSettings(root, {
        options: { envEntryFiles: [JAVASCRIPT_ENTRY], allowedBaseClasses: ['Component'], defaultExportFiles: [JAVASCRIPT_ENTRY] },
        exceptions: [{ id: NO_LET, setting: OFF_LEVEL, reason: LOCAL_RULE_REASON, files: [JAVASCRIPT_ENTRY] }],
      });
      const lintReports = await lintFiles(root, { configEntries: await loadConfig(root) });
      assert.equal(lintReports.length, TWO_FILE_COUNT);
      for (const lintReport of lintReports) {
        const isOtherFile = lintReport.filePath.endsWith(OTHER_JAVASCRIPT);
        for (const ruleIdentifier of [NO_LET, ENVIRONMENT_IN_ENTRY_FILES_RULE, NO_DEFAULT_EXPORT]) checkRuleReport(lintReport, { ruleIdentifier, expected: isOtherFile });
        checkRuleReport(lintReport, { ruleIdentifier: NO_CLASS, expected: false });
      }
    });
  });

  it('scopes exceptions to active JS, TS and typed rules and applies their replacement options', async () => {
    await checkFixtureProject(async (root) => {
      const javascriptCode = 'const bad_name = (a, b, c) => a + b + c;';
      const typescriptCode = 'const bad_name: any = 1; Promise.resolve(bad_name);';
      for (const path of ['allowed.js', OTHER_JAVASCRIPT]) writeFixtureText(root, { relativePath: path, text: javascriptCode });
      for (const path of [ALLOWED_TYPESCRIPT, OTHER_TYPESCRIPT]) writeFixtureText(root, { relativePath: path, text: typescriptCode });
      await writeTsconfig(root, makeTsconfig([ALLOWED_TYPESCRIPT, OTHER_TYPESCRIPT]));
      const namingException = [NAMES_CASE, OFF_LEVEL];
      const javascriptExceptions = [[MAXIMUM_PARAMETERS_RULE, [ERROR_LEVEL, { max: EXCEPTION_PARAMETER_LIMIT }]]];
      const typescriptExceptions = [[NO_EXPLICIT_ANY, OFF_LEVEL], [NO_FLOATING_PROMISES_RULE, OFF_LEVEL]];
      const exceptionEntries = [namingException, ...javascriptExceptions, ...typescriptExceptions];
      await writeSettings(root, { exceptions: exceptionEntries.map(([ruleIdentifier, setting]) => ({ id: ruleIdentifier, setting, files: ['allowed.*'], reason: LOCAL_RULE_REASON })) });
      const lintReports = await lintFiles(root, { configEntries: await loadConfig(root) });
      assert.equal(lintReports.length, FOUR_FILE_COUNT);
      for (const lintReport of lintReports) {
        const isOtherFile = lintReport.filePath.includes('other.');
        const applicableSettings = TYPESCRIPT_EXTENSION.test(lintReport.filePath) ? typescriptExceptions : javascriptExceptions;
        for (const [ruleIdentifier] of [namingException, ...applicableSettings]) checkRuleReport(lintReport, { ruleIdentifier, expected: isOtherFile });
      }
    });
  });

  it('intersects names-case exceptions with both files and fileKind', async () => {
    await checkFixtureProject(async (root) => {
      const fileKinds = [JAVASCRIPT_KIND, TYPESCRIPT_KIND];
      const paths = fileKinds.flatMap((fileKind) => fileKinds.map((extension) => `${fileKind}/entry.${extension}`));
      const exceptions = fileKinds.map((fileKind) => ({
        id: NAMES_CASE, setting: OFF_LEVEL, reason: LOCAL_RULE_REASON, files: [`${fileKind}/**`], fileKind,
      }));
      for (const path of paths) writeFixtureText(root, { relativePath: path, text: INVALID_NAME_CODE });
      await writeSettings(root, { schema: SETTINGS_SCHEMA, exceptions });
      const lintReports = await lintFiles(root, { configEntries: await loadConfig(root) });
      assertLintedPaths(root, { lintReports, paths });
      for (const lintReport of lintReports) {
        const [directory, fileName] = relative(root, lintReport.filePath).split(sep);
        checkRuleReport(lintReport, { ruleIdentifier: NAMES_CASE, expected: !fileName.endsWith(`.${directory}`) });
      }
    });
  });

  it('scopes a names-case exception with fileKind and no files to that kind of file', async () => {
    await checkFixtureProject(async (root) => {
      const paths = [JAVASCRIPT_KIND, TYPESCRIPT_KIND].map((extension) => `entry.${extension}`);
      for (const path of paths) writeFixtureText(root, { relativePath: path, text: INVALID_NAME_CODE });
      await writeSettings(root, { schema: SETTINGS_SCHEMA, exceptions: [{ id: NAMES_CASE, setting: OFF_LEVEL, reason: LOCAL_RULE_REASON, fileKind: JAVASCRIPT_KIND }] });
      const lintReports = await lintFiles(root, { configEntries: await loadConfig(root) });
      assertLintedPaths(root, { lintReports, paths });
      for (const lintReport of lintReports) checkRuleReport(lintReport, { ruleIdentifier: NAMES_CASE, expected: lintReport.filePath.endsWith(`.${TYPESCRIPT_KIND}`) });
    });
  });

  const outsideLayerCases = [
    [JAVASCRIPT_ENTRY, VARIABLE_CODE, NO_EXPLICIT_ANY, [ERROR_LEVEL, { fixToUnknown: true }]],
    [TYPESCRIPT_ENTRY, UNHANDLED_PROMISE_CODE, NO_FLOATING_PROMISES_RULE, [ERROR_LEVEL, { ignoreVoid: false }]],
    [TYPESCRIPT_ENTRY, EARLY_USE_CODE, NO_USE_BEFORE_DEFINE, [ERROR_LEVEL, { functions: false }]],
  ];
  for (const [path, code, ruleIdentifier, setting] of outsideLayerCases) {
    it(`does not activate an exception for ${ruleIdentifier} outside its layer`, async () => {
      await checkFixtureProject(async (root) => {
        writeFixtureText(root, { relativePath: path, text: code });
        await writeSettings(root, { exceptions: [{ id: ruleIdentifier, setting, reason: LOCAL_RULE_REASON }] });
        const [lintReport] = await lintFiles(root, { configEntries: await loadConfig(root) });
        checkRuleReport(lintReport, { ruleIdentifier, expected: false });
        if (ruleIdentifier === NO_USE_BEFORE_DEFINE) checkRuleReport(lintReport, { ruleIdentifier: TYPESCRIPT_NO_USE_BEFORE_DEFINE, expected: true });
      });
    });
  }
});

describe('spec:kit-lint/S9 every rule fires and stays quiet', () => {
  const cases = [
    ['prefer-const', JAVASCRIPT_KIND, 'let value = 1; console.log(value);', 'const value = 1; console.log(value);'],
    ['no-var', JAVASCRIPT_KIND, 'var value = 1;', VARIABLE_CODE],
    [NO_LET, JAVASCRIPT_KIND, LET_CODE, VARIABLE_CODE],
    [NO_CLASS, JAVASCRIPT_KIND, 'class Thing {}', 'class Failure extends Error {}'],
    ['agent-workflow/arrow-functions', 'jsx', 'function Widget() { return <div />; }', 'const Widget = () => <div />;'],
    [MAXIMUM_PARAMETERS_RULE, JAVASCRIPT_KIND, 'const read = (a, b, c) => a + b + c;', 'const read = (a, b) => a + b;'],
    [NO_DEFAULT_EXPORT, JAVASCRIPT_KIND, 'export default 1;', EXPORT_CODE],
    [NO_THROW_LITERAL, JAVASCRIPT_KIND, THROW_LITERAL_CODE, THROW_ERROR_CODE],
    ['no-empty', JAVASCRIPT_KIND, 'try { read(); } catch {}', 'try { read(); } catch { report(); }'],
    [NO_USE_BEFORE_DEFINE, JAVASCRIPT_KIND, EARLY_USE_CODE, ORDERED_READ_CODE],
    ['no-else-return', JAVASCRIPT_KIND, 'const read = (a,b) => { if (a) { return 1; } else if (b) { return 2; } return 3; };', 'const read = (a,b) => { if (a) { return 1; } if (b) { return 2; } return 3; };'],
    ['no-lonely-if', JAVASCRIPT_KIND, 'if (a) { read(); } else { if (b) { write(); } }', 'if (a) { read(); } else if (b) { write(); }'],
    ['no-nested-ternary', JAVASCRIPT_KIND, 'const value = a ? b ? 1 : 2 : 3;', 'const value = a ? 1 : 2;'],
    ['max-depth', JAVASCRIPT_KIND, 'if (a) { if (b) { if (c) { read(); } } }', 'if (a) { if (b) { read(); } }'],
    [ENVIRONMENT_IN_ENTRY_FILES_RULE, JAVASCRIPT_KIND, 'const value = process.env.PORT;', VARIABLE_CODE],
    [NO_CYCLE, 'cjs', 'require("./back.mjs");', 'require("./leaf.mjs");'],
    [NO_SELF_IMPORT, JAVASCRIPT_KIND, 'import "./bad.js";', 'import "./leaf.mjs";'],
    ['agent-workflow/import-through-index', JAVASCRIPT_KIND, 'import "./mod/value.mjs";', 'import "./mod/index.mjs";'],
    [NAMES_CASE, JAVASCRIPT_KIND, INVALID_NAME_CODE, CONSTANT_CODE],
    [NAMES_CASE, TYPESCRIPT_KIND, INVALID_NAME_CODE, CONSTANT_CODE],
    [NAMES_CASE, TYPESCRIPT_KIND, 'const bad_function = () => 1;', 'const read = () => 1;'],
    [NAMES_CASE, TYPESCRIPT_KIND, 'const read = (bad_parameter: number) => bad_parameter;', 'const read = (goodParameter: number) => goodParameter;'],
    [NAMES_CASE, 'tsx', INVALID_NAME_CODE, "import React from 'react'; type Item = { created_at: string }; export const Widget = () => <div />;"],
    [NO_EXPLICIT_ANY, TYPESCRIPT_KIND, 'const value: any = 1;', 'const value: number = 1;'],
    ['@typescript-eslint/consistent-type-assertions', TYPESCRIPT_KIND, 'const value = 1 as number;', 'const value = [1] as const;'],
    ['@typescript-eslint/no-non-null-assertion', TYPESCRIPT_KIND, 'const value = read()!;', 'const value = read();'],
    ['@typescript-eslint/ban-ts-comment', TYPESCRIPT_KIND, '// @ts-expect-error: description\nconst value = 1;', VARIABLE_CODE],
    ['@typescript-eslint/naming-convention', TYPESCRIPT_KIND, 'type item = string;', 'const bad_name = 1; const bad_function = (bad_parameter: number) => bad_parameter;'],
    [NO_IMPORT_TYPE_SIDE_EFFECTS_RULE, TYPESCRIPT_KIND, 'import { type Item } from "./types.js";', 'import type { Item } from "./types.js";'],
    ['@typescript-eslint/consistent-type-definitions', TYPESCRIPT_KIND, 'interface Item { value: number }', 'type Item = { value: number };'],
    [TYPESCRIPT_NO_USE_BEFORE_DEFINE, TYPESCRIPT_KIND, EARLY_USE_CODE, ORDERED_READ_CODE],
    [NO_FLOATING_PROMISES_RULE, TYPESCRIPT_KIND, UNHANDLED_PROMISE_CODE, 'void Promise.resolve(1);'],
    [SWITCH_EXHAUSTIVENESS, TYPESCRIPT_KIND, 'const read = (value: "a" | "b") => { switch (value) { case "a": return 1; } };', 'const read = (value: "a" | "b") => { switch (value) { case "a": return 1; case "b": return 2; } };'],
    [ONLY_THROW_ERROR, TYPESCRIPT_KIND, THROW_LITERAL_CODE, THROW_ERROR_CODE],
  ];
  it('holds a case pair for exactly the ids the table sets', async () => {
    const { RULE_LAYERS: ruleLayers } = await import('./index.mjs');
    const tableRuleIdentifiers = ruleLayers.flatMap((layer) => Object.keys(layer.rules));
    assert.deepEqual([...new Set(cases.map(([ruleIdentifier]) => ruleIdentifier))].sort(), [...tableRuleIdentifiers].sort());
  });
  for (const [ruleIdentifier, extension, breaking, keeping] of cases) {
    const label = ruleIdentifier === NAMES_CASE ? `${ruleIdentifier} in .${extension}: ${breaking}` : ruleIdentifier;
    it(`reports and stays quiet for ${label}`, async () => {
      await checkFixtureProject(async (root) => {
        const breakingPath = `bad.${extension}`;
        const keepingPath = `good.${extension}`;
        writeFixtureText(root, { relativePath: breakingPath, text: breaking });
        writeFixtureText(root, { relativePath: keepingPath, text: keeping });
        writeFixtureText(root, { relativePath: 'back.mjs', text: 'import "./bad.cjs";' });
        writeFixtureText(root, { relativePath: 'leaf.mjs', text: EXPORT_CODE });
        if (ruleIdentifier === NO_IMPORT_TYPE_SIDE_EFFECTS_RULE) writeFixtureText(root, { relativePath: 'types.ts', text: 'export type Item = string;' });
        writeFixtureText(root, { relativePath: 'mod/index.mjs', text: 'export { value } from "./value.mjs";' });
        writeFixtureText(root, { relativePath: 'mod/value.mjs', text: EXPORT_CODE });
        if ([NO_FLOATING_PROMISES_RULE, SWITCH_EXHAUSTIVENESS, ONLY_THROW_ERROR].includes(ruleIdentifier)) {
          await writeTsconfig(root, makeTsconfig([breakingPath, keepingPath]));
        }
        const lintReports = await lintFiles(root, { configEntries: await loadConfig(root), paths: [breakingPath, keepingPath] });
        assert.equal(lintReports.length, TWO_FILE_COUNT);
        for (const lintReport of lintReports) checkRuleReport(lintReport, { ruleIdentifier, expected: lintReport.filePath === join(root, breakingPath) });
      });
    });
  }

  it('ignores inline disables and keeps untyped TS syntax without typed diagnostics', async () => {
    await checkFixtureProject(async (root) => {
      writeFixtureText(root, { relativePath: INCLUDED_TYPESCRIPT, text: EXPORT_CODE });
      writeFixtureText(root, { relativePath: OUTSIDE_TYPESCRIPT, text: '/* eslint-disable @typescript-eslint/no-explicit-any */\nconst value: any = 1; Promise.resolve(value);' });
      await writeTsconfig(root, makeTsconfig([INCLUDED_TYPESCRIPT]));
      const [lintReport] = await lintFiles(root, { configEntries: await loadConfig(root), paths: [OUTSIDE_TYPESCRIPT] });
      checkRuleReport(lintReport, { ruleIdentifier: NO_EXPLICIT_ANY, expected: true });
      checkRuleReport(lintReport, { ruleIdentifier: NO_FLOATING_PROMISES_RULE, expected: false });
    });
  });

  it('resolves TS path aliases for the import cycle rule', async () => {
    await checkFixtureProject(async (root) => {
      writeFixtureText(root, { relativePath: ALIAS_SOURCE, text: 'import "@fixture/b";' });
      writeFixtureText(root, { relativePath: ALIAS_TARGET, text: 'import "./a.js";' });
      const config = makeTsconfig([ALIAS_SOURCE, ALIAS_TARGET]);
      await writeTsconfig(root, { ...config, compilerOptions: { ...config.compilerOptions, paths: { '@fixture/*': ['./*'] } } });
      const lintReports = await lintFiles(root, { configEntries: await loadConfig(root) });
      assert.equal(lintReports.length, TWO_FILE_COUNT);
      for (const lintReport of lintReports) checkRuleReport(lintReport, { ruleIdentifier: NO_CYCLE, expected: true });
    });
  });
});

describe('spec:kit-lint/S10 the entry wires', () => {
  it('uses three command-line wires for root and packages, project config isolation and a refused settings file', async () => {
    const { KIT_LINT_SETTINGS: settingsPath } = await import('../shared/index.mjs');
    await checkFixtureProject(async (root) => {
      const target = await placeFamily(root);
      symlinkSync(nodeModulesDirectory, join(root, DEPENDENCIES_DIRECTORY), DIRECTORY_LINK_TYPE);
      writeFixtureText(root, { relativePath: JAVASCRIPT_ENTRY, text: LET_CODE });
      const projectConfig = 'eslint.config.mjs';
      const runCommand = () => {
        const eslintOutcome = spawnSync(process.execPath, [eslintCommand, '--config', relative(root, join(target, CONFIG_ENTRY)), '--format', JSON_FORMAT, WORKING_DIRECTORY], { cwd: root, encoding: TEXT_ENCODING });
        assert.ifError(eslintOutcome.error);
        assert.equal(eslintOutcome.signal, null);
        return eslintOutcome;
      };
      const baseline = runCommand();
      assert.equal(baseline.status, LINT_FAILURE_STATUS, baseline.stderr);
      const lintReports = JSON.parse(baseline.stdout);
      assert.deepEqual(lintReports.map(({ filePath }) => filePath), [join(root, JAVASCRIPT_ENTRY)]);
      checkRuleReport(lintReports[FIRST_REPORT_INDEX], { ruleIdentifier: NO_LET, expected: true });
      writeFixtureText(root, { relativePath: projectConfig, text: 'export default [{ ignores: ["**/*.js"] }, { plugins: { "agent-workflow": { rules: {} } } }];' });
      const isolated = runCommand();
      assert.equal(isolated.status, baseline.status, isolated.stderr);
      assert.deepEqual(JSON.parse(isolated.stdout).filter(({ filePath }) => filePath !== join(root, projectConfig)), lintReports);
      writeFixtureText(root, { relativePath: settingsPath, text: INVALID_JSON });
      const refused = runCommand();
      assert.notEqual(refused.status, SUCCESS_STATUS);
      assert.ok((refused.stderr + refused.stdout).includes(settingsPath));
    });
  });

  it('loads its own sibling config via ESLint and reports an untracked new file', async () => {
    await checkFixtureProject(async (root) => {
      writeFixtureText(root, { relativePath: NEW_FILE, text: LET_CODE });
      const previousDirectory = process.cwd();
      try {
        process.chdir(root);
        const linter = new ESLint({ cwd: root, overrideConfigFile: fileURLToPath(new URL('./config.mjs', import.meta.url)) });
        const [lintReport] = await linter.lintFiles([WORKING_DIRECTORY]);
        assert.equal(lintReport.filePath, join(root, NEW_FILE));
        checkRuleReport(lintReport, { ruleIdentifier: NO_LET, expected: true });
      } finally {
        process.chdir(previousDirectory);
      }
    });
  });
});

describe('spec:kit-lint/S13 the cycle edge and the check reach', () => {
  const cases = [
    { label: 'import type return edge', files: { [FIRST_CYCLE_FILE]: TYPE_EXPORT_AND_FORWARD_EDGE, [SECOND_CYCLE_FILE]: 'import type { Item } from "./first.js";' }, reported: false },
    { label: 'two type re-exports', files: { [FIRST_CYCLE_FILE]: 'export type { Second } from "./second.js"; export type First = string;', [SECOND_CYCLE_FILE]: 'export type { First } from "./first.js"; export type Second = string;' }, reported: false },
    { label: 'two require edges and an ES import', files: { [FIRST_CYCLE_FILE]: 'require("./second.js");', [SECOND_CYCLE_FILE]: 'require("./third.js");', 'third.ts': RETURN_EDGE }, reported: false },
    { label: 'all type specifiers return edge', files: { [FIRST_CYCLE_FILE]: TYPE_EXPORT_AND_FORWARD_EDGE, [SECOND_CYCLE_FILE]: 'import { type Item } from "./first.js";' }, reported: false },
    { label: 'import type equals require return edge', files: { [FIRST_CYCLE_FILE]: TYPE_EXPORT_AND_FORWARD_EDGE, [SECOND_CYCLE_FILE]: 'import type first = require("./first.js");' }, reported: false },
    { label: 'import in a type position return edge', files: { [FIRST_CYCLE_FILE]: TYPE_EXPORT_AND_FORWARD_EDGE, [SECOND_CYCLE_FILE]: 'export type Item = import("./first.js").Item;' }, reported: false },
    { label: 'JavaScript require of TypeScript', files: { 'first.cjs': 'require("./second.ts");', [SECOND_CYCLE_FILE]: 'import "./first.cjs";' }, reported: false },
    { label: 'two runtime imports', files: { [FIRST_CYCLE_FILE]: FORWARD_EDGE, [SECOND_CYCLE_FILE]: RETURN_EDGE }, reported: true },
    { label: 'type re-export closing a cycle', files: { [FIRST_CYCLE_FILE]: TYPE_EXPORT_AND_FORWARD_EDGE, [SECOND_CYCLE_FILE]: 'export type { Item } from "./first.js";' }, reported: true },
    { label: 'mixed type and runtime import', files: { [FIRST_CYCLE_FILE]: 'import "./second.js"; export type Item = string; export const ITEM = 1;', [SECOND_CYCLE_FILE]: 'import { type Item, ITEM } from "./first.js";' }, reported: true },
    { label: 'import equals require beside ES import', files: { [FIRST_CYCLE_FILE]: FORWARD_EDGE, [SECOND_CYCLE_FILE]: 'import first = require("./first.js");' }, reported: true },
    { label: 'expression import closing a cycle', files: { [FIRST_CYCLE_FILE]: FORWARD_EDGE, [SECOND_CYCLE_FILE]: 'void import("./first.js");' }, reported: true },
  ];
  for (const { label, files, reported } of cases) {
    it(`characterizes no-cycle: ${label}`, async () => {
      await checkFixtureProject(async (root) => {
        const paths = Object.keys(files);
        for (const [path, text] of Object.entries(files)) writeFixtureText(root, { relativePath: path, text });
        await writeTsconfig(root, makeTsconfig(paths));
        const lintReports = await lintFiles(root, { configEntries: await loadConfig(root), paths });
        assertLintedPaths(root, { lintReports, paths });
        lintReports.forEach(assertParsed);
        const cycleMessages = lintReports.flatMap(({ messages }) => messages.filter(({ ruleId }) => ruleId === NO_CYCLE));
        const hasCycleReport = cycleMessages.length > EMPTY_MESSAGE_COUNT;
        for (const message of cycleMessages) assert.equal(message.severity, ERROR_SEVERITY);
        assert.equal(hasCycleReport, reported, JSON.stringify(lintReports.map(({ messages }) => messages)));
      });
    });
  }
  const selfImportCases = [
    { label: 'reports a type-only self-import', text: 'import type { Item as ImportedItem } from "./self.js"; export type Item = string;', expected: true },
    { label: 'stays quiet on an import() in a type position of the file itself', text: 'export type Item = string; export type Other = import("./self.js").Item;', expected: false },
  ];
  for (const { label, text, expected } of selfImportCases) {
    it(label, async () => {
      await checkFixtureProject(async (root) => {
        const path = 'self.ts';
        writeFixtureText(root, { relativePath: path, text });
        await writeTsconfig(root, makeTsconfig([path]));
        const [lintReport] = await lintFiles(root, { configEntries: await loadConfig(root), paths: [path] });
        checkRuleReport(lintReport, { ruleIdentifier: NO_SELF_IMPORT, expected });
      });
    });
  }
});
