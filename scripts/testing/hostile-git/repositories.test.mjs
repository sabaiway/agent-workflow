import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../process-text/index.mjs';
import {
  GIT_DIRECTORY, GIT_HEAD, GIT_LIST_FILES_COMMAND, GIT_SHOW_COMMAND, GIT_STATUS_ARGUMENTS,
} from '../repository-builders/index.mjs';
import { skipWithoutGit } from './real-git.mjs';

const EXIT_EVENT = 'exit';
const ZERO_LISTENER_COUNT = 0;
const SINGLE_LISTENER = 1;
const SINGLE_TEMPLATE_ENTRY = 1;
const DEFAULT_FIRST_LABEL = 'default-first';
const DEFAULT_SECOND_LABEL = 'default-second';
const EXPLICIT_FILES_LABEL = 'explicit-files';
const TEMPLATE_MARKER = 'template-marker';
const FAILED_COPY_LABEL = 'failed-copy-';
const FAILED_BUILD_LABEL = 'failed-build-';
const FAILED_TEMPLATE_LABEL = 'failed-template-';
const MISSING_TARGET = 'missing-template-target';
const RENAME_SYSCALL = 'rename';
const BLOCKING_FILE = 'a';
const NESTED_FILE = 'a/b';
const CONFLICTING_FILES = Object.freeze({ [BLOCKING_FILE]: EMPTY_TEXT, [NESTED_FILE]: EMPTY_TEXT });
const INDEX_FILE = 'index';
const BROKEN_INDEX_TEXT = 'not an index';
const DEFAULT_FILE = 'f.txt';
const EXPECTED_FILE_TEXT = 'one\n';
const DEFAULT_FILES = Object.freeze({ [DEFAULT_FILE]: EXPECTED_FILE_TEXT });
const LIST_FILES_ARGUMENTS = Object.freeze([GIT_LIST_FILES_COMMAND]);
const READ_COMMITTED_FILE_ARGUMENTS = Object.freeze([GIT_SHOW_COMMAND, `${GIT_HEAD}:${DEFAULT_FILE}`]);

const CHECKED_RUN_DIRECTORY = '/checked-run';
const CHECKED_RUN_OUTPUT = 'answer';
const START_FAILURE = 'spawnSync git ENOBUFS';
const FAILED_EXIT = 1;
const EMPTY_STANDARD_ERROR_DIAGNOSTIC = 'exit status 1';
const UNNAMED_RUN_FAILURE = 'a refusal that names no run';
const checkedRunRows = Object.freeze([
  Object.freeze({
    name: 'a clean run answers its trimmed output',
    gitOutcome: { status: SUCCESS_EXIT, signal: null, stdout: `${CHECKED_RUN_OUTPUT}${LINE_FEED}`, stderr: EMPTY_TEXT },
    expected: { answer: CHECKED_RUN_OUTPUT },
  }),
  Object.freeze({
    name: 'a start error beside exit 0 is refused',
    gitOutcome: { status: SUCCESS_EXIT, signal: null, stdout: EMPTY_TEXT, stderr: EMPTY_TEXT, error: new Error(START_FAILURE) },
    expected: { failure: START_FAILURE },
  }),
  Object.freeze({
    name: 'a failed exit with empty standard error names its exit status',
    gitOutcome: { status: FAILED_EXIT, signal: null, stdout: EMPTY_TEXT, stderr: EMPTY_TEXT },
    expected: { failure: EMPTY_STANDARD_ERROR_DIAGNOSTIC },
  }),
]);

const observeCheckedRun = (readCheckedGitOutput, gitOutcome) => {
  try {
    return { answer: readCheckedGitOutput(gitOutcome, { argumentsList: LIST_FILES_ARGUMENTS, workingDirectory: CHECKED_RUN_DIRECTORY }) };
  } catch (error) {
    const namesRun = error.message.includes(GIT_LIST_FILES_COMMAND) && error.message.includes(CHECKED_RUN_DIRECTORY);
    return { failure: namesRun ? error.message : UNNAMED_RUN_FAILURE };
  }
};

const findTemplateExitListeners = (removeTemplateDirectory) =>
  process.listeners(EXIT_EVENT).filter((listener) => listener === removeTemplateDirectory);

