import assert from 'node:assert/strict';
import { existsSync, mkdirSync, symlinkSync } from 'node:fs';
import { join, posix } from 'node:path';
import { it } from 'node:test';
import { makeTemporaryDirectory } from '../../../scripts/testing/repository-builders/index.mjs';
import * as dispatch from '../dispatch.mjs';
import { DELEGATION_KEY_SETS } from '../dispatch-record.mjs';
import { readDelegationStore } from '../dispatch-store.mjs';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { SPACE } from '../../../scripts/testing/process-text/index.mjs';
import {
  EMPTY_LIST, FIXTURE_INSTANT, HELP_HEADER, NO_WORK_TREE, REFUSAL_EXIT, STEP_CLASS, UNBORN_SHAPE, USAGE_EXIT, WAVE,
  assertSuccess, formatFixtureRatio, freezeFixture, loadDispatchWorkspace, makeLiteralPattern, makePlainDirectory,
  makeUnknownArgumentRefusal, assertRefusalWithoutWrite, FLAG_SEPARATOR, assertExitReasons, assertRefused,
} from './harness.test.mjs';
import {
  AGGREGATE_THRESHOLDS, DEGRADE_KIND, DISPATCH_KIND, EMPTY_BYTES, EXTRACTION_CLASS, FOLD_KIND, NEW_COMPONENT_KIND,
  OBSERVATION_KIND, OBSERVATION_PHASE, OBSERVATION_PLAN, REGISTRATION_KIND, REPORTED_PROVENANCE, RETURN_KIND, SECOND_WAVE,
  SOLO_PROVENANCE, STEP_CLASS_KEY, WRAPPER_PROVENANCE, ZERO_DENOMINATOR, NO_MALFORMED_RECORD_COUNT, makeRegistrationRecord,
} from './ledger-records.test.mjs';
import {
  AGGREGATE_ARGUMENTS, AWAIT_VERB, CHECK_VERB, CONTRACT_FLAG, CWD_FLAG, DEGRADE_VERB, FIRST_PASS_DENOMINATOR_FLAG,
  FIRST_PASS_NUMERATOR_FLAG, FOLD_VERB, HELP_FLAG, KILL_GRACE_FLAG, MEAN_THRESHOLD_FLAG, MIN_PER_CLASS_FLAG,
  NONCE_FLAG, NO_RECEIPT_FLAG, OPEN_VERB, PAIRING_KEY_FLAG, REGISTER_VERB, RETURN_VERB, STEP_CLASSES_FLAG,
  STEP_CLASS_FLAG, TIMEOUT_FLAG, UNKNOWN_FLAG, UNKNOWN_FLAG_OPERAND, WAVE_FLAG, WRAPPER_CAP_FLAG, PLAN_FLAG,
  makeRegisterArguments, writeLedgerRecords,
} from './verb-drivers.test.mjs';

