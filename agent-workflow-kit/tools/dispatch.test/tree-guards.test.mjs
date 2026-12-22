import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { chmodSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED } from '../../../scripts/testing/process-text/index.mjs';
import { GIT_HEAD, GIT_REVISION_COMMAND, runGit } from '../../../scripts/testing/repository-builders/index.mjs';
import { computeTreeFingerprint, computeWorkingState } from '../core-evidence.mjs';
import { CONTENT_BLIND_KINDS, contentBlindRefusal, hiddenFromPlainDiff } from '../dispatch.mjs';
import { enumerateReturnedObjects } from '../exec-producer.mjs';
import {
  BASE_PATH, BINARY_KIND, COMMITTED_BASE_SHAPE, EMPTY_LIST, LANE_CHANGE_PATH, LINK_PATH, UNBORN_SHAPE, assertSuccess,
  freezeFixture, loadDispatchWorkspace, makeBinaryRefusalPattern, makeLiteralPattern, makePlainDirectory,
  verifyOnWorkspaceCopy, assertAnswerRefused,
} from './harness.test.mjs';
import {
  DELETED_COMPONENT_KIND, MODIFIED_COMPONENT_KIND, NEW_COMPONENT_KIND, NON_REGULAR_KIND, SUBMODULE_COMPONENT, SYMLINK_KIND,
} from './ledger-records.test.mjs';
import {
  IGNORE_SUBMODULES, INDEX_UPDATE_COMMAND, SUBMODULE_PATH, commitAllAt, commitAt, hideTrackedPath, indexBitRefusal,
  unhideTrackedPath, stagePath,
} from './repository-tree.test.mjs';
import {
  assertReturnRefusal, attemptReturn, makeRegisteredLaneTemplate, openChangedLane, openRecordedDispatch,
  readReturn, writeDelegatedChange, writeLaneReceipt,
} from './verb-drivers.test.mjs';

const BLOB_PATH = 'blob.bin';
const BINARY_BYTES = Object.freeze([0, 1, 2, 0, 3, 4]);
const CHANGED_BINARY_BYTES = Object.freeze([0, 9, 9, 0, 9, 9, 9, 9, 9]);
const LINK_REPLACEMENT_BYTES = Object.freeze([0, 1, 0]);
const FIRST_LINK_BYTES = Object.freeze([0xff]);
const SECOND_LINK_BYTES = Object.freeze([0xfe]);
const CACHEINFO_FLAG = '--cacheinfo';
const ADD_INDEX_ENTRY_FLAG = '--add';
const GITLINK_MODE = '160000';
const GITLINK_COMMIT = 'a submodule pointer';
const SYMLINK_COMMIT = 'a tracked symlink';
const HIDDEN_TEXT = 'the delegate changed this behind the index bit\n';
const VISIBLE_TEXT = 'an ordinary visible edit\n';
const UNTRACKED_TEXT = 'an ordinary untracked file\n';
const RESTAGED_TEXT = 'edited again after staging\n';
const UNTRACKED_PATH = 'fresh.txt';
const MISSING_DIRECTORY = 'not-a-repo-at-all';
const stagedGitlinkRefusal = makeLiteralPattern(`(staged: ${SUBMODULE_PATH}`);
const HIDDEN_PROBE_FAILURE = /a git probe of the change set could not be read/u;
const unstagedGitlinkRefusal = makeLiteralPattern(`unstaged: ${SUBMODULE_PATH}`);
const HIDDEN_PROBE_REFUSAL = /invisible to EVERY probe this kit owns/u;
const binaryRefusalReasons = Object.freeze([makeBinaryRefusalPattern(BLOB_PATH), /fail-closed for them until the shared payload can carry their content/u]);
const REPLACED_SYMLINK_REASONS = Object.freeze([/could not be read \(EINVAL\)/u, /a TYPE CHANGE whose new bytes no guard here can see/u]);
const invalidTargetReasons = Object.freeze([makeLiteralPattern(`symlink target(s) are not valid UTF-8 (${LINK_PATH} -> 0xff)`)]);

