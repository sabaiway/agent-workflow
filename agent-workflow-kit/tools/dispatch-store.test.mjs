import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { describe, it } from 'node:test';
import { Buffer } from 'node:buffer';
import { execPath } from 'node:process';
import { URL } from 'node:url';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../../scripts/testing/process-text/index.mjs';
import {
  GIT_HEAD, GIT_QUIET_OPTION, makeEnvironment, makeTemporaryDirectory, runGit,
} from '../../scripts/testing/repository-builders/index.mjs';
import { RECEIPTS_BASENAME } from './core-evidence-receipts.mjs';
import { FLOW_STORE_BASENAME } from './flow-store.mjs';
import { computeFingerprintPayload, computeTreeFingerprint } from './core-evidence.mjs';
import {
  DELEGATION_SCHEMA_VERSION, SESSION_ID_NULLABLE_OUTCOMES, canonicalDelegationDigest,
} from './dispatch-record.mjs';
import {
  DELEGATION_LOCK_SUFFIX, DELEGATION_STORE_BASENAME, DELEGATION_STORE_STOP, UNCOMMITTED_STATE_FINGERPRINT,
  appendDelegationRecord, delegationThreadState, parseDelegationStoreText, readDelegationStore,
  resolveDelegationLockPath, resolveDelegationStorePath, uncommittedStateFingerprint,
} from './dispatch-store.mjs';
import { createStoreAppendLane } from './store-append.mjs';
import { FIRST_RETRY } from './dispatch.test/dispatch-files.test.mjs';
import {
  BACKEND, BASE_PATH, COMMITTED_BASE_SHAPE, EMPTY_LIST, FIRST_SOURCE, LINK_PATH, NO_STORE_OVERRIDE, PATH_SEPARATOR,
  STEP_CLASS, TRIAGE_CLASS, WAVE, AGY_BACKEND, MILLISECONDS_PER_SECOND, freezeFixture, makeCheckpointFixture,
  makeLiteralPattern, makeOutsideWorkspace, makePlainDirectory, storeOverridePaths, STORE_ENVIRONMENT_NAME,
  makeStoreEnvironment,
} from './dispatch.test/harness.test.mjs';
import {
  ACCEPTANCE_FAILURE, AGGREGATE_THRESHOLDS, CONTRACT_REFUSAL, DEGRADE_KIND, DISPATCH_KIND, FAILED_DELEGATE_EXIT,
  MODIFIED_COMPONENT_KIND, MALFORMED_LEDGER_LINE, NO_MALFORMED_RECORD_COUNT, NO_OP_DIFF, PARTIAL_EDIT, RECEIPT_FIELDS,
  REGISTRATION_KIND, SECOND_WAVE, TRANSPORT_FAILURE, STORE_FAILURE, DIRTY_BASELINE, STEP_CLASS_KEY, makeDegradeRecord,
  makeDigest, makeDispatchRecord, makeFoldRecord, makeRegistrationRecord, makeReturnRecord, formatLedgerLines,
  makeObservationRecord, makeReturnMetric, makeSuccessFields,
} from './dispatch.test/ledger-records.test.mjs';
import {
  ACCESS_DENIED, makeCodedError, BLOCK_DEVICE, CHAR_DEVICE, DIRECTORY_KIND, FIFO_KIND, FILE_KIND, SOCKET_KIND,
  makeStat,
} from './ensure.test/harness.test.mjs';

const NO_RECORD_OVERRIDES = Object.freeze({});
const LINK_WORKTREE = Object.freeze(['worktree', 'add', GIT_QUIET_OPTION, '--detach']);
const addWorktree = (root, context) => {
  const linkedRoot = makeTemporaryDirectory(context);
  runGit(root, [...LINK_WORKTREE, linkedRoot, GIT_HEAD]);
  return linkedRoot;
};

const FIRST_INSTANT = '2026-08-09T00:00:00.000Z';
const SECOND_INSTANT = '2026-08-09T00:00:01.000Z';
const THIRD_INSTANT = '2026-08-09T00:00:02.000Z';
const FIRST_NONCE = 'n1';
const SECOND_NONCE = 'n2';
const THIRD_NONCE = 'n3';
const MISSING_NONCE = 'ghost';
const RETURN_SESSION = 'sess-1';
const STALE_RETURN = 'stale-return';
const MISSING_IDENTITY = 'missing-identity';
const DRAFT_CLASS = 'draft';
const OTHER_CLASSES = Object.freeze([STEP_CLASS, DRAFT_CLASS]);
const UNKNOWN_WAVE = 'wave-x';
const DIFFERENT_CONTRACT_PAIR = 'c2';
const THIRD_CONTRACT_PAIR = 'c3';
const differentContractDigest = makeDigest(DIFFERENT_CONTRACT_PAIR);
const thirdContractDigest = makeDigest(THIRD_CONTRACT_PAIR);
const RETURN_NUMERATOR = 400;
const OBSERVATION_BYTES = 500;
const RETURN_OBJECT = 'oid-a';
const OBSERVATION_OBJECT = 'oid-s';
const OBSERVATION_SCOPE = 'agent-workflow-kit/tools/dispatch-store.mjs';
const OBSERVATION_COMPONENT = 'tools/dispatch-store.mjs';
const returnMetric = freezeFixture(makeReturnMetric({
  kind: MODIFIED_COMPONENT_KIND, path: FIRST_SOURCE, objectId: RETURN_OBJECT, bytes: RETURN_NUMERATOR,
}));

const dirtyMetric = Object.freeze({ ...returnMetric, eligible: false, ineligibleReason: DIRTY_BASELINE });
const makeRegistration = (fields = NO_RECORD_OVERRIDES) =>
  makeRegistrationRecord({ timestamp: FIRST_INSTANT, ...AGGREGATE_THRESHOLDS, ...fields });
const makeDispatch = (fields = NO_RECORD_OVERRIDES) =>
  makeDispatchRecord({ nonce: FIRST_NONCE, timestamp: FIRST_INSTANT, ...fields });
