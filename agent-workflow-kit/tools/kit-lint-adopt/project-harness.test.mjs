import assert from 'node:assert/strict';
import { appendFileSync, copyFileSync, cpSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { readFamily } from '../../references/scripts/family.mjs';
import { BUN_LOCK, DOCS_TREE, KIT_FOLDER, KIT_LINT_SETTINGS, KIT_LINT_STATE, KIT_LINT_SUPPRESSIONS, NODE_MODULES, NPM_LOCK, PACKAGE_JSON, WORKFLOW_STAMP } from '../../references/scripts/shared/index.mjs';
import { EXPECTED_WORKFLOW_VERSION } from '../velocity-profile.mjs';
import { escapeRegExp, shellQuoteArg as quoteShellArgument } from '../repo-lex.mjs';
import { FIRST_INDEX, LINE_SEPARATOR } from '../../test/mode-doc-harness.test.mjs';
import * as lint from '../../references/scripts/kit-lint/index.mjs';

const KIT_MIRROR_PATH = '../../references/scripts';
const REPOSITORY_ROOT_PATH = '../../..';
export const MODULE_PATHS = Object.freeze({ adopt: './adopt.mjs', cli: './cli.mjs' });
export const mirrorDirectory = resolve(import.meta.dirname, KIT_MIRROR_PATH);
const TEMPORARY_ROOT_PREFIX = 'kit-lint-adopt-';
export const FIXTURE_NAME = 'fixture';
export const DEFAULT_SOURCE = 'src/one.js';
export const INVALID_JSON = 'not json';
const DEPLOYED_ROLE = 'deployed';
const DIRECTORY_LINK = 'dir';
export const BROKEN_OBJECT = '{';
const FIXTURE_DEPENDENCY = 'left-pad';
const FIXTURE_DEPENDENCY_VERSION = '1.3.0';
export const STRING_TYPE = 'string';
export const NON_TEXT_FIXTURE = 1;
const JSON_INDENT = 2;
const NODE_COMMAND = 'node';
export const COMMAND_SEPARATOR = ' ';
export const EMPTY_COMMAND_PART = '';
const BYTE_ENCODING = 'base64';
const DIRECTORY_NODE = 'directory';
const SPECIAL_NODE = 'special';
const TREE_CHANGED = 'project tree changed';
export const SUCCESS_EXIT = 0;
export const STOP_EXIT = 1;
export const ESLINT_VIOLATIONS_EXIT = 1;
const WRITE_FILE = 'writeFile';
const RENAME = 'rename';
const FIRST_ATTEMPT = 1;
export const ALL_SCOPE = 'all';
export { quoteShellArgument };
export const BAD_SOURCE_BODY = 'const = ;';
export const SOURCE_BODY = 'export const value = 1;\n';
export const FITS = 'fits';
export const MISSING = 'missing';
export const MOVABLE = 'movable';
export const UNSUPPORTED = 'unsupported';
export const NONE = 'none';
export const LINKED = 'linked';
export const ESLINT_PACKAGE = 'eslint';
export const IMPORT_PACKAGE = 'eslint-plugin-import-x';
export const RESOLVER_PACKAGE = 'eslint-import-resolver-typescript';
export const TYPESCRIPT_ESLINT_PACKAGE = 'typescript-eslint';
export const TYPESCRIPT_PACKAGE = 'typescript';
export const NPM = 'npm';
export const PNPM = 'pnpm';
export const YARN = 'yarn';
export const UTF8 = 'utf8';
export const ACCESS_ERROR = 'EACCES';
export const IO_ERROR = 'EIO';
export const SCHEMA = 1;
export const FLAT_CONFIG = 'eslint.config.mjs';
export const FLAT_CONFIG_BODY = 'export default [];\n';
export const ESLINT_USE_FLAT_CONFIG = 'ESLINT_USE_FLAT_CONFIG';
export const FLAT_CONFIG_DISABLED = 'false';
export const FLAT_CONFIG_OFF = Object.freeze({ [ESLINT_USE_FLAT_CONFIG]: FLAT_CONFIG_DISABLED });
export const ESLINT_NINE_VERSION = '9.24.0';
export const UNCOMMITTED = 'src/new.js';
export const LEFT_OUT = 'vendor/lib.js';
export const GATE_VIOLATION = 'Unexpected var';
export const DEPLOYED_FILE = 'lint-plugin/no-let.mjs';
export const APPLY_FLAG = '--apply';
export const PRUNE_FLAG = '--prune';
export const MIGRATE_FLAG = '--migrate';
export const WORKING_DIRECTORY_FLAG = '--cwd';
export const SKIP = 'skip';
export const VARIANT = 'variant';
export const NO_MANIFEST = 'no-manifest';
export const NO_FILES = 'no-files';
const RUN_FILES_STOP = 'run files refused';
export const RUN_FILE_READ_COUNTS = Object.freeze({ none: 0, once: 1 });
export const DEPENDENCIES = 'dependencies';
export const DEVELOPMENT_DEPENDENCIES = 'devDependencies';
export const BAD_SOURCE = 'src/bad.js';
export const SECOND_SOURCE = 'src/two.mjs';
export { FIRST_INDEX, LINE_SEPARATOR, COMMIT_GUARD_PATTERN, manifestNamePattern } from '../../test/mode-doc-harness.test.mjs';
export const PACKAGE_MANAGER = 'packageManager';
export const ABSENT_STATE = 'absent';
export const FAILED_STATE = 'failed';
export const MANIFEST_TARGET = 'manifest-target.json';
export const RULES_TABLE_FILE = 'kit-lint/rules-table.mjs';
export const LINT_CONFIG_FILE = 'kit-lint/config.mjs';
export const PERMISSION_ERROR = 'EPERM';
export const REFRESH_FLAG = '--refresh';
export const REFRESH_APPLY_FLAGS = Object.freeze([REFRESH_FLAG, APPLY_FLAG]);
export const REAL_ESLINT_TIMEOUT = 20000;
export const NOT_ADOPTED = 'not adopted';
export const CURRENT = 'current';
export const VARIANTS = Object.freeze({ offer: 'kit-lint', stale: 'kit-lint.stale', versions: 'kit-lint.versions', lost: 'kit-lint.lost' });
export const EMPTY_RECORD = Object.freeze({ schema: SCHEMA, checked: Object.freeze({}) });
export const WORKSPACE_PATTERN = 'packages/*';
export const NPM_FIELD = 'npm@10.0.0';
export const TYPESCRIPT_SOURCE = 'src/one.ts';
export const TYPESCRIPT_LAYER = 'ts';
export const MANIFEST_READ_COUNT_NOTICE = 'one checked read plus package manager detection';
export const READ_STATE = 'read';
export const READY_STATE = 'ready';
export const STOPPED_STATE = 'stopped';
export const STATE_PATH = KIT_LINT_STATE;
export const SUPPRESSIONS_PATH = KIT_LINT_SUPPRESSIONS;
export const UPGRADE_PATTERN = /upgrade/i;
export const OBJECT_PATTERN = /object/i;
export const JSON_PATTERN = /JSON/i;
export const TEXT_OR_STRING_PATTERN = /text|string/i;
export const BUN_UNSUPPORTED_PATTERN = /bun.*not supported/i;
export const BUN_PATTERN = /bun/i;
export const OWN_CONFIGURATION_PATTERN = /your config sets/i;
export const RESTORE_PATTERN = /restor/i;
export const OWN_INSTALL_PATTERN = /\bown install\b/i;
export const LOCKFILE_PATTERN = /lockfile/i;
export const MAIN_WORK_TREE_PATTERN = /main work tree/i;
const STAYS_PATTERN = /stay/i;
export const DIFF_REVIEW_PATTERN = /diff review/i;
export const HIDDEN_DEPLOYMENT_PATTERN = /hidden deployment/i;
export const UNDEPLOYED_HOST_PATTERN = /host without the kit/i;
export const NOT_COMPARED_PATTERN = /not compared/i;
export const OWN_LINT_PATTERN = /own lint/i;
export const TYPE_CHECK_PATTERN = /type-check/i;
export const TESTS_PATTERN = /\btests\b/i;
export const NO_MOVE_PATTERN = /no move is offered/;
export const INSTALL_CHANGE_PATTERNS = Object.freeze([
  STAYS_PATTERN,
  /\b(?:successful install|install succeed\w*|install that succeed\w*)\b/i,
  /\b(?:unless|except)\b.*\bcheck\b.*\bred\b/i,
  /\b(?:failed install|install fails)\b/i,
  /\b(?:put.*back|restor\w*)\b/i,
]);
export const RULES_NOT_APPLIED_PATTERN = /rules.*not yet applied/i;
export const READINESS_TAIL_PATTERNS = Object.freeze([
  /\b(?:this step stops|stop(?:s|ping)? (?:here|there))\b/i,
  /\b(?:already declared|declared gate|existing gate)\b/i,
  /\b(?:nothing is promised|promis\w+ nothing|no promise|does not promise|says nothing)\b/i,
]);
export const INSTALL_PATTERN_INSENSITIVE = /install/i;
export const ABSENT_MANIFEST_LABEL = 'an absent manifest';
export const DEPENDENCIES_WITHOUT_MODULES_LABEL = 'dependencies declared with no node_modules standing';
export const FAILED_SUPPRESSIONS_ENTRY_LABEL = 'a failed suppressions-entry read';
export const SIGNAL_LABEL = 'signal';
export const SPAWN_ERROR_LABEL = 'spawn error';
export const EMPTY_FILE_BODY = '';
export const MISSING_FILE = 'ENOENT';
export const LAST_INDEX = -1;
export const EMPTY_MATCH_REPLACEMENT = '';
export const PLUGIN_PREFIX = 'agent-workflow/';
export const ESLINTRC_JSON = '.eslintrc.json';
export const MODULE_EXTENSION = '.mjs';
export const EMPTY_JSON_OBJECT = '{}';
export const KILL_SIGNAL = 'SIGKILL';
export const REGEXP_IGNORE_CASE = 'i';
export const accessErrorPattern = new RegExp(ACCESS_ERROR);
export const ioErrorPattern = new RegExp(IO_ERROR);
export const missingFilePattern = new RegExp(MISSING_FILE);
export const permissionErrorPattern = new RegExp(PERMISSION_ERROR);
export const killOrSignalPattern = new RegExp(`${KILL_SIGNAL}|${SIGNAL_LABEL}`, REGEXP_IGNORE_CASE);
export const buildFileNamePattern = (path) => new RegExp(escapeRegExp(basename(path)));
export const suppressionsNamePattern = buildFileNamePattern(SUPPRESSIONS_PATH);
export const recordNamePattern = buildFileNamePattern(STATE_PATH);
export const deployedFileNamePattern = buildFileNamePattern(DEPLOYED_FILE);
export const lostVariantPattern = new RegExp(escapeRegExp(VARIANTS.lost));
const repositoryModulesPath = resolve(import.meta.dirname, REPOSITORY_ROOT_PATH, NODE_MODULES);

const encodeJsonBody = (body, indent) => JSON.stringify(body, undefined, indent);

export const write = (root, { path, body }) => {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof body === STRING_TYPE ? body : encodeJsonBody(body));
  return file;
};

