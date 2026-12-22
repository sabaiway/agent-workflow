import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'node:test';
import { aggregateDelegationWave, renderAggregate, selectWave, wavesInStore } from '../dispatch.mjs';
import { FIRST_RETRY } from './dispatch-files.test.mjs';
import {
  EMPTY_LIST, FIRST_SOURCE, FIXTURE_INSTANT, NO_WORK_TREE, PLANS_PREFIX, REFUSAL_EXIT, STEP_CLASS, UNBORN_SHAPE, WAVE,
  DUPLICATE_LEDGER_REFUSAL, formatFixtureRatio, freezeFixture, loadDispatchWorkspace, makeLiteralPattern,
  makeOutsideWorkspace, assertExitReasons, assertSuccess, assertAnswerRefused,
} from './harness.test.mjs';
import {
  ACCEPTANCE_FAILURE, AGGREGATE_THRESHOLDS, EMPTY_BYTES, EXTRACTION_CLASS, FAILED_DELEGATE_EXIT,
  MODIFIED_COMPONENT_KIND, NEW_COMPONENT_KIND, OBSERVATION_PHASE, OBSERVATION_PLAN, REPORTED_PROVENANCE, SECOND_WAVE,
  SOLO_PROVENANCE, STEP_CLASS_KEY, TRANSPORT_FAILURE, ZERO_DENOMINATOR, MALFORMED_LEDGER_LINE,
  PRE_DISPATCH_DEGRADE_REFUSAL, makeDegradeRecord, makeDispatchRecord, makeFoldRecord, makeRegistrationRecord,
  makeReturnRecord, formatPilotEvidence, formatRetryPrefix, formatLedgerLines, makeObservationRecord,
  makeReturnMetric, makeSuccessFields, returnedBundleLength,
} from './ledger-records.test.mjs';
import { AGGREGATE_ARGUMENTS, WAVE_FLAG, writeLedgerRecords } from './verb-drivers.test.mjs';

const ZERO_BYTE_PROXY = 'zero-byte-proxy';
const ZERO_LEVERAGE = 0;
const SOLO_BASELINE_RATIO = 1;
const FIRST_NONCE = 'n1';
const SECOND_NONCE = 'n2';
const DISPATCH_INSTANT = '2026-08-09T10:00:01.000Z';
const RETURN_INSTANT = '2026-08-09T10:00:02.000Z';
const START_OF_OUTPUT = /^/u;
const REPORTED_OBSERVATION_SUFFIX = / .* · observational only, EXCLUDED from acceptance/u;
const REGISTERED_PREFIX = /registered .* — /u;
const MET = 'MET';
const NOT_MET = 'NOT MET';
const makeFirstPassPattern = ({ voteCount, attemptCount, thresholds = AGGREGATE_THRESHOLDS, verdict }) => makeLiteralPattern(
  `first pass = ${voteCount}/${attemptCount} = ${formatFixtureRatio(voteCount / attemptCount)} (threshold ${thresholds.firstPassNum}/${thresholds.firstPassDen}) — ${verdict}`,
);
const OBSERVED_OBJECT_ID = 'oid-d';
const selectedWaveEcho = makeLiteralPattern(`delegation aggregate — wave "${SECOND_WAVE}"`, { prefixSource: START_OF_OUTPUT.source });
const FIRST_CLASS = 0;
const FIRST_THREAD = 0;
const COUNT_START = 0;
const RETRY_EXPECTED = Object.freeze({ n: 2, firstPassDen: 1, firstPassNum: 0 });
const EMPTY_CLASS_EXPECTED = Object.freeze({ n: 0, byteWeightedL: null });
const emptyClassEchoes = Object.freeze([
  makeLiteralPattern(`class "${EXTRACTION_CLASS}" — 0 delegated thread(s)`),
  makeLiteralPattern(`acceptance, class "${EXTRACTION_CLASS}": NOT COMPUTED`),
]);
const FAILED_AND_DEGRADED_EXPECTED = Object.freeze({ n: 3, meanL: 2 / 3, firstPassNum: 1, firstPassDen: 3 });
const failedAndDegradedEchoes = Object.freeze([
  makeLiteralPattern(`${formatRetryPrefix(FIRST_NONCE)}failure-terminal (${TRANSPORT_FAILURE}) · L = ${formatFixtureRatio(ZERO_LEVERAGE)}`),
  makeLiteralPattern(`${formatRetryPrefix(SECOND_NONCE)}degrade-closed · L = ${formatFixtureRatio(ZERO_LEVERAGE)}`),
  makeFirstPassPattern({ voteCount: FAILED_AND_DEGRADED_EXPECTED.firstPassNum, attemptCount: FAILED_AND_DEGRADED_EXPECTED.firstPassDen, verdict: NOT_MET }),
]);

