import { createHash } from 'node:crypto';
import { closeSync, fsyncSync, lstatSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KIT_FOLDER, KIT_LINT_STATE } from '../../references/scripts/shared/index.mjs';
import { readFamily } from '../../references/scripts/family.mjs';
import { LINTER_OPTIONS, REPLACED_IDS, RULE_LAYERS } from '../../references/scripts/kit-lint/index.mjs';
import { assertDocsAiDeployment, lstatNoFollow, writeDocsAiFileAtomic } from '../atomic-write.mjs';
import { readRegularFileNoFollow } from '../fs-read-nofollow.mjs';
import { hasTypeScript, isObject } from './versions.mjs';
import { KIT_LINT_GATE_ID } from './gate.mjs';

export const STATE_SCHEMA = 1;
const RECORD_KEYS = Object.freeze(['schema', 'checked']);
const FINGERPRINT = /^[a-f0-9]{64}$/u;
const ABSENT = 'absent';
const RECORDED = 'recorded';
const STOPPED = 'stopped';
const HASH_ALGORITHM = 'sha256';
const HASH_ENCODING = 'hex';
const UTF8 = 'utf8';
const JSON_INDENT = 2;
const UNSUPPORTED_DIRECTORY_SYNC = Object.freeze(['EINVAL', 'ENOTSUP', 'EOPNOTSUPP']);
const PLUGIN_MODULE = 'lint-plugin';
const PLUGIN_PREFIX = 'agent-workflow/';
const IMPORT_PREFIX = 'import-x/';
const DEPLOYED_ROLE = 'deployed';
const TABLE_FILE = 'rules-table.mjs';
const PINS_FILE = 'pins.json';
const RULE_EXTENSION = '.mjs';
const ESLINT = 'eslint';
const TYPESCRIPT = 'typescript';
const TYPESCRIPT_ESLINT = 'typescript-eslint';
const IMPORT_PLUGIN = 'eslint-plugin-import-x';
const IMPORT_RESOLVER = 'eslint-import-resolver-typescript';
const LINT_MIRROR = dirname(fileURLToPath(import.meta.resolve('../../references/scripts/family.mjs')));

const stopReading = (file, cause) => ({ state: STOPPED, stop: `${file}: ${cause}` });

const checkRecord = (record) => {
  if (!isObject(record)) return 'the record must be an object';
  const unknownKey = Object.keys(record).find((key) => !RECORD_KEYS.includes(key));
  if (unknownKey !== undefined) return `${unknownKey}: unknown key`;
  const missingKey = RECORD_KEYS.find((key) => !Object.hasOwn(record, key));
  if (missingKey) return `${missingKey}: missing key`;
  if (record.schema !== STATE_SCHEMA) return `schema: must be integer ${STATE_SCHEMA}`;
  if (!isObject(record.checked)) return 'checked: must be an object';
  for (const [id, fingerprint] of Object.entries(record.checked)) {
    if (!id) return 'checked: empty id';
    if (typeof fingerprint !== 'string' || !FINGERPRINT.test(fingerprint)) return `checked.${id}: expected a SHA-256 fingerprint in lowercase hex`;
  }
  return null;
};

const readRecordText = (file, deps) => {
  const leaf = lstatNoFollow(file, deps.lstat ?? lstatSync);
  if (!leaf) return { outcome: ABSENT };
  if (!leaf.isFile()) return { outcome: 'foreign', className: 'not a regular file' };
  if (deps.readFile) return { outcome: 'ok', content: deps.readFile(file, UTF8) };
  return readRegularFileNoFollow(file, deps);
};

