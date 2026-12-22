import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, renameSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Buffer } from 'node:buffer';
import { writeFixtureText } from '../references/scripts/test-support/index.mjs';
import { SPACE, SUCCESS_EXIT, TEXT_ENCODING } from '../../scripts/testing/process-text/index.mjs';
import {
  DENIED_ACCESS, GIT_COMMAND, GIT_CONFIGURATION_COMMAND, GIT_CONFIGURATION_OPTION, GIT_IGNORE_FILE, GIT_QUIET_OPTION,
  NO_PERMISSIONS, initializeRepositoryWithIdentity, makeTemporaryDirectory, removeDirectory, runGit, skipWhereRootReads,
} from '../../scripts/testing/repository-builders/index.mjs';
import { addFixtureSubmodule, updateFixtureSubmodules } from '../../scripts/testing/fixture-repo.mjs';
import {
  enumerateReturnedObjects, computeReturnedDiff, assembleIntegrationBundle, parseNumstatMarkers,
} from './exec-producer.mjs';
import { computeNumerator, parseIntegrationBundle, expectedBundleLength } from './dispatch-record.mjs';
import { computeFingerprintPayload } from './core-evidence.mjs';
import {
  BASE_PATH, BINARY_KIND, CHANGED_TEXT, COMMITTED_BASE_SHAPE, COMMITTED_KIND, EMPTY_LIST, FAILED_ARTIFACT_PROBE,
  INITIAL_BASE, INJECTED_REPOSITORY_ROOT, LINK_PATH, NO_WORK_TREE, PATH_SEPARATOR, UNBORN_REFUSAL, UNBORN_SHAPE,
  freezeFixture, hashBytes, loadDispatchWorkspace, makeLiteralPattern, assertAnswerRefused,
} from './dispatch.test/harness.test.mjs';
import {
  DELETED_COMPONENT_KIND, EMPTY_BYTES, NEW_COMPONENT_KIND, NON_REGULAR_KIND, SUBMODULE_COMPONENT, SYMLINK_KIND,
  makeDeletedEntry, makeModifiedEntry, makeNewEntry, makeTypedEntry, NEW_IMAGE_ID_PREFIX, PRE_IMAGE_ID_PREFIX,
} from './dispatch.test/ledger-records.test.mjs';
import {
  IGNORED_PATH, IGNORED_PATH_RULE, NULL_BYTE, SINGLE_ENTRY_COUNT, SUBMODULE_PATH, assertBothProducerRefusals, commitAllAt,
  commitFixture, readReturnedEntries, runFixtureGit, stagePath,
} from './dispatch.test/repository-tree.test.mjs';
import { ACCESS_DENIED, MISSING_PATH_CODE, makeCodedError, FIFO_KIND, makeStat } from './ensure.test/harness.test.mjs';

const CREATED_PATH = 'created.txt';
const TARGET_PATH = 'target.txt';
const GONE_PATH = 'gone.txt';
const TRANSIENT_PATH = 'transient.txt';
const OLD_PATH = 'old.txt';
const NEW_PATH = 'new.txt';
const FIRST_PATH = 'a.txt';
const SECOND_PATH = 'b.txt';
const THIRD_PATH = 'c.txt';
const SOURCE_PATH = 'src.txt';
const FIRST_CANDIDATE = 'one.txt';
const SECOND_CANDIDATE = 'two.txt';
const PAYLOAD_PATH = 'payload.txt';
const POINTER_PATH = 'pointer';
const MOVED_PATH = 'moved.txt';
const LANDED_PATH = 'landed.txt';
const DECOY_PATH = 'decoy';
const OLD_LINK = 'old-link';
const NEW_LINK = 'new-link';
const FIRST_LINK = 'one-link';
const SECOND_LINK = 'two-link';
const ADDED_PATH = 'added.txt';
const TRACKED_PATH = 'tracked.txt';
const ELSEWHERE_PATH = 'elsewhere.txt';
const TABBED_PATH = 'has\ttab.bin';
const ATTRIBUTES_PATH = '.gitattributes';
const DESTINATION_BINARY_PATH = 'dest.bin';
const RAW_BINARY_PATH = 'raw.bin';
const EXTRA_PATH = 'extra.txt';
const VANISHED_PATH = 'vanished.txt';
const LOCKED_PATH = 'locked.txt';
const OTHER_LINK_TARGET = 'other.txt';
const UNREADABLE_PATH = 'unreadable.txt';
const BLOB_PATH = 'blob.bin';
const MORE_PATH = 'more.txt';
const PIPE_PATH = 'pipe';
const FRESH_PATH = 'fresh.txt';
const UNTRACKED_PATH = 'untracked.txt';

const HELLO_TEXT = 'hello\n';
const TARGET_TEXT = 'aaaa\n';
const SHORT_TARGET_TEXT = 'a\n';
const GONE_TEXT = 'seven!\n';
const ORIGINAL_TEXT = 'original\n';
const STAGED_EDIT = 'staged edit\n';
const TRANSIENT_TEXT = 'transient\n';
const HEAD_IMAGE = 'head image\n';
const INDEX_IMAGE = 'index image\n';
const WORKTREE_IMAGE = 'worktree image\n';
const RENAME_TEXT = 'content here\n';
const CHAINED_TEXT = 'chained content\n';
const IDENTICAL_TEXT = 'identical\n';
const ORIGINAL_RENAME_TEXT = 'original content\n';
const EDITED_RENAME_TEXT = 'original content, edited\n';
const FRESH_TEXT = 'fresh\n';
const LARGE_REPLACEMENT = 'a much longer replacement body for the same path\n';
const CARRIED_TEXT = 'carried bytes\n';
const UNIQUE_TEXT = 'unique bytes\n';
const ADDED_TEXT = 'fresh bytes\n';
const TRACKED_TEXT = 'moved away\n';
const FIRST_ODD_TEXT = 'alpha\n';
const SECOND_ODD_TEXT = 'beta\n';
const EDITED_ODD_TEXT = 'edited\n';
const ATTRIBUTE_RULES = '*.txt text\n*.bin -text\n';
const CARRIAGE_RETURN_TEXT = 'one\r\ntwo\r\n';
const ODD_BINARY_TEXT = 'zz\n';
const SECRET_TEXT = 'secret\n';
const MORE_TEXT = 'more\n';
const REGULAR_PRE_IMAGE = 'was a regular file\n';
const REGULAR_REPLACEMENT = 'now an ordinary file\n';
const EDITED_FRESH_TEXT = 'fresh, edited\n';
const UNTRACKED_TEXT = 'abc\n';
const IGNORED_TEXT = 'nope\n';
const EXTRA_TEXT = 'new\n';
const SMALL_TEXT = 'x\n';
const DIFF_TEXT = 'diff bytes\n';
const REPORT_TEXT = 'report bytes\n';
const ORIGINAL_BINARY = Object.freeze([0, 1, 2, 3, 0]);
const EDITED_BINARY = Object.freeze([0, 9]);
const SMALL_BINARY = Object.freeze([0, 1]);
const FIRST_ODD_NAME = Object.freeze([0x78, 0xfe, 0x2e, 0x74, 0x78, 0x74]);
const SECOND_ODD_NAME = Object.freeze([0x78, 0xff, 0x2e, 0x74, 0x78, 0x74]);
const ODD_BINARY_NAME = Object.freeze([0x79, 0xff, 0x2e, 0x62, 0x69, 0x6e]);