export const writeManifest = (root, body = {}) => write(root, { path: PACKAGE_JSON, body });

export const createRoot = (context) => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), TEMPORARY_ROOT_PREFIX)));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
};

export const createDocsRoot = (context) => {
  const root = createRoot(context);
  mkdirSync(join(root, DOCS_TREE), { recursive: true });
  return root;
};

const placeFamily = (root) => {
  for (const { path } of readFamily(mirrorDirectory).filter(({ role }) => role === DEPLOYED_ROLE)) {
    const file = join(root, KIT_FOLDER, path);
    mkdirSync(dirname(file), { recursive: true });
    copyFileSync(join(mirrorDirectory, path), file);
  }
};

export const deploy = (root, manifest = { name: FIXTURE_NAME }) => {
  mkdirSync(join(root, DOCS_TREE), { recursive: true });
  write(root, { path: WORKFLOW_STAMP, body: `${EXPECTED_WORKFLOW_VERSION}${LINE_SEPARATOR}` });
  writeManifest(root, manifest);
  placeFamily(root);
  return root;
};

export const createProjectCopies = (context, prepare = deploy) => {
  const template = createRoot(context);
  prepare(template);
  return (caseContext) => {
    const root = createRoot(caseContext);
    cpSync(template, root, { recursive: true, verbatimSymlinks: true });
    return root;
  };
};

