import { it } from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { GIT_IGNORE_FILE } from '../../../scripts/testing/repository-builders/index.mjs';
import { runBaseDiff, computeBasePayload, computeBaseFingerprint, isCleanAgainstBase } from '../dispatch-baseline.mjs';
import { uncommittedStateFingerprint } from '../dispatch-store.mjs';
import { enumerateReturnedObjects, computeReturnedDiff } from '../exec-producer.mjs';
import {
  BASE_PATH, COMMITTED_BASE_SHAPE, DEPENDENCY_PATH, FIRST_BRIEF, FIRST_SOURCE, FIRST_SOURCE_CHANGE, IGNORING_KIND,
  PATH_SEPARATOR, PROJECT_SETTINGS, SECOND_SOURCE, SECOND_SOURCE_CHANGE, SECOND_SOURCE_REVISION, FIRST_SOURCE_REVISION,
  assertRefusalWithoutWrite, assertSuccess, freezeFixture, loadDispatchWorkspace, verifyOnWorkspaceCopy,
} from '../dispatch.test/harness.test.mjs';
import { BASE_DIFF_FLAGS, DELETED_FILE_MODE, IGNORED_PATH, IGNORED_PATH_RULE, makeGitIo, snapshotTree } from '../dispatch.test/repository-tree.test.mjs';
import { FIRST_SOURCE_PATHS, fixturePlan, makeTestFileEntries, writeTaskBrief } from '../dispatch.test/dispatch-files.test.mjs';
import { DISPATCH_KIND, makeModifiedEntry, makeNewEntry } from '../dispatch.test/ledger-records.test.mjs';
import { makeCheckpointBaseline, makeTaskFlags, openDispatch, registerWave } from '../dispatch.test/verb-drivers.test.mjs';

const SOURCE_DIRECTORY = 'src';
const NEW_SOURCE = 'src/new.mjs';
const ABSENT_TEST = 'src/new.test.mjs';
const TASK_PATHS = Object.freeze([FIRST_SOURCE, NEW_SOURCE]);
const NEW_SOURCE_TEXT = 'export const fresh = true;\n';
const IGNORED_CONTENT = 'ignored content\n';
const ABSENT_ATTRIBUTES = 'sub/.gitattributes';
const NESTED_FILE_NAME = 'x';
const BELOW_FILE = BASE_PATH + PATH_SEPARATOR + NESTED_FILE_NAME;
const committedShape = Object.freeze({
  kind: COMMITTED_BASE_SHAPE.kind,
  files: Object.freeze([
    ...COMMITTED_BASE_SHAPE.files,
    Object.freeze({ relativePath: FIRST_SOURCE, text: FIRST_SOURCE_CHANGE }),
    Object.freeze({ relativePath: SECOND_SOURCE, text: SECOND_SOURCE_CHANGE }),
  ]),
});
const ignoringShape = Object.freeze({ kind: IGNORING_KIND, files: committedShape.files, ignoreText: IGNORED_PATH_RULE });
const FINGERPRINT_PATTERN = /^[a-f0-9]{64}$/u;
const SCOPE_REFUSAL = /\btask-files-scope\b/u;
const REFUSAL_NONCE = 'scope-refusal';
const NEW_FILE_NONCE = 'scope-new-file';
const ORDINARY_PATH_CASE = 'ordinary-path';
const IGNORED_PATH_CASE = 'ignored-path';
const validationCases = freezeFixture([
  { name: 'refuses tracked .gitignore', kind: ORDINARY_PATH_CASE, paths: [GIT_IGNORE_FILE] },
  { name: 'refuses absent sub/.gitattributes', kind: ORDINARY_PATH_CASE, paths: [ABSENT_ATTRIBUTES] },
  { name: 'refuses a plan', kind: ORDINARY_PATH_CASE, paths: [fixturePlan] },
  { name: 'refuses node_modules/x.js', kind: ORDINARY_PATH_CASE, paths: [DEPENDENCY_PATH] },
  { name: 'refuses .claude/settings.json', kind: ORDINARY_PATH_CASE, paths: [PROJECT_SETTINGS] },
  { name: 'refuses ignored ignored.txt', kind: IGNORED_PATH_CASE, paths: [IGNORED_PATH] },
  { name: 'refuses directory src', kind: ORDINARY_PATH_CASE, paths: [SOURCE_DIRECTORY] },
  { name: 'refuses base.txt/x beneath a file', kind: ORDINARY_PATH_CASE, paths: [BELOW_FILE] },
  { name: 'refuses .gitignore before valid src/a.mjs', kind: ORDINARY_PATH_CASE, paths: [GIT_IGNORE_FILE, FIRST_SOURCE] },
  { name: 'refuses sub/.gitattributes after valid src/a.mjs', kind: ORDINARY_PATH_CASE, paths: [ABSENT_ATTRIBUTES, FIRST_SOURCE] },
]);