const OBSERVE = 'observe';
const AWAIT_INPUT_GROUP = 'await inputs';
const UNIMPLEMENTED_KEY = 'backend';
const SCOPE_FLAG = '--scope';
const PHASE_FLAG = '--phase';
const PROVENANCE_FLAG = '--provenance';
const DENOMINATOR_FLAG = '--denominator-bytes';
const SECOND_REGISTRATION_INSTANT = '2026-08-09T12:00:02.000Z';
const FIELD_SEPARATOR = '.';
const FIRST_SEGMENT = 0;
const SINGLE_REGISTRATION = 1;
const WAVE_ALREADY_REGISTERED = /already registered/u;
const registrationMinimum = makeLiteralPattern(`minimum ${AGGREGATE_THRESHOLDS.minPerClass} per class`);
const registerFlagOrder = freezeFixture([
  WAVE_FLAG, STEP_CLASSES_FLAG, PAIRING_KEY_FLAG, MIN_PER_CLASS_FLAG, MEAN_THRESHOLD_FLAG,
  FIRST_PASS_NUMERATOR_FLAG, FIRST_PASS_DENOMINATOR_FLAG,
]);
const observeFlagOrder = freezeFixture([WAVE_FLAG, STEP_CLASS_FLAG, SCOPE_FLAG, PLAN_FLAG, PHASE_FLAG, PROVENANCE_FLAG, DENOMINATOR_FLAG]);
const recordSurfaces = freezeFixture([
  { verb: REGISTER_VERB, kind: REGISTRATION_KIND, fields: dispatch.REGISTER_FLAG_FIELDS, derived: dispatch.REGISTER_DERIVED_FIELDS, copied: EMPTY_LIST },
  { verb: OBSERVE, kind: OBSERVATION_KIND, fields: dispatch.OBSERVE_FLAG_FIELDS, derived: dispatch.OBSERVE_DERIVED_FIELDS, copied: EMPTY_LIST },
  { verb: OPEN_VERB, kind: DISPATCH_KIND, fields: dispatch.OPEN_FLAG_FIELDS, copied: dispatch.OPEN_CONTRACT_FIELDS, derived: dispatch.OPEN_DERIVED_FIELDS },
  { verb: RETURN_VERB, kind: RETURN_KIND, fields: dispatch.RETURN_FLAG_FIELDS, derived: dispatch.RETURN_DERIVED_FIELDS, copied: EMPTY_LIST },
  { verb: FOLD_VERB, kind: FOLD_KIND, fields: dispatch.FOLD_FLAG_FIELDS, derived: dispatch.FOLD_DERIVED_FIELDS, copied: EMPTY_LIST },
  { verb: DEGRADE_VERB, kind: DEGRADE_KIND, fields: dispatch.DEGRADE_FLAG_FIELDS, derived: dispatch.DEGRADE_DERIVED_FIELDS, copied: EMPTY_LIST },
]);
const REGISTER_AND_OBSERVE = 'register and observe';
const OPEN_AND_RETURN = 'open and return';
const flagOrders = freezeFixture([
  { group: REGISTER_AND_OBSERVE, verb: REGISTER_VERB, fields: dispatch.REGISTER_FLAG_FIELDS, flags: registerFlagOrder },
  { group: REGISTER_AND_OBSERVE, verb: OBSERVE, fields: dispatch.OBSERVE_FLAG_FIELDS, flags: observeFlagOrder },
  { group: OPEN_AND_RETURN, verb: OPEN_VERB, fields: dispatch.OPEN_INPUT_FLAGS, flags: [CONTRACT_FLAG, WRAPPER_CAP_FLAG, KILL_GRACE_FLAG] },
  { group: OPEN_AND_RETURN, verb: RETURN_VERB, fields: dispatch.RETURN_INPUT_FLAGS, flags: [NO_RECEIPT_FLAG] },
  { group: AWAIT_INPUT_GROUP, verb: AWAIT_VERB, fields: dispatch.AWAIT_INPUT_FLAGS, flags: [NONCE_FLAG, TIMEOUT_FLAG] },
]);
const FLAG_ORDER_GROUPS = Object.freeze([REGISTER_AND_OBSERVE, OPEN_AND_RETURN, AWAIT_INPUT_GROUP]);

for (const { verb, kind, fields, derived, copied } of recordSurfaces) {
  it(`${verb} maps its fields to the ${kind} key set`, () => {
    const topLevel = new Set(Object.values(fields).map((field) => field.split(FIELD_SEPARATOR)[FIRST_SEGMENT]));
    assert.deepEqual([...topLevel, ...copied, ...derived].sort(), [...DELEGATION_KEY_SETS[kind]].sort());
  });
}

const checkFlagOrder = ({ verb, fields, flags }) => assert.deepEqual(Object.keys(fields), flags, verb);

for (const group of FLAG_ORDER_GROUPS) {
  it(`${group} exposes flags in their declared order`, () => {
    flagOrders.filter((row) => row.group === group).forEach(checkFlagOrder);
  });
}

const registrationArguments = makeRegisterArguments({ thresholds: AGGREGATE_THRESHOLDS });
const registrationCases = freezeFixture([
  {
    name: 'one class', classes: [STEP_CLASS], thresholds: AGGREGATE_THRESHOLDS, wave: WAVE,
    echoes: [makeLiteralPattern(`wave "${WAVE}" registered`), registrationMinimum],
  },
  {
    name: 'comma-separated classes', classes: [STEP_CLASS, EXTRACTION_CLASS], wave: 'w2', echoes: EMPTY_LIST,
    thresholds: { minPerClass: 1, meanLThreshold: 1.5, firstPassNum: 1, firstPassDen: 2 },
  },
]);