export const createCheckedManifest = (root, manifest) => {
  writeManifest(root, manifest);
  return { state: READ_STATE, manifest: Object.freeze({ ...manifest }) };
};

export const linkModules = (root) => symlinkSync(repositoryModulesPath, join(root, NODE_MODULES), DIRECTORY_LINK);

export const writeInstalled = (root, { name, version }) =>
  write(root, { path: join(NODE_MODULES, name, PACKAGE_JSON), body: { name, version } });

export const VERSION_SEPARATOR = '.';
export const VERSION_PART_STEP = 1;
export const parseVersion = (version) => version.split(VERSION_SEPARATOR).map(Number);

export const incrementPatchVersion = (version) => {
  const [major, minor, patch] = parseVersion(version);
  return [major, minor, patch + VERSION_PART_STEP].join(VERSION_SEPARATOR);
};

export const installFixtures = (root) => lint.readPins().forEach((pin) => writeInstalled(root, pin));

export const prepareInstalledProject = (root, { files = [DEFAULT_SOURCE], body = SOURCE_BODY } = {}) => {
  deploy(root);
  installFixtures(root);
  for (const path of files) write(root, { path, body });
};
export const createRunFiles = (files = [DEFAULT_SOURCE], inventory = {}) => ({ files, ignores: [], tracked: [], uncommitted: [], ...inventory });