const writeTaskChanges = (root) => {
  writeFixtureText(root, { relativePath: FIRST_SOURCE, text: FIRST_SOURCE_REVISION });
  writeFixtureText(root, { relativePath: NEW_SOURCE, text: NEW_SOURCE_TEXT });
};
const writeSiblingChange = (root) => writeFixtureText(root, { relativePath: SECOND_SOURCE, text: SECOND_SOURCE_REVISION });

const verifyScopedPayload = ({ root, base, io }) => {
  writeTaskChanges(root);
  const taskPayload = computeBasePayload(root, base, io);
  const taskDiff = runBaseDiff(root, base, BASE_DIFF_FLAGS, io);
  writeSiblingChange(root);
  assert.ok(Buffer.isBuffer(taskPayload));
  assert.deepEqual(computeBasePayload(root, base, io, TASK_PATHS), taskPayload);
  assert.deepEqual(runBaseDiff(root, base, BASE_DIFF_FLAGS, io, TASK_PATHS), taskDiff);
  assert.notDeepEqual(computeBasePayload(root, base, io), taskPayload);
};

const verifyScopedFingerprint = ({ root, base, io }) => {
  writeTaskChanges(root);
  const taskFingerprint = computeBaseFingerprint(root, base, io);
  writeSiblingChange(root);
  assert.match(taskFingerprint, FINGERPRINT_PATTERN);
  assert.deepEqual({
    leaf: computeBaseFingerprint(root, base, io, TASK_PATHS),
    store: uncommittedStateFingerprint(root, io, base, TASK_PATHS),
  }, { leaf: taskFingerprint, store: taskFingerprint });
  assert.notEqual(computeBaseFingerprint(root, base, io), taskFingerprint);
};

const verifyScopedCleanliness = ({ root, base, io }) => {
  writeSiblingChange(root);
  assert.equal(isCleanAgainstBase(root, base, io, FIRST_SOURCE_PATHS), true);
  assert.equal(isCleanAgainstBase(root, base, io), false);
};

const verifyScopedReturn = ({ root, base, io }) => {
  writeTaskChanges(root);
  const taskPayload = computeBasePayload(root, base, io);
  writeSiblingChange(root);
  const options = { ...io, base, paths: TASK_PATHS };
  const enumerated = enumerateReturnedObjects(root, options);
  const returned = computeReturnedDiff(root, options);
  assert.equal(enumerated.ok, true, enumerated.reason);
  assert.equal(returned.ok, true, returned.reason);
  assert.deepEqual(enumerated.entries, [
    makeModifiedEntry(FIRST_SOURCE, FIRST_SOURCE_CHANGE), makeNewEntry(NEW_SOURCE, NEW_SOURCE_TEXT),
  ]);
  assert.deepEqual(returned.diff, taskPayload);
};

const verifyScopedDeletion = ({ root, base, io }) => {
  rmSync(join(root, FIRST_SOURCE));
  const taskDeletionPayload = computeBasePayload(root, base, io);
  rmSync(join(root, SECOND_SOURCE));
  const scopedPayload = computeBasePayload(root, base, io, FIRST_SOURCE_PATHS);
  assert.match(taskDeletionPayload.toString(), DELETED_FILE_MODE);
  assert.deepEqual(scopedPayload, taskDeletionPayload);
  assert.ok(scopedPayload.toString().includes(FIRST_SOURCE));
  assert.ok(!scopedPayload.toString().includes(SECOND_SOURCE));
};

