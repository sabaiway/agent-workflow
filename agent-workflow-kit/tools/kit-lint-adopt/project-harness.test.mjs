import assert from 'node:assert/strict';
import { spawnSync as realSpawn } from 'node:child_process';
import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { readFamily } from '../../references/scripts/family.mjs';
import { BUN_LOCK, DOCS_TREE, KIT_FOLDER, KIT_LINT_SETTINGS, NODE_MODULES, PACKAGE_JSON, WORKFLOW_STAMP } from '../../references/scripts/shared/index.mjs';
import { EXPECTED_WORKFLOW_VERSION } from '../velocity-profile.mjs';
import { findReachable } from '../claim-relation.mjs';
import { hermeticGitEnv } from '../git-env.mjs';
import { shellQuoteArg } from '../review-state.mjs';
import { makeFixtureRepo } from '../../../scripts/testing/fixture-repo.mjs';
import * as lint from '../../references/scripts/kit-lint/index.mjs';

export const MIRROR = resolve(import.meta.dirname, '../../references/scripts');
export const STATE_PATH = join(DOCS_TREE, 'kit-lint-state.json');
export const SUPPRESSIONS_PATH = join(DOCS_TREE, 'kit-lint-suppressions.json');
export const CONFIG_PATH = join(KIT_FOLDER, 'kit-lint/config.mjs');
const REPO_MODULES = resolve(import.meta.dirname, '../../../node_modules');

export const write = (root, { path, body }) => {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof body === 'string' ? body : JSON.stringify(body));
  return file;
};

export const newRoot = (context) => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'kit-lint-adopt-')));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
};

export const placeFamily = (root) => {
  for (const { path } of readFamily(MIRROR).filter(({ role }) => role === 'deployed')) {
    const file = join(root, KIT_FOLDER, path);
    mkdirSync(dirname(file), { recursive: true });
    copyFileSync(join(MIRROR, path), file);
  }
};

export const deploy = (root, pkg = { name: 'fixture' }) => {
  mkdirSync(join(root, DOCS_TREE), { recursive: true });
  write(root, { path: WORKFLOW_STAMP, body: `${EXPECTED_WORKFLOW_VERSION}\n` });
  write(root, { path: PACKAGE_JSON, body: pkg });
  placeFamily(root);
  return root;
};

export const linkModules = (root) => symlinkSync(REPO_MODULES, join(root, NODE_MODULES), 'dir');

export const writeInstalled = (root, { name, version }) =>
  write(root, { path: join(NODE_MODULES, name, PACKAGE_JSON), body: { name, version } });

export const nextPatchVersion = (version) => {
  const [major, minor, patch] = version.split('.').map(Number);
  return `${major}.${minor}.${patch + 1}`;
};

export const installFixtures = (root) => lint.readPins().forEach((pin) => writeInstalled(root, pin));

export const runFiles = (files = ['src/one.js'], extra = {}) => ({ files, ignores: [], tracked: [], uncommitted: [], ...extra });

export const spawnAnswer = (patch = {}) => ({ status: 0, signal: null, stdout: '', stderr: '', error: undefined, ...patch });

export const recordSpawn = (answer = () => spawnAnswer()) => {
  const calls = [];
  const spawnSync = (...invocation) => {
    const [file, args, options] = invocation;
    const call = { file, args, options };
    calls.push(call);
    return answer(call);
  };
  return { calls, spawnSync };
};

export const assertNoDeclaration = (answer) => {
  assert.equal(answer.code, 1);
  assert.match(answer.lines.join('\n'), /not yet applied/i);
};

export const CLI = join(import.meta.dirname, 'cli.mjs');
export const GATE_BODY = `eslint --config ${CONFIG_PATH} --suppressions-location ${SUPPRESSIONS_PATH} .`;
export const SIX_OUTCOMES = Object.freeze(['not adopted', 'current', 'changed', 'refreshed', 'declined', 'stopped']);
export const NETWORK_OFF = 'COREPACK_ENABLE_NETWORK=0';
export const INSTALL_COMMANDS = Object.freeze({
  npm: 'npm install --save-dev --save-exact --ignore-scripts',
  pnpm: 'pnpm add --save-dev --save-exact --ignore-scripts',
  yarn: 'yarn add --dev --exact --ignore-scripts',
});
export const PARSE_ERROR = 'Parsing error: Unexpected token =';
export const DIRECTIVE = "'// eslint-disable-next-line no-var' has no effect because you have 'noInlineConfig' setting in your config.";
export const OUTSIDE_VERSION = '99.0.0';
export const RETIRED_ID = 'retired/check';
export const OTHER_FINGERPRINT = 'f'.repeat(64);

