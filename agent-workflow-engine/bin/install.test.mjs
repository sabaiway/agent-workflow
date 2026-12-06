import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, mkdir, symlink, readdir, readFile, readlink, writeFile, cp, chmod, rename } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { assertContainedRealPath, runInstaller, tildify } from './install.mjs';

const INSTALLER_MODULE = './install.mjs';
const SKILLS_DIRECTORY = 'skills';
const CHILD_NAME = 'child';
const FRONTMATTER_FENCE = '---';
const LINE_FEED = '\n';
const STRING_TYPE = 'string';
const NO_WRITE_MESSAGE = 'refusal must write nothing';
const installerPath = fileURLToPath(new URL(INSTALLER_MODULE, import.meta.url));
const engineRoot = dirname(dirname(installerPath));
const UTF8 = 'utf8';
const DIGEST_ALGORITHM = 'sha256';
const SKILL_FILE = 'SKILL.md';
const PACKAGE_FILE = 'package.json';
const ENGINE_NAME = 'agent-workflow-engine';
const SKILL_NAME_LINE = 'name: ' + ENGINE_NAME;
const TARGET_NAME = 'target';
const HOME_NAME = 'home';
const CONTAIN_ROOT_NAME = 'aw-contain-root';
const REFERENCES_DIRECTORY = 'references';
const PACKAGE_DIRECTORY = 'package';
const DEFAULT_TARGET_PARTS = ['.claude', SKILLS_DIRECTORY, ENGINE_NAME];
const TEST_FILE_SUFFIX = '.test.mjs';
const CAPABILITY_FILE = 'capability.json';
const TARGET_ENVIRONMENT_KEY = 'AGENT_WORKFLOW_ENGINE_DIR';
const IMPORT_MARK = 'IMPORT_OK';
const LINK_AT_ROOT = 'root';
const OUTSIDE_NAME = 'outside';
const LINKED_ENTRY = 'linked.md';
const KEPT_ENTRY = 'kept.md';
const KEPT_TEXT = 'kept';
const INSTALLER_WORDS = Object.freeze({
  init: 'init', directory: '--dir', help: '--help', version: '--version', allowDowngrade: '--allow-downgrade',
});
const NEWER_VERSION = '99.0.0';
const OLDER_VERSION = '0.0.1';
const LICENSE_FILE = 'LICENSE';
const README_FILE = 'README.md';
const SENTINEL_TEXT = 'sentinel';
const READ_ONLY_DIRECTORY_MODE = 0o555;
const WRITABLE_DIRECTORY_MODE = 0o755;
const UNSEARCHABLE_MODE = 0o600;
const REAL_SUFFIX = '.real';
const PARTIAL_SUFFIX = '.partial';
const ROOT_USER = 0;
const rootSkip = { skip: process.getuid?.() === ROOT_USER ? 'root reads and writes through any file mode' : false };
const QUOTED_NAME = "it's";
const OTHER_PACKAGE_NAME = 'agent-workflow-kit';
const OTHER_PACKAGE_PATTERN = /agent-workflow-kit/;
const MANIFEST_PATTERN = /capability\.json/;
const RECOVERY_PATTERN = /remove it, then run: +npx @sabaiway\/agent-workflow-engine@latest init/;
const UNKNOWN_OWNER_ADVICE = /If it is the engine's own, remove it[^]*If it is another package's, install the engine into its own folder/;
const ENGINE_OWNER_ADVICE = /nothing was written: remove it, then run/;
const LATEST_PATTERN = /@latest/;
const UPDATED_PATTERN = /updated the canon to/;
const DOWNGRADE_PATTERN = /downgrade/i;
const PAYLOAD = [
  SKILL_FILE, CAPABILITY_FILE, LICENSE_FILE, README_FILE, 'CHANGELOG.md',
  'references/planning.md', 'references/methodology-slot.md', 'references/orchestration.md',
  'references/orchestration-slot.md', 'references/autonomy-slot.md', 'references/procedures.md',
  'references/specs.md', 'references/rules/lens.md',
];
const INVALID_VERSION_CAUSE = /(?:invalid|empty|unreadable|unparseable|missing)[^.]*version|version[^.]*?(?:invalid|empty|not|cannot|unreadable|unparseable|semver|must|expected)|semver/i;
const packageFailures = [
  { name: 'unreadable package.json', manifest: undefined, cause: /read|EISDIR/i },
  { name: 'malformed package.json', manifest: '{', cause: /parse|syntax|unexpected|expected property/i },
  { name: 'empty version', manifest: '{"version":""}', cause: INVALID_VERSION_CAUSE },
  { name: 'non-semver version', manifest: '{"version":"x"}', cause: INVALID_VERSION_CAUSE },
  { name: 'missing version', manifest: '{}', cause: INVALID_VERSION_CAUSE },
  { name: 'non-string version', manifest: '{"version":123}', cause: INVALID_VERSION_CAUSE },
  { name: 'version with a trailing suffix', manifest: '{"version":"1.2.3junk"}', cause: INVALID_VERSION_CAUSE },
  { name: 'prerelease version', manifest: '{"version":"1.2.3-beta.1"}', cause: INVALID_VERSION_CAUSE },
  { name: 'version with a leading zero', manifest: '{"version":"01.2.3"}', cause: INVALID_VERSION_CAUSE },
  { name: 'version with two parts', manifest: '{"version":"1.2"}', cause: INVALID_VERSION_CAUSE },
  { name: 'version with a leading space', manifest: '{"version":" 1.2.3"}', cause: INVALID_VERSION_CAUSE },
  { name: 'version with a trailing line break', manifest: '{"version":"1.2.3\\n"}', cause: INVALID_VERSION_CAUSE },
];
const PRECISE_RUNNER_VERSION = '9007199254740992.0.0';
const PRECISE_INSTALLED_VERSION = '9007199254740993.0.0';
const directoryFailures = [
  { name: '--dir with no value', composeValues: () => [] },
  { name: '--dir with an empty value', composeValues: () => [''] },
  { name: '--dir followed by a flag', composeValues: () => [INSTALLER_WORDS.help] },
  { name: '--dir given twice', composeValues: (directory) => [join(directory, 'first'), INSTALLER_WORDS.directory, join(directory, 'second')] },
];
const SYMLINK_CASES = [
  { name: 'intermediate destination symlink', linkAt: REFERENCES_DIRECTORY, dangling: false },
  { name: 'dangling destination symlink', linkAt: REFERENCES_DIRECTORY, dangling: true },
  { name: 'file destination symlink', linkAt: LICENSE_FILE, dangling: false },
  { name: 'target root symlink', linkAt: LINK_AT_ROOT, dangling: false },
];
const packageCommands = [
  { name: INSTALLER_WORDS.init, commandArguments: [INSTALLER_WORDS.init] },
  { name: 'help', commandArguments: [INSTALLER_WORDS.help] },
  { name: 'version', commandArguments: [INSTALLER_WORDS.version] },
];
const composeManifest = (fields) => JSON.stringify({ name: ENGINE_NAME, ...fields });
const composeStampedSkill = (version) => [
  FRONTMATTER_FENCE, SKILL_NAME_LINE, 'metadata:', "  version: '" + version + "'", FRONTMATTER_FENCE, '# stamped', '',
].join(LINE_FEED);
const installedManifestFailures = [
  { name: 'that is a symlink', cause: /not a regular file/, advice: UNKNOWN_OWNER_ADVICE, lay: (path, outside) => writeFile(outside, composeManifest({ version: OLDER_VERSION })).then(() => symlink(outside, path)) },
  { name: 'that is a directory', cause: /not a regular file/, advice: UNKNOWN_OWNER_ADVICE, lay: (path) => mkdir(path) },
  { name: 'with unparseable text', cause: /cannot parse/, advice: UNKNOWN_OWNER_ADVICE, lay: (path) => writeFile(path, '{') },
  { name: 'naming no package', cause: /names no package/, advice: UNKNOWN_OWNER_ADVICE, lay: (path) => writeFile(path, JSON.stringify({ version: OLDER_VERSION })) },
  { name: 'with an empty name', cause: /names no package/, advice: UNKNOWN_OWNER_ADVICE, lay: (path) => writeFile(path, JSON.stringify({ name: '', version: OLDER_VERSION })) },
  { name: 'with no version', cause: INVALID_VERSION_CAUSE, advice: ENGINE_OWNER_ADVICE, lay: (path) => writeFile(path, composeManifest({})) },
  { name: 'with a two-part version', cause: INVALID_VERSION_CAUSE, advice: ENGINE_OWNER_ADVICE, lay: (path) => writeFile(path, composeManifest({ version: '1.2' })) },
];
const unsearchableManifest = { cause: /EACCES|permission denied/i, advice: UNKNOWN_OWNER_ADVICE, lay: (path) => chmod(dirname(path), UNSEARCHABLE_MODE) };
const otherPackageVersions = [
  { name: 'a plain version', version: OLDER_VERSION },
  { name: 'no version', version: undefined },
  { name: 'a prerelease version', version: '28.0.0-rc.1' },
];
const composeTargetFlag = (target) => "--dir '" + target + "'";
const versionSourceCases = [
  { name: 'no manifest and a newer SKILL.md stamp installs', manifestVersion: undefined, skillVersion: NEWER_VERSION, outcome: /installed v/ },
  { name: 'a newer manifest and an older SKILL.md stamp refuses the downgrade', manifestVersion: NEWER_VERSION, skillVersion: OLDER_VERSION, outcome: DOWNGRADE_PATTERN },
  { name: 'an older manifest and a newer SKILL.md stamp updates', manifestVersion: OLDER_VERSION, skillVersion: NEWER_VERSION, outcome: UPDATED_PATTERN },
];
const packageManifestFailures = [
  { name: 'at another version than package.json', cause: /v0\.0\.1/, lay: (path) => writeFile(path, composeManifest({ version: OLDER_VERSION })) },
  { name: 'naming another package', cause: OTHER_PACKAGE_PATTERN, lay: (path, version) => writeFile(path, JSON.stringify({ name: OTHER_PACKAGE_NAME, version })) },
  { name: 'that is a symlink', cause: /not a regular file/, lay: (path) => rename(path, path + REAL_SUFFIX).then(() => symlink(path + REAL_SUFFIX, path)) },
];

