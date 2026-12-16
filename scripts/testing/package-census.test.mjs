import assert from 'node:assert/strict';
import { spawnSync as spawnSynchronously } from 'node:child_process';
import {
  chmodSync as changeMode, cpSync as copyTree, existsSync as pathExists, lstatSync as inspectPath,
  lutimesSync as setLinkTimes, mkdirSync as makeDirectory, readdirSync as readDirectory,
  symlinkSync as makeSymbolicLink, unlinkSync as removeFile, utimesSync as setPathTimes, writeFileSync as writeFile,
} from 'node:fs';
import { join, posix as portablePath } from 'node:path';
import { after, describe, it as test } from 'node:test';
import { fileURLToPath as getFilePath } from 'node:url';
import { FAMILY_DIRS as packageDirectories } from '../release/version-sync.mjs';
import { compareCensus, main as runCensus, takeCensus } from './package-census.mjs';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from './process-text/index.mjs';
import { GIT_IGNORE_FILE, makeTemporaryDirectory, removeDirectory } from './repository-builders/index.mjs';

const SCENARIO = 'spec:fixture-isolation/S10';
const SUITE_TITLE = 'the package census classifies changes and reports command outcomes';
const CLASSIFICATION_PREFIX = 'compareCensus classifies ';
const ADDED_FILE_TITLE = 'an added file';
const REMOVED_FILE_TITLE = 'a removed file';
const CHANGED_FILE_TITLE = 'a changed file';
const FILE_BECOMES_DIRECTORY_TITLE = 'a file turned into a directory';
const MODE_CHANGE_TITLE = 'a mode change';
const SAME_CONTENT_TITLE = 'a same-content rewrite';
const IGNORED_FILE_TITLE = 'an added ignored file';
const DEPENDENCY_FILE_TITLE = 'a file under node_modules';
const NESTED_TRANSIENT_TITLE = 'a file created and removed in an existing subdirectory';
const PACKAGE_TRANSIENT_TITLE = 'a file created and removed directly in the package directory';
const NEW_DIRECTORY_TITLE = 'a new directory with a file';
const ABSENT_PACKAGE_TITLE = 'a package directory made where it was absent';
const BAD_ARGUMENTS_TITLE = 'main refuses four malformed argument lists';
const ROOT_FILE_TITLE = 'main reports ENOTDIR without running the command for a root file';
const OUTSIDE_WRITES_TITLE = 'CLI allows writes to a package copy and .test-repos';
const UNCHANGED_STATUS_TITLE = 'CLI preserves command status 7 for an unchanged tree';
const REJECTED_CHANGES_TITLE = 'CLI reports added, removed and changed paths and exits 1';

const FIXTURE_INSTANT = '2000-01-01T00:00:00.000Z';
const REWRITE_INSTANT = '2000-01-02T00:00:00.000Z';
const MILLISECONDS_PER_SECOND = 1000;
const ORIGINAL_MODE = 0o644;
const CHANGED_MODE = 0o600;
const ORIGINAL_FILE = 'file.txt';
const ADDED_FILE = 'added.txt';
const IGNORED_FILE = 'ignored.txt';
const SYMBOLIC_LINK = 'link';
const DEPENDENCY_DIRECTORY = 'node_modules';
const NESTED_DIRECTORY = 'nested';
const NEW_DIRECTORY = 'new';
const TRANSIENT_FILE = 'transient.txt';
const OUTSIDE_COPY_DIRECTORY = 'copy';
const PACKAGE_COPY_DIRECTORY = 'package';
const TEST_REPOSITORIES_DIRECTORY = '.test-repos';
const EXCLUDED_FILE = 'fixture.txt';
const ROOT_FILE = 'not-a-directory';
const COMMAND_MARKER = 'command-ran';
const ORIGINAL_CONTENT = 'original';
const NESTED_CONTENT = 'nested';
const DEPENDENCY_CONTENT = 'dependency';
const ADDED_CONTENT = 'new';
const CHANGED_CONTENT = 'changed';
const IGNORED_CONTENT = 'ignored';
const TRANSIENT_CONTENT = 'temporary';
const EXCLUDED_CONTENT = 'fixture';
const ROOT_FILE_CONTENT = 'file';
const MARKER_CONTENT = 'ran';
const ignoreFileText = `${IGNORED_FILE}${LINE_FEED}${DEPENDENCY_DIRECTORY}${portablePath.sep}${LINE_FEED}`;
const nestedFilePath = portablePath.join(NESTED_DIRECTORY, ORIGINAL_FILE);
const dependencyFilePath = portablePath.join(DEPENDENCY_DIRECTORY, ORIGINAL_FILE);
const addedDependencyPath = portablePath.join(DEPENDENCY_DIRECTORY, ADDED_FILE);
const nestedTransientPath = portablePath.join(NESTED_DIRECTORY, TRANSIENT_FILE);
const newFilePath = portablePath.join(NEW_DIRECTORY, ORIGINAL_FILE);
const PACKAGE_ROOT_PATH = '';
const NO_PATHS = Object.freeze([]);
const EMPTY_DIFFERENCES = Object.freeze({ added: NO_PATHS, removed: NO_PATHS, changed: NO_PATHS });
const COPY_OPTIONS = Object.freeze({ recursive: true, preserveTimestamps: true, verbatimSymlinks: true });

