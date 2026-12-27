// Shared fixture module for the core-evidence suites and for the suites of its consumers commit-guard and run-gates.
import { after } from 'node:test';
import { mkdtempSync, writeFileSync, rmSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeFixtureGit } from '../../scripts/testing/fixture-git.mjs';
import { initializeRepositoryWithIdentity } from '../../scripts/testing/repository-builders/index.mjs';

// ── hermetic fixtures (the family idiom: mkdtemp repo + a clean AW_-stripped env) ─────────────────

export const fixtureEnv = (extra = {}) => {
  const env = { ...process.env };
  for (const name of Object.keys(env)) if (name.startsWith('AW_')) delete env[name];
  return { ...env, ...extra };
};

const spawnFixtureGit = (root, commandArguments) =>
  makeFixtureGit({ environment: fixtureEnv(), home: root }).checkGit(commandArguments, root);

export const gitInit = (root) => {
  const runGit = (...commandArguments) => spawnFixtureGit(root, commandArguments);
  initializeRepositoryWithIdentity((commandArguments) => runGit(...commandArguments), root);
  return runGit;
};

// Every makeRepo starts from the SAME committed base — built once, cloned per test (a per-test
// `git init`+commit dominated this suite's wall).
const REPO_TEMPLATE = (() => {
  const dir = mkdtempSync(join(tmpdir(), 'core-evidence-template-'));
  const g = gitInit(dir);
  writeFileSync(join(dir, 'base.txt'), 'base\n');
  g('add', '-A');
  g('commit', '-qm', 'base');
  return dir;
})();
after(() => rmSync(REPO_TEMPLATE, { recursive: true, force: true }));

export const makeRepo = () => {
  const root = mkdtempSync(join(tmpdir(), 'core-evidence-'));
  cpSync(REPO_TEMPLATE, root, { recursive: true });
  return { root, runGit: (...commandArguments) => spawnFixtureGit(root, commandArguments) };
};

export const headOf = (root) => spawnFixtureGit(root, ['rev-parse', 'HEAD']).stdout.trim();
export const storeOf = (root) => join(root, '.git', 'agent-workflow-core-evidence.jsonl');
const DAMAGED_HEAD_BYTES = 'ref: refs/heads/no..branch\n';
export const damageHead = (root) => writeFileSync(join(root, '.git', 'HEAD'), DAMAGED_HEAD_BYTES);
export const makeBranchUnborn = (root) => {
  spawnFixtureGit(root, ['--git-dir', join(root, '.git'), 'update-ref', '-d', 'HEAD']);
  return null;
};

export const validRedProof = (over = {}) => ({
  schema: 1, kind: 'red-proof', testId: 'lib.test.mjs#red case', file: 'lib.test.mjs',
  fileHash: 'a'.repeat(64), runs: 3, reds: 3, base: 'b'.repeat(40), fingerprint: 'c'.repeat(64),
  timestamp: '2026-07-16T00:00:00Z', ...over,
});
export const validDegrade = (over = {}) => ({
  schema: 1, kind: 'degrade', backend: 'agy', reason: 'oversized diff — headless permission lane missing',
  fingerprint: 'c'.repeat(64), timestamp: '2026-07-16T00:00:00Z', ...over,
});