const makeSuccess = (fields = NO_RECORD_OVERRIDES) => makeReturnRecord({
  nonce: FIRST_NONCE, timestamp: SECOND_INSTANT,
  ...makeSuccessFields({ sessionId: RETURN_SESSION, metric: returnMetric }), ...fields,
});
const makeFailure = (outcome, fields = NO_RECORD_OVERRIDES) => makeReturnRecord({
  nonce: FIRST_NONCE, timestamp: SECOND_INSTANT, outcome,
  sessionId: SESSION_ID_NULLABLE_OUTCOMES.includes(outcome) ? null : RETURN_SESSION, ...fields,
});
const makeFold = (returned, fields = NO_RECORD_OVERRIDES) =>
  ({ ...makeFoldRecord({ returned, timestamp: THIRD_INSTANT }), ...fields });
const makeDegrade = (fields = NO_RECORD_OVERRIDES) =>
  makeDegradeRecord({ nonce: FIRST_NONCE, timestamp: THIRD_INSTANT, ...fields });
const OBSERVED_COMPONENT = Object.freeze({
  kind: MODIFIED_COMPONENT_KIND, path: OBSERVATION_COMPONENT, objectId: OBSERVATION_OBJECT, bytes: OBSERVATION_BYTES,
});
const makeObservation = (fields) =>
  makeObservationRecord({ component: OBSERVED_COMPONENT, scope: OBSERVATION_SCOPE, timestamp: FIRST_INSTANT, ...fields });

const assertStoreStop = (exercise, reason) => assert.throws(exercise, (error) => {
  assert.equal(error.code, DELEGATION_STORE_STOP, error.message);
  assert.match(error.message, reason);
  return true;
});

const append = ({ root, environment }, record) => appendDelegationRecord({ cwd: root, record, env: environment });
const seedWave = (workspace) => append(workspace, makeRegistration());
const seedThread = (workspace) => {
  seedWave(workspace);
  append(workspace, makeDispatch());
};
const readRecords = (storePath) => readDelegationStore(storePath).records;

const EXPECTED_STORE_NAME = 'agent-workflow-delegation.jsonl';
const STORE_PATH_FIXTURE = '/fixture/' + EXPECTED_STORE_NAME;

const verifyLinkedStore = ({ root, storePath }, context) => {
  const mainStore = resolveDelegationStorePath(root, NO_STORE_OVERRIDE);
  const linkedStore = resolveDelegationStorePath(addWorktree(root, context), NO_STORE_OVERRIDE);
  assert.ok(isAbsolute(mainStore));
  assert.equal(mainStore, storePath);
  assert.equal(linkedStore, mainStore);
};

const verifyStoreName = ({ root }) => {
  const storePath = resolveDelegationStorePath(root, NO_STORE_OVERRIDE);
  assert.ok(storePath.endsWith(EXPECTED_STORE_NAME));
  assert.ok(!storePath.endsWith(RECEIPTS_BASENAME));
  assert.ok(!storePath.endsWith(FLOW_STORE_BASENAME));
};

const overrideRows = freezeFixture([
  { name: 'a relative AW_DELEGATION_STORE is refused in a plain directory',
    makeOverride: storeOverridePaths.makeRelativePath, reason: /AW_DELEGATION_STORE must be an ABSOLUTE path/u },
  { name: 'an AW_DELEGATION_STORE ending with a separator is refused', reason: /must not end with a path separator/u,
    makeOverride: storeOverridePaths.makePathWithTrailingSeparator },
]);

for (const { name, makeOverride, reason } of overrideRows) {
  it(name, (context) => {
    const { root } = makePlainDirectory(context);
    assertStoreStop(() => resolveDelegationStorePath(root, makeStoreEnvironment(makeOverride(root))), reason);
  });
}

it('outside a git work tree the resolved path is null (no override)', (context) => {
  const { root, environment } = makeOutsideWorkspace(context);
  assert.equal(resolveDelegationStorePath(root, environment), null);
});

it('the lock path is derived from the resolved store path as a sibling', () => {
  assert.equal(resolveDelegationLockPath(STORE_PATH_FIXTURE), STORE_PATH_FIXTURE + DELEGATION_LOCK_SUFFIX);
});

const REVIEW_VERDICT = 'ship';
const UNKNOWN_KIND = 'nope';
const MISSING_FILE = 'absent.jsonl';
const REAL_STORE = 'real.jsonl';
const NO_RECORDS = 0;
const SINGLE_RECORD = 1;
const TWO_RECORDS = 2;
const DIFFERENT_THRESHOLD = 5;
const RESEARCH_CLASS = 'research';
const FAILURE_OUTCOMES = Object.freeze([
  TRANSPORT_FAILURE, CONTRACT_REFUSAL, STORE_FAILURE, MISSING_IDENTITY, PARTIAL_EDIT, STALE_RETURN,
]);
const registrationLine = formatLedgerLines([makeRegistration()]);
const malformedLedger = registrationLine + MALFORMED_LEDGER_LINE
  + formatLedgerLines([{ schema: DELEGATION_SCHEMA_VERSION, kind: UNKNOWN_KIND }]);
const reviewReceiptLine = JSON.stringify({
  schema: DELEGATION_SCHEMA_VERSION, artifact: STEP_CLASS, fresh: true, fingerprint: makeDispatch().preTreeDigest,
  backend: BACKEND, verdict: REVIEW_VERDICT, grounded: true, factsHash: null, wrapperVersion: RECEIPT_FIELDS.wrapperVersion,
  timestamp: FIRST_INSTANT,
}) + LINE_FEED;

const INVALID_JSON_REASON = /line 2: invalid JSON/u;
const UNKNOWN_KIND_REASON = /line 3: unknown kind/u;
const RECEIPT_REASON = /line 1: missing field "kind"/u;
const MALFORMED_RECORD_REFUSAL = /refusing to write a malformed delegation record/u;
const MALFORMED_LEDGER_REFUSAL = /refusing to append to a delegation store carrying 1 malformed line/u;
const CANONICAL_DUPLICATE = /canonical duplicate/u;
const OUTSIDE_APPEND_REFUSAL = /there is no delegation store to append to/u;
const SYMLINK_REFUSAL = /is a symlink, not a regular file/u;
const threadAlreadyClosed = makeLiteralPattern(`thread "${FIRST_NONCE}" is already closed`);
const DIRTY_ELIGIBILITY_REFUSAL = /dispatch recorded baselineClean:false/u;
const CLEAN_OVERRIDE_REFUSAL = /claims ineligibleReason "dirty-baseline" while its dispatch recorded baselineClean:true/u;
const DIRTY_REASON_REFUSAL = /refusing to write a malformed delegation record: return: .*dirty-baseline/u;
const waveAlreadyRegistered = makeLiteralPattern(`wave "${WAVE}" is already registered`);
const nonceAlreadyDispatched = makeLiteralPattern(`nonce "${FIRST_NONCE}" already carries a dispatch`);
const dispatchMissing = makeLiteralPattern(`no dispatch for nonce "${FIRST_NONCE}"`);
const nonceAlreadyReturned = makeLiteralPattern(`nonce "${FIRST_NONCE}" already carries a return`);
const missingDegradeDispatch = makeLiteralPattern(`no dispatch for nonce "${MISSING_NONCE}"`);

