import assert from 'node:assert/strict';
import { lstatSync, rmSync, symlinkSync } from 'node:fs';
import { basename, join } from 'node:path';

import { after, describe, it } from 'node:test';
import { NODE_MODULES, PACKAGE_JSON, KIT_LINT_SETTINGS, KIT_LINT_SUPPRESSIONS } from '../../references/scripts/shared/index.mjs';
import {
  INSTALL_COMMANDS, OUTSIDE_VERSION, composeExpectedCommandLine, declareNotInstalled, createProjectCopies,
  composeNpmInstallLine, snapshotTree, createModuleTest, write, writeOutsidePin, CURRENT, DEFAULT_SOURCE, FLAT_CONFIG,
  FLAT_CONFIG_BODY, REFRESH_FLAG, TYPESCRIPT_SOURCE, assertTreeUnchanged, MANIFEST_READ_COUNT_NOTICE, VARIANTS,
  selectFirstPin, selectImportPin, selectPinNamed, TYPESCRIPT_ESLINT_PACKAGE, TYPESCRIPT_PACKAGE, FIXTURE_NAME,
  VARIANT, SKIP, NO_MANIFEST, NO_FILES, RUN_FILES_STOP, createFailingRead, recordReads, prepareInstalledProject,
  createTrackedRun, writeManifest, LINE_SEPARATOR, SUCCESS_EXIT, STOP_EXIT, STRING_TYPE, COMMAND_SEPARATOR,
  ACCESS_ERROR, accessErrorPattern, DEPLOYED_FILE, ESLINT_PACKAGE, ESLINTRC_JSON, FIRST_INDEX, LAST_INDEX, STATE_PATH,
  LOCKFILE_PATTERN, OWN_INSTALL_PATTERN, OWN_LINT_PATTERN, PENULTIMATE_INDEX, STAYS_PATTERN, TESTS_PATTERN, TYPE_CHECK_PATTERN, lostVariantPattern
} from './project-harness.test.mjs';
import { recordSpawn } from './spawn-harness.test.mjs';
import { createGitEnvironment, readNoWorkTree } from './git-harness.test.mjs';

const JUDGEMENT_SEAM_REQUIRED = 'previewMigrate calls its judgeProject seam';
const testMigration = createModuleTest(() => import('./migrate.mjs'));
const javascriptFiles = createTrackedRun();
const typescriptFiles = createTrackedRun(TYPESCRIPT_SOURCE);
const eslintPin = selectFirstPin();
const importPluginPin = selectImportPin();
const typescriptEslintPin = selectPinNamed(TYPESCRIPT_ESLINT_PACKAGE);
const typescriptPin = selectPinNamed(TYPESCRIPT_PACKAGE);
const MIGRATOR = '@eslint/migrate-config';
const FORBIDDEN_RUNNERS = /\beslint\b|\b(?:npm|pnpm|yarn)\b/;
const OFFER_ITEM = /(?<![\w./-])kit-lint(?![\w.-])/;
const ESLINTRC_KEY = 'eslintConfig';
const ESLINT_RECOMMENDED = 'eslint:recommended';
const EMPTY_ESLINTRC_BODY = '{}\n';
const LEGACY_LINK_TARGET = 'legacy.json';
const DEPENDENCIES_PATTERN = /dependencies/;
const REFRESH_PATTERN = /refresh/i;
const ADOPT_PATTERN = /adopt/i;
const LEFT_OVER_PATTERN = /left ?over/i;
const ESLINTRC_FILES = ['.eslintrc', '.eslintrc.js', '.eslintrc.cjs', '.eslintrc.mjs', ESLINTRC_JSON, '.eslintrc.yaml', '.eslintrc.yml'];
const ESLINTRC_STOP = ['ESLint 10', /cannot read/i, /flat/i, /first/i, /user.s word/i, MIGRATOR, /logic/i, /lost/i, /evaluated/i];