it('spec:hostile-git/S2 default repositories copy one template and its registered exit listener removes it', { skip: skipWithoutGit }, async (context) => {
  const { makeRepository, templateDirectory, removeTemplateDirectory } = await import('./repositories.mjs');
  const { fixtures } = await import('./fixtures.mjs');
  const locateMarker = (directory) => join(directory, GIT_DIRECTORY, TEMPLATE_MARKER);
  assert.equal(findTemplateExitListeners(removeTemplateDirectory).length, ZERO_LISTENER_COUNT);
  context.after(() => {
    if (existsSync(templateDirectory)) removeTemplateDirectory();
  });

  const firstRepository = makeRepository(DEFAULT_FIRST_LABEL);
  context.after(firstRepository.remove);
  const templateEntries = readdirSync(templateDirectory);
  assert.equal(templateEntries.length, SINGLE_TEMPLATE_ENTRY);
  const [templateEntry] = templateEntries;
  const installedTemplateDirectory = join(templateDirectory, templateEntry);
  const exitListeners = findTemplateExitListeners(removeTemplateDirectory);
  assert.equal(exitListeners.length, SINGLE_LISTENER);
  const [removeInstalledTemplate] = exitListeners;
  writeFileSync(locateMarker(installedTemplateDirectory), EMPTY_TEXT);

  const secondRepository = makeRepository(DEFAULT_SECOND_LABEL);
  context.after(secondRepository.remove);
  const workTree = fixtures.workTree();
  context.after(workTree.remove);
  assert.ok(existsSync(locateMarker(secondRepository.directory)));
  assert.ok(existsSync(locateMarker(workTree.directory)));
  assert.equal(findTemplateExitListeners(removeTemplateDirectory).length, SINGLE_LISTENER);
  assert.equal(workTree.checkGit(LIST_FILES_ARGUMENTS), DEFAULT_FILE);
  const committedFileOutcome = workTree.runGit(READ_COMMITTED_FILE_ARGUMENTS);
  assert.equal(committedFileOutcome.status, SUCCESS_EXIT, committedFileOutcome.stderr.toString(TEXT_ENCODING));
  assert.equal(committedFileOutcome.stdout.toString(TEXT_ENCODING), EXPECTED_FILE_TEXT);
  assert.equal(workTree.checkGit(GIT_STATUS_ARGUMENTS), EMPTY_TEXT);

  const explicitRepository = makeRepository(EXPLICIT_FILES_LABEL, DEFAULT_FILES);
  context.after(explicitRepository.remove);
  assert.equal(existsSync(locateMarker(explicitRepository.directory)), false);

  const assertRequestLeavesNoHome = (labelPrefix, { files, expectedError = Error } = {}) => {
    const label = `${labelPrefix}${randomUUID()}`;
    assert.throws(() => makeRepository(label, files), expectedError);
    assert.deepEqual(readdirSync(tmpdir()).filter((name) => name.includes(label)), []);
  };
  assertRequestLeavesNoHome(FAILED_BUILD_LABEL, { files: CONFLICTING_FILES });

  writeFileSync(join(installedTemplateDirectory, GIT_DIRECTORY, INDEX_FILE), BROKEN_INDEX_TEXT);
  assertRequestLeavesNoHome(FAILED_COPY_LABEL);

  removeInstalledTemplate();
  assert.equal(existsSync(templateDirectory), false);

  mkdirSync(templateDirectory);
  symlinkSync(join(templateDirectory, MISSING_TARGET), installedTemplateDirectory);
  assertRequestLeavesNoHome(FAILED_TEMPLATE_LABEL, {
    expectedError: { syscall: RENAME_SYSCALL, dest: installedTemplateDirectory },
  });
  assert.equal(existsSync(templateDirectory), false);
  assert.equal(findTemplateExitListeners(removeTemplateDirectory).length, SINGLE_LISTENER);
});

it('spec:hostile-git/S5 a checked git run answers only a clean run and names the run and its exit when it fails', async () => {
  const { readCheckedGitOutput } = await import('./repositories.mjs');
  for (const { name, gitOutcome, expected } of checkedRunRows) {
    const observed = observeCheckedRun(readCheckedGitOutput, gitOutcome);
    const matchesFailure = expected.failure !== undefined && observed.failure?.includes(expected.failure);
    assert.deepEqual(matchesFailure ? expected : observed, expected, name);
  }
});