const malformedReads = freezeFixture([
  { name: 'each malformed line is counted with its reason', text: malformedLedger,
    count: SINGLE_RECORD, reasons: [INVALID_JSON_REASON, UNKNOWN_KIND_REASON] },
  { name: 'a review receipt in the delegation ledger is malformed', text: reviewReceiptLine,
    count: NO_RECORDS, reasons: [RECEIPT_REASON] },
]);
describe('dispatch-store — the fail-closed reader', () => {
  it('an absent store reads as empty — no records yet is not an error', (context) => {
    const { storePath } = makePlainDirectory(context);
    const absentStore = readDelegationStore(storePath);
    assert.deepEqual(absentStore.records, EMPTY_LIST);
    assert.equal(absentStore.malformed, NO_MALFORMED_RECORD_COUNT);
    assert.equal(absentStore.readError, undefined);
  });

  for (const { name, text, count, reasons } of malformedReads) {
    it(name, (context) => {
      const { storePath } = makePlainDirectory(context);
      writeFileSync(storePath, text);
      const parsed = readDelegationStore(storePath);
      assert.equal(parsed.records.length, count);
      assert.equal(parsed.malformed, reasons.length);
      for (const [index, reason] of reasons.entries()) assert.match(parsed.malformedReasons[index], reason);
    });
  }

  it('parseDelegationStoreText skips blank lines only', () => {
    const parsed = parseDelegationStoreText(LINE_FEED + registrationLine + LINE_FEED);
    assert.equal(parsed.records.length, SINGLE_RECORD);
    assert.equal(parsed.malformed, NO_MALFORMED_RECORD_COUNT);
  });

  it('a dangling symlink in place of the store is a readError, never an empty store', (context) => {
    const { root, storePath } = makePlainDirectory(context);
    symlinkSync(join(root, MISSING_FILE), storePath);
    assert.notEqual(readDelegationStore(storePath).readError, undefined);
  });
});

const leaveStoreAbsent = () => undefined;
const writeMalformedStore = ({ storePath }) => writeFileSync(storePath, MALFORMED_LEDGER_LINE);
const linkStore = ({ root, storePath }) => {
  const target = join(root, REAL_STORE);
  writeFileSync(target, EMPTY_TEXT);
  symlinkSync(target, storePath);
};
const appendRefusals = freezeFixture([
  { name: 'a malformed record is refused before any write', prepare: leaveStoreAbsent,
    record: makeRegistration({ waveId: EMPTY_TEXT }), reason: MALFORMED_RECORD_REFUSAL },
  { name: 'appending to a malformed ledger names the refusal', prepare: writeMalformedStore,
    record: makeRegistration(), reason: MALFORMED_LEDGER_REFUSAL },
  { name: 'a symlinked store leaf refuses before the write', prepare: linkStore,
    record: makeRegistration(), reason: SYMLINK_REFUSAL },
]);
describe('dispatch-store — append: validate, then the semantic preflight on the LOCKED snapshot', () => {
  it('a valid record appends atomically and the lock is released — no tmp or lock file remains', (context) => {
    const workspace = makePlainDirectory(context);
    const { storePath, root } = workspace;
    const written = append(workspace, makeRegistration());
    assert.equal(written.writtenPath, storePath);
    assert.equal(readRecords(storePath).length, SINGLE_RECORD);
    assert.deepEqual(readdirSync(root), [DELEGATION_STORE_BASENAME]);
  });

  it('a canonical-digest duplicate refuses — a key-order-permuted replay is the SAME record', (context) => {
    const workspace = makePlainDirectory(context);
    const registration = makeRegistration();
    append(workspace, registration);
    const permuted = Object.fromEntries(Object.entries(registration).reverse());
    assert.notEqual(JSON.stringify(permuted), JSON.stringify(registration));
    assertStoreStop(() => append(workspace, permuted), CANONICAL_DUPLICATE);
  });

  it('appending outside a git tree without an override is a named refusal', (context) => {
    const workspace = makeOutsideWorkspace(context);
    assertStoreStop(() => append(workspace, makeRegistration()), OUTSIDE_APPEND_REFUSAL);
  });

  for (const { name, prepare, record, reason } of appendRefusals) {
    it(name, (context) => {
      const workspace = makePlainDirectory(context);
      prepare(workspace);
      assertStoreStop(() => append(workspace, record), reason);
      assert.deepEqual(readRecords(workspace.storePath), EMPTY_LIST);
    });
  }
});

const waveRefusals = freezeFixture([
  { name: 'a duplicate pre-registration for a wave refuses — registration is immutable per wave',
    records: [makeRegistration({ minPerClass: DIFFERENT_THRESHOLD })], reason: waveAlreadyRegistered },
  { name: 'an unregistered wave refuses dispatch, observation and degrade records',
    records: [makeDispatch({ waveId: UNKNOWN_WAVE }), makeObservation({ waveId: UNKNOWN_WAVE }),
      makeDegrade({ waveId: UNKNOWN_WAVE, nonce: null })],
    reason: makeLiteralPattern(`names the UNREGISTERED wave "${UNKNOWN_WAVE}"`) },
  { name: 'an unregistered class refuses dispatch, observation and degrade records',
    records: [makeDispatch({ stepClass: DRAFT_CLASS }), makeObservation({ stepClass: TRIAGE_CLASS }),
      makeDegrade({ stepClass: RESEARCH_CLASS, nonce: null })],
    reason: makeLiteralPattern(`is not among the classes wave "${WAVE}" registered (${STEP_CLASS})`) },
]);