const THIRD_NONCE = 'n3';
const FOURTH_NONCE = 'n4';
const NONCES = Object.freeze([FIRST_NONCE, SECOND_NONCE, THIRD_NONCE, FOURTH_NONCE]);
const MISSING_WAVE = 'wave-z';
const OBSERVATION_PATH = 'tools/dispatch.mjs';
const FOLD_INSTANT = '2026-08-09T10:00:03.000Z';
const DEGRADE_INSTANT = '2026-08-09T10:00:04.000Z';
const OBSERVATION_INSTANT = '2026-08-09T10:00:05.000Z';
const LATER_INSTANT = '2026-08-09T10:00:06.000Z';
const MATCHED_RATIO = 2;
const BELOW_THRESHOLD_RATIO = 1;
const MODIFIED_OBJECT = Object.freeze({ kind: MODIFIED_COMPONENT_KIND, path: FIRST_SOURCE, objectId: 'oid-a' });
const ZERO_PROXY_METRIC = Object.freeze({ numeratorBytes: EMPTY_BYTES, components: EMPTY_LIST, eligible: false, ineligibleReason: ZERO_BYTE_PROXY });
const EMPTY_OBSERVATION_METRIC = Object.freeze({
  numeratorBytes: EMPTY_BYTES, denominatorBytes: EMPTY_BYTES, components: EMPTY_LIST, eligible: false, ineligibleReason: ZERO_DENOMINATOR,
});
const OBSERVATION_BYTES = 400;
const REPORTED_COMPONENT = Object.freeze({ kind: 'enumerated', path: PLANS_PREFIX + 'x.md', objectId: 'oid-x', bytes: 900 });
const REPORTED_DENOMINATOR = 300;
const ACCEPTANCE_FAILURE_FIELDS = Object.freeze({ outcome: ACCEPTANCE_FAILURE, exitStatus: FAILED_DELEGATE_EXIT });
const RETRY_FIELDS = Object.freeze({ retryOf: FIRST_NONCE, retryIndex: FIRST_RETRY, timestamp: LATER_INSTANT });
const EXACT_THRESHOLD = Object.freeze({ minPerClass: 1, firstPassNum: 3002399751580331, firstPassDen: 2 ** 52 });
const EMPTY_CLASSES = Object.freeze([STEP_CLASS, EXTRACTION_CLASS]);
const exactThresholdEcho = makeFirstPassPattern({ voteCount: 2, attemptCount: 3, thresholds: EXACT_THRESHOLD, verdict: NOT_MET });

const measureReturnFields = ({ ratio = MATCHED_RATIO, metricFields } = {}) =>
  makeSuccessFields({ metric: makeReturnMetric({ ...MODIFIED_OBJECT, bytes: ratio * returnedBundleLength }, metricFields) });

const OBSERVED_COMPONENT = Object.freeze({
  kind: NEW_COMPONENT_KIND, path: OBSERVATION_PATH, objectId: OBSERVED_OBJECT_ID, bytes: OBSERVATION_BYTES,
});
const makeObservation = (fields) => makeObservationRecord({
  component: OBSERVED_COMPONENT, scope: OBSERVATION_PATH, timestamp: OBSERVATION_INSTANT, ...fields,
});

