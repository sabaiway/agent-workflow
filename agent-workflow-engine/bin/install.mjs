#!/usr/bin/env node
import { readFile, mkdir, readdir, copyFile, lstat, readlink, symlink, rename } from 'node:fs/promises';
import { constants, existsSync, lstatSync, realpathSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname, join, resolve, relative, sep, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const ENGINE_NAME = 'agent-workflow-engine';
const PACKAGE_NAME = '@sabaiway/' + ENGINE_NAME;
const PREFIX = '[' + ENGINE_NAME + ']';
const PACKAGE_FILE = 'package.json';
const SKILL_FILE = 'SKILL.md';
const CAPABILITY_FILE = 'capability.json';
const UTF8 = 'utf8';
const DEFAULT_TARGET = '.claude/skills/' + ENGINE_NAME;
const TARGET_ENVIRONMENT_KEY = 'AGENT_WORKFLOW_ENGINE_DIR';
const TEST_SUFFIX = '.test.mjs';
const DIRECTORY_FLAG = '--dir';
const HELP_FLAGS = ['--help', '-h'];
const VERSION_FLAGS = ['--version', '-v'];
const DOWNGRADE_FLAG = '--allow-downgrade';
const MISSING_PATH = 'ENOENT';
const PARENT_SEGMENT = '..';
const HOME_ALIAS = '~';
const SUCCESS = 0;
const FAILURE = 1;
const VERSION_RELATION = { older: -1, same: 0, newer: 1 };
const PAYLOAD = [
  SKILL_FILE,
  'README.md',
  'CHANGELOG.md',
  'LICENSE',
  CAPABILITY_FILE,
  'references',
];
const UPDATE_COMMAND = 'npx ' + PACKAGE_NAME + '@latest init';
const PARTIAL_SUFFIX = '.partial';
const OWN_FOLDER_ADVICE = `install the engine into its own folder: the default ~/${DEFAULT_TARGET}, or another ${DIRECTORY_FLAG} <path>.`;
const OTHER_PACKAGE_CONSEQUENCE = `: this folder holds another package's install, so nothing was written; ${OWN_FOLDER_ADVICE}`;
const SINGLE_QUOTE = "'";
const STRING_TYPE = 'string';
const ESCAPED_SINGLE_QUOTE = "'\\''";
const VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const FLAG_MARK = '-';
const REJECTED = 'rejected';
const LINE_FEED = '\n';
const NOT_FOUND = -1;

export const tildify = (path, homeDirectory) => {
  if (path === homeDirectory) return HOME_ALIAS;
  if (path.startsWith(homeDirectory + sep)) return HOME_ALIAS + path.slice(homeDirectory.length);
  return path;
};

const parseSemver = (version) => {
  const match = typeof version === STRING_TYPE ?version.match(VERSION_PATTERN) : undefined;
  return match ? match.slice(1).map(BigInt) : undefined;
};

const readManifestObject = async (path) => {
  const manifestText = await readFile(path, UTF8).catch((error) => {
    throw new Error(`${PREFIX} cannot read ${path}: ${error.message}`);
  });
  try {
    return JSON.parse(manifestText);
  } catch (error) {
    throw new Error(`${PREFIX} cannot parse ${path}: ${error.message}`);
  }
};

const parseManifestVersion = (manifest, path) => {
  const version = manifest?.version;
  const versionParts = parseSemver(version);
  if (!versionParts) {
    throw new Error(`${PREFIX} invalid version in ${path}: expected semver, got ${JSON.stringify(version)}`);
  }
  return { name: manifest.name, version, versionParts };
};

const readManifest = async (path) => parseManifestVersion(await readManifestObject(path), path);

const readVersion = (packageRoot) => readManifest(resolve(packageRoot, PACKAGE_FILE));

const assertEngineManifest = ({ name }, { path, consequence = '' }) => {
  if (name !== ENGINE_NAME) throw new Error(`${PREFIX} ${path} names ${JSON.stringify(name)}, not ${ENGINE_NAME}${consequence}`);
};

const compareSemver = (installedParts, runnerParts) => {
  if (!installedParts) return undefined;
  const differingIndex = installedParts.findIndex((part, index) => part !== runnerParts[index]);
  if (differingIndex === NOT_FOUND) return VERSION_RELATION.same;
  return installedParts[differingIndex] < runnerParts[differingIndex]
    ? VERSION_RELATION.older : VERSION_RELATION.newer;
};

// lstat detects dangling symlinks, unlike existsSync.
const inspectPath = (path) => {
  try {
    return lstatSync(path);
  } catch (error) {
    if (error.code === MISSING_PATH) return undefined;
    throw error;
  }
};

const assertRegularFile = (entry, path) => {
  if (entry?.isFile() !== true) throw new Error(`${PREFIX} ${path} is not a regular file`);
};

const readRegularManifest = async (path) => {
  assertRegularFile(inspectPath(path), path);
  return readManifest(path);
};

// No manifest reads as a pre-manifest install, so no gate; any other unproven state refuses before a write.
const readInstalledObject = async (path) => {
  const entry = inspectPath(path);
  if (!entry) return undefined;
  assertRegularFile(entry, path);
  return readManifestObject(path);
};

const quoteForShell = (text) => SINGLE_QUOTE + text.replaceAll(SINGLE_QUOTE, ESCAPED_SINGLE_QUOTE) + SINGLE_QUOTE;

// A command printed for a target keeps it, so a target chosen by --dir or the environment is never left behind.
const composeTargetCommand = (target) => `${UPDATE_COMMAND} ${DIRECTORY_FLAG} ${quoteForShell(target)}`;

const composeRefusal = (error, advice) => new Error(`${error.message}\n  Refusing to install over it, nothing was written${advice}`);

const parseInstalledVersion = (manifest, { path, target }) => {
  try {
    return parseManifestVersion(manifest, path);
  } catch (error) {
    throw composeRefusal(error, `: remove it, then run:  ${composeTargetCommand(target)}`);
  }
};

// Ownership is settled before the version: only a manifest proven the engine's own is advised for removal.
const readInstalledVersion = async (target) => {
  const path = resolve(target, CAPABILITY_FILE);
  const unknownOwnerAdvice = `. If it is the engine's own, remove it, then run:  ${composeTargetCommand(target)}\n` +
    `  If it is another package's, ${OWN_FOLDER_ADVICE}`;
  const manifest = await readInstalledObject(path).catch((error) => {
    throw composeRefusal(error, unknownOwnerAdvice);
  });
  if (manifest === undefined) return undefined;
  if (typeof manifest?.name !== STRING_TYPE || !manifest.name) throw composeRefusal(new Error(`${PREFIX} ${path} names no package`), unknownOwnerAdvice);
  assertEngineManifest(manifest, { path, consequence: OTHER_PACKAGE_CONSEQUENCE });
  return parseInstalledVersion(manifest, { path, target });
};

const assertPackageManifest = async (packageRoot, version) => {
  const path = resolve(packageRoot, CAPABILITY_FILE);
  const manifest = await readRegularManifest(path);
  assertEngineManifest(manifest, { path });
  if (manifest.version !== version) {
    throw new Error(`${PREFIX} ${path} holds v${manifest.version}, but ${PACKAGE_FILE} holds v${version}`);
  }
};

export const assertContainedRealPath = (root, destination) => {
  const relativePath = relative(root, destination);
  if (relativePath === PARENT_SEGMENT || relativePath.startsWith(PARENT_SEGMENT + sep) || isAbsolute(relativePath)) {
    throw new Error(`${PREFIX} refusing to write outside the target dir: ${destination}`);
  }
  if (inspectPath(root)?.isSymbolicLink()) {
    throw new Error(`${PREFIX} refusing to install into a symlinked target dir: ${root}`);
  }
  const walk = (parent, part) => {
    const current = join(parent, part);
    if (inspectPath(current)?.isSymbolicLink()) {
      throw new Error(`${PREFIX} refusing to write through a symlink at ${current} (would escape ${root}).`);
    }
    return current;
  };
  relativePath.split(sep).filter(Boolean).reduce(walk, root);
};

const settleAll = async (operations) => {
  const outcomes = await Promise.allSettled(operations);
  const failures = outcomes.filter((outcome) => outcome.status === REJECTED).map((outcome) => outcome.reason);
  if (failures.length === 0) return;
  throw failures.length === 1 ? failures[0] : new Error(failures.map((failure) => failure.message).join(LINE_FEED));
};

const copyRecursive = async ({ source, destination }, root) => {
  if (source.endsWith(TEST_SUFFIX)) return;
  assertContainedRealPath(root, destination);
  const status = await lstat(source);
  if (status.isSymbolicLink()) {
    if (existsSync(destination)) return;
    await symlink(await readlink(source), destination);
    return;
  }
  if (status.isDirectory()) {
    await mkdir(destination, { recursive: true });
    const entries = await readdir(source);
    await settleAll(entries.map((entry) => copyRecursive({
      source: join(source, entry), destination: join(destination, entry),
    }, root)));
    return;
  }
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(source, destination);
};

const readDirectoryArgument = (commandArguments) => {
  const flagIndexes = commandArguments.flatMap((argument, index) => (argument === DIRECTORY_FLAG ? [index] : []));
  if (flagIndexes.length === 0) return undefined;
  if (flagIndexes.length > 1) throw new Error(`${PREFIX} ${DIRECTORY_FLAG} is given ${flagIndexes.length} times; give it once.`);
  const directory = commandArguments[flagIndexes[0] + 1];
  if (!directory || directory.startsWith(FLAG_MARK)) {
    throw new Error(`${PREFIX} ${DIRECTORY_FLAG} needs a path after it, got ${JSON.stringify(directory ?? '')}.`);
  }
  return directory;
};

const parseArguments = (commandArguments) => ({
  help: HELP_FLAGS.some((flag) => commandArguments.includes(flag)),
  version: VERSION_FLAGS.some((flag) => commandArguments.includes(flag)),
  allowDowngrade: commandArguments.includes(DOWNGRADE_FLAG),
  directory: readDirectoryArgument(commandArguments),
});

const resolveTarget = (directory, { environment, homeDirectory }) => {
  if (directory) return resolve(directory);
  if (environment[TARGET_ENVIRONMENT_KEY]) return resolve(environment[TARGET_ENVIRONMENT_KEY]);
  return resolve(homeDirectory, DEFAULT_TARGET);
};

const composeHelp = (version) => `${ENGINE_NAME} ${version}

Usage:
  ${UPDATE_COMMAND} [--dir <path>] [--allow-downgrade]
  npx ${PACKAGE_NAME} --version
  npx ${PACKAGE_NAME} --help

Installs/refreshes the methodology canon at ~/${DEFAULT_TARGET}
  (override with --dir <path> or ${TARGET_ENVIRONMENT_KEY}). init is additive —
  it never deletes your files and never writes through a symlink. If the installed
  canon is newer than the version you ran, init refuses (no network — it compares the
  version on disk) and points you at @latest; --allow-downgrade overrides that refusal.

The engine is the methodology canon the family kit builds on — it is content, not a
project deploy and not a model-invoked skill, so there is nothing to run inside an agent.
Re-run this command to update the installed canon:
  ${UPDATE_COMMAND}`;

const assertPayload = (packageRoot) => {
  const missingEntries = PAYLOAD.filter((entry) => !existsSync(resolve(packageRoot, entry)));
  if (missingEntries.includes(SKILL_FILE)) {
    throw new Error(`${PREFIX} package payload missing in ${packageRoot} (no SKILL.md) — corrupt install?`);
  }
  if (missingEntries.length > 0) {
    throw new Error(`${PREFIX} package payload incomplete in ${packageRoot} — missing: ${missingEntries.join(', ')}`);
  }
};

const assertUpgradeAllowed = ({ installedVersion, version, comparison, target }, allowDowngrade) => {
  if (comparison === VERSION_RELATION.newer && !allowDowngrade) {
    throw new Error(
      `${PREFIX} refusing to downgrade: the installed canon is v${installedVersion}, but ` +
        `this runner is the OLDER v${version}.\n` +
        '  The cause is most often the npx cache serving a stale build. To get the newest canon, bypass the cache:\n' +
        `    ${composeTargetCommand(target)}\n` +
        `  (or pass --allow-downgrade to overwrite the newer install with v${version} anyway).`,
    );
  }
};

const chooseInstallVerb = (comparison) => {
  if (comparison === VERSION_RELATION.same) return 'refreshed the already-current canon';
  if (comparison === VERSION_RELATION.newer) return 'downgraded the canon to';
  if (comparison === VERSION_RELATION.older) return 'updated the canon to';
  return 'installed';
};

const composeInstallOutput = ({ version, comparison, displayTarget }) => {
  const heading = `${PREFIX} ${chooseInstallVerb(comparison)} v${version} -> ${displayTarget}\n`;
  const note = comparison === VERSION_RELATION.same
    ? `${PREFIX} note: the canon was already v${version} — the copy still ran, restoring ` +
        'any locally modified or deleted canon file to this version\'s packaged contents. If you ' +
        'expected a NEWER version, invoke the @latest tag explicitly:\n' +
        `    ${UPDATE_COMMAND}\n`
    : '';
  return heading + note + `
This installed the methodology canon at ${displayTarget}. The engine is content the
family kit builds on — there is nothing to run inside an agent.
To update it later, re-run:  ${UPDATE_COMMAND}\n`;
};

const copyEntry = (packageRoot, target) => (entry) => copyRecursive({
  source: resolve(packageRoot, entry), destination: resolve(target, entry),
}, target);

// A new uniquely named copy beside it, then a rename: a failed write leaves the previous manifest whole, never
// truncated or removed; a failed rename leaves that copy in place, named by the rename's own error.
const replaceManifest = async (packageRoot, target) => {
  const destination = resolve(target, CAPABILITY_FILE);
  const temporary = `${destination}.${randomUUID()}${PARTIAL_SUFFIX}`;
  assertContainedRealPath(target, temporary);
  assertContainedRealPath(target, destination);
  await copyFile(resolve(packageRoot, CAPABILITY_FILE), temporary, constants.COPYFILE_EXCL);
  await rename(temporary, destination);
};

// The manifest goes first and alone: a failed write of it must leave no newer canon behind an older version.
const installPayload = async (packageRoot, target) => {
  await mkdir(target, { recursive: true });
  await replaceManifest(packageRoot, target);
  await settleAll(PAYLOAD.filter((entry) => entry !== CAPABILITY_FILE).map(copyEntry(packageRoot, target)));
};

const installCanon = async ({ parsedArguments, version, versionParts }, context) => {
  const { packageRoot, homeDirectory } = context;
  assertPayload(packageRoot);
  await assertPackageManifest(packageRoot, version);
  const target = resolveTarget(parsedArguments.directory, context);
  const displayTarget = tildify(target, homeDirectory);
  if (inspectPath(target)?.isSymbolicLink()) {
    throw new Error(`${PREFIX} target dir is a symlink — refusing to write through it: ${displayTarget}`);
  }
  const installed = await readInstalledVersion(target);
  const comparison = compareSemver(installed?.versionParts, versionParts);
  assertUpgradeAllowed({ installedVersion: installed?.version, version, comparison, target }, parsedArguments.allowDowngrade);
  await installPayload(packageRoot, target);
  return composeInstallOutput({ version, comparison, displayTarget });
};

const executeInstaller = async (commandArguments, context) => {
  const { version, versionParts } = await readVersion(context.packageRoot);
  const parsedArguments = parseArguments(commandArguments);
  if (parsedArguments.help) return composeHelp(version) + LINE_FEED;
  if (parsedArguments.version) return version + LINE_FEED;
  return installCanon({ parsedArguments, version, versionParts }, context);
};

export const runInstaller = async (commandArguments, context) => {
  try {
    const stdout = await executeInstaller(commandArguments, context);
    return { code: SUCCESS, stdout, stderr: '' };
  } catch (error) {
    return { code: FAILURE, stdout: '', stderr: error.message + LINE_FEED };
  }
};

// npx invokes the bin through a symlink; compare real paths.
const isDirectRun = (invokedPath) => {
  if (!invokedPath || !inspectPath(invokedPath)) return false;
  return realpathSync(invokedPath) === realpathSync(fileURLToPath(import.meta.url));
};

if (isDirectRun(process.argv[1])) {
  const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), PARENT_SEGMENT);
  const { code, stdout, stderr } = await runInstaller(process.argv.slice(2), {
    packageRoot, environment: process.env, homeDirectory: homedir(),
  });
  process.stdout.write(stdout);
  process.stderr.write(stderr);
  process.exitCode = code;
}