export const readKitLintState = (root, deps = {}) => {
  const file = join(root, KIT_LINT_STATE);
  try {
    const read = readRecordText(file, deps);
    if (read.outcome === ABSENT) return { state: ABSENT };
    if (read.outcome !== 'ok') return stopReading(file, `cannot read regular file (${read.className ?? read.code})`);
    const record = JSON.parse(read.content);
    const cause = checkRecord(record);
    if (cause) return stopReading(file, cause);
    Object.freeze(record.checked);
    return { state: RECORDED, record: Object.freeze(record) };
  } catch (error) {
    return stopReading(file, error instanceof SyntaxError ? `not JSON (${error.message})` : `cannot read (${error.code ?? error.message})`);
  }
};

const syncDirectoryDescriptor = (directory) => {
  const descriptor = openSync(directory, 'r');
  try {
    fsyncSync(descriptor);
  } finally {
    closeSync(descriptor);
  }
};

const syncDirectory = (file, deps) => {
  try {
    (deps.syncDirectory ?? syncDirectoryDescriptor)(dirname(file));
  } catch (error) {
    if (!UNSUPPORTED_DIRECTORY_SYNC.includes(error.code)) throw error;
    (deps.error ?? console.error)(`${file}: directory fsync unsupported (${error.code}); directory durability depends on the filesystem`);
  }
};

const assertRecordFile = (file, deps) => {
  const leaf = lstatNoFollow(file, deps.lstat ?? lstatSync);
  if (!leaf) return;
  if (leaf.isSymbolicLink()) throw new Error(`${file}: refusing a symlink`);
  if (!leaf.isFile()) throw new Error(`${file}: not a regular file`);
};

export const writeKitLintState = (root, record, deps = {}) => {
  const file = join(root, KIT_LINT_STATE);
  assertDocsAiDeployment(root, deps);
  assertRecordFile(file, deps);
  const body = `${JSON.stringify(record, null, JSON_INDENT)}\n`;
  const write = deps.writeFile ?? writeFileSync;
  const published = writeDocsAiFileAtomic(root, KIT_LINT_STATE, body, { ...deps,
    writeFile: (path, content, options) => write(path, content, { ...options, flush: true }) });
  syncDirectory(file, deps);
  return published;
};

export const removeKitLintState = (root, deps = {}) => {
  assertDocsAiDeployment(root, deps);
  const file = join(root, KIT_LINT_STATE);
  assertRecordFile(file, deps);
  const remove = deps.rm ?? rmSync;
  remove(file, { force: true });
  syncDirectory(file, deps);
};

export const keepFile = (root, rel, deps = {}) => {
  const file = join(root, rel);
  if (!lstatNoFollow(file, deps.lstat ?? lstatSync)) return null;
  return Buffer.from((deps.readFile ?? readFileSync)(file));
};

const restoreKept = ({ root, rel, kept, deps }) => {
  const file = join(root, rel);
  const leaf = lstatNoFollow(file, deps.lstat ?? lstatSync);
  if (kept === null) {
    if (!leaf) return false;
    (deps.rm ?? rmSync)(file, { force: true });
    return true;
  }
  if (leaf?.isFile() && Buffer.from((deps.readFile ?? readFileSync)(file)).equals(kept)) return false;
  writeDocsAiFileAtomic(root, rel, kept, deps);
  return true;
};

export const restoreFile = ({ root, rel, kept, deps = {} }) => {
  const before = kept === null ? 'its absence' : 'its bytes';
  try {
    return { ok: true, line: restoreKept({ root, rel, kept, deps }) ? `${rel}: restored to ${before} before this run` : null };
  } catch (error) {
    return { ok: false, line: `${rel}: restore to ${before} before this run failed (${error.code ?? error.message}); it stands as the failed step left it` };
  }
};

export const readLintFamilyPaths = () => readFamily(LINT_MIRROR)
  .filter((entry) => entry.role === DEPLOYED_ROLE && [KIT_LINT_GATE_ID, PLUGIN_MODULE].includes(entry.module))
  .map(({ path }) => path);

const hashInput = (input) => createHash(HASH_ALGORITHM).update(JSON.stringify(input)).digest(HASH_ENCODING);
export const readMirrorBytes = (path, deps) => (deps.readFile ?? readFileSync)(join(LINT_MIRROR, path));