describe('dispatch-store — wave rules', () => {
  it('a SECOND wave registers freely — immutability is per wave, never global', (context) => {
    const workspace = makePlainDirectory(context);
    const { storePath } = workspace;
    seedWave(workspace);
    append(workspace, makeRegistration({ waveId: SECOND_WAVE }));
    assert.equal(readRecords(storePath).filter((record) => record.kind === REGISTRATION_KIND).length, TWO_RECORDS);
  });

  for (const { name, records, reason } of waveRefusals) {
    it(name, (context) => {
      const workspace = makePlainDirectory(context);
      seedWave(workspace);
      for (const record of records) assertStoreStop(() => append(workspace, record), reason);
      append(workspace, makeDispatch());
      assert.deepEqual(readRecords(workspace.storePath), [makeRegistration(), makeDispatch()]);
    });
  }

  it('a wave registering SEVERAL classes admits each of them', (context) => {
    const workspace = makePlainDirectory(context);
    const { storePath } = workspace;
    append(workspace, makeRegistration({ stepClasses: OTHER_CLASSES }));
    append(workspace, makeDispatch());
    append(workspace, makeDispatch({ nonce: SECOND_NONCE, stepClass: DRAFT_CLASS }));
    assert.deepEqual(readRecords(storePath).filter((record) => record.kind === DISPATCH_KIND).map(({ stepClass }) => stepClass), OTHER_CLASSES);
  });
});

const SECOND_RETRY_INDEX = 2;
const ORIGIN_RETRY_CAP = 1;
const EXPANDED_RETRY_CAP = 9;
const SECOND_FAILURE_INSTANT = '2026-08-09T00:00:04.000Z';
const BUDGET_OVERFLOW_INSTANT = '2026-08-09T00:00:05.000Z';
const EXTRA_SUCCESSOR_INSTANT = '2026-08-09T00:00:06.000Z';
const makeRetry = (fields = NO_RECORD_OVERRIDES) => makeDispatch({
  nonce: SECOND_NONCE, retryOf: FIRST_NONCE, retryIndex: FIRST_RETRY, timestamp: THIRD_INSTANT,
  contractDigest: differentContractDigest, ...fields,
});
const transportFailure = freezeFixture(makeFailure(TRANSPORT_FAILURE));
const acceptanceFailure = freezeFixture(makeSuccess({ outcome: ACCEPTANCE_FAILURE, exitStatus: FAILED_DELEGATE_EXIT }));
const registeredWave = freezeFixture(makeRegistration());
const normalDispatch = freezeFixture(makeDispatch());
const closedThread = Object.freeze([registeredWave, normalDispatch, transportFailure]);
const makeSeededLedger = (context, records) => {
  const workspace = makePlainDirectory(context);
  records.forEach((record) => append(workspace, record));
  return workspace;
};