export const doNothing = () => undefined;
export const refuseRunFiles = () => { throw new Error(RUN_FILES_STOP); };
export const describeRunFilesStop = () => ({ cause: new RegExp(RUN_FILES_STOP) });
export const createTrackedRun = (path = DEFAULT_SOURCE) => createRunFiles([path], { tracked: [path] });
export const typescriptRunFiles = createTrackedRun(TYPESCRIPT_SOURCE);
export const createEmptyTrackedRun = () => createRunFiles([], { tracked: [DEFAULT_SOURCE] });
export const createEmptyRun = () => createRunFiles([]);
export const recordReads = ({ reads = [], include = () => true } = {}) => {
  const trackRead = (read) => (path, ...rest) => {
    if (include(path)) reads.push(path);
    return read(path, ...rest);
  };
  return { reads, readFile: trackRead(readFileSync), lstat: trackRead(lstatSync), stat: trackRead(statSync) };
};

export const lintCommandLinePath = join(import.meta.dirname, MODULE_PATHS.cli);
export const RUN_IDENTIFIERS = Object.freeze(['no-var', 'agent-workflow/no-let']);
export const [noVarIdentifier, noLetIdentifier] = RUN_IDENTIFIERS;
const SUPPRESSION_COUNTS = Object.freeze({ kept: 2, pruned: 1 });
export const keptSuppressions = Object.freeze({ [DEFAULT_SOURCE]: { [noVarIdentifier]: { count: SUPPRESSION_COUNTS.kept } } });
export const prunedSuppressions = Object.freeze({ [DEFAULT_SOURCE]: { [noVarIdentifier]: { count: SUPPRESSION_COUNTS.pruned } } });
export const NETWORK_OFF = 'COREPACK_ENABLE_NETWORK=0';
export const INSTALL_COMMANDS = Object.freeze({
  npm: 'npm install --save-dev --save-exact --ignore-scripts',
  pnpm: 'pnpm add --save-dev --save-exact --ignore-scripts',
  yarn: 'yarn add --dev --exact --ignore-scripts',
});
const INSTALL_WORKSPACE_SWITCHES = Object.freeze({ npm: '--workspaces=false', pnpm: '-w', yarn: '-W' });
export const PARSE_ERROR = 'Parsing error: Unexpected token =';
export const DIRECTIVE = "'// eslint-disable-next-line no-var' has no effect because you have 'noInlineConfig' setting in your config.";
export const MOVABLE_VERSION = '0.0.1';
export const UNSUPPORTED_VERSION = '99.0.0';
export const RETIRED_IDENTIFIER = 'retired/check';
export const FIXTURE_FINGERPRINT = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
export const OTHER_FINGERPRINT = 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff';

