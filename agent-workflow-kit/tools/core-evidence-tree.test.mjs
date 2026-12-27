import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, lstatSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isBinaryFile, computeFingerprintPayload } from './core-evidence-tree.mjs';
import { makeRepo, gitInit, headOf, fixtureEnv } from './core-evidence-harness.test.mjs';

// spec:core-evidence/S1
describe('review-domain primitives — the defensive arms of the canonical payload walk', () => {
  it('isBinaryFile: NUL bytes → binary; text → false; an unreadable read (EISDIR) → false via the catch', () => {
    const dir = mkdtempSync(join(tmpdir(), 'core-evidence-bin-'));
    writeFileSync(join(dir, 'bin.dat'), Buffer.from([0x61, 0x00, 0x62]));
    writeFileSync(join(dir, 'text.txt'), 'plain text\n');
    assert.equal(isBinaryFile(join(dir, 'bin.dat')), true);
    assert.equal(isBinaryFile(join(dir, 'text.txt')), false);
    assert.equal(isBinaryFile(dir), false, 'a directory read fails (EISDIR) — the fail-safe arm reads as text');
    rmSync(dir, { recursive: true, force: true });
  });

  it('computeFingerprintPayload: a THROWING lstat keeps the path as a name-only nonregular note (vanished path)', () => {
    const { root } = makeRepo();
    writeFileSync(join(root, 'ghosty.txt'), 'untracked\n');
    const throwingLstat = (p) => {
      if (p.endsWith('ghosty.txt')) throw new Error('vanished');
      return lstatSync(p);
    };
    const payload = computeFingerprintPayload(root, { lstat: throwingLstat });
    assert.match(payload.toString('utf8'), /untracked-nonregular:ghosty\.txt/);
    rmSync(root, { recursive: true, force: true });
  });

  it('computeFingerprintPayload: a lying symlink stat whose readlink fails rides as "-> ?" (never a crash)', () => {
    const { root } = makeRepo();
    writeFileSync(join(root, 'fake-link.txt'), 'a regular file the stat calls a symlink\n');
    const lyingLstat = (p) => {
      const real = lstatSync(p);
      if (!p.endsWith('fake-link.txt')) return real;
      return { ...real, isFile: () => false, isSymbolicLink: () => true, isCharacterDevice: () => false, isBlockDevice: () => false, isFIFO: () => false, isSocket: () => false, isDirectory: () => false };
    };
    const payload = computeFingerprintPayload(root, { lstat: lyingLstat });
    assert.match(payload.toString('utf8'), /untracked-symlink:fake-link\.txt -> \?/);
    rmSync(root, { recursive: true, force: true });
  });
});

const HEAD_QUERY = 'rev-parse --verify --quiet HEAD';
const BRANCH_QUERY = 'symbolic-ref --quiet HEAD';
const sha256Commit = 'a'.repeat(64);

const buildGitAnswer = (ending) => ({ status: 0, signal: null, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0), ...ending });
const buildSpawnError = (code) => Object.assign(new Error(`spawnSync git ${code}`), { code });
const answerBranchName = () => buildGitAnswer({ stdout: Buffer.from('refs/heads/main\n') });
const arrangeAnswers = ({ answerHead, answerBranch = answerBranchName }) => () => {
  const answers = { [HEAD_QUERY]: answerHead, [BRANCH_QUERY]: answerBranch };
  return { root: tmpdir(), runGit: (commandArguments) => answers[commandArguments.join(' ')]() };
};

const registerRemoval = (context, root) => context.after(() => rmSync(root, { recursive: true, force: true }));
const arrangeCommit = (context) => {
  const { root } = makeRepo();
  registerRemoval(context, root);
  return { root };
};
const arrangeUnbornBranch = (context) => {
  const root = mkdtempSync(join(tmpdir(), 'core-evidence-unborn-'));
  registerRemoval(context, root);
  gitInit(root);
  return { root };
};
const arrangeDamagedBranch = (context) => {
  const { root, runGit: runRepoGit } = makeRepo();
  registerRemoval(context, root);
  const branchQuery = runRepoGit('symbolic-ref', '--short', 'HEAD');
  const branch = branchQuery.stdout.trim();
  writeFileSync(join(root, '.git', 'refs', 'heads', branch), 'garbage\n');
  return { root };
};