const copyProject = createProjectCopies({ after }, (root) => prepareInstalledProject(root, { files: [DEFAULT_SOURCE, TYPESCRIPT_SOURCE] }));
const declare = (root, sections) => writeManifest(root, { name: FIXTURE_NAME, ...sections });
const composeDeclarations = (pins) => Object.fromEntries(pins.map(({ name }) => [name, OUTSIDE_VERSION]));
const hasInstallLine = (lines) => lines.some((line) => Object.values(INSTALL_COMMANDS).some((command) => line.includes(command)));
const assertNames = (text, expectations) => {
  for (const expectation of expectations) {
    if (typeof expectation === STRING_TYPE) assert.ok(text.includes(expectation), expectation);
    else assert.match(text, expectation);
  }
};
const runPreview = (previewMigrate, { root, judgement, seams = {}, files = javascriptFiles }) => {
  const before = snapshotTree(root);
  const { calls, spawnSync } = recordSpawn();
  const judged = [];
  const judgeProject = judgement === undefined ? seams.judgeProject : (input) => {
    judged.push(input.root);
    return judgement;
  };
  const answer = previewMigrate({ root, seams: { spawnSync, env: createGitEnvironment(root), readProjectRunFiles: () => files,
    readWorkTree: readNoWorkTree, ...seams, judgeProject } });
  assertTreeUnchanged(root, before);
  assert.deepEqual(calls.filter(({ file, commandArguments }) => FORBIDDEN_RUNNERS.test([file, ...(commandArguments ?? [])].join(COMMAND_SEPARATOR))), []);
  if (judgement !== undefined) assert.deepEqual(judged, [root], JUDGEMENT_SEAM_REQUIRED);
  return { ...answer, text: answer.lines.join(LINE_SEPARATOR) };
};
const preview = async ({ previewMigrate }, { root, files = javascriptFiles, recorded = false, seams }) => {
  const { surveyProject } = await import('./project/index.mjs');
  const survey = surveyProject({ root, seams: { readProjectRunFiles: () => files } });
  const judgement = { state: VARIANT, variant: VARIANTS.versions, survey, recorded };
  return runPreview(previewMigrate, { root, judgement, seams, files });
};
const INVALID_JSON_CAUSE = 'invalid JSON';
const refusalTexts = Object.freeze({
  settings: `${basename(KIT_LINT_SETTINGS)}: ${INVALID_JSON_CAUSE}`,
  deployment: `${basename(DEPLOYED_FILE)}: enforcement scripts absent; your own step`,
  record: `${basename(STATE_PATH)}: invalid record`,
  manifest: `${PACKAGE_JSON}: invalid manifest`,
  version: `${NODE_MODULES}/${ESLINT_PACKAGE}/${PACKAGE_JSON}: ${INVALID_JSON_CAUSE}`,
  layout: 'bun lockfile',
  emptyRun: 'the settings ignores take every tracked file out',
});
const stops = [
  [NO_MANIFEST, { state: NO_MANIFEST }, [NO_MANIFEST]],
  [NO_FILES, { state: NO_FILES }, [NO_FILES]],
  ...[
    ['a settings read that stops', refusalTexts.settings],
    ['a run-files read that stops', RUN_FILES_STOP],
    ['the kit lint files not placed', refusalTexts.deployment],
    ['a record read that stops', refusalTexts.record],
    ['a manifest read that stops', refusalTexts.manifest],
    ['a version read that stops', refusalTexts.version],
    ['a layout read that stops', refusalTexts.layout],
    ['an empty run over tracked files', refusalTexts.emptyRun],
    ['a suppressions-entry read that stops', `${KIT_LINT_SUPPRESSIONS}: ${ACCESS_ERROR}`],
  ].map(([label, stop]) => [label, { state: SKIP, stop }, [stop]]),
];
const items = [
  [VARIANTS.lost, { state: VARIANT, variant: VARIANTS.lost }, [lostVariantPattern, /restore|adopt anew/i]],
  ['kit-lint with no record and nothing outside', { state: VARIANT, variant: VARIANTS.offer }, [OFFER_ITEM], []],
  ['kit-lint.stale over a changed record', { state: VARIANT, variant: VARIANTS.stale }, [/kit-lint\.stale/], [REFRESH_FLAG]],
  ['current over a current record', { state: CURRENT }, [/current/i]],
];
const ownMoves = [
  ['declared under dependencies', (pin) => ({ dependencies: { [pin.name]: OUTSIDE_VERSION } })],
  ['declared under both sections', (pin) => ({ dependencies: { [pin.name]: OUTSIDE_VERSION }, devDependencies: { [pin.name]: OUTSIDE_VERSION } })],
];