const verifyIndexBit = async (workspace) => {
  const dispatch = await openChangedLane(workspace);
  writeLaneReceipt(workspace, { dispatch });
  hideTrackedPath(workspace.root, BASE_PATH);
  writeFileSync(join(workspace.root, BASE_PATH), HIDDEN_TEXT);
  await assertReturnRefusal(workspace, { reasons: [indexBitRefusal] });
};

const stageGitlink = ({ root }) => {
  const head = runGit(root, [GIT_REVISION_COMMAND, GIT_HEAD]).trim();
  runGit(root, [INDEX_UPDATE_COMMAND, ADD_INDEX_ENTRY_FLAG, CACHEINFO_FLAG, `${GITLINK_MODE},${head},${SUBMODULE_PATH}`]);
};
const stageHiddenGitlink = (workspace) => {
  mkdirSync(join(workspace.root, SUBMODULE_PATH));
  stageGitlink(workspace);
  runGit(workspace.root, IGNORE_SUBMODULES);
};
const verifyStagedBesideVisible = async (workspace) => {
  const dispatch = await openChangedLane(workspace);
  writeLaneReceipt(workspace, { dispatch });
  stagePath(workspace.root, LANE_CHANGE_PATH);
  stageHiddenGitlink(workspace);
  await assertReturnRefusal(workspace, { reasons: [stagedGitlinkRefusal] });
};
const verifyUnstagedGitlink = (workspace) => {
  stageGitlink(workspace);
  commitAt(workspace, { timestamp: workspace.now(), message: GITLINK_COMMIT });
  runGit(workspace.root, IGNORE_SUBMODULES);
  const guard = hiddenFromPlainDiff(workspace.root);
  assertAnswerRefused(guard, [unstagedGitlinkRefusal]);
};

const verifyHiddenDeletion = (workspace) => {
  const { root } = workspace;
  hideTrackedPath(root, BASE_PATH);
  const guard = hiddenFromPlainDiff(root);
  assertAnswerRefused(guard, [indexBitRefusal, HIDDEN_PROBE_REFUSAL]);
  const beforeDeletion = computeTreeFingerprint(root);
  rmSync(join(root, BASE_PATH));
  assert.equal(computeTreeFingerprint(root), beforeDeletion);
  assert.deepEqual(computeWorkingState(root).unstagedPaths, EMPTY_LIST);
  assert.deepEqual(enumerateReturnedObjects(root).entries, EMPTY_LIST);
  unhideTrackedPath(root, BASE_PATH);
  assert.deepEqual(hiddenFromPlainDiff(root), { ok: true });
};

const verifyBinaryRefusal = async (workspace) => {
  const dispatch = await openRecordedDispatch(workspace);
  const path = join(workspace.root, BLOB_PATH);
  writeFileSync(path, Buffer.from(BINARY_BYTES));
  writeLaneReceipt(workspace, { dispatch });
  await assertReturnRefusal(workspace, { reasons: binaryRefusalReasons });
  const fingerprint = computeTreeFingerprint(workspace.root);
  writeFileSync(path, Buffer.from(CHANGED_BINARY_BYTES));
  assert.equal(computeTreeFingerprint(workspace.root), fingerprint);
  rmSync(path);
  writeDelegatedChange(workspace);
  assertSuccess(await attemptReturn(workspace));
};

const openTrackedSymlink = async (workspace) => {
  const path = join(workspace.root, LINK_PATH);
  symlinkSync(BASE_PATH, path);
  commitAllAt(workspace, { timestamp: workspace.now(), message: SYMLINK_COMMIT });
  writeLaneReceipt(workspace, { dispatch: await openRecordedDispatch(workspace) });
  rmSync(path);
  return path;
};
const verifyReplacedSymlink = async (workspace) => {
  const path = await openTrackedSymlink(workspace);
  writeFileSync(path, Buffer.from(LINK_REPLACEMENT_BYTES));
  assert.equal(enumerateReturnedObjects(workspace.root).entries.find((entry) => entry.path === LINK_PATH).kind, SYMLINK_KIND);
  await assertReturnRefusal(workspace, { reasons: REPLACED_SYMLINK_REASONS });
};
const verifyDeletedSymlink = async (workspace) => {
  await openTrackedSymlink(workspace);
  assertSuccess(await attemptReturn(workspace));
  assert.equal((await readReturn(workspace)).metric.components.find(({ path }) => path === LINK_PATH).kind, SYMLINK_KIND);
};