for (const { name, classes, thresholds, wave, echoes } of registrationCases) {
  it(`register stores ${name}`, async (context) => {
    const { runDispatchVerb } = await loadDispatchWorkspace();
    const workspace = makePlainDirectory(context);
    const argumentsList = makeRegisterArguments({ wave, stepClasses: classes.join(FLAG_SEPARATOR), thresholds });
    const registered = assertSuccess(runDispatchVerb(workspace, argumentsList));
    const store = readDelegationStore(workspace.storePath);
    assert.equal(store.malformed, NO_MALFORMED_RECORD_COUNT);
    assert.equal(store.records.length, SINGLE_REGISTRATION);
    const [registration] = store.records;
    assert.equal(registration.kind, REGISTRATION_KIND);
    assert.deepEqual(registration.stepClasses, classes);
    for (const echo of echoes) assert.match(registered.stdout, echo);
  });
}

it('a registered wave is immutable', async (context) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  const workspace = makePlainDirectory(context);
  assertSuccess(runDispatchVerb(workspace, registrationArguments));
  const laterWorkspace = { ...workspace, now: () => SECOND_REGISTRATION_INSTANT };
  await assertRefusalWithoutWrite(workspace, {
    attempt: () => runDispatchVerb(laterWorkspace, registrationArguments), reason: WAVE_ALREADY_REGISTERED,
  });
});

const INVALID_FIRST_PASS_NUMERATOR = 4;
const registrationRefusals = freezeFixture([
  { code: USAGE_EXIT, name: 'missing class list', argumentsList: [REGISTER_VERB, WAVE_FLAG, WAVE], reason: makeLiteralPattern(`${STEP_CLASSES_FLAG} is required`) },
  { code: USAGE_EXIT, name: 'unknown flag', argumentsList: [...registrationArguments, UNKNOWN_FLAG, UNKNOWN_FLAG_OPERAND], reason: makeUnknownArgumentRefusal(UNKNOWN_FLAG) },
  { code: USAGE_EXIT, name: 'wave twice', argumentsList: [...registrationArguments, WAVE_FLAG, SECOND_WAVE], reason: makeLiteralPattern(`${WAVE_FLAG} was given twice`) },
  { code: USAGE_EXIT, name: 'pairing key without an operand', argumentsList: [REGISTER_VERB, WAVE_FLAG, WAVE, PAIRING_KEY_FLAG], reason: makeLiteralPattern(`${PAIRING_KEY_FLAG} needs a value`) },
  { code: USAGE_EXIT, name: 'non-decimal minimum', argumentsList: makeRegisterArguments({ thresholds: { ...AGGREGATE_THRESHOLDS, minPerClass: 'three' } }), reason: makeLiteralPattern(`${MIN_PER_CLASS_FLAG} must be a non-negative decimal integer`) },
  { code: USAGE_EXIT, name: 'unsafe minimum', argumentsList: makeRegisterArguments({ thresholds: { ...AGGREGATE_THRESHOLDS, minPerClass: '12345678901234567890' } }), reason: makeLiteralPattern(`${MIN_PER_CLASS_FLAG} leaves the safe-integer range`) },
  { code: USAGE_EXIT, name: 'non-numeric mean', argumentsList: makeRegisterArguments({ thresholds: { ...AGGREGATE_THRESHOLDS, meanLThreshold: 'lots' } }), reason: makeLiteralPattern(`${MEAN_THRESHOLD_FLAG} must be a finite number`) },
  { code: USAGE_EXIT, name: 'unsupported pairing key', argumentsList: makeRegisterArguments({ thresholds: AGGREGATE_THRESHOLDS, pairingKey: UNIMPLEMENTED_KEY }), reason: makeLiteralPattern(`${PAIRING_KEY_FLAG} must be one of ${STEP_CLASS_KEY}`) },
  {
    name: 'first-pass numerator above its denominator', code: REFUSAL_EXIT,
    argumentsList: makeRegisterArguments({ thresholds: { ...AGGREGATE_THRESHOLDS, firstPassNum: INVALID_FIRST_PASS_NUMERATOR } }),
    reason: makeLiteralPattern(`firstPassNum ${INVALID_FIRST_PASS_NUMERATOR} must not exceed firstPassDen ${AGGREGATE_THRESHOLDS.firstPassDen}`),
  },
]);

