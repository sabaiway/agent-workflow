import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { writeFixtureText } from '../../../agent-workflow-kit/references/scripts/test-support/index.mjs';
import { EMPTY_TEXT, TEXT_ENCODING } from '../process-text/index.mjs';
import { GIT_LOCAL_OPTION, GIT_USER_SETTINGS, GIT_WORKING_DIRECTORY_OPTION } from './git-repositories.mjs';
import {
  copyRepositoryTemplate, makeRepositoryTemplate, makeTemporaryDirectory, runGit, GIT_ADD_ARGUMENTS,
  GIT_COMMIT_ARGUMENTS, GIT_COMMIT_COMMAND, GIT_CONFIGURATION_COMMAND, GIT_CONFIGURATION_OPTION, GIT_HEAD,
  GIT_LONG_QUIET_OPTION, GIT_REVISION_COMMAND, GIT_SHOW_COMMAND, GIT_STATUS_ARGUMENTS,
} from './index.mjs';

const TEMPLATE_DIRECTORY = 'template';
const FIRST_COPY_DIRECTORY = 'first-copy';
const SECOND_COPY_DIRECTORY = 'second-copy';
const EXISTING_DIRECTORY = 'existing';
const OUTSIDE_DIRECTORY = 'outside';
const ABSOLUTE_DIRECTORY = 'absolute';
const METADATA_DIRECTORY = 'metadata';
const FAILED_DIRECTORY = 'failed';
const SOURCE_PATH = 'source.txt';
const SOURCE_TEXT = 'original \u00e9\n';
const CHANGED_TEXT = 'changed\n';
const EXECUTABLE_PATH = 'run.sh';
const EXECUTABLE_TEXT = '#!/bin/sh\nexit 0\n';
const EXECUTABLE_MODE = 0o755;
const PERMISSION_BITS = 0o777;
const TEMPLATE_FILES = Object.freeze([
  Object.freeze({ relativePath: SOURCE_PATH, text: SOURCE_TEXT }),
  Object.freeze({ relativePath: EXECUTABLE_PATH, text: EXECUTABLE_TEXT, mode: EXECUTABLE_MODE }),
]);
const MARKER_PATH = 'marker.txt';
const MARKER_TEXT = 'keep\n';
const OUTSIDE_PATH = '../outside.txt';
const ABSOLUTE_PATH_BASENAME = 'absolute.txt';
const GIT_METADATA_PATH = '.git/config';
const GIT_DIFF_ARGUMENTS = Object.freeze(['diff-files', GIT_LONG_QUIET_OPTION]);
const GIT_MAINTENANCE_SETTING = 'maintenance.auto';
const GIT_HEAD_ARGUMENTS = Object.freeze([GIT_REVISION_COMMAND, GIT_HEAD]);
const MAINTENANCE_DISABLED = 'false';
const COMMIT_FAILURE = 'injected template commit failure';
const ZERO_CALL_COUNT = 0;

const makeGitRunner = (home) => {
  const identityArguments = GIT_USER_SETTINGS.flatMap(([setting, text]) => [GIT_CONFIGURATION_OPTION, `${setting}=${text}`]);
  return (argumentsList) => runGit(home, [...identityArguments, ...argumentsList]);
};

it('spec:repository-builders/S1 spec:process-text/S1 copies a clean, independent, committed template with its file modes', (context) => {
  const root = makeTemporaryDirectory(context);
  const runTemplateGit = makeGitRunner(makeTemporaryDirectory(context));
  const makeRepositoryRun = (directory) => (argumentsList) =>
    runTemplateGit([GIT_WORKING_DIRECTORY_OPTION, directory, ...argumentsList]);
  const templateDirectory = join(root, TEMPLATE_DIRECTORY);
  const firstDirectory = join(root, FIRST_COPY_DIRECTORY);
  const secondDirectory = join(root, SECOND_COPY_DIRECTORY);

  const template = makeRepositoryTemplate({ directory: templateDirectory, runner: runTemplateGit, files: TEMPLATE_FILES });
  assert.equal(template, templateDirectory);
  const firstCopy = copyRepositoryTemplate({ template, directory: firstDirectory, runner: runTemplateGit });
  assert.equal(firstCopy, firstDirectory);
  const runInFirstCopy = makeRepositoryRun(firstCopy);
  const runInTemplate = makeRepositoryRun(template);
  runInFirstCopy(GIT_DIFF_ARGUMENTS);
  assert.equal(runInFirstCopy(GIT_STATUS_ARGUMENTS), EMPTY_TEXT);
  const maintenanceArguments = [GIT_CONFIGURATION_COMMAND, GIT_LOCAL_OPTION, GIT_MAINTENANCE_SETTING];
  assert.equal(runInFirstCopy(maintenanceArguments).trim(), MAINTENANCE_DISABLED);
  const templateRevision = runInTemplate(GIT_HEAD_ARGUMENTS);
  assert.equal(runInFirstCopy(GIT_HEAD_ARGUMENTS), templateRevision);
  assert.equal(statSync(join(firstCopy, EXECUTABLE_PATH)).mode & PERMISSION_BITS, EXECUTABLE_MODE);

  const secondCopy = copyRepositoryTemplate({ template, directory: secondDirectory, runner: runTemplateGit });
  assert.equal(secondCopy, secondDirectory);
  const runInSecondCopy = makeRepositoryRun(secondCopy);
  writeFixtureText(firstCopy, { relativePath: SOURCE_PATH, text: CHANGED_TEXT });
  runInFirstCopy(GIT_ADD_ARGUMENTS);
  runInFirstCopy(GIT_COMMIT_ARGUMENTS);
  assert.equal(runInTemplate(GIT_HEAD_ARGUMENTS), templateRevision);
  assert.equal(runInSecondCopy(GIT_HEAD_ARGUMENTS), templateRevision);
  assert.equal(runInSecondCopy(GIT_STATUS_ARGUMENTS), EMPTY_TEXT);
  assert.equal(runInSecondCopy([GIT_SHOW_COMMAND, `${GIT_HEAD}:${SOURCE_PATH}`]), SOURCE_TEXT);
  assert.equal(readFileSync(join(secondCopy, SOURCE_PATH), TEXT_ENCODING), SOURCE_TEXT);
  assert.equal(readFileSync(join(template, SOURCE_PATH), TEXT_ENCODING), SOURCE_TEXT);
});