const moves = [
  {
    label: 'a JS project, an unneeded TS pin outside', files: javascriptFiles, record: false,
    outside: [eslintPin, importPluginPin, typescriptPin], missing: [], declared: [eslintPin], moving: [eslintPin, importPluginPin],
  },
  {
    label: 'a TS project, a needed pin missing', files: typescriptFiles, record: false,
    outside: [eslintPin, typescriptEslintPin, typescriptPin], missing: [importPluginPin], declared: [eslintPin, typescriptPin], moving: [eslintPin, typescriptEslintPin, typescriptPin],
  },
  {
    label: 'a recorded JS project', files: javascriptFiles, record: true,
    outside: [eslintPin, importPluginPin], missing: [], declared: [importPluginPin], moving: [eslintPin, importPluginPin],
  },
];

const TRACKED_CHANGES = [/registry|network/i, PACKAGE_JSON, LOCKFILE_PATTERN, NODE_MODULES, /cache/i, STAYS_PATTERN];
const OWN_RISK = [OWN_LINT_PATTERN, TYPE_CHECK_PATTERN, TESTS_PATTERN, /red/i, '/agent-workflow-kit gates', /peer/i, /relay/i];

describe('spec:kit-lint-adopt/S20 migration transitions', () => {
  for (const [label, judgement, expectations] of stops) {
    it(`stops at exit 1 naming ${label}, no line printed`, testMigration(({ previewMigrate }, context) => {
      const root = copyProject(context);
      const answer = runPreview(previewMigrate, { root, judgement });
      assert.equal(answer.code, STOP_EXIT, answer.text);
      assertNames(answer.text, expectations);
      assert.equal(hasInstallLine(answer.lines), false, answer.text);
    }));
  }

  it('stops at exit 1 naming the root and the cause when a read past the judgement throws, no line printed', testMigration(async (migrate, context) => {
    const root = copyProject(context);
    writeOutsidePin(root, importPluginPin);
    const refused = join(root, ESLINTRC_FILES[FIRST_INDEX]);
    const lstat = createFailingRead({ file: refused, read: lstatSync });
    const answer = await preview(migrate, { root, seams: { lstat } });
    assert.equal(answer.code, STOP_EXIT, answer.text);
    assertNames(answer.text, [root, accessErrorPattern]);
    assert.equal(hasInstallLine(answer.lines), false, answer.text);
  }));

  for (const [label, judgement, expectations, flags] of items) {
    it(`answers nothing to move at exit 0 for ${label}, no line printed`, testMigration(({ previewMigrate }, context) => {
      const root = copyProject(context);
      const hasApply = flags !== undefined;
      const apply = hasApply ? composeExpectedCommandLine(flags, root) : undefined;
      const answer = runPreview(previewMigrate, { root, judgement: { ...judgement, apply } });
      assert.equal(answer.code, SUCCESS_EXIT, answer.text);
      assertNames(answer.text, [...expectations, ...(hasApply ? [apply] : [])]);
      assert.equal(hasInstallLine(answer.lines), false, answer.text);
    }));
  }

  it('counts package.json reads through the real judgement and migration preview', testMigration(({ previewMigrate }, context) => {
    const root = copyProject(context);
    writeOutsidePin(root, eslintPin);
    declare(root, { [ESLINTRC_KEY]: [] });
    const { reads, readFile } = recordReads({ include: (path) => path === join(root, PACKAGE_JSON) });
    const answer = runPreview(previewMigrate, { root, seams: { readFile } });
    assert.equal(answer.code, SUCCESS_EXIT, answer.text);
    assert.equal(answer.lines.at(LAST_INDEX), composeNpmInstallLine([eslintPin]));
    assert.deepEqual(reads, [join(root, PACKAGE_JSON), join(root, PACKAGE_JSON)], MANIFEST_READ_COUNT_NOTICE);
  }));

  for (const [label, sections] of ownMoves) {
    it(`stops at exit 1 naming a needed outside pin ${label}, no line printed`, testMigration(async (migrate, context) => {
      const root = copyProject(context);
      writeOutsidePin(root, importPluginPin);
      declare(root, sections(importPluginPin));
      const answer = await preview(migrate, { root });
      assert.equal(answer.code, STOP_EXIT, answer.text);
      assertNames(answer.text, [importPluginPin.name, DEPENDENCIES_PATTERN]);
      assert.equal(hasInstallLine(answer.lines), false, answer.text);
    }));
  }

  it("stops at exit 1 naming the project's own install for a needed pin missing but declared beside an outside one", testMigration(async (migrate, context) => {
    const root = copyProject(context);
    const patterns = declareNotInstalled(root);
    writeOutsidePin(root, importPluginPin);
    const answer = await preview(migrate, { root });
    assert.equal(answer.code, STOP_EXIT, answer.text);
    assertNames(answer.text, [...patterns, OWN_INSTALL_PATTERN]);
    assert.equal(hasInstallLine(answer.lines), false, answer.text);
  }));

  for (const { label, files, record, outside, missing, declared, moving } of moves) {
    it(`previews the move for ${label}, the one install line last`, testMigration(async (migrate, context) => {
      const root = copyProject(context);
      declare(root, { devDependencies: composeDeclarations(declared) });
      for (const pin of outside) writeOutsidePin(root, pin);
      for (const { name } of missing) rmSync(join(root, NODE_MODULES, name), { recursive: true });
      const answer = await preview(migrate, { root, files, recorded: record });
      assert.equal(answer.code, SUCCESS_EXIT, answer.text);
      const line = composeNpmInstallLine(moving);
      assert.equal(answer.lines.at(LAST_INDEX), line);
      assert.ok(answer.lines.at(PENULTIMATE_INDEX).includes(root), answer.lines.at(PENULTIMATE_INDEX));
      const body = answer.lines.slice(FIRST_INDEX, LAST_INDEX).join(LINE_SEPARATOR);
      for (const pin of moving) assertNames(body, [pin.name, OUTSIDE_VERSION, pin.version]);
      assertNames(body, [...TRACKED_CHANGES, ...OWN_RISK, ...(record ? [REFRESH_PATTERN] : [ADOPT_PATTERN, composeExpectedCommandLine([], root)])]);
    }));
  }
});