const CENSUS_SCRIPT = './package-census.mjs';
const ROOT_OPTION = '--root';
const COMMAND_SEPARATOR = '--';
const EVALUATE_OPTION = '-e';
const UNKNOWN_ARGUMENT = 'x';
const UNUSED_COMMAND = 'true';
const BAD_ARGUMENT_LISTS = Object.freeze([
  Object.freeze([]), Object.freeze([UNKNOWN_ARGUMENT]), Object.freeze([COMMAND_SEPARATOR]), Object.freeze([ROOT_OPTION, COMMAND_SEPARATOR, UNUSED_COMMAND]),
]);
const COMMAND_EXIT = 7;
const CENSUS_FAILURE_EXIT = 1;
const USAGE_FAILURE_EXIT = 2;
const CONSOLE_ERROR_METHOD = 'error';
const ROOT_FILE_ERROR = /ENOTDIR/u;
const ADDED_DIAGNOSTIC_PREFIX = 'package-census: added ';
const REMOVED_DIAGNOSTIC_PREFIX = 'package-census: removed ';
const CHANGED_DIAGNOSTIC_PREFIX = 'package-census: changed ';
const EXIT_WITH_STATUS = 'process.exit(Number(exitStatus));';

const WRITE_OUTSIDE_COMMAND = `
  const { cpSync: copyDirectory, writeFileSync: writeFile, unlinkSync: removeFile } = require('node:fs');
  const [, packageRoot, packageCopy, transientFile, excludedFile, transientContent, excludedContent, outputLine, errorLine] = process.argv;
  process.stdout.write(outputLine);
  process.stderr.write(errorLine);
  copyDirectory(packageRoot, packageCopy, { recursive: true });
  writeFile(transientFile, transientContent);
  removeFile(transientFile);
  writeFile(excludedFile, excludedContent);
`;
const COMMAND_OUTPUT_LINE = 'command output\n';
const COMMAND_ERROR_LINE = 'command error\n';
const EXIT_COMMAND = `
  const [, exitStatus] = process.argv;
  ${EXIT_WITH_STATUS}
`;
const MUTATE_PACKAGES_COMMAND = `
  const { mkdirSync: makeDirectory, writeFileSync: writeFile, unlinkSync: removeFile } = require('node:fs');
  const [, absentPackage, addedFile, removedFile, changedFile, addedContent, changedContent, exitStatus] = process.argv;
  makeDirectory(absentPackage);
  writeFile(addedFile, addedContent);
  removeFile(removedFile);
  writeFile(changedFile, changedContent);
  ${EXIT_WITH_STATUS}
`;
const LEAVE_MARKER_COMMAND = `
  const { writeFileSync: writeFile } = require('node:fs');
  const [, markerFile, markerContent] = process.argv;
  writeFile(markerFile, markerContent);
`;