const makeDirectory = async (test) => {
  const directory = await mkdtemp(join(tmpdir(), 'aw-engine-install-'));
  test.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
};
const makeTarget = async (test, name = ENGINE_NAME) => {
  const directory = await makeDirectory(test);
  return { directory, target: join(directory, name) };
};
const installTo = (target, { flags = [], packageRoot = engineRoot } = {}) => runInstaller([INSTALLER_WORDS.init, INSTALLER_WORDS.directory, target, ...flags], {
  packageRoot, environment: {}, homeDirectory: dirname(target),
});
const runWire = (commandArguments) => spawnSync(process.execPath, commandArguments, { encoding: UTF8 });

const readInstalledManifest = async (target) => JSON.parse(await readFile(join(target, CAPABILITY_FILE), UTF8));
const setInstalledVersion = async (target, version) =>
  writeFile(join(target, CAPABILITY_FILE), JSON.stringify({ ...(await readInstalledManifest(target)), version }));
const getInstalledVersion = async (target) => (await readInstalledManifest(target)).version;
const readPackageVersion = async () => JSON.parse(await readFile(join(engineRoot, PACKAGE_FILE), UTF8)).version;
const assertInstalledPayload = async (target) => {
  for (const entry of PAYLOAD) assert.ok(existsSync(join(target, entry)), 'missing installed entry: ' + entry);
  assert.equal(existsSync(join(target, 'bin/install.mjs')), false, 'the npm wrapper must not be copied');
  const entries = await readdir(target, { recursive: true });
  assert.deepEqual(entries.filter((entry) => entry.endsWith(TEST_FILE_SUFFIX)), [], 'no test file may be installed');
};
const buildPackage = async (directory, { manifest, capability }) => {
  const packageRoot = join(directory, PACKAGE_DIRECTORY);
  await mkdir(packageRoot);
  await cp(join(engineRoot, REFERENCES_DIRECTORY), join(packageRoot, REFERENCES_DIRECTORY), { recursive: true });
  await Promise.all(PAYLOAD.filter((entry) => !entry.includes('/')).map((entry) => cp(join(engineRoot, entry), join(packageRoot, entry))));
  const manifestPath = join(packageRoot, PACKAGE_FILE);
  if (manifest === undefined) await mkdir(manifestPath);
  else await writeFile(manifestPath, manifest);
  if (capability !== undefined) await writeFile(join(packageRoot, CAPABILITY_FILE), capability);
  return packageRoot;
};
const listSourceTree = (entry) => readdirSync(join(engineRoot, entry), { recursive: true })
  .filter((path) => !path.endsWith(TEST_FILE_SUFFIX)).sort();
