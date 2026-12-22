import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT } from '../../../scripts/testing/process-text/index.mjs';
import { canonicalDelegationDigest, DELEGATION_SCHEMA_VERSION, expectedBundleLength } from '../dispatch-record.mjs';
import { auditDelegationStoreSemantics, readDelegationStore } from '../dispatch-store-read.mjs';
import { FIRST_ATTEMPT, makeDispatchContract } from './dispatch-files.test.mjs';
import {
  BACKEND, EMPTY_LIST, LEDGER_READ_OK, RATIONALE, STEP_CLASS, SUCCESS_OUTCOME, WAVE, FIRST_SESSION,
} from './harness.test.mjs';

export { SUCCESS_OUTCOME };
export const DEGRADE_KIND = 'degrade';
export const FOLD_KIND = 'fold';
export const RETURN_KIND = 'return';
export const DISPATCH_KIND = 'dispatch';
export const FOLD_VERDICT = 'accepted as returned';
export const WITHDRAWAL = 'withdraw this thread';
export const STEP_CLASS_KEY = 'stepClass';
export const WAVE_THRESHOLDS = Object.freeze({ minPerClass: 1, meanLThreshold: 1, firstPassNum: 0, firstPassDen: 1 });
export const KILL_GRACE_SECONDS = 15;
export const WRAPPER_CAP_SECONDS = 600;

export const RECEIPT_FIELDS = Object.freeze({
  state: 'terminal', owner: 'owner-token-1', wrapperVersion: '3.4.1',
  posture: Object.freeze({ model: 'gpt-5-codex', effort: 'high', tier: 'priority' }),
  capS: WRAPPER_CAP_SECONDS, killGraceS: KILL_GRACE_SECONDS, exitStatus: SUCCESS_EXIT, outcome: SUCCESS_OUTCOME,
});

export const EMPTY_BYTES = 0;
export const EXTRACTION_CLASS = 'extraction';
export const SECOND_WAVE = 'wave-b';
export const WRAPPER_PROVENANCE = 'wrapper-git';
export const SOLO_PROVENANCE = 'solo-construction';
export const REPORTED_PROVENANCE = 'self-reported';
export const OBSERVATION_KIND = 'observation';
export const OBSERVATION_PLAN = 'delegation-1-contract-ledger-baseline';
export const OBSERVATION_PHASE = 3;
export const AGGREGATE_THRESHOLDS = Object.freeze({ minPerClass: 3, meanLThreshold: 2, firstPassNum: 2, firstPassDen: 3 });
export const ZERO_DENOMINATOR = 'zero-denominator';
export const PRE_IMAGE_ID_PREFIX = 'pre:';
export const NEW_IMAGE_ID_PREFIX = 'new:';
export const NEW_COMPONENT_KIND = 'new';
export const MODIFIED_COMPONENT_KIND = 'modified';
export const DELETED_COMPONENT_KIND = 'deleted';
export const SUBMODULE_COMPONENT = Object.freeze({ kind: 'submodule' });
export const SYMLINK_KIND = 'symlink';
export const NON_REGULAR_KIND = 'non-regular';
export const REGISTRATION_KIND = 'pre-registration';
export const EXECUTE_ROLE = 'execute';
export const CONTRACT_REFUSAL = 'contract-refusal';
export const FAILED_DELEGATE_EXIT = 1;
export const KILLED_EXIT_STATUS = 137;
export const TRANSPORT_FAILURE = 'transport-failure';
export const ACCEPTANCE_FAILURE = 'acceptance-failure';
export const PARTIAL_EDIT = 'partial-edit';
export const NO_OP_DIFF = 'no-op-diff';
export const STORE_FAILURE = 'store-failure';
export const DIRTY_BASELINE = 'dirty-baseline';
export const LEDGER_FILENAME = 'ledger.jsonl';
export const PRE_DISPATCH_DEGRADE_REFUSAL = /carries a PRE-DISPATCH degrade/u;
export const formatPilotEvidence = (count) => `COMPUTED — PILOT evidence (n = ${count})`;
export const formatRetryPrefix = (nonce) => `${nonce} · retry ${FIRST_ATTEMPT} · `;
const DIGEST_PAIR_COUNT = 32;
export const makeDigest = (pair) => pair.repeat(DIGEST_PAIR_COUNT);
const CONTRACT_DIGEST_PAIR = 'c1';
const PRE_TREE_DIGEST_PAIR = 'a1';
const POST_TREE_DIGEST_PAIR = 'b2';
const DIFF_DIGEST_PAIR = 'd3';
const REPORT_DIGEST_PAIR = 'e4';
const BUNDLE_DIGEST_PAIR = 'f5';
const placeholderContractDigest = makeDigest(CONTRACT_DIGEST_PAIR);
const fixturePreTreeDigest = makeDigest(PRE_TREE_DIGEST_PAIR);
const fixturePostTreeDigest = makeDigest(POST_TREE_DIGEST_PAIR);
const fixtureDiffDigest = makeDigest(DIFF_DIGEST_PAIR);
const fixtureReportDigest = makeDigest(REPORT_DIGEST_PAIR);
const fixtureBundleDigest = makeDigest(BUNDLE_DIGEST_PAIR);
const emptyBundleLength = expectedBundleLength(EMPTY_BYTES, EMPTY_BYTES);
const emptyReturnMetric = Object.freeze({
  numeratorBytes: EMPTY_BYTES, denominatorBytes: emptyBundleLength, components: EMPTY_LIST,
  provenance: WRAPPER_PROVENANCE, eligible: false, ineligibleReason: NO_OP_DIFF,
});