const censusScript = getFilePath(new URL(CENSUS_SCRIPT, import.meta.url));
const fixtureSeconds = Date.parse(FIXTURE_INSTANT) / MILLISECONDS_PER_SECOND;
const rewriteSeconds = Date.parse(REWRITE_INSTANT) / MILLISECONDS_PER_SECOND;

const setFixtureTimes = (path) => {
  const metadata = inspectPath(path);
  if (metadata.isSymbolicLink()) {
    setLinkTimes(path, fixtureSeconds, fixtureSeconds);
    return;
  }
  if (metadata.isDirectory()) {
    for (const entry of readDirectory(path)) setFixtureTimes(join(path, entry));
  }
  setPathTimes(path, fixtureSeconds, fixtureSeconds);
};

const buildTemplate = (context) => {
  const root = makeTemporaryDirectory(context);
  for (const directory of packageDirectories) {
    const packageRoot = join(root, directory);
    makeDirectory(packageRoot);
    makeDirectory(join(packageRoot, NESTED_DIRECTORY));
    makeDirectory(join(packageRoot, DEPENDENCY_DIRECTORY));
    writeFile(join(packageRoot, ORIGINAL_FILE), ORIGINAL_CONTENT);
    changeMode(join(packageRoot, ORIGINAL_FILE), ORIGINAL_MODE);
    writeFile(join(packageRoot, nestedFilePath), NESTED_CONTENT);
    writeFile(join(packageRoot, dependencyFilePath), DEPENDENCY_CONTENT);
    writeFile(join(packageRoot, GIT_IGNORE_FILE), ignoreFileText);
    makeSymbolicLink(ORIGINAL_FILE, join(packageRoot, SYMBOLIC_LINK));
  }
  makeDirectory(join(root, TEST_REPOSITORIES_DIRECTORY));
  makeDirectory(join(root, OUTSIDE_COPY_DIRECTORY));
  setFixtureTimes(root);
  return root;
};

const copyTemplate = (template, context) => {
  const root = makeTemporaryDirectory(context);
  copyTree(template, root, COPY_OPTIONS);
  // The copy does not carry the template's directory and symbolic link times.
  setFixtureTimes(root);
  return root;
};

const rewriteContent = (path) => {
  writeFile(path, CHANGED_CONTENT);
  setPathTimes(path, fixtureSeconds, fixtureSeconds);
};

const rewriteSameContent = (path) => {
  writeFile(path, ORIGINAL_CONTENT);
  setPathTimes(path, rewriteSeconds, rewriteSeconds);
};

const createAndRemoveFile = (path) => {
  writeFile(path, TRANSIENT_CONTENT);
  removeFile(path);
};

