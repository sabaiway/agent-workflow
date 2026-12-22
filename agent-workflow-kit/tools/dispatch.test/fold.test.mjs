import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED } from '../../../scripts/testing/process-text/index.mjs';
import { GIT_ADD_ARGUMENTS, runGit } from '../../../scripts/testing/repository-builders/index.mjs';
import { computeTreeFingerprint } from '../core-evidence.mjs';
import { canonicalDelegationDigest } from '../dispatch-record.mjs';
import { CONTRACT_IDENTITY, CONTRACT_NONCE } from './dispatch-files.test.mjs';
import {
  BASE_PATH, BINARY_KIND, DUPLICATE_LEDGER_REFUSAL, INITIAL_BASE, LANE_CHANGE_PATH, LANE_CHANGE_TEXT,
  NEVER_OPENED_NONCE, NOTHING_WRITTEN, ONE_SECOND, addSeconds, assertRefusalWithoutWrite, assertSuccess,
  freezeFixture, loadDispatchWorkspace, makeBinaryRefusalPattern, makeFoldedThreadPattern, makeLiteralPattern,
  unopenedDispatchRefusal, makePlainDirectory, verifyOnWorkspaceCopy, assertRefused,
} from './harness.test.mjs';
import {
  DEGRADE_KIND, FOLD_KIND, WAVE_THRESHOLDS, PRE_DISPATCH_DEGRADE_REFUSAL, makeDispatchRecord, makeRegistrationRecord,
  makeReturnRecord, formatPilotEvidence, formatRetryPrefix,
} from './ledger-records.test.mjs';
import { hideTrackedPath, indexBitRefusal, unhideTrackedPath } from './repository-tree.test.mjs';
import {
  AGGREGATE_ARGUMENTS, appendDuplicateDispatch, foldDispatch, makeFoldArguments, makeRegisteredLaneTemplate,
  openRecordedDispatch, readReturn, returnDispatch, writeLedgerRecords, makeDegradeArguments,
} from './verb-drivers.test.mjs';

const FOLLOWUP_TEXT = LANE_CHANGE_TEXT + 'one more line' + LINE_FEED;
const TRACKED_EDIT = 'the delegate edited this TRACKED file and created nothing\n';
const HIDDEN_EDIT = 'changed behind the index bit AFTER the return\n';
const TEXT_PATH = 'a';
const BINARY_PATH = 'b';
const ALIAS_TEXT = 'untracked-' + BINARY_KIND + ':' + BINARY_PATH + LINE_FEED;
const BINARY_BYTES = Object.freeze([0, 1, 0, 2]);
const foldArguments = makeFoldArguments(CONTRACT_NONCE);
const preDispatchDegradeArguments = makeDegradeArguments();
const PILOT_THREAD_COUNT = 1;
const TREE_MOVED = /the tree moved between the return and the fold/u;
const FOLD_NO_WORK_TREE = /not inside a git work tree — a fold re-confirms the tree it is folding/u;
const foldClosed = makeFoldedThreadPattern(CONTRACT_NONCE);
const foldedSuccess = makeLiteralPattern(`${formatRetryPrefix(CONTRACT_NONCE)}folded success · L = `);
const pilotEcho = makeLiteralPattern(formatPilotEvidence(PILOT_THREAD_COUNT));
const PREDISPATCH_ECHO = /a PRE-DISPATCH refusal: it opens NO nonce thread/u;
const AGGREGATE_WARNING = /`aggregate` will REFUSE this wave by name/u;
const binaryAliasRefusal = makeBinaryRefusalPattern(BINARY_PATH);
const NO_RETURN = /carries no return to fold/u;

const writeEdit = ({ root }, { path, text }) => writeFileSync(join(root, path), text);
const DEFAULT_EDIT = Object.freeze({ path: LANE_CHANGE_PATH, text: LANE_CHANGE_TEXT });
const readFold = async (workspace) => {
  const { findLedgerRecord } = await loadDispatchWorkspace();
  return findLedgerRecord(workspace, { kind: FOLD_KIND, nonce: CONTRACT_NONCE });
};
const returnLane = async (workspace, edit = DEFAULT_EDIT) => {
  await openRecordedDispatch(workspace);
  writeEdit(workspace, edit);
  assertSuccess(await returnDispatch(workspace, CONTRACT_IDENTITY));
  return readReturn(workspace);
};
const assertFoldRefusal = (workspace, reasons) => {
  const [reason, ...details] = reasons;
  return assertRefusalWithoutWrite(workspace, { attempt: () => foldDispatch(workspace, CONTRACT_NONCE), reason, details });
};

const verifyClosedFold = async (workspace) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  const returned = await returnLane(workspace);
  const folded = assertSuccess(await foldDispatch(workspace, CONTRACT_NONCE));
  assert.match(folded.stdout, foldClosed);
  assert.partialDeepStrictEqual(await readFold(workspace), {
    returnDigest: canonicalDelegationDigest(returned), treeDigestAtFold: returned.postTreeDigest,
  });
  const aggregate = assertSuccess(runDispatchVerb(workspace, AGGREGATE_ARGUMENTS));
  assert.match(aggregate.stdout, foldedSuccess);
  assert.match(aggregate.stdout, pilotEcho);
};

