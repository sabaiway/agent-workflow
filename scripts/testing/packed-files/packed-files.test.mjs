import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, symlinkSync } from 'node:fs';
import { join, parse } from 'node:path';
import { after, describe, it } from 'node:test';
import { PACKAGE_JSON } from '../../../agent-workflow-kit/references/scripts/shared/index.mjs';
import { writeFixtureJson, writeFixtureText } from '../../../agent-workflow-kit/references/scripts/test-support/index.mjs';
import { EMPTY_TEXT, SUCCESS_EXIT, TEXT_TYPE } from '../process-text/index.mjs';
import { makeTemporaryDirectory } from '../repository-builders/index.mjs';

const PACKAGE_DIRECTORY = '/fixture/pack-reader';
const FIRST_PACKAGE = 'fixture-package';
const SECOND_PACKAGE = 'another-fixture-package';
const PACKAGE_VERSION = '1.0.0';
const INCLUDED_FILE = 'included.txt';
const OMITTED_FILE = 'excluded.txt';
const FIXTURE_TEXT = 'pack fixture\n';
const FAILING_PREPACK = 'exit 1';
const MISSING_ROOT = 'missing-root';
const FILE_ROOT = 'file-root';
const NESTED_ROOT = 'nested-root';
const LINKED_ROOT = 'linked-root';
const MISSING_PACKAGE = 'missing-package';
const START_FAILURE = 'injected npm start failure';
const TERMINATING_SIGNAL = 'SIGTERM';
const FAILED_EXIT = 1;
const OTHER_EXIT = 2;
const NO_EXIT_STATUS = null;
const IGNORE_CASE_FLAG = 'i';
const NPM_ERROR = 'injected npm diagnostic';
const INVALID_JSON = 'not JSON';
const JSON_NUMBER = 17;
const INVALID_PATH = 23;
const LISTING = 'listing';
const REFUSAL = 'refusal';
const LISTING_PATHS = Object.freeze([INCLUDED_FILE, OMITTED_FILE]);
const VALID_RECORD = Object.freeze({
  files: Object.freeze([Object.freeze({ path: INCLUDED_FILE }), Object.freeze({ path: OMITTED_FILE })]),
});
const defaultRun = Object.freeze({
  error: undefined, signal: null, status: SUCCESS_EXIT, stdout: EMPTY_TEXT, stderr: EMPTY_TEXT,
});
const JSON_FACT = /JSON/i;
const SHAPE_FACT = /(?:array|object|shape)/i;
const ENTRY_COUNT_FACT = /\b(?:one|single|exactly\s+1)\b/i;
const MISSING_STATUS_FACT = /\bnull\b/i;
const FILES_FACT = /\bfiles\b/i;
const PATH_FACT = /\bpath\b/i;
const TEMPORARY_ROOT_FACT = /temporary root/i;
const PACKAGE_DIRECTORY_FACT = /package directory/i;
const EXIT_STATUS_PATTERN_HEAD = '\\b(?:exit(?:ed)?|status|code)\\b[^\\w\\n-]*(?:with )?';

const makeExitStatusPattern = (status) => new RegExp(`${EXIT_STATUS_PATTERN_HEAD}${status}\\b`, IGNORE_CASE_FLAG);
const failedExitFact = makeExitStatusPattern(FAILED_EXIT);
const otherExitFact = makeExitStatusPattern(OTHER_EXIT);

const statesFact = (message, fact) => (typeof fact === TEXT_TYPE ? message.includes(fact) : fact.test(message));

const assertRefusal = (read, { location, facts }) => {
  assert.throws(read, (error) => {
    assert.ok(error instanceof Error);
    assert.ok(error.message.includes(location), error.message);
    for (const fact of facts) assert.ok(statesFact(error.message, fact), `${fact}: ${error.message}`);
    return true;
  });
};