const assertExistingDirectoryUntouched = (existingDirectory, rowName) => {
  assert.deepEqual(readdirSync(existingDirectory).sort(), [MARKER_PATH], rowName);
  assert.equal(readFileSync(join(existingDirectory, MARKER_PATH), TEXT_ENCODING), MARKER_TEXT, rowName);
};

it('spec:repository-builders/S2 refuses unsafe builds and copies and cleans up failed builds', (context) => {
  const root = makeTemporaryDirectory(context);
  const runTemplateGit = makeGitRunner(makeTemporaryDirectory(context));
  const runWithCommitFailure = (argumentsList) => {
    if (argumentsList.includes(GIT_COMMIT_COMMAND)) throw new Error(COMMIT_FAILURE);
    return runTemplateGit(argumentsList);
  };
  const existingDirectory = join(root, EXISTING_DIRECTORY);
  const absolutePath = join(root, ABSOLUTE_PATH_BASENAME);
  mkdirSync(existingDirectory);
  writeFixtureText(existingDirectory, { relativePath: MARKER_PATH, text: MARKER_TEXT });

  const rows = [
    { directory: EXISTING_DIRECTORY, runner: runTemplateGit, files: TEMPLATE_FILES, expectedMessage: existingDirectory, runsGit: false },
    { directory: OUTSIDE_DIRECTORY, runner: runTemplateGit, files: [{ relativePath: OUTSIDE_PATH, text: SOURCE_TEXT }], expectedMessage: OUTSIDE_PATH, runsGit: false },
    { directory: ABSOLUTE_DIRECTORY, runner: runTemplateGit, files: [{ relativePath: absolutePath, text: SOURCE_TEXT }], expectedMessage: absolutePath, runsGit: false },
    { directory: METADATA_DIRECTORY, runner: runTemplateGit, files: [{ relativePath: GIT_METADATA_PATH, text: SOURCE_TEXT }], expectedMessage: GIT_METADATA_PATH, runsGit: false },
    { directory: FAILED_DIRECTORY, runner: runWithCommitFailure, files: TEMPLATE_FILES, expectedMessage: COMMIT_FAILURE, runsGit: true },
  ];
  for (const { directory, runner, files, expectedMessage, runsGit } of rows) {
    const runnerCalls = [];
    const recordBuildGit = (argumentsList) => {
      runnerCalls.push(argumentsList);
      return runner(argumentsList);
    };
    assert.throws(
      () => makeRepositoryTemplate({ directory: join(root, directory), runner: recordBuildGit, files }),
      (error) => error.message.includes(expectedMessage),
      directory,
    );
    assert.equal(runnerCalls.length !== ZERO_CALL_COUNT, runsGit, directory);
    assert.deepEqual(readdirSync(root).sort(), [EXISTING_DIRECTORY], directory);
    assertExistingDirectoryUntouched(existingDirectory, directory);
  }

  const template = makeRepositoryTemplate({ directory: join(root, TEMPLATE_DIRECTORY), runner: runTemplateGit, files: TEMPLATE_FILES });
  assert.throws(
    () => copyRepositoryTemplate({ template, directory: existingDirectory, runner: runTemplateGit }),
    (error) => error.message.includes(existingDirectory),
  );
  assertExistingDirectoryUntouched(existingDirectory, EXISTING_DIRECTORY);
});