const verifyUntaskedEquivalence = ({ root, base, io }) => {
  writeTaskChanges(root);
  writeSiblingChange(root);
  const payload = computeBasePayload(root, base, io);
  const clean = isCleanAgainstBase(root, base, io);
  const enumerated = enumerateReturnedObjects(root, { ...io, base });
  const returned = computeReturnedDiff(root, { ...io, base });
  assert.ok(Buffer.isBuffer(payload));
  assert.equal(clean, false);
  assert.equal(enumerated.ok, true, enumerated.reason);
  assert.equal(returned.ok, true, returned.reason);
  assert.deepEqual([
    runBaseDiff(root, base, BASE_DIFF_FLAGS, io, null),
    computeBasePayload(root, base, io, null),
    computeBaseFingerprint(root, base, io, null),
    isCleanAgainstBase(root, base, io, null),
    uncommittedStateFingerprint(root, io, base, null),
    enumerateReturnedObjects(root, { ...io, base, paths: null }),
    computeReturnedDiff(root, { ...io, base, paths: null }),
  ], [
    runBaseDiff(root, base, BASE_DIFF_FLAGS, io), payload, computeBaseFingerprint(root, base, io), clean,
    uncommittedStateFingerprint(root, io, base), enumerated, returned,
  ]);
};

const measurementCases = freezeFixture([
  { name: 'keeps payload and base diff inside Files after a sibling write', verify: verifyScopedPayload },
  { name: 'keeps leaf and store fingerprints inside Files after a sibling write', verify: verifyScopedFingerprint },
  { name: 'reads a clean Files scope when only a sibling changed', verify: verifyScopedCleanliness },
  { name: 'limits returned objects and returned diff to Files', verify: verifyScopedReturn },
  { name: 'includes a deletion inside Files and excludes a sibling deletion', verify: verifyScopedDeletion },
  { name: 'keeps omitted paths and explicit null byte-identical for untasked calls', verify: verifyUntaskedEquivalence },
]);

const verifyMeasurement = (workspace, { verify }) => {
  verify({ root: workspace.root, base: makeCheckpointBaseline(snapshotTree(workspace)), io: makeGitIo(workspace) });
};

const prepareOpen = async (workspace, paths) => {
  await registerWave(workspace);
  const treeOid = snapshotTree(workspace);
  writeTaskBrief(workspace, { relativePath: FIRST_BRIEF, files: makeTestFileEntries(paths) });
  return makeTaskFlags({ treeOid, brief: FIRST_BRIEF });
};
const preparePaths = Object.freeze({
  [ORDINARY_PATH_CASE]: () => undefined,
  [IGNORED_PATH_CASE]: ({ root }) => writeFixtureText(root, { relativePath: IGNORED_PATH, text: IGNORED_CONTENT }),
});
const verifyOpenRefusal = async (workspace, { kind, paths }) => {
  const flags = await prepareOpen(workspace, paths);
  preparePaths[kind](workspace);
  const [path] = paths;
  await assertRefusalWithoutWrite(workspace, {
    attempt: () => openDispatch(workspace, { nonce: REFUSAL_NONCE, flags }),
    reason: SCOPE_REFUSAL,
    mentions: [path],
  });
};

const verifyOpenNewFile = async (workspace) => {
  const { findLedgerRecord } = await loadDispatchWorkspace();
  const paths = [ABSENT_TEST];
  const flags = await prepareOpen(workspace, paths);
  assertSuccess(await openDispatch(workspace, { nonce: NEW_FILE_NONCE, flags }));
  const dispatch = findLedgerRecord(workspace, { kind: DISPATCH_KIND, nonce: NEW_FILE_NONCE });
  assert.deepEqual(dispatch?.task.files, paths);
};

it('files scope — spec:task-thread/S5', async (context) => {
  const { makeDispatchTemplate } = await loadDispatchWorkspace();
  const committed = makeDispatchTemplate(context, committedShape);
  for (const scenario of measurementCases) {
    await context.test(scenario.name, (caseContext) => verifyOnWorkspaceCopy(verifyMeasurement, scenario)(caseContext, committed));
  }
  const ignoring = makeDispatchTemplate(context, ignoringShape);
  for (const scenario of validationCases) {
    await context.test(scenario.name, (caseContext) => verifyOnWorkspaceCopy(verifyOpenRefusal, scenario)(caseContext, ignoring));
  }
  await context.test('opens an absent src/new.test.mjs and records its Files', (caseContext) =>
    verifyOnWorkspaceCopy(verifyOpenNewFile)(caseContext, ignoring));
});