export const commandLine = (flags, root) => ['node', shellQuoteArg(CLI), ...flags, '--cwd', shellQuoteArg(root)].join(' ');

export const npmInstallLine = (pins) => [NETWORK_OFF, INSTALL_COMMANDS.npm, ...pins.map(({ name, version }) => `${name}@${version}`)].join(' ');

export const allScopePins = () => lint.readPins().filter(({ scope }) => scope === 'all');

const MODE_FLAGS = [['print-config', '--print-config'], ['count', '--format json --stats'], ['suppress-all', '--suppress-all'],
  ['suppress-rule', '--suppress-rule'], ['prune', '--prune-suppressions']];

export const eslintModeOf = ({ file, args }) => {
  const cmd = file === 'bash' ? String(args[1] ?? '') : '';
  if (!cmd.includes('eslint ')) return 'other';
  return MODE_FLAGS.find(([, flag]) => cmd.includes(flag))?.[0] ?? (cmd.endsWith(GATE_BODY) ? 'gate' : 'other');
};

export const eslintModes = (calls) => calls.map(eslintModeOf).filter((mode) => mode !== 'other');

const passThrough = (call) => Object.assign(call, { result: realSpawn(call.file, call.args, call.options) }).result;

export const writeSuppressions = (body = {}) => (call) => {
  write(call.options.cwd, { path: SUPPRESSIONS_PATH, body });
  return spawnAnswer();
};

export const printAnswer = (rules) => spawnAnswer({ stdout: JSON.stringify({ rules }) });

export const isKitCall = ({ args }) => args[1].includes('--config');

const ESLINT_ANSWERS = {
  'print-config': () => printAnswer({}),
  count: () => spawnAnswer({ stdout: '[]' }),
  'suppress-all': writeSuppressions(),
  'suppress-rule': writeSuppressions(),
  prune: writeSuppressions(),
  gate: () => spawnAnswer(),
  other: passThrough,
};

export const eslintSpawn = (answers = {}) => recordSpawn((call) => ({ ...ESLINT_ANSWERS, ...answers })[eslintModeOf(call)](call));

export const realEslintSpawn = () => recordSpawn(passThrough);

export const failedSpawn = (code) => () => spawnAnswer({ status: null, error: Object.assign(new Error(code), { code }) });

export const signalled = (signal) => () => spawnAnswer({ status: null, signal });

export const throwingSpawn = () => {
  throw new Error('runner threw');
};

export const SPAWN_FAILURES = Object.freeze([
  ['ENOENT', failedSpawn('ENOENT'), /ENOENT/],
  ['EACCES', failedSpawn('EACCES'), /EACCES/],
  ['EPERM', failedSpawn('EPERM'), /EPERM/],
  ['maxBuffer', failedSpawn('ENOBUFS'), /ENOBUFS/],
  ['signal', signalled('SIGKILL'), /SIGKILL|signal/i],
  ['synchronous throw', throwingSpawn, /runner threw/],
  ['exit 128', () => spawnAnswer({ status: 128 }), /128/],
  ['empty answer', () => spawnAnswer({ status: null }), /exit|status|signal/i],
]);

export const fsError = (code, message = `${code}: refused`) => Object.assign(new Error(message), { code });

const ruleStats = (ids) => ({ times: { passes: [{ parse: { total: 1 }, rules: Object.fromEntries(ids.map((id) => [id, { total: 1 }])) }] }, fixPasses: 0 });

export const eslintMessage = (ruleId, patch = {}) => ({ ruleId, severity: 2, message: ruleId, ...patch });

export const eslintResult = ({ root, path, messages = [], ids = [] }) => ({
  filePath: join(root, path), messages, suppressedMessages: [],
  errorCount: messages.filter(({ severity }) => severity === 2).length,
  warningCount: messages.filter(({ severity }) => severity === 1).length,
  fatalErrorCount: messages.filter(({ fatal }) => fatal).length, stats: ruleStats(ids),
});

const describeNode = (file) => {
  const stat = lstatSync(file);
  if (stat.isSymbolicLink()) return `link ${readlinkSync(file)}`;
  if (stat.isFile()) return readFileSync(file).toString('base64');
  return stat.isDirectory() ? 'directory' : 'special';
};

const listTree = (root, prefix = '') => readdirSync(join(root, prefix), { withFileTypes: true }).flatMap((entry) => {
  const path = join(prefix, entry.name);
  return entry.isDirectory() ? [path, ...listTree(root, path)] : [path];
});

export const snapshotTree = (root) => Object.fromEntries(listTree(root).sort().map((path) => [path, describeNode(join(root, path))]));

export const recordOf = async ({ root, files }) => {
  const { readVersions } = await import('./versions.mjs');
  const { fingerprintIds, STATE_SCHEMA } = await import('./state.mjs');
  return { schema: STATE_SCHEMA, checked: fingerprintIds({ versions: readVersions({ root, runFiles: files }).pins, runFiles: files }) };
};