export const composeExpectedCommandLine = (flags, root) => [NODE_COMMAND, quoteShellArgument(lintCommandLinePath), ...flags, WORKING_DIRECTORY_FLAG, quoteShellArgument(root)].join(COMMAND_SEPARATOR);

export const composeExpectedInstallLine = ({ packageManager, pins, workspaceRoot = false }) => [
  NETWORK_OFF, INSTALL_COMMANDS[packageManager], workspaceRoot ? INSTALL_WORKSPACE_SWITCHES[packageManager] : EMPTY_COMMAND_PART,
  ...pins.map(({ name, version }) => `${name}@${version}`),
].filter(Boolean).join(COMMAND_SEPARATOR);

export const composeNpmInstallLine = (pins) => composeExpectedInstallLine({ packageManager: NPM, pins });

export const selectAllScopePins = () => lint.readPins().filter(({ scope }) => scope === ALL_SCOPE);

export const createFileSystemError = (code, message = `${code}: refused`) => Object.assign(new Error(message), { code });

export const refuseAccess = () => { throw createFileSystemError(ACCESS_ERROR); };

const describeNode = (file) => {
  const status = lstatSync(file);
  if (status.isSymbolicLink()) return `link ${readlinkSync(file)}`;
  if (status.isFile()) return readFileSync(file).toString(BYTE_ENCODING);
  return status.isDirectory() ? DIRECTORY_NODE : SPECIAL_NODE;
};

const TREE_ROOT_PREFIX = '';
const listTree = (root, prefix = TREE_ROOT_PREFIX) => readdirSync(join(root, prefix), { withFileTypes: true }).flatMap((entry) => {
  const path = join(prefix, entry.name);
  return entry.isDirectory() ? [path, ...listTree(root, path)] : [path];
});

export const snapshotTree = (root) => Object.fromEntries(listTree(root).sort().map((path) => [path, describeNode(join(root, path))]));

export const createRecord = async ({ root, files }) => {
  const { readProjectManifest, readVersions } = await import('./project/index.mjs');
  const { fingerprintIds, STATE_SCHEMA: schema } = await import('./state/index.mjs');
  const manifest = readProjectManifest({ root });
  assert.equal(manifest.state, READ_STATE);
  const versions = readVersions({ root, manifest, runFiles: files });
  assert.equal(versions.state, READ_STATE);
  return { schema, checked: fingerprintIds({ versions: versions.pins, runFiles: files }) };
};

export const serializeRecord = (record) => `${encodeJsonBody(record, JSON_INDENT)}${LINE_SEPARATOR}`;

export const createModuleTest = (loadModule) => (body) => async (context) => body(await loadModule(), context);


const fileSystem = Object.freeze({ writeFile: writeFileSync, rename: renameSync, rm: (path, options) => rmSync(path, options ?? { force: true }) });
const createFailingOperation = ({ root, targets, code, hits }, member) => (path, ...rest) => {
  const subject = member === RENAME ? rest[FIRST_INDEX] : path;
  const isRefused = targets[member].some((target) => (member === WRITE_FILE
    ? String(subject).startsWith(join(root, target)) : subject === join(root, target)));
  if (isRefused) {
    hits.push(subject);
    throw createFileSystemError(code);
  }
  return fileSystem[member](path, ...rest);
};
export const createFailingSeams = ({ root, targets, code }) => {
  const hits = [];
  const seams = Object.fromEntries(Object.keys(targets).map((member) => [member, createFailingOperation({ root, targets, code, hits }, member)]));
  return { hits, seams };
};

export const prepareNamedStop = (patterns, setUp = doNothing) => (root) => {
  setUp(root);
  return patterns;
};

