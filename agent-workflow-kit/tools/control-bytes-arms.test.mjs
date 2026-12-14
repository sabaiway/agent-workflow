// control-bytes-arms.test.mjs — the refusal arms the main suites reach through no real filesystem
// state (first-pass-quality plan 1, the changed-line coverage obligation): gitQuery's synchronous
// throw, an index mode naming no readable kind, an untracked lstat failure, and enumerateIndex's
// own spawn throw (past the location check). A separate file so no red-proof-bound suite moves.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { lstatSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { main } from './control-bytes.mjs';
import { enumerateIndex } from './source-size-scope.mjs';
import { SOURCE_SIZE_STOP } from './source-size-refusal.mjs';
import { makeRepository, skipWithoutGit } from '../../scripts/testing/hostile-git/index.mjs';

const withRepo = (body) => {
  const r = makeRepository('arms');
  try {
    return body(r);
  } finally {
    r.remove();
  }
};
const text = (result) => result.lines.join('\n');

describe('control-bytes — the refusal arms behind injected seams', { skip: skipWithoutGit }, () => {
  it('a git query that throws synchronously (past the location probes) refuses with the message escaped', () => withRepo((r) => {
    const spawn = (cmd, args, opts) => {
      if (args[0] === 'ls-files' && args[1] === '-s') throw new Error('bo\x01om');
      return spawnSync(cmd, args, opts);
    };
    const result = main(['--check'], { cwd: r.workingDirectory, env: r.environment, spawn });
    assert.equal(result.code, 1);
    assert.match(text(result), /^\.: git ls-files -s -z threw synchronously \(bo\\u\{1\}om\)$/mu);
  }));
  it('an index mode naming no readable kind refuses by the mode', () => withRepo((r) => {
    const record = Buffer.from(`000000 ${'a'.repeat(40)} 0\tweird\0`);
    const spawn = (cmd, args, opts) => (args[0] === 'ls-files' && args[1] === '-s'
      ? { status: 0, stdout: record, stderr: Buffer.alloc(0) }
      : spawnSync(cmd, args, opts));
    const result = main(['--check'], { cwd: r.workingDirectory, env: r.environment, spawn });
    assert.equal(result.code, 1);
    assert.match(text(result), /^weird: unreadable \(index mode 000000 names no readable kind\)$/mu);
  }));
  it('an untracked path whose lstat fails is unreadable (EACCES) or absent (ENOENT), each by name', () => withRepo((r) => {
    r.writeFile('locked.txt', 'x\n');
    r.writeFile('gone.txt', 'y\n');
    const lie = (code) => { throw Object.assign(new Error(code), { code }); };
    const lstat = (path) => {
      if (String(path).endsWith('locked.txt')) lie('EACCES');
      if (String(path).endsWith('gone.txt')) lie('ENOENT');
      return lstatSync(path);
    };
    const result = main(['--check'], { cwd: r.workingDirectory, env: r.environment, io: { lstat } });
    assert.equal(result.code, 1);
    assert.match(text(result), /^locked\.txt: unreadable \(EACCES\)$/mu);
    assert.match(text(result), /^gone\.txt: absent \(git named it/mu);
  }));
});

describe('enumerateIndex — the enumeration spawn throw past the location check', { skip: skipWithoutGit }, () => {
  it('a spawn that throws only on ls-files refuses in the enumeration-error class naming the message', () => withRepo((r) => {
    const spawn = (cmd, args, opts) => {
      if (args[0] === 'ls-files') throw new Error('boom');
      return spawnSync(cmd, args, { ...opts, env: opts.env ?? r.environment });
    };
    assert.throws(
      () => enumerateIndex(r.workingDirectory, { spawn, env: r.environment }),
      (err) => err.code === SOURCE_SIZE_STOP && err.exitCode === 2 && /could not be enumerated .*boom/u.test(err.message),
    );
  }));
});