for (const { name, argumentsList, reason, code } of registrationRefusals) {
  it(`register refuses ${name} without recording it`, async (context) => {
    const { runDispatchVerb } = await loadDispatchWorkspace();
    const workspace = makePlainDirectory(context);
    assertExitReasons(runDispatchVerb(workspace, argumentsList), { code, reasons: [reason] });
    assert.deepEqual(readDelegationStore(workspace.storePath).records, EMPTY_LIST);
  });
}

const unsupportedPairingKey = makeLiteralPattern(
  `registered under pairing key "${UNIMPLEMENTED_KEY}", which this aggregator does not implement`,
);
it('aggregate refuses a hand-written registration with an unsupported pairing key', async (context) => {
  const { makeDispatchWorkspace, runDispatchVerb } = await loadDispatchWorkspace();
  const workspace = makeDispatchWorkspace(context, UNBORN_SHAPE);
  writeLedgerRecords(workspace, [makeRegistrationRecord({ ...AGGREGATE_THRESHOLDS, pairingKey: UNIMPLEMENTED_KEY, timestamp: FIXTURE_INSTANT })]);
  assertRefused(runDispatchVerb(workspace, AGGREGATE_ARGUMENTS), unsupportedPairingKey);
});

const REGISTERED_LEDGER_KINDS = Object.freeze([REGISTRATION_KIND]);
const OBSERVED_LEDGER_KINDS = Object.freeze([REGISTRATION_KIND, OBSERVATION_KIND]);
const FLAG_PATHS = Object.freeze([HELP_FLAG, CWD_FLAG]);
const controlFlagScope = JSON.stringify(FLAG_PATHS);
const HELP_FILE_SIZE = 40;
const CWD_FILE_SIZE = 60;
const CONTROL_PATH_BYTES = HELP_FILE_SIZE + CWD_FILE_SIZE;
const helpWaveRefusal = makeLiteralPattern(`names the wave "${HELP_FLAG}"`);
const ESCAPING_SIZE = 9;
const ANCESTOR_ESCAPE = /leaves the repository/u;
const unregisteredWave = makeLiteralPattern(`UNREGISTERED wave "${WAVE}"`);
const SCOPE_BYTE = 'x';
const FIRST_PATH = 'a.mjs';
const SECOND_PATH = 'b.mjs';
const EMPTY_PATH = 'empty.mjs';
const SPACED_PATH_PARTS = Object.freeze(['docs/my', 'file.md']);
const spacedPath = SPACED_PATH_PARTS.join(SPACE);
const TWIN_PATHS = Object.freeze(['twin-a.mjs', 'twin-b.mjs']);
const MISSING_PATH = 'gone.mjs';
const DIRECTORY_PATH = 'adir';
const SYMLINK_PATH = 'alink';
const OUTSIDE_PATH = '../outside.mjs';
const NESTED_DIRECTORY = 'sub';
const ESCAPING_LINK = 'away';
const ESCAPING_FILE = 'x.mjs';
const escapingScope = posix.join(ESCAPING_LINK, ESCAPING_FILE);
const SOLO_FIRST_SIZE = 300;
const SOLO_SECOND_SIZE = 700;
const REPORTED_SIZE = 400;
const REPORTED_DENOMINATOR = 200;
const NESTED_SIZE = 500;
const reportedDenominatorArguments = Object.freeze([DENOMINATOR_FLAG, String(REPORTED_DENOMINATOR)]);
const zeroDenominatorArguments = Object.freeze([DENOMINATOR_FLAG, String(EMPTY_BYTES)]);
const SMALL_SIZE = 10;
const ineligibleRatio = makeLiteralPattern(`INELIGIBLE (${ZERO_DENOMINATOR})`);
const INELIGIBLE_METRIC = Object.freeze({ eligible: false });
const makeScopeRefusal = (path, message) => makeLiteralPattern(`scope path "${path}" ${message}`);
const makeObserveArguments = ({ paths, provenance = SOLO_PROVENANCE, operands = EMPTY_LIST }) => [
  OBSERVE, WAVE_FLAG, WAVE, STEP_CLASS_FLAG, STEP_CLASS, PLAN_FLAG, OBSERVATION_PLAN, PHASE_FLAG, String(OBSERVATION_PHASE), PROVENANCE_FLAG, provenance,
  ...paths.flatMap((path) => [SCOPE_FLAG, path]), ...operands,
];
const writeScope = (root, { path, bytes }) => writeFixtureText(root, { relativePath: path, text: SCOPE_BYTE.repeat(bytes) });
const makeObservationRatioPattern = (numerator, denominator) =>
  makeLiteralPattern(`L = ${formatFixtureRatio(numerator / denominator)} (${numerator} B / ${denominator} B)`);
