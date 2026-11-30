import { lstatSync, readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { BUN_LOCK, BUN_LOCKB, NODE_MODULES, PACKAGE_JSON, PNPM_WORKSPACE } from '../../references/scripts/shared/index.mjs';
import { EXTENSIONS, readPins } from '../../references/scripts/kit-lint/index.mjs';
import { detectPackageManager } from '../package-manager.mjs';
import { lstatNoFollow } from '../atomic-write.mjs';

const MISSING = 'missing';
const FITS = 'fits';
const OUTSIDE = 'outside';
export const VERSION_STATES = Object.freeze([MISSING, FITS, OUTSIDE]);
const ALL_SCOPE = 'all';
const TS_EXTENSION_COUNT = 4;
const TS_EXTENSIONS = Object.freeze(EXTENSIONS.slice(-TS_EXTENSION_COUNT));
const EXACT_VERSION = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u;
const CARET_PREFIX = '^';
const YARN_MODERN = /^yarn@(\d+)/u;
const FIRST_MODERN_YARN = 2;
const YARN_CONFIG = '.yarnrc.yml';
const PLUG_AND_PLAY = '.pnp.cjs';
const WORKSPACES_KEY = 'workspaces';
const UTF8 = 'utf8';
const DEFAULT_MANAGER = 'npm';
const SUPPORTED_MANAGERS = Object.freeze([DEFAULT_MANAGER, 'pnpm', 'yarn']);
export const DEPENDENCIES_SECTION = 'dependencies';
const DEVELOPMENT_DEPENDENCIES_SECTION = 'devDependencies';

export const hasTypeScript = (runFiles) => runFiles.files.some((file) => TS_EXTENSIONS.includes(extname(file)));

export const isObject = (document) => document !== null && typeof document === 'object' && !Array.isArray(document);

const readManifest = (file, deps) => {
  const content = (() => {
    try {
      const leaf = lstatNoFollow(file, deps.lstat ?? lstatSync);
      if (!leaf) return undefined;
      const target = leaf.isSymbolicLink() ? (deps.stat ?? statSync)(file) : leaf;
      if (!target.isFile()) throw new Error('not a regular file');
      return (deps.readFile ?? readFileSync)(file, UTF8);
    } catch (error) {
      throw new Error(`${file}: cannot read (${error.code ?? error.message})`);
    }
  })();
  if (content === undefined) return undefined;
  const document = (() => {
    try {
      return JSON.parse(content);
    } catch (error) {
      throw new Error(`${file}: not JSON (${error.message})`);
    }
  })();
  if (!isObject(document)) throw new Error(`${file}: must be an object`);
  return document;
};

export const readProjectManifest = (root, deps = {}) => readManifest(join(root, PACKAGE_JSON), deps);

export const readDeclarations = (manifest) => ({ ...manifest?.devDependencies, ...manifest?.dependencies });

const readSection = (manifest, name) => {
  if (Object.hasOwn(manifest?.dependencies ?? {}, name)) return DEPENDENCIES_SECTION;
  if (Object.hasOwn(manifest?.devDependencies ?? {}, name)) return DEVELOPMENT_DEPENDENCIES_SECTION;
  return null;
};

const readInstalled = ({ root, name, deps }) => {
  const file = join(root, NODE_MODULES, name, PACKAGE_JSON);
  const manifest = readManifest(file, deps);
  if (manifest === undefined) return null;
  if (typeof manifest.version !== 'string') throw new Error(`${file}: version must be a string`);
  return manifest.version;
};

const satisfiesRange = (version, range) => {
  if (!EXACT_VERSION.test(version)) return false;
  const [major, minor, patch] = version.split('.').map(BigInt);
  const [floorMajor, floorMinor, floorPatch] = range.slice(CARET_PREFIX.length).split('.').map(BigInt);
  return major === floorMajor && (minor > floorMinor || (minor === floorMinor && patch >= floorPatch));
};

const classifyVersion = (installed, range) => {
  if (installed === null) return MISSING;
  return satisfiesRange(installed, range) ? FITS : OUTSIDE;
};

export const readVersions = ({ root, runFiles, deps = {} }) => {
  try {
    const manifest = readProjectManifest(root, deps);
    const declarations = readDeclarations(manifest);
    const hasTypeScriptFiles = hasTypeScript(runFiles);
    const pins = readPins().map((pin) => {
      const installed = readInstalled({ root, name: pin.name, deps });
      const declared = Object.hasOwn(declarations, pin.name) ? declarations[pin.name] : null;
      const section = readSection(manifest, pin.name);
      return { ...pin, needed: pin.scope === ALL_SCOPE || hasTypeScriptFiles, declared, section, installed, state: classifyVersion(installed, pin.range) };
    });
    return { pins };
  } catch (error) {
    return { stop: error.message };
  }
};

const inspectLayout = ({ root, manifest, deps }) => {
  const exists = deps.exists ?? existsSync;
  const yarnMajor = Number(YARN_MODERN.exec(manifest?.packageManager)?.[1]);
  if (exists(join(root, YARN_CONFIG))) return `${join(root, YARN_CONFIG)}: Yarn 2 or later layout is not supported`;
  if (yarnMajor >= FIRST_MODERN_YARN) return `${join(root, PACKAGE_JSON)}: Yarn 2 or later layout is not supported`;
  if (exists(join(root, PLUG_AND_PLAY))) return `${join(root, PLUG_AND_PLAY)}: Plug'n'Play layout is not supported`;
  const bunLock = [BUN_LOCK, BUN_LOCKB].find((file) => exists(join(root, file)));
  if (bunLock) return `${join(root, bunLock)}: bun layout is not supported`;
  const named = typeof manifest?.packageManager === 'string' ? manifest.packageManager.split('@')[0] : null;
  if (named !== null && !SUPPORTED_MANAGERS.includes(named)) return `${join(root, PACKAGE_JSON)}: packageManager ${named} is not supported`;
  return null;
};

export const readLayout = ({ root, deps = {} }) => {
  try {
    const manifest = readProjectManifest(root, deps);
    const pm = detectPackageManager(root, deps);
    const exists = deps.exists ?? existsSync;
    const workspaceRoot = exists(join(root, PNPM_WORKSPACE)) || Object.hasOwn(manifest ?? {}, WORKSPACES_KEY);
    return { pm, workspaceRoot, stop: inspectLayout({ root, manifest, deps }) };
  } catch (error) {
    return { pm: DEFAULT_MANAGER, workspaceRoot: false, stop: error.message };
  }
};