const PLACING_STEP = "the kit upgrade places the kit's lint files where the kit's enforcement scripts stand; "
  + 'where this project declined them, deploying those scripts is your own step';
const describeMismatch = (file, cause) => `${file}: ${cause}; ${PLACING_STEP}`;

const compareDeployedFile = (root, path, deps) => {
  const file = join(root, KIT_FOLDER, path);
  try {
    const expected = readMirrorBytes(path, deps);
    if (!(deps.stat ?? statSync)(file).isFile()) return describeMismatch(file, 'not a regular file');
    const deployed = (deps.readFile ?? readFileSync)(file);
    return Buffer.from(expected).equals(Buffer.from(deployed)) ? null : describeMismatch(file, 'differs from the kit mirror');
  } catch (error) {
    return describeMismatch(file, error.message);
  }
};

export const checkLintDeployment = (root, deps = {}) => {
  try {
    return (deps.readLintFamilyPaths ?? readLintFamilyPaths)().map((path) => compareDeployedFile(root, path, deps)).find(Boolean) ?? null;
  } catch (error) {
    return describeMismatch(root, error.message);
  }
};

const getRulePath = (id) => `${PLUGIN_MODULE}/${id.slice(PLUGIN_PREFIX.length)}${RULE_EXTENSION}`;
export const getRuleIds = (layers) => [...new Set(layers.flatMap(({ rules }) => Object.keys(rules)))];

const hashSharedFiles = (paths, pluginPaths, deps) => hashInput(paths
  .filter((path) => ![join(KIT_LINT_GATE_ID, TABLE_FILE), join(KIT_LINT_GATE_ID, PINS_FILE), ...pluginPaths].includes(path))
  .map((path) => [path, readMirrorBytes(path, deps)]));

const selectVersions = (id, { versions, hasTs }) => versions.filter(({ name }) =>
  name === ESLINT || (hasTs && [TYPESCRIPT, TYPESCRIPT_ESLINT].includes(name)) ||
  (id.startsWith(IMPORT_PREFIX) && (name === IMPORT_PLUGIN || (hasTs && name === IMPORT_RESOLVER))))
  .map(({ name, installed }) => [name, installed ?? ABSENT]);

const selectLayers = (id, layers) => layers.filter(({ rules }) => Object.hasOwn(rules, id))
  .map(({ rules, ...layer }) => ({ ...layer, setting: rules[id] }));

export const fingerprintIds = ({ versions, runFiles, deps = {} }) => {
  const layers = deps.ruleLayers ?? RULE_LAYERS;
  const replacementPairs = Object.entries(deps.replacedIds ?? REPLACED_IDS);
  const ids = getRuleIds(layers);
  const paths = readLintFamilyPaths();
  const pluginPaths = getRuleIds(RULE_LAYERS).filter((id) => id.startsWith(PLUGIN_PREFIX)).map(getRulePath);
  const shared = hashSharedFiles(paths, pluginPaths, deps);
  const hasTs = hasTypeScript(runFiles);
  const linterOptions = deps.linterOptions ?? LINTER_OPTIONS;
  return Object.fromEntries(ids.map((id) => {
    const ownRule = id.startsWith(PLUGIN_PREFIX) ? readMirrorBytes(getRulePath(id), deps) : null;
    const entries = selectLayers(id, layers);
    const pairs = replacementPairs.filter((pair) => pair.includes(id));
    const packages = selectVersions(id, { versions, hasTs });
    return [id, hashInput({ id, entries, pairs, ownRule, shared, linterOptions, packages })];
  }));
};

export const changedIds = (record, fingerprints) => Object.keys(fingerprints).filter((id) => record.checked[id] !== fingerprints[id]);
export const removedIds = (record, fingerprints) => Object.keys(record.checked).filter((id) => !Object.hasOwn(fingerprints, id));