const SOLO_SIZE = SOLO_FIRST_SIZE + SOLO_SECOND_SIZE;
const NEW_KINDS = Object.freeze([NEW_COMPONENT_KIND, NEW_COMPONENT_KIND]);
const SOLO_PATHS = Object.freeze([FIRST_PATH, SECOND_PATH]);
const TWIN_SIZE = 250;
const TWIN_TOTAL = TWIN_SIZE + TWIN_SIZE;
const SPACED_SIZE = 120;
const SPACED_DECOY_SIZES = Object.freeze([7, 11]);
const spacedDecoys = Object.freeze(Object.fromEntries(SPACED_PATH_PARTS.map((path, index) => [path, SPACED_DECOY_SIZES[index]])));
const scopeMeasurements = freezeFixture([
  {
    name: 'solo construction measures two paths', paths: SOLO_PATHS,
    files: { [FIRST_PATH]: SOLO_FIRST_SIZE, [SECOND_PATH]: SOLO_SECOND_SIZE }, lists: { kinds: NEW_KINDS },
    expected: {
      echoes: [makeObservationRatioPattern(SOLO_SIZE, SOLO_SIZE), makeLiteralPattern(`${SOLO_PATHS.length} object(s)`)],
      record: {
        kind: OBSERVATION_KIND, scope: JSON.stringify(SOLO_PATHS), phase: OBSERVATION_PHASE,
        metric: { numeratorBytes: SOLO_SIZE, denominatorBytes: SOLO_SIZE, provenance: SOLO_PROVENANCE },
      },
    },
  },
  {
    name: 'the same path twice counts once', paths: [FIRST_PATH, FIRST_PATH], files: { [FIRST_PATH]: SOLO_FIRST_SIZE },
    expected: { echoes: [/· 1 object\(s\)/u], record: { metric: { numeratorBytes: SOLO_FIRST_SIZE } } },
  },
  {
    name: 'equal bytes at different paths count twice', paths: TWIN_PATHS,
    files: Object.fromEntries(TWIN_PATHS.map((path) => [path, TWIN_SIZE])), lists: { objectIds: TWIN_PATHS },
    expected: { echoes: EMPTY_LIST, record: { metric: { numeratorBytes: TWIN_TOTAL } } },
  },
  {
    name: 'a space belongs to the path', paths: [spacedPath], files: { [spacedPath]: SPACED_SIZE, ...spacedDecoys },
    expected: {
      echoes: EMPTY_LIST,
      record: { scope: JSON.stringify([spacedPath]), metric: { numeratorBytes: SPACED_SIZE } },
    },
  },
  {
    name: 'a self-reported observation supplies its denominator', paths: [FIRST_PATH], files: { [FIRST_PATH]: REPORTED_SIZE },
    provenance: REPORTED_PROVENANCE, operands: reportedDenominatorArguments,
    expected: { echoes: [makeObservationRatioPattern(REPORTED_SIZE, REPORTED_DENOMINATOR)], record: { kind: OBSERVATION_KIND } },
  },
  {
    name: 'an empty solo scope is ineligible', paths: [EMPTY_PATH], files: { [EMPTY_PATH]: EMPTY_BYTES },
    expected: {
      echoes: [ineligibleRatio],
      record: { metric: { ...INELIGIBLE_METRIC, ineligibleReason: ZERO_DENOMINATOR } },
    },
  },
  {
    name: 'a zero self-reported denominator is ineligible', paths: [FIRST_PATH], files: { [FIRST_PATH]: REPORTED_SIZE },
    provenance: REPORTED_PROVENANCE, operands: zeroDenominatorArguments,
    expected: { echoes: [ineligibleRatio], record: { metric: INELIGIBLE_METRIC } },
  },
].map((row) => ({ lists: {}, ...row })));