const RENAMED_KIND = 'renamed';
const ENUMERATED_KIND = 'enumerated';
const GATE_OUTPUT_KIND = 'gate-output';
const RANGES_FIELD = 'ranges';
const SIZE_FIELD = 'sizeBytes';
const INITIAL_MESSAGE = 'initial commit';
const SUBMODULE_MESSAGE = 'sub';
const SUBMODULE_UPDATE_MESSAGE = 'more';
const MOVE_COMMAND = 'mv';
const REMOVE_INDEX = Object.freeze(['rm', GIT_QUIET_OPTION, '--cached']);
const LOCAL_SUBMODULE_PROTOCOL = Object.freeze([GIT_CONFIGURATION_OPTION, 'protocol.file.allow=always']);
const SUBMODULE_ADD_OPTIONS = Object.freeze([GIT_QUIET_OPTION]);
const SUBMODULE_UPDATE_OPTIONS = Object.freeze(['--remote', '--merge', SUBMODULE_PATH]);
const SHA256_FORMAT_FLAG = '--object-format=sha256';
const MAINTENANCE_AUTO_SETTING = 'maintenance.auto';
const MAINTENANCE_CONFIG_LABEL = GIT_CONFIGURATION_COMMAND + SPACE + MAINTENANCE_AUTO_SETTING + ' false';
const FAILED_GIT_STATUS = 1;
const ANY_TEXT_PATTERN_SOURCE = '.*';
const DENIED_PAYLOAD_READ = Object.freeze({ access: DENIED_ACCESS });
const MAINTENANCE_FAILURE = 'injected maintenance configuration failure';
const MISSING_MESSAGE = 'gone';
const DENIED_MESSAGE = 'denied';
const UTF8_REFUSAL = /not valid UTF-8/u;
const UNTRACKED_SECTION = /untracked section/u;
const CHANGE_SET_SECTION = /change set/u;
const SIZE_REFUSAL = /cannot establish the size/u;
const SYMLINK_SIZE_REFUSAL = /cannot establish the size of the symlink/u;
const CANONICAL_PAYLOAD_REFUSAL = /canonical payload/u;
const accessDeniedPattern = makeLiteralPattern(ACCESS_DENIED);

const makeWriteStep = (path, bytes) => (root) => writeFixtureText(root, { relativePath: path, text: bytes });
const makeBinaryWriteStep = (path, bytes) => (root) => makeWriteStep(path, Buffer.from(bytes))(root);
const writeOddName = (root, { name, text }) =>
  writeFileSync(Buffer.concat([Buffer.from(root + PATH_SEPARATOR, TEXT_ENCODING), Buffer.from(name)]), text);
const makeRemoveStep = (path) => (root) => unlinkSync(join(root, path));
const makeMoveStep = (origin, destination) => (root) => renameSync(join(root, origin), join(root, destination));
const makeLinkStep = (path, target = BASE_PATH) => (root) => symlinkSync(target, join(root, path));
const makeStageStep = (path) => (root) => stagePath(root, path);
const makeStagedMoveStep = (origin, destination) => (root) => runGit(root, [MOVE_COMMAND, origin, destination]);
const makeUnstageStep = (path) => (root) => runGit(root, [...REMOVE_INDEX, path]);
const runSteps = (root, steps) => steps.forEach((step) => step(root));
const addSubmodule = (root, inner) => addFixtureSubmodule(
  (argumentsList) => runGit(root, [...LOCAL_SUBMODULE_PROTOCOL, ...argumentsList]),
  root, inner.root, SUBMODULE_PATH, SUBMODULE_ADD_OPTIONS,
);
const updateSubmodule = (root) => updateFixtureSubmodules(
  (argumentsList) => runGit(root, [...LOCAL_SUBMODULE_PROTOCOL, ...argumentsList]), root, SUBMODULE_UPDATE_OPTIONS,
);

const readRefusal = (root, input) => {
  const enumeration = enumerateReturnedObjects(root, input);
  assert.equal(enumeration.ok, false);
  return enumeration.reason;
};
const findEntry = (entries, path) => entries.find((entry) => entry.path === path);
const readNumerator = (entries) => {
  const numerator = computeNumerator(entries);
  assert.equal(numerator.ok, true, numerator.reason);
  return numerator;
};
const assertEntryShape = (entries, expected) => {
  const entry = findEntry(entries, expected.path);
  assert.ok(entry, expected.path);
  for (const [field, expectedField] of Object.entries(expected)) assert.equal(entry[field], expectedField, field);
};
const assertRenameAbsent = (entries) => assert.ok(entries.every(({ kind }) => kind !== RENAMED_KIND));
const makeCommittedRow = (name, exercise) => ({ name, kind: COMMITTED_KIND, exercise });
const makeSeededRow = (name, { seed, exercise }) => ({ name, kind: UNBORN_SHAPE.kind, seed, exercise });
const checkEntries = (root, { steps, expected }) => {
  runSteps(root, steps);
  assert.deepEqual(readReturnedEntries(root), expected);
};
const makeEntryStepsCheck = (steps, expected) => ({ root }) => checkEntries(root, { steps, expected });

