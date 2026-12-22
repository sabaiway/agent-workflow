import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { Buffer } from 'node:buffer';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { EMPTY_TEXT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import {
  GIT_ADD_ARGUMENTS, GIT_DIRECTORY, GIT_LIST_FILES_COMMAND,
  initializeRepositoryWithIdentity, makeEnvironment, makeTemporaryDirectory, runGit,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { enumerateReturnedObjects, computeReturnedDiff } from '../exec-producer.mjs';
import { HEAD_BASELINE, validateDelegationRecord } from '../dispatch-record.mjs';
import { computeBasePayload, computeBaseFingerprint } from '../dispatch-baseline.mjs';
import { computeFingerprintPayload, computeTreeFingerprint } from '../core-evidence.mjs';
import { uncommittedStateFingerprint, DELEGATION_STORE_STOP } from '../dispatch-store.mjs';
import { delegationSemanticPreflight } from '../dispatch-store-read.mjs';
import { buildRegistration, buildDispatch, buildReturn } from '../delegation-harness.test.mjs';
import {
  BASE_PATH, BINARY_KIND, COMMITTED_BASE_SHAPE, EMPTY_LIST, INJECTED_REPOSITORY_ROOT, PATH_SEPARATOR, UNBORN_SHAPE,
  UNBORN_REFUSAL, freezeFixture, hashBytes, loadDispatchWorkspace, makeCheckpointFixture, makeLiteralPattern,
  BASE_FILE, assertAnswerRefused,
} from '../dispatch.test/harness.test.mjs';
import {
  FAILED_DELEGATE_EXIT, SUBMODULE_COMPONENT, TRANSPORT_FAILURE, LEDGER_FILENAME, makeDeletedEntry, makeModifiedEntry,
  makeNewEntry, makeTypedEntry, NEW_IMAGE_ID_PREFIX,
} from '../dispatch.test/ledger-records.test.mjs';
import {
  IGNORE_SUBMODULES, INDEX_FILENAME, INJECTED_GIT_FAILURE, NUMSTAT_FLAG, PATH_OPERANDS, RAW_FLAG, SINGLE_ENTRY_COUNT,
  SUBMODULE_PATH, WRITE_TREE, assertBothProducerRefusals, commitFixture, readCommittedTree, readFixtureGitBytes,
  readHeadCommit, readGitText, readReturnedEntries, snapshotTree, stagePath, watchCheckpointGit, watchFingerprintGit,
  makeObjectId, stageBaseTextOnly,
} from '../dispatch.test/repository-tree.test.mjs';
import { makeCheckpointBaseline } from '../dispatch.test/verb-drivers.test.mjs';
import { FIRST_RETRY } from '../dispatch.test/dispatch-files.test.mjs';
import { EMPTY_LENGTH } from '../ensure.test/harness.test.mjs';

const SUBMODULE_FILE = 'f.txt';
const INITIAL_SUBMODULE_TEXT = 'one\n';
const UPDATED_SUBMODULE_TEXT = 'two\n';
const INITIAL_SUBMODULE_MESSAGE = 'initial submodule contents';
const UPDATED_SUBMODULE_MESSAGE = 'updated submodule contents';
const INITIAL_GITLINK_MESSAGE = 'base gitlink';
const UPDATED_GITLINK_MESSAGE = 'head gitlink';
const SNAPSHOT_PATH = 'snapshot.txt';
const SNAPSHOT_TEXT = 'snapshot content\n';
const EDITED_TEXT = 'edited\n';
const DIFF_REMOVAL = '-';
const DIFF_ADDITION = '+';
const snapshotDiff = makeLiteralPattern(DIFF_REMOVAL + SNAPSHOT_TEXT + DIFF_ADDITION + EDITED_TEXT);
const DELETED_PATH = 'gone.txt';
const DELETED_TEXT = 'deleted content\n';
const NEW_PATH = 'new.txt';
const NEW_TEXT = 'new content\n';
const BINARY_PATH = 'new.bin';
const BINARY_BYTES = Object.freeze([0, 1, 2, 3]);
const STAGED_TEXT = 'staged\n';
const UNSTAGED_TEXT = 'unstaged\n';
const UNTRACKED_TEXT = 'untracked\n';
const POST_SNAPSHOT_TEXT = 'post-snapshot content\n';
const INDEX_ONLY_TEXT = 'index-only\n';
const CHANGE_SET_REFUSAL = /base-relative change set/u;
const BINARY_MARKER_REFUSAL = /numstat binary markers/u;
const CHECKPOINT_PAYLOAD = 'checkpoint payload';
const HEAD_PAYLOAD = 'head payload';
const UNAVAILABLE = 'unavailable';
const BASE_OBJECT_DIGIT = 'a';
const OTHER_OBJECT_DIGIT = 'b';
const baseObjectId = makeObjectId(BASE_OBJECT_DIGIT);
const checkpoint = Object.freeze(makeCheckpointBaseline(baseObjectId));
const otherCheckpoint = Object.freeze(makeCheckpointBaseline(makeObjectId(OTHER_OBJECT_DIGIT)));
const RETRY_NONCE = 'retry';
const ORIGIN_NONCE = 'held-1';
const RETRY_STORE_PATH = INJECTED_REPOSITORY_ROOT + PATH_SEPARATOR + LEDGER_FILENAME;
const VALID_RECORD = Object.freeze({ ok: true });
const retryRefusal = new RegExp(`refusing a retry: its base.*differs from its retry origin "${ORIGIN_NONCE}".*ONE base.*nothing was written`, 'u');

const captureBaseline = (workspace) => makeCheckpointBaseline(snapshotTree(workspace));
const readBaselineEntries = ({ root }, base) => readReturnedEntries(root, { env: makeEnvironment(root), base });
const readDiff = ({ root }, base) => {
  const returnedDiff = computeReturnedDiff(root, { env: makeEnvironment(root), base });
  assert.equal(returnedDiff.ok, true, returnedDiff.reason);
  return returnedDiff.diff;
};
const assertRefusedByBoth = ({ root }, { base, reason }) =>
  assertBothProducerRefusals(root, { input: { env: makeEnvironment(root), base }, reason });
const checkSubmodule = async (context) => {
  const { makeDispatchWorkspace } = await loadDispatchWorkspace();
  const workspace = makeDispatchWorkspace(context, COMMITTED_BASE_SHAPE);
  const { root } = workspace;
  const submodule = { root: join(root, SUBMODULE_PATH) };
  mkdirSync(submodule.root);
  initializeRepositoryWithIdentity((argumentsList) => runGit(submodule.root, argumentsList), submodule.root);
  writeFixtureText(submodule.root, { relativePath: SUBMODULE_FILE, text: INITIAL_SUBMODULE_TEXT });
  stagePath(submodule.root, SUBMODULE_FILE);
  commitFixture(submodule, INITIAL_SUBMODULE_MESSAGE);
  stagePath(root, SUBMODULE_PATH);
  commitFixture(workspace, INITIAL_GITLINK_MESSAGE);
  const base = makeCheckpointBaseline(readCommittedTree(workspace));
  writeFixtureText(submodule.root, { relativePath: SUBMODULE_FILE, text: UPDATED_SUBMODULE_TEXT });
  stagePath(submodule.root, SUBMODULE_FILE);
  commitFixture(submodule, UPDATED_SUBMODULE_MESSAGE);
  stagePath(root, SUBMODULE_PATH);
  commitFixture(workspace, UPDATED_GITLINK_MESSAGE);
  runGit(root, IGNORE_SUBMODULES);
  const entries = readBaselineEntries(workspace, base);
  assert.deepEqual(entries.map(({ kind, path }) => ({ kind, path })), [{ ...SUBMODULE_COMPONENT, path: SUBMODULE_PATH }]);
};

const checkSnapshotModification = (workspace) => {
  const { root } = workspace;
  writeFixtureText(root, { relativePath: SNAPSHOT_PATH, text: SNAPSHOT_TEXT });
  const base = captureBaseline(workspace);
  assert.equal(readGitText(workspace, [GIT_LIST_FILES_COMMAND, PATH_OPERANDS, SNAPSHOT_PATH]), EMPTY_TEXT);
  assert.deepEqual(readBaselineEntries(workspace, base), EMPTY_LIST);
  writeFixtureText(root, { relativePath: SNAPSHOT_PATH, text: EDITED_TEXT });
  assert.deepEqual(readBaselineEntries(workspace, base), [makeModifiedEntry(SNAPSHOT_PATH, SNAPSHOT_TEXT)]);
  assert.match(readDiff(workspace, base).toString(TEXT_ENCODING), snapshotDiff);
};

const snapshotChangeRows = freezeFixture([
  {
    name: 'enumerates a deleted snapshot path with its base pre-image',
    before: [{ relativePath: DELETED_PATH, text: DELETED_TEXT }],
    after: (root) => unlinkSync(join(root, DELETED_PATH)),
    entry: makeDeletedEntry(DELETED_PATH, DELETED_TEXT),
  },
  {
    name: 'enumerates a file created after the snapshot from its stored post-image', before: EMPTY_LIST,
    after: (root) => writeFixtureText(root, { relativePath: NEW_PATH, text: NEW_TEXT }),
    entry: makeNewEntry(NEW_PATH, NEW_TEXT),
  },
  {
    name: 'reads the binary markers of a file created after the snapshot', before: EMPTY_LIST,
    after: (root) => writeFixtureText(root, { relativePath: BINARY_PATH, text: Buffer.from(BINARY_BYTES) }),
    entry: makeTypedEntry(BINARY_PATH, { kind: BINARY_KIND, prefix: NEW_IMAGE_ID_PREFIX, sizeBytes: BINARY_BYTES.length }),
  },
]);
const checkSnapshotChange = (workspace, row) => {
  for (const file of row.before) writeFixtureText(workspace.root, file);
  const base = captureBaseline(workspace);
  row.after(workspace.root);
  assert.deepEqual(readBaselineEntries(workspace, base), [row.entry]);
};

const checkHeadEquality = ({ root }) => {
  writeFixtureText(root, { relativePath: BASE_PATH, text: STAGED_TEXT });
  stagePath(root, BASE_PATH);
  writeFixtureText(root, { relativePath: BASE_PATH, text: UNSTAGED_TEXT });
  writeFixtureText(root, { relativePath: NEW_PATH, text: UNTRACKED_TEXT });
  const enumeration = enumerateReturnedObjects(root);
  assert.equal(enumeration.ok, true, enumeration.reason);
  assert.deepEqual(enumerateReturnedObjects(root, { base: HEAD_BASELINE }), enumeration);
  const returnedDiff = computeReturnedDiff(root);
  assert.equal(returnedDiff.ok, true, returnedDiff.reason);
  assert.deepEqual(computeReturnedDiff(root, { base: HEAD_BASELINE }), returnedDiff);
  assert.deepEqual(returnedDiff.diff, computeFingerprintPayload(root));
};

const checkLeafPayload = (workspace) => {
  const { root, gitDirectory } = workspace;
  const base = captureBaseline(workspace);
  writeFixtureText(root, { relativePath: BASE_PATH, text: POST_SNAPSHOT_TEXT });
  writeFixtureText(root, { relativePath: NEW_PATH, text: NEW_TEXT });
  const indexPath = join(gitDirectory, INDEX_FILENAME);
  const index = readFileSync(indexPath);
  const options = { env: makeEnvironment(root) };
  const returnedDiff = computeReturnedDiff(root, { ...options, base });
  assert.equal(returnedDiff.ok, true, returnedDiff.reason);
  assert.deepEqual(returnedDiff.diff, computeBasePayload(root, base, options));
  assert.deepEqual(readFileSync(indexPath), index);
};

const checkIndexOnlyChange = (workspace) => {
  const { root } = workspace;
  const base = captureBaseline(workspace);
  const beforeEntries = readBaselineEntries(workspace, base);
  const beforeDiff = readDiff(workspace, base);
  stageBaseTextOnly(root, INDEX_ONLY_TEXT);
  assert.deepEqual(readBaselineEntries(workspace, base), beforeEntries);
  assert.deepEqual(readDiff(workspace, base), beforeDiff);
  assert.equal(readBaselineEntries(workspace, HEAD_BASELINE).length, SINGLE_ENTRY_COUNT);
  assert.ok(readDiff(workspace, HEAD_BASELINE).length > EMPTY_LENGTH);
};

const checkUnbornBases = (workspace, context) => {
  const { root } = workspace;
  writeFixtureText(root, BASE_FILE);
  const environment = { GIT_INDEX_FILE: join(makeTemporaryDirectory(context), INDEX_FILENAME) };
  readFixtureGitBytes({ root, environment, argumentsList: GIT_ADD_ARGUMENTS });
  const treeObjectId = readFixtureGitBytes({ root, environment, argumentsList: [WRITE_TREE] }).toString(TEXT_ENCODING).trimEnd();
  assertRefusedByBoth(workspace, { base: HEAD_BASELINE, reason: UNBORN_REFUSAL });
  assertRefusedByBoth(workspace, { base: makeCheckpointBaseline(treeObjectId), reason: UNBORN_REFUSAL });
};

const failedReadRows = freezeFixture([
  { name: 'refuses a failed raw read', flag: RAW_FLAG, reason: CHANGE_SET_REFUSAL },
  { name: 'refuses a failed binary read', flag: NUMSTAT_FLAG, reason: BINARY_MARKER_REFUSAL },
]);
const checkFailedRead = (workspace, { flag, reason }) => {
  const { root } = workspace;
  const base = captureBaseline(workspace);
  const { runGit: runGitWithFailure } = watchCheckpointGit({
    respond: (argumentsList) => {
      if (argumentsList.includes(flag)) throw new Error(INJECTED_GIT_FAILURE);
    },
  });
  const enumeration = enumerateReturnedObjects(root, { env: makeEnvironment(root), base, runGit: runGitWithFailure });
  assertAnswerRefused(enumeration, [reason]);
};

describe('exec-producer base-relative walk — spec:dispatch-baseline/S4', () => {
  it('enumerates a gitlink that differs from the base while an ignore-submodules setting hides it', checkSubmodule);

  it('walks committed workspaces relative to their requested bases', async (context) => {
    const { checkCopy } = await makeCheckpointFixture(context, COMMITTED_BASE_SHAPE);
    await checkCopy('does not enumerate an unchanged snapshot file untracked at HEAD and sizes its modification from the base blob',
      checkSnapshotModification);
    for (const row of snapshotChangeRows) await checkCopy(row.name, (workspace) => checkSnapshotChange(workspace, row));
    await checkCopy('keeps explicit and default head walks byte-identical over staged, unstaged and untracked changes', checkHeadEquality);
    await checkCopy('returns the leaf payload and preserves the real index', checkLeafPayload);
    await checkCopy('ignores index-only changes for checkpoint while head still sees them', checkIndexOnlyChange);
    await checkCopy('refuses a non-tree base without throwing', (workspace) =>
      assertRefusedByBoth(workspace, { base: makeCheckpointBaseline(readHeadCommit(workspace)), reason: CHANGE_SET_REFUSAL }));
    for (const row of failedReadRows) await checkCopy(row.name, (workspace) => checkFailedRead(workspace, row));
  });

  it('checks the bases of an unborn workspace', async (context) => {
    const { checkCopy } = await makeCheckpointFixture(context, UNBORN_SHAPE);
    await checkCopy('refuses an unborn branch under both bases', checkUnbornBases);
  });
});

const readFingerprintDiff = (argumentsList) => argumentsList.includes(baseObjectId) ? CHECKPOINT_PAYLOAD : HEAD_PAYLOAD;

const makeBaselineFields = (baseline) => baseline === undefined ? {} : { baseline };
const makeRetryFacts = ({ originBase, retryBase }) => {
  const origin = buildDispatch({ nonce: ORIGIN_NONCE, ...makeBaselineFields(originBase) });
  const returned = buildReturn(origin, { outcome: TRANSPORT_FAILURE, exitStatus: FAILED_DELEGATE_EXIT });
  const retry = buildDispatch({ nonce: RETRY_NONCE, retryOf: origin.nonce, retryIndex: FIRST_RETRY, ...makeBaselineFields(retryBase) });
  const records = [buildRegistration(), origin, returned];
  for (const record of [...records, retry]) {
    assert.deepEqual(validateDelegationRecord(record), VALID_RECORD);
  }
  return { records, snapshot: retry, storePath: RETRY_STORE_PATH };
};

const stoppedRetryRows = freezeFixture([
  { name: 'head to checkpoint', originBase: HEAD_BASELINE, retryBase: checkpoint },
  { name: 'checkpoint to head', originBase: checkpoint, retryBase: HEAD_BASELINE },
  { name: 'checkpoint id to another checkpoint id', originBase: checkpoint, retryBase: otherCheckpoint },
  { name: 'implicit head to checkpoint', originBase: undefined, retryBase: checkpoint },
]);
const allowedRetryRows = freezeFixture([
  { name: 'explicit heads', originBase: HEAD_BASELINE, retryBase: HEAD_BASELINE },
  { name: 'equal checkpoints', originBase: checkpoint, retryBase: checkpoint },
  { name: 'implicit origin head', originBase: undefined, retryBase: HEAD_BASELINE },
  { name: 'implicit retry head', originBase: HEAD_BASELINE, retryBase: undefined },
  { name: 'implicit heads', originBase: undefined, retryBase: undefined },
]);

const checkStoppedRetry = (row) => {
  const facts = makeRetryFacts(row);
  const before = JSON.stringify(facts);
  assert.throws(() => delegationSemanticPreflight(facts), (error) => {
    assert.equal(error.code, DELEGATION_STORE_STOP);
    assert.match(error.message, retryRefusal);
    for (const base of [row.originBase ?? HEAD_BASELINE, row.retryBase]) {
      assert.ok(error.message.includes(base.kind));
      assert.ok(error.message.includes(String(base.treeOid)));
    }
    return true;
  });
  assert.equal(JSON.stringify(facts), before);
};

describe('dispatch-store base routing and retry equality', () => {
  it('routes the store fingerprint through the checkpoint leaf and retains head defaults', (context) => {
    const root = makeTemporaryDirectory(context);
    mkdirSync(join(root, GIT_DIRECTORY));
    const { runGit: runInjectedGit } = watchFingerprintGit(root, { headObjectId: baseObjectId, readDiff: readFingerprintDiff });
    const input = { env: makeEnvironment(root), runGit: runInjectedGit };
    const expected = hashBytes(CHECKPOINT_PAYLOAD);
    assert.equal(uncommittedStateFingerprint(root, input, checkpoint), expected);
    assert.equal(uncommittedStateFingerprint(root, input, checkpoint), computeBaseFingerprint(root, checkpoint, input));
    const headFingerprint = computeTreeFingerprint(root, input);
    assert.equal(uncommittedStateFingerprint(root, input), headFingerprint);
    assert.equal(uncommittedStateFingerprint(root, input, HEAD_BASELINE), headFingerprint);
  });

  it('refuses a null fingerprint with the same STOP under either base', () => {
    const root = INJECTED_REPOSITORY_ROOT;
    const input = { env: makeEnvironment(root), runGit: () => { throw new Error(UNAVAILABLE); } };
    for (const base of [HEAD_BASELINE, checkpoint]) {
      assert.throws(() => uncommittedStateFingerprint(root, input, base), { code: DELEGATION_STORE_STOP });
    }
  });

  for (const row of stoppedRetryRows) it(`refuses retry base drift from ${row.name}`, () => checkStoppedRetry(row));
  for (const row of allowedRetryRows) it(`accepts equal retry bases with ${row.name}`, () => {
    const facts = makeRetryFacts(row);
    assert.doesNotThrow(() => delegationSemanticPreflight(facts));
  });
});
