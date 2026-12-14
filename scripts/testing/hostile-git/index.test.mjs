import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../process-text/index.mjs';
import { makeTemporaryDirectory, GIT_STATUS_ARGUMENTS } from '../repository-builders/index.mjs';
import { realGit, skipWithoutGit } from './real-git.mjs';
import { GIT_STARTED_MARKER, writeMarkerGit } from './shims.mjs';

const TEMPORARY_DIRECTORY = 'temporary';
const SHIM_DIRECTORY = 'shim';
const DOOR_MODULE = './index.mjs';
const DOOR_NAMES = Object.freeze(['fixtures', 'makeRepository', 'realGit', 'skipWithoutGit']);
const DIRECTORY_CREATING_FUNCTIONS = Object.freeze(['mkdirSync', 'mkdtempSync']);
const MODULE_ARGUMENT = '--input-type=module';
const EVALUATE_ARGUMENT = '--eval';
const RELATIVE_TEMPORARY_ROOT = 'relative-temporary';
const RELATIVE_ROOT_LABEL = 'relative-root';

const runDoorSource = (composeSource, { workingDirectory, pathDirectory, temporaryDirectory }) => {
  const doorUrl = new URL(DOOR_MODULE, import.meta.url);
  return spawnSync(process.execPath, [MODULE_ARGUMENT, EVALUATE_ARGUMENT, composeSource(doorUrl)], {
    cwd: workingDirectory,
    env: { PATH: pathDirectory, TMPDIR: temporaryDirectory },
    encoding: TEXT_ENCODING,
  });
};

const composeDoorImportSource = (doorUrl) => [
  'import filesystem from \'node:fs\';',
  'import { syncBuiltinESMExports } from \'node:module\';',
  'const directoryCalls = [];',
  `for (const name of ${JSON.stringify(DIRECTORY_CREATING_FUNCTIONS)}) {`,
  'const original = filesystem[name];',
  'filesystem[name] = (...callArguments) => { directoryCalls.push(name); return original(...callArguments); };',
  '}',
  'syncBuiltinESMExports();',
  `const door = await import(${JSON.stringify(doorUrl.href)});`,
  'process.stdout.write(JSON.stringify({ names: Object.keys(door).sort(), directoryCalls }));',
].join(LINE_FEED);

const composeRelativeRootSource = (doorUrl) => [
  'import { dirname, isAbsolute } from \'node:path\';',
  `const { makeRepository } = await import(${JSON.stringify(doorUrl.href)});`,
  `const repository = makeRepository(${JSON.stringify(RELATIVE_ROOT_LABEL)});`,
  `const status = repository.checkGit(${JSON.stringify(GIT_STATUS_ARGUMENTS)});`,
  'repository.remove();',
  'const homeParent = dirname(repository.home);',
  'process.stdout.write(JSON.stringify({ homeParent, directoryIsAbsolute: isAbsolute(repository.directory), status }));',
].join(LINE_FEED);

it('spec:hostile-git/S3 importing the door in a fresh node process exposes its four names, registers no tests, creates no directories and starts no git', (context) => {
  const scratchDirectory = makeTemporaryDirectory(context);
  const temporaryDirectory = join(scratchDirectory, TEMPORARY_DIRECTORY);
  const shimDirectory = join(scratchDirectory, SHIM_DIRECTORY);
  const markerPath = join(scratchDirectory, GIT_STARTED_MARKER);
  mkdirSync(temporaryDirectory);
  mkdirSync(shimDirectory);
  writeMarkerGit(shimDirectory, markerPath);

  const childOutcome = runDoorSource(composeDoorImportSource, {
    workingDirectory: scratchDirectory, pathDirectory: shimDirectory, temporaryDirectory,
  });

  assert.equal(childOutcome.status, SUCCESS_EXIT, childOutcome.stderr);
  assert.deepEqual(JSON.parse(childOutcome.stdout), { names: DOOR_NAMES, directoryCalls: [] });
  assert.equal(childOutcome.stderr, EMPTY_TEXT);
  assert.deepEqual(readdirSync(temporaryDirectory), []);
  assert.equal(existsSync(markerPath), false);
});

it('spec:hostile-git/S6 in a fresh node process whose TMPDIR is relative, a default repository has its home under that root resolved to an absolute path, an absolute directory and a clean status, and leaves nothing there', { skip: skipWithoutGit }, (context) => {
  const scratchDirectory = makeTemporaryDirectory(context);
  const relativeRoot = join(scratchDirectory, RELATIVE_TEMPORARY_ROOT);
  mkdirSync(relativeRoot);
  const childOutcome = runDoorSource(composeRelativeRootSource, {
    workingDirectory: scratchDirectory, pathDirectory: dirname(realGit), temporaryDirectory: RELATIVE_TEMPORARY_ROOT,
  });

  assert.equal(childOutcome.status, SUCCESS_EXIT, childOutcome.stderr);
  assert.deepEqual(JSON.parse(childOutcome.stdout), { homeParent: relativeRoot, directoryIsAbsolute: true, status: EMPTY_TEXT });
  assert.deepEqual(readdirSync(relativeRoot), []);
});