const layerRows = freezeFixture([
  makeCommittedRow('a created file counts its post-image and takes the new: identity domain',
    makeEntryStepsCheck([makeWriteStep(CREATED_PATH, HELLO_TEXT)], [makeNewEntry(CREATED_PATH, HELLO_TEXT)])),
  makeSeededRow('a modified file counts its PRE-image and takes the pre: identity domain', {
    seed: [makeWriteStep(TARGET_PATH, TARGET_TEXT)],
    exercise: makeEntryStepsCheck([makeWriteStep(TARGET_PATH, SHORT_TARGET_TEXT)], [makeModifiedEntry(TARGET_PATH, TARGET_TEXT)]),
  }),
  makeSeededRow('a deleted file counts its pre-image from the object database, off disk', {
    seed: [makeWriteStep(GONE_PATH, GONE_TEXT)],
    exercise: makeEntryStepsCheck([makeRemoveStep(GONE_PATH)], [makeDeletedEntry(GONE_PATH, GONE_TEXT)]),
  }),
  makeSeededRow('a staged change reverted in the worktree is still a touched object', {
    seed: [makeWriteStep(TARGET_PATH, ORIGINAL_TEXT)],
    exercise: makeEntryStepsCheck([makeWriteStep(TARGET_PATH, STAGED_EDIT), makeStageStep(TARGET_PATH), makeWriteStep(TARGET_PATH, ORIGINAL_TEXT)],
      [makeModifiedEntry(TARGET_PATH, ORIGINAL_TEXT)]),
  }),
  makeCommittedRow('a staged add followed by an unstaged delete counts its INDEX image once (the transient rule)',
    makeEntryStepsCheck([makeWriteStep(TRANSIENT_PATH, TRANSIENT_TEXT), makeStageStep(TRANSIENT_PATH), makeRemoveStep(TRANSIENT_PATH)],
      [makeNewEntry(TRANSIENT_PATH, TRANSIENT_TEXT)])),
  makeSeededRow('an object touched in BOTH layers is ONE entry counting the HEAD pre-image', {
    seed: [makeWriteStep(TARGET_PATH, HEAD_IMAGE)],
    exercise: makeEntryStepsCheck([makeWriteStep(TARGET_PATH, INDEX_IMAGE), makeStageStep(TARGET_PATH), makeWriteStep(TARGET_PATH, WORKTREE_IMAGE)],
      [makeModifiedEntry(TARGET_PATH, HEAD_IMAGE)]),
  }),
  makeCommittedRow('a staged add moved in the filesystem counts its INDEX image and the creation separately',
    makeEntryStepsCheck([makeWriteStep(ADDED_PATH, ADDED_TEXT), makeStageStep(ADDED_PATH), makeMoveStep(ADDED_PATH, MOVED_PATH)],
      [makeNewEntry(ADDED_PATH, ADDED_TEXT), makeNewEntry(MOVED_PATH, ADDED_TEXT)])),
  makeSeededRow('a staged delete whose bytes reappear untracked elsewhere is a deletion plus a creation', {
    seed: [makeWriteStep(TRACKED_PATH, TRACKED_TEXT)],
    exercise: makeEntryStepsCheck([makeUnstageStep(TRACKED_PATH), makeMoveStep(TRACKED_PATH, ELSEWHERE_PATH)],
      [makeDeletedEntry(TRACKED_PATH, TRACKED_TEXT), makeNewEntry(ELSEWHERE_PATH, TRACKED_TEXT)]),
  }),
]);

const checkRenameRecreation = (root, { replacement, compare }) => {
  runSteps(root, [makeMoveStep(FIRST_PATH, SECOND_PATH), makeWriteStep(FIRST_PATH, replacement)]);
  const entries = readReturnedEntries(root);
  assert.deepEqual(entries, [makeModifiedEntry(FIRST_PATH, ORIGINAL_RENAME_TEXT), makeNewEntry(SECOND_PATH, ORIGINAL_RENAME_TEXT)]);
  const originalBytes = Buffer.byteLength(ORIGINAL_RENAME_TEXT);
  const recreatedBytes = statSync(join(root, FIRST_PATH)).size;
  const { numeratorBytes } = readNumerator(entries);
  assert.equal(numeratorBytes, originalBytes + originalBytes);
  assert.ok(compare(numeratorBytes, originalBytes + recreatedBytes));
};
const renameSeed = Object.freeze([makeWriteStep(OLD_PATH, RENAME_TEXT)]);
const recreatedRenameSeed = Object.freeze([makeWriteStep(FIRST_PATH, ORIGINAL_RENAME_TEXT)]);

