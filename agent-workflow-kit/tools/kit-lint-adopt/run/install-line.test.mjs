import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { NODE_MODULES } from '../../../references/scripts/shared/index.mjs';
import { readPins } from '../../../references/scripts/kit-lint/index.mjs';
import {
  INSTALL_COMMANDS, OUTSIDE_VERSION, STOPPED_STATE, composeExpectedInstallLine, createCheckedManifest, createRoot,
  selectAllScopePins, createModuleTest, FITS, MISSING, NONE, NPM, OUTSIDE, createReadyLayout, createPinAnswer,
  ESLINT_PACKAGE, IMPORT_PACKAGE, RESOLVER_PACKAGE, TYPESCRIPT_ESLINT_PACKAGE, TYPESCRIPT_PACKAGE, DEPENDENCIES,
  DEVELOPMENT_DEPENDENCIES, refuseAccess, FIXTURE_NAME,
  accessErrorPattern, OWN_INSTALL_PATTERN
} from '../project-harness.test.mjs';
import { recordSpawn } from '../spawn-harness.test.mjs';

const testInstallLine = createModuleTest(() => import('./install-line.mjs'));
const LINE = 'line';
const DECLARED_RANGE = '^1.0.0';
const STOP = 'Yarn 2 layout';
const createMissingPins = () => selectAllScopePins().map((pin) => createPinAnswer(pin, { installed: undefined, state: MISSING }));
const pinStates = Object.freeze({
  [ESLINT_PACKAGE]: { needed: true, installed: OUTSIDE_VERSION, state: OUTSIDE },
  [IMPORT_PACKAGE]: { needed: true, installed: undefined, state: MISSING },
  [TYPESCRIPT_ESLINT_PACKAGE]: { needed: false, installed: OUTSIDE_VERSION, state: OUTSIDE },
  [RESOLVER_PACKAGE]: { needed: true, installed: OUTSIDE_VERSION, state: OUTSIDE },
  [TYPESCRIPT_PACKAGE]: { needed: false, installed: undefined, state: MISSING },
});
const createMixedPins = () => readPins().map((pin) => createPinAnswer(pin, pinStates[pin.name]));
const selectStateInput = (state) => state === undefined ? {} : { state };
const selectExpectedPins = (pins, { state, mixed }) => {
  if (state === OUTSIDE) return pins.filter(({ name }) => [ESLINT_PACKAGE, RESOLVER_PACKAGE].includes(name));
  return mixed ? pins.filter(({ name }) => name === IMPORT_PACKAGE) : pins;
};
const prepareLine = (root, { packageManager, workspaceRoot, state, mixed }) => {
  const pins = mixed ? createMixedPins() : createMissingPins();
  const selected = selectExpectedPins(pins, { state, mixed });
  const manifest = createCheckedManifest(root, {});
  const layout = createReadyLayout(packageManager, workspaceRoot);
  return { pins, manifest, layout, ...selectStateInput(state), expected: { state: LINE, line: composeExpectedInstallLine({ packageManager, workspaceRoot, pins: selected }) } };
};
const prepareDeclaredMissing = (root, state) => {
  const pins = createMixedPins();
  const declared = pins.find(({ name }) => name === IMPORT_PACKAGE);
  const manifest = createCheckedManifest(root, { devDependencies: { [declared.name]: declared.version } });
  mkdirSync(join(root, NODE_MODULES));
  return { pins: pins.map((pin) => pin === declared ? { ...pin, declared: declared.version } : pin), manifest, layout: createReadyLayout(NPM), ...selectStateInput(state),
    expected: { state: STOPPED_STATE }, patterns: [new RegExp(declared.name), OWN_INSTALL_PATTERN] };
};
const prepareMissingModules = (root, { section, state }) => ({
  pins: createMixedPins(), manifest: createCheckedManifest(root, { [section]: { [FIXTURE_NAME]: DECLARED_RANGE } }), layout: createReadyLayout(NPM), ...selectStateInput(state),
  expected: { state: STOPPED_STATE }, patterns: [OWN_INSTALL_PATTERN],
});
const prepareStoppedLayout = (root) => ({
  pins: createMissingPins(), manifest: createCheckedManifest(root, {}), layout: { state: STOPPED_STATE, stop: STOP },
  expected: { state: STOPPED_STATE }, patterns: [new RegExp(STOP)],
});
const prepareUnreadableModules = (root) => ({
  ...prepareMissingModules(root, { section: DEPENDENCIES }),
  seams: { stat: refuseAccess }, patterns: [accessErrorPattern],
});
const prepareNoPins = (root, state) => ({
  pins: createMixedPins().map((pin) => ({ ...pin, installed: pin.version, state: FITS })),
  manifest: createCheckedManifest(root, {}), layout: createReadyLayout(NPM), ...selectStateInput(state), expected: { state: NONE },
});
const managerCases = Object.keys(INSTALL_COMMANDS).flatMap((packageManager) => [false, true].map((workspaceRoot) => {
  const outside = workspaceRoot && packageManager !== NPM;
  const state = outside ? OUTSIDE : undefined;
  return [`prints the exact ${packageManager} ${state ?? MISSING} install line (workspace: ${workspaceRoot})`,
    (root) => prepareLine(root, { packageManager, workspaceRoot, state, mixed: outside })];
}));
const declarationCases = [undefined, OUTSIDE].flatMap((state) => [
  [`stops on a declared missing pin (state: ${state ?? 'default'})`, (root) => prepareDeclaredMissing(root, state)],
  ...[DEPENDENCIES, DEVELOPMENT_DEPENDENCIES].map((section) => [
    `stops when ${section} stand without node_modules (state: ${state ?? 'default'})`, (root) => prepareMissingModules(root, { section, state }),
  ]),
]);
const installCases = [
  ...managerCases,
  ['prints the exact npm outside line', (root) => prepareLine(root, { packageManager: NPM, workspaceRoot: false, state: OUTSIDE, mixed: true })],
  ...declarationCases,
  ['selects only the needed missing pin with explicit missing state', (root) => prepareLine(root, { packageManager: NPM, workspaceRoot: false, state: MISSING, mixed: true })],
  ['selects only the needed missing pin with default state', (root) => prepareLine(root, { packageManager: NPM, workspaceRoot: false, mixed: true })],
  ['returns none when no needed missing pin remains', (root) => prepareNoPins(root, undefined)],
  ['returns none when no needed outside pin remains', (root) => prepareNoPins(root, OUTSIDE)],
  ['prints no line on a stopped layout', prepareStoppedLayout],
  ['names the cause when node_modules cannot be read', prepareUnreadableModules],
];

describe('spec:kit-lint-adopt/S22 composeInstallLine selects the needed pins and names the project install stops', () => {
  for (const [label, prepare] of installCases) {
    it(label, testInstallLine(({ composeInstallLine }, context) => {
      const root = createRoot(context);
      const { expected, patterns = [], seams = {}, ...input } = prepare(root);
      const { calls, spawnSync } = recordSpawn();
      const answer = composeInstallLine({ root, ...input, seams: { spawnSync, ...seams } });
      assert.deepEqual(calls, []);
      if (expected.state !== STOPPED_STATE) return assert.deepEqual(answer, expected);
      assert.equal(answer.state, STOPPED_STATE);
      assert.equal(answer.line, undefined);
      for (const pattern of patterns) assert.match(answer.stop, pattern);
    }));
  }
});