const makeFoldedThread = (nonce, { dispatchFields, ...measurement } = {}) => {
  const dispatched = makeDispatchRecord({ nonce, timestamp: DISPATCH_INSTANT, ...dispatchFields });
  const returned = makeReturnRecord({ nonce, timestamp: RETURN_INSTANT, ...measureReturnFields(measurement) });
  return [dispatched, returned, makeFoldRecord({ returned, timestamp: FOLD_INSTANT })];
};

const registration = freezeFixture(makeRegistrationRecord({ ...AGGREGATE_THRESHOLDS, timestamp: FIXTURE_INSTANT }));
const firstDispatch = freezeFixture(makeDispatchRecord({ nonce: FIRST_NONCE, timestamp: DISPATCH_INSTANT }));
const originThread = freezeFixture([firstDispatch, makeReturnRecord({ nonce: FIRST_NONCE, timestamp: RETURN_INSTANT })]);
const aggregateRefusals = freezeFixture([
  { name: 'an unregistered wave', records: originThread, reasons: [makeLiteralPattern(`wave "${WAVE}" carries NO pre-registration record`)] },
  { name: 'a late registration', records: [...originThread, registration], reasons: [/carries a dispatch record BEFORE its pre-registration/u] },
  { name: 'an open dispatch', records: [registration, firstDispatch], reasons: [makeLiteralPattern(`thread "${FIRST_NONCE}" (class ${STEP_CLASS}) is OPEN`)] },
  {
    name: 'a success awaiting fold or degrade', records: [registration, firstDispatch, makeReturnRecord({ nonce: FIRST_NONCE, timestamp: RETURN_INSTANT, ...measureReturnFields() })],
    reasons: [/is OPEN/u],
  },
  {
    name: 'a wave-scoped pre-dispatch degrade',
    records: [registration, makeDegradeRecord({ nonce: null, timestamp: DEGRADE_INSTANT }), ...makeFoldedThread(FIRST_NONCE)],
    reasons: [PRE_DISPATCH_DEGRADE_REFUSAL, /opens no nonce thread/u],
  },
]);

for (const { name, records, reasons } of aggregateRefusals) {
  it(`aggregate refuses ${name}`, () => {
    const aggregated = aggregateDelegationWave(records, WAVE);
    assertAnswerRefused(aggregated, reasons);
  });
}

const WAVE_ORDER = Object.freeze([WAVE, SECOND_WAVE]);
const twoWaves = freezeFixture([registration, makeRegistrationRecord({ ...AGGREGATE_THRESHOLDS, waveId: SECOND_WAVE, timestamp: LATER_INSTANT })]);
const waveRefusals = freezeFixture([
  { name: 'an ambiguous selection', records: twoWaves, requested: undefined, reason: makeLiteralPattern(`several waves are present (${WAVE}, ${SECOND_WAVE})`) },
  { name: 'an unknown requested wave', records: twoWaves, requested: MISSING_WAVE, reason: makeLiteralPattern(`no record in the delegation store names the wave "${MISSING_WAVE}"`) },
  { name: 'an empty ledger', records: EMPTY_LIST, requested: undefined, reason: /carries no wave/u },
]);

for (const { name, records, requested, reason } of waveRefusals) {
  it(`wave selection refuses ${name}`, () => {
    const selected = selectWave(records, requested);
    assertAnswerRefused(selected, [reason]);
  });
}

it('wave selection lists every present wave', () => {
  assert.deepEqual(wavesInStore(twoWaves), WAVE_ORDER);
});

it('aggregate honors an explicit wave when the store contains several', async (context) => {
  const { makeDispatchWorkspace, runDispatchVerb } = await loadDispatchWorkspace();
  const workspace = makeDispatchWorkspace(context, UNBORN_SHAPE);
  writeLedgerRecords(workspace, twoWaves);
  const outcome = assertSuccess(runDispatchVerb(workspace, [...AGGREGATE_ARGUMENTS, WAVE_FLAG, SECOND_WAVE]));
  assert.match(outcome.stdout, selectedWaveEcho);
});

