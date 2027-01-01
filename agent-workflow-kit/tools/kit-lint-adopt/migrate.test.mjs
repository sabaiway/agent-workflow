import assert from 'node:assert/strict';
import { lstatSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';

import { after, describe, it } from 'node:test';
import { NODE_MODULES, PACKAGE_JSON } from '../../references/scripts/shared/index.mjs';
import {
  INSTALL_COMMANDS, MOVABLE_VERSION, UNSUPPORTED_VERSION, composeExpectedCommandLine, declareNotInstalled, createProjectCopies,
  composeNpmInstallLine, snapshotTree, createModuleTest, write, writeMovablePin, CURRENT, DEFAULT_SOURCE, FLAT_CONFIG,
  FLAT_CONFIG_BODY, REFRESH_FLAG, TYPESCRIPT_SOURCE, assertTreeUnchanged, MANIFEST_READ_COUNT_NOTICE, VARIANTS,
  selectFirstPin, selectImportPin, selectPinNamed, TYPESCRIPT_ESLINT_PACKAGE, TYPESCRIPT_PACKAGE, FIXTURE_NAME,
  VARIANT, SKIP, NO_MANIFEST, NO_FILES, createFailingRead, recordReads, prepareInstalledProject, placeNpmLockfile,
  createTrackedRun, writeManifest, LINE_SEPARATOR, SUCCESS_EXIT, STOP_EXIT, STRING_TYPE,
  accessErrorPattern, ESLINTRC_JSON, FIRST_INDEX,
  INSTALL_CHANGE_PATTERNS, LOCKFILE_PATTERN, OWN_INSTALL_PATTERN, OWN_LINT_PATTERN, TESTS_PATTERN, TYPE_CHECK_PATTERN, lostVariantPattern, typescriptRunFiles, NO_MOVE_PATTERN,
} from './project-harness.test.mjs';
import {
  createEslintSpawn, createNpmAnswers, NPM_CHECK_COMMANDS, NPM_DRY_RUN_COMMAND, readShellCommand, WITHHELD_CHECK_PATTERN,
} from './spawn-harness.test.mjs';
import { createGitEnvironment, readNoWorkTree } from './git-harness.test.mjs';
import { LOST_RECORD_STEP, OWN_STEP_PATTERN } from '../../../scripts/testing/agent-steps.mjs';

const JUDGEMENT_SEAM_REQUIRED = 'previewMigrate calls its judgeProject seam';
const testMigration = createModuleTest(() => import('./migrate.mjs'));
const javascriptFiles = createTrackedRun();
const eslintPin = selectFirstPin();
const importPluginPin = selectImportPin();
const typescriptEslintPin = selectPinNamed(TYPESCRIPT_ESLINT_PACKAGE);
const typescriptPin = selectPinNamed(TYPESCRIPT_PACKAGE);
const MIGRATOR = '@eslint/migrate-config';
const OFFER_ITEM = /(?<![\w./-])kit-lint(?![\w.-])/;
const ESLINTRC_KEY = 'eslintConfig';
const ESLINT_RECOMMENDED = 'eslint:recommended';
const EMPTY_ESLINTRC_BODY = '{}\n';
const LEGACY_LINK_TARGET = 'legacy.json';
const DEPENDENCIES_PATTERN = /dependencies/;
const RUN_TIME_DECISION_PATTERN = /(?:\bwhether\b[^.,;:]*\bneeds?|\bneed)\b[^.,;:]*\brun[ -]time (?:is|stays|remains) (?:your|the user's) decision\b|\b(?:your|the user's) decision\b[^.,;:]*\bwhether\b[^.,;:]*\bneeds?\b[^.,;:]*\brun[ -]time\b/i;
const LEFT_OVER_PATTERN = /left ?over/i;
const ESLINTRC_FILES = ['.eslintrc', '.eslintrc.js', '.eslintrc.cjs', '.eslintrc.mjs', ESLINTRC_JSON, '.eslintrc.yaml', '.eslintrc.yml'];
const legacyStopExpectations = [eslintPin.version, /cannot read/i, /flat/i, /first/i, /user.s word/i, MIGRATOR, /logic/i, /lost/i, /evaluated/i];
const unsupportedStop = `${typescriptPin.name} ${UNSUPPORTED_VERSION}: no move is offered`;
const ADJACENT_LINE_OFFSET = 1;

const copyProject = createProjectCopies({ after }, (root) => prepareInstalledProject(root, { files: [DEFAULT_SOURCE, TYPESCRIPT_SOURCE] }));
const declare = (root, sections) => writeManifest(root, { name: FIXTURE_NAME, ...sections });
const composeDeclarations = (pins) => Object.fromEntries(pins.map(({ name }) => [name, MOVABLE_VERSION]));
const isInstallLine = (line) => Object.values(INSTALL_COMMANDS).some((command) => line.includes(command));
const hasInstallLine = (lines) => lines.some(isInstallLine);
const findInstallPosition = (lines, pins) => lines.indexOf(composeNpmInstallLine(pins));
const selectTextAfter = (lines, position) => lines.slice(position + ADJACENT_LINE_OFFSET).join(LINE_SEPARATOR);
const assertInstallLine = (answer, pins) => assert.ok(findInstallPosition(answer.lines, pins) >= FIRST_INDEX, answer.text);
const assertNames = (text, expectations) => {
  for (const expectation of expectations) {
    if (typeof expectation === STRING_TYPE) assert.ok(text.includes(expectation), expectation);
    else assert.match(text, expectation);
  }
};
const runPreview = (previewMigrate, { root, judgement, seams = {}, files = javascriptFiles, check = false }) => {
  const before = snapshotTree(root);
  const { calls, spawnSync } = createEslintSpawn(check ? createNpmAnswers() : {});
  const judged = [];
  const judgeProject = judgement === undefined ? undefined : (input) => {
    judged.push(input.root);
    return judgement;
  };
  const answer = previewMigrate({ root, seams: { spawnSync, env: createGitEnvironment(root), readProjectRunFiles: () => files,
    readWorkTree: readNoWorkTree, ...seams, judgeProject } });
  assertTreeUnchanged(root, before);
  assert.deepEqual(calls.map(readShellCommand), check ? NPM_CHECK_COMMANDS : []);
  if (judgement !== undefined) assert.deepEqual(judged, [root], JUDGEMENT_SEAM_REQUIRED);
  return { ...answer, text: answer.lines.join(LINE_SEPARATOR) };
};
const preview = async ({ previewMigrate }, { root, files = javascriptFiles, recorded = false, seams, check }) => {
  const { surveyProject } = await import('./project/index.mjs');
  const survey = surveyProject({ root, seams: { readProjectRunFiles: () => files } });
  const judgement = { state: VARIANT, variant: VARIANTS.versions, survey, recorded };
  return runPreview(previewMigrate, { root, judgement, seams, files, check });
};
const stops = [
  [NO_MANIFEST, { state: NO_MANIFEST }, [NO_MANIFEST]],
  [NO_FILES, { state: NO_FILES }, [NO_FILES]],
  ['a needed unsupported pin', { state: SKIP, stop: unsupportedStop }, [unsupportedStop]],
];
const items = [
  [VARIANTS.lost, { state: VARIANT, variant: VARIANTS.lost }, [lostVariantPattern, LOST_RECORD_STEP, NO_MOVE_PATTERN]],
  ['kit-lint with no record and nothing movable', { state: VARIANT, variant: VARIANTS.offer }, [OFFER_ITEM], []],
  ['kit-lint.stale over a changed record', { state: VARIANT, variant: VARIANTS.stale }, [/kit-lint\.stale/], [REFRESH_FLAG]],
  ['current over a current record', { state: CURRENT }, [/current/i]],
];
const ownMoves = [
  ['declared under dependencies', (pin) => ({ dependencies: { [pin.name]: MOVABLE_VERSION } })],
  ['declared under both sections', (pin) => ({ dependencies: { [pin.name]: MOVABLE_VERSION }, devDependencies: { [pin.name]: MOVABLE_VERSION } })],
];

const moves = [
  {
    label: 'a JS project with an unneeded movable plugin', files: javascriptFiles, record: false,
    movable: [eslintPin, importPluginPin, typescriptEslintPin], missing: [], declared: [eslintPin], moving: [eslintPin, importPluginPin],
  },
  {
    label: 'a TS project, a needed pin missing', files: typescriptRunFiles, record: false,
    movable: [eslintPin, typescriptEslintPin], missing: [importPluginPin], declared: [eslintPin], moving: [eslintPin, typescriptEslintPin],
  },
  {
    label: 'a recorded JS project', files: javascriptFiles, record: true,
    movable: [eslintPin, importPluginPin], missing: [], declared: [importPluginPin], moving: [eslintPin, importPluginPin],
  },
];

const INSTALL_EFFECTS = [/\b(?:registry|network)\b/i, PACKAGE_JSON, LOCKFILE_PATTERN, NODE_MODULES, /cache/i];
const MOVED_PACKAGES_PATTERN = /lint packages/i;
const GOES_RED_PATTERN = /\bred\b/i;
const OWN_RISK = ['/agent-workflow-kit gates', /\bdeclared gate\b[^.]*\bif it runs\b/i, /peer/i, /relay/i];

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
    writeMovablePin(root, eslintPin);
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
      assert.doesNotMatch(answer.text, OWN_STEP_PATTERN);
      assert.equal(hasInstallLine(answer.lines), false, answer.text);
    }));
  }

  it('counts package.json reads through the real judgement and migration preview', testMigration(({ previewMigrate }, context) => {
    const root = copyProject(context);
    writeMovablePin(root, eslintPin);
    declare(root, { [ESLINTRC_KEY]: [] });
    const { reads, readFile } = recordReads({ include: (path) => path === join(root, PACKAGE_JSON) });
    const answer = runPreview(previewMigrate, { root, seams: { readFile } });
    assert.equal(answer.code, SUCCESS_EXIT, answer.text);
    assertInstallLine(answer, [eslintPin]);
    assert.deepEqual(reads, [join(root, PACKAGE_JSON), join(root, PACKAGE_JSON)], MANIFEST_READ_COUNT_NOTICE);
  }));

  for (const [label, sections] of ownMoves) {
    it(`stops at exit 1 naming a needed movable pin ${label} and its need at run time as the user's decision, no line printed`, testMigration(async (migrate, context) => {
      const root = copyProject(context);
      writeMovablePin(root, importPluginPin);
      declare(root, sections(importPluginPin));
      const answer = await preview(migrate, { root });
      assert.equal(answer.code, STOP_EXIT, answer.text);
      assertNames(answer.text, [importPluginPin.name, DEPENDENCIES_PATTERN, RUN_TIME_DECISION_PATTERN]);
      assert.doesNotMatch(answer.text, OWN_STEP_PATTERN);
      assert.equal(hasInstallLine(answer.lines), false, answer.text);
    }));
  }

  it("stops at exit 1 naming the project's own install for a needed pin missing but declared beside a movable one", testMigration(async (migrate, context) => {
    const root = copyProject(context);
    const patterns = declareNotInstalled(root);
    writeMovablePin(root, importPluginPin);
    placeNpmLockfile(root);
    const answer = await preview(migrate, { root });
    assert.equal(answer.code, STOP_EXIT, answer.text);
    assertNames(answer.text, [...patterns, OWN_INSTALL_PATTERN]);
    assert.equal(hasInstallLine(answer.lines), false, answer.text);
  }));

  for (const { label, files, record, movable, missing, declared, moving } of moves) {
    it(`previews the move for ${label}, with the root, install line and withheld check in order`, testMigration(async (migrate, context) => {
      const root = copyProject(context);
      declare(root, { devDependencies: composeDeclarations(declared) });
      for (const pin of movable) writeMovablePin(root, pin);
      for (const { name } of missing) rmSync(join(root, NODE_MODULES, name), { recursive: true });
      const answer = await preview(migrate, { root, files, recorded: record });
      assert.equal(answer.code, SUCCESS_EXIT, answer.text);
      const installPosition = findInstallPosition(answer.lines, moving);
      assert.ok(installPosition > FIRST_INDEX, answer.text);
      assert.deepEqual(answer.lines.filter(isInstallLine), [composeNpmInstallLine(moving)]);
      assert.ok(answer.lines[installPosition - ADJACENT_LINE_OFFSET].includes(root), answer.text);
      assert.match(selectTextAfter(answer.lines, installPosition), WITHHELD_CHECK_PATTERN);
      const bodyLines = answer.lines.slice(FIRST_INDEX, installPosition);
      const body = bodyLines.join(LINE_SEPARATOR);
      for (const pin of moving) assertNames(body, [pin.name, MOVABLE_VERSION, pin.version]);
      const flags = record ? [REFRESH_FLAG] : [];
      assertNames(body, [...INSTALL_EFFECTS, ...OWN_RISK, composeExpectedCommandLine(flags, root)]);
      const risk = answer.lines.find((line) => OWN_LINT_PATTERN.test(line));
      assertNames(risk ?? '', [MOVED_PACKAGES_PATTERN, TESTS_PATTERN, GOES_RED_PATTERN]);
      assert.doesNotMatch(answer.text, TYPE_CHECK_PATTERN);
      assert.ok(bodyLines.some((line) => INSTALL_CHANGE_PATTERNS.every((pattern) => pattern.test(line))), answer.text);
    }));
  }

  it('runs the two npm commands in order and prints the check after the install line', testMigration(async (migrate, context) => {
    const root = copyProject(context);
    writeMovablePin(root, importPluginPin);
    placeNpmLockfile(root);
    const answer = await preview(migrate, { root, check: true });
    assert.equal(answer.code, SUCCESS_EXIT, answer.text);
    const installPosition = findInstallPosition(answer.lines, [importPluginPin]);
    assert.ok(installPosition >= FIRST_INDEX, answer.text);
    assert.ok(selectTextAfter(answer.lines, installPosition).includes(NPM_DRY_RUN_COMMAND), answer.text);
  }));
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
const legacyPath = ESLINTRC_FILES[FIRST_INDEX];
const refuseLegacyFile = (root) => ({ lstat: createFailingRead({ file: write(root, { path: legacyPath, body: EMPTY_ESLINTRC_BODY }), read: lstatSync }) });
const declareLegacyKey = (root) => {
  declare(root, { [ESLINTRC_KEY]: { rules: {} } });
  return {};
};
const pluginOnlyCases = [[`an unreadable ${legacyPath}`, legacyPath, refuseLegacyFile], [`the ${ESLINTRC_KEY} key`, ESLINTRC_KEY, declareLegacyKey]];