const renameRows = freezeFixture([
  makeSeededRow('a filesystem rename is a deletion plus a creation — the stated over-count limit', {
    seed: renameSeed,
    exercise: ({ root }) => {
      makeMoveStep(OLD_PATH, NEW_PATH)(root);
      const entries = readReturnedEntries(root);
      assert.deepEqual(entries, [makeDeletedEntry(OLD_PATH, RENAME_TEXT), makeNewEntry(NEW_PATH, RENAME_TEXT)]);
      assert.equal(readNumerator(entries).numeratorBytes, Buffer.byteLength(RENAME_TEXT + RENAME_TEXT));
    },
  }),
  makeSeededRow('a staged rename is one renamed entry identified by the name it had', {
    seed: renameSeed,
    exercise: ({ root }) => {
      makeStagedMoveStep(OLD_PATH, NEW_PATH)(root);
      const entries = readReturnedEntries(root);
      assert.equal(entries.length, SINGLE_ENTRY_COUNT);
      assertEntryShape(entries, { kind: RENAMED_KIND, path: NEW_PATH, objectId: PRE_IMAGE_ID_PREFIX + OLD_PATH });
    },
  }),
  makeSeededRow('a staged rename A→B followed by a filesystem rename B→C is the deletion of A plus the creation of C', {
    seed: [makeWriteStep(FIRST_PATH, CHAINED_TEXT)],
    exercise: makeEntryStepsCheck([makeStagedMoveStep(FIRST_PATH, SECOND_PATH), makeMoveStep(SECOND_PATH, THIRD_PATH)],
      [makeDeletedEntry(FIRST_PATH, CHAINED_TEXT), makeNewEntry(THIRD_PATH, CHAINED_TEXT)]),
  }),
  makeSeededRow('ambiguous identical rename candidates are simply counted, never resolved', {
    seed: [makeWriteStep(SOURCE_PATH, IDENTICAL_TEXT)],
    exercise: ({ root }) => {
      runSteps(root, [makeMoveStep(SOURCE_PATH, FIRST_CANDIDATE), makeWriteStep(SECOND_CANDIDATE, IDENTICAL_TEXT)]);
      const entries = readReturnedEntries(root);
      assert.deepEqual(entries, [
        makeDeletedEntry(SOURCE_PATH, IDENTICAL_TEXT), makeNewEntry(FIRST_CANDIDATE, IDENTICAL_TEXT), makeNewEntry(SECOND_CANDIDATE, IDENTICAL_TEXT),
      ]);
      readNumerator(entries);
    },
  }),
  makeSeededRow('a rename followed by content edits is counted as a deletion plus a creation (the stated limit)', {
    seed: [makeWriteStep(OLD_PATH, ORIGINAL_RENAME_TEXT)],
    exercise: makeEntryStepsCheck([makeMoveStep(OLD_PATH, NEW_PATH), makeWriteStep(NEW_PATH, EDITED_RENAME_TEXT)],
      [makeDeletedEntry(OLD_PATH, ORIGINAL_RENAME_TEXT), makeNewEntry(NEW_PATH, EDITED_RENAME_TEXT)]),
  }),
  makeSeededRow('a STAGED rename a→b beside a re-created a counts TWO objects and refuses nothing', {
    seed: recreatedRenameSeed,
    exercise: ({ root }) => {
      runSteps(root, [makeStagedMoveStep(FIRST_PATH, SECOND_PATH), makeWriteStep(FIRST_PATH, FRESH_TEXT)]);
      const entries = readReturnedEntries(root);
      assertEntryShape(entries, { path: SECOND_PATH, objectId: PRE_IMAGE_ID_PREFIX + FIRST_PATH });
      assertEntryShape(entries, { path: FIRST_PATH, objectId: NEW_IMAGE_ID_PREFIX + FIRST_PATH });
      assert.equal(readNumerator(entries).numeratorBytes, Buffer.byteLength(ORIGINAL_RENAME_TEXT + FRESH_TEXT));
    },
  }),
  makeSeededRow('a FILESYSTEM rename a→b beside a re-created SMALLER a over-counts (F < O)', {
    seed: recreatedRenameSeed,
    exercise: ({ root }) => checkRenameRecreation(root, { replacement: FRESH_TEXT, compare: (emitted, recognized) => emitted > recognized }),
  }),
  makeSeededRow('a FILESYSTEM rename a→b beside a re-created LARGER a UNDER-counts (F > O)', {
    seed: recreatedRenameSeed,
    exercise: ({ root }) => checkRenameRecreation(root, { replacement: LARGE_REPLACEMENT, compare: (emitted, recognized) => emitted < recognized }),
  }),
  makeSeededRow('a symlink is never hashed THROUGH: it cannot impersonate a deleted regular file', {
    seed: [makeWriteStep(PAYLOAD_PATH, CARRIED_TEXT), makeWriteStep(GONE_PATH, CARRIED_TEXT)],
    exercise: ({ root }) => {
      runSteps(root, [makeRemoveStep(GONE_PATH), makeLinkStep(POINTER_PATH, PAYLOAD_PATH)]);
      const entries = readReturnedEntries(root);
      assertRenameAbsent(entries);
      assertEntryShape(entries, makeDeletedEntry(GONE_PATH, CARRIED_TEXT));
      assertEntryShape(entries, { kind: SYMLINK_KIND, path: POINTER_PATH, objectId: NEW_IMAGE_ID_PREFIX + POINTER_PATH });
    },
  }),
  makeSeededRow('a symlink candidate never makes a REGULAR rename ambiguous — there are no candidates', {
    seed: [makeWriteStep(MOVED_PATH, UNIQUE_TEXT), makeWriteStep(TARGET_PATH, UNIQUE_TEXT)],
    exercise: ({ root }) => {
      runSteps(root, [makeMoveStep(MOVED_PATH, LANDED_PATH), makeLinkStep(DECOY_PATH, TARGET_PATH)]);
      const entries = readReturnedEntries(root);
      assertRenameAbsent(entries);
      assertEntryShape(entries, makeDeletedEntry(MOVED_PATH, UNIQUE_TEXT));
      assertEntryShape(entries, makeNewEntry(LANDED_PATH, UNIQUE_TEXT));
      assertEntryShape(entries, { kind: SYMLINK_KIND, path: DECOY_PATH });
    },
  }),
  makeSeededRow('a moved symlink is NOT matched on the LINK TEXT — link identity is never reconstructed', {
    seed: [makeLinkStep(OLD_LINK)],
    exercise: ({ root }) => {
      makeMoveStep(OLD_LINK, NEW_LINK)(root);
      const entries = readReturnedEntries(root);
      assertEntryShape(entries, { kind: SYMLINK_KIND, path: OLD_LINK, objectId: PRE_IMAGE_ID_PREFIX + OLD_LINK });
      assertEntryShape(entries, { kind: SYMLINK_KIND, path: NEW_LINK, objectId: NEW_IMAGE_ID_PREFIX + NEW_LINK });
    },
  }),
  makeSeededRow('two eligible SYMLINK candidates are two created objects, never AMBIGUOUS', {
    seed: [makeLinkStep(OLD_LINK)],
    exercise: ({ root }) => {
      runSteps(root, [makeRemoveStep(OLD_LINK), makeLinkStep(FIRST_LINK), makeLinkStep(SECOND_LINK)]);
      const entries = readReturnedEntries(root);
      assertEntryShape(entries, { path: FIRST_LINK, objectId: NEW_IMAGE_ID_PREFIX + FIRST_LINK });
      assertEntryShape(entries, { path: SECOND_LINK, objectId: NEW_IMAGE_ID_PREFIX + SECOND_LINK });
      readNumerator(entries);
    },
  }),
]);

