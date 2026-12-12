import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as kitLint from '../../../references/scripts/kit-lint/index.mjs';
import {
  READ_STATE as READ, breakInstalledManifest, createCheckedManifest, createRoot, createRunFiles, incrementPatchVersion,
  createModuleTest, writeInstalled, ALL_SCOPE, DEFAULT_SOURCE, FITS, MISSING, OUTSIDE, TYPESCRIPT_SOURCE,
  TYPESCRIPT_SCOPE, createPinAnswer, parseVersion, DEPENDENCIES, DEVELOPMENT_DEPENDENCIES, assertStop,
  describeInstalledStop, describeOutsideFacts, selectFirstPin, selectImportPin,
  FIRST_INDEX, VERSION_PART_STEP, VERSION_SEPARATOR
} from '../project-harness.test.mjs';


const testVersions = createModuleTest(() => import('./versions.mjs'));
const JS_FILES = Object.freeze([DEFAULT_SOURCE]);
const TS_FILES = Object.freeze([TYPESCRIPT_SOURCE]);
const VERSION_STATES = Object.freeze({ missing: MISSING, fits: FITS, outside: OUTSIDE });
const DEVELOPMENT_RANGE = '^1.0.0';
const DEPENDENCY_RANGE = '^2.0.0';
const RANGE_VERSION_START_INDEX = 1;
const ZERO_VERSION_PART = 0;
const selectFloor = (pin) => pin.range.slice(RANGE_VERSION_START_INDEX);
const selectBelowFloor = (pin) => {
  const [major, minor, patch] = parseVersion(selectFloor(pin));
  if (patch > ZERO_VERSION_PART) return [major, minor, patch - VERSION_PART_STEP].join(VERSION_SEPARATOR);
  if (minor > ZERO_VERSION_PART) return [major, minor - VERSION_PART_STEP, ZERO_VERSION_PART].join(VERSION_SEPARATOR);
  return [major - VERSION_PART_STEP, ZERO_VERSION_PART, ZERO_VERSION_PART].join(VERSION_SEPARATOR);
};
const selectVersionAtMajorOffset = (pin, offset) => {
  const major = parseVersion(selectFloor(pin))[FIRST_INDEX];
  return [major + offset, ZERO_VERSION_PART, ZERO_VERSION_PART].join(VERSION_SEPARATOR);
};
const selectBelowMajor = (pin) => selectVersionAtMajorOffset(pin, -VERSION_PART_STEP);
const selectAboveMajor = (pin) => selectVersionAtMajorOffset(pin, VERSION_PART_STEP);
const pinCases = [
  [MISSING, MISSING, () => undefined],
  [FITS, 'floor', selectFloor],
  [FITS, 'inside', (pin) => incrementPatchVersion(pin.version)],
  [OUTSIDE, 'below floor', selectBelowFloor],
  [OUTSIDE, 'below', selectBelowMajor],
  [OUTSIDE, 'above', selectAboveMajor],
  [OUTSIDE, 'not exact', (pin) => pin.range],
];
const declarationCases = [
  [DEVELOPMENT_DEPENDENCIES, (name) => ({ devDependencies: { [name]: DEVELOPMENT_RANGE } }), DEVELOPMENT_RANGE, DEVELOPMENT_DEPENDENCIES],
  [DEPENDENCIES, (name) => ({ dependencies: { [name]: DEPENDENCY_RANGE } }), DEPENDENCY_RANGE, DEPENDENCIES],
  ['both sections', (name) => ({ devDependencies: { [name]: DEVELOPMENT_RANGE }, dependencies: { [name]: DEPENDENCY_RANGE } }), DEPENDENCY_RANGE, DEPENDENCIES],
  ['neither section', () => ({}), undefined, undefined],
];

