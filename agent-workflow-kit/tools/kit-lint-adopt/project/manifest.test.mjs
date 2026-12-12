import assert from 'node:assert/strict';
import { mkdirSync, symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { NODE_MODULES, PACKAGE_JSON } from '../../../references/scripts/shared/index.mjs';
import { ABSENT_STATE as ABSENT, READ_STATE as READ, createRoot, createModuleTest, write, writeInstalled, INVALID_JSON,
  NPM_FIELD, WORKSPACE_PATTERN, selectFirstPin, assertStop, linkManifest, placeManifestDirectory, writeManifest,
  DEPENDENCIES, DEVELOPMENT_DEPENDENCIES, MANIFEST_TARGET, refuseAccess, PACKAGE_MANAGER, assertNamedCause,
  accessErrorPattern, FIRST_INDEX, JSON_PATTERN, NON_TEXT_FIXTURE,
  OBJECT_PATTERN, TEXT_OR_STRING_PATTERN
} from '../project-harness.test.mjs';

const testManifest = createModuleTest(() => import('./manifest.mjs'));
const NOT_REGULAR_PATTERN = /not a regular file|EISDIR/i;
const VERSION_TEXT_PATTERN = /version.*(?:text|string)/i;
const REMAINING_KEYS_START_INDEX = 1;
const TEXT_CANDIDATE = 'text';
const WORKSPACES = 'workspaces';
const PACKAGE_NAME = 'fixture-package';
const VERSION = '1.2.3';
const DEVELOPMENT_ONLY = 'development-only';
const DEVELOPMENT_VERSION = '^2.0.0';
const placeDirectory = (file) => mkdirSync(file, { recursive: true });
const placeLink = (root, file) => {
  const target = write(root, { path: MANIFEST_TARGET, body: { version: VERSION } });
  mkdirSync(dirname(file), { recursive: true });
  symlinkSync(target, file);
};
const placeProjectBody = (body) => (root) => {
  writeManifest(root, body);
  return {};
};
const placeProjectDirectory = (root) => { placeManifestDirectory(root); return {}; };
const placeProjectLink = (root) => { linkManifest(root); return {}; };
const placeUnreadableProject = (root) => {
  writeManifest(root);
  return { readFile: refuseAccess };
};
const manifestRefusals = [
  ['a link', placeProjectLink, /link|not a regular/i],
  ['a directory', placeProjectDirectory, NOT_REGULAR_PATTERN],
  ['an unreadable file', placeUnreadableProject, accessErrorPattern],
  ['non-JSON text', placeProjectBody(INVALID_JSON), JSON_PATTERN],
  ['a non-object top level', placeProjectBody([]), OBJECT_PATTERN],
  ...[DEPENDENCIES, DEVELOPMENT_DEPENDENCIES].flatMap((section) => [
    [`${section} not an object`, placeProjectBody({ [section]: [] }), OBJECT_PATTERN, [section]],
    [`${section} with a non-text version`, placeProjectBody({ [section]: { [PACKAGE_NAME]: NON_TEXT_FIXTURE } }), TEXT_OR_STRING_PATTERN, [section, PACKAGE_NAME]],
  ]),
  ['packageManager not text', placeProjectBody({ [PACKAGE_MANAGER]: NON_TEXT_FIXTURE }), TEXT_OR_STRING_PATTERN, [PACKAGE_MANAGER]],
  ['workspaces neither a list nor an object', placeProjectBody({ [WORKSPACES]: true }), /list|array|object/i, [WORKSPACES]],
];

describe('spec:kit-lint-adopt/S24 the project manifest is absent, read and frozen, or stopped by file, key and cause', () => {
  it('answers absent where package.json has no entry', testManifest(({ readProjectManifest }, context) => {
    assert.deepEqual(readProjectManifest({ root: createRoot(context) }), { state: ABSENT });
  }));

  for (const workspaces of [[WORKSPACE_PATTERN], { packages: [WORKSPACE_PATTERN] }]) {
    it(`reads and freezes a valid manifest with workspaces ${JSON.stringify(workspaces)}`, testManifest(({ readProjectManifest }, context) => {
      const root = createRoot(context);
      const manifest = { dependencies: { [PACKAGE_NAME]: VERSION }, devDependencies: { [PACKAGE_NAME]: DEVELOPMENT_VERSION }, packageManager: NPM_FIELD, workspaces };
      writeManifest(root, manifest);
      const answer = readProjectManifest({ root });
      assert.deepEqual(answer, { state: READ, manifest });
      assert.ok(Object.isFrozen(answer.manifest));
    }));
  }

  for (const [label, prepare, cause, keys = []] of manifestRefusals) {
    it(`stops on ${label} in package.json naming its cause`, testManifest(({ readProjectManifest }, context) => {
      const root = createRoot(context);
      const seams = prepare(root);
      const answer = readProjectManifest({ root, seams });
      assertStop(answer, { file: join(root, PACKAGE_JSON), key: keys[FIRST_INDEX], cause });
      for (const key of keys.slice(REMAINING_KEYS_START_INDEX)) assert.ok(answer.stop.includes(key), answer.stop);
    }));
  }
});

it('reads declarations with dependencies winning over devDependencies', testManifest(({ readDeclarations }) => {
  assert.deepEqual(readDeclarations({ dependencies: { [PACKAGE_NAME]: VERSION }, devDependencies: { [PACKAGE_NAME]: DEVELOPMENT_VERSION, [DEVELOPMENT_ONLY]: DEVELOPMENT_VERSION } }), {
    [PACKAGE_NAME]: VERSION, [DEVELOPMENT_ONLY]: DEVELOPMENT_VERSION,
  });
}));

for (const [label, candidate, expected] of [['object', {}, true], ['array', [], false], ['null', null, false], ['string', TEXT_CANDIDATE, false]]) {
  it(`isPlainObject classifies ${label}`, testManifest(({ isPlainObject }) => {
    assert.equal(isPlainObject(candidate), expected);
  }));
}

const installedName = selectFirstPin().name;
const installedPath = join(NODE_MODULES, installedName, PACKAGE_JSON);
const placeInstalledBody = (body) => (root) => {
  write(root, { path: installedPath, body });
  return {};
};
const installedCases = [
  ['no entry', () => ({}), undefined],
  ['a package directory without its manifest', (root) => { placeDirectory(join(root, NODE_MODULES, installedName)); return {}; }, undefined],
  ['a regular manifest', (root) => { writeInstalled(root, { name: installedName, version: VERSION }); return {}; }, VERSION],
  ['a linked manifest', (root) => { placeLink(root, join(root, installedPath)); return {}; }, VERSION],
];
for (const [label, prepare, expected] of installedCases) {
  it(`readInstalledVersion reads ${label}`, testManifest(({ readInstalledVersion }, context) => {
    const root = createRoot(context);
    assert.equal(readInstalledVersion({ root, name: installedName, seams: prepare(root) }), expected);
  }));
}

const installedRefusals = [
  ['an unreadable installed manifest', (root) => { writeInstalled(root, { name: installedName, version: VERSION }); return { readFile: refuseAccess }; }, accessErrorPattern],
  ['a directory at the installed manifest', (root) => { placeDirectory(join(root, installedPath)); return {}; }, NOT_REGULAR_PATTERN],
  ['non-JSON text', placeInstalledBody(INVALID_JSON), JSON_PATTERN],
  ['a non-object top level', placeInstalledBody([]), OBJECT_PATTERN],
  ['no version', placeInstalledBody({}), VERSION_TEXT_PATTERN],
  ['a non-text version', placeInstalledBody({ version: NON_TEXT_FIXTURE }), VERSION_TEXT_PATTERN],
];
for (const [label, prepare, cause] of installedRefusals) {
  it(`readInstalledVersion stops on ${label} naming the file and cause`, testManifest(({ readInstalledVersion }, context) => {
    const root = createRoot(context);
    const seams = prepare(root);
    assert.throws(() => readInstalledVersion({ root, name: installedName, seams }), (error) => {
      assertNamedCause(error.message, { file: join(root, installedPath), cause });
      return true;
    });
  }));
}
