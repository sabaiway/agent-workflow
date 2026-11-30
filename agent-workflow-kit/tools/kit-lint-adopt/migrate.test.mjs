import assert from 'node:assert/strict';
import { lstatSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { KIT_FOLDER, NODE_MODULES, PACKAGE_JSON } from '../../references/scripts/shared/index.mjs';
import * as lint from '../../references/scripts/kit-lint/index.mjs';
import {
  INSTALL_COMMANDS, OUTSIDE_VERSION, OTHER_FINGERPRINT, SUPPRESSIONS_PATH, allScopePins, brokenInstalledManifest, brokenRecord, brokenSettings,
  bunLockfile, commandLine, declaredNotInstalled, deploy, installFixtures, named, newRoot, npmInstallLine, recordSpawn, runFiles, snapshotTree,
  withModule, write, writeInstalled, writeRecord,
} from './project-harness.test.mjs';

const cell = withModule('migrate.mjs');
const SOURCE = 'src/one.js';
const TS_SOURCE = 'src/one.ts';
const javascriptFiles = runFiles([SOURCE], { tracked: [SOURCE] });
const typescriptFiles = runFiles([TS_SOURCE], { tracked: [TS_SOURCE] });
const [eslintPin, importPluginPin] = allScopePins();
const pinNamed = (name) => lint.readPins().find((pin) => pin.name === name);
const typescriptEslintPin = pinNamed('typescript-eslint');
const typescriptPin = pinNamed('typescript');
const FLAT_CONFIG = 'eslint.config.mjs';
const MIGRATOR = '@eslint/migrate-config';
const RUN_FILES_REFUSED = 'run files refused';
const forbiddenRunners = /\beslint\b|\b(?:npm|pnpm|yarn)\b/;
const offerItem = /(?<![\w./-])kit-lint(?![\w.-])/;
const eslintrcFiles = ['.eslintrc', '.eslintrc.js', '.eslintrc.cjs', '.eslintrc.mjs', '.eslintrc.json', '.eslintrc.yaml', '.eslintrc.yml'];
const eslintrcStop = ['ESLint 10', /cannot read/i, /flat/i, /first/i, /user.s word/i, MIGRATOR, /logic/i, /lost/i, /evaluated/i];

const project = (context, { source = SOURCE } = {}) => {
  const root = deploy(newRoot(context));
  installFixtures(root);
  write(root, { path: source, body: 'export const value = 1;\n' });
  return root;
};
const moveOutside = (root, pin) => writeInstalled(root, { name: pin.name, version: OUTSIDE_VERSION });
const declare = (root, sections) => write(root, { path: PACKAGE_JSON, body: { name: 'fixture', ...sections } });
const declareEach = (pins) => Object.fromEntries(pins.map(({ name }) => [name, OUTSIDE_VERSION]));
const changeFirst = (checked) => ({ ...checked, [Object.keys(checked)[0]]: OTHER_FINGERPRINT });
const refuseRunFiles = () => {
  throw new Error(RUN_FILES_REFUSED);
};
const hasInstallLine = (lines) => lines.some((line) => Object.values(INSTALL_COMMANDS).some((command) => line.includes(command)));
const assertNames = (text, expectations) => {
  for (const expectation of expectations) {
    if (typeof expectation === 'string') assert.ok(text.includes(expectation), expectation);
    else assert.match(text, expectation);
  }
};
const preview = ({ previewMigrate }, { root, files = javascriptFiles }) => {
  const before = snapshotTree(root);
  const { calls, spawnSync } = recordSpawn();
  const answer = previewMigrate({ root, deps: { spawnSync, readProjectRunFiles: typeof files === 'function' ? files : () => files } });
  assert.deepEqual(snapshotTree(root), before);
  assert.deepEqual(calls.filter(({ file, args }) => forbiddenRunners.test([file, ...(args ?? [])].join(' '))), []);
  return { ...answer, text: answer.lines.join('\n') };
};
const expectedLine = async (root, files) => {
  const { readLayout, readVersions } = await import('./versions.mjs');
  const { installLine } = await import('./run.mjs');
  return installLine({ layout: readLayout({ root }), pins: readVersions({ root, runFiles: files }).pins, root, state: 'outside' }).line;
};

const stops = [
  ['no-manifest', named([/no-manifest/], (root) => rmSync(join(root, PACKAGE_JSON)))],
  ['no-files', named([/no-files/]), runFiles([], { tracked: [] })],
  ['a settings read that stops', brokenSettings],
  ['a run-files read that stops', named([new RegExp(RUN_FILES_REFUSED)]), refuseRunFiles],
  ['the kit lint files not placed', named([/no-let\.mjs/, /enforcement scripts/, /your own step/], (root) => rmSync(join(root, KIT_FOLDER, 'lint-plugin/no-let.mjs')))],
  ['a record read that stops', brokenRecord],
  ['a version read that stops', brokenInstalledManifest],
  ['a layout read that stops', bunLockfile],
  ['an empty run over tracked files', named([/ignores|kit.s (own )?folders/i]), runFiles([], { tracked: [SOURCE] })],
];

const items = [
  ['kit-lint.lost beside an outside pin', async (root) => {
    await writeRecord(root, { files: javascriptFiles });
    rmSync(join(root, SUPPRESSIONS_PATH));
    moveOutside(root, eslintPin);
    return [/kit-lint\.lost/];
  }],
  ['kit-lint with no record and nothing outside', async (root) => [offerItem, commandLine([], root)]],
  ['kit-lint.stale over a changed record', async (root) => {
    await writeRecord(root, { files: javascriptFiles, edit: changeFirst });
    return [/kit-lint\.stale/, commandLine(['--refresh'], root)];
  }],
  ['current over a current record', async (root) => {
    await writeRecord(root, { files: javascriptFiles });
    return [/current/i];
  }],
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

const trackedChanges = [/registry|network/i, PACKAGE_JSON, /lockfile/i, NODE_MODULES, /cache/i, /stay/i];
const ownRisk = [/own lint/i, /type-check/i, /\btests\b/i, /red/i, '/agent-workflow-kit gates', /peer/i, /relay/i];

describe("spec:kit-lint-adopt/S20 previewMigrate over temp projects, one cell per row of judgeProject's table: no-manifest, no-files and each stop or skip the judgement answers (kit lint files not placed, a stopped settings, record, versions or layout read, an empty run) stop at exit 1 naming the actual cause, no line printed; kit-lint.lost beside an outside pin answers that no move is offered while the suppressions file is lost, naming that item, exit 0; " +
  "kit-lint, kit-lint.stale and current answer that nothing is left to move at exit 0, naming the item and its preview line where it has one; the preview names the project root the line runs in; a needed outside pin declared under dependencies, and one declared under both sections, stops naming it, no line printed; a needed pin missing but declared beside an outside one stops naming the project's own install first, no line printed; " +
  'otherwise the preview names each moving pin with its installed and its exact version, the tracked changes and the network, the red risk to the project\'s own lint, type-check and tests with the gates mode, the peer-range stop relayed whole and the adopt or refresh that follows, then the one install line moving exactly the needed outside pins, a missing or unneeded pin left out, and exits 0; it writes nothing and runs neither a package manager nor ESLint', () => {
  for (const [label, setUp, files = javascriptFiles] of stops) {
    it(`stops at exit 1 naming ${label}, no line printed`, cell(async (migrate, context) => {
      const root = project(context);
      moveOutside(root, importPluginPin);
      const patterns = setUp(root);
      const answer = preview(migrate, { root, files });
      assert.equal(answer.code, 1, answer.text);
      assertNames(answer.text, patterns);
      assert.equal(hasInstallLine(answer.lines), false, answer.text);
    }));
  }

  it('stops at exit 1 naming the root and the cause when a read past the judgement throws, no line printed', cell(async ({ previewMigrate }, context) => {
    const root = project(context);
    moveOutside(root, importPluginPin);
    const refused = join(root, eslintrcFiles[0]);
    const lstat = (path) => {
      if (path === refused) throw Object.assign(new Error(`EACCES: permission denied, lstat '${path}'`), { code: 'EACCES' });
      return lstatSync(path);
    };
    const { spawnSync } = recordSpawn();
    const answer = previewMigrate({ root, deps: { lstat, spawnSync, readProjectRunFiles: () => javascriptFiles } });
    const text = answer.lines.join('\n');
    assert.equal(answer.code, 1, text);
    assertNames(text, [root, /EACCES/]);
    assert.equal(hasInstallLine(answer.lines), false, text);
  }));

  for (const [label, setUp] of items) {
    it(`answers nothing to move at exit 0 for ${label}, no line printed`, cell(async (migrate, context) => {
      const root = project(context);
      const expectations = await setUp(root);
      const answer = preview(migrate, { root });
      assert.equal(answer.code, 0, answer.text);
      assertNames(answer.text, expectations);
      assert.equal(hasInstallLine(answer.lines), false, answer.text);
    }));
  }

  for (const [label, sections] of ownMoves) {
    it(`stops at exit 1 naming a needed outside pin ${label}, no line printed`, cell(async (migrate, context) => {
      const root = project(context);
      moveOutside(root, importPluginPin);
      declare(root, sections(importPluginPin));
      const answer = preview(migrate, { root });
      assert.equal(answer.code, 1, answer.text);
      assertNames(answer.text, [importPluginPin.name, /dependencies/]);
      assert.equal(hasInstallLine(answer.lines), false, answer.text);
    }));
  }

  it("stops at exit 1 naming the project's own install for a needed pin missing but declared beside an outside one", cell(async (migrate, context) => {
    const root = project(context);
    const patterns = declaredNotInstalled(root);
    moveOutside(root, importPluginPin);
    const answer = preview(migrate, { root });
    assert.equal(answer.code, 1, answer.text);
    assertNames(answer.text, [...patterns, /own install/i]);
    assert.equal(hasInstallLine(answer.lines), false, answer.text);
  }));

  for (const { label, files, record, outside, missing, declared, moving } of moves) {
    it(`previews the move for ${label}, the one install line last`, cell(async (migrate, context) => {
      const root = project(context, { source: files.files[0] });
      if (record) await writeRecord(root, { files });
      declare(root, { devDependencies: declareEach(declared) });
      for (const pin of outside) moveOutside(root, pin);
      for (const { name } of missing) rmSync(join(root, NODE_MODULES, name), { recursive: true });
      const answer = preview(migrate, { root, files });
      assert.equal(answer.code, 0, answer.text);
      const line = await expectedLine(root, files);
      assert.equal(line, npmInstallLine(moving));
      assert.equal(answer.lines.at(-1), line);
      assert.ok(answer.lines.at(-2).includes(root), answer.lines.at(-2));
      const body = answer.lines.slice(0, -1).join('\n');
      for (const pin of moving) assertNames(body, [pin.name, OUTSIDE_VERSION, pin.version]);
      assertNames(body, [...trackedChanges, ...ownRisk, ...(record ? [/refresh/i] : [/adopt/i, commandLine([], root)])]);
    }));
  }
});

const eslintrcCases = [
  ...eslintrcFiles.map((file) => [file, (root) => write(root, { path: file, body: '{}\n' })]),
  ['eslintConfig', (root) => declare(root, { eslintConfig: { rules: {} } })],
];
const notEslintrcCases = [['an array', []], ['a string', 'eslint:recommended']];

describe("spec:kit-lint-adopt/S21 the eslintrc cut by table: each eslintrc file name and the eslintConfig key with no flat config prints no install line and names the file or the key, that ESLint 10, which the kit's pins need, cannot read it, an eslintConfig value that is not a plain object counting as no eslintrc, that its config moves to a flat one first on the user's word, and @eslint/migrate-config with its stated limit, at exit 1; an eslintrc beside a flat config is named as left over and the install line is printed; the flat config is told by contradictions.mjs's hasFlatConfig, the probe's own reader", () => {
  for (const [name, setUp] of eslintrcCases) {
    it(`stops at exit 1 on ${name} with no flat config, no line printed`, cell(async (migrate, context) => {
      const root = project(context);
      moveOutside(root, eslintPin);
      setUp(root);
      const answer = preview(migrate, { root });
      assert.equal(answer.code, 1, answer.text);
      assertNames(answer.text, [name, ...eslintrcStop]);
      assert.equal(hasInstallLine(answer.lines), false, answer.text);
    }));
  }

  for (const [label, value] of notEslintrcCases) {
    it(`reads an eslintConfig value that is ${label} as no eslintrc and prints the line`, cell(async (migrate, context) => {
      const root = project(context);
      moveOutside(root, eslintPin);
      declare(root, { eslintConfig: value });
      const answer = preview(migrate, { root });
      assert.equal(answer.code, 0, answer.text);
      assert.equal(answer.lines.at(-1), npmInstallLine([eslintPin]));
    }));
  }

  it('names an eslintrc beside a flat config as left over and prints the line', cell(async (migrate, context) => {
    const root = project(context);
    moveOutside(root, eslintPin);
    write(root, { path: '.eslintrc.json', body: '{}\n' });
    write(root, { path: FLAT_CONFIG, body: 'export default [];\n' });
    const answer = preview(migrate, { root });
    assert.equal(answer.code, 0, answer.text);
    assertNames(answer.text, ['.eslintrc.json', /left ?over/i]);
    assert.equal(answer.lines.at(-1), npmInstallLine([eslintPin]));
  }));

  it("tells the flat config by contradictions.mjs's exported hasFlatConfig, which migrate.mjs imports and never restates", async (context) => {
    const { hasFlatConfig } = await import('./contradictions.mjs');
    assert.equal(typeof hasFlatConfig, 'function');
    const root = newRoot(context);
    assert.equal(hasFlatConfig(root, {}), false);
    write(root, { path: FLAT_CONFIG, body: 'export default [];\n' });
    assert.equal(hasFlatConfig(root, {}), true);
    const source = readFileSync(join(import.meta.dirname, 'migrate.mjs'), 'utf8');
    assert.match(source, /import\s*\{[^}]*\bhasFlatConfig\b[^}]*\}\s*from\s*'\.\/contradictions\.mjs'/);
    assert.doesNotMatch(source, /eslint\.config/);
  });
});