const makeUnregisteredWorkspace = (context, { makeDispatchWorkspace }) => makeDispatchWorkspace(context, UNBORN_SHAPE);
const makeRegisteredWorkspace = (context, dispatchWorkspace) => {
  const workspace = makeUnregisteredWorkspace(context, dispatchWorkspace);
  assertSuccess(dispatchWorkspace.runDispatchVerb(workspace, registrationArguments));
  return workspace;
};
const makeObservationWorkspace = async (context) => {
  const dispatchWorkspace = await loadDispatchWorkspace();
  const { readLedgerRecords, runDispatchVerb } = dispatchWorkspace;
  return { workspace: makeRegisteredWorkspace(context, dispatchWorkspace), readLedgerRecords, runDispatchVerb };
};
const writeFirstScope = ({ root }) => writeScope(root, { path: FIRST_PATH, bytes: SMALL_SIZE });
const prepareScopeRefusal = (workspace) => {
  const { root } = workspace;
  writeFirstScope(workspace);
  mkdirSync(join(root, DIRECTORY_PATH));
  symlinkSync(join(root, FIRST_PATH), join(root, SYMLINK_PATH));
};
const assertLedgerKinds = (workspace, { readLedgerRecords, ledgerKinds }) =>
  assert.deepEqual(readLedgerRecords(workspace).map(({ kind }) => kind), ledgerKinds);
const assertStoreAbsent = ({ storePath }) => assert.equal(existsSync(storePath), false);

const scopeRefusals = freezeFixture([
  { name: 'derived provenance', code: USAGE_EXIT, paths: [FIRST_PATH], provenance: WRAPPER_PROVENANCE, reason: makeLiteralPattern(`${PROVENANCE_FLAG} must be one of ${SOLO_PROVENANCE} | ${REPORTED_PROVENANCE}`) },
  { name: 'missing file', code: REFUSAL_EXIT, paths: [MISSING_PATH], reason: makeScopeRefusal(MISSING_PATH, 'does not exist') },
  { name: 'directory', code: REFUSAL_EXIT, paths: [DIRECTORY_PATH], reason: makeScopeRefusal(DIRECTORY_PATH, 'is a directory') },
  { name: 'symlink', code: REFUSAL_EXIT, paths: [SYMLINK_PATH], reason: makeScopeRefusal(SYMLINK_PATH, 'is a symlink') },
  { name: 'path above the root', code: REFUSAL_EXIT, paths: [OUTSIDE_PATH], reason: /escapes the repo root/u },
  {
    name: 'solo denominator', paths: [FIRST_PATH], operands: reportedDenominatorArguments, code: USAGE_EXIT,
    reason: makeLiteralPattern(`${DENOMINATOR_FLAG} is refused for ${PROVENANCE_FLAG} ${SOLO_PROVENANCE}`),
  },
  {
    name: 'missing self-reported denominator', paths: [FIRST_PATH], provenance: REPORTED_PROVENANCE, code: USAGE_EXIT,
    reason: makeLiteralPattern(`${DENOMINATOR_FLAG} is required`),
  },
  {
    name: 'outside a Git work tree even with a store override', paths: [FIRST_PATH], code: REFUSAL_EXIT, reason: NO_WORK_TREE,
    buildWorkspace: makePlainDirectory, prepare: writeFirstScope, checkLedger: assertStoreAbsent,
  },
  {
    name: 'an unregistered wave at the store', paths: [FIRST_PATH], code: REFUSAL_EXIT, reason: unregisteredWave,
    buildWorkspace: makeUnregisteredWorkspace, prepare: writeFirstScope, ledgerKinds: EMPTY_LIST,
  },
]);

