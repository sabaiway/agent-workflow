import { lstatSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { NODE_MODULES, PACKAGE_JSON } from '../../../references/scripts/shared/index.mjs';
import { lstatNoFollow } from '../../atomic-write.mjs';

export const PROJECT_STATES = Object.freeze({ absent: 'absent', read: 'read', stopped: 'stopped', ready: 'ready' });
export const DEPENDENCY_SECTIONS = Object.freeze({ dependencies: 'dependencies', developmentDependencies: 'devDependencies' });
const OBJECT_TYPE = 'object';
export const STRING_TYPE = 'string';
export const UTF8 = 'utf8';
export const NOT_REGULAR = 'not a regular file';
export const MISSING_ENTRY = 'ENOENT';
const OBJECT_REQUIRED = 'must be an object';
const STRING_REQUIRED = 'must be a string';

export const describeReadFailure = (file, error) => `${file}: cannot read (${error.code ?? error.message})`;
export const describeCannotBeRead = (relativePath, error) => `${relativePath}: cannot be read (${error.code ?? error.message})`;

export const isPlainObject = (candidate) => candidate !== null && typeof candidate === OBJECT_TYPE && !Array.isArray(candidate);

const readManifestText = ({ file, followLinks, seams }) => {
  try {
    const leaf = lstatNoFollow(file, seams.lstat ?? lstatSync);
    if (!leaf) return undefined;
    const target = followLinks && leaf.isSymbolicLink() ? (seams.stat ?? statSync)(file) : leaf;
    if (!target.isFile()) throw new Error(NOT_REGULAR);
    return (seams.readFile ?? readFileSync)(file, UTF8);
  } catch (error) {
    throw new Error(describeReadFailure(file, error));
  }
};

const readManifestDocument = ({ file, followLinks, seams }) => {
  const content = readManifestText({ file, followLinks, seams });
  if (content === undefined) return undefined;
  const document = (() => {
    try {
      return JSON.parse(content);
    } catch (error) {
      throw new Error(`${file}: not JSON (${error.message})`);
    }
  })();
  if (!isPlainObject(document)) throw new Error(`${file}: ${OBJECT_REQUIRED}`);
  return document;
};

const checkDependencySection = ({ file, manifest }, section) => {
  if (!Object.hasOwn(manifest, section)) return;
  const declarations = manifest[section];
  if (!isPlainObject(declarations)) throw new Error(`${file}: ${section}: ${OBJECT_REQUIRED}`);
  const invalidName = Object.keys(declarations).find((name) => typeof declarations[name] !== STRING_TYPE);
  if (invalidName !== undefined) throw new Error(`${file}: ${section}.${invalidName}: ${STRING_REQUIRED}`);
};

const checkProjectManifest = (file, manifest) => {
  Object.values(DEPENDENCY_SECTIONS).forEach((section) => checkDependencySection({ file, manifest }, section));
  if (manifest.packageManager !== undefined && typeof manifest.packageManager !== STRING_TYPE) throw new Error(`${file}: packageManager: ${STRING_REQUIRED}`);
  if (manifest.workspaces !== undefined && !Array.isArray(manifest.workspaces) && !isPlainObject(manifest.workspaces)) {
    throw new Error(`${file}: workspaces: must be a list or an object`);
  }
};

export const readProjectManifest = ({ root, seams = {} }) => {
  const file = join(root, PACKAGE_JSON);
  try {
    const manifest = readManifestDocument({ file, followLinks: false, seams });
    if (manifest === undefined) return { state: PROJECT_STATES.absent };
    checkProjectManifest(file, manifest);
    return { state: PROJECT_STATES.read, manifest: Object.freeze(manifest) };
  } catch (error) {
    return { state: PROJECT_STATES.stopped, stop: error.message };
  }
};

export const readCheckedManifest = ({ root, manifest }) => {
  switch (manifest.state) {
    case PROJECT_STATES.absent: return undefined;
    case PROJECT_STATES.read: return manifest.manifest;
    case PROJECT_STATES.stopped: throw new Error(manifest.stop);
    default: throw new Error(`${join(root, PACKAGE_JSON)}: unknown manifest state ${manifest.state}`);
  }
};

export const readDeclarations = (manifest) => Object.fromEntries(Object.values(DEPENDENCY_SECTIONS).toReversed()
  .flatMap((section) => Object.entries(manifest?.[section] ?? {})));

export const readInstalledVersion = ({ root, name, seams = {} }) => {
  const file = join(root, NODE_MODULES, name, PACKAGE_JSON);
  const manifest = readManifestDocument({ file, followLinks: true, seams });
  if (manifest === undefined) return undefined;
  if (typeof manifest.version !== STRING_TYPE) throw new Error(`${file}: version ${STRING_REQUIRED}`);
  return manifest.version;
};
