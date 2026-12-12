import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { GIT_DIR } from '../../../references/scripts/shared/index.mjs';
import { GIT_MAX_BUFFER } from '../../git-env.mjs';
import { SUPPRESSIONS_PATH, createRoot, createModuleTest, LINKED, NONE, ACCESS_ERROR, assertStop, assertNamedCause, refuseAccess, COMMAND_SEPARATOR,
  FIRST_INDEX, MAIN_WORK_TREE_PATTERN, SPAWN_ERROR_LABEL, accessErrorPattern
} from '../project-harness.test.mjs';
import { createGitEnvironment, createNoRepositoryAnswer, NO_WORK_TREE, MAIN } from '../git-harness.test.mjs';
import { createFailedSpawn, recordSpawn, createSpawnAnswer, GIT_FAILURE_EXIT } from '../spawn-harness.test.mjs';

const testWorkTree = createModuleTest(() => import('./work-tree.mjs'));
const OPTION_INDEX = 1;
const ONE_QUERY = 1;
const IGNORED_EXIT = 0;
const NOT_IGNORED_EXIT = 1;
const QUERY_FAILURE_EXIT = 2;
const BAD_INDEX_PATTERN = /bad index/i;
const QUERY_FAILURE_PATTERN = /2.*bad index/;
const UNKNOWN_STATE = 'unknown';
const GIT = 'git';
const REV_PARSE = 'rev-parse';
const ABSOLUTE_GIT_DIR = '--absolute-git-dir';
const COMMON_DIR = '--git-common-dir';
const TOP_LEVEL = '--show-toplevel';
const CHECK_IGNORE = Object.freeze(['check-ignore', '-q', '--', SUPPRESSIONS_PATH]);
const checkIgnoreCommand = `${GIT} ${CHECK_IGNORE.join(COMMAND_SEPARATOR)}`;
const WORKTREES_DIRECTORY = 'worktrees';
const BAD_INDEX = 'fatal: bad index';
const FOREIGN_GIT = '/foreign/git';
const FOREIGN_TREE = '/foreign/tree';
const C_LOCALE = 'C';
const ENVIRONMENT_MARKER = 'KIT_TEST_MARKER';
const MARKER_TEXT = 'from seams';
const createIdentity = (context, state) => {
  const main = createRoot(context);
  const commonDirectory = join(main, GIT_DIR);
  const root = state === LINKED ? createRoot(context) : main;
  const gitDirectory = state === LINKED ? join(commonDirectory, WORKTREES_DIRECTORY, LINKED) : commonDirectory;
  mkdirSync(gitDirectory, { recursive: true });
  return { root, main, commonDirectory, gitDirectory };
};
const answerIdentity = ({ root, commonDirectory, gitDirectory }) => ({ file, commandArguments }) => {
  assert.equal(file, GIT);
  assert.equal(commandArguments[FIRST_INDEX], REV_PARSE);
  const paths = { [ABSOLUTE_GIT_DIR]: gitDirectory, [COMMON_DIR]: commonDirectory, [TOP_LEVEL]: root };
  assert.ok(Object.hasOwn(paths, commandArguments[OPTION_INDEX]), commandArguments[OPTION_INDEX]);
  return createSpawnAnswer({ stdout: `${paths[commandArguments[OPTION_INDEX]]}\n` });
};
const createGitSeams = (root, reply) => {
  const { calls, spawnSync: gitSpawn } = recordSpawn((call) => {
    assert.equal(call.options.env[ENVIRONMENT_MARKER], MARKER_TEXT);
    return reply(call);
  });
  return { calls, seams: { gitSpawn, env: { ...createGitEnvironment(root), [ENVIRONMENT_MARKER]: MARKER_TEXT } } };
};
const assertGitCalls = (calls, root) => {
  assert.ok(calls.length);
  for (const call of calls) {
    assert.equal(call.file, GIT);
    assert.equal(call.options.cwd, root);
    assert.equal(call.options.maxBuffer, GIT_MAX_BUFFER);
  }
};
const stoppedCases = [
  ['a failed probe', () => createSpawnAnswer({ status: GIT_FAILURE_EXIT, stderr: BAD_INDEX }), BAD_INDEX_PATTERN],
  ['bare repository', ({ commandArguments }) => commandArguments[OPTION_INDEX] === TOP_LEVEL ? createSpawnAnswer({ status: GIT_FAILURE_EXIT, stderr: NO_WORK_TREE }) : undefined, /work tree/i],
];