const classificationCases = Object.freeze([
  Object.freeze({ title: ADDED_FILE_TITLE, change: (root) => writeFile(join(root, ADDED_FILE), ADDED_CONTENT),
    expected: Object.freeze({ added: Object.freeze([ADDED_FILE]), changed: Object.freeze([PACKAGE_ROOT_PATH]) }) }),
  Object.freeze({ title: REMOVED_FILE_TITLE, change: (root) => removeFile(join(root, ORIGINAL_FILE)),
    expected: Object.freeze({ removed: Object.freeze([ORIGINAL_FILE]), changed: Object.freeze([PACKAGE_ROOT_PATH]) }) }),
  Object.freeze({ title: CHANGED_FILE_TITLE, change: (root) => rewriteContent(join(root, ORIGINAL_FILE)),
    expected: Object.freeze({ changed: Object.freeze([ORIGINAL_FILE]) }) }),
  Object.freeze({ title: FILE_BECOMES_DIRECTORY_TITLE, change: (root) => {
    const path = join(root, ORIGINAL_FILE);
    removeFile(path);
    makeDirectory(path);
  }, expected: Object.freeze({ changed: Object.freeze([PACKAGE_ROOT_PATH, ORIGINAL_FILE]) }) }),
  Object.freeze({ title: MODE_CHANGE_TITLE, change: (root) => changeMode(join(root, ORIGINAL_FILE), CHANGED_MODE),
    expected: Object.freeze({ changed: Object.freeze([ORIGINAL_FILE]) }) }),
  Object.freeze({ title: SAME_CONTENT_TITLE, change: (root) => rewriteSameContent(join(root, ORIGINAL_FILE)),
    expected: Object.freeze({ changed: Object.freeze([ORIGINAL_FILE]) }) }),
  Object.freeze({ title: IGNORED_FILE_TITLE, change: (root) => writeFile(join(root, IGNORED_FILE), IGNORED_CONTENT),
    expected: Object.freeze({ added: Object.freeze([IGNORED_FILE]), changed: Object.freeze([PACKAGE_ROOT_PATH]) }) }),
  Object.freeze({ title: DEPENDENCY_FILE_TITLE, change: (root) => writeFile(join(root, addedDependencyPath), IGNORED_CONTENT),
    expected: Object.freeze({ added: Object.freeze([addedDependencyPath]), changed: Object.freeze([DEPENDENCY_DIRECTORY]) }) }),
  Object.freeze({ title: NESTED_TRANSIENT_TITLE, change: (root) => createAndRemoveFile(join(root, nestedTransientPath)),
    expected: Object.freeze({ changed: Object.freeze([NESTED_DIRECTORY]) }) }),
  Object.freeze({ title: PACKAGE_TRANSIENT_TITLE, change: (root) => createAndRemoveFile(join(root, TRANSIENT_FILE)),
    expected: Object.freeze({ changed: Object.freeze([PACKAGE_ROOT_PATH]) }) }),
  Object.freeze({ title: NEW_DIRECTORY_TITLE, change: (root) => {
    makeDirectory(join(root, NEW_DIRECTORY));
    writeFile(join(root, newFilePath), ADDED_CONTENT);
  }, expected: Object.freeze({ added: Object.freeze([NEW_DIRECTORY, newFilePath]), changed: Object.freeze([PACKAGE_ROOT_PATH]) }) }),
  Object.freeze({ title: ABSENT_PACKAGE_TITLE, prepare: removeDirectory, change: (root) => makeDirectory(root),
    expected: Object.freeze({ added: Object.freeze([PACKAGE_ROOT_PATH]) }) }),
]);

const qualifyDifferences = (directory, expected) => Object.fromEntries(
  Object.entries({ ...EMPTY_DIFFERENCES, ...expected }).map(([kind, paths]) => [
    kind, paths.map((path) => portablePath.join(directory, path)).sort(),
  ]),
);

const buildCommand = (source, parameters) => [process.execPath, EVALUATE_OPTION, source, ...parameters];
const buildCensusArguments = (root, command) => [ROOT_OPTION, root, COMMAND_SEPARATOR, ...command];
const captureErrors = (context) => context.mock.method(console, CONSOLE_ERROR_METHOD, () => undefined);
const nameScenario = (title) => `${SCENARIO} ${title}`;

const prepareOutsideWrites = (root) => {
  const [packageDirectory] = packageDirectories;
  const packageCopy = join(root, OUTSIDE_COPY_DIRECTORY, PACKAGE_COPY_DIRECTORY);
  return { command: buildCommand(WRITE_OUTSIDE_COMMAND, [
    join(root, packageDirectory), packageCopy, join(packageCopy, TRANSIENT_FILE),
    join(root, TEST_REPOSITORIES_DIRECTORY, EXCLUDED_FILE), TRANSIENT_CONTENT, EXCLUDED_CONTENT,
    COMMAND_OUTPUT_LINE, COMMAND_ERROR_LINE,
  ]), standardOutput: COMMAND_OUTPUT_LINE, standardError: COMMAND_ERROR_LINE };
};

const prepareAbsentPackage = (root) => {
  const [packageDirectory] = packageDirectories;
  removeDirectory(join(root, packageDirectory));
  return packageDirectory;
};

const prepareUnchangedCommand = (root) => {
  prepareAbsentPackage(root);
  return { command: buildCommand(EXIT_COMMAND, [COMMAND_EXIT]) };
};