export const serialized = (record) => `${JSON.stringify(record, null, 2)}\n`;

export const gitRunner = (home) => (args) => {
  const result = realSpawn('git', args, { cwd: home, encoding: 'utf8', env: hermeticGitEnv(process.env, home) });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
};

const IMPORT_PATTERN = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"\n]+)['"]/g;
const KIT_ROOT = resolve(import.meta.dirname, '../..');
export const GATES_INIT = resolve(import.meta.dirname, '../gates-init.mjs');
const listModules = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const path = join(directory, entry.name);
  if (entry.isDirectory() && entry.name !== 'node_modules') return listModules(path);
  return entry.isFile() && entry.name.endsWith('.mjs') && !entry.name.endsWith('.test.mjs') ? [path] : [];
});
const readImports = (path) => [...readFileSync(path, 'utf8').matchAll(IMPORT_PATTERN)].map((match) => resolve(dirname(path), match[1]));

export const readKitGraph = () => new Map(listModules(KIT_ROOT).map((path) => [path, readImports(path)]));

export const gatesInitImportersFrom = (entry) => {
  const graph = readKitGraph();
  assert.ok(graph.has(entry), `${entry} is a kit module`);
  const closure = findReachable(graph, [entry]);
  assert.ok(!closure.has(GATES_INIT));
  return [...closure].filter((path) => (graph.get(path) ?? []).includes(GATES_INIT));
};

export const withModule = (name) => (body) => async (context) => body(await import(`./${name}`), context);

export const FULL_RESTORE = /restored (in full|everything|all)|fully restored/i;

const REAL_FS = { writeFile: writeFileSync, rename: renameSync, rm: (path, options) => rmSync(path, options ?? { force: true }) };
export const failing = (root, targets, code) => {
  const hits = [];
  const refuses = (member, path) => targets[member].some((target) => (member === 'writeFile'
    ? String(path).startsWith(join(root, target)) : path === join(root, target)));
  const deps = Object.fromEntries(Object.keys(targets).map((member) => [member, (path, ...rest) => {
    const subject = member === 'rename' ? rest[0] : path;
    if (refuses(member, subject)) {
      hits.push(subject);
      throw fsError(code);
    }
    return REAL_FS[member](path, ...rest);
  }]));
  return { hits, deps };
};

export const named = (patterns, setUp = () => {}) => (root) => {
  setUp(root);
  return patterns;
};

export const linkedWorkTree = async (context, prepare) => {
  const home = newRoot(context);
  const git = gitRunner(home);
  const main = join(home, 'main');
  const linked = join(home, 'linked');
  makeFixtureRepo(git, main);
  await prepare(main);
  git(['-C', main, 'add', '.']);
  git(['-C', main, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', 'commit', '-m', 'Fixture']);
  git(['-C', main, 'worktree', 'add', '--detach', linked]);
  return { main, linked };
};

export const writeRecord = async (root, { files, edit = (checked) => checked, suppressions = {} }) => {
  const current = await recordOf({ root, files });
  write(root, { path: STATE_PATH, body: serialized({ ...current, checked: edit(current.checked) }) });
  write(root, { path: SUPPRESSIONS_PATH, body: suppressions });
  return current;
};

export const withRetiredId = (checked) => ({ ...checked, [RETIRED_ID]: OTHER_FINGERPRINT });

const firstPin = () => allScopePins()[0];

export const brokenRecord = named([/kit-lint-state\.json/], (root) => write(root, { path: STATE_PATH, body: '{' }));

export const brokenSettings = named([/kit-lint\.json/], (root) => write(root, { path: KIT_LINT_SETTINGS, body: 'not json' }));

export const bunLockfile = named([/bun/i], (root) => write(root, { path: BUN_LOCK, body: '' }));

export const brokenInstalledManifest = (root) => {
  write(root, { path: join(NODE_MODULES, firstPin().name, PACKAGE_JSON), body: 'not json' });
  return [new RegExp(`node_modules/${firstPin().name}/package\\.json`)];
};

export const declaredNotInstalled = (root) => {
  write(root, { path: PACKAGE_JSON, body: { name: 'fixture', devDependencies: { [firstPin().name]: firstPin().version } } });
  rmSync(join(root, NODE_MODULES, firstPin().name), { recursive: true });
  return [new RegExp(firstPin().name), /install/i];
};

export const dependenciesWithoutModules = named([/install/i], (root) => {
  write(root, { path: PACKAGE_JSON, body: { name: 'fixture', dependencies: { 'left-pad': '1.3.0' } } });
  rmSync(join(root, NODE_MODULES), { recursive: true });
});
