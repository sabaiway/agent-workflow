import { it } from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { mkdirSync, lstatSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import process from 'node:process';
import { writeFixtureText } from '../references/scripts/test-support/index.mjs';
import { EMPTY_TEXT, LINE_FEED, TEXT_TYPE } from '../../scripts/testing/process-text/index.mjs';
import {
  GIT_ADD_COMMAND, GIT_ABSOLUTE_DIRECTORY_OPTION, GIT_COMMIT_COMMAND, GIT_DIRECTORY,
  GIT_HEAD, GIT_IGNORE_FILE, GIT_LIST_FILES_COMMAND, GIT_REVISION_COMMAND, GIT_STATUS_ARGUMENTS,
  makeTemporaryDirectory, runGit,
} from '../../scripts/testing/repository-builders/index.mjs';
import { computeFingerprintPayload, computeTreeFingerprint, isTreeClean } from './core-evidence.mjs';
import {
  computeBaseFingerprint, computeBasePayload, isCleanAgainstBase, resolveTreeObject, runBaseDiff, snapshotScope,
} from './dispatch-baseline.mjs';
import { HEAD_BASELINE } from './dispatch-record.mjs';
import {
  BASE_PATH, CHANGED_TEXT, COMMITTED_BASE_SHAPE, COMMIT_REFUSAL, DEPENDENCY_PATH, EMPTY_LIST, FIXTURE_INSTANT,
  LINK_PATH, LOCAL_SETTINGS, MCP_SETTINGS, PATH_SEPARATOR, PROJECT_SETTINGS, UNBORN_SHAPE, INCLUDED_PATHS,
  assertStateUnchanged, freezeFixture, hashBytes, loadDispatchWorkspace, makeLiteralPattern, verifyOnWorkspaceCopy,
  basePathPattern, assertAnswerRefused,
} from './dispatch.test/harness.test.mjs';
import {
  BASE_DIFF_FLAGS, DELETED_FILE_MODE, FORCE_ADD, GIT_DIFF_COMMAND, IGNORED_PATH, IGNORED_PATH_RULE, INDEX_FILENAME,
  INDEX_UPDATE_COMMAND, INJECTED_GIT_FAILURE, LIST_TREE, LOCAL_EXCLUDE, NO_EXTERNAL_DIFF, NULL_BYTE, NUMSTAT_FLAG,
  PATH_OPERANDS, RAW_FLAG, READ_TREE, STAGE_PATH, UPDATE_REF, WRITE_TREE, LAST_ARGUMENT, assertSnapshotIndexesRemoved,
  commitAllAt, commitAt, denyFixtureStat, ignoreGitCall, makeGitIo, makeGitObjectPath, readCommittedTree,
  readFixtureGitBytes, readGitText, readHeadCommit, snapshotTree, watchCheckpointGit, watchFingerprintGit,
  writeCheckpointExclude, unknownObject, stageBaseTextOnly,
} from './dispatch.test/repository-tree.test.mjs';
import { fixturePlan, makePlanPath } from './dispatch.test/dispatch-files.test.mjs';
import { EMPTY_BYTES } from './dispatch.test/ledger-records.test.mjs';
import { makeCheckpointBaseline } from './dispatch.test/verb-drivers.test.mjs';
import { RECURSIVE, FIFO_KIND, makeStat } from './ensure.test/harness.test.mjs';

const GONE_PATH = 'gone.txt', GONE_TEXT = 'gone\n', FRESH_PATH = 'fresh.txt', FRESH_TEXT = 'fresh\n';
const NEW_PATH = 'new.txt', NEW_TEXT = 'new\n', LIVE_PATH = 'live.txt', LIVE_TEXT = 'live\n';
const COPILOT_LIVE = '.github/copilot-live.md', COPILOT_GONE = '.github/copilot-gone.md';
const ORIGINAL_FILE = 'x', KEPT_CHILD = 'x/keep.txt', EXCLUDED_CHILD = ORIGINAL_FILE + PATH_SEPARATOR + 'node_modules/a.js';
const MCP_CHILD = MCP_SETTINGS + PATH_SEPARATOR + 'k', IGNORED_CONTENT = 'ignored\n', EXCLUDED_EDIT = 'excluded edit\n';
const PIPE_PATH = 'pipe', LITERAL_PATH = ':(glob)*', LITERAL_BYTES = 'literal bytes\n';
const LINK_TARGET = 'missing-target';
const GIT_TAG = 'tag';
const NUL_FLAG = '-z', CACHED_FLAG = '--cached';
const REMOVE_FLAG = '--remove', RENAME_FLAG = '-M', FULL_OBJECT_FLAG = '--no-abbrev';
const MISSING_TEMP_PATH = 'absent/tmp', FIRST_ARGUMENT = 0, ONE_DIFF = 1;
const ANNOTATE_TAG = '-a', TAG_NAME = 'v1', TAG_MESSAGE_FLAG = '-m', TAG_MESSAGE = 'baseline tag';
const GIT_ENVIRONMENT_PREFIX = /^[Gg][Ii][Tt]_/u;
const SPAWN_FAILURE = 'spawn failed';
const BASE_TO_LIVE_BYTES = 'base-to-live bytes', BASE_SEED_MESSAGE = 'base seed', MEMBERSHIP_MESSAGE = 'tree membership';
const EXCLUDED_ENTRY_MESSAGE = 'excluded base entry', EXCLUDED_ENTRY_TEXT = 'excluded base bytes\n';
const REPLACEMENT_TEXT = 'replacement bytes\n', ORIGINAL_FILE_TEXT = 'original file\n';
const KEPT_CHILD_TEXT = 'kept child\n', EXCLUDED_CHILD_TEXT = 'excluded child\n', EXCLUDED_CHILD_EDIT = 'changed excluded child\n';
const PLAN_TEXT = 'plan\n', MCP_TEXT = '{}\n', PATH_CONTENT = 'content\n';
const EDITED_BYTES = 'edited bytes', EDITED_TEXT = EDITED_BYTES + LINE_FEED, STAGED_ONLY = 'staged only\n';
const SNAPSHOT_TEXT = 'snapshot bytes\n', AFTER_SNAPSHOT = 'after snapshot\n', RAW_DIFF_TEXT = 'new content\n';
const NEW_FILE_MODE = /new file mode/u;
const excludedChildPattern = makeLiteralPattern(EXCLUDED_CHILD);
const excludedTextPattern = makeLiteralPattern(EXCLUDED_CHILD_TEXT.trimEnd());
const RAW_STATUS_PREFIX = ' M' + NULL_BYTE;
const NUMSTAT_COUNTS = '1\t1\t';
const snapshotReplacement = makeLiteralPattern(`-${SNAPSHOT_TEXT}+${AFTER_SNAPSHOT.trimEnd()}`);
const editedLine = makeLiteralPattern(`+${EDITED_BYTES}`);
const literalText = makeLiteralPattern(LITERAL_BYTES.trimEnd());
const missingLinkTarget = makeLiteralPattern(LINK_TARGET);
const rawPath = makeLiteralPattern(RAW_STATUS_PREFIX + BASE_PATH + NULL_BYTE);
const excludedPaths = Object.freeze([
  fixturePlan, makePlanPath('nested/x'), MCP_SETTINGS, PROJECT_SETTINGS, LOCAL_SETTINGS,
  '.claude/skills/x.md', '.github/copilot-instructions.md', '.cursorrules', DEPENDENCY_PATH, 'src/' + DEPENDENCY_PATH,
]);
const excludedSeed = freezeFixture([{ relativePath: fixturePlan, text: PLAN_TEXT }, { relativePath: MCP_SETTINGS, text: MCP_TEXT }]);
const GONE_SEED = Object.freeze([Object.freeze({ relativePath: GONE_PATH, text: GONE_TEXT })]);
const IGNORE_SEED = Object.freeze([Object.freeze({ relativePath: GIT_IGNORE_FILE, text: IGNORED_PATH_RULE })]);
const FILE_SEED = Object.freeze([Object.freeze({ relativePath: ORIGINAL_FILE, text: ORIGINAL_FILE_TEXT })]);
const BASE_PATHS = Object.freeze([BASE_PATH]);
const RAW_FLAGS = Object.freeze([RAW_FLAG, NUL_FLAG, RENAME_FLAG, FULL_OBJECT_FLAG, NO_EXTERNAL_DIFF]);
const NUMSTAT_FLAGS = Object.freeze([NUMSTAT_FLAG, NUL_FLAG, RENAME_FLAG, NO_EXTERNAL_DIFF]);
const PRIVATE_INDEX_COMMANDS = Object.freeze([GIT_ADD_COMMAND, INDEX_UPDATE_COMMAND, READ_TREE]);
const forbiddenCommands = Object.freeze([GIT_STATUS_ARGUMENTS[FIRST_ARGUMENT], WRITE_TREE, GIT_COMMIT_COMMAND, UPDATE_REF]);
const FAILURE_COMMANDS = Object.freeze([GIT_LIST_FILES_COMMAND, LIST_TREE, GIT_ADD_COMMAND, INDEX_UPDATE_COMMAND, GIT_DIFF_COMMAND]);
const REAL_INDEX_FAILURES = Object.freeze([GIT_DIFF_COMMAND, GIT_ADD_COMMAND, READ_TREE]);
const stagingCommands = freezeFixture([[...STAGE_PATH, FRESH_PATH], ['rm', CACHED_FLAG, PATH_OPERANDS, FRESH_PATH]]);
const makeDiffHeaderPrefix = (path) => makeLiteralPattern(`diff --git a/${path} b/${path}`).source;
const replacedFileDeletion = makeLiteralPattern(LINE_FEED, { prefixSource: makeDiffHeaderPrefix(ORIGINAL_FILE), suffixSource: DELETED_FILE_MODE.source });
const keptChildAddition = makeLiteralPattern(LINE_FEED, { prefixSource: makeDiffHeaderPrefix(KEPT_CHILD), suffixSource: NEW_FILE_MODE.source });
const createAnnotatedTag = (workspace) => {
  readFixtureGitBytes({
    root: workspace.root, argumentsList: [GIT_TAG, ANNOTATE_TAG, TAG_NAME, TAG_MESSAGE_FLAG, TAG_MESSAGE],
    environment: { GIT_COMMITTER_DATE: FIXTURE_INSTANT },
  });
  return readGitText(workspace, [GIT_REVISION_COMMAND, TAG_NAME]);
};
const conflictCases = freezeFixture([
  { name: 'refuses a file above an excluded base path before forced add', basePath: EXCLUDED_CHILD, livePath: ORIGINAL_FILE },
  { name: 'refuses a child below an excluded base path before forced add', basePath: MCP_SETTINGS, livePath: MCP_CHILD },
]);
const objectCases = freezeFixture([
  { name: 'commit', readObject: readHeadCommit, reason: COMMIT_REFUSAL },
  { name: 'blob', readObject: (workspace) => readGitText(workspace, [GIT_REVISION_COMMAND, makeGitObjectPath(GIT_HEAD, BASE_PATH)]), reason: /names a blob, not a tree/u },
  { name: 'tag', readObject: createAnnotatedTag, reason: /names a tag, not a tree/u },
  { name: 'unresolvable', readObject: () => unknownObject, reason: /is an unresolvable tree object/u },
]);

const removePath = (root, relativePath) => rmSync(join(root, relativePath));
const excludedChanges = Object.freeze([(root, relativePath) => writeFixtureText(root, { relativePath, text: EXCLUDED_EDIT }), removePath]);
const readBaseline = (workspace) => makeCheckpointBaseline(readCommittedTree(workspace));
const readRealIndex = ({ gitDirectory }) => readFileSync(join(gitDirectory, INDEX_FILENAME));
const readScope = ({ root, io }, options) => {
  const scope = snapshotScope(root, options, io);
  assert.equal(scope.ok, true, scope.reason);
  return scope.paths;
};
const beginSeed = ({ root }, files = EMPTY_LIST) => {
  for (const file of [...COMMITTED_BASE_SHAPE.files, ...files]) writeFixtureText(root, file);
};
const commitSeed = (workspace, files) => {
  beginSeed(workspace, files);
  commitAllAt(workspace, { message: BASE_SEED_MESSAGE });
};
const refuseGit = (command) => (argumentsList) => {
  if (argumentsList[FIRST_ARGUMENT] === command) throw new Error(INJECTED_GIT_FAILURE);
};
const watchGit = (io, observe = ignoreGitCall) => ({ ...io, ...watchCheckpointGit({ observe }) });
const selectCalls = (calls, command) => calls.filter(({ argumentsList }) => argumentsList[FIRST_ARGUMENT] === command);
const readCalls = (calls, command) => selectCalls(calls, command).map(({ argumentsList }) => argumentsList);
const assertPrivateIndex = (calls) => {
  assertSnapshotIndexesRemoved(calls);
  assert.ok(calls.every(({ argumentsList: [command], index }) => !PRIVATE_INDEX_COMMANDS.includes(command) || index));
  assert.ok(calls.every(({ argumentsList: [command] }) => !forbiddenCommands.includes(command)));
};
const makeForceAddArguments = (paths) => [GIT_ADD_COMMAND, FORCE_ADD, PATH_OPERANDS, ...paths];
const makeIndexRemovalArguments = (paths) => [INDEX_UPDATE_COMMAND, REMOVE_FLAG, PATH_OPERANDS, ...paths];
const encodePaths = (paths) => [...paths, EMPTY_TEXT].join(NULL_BYTE);

const makeInjectedRepository = (context, { live, tree = EMPTY_LIST, head = EMPTY_LIST, observe = ignoreGitCall }) => {
  const root = makeTemporaryDirectory(context);
  const gitDirectory = join(root, GIT_DIRECTORY);
  mkdirSync(gitDirectory);
  for (const relativePath of live) writeFixtureText(root, { relativePath, text: LIVE_TEXT });
  const { calls, runGit: runInjectedGit } = watchFingerprintGit(root, {
    headObjectId: unknownObject, readDiff: () => BASE_TO_LIVE_BYTES, observe,
    [LIST_TREE]: (argumentsList) => encodePaths(argumentsList.at(LAST_ARGUMENT) === GIT_HEAD ? head : tree),
    [GIT_LIST_FILES_COMMAND]: (argumentsList) => encodePaths(live.filter((path) =>
      !argumentsList.includes(PATH_OPERANDS) || path.startsWith(argumentsList.at(LAST_ARGUMENT)))),
  });
  return { root, io: { ...makeGitIo({ root }), runGit: runInjectedGit }, calls, base: makeCheckpointBaseline(unknownObject) };
};
const assertUndecidable = ({ root, base }, io) => {
  assert.equal(computeBasePayload(root, base, io), null);
  assert.equal(isCleanAgainstBase(root, base, io), null);
};
const readFifoStat = (path) => basename(path) === PIPE_PATH ? makeStat(FIFO_KIND) : lstatSync(path);

it('excludes file and tree glob matches under a private index', (context) => {
  const fixture = makeInjectedRepository(context, { live: [BASE_PATH, COPILOT_LIVE], head: [GONE_PATH, COPILOT_GONE] });
  const { root, calls, io } = fixture;
  const dirtyEnvironment = { ...io.env, GIT_DIR: join(root, GIT_DIRECTORY), gIt_unrecognized: root };
  assert.deepEqual(readScope({ root, io: { ...io, env: dirtyEnvironment } }), [BASE_PATH, GONE_PATH]);
  assert.ok(selectCalls(calls, GIT_LIST_FILES_COMMAND).every(({ index }) => index));
  const discoveries = selectCalls(calls, GIT_REVISION_COMMAND)
    .filter(({ argumentsList }) => argumentsList.includes(GIT_ABSOLUTE_DIRECTORY_OPTION));
  const listGitEnvironmentKeys = (environment) => Object.keys(environment).filter((key) => GIT_ENVIRONMENT_PREFIX.test(key)).sort();
  assert.deepEqual(discoveries.map(({ environment }) => listGitEnvironmentKeys(environment)),
    [listGitEnvironmentKeys(dirtyEnvironment), EMPTY_LIST]);
  assertSnapshotIndexesRemoved(calls);
});

const injectedMeasurementCases = freezeFixture([
  { name: 'removes a base file replaced by a directory and adds only scoped children',
    live: [KEPT_CHILD, EXCLUDED_CHILD], tree: [ORIGINAL_FILE], additions: [KEPT_CHILD], removals: [makeIndexRemovalArguments([ORIGINAL_FILE])] },
  { name: 'leaves a directory named only by HEAD out of the base index',
    live: [KEPT_CHILD], head: [ORIGINAL_FILE], additions: [KEPT_CHILD], removals: [] },
  { name: 'stages and removes scope paths only, keeping the guarded diff flags',
    live: [LIVE_PATH, MCP_SETTINGS], tree: [GONE_PATH, MCP_SETTINGS, fixturePlan],
    additions: [LIVE_PATH], removals: [makeIndexRemovalArguments([GONE_PATH])] },
]);
it('measures with an injected git runner and a private index', async (context) => {
  for (const { name, additions, removals, ...paths } of injectedMeasurementCases) {
    await context.test(name, (caseContext) => {
      const { root, base, io, calls } = makeInjectedRepository(caseContext, paths);
      assert.equal(computeBasePayload(root, base, io)?.toString(), BASE_TO_LIVE_BYTES);
      assert.deepEqual(readCalls(calls, GIT_ADD_COMMAND), [makeForceAddArguments(additions)]);
      assert.deepEqual(readCalls(calls, INDEX_UPDATE_COMMAND), removals);
      assert.deepEqual(readCalls(calls, GIT_DIFF_COMMAND), [[GIT_DIFF_COMMAND, CACHED_FLAG, base.treeOid, ...BASE_DIFF_FLAGS]]);
      assertSnapshotIndexesRemoved(calls);
    });
  }
  for (const command of FAILURE_COMMANDS) {
    await context.test(`refuses a thrown ${command} runner and removes its temporary indexes`, (caseContext) => {
      const fixture = makeInjectedRepository(caseContext, { live: [LIVE_PATH], tree: [GONE_PATH], observe: refuseGit(command) });
      assertUndecidable(fixture, fixture.io);
      assertSnapshotIndexesRemoved(fixture.calls);
    });
  }
  await context.test('a FIFO replacing a base file is undecidable', (caseContext) => {
    const fixture = makeInjectedRepository(caseContext, { live: [PIPE_PATH], tree: [PIPE_PATH] });
    assertUndecidable(fixture, { ...fixture.io, lstat: readFifoStat });
  });
});

const verifyConflict = (workspace, { basePath, livePath }) => {
  const { root, io } = workspace;
  writeFixtureText(root, { relativePath: basePath, text: EXCLUDED_ENTRY_TEXT });
  runGit(root, makeForceAddArguments([basePath]));
  commitAt(workspace, { timestamp: FIXTURE_INSTANT, message: EXCLUDED_ENTRY_MESSAGE });
  const [prefix] = basePath.split(PATH_SEPARATOR);
  rmSync(join(root, prefix), RECURSIVE);
  writeFixtureText(root, { relativePath: livePath, text: REPLACEMENT_TEXT });
  const base = readBaseline(workspace);
  const watched = watchGit(io);
  assertUndecidable({ root, base }, watched);
  assert.equal(computeBaseFingerprint(root, base, watched), null);
  assert.deepEqual(readCalls(watched.calls, GIT_ADD_COMMAND), EMPTY_LIST);
};
const verifyUnreadable = (workspace, context) => {
  const { root, io } = workspace;
  const base = readBaseline(workspace);
  const failureCases = [
    { ...io, runGit: () => { throw new Error(SPAWN_FAILURE); } },
    watchGit(io, refuseGit(LIST_TREE)),
    { ...io, lstat: denyFixtureStat(join(root, BASE_PATH)) },
  ];
  for (const failing of failureCases) assertUndecidable({ root, base }, failing);
  const plainRoot = makeTemporaryDirectory(context);
  assertUndecidable({ root: plainRoot, base }, makeGitIo({ root: plainRoot }));
};
const verifyNonTree = (workspace, { readObject, reason }) => {
  const { root, io } = workspace;
  const treeOid = readObject(workspace);
  const resolved = resolveTreeObject(root, treeOid, io);
  assertAnswerRefused(resolved, [reason]);
  assertUndecidable({ root, base: makeCheckpointBaseline(treeOid) }, io);
};

it('measures scope and baselines on independent repository copies — spec:dispatch-baseline/S2 spec:dispatch-baseline/S3', async (context) => {
  const { makeDispatchTemplate } = await loadDispatchWorkspace();
  const testOnTemplate = (template) => (name, verify) => context.test(name, (caseContext) =>
    verifyOnWorkspaceCopy((workspace) => verify({ ...workspace, io: makeGitIo(workspace) }, caseContext))(caseContext, template));
  const testCommitted = testOnTemplate(makeDispatchTemplate(context, COMMITTED_BASE_SHAPE));
  const testUnborn = testOnTemplate(makeDispatchTemplate(context, UNBORN_SHAPE));
  await testCommitted('includes live and hidden kit files and excludes every footprint category', (workspace) => {
    mkdirSync(dirname(join(workspace.gitDirectory, LOCAL_EXCLUDE)), RECURSIVE);
    writeCheckpointExclude(workspace);
    for (const relativePath of [...INCLUDED_PATHS, ...excludedPaths]) writeFixtureText(workspace.root, { relativePath, text: PATH_CONTENT });
    assert.deepEqual(readScope(workspace), [BASE_PATH, ...INCLUDED_PATHS].sort());
  });
  await testCommitted('staging and unstaging leave membership and real-index bytes unchanged', (workspace) => {
    const { root } = workspace;
    writeFixtureText(root, { relativePath: FRESH_PATH, text: FRESH_TEXT });
    const originalScope = readScope(workspace);
    for (const argumentsList of stagingCommands) {
      runGit(root, argumentsList);
      assertStateUnchanged(() => readRealIndex(workspace), () => assert.deepEqual(readScope(workspace), originalScope));
    }
  });
  await testCommitted('delegates HEAD byte for byte without a temporary index', ({ root, io }) => {
    writeFixtureText(root, { relativePath: BASE_PATH, text: CHANGED_TEXT });
    writeFixtureText(root, { relativePath: NEW_PATH, text: NEW_TEXT });
    const watched = watchGit(io);
    assert.deepEqual(computeBasePayload(root, HEAD_BASELINE, watched), computeFingerprintPayload(root, io));
    assert.equal(computeBaseFingerprint(root, HEAD_BASELINE, watched), computeTreeFingerprint(root, io));
    assert.equal(isCleanAgainstBase(root, HEAD_BASELINE, watched), isTreeClean(root, io));
    assert.equal(runBaseDiff(root, HEAD_BASELINE, EMPTY_LIST, watched), null);
    assert.ok(watched.calls.every(({ index }) => index === undefined));
  });
  await testCommitted('measures clean and dirty states with one sha256 payload computation', (workspace) => {
    const { root, io } = workspace;
    const base = readBaseline(workspace);
    assert.deepEqual(computeBasePayload(root, base, io), Buffer.alloc(EMPTY_BYTES));
    assert.equal(isCleanAgainstBase(root, base, io), true);
    writeFixtureText(root, { relativePath: BASE_PATH, text: EDITED_TEXT });
    const payload = computeBasePayload(root, base, io);
    assert.match(payload.toString(), basePathPattern);
    assert.match(payload.toString(), editedLine);
    assert.equal(isCleanAgainstBase(root, base, io), false);
    const watched = watchGit(io);
    assert.equal(computeBaseFingerprint(root, base, watched), hashBytes(payload));
    assert.equal(selectCalls(watched.calls, GIT_DIFF_COMMAND).length, ONE_DIFF);
  });
  await testCommitted('measures an untracked file from its snapshot bytes', (workspace) => {
    const { root, io } = workspace;
    writeFixtureText(root, { relativePath: NEW_PATH, text: SNAPSHOT_TEXT });
    const base = makeCheckpointBaseline(snapshotTree(workspace));
    assert.equal(readGitText(workspace, [GIT_LIST_FILES_COMMAND, PATH_OPERANDS, NEW_PATH]), EMPTY_TEXT);
    assert.equal(isCleanAgainstBase(root, base, io), true);
    writeFixtureText(root, { relativePath: NEW_PATH, text: AFTER_SNAPSHOT });
    assert.match(computeBasePayload(root, base, io).toString(), snapshotReplacement);
  });
  await testCommitted('ignores index-only changes and preserves real-index bytes', (workspace) => {
    const { root, io } = workspace;
    const base = readBaseline(workspace);
    const payload = computeBasePayload(root, base, io);
    const fingerprint = computeBaseFingerprint(root, base, io);
    stageBaseTextOnly(root, STAGED_ONLY);
    const index = readRealIndex(workspace);
    assert.deepEqual(computeBasePayload(root, base, io), payload);
    assert.equal(computeBaseFingerprint(root, base, io), fingerprint);
    assert.deepEqual(readRealIndex(workspace), index);
  });
  await testCommitted('returns raw and numstat diffs from the same base-to-live index', (workspace) => {
    const { root, io } = workspace;
    const base = readBaseline(workspace);
    writeFixtureText(root, { relativePath: BASE_PATH, text: RAW_DIFF_TEXT });
    assert.match(runBaseDiff(root, base, RAW_FLAGS, io).toString(), rawPath);
    assert.equal(runBaseDiff(root, base, NUMSTAT_FLAGS, io).toString(), NUMSTAT_COUNTS + BASE_PATH + NULL_BYTE);
  });
  await testCommitted('refuses when a temporary index directory cannot be created', (workspace) => {
    const { root, io } = workspace;
    const base = readBaseline(workspace);
    const originalTemporaryDirectory = process.env.TMPDIR;
    process.env.TMPDIR = join(root, MISSING_TEMP_PATH);
    try {
      assertUndecidable({ root, base }, io);
    } finally {
      if (originalTemporaryDirectory === undefined) delete process.env.TMPDIR;
      else process.env.TMPDIR = originalTemporaryDirectory;
    }
  });
  await testCommitted('skips an untracked FIFO and preserves literal paths and symlinks', (workspace) => {
    const { root, io } = workspace;
    const base = readBaseline(workspace);
    writeFixtureText(root, { relativePath: PIPE_PATH, text: LIVE_TEXT });
    assert.equal(isCleanAgainstBase(root, base, { ...io, lstat: readFifoStat }), true);
    removePath(root, PIPE_PATH);
    writeFixtureText(root, { relativePath: LITERAL_PATH, text: LITERAL_BYTES });
    symlinkSync(LINK_TARGET, join(root, LINK_PATH));
    const payload = computeBasePayload(root, base, io).toString();
    assert.match(payload, literalText);
    assert.match(payload, missingLinkTarget);
  });
  await testUnborn('derives ignored tracked paths from trees without forcing the real index', (workspace) => {
    const { root } = workspace;
    commitSeed(workspace, IGNORE_SEED);
    writeFixtureText(root, { relativePath: IGNORED_PATH, text: IGNORED_CONTENT });
    runGit(root, makeForceAddArguments([IGNORED_PATH]));
    assert.ok(!readScope(workspace).includes(IGNORED_PATH));
    assert.ok(readScope(workspace, { baseTreeOid: readGitText(workspace, [WRITE_TREE]) }).includes(IGNORED_PATH));
    commitAt(workspace, { timestamp: FIXTURE_INSTANT, message: MEMBERSHIP_MESSAGE });
    assert.ok(readScope(workspace).includes(IGNORED_PATH));
  });
  await testUnborn('keeps a deleted base path in scope and measures the deletion', (workspace) => {
    const { root, io } = workspace;
    commitSeed(workspace, GONE_SEED);
    const base = readBaseline(workspace);
    removePath(root, GONE_PATH);
    assert.ok(readScope(workspace, { baseTreeOid: base.treeOid }).includes(GONE_PATH));
    assert.match(computeBasePayload(root, base, io).toString(), DELETED_FILE_MODE);
  });
  await testUnborn('keeps excluded base paths at their base bytes after edits and deletions', (workspace) => {
    const { root, io } = workspace;
    commitSeed(workspace, excludedSeed);
    const base = readBaseline(workspace);
    const payload = computeBasePayload(root, base, io);
    const fingerprint = computeBaseFingerprint(root, base, io);
    assert.deepEqual(readScope(workspace, { baseTreeOid: base.treeOid }), BASE_PATHS);
    assert.deepEqual(payload, Buffer.alloc(EMPTY_BYTES));
    assert.equal(typeof fingerprint, TEXT_TYPE);
    for (const change of excludedChanges) {
      excludedSeed.forEach(({ relativePath }) => change(root, relativePath));
      assert.deepEqual(computeBasePayload(root, base, io), payload);
      assert.equal(computeBaseFingerprint(root, base, io), fingerprint);
    }
  });
  await testUnborn('accepts unborn HEAD and refuses an invalid base or failed scope read', (workspace) => {
    const { root, io } = workspace;
    beginSeed(workspace);
    assert.deepEqual(readScope(workspace), BASE_PATHS);
    assert.equal(snapshotScope(root, { baseTreeOid: unknownObject }, io).ok, false);
    const watched = watchGit(io, refuseGit(GIT_LIST_FILES_COMMAND));
    assert.equal(snapshotScope(root, {}, watched).ok, false);
    assertSnapshotIndexesRemoved(watched.calls);
  });
  await testUnborn('measures a file replaced by a directory without adding excluded children', (workspace) => {
    const { root, io } = workspace;
    commitSeed(workspace, FILE_SEED);
    const base = readBaseline(workspace);
    removePath(root, ORIGINAL_FILE);
    writeFixtureText(root, { relativePath: KEPT_CHILD, text: KEPT_CHILD_TEXT });
    writeFixtureText(root, { relativePath: EXCLUDED_CHILD, text: EXCLUDED_CHILD_TEXT });
    const watched = watchGit(io);
    const payload = computeBasePayload(root, base, watched);
    assert.match(payload.toString(), replacedFileDeletion);
    assert.match(payload.toString(), keptChildAddition);
    assert.doesNotMatch(payload.toString(), excludedChildPattern);
    assert.doesNotMatch(payload.toString(), excludedTextPattern);
    assert.deepEqual(readCalls(watched.calls, GIT_ADD_COMMAND), [makeForceAddArguments([BASE_PATH, KEPT_CHILD])]);
    const fingerprint = computeBaseFingerprint(root, base, io);
    assert.equal(typeof fingerprint, TEXT_TYPE);
    writeFixtureText(root, { relativePath: EXCLUDED_CHILD, text: EXCLUDED_CHILD_EDIT });
    assert.deepEqual(computeBasePayload(root, base, io), payload);
    assert.equal(computeBaseFingerprint(root, base, io), fingerprint);
  });
  await testUnborn('pins private index writes and cleanup on success or refusal', (workspace) => {
    const { root, io } = workspace;
    commitSeed(workspace, GONE_SEED);
    const base = readBaseline(workspace);
    removePath(root, GONE_PATH);
    writeFixtureText(root, { relativePath: NEW_PATH, text: NEW_TEXT });
    const watched = watchGit(io);
    assert.ok(Buffer.isBuffer(computeBasePayload(root, base, watched)));
    assert.deepEqual(readCalls(watched.calls, GIT_ADD_COMMAND), [makeForceAddArguments([BASE_PATH, NEW_PATH])]);
    assert.deepEqual(readCalls(watched.calls, INDEX_UPDATE_COMMAND), [makeIndexRemovalArguments([GONE_PATH])]);
    assertPrivateIndex(watched.calls);
    for (const command of REAL_INDEX_FAILURES) {
      const failing = watchGit(io, refuseGit(command));
      assert.equal(computeBasePayload(root, base, failing), null);
      assertPrivateIndex(failing.calls);
    }
  });
  for (const scenario of conflictCases) {
    await testCommitted(scenario.name, (workspace) => verifyConflict(workspace, scenario));
  }
  await testCommitted('refuses a thrown runner, failed tree read, unreadable path, or non-repository', verifyUnreadable);
  await testCommitted('resolves a tree', (workspace) =>
    assert.deepEqual(resolveTreeObject(workspace.root, readCommittedTree(workspace), workspace.io), { ok: true }));
  for (const scenario of objectCases) {
    await testCommitted(`names and refuses ${scenario.name} objects`, (workspace) => verifyNonTree(workspace, scenario));
  }
});
