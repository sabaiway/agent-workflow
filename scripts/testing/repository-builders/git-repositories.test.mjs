import assert from 'node:assert/strict';
import filesystem, { existsSync as checkPathExists } from 'node:fs';
import { syncBuiltinESMExports as synchronizeBuiltinModuleExports } from 'node:module';
import { it } from 'node:test';
import { TEXT_TYPE } from '../process-text/index.mjs';
import { gitIdentityOptions, GIT_LOCAL_OPTION, GIT_USER_SETTINGS } from './git-repositories.mjs';
import {
  makeCommittedRepository, runGit, skipWhereRootReads, DENIED_ACCESS, OPEN_ACCESS, GIT_CONFIGURATION_COMMAND, GIT_HEAD,
  GIT_SHOW_COMMAND,
} from './index.mjs';

const COMMITTED_FILES = Object.freeze([
  Object.freeze({ relativePath: 'README.md', text: 'fixture\n' }),
  Object.freeze({ relativePath: 'source/entry.txt', text: 'entry\n' }),
]);
const BLOCKING_PATH = 'a';
const BLOCKED_FILES = Object.freeze([
  Object.freeze({ relativePath: BLOCKING_PATH, text: 'file\n' }),
  Object.freeze({ relativePath: `${BLOCKING_PATH}/b`, text: 'blocked\n' }),
]);
const EXPECTED_IDENTITY_OPTIONS = Object.freeze(['-c', 'user.name=coder-tool', '-c', 'user.email=coder-tools@proton.me']);
const FIRST_ENTRY_INDEX = 0;
const ZERO_ENTRY_COUNT = 0;
const SINGLE_ENTRY = 1;
const MAKE_TEMPORARY_DIRECTORY_METHOD = 'mkdtempSync';
const GET_USER_IDENTIFIER_METHOD = 'getuid';
const ROOT_USER_IDENTIFIER = 0;
const REGULAR_USER_IDENTIFIER = 1000;

const makeRecordingContext = () => {
  const removals = [];
  const skips = [];
  const recordingContext = {
    after: (remove) => removals.push(remove),
    skip: (reason) => skips.push(reason),
  };
  return { recordingContext, removals, skips };
};

const removeRecordedDirectories = (removals) => {
  for (const remove of removals.splice(FIRST_ENTRY_INDEX)) remove();
};

it('spec:repository-builders/S3 commits the files with the shared identity and records removal', (context) => {
  const { recordingContext, removals } = makeRecordingContext();
  context.after(() => removeRecordedDirectories(removals));
  const root = makeCommittedRepository(recordingContext, COMMITTED_FILES);

  for (const [setting, expectedText] of GIT_USER_SETTINGS) {
    assert.equal(runGit(root, [GIT_CONFIGURATION_COMMAND, GIT_LOCAL_OPTION, setting]).trim(), expectedText, setting);
  }
  assert.deepEqual(gitIdentityOptions, EXPECTED_IDENTITY_OPTIONS);
  for (const { relativePath, text } of COMMITTED_FILES) {
    assert.equal(runGit(root, [GIT_SHOW_COMMAND, `${GIT_HEAD}:${relativePath}`]), text, relativePath);
  }
  assert.equal(removals.length, SINGLE_ENTRY);
  removeRecordedDirectories(removals);
  assert.equal(checkPathExists(root), false);
});

it('registers removal before a repository file write fails', (context) => {
  const { recordingContext, removals } = makeRecordingContext();
  const temporaryDirectorySpy = context.mock.method(filesystem, MAKE_TEMPORARY_DIRECTORY_METHOD);
  synchronizeBuiltinModuleExports();
  context.after(() => {
    temporaryDirectorySpy.mock.restore();
    synchronizeBuiltinModuleExports();
    removeRecordedDirectories(removals);
  });

  assert.throws(() => makeCommittedRepository(recordingContext, BLOCKED_FILES), Error);
  assert.equal(removals.length, SINGLE_ENTRY);
  assert.equal(temporaryDirectorySpy.mock.calls.length, SINGLE_ENTRY);
  const [{ result: createdDirectory }] = temporaryDirectorySpy.mock.calls;
  assert.equal(checkPathExists(createdDirectory), true);
  removeRecordedDirectories(removals);
  assert.equal(checkPathExists(createdDirectory), false);
});

it('records the root skip only when access is denied', (context) => {
  const rows = [
    { access: DENIED_ACCESS, userIdentifier: ROOT_USER_IDENTIFIER, expectedAnswer: true },
    { access: DENIED_ACCESS, userIdentifier: REGULAR_USER_IDENTIFIER, expectedAnswer: false },
    { access: OPEN_ACCESS, userIdentifier: ROOT_USER_IDENTIFIER, expectedAnswer: false },
    { access: OPEN_ACCESS, userIdentifier: REGULAR_USER_IDENTIFIER, expectedAnswer: false },
  ];
  for (const row of rows) {
    const { access, userIdentifier, expectedAnswer } = row;
    const { recordingContext, skips } = makeRecordingContext();
    const getUserIdentifier = context.mock.method(process, GET_USER_IDENTIFIER_METHOD, () => userIdentifier);
    const rowDescription = `${access} (${userIdentifier})`;
    assert.equal(skipWhereRootReads(recordingContext, row), expectedAnswer, rowDescription);
    assert.equal(skips.length, expectedAnswer ? SINGLE_ENTRY : ZERO_ENTRY_COUNT, rowDescription);
    assert.ok(skips.every((reason) => typeof reason === TEXT_TYPE && reason.length), rowDescription);
    getUserIdentifier.mock.restore();
  }
});
