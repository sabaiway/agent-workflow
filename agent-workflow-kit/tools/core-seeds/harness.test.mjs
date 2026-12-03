import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { BUNDLED_HOOK_PATH, HOOK_FILE_REL, HOOKS_DIR, PRE_TOOL_USE_EVENT, buildHookSettingsEntry } from '../gate-hook.mjs';
import { EXPECTED_WORKFLOW_VERSION, SETTINGS_FILE, SETTINGS_LOCAL_FILE, UNIVERSAL_READONLY_ALLOWLIST, WORKFLOW_STAMP } from '../velocity-profile.mjs';

export const SUCCESS = 0;
export const STOP = 1;
export const USAGE = 2;
export const TEXT_ENCODING = 'utf8';
export const LF = '\n';
export const CRLF = '\r\n';
export const EMPTY = '';
export const APPLY_FLAG = '--apply';
export const PREVIEW_FLAG = '--dry-run';
export const CWD_FLAG = '--cwd';
export const HELP_FLAG = '--help';
export const UNKNOWN_FLAG = '--unknown';
export const ABSENT = 'absent';
export const CURRENT = 'current';
export const DIFFERING = 'differing';
export const PERMISSION_CODE = 'EACCES';
export const WRITE_CODE = 'EIO';
export const MALFORMED_TEXT = '{ incomplete';
export const INVALID_SHAPE = 'not the expected shape';
export const FOREIGN_ENTRY = 'Read(README.md)';
export const OLD_HOOK = '// previous fixture body\n';
export const JSON_INDENT = 2;
export const NON_DEFAULT_MODE = 0o640;
const TEMPORARY_PREFIX = 'core-seeds-test-';
const ROOT_TOKEN = '<project>';
const EMPTY_FOLDER = 'empty-folder';
const FOREIGN_FILE = 'foreign.txt';
const FOREIGN_BYTES = 'untouched fixture\n';
export const LINK_TARGET = 'linked-target';
export const [firstCore, secondCore, thirdCore] = UNIVERSAL_READONLY_ALLOWLIST;
export const projectEntries = Object.freeze([secondCore, firstCore, secondCore]);
export const localEntries = Object.freeze([thirdCore, firstCore, thirdCore]);
export const settingsPaths = Object.freeze([SETTINGS_FILE, SETTINGS_LOCAL_FILE]);
export const entryPath = join(import.meta.dirname, 'cli.mjs');
export const wiringStates = Object.freeze([
  { name: 'unwired', projectWired: false, localWired: false },
  { name: 'project wired', projectWired: true, localWired: false },
  { name: 'local wired', projectWired: false, localWired: true },
  { name: 'both wired', projectWired: true, localWired: true },
]);
export const interleaveForeign = (entries) => [entries[0], FOREIGN_ENTRY, ...entries.slice(1)];
export const bundleContent = readFileSync(BUNDLED_HOOK_PATH, TEXT_ENCODING);

export const makeTemporaryDirectory = (testContext) => {
  const directory = realpathSync(mkdtempSync(join(tmpdir(), TEMPORARY_PREFIX)));
  testContext.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
};

export const writeFixture = (path, content) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
};

export const moveToLink = (path, root) => {
  const target = join(root, LINK_TARGET);
  renameSync(path, target);
  symlinkSync(target, path);
};

export const formatFixture = (settings, ending = LF) =>
  JSON.stringify(settings, null, JSON_INDENT).replaceAll(LF, ending) + ending;

export const makeSettings = ({ allow = [], wired = false } = {}) => ({
  permissions: { allow },
  ...(wired ? { hooks: { [PRE_TOOL_USE_EVENT]: [buildHookSettingsEntry()] } } : {}),
});