const readerCases = [
  { name: 'an array of one record returns frozen paths in npm order', kind: LISTING, answer: [VALID_RECORD] },
  { name: 'an object of one record returns frozen paths in npm order', kind: LISTING, answer: { [FIRST_PACKAGE]: VALID_RECORD } },
  { name: 'a failed spawn names its error', kind: REFUSAL, outcome: { error: new Error(START_FAILURE), status: NO_EXIT_STATUS }, facts: [START_FAILURE] },
  { name: 'a signal names the terminating signal', kind: REFUSAL, outcome: { signal: TERMINATING_SIGNAL, status: NO_EXIT_STATUS }, facts: [TERMINATING_SIGNAL] },
  { name: 'exit status 1 names the status and quotes npm stderr', kind: REFUSAL, outcome: { status: FAILED_EXIT, stderr: NPM_ERROR }, facts: [failedExitFact, NPM_ERROR] },
  { name: 'exit status 2 is refused by status', kind: REFUSAL, outcome: { status: OTHER_EXIT }, facts: [otherExitFact] },
  { name: 'a null status without a signal is refused by status', kind: REFUSAL, outcome: { status: NO_EXIT_STATUS }, facts: [MISSING_STATUS_FACT] },
  { name: 'stdout that is not JSON is refused', kind: REFUSAL, outcome: { stdout: INVALID_JSON }, facts: [JSON_FACT] },
  { name: 'a JSON null is refused', kind: REFUSAL, answer: null, facts: [SHAPE_FACT] },
  { name: 'a JSON number is refused', kind: REFUSAL, answer: JSON_NUMBER, facts: [SHAPE_FACT] },
  { name: 'an empty array is refused', kind: REFUSAL, answer: [], facts: [ENTRY_COUNT_FACT] },
  { name: 'an empty object is refused', kind: REFUSAL, answer: {}, facts: [ENTRY_COUNT_FACT] },
  { name: 'an array of two records is refused', kind: REFUSAL, answer: [VALID_RECORD, VALID_RECORD], facts: [ENTRY_COUNT_FACT] },
  { name: 'an object of two records is refused', kind: REFUSAL, answer: { [FIRST_PACKAGE]: VALID_RECORD, [SECOND_PACKAGE]: VALID_RECORD }, facts: [ENTRY_COUNT_FACT] },
  { name: 'a record without a files array is refused', kind: REFUSAL, answer: [{}], facts: [FILES_FACT] },
  { name: 'a null record is refused as one without a files array', kind: REFUSAL, answer: [null], facts: [FILES_FACT] },
  { name: 'a file entry missing its path is refused', kind: REFUSAL, answer: [{ files: [{}] }], facts: [PATH_FACT] },
  { name: 'a null file entry is refused as one without a path', kind: REFUSAL, answer: [{ files: [null] }], facts: [PATH_FACT] },
  { name: 'a file entry with an empty path is refused', kind: REFUSAL, answer: [{ files: [{ path: EMPTY_TEXT }] }], facts: [PATH_FACT] },
  { name: 'a file entry with a non-string path is refused', kind: REFUSAL, answer: [{ files: [{ path: INVALID_PATH }] }], facts: [PATH_FACT] },
];

const makeChildOutcome = ({ answer, outcome }) => ({ ...defaultRun, stdout: JSON.stringify(answer) ?? EMPTY_TEXT, ...outcome });

describe('spec:packed-files/S1 reads the child outcome', () => {
  for (const scenario of readerCases) {
    it(scenario.name, async () => {
      const { readPackListing } = await import('./packed-files.mjs');
      const read = () => readPackListing(PACKAGE_DIRECTORY, makeChildOutcome(scenario));
      if (scenario.kind === REFUSAL) {
        assertRefusal(read, { location: PACKAGE_DIRECTORY, facts: scenario.facts });
        return;
      }
      const paths = read();
      assert.deepEqual(paths, LISTING_PATHS);
      assert.ok(Object.isFrozen(paths));
    });
  }
});

const seedValidPackage = (directory, listedFile = INCLUDED_FILE) => {
  const manifest = {
    name: FIRST_PACKAGE, version: PACKAGE_VERSION, files: [listedFile], scripts: { prepack: FAILING_PREPACK },
  };
  writeFixtureJson(directory, { relativePath: PACKAGE_JSON, document: manifest });
  for (const path of LISTING_PATHS) writeFixtureText(directory, { relativePath: path, text: FIXTURE_TEXT });
};

const readDirectoryEntries = (directory) => readdirSync(directory).sort();