export const writeRecord = async (root, { files, edit = (checked) => checked, suppressions = {} }) => {
  const current = await createRecord({ root, files });
  write(root, { path: STATE_PATH, body: serializeRecord({ ...current, checked: edit(current.checked) }) });
  write(root, { path: SUPPRESSIONS_PATH, body: suppressions });
  return current;
};

export const addRetiredIdentifier = (checked) => ({ ...checked, [RETIRED_IDENTIFIER]: OTHER_FINGERPRINT });

export const selectPinNamed = (name) => lint.readPins().find((pin) => pin.name === name);
export const selectFirstPin = () => selectPinNamed(ESLINT_PACKAGE);

export const writeMovablePin = (root, pin = selectFirstPin()) => writeInstalled(root, { name: pin.name, version: MOVABLE_VERSION });

const prepareBrokenFile = (path, body) => prepareNamedStop([new RegExp(escapeRegExp(path))], (root) => write(root, { path, body }));

export const breakRecord = prepareBrokenFile(STATE_PATH, BROKEN_OBJECT);

export const breakSettings = prepareBrokenFile(KIT_LINT_SETTINGS, INVALID_JSON);

export const placeBunLockfile = prepareNamedStop([BUN_PATTERN], (root) => write(root, { path: BUN_LOCK, body: EMPTY_FILE_BODY }));
export const placeNpmLockfile = (root) => write(root, { path: NPM_LOCK, body: EMPTY_JSON_OBJECT });

const selectInstalledManifestPath = () => join(NODE_MODULES, selectFirstPin().name, PACKAGE_JSON);
export const breakInstalledManifest = (root) => prepareBrokenFile(selectInstalledManifestPath(), INVALID_JSON)(root);

export const declareNotInstalled = (root) => {
  const pin = selectFirstPin();
  writeManifest(root, { name: FIXTURE_NAME, [DEVELOPMENT_DEPENDENCIES]: { [pin.name]: pin.version } });
  rmSync(join(root, NODE_MODULES, pin.name), { recursive: true });
  return [new RegExp(escapeRegExp(pin.name)), INSTALL_PATTERN_INSENSITIVE];
};

export const declareDependenciesWithoutModules = prepareNamedStop([INSTALL_PATTERN_INSENSITIVE], (root) => {
  writeManifest(root, { name: FIXTURE_NAME, [DEPENDENCIES]: { [FIXTURE_DEPENDENCY]: FIXTURE_DEPENDENCY_VERSION } });
  rmSync(join(root, NODE_MODULES), { recursive: true });
});

export const placeRecord = (root) => write(root, { path: STATE_PATH, body: EMPTY_RECORD });
export const breakManifest = prepareBrokenFile(PACKAGE_JSON, INVALID_JSON);
export const removeManifest = (root) => rmSync(join(root, PACKAGE_JSON));
export const linkManifest = (root) => {
  rmSync(join(root, PACKAGE_JSON), { force: true });
  symlinkSync(write(root, { path: MANIFEST_TARGET, body: {} }), join(root, PACKAGE_JSON));
};
export const placeManifestDirectory = (root) => mkdirSync(join(root, PACKAGE_JSON));
export const removeDeployment = (root) => rmSync(join(root, KIT_FOLDER, DEPLOYED_FILE));
export const changeDeployment = (root, path = RULES_TABLE_FILE) => appendFileSync(join(root, KIT_FOLDER, path), LINE_SEPARATOR);
export const selectImportPin = () => selectPinNamed(IMPORT_PACKAGE);
export const removeNeededPin = (root) => rmSync(join(root, NODE_MODULES, selectImportPin().name), { recursive: true });
export const describeNoticeFacts = ({ name, lowest, firstUnsupported, reason }, installed) => [
  name, installed, `from ${lowest} up to, not including, ${firstUnsupported}`, reason,
];
const describeNoticePatterns = (pin, installed) => describeNoticeFacts(pin, installed).map((fact) => new RegExp(escapeRegExp(fact)));
export const placeMovablePin = (root, pin = selectFirstPin()) => {
  writeMovablePin(root, pin);
  return describeNoticePatterns(pin, MOVABLE_VERSION);
};
export const placeUnsupportedPin = (root, pin = selectFirstPin()) => {
  writeInstalled(root, { name: pin.name, version: UNSUPPORTED_VERSION });
  return [...describeNoticePatterns(pin, UNSUPPORTED_VERSION), NO_MOVE_PATTERN];
};
export const placeUnsupportedTypescript = (root) => placeUnsupportedPin(root, selectPinNamed(TYPESCRIPT_PACKAGE));
const versionsVariantPattern = new RegExp(escapeRegExp(VARIANTS.versions));
export const placeMovableStop = (root) => [...placeMovablePin(root), ...READINESS_TAIL_PATTERNS, versionsVariantPattern];
export const placeUnsupportedStop = (root) => [...placeUnsupportedTypescript(root), ...READINESS_TAIL_PATTERNS];
export const flatConfigPattern = new RegExp(ESLINT_USE_FLAT_CONFIG);
export const placeFlatConfigStop = prepareNamedStop([flatConfigPattern], (root) =>
  writeInstalled(root, { name: ESLINT_PACKAGE, version: ESLINT_NINE_VERSION }));