const headAnswerRows = [
  {
    name: 'a commit answers its sha, where code that finds every HEAD unborn answers null',
    arrange: arrangeCommit,
    buildExpected: (root) => ({ state: 'commit', base: headOf(root) }),
  },
  {
    name: 'a 64-hex answer is a commit, where code that knows only 40-hex shas calls it unreadable',
    arrange: arrangeAnswers({ answerHead: () => buildGitAnswer({ stdout: Buffer.from(`${sha256Commit}\n`) }) }),
    buildExpected: () => ({ state: 'commit', base: sha256Commit }),
  },
  {
    name: 'a branch with no commit is unborn, where code that takes every failed rev-parse for damage calls it unreadable',
    arrange: arrangeUnbornBranch,
    buildExpected: () => ({ state: 'unborn', base: null }),
  },
  {
    name: 'a branch file holding garbage is unreadable, where code that takes every failed rev-parse for a branch with no commit answers null',
    arrange: arrangeDamagedBranch,
    causeParts: ['symbolic-ref', '128'],
  },
  {
    name: 'a git that cannot start (ENOENT) is unreadable, where code that asks only the branch query next answers null',
    arrange: arrangeAnswers({ answerHead: () => buildGitAnswer({ error: buildSpawnError('ENOENT'), status: null, stdout: null }) }),
    causeParts: ['rev-parse', 'ENOENT'],
  },
  {
    name: 'a spawn error beside exit 1 (EACCES) is unreadable, where code that reads the exit before the error answers null',
    arrange: arrangeAnswers({ answerHead: () => buildGitAnswer({ error: buildSpawnError('EACCES'), status: 1 }) }),
    causeParts: ['rev-parse', 'EACCES'],
  },
  {
    name: 'an output over the ceiling beside exit 0 (maxBuffer) is unreadable, where code that reads only the exit answers the sha',
    arrange: arrangeAnswers({ answerHead: () => buildGitAnswer({ error: buildSpawnError('ENOBUFS'), stdout: Buffer.from(`${sha256Commit}\n`) }) }),
    causeParts: ['rev-parse', 'ENOBUFS'],
  },
  {
    name: 'a git ended by a signal is unreadable, where code that takes a missing exit for a miss answers null',
    arrange: arrangeAnswers({ answerHead: () => buildGitAnswer({ status: null, signal: 'SIGKILL' }) }),
    causeParts: ['rev-parse', 'SIGKILL'],
  },
  {
    name: 'a seam that throws is unreadable, where code with no guard throws',
    arrange: arrangeAnswers({ answerHead: () => { throw new Error('the runner refused'); } }),
    causeParts: ['rev-parse', 'the runner refused'],
  },
  {
    name: 'another exit (128) is unreadable, where code that takes any failing exit for a miss answers null',
    arrange: arrangeAnswers({ answerHead: () => buildGitAnswer({ status: 128 }) }),
    causeParts: ['rev-parse', '128'],
  },
  {
    name: 'an exit 0 with an empty answer is unreadable, where code that trusts the exit answers an empty sha',
    arrange: arrangeAnswers({ answerHead: () => buildGitAnswer({}) }),
    causeParts: ['rev-parse', 'no commit sha'],
  },
  {
    name: 'an exit 0 with 41 hex characters is unreadable, where code that looks for a sha inside the text answers it',
    arrange: arrangeAnswers({ answerHead: () => buildGitAnswer({ stdout: Buffer.from(`${'a'.repeat(41)}\n`) }) }),
    causeParts: ['rev-parse', 'no commit sha'],
  },
  {
    name: 'a branch query ended by a signal is unreadable, where code that asks only for a failing exit answers null',
    arrange: arrangeAnswers({
      answerHead: () => buildGitAnswer({ status: 1 }),
      answerBranch: () => buildGitAnswer({ status: null, signal: 'SIGKILL' }),
    }),
    causeParts: ['symbolic-ref', 'SIGKILL'],
  },
  {
    name: 'a branch query with a spawn error beside exit 0 (EPERM) is unreadable, where code that reads only its exit answers null',
    arrange: arrangeAnswers({
      answerHead: () => buildGitAnswer({ status: 1 }),
      answerBranch: () => buildGitAnswer({ error: buildSpawnError('EPERM') }),
    }),
    causeParts: ['symbolic-ref', 'EPERM'],
  },
];

describe('spec:core-evidence/S8 readHeadCommit says which commit HEAD names', () => {
  for (const { name, arrange, buildExpected = () => ({ state: 'unreadable' }), causeParts = [] } of headAnswerRows) {
    it(name, async (context) => {
      const { readHeadCommit } = await import('./core-evidence-tree.mjs');
      const { root, runGit } = arrange(context);
      const { cause, ...answer } = readHeadCommit(root, { runGit, env: fixtureEnv() });
      assert.deepEqual(answer, buildExpected(root));
      assert.equal(typeof cause, causeParts.length > 0 ? 'string' : 'undefined');
      assert.deepEqual(causeParts.filter((part) => !cause.includes(part)), [], `the cause names the query and how it ended: ${cause}`);
    });
  }

  it("git gets the caller's folder and env, and no env where the caller hands none, where code with a default of its own hands over process.env", async () => {
    const { readHeadCommit } = await import('./core-evidence-tree.mjs');
    const calls = [];
    const env = { HEAD_READER_CALLER: 'the caller' };
    const runGit = (...call) => {
      const [commandArguments, folder, , callEnv] = call;
      calls.push({ query: commandArguments.join(' '), folder, env: callEnv });
      return buildGitAnswer({ stdout: Buffer.from(`${sha256Commit}\n`) });
    };
    readHeadCommit('/caller/folder', { runGit, env });
    readHeadCommit('/caller/folder', { runGit, env: undefined });
    assert.deepEqual(calls, [
      { query: HEAD_QUERY, folder: '/caller/folder', env: { HEAD_READER_CALLER: 'the caller' } },
      { query: HEAD_QUERY, folder: '/caller/folder', env: undefined },
    ]);
  });
});