const verifyUndecodableSymlink = async (workspace) => {
  const path = join(workspace.root, LINK_PATH);
  const dispatch = await openRecordedDispatch(workspace);
  symlinkSync(Buffer.from(FIRST_LINK_BYTES), path);
  writeLaneReceipt(workspace, { dispatch });
  await assertReturnRefusal(workspace, { reasons: invalidTargetReasons });
  const fingerprint = computeTreeFingerprint(workspace.root);
  const entries = enumerateReturnedObjects(workspace.root).entries;
  rmSync(path);
  symlinkSync(Buffer.from(SECOND_LINK_BYTES), path);
  assert.equal(computeTreeFingerprint(workspace.root), fingerprint);
  assert.deepEqual(enumerateReturnedObjects(workspace.root).entries, entries);
  rmSync(path);
  symlinkSync(BASE_PATH, path);
  assertSuccess(await attemptReturn(workspace));
};
const verifyStagedGitlink = (workspace) => {
  stageHiddenGitlink(workspace);
  const guard = hiddenFromPlainDiff(workspace.root);
  assertAnswerRefused(guard, [stagedGitlinkRefusal]);
};
const verifyVisibleChanges = ({ root }) => {
  const path = join(root, BASE_PATH);
  writeFileSync(path, VISIBLE_TEXT);
  writeFileSync(join(root, UNTRACKED_PATH), UNTRACKED_TEXT);
  stagePath(root, BASE_PATH);
  writeFileSync(path, RESTAGED_TEXT);
  assert.deepEqual(hiddenFromPlainDiff(root), { ok: true });
};

const treeGuardCases = freezeFixture([
  { name: 'return over a skip-worktree edit', verify: verifyIndexBit },
  { name: 'staged gitlink beside a visible staged file', verify: verifyStagedBesideVisible },
  { name: 'hidden unstaged gitlink', verify: verifyUnstagedGitlink },
  { name: 'skip-worktree deletion is invisible to all three probes', verify: verifyHiddenDeletion },
  { name: 'binary content and size are invisible to the fingerprint', verify: verifyBinaryRefusal },
  { name: 'tracked symlink replaced by a regular binary', verify: verifyReplacedSymlink },
  { name: 'tracked symlink deletion stays measurable', verify: verifyDeletedSymlink },
  { name: 'invalid UTF-8 symlink targets collapse to one payload and enumeration', verify: verifyUndecodableSymlink },
  { name: 'staged gitlink hidden by config', verify: verifyStagedGitlink },
  { name: 'ordinary staged, unstaged and untracked changes', verify: verifyVisibleChanges },
]);
it('return tree guards in committed workspaces', async (context) => {
  const template = await makeRegisteredLaneTemplate(context);
  for (const { name, verify } of treeGuardCases) {
    await context.test(name, (caseContext) => verifyOnWorkspaceCopy(verify)(caseContext, template));
  }
});

it('the hidden-path guard fails closed in plain and missing directories', (context) => {
  const { root } = makePlainDirectory(context);
  for (const path of [root, join(root, MISSING_DIRECTORY)]) {
    const guard = hiddenFromPlainDiff(path);
    assertAnswerRefused(guard, [HIDDEN_PROBE_FAILURE]);
  }
});

const expectedContentBlindKinds = Object.freeze([BINARY_KIND, NON_REGULAR_KIND, SUBMODULE_COMPONENT.kind]);
const contentCarryingComponents = freezeFixture([
  { kind: NEW_COMPONENT_KIND, path: 'a.txt' }, { kind: SYMLINK_KIND, path: 'l' },
  { kind: MODIFIED_COMPONENT_KIND, path: 'm' }, { kind: DELETED_COMPONENT_KIND, path: 'd' }, { kind: 'renamed', path: 'r' },
]);
const contentBlindExamples = freezeFixture([
  { entry: { kind: NON_REGULAR_KIND, path: 'weird' }, explanation: EMPTY_TEXT },
  { entry: { ...SUBMODULE_COMPONENT, path: 'vendor' }, explanation: ' (refused conservatively: a clean pointer change does carry its OIDs' },
].map(({ entry, explanation }) => ({ entry, reason: makeLiteralPattern(`${entry.kind} ${entry.path}${explanation}`) })));
it('the content-blind guard covers the three name-only classes', () => {
  assert.deepEqual([...CONTENT_BLIND_KINDS], expectedContentBlindKinds);
  assert.equal(contentBlindRefusal(contentCarryingComponents), null);
  for (const { entry, reason } of contentBlindExamples) assert.match(contentBlindRefusal([entry]), reason);
});