const assertEveryOtherEntrySettled = (target, linkAt) => {
  for (const entry of PAYLOAD.filter((path) => !path.startsWith(linkAt))) {
    assert.ok(existsSync(join(target, entry)), 'an entry was still being copied at return: ' + entry);
  }
  if (linkAt !== REFERENCES_DIRECTORY) {
    assert.deepEqual(readdirSync(join(target, REFERENCES_DIRECTORY), { recursive: true }).sort(), listSourceTree(REFERENCES_DIRECTORY));
  }
};
// Digests, not bytes: a failed comparison of whole file contents makes the assertion diff exhaust the host's memory.
const readTree = async (directory) => {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  const digests = await Promise.all(entries.map(async (entry) => {
    const path = join(entry.parentPath, entry.name);
    return [path, entry.isDirectory() ? 'directory' : createHash(DIGEST_ALGORITHM).update(await readFile(path)).digest('hex')];
  }));
  return Object.fromEntries(digests);
};
const runWithoutWrites = async ({ directory, packageRoot = engineRoot, commandArguments }) => {
  const context = { packageRoot, environment: { [TARGET_ENVIRONMENT_KEY]: join(directory, TARGET_NAME) }, homeDirectory: join(directory, HOME_NAME) };
  const treeBefore = await readTree(directory);
  const answer = await runInstaller(commandArguments, context);
  assert.notEqual(answer.code, 0);
  assert.deepEqual(await readTree(directory), treeBefore, NO_WRITE_MESSAGE);
  return answer;
};
const assertInvalidPackage = async (run, cause) => {
  const answer = await runWithoutWrites(run);
  assert.equal(typeof answer.code, 'number');
  assert.equal(typeof answer.stdout, STRING_TYPE);
  assert.equal(typeof answer.stderr, STRING_TYPE);
  const output = answer.stdout + answer.stderr;
  assert.match(output, /package\.json/i);
  assert.match(output, cause);
  assert.doesNotMatch(output, /\bunknown\b/i);
};
const installNewer = async (target) => {
  const answer = await installTo(target);
  assert.equal(answer.code, 0, answer.stderr);
  await setInstalledVersion(target, NEWER_VERSION);
};