export const makeRegistrationRecord = ({ timestamp, ...fields }) => ({
  schema: DELEGATION_SCHEMA_VERSION, kind: REGISTRATION_KIND, waveId: WAVE, stepClasses: [STEP_CLASS],
  pairingKey: STEP_CLASS_KEY, timestamp, ...fields,
});

export const makeDispatchRecord = ({ nonce, timestamp, ...fields }) => {
  const contract = makeDispatchContract({ nonce });
  return {
    schema: DELEGATION_SCHEMA_VERSION, kind: DISPATCH_KIND, waveId: WAVE, nonce, stepClass: STEP_CLASS,
    vehicle: contract.vehicle, backend: BACKEND, contractDigest: placeholderContractDigest, preTreeDigest: fixturePreTreeDigest,
    baselineClean: true, deadlineS: contract.deadlineS, retryOf: null, retryIndex: contract.retry.index,
    retryCap: contract.retry.cap, rationale: RATIONALE, timestamp, ...fields,
  };
};

export const makeReturnRecord = ({ nonce, timestamp, ...fields }) => ({
  schema: DELEGATION_SCHEMA_VERSION, kind: RETURN_KIND, role: EXECUTE_ROLE, backend: BACKEND, nonce,
  contractDigest: placeholderContractDigest, preTreeDigest: fixturePreTreeDigest, postTreeDigest: fixturePostTreeDigest,
  diffDigest: fixtureDiffDigest, reportDigest: fixtureReportDigest, bundleDigest: fixtureBundleDigest,
  diffLength: EMPTY_BYTES, reportLength: EMPTY_BYTES, bundleLength: emptyBundleLength, metric: emptyReturnMetric,
  outcome: TRANSPORT_FAILURE, exitStatus: FAILED_DELEGATE_EXIT, sessionId: null, wrapperVersion: RECEIPT_FIELDS.wrapperVersion,
  posture: RECEIPT_FIELDS.posture, timestamp, ...fields,
});

export const makeDegradeRecord = ({ nonce, timestamp, waveId = WAVE, stepClass = STEP_CLASS }) => ({
  schema: DELEGATION_SCHEMA_VERSION, kind: DEGRADE_KIND, nonce, waveId, stepClass, rationale: WITHDRAWAL, timestamp,
});

export const makeFoldRecord = ({ returned, timestamp }) => ({
  schema: DELEGATION_SCHEMA_VERSION, kind: FOLD_KIND, nonce: returned.nonce,
  returnDigest: canonicalDelegationDigest(returned), treeDigestAtFold: returned.postTreeDigest,
  verdict: FOLD_VERDICT, timestamp,
});

const RETURNED_DIFF_LENGTH = 100;
const RETURNED_REPORT_LENGTH = 50;
export const returnedBundleLength = expectedBundleLength(RETURNED_DIFF_LENGTH, RETURNED_REPORT_LENGTH);
const makeEligibleMetric = ({ component, ...fields }) =>
  ({ numeratorBytes: component.bytes, components: [component], eligible: true, ineligibleReason: null, ...fields });
export const makeReturnMetric = (component, metricFields) => makeEligibleMetric({
  component, denominatorBytes: returnedBundleLength, provenance: WRAPPER_PROVENANCE, ...metricFields,
});
export const makeSuccessFields = ({ sessionId = FIRST_SESSION, metric }) => ({
  outcome: SUCCESS_OUTCOME, exitStatus: SUCCESS_EXIT, sessionId, diffLength: RETURNED_DIFF_LENGTH,
  reportLength: RETURNED_REPORT_LENGTH, bundleLength: returnedBundleLength, metric,
});
export const makeObservationRecord = ({ component, metricFields, ...fields }) => ({
  schema: DELEGATION_SCHEMA_VERSION, kind: OBSERVATION_KIND, waveId: WAVE, stepClass: STEP_CLASS,
  planId: OBSERVATION_PLAN, phase: OBSERVATION_PHASE,
  metric: makeEligibleMetric({ component, denominatorBytes: component.bytes, provenance: SOLO_PROVENANCE, ...metricFields }),
  ...fields,
});

export const formatLedgerLines = (records) => records.map((record) => JSON.stringify(record) + LINE_FEED).join(EMPTY_TEXT);
export const MALFORMED_LEDGER_LINE = '{malformed\n';
export const NO_MALFORMED_RECORD_COUNT = 0;
export const assertLedgerPrefix = ({ storePath }) => {
  const { records, recordLines, outcome, reason } = readDelegationStore(storePath);
  assert.equal(outcome, LEDGER_READ_OK, reason);
  const audit = auditDelegationStoreSemantics({ records, recordLines, storePath });
  assert.equal(audit.ok, true, audit.reason);
};

export const makeNewEntry = (path, text) => ({
  kind: NEW_COMPONENT_KIND, path, objectId: NEW_IMAGE_ID_PREFIX + path, postImageBytes: Buffer.byteLength(text),
});
const makePreImageEntry = (kind, { path, text }) => ({
  kind, path, objectId: PRE_IMAGE_ID_PREFIX + path, preImageBytes: Buffer.byteLength(text),
});
export const makeModifiedEntry = (path, text) => makePreImageEntry(MODIFIED_COMPONENT_KIND, { path, text });
export const makeDeletedEntry = (path, text) => makePreImageEntry(DELETED_COMPONENT_KIND, { path, text });
export const makeTypedEntry = (path, { kind, prefix, sizeBytes }) => ({ kind, path, objectId: prefix + path, sizeBytes });