const stageChanges = ({ root }) => runGit(root, GIT_ADD_ARGUMENTS);
const editAgain = (workspace) => writeEdit(workspace, { path: LANE_CHANGE_PATH, text: FOLLOWUP_TEXT });
const movedTrees = freezeFixture([
  { name: 'edited after return', change: editAgain },
  { name: 'untracked output staged after return', change: stageChanges },
]);
const verifyMovedTree = async (workspace, { change }) => {
  await returnLane(workspace);
  change(workspace);
  await assertFoldRefusal(workspace, [TREE_MOVED]);
};
const verifyStagedTracked = async (workspace) => {
  const returned = await returnLane(workspace, { path: BASE_PATH, text: TRACKED_EDIT });
  stageChanges(workspace);
  assertSuccess(await foldDispatch(workspace, CONTRACT_NONCE));
  assert.equal((await readFold(workspace)).treeDigestAtFold, returned.postTreeDigest);
};
const verifyHiddenEdit = async (workspace) => {
  const { postTreeDigest } = await returnLane(workspace);
  hideTrackedPath(workspace.root, BASE_PATH);
  writeEdit(workspace, { path: BASE_PATH, text: HIDDEN_EDIT });
  assert.equal(computeTreeFingerprint(workspace.root), postTreeDigest);
  await assertFoldRefusal(workspace, [indexBitRefusal, NOTHING_WRITTEN]);
  unhideTrackedPath(workspace.root, BASE_PATH);
  writeEdit(workspace, { path: BASE_PATH, text: INITIAL_BASE });
  assertSuccess(await foldDispatch(workspace, CONTRACT_NONCE));
  assert.equal((await readFold(workspace)).treeDigestAtFold, postTreeDigest);
};
const verifyBinaryAlias = async (workspace) => {
  const { postTreeDigest } = await returnLane(workspace, { path: TEXT_PATH, text: ALIAS_TEXT });
  writeEdit(workspace, { path: TEXT_PATH, text: EMPTY_TEXT });
  writeEdit(workspace, { path: BINARY_PATH, text: Buffer.from(BINARY_BYTES) });
  assert.equal(computeTreeFingerprint(workspace.root), postTreeDigest);
  await assertFoldRefusal(workspace, [binaryAliasRefusal]);
};
const verifyMissingReturn = async (workspace) => {
  await assertRefusalWithoutWrite(workspace, {
    attempt: () => foldDispatch(workspace, NEVER_OPENED_NONCE), reason: unopenedDispatchRefusal,
  });
  await openRecordedDispatch(workspace);
  await assertFoldRefusal(workspace, [NO_RETURN]);
};
const verifyPreDispatchDegrade = async (workspace) => {
  const { findLedgerRecord, runDispatchVerb } = await loadDispatchWorkspace();
  const degraded = assertSuccess(runDispatchVerb(workspace, preDispatchDegradeArguments));
  assert.match(degraded.stdout, PREDISPATCH_ECHO);
  assert.match(degraded.stdout, AGGREGATE_WARNING);
  assert.ok(findLedgerRecord(workspace, { kind: DEGRADE_KIND, nonce: null }));
  assertRefused(runDispatchVerb(workspace, AGGREGATE_ARGUMENTS), PRE_DISPATCH_DEGRADE_REFUSAL);
};
const illegalPrefixVerbs = freezeFixture([foldArguments, preDispatchDegradeArguments]);
const verifyIllegalPrefix = async (workspace) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  appendDuplicateDispatch(workspace, await openRecordedDispatch(workspace));
  for (const argumentsList of illegalPrefixVerbs) {
    await assertRefusalWithoutWrite(workspace, { attempt: () => runDispatchVerb(workspace, argumentsList), reason: DUPLICATE_LEDGER_REFUSAL });
  }
};

const foldCases = freezeFixture([
  { name: 'unchanged tree folds, closes and aggregates at computed L', verify: verifyClosedFold },
  ...movedTrees.map((row) => ({ ...row, verify: verifyMovedTree })),
  { name: 'staging a tracked edit preserves the digest and folds', verify: verifyStagedTracked },
  { name: 'hidden index edit refuses despite an identical fingerprint', verify: verifyHiddenEdit },
  { name: 'binary alias refuses despite an identical fingerprint', verify: verifyBinaryAlias },
  { name: 'unopened and unanswered threads refuse fold', verify: verifyMissingReturn },
  { name: 'pre-dispatch degrade opens no thread and blocks aggregate', verify: verifyPreDispatchDegrade },
  { name: 'fold and degrade both refuse a duplicate dispatch prefix', verify: verifyIllegalPrefix },
].map(({ name, verify, ...row }) => ({ name, verify: verifyOnWorkspaceCopy(verify, row) })));
it('fold and degrade in committed workspaces', async (context) => {
  const template = await makeRegisteredLaneTemplate(context);
  for (const { name, verify } of foldCases) await context.test(name, (caseContext) => verify(caseContext, template));
});

it('fold outside a Git work tree refuses even over a readable ledger', async (context) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  const workspace = makePlainDirectory(context);
  const timestamp = workspace.now();
  const dispatched = makeDispatchRecord({ nonce: CONTRACT_NONCE, timestamp: addSeconds(timestamp, ONE_SECOND) });
  const returned = makeReturnRecord({ nonce: CONTRACT_NONCE, timestamp: addSeconds(dispatched.timestamp, ONE_SECOND) });
  writeLedgerRecords(workspace, [makeRegistrationRecord({ ...WAVE_THRESHOLDS, timestamp }), dispatched, returned]);
  assertRefused(runDispatchVerb(workspace, foldArguments), FOLD_NO_WORK_TREE);
});
