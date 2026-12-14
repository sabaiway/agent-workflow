// core-evidence-hostile.test.mjs — the fingerprint payload and the working state under every
// hostile-git fixture (first-pass-quality plan 1). Red-first on the measured classes: a redirected
// location (null, never another repository's bytes), a throwing runner (null, never a raw stack),
// the duplicated unmerged path. GREEN classes are pinned, not fixed; the remaining classes pin
// the hardened diff domain.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { computeFingerprintPayload, computeTreeFingerprint, computeWorkingState } from './core-evidence-tree.mjs';
import { runRedProof } from './core-evidence-store.mjs';
import { GIT_MAX_BUFFER } from './git-env.mjs';
import { fixtures, skipWithoutGit } from '../../scripts/testing/hostile-git/index.mjs';

// The consumers' seams: the runGit shape (args, dir, input, env) plus the ambient env the location
// is judged under — a consumer's spawns and its location check must read the SAME env.
const runnerUnder = (env) => (args, dir, input, override) => spawnSync('git', args, { cwd: dir, input, env: override ?? env, maxBuffer: GIT_MAX_BUFFER, windowsHide: true });
const under = (env) => ({ runGit: runnerUnder(env), env });
const withFixture = (build, body) => {
  const f = build();
  try {
    return body(f);
  } finally {
    f.remove();
  }
};
// process.env is the AMBIENT env the default runner reads; a test that sets a variable there
// restores it in `finally`, and node:test runs a file's tests one at a time.
const withAmbient = (vars, body) => {
  const saved = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  Object.assign(process.env, vars);
  try {
    return body();
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
};

describe('core-evidence under hostile git — RED-first classes', { skip: skipWithoutGit }, () => {
  it('a redirected GIT_DIR in the AMBIENT env: the payload, the fingerprint and the working state are null, never another repository\'s bytes', () => withFixture(fixtures.redirectedGitDir, (f) => {
    withAmbient({ GIT_DIR: f.environment.GIT_DIR }, () => {
      assert.equal(computeFingerprintPayload(f.workingDirectory), null);
      assert.equal(computeTreeFingerprint(f.workingDirectory), null);
      assert.equal(computeWorkingState(f.workingDirectory), null);
    });
  }));
  it('a redirected GIT_DIR through the seams: the payload and the working state are null', () => withFixture(fixtures.redirectedGitDir, (f) => {
    assert.equal(computeFingerprintPayload(f.workingDirectory, under(f.environment)), null);
    assert.equal(computeWorkingState(f.workingDirectory, under(f.environment)), null);
  }));
  it('a throwing runner: the payload and the working state are null, never a raw stack', () => withFixture(fixtures.workTree, (f) => {
    const { runGit } = fixtures.throwingRunner();
    assert.equal(computeFingerprintPayload(f.workingDirectory, { runGit, env: f.environment }), null);
    assert.equal(computeWorkingState(f.workingDirectory, { runGit, env: f.environment }), null);
  }));
  it('an unmerged index: unstagedPaths names the conflicted path ONCE', () => withFixture(fixtures.unmerged, (f) => {
    const state = computeWorkingState(f.workingDirectory, under(f.environment));
    assert.notEqual(state, null);
    assert.deepEqual(state.unstagedPaths, [f.path]);
    assert.equal(state.stagedDirty, true, 'the conflicted index is dirty');
  }));
  it('runRedProof under a redirected AMBIENT env refuses BEFORE any observation runs — the fingerprint stop, never the resolver', () => withFixture(fixtures.redirectedGitDir, (f) => {
    withAmbient({ GIT_DIR: f.environment.GIT_DIR }, () => {
      assert.throws(() => runRedProof({ cwd: f.workingDirectory, testId: 'no-such.test.mjs#never runs' }), /cannot compute the tree fingerprint/u, 'the pre-run stop fires before probeBound could even report the file unresolvable');
    });
  }));
  it('a poisoned HOST moves the answer under its own env and none under the hermetic env — the seams carry the env', () => withFixture(fixtures.poisonedHost, (f) => {
    const payloadUnder = (env) => computeFingerprintPayload(f.workingDirectory, under(env));
    assert.ok(payloadUnder(f.environment).toString('utf8').includes(`untracked:${f.path}\n`), 'the hermetic env sees the untracked file');
    assert.equal(payloadUnder(f.poisonedEnvironment).toString('utf8').includes(`untracked:${f.path}\n`), false, 'the host excludes file hides it — the poison is real');
  }));
});

describe('core-evidence under hostile git — GREEN classes pinned, not fixed', { skip: skipWithoutGit }, () => {
  const payloadUnder = (f) => computeFingerprintPayload(f.workingDirectory, under(f.environment));
  it('status.showUntrackedFiles=no: the untracked file still rides the payload (ls-files --others, never status)', () => withFixture(fixtures.showUntrackedNo, (f) => {
    assert.ok(payloadUnder(f).toString('utf8').includes(`untracked:${f.path}\n`));
  }));
  it('core.autocrlf=true with a CRLF blob: the tree is clean and the payload is stable across runs', () => withFixture(fixtures.autocrlf, (f) => {
    assert.equal(payloadUnder(f).length, 0, 'a clean tree emits no bytes');
    assert.ok(payloadUnder(f).equals(payloadUnder(f)));
  }));
  it('a held index.lock: the read-only payload and working state still answer', () => withFixture(fixtures.heldIndexLock, (f) => {
    assert.notEqual(payloadUnder(f), null);
    assert.deepEqual(computeWorkingState(f.workingDirectory, under(f.environment)).unstagedPaths, []);
  }));
  it('a partially written file: the payload carries the bytes as they are', () => withFixture(fixtures.partialWrite, (f) => {
    const payload = payloadUnder(f);
    assert.notEqual(payload, null);
    assert.ok(payload.toString('latin1').includes(`--- a/${f.path}`));
  }));
  it('a stopped git am: the comparison is unchanged (the sequencer refusal is release-run\'s)', () => withFixture(fixtures.stoppedAm, (f) => withFixture(fixtures.workTree, (plain) => {
    assert.ok(payloadUnder(f).equals(payloadUnder(plain)), 'the same clean comparison as a repository with no sequencer state');
  })));
  it('a conflicted merge: the fingerprint answers and the working state is dirty', () => withFixture(fixtures.unmerged, (f) => {
    assert.match(computeTreeFingerprint(f.workingDirectory, under(f.environment)), /^[0-9a-f]{64}$/u);
    assert.equal(computeWorkingState(f.workingDirectory, under(f.environment)).stagedDirty, true);
  }));
  it('a hook-shaped env agrees and passes: the payload answers under it', () => withFixture(fixtures.hookShapedEnv, (f) => {
    assert.notEqual(payloadUnder(f), null);
  }));
});

describe('core-evidence under hostile git — hardened diff domain', { skip: skipWithoutGit }, () => {
  it('textconv cannot erase staged bytes: two different staged contents hash differently', () => withFixture(fixtures.textconv, (f) => {
    const first = computeTreeFingerprint(f.workingDirectory, under(f.environment));
    f.repository.writeFile(f.path, 'v3\n');
    f.repository.checkGit(['add', f.path]);
    const second = computeTreeFingerprint(f.workingDirectory, under(f.environment));
    assert.notEqual(first, second, '--no-textconv keeps v2 distinct from v3');
  }));
  it('diff.ignoreSubmodules=all cannot hide a staged gitlink from the fingerprint payload', () => withFixture(fixtures.ignoreSubmodulesAll, (f) => {
    const payload = computeFingerprintPayload(f.workingDirectory, under(f.environment));
    assert.match(payload.toString('utf8'), /diff --git a\/sub b\/sub[\s\S]*Subproject commit/u);
    const withGitlink = computeTreeFingerprint(f.workingDirectory, under(f.environment));
    f.repository.checkGit(['reset', '-q', '--', 'sub']);
    f.repository.checkGit(['reset', '-q', '--hard', 'HEAD~1'], { workingDirectory: join(f.workingDirectory, 'sub') });
    assert.notEqual(withGitlink, computeTreeFingerprint(f.workingDirectory, under(f.environment)), '--ignore-submodules=none keeps the staged gitlink in the payload');
    assert.equal(computeFingerprintPayload(f.workingDirectory, under(f.environment)).toString('utf8').includes('Subproject commit'), false);
    assert.equal(computeWorkingState(f.workingDirectory, under(f.environment)).stagedDirty, true, 'the visible change is still staged');
    assert.ok(f.repository.runGit(['diff', '--cached', '--name-only', '--ignore-submodules=none']).stdout.toString('utf8').includes('f.txt'));
  }));
});