const normalReturn = freezeFixture(makeSuccess());
const returnedThread = Object.freeze([registeredWave, normalDispatch, normalReturn]);
const otherReturn = freezeFixture(makeSuccess({ nonce: SECOND_NONCE, timestamp: THIRD_INSTANT }));
const MISSING_RETURN_DIGEST_PAIR = '77';
const DIFFERENT_TREE_DIGEST_PAIR = '66';
const foldRefusals = freezeFixture([
  { name: 'a fold before any return refuses', prefix: [registeredWave, normalDispatch], record: makeFold(normalReturn),
    reason: makeLiteralPattern(`nonce "${FIRST_NONCE}" carries no return`) },
  { name: 'an unresolved return digest refuses', prefix: returnedThread,
    record: makeFold(normalReturn, { returnDigest: makeDigest(MISSING_RETURN_DIGEST_PAIR) }), reason: /returnDigest .* matches no record in the store/u },
  { name: 'a digest naming a dispatch instead of a return refuses', prefix: returnedThread,
    record: makeFold(normalReturn, { returnDigest: canonicalDelegationDigest(normalDispatch) }),
    reason: makeLiteralPattern(`returnDigest resolves to a ${DISPATCH_KIND} record, not a return`) },
  { name: 'a return digest from another thread refuses',
    prefix: [...returnedThread, makeDispatch({ nonce: SECOND_NONCE, timestamp: SECOND_INSTANT }), otherReturn],
    record: makeFold(otherReturn, { nonce: FIRST_NONCE }),
    reason: makeLiteralPattern(`returnDigest resolves to the return of nonce "${SECOND_NONCE}"`) },
  { name: 'a tree digest different from the folded return refuses', prefix: returnedThread,
    record: makeFold(normalReturn, { treeDigestAtFold: makeDigest(DIFFERENT_TREE_DIGEST_PAIR) }),
    reason: /treeDigestAtFold .* does not equal the folded return's postTreeDigest/u },
]);

const RETURN_BINDING_PREFIX = 'return: ';
const DEGRADE_BINDING_PREFIX = 'degrade: ';
const BINDING_SUFFIX = ' .* does not equal its dispatch';
const WAVE_FIELD = 'waveId';
const BACKEND_FIELD = 'backend';
const CONTRACT_DIGEST_FIELD = 'contractDigest';
const PRE_TREE_DIGEST_FIELD = 'preTreeDigest';
const FOREIGN_CONTRACT_DIGEST_PAIR = '99';
const FOREIGN_PRE_TREE_DIGEST_PAIR = '88';
const degradeWaveMismatch = makeLiteralPattern(DEGRADE_BINDING_PREFIX + WAVE_FIELD, { suffixSource: BINDING_SUFFIX });
const degradeClassMismatch = makeLiteralPattern(DEGRADE_BINDING_PREFIX + STEP_CLASS_KEY, { suffixSource: BINDING_SUFFIX });

const threadRefusals = freezeFixture([
  { name: 'a duplicate dispatch nonce refuses', prefix: [registeredWave, normalDispatch],
    record: makeDispatch({ timestamp: SECOND_INSTANT }), reason: nonceAlreadyDispatched },
  { name: 'a return without a dispatch refuses', prefix: [registeredWave], record: normalReturn, reason: dispatchMissing },
  { name: 'a second return for a nonce refuses', prefix: returnedThread, reason: nonceAlreadyReturned,
    record: makeSuccess({ outcome: STALE_RETURN, exitStatus: FAILED_DELEGATE_EXIT, timestamp: THIRD_INSTANT }) },
  { name: 'a degrade without its dispatch refuses', prefix: [registeredWave],
    record: makeDegrade({ nonce: MISSING_NONCE }), reason: missingDegradeDispatch },
  ...[
    { field: BACKEND_FIELD, replacement: AGY_BACKEND },
    { field: CONTRACT_DIGEST_FIELD, replacement: makeDigest(FOREIGN_CONTRACT_DIGEST_PAIR) },
    { field: PRE_TREE_DIGEST_FIELD, replacement: makeDigest(FOREIGN_PRE_TREE_DIGEST_PAIR) },
  ].map(({ field, replacement }) => ({
    name: `return correlation requires the dispatch's ${field}`, prefix: [registeredWave, normalDispatch],
    record: makeSuccess({ [field]: replacement }),
    reason: makeLiteralPattern(RETURN_BINDING_PREFIX + field, { suffixSource: BINDING_SUFFIX }),
  })),
  { name: 'a folded follow-up refuses after a degrade closes the thread', prefix: [...returnedThread, makeDegrade()],
    record: makeFold(normalReturn), reason: threadAlreadyClosed },
]);
const threadClosures = freezeFixture([
  { name: 'a fold closes an acceptance-failure return', prefix: [registeredWave, normalDispatch, acceptanceFailure],
    close: makeFold(acceptanceFailure) },
  { name: 'a degrade closes a successful return', prefix: returnedThread, close: makeDegrade() },
  { name: 'a degrade closes a returnless dispatch', prefix: [registeredWave, normalDispatch], close: makeDegrade() },
]);
const readThread = ({ storePath }) => delegationThreadState(readRecords(storePath), FIRST_NONCE);

const dirtyThread = freezeFixture([registeredWave, makeDispatch({ baselineClean: false })]);
const makeDirtyThread = (context) => makeSeededLedger(context, dirtyThread);
const runRefusalTable = (rows) => {
  for (const { name, prefix, record, reason } of rows) {
    it(name, (context) => {
      const workspace = makeSeededLedger(context, prefix);
      assertStoreStop(() => append(workspace, record), reason);
    });
  }
};

describe('dispatch-store — thread transitions, correlation and terminality', () => {
  runRefusalTable(threadRefusals);
  runRefusalTable(foldRefusals);

  for (const { name, prefix, close } of threadClosures) {
    it(name, (context) => {
      const workspace = makeSeededLedger(context, prefix);
      assert.equal(readThread(workspace).terminal, false);
      append(workspace, close);
      assert.equal(readThread(workspace).terminal, true);
    });
  }
  for (const outcome of FAILURE_OUTCOMES) {
    it(`${outcome} closes its thread and refuses follow-ups`, (context) => {
      const returned = makeFailure(outcome);
      const workspace = makeSeededLedger(context, [registeredWave, normalDispatch, returned]);
      assert.equal(readThread(workspace).terminal, true);
      assertStoreStop(() => append(workspace, makeFold(returned)), threadAlreadyClosed);
      assertStoreStop(() => append(workspace, makeDegrade()), threadAlreadyClosed);
    });
  }
  it('a PRE-DISPATCH degrade (nonce null) lands on a registered wave — there is no thread to name', (context) => {
    const workspace = makePlainDirectory(context);
    const { storePath } = workspace;
    seedWave(workspace);
    append(workspace, makeDegrade({ nonce: null }));
    assert.equal(readRecords(storePath).filter((record) => record.kind === DEGRADE_KIND).length, SINGLE_RECORD);
  });

  it('a threaded degrade binds BOTH waveId and stepClass to its dispatch — a foreign wave never closes a thread', (context) => {
    const workspace = makePlainDirectory(context);
    append(workspace, makeRegistration({ stepClasses: OTHER_CLASSES }));
    append(workspace, makeDispatch());
    append(workspace, makeRegistration({ waveId: SECOND_WAVE, timestamp: SECOND_INSTANT }));
    assertStoreStop(() => append(workspace, makeDegrade({ waveId: SECOND_WAVE })), degradeWaveMismatch);
    assertStoreStop(() => append(workspace, makeDegrade({ stepClass: DRAFT_CLASS })), degradeClassMismatch);
    append(workspace, makeDegrade());
    assert.equal(readThread(workspace).terminal, true);
  });

  it('the D5 baseline implication is enforced where it CAN be: baselineClean lives on the dispatch', (context) => {
    assertStoreStop(() => append(makeDirtyThread(context), makeSuccess()), DIRTY_ELIGIBILITY_REFUSAL);
    const noDiffReturn = append(makeDirtyThread(context), makeFailure(ACCEPTANCE_FAILURE));
    assert.equal(noDiffReturn.record.metric.ineligibleReason, NO_OP_DIFF);
    const dirtyReturn = append(makeDirtyThread(context), makeSuccess({ metric: dirtyMetric }));
    assert.equal(dirtyReturn.record.metric.ineligibleReason, DIRTY_BASELINE);
    const workspace = makePlainDirectory(context);
    seedThread(workspace);
    assertStoreStop(
      () => append(workspace, makeSuccess({ metric: dirtyMetric })),
      CLEAN_OVERRIDE_REFUSAL,
    );
  });

  it('dirty-baseline never REPLACES a locally provable reason — the record refuses before the store sees it', (context) => {
    const workspace = makeDirtyThread(context);
    assertStoreStop(
      () => append(workspace, makeFailure(ACCEPTANCE_FAILURE, {
        metric: { ...makeFailure(ACCEPTANCE_FAILURE).metric, ineligibleReason: DIRTY_BASELINE },
      })),
      DIRTY_REASON_REFUSAL,
    );
  });
});

const retryRefusals = freezeFixture([
  { name: 'a missing retryOf target refuses', prefix: [registeredWave], record: makeRetry({ retryOf: MISSING_NONCE }),
    reason: makeLiteralPattern(`no dispatch for nonce "${MISSING_NONCE}"`) },
  { name: 'an open retry origin refuses', prefix: [registeredWave, normalDispatch], record: makeRetry(),
    reason: makeLiteralPattern(`thread "${FIRST_NONCE}" is still OPEN`) },
  { name: 'a retry index gap refuses', prefix: closedThread, record: makeRetry({ retryIndex: SECOND_RETRY_INDEX }),
    reason: makeLiteralPattern(`retryIndex ${SECOND_RETRY_INDEX} must be ${FIRST_RETRY}`) },
  { name: 'the origin retry cap governs the whole chain',
    prefix: [registeredWave, makeDispatch({ retryCap: ORIGIN_RETRY_CAP }), transportFailure,
      makeRetry({ retryCap: ORIGIN_RETRY_CAP }),
      makeFailure(TRANSPORT_FAILURE, { nonce: SECOND_NONCE, contractDigest: differentContractDigest, timestamp: SECOND_FAILURE_INSTANT })],
    record: makeRetry({ nonce: THIRD_NONCE, retryOf: SECOND_NONCE, retryIndex: SECOND_RETRY_INDEX, retryCap: EXPANDED_RETRY_CAP,
      contractDigest: thirdContractDigest, timestamp: BUDGET_OVERFLOW_INSTANT }),
    reason: makeLiteralPattern(`retryIndex ${SECOND_RETRY_INDEX} exceeds the retryCap ${ORIGIN_RETRY_CAP} recorded on the thread's ORIGIN dispatch`) },
  { name: 'a cross-wave retry refuses',
    prefix: [...closedThread, makeRegistration({ waveId: SECOND_WAVE, timestamp: SECOND_INSTANT })],
    record: makeRetry({ waveId: SECOND_WAVE }),
    reason: makeLiteralPattern(`wave "${SECOND_WAVE}" but its retry origin "${FIRST_NONCE}" was dispatched in wave "${WAVE}"`) },
  { name: 'a retry origin admits only one successor', prefix: [...closedThread, makeRetry()],
    record: makeRetry({ nonce: THIRD_NONCE, timestamp: EXTRA_SUCCESSOR_INSTANT }),
    reason: makeLiteralPattern(`thread "${FIRST_NONCE}" already has the retry successor "${SECOND_NONCE}"`) },
  ...[makeSuccess(), acceptanceFailure].map((returned) => ({
    name: `a thread folded after ${returned.outcome} cannot be retried`,
    prefix: [registeredWave, normalDispatch, returned, makeFold(returned)], record: makeRetry(),
    reason: makeLiteralPattern(`thread "${FIRST_NONCE}" was closed by its fold`),
  })),
  { name: 'a retry in another step class refuses',
    prefix: [makeRegistration({ stepClasses: OTHER_CLASSES }), normalDispatch, transportFailure],
    record: makeRetry({ stepClass: DRAFT_CLASS }),
    reason: makeLiteralPattern(`its retry origin "${FIRST_NONCE}" was dispatched as "${STEP_CLASS}"`) },
]);

const CONTRACT_RETRY_REFUSAL = /retries a contract-refusal thread and must carry a DIFFERENT contractDigest/u;
const retryClosures = freezeFixture([
  { name: 'retrying a failure opens a fresh thread', close: transportFailure },
  { name: 'retrying a degrade opens a fresh thread', close: makeDegrade() },
]);

describe('dispatch-store — retry rules', () => {
  runRefusalTable(retryRefusals);

  it('a contract-refusal retry requires a changed contract digest', (context) => {
    const workspace = makeSeededLedger(context, [registeredWave, normalDispatch, makeFailure(CONTRACT_REFUSAL)]);
    assertStoreStop(() => append(workspace, makeRetry({ contractDigest: normalDispatch.contractDigest })), CONTRACT_RETRY_REFUSAL);
    append(workspace, makeRetry());
    assert.equal(delegationThreadState(readRecords(workspace.storePath), SECOND_NONCE).open, true);
  });

  for (const { name, close } of retryClosures) {
    it(name, (context) => {
      const workspace = makeSeededLedger(context, [registeredWave, normalDispatch, close, makeRetry()]);
      const thread = delegationThreadState(readRecords(workspace.storePath), SECOND_NONCE);
      assert.equal(thread.terminal, false);
      assert.equal(thread.dispatch.retryOf, FIRST_NONCE);
    });
  }
});

const APPENDER_FILENAME = 'appender.mjs';
const APPENDER_WAVES = Object.freeze(['w1', 'w2', 'w3', 'w4', 'w5']);
const BLOCKED_WAVE = 'blocked';
const READY_SIGNAL = 'R';
const WAITING_SIGNAL = 'W';
const STREAM_DATA_EVENT = 'data';
const CLOSE_EVENT = 'close';
const ERROR_EVENT = 'error';
const RELEASE_TOKEN = '.';
const APPENDER_BOUND_SECONDS = 120;
const APPENDER_BOUND_MILLISECONDS = APPENDER_BOUND_SECONDS * MILLISECONDS_PER_SECOND;
const COMMA_SPACE = ', ';
const RELEASE_CHANNEL_CLOSED = 'release channel closed before the lock became available';
const STANDARD_INPUT_DESCRIPTOR = 0;
const STANDARD_OUTPUT_DESCRIPTOR = 1;
const FIRST_OPERAND_INDEX = 2;
const RELEASE_BYTE_COUNT = 1;
const END_OF_INPUT = 0;
const FIXED_LOCK_INSTANT = 0;
const NO_APPENDER_DIAGNOSTICS = 0;
const NO_PEER_CLOSURES = 0;
const NO_INJECTIONS = Object.freeze({});
const HOLDER_BODY = '{"pid":1,"host":"elsewhere"}';
const HOLDER_READ_REFUSAL = /the read\/close custody failed/u;
const LOCK_NOUNS = Object.freeze({ store: 'delegation store', adj: 'delegation-store', record: 'delegation record' });
const LOCK_ENVIRONMENT_NAMES = Object.freeze({
  store: STORE_ENVIRONMENT_NAME, waitKnob: 'AW_DELEGATION_LOCK_WAIT_MS', pollKnob: 'AW_DELEGATION_LOCK_POLL_MS',
});
const storeModuleUrl = new URL('./dispatch-store.mjs', import.meta.url);
const childSource = `import { readSync, writeSync } from 'node:fs';
import { Buffer } from 'node:buffer';
import { appendDelegationRecord } from ${JSON.stringify(storeModuleUrl.href)};
// A named import from node:process reads process.stdin, which turns descriptor 0 non-blocking (readSync: EAGAIN).
const waveId = process.argv[${FIRST_OPERAND_INDEX}];
const blocked = waveId === ${JSON.stringify(BLOCKED_WAVE)};
const reportSignal = (signal) => writeSync(${STANDARD_OUTPUT_DESCRIPTOR}, signal);
const waitForRelease = () => {
  reportSignal(blocked ? ${JSON.stringify(READY_SIGNAL)} : ${JSON.stringify(WAITING_SIGNAL)});
  if (readSync(${STANDARD_INPUT_DESCRIPTOR}, Buffer.alloc(${RELEASE_BYTE_COUNT})) === ${END_OF_INPUT}) {
    throw new Error(${JSON.stringify(RELEASE_CHANNEL_CLOSED)});
  }
};
if (!blocked) {
  reportSignal(${JSON.stringify(READY_SIGNAL)});
  waitForRelease();
}
appendDelegationRecord({
  record: { ...${JSON.stringify(makeRegistration())}, waveId },
  deps: { now: () => ${FIXED_LOCK_INSTANT}, sleep: waitForRelease },
});
`;

const writeAppender = ({ root }) => {
  const runner = join(root, APPENDER_FILENAME);
  writeFileSync(runner, childSource);
  return runner;
};

const readAppenderSignals = async function* (stdout) {
  for await (const chunk of stdout.setEncoding(TEXT_ENCODING)) yield* chunk;
};

const startAppender = ({ root, environment }, { runner, waveId }) => {
  const child = spawn(execPath, [runner, waveId], {
    cwd: root, env: makeEnvironment(root, environment), timeout: APPENDER_BOUND_MILLISECONDS,
  });
  const errors = [];
  child.stderr.setEncoding(TEXT_ENCODING).on(STREAM_DATA_EVENT, (chunk) => errors.push(chunk));
  child.on(ERROR_EVENT, (error) => errors.push(error.message));
  child.stdin.on(ERROR_EVENT, (error) => errors.push(error.message));
  const closed = new Promise((resolveClose) => child.once(CLOSE_EVENT, (status, signal) => resolveClose({ status, signal })));
  const assertExited = async () => {
    const { status, signal } = await closed;
    assert.equal(status, SUCCESS_EXIT, `appender ${waveId} failed (signal ${signal}): ${errors.join(EMPTY_TEXT)}`);
    assert.equal(errors.length, NO_APPENDER_DIAGNOSTICS, errors.join(EMPTY_TEXT));
  };
  return { child, closed, signals: readAppenderSignals(child.stdout), assertExited, errors, waveId,
    state: { closed: false, waiting: false, peerClosuresAtRelease: NO_PEER_CLOSURES } };
};

const expectAppenderSignal = async ({ signals, waveId, assertExited, errors }, expected) => {
  const { value: signal, done } = await signals.next();
  if (done) await assertExited();
  assert.equal(signal, expected, `appender ${waveId} expected ${expected}: ${errors.join(EMPTY_TEXT)}`);
};
const waitForAppenderStart = async (appender) => {
  await expectAppenderSignal(appender, READY_SIGNAL);
  await expectAppenderSignal(appender, WAITING_SIGNAL);
};
const sendRelease = ({ child, state }, peerClosures) => {
  state.waiting = false;
  state.peerClosuresAtRelease = peerClosures;
  if (child.stdin.writable) child.stdin.write(RELEASE_TOKEN);
};
const stopAppender = ({ child, closed }) => {
  child.kill();
  return closed;
};

const releaseWaitingAppenders = (appenders) => {
  const running = appenders.filter(({ state }) => !state.closed);
  const peerClosures = appenders.length - running.length;
  for (const appender of running) {
    const { state } = appender;
    if (state.waiting && peerClosures > state.peerClosuresAtRelease) sendRelease(appender, peerClosures);
  }
  if (running.length && running.every(({ state }) => state.waiting)) {
    assert.fail(`appenders deadlocked: ${running.map(({ waveId }) => waveId).join(COMMA_SPACE)}`);
  }
};
const watchAppenderSignals = async ({ signals, state, waveId }, appenders) => {
  for await (const signal of signals) {
    assert.equal(signal, WAITING_SIGNAL, `unexpected signal from appender ${waveId}`);
    state.waiting = true;
    releaseWaitingAppenders(appenders);
  }
};
const watchAppenderClose = async (appender, appenders) => {
  await appender.assertExited();
  appender.state.closed = true;
  releaseWaitingAppenders(appenders);
};

const readWaveIds = (records) => records.map(({ waveId }) => waveId);
it('N concurrent appenders all land — no lost update, no torn line', async (context) => {
  const workspace = makePlainDirectory(context);
  const runner = writeAppender(workspace);
  const appenders = APPENDER_WAVES.map((waveId) => startAppender(workspace, { runner, waveId }));
  try {
    await Promise.all(appenders.map(waitForAppenderStart));
    appenders.forEach((appender) => sendRelease(appender, NO_PEER_CLOSURES));
    await Promise.all(appenders.flatMap((appender) => [
      watchAppenderSignals(appender, appenders), watchAppenderClose(appender, appenders),
    ]));
    const { records, malformed } = readDelegationStore(workspace.storePath);
    assert.equal(malformed, NO_MALFORMED_RECORD_COUNT);
    assert.deepEqual(readWaveIds(records).sort(), APPENDER_WAVES);
    assert.ok(!readdirSync(workspace.root).includes(DELEGATION_STORE_BASENAME + DELEGATION_LOCK_SUFFIX));
  } finally {
    await Promise.all(appenders.map(stopAppender));
  }
});

const LOCK_PROBE_FAILURE = 'probe failed';
const holderConstants = Object.freeze({ get O_NONBLOCK() { throw new Error(LOCK_PROBE_FAILURE); } });

it('a holder read that throws is the typed custody stop', (context) => {
  const { root, storePath, environment } = makePlainDirectory(context);
  writeFileSync(resolveDelegationLockPath(storePath), HOLDER_BODY);
  assertStoreStop(() => appendDelegationRecord({
    cwd: root, record: makeRegistration(), env: environment, deps: { holderIo: { constants: holderConstants } },
  }), HOLDER_READ_REFUSAL);
});

const verifyBlocked = async (appender, storePath) => {
  await expectAppenderSignal(appender, READY_SIGNAL);
  assert.equal(appender.child.exitCode, null);
  assert.deepEqual(readRecords(storePath), EMPTY_LIST);
};

it('a held lock blocks an appender that reports entering the contention lane', async (context) => {
  const workspace = makePlainDirectory(context);
  const { storePath, environment } = workspace;
  const runner = writeAppender(workspace);
  const parentLock = createStoreAppendLane({
    nouns: LOCK_NOUNS, envNames: LOCK_ENVIRONMENT_NAMES, stop: (message) => new Error(message),
    resolveStorePath: resolveDelegationStorePath, resolveLockPath: resolveDelegationLockPath,
    validateRecord: () => ({ ok: true }), parseStoreText: parseDelegationStoreText,
  });
  const held = parentLock.acquireLock(storePath, environment, { now: () => FIXED_LOCK_INSTANT });
  const appender = startAppender(workspace, { runner, waveId: BLOCKED_WAVE });
  context.after(() => stopAppender(appender));
  try {
    await verifyBlocked(appender, storePath);
  } finally {
    assert.equal(parentLock.releaseLock(held.lockPath, held.lockFd, held.lockIdentity, NO_INJECTIONS), null);
  }
  appender.child.stdin.end(RELEASE_TOKEN);
  await appender.assertExited();
  assert.deepEqual(readWaveIds(readRecords(storePath)), [BLOCKED_WAVE]);
});

const UNSTAGED_PATH = 'unstaged.txt';
const MOVED_TEXT = 'moved\n';
const BINARY_PATH = 'bin.dat';
const BINARY_BYTES = Object.freeze([0x41, 0x00, 0x42]);
const ODD_PATH = 'oddity';
const EXCLUDED_PATH = 'nevercommit';
const PLAIN_BYTES = 'plain\n';
const UNSTATABLE = 'unstatable';
const NONREGULAR_KINDS = Object.freeze([DIRECTORY_KIND, UNSTATABLE]);
const EXCLUDED_KINDS = Object.freeze([CHAR_DEVICE, BLOCK_DEVICE, FIFO_KIND, SOCKET_KIND]);
const EXPECTED_FINGERPRINT_NAME = 'the uncommitted-state fingerprint';
const fingerprintRefusal = makeLiteralPattern(`cannot compute ${EXPECTED_FINGERPRINT_NAME}`);
const symlinkMarker = makeLiteralPattern(`untracked-symlink:${LINK_PATH} -> ${BASE_PATH}${LINE_FEED}`);
const binaryMarker = makeLiteralPattern(`untracked-binary:${BINARY_PATH}${LINE_FEED}`);
const nonregularMarker = makeLiteralPattern(`untracked-nonregular:${ODD_PATH}${LINE_FEED}`);

const classifyPath = (relativePath, kind) => (path) => {
  if (!path.endsWith(PATH_SEPARATOR + relativePath)) return makeStat(FILE_KIND);
  if (kind === UNSTATABLE) throw makeCodedError(ACCESS_DENIED);
  return makeStat(kind);
};
const assertFingerprintParity = (root, filesystem) =>
  assert.equal(uncommittedStateFingerprint(root, filesystem), computeTreeFingerprint(root, filesystem));

const verifyFingerprintDelegation = ({ root }) => {
  writeFileSync(join(root, UNSTAGED_PATH), MOVED_TEXT);
  assertFingerprintParity(root);
};

const verifySymlinkAndBinary = ({ root }) => {
  symlinkSync(BASE_PATH, join(root, LINK_PATH));
  writeFileSync(join(root, BINARY_PATH), Buffer.from(BINARY_BYTES));
  const payload = computeFingerprintPayload(root).toString(TEXT_ENCODING);
  assert.match(payload, symlinkMarker);
  assert.match(payload, binaryMarker);
  assertFingerprintParity(root);
};

const pathClasses = freezeFixture([
  { name: 'directories and unstatable paths are name-only in the fingerprint', kinds: NONREGULAR_KINDS,
    path: ODD_PATH, markers: [nonregularMarker], forbidden: PLAIN_BYTES },
  { name: 'the fingerprint excludes char, block, FIFO and socket paths', kinds: EXCLUDED_KINDS,
    path: EXCLUDED_PATH, markers: EMPTY_LIST, forbidden: EXCLUDED_PATH },
]);
const verifySpecialPaths = ({ root }, { path, kinds, markers, forbidden }) => {
  writeFileSync(join(root, path), PLAIN_BYTES);
  for (const kind of kinds) {
    const filesystem = { lstat: classifyPath(path, kind) };
    const payload = computeFingerprintPayload(root, filesystem).toString(TEXT_ENCODING);
    markers.forEach((marker) => assert.match(payload, marker, kind));
    assert.ok(!payload.includes(forbidden), kind);
    assertFingerprintParity(root, filesystem);
  }
};

it('the contract has one name, and the helper states it', () => {
  assert.equal(UNCOMMITTED_STATE_FINGERPRINT, EXPECTED_FINGERPRINT_NAME);
});
it('outside a git work tree the fingerprint helper refuses', (context) => {
  const root = makeTemporaryDirectory(context);
  assertStoreStop(() => uncommittedStateFingerprint(root), fingerprintRefusal);
});

const workspaceRows = freezeFixture([
  { name: 'one absolute store path is shared by the main and linked work trees', verify: verifyLinkedStore },
  { name: 'the delegation store is separate from the review receipts and flow stores', verify: verifyStoreName },
  { name: 'the fingerprint helper delegates to the core', verify: verifyFingerprintDelegation },
  { name: 'the fingerprint names a symlink and its target and marks a binary file', verify: verifySymlinkAndBinary },
  ...pathClasses.map((row) => ({ name: row.name, verify: (workspace) => verifySpecialPaths(workspace, row) })),
]);

it('store resolution and fingerprints in a committed work tree', async (context) => {
  const { checkCopy } = await makeCheckpointFixture(context, COMMITTED_BASE_SHAPE);
  for (const { name, verify } of workspaceRows) await checkCopy(name, verify);
});
