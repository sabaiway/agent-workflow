import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { GIT_HEAD } from '../../../scripts/testing/repository-builders/index.mjs';
import { LINE_FEED } from '../../../scripts/testing/process-text/index.mjs';
import { EVIDENCE_SCHEMA_VERSION } from '../core-evidence-store-read.mjs';
import { DISPATCH_CONTRACT } from '../dispatch.mjs';
import { contractDigest, HEAD_BASELINE, isTreeOid } from '../dispatch-record.mjs';
import { readDelegationStore } from '../dispatch-store-read.mjs';
import { FIRST_RETRY, makeDispatchContract } from './dispatch-files.test.mjs';
import {
  COMMIT_REFUSAL, LEDGER_READ_OK, SECOND_SESSION, WAVE, AGY_BACKEND, assertRefusalWithoutWrite, assertSuccess,
  freezeFixture, loadDispatchWorkspace, makeLiteralPattern, copyTemplateWorkspace,
} from './harness.test.mjs';
import { DISPATCH_KIND, RETURN_KIND, DIRTY_BASELINE } from './ledger-records.test.mjs';
import {
  SHA_ONE_LENGTH, makeCleanCheckpointMatcher, readCommittedTree, readHeadCommit, snapshotTree, stageBaseTextOnly,
} from './repository-tree.test.mjs';
import {
  CHECKPOINT_FLAG, RETRY_OF_FLAG, degradeDispatch, foldDispatch, makeCheckpointBaseline, makeRegisteredLaneTemplate, openCheckpoint,
  openDispatch, removeRecordedBaseline, returnDispatch,
} from './verb-drivers.test.mjs';

const CHECKPOINT_THREAD = 'checkpoint';
const HEAD_THREAD = 'head';
const FIRST_THREAD = 'first';
const SECOND_THREAD = 'second';
const DIRTY_THREAD = 'dirty';
const INVALID_THREAD = 'invalid';
const ORIGIN_THREAD = 'origin';
const RETRY_THREAD = 'retry';
const FOREIGN_THREAD = 'foreign';
const CONTINUED_THREAD = 'continued';
const REPLACEMENT_THREAD = 'replacement';
const AGY_FIRST_THREAD = 'agy-first';
const AGY_CHECKPOINT_THREAD = 'agy-checkpoint';
const LEGACY_THREAD = 'legacy';
const FIRST_FILE = 'first.txt';
const SECOND_FILE = 'second.txt';
const FOREIGN_FILE = 'foreign.txt';
const CONTINUED_FILE = 'continued.txt';
const REPLACEMENT_FILE = 'replacement.txt';
const AGY_FIRST_FILE = 'agy-first.txt';
const AGY_SECOND_FILE = 'agy-second.txt';
const OPAQUE_FILE = 'opaque.bin';
const OPAQUE_BYTE_VALUES = Object.freeze([0, 1, 2]);
const FIRST_EDIT = 'first delegated change\n';
const SECOND_EDIT = 'second delegated change\n';
const INDEX_CHANGE = 'index only\n';
const MALFORMED_LINE = 'malformed\n';
const SHORT_OID_LENGTH = 39;
const LONG_OID_LENGTH = 41;
const SHA_TWO_LENGTH = 64;
const malformedOid = 'A'.repeat(SHA_ONE_LENGTH);
const RETRY_BASE_REFUSAL = /refusing a retry: its base.*differs/u;
const DEGRADE_EVIDENCE_KIND = 'degrade';
const EVIDENCE_BACKEND = 'codex-exec';
const EVIDENCE_REASON = 'accepted replacement';
const substituteRecovery = makeLiteralPattern(`dispatch degrade --wave ${WAVE} --nonce ${FOREIGN_THREAD}`);
const RETRY_RECOVERY = /then retry it/u;
const SUBSTITUTE_SESSION = /session "session-b".*held session it was opened against was "session-a"/u;
const BASE_CLAUSE = "`open` records the thread's BASE";

const oidForms = freezeFixture([
  { identifier: 'a'.repeat(SHA_ONE_LENGTH), valid: true },
  { identifier: 'b'.repeat(SHA_TWO_LENGTH), valid: true },
  { identifier: malformedOid, valid: false },
  { identifier: 'a'.repeat(SHORT_OID_LENGTH), valid: false },
  { identifier: 'a'.repeat(LONG_OID_LENGTH), valid: false },
  { identifier: null, valid: false },
]);


const readThreadRecord = async (workspace, { kind, nonce }) => {
  const { findLedgerRecord } = await loadDispatchWorkspace();
  const record = findLedgerRecord(workspace, { kind, nonce });
  assert.ok(record, `missing ${kind} for ${nonce}`);
  return record;
};

