import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { EMPTY_TEXT, LINE_FEED, SPACE, SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import {
  GIT_ADD_ARGUMENTS, GIT_ADD_COMMAND, GIT_COMMAND, GIT_COMMIT_COMMAND, GIT_CONFIGURATION_COMMAND, GIT_DIRECTORY, GIT_HEAD, GIT_QUIET_MESSAGE_OPTION,
  GIT_LIST_FILES_COMMAND, GIT_REVISION_COMMAND, GIT_SHOW_COMMAND, GIT_STATUS_ARGUMENTS, makeEnvironment, removeDirectory, runGit,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { CHECKPOINT_REF_PREFIX } from '../checkpoint-core.mjs';
import { computeReturnedDiff, enumerateReturnedObjects } from '../exec-producer.mjs';
import { GIT_MAX_BUFFER as GIT_MAXIMUM_BUFFER } from '../git-env.mjs';
import { MISSING_PATH_CODE, denyAccessToPath } from '../ensure.test/harness.test.mjs';
import {
  BASE_PATH, CHECKPOINT_REPLY_PREFIX, EMPTY_LIST, FIXTURE_INSTANT, HIDDEN_DELIVERABLES, assertSuccess,
  makeLiteralPattern, BASE_FILE, assertAnswerRefused,
} from './harness.test.mjs';

const CLEAN_CHECKPOINT_PREFIX = 'baseline CLEAN against checkpoint ';

export const makeGitIo = ({ root, environment }) => ({ env: makeEnvironment(root, environment) });

const spawnRepositoryGit = (root, { argumentsList, environment, input, encoding }) =>
  spawnSync(GIT_COMMAND, argumentsList, {
    cwd: root, env: makeEnvironment(root, environment), input, encoding, maxBuffer: GIT_MAXIMUM_BUFFER,
  });

const runRepositoryGit = (root, { encoding = TEXT_ENCODING, ...options }) => {
  const { argumentsList } = options;
  const outcome = spawnRepositoryGit(root, { ...options, encoding });
  const command = `${GIT_COMMAND} ${argumentsList.join(SPACE)} in ${root}`;
  assert.equal(outcome.error, undefined, `could not start ${command}: ${outcome.error?.message}`);
  assert.equal(outcome.status, SUCCESS_EXIT, `${command} failed: ${String(outcome.stderr)}`);
  return outcome.stdout;
};

export const commitAt = (workspace, { timestamp, message, options = EMPTY_LIST }) => runRepositoryGit(workspace.root, {
  argumentsList: [GIT_COMMIT_COMMAND, ...options, GIT_QUIET_MESSAGE_OPTION, message],
  environment: { GIT_AUTHOR_DATE: timestamp, GIT_COMMITTER_DATE: timestamp },
});
export const commitFixture = (workspace, message) => commitAt(workspace, { timestamp: FIXTURE_INSTANT, message });
export const commitAllAt = (workspace, { message, timestamp = FIXTURE_INSTANT }) => {
  runGit(workspace.root, GIT_ADD_ARGUMENTS);
  return commitAt(workspace, { timestamp, message });
};
export const SUBMODULE_PATH = 'sub';
export const IGNORE_SUBMODULES = Object.freeze([GIT_CONFIGURATION_COMMAND, 'diff.ignoreSubmodules', 'all']);

const ALLOW_EMPTY_COMMIT = Object.freeze(['--allow-empty']);
const ADVANCE_HEAD_MESSAGE = 'advance head';
export const advanceHead = (workspace) =>
  commitAt(workspace, { timestamp: workspace.now(), message: ADVANCE_HEAD_MESSAGE, options: ALLOW_EMPTY_COMMIT });

const INDEX_DIRECTORY_PREFIX = 'snapshot-index-';
export const INDEX_FILENAME = 'index';
export const READ_TREE = 'read-tree';
export const WRITE_TREE = 'write-tree';
const HEAD_TREE = `${GIT_HEAD}^{tree}`;
export const FORCE_ADD = '-f';

export const snapshotTree = (workspace) => {
  const directory = mkdtempSync(join(workspace.gitDirectory, INDEX_DIRECTORY_PREFIX));
  const environment = { GIT_INDEX_FILE: join(directory, INDEX_FILENAME) };
  const runWithIndex = (argumentsList) => runRepositoryGit(workspace.root, { argumentsList, environment });
  try {
    runWithIndex([READ_TREE, GIT_HEAD]);
    runWithIndex([...GIT_ADD_ARGUMENTS, FORCE_ADD]);
    return runWithIndex([WRITE_TREE]).trimEnd();
  } finally {
    removeDirectory(directory);
  }
};

export const readGitText = ({ root }, argumentsList) => runGit(root, argumentsList).trimEnd();
export const readCommittedTree = (workspace) => readGitText(workspace, [GIT_REVISION_COMMAND, HEAD_TREE]);
export const readHeadCommit = (workspace) => readGitText(workspace, [GIT_REVISION_COMMAND, GIT_HEAD]);

export { CHECKPOINT_REF_PREFIX };
export const FIRST_CHECKPOINT = 0;
export const NEXT_CHECKPOINT = 1;
const REF_SEPARATOR = '/';
const makeCheckpointName = (stem, sequence) => stem + REF_SEPARATOR + sequence;
export const makeCheckpointRefPrefix = (stem) => CHECKPOINT_REF_PREFIX + stem + REF_SEPARATOR;
export const makeCheckpointRef = (stem, sequence) => CHECKPOINT_REF_PREFIX + makeCheckpointName(stem, sequence);

export const readCheckpointReply = (workspace, { outcome, stem, sequence = FIRST_CHECKPOINT }) => {
  assertSuccess(outcome);
  const treeOid = readGitText(workspace, [GIT_REVISION_COMMAND, makeCheckpointRef(stem, sequence)]);
  assert.equal(outcome.stdout, [CHECKPOINT_REPLY_PREFIX + makeCheckpointName(stem, sequence), treeOid].join(SPACE) + LINE_FEED);
  return treeOid;
};

const MISSING_PATH_CODES = Object.freeze([MISSING_PATH_CODE, 'ENOTDIR']);
const LINK_NODE = 'link';
const FILE_NODE = 'file';
const DIRECTORY_NODE = 'directory';
const OTHER_NODE = 'other';

const readNodeStat = (path) => {
  try {
    return lstatSync(path);
  } catch (error) {
    if (MISSING_PATH_CODES.includes(error.code)) return undefined;
    throw error;
  }
};

export const readNode = (path) => {
  const stat = readNodeStat(path);
  if (stat === undefined) return undefined;
  const { mode } = stat;
  if (stat.isSymbolicLink()) return { kind: LINK_NODE, mode, content: readlinkSync(path) };
  if (stat.isFile()) return { kind: FILE_NODE, mode, content: readFileSync(path) };
  if (stat.isDirectory()) {
    const entries = readdirSync(path).sort().map((name) => [name, readNode(join(path, name))]);
    return { kind: DIRECTORY_NODE, mode, content: Object.fromEntries(entries) };
  }
  return { kind: OTHER_NODE, mode, content: undefined };
};

export const readWorkTree = (workspace) => Object.fromEntries(readdirSync(workspace.root)
  .filter((name) => name !== GIT_DIRECTORY).sort().map((name) => [name, readNode(join(workspace.root, name))]));

export const assertSnapshotIndexesRemoved = (calls) => {
  const indexes = new Set(calls.map(({ index }) => index).filter(Boolean));
  assert.ok(indexes.size);
  for (const index of indexes) {
    assert.equal(existsSync(dirname(index)), false, index);
    assert.equal(dirname(dirname(index)), tmpdir());
  }
};

export const makeCleanCheckpointMatcher = (treeOid) =>
  makeLiteralPattern(CLEAN_CHECKPOINT_PREFIX + treeOid);

export const INDEX_UPDATE_COMMAND = 'update-index';
const SKIP_WORKTREE_FLAG = '--skip-worktree';
const CLEAR_SKIP_WORKTREE_FLAG = '--no-skip-worktree';
export const hideTrackedPath = (root, path) => runGit(root, [INDEX_UPDATE_COMMAND, SKIP_WORKTREE_FLAG, path]);
export const unhideTrackedPath = (root, path) => runGit(root, [INDEX_UPDATE_COMMAND, CLEAR_SKIP_WORKTREE_FLAG, path]);
export const indexBitRefusal = makeLiteralPattern(`carry a tag other than "H" (S ${BASE_PATH})`);

export const LOCAL_EXCLUDE = 'info/exclude';
export const UPDATE_REF = 'update-ref';
export const LIST_REFS = 'for-each-ref';
export const LIST_TREE = 'ls-tree';
export const LIST_TREE_ARGUMENTS = Object.freeze([LIST_TREE, '-r']);
export const PATH_OPERANDS = '--';
export const STAGE_PATH = Object.freeze([GIT_ADD_COMMAND, PATH_OPERANDS]);
export const stagePath = (root, relativePath) => runGit(root, [...STAGE_PATH, relativePath]);
export const stageBaseTextOnly = (root, text) => {
  writeFixtureText(root, { relativePath: BASE_PATH, text });
  stagePath(root, BASE_PATH);
  writeFixtureText(root, BASE_FILE);
};
const CAT_FILE = 'cat-file';
export const RAW_FLAG = '--raw';
export const NUMSTAT_FLAG = '--numstat';
const GIT_TOP_LEVEL_FLAG = '--show-toplevel';
export const GIT_DIFF_COMMAND = 'diff';
export const INJECTED_GIT_FAILURE = 'injected git failure';
export const NULL_BYTE = '\0';
export const MAKE_FIFO_COMMAND = 'mkfifo';
export const SHA_ONE_LENGTH = 40;
const UNKNOWN_OBJECT_DIGIT = 'f';
export const makeObjectId = (digit) => digit.repeat(SHA_ONE_LENGTH);
export const unknownObject = makeObjectId(UNKNOWN_OBJECT_DIGIT);
export const SINGLE_ENTRY_COUNT = 1;
export const CAT_TYPE_ARGUMENTS = Object.freeze([CAT_FILE, '-t']);
export const NO_EXTERNAL_DIFF = '--no-ext-diff';
export const BASE_DIFF_FLAGS = Object.freeze([NO_EXTERNAL_DIFF, '--no-textconv', '--ignore-submodules=none']);
export const DELETED_FILE_MODE = /deleted file mode/u;
export const IGNORED_PATH = 'ignored.txt';
export const IGNORED_PATH_RULE = IGNORED_PATH + LINE_FEED;
export const TREE_TYPE = 'tree';
const INDEX_STAGE_FLAG = '-s';
const OBJECT_PATH_SEPARATOR = ':';
export const UNREADABLE_PATH = 'unreadable';
export const ignoreGitCall = () => undefined;

export const makeGitObjectPath = (revision, relativePath) => revision + OBJECT_PATH_SEPARATOR + relativePath;

export const readCheckpointState = ({ root }) => ({
  refs: runGit(root, [LIST_REFS, CHECKPOINT_REF_PREFIX]),
  index: runGit(root, [GIT_LIST_FILES_COMMAND, INDEX_STAGE_FLAG]),
  status: runGit(root, GIT_STATUS_ARGUMENTS),
});

export const runFixtureGit = ({ root, ...options }) => spawnRepositoryGit(root, options);

export const watchCheckpointGit = ({ observe = ignoreGitCall, respond = ignoreGitCall } = {}) => {
  const calls = [];
  const observeGit = (argumentsList, root, input, environment) => {
    calls.push({ argumentsList, environment, index: environment?.GIT_INDEX_FILE });
    observe(argumentsList);
    return respond(argumentsList) ?? runFixtureGit({ root, argumentsList, input, environment });
  };
  return { calls, runGit: observeGit };
};

export const LAST_ARGUMENT = -1;
const producerFunctions = Object.freeze([enumerateReturnedObjects, computeReturnedDiff]);

export const watchFingerprintGit = (root, { headObjectId, readDiff, observe, ...additionalAnswers }) => {
  const gitDirectory = join(root, GIT_DIRECTORY);
  const revisions = { [GIT_TOP_LEVEL_FLAG]: root, [GIT_HEAD]: headObjectId };
  const answers = {
    [GIT_REVISION_COMMAND]: (argumentsList) => (revisions[argumentsList.at(LAST_ARGUMENT)] ?? gitDirectory) + LINE_FEED,
    [CAT_FILE]: () => TREE_TYPE + LINE_FEED,
    [GIT_DIFF_COMMAND]: readDiff,
    ...additionalAnswers,
  };
  const respond = (argumentsList) => {
    const [command] = argumentsList;
    return { status: SUCCESS_EXIT, stdout: Buffer.from(answers[command]?.(argumentsList) ?? EMPTY_TEXT) };
  };
  return watchCheckpointGit({ observe, respond });
};

export const readReturnedEntries = (root, input) => {
  const enumeration = enumerateReturnedObjects(root, input);
  assert.equal(enumeration.ok, true, enumeration.reason);
  return enumeration.entries;
};

export const assertBothProducerRefusals = (root, { input, reason }) => {
  for (const produce of producerFunctions) {
    const outcome = produce(root, input);
    assertAnswerRefused(outcome, [reason]);
  }
};

export const denyFixtureStat = (blockedPath) =>
  denyAccessToPath(blockedPath, { message: UNREADABLE_PATH, accessUnblockedPath: lstatSync }).accessPath;

export const writeCheckpointExclude = ({ gitDirectory }, text = HIDDEN_DELIVERABLES) =>
  writeFileSync(join(gitDirectory, LOCAL_EXCLUDE), text);

const BUFFER_ENCODING = 'buffer';
export const readFixtureGitBytes = ({ root, input = EMPTY_TEXT, ...options }) =>
  runRepositoryGit(root, { ...options, input: Buffer.from(input), encoding: BUFFER_ENCODING });

export const readTreeFileBytes = ({ root }, { treeOid, relativePath }) =>
  readFixtureGitBytes({ root, argumentsList: [GIT_SHOW_COMMAND, makeGitObjectPath(treeOid, relativePath)] });
