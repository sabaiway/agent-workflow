import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  accessSync, chmodSync, constants, existsSync, mkdirSync, statSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { delimiter, join, relative } from 'node:path';
import { it } from 'node:test';
import { EMPTY_TEXT, SUCCESS_EXIT, TEXT_ENCODING } from '../process-text/index.mjs';
import { makeTemporaryDirectory, GIT_COMMAND } from '../repository-builders/index.mjs';
import { findGit } from './real-git.mjs';
import { GIT_STARTED_MARKER, writeMarkerGit } from './shims.mjs';

const FIRST_DIRECTORY = 'first';
const SECOND_DIRECTORY = 'second';
const PATH_FILE = 'regular-file';
const APOSTROPHE_DIRECTORY = "it's here";
const NON_EXECUTABLE_MODE = 0o644;
const ACCESS_DENIED = 'EACCES';
const INPUT_OUTPUT_ERROR = 'EIO';
const ACCESS_FAILURE = 'injected access failure';
const STAT_FAILURE = 'injected stat failure';
const RETURNED_PATH = 'returned-path';
const THROWN_ERROR = 'thrown-error';
const noMatch = Object.freeze({ kind: RETURNED_PATH, path: undefined });

const expectPath = (path) => ({ kind: RETURNED_PATH, path });

const checkAccess = (candidatePath) => accessSync(candidatePath, constants.X_OK);

const injectDeniedAccess = (deniedPath) => (candidatePath) => {
  if (candidatePath === deniedPath) {
    throw Object.assign(new Error(ACCESS_FAILURE), { code: ACCESS_DENIED });
  }
  checkAccess(candidatePath);
};

const throwStatFailure = () => {
  throw Object.assign(new Error(STAT_FAILURE), { code: INPUT_OUTPUT_ERROR });
};

const prepareRows = () => [
  {
    name: 'first of two executable files',
    prepare: ({ firstDirectory, secondDirectory, writeCandidate }) => {
      const expectedPath = writeCandidate(firstDirectory);
      writeCandidate(secondDirectory);
      return { entries: [firstDirectory, secondDirectory], expectation: expectPath(expectedPath) };
    },
  },
  {
    name: 'relative entry before an absolute match',
    prepare: ({ firstDirectory, secondDirectory, writeCandidate }) => {
      writeCandidate(firstDirectory);
      const expectedPath = writeCandidate(secondDirectory);
      return { entries: [relative(process.cwd(), firstDirectory), secondDirectory], expectation: expectPath(expectedPath) };
    },
  },
  {
    name: 'no match',
    prepare: ({ firstDirectory }) => ({ entries: [firstDirectory], expectation: noMatch }),
  },
  {
    name: 'regular file as a PATH entry',
    prepare: ({ scratchDirectory, secondDirectory, writeCandidate }) => {
      const fileEntry = join(scratchDirectory, PATH_FILE);
      writeFileSync(fileEntry, EMPTY_TEXT);
      const expectedPath = writeCandidate(secondDirectory);
      return { entries: [fileEntry, secondDirectory], expectation: expectPath(expectedPath) };
    },
  },
  {
    name: 'directory named git',
    prepare: ({ firstDirectory, gitCommand }) => {
      mkdirSync(join(firstDirectory, gitCommand));
      return { entries: [firstDirectory], expectation: noMatch };
    },
  },
  {
    name: 'file without an execute bit',
    prepare: ({ firstDirectory, writeCandidate }) => {
      chmodSync(writeCandidate(firstDirectory), NON_EXECUTABLE_MODE);
      return { entries: [firstDirectory], expectation: noMatch };
    },
  },
  {
    name: 'link to an executable git returns the link path',
    prepare: ({ firstDirectory, secondDirectory, writeCandidate, gitCommand }) => {
      const targetPath = writeCandidate(secondDirectory);
      const expectedPath = join(firstDirectory, gitCommand);
      symlinkSync(targetPath, expectedPath);
      return { entries: [firstDirectory], expectation: expectPath(expectedPath) };
    },
  },
  {
    name: 'dangling link',
    prepare: ({ firstDirectory, secondDirectory, gitCommand }) => {
      symlinkSync(join(secondDirectory, gitCommand), join(firstDirectory, gitCommand));
      return { entries: [firstDirectory], expectation: noMatch };
    },
  },
  {
    name: 'injected EACCES before a real match',
    prepare: ({ firstDirectory, secondDirectory, writeCandidate }) => {
      const deniedPath = writeCandidate(firstDirectory);
      const expectedPath = writeCandidate(secondDirectory);
      const checks = { stat: statSync, access: injectDeniedAccess(deniedPath) };
      return { entries: [firstDirectory, secondDirectory], expectation: expectPath(expectedPath), checks };
    },
  },
  {
    name: 'injected EIO names the failing path',
    prepare: ({ firstDirectory, gitCommand }) => ({
      entries: [firstDirectory],
      checks: { stat: throwStatFailure, access: checkAccess },
      expectation: { kind: THROWN_ERROR, path: join(firstDirectory, gitCommand) },
    }),
  },
];

const observeCall = (call) => {
  try {
    return expectPath(call());
  } catch (error) {
    return { kind: THROWN_ERROR, message: error.message };
  }
};

const checkRow = (context, row) => {
  const scratchDirectory = makeTemporaryDirectory(context);
  const markerPath = join(scratchDirectory, GIT_STARTED_MARKER);
  const firstDirectory = join(scratchDirectory, FIRST_DIRECTORY);
  const secondDirectory = join(scratchDirectory, SECOND_DIRECTORY);
  mkdirSync(firstDirectory);
  mkdirSync(secondDirectory);
  const writeCandidate = (directory) => writeMarkerGit(directory, markerPath);
  const { entries, checks, expectation } = row.prepare({
    scratchDirectory, firstDirectory, secondDirectory, writeCandidate, gitCommand: GIT_COMMAND,
  });
  const pathText = entries.join(delimiter);
  const observed = observeCall(() => findGit(pathText, checks));
  const gitStarted = existsSync(markerPath);
  const namesExpectedPath = observed.kind === THROWN_ERROR && expectation.kind === THROWN_ERROR
    && observed.message.includes(expectation.path);
  const rowOutcome = namesExpectedPath ? expectation : observed;
  assert.deepEqual({ gitStarted, rowOutcome }, { gitStarted: false, rowOutcome: expectation }, row.name);
};

const checkMarkerGitStarts = (context) => {
  const quotedDirectory = join(makeTemporaryDirectory(context), APOSTROPHE_DIRECTORY);
  mkdirSync(quotedDirectory);
  const markerPath = join(quotedDirectory, GIT_STARTED_MARKER);
  const markerOutcome = spawnSync(writeMarkerGit(quotedDirectory, markerPath), { encoding: TEXT_ENCODING });
  assert.equal(markerOutcome.status, SUCCESS_EXIT, markerOutcome.stderr);
  assert.equal(existsSync(markerPath), true);
};

it('spec:hostile-git/S4 findGit filters PATH over one table without running git', (context) => {
  for (const row of prepareRows()) checkRow(context, row);
  checkMarkerGitStarts(context);
});