describe('engine installer — payload and destination safety', () => {
  it('installs full payload without npm wrapper or test files', async (test) => {
    const { target } = await makeTarget(test);
    const answer = await installTo(target);
    assert.equal(answer.code, 0, answer.stderr);
    await assertInstalledPayload(target);
  });

  for (const { name, linkAt, dangling } of SYMLINK_CASES) {
    it('refuses ' + name + ' without writing through it, every other started copy settled at return', async (test) => {
      const { directory, target } = await makeTarget(test, TARGET_NAME);
      const outside = join(directory, OUTSIDE_NAME);
      if (!dangling) await mkdir(outside);
      if (linkAt !== LINK_AT_ROOT) await mkdir(target);
      await symlink(outside, linkAt === LINK_AT_ROOT ? target : join(target, linkAt));
      const answer = await installTo(target);
      if (linkAt !== LINK_AT_ROOT) assertEveryOtherEntrySettled(target, linkAt);
      assert.notEqual(answer.code, 0);
      assert.match(answer.stderr, /symlink/i);
      if (dangling) assert.equal(existsSync(outside), false);
      else assert.deepEqual(await readdir(outside), []);
    });
  }
});

describe('engine installer — never-downgrade gate', () => {
  it('same-version rerun states already current and repair, no cache accusation', async (test) => {
    const { target } = await makeTarget(test);
    const first = await installTo(target);
    assert.equal(first.code, 0, first.stderr);
    const again = await installTo(target);
    assert.equal(again.code, 0, again.stderr);
    assert.match(again.stdout, /refreshed the already-current canon v/);
    assert.match(again.stdout, /was already v/);
    assert.match(again.stdout, /expected a NEWER version/i);
    assert.match(again.stdout, LATEST_PATTERN);
    assert.doesNotMatch(again.stdout, /cache/i);
    assert.doesNotMatch(again.stdout, UPDATED_PATTERN);
  });

  it('refuses to downgrade and leaves the installed version untouched', async (test) => {
    const { target } = await makeTarget(test);
    await installNewer(target);
    const treeBefore = await readTree(target);
    const answer = await installTo(target);
    assert.notEqual(answer.code, 0);
    assert.match(answer.stderr, DOWNGRADE_PATTERN);
    assert.match(answer.stderr, LATEST_PATTERN);
    assert.ok(answer.stderr.includes(composeTargetFlag(target)), 'the update command must keep the chosen target');
    assert.match(answer.stderr, /most often the npx cache serving a stale build/);
    assert.equal(await getInstalledVersion(target), NEWER_VERSION);
    assert.deepEqual(await readTree(target), treeBefore, NO_WRITE_MESSAGE);
  });

  it('compares version parts exactly, so an installed part one above the runner beyond float precision refuses', async (test) => {
    const directory = await makeDirectory(test);
    const packageRoot = await buildPackage(directory, {
      manifest: JSON.stringify({ version: PRECISE_RUNNER_VERSION }), capability: composeManifest({ version: PRECISE_RUNNER_VERSION }),
    });
    const target = join(directory, ENGINE_NAME);
    assert.equal((await installTo(target, { packageRoot })).code, 0);
    await setInstalledVersion(target, PRECISE_INSTALLED_VERSION);
    const answer = await installTo(target, { packageRoot });
    assert.notEqual(answer.code, 0);
    assert.match(answer.stderr, DOWNGRADE_PATTERN);
    assert.equal(await getInstalledVersion(target), PRECISE_INSTALLED_VERSION);
  });

  it('--allow-downgrade overwrites with the runner version', async (test) => {
    const { target } = await makeTarget(test);
    await installNewer(target);
    const answer = await installTo(target, { flags: [INSTALLER_WORDS.allowDowngrade] });
    assert.equal(answer.code, 0, answer.stderr);
    assert.equal(await getInstalledVersion(target), await readPackageVersion());
    assert.match(answer.stdout, /downgraded the canon to v/);
  });

  it('replaces capability.json through a file beside it, first and alone, so a failed write keeps it and every other file', rootSkip, async (test) => {
    const { target } = await makeTarget(test);
    assert.equal((await installTo(target)).code, 0);
    await setInstalledVersion(target, OLDER_VERSION);
    await writeFile(join(target, README_FILE), SENTINEL_TEXT);
    await chmod(target, READ_ONLY_DIRECTORY_MODE);
    try {
      const answer = await installTo(target);
      assert.notEqual(answer.code, 0);
      assert.equal(await readFile(join(target, README_FILE), UTF8), SENTINEL_TEXT);
      assert.equal(await getInstalledVersion(target), OLDER_VERSION);
    } finally {
      await chmod(target, WRITABLE_DIRECTORY_MODE);
    }
  });

  it('keeps a file of the user that already sits where a partial manifest would go', async (test) => {
    const { target } = await makeTarget(test);
    await mkdir(target);
    await writeFile(join(target, CAPABILITY_FILE + PARTIAL_SUFFIX), SENTINEL_TEXT);
    assert.equal((await installTo(target)).code, 0);
    assert.equal(await readFile(join(target, CAPABILITY_FILE + PARTIAL_SUFFIX), UTF8), SENTINEL_TEXT);
  });

  for (const { name, manifestVersion, skillVersion, outcome } of versionSourceCases) {
    it('reads the installed version from capability.json, never SKILL.md: ' + name, async (test) => {
      const { target } = await makeTarget(test);
      await mkdir(target);
      await writeFile(join(target, SKILL_FILE), composeStampedSkill(skillVersion));
      if (manifestVersion !== undefined) await writeFile(join(target, CAPABILITY_FILE), composeManifest({ version: manifestVersion }));
      const answer = await installTo(target);
      assert.match(answer.stdout + answer.stderr, outcome);
    });
  }

  const installOverManifest = async (test, lay) => {
    const { directory, target } = await makeTarget(test, TARGET_NAME);
    await mkdir(target);
    await lay(join(target, CAPABILITY_FILE), join(directory, OUTSIDE_NAME));
    const answer = await runWithoutWrites({ directory, commandArguments: [INSTALLER_WORDS.init, INSTALLER_WORDS.allowDowngrade] });
    return { answer, target };
  };
  const assertInstalledManifestRefused = async (test, { lay, cause, advice }) => {
    const { answer, target } = await installOverManifest(test, lay);
    assert.match(answer.stderr, MANIFEST_PATTERN);
    assert.match(answer.stderr, cause);
    assert.match(answer.stderr, RECOVERY_PATTERN);
    assert.match(answer.stderr, advice);
    assert.ok(answer.stderr.includes(composeTargetFlag(target)), 'the recovery command must keep the chosen target');
  };
  for (const failure of installedManifestFailures) {
    it('an installed manifest ' + failure.name + ' refuses before any write, even with --allow-downgrade, naming its recovery', (test) =>
      assertInstalledManifestRefused(test, failure));
  }
  it('an installed manifest behind a folder that cannot be searched refuses before any write, naming its recovery', rootSkip, (test) =>
    assertInstalledManifestRefused(test, unsearchableManifest));

  for (const { name, version } of otherPackageVersions) {
    it("a folder holding another package's manifest with " + name + ' refuses before any write and never advises removing it', async (test) => {
      const { answer } = await installOverManifest(test, (path) => writeFile(path, JSON.stringify({ name: OTHER_PACKAGE_NAME, version })));
      assert.match(answer.stderr, OTHER_PACKAGE_PATTERN);
      assert.match(answer.stderr, /another package's install/);
      assert.doesNotMatch(answer.stderr, /remove it/);
    });
  }

  it('the downgrade refusal quotes a target holding a single quote for the shell', async (test) => {
    const { directory, target } = await makeTarget(test, QUOTED_NAME);
    await installNewer(target);
    const answer = await installTo(target);
    assert.notEqual(answer.code, 0);
    assert.ok(answer.stderr.includes("--dir '" + join(directory, 'it') + "'\\''s'"), answer.stderr);
  });
});

describe('engine installer — invalid package manifest', () => {
  const scenarios = packageFailures.flatMap((failure) => packageCommands.map((command) => ({ failure, command })));
  for (const { failure, command } of scenarios) {
    it(failure.name + ' stops ' + command.name + ' before writes', async (test) => {
      const directory = await makeDirectory(test);
      const packageRoot = await buildPackage(directory, { manifest: failure.manifest });
      await assertInvalidPackage({ directory, packageRoot, commandArguments: command.commandArguments }, failure.cause);
    });
  }
});

describe('engine installer — the package payload', () => {
  const buildValidPackage = async (directory) => buildPackage(directory, { manifest: await readFile(join(engineRoot, PACKAGE_FILE), UTF8) });
  for (const { name, lay, cause } of packageManifestFailures) {
    it('a package capability.json ' + name + ' stops init before any write', async (test) => {
      const directory = await makeDirectory(test);
      const packageRoot = await buildValidPackage(directory);
      await lay(join(packageRoot, CAPABILITY_FILE), await readPackageVersion());
      const answer = await runWithoutWrites({ directory, packageRoot, commandArguments: [INSTALLER_WORDS.init] });
      assert.match(answer.stderr, MANIFEST_PATTERN);
      assert.match(answer.stderr, cause);
    });
  }
  for (const { name, entry, cause } of [
    { name: 'a package with no SKILL.md', entry: SKILL_FILE, cause: /package payload missing[^\n]*no SKILL\.md/ },
    { name: 'a package with no capability.json', entry: CAPABILITY_FILE, cause: /package payload incomplete[^\n]*missing: capability\.json/ },
  ]) {
    it(name + ' stops init before any write, naming the entry', async (test) => {
      const directory = await makeDirectory(test);
      const packageRoot = await buildValidPackage(directory);
      await rm(join(packageRoot, entry));
      const target = join(directory, TARGET_NAME);
      const answer = await installTo(target, { packageRoot });
      assert.notEqual(answer.code, 0);
      assert.match(answer.stderr, cause);
      assert.equal(existsSync(target), false);
    });
  }

  it('a symlink in the package is installed as a symlink, and an entry already at its place is kept', async (test) => {
    const directory = await makeDirectory(test);
    const packageRoot = await buildValidPackage(directory);
    await symlink(SKILL_FILE, join(packageRoot, REFERENCES_DIRECTORY, LINKED_ENTRY));
    await symlink(SKILL_FILE, join(packageRoot, REFERENCES_DIRECTORY, KEPT_ENTRY));
    const target = join(directory, TARGET_NAME);
    await mkdir(join(target, REFERENCES_DIRECTORY), { recursive: true });
    await writeFile(join(target, REFERENCES_DIRECTORY, KEPT_ENTRY), KEPT_TEXT);
    const answer = await installTo(target, { packageRoot });
    assert.equal(answer.code, 0, answer.stderr);
    assert.equal(await readlink(join(target, REFERENCES_DIRECTORY, LINKED_ENTRY)), SKILL_FILE);
    assert.equal(await readFile(join(target, REFERENCES_DIRECTORY, KEPT_ENTRY), UTF8), KEPT_TEXT);
  });
});

describe('engine installer — the --dir value', () => {
  for (const { name, composeValues } of directoryFailures) {
    it(name + ' is refused by name before any write', async (test) => {
      const directory = await makeDirectory(test);
      const commandArguments = [INSTALLER_WORDS.init, INSTALLER_WORDS.directory, ...composeValues(directory)];
      const answer = await runWithoutWrites({ directory, commandArguments });
      assert.match(answer.stderr, /--dir/);
    });
  }
});

describe('engine installer — explicit context', () => {
  it('homeDirectory, environment and --dir choose the target in increasing priority', async (test) => {
    const directory = await makeDirectory(test);
    const homeDirectory = join(directory, HOME_NAME);
    const environmentTarget = join(directory, 'environment');
    const explicitTarget = join(directory, 'explicit');
    const defaultTarget = join(homeDirectory, ...DEFAULT_TARGET_PARTS);
    const context = { packageRoot: engineRoot, environment: {}, homeDirectory };
    const overridden = { ...context, environment: { [TARGET_ENVIRONMENT_KEY]: environmentTarget } };
    const scenarios = [
      { commandArguments: [INSTALLER_WORDS.init], context, target: defaultTarget },
      { commandArguments: [INSTALLER_WORDS.init], context: overridden, target: environmentTarget },
      { commandArguments: [INSTALLER_WORDS.init, INSTALLER_WORDS.directory, explicitTarget], context: overridden, target: explicitTarget },
    ];
    for (const scenario of scenarios) {
      assert.equal(existsSync(join(scenario.target, SKILL_FILE)), false);
      const answer = await runInstaller(scenario.commandArguments, scenario.context);
      assert.equal(answer.code, 0, answer.stderr);
      assert.ok(existsSync(join(scenario.target, SKILL_FILE)));
      if (scenario.target === defaultTarget) assert.match(answer.stdout, /~[\\/]\.claude[\\/]skills[\\/]agent-workflow-engine/);
    }
  });
});

describe('engine installer — Issue-004 helper regressions', () => {
  it('assertContainedRealPath accepts a contained child literally named "..foo"', () => {
    const root = join(tmpdir(), CONTAIN_ROOT_NAME);
    assert.doesNotThrow(() => assertContainedRealPath(root, join(root, '..foo')));
  });

  it('assertContainedRealPath rejects a true parent escape', () => {
    const root = join(tmpdir(), CONTAIN_ROOT_NAME);
    assert.throws(() => assertContainedRealPath(root, join(root, '..', 'escape')), /outside the target dir/);
  });

  it('assertContainedRealPath rejects a symlinked root', async (test) => {
    const directory = await makeDirectory(test);
    const root = join(directory, LINK_AT_ROOT);
    const outside = join(directory, OUTSIDE_NAME);
    await mkdir(outside);
    await symlink(outside, root);
    assert.throws(() => assertContainedRealPath(root, join(root, SKILL_FILE)), /symlinked target dir/);
  });

  it('tildify collapses only a leading home directory, never a middle occurrence', () => {
    const homeDirectory = join(tmpdir(), 'test-home');
    assert.equal(tildify(join(homeDirectory, SKILLS_DIRECTORY, CHILD_NAME), homeDirectory), join('~', SKILLS_DIRECTORY, CHILD_NAME));
    const middlePath = sep + 'other' + homeDirectory + sep + CHILD_NAME;
    assert.equal(tildify(middlePath, homeDirectory), middlePath);
  });
});

describe('engine installer — command wires', () => {
  it('--help wire prints usage', () => {
    const answer = runWire([installerPath, INSTALLER_WORDS.help]);
    assert.equal(answer.status, 0, answer.stderr);
    assert.match(answer.stdout, /Usage:/);
  });

  it('--version wire prints the package version', async () => {
    const answer = runWire([installerPath, INSTALLER_WORDS.version]);
    assert.equal(answer.status, 0, answer.stderr);
    assert.equal(answer.stdout.trim(), await readPackageVersion());
  });

  it('init --dir wire installs the payload without tests', async (test) => {
    const { target } = await makeTarget(test);
    const answer = runWire([installerPath, INSTALLER_WORDS.init, INSTALLER_WORDS.directory, target]);
    assert.equal(answer.status, 0, answer.stderr);
    await assertInstalledPayload(target);
  });

  it('importing install.mjs runs nothing', () => {
    const url = JSON.stringify(pathToFileURL(installerPath).href);
    const answer = runWire(['--input-type=module', '-e', 'import(' + url + ').then(() => console.log(' + JSON.stringify(IMPORT_MARK) + '));']);
    assert.equal(answer.status, 0, answer.stderr);
    assert.equal(answer.stdout.trim(), IMPORT_MARK);
    assert.equal(answer.stderr, '');
  });
});