export const createReadyLayout = (packageManager = NPM, workspaceRoot = false) => ({ state: READY_STATE, packageManager, workspaceRoot });
export const createFailingRead = ({ file, code = ACCESS_ERROR, read = readFileSync }) => (path, ...rest) => {
  if (path === file) throw createFileSystemError(code);
  return read(path, ...rest);
};
export const createConditionalReadFailure = ({ file, refuses }) => {
  const reads = [];
  const hits = [];
  const readFile = (path, ...rest) => {
    if (path !== file || !refuses(reads.push(path))) return readFileSync(path, ...rest);
    hits.push(path);
    throw createFileSystemError(IO_ERROR);
  };
  return { hits, seams: { readFile } };
};
export const createEffectiveRenameFailure = ({ file, code, laterCode }) => {
  const hits = [];
  const rename = (from, to) => {
    if (to !== file) return renameSync(from, to);
    const isFirst = hits.push(to) === FIRST_ATTEMPT;
    if (!isFirst && laterCode) throw createFileSystemError(laterCode);
    renameSync(from, to);
    if (isFirst) throw createFileSystemError(code);
  };
  return { hits, seams: { rename } };
};
export const refuseSuppressions = (root) => createFailingRead({ file: join(root, SUPPRESSIONS_PATH), read: lstatSync });
export const createPinAnswer = (pin, patch = {}) => ({
  ...pin, needed: true, declared: undefined, section: undefined, installed: pin.version, state: FITS, ...patch,
});
const describeJsonStop = (root, path) => ({ file: join(root, path), cause: JSON_PATTERN });
export const describeSettingsStop = (root) => describeJsonStop(root, KIT_LINT_SETTINGS);
export const describeManifestStop = (root) => describeJsonStop(root, PACKAGE_JSON);
export const describeInstalledStop = (root) => describeJsonStop(root, selectInstalledManifestPath());
export const describeBunStop = (root) => ({ file: join(root, BUN_LOCK), cause: BUN_UNSUPPORTED_PATTERN });
export const EMPTY_TRACKED_CAUSE = /ignores|kit.s (own )?folders/i;
export const EMPTY_RUN_CAUSE = /nothing.*lint/i;
export const assertNamedCause = (stop, { file, key, cause }) => {
  if (file) assert.ok(stop.includes(file), stop);
  const detail = file ? stop.replace(file, EMPTY_MATCH_REPLACEMENT) : stop;
  if (key) assert.ok(detail.includes(key), detail);
  assert.match(key ? detail.replace(key, EMPTY_MATCH_REPLACEMENT) : detail, cause);
};
export const assertStop = (answer, { state = STOPPED_STATE, ...expectation }) => {
  assert.equal(answer.state, state);
  assertNamedCause(answer.stop, expectation);
};
export const assertTreeUnchanged = (root, before) => assert.ok(isDeepStrictEqual(snapshotTree(root), before), TREE_CHANGED);
export const createUnchangedTreeRun = (run) => (flow, options) => {
  const before = snapshotTree(options.root);
  const observed = run(flow, options);
  assertTreeUnchanged(options.root, before);
  return observed;
};