const attributeSeedSteps = Object.freeze([makeWriteStep(ATTRIBUTES_PATH, ATTRIBUTE_RULES), makeWriteStep(SOURCE_PATH, CARRIAGE_RETURN_TEXT)]);
const returnMissingStat = () => null;
const throwMissingPathStat = () => { throw makeCodedError(MISSING_PATH_CODE, MISSING_MESSAGE); };
const throwDeniedPathStat = () => { throw makeCodedError(ACCESS_DENIED, DENIED_MESSAGE); };
const selectStat = (suffix, probe) => (path) => String(path).endsWith(suffix) ? probe() : undefined;
const prepareEditedLink = (root) => runSteps(root, [makeLinkStep(LINK_PATH), makeStageStep(LINK_PATH), makeRemoveStep(LINK_PATH), makeLinkStep(LINK_PATH, OTHER_LINK_TARGET)]);
const prepareEditedFreshFile = (root) => runSteps(root, [makeWriteStep(FRESH_PATH, FRESH_TEXT), makeStageStep(FRESH_PATH), makeWriteStep(FRESH_PATH, EDITED_FRESH_TEXT)]);
const listVanishedPath = () => [VANISHED_PATH];
const vanishedEntry = Object.freeze(makeTypedEntry(VANISHED_PATH, {
  kind: NON_REGULAR_KIND, prefix: NEW_IMAGE_ID_PREFIX, sizeBytes: EMPTY_BYTES,
}));
const fifoStat = Object.freeze({ ...makeStat(FIFO_KIND), size: EMPTY_BYTES });
const readFifoStat = () => fifoStat;
const listPipePath = () => [PIPE_PATH];
const listLockedPath = () => [LOCKED_PATH];

const checkRefusalPatterns = (reason, patterns) => {
  for (const pattern of patterns) assert.match(reason, pattern);
};
const probeRows = freezeFixture([
  makeCommittedRow('a THROWING lstat mirrors the payload only for ENOENT — the path is non-regular at zero bytes', ({ root }) =>
    assert.deepEqual(readReturnedEntries(root, { untracked: listVanishedPath, lstat: throwMissingPathStat }), [vanishedEntry])),
  makeCommittedRow('an unstatable untracked path is non-regular at zero bytes (the reachable arm, injected)', ({ root }) =>
    assert.deepEqual(readReturnedEntries(root, { untracked: listVanishedPath, lstat: returnMissingStat }), [vanishedEntry])),
  makeCommittedRow('a never-committable class is excluded ENTIRELY — no component, no marker', ({ root }) =>
    assert.deepEqual(readReturnedEntries(root, { untracked: listPipePath, lstat: readFifoStat }), EMPTY_LIST)),
  makeCommittedRow('an UNREADABLE path refuses the whole enumeration — a failed probe is not an absent one', ({ root }) =>
    checkRefusalPatterns(readRefusal(root, { untracked: listLockedPath, lstat: throwDeniedPathStat }),
      [makeLiteralPattern(LOCKED_PATH), accessDeniedPattern, FAILED_ARTIFACT_PROBE])),
  makeCommittedRow('a TRACKED object whose worktree image is unreadable names the probe, not the size', ({ root }) => {
    prepareEditedLink(root);
    const reason = readRefusal(root, { lstat: selectStat(LINK_PATH, throwDeniedPathStat) });
    checkRefusalPatterns(reason, [accessDeniedPattern, FAILED_ARTIFACT_PROBE]);
    assert.doesNotMatch(reason, SIZE_REFUSAL);
  }),
  makeCommittedRow('an unknown CREATED size REFUSES by name instead of counting zero', ({ root }) => {
    prepareEditedFreshFile(root);
    checkRefusalPatterns(readRefusal(root, { lstat: selectStat(FRESH_PATH, returnMissingStat) }),
      [makeLiteralPattern(FRESH_PATH), SIZE_REFUSAL]);
  }),
  makeCommittedRow('an unknown SPECIAL-TYPE size REFUSES by name — only submodule keeps its deliberate zero', ({ root }) => {
    prepareEditedLink(root);
    checkRefusalPatterns(readRefusal(root, { lstat: selectStat(LINK_PATH, returnMissingStat) }),
      [makeLiteralPattern(LINK_PATH), SYMLINK_SIZE_REFUSAL]);
  }),
]);

const assertDiffRefusal = (root, reason) => {
  assertAnswerRefused(computeReturnedDiff(root), [reason]);
};
const checkUtf8Refusal = (root, section) => checkRefusalPatterns(readRefusal(root), [UTF8_REFUSAL, section]);
const oddNameRows = freezeFixture([
  makeCommittedRow('an untracked path that does not survive a byte round-trip REFUSES the enumeration', ({ root }) => {
    writeOddName(root, { name: FIRST_ODD_NAME, text: FIRST_ODD_TEXT });
    writeOddName(root, { name: SECOND_ODD_NAME, text: SECOND_ODD_TEXT });
    checkUtf8Refusal(root, UNTRACKED_SECTION);
  }),
  makeSeededRow('a TRACKED path that does not survive a byte round-trip REFUSES the enumeration', {
    seed: [(root) => writeOddName(root, { name: FIRST_ODD_NAME, text: FIRST_ODD_TEXT })],
    exercise: ({ root }) => {
      writeOddName(root, { name: FIRST_ODD_NAME, text: EDITED_ODD_TEXT });
      checkUtf8Refusal(root, CHANGE_SET_SECTION);
    },
  }),
  makeCommittedRow('computeReturnedDiff inherits the enumeration REFUSAL, not just the shared preconditions', ({ root }) => {
    writeOddName(root, { name: SECOND_ODD_NAME, text: FIRST_ODD_TEXT });
    assertDiffRefusal(root, UTF8_REFUSAL);
  }),
]);