const writeDuplicateLedger = (workspace) =>
  writeLedgerRecords(workspace, [registration, firstDispatch, makeDispatchRecord({ nonce: FIRST_NONCE, timestamp: LATER_INSTANT })]);
const writeMalformedLedger = ({ storePath }) =>
  writeFileSync(storePath, formatLedgerLines([registration]) + MALFORMED_LEDGER_LINE);
const makeDirectoryLedger = ({ storePath }) => mkdirSync(storePath);
const ledgerRefusals = freezeFixture([
  {
    name: 'to read a ledger with a duplicate dispatch on line 3', prepare: writeDuplicateLedger,
    reasons: [DUPLICATE_LEDGER_REFUSAL,
      makeLiteralPattern(`refusing a duplicate dispatch: nonce "${FIRST_NONCE}" already carries a dispatch`)],
  },
  { name: 'to read a ledger with a malformed line', prepare: writeMalformedLedger, reasons: [/carries 1 malformed line\(s\)/u] },
  { name: 'to read a ledger with a directory store', prepare: makeDirectoryLedger, reasons: [/not a regular file/u] },
  {
    name: 'outside a Git work tree without a store override', buildWorkspace: makeOutsideWorkspace,
    prepare: () => undefined, reasons: [NO_WORK_TREE],
  },
]);

for (const { name, prepare, reasons, buildWorkspace: buildRefusalWorkspace } of ledgerRefusals) {
  it(`aggregate refuses ${name}`, async (context) => {
    const { makeDispatchWorkspace, runDispatchVerb } = await loadDispatchWorkspace();
    const buildWorkspace = buildRefusalWorkspace ?? makeDispatchWorkspace;
    const workspace = buildWorkspace(context, UNBORN_SHAPE);
    prepare(workspace);
    assertExitReasons(runDispatchVerb(workspace, AGGREGATE_ARGUMENTS), { code: REFUSAL_EXIT, reasons });
  });
}

const summarizeWave = (records) => {
  const aggregated = aggregateDelegationWave(records, WAVE);
  assert.ok(aggregated.ok, aggregated.reason);
  const { report } = aggregated;
  return { summary: report.classes[FIRST_CLASS], stdout: renderAggregate(report) };
};

const BELOW_MINIMUM_COUNT = 2;
const atMinimumCount = AGGREGATE_THRESHOLDS.minPerClass;
const ABOVE_MINIMUM_COUNT = 4;
const formatBelowMinimum = (count) => `NOT COMPUTED — n = ${count} is below the registered minimum ${AGGREGATE_THRESHOLDS.minPerClass}`;
const makeMeanPattern = (ratio, verdict) => makeLiteralPattern(
  `mean L = ${formatFixtureRatio(ratio)} (threshold ${AGGREGATE_THRESHOLDS.meanLThreshold}) — ${verdict}`,
);
const makeThresholdRecords = (count, ratio) =>
  [registration, ...NONCES.slice(COUNT_START, count).flatMap((nonce) => makeFoldedThread(nonce, { ratio }))];
const acceptanceFailure = freezeFixture(makeReturnRecord({
  nonce: FIRST_NONCE, timestamp: RETURN_INSTANT, ...measureReturnFields(), ...ACCEPTANCE_FAILURE_FIELDS,
}));
const zeroClosurePrefix = freezeFixture([registration, firstDispatch, acceptanceFailure]);
const zeroClosureExpected = freezeFixture({ n: 1, byteWeightedL: 0, threads: [{ denominatorBytes: returnedBundleLength }] });
const exactRegistration = makeRegistrationRecord({ ...AGGREGATE_THRESHOLDS, ...EXACT_THRESHOLD, timestamp: FIXTURE_INSTANT });
const failingThread = freezeFixture([
  makeDispatchRecord({ nonce: THIRD_NONCE, timestamp: DISPATCH_INSTANT }),
  makeReturnRecord({ nonce: THIRD_NONCE, timestamp: RETURN_INSTANT }),
]);
const emptyClassRegistration = makeRegistrationRecord({ ...AGGREGATE_THRESHOLDS, timestamp: FIXTURE_INSTANT, stepClasses: EMPTY_CLASSES });