const FIRST_ALIAS_PATH = 'one.txt';
const SECOND_ALIAS_PATH = 'two.txt';
const LINK_ALIAS_PATH = 'x';
const FIRST_ALIAS_TEXT = 'hello' + LINE_FEED;
const SECOND_ALIAS_TEXT = 'world' + LINE_FEED;
const UNTRACKED_MARKER = 'untracked:';
const FILE_ALIAS_TEXT = FIRST_ALIAS_TEXT + UNTRACKED_MARKER + SECOND_ALIAS_PATH + LINE_FEED + SECOND_ALIAS_TEXT;
const LINK_TARGET = 'b';
const LINK_ALIAS_TARGET = LINK_TARGET + LINE_FEED + UNTRACKED_MARKER + LINK_ALIAS_PATH;
const SCRIPT_PATH = 'script.sh';
const SCRIPT_TEXT = '#!/bin/sh\necho hi\n';
const PLAIN_MODE = 0o644;
const EXECUTABLE_MODE = 0o755;
const verifyFileAliasing = ({ root }) => {
  const path = join(root, FIRST_ALIAS_PATH);
  writeFileSync(path, FILE_ALIAS_TEXT);
  const fingerprint = computeTreeFingerprint(root);
  assert.ok(fingerprint);
  writeFileSync(path, FIRST_ALIAS_TEXT);
  writeFileSync(join(root, SECOND_ALIAS_PATH), SECOND_ALIAS_TEXT);
  assert.equal(computeTreeFingerprint(root), fingerprint);
};
const verifySymlinkAliasing = ({ root }) => {
  const path = join(root, LINK_PATH);
  symlinkSync(LINK_ALIAS_TARGET, path);
  const fingerprint = computeTreeFingerprint(root);
  assert.ok(fingerprint);
  rmSync(path);
  symlinkSync(LINK_TARGET, path);
  writeFileSync(join(root, LINK_ALIAS_PATH), EMPTY_TEXT);
  assert.equal(computeTreeFingerprint(root), fingerprint);
};
const verifyExecutableBit = ({ root }) => {
  const path = join(root, SCRIPT_PATH);
  writeFileSync(path, SCRIPT_TEXT);
  chmodSync(path, PLAIN_MODE);
  const fingerprint = computeTreeFingerprint(root);
  const enumerated = enumerateReturnedObjects(root);
  assert.ok(fingerprint);
  assert.ok(enumerated.entries.some(({ path: relativePath }) => relativePath === SCRIPT_PATH));
  chmodSync(path, EXECUTABLE_MODE);
  assert.equal(computeTreeFingerprint(root), fingerprint);
  assert.deepEqual(enumerateReturnedObjects(root).entries, enumerated.entries);
};
const verifyExecutableFixture = async (context) => {
  const { makeDispatchWorkspace } = await loadDispatchWorkspace();
  verifyExecutableBit(makeDispatchWorkspace(context, COMMITTED_BASE_SHAPE));
};
const fingerprintCases = freezeFixture([
  { name: 'two files alias one file containing an untracked marker', verify: verifyOnWorkspaceCopy(verifyFileAliasing) },
  { name: 'a symlink and file alias a symlink with a marker in its target', verify: verifyOnWorkspaceCopy(verifySymlinkAliasing) },
  { name: 'executable bit changes neither fingerprint nor enumeration', verify: verifyExecutableFixture },
]);
it('unframed fingerprint payload and executable-bit residuals', async (context) => {
  const { makeDispatchTemplate } = await loadDispatchWorkspace();
  const template = makeDispatchTemplate(context, UNBORN_SHAPE);
  for (const { name, verify } of fingerprintCases) await context.test(name, (caseContext) => verify(caseContext, template));
});