for (const row of scopeMeasurements) {
  it(`observe measures scope: ${row.name}`, async (context) => {
    const { workspace, readLedgerRecords, runDispatchVerb } = await makeObservationWorkspace(context);
    for (const [path, bytes] of Object.entries(row.files)) writeScope(workspace.root, { path, bytes });
    const observed = assertSuccess(runDispatchVerb(workspace, makeObserveArguments(row)));
    for (const echo of row.expected.echoes) assert.match(observed.stdout, echo);
    const [, record] = readLedgerRecords(workspace);
    const { components } = record.metric;
    const kinds = components.map(({ kind }) => kind);
    const objectIds = components.map(({ objectId }) => objectId);
    const observedLists = { kinds, objectIds };
    assert.partialDeepStrictEqual(record, row.expected.record);
    assert.deepEqual(Object.fromEntries(Object.keys(row.lists).map((key) => [key, observedLists[key]])), row.lists);
  });
}

for (const row of scopeRefusals) {
  it(`observe refuses ${row.name} without an append`, async (context) => {
    const {
      buildWorkspace = makeRegisteredWorkspace, prepare = prepareScopeRefusal,
      checkLedger = assertLedgerKinds, ledgerKinds = REGISTERED_LEDGER_KINDS,
    } = row;
    const dispatchWorkspace = await loadDispatchWorkspace();
    const workspace = buildWorkspace(context, dispatchWorkspace);
    prepare(workspace);
    const refused = dispatchWorkspace.runDispatchVerb(workspace, makeObserveArguments(row));
    assertExitReasons(refused, { code: row.code, reasons: [row.reason] });
    checkLedger(workspace, { readLedgerRecords: dispatchWorkspace.readLedgerRecords, ledgerKinds });
  });
}

it('a flag operand is never interpreted as help or cwd', async (context) => {
  const { workspace, readLedgerRecords, runDispatchVerb } = await makeObservationWorkspace(context);
  writeScope(workspace.root, { path: HELP_FLAG, bytes: HELP_FILE_SIZE });
  writeScope(workspace.root, { path: CWD_FLAG, bytes: CWD_FILE_SIZE });
  assertSuccess(runDispatchVerb(workspace, makeObserveArguments({ paths: FLAG_PATHS })));
  const [, record] = readLedgerRecords(workspace);
  assert.equal(record.scope, controlFlagScope);
  assert.equal(record.metric.numeratorBytes, CONTROL_PATH_BYTES);

  assertRefused(runDispatchVerb(workspace, [...AGGREGATE_ARGUMENTS, WAVE_FLAG, HELP_FLAG]), helpWaveRefusal);
  assert.match(assertSuccess(runDispatchVerb(workspace, [HELP_FLAG])).stdout, HELP_HEADER);
  assert.equal(runDispatchVerb(workspace, [CHECK_VERB, HELP_FLAG]).code, REFUSAL_EXIT);
});

it('observe anchors scope at the Git top-level and refuses an escaping ancestor symlink', async (context) => {
  const { workspace, readLedgerRecords, runDispatchVerb } = await makeObservationWorkspace(context);
  writeScope(workspace.root, { path: FIRST_PATH, bytes: NESTED_SIZE });
  const nested = join(workspace.root, NESTED_DIRECTORY);
  mkdirSync(nested);
  assertSuccess(runDispatchVerb({ ...workspace, root: nested }, makeObserveArguments({ paths: [FIRST_PATH] })));
  const [, record] = readLedgerRecords(workspace);
  assert.equal(record.metric.numeratorBytes, NESTED_SIZE);

  const outside = makeTemporaryDirectory(context);
  writeScope(outside, { path: ESCAPING_FILE, bytes: ESCAPING_SIZE });
  symlinkSync(outside, join(workspace.root, ESCAPING_LINK));
  assertRefused(runDispatchVerb(workspace, makeObserveArguments({ paths: [escapingScope] })), ANCESTOR_ESCAPE);
  assertLedgerKinds(workspace, { readLedgerRecords, ledgerKinds: OBSERVED_LEDGER_KINDS });
});