describe('readWorkTree and checkLinkedWorkTree answer the location that git reports', () => {
  for (const state of [MAIN, LINKED]) {
    it(`readWorkTree names the main path for a ${state} work tree`, testWorkTree(({ readWorkTree }, context) => {
      const identity = createIdentity(context, state);
      const { calls, seams } = createGitSeams(identity.root, answerIdentity(identity));
      assert.deepEqual(readWorkTree(identity.root, seams), { state, main: identity.main });
      assertGitCalls(calls, identity.root);
    }));
  }

  it('readWorkTree answers none for an actual not-a-repository exit', testWorkTree(({ readWorkTree }, context) => {
    const root = createRoot(context);
    const { seams } = createGitSeams(root, createNoRepositoryAnswer);
    assert.deepEqual(readWorkTree(root, seams), { state: NONE });
  }));

  for (const [label, reply, cause] of stoppedCases) {
    it(`readWorkTree stops on ${label}`, testWorkTree(({ readWorkTree }, context) => {
      const identity = createIdentity(context, MAIN);
      const { seams } = createGitSeams(identity.root, (call) => reply(call) ?? answerIdentity(identity)(call));
      const answer = readWorkTree(identity.root, seams);
      assertStop(answer, { file: identity.root, cause });
    }));
  }

  for (const state of [NONE, MAIN, LINKED]) {
    it(`checkLinkedWorkTree answers for a ${state} location`, testWorkTree(({ checkLinkedWorkTree }, context) => {
      const identity = createIdentity(context, state);
      const reply = state === NONE ? createNoRepositoryAnswer : answerIdentity(identity);
      const { seams } = createGitSeams(identity.root, reply);
      const stop = checkLinkedWorkTree(identity.root, seams);
      if (state !== LINKED) return assert.equal(stop, undefined);
      assert.ok(stop.includes(identity.root), stop);
      assert.ok(stop.includes(identity.main), stop);
      assert.match(stop, MAIN_WORK_TREE_PATTERN);
    }));
  }

  it('checkWorkTreePlace names the root and an unknown work-tree state', testWorkTree(({ checkWorkTreePlace }, context) => {
    const root = createRoot(context);
    const stop = checkWorkTreePlace({ root, seams: { readWorkTree: () => ({ state: UNKNOWN_STATE }) } });
    assert.ok(stop.includes(root), stop);
    assert.ok(stop.endsWith(` ${UNKNOWN_STATE}`), stop);
  }));

  it('checkLinkedWorkTree relays the work-tree query stop', testWorkTree(({ checkLinkedWorkTree }, context) => {
    const root = createRoot(context);
    const { seams } = createGitSeams(root, () => createSpawnAnswer({ status: GIT_FAILURE_EXIT, stderr: BAD_INDEX }));
    assert.match(checkLinkedWorkTree(root, seams), BAD_INDEX_PATTERN);
  }));
});

describe('querySuppressionsIgnored asks git and names failed answers', () => {
  for (const [status, expected] of [[IGNORED_EXIT, true], [NOT_IGNORED_EXIT, false]]) {
    it(`querySuppressionsIgnored answers ${expected} at exit ${status}`, testWorkTree(({ querySuppressionsIgnored }, context) => {
      const root = createRoot(context);
      const { calls, seams } = createGitSeams(root, () => createSpawnAnswer({ status }));
      const env = { ...seams.env, GIT_DIR: FOREIGN_GIT, GIT_WORK_TREE: FOREIGN_TREE };
      assert.equal(querySuppressionsIgnored(root, { ...seams, env }), expected);
      assert.equal(calls.length, ONE_QUERY);
      assertGitCalls(calls, root);
      assert.deepEqual(calls[FIRST_INDEX].commandArguments, CHECK_IGNORE);
      assert.equal(calls[FIRST_INDEX].options.env.GIT_DIR, undefined);
      assert.equal(calls[FIRST_INDEX].options.env.GIT_WORK_TREE, undefined);
      assert.equal(calls[FIRST_INDEX].options.env.LC_ALL, C_LOCALE);
    }));
  }

  for (const [label, reply, cause] of [[SPAWN_ERROR_LABEL, createFailedSpawn(ACCESS_ERROR), accessErrorPattern], ['synchronous spawn throw', refuseAccess, accessErrorPattern], ['exit 2 with stderr', () => createSpawnAnswer({ status: QUERY_FAILURE_EXIT, stderr: BAD_INDEX }), QUERY_FAILURE_PATTERN]]) {
    it(`querySuppressionsIgnored stops on ${label}`, testWorkTree(({ querySuppressionsIgnored }, context) => {
      const root = createRoot(context);
      const { seams } = createGitSeams(root, reply);
      assert.throws(() => querySuppressionsIgnored(root, seams), (error) => {
        assert.ok(error.message.includes(checkIgnoreCommand), error.message);
        assertNamedCause(error.message, { file: SUPPRESSIONS_PATH, cause });
        return true;
      });
    }));
  }
});
