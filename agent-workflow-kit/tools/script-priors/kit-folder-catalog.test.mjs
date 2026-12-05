import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPriorBody } from '../../../scripts/testing/flat-release.mjs';
import { SPEC_STORE_INDEX } from '../../references/scripts/shared/index.mjs';
import { ensureScripts } from '../distribution-files/index.mjs';
import { ensureSpecs } from '../ensure-specs.mjs';
import { KIT_SCRIPTS_DIR, PACKAGE_JSON_REL, readDeployedScripts } from '../node-evidence.mjs';
import { KIT_FOLDER_PRIORS } from './kit-folder-catalog.mjs';
import { digestOf } from './classify.mjs';
import { KIT_PACKAGE, deriveKitFolderSet, judgeKitFolderCatalog, readReleaseViews } from './release-check/index.mjs';

const START_COMMIT = '2292ebeb8bb2e79f51529f02816e8082c44c9d10';
const ROW_KEYS = Object.freeze(['path', 'sha256']);
const STRING_TYPE = 'string';
const SHA256_PATTERN = /^[0-9a-f]{64}$/;
const RUN_PATH = 'run.mjs';
const ARCHIVE_PATH = 'archives/archive-caps.mjs';
const INSTALLER_PATH = 'git-hooks/install-git-hooks.mjs';
const INSTALLER_PRIOR = Object.freeze({ file: 'install-git-hooks.mjs', firstShipped: '8.3.0' });
const MISSING_GIT_LOCATION = 'no-such-git-location';
const REFRESHED_TOKEN = 'refreshed';
const PRIOR_LINE = 'matches a body an earlier release shipped — refreshed to the bundled one';
const CUSTOM_LINE = 'differs from every body this kit knows it shipped — replaced by the bundled body; an edit meant to last goes in the local hook file scripts/pre-commit.local, which the commit hook runs first';
const TEMPORARY_PREFIX = 'kit-folder-catalog-';
const PROJECT_PACKAGE = '{"name":"fixture"}\n';
const STORE_BODY = '---\nkind: index\n---\n# Fixture\n';
const CURRENT_STORE_ANSWER = Object.freeze({ status: 0, stdout: 'already-current\n', stderr: '' });
const LINE_SEPARATOR = '\n';

const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url));
const kitRoot = join(repositoryRoot, KIT_PACKAGE);
const missingGitLocation = join(repositoryRoot, MISSING_GIT_LOCATION);
// The environment a commit hook hands down: were any of these reached, git would read no repository at all.
const hookEnvironment = Object.freeze({
  GIT_DIR: missingGitLocation, GIT_WORK_TREE: missingGitLocation, GIT_COMMON_DIR: missingGitLocation,
  GIT_INDEX_FILE: missingGitLocation, git_dir: missingGitLocation,
});
const readViews = () => readReleaseViews({ root: repositoryRoot, environment: hookEnvironment });
const readStartBody = (path) => readViews().readCommit(START_COMMIT).readBody({ packageFolder: KIT_PACKAGE, path });
const readInstallerBody = () => readPriorBody(INSTALLER_PRIOR);
const readBundledBody = (entry) => readFileSync(join(kitRoot, entry.bundled));

const writeProjectBody = (file, body) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, body);
};

const makeProject = (context, { path, body }) => {
  const projectRoot = mkdtempSync(join(tmpdir(), TEMPORARY_PREFIX));
  context.after(() => rmSync(projectRoot, { recursive: true, force: true }));
  writeProjectBody(join(projectRoot, PACKAGE_JSON_REL), PROJECT_PACKAGE);
  writeProjectBody(join(projectRoot, SPEC_STORE_INDEX), STORE_BODY);
  for (const entry of readDeployedScripts()) {
    writeProjectBody(join(projectRoot, entry.deployed), entry.path === path ? body : readBundledBody(entry));
  }
  return projectRoot;
};

const runSpecs = (projectRoot) => ensureSpecs({ cwd: projectRoot, kitRoot });
const runScripts = (projectRoot) => ensureScripts({ cwd: projectRoot, kitRoot, deps: { spawnSync: () => CURRENT_STORE_ANSWER } });

it('spec:script-priors/S4 — the kit-folder catalog holds distinct frozen path and sha256 rows', () => {
  assert.ok(Array.isArray(KIT_FOLDER_PRIORS));
  assert.ok(Object.isFrozen(KIT_FOLDER_PRIORS));
  const pairs = new Set();
  for (const row of KIT_FOLDER_PRIORS) {
    assert.ok(Object.isFrozen(row));
    assert.deepEqual(new Set(Reflect.ownKeys(row)), new Set(ROW_KEYS));
    assert.equal(typeof row.path, STRING_TYPE);
    assert.equal(typeof row.sha256, STRING_TYPE);
    assert.match(row.sha256, SHA256_PATTERN);
    const pair = JSON.stringify([row.path, row.sha256]);
    assert.ok(!pairs.has(pair), `Duplicate catalog pair: ${pair}`);
    pairs.add(pair);
  }
});

it('spec:script-priors/S7 — the catalog equals the release set of this repository', () => {
  const derived = deriveKitFolderSet({ startCommit: START_COMMIT, views: readViews() });
  const { lines } = judgeKitFolderCatalog({ rows: KIT_FOLDER_PRIORS, derived });
  assert.deepEqual(lines, [], lines.join(LINE_SEPARATOR));
});

describe('spec:script-priors/S8 — real ops classify deployed bodies using the default catalog', () => {
  const cases = [
    { name: 'specs refreshes the kit 21.0.0 command as shipped', path: RUN_PATH, readBody: readStartBody, run: runSpecs, line: PRIOR_LINE },
    { name: 'scripts refreshes the kit 21.0.0 archiver as shipped', path: ARCHIVE_PATH, readBody: readStartBody, run: runScripts, line: PRIOR_LINE },
    { name: 'scripts replaces the 8.3.0 installer as an edit', path: INSTALLER_PATH, readBody: readInstallerBody, run: runScripts, line: CUSTOM_LINE },
  ];

  for (const { name, path, readBody, run, line } of cases) {
    it(name, (context) => {
      const body = readBody(path);
      assert.ok(Buffer.isBuffer(body), 'The body must be an undecoded Buffer, without U+FFFD substitution');
      const entry = readDeployedScripts().find((candidate) => candidate.path === path);
      assert.ok(entry, `Not a deployed manifest path: ${path}`);
      const bundledDigest = digestOf(readBundledBody(entry));
      assert.notEqual(digestOf(body), bundledDigest, `The earlier body must differ from the bundle: ${path}`);
      const projectRoot = makeProject(context, { path, body });
      const deployedPath = `${KIT_SCRIPTS_DIR}/${path}`;
      const outcome = run(projectRoot);
      assert.deepEqual(outcome.lines.filter((candidate) => candidate.startsWith(`${deployedPath}:`)),
        [`${deployedPath}: ${line}`], outcome.lines.join(LINE_SEPARATOR));
      assert.equal(outcome.token, REFRESHED_TOKEN, outcome.lines.join(LINE_SEPARATOR));
      assert.equal(digestOf(readFileSync(join(projectRoot, deployedPath))), bundledDigest);
    });
  }
});