const eslintrcCases = [
  ...ESLINTRC_FILES.map((file) => [file, (root) => write(root, { path: file, body: EMPTY_ESLINTRC_BODY })]),
  [ESLINTRC_KEY, (root) => declare(root, { [ESLINTRC_KEY]: { rules: {} } })],
];
const placeLegacyLink = (root) => {
  const target = write(root, { path: LEGACY_LINK_TARGET, body: {} });
  symlinkSync(target, join(root, ESLINTRC_FILES[FIRST_INDEX]));
};
const nonLegacyCases = [
  [`an ${ESLINTRC_KEY} array`, (root) => declare(root, { [ESLINTRC_KEY]: [] })],
  [`an ${ESLINTRC_KEY} string`, (root) => declare(root, { [ESLINTRC_KEY]: ESLINT_RECOMMENDED })],
  ['a linked eslintrc', placeLegacyLink],
];

describe('spec:kit-lint-adopt/S21 legacy configuration', () => {
  for (const [name, setUp] of eslintrcCases) {
    it(`stops at exit 1 on ${name} with no flat config, no line printed`, testMigration(async (migrate, context) => {
      const root = copyProject(context);
      writeOutsidePin(root, eslintPin);
      setUp(root);
      const answer = await preview(migrate, { root });
      assert.equal(answer.code, STOP_EXIT, answer.text);
      assertNames(answer.text, [name, ...ESLINTRC_STOP]);
      assert.equal(hasInstallLine(answer.lines), false, answer.text);
    }));
  }

  for (const [label, setUp] of nonLegacyCases) {
    it(`reads ${label} as no eslintrc and prints the line`, testMigration(async (migrate, context) => {
      const root = copyProject(context);
      writeOutsidePin(root, eslintPin);
      setUp(root);
      const answer = await preview(migrate, { root });
      assert.equal(answer.code, SUCCESS_EXIT, answer.text);
      assert.equal(answer.lines.at(LAST_INDEX), composeNpmInstallLine([eslintPin]));
    }));
  }

  it('names an eslintrc beside a flat config as left over and prints the line', testMigration(async (migrate, context) => {
    const root = copyProject(context);
    writeOutsidePin(root, eslintPin);
    write(root, { path: ESLINTRC_JSON, body: EMPTY_ESLINTRC_BODY });
    write(root, { path: FLAT_CONFIG, body: FLAT_CONFIG_BODY });
    const answer = await preview(migrate, { root });
    assert.equal(answer.code, SUCCESS_EXIT, answer.text);
    assertNames(answer.text, [ESLINTRC_JSON, LEFT_OVER_PATTERN]);
    assert.equal(answer.lines.at(LAST_INDEX), composeNpmInstallLine([eslintPin]));
  }));
});