const returnThread = async (workspace, { nonce, sessionId }) => {
  assertSuccess(await returnDispatch(workspace, {
    nonce, sessionId, contractDigest: contractDigest(makeDispatchContract({ nonce })),
  }));
  return readThreadRecord(workspace, { kind: RETURN_KIND, nonce });
};

const foldFirstThread = async (workspace) => {
  assertSuccess(await openDispatch(workspace, { nonce: FIRST_THREAD }));
  writeFileSync(join(workspace.root, FIRST_FILE), FIRST_EDIT);
  const returned = await returnThread(workspace, { nonce: FIRST_THREAD });
  assertSuccess(await foldDispatch(workspace, FIRST_THREAD));
  return returned;
};

const readDispatch = (workspace, nonce) => readThreadRecord(workspace, { kind: DISPATCH_KIND, nonce });

const prepareCheckpointFold = async (workspace) => {
  await openCheckpoint(workspace, { nonce: CHECKPOINT_THREAD });
  writeFileSync(join(workspace.root, SECOND_FILE), SECOND_EDIT);
  await returnThread(workspace, { nonce: CHECKPOINT_THREAD });
};

const prepareSubstitutedFold = async (workspace) => {
  await foldFirstThread(workspace);
  await openCheckpoint(workspace, { nonce: FOREIGN_THREAD });
  writeFileSync(join(workspace.root, FOREIGN_FILE), SECOND_EDIT);
  await returnThread(workspace, { nonce: FOREIGN_THREAD, sessionId: SECOND_SESSION });
};

const recoverSubstitutedFold = async (workspace) => {
  await degradeDispatch(workspace, { nonce: FOREIGN_THREAD });
  await openCheckpoint(workspace, { nonce: CONTINUED_THREAD });
  writeFileSync(join(workspace.root, CONTINUED_FILE), FIRST_EDIT);
  await returnThread(workspace, { nonce: CONTINUED_THREAD });
  assertSuccess(await foldDispatch(workspace, CONTINUED_THREAD));
};

const corruptLedger = async (workspace) => {
  await prepareCheckpointFold(workspace);
  appendFileSync(workspace.storePath, MALFORMED_LINE);
};

const pointHeadAtTree = async (workspace) => {
  await prepareCheckpointFold(workspace);
  const treeOid = readCommittedTree(workspace);
  // The tree keeps diff and enumeration readable, while git log requires a commit.
  writeFileSync(join(workspace.gitDirectory, GIT_HEAD), treeOid + LINE_FEED);
  const ledger = readDelegationStore(workspace.storePath);
  assert.equal(ledger.outcome, LEDGER_READ_OK, ledger.reason);
};

const corruptEvidence = async (workspace) => {
  await prepareSubstitutedFold(workspace);
  writeFileSync(workspace.evidencePath, MALFORMED_LINE);
};

const wireRefusals = freezeFixture([
  { name: 'malformed checkpoint id', readIdentifier: () => malformedOid, reason: /40 or 64 lowercase hex/u },
  { name: 'checkpoint id naming a commit', readIdentifier: readHeadCommit, reason: COMMIT_REFUSAL },
]);

const foldRefusals = freezeFixture([
  {
    name: 'a substituted session and names unavailable evidence',
    prepare: corruptEvidence, nonce: FOREIGN_THREAD, reason: /evidence store is unavailable: judged with no degrade record/u,
  },
  {
    name: 'a malformed delegation ledger without writing',
    prepare: corruptLedger, nonce: CHECKPOINT_THREAD, reason: /invalid JSON/u,
  },
  {
    name: 'a readable ledger with a HEAD read error without writing',
    prepare: pointHeadAtTree, nonce: CHECKPOINT_THREAD, reason: /cannot read HEAD committer time/u,
  },
]);

it('exports the same strict tree-oid grammar used by open', () => {
  for (const { identifier, valid } of oidForms) assert.equal(isTreeOid(identifier), valid, String(identifier));
});

it('names the recorded base in the contract sentence', () => {
  assert.ok(DISPATCH_CONTRACT.includes(BASE_CLAUSE));
});