const attributeRows = freezeFixture([
  makeSeededRow('no rename is found by the source-attribute pass — that pass went with the matcher', {
    seed: attributeSeedSteps,
    exercise: ({ root }) => {
      makeMoveStep(SOURCE_PATH, DESTINATION_BINARY_PATH)(root);
      const entries = readReturnedEntries(root);
      assertRenameAbsent(entries);
      assertEntryShape(entries, { path: SOURCE_PATH, kind: DELETED_COMPONENT_KIND });
      assertEntryShape(entries, { path: DESTINATION_BINARY_PATH, kind: NEW_COMPONENT_KIND });
    },
  }),
  makeSeededRow('no candidate contests a path the first pass already took — there are no passes', {
    seed: [...attributeSeedSteps, makeWriteStep(RAW_BINARY_PATH, CARRIAGE_RETURN_TEXT)],
    exercise: ({ root }) => {
      runSteps(root, [makeRemoveStep(RAW_BINARY_PATH), makeMoveStep(SOURCE_PATH, DESTINATION_BINARY_PATH)]);
      const entries = readReturnedEntries(root);
      assertEntryShape(entries, { path: RAW_BINARY_PATH, kind: DELETED_COMPONENT_KIND });
      assertEntryShape(entries, { path: SOURCE_PATH, kind: DELETED_COMPONENT_KIND });
      assertEntryShape(entries, { path: DESTINATION_BINARY_PATH, kind: NEW_COMPONENT_KIND });
      readNumerator(entries);
    },
  }),
  makeSeededRow('an undecodable path outranks a findable rename — fail closed, never partial', {
    seed: attributeSeedSteps,
    exercise: ({ root }) => {
      makeMoveStep(SOURCE_PATH, DESTINATION_BINARY_PATH)(root);
      writeOddName(root, { name: ODD_BINARY_NAME, text: ODD_BINARY_TEXT });
      checkUtf8Refusal(root, UNTRACKED_SECTION);
    },
  }),
]);

const makeTypedEntryCheck = (path, options) => ({ root }) => assertEntryShape(readReturnedEntries(root), { path, ...options });
const makeStepCheck = (steps, exercise) => (workspace) => {
  runSteps(workspace.root, steps);
  exercise(workspace);
};
const typeRows = freezeFixture([
  makeCommittedRow('a created symlink contributes size only', ({ root }) => {
    makeLinkStep(LINK_PATH)(root);
    const entry = findEntry(readReturnedEntries(root), LINK_PATH);
    assert.equal(entry.kind, SYMLINK_KIND);
    assert.equal(entry.objectId, NEW_IMAGE_ID_PREFIX + LINK_PATH);
    assert.ok(Object.hasOwn(entry, SIZE_FIELD));
  }),
  makeSeededRow('a deleted symlink contributes size only', {
    seed: [makeLinkStep(LINK_PATH)],
    exercise: makeStepCheck([makeRemoveStep(LINK_PATH)], makeTypedEntryCheck(LINK_PATH, { kind: SYMLINK_KIND, objectId: PRE_IMAGE_ID_PREFIX + LINK_PATH })),
  }),
  makeSeededRow('a modified symlink contributes size only', {
    seed: [makeLinkStep(LINK_PATH)],
    exercise: makeStepCheck([makeRemoveStep(LINK_PATH), makeLinkStep(LINK_PATH, OTHER_LINK_TARGET)],
      makeTypedEntryCheck(LINK_PATH, { kind: SYMLINK_KIND, objectId: PRE_IMAGE_ID_PREFIX + LINK_PATH })),
  }),
  makeCommittedRow('a created binary file contributes size only', makeEntryStepsCheck([makeBinaryWriteStep(BLOB_PATH, ORIGINAL_BINARY)], [
    makeTypedEntry(BLOB_PATH, { kind: BINARY_KIND, prefix: NEW_IMAGE_ID_PREFIX, sizeBytes: ORIGINAL_BINARY.length }),
  ])),
  makeSeededRow('a deleted binary file contributes size only', {
    seed: [makeBinaryWriteStep(BLOB_PATH, ORIGINAL_BINARY)],
    exercise: makeEntryStepsCheck([makeRemoveStep(BLOB_PATH)], [
      makeTypedEntry(BLOB_PATH, { kind: BINARY_KIND, prefix: PRE_IMAGE_ID_PREFIX, sizeBytes: ORIGINAL_BINARY.length }),
    ]),
  }),
  makeSeededRow('a modified binary file contributes size only', {
    seed: [makeBinaryWriteStep(BLOB_PATH, ORIGINAL_BINARY)],
    exercise: makeEntryStepsCheck([makeBinaryWriteStep(BLOB_PATH, EDITED_BINARY)], [
      makeTypedEntry(BLOB_PATH, { kind: BINARY_KIND, prefix: PRE_IMAGE_ID_PREFIX, sizeBytes: ORIGINAL_BINARY.length }),
    ]),
  }),
  makeSeededRow('a binary path carrying a literal TAB keeps its binary marker', {
    seed: [makeBinaryWriteStep(TABBED_PATH, ORIGINAL_BINARY)],
    exercise: makeEntryStepsCheck([makeBinaryWriteStep(TABBED_PATH, EDITED_BINARY)], [
      makeTypedEntry(TABBED_PATH, { kind: BINARY_KIND, prefix: PRE_IMAGE_ID_PREFIX, sizeBytes: ORIGINAL_BINARY.length }),
    ]),
  }),
]);

const assertSubmoduleEntry = ({ root }, { prefix, sizeBytes }) =>
  assertEntryShape(readReturnedEntries(root), makeTypedEntry(SUBMODULE_PATH, { ...SUBMODULE_COMPONENT, prefix, sizeBytes }));