export const makeProject = (testContext, {
  project = makeSettings({ allow: projectEntries }), local = makeSettings(),
  hook = ABSENT, hooksFolder = false, stamp = EXPECTED_WORKFLOW_VERSION, ending = LF,
} = {}) => {
  const root = makeTemporaryDirectory(testContext);
  const projectPath = join(root, SETTINGS_FILE);
  const localPath = join(root, SETTINGS_LOCAL_FILE);
  const hookPath = join(root, HOOK_FILE_REL);
  const hooksPath = join(root, HOOKS_DIR);
  if (project !== ABSENT) writeFixture(projectPath, formatFixture(project, ending));
  if (local !== ABSENT) writeFixture(localPath, formatFixture(local, ending));
  if (stamp !== ABSENT) writeFixture(join(root, WORKFLOW_STAMP), stamp + LF);
  if (hooksFolder) mkdirSync(hooksPath, { recursive: true });
  if (hook !== ABSENT) writeFixture(hookPath, hook === CURRENT ? bundleContent : OLD_HOOK);
  writeFixture(join(root, FOREIGN_FILE), FOREIGN_BYTES);
  mkdirSync(join(root, EMPTY_FOLDER));
  return { root, projectPath, localPath, hookPath, hooksPath };
};

export const makeWiredProject = (testContext, hook = DIFFERING) => makeProject(testContext, {
  project: makeSettings({ allow: projectEntries, wired: true }), hook,
});

export const readSettings = (path) => JSON.parse(readFileSync(path, TEXT_ENCODING));
export const readOptionalBytes = (path) => existsSync(path) ? readFileSync(path) : undefined;

export const snapshotTree = (root) => Object.fromEntries(readdirSync(root).sort().map((name) => {
  const path = join(root, name);
  const stat = lstatSync(path);
  const identity = { inode: stat.ino, mode: stat.mode };
  if (stat.isSymbolicLink()) return [name, { ...identity, link: readlinkSync(path) }];
  if (stat.isDirectory()) return [name, { ...identity, children: snapshotTree(path) }];
  return [name, { ...identity, bytes: readFileSync(path) }];
}));

export const snapshotOutsideWrites = ({ root, projectPath, hookPath, hooksPath }) => {
  const walk = (directory) => readdirSync(directory).sort().flatMap((name) => {
    const path = join(directory, name);
    if ([projectPath, hookPath].includes(path)) return [];
    const stat = lstatSync(path);
    if (!stat.isDirectory()) return [[path, stat.mode, stat.ino, readFileSync(path)]];
    const children = walk(path);
    if (path === hooksPath) return children;
    return [[path, stat.mode, stat.ino], ...children];
  });
  return walk(root);
};

export const assertSubjects = (message, subjects) => {
  for (const subject of subjects) {
    assert.ok(subject instanceof RegExp ? subject.test(message) : message.includes(subject), message);
  }
};

export const assertStop = (invoke, { subjects, applying = false, forbidden = [] }) => {
  assert.throws(invoke, (error) => {
    assert.ok(error instanceof Error);
    assert.equal(typeof error.code, 'string');
    assert.ok(error.code);
    if (applying) assert.equal(error.exitCode, STOP);
    assertSubjects(error.message, subjects);
    for (const pattern of forbidden) assert.doesNotMatch(error.message, pattern);
    return true;
  });
};

export const assertApplied = (answer) => {
  assert.ok(Array.isArray(answer.lines));
  assert.ok(answer.lines.every((line) => typeof line === 'string'));
};

export const makeError = (code) => Object.assign(new Error(code), { code });

export const rejectReads = (target) => (path, options) => {
  if (path === target) throw makeError(PERMISSION_CODE);
  return readFileSync(path, options);
};

export const normalizeAnswer = (answer, root) => ({
  code: answer.code,
  stdout: answer.stdout.replaceAll(root, ROOT_TOKEN),
  stderr: answer.stderr.replaceAll(root, ROOT_TOKEN),
});

export const assertRemoved = (path) => {
  const settings = readSettings(path);
  assert.deepEqual(settings.permissions.allow.filter((entry) => UNIVERSAL_READONLY_ALLOWLIST.includes(entry)), []);
};