const SINGLE_DELEGATED_THREAD = 1;
const { minPerClass, meanLThreshold, firstPassNum, firstPassDen } = AGGREGATE_THRESHOLDS;
const registrationEcho = makeLiteralPattern(
  `classes ${STEP_CLASS} · pairing key ${STEP_CLASS_KEY} · minimum ${minPerClass} per class · mean L >= ${meanLThreshold} · first pass >= ${firstPassNum}/${firstPassDen}`,
  { prefixSource: REGISTERED_PREFIX.source },
);
const reportedObservation = freezeFixture(makeObservation({
  timestamp: LATER_INSTANT,
  metricFields: {
    provenance: REPORTED_PROVENANCE, numeratorBytes: REPORTED_COMPONENT.bytes, denominatorBytes: REPORTED_DENOMINATOR,
    components: [REPORTED_COMPONENT],
  },
}));

const summaryCases = freezeFixture([
  {
    name: 'two threads fall below the minimum', records: makeThresholdRecords(BELOW_MINIMUM_COUNT, MATCHED_RATIO),
    expected: { n: BELOW_MINIMUM_COUNT, computed: false, meanL: MATCHED_RATIO },
    echoes: [makeLiteralPattern(`${formatBelowMinimum(BELOW_MINIMUM_COUNT)} (insufficient)`)],
  },
  {
    name: 'three threads meet the minimum and both thresholds', records: makeThresholdRecords(atMinimumCount, MATCHED_RATIO),
    expected: { n: atMinimumCount, computed: true, meanL: MATCHED_RATIO },
    echoes: [makeLiteralPattern(formatPilotEvidence(atMinimumCount)), makeMeanPattern(MATCHED_RATIO, MET),
      makeLiteralPattern(`byte-weighted L = ${formatFixtureRatio(MATCHED_RATIO)} (SECONDARY)`), makeFirstPassPattern({ voteCount: atMinimumCount, attemptCount: atMinimumCount, verdict: MET })],
  },
  {
    name: 'four threads compute a mean below threshold', records: makeThresholdRecords(ABOVE_MINIMUM_COUNT, BELOW_THRESHOLD_RATIO),
    expected: { n: ABOVE_MINIMUM_COUNT, computed: true, meanL: BELOW_THRESHOLD_RATIO },
    echoes: [makeLiteralPattern(formatPilotEvidence(ABOVE_MINIMUM_COUNT)), makeMeanPattern(BELOW_THRESHOLD_RATIO, NOT_MET)],
  },
  {
    name: 'excludes folded success with an ineligible metric',
    records: [registration, ...makeFoldedThread(FIRST_NONCE), ...makeFoldedThread(SECOND_NONCE, { metricFields: ZERO_PROXY_METRIC })],
    expected: { n: 1, firstPassNum: 2, firstPassDen: 2 },
    echoes: [makeLiteralPattern(`${formatRetryPrefix(SECOND_NONCE)}folded success, EXCLUDED from the mean (${ZERO_BYTE_PROXY})`)],
  },
  {
    name: 'excludes folded success with a self-reported metric',
    records: [registration, ...makeFoldedThread(FIRST_NONCE, { metricFields: { provenance: REPORTED_PROVENANCE } })],
    expected: { n: 0, meanL: null, byteWeightedL: null },
    echoes: [makeLiteralPattern(`EXCLUDED from the mean (provenance ${REPORTED_PROVENANCE})`)],
  },
  {
    name: 'failure-terminal and degrade-closed threads count at zero and are not first passes',
    records: [
      registration, ...originThread, makeDispatchRecord({ nonce: SECOND_NONCE, timestamp: DISPATCH_INSTANT }),
      makeDegradeRecord({ nonce: SECOND_NONCE, timestamp: DEGRADE_INSTANT }),
      ...makeFoldedThread(THIRD_NONCE),
    ],
    expected: FAILED_AND_DEGRADED_EXPECTED, echoes: failedAndDegradedEchoes,
  },
  {
    name: 'folded acceptance failure retains the return denominator in the byte-weighted secondary',
    records: [...zeroClosurePrefix, makeFoldRecord({ returned: acceptanceFailure, timestamp: FOLD_INSTANT })],
    expected: { ...zeroClosureExpected, meanL: ZERO_LEVERAGE, firstPassNum: 0, firstPassDen: 1 },
    echoes: [makeLiteralPattern(`${formatRetryPrefix(FIRST_NONCE)}folded ${ACCEPTANCE_FAILURE}`)],
  },
  {
    name: 'degraded after a return retains the return denominator in the byte-weighted secondary',
    records: [...zeroClosurePrefix, makeDegradeRecord({ nonce: FIRST_NONCE, timestamp: DEGRADE_INSTANT })],
    expected: zeroClosureExpected, echoes: EMPTY_LIST,
  },
  {
    name: 'a retry counts in n and leaves the first-pass rate per chain',
    records: [registration, ...originThread, ...makeFoldedThread(SECOND_NONCE, { dispatchFields: RETRY_FIELDS })],
    expected: RETRY_EXPECTED, echoes: EMPTY_LIST,
  },
  {
    name: 'the first-pass threshold comparison is exact at the safe-integer boundary', expected: {},
    records: [exactRegistration, ...makeFoldedThread(FIRST_NONCE), ...makeFoldedThread(SECOND_NONCE), ...failingThread],
    echoes: [exactThresholdEcho],
  },
  {
    name: 'a registered class with no threads reports insufficient', records: [emptyClassRegistration],
    expected: EMPTY_CLASS_EXPECTED, echoes: emptyClassEchoes,
  },
  {
    name: 'solo baseline and self-reported context leave n unchanged',
    records: [registration, makeObservation(), reportedObservation, ...makeFoldedThread(FIRST_NONCE)],
    expected: {},
    echoes: [
      /observations — recorded context, never part of the acceptance number/u,
      makeLiteralPattern(
        `${SOLO_PROVENANCE} · class ${STEP_CLASS} · plan ${OBSERVATION_PLAN} phase ${OBSERVATION_PHASE} · L = ${formatFixtureRatio(SOLO_BASELINE_RATIO)} (${OBSERVATION_BYTES} B / ${OBSERVATION_BYTES} B) · baseline`,
      ),
      makeLiteralPattern(REPORTED_PROVENANCE, { suffixSource: REPORTED_OBSERVATION_SUFFIX.source }),
      makeLiteralPattern(`class "${STEP_CLASS}" — ${SINGLE_DELEGATED_THREAD} delegated thread(s)`),
      makeLiteralPattern(formatBelowMinimum(SINGLE_DELEGATED_THREAD)),
    ],
  },
  {
    name: 'ineligible observations print the reason',
    records: [registration, makeObservation({ metricFields: EMPTY_OBSERVATION_METRIC })], expected: {},
    echoes: [makeLiteralPattern(`L = n/a — INELIGIBLE (${ZERO_DENOMINATOR})`)],
  },
  {
    name: 'a wave without observations prints none', records: [registration], expected: {},
    echoes: [/observations — recorded context[\s\S]*\(none\)/u,
      registrationEcho],
  },
]);

for (const { name, records, expected, echoes } of summaryCases) {
  it(`aggregate summary: ${name}`, () => {
    const { summary, stdout } = summarizeWave(records);
    const { threads: expectedThreads, ...expectedSummary } = expected;
    assert.partialDeepStrictEqual(summary, expectedSummary);
    if (expectedThreads !== undefined) {
      assert.equal(summary.threads[FIRST_THREAD].denominatorBytes, expectedThreads[FIRST_THREAD].denominatorBytes);
    }
    for (const echo of echoes) assert.match(stdout, echo);
  });
}
