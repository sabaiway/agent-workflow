import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fixtures, realGit, skipWithoutGit } from '../../scripts/testing/hostile-git/index.mjs';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../../scripts/testing/process-text/index.mjs';
import {
  GIT_ABSOLUTE_DIRECTORY_OPTION, GIT_ADD_ARGUMENTS, GIT_COMMAND, GIT_DIRECTORY, GIT_DIRECTORY_VARIABLE, GIT_HEAD,
  GIT_LIST_FILES_COMMAND, GIT_LONG_QUIET_OPTION, GIT_QUIET_OPTION, GIT_REVISION_COMMAND, GIT_STATUS_ARGUMENTS,
} from '../../scripts/testing/repository-builders/index.mjs';
import { stripGitLocationEnv } from './git-env.mjs';

const DISCOVERY_FAILURE = 128;
const C_LOCALE = 'C';
const NUL_CHARACTER = '\0';
const CARRIAGE_RETURN = '\r';
const CARRIAGE_RETURN_LINE_FEED = '\r\n';
const WHITESPACE = /\s+/u;
const COMMON_GIT_DIRECTORY = '--git-common-dir';
const WORK_TREE_TOP = '--show-toplevel';
const WORK_TREE_ARGUMENTS = Object.freeze([GIT_REVISION_COMMAND, WORK_TREE_TOP]);
const NOT_A_REPOSITORY = /not a git repository/u;
const NO_WORK_TREE = /must be run in a work tree/u;
const GIT_INDEX_FILE = 'GIT_INDEX_FILE';
const GIT_PREFIX = 'GIT_PREFIX';
const GIT_EXEC_PATH = 'GIT_EXEC_PATH';
const GIT_CONFIG_PARAMETERS = 'GIT_CONFIG_PARAMETERS';
const HOOK_ONLY_OPTIONS = Object.freeze([false, true]);
const HOOKED_FILE = 'hooked.txt';
const DIFF_COMMAND = 'diff';
const DIFF_QUIET_ARGUMENTS = Object.freeze([DIFF_COMMAND, GIT_LONG_QUIET_OPTION]);
const KILLED_SIGNAL = 'SIGKILL';
const MISSING_EXECUTABLE = 'ENOENT';
const DEFAULT_FILE = 'f.txt';
const DEFAULT_FILE_PAIR = Object.freeze([DEFAULT_FILE, DEFAULT_FILE]);
const DEFAULT_FILE_ONLY = Object.freeze([DEFAULT_FILE]);
const UNTRACKED_FILE = 'untracked.txt';
const CARRIAGE_RETURN_FILE = 'crlf.txt';
const HOST_EXCLUDED_FILE = 'note.txt';
const SUBMODULE_DIRECTORY = 'sub';
const INDEX_STAGE_COLUMN = 2;
const UNMERGED_STAGES = Object.freeze(['1', '2', '3']);
const INCOMPLETE_SEQUENCE_START = -2;
const INCOMPLETE_SEQUENCE_BYTES = Object.freeze([0xe2, 0x82]);
const INDEX_LOCK_ERROR = /index\.lock/u;
const APPLY_BACKEND_DIRECTORY = 'rebase-apply';
const MERGE_BACKEND_DIRECTORY = 'rebase-merge';
const CONFLICT_STATUS = /^UU f\.txt$/mu;
const NUL_TERMINATOR_FLAG = '-z';
const INDEX_PATH_ARGUMENTS = Object.freeze([GIT_LIST_FILES_COMMAND, NUL_TERMINATOR_FLAG]);
const INDEX_STAGE_ARGUMENTS = Object.freeze([GIT_LIST_FILES_COMMAND, '-s', DEFAULT_FILE]);
const UNTRACKED_ARGUMENTS = Object.freeze([GIT_LIST_FILES_COMMAND, '--others', '--exclude-standard']);
const CARRIAGE_RETURN_BLOB_ARGUMENTS = Object.freeze(['cat-file', '-p', `${GIT_HEAD}:${CARRIAGE_RETURN_FILE}`]);
const NAME_ONLY_FLAG = '--name-only';
const DIFF_NAME_ARGUMENTS = Object.freeze([DIFF_COMMAND, NAME_ONLY_FLAG]);
const DIFF_NAME_NUL_ARGUMENTS = Object.freeze([...DIFF_NAME_ARGUMENTS, NUL_TERMINATOR_FLAG]);
const CACHED_DIFF_ARGUMENTS = Object.freeze([DIFF_COMMAND, '--cached']);
const CACHED_DIFF_QUIET_ARGUMENTS = Object.freeze([...CACHED_DIFF_ARGUMENTS, GIT_LONG_QUIET_OPTION]);
const CACHED_DIFF_NAME_ARGUMENTS = Object.freeze([...CACHED_DIFF_ARGUMENTS, NAME_ONLY_FLAG]);
const CACHED_DIFF_WITH_SUBMODULES_ARGUMENTS = Object.freeze([...CACHED_DIFF_NAME_ARGUMENTS, '--ignore-submodules=none']);
const TEXT_CONVERSION_ARGUMENTS = Object.freeze([...CACHED_DIFF_ARGUMENTS, '--no-ext-diff']);
const NO_TEXT_CONVERSION_ARGUMENTS = Object.freeze([...CACHED_DIFF_ARGUMENTS, '--no-textconv']);
const STAGED_ADDITION = '+v2';
const REBASE_HEAD_ARGUMENTS = Object.freeze([GIT_REVISION_COMMAND, GIT_QUIET_OPTION, '--verify', 'REBASE_HEAD']);
const BINARY_ATTRIBUTE_ARGUMENTS = Object.freeze(['check-attr', 'binary', DEFAULT_FILE]);
const BINARY_ATTRIBUTE_SET = /: binary: set$/u;
const BINARY_ATTRIBUTE_UNSPECIFIED = /: binary: unspecified$/u;

