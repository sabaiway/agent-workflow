import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as kitLint from '../../../references/scripts/kit-lint/index.mjs';
import {
  READ_STATE as READ, breakInstalledManifest, createCheckedManifest, createRoot, createRunFiles, incrementPatchVersion,
  createModuleTest, writeInstalled, ALL_SCOPE, DEFAULT_SOURCE, FITS, MISSING, MOVABLE, UNSUPPORTED, TYPESCRIPT_SOURCE,
  TYPESCRIPT_PACKAGE, TYPESCRIPT_ESLINT_PACKAGE, ESLINT_PACKAGE, IMPORT_PACKAGE, RESOLVER_PACKAGE,
  createPinAnswer, parseVersion, DEPENDENCIES, DEVELOPMENT_DEPENDENCIES, assertStop,
  describeInstalledStop, describeNoticeFacts, selectFirstPin, selectImportPin, NO_MOVE_PATTERN,
  FIRST_INDEX, VERSION_PART_STEP, VERSION_SEPARATOR
} from '../project-harness.test.mjs';


const testVersions = createModuleTest(() => import('./versions.mjs'));
const JS_FILES = Object.freeze([DEFAULT_SOURCE]);
const TS_FILES = Object.freeze([TYPESCRIPT_SOURCE]);
const VERSION_STATES = Object.freeze({ missing: MISSING, fits: FITS, movable: MOVABLE, unsupported: UNSUPPORTED });
const DEVELOPMENT_RANGE = '^1.0.0';
const DEPENDENCY_RANGE = '^2.0.0';
const ZERO_VERSION_PART = 0;
const TYPESCRIPT_INSIDE = '5.9.3';
const PRERELEASE_SUFFIX = '-rc.1';
const NO_EXACT_RELEASE_PATTERN = /no exact release/;
const LAST_VERSION_PART = 99;
const selectLowest = (pin) => pin.lowest;
const selectFirstUnsupported = (pin) => pin.firstUnsupported;
const selectVersionBefore = (boundary) => {
  const [major, minor, patch] = parseVersion(boundary);
  if (patch > ZERO_VERSION_PART) return [major, minor, patch - VERSION_PART_STEP].join(VERSION_SEPARATOR);
  if (minor > ZERO_VERSION_PART) return [major, minor - VERSION_PART_STEP, LAST_VERSION_PART].join(VERSION_SEPARATOR);
  return [major - VERSION_PART_STEP, LAST_VERSION_PART, LAST_VERSION_PART].join(VERSION_SEPARATOR);
};
const selectBelowLowest = (pin) => selectVersionBefore(selectLowest(pin));
const selectInside = (pin) => pin.name === TYPESCRIPT_PACKAGE ? TYPESCRIPT_INSIDE : incrementPatchVersion(pin.version);
const selectLastSupported = (pin) => selectVersionBefore(selectFirstUnsupported(pin));
const selectPrerelease = (pin) => `${pin.version}${PRERELEASE_SUFFIX}`;
const selectBelowState = (pin) => pin.name === TYPESCRIPT_PACKAGE ? UNSUPPORTED : MOVABLE;
const pinCases = [
  ['at lowest', selectLowest, () => FITS],
  ['inside', selectInside, () => FITS],
  ['the last version before firstUnsupported', selectLastSupported, () => FITS],
  ['below lowest', selectBelowLowest, selectBelowState],
  ['at firstUnsupported', selectFirstUnsupported, () => UNSUPPORTED],
  ['prerelease', selectPrerelease, () => UNSUPPORTED],
];
const declarationCases = [
  [DEVELOPMENT_DEPENDENCIES, (name) => ({ devDependencies: { [name]: DEVELOPMENT_RANGE } }), DEVELOPMENT_RANGE, DEVELOPMENT_DEPENDENCIES],
  [DEPENDENCIES, (name) => ({ dependencies: { [name]: DEPENDENCY_RANGE } }), DEPENDENCY_RANGE, DEPENDENCIES],
  ['both sections', (name) => ({ devDependencies: { [name]: DEVELOPMENT_RANGE }, dependencies: { [name]: DEPENDENCY_RANGE } }), DEPENDENCY_RANGE, DEPENDENCIES],
  ['neither section', () => ({}), undefined, undefined],
];