const replaceWithSubmodule = (workspace, inner) => {
  runSteps(workspace.root, [makeUnstageStep(SUBMODULE_PATH), makeRemoveStep(SUBMODULE_PATH)]);
  addSubmodule(workspace.root, inner);
};
const makeSubmoduleRows = (copyCommitted) => freezeFixture([
  makeCommittedRow('a submodule contributes ZERO bytes in its created, deleted and modified variants', (workspace, caseContext) => {
    const inner = copyCommitted(caseContext);
    addSubmodule(workspace.root, inner);
    assertSubmoduleEntry(workspace, { prefix: NEW_IMAGE_ID_PREFIX, sizeBytes: EMPTY_BYTES });
    commitFixture(workspace, SUBMODULE_MESSAGE);
    makeWriteStep(MORE_PATH, MORE_TEXT)(inner.root);
    commitAllAt(inner, { message: SUBMODULE_UPDATE_MESSAGE });
    updateSubmodule(workspace.root);
    const preImage = { prefix: PRE_IMAGE_ID_PREFIX, sizeBytes: EMPTY_BYTES };
    assertSubmoduleEntry(workspace, preImage);
    makeUnstageStep(SUBMODULE_PATH)(workspace.root);
    assertSubmoduleEntry(workspace, preImage);
  }),
  makeSeededRow('a TYPE CHANGE into a gitlink still counts the image it replaced', {
    seed: [makeWriteStep(SUBMODULE_PATH, REGULAR_PRE_IMAGE)],
    exercise: (workspace, caseContext) => {
      const inner = copyCommitted(caseContext);
      replaceWithSubmodule(workspace, inner);
      assertSubmoduleEntry(workspace, { prefix: PRE_IMAGE_ID_PREFIX, sizeBytes: Buffer.byteLength(REGULAR_PRE_IMAGE) });
    },
  }),
  makeSeededRow('a symlink replaced by a gitlink counts the link text it replaced', {
    seed: [makeLinkStep(SUBMODULE_PATH)],
    exercise: (workspace, caseContext) => {
      const inner = copyCommitted(caseContext);
      replaceWithSubmodule(workspace, inner);
      assertSubmoduleEntry(workspace, { prefix: PRE_IMAGE_ID_PREFIX, sizeBytes: Buffer.byteLength(BASE_PATH) });
    },
  }),
  makeCommittedRow('a gitlink replaced by a regular file keeps the deliberate ZERO — the counted image IS the gitlink', (workspace, caseContext) => {
    const { root } = workspace;
    const inner = copyCommitted(caseContext);
    addSubmodule(root, inner);
    commitFixture(workspace, SUBMODULE_MESSAGE);
    makeUnstageStep(SUBMODULE_PATH)(root);
    removeDirectory(join(root, SUBMODULE_PATH));
    makeWriteStep(SUBMODULE_PATH, REGULAR_REPLACEMENT)(root);
    assertSubmoduleEntry(workspace, { prefix: PRE_IMAGE_ID_PREFIX, sizeBytes: EMPTY_BYTES });
  }),
]);

const domainRows = freezeFixture([
  makeSeededRow('an untracked-not-ignored file is enumerated, and an ignored one is not', {
    seed: [makeWriteStep(GIT_IGNORE_FILE, IGNORED_PATH_RULE)],
    exercise: makeEntryStepsCheck([makeWriteStep(UNTRACKED_PATH, UNTRACKED_TEXT), makeWriteStep(IGNORED_PATH, IGNORED_TEXT)],
      [makeNewEntry(UNTRACKED_PATH, UNTRACKED_TEXT)]),
  }),
  makeSeededRow('the diff bytes ARE the canonical fingerprint payload', {
    seed: [makeWriteStep(TARGET_PATH, TARGET_TEXT)],
    exercise: ({ root }) => {
      runSteps(root, [makeWriteStep(TARGET_PATH, CHANGED_TEXT), makeWriteStep(EXTRA_PATH, EXTRA_TEXT)]);
      const returnedDiff = computeReturnedDiff(root);
      assert.equal(returnedDiff.ok, true, returnedDiff.reason);
      assert.deepEqual(returnedDiff.diff, computeFingerprintPayload(root));
    },
  }),
  makeSeededRow('NO component carries a ranges key, and none is enumerated or gate-output', {
    seed: [makeWriteStep(TARGET_PATH, TARGET_TEXT)],
    exercise: ({ root }) => {
      runSteps(root, [makeWriteStep(TARGET_PATH, CHANGED_TEXT), makeWriteStep(CREATED_PATH, SMALL_TEXT), makeBinaryWriteStep(BLOB_PATH, SMALL_BINARY), makeLinkStep(LINK_PATH)]);
      for (const entry of readReturnedEntries(root)) {
        assert.equal(Object.hasOwn(entry, RANGES_FIELD), false, entry.path);
        assert.notEqual(entry.kind, ENUMERATED_KIND);
        assert.notEqual(entry.kind, GATE_OUTPUT_KIND);
      }
    },
  }),
  makeSeededRow('the produced entries feed computeNumerator without refusal and their sum IS the numerator', {
    seed: [makeWriteStep(TARGET_PATH, TARGET_TEXT), makeWriteStep(GONE_PATH, GONE_TEXT)],
    exercise: ({ root }) => {
      runSteps(root, [makeWriteStep(TARGET_PATH, CHANGED_TEXT), makeRemoveStep(GONE_PATH), makeWriteStep(CREATED_PATH, HELLO_TEXT)]);
      const { numeratorBytes, components } = readNumerator(readReturnedEntries(root));
      assert.equal(numeratorBytes, components.reduce((sum, component) => sum + component.bytes, EMPTY_BYTES));
      assert.equal(numeratorBytes, Buffer.byteLength(TARGET_TEXT + GONE_TEXT + HELLO_TEXT));
    },
  }),
]);

const checkCanonicalReadFailure = ({ root }) => {
  const file = join(root, UNREADABLE_PATH);
  writeFileSync(file, SECRET_TEXT);
  chmodSync(file, NO_PERMISSIONS);
  assertDiffRefusal(root, CANONICAL_PAYLOAD_REFUSAL);
};

describe('exec-producer — returned objects in repository copies', () => {
  it('uses a committed template and an init-only template', async (context) => {
    const { makeDispatchTemplate, copyDispatchWorkspace } = await loadDispatchWorkspace();
    const committed = makeDispatchTemplate(context, COMMITTED_BASE_SHAPE);
    const unborn = makeDispatchTemplate(context, UNBORN_SHAPE);
    const copyCommitted = (caseContext) => copyDispatchWorkspace(caseContext, committed);
    const makeSeeded = (caseContext, row) => {
      const workspace = copyDispatchWorkspace(caseContext, unborn);
      runSteps(workspace.root, [makeWriteStep(BASE_PATH, INITIAL_BASE), ...row.seed]);
      commitAllAt(workspace, { message: INITIAL_MESSAGE });
      return workspace;
    };
    const workspaceBuilders = Object.freeze({ [COMMITTED_KIND]: copyCommitted, [UNBORN_SHAPE.kind]: makeSeeded });
    const checkRow = (row) => context.test(row.name, (caseContext) => row.exercise(workspaceBuilders[row.kind](caseContext, row), caseContext));
    const rows = [
      ...layerRows, ...renameRows, ...oddNameRows, ...probeRows, ...attributeRows, ...typeRows, ...domainRows,
      ...makeSubmoduleRows(copyCommitted),
    ];
    for (const row of rows) {
      await checkRow(row);
    }
    await context.test('computeReturnedDiff REFUSES by name when the canonical payload cannot be read', (caseContext) => {
      if (skipWhereRootReads(caseContext, DENIED_PAYLOAD_READ)) return;
      checkCanonicalReadFailure(copyCommitted(caseContext));
    });
    await context.test('BOTH entry points refuse on an unborn branch — no pre-image to attribute bytes against', (caseContext) => {
      const { root } = copyDispatchWorkspace(caseContext, unborn);
      makeWriteStep(FIRST_PATH, SMALL_TEXT)(root);
      assertBothProducerRefusals(root, { reason: UNBORN_REFUSAL });
    });
  });
});

