import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { NODE_MODULES } from '../../../references/scripts/shared/index.mjs';
import { readPins } from '../../../references/scripts/kit-lint/index.mjs';
import {
  INSTALL_COMMANDS, MOVABLE_VERSION, UNSUPPORTED_VERSION, STOPPED_STATE, composeExpectedInstallLine, createCheckedManifest, createRoot,
  selectAllScopePins, createModuleTest, FITS, MISSING, NONE, NPM, MOVABLE, UNSUPPORTED, createReadyLayout, createPinAnswer,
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
  [ESLINT_PACKAGE]: { needed: true, installed: MOVABLE_VERSION, state: MOVABLE },
  [IMPORT_PACKAGE]: { needed: true, installed: undefined, state: MISSING },
  [TYPESCRIPT_ESLINT_PACKAGE]: { needed: false, installed: MOVABLE_VERSION, state: MOVABLE },
  [RESOLVER_PACKAGE]: { needed: true, installed: UNSUPPORTED_VERSION, state: UNSUPPORTED },
  [TYPESCRIPT_PACKAGE]: { needed: false, installed: undefined, state: MISSING },
});
const createMixedPins = () => readPins().map((pin) => createPinAnswer(pin, pinStates[pin.name]));
const selectStateInput = (state) => state === undefined ? {} : { state };
const selectExpectedPins = (pins, { state, mixed }) => {
  if (state === MOVABLE) return pins.filter(({ name }) => name === ESLINT_PACKAGE);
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
const prepareUnsupportedState = (root) => ({
  pins: createMixedPins(), manifest: createCheckedManifest(root, {}), layout: createReadyLayout(NPM), state: UNSUPPORTED,
  expected: { state: STOPPED_STATE }, patterns: [new RegExp(UNSUPPORTED)],
});
const managerCases = Object.keys(INSTALL_COMMANDS).flatMap((packageManager) => [false, true].map((workspaceRoot) => {
  const movePins = workspaceRoot && packageManager !== NPM;
  const state = movePins ? MOVABLE : undefined;
  return [`prints the exact ${packageManager} ${state ?? MISSING} install line (workspace: ${workspaceRoot})`,
    (root) => prepareLine(root, { packageManager, workspaceRoot, state, mixed: movePins })];
}));
const declarationCases = [undefined, MOVABLE].flatMap((state) => [
  [`stops on a declared missing pin (state: ${state ?? 'default'})`, (root) => prepareDeclaredMissing(root, state)],
  ...[DEPENDENCIES, DEVELOPMENT_DEPENDENCIES].map((section) => [
    `stops when ${section} stand without node_modules (state: ${state ?? 'default'})`, (root) => prepareMissingModules(root, { section, state }),
  ]),
]);
const installCases = [
  ...managerCases,
  ['prints the exact npm movable line', (root) => prepareLine(root, { packageManager: NPM, workspaceRoot: false, state: MOVABLE, mixed: true })],
  ...declarationCases,
  ['selects only the needed missing pin with explicit missing state', (root) => prepareLine(root, { packageManager: NPM, workspaceRoot: false, state: MISSING, mixed: true })],
  ['selects only the needed missing pin with default state', (root) => prepareLine(root, { packageManager: NPM, workspaceRoot: false, mixed: true })],
  ['returns none when no needed missing pin remains', (root) => prepareNoPins(root, undefined)],
  ['returns none when no needed movable pin remains', (root) => prepareNoPins(root, MOVABLE)],
  ['stops without a line when unsupported is requested as an install state', prepareUnsupportedState],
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