it('dispatch checkpoint verbs — spec:dispatch-baseline/S5', async (context) => {
  const template = await makeRegisteredLaneTemplate(context);
  const copyWorkspace = (caseContext) => copyTemplateWorkspace(caseContext, template);

  await context.test('records a checkpoint pair and names the CLEAN base; a plain open records head', async (caseContext) => {
    const workspace = await copyWorkspace(caseContext);
    const { opened, treeOid } = await openCheckpoint(workspace, { nonce: CHECKPOINT_THREAD });
    assert.match(opened.stdout, makeCleanCheckpointMatcher(treeOid));
    assert.deepEqual((await readDispatch(workspace, CHECKPOINT_THREAD)).baseline, makeCheckpointBaseline(treeOid));
    await degradeDispatch(workspace, { nonce: CHECKPOINT_THREAD });
    assertSuccess(await openDispatch(workspace, { nonce: HEAD_THREAD }));
    assert.deepEqual((await readDispatch(workspace, HEAD_THREAD)).baseline, HEAD_BASELINE);
  });

  await context.test('keeps both cycles eligible without a commit and measures only the second change', async (caseContext) => {
    const workspace = await copyWorkspace(caseContext);
    const first = await foldFirstThread(workspace);
    await openCheckpoint(workspace, { nonce: SECOND_THREAD });
    writeFileSync(join(workspace.root, SECOND_FILE), SECOND_EDIT);
    const second = await returnThread(workspace, { nonce: SECOND_THREAD });
    assertSuccess(await foldDispatch(workspace, SECOND_THREAD));
    const dispatches = await Promise.all([readDispatch(workspace, FIRST_THREAD), readDispatch(workspace, SECOND_THREAD)]);
    assert.deepEqual(dispatches.map(({ baselineClean }) => baselineClean), [true, true]);
    assert.equal(first.metric.eligible, true);
    assert.equal(second.metric.eligible, true);
    assert.equal(second.metric.numeratorBytes, Buffer.byteLength(SECOND_EDIT));
    assert.deepEqual(second.metric.components.map(({ path }) => path), [SECOND_FILE]);
  });

  await context.test('retains the head dirty-baseline control', async (caseContext) => {
    const workspace = await copyWorkspace(caseContext);
    await foldFirstThread(workspace);
    assertSuccess(await openDispatch(workspace, { nonce: DIRTY_THREAD }));
    assert.equal((await readDispatch(workspace, DIRTY_THREAD)).baselineClean, false);
    assert.equal((await returnThread(workspace, { nonce: DIRTY_THREAD })).metric.ineligibleReason, DIRTY_BASELINE);
  });

  await context.test('ignores an index-only change for checkpoint cleanliness while head remains DIRTY', async (caseContext) => {
    const workspace = await copyWorkspace(caseContext);
    const treeOid = snapshotTree(workspace);
    stageBaseTextOnly(workspace.root, INDEX_CHANGE);
    await openCheckpoint(workspace, { nonce: CHECKPOINT_THREAD, treeOid });
    assert.equal((await readDispatch(workspace, CHECKPOINT_THREAD)).baselineClean, true);
    await degradeDispatch(workspace, { nonce: CHECKPOINT_THREAD });
    assertSuccess(await openDispatch(workspace, { nonce: HEAD_THREAD }));
    assert.equal((await readDispatch(workspace, HEAD_THREAD)).baselineClean, false);
  });

  for (const { name, readIdentifier, reason } of wireRefusals) {
    await context.test(`refuses a ${name} without writing`, async (caseContext) => {
      const workspace = await copyWorkspace(caseContext);
      const identifier = readIdentifier(workspace);
      await assertRefusalWithoutWrite(workspace, {
        attempt: () => openDispatch(workspace, { nonce: INVALID_THREAD, flags: [CHECKPOINT_FLAG, identifier] }),
        reason, mentions: [identifier],
      });
    });
  }

  await context.test('refuses a head retry of a checkpoint origin', async (caseContext) => {
    const workspace = await copyWorkspace(caseContext);
    await openCheckpoint(workspace, { nonce: ORIGIN_THREAD });
    await degradeDispatch(workspace, { nonce: ORIGIN_THREAD });
    await assertRefusalWithoutWrite(workspace, {
      attempt: () => openDispatch(workspace, { nonce: RETRY_THREAD, flags: [RETRY_OF_FLAG, ORIGIN_THREAD], retryIndex: FIRST_RETRY }),
      reason: RETRY_BASE_REFUSAL,
    });
  });

  await context.test('admits a head retry of an origin minted before baseline existed', async (caseContext) => {
    const workspace = await copyWorkspace(caseContext);
    assertSuccess(await openDispatch(workspace, { nonce: ORIGIN_THREAD }));
    await removeRecordedBaseline(workspace, ORIGIN_THREAD);
    await degradeDispatch(workspace, { nonce: ORIGIN_THREAD });
    assertSuccess(await openDispatch(workspace, { nonce: RETRY_THREAD, flags: [RETRY_OF_FLAG, ORIGIN_THREAD], retryIndex: FIRST_RETRY }));
    assert.deepEqual((await readDispatch(workspace, RETRY_THREAD)).baseline, HEAD_BASELINE);
  });

  await context.test('reads evidence-covered head replacement when judging a later checkpoint continuation', async (caseContext) => {
    const workspace = await copyWorkspace(caseContext);
    await foldFirstThread(workspace);
    assertSuccess(await openDispatch(workspace, { nonce: REPLACEMENT_THREAD }));
    writeFileSync(join(workspace.root, REPLACEMENT_FILE), SECOND_EDIT);
    const returned = await returnThread(workspace, { nonce: REPLACEMENT_THREAD, sessionId: SECOND_SESSION });
    const evidence = {
      schema: EVIDENCE_SCHEMA_VERSION, kind: DEGRADE_EVIDENCE_KIND, backend: EVIDENCE_BACKEND,
      reason: EVIDENCE_REASON, fingerprint: returned.postTreeDigest, timestamp: workspace.now(),
    };
    writeFileSync(workspace.evidencePath, JSON.stringify(evidence) + LINE_FEED);
    assertSuccess(await foldDispatch(workspace, REPLACEMENT_THREAD));
    await openCheckpoint(workspace, { nonce: CONTINUED_THREAD });
    writeFileSync(join(workspace.root, CONTINUED_FILE), FIRST_EDIT);
    await returnThread(workspace, { nonce: CONTINUED_THREAD, sessionId: SECOND_SESSION });
    assertSuccess(await foldDispatch(workspace, CONTINUED_THREAD));
  });

  await context.test('ignores agy checkpoint sessions even when that backend has a prior folded session', async (caseContext) => {
    const workspace = await copyWorkspace(caseContext);
    await foldFirstThread(workspace);
    assertSuccess(await openDispatch(workspace, { nonce: AGY_FIRST_THREAD, backend: AGY_BACKEND }));
    writeFileSync(join(workspace.root, AGY_FIRST_FILE), FIRST_EDIT);
    await returnThread(workspace, { nonce: AGY_FIRST_THREAD });
    assertSuccess(await foldDispatch(workspace, AGY_FIRST_THREAD));
    await openCheckpoint(workspace, { nonce: AGY_CHECKPOINT_THREAD, backend: AGY_BACKEND });
    writeFileSync(join(workspace.root, AGY_SECOND_FILE), SECOND_EDIT);
    await returnThread(workspace, { nonce: AGY_CHECKPOINT_THREAD, sessionId: SECOND_SESSION });
    assertSuccess(await foldDispatch(workspace, AGY_CHECKPOINT_THREAD));
  });

  await context.test('refuses a substituted session and names a recovery that enables a held-session fold', async (caseContext) => {
    const workspace = await copyWorkspace(caseContext);
    await prepareSubstitutedFold(workspace);
    await assertRefusalWithoutWrite(workspace, {
      attempt: () => foldDispatch(workspace, FOREIGN_THREAD), reason: substituteRecovery,
      details: [RETRY_RECOVERY, SUBSTITUTE_SESSION],
    });
    await recoverSubstitutedFold(workspace);
  });

  for (const { name, prepare, nonce, reason } of foldRefusals) {
    await context.test(`refuses to fold over ${name}`, async (caseContext) => {
      const workspace = await copyWorkspace(caseContext);
      await prepare(workspace);
      await assertRefusalWithoutWrite(workspace, { attempt: () => foldDispatch(workspace, nonce), reason });
    });
  }

  await context.test('does not refuse an unchanged content-blind object already in the base tree', async (caseContext) => {
    const workspace = await copyWorkspace(caseContext);
    writeFileSync(join(workspace.root, OPAQUE_FILE), Buffer.from(OPAQUE_BYTE_VALUES));
    await prepareCheckpointFold(workspace);
    assertSuccess(await foldDispatch(workspace, CHECKPOINT_THREAD));
  });

  await context.test('returns and folds a hand-written dispatch without the baseline key — spec:dispatch-baseline/S6', async (caseContext) => {
    const workspace = await copyWorkspace(caseContext);
    assertSuccess(await openDispatch(workspace, { nonce: LEGACY_THREAD }));
    await removeRecordedBaseline(workspace, LEGACY_THREAD);
    writeFileSync(join(workspace.root, FIRST_FILE), FIRST_EDIT);
    assert.equal((await returnThread(workspace, { nonce: LEGACY_THREAD })).metric.eligible, true);
    assertSuccess(await foldDispatch(workspace, LEGACY_THREAD));
  });
});