const initializeSha256 = (root, run) => initializeRepositoryWithIdentity((argumentsList) => {
  const [command, ...options] = argumentsList;
  const initializing = !argumentsList.includes(GIT_CONFIGURATION_COMMAND);
  const gitArguments = initializing ? [command, SHA256_FORMAT_FLAG, ...options] : argumentsList;
  const outcome = run({ root, argumentsList: gitArguments, encoding: TEXT_ENCODING });
  const description = `${GIT_COMMAND} ${gitArguments.join(SPACE)} in ${root}`;
  const label = gitArguments.includes(MAINTENANCE_AUTO_SETTING) ? `${MAINTENANCE_CONFIG_LABEL} (${description})` : description;
  const failure = `${label} exited with status ${outcome.status}: ${outcome.stderr}`;
  assert.equal(outcome.error, undefined, `${failure} (${outcome.error?.message})`);
  if (initializing) assert.equal(outcome.signal, null, `${failure} (signal ${outcome.signal})`);
  assert.equal(outcome.status, SUCCESS_EXIT, failure);
}, root);

const failMaintenanceConfiguration = ({ argumentsList }) => {
  if (argumentsList.includes(SHA256_FORMAT_FLAG)) return { status: SUCCESS_EXIT, signal: null };
  assert.ok(argumentsList.includes(MAINTENANCE_AUTO_SETTING), argumentsList.join(SPACE));
  return { status: FAILED_GIT_STATUS, stderr: MAINTENANCE_FAILURE };
};
const maintenanceFailurePattern = makeLiteralPattern(MAINTENANCE_FAILURE, {
  prefixSource: makeLiteralPattern(MAINTENANCE_CONFIG_LABEL).source + ANY_TEXT_PATTERN_SOURCE,
});

const STAGED_MARKER_SECTION = 'the staged binary markers';
const UNSTAGED_MARKER_SECTION = 'the unstaged binary markers';
const SHORT_NUMSTAT = '-\tonly-one-tab' + NULL_BYTE;
const RENAME_BINARY_ORIGIN = 'from.bin';
const RENAME_BINARY_DESTINATION = 'to.bin';
const SHORT_RENAME_NUMSTAT = '-\t-\t' + NULL_BYTE + RENAME_BINARY_ORIGIN + NULL_BYTE;
const RENAME_NUMSTAT = SHORT_RENAME_NUMSTAT + RENAME_BINARY_DESTINATION + NULL_BYTE;
const RENAME_BINARY_PATHS = Object.freeze([RENAME_BINARY_ORIGIN, RENAME_BINARY_DESTINATION]);
const SEPARATOR_REFUSAL = /fewer than the two separators/u;
const SEGMENT_REFUSAL = /missing the path segments/u;
const numstatRefusalRows = freezeFixture([
  {
    name: 'a numstat record short of its two separators REFUSES rather than being skipped',
    bytes: SHORT_NUMSTAT, section: STAGED_MARKER_SECTION, reasons: [SEPARATOR_REFUSAL, makeLiteralPattern(STAGED_MARKER_SECTION)],
  },
  {
    name: 'a numstat RENAME record missing its path segments REFUSES rather than being skipped',
    bytes: SHORT_RENAME_NUMSTAT, section: UNSTAGED_MARKER_SECTION, reasons: [SEGMENT_REFUSAL],
  },
]);

describe('exec-producer — direct cases', () => {
  it('nothing is matched in a SHA-256 repository either, and both objects still size correctly', (context) => {
    const root = makeTemporaryDirectory(context);
    initializeSha256(root, runFixtureGit);
    makeWriteStep(OLD_PATH, RENAME_TEXT)(root);
    commitAllAt({ root }, { message: INITIAL_MESSAGE });
    checkEntries(root, {
      steps: [makeMoveStep(OLD_PATH, NEW_PATH)], expected: [makeDeletedEntry(OLD_PATH, RENAME_TEXT), makeNewEntry(NEW_PATH, RENAME_TEXT)],
    });
  });

  it('fails SHA-256 fixture setup when maintenance configuration fails after successful init', () => {
    assert.throws(() => initializeSha256(INJECTED_REPOSITORY_ROOT, failMaintenanceConfiguration), maintenanceFailurePattern);
  });

  for (const row of numstatRefusalRows) it(row.name, () => {
    const markers = parseNumstatMarkers(Buffer.from(row.bytes, TEXT_ENCODING), row.section);
    assertAnswerRefused(markers, row.reasons);
  });

  it('a well-formed numstat rename record names BOTH sides as binary', () => {
    const markers = parseNumstatMarkers(Buffer.from(RENAME_NUMSTAT, TEXT_ENCODING), STAGED_MARKER_SECTION);
    assert.equal(markers.ok, true, markers.reason);
    assert.deepEqual([...markers.names].sort(), RENAME_BINARY_PATHS);
  });

  it('round-trips through parseIntegrationBundle to the same two parts', () => {
    const diff = Buffer.from(DIFF_TEXT);
    const report = Buffer.from(REPORT_TEXT);
    const assembled = assembleIntegrationBundle(diff, report);
    const parsed = parseIntegrationBundle(assembled.bundle);
    assert.equal(parsed.ok, true, parsed.reason);
    assert.deepEqual(parsed.diff, diff);
    assert.deepEqual(parsed.report, report);
    assert.equal(assembled.bundleLength, expectedBundleLength(diff.length, report.length));
    assert.equal(assembled.bundleDigest, hashBytes(assembled.bundle));
  });

  it('refuses outside a git work tree', (context) => {
    assertBothProducerRefusals(makeTemporaryDirectory(context), { reason: NO_WORK_TREE });
  });
});