const runProbe = ({ workingDirectory, environment, executable = realGit }, argumentsList) =>
  spawnSync(executable, argumentsList, {
    cwd: workingDirectory,
    env: environment,
    encoding: TEXT_ENCODING,
    windowsHide: true,
  });

const runRevisionProbe = (fixture, { flag, environment = fixture.environment }) => runProbe({
  workingDirectory: fixture.workingDirectory,
  environment: { ...environment, LC_ALL: C_LOCALE },
}, [GIT_REVISION_COMMAND, flag]);

const assertDiscoveryFailure = (probeOutcome, pattern) => {
  assert.equal(probeOutcome.status, DISCOVERY_FAILURE);
  assert.match(probeOutcome.stderr, pattern);
};

// spec:hostile-git/S1
describe('hostile-git-harness — every fixture is asserted against git itself', { skip: skipWithoutGit }, () => {
  it('a redirected GIT_DIR: git answers the OTHER repository from the first one\'s work tree', (context) => {
    const fixture = fixtures.redirectedGitDir();
    context.after(() => fixture.remove());
    assert.equal(runRevisionProbe(fixture, { flag: GIT_ABSOLUTE_DIRECTORY_OPTION }).stdout.trim(), join(fixture.otherRepository.directory, GIT_DIRECTORY));
    assert.equal(runRevisionProbe(fixture, {
      flag: GIT_ABSOLUTE_DIRECTORY_OPTION,
      environment: fixture.repository.environment,
    }).stdout.trim(), join(fixture.repository.directory, GIT_DIRECTORY), 'without the variable git answers the first');
  });
  it('GIT_WORK_TREE at a second tree with the same git dir: git names the second tree as the top', (context) => {
    const fixture = fixtures.workTreeAtSecondTree();
    context.after(() => fixture.remove());
    assert.equal(runRevisionProbe(fixture, { flag: WORK_TREE_TOP }).stdout.trim(), fixture.secondTree);
    assert.equal(runRevisionProbe(fixture, { flag: GIT_ABSOLUTE_DIRECTORY_OPTION }).stdout.trim(), join(fixture.repository.directory, GIT_DIRECTORY));
  });
  it('GIT_COMMON_DIR at a second repository: git names the second common dir', (context) => {
    const fixture = fixtures.commonDirAtSecondRepo();
    context.after(() => fixture.remove());
    assert.equal(runRevisionProbe(fixture, { flag: COMMON_GIT_DIRECTORY }).stdout.trim(), join(fixture.otherRepository.directory, GIT_DIRECTORY));
  });
  it('env-only: the ambient GIT_DIR reaches a repository the cwd discovery does not', (context) => {
    const fixture = fixtures.envOnly();
    context.after(() => fixture.remove());
    assert.equal(runRevisionProbe(fixture, { flag: GIT_ABSOLUTE_DIRECTORY_OPTION }).status, SUCCESS_EXIT);
    const probeOutcome = runRevisionProbe(fixture, {
      flag: GIT_ABSOLUTE_DIRECTORY_OPTION,
      environment: stripGitLocationEnv(fixture.environment),
    });
    assertDiscoveryFailure(probeOutcome, NOT_A_REPOSITORY);
  });
  it('not-a-repository: git exits 128 with its own answer', (context) => {
    const fixture = fixtures.notARepository();
    context.after(() => fixture.remove());
    assertDiscoveryFailure(runRevisionProbe(fixture, { flag: GIT_ABSOLUTE_DIRECTORY_OPTION }), NOT_A_REPOSITORY);
  });
  it('a bare repository and a cwd inside .git: the git dir answers, --show-toplevel refuses', (context) => {
    for (const buildFixture of [fixtures.bare, fixtures.insideGitDir]) {
      const fixture = buildFixture();
      context.after(() => fixture.remove());
      assert.equal(runRevisionProbe(fixture, { flag: GIT_ABSOLUTE_DIRECTORY_OPTION }).status, SUCCESS_EXIT);
      assertDiscoveryFailure(runRevisionProbe(fixture, { flag: WORK_TREE_TOP }), NO_WORK_TREE);
    }
  });
  it('the hook-shaped env is what a real pre-commit hook ran under, and git still names the same location', (context) => {
    for (const only of HOOK_ONLY_OPTIONS) {
      const fixture = fixtures.hookShapedEnv({ only });
      context.after(() => fixture.remove());
      assert.ok(Object.hasOwn(fixture.hookVariables, GIT_INDEX_FILE), `the hook saw GIT_INDEX_FILE (--only ${only})`);
      assert.ok(Object.hasOwn(fixture.hookVariables, GIT_PREFIX));
      assert.ok(Object.hasOwn(fixture.hookVariables, GIT_EXEC_PATH));
      assert.ok(Object.hasOwn(fixture.hookVariables, GIT_CONFIG_PARAMETERS));
      assert.equal(Object.hasOwn(fixture.hookVariables, GIT_DIRECTORY_VARIABLE), false, 'measured: this git does not export GIT_DIR to the hook');
      assert.equal(runRevisionProbe(fixture, { flag: WORK_TREE_TOP }).stdout.trim(), fixture.repository.directory);
      assert.equal(fixture.repository.checkGit([GIT_LIST_FILES_COMMAND, HOOKED_FILE], { environment: fixture.environment }), HOOKED_FILE);
    }
  });
  it('a killed git: the named verb dies by SIGKILL, every other verb answers', (context) => {
    const fixture = fixtures.killedGit([DIFF_COMMAND]);
    context.after(() => fixture.remove());
    const probe = { ...fixture, executable: GIT_COMMAND };
    const probeOutcome = runProbe(probe, DIFF_QUIET_ARGUMENTS);
    assert.equal(probeOutcome.signal, KILLED_SIGNAL);
    assert.equal(probeOutcome.status, null);
    assert.equal(runProbe(probe, WORK_TREE_ARGUMENTS).status, SUCCESS_EXIT);
  });
  it('an absent git: the spawn fails with ENOENT', (context) => {
    const fixture = fixtures.absentGit();
    context.after(() => fixture.remove());
    assert.equal(runProbe({ ...fixture, executable: GIT_COMMAND }, WORK_TREE_ARGUMENTS).error?.code, MISSING_EXECUTABLE);
  });
  it('an unmerged index: three stages for the path, and git diff names it TWICE', (context) => {
    const fixture = fixtures.unmerged();
    context.after(() => fixture.remove());
    const stages = fixture.repository.checkGit(INDEX_STAGE_ARGUMENTS).split(LINE_FEED).map((line) => line.split(WHITESPACE)[INDEX_STAGE_COLUMN]);
    assert.deepEqual(stages, UNMERGED_STAGES);
    assert.deepEqual(fixture.repository.checkGit(DIFF_NAME_NUL_ARGUMENTS).split(NUL_CHARACTER).filter(Boolean), DEFAULT_FILE_PAIR, 'measured on git 2.43: the conflicted path is listed once per unmerged side');
  });
  it('status.showUntrackedFiles=no hides the file from status but not from ls-files --others', (context) => {
    const fixture = fixtures.showUntrackedNo();
    context.after(() => fixture.remove());
    assert.equal(fixture.repository.checkGit(GIT_STATUS_ARGUMENTS).includes(UNTRACKED_FILE), false);
    assert.equal(fixture.repository.checkGit(UNTRACKED_ARGUMENTS), UNTRACKED_FILE);
  });
  it('core.autocrlf=true: the work tree holds CRLF, the blob holds LF, the diff is clean', (context) => {
    const fixture = fixtures.autocrlf();
    context.after(() => fixture.remove());
    assert.ok(readFileSync(join(fixture.workingDirectory, CARRIAGE_RETURN_FILE)).includes(CARRIAGE_RETURN_LINE_FEED));
    assert.equal(fixture.repository.checkGit(CARRIAGE_RETURN_BLOB_ARGUMENTS).includes(CARRIAGE_RETURN), false);
    assert.equal(fixture.repository.runGit(DIFF_QUIET_ARGUMENTS).status, SUCCESS_EXIT);
  });
  it('a held index.lock: a write refuses, a read still answers', (context) => {
    const fixture = fixtures.heldIndexLock();
    context.after(() => fixture.remove());
    const addOutcome = fixture.repository.runGit(GIT_ADD_ARGUMENTS);
    assert.notEqual(addOutcome.status, SUCCESS_EXIT);
    assert.match(addOutcome.stderr.toString(TEXT_ENCODING), INDEX_LOCK_ERROR);
    assert.equal(fixture.repository.runGit(INDEX_PATH_ARGUMENTS).status, SUCCESS_EXIT);
  });
  it('a partially written file: git sees an unstaged change whose bytes end mid-sequence', (context) => {
    const fixture = fixtures.partialWrite();
    context.after(() => fixture.remove());
    assert.equal(fixture.repository.checkGit(DIFF_NAME_ARGUMENTS), DEFAULT_FILE);
    assert.deepEqual([...readFileSync(join(fixture.workingDirectory, DEFAULT_FILE)).subarray(INCOMPLETE_SEQUENCE_START)], INCOMPLETE_SEQUENCE_BYTES);
  });
  it('a stopped git am: the sequencer state is on disk and the tree is otherwise clean', (context) => {
    const fixture = fixtures.stoppedAm();
    context.after(() => fixture.remove());
    assert.ok(existsSync(join(fixture.workingDirectory, GIT_DIRECTORY, APPLY_BACKEND_DIRECTORY)));
    assert.equal(fixture.repository.runGit(DIFF_QUIET_ARGUMENTS).status, SUCCESS_EXIT);
    assert.equal(fixture.repository.runGit(CACHED_DIFF_QUIET_ARGUMENTS).status, SUCCESS_EXIT);
  });
  it('a stopped merge-backend rebase leaves its directory, REBASE_HEAD and the conflicted path', (context) => {
    const fixture = fixtures.stoppedRebase();
    context.after(() => fixture.remove());
    assert.equal(lstatSync(join(fixture.workingDirectory, GIT_DIRECTORY, MERGE_BACKEND_DIRECTORY)).isDirectory(), true);
    assert.equal(fixture.repository.runGit(REBASE_HEAD_ARGUMENTS).status, SUCCESS_EXIT);
    assert.match(fixture.repository.checkGit(GIT_STATUS_ARGUMENTS), CONFLICT_STATUS);
  });
  it('textconv: --no-ext-diff leaves textconv ON, so the staged change shows no content; --no-textconv shows it', (context) => {
    const fixture = fixtures.textconv();
    context.after(() => fixture.remove());
    assert.equal(fixture.repository.checkGit(TEXT_CONVERSION_ARGUMENTS).includes(STAGED_ADDITION), false);
    assert.ok(fixture.repository.checkGit(NO_TEXT_CONVERSION_ARGUMENTS).includes(STAGED_ADDITION));
  });
  it('diff.ignoreSubmodules=all: the staged gitlink vanishes from the diff while the visible change stays', (context) => {
    const fixture = fixtures.ignoreSubmodulesAll();
    context.after(() => fixture.remove());
    const names = fixture.repository.checkGit(CACHED_DIFF_NAME_ARGUMENTS).split(LINE_FEED);
    assert.deepEqual(names, DEFAULT_FILE_ONLY);
    assert.deepEqual(fixture.repository.checkGit(CACHED_DIFF_WITH_SUBMODULES_ARGUMENTS).split(LINE_FEED).sort(), [DEFAULT_FILE, SUBMODULE_DIRECTORY]);
  });
  it('a poisoned host moves the answers under its own env and none under the hermetic env', (context) => {
    const fixture = fixtures.poisonedHost();
    context.after(() => fixture.remove());
    const readProbe = (environment, argumentsList) => fixture.repository.checkGit(argumentsList, { environment });
    assert.equal(readProbe(fixture.poisonedEnvironment, UNTRACKED_ARGUMENTS), EMPTY_TEXT, 'the host excludes file hides the untracked file');
    assert.equal(readProbe(fixture.environment, UNTRACKED_ARGUMENTS), HOST_EXCLUDED_FILE, 'the hermetic env does not');
    assert.match(readProbe(fixture.poisonedEnvironment, BINARY_ATTRIBUTE_ARGUMENTS), BINARY_ATTRIBUTE_SET, 'the host attributes file marks it binary');
    assert.match(readProbe(fixture.environment, BINARY_ATTRIBUTE_ARGUMENTS), BINARY_ATTRIBUTE_UNSPECIFIED, 'the hermetic env pins attributes to the repository');
  });
});