const preparePackageChanges = (root) => {
  const absentPackageDirectory = prepareAbsentPackage(root);
  const [, changedPackageDirectory] = packageDirectories;
  const changedPackage = join(root, changedPackageDirectory);
  const command = buildCommand(MUTATE_PACKAGES_COMMAND, [
    join(root, absentPackageDirectory), join(changedPackage, ADDED_FILE), join(changedPackage, ORIGINAL_FILE),
    join(changedPackage, nestedFilePath), ADDED_CONTENT, CHANGED_CONTENT, COMMAND_EXIT,
  ]);
  const addedPaths = [absentPackageDirectory, portablePath.join(changedPackageDirectory, ADDED_FILE)].sort();
  const standardError = [
    ...addedPaths.map((path) => `${ADDED_DIAGNOSTIC_PREFIX}${path}`),
    `${REMOVED_DIAGNOSTIC_PREFIX}${portablePath.join(changedPackageDirectory, ORIGINAL_FILE)}`,
    `${CHANGED_DIAGNOSTIC_PREFIX}${changedPackageDirectory}`,
    `${CHANGED_DIAGNOSTIC_PREFIX}${portablePath.join(changedPackageDirectory, nestedFilePath)}`,
    EMPTY_TEXT,
  ].join(LINE_FEED);
  return { command, standardError };
};

const commandCases = Object.freeze([
  Object.freeze({ title: OUTSIDE_WRITES_TITLE, status: SUCCESS_EXIT, prepare: prepareOutsideWrites }),
  Object.freeze({ title: UNCHANGED_STATUS_TITLE, status: COMMAND_EXIT, prepare: prepareUnchangedCommand }),
  Object.freeze({ title: REJECTED_CHANGES_TITLE, status: CENSUS_FAILURE_EXIT, prepare: preparePackageChanges }),
]);

describe(nameScenario(SUITE_TITLE), () => {
  const template = buildTemplate({ after });

  for (const { title, prepare, change, expected } of classificationCases) {
    test(nameScenario(`${CLASSIFICATION_PREFIX}${title}`), (context) => {
      for (const directory of packageDirectories) {
        const root = copyTemplate(template, context);
        const packageRoot = join(root, directory);
        prepare?.(packageRoot);
        const censusBefore = takeCensus(root, packageDirectories);
        change(packageRoot);
        const censusAfter = takeCensus(root, packageDirectories);
        assert.deepEqual(compareCensus(censusBefore, censusAfter), qualifyDifferences(directory, expected));
      }
    });
  }

  test(nameScenario(BAD_ARGUMENTS_TITLE), (context) => {
    captureErrors(context);
    for (const commandArguments of BAD_ARGUMENT_LISTS) {
      assert.equal(runCensus(commandArguments), USAGE_FAILURE_EXIT, JSON.stringify(commandArguments));
    }
  });

  test(nameScenario(ROOT_FILE_TITLE), (context) => {
    const errorReporter = captureErrors(context);
    const directory = makeTemporaryDirectory(context);
    const root = join(directory, ROOT_FILE);
    const marker = join(directory, COMMAND_MARKER);
    writeFile(root, ROOT_FILE_CONTENT);
    const command = buildCommand(LEAVE_MARKER_COMMAND, [marker, MARKER_CONTENT]);
    assert.equal(runCensus(buildCensusArguments(root, command)), CENSUS_FAILURE_EXIT);
    const [errorCall] = errorReporter.mock.calls;
    const [message] = errorCall?.arguments ?? [];
    assert.match(message ?? EMPTY_TEXT, ROOT_FILE_ERROR);
    assert.equal(pathExists(marker), false);
  });

  for (const { title, status, prepare } of commandCases) {
    test(nameScenario(title), (context) => {
      const root = copyTemplate(template, context);
      const { command, standardOutput = EMPTY_TEXT, standardError = EMPTY_TEXT } = prepare(root);
      const invocation = [censusScript, ...buildCensusArguments(root, command)];
      const child = spawnSynchronously(process.execPath, invocation, { encoding: TEXT_ENCODING });
      assert.ifError(child.error);
      assert.equal(child.status, status, child.stderr);
      assert.equal(child.stdout, standardOutput);
      assert.equal(child.stderr, standardError);
    });
  }
});