describe('spec:packed-files/S2 lists a package and cleans up its temporary files', () => {
  const context = { after };
  const temporaryRoot = makeTemporaryDirectory(context);
  const validPackage = makeTemporaryDirectory(context);
  const invalidPackage = makeTemporaryDirectory(context);
  const holderPackage = makeTemporaryDirectory(context);
  const secondPackage = makeTemporaryDirectory(context);
  const invalidRoots = makeTemporaryDirectory(context);
  seedValidPackage(validPackage);
  seedValidPackage(holderPackage);
  seedValidPackage(secondPackage, OMITTED_FILE);
  writeFixtureText(invalidPackage, { relativePath: PACKAGE_JSON, text: INVALID_JSON });
  writeFixtureText(invalidRoots, { relativePath: FILE_ROOT, text: FIXTURE_TEXT });
  const nestedRoot = join(holderPackage, NESTED_ROOT);
  mkdirSync(nestedRoot);
  const linkedRoot = join(invalidRoots, LINKED_ROOT);
  symlinkSync(validPackage, linkedRoot);
  const missingRoot = join(invalidRoots, MISSING_ROOT);
  const fileRoot = join(invalidRoots, FILE_ROOT);
  const missingPackage = join(invalidRoots, MISSING_PACKAGE);
  const filesystemRoot = parse(temporaryRoot).root;
  const packages = [validPackage, invalidPackage, holderPackage, secondPackage].map((directory) => [directory, readDirectoryEntries(directory)]);

  const listingCases = [
    {
      name: 'lists each package in the order given with its own files, running no failing prepack script',
      kind: LISTING, directories: [validPackage, secondPackage], cacheParent: temporaryRoot,
      listings: [[validPackage, [INCLUDED_FILE, PACKAGE_JSON].sort()], [secondPackage, [OMITTED_FILE, PACKAGE_JSON].sort()]],
    },
    {
      name: 'refuses an invalid package manifest with the package directory and npm exit status',
      kind: REFUSAL, directories: [invalidPackage], cacheParent: temporaryRoot, location: invalidPackage, facts: [failedExitFact],
    },
    {
      name: 'refuses a missing temporary root by name',
      kind: REFUSAL, directories: [validPackage], cacheParent: missingRoot, location: missingRoot, facts: [TEMPORARY_ROOT_FACT],
    },
    {
      name: 'refuses a temporary root that is a regular file by name',
      kind: REFUSAL, directories: [validPackage], cacheParent: fileRoot, location: fileRoot, facts: [TEMPORARY_ROOT_FACT],
    },
    {
      name: 'refuses a temporary root that is a package directory, naming both',
      kind: REFUSAL, directories: [validPackage], cacheParent: validPackage, location: validPackage, facts: [TEMPORARY_ROOT_FACT],
    },
    {
      name: 'refuses a temporary root linked to a package directory, naming both',
      kind: REFUSAL, directories: [validPackage], cacheParent: linkedRoot, location: linkedRoot, facts: [validPackage, TEMPORARY_ROOT_FACT],
    },
    {
      name: 'refuses a temporary root inside a later package before npm runs for an earlier one',
      kind: REFUSAL, directories: [invalidPackage, holderPackage], cacheParent: nestedRoot, location: nestedRoot, facts: [holderPackage, TEMPORARY_ROOT_FACT],
    },
    {
      name: 'refuses the filesystem root as a package directory, since it holds every temporary root',
      kind: REFUSAL, directories: [filesystemRoot], cacheParent: temporaryRoot, location: temporaryRoot, facts: [TEMPORARY_ROOT_FACT],
    },
    {
      name: 'refuses a missing package directory by name',
      kind: REFUSAL, directories: [missingPackage], cacheParent: temporaryRoot, location: missingPackage, facts: [PACKAGE_DIRECTORY_FACT],
    },
  ];

  for (const scenario of listingCases) {
    it(scenario.name, async () => {
      const { listPackedFiles } = await import('./index.mjs');
      const list = () => listPackedFiles(scenario.directories, { temporaryRoot: scenario.cacheParent });
      if (scenario.kind === REFUSAL) {
        assertRefusal(list, scenario);
      } else {
        const listings = list();
        assert.ok(Object.isFrozen(listings));
        assert.ok(listings.every((pair) => Object.isFrozen(pair)));
        assert.deepEqual(listings.map(([directory, paths]) => [directory, [...paths].sort()]), scenario.listings);
      }
      assert.deepEqual(readDirectoryEntries(temporaryRoot), [], temporaryRoot);
      assert.deepEqual(readDirectoryEntries(nestedRoot), [], nestedRoot);
      for (const [directory, entries] of packages) {
        assert.deepEqual(readDirectoryEntries(directory), entries, directory);
      }
    });
  }
});
