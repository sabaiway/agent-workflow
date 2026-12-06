import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FORBIDDEN_FILES = ['validate.mjs', 'schema.md', 'inject-methodology.mjs', 'release-scan.mjs'];
const FORBIDDEN_DIRECTORIES = ['tools', 'manifest'];
const IGNORED_DIRECTORIES = ['node_modules', '.git'];
const EXPECTED_TARBALL = [
  'CHANGELOG.md',
  'LICENSE',
  'README.md',
  'SKILL.md',
  'bin/install.mjs',
  'capability.json',
  'package.json',
  'references/autonomy-slot.md',
  'references/methodology-slot.md',
  'references/orchestration-slot.md',
  'references/orchestration.md',
  'references/planning.md',
  'references/procedures.md',
  'references/rules/lens.md',
  'references/specs.md',
];

const listEntries = (directory) => readdirSync(directory, { withFileTypes: true })
  .filter((entry) => !IGNORED_DIRECTORIES.includes(entry.name))
  .flatMap((entry) => {
    const path = join(directory, entry.name);
    const item = { name: entry.name, path, directory: entry.isDirectory() };
    return item.directory ? [item, ...listEntries(path)] : [item];
  });

const pack = () => {
  const cacheDirectory = mkdtempSync(join(tmpdir(), 'pack-cache-'));
  try {
    return spawnSync('npm', [
      'pack', '--dry-run', '--json', '--cache', cacheDirectory,
      '--update-notifier=false', '--audit=false', '--fund=false',
    ], { cwd: root, encoding: 'utf8' });
  } finally {
    rmSync(cacheDirectory, { recursive: true, force: true });
  }
};

describe('engine package content — DAG guard', () => {
  const entries = listEntries(root);

  it('ships no family-wide tooling files', () => {
    const leaks = entries.filter((entry) => !entry.directory && FORBIDDEN_FILES.includes(entry.name));
    assert.deepEqual(leaks.map((entry) => entry.path), []);
  });

  it('has no tools/ or manifest/ directory', () => {
    const leaks = entries.filter((entry) => entry.directory && FORBIDDEN_DIRECTORIES.includes(entry.name));
    assert.deepEqual(leaks.map((entry) => entry.path), []);
  });

  it('does ship its own capability.json', () => {
    assert.ok(entries.some((entry) => !entry.directory && entry.path === join(root, 'capability.json')));
  });

  it('npm pack ships exactly the expected payload and no test files', () => {
    const answer = pack();
    assert.equal(answer.status, 0, 'npm pack failed: ' + answer.stderr);
    const parsed = JSON.parse(answer.stdout);
    const packageListing = Array.isArray(parsed) ? parsed[0] : Object.values(parsed)[0];
    const packedPaths = packageListing.files.map((entry) => entry.path).sort();
    assert.deepEqual(packedPaths.filter((path) => path.endsWith('.test.mjs')), [], 'no test file may ship in the tarball');
    assert.deepEqual(packedPaths, [...EXPECTED_TARBALL].sort(), 'the published tarball drifted from the expected payload');
  });
});