describe('spec:kit-lint-adopt/S21 legacy configuration', () => {
  for (const [name, setUp] of eslintrcCases) {
    it(`stops at exit 1 on ${name} with no flat config, no line printed`, testMigration(async (migrate, context) => {
      const root = copyProject(context);
      writeMovablePin(root, eslintPin);
      setUp(root);
      placeNpmLockfile(root);
      const answer = await preview(migrate, { root });
      assert.equal(answer.code, STOP_EXIT, answer.text);
      assertNames(answer.text, [name, ...legacyStopExpectations]);
      assert.equal(hasInstallLine(answer.lines), false, answer.text);
    }));
  }

  for (const [label, setUp] of nonLegacyCases) {
    it(`reads ${label} as no eslintrc and prints the line`, testMigration(async (migrate, context) => {
      const root = copyProject(context);
      writeMovablePin(root, eslintPin);
      setUp(root);
      const answer = await preview(migrate, { root });
      assert.equal(answer.code, SUCCESS_EXIT, answer.text);
      assertInstallLine(answer, [eslintPin]);
    }));
  }

  it('names an eslintrc beside a flat config as left over and prints the line', testMigration(async (migrate, context) => {
    const root = copyProject(context);
    writeMovablePin(root, eslintPin);
    write(root, { path: ESLINTRC_JSON, body: EMPTY_ESLINTRC_BODY });
    write(root, { path: FLAT_CONFIG, body: FLAT_CONFIG_BODY });
    const answer = await preview(migrate, { root });
    assert.equal(answer.code, SUCCESS_EXIT, answer.text);
    assertNames(answer.text, [ESLINTRC_JSON, LEFT_OVER_PATTERN]);
    assertInstallLine(answer, [eslintPin]);
  }));

  for (const [label, name, prepareSeams] of pluginOnlyCases) {
    it(`prints the install line of a plugin moving alone beside ${label}, not naming it`, testMigration(async (migrate, context) => {
      const root = copyProject(context);
      writeMovablePin(root, importPluginPin);
      const answer = await preview(migrate, { root, seams: prepareSeams(root) });
      assert.equal(answer.code, SUCCESS_EXIT, answer.text);
      assertInstallLine(answer, [importPluginPin]);
      assert.ok(!answer.text.includes(name), answer.text);
    }));
  }
});