describe('spec:kit-lint-adopt/S3 readVersions classifies each pin in order over the checked manifest and describes needed outside pins', () => {
  it('exports a frozen record of the three version states', testVersions(({ VERSION_STATES: states }) => {
    assert.deepEqual(states, VERSION_STATES);
    assert.ok(Object.isFrozen(states));
  }));

  it('reports all missing pins in order with their declarations and scopes', testVersions(({ readVersions }, context) => {
    const root = createRoot(context);
    const pins = kitLint.readPins();
    const first = selectFirstPin();
    const second = selectImportPin();
    const manifest = createCheckedManifest(root, { dependencies: { [first.name]: first.range }, devDependencies: { [second.name]: second.version } });
    const declarations = { [first.name]: first.range, [second.name]: second.version };
    const declarationSections = { [first.name]: DEPENDENCIES, [second.name]: DEVELOPMENT_DEPENDENCIES };
    const expected = pins.map((pin) => createPinAnswer(pin, { needed: pin.scope === ALL_SCOPE, installed: undefined, declared: declarations[pin.name], section: declarationSections[pin.name], state: MISSING }));
    assert.deepEqual(readVersions({ root, manifest, runFiles: createRunFiles(JS_FILES) }), { state: READ, pins: expected });
  }));

  for (const [state, label, selectVersion] of pinCases) {
    it(`reads each installed pin: ${label}`, testVersions(({ readVersions, VERSION_STATES: states }, context) => {
      const root = createRoot(context);
      const manifest = createCheckedManifest(root, {});
      const expected = kitLint.readPins().map((pin) => {
        const installed = selectVersion(pin);
        if (installed !== undefined) writeInstalled(root, { name: pin.name, version: installed });
        return createPinAnswer(pin, { installed, state: states[state] });
      });
      assert.deepEqual(readVersions({ root, manifest, runFiles: createRunFiles(TS_FILES) }), { state: READ, pins: expected });
    }));
  }

  for (const [label, composeSections, declared, section] of declarationCases) {
    it(`reads the section of a name declared under ${label}`, testVersions(({ readVersions }, context) => {
      const root = createRoot(context);
      const pin = selectFirstPin();
      const manifest = createCheckedManifest(root, composeSections(pin.name));
      const answer = readVersions({ root, manifest, runFiles: createRunFiles(JS_FILES) });
      assert.equal(answer.state, READ);
      assert.equal(answer.pins[FIRST_INDEX].declared, declared);
      assert.equal(answer.pins[FIRST_INDEX].section, section);
    }));
  }

  it('relays the installed-manifest refusal as a stopped versions answer', testVersions(({ readVersions }, context) => {
    const root = createRoot(context);
    const manifest = createCheckedManifest(root, {});
    breakInstalledManifest(root);
    const answer = readVersions({ root, manifest, runFiles: createRunFiles(JS_FILES) });
    assertStop(answer, describeInstalledStop(root));
  }));

  for (const extension of kitLint.EXTENSIONS) {
    it(`needs the ts pins for ${extension} exactly when it is a TS extension`, testVersions(({ hasTypeScript }) => {
      const runFiles = createRunFiles([`src/one${extension}`]);
      const hasTypescriptFile = kitLint.TYPESCRIPT_EXTENSIONS.includes(extension);
      assert.equal(hasTypeScript(runFiles), hasTypescriptFile);
    }));
  }

  it('names every needed outside pin and excludes unneeded outside pins', testVersions(({ describeOutside }) => {
    const pins = kitLint.readPins().map((pin) => ({ ...pin, needed: pin.scope !== TYPESCRIPT_SCOPE, installed: selectAboveMajor(pin), state: OUTSIDE }));
    const neededPins = pins.filter((pin) => pin.needed);
    const notice = describeOutside(pins);
    for (const pin of neededPins) {
      for (const fact of describeOutsideFacts(pin, pin.installed)) assert.ok(notice.includes(fact), fact);
    }
    for (const pin of pins.filter((pin) => !pin.needed)) assert.ok(!notice.includes(pin.name), pin.name);
  }));

  for (const state of Object.keys(VERSION_STATES)) {
    it(`selectNeeded selects only needed ${state} pins`, testVersions(({ selectNeeded }) => {
      const pins = Object.keys(VERSION_STATES).flatMap((pinState) => [
        { state: pinState, needed: true }, { state: pinState, needed: false },
      ]);
      assert.deepEqual(selectNeeded(pins, state), [{ state, needed: true }]);
    }));
  }

  for (const [label, entries, expected] of [
    ['every needed pin fits', [[FITS, true], [FITS, true], [OUTSIDE, false]], true],
    ['a needed pin is missing', [[FITS, true], [MISSING, true]], false],
    ['a needed pin is outside', [[FITS, true], [OUTSIDE, true]], false],
    ['no pin is needed', [[MISSING, false], [OUTSIDE, false]], true],
  ]) {
    it(`hasEveryNeededFit answers when ${label}`, testVersions(({ hasEveryNeededFit }) => {
      const pins = entries.map(([state, needed]) => ({ needed, state }));
      assert.equal(hasEveryNeededFit(pins), expected);
    }));
  }
});