const noticeCases = [
  { describeName: 'describeMovable', state: MOVABLE, otherState: UNSUPPORTED, label: 'below lowest', selectVersion: selectBelowLowest },
  { describeName: 'describeUnsupported', state: UNSUPPORTED, otherState: MOVABLE, label: 'at firstUnsupported', selectVersion: selectFirstUnsupported },
  { describeName: 'describeUnsupported', state: UNSUPPORTED, otherState: MOVABLE, label: 'at prereleases', selectVersion: selectPrerelease, inexact: true },
];
const NOTICE_PIN_NAMES = Object.freeze({
  selected: [ESLINT_PACKAGE, IMPORT_PACKAGE], unneeded: TYPESCRIPT_ESLINT_PACKAGE, other: RESOLVER_PACKAGE, fitting: TYPESCRIPT_PACKAGE,
});
const createNoticePins = ({ state, otherState, selectVersion }) => kitLint.readPins().map((pin) => {
  if (NOTICE_PIN_NAMES.selected.includes(pin.name)) return createPinAnswer(pin, { state, installed: selectVersion(pin) });
  if (pin.name === NOTICE_PIN_NAMES.unneeded) return createPinAnswer(pin, { state, installed: selectVersion(pin), needed: false });
  if (pin.name === NOTICE_PIN_NAMES.other) return createPinAnswer(pin, { state: otherState });
  return createPinAnswer(pin);
});
const assertNoticePin = (notice, pin) => {
  for (const fact of describeNoticeFacts(pin, pin.installed)) assert.ok(notice.includes(fact), fact);
};
const assertNoticePattern = (notice, { pattern, expected }) => {
  if (expected) return assert.match(notice, pattern);
  assert.doesNotMatch(notice, pattern);
};

describe('spec:kit-lint-adopt/S3 readVersions classifies each pin in order over the checked manifest and describes needed movable and unsupported pins', () => {
  it('exports a frozen record of the four version states', testVersions(({ VERSION_STATES: states }) => {
    assert.deepEqual(states, VERSION_STATES);
    assert.ok(Object.isFrozen(states));
  }));

  it('reports all missing pins in order with their declarations and scopes', testVersions(({ readVersions }, context) => {
    const root = createRoot(context);
    const pins = kitLint.readPins();
    const first = selectFirstPin();
    const second = selectImportPin();
    const manifest = createCheckedManifest(root, { dependencies: { [first.name]: DEPENDENCY_RANGE }, devDependencies: { [second.name]: second.version } });
    const declarations = { [first.name]: DEPENDENCY_RANGE, [second.name]: second.version };
    const declarationSections = { [first.name]: DEPENDENCIES, [second.name]: DEVELOPMENT_DEPENDENCIES };
    const expected = pins.map((pin) => createPinAnswer(pin, { needed: pin.scope === ALL_SCOPE, installed: undefined, declared: declarations[pin.name], section: declarationSections[pin.name], state: MISSING }));
    assert.deepEqual(readVersions({ root, manifest, runFiles: createRunFiles(JS_FILES) }), { state: READ, pins: expected });
  }));

  for (const [label, selectVersion, selectState] of pinCases) {
    it(`reads each pin: ${label}`, testVersions(({ readVersions }, context) => {
      const root = createRoot(context);
      const manifest = createCheckedManifest(root, {});
      const expected = kitLint.readPins().map((pin) => {
        const installed = selectVersion(pin);
        writeInstalled(root, { name: pin.name, version: installed });
        return createPinAnswer(pin, { installed, state: selectState(pin) });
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

  for (const noticeCase of noticeCases) {
    const { describeName, label, state, inexact = false } = noticeCase;
    it(`${describeName} names only the needed ${state} pins ${label}`, testVersions((versions) => {
      const describeNotice = versions[describeName];
      assert.ok(describeNotice, describeName);
      const pins = createNoticePins(noticeCase);
      const notice = describeNotice(pins);
      for (const pin of pins.filter(({ name }) => NOTICE_PIN_NAMES.selected.includes(name))) assertNoticePin(notice, pin);
      assert.ok(!notice.includes(NOTICE_PIN_NAMES.unneeded), notice);
      assert.ok(!notice.includes(NOTICE_PIN_NAMES.other), notice);
      assert.ok(!notice.includes(NOTICE_PIN_NAMES.fitting), notice);
      assertNoticePattern(notice, { pattern: NO_MOVE_PATTERN, expected: state === UNSUPPORTED });
      assertNoticePattern(notice, { pattern: NO_EXACT_RELEASE_PATTERN, expected: inexact });
    }));
  }

  for (const state of Object.keys(VERSION_STATES)) {
    it(`selectNeeded selects only needed ${state} pins`, testVersions(({ selectNeeded }) => {
      const pins = Object.keys(VERSION_STATES).flatMap((pinState) => [
        { state: pinState, needed: true }, { state: pinState, needed: false },
      ]);
      assert.deepEqual(selectNeeded(pins, state), [{ state, needed: true }]);
    }));
  }

  for (const [label, entries, expected] of [
    ['every needed pin fits', [[FITS, true], [FITS, true], [MOVABLE, false], [UNSUPPORTED, false]], true],
    ...[MISSING, MOVABLE, UNSUPPORTED].map((state) => [`a needed pin is ${state}`, [[FITS, true], [state, true]], false]),
    ['no pin is needed', [[MISSING, false], [MOVABLE, false], [UNSUPPORTED, false]], true],
  ]) {
    it(`hasEveryNeededFit answers when ${label}`, testVersions(({ hasEveryNeededFit }) => {
      const pins = entries.map(([state, needed]) => ({ needed, state }));
      assert.equal(hasEveryNeededFit(pins), expected);
    }));
  }
});
