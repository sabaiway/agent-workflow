import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { makeTemporaryDirectory, makeEnvironment, GIT_DIRECTORY } from '../../../agent-workflow-kit/tools/coverage-check-harness.test.mjs';
import {
  makeRepository, makeFifo, composeList, GIT_ADD_ARGUMENTS, GIT_COMMIT_ARGUMENTS, SCRIPTS_SUITE, TEST_SOURCE, EMPTY_TEXT,
} from './harness.test.mjs';
import { writeFixtureText } from '../../../agent-workflow-memory/references/scripts/test-support/index.mjs';

const LIST_FILE = 'suites.json';
const CANON = 'canon/';
const KIT = 'kit/';
const MIRROR = 'kit/canon/';
const OUTSIDE_CANON_FOLDER = 'outside/';
const PAIRS = [{ canon: CANON, mirror: MIRROR }];
const OUTSIDE_PAIR = { canon: OUTSIDE_CANON_FOLDER, mirror: 'kit/outside/' };
const KEEP_FILE = 'scripts/keep.test.mjs';
const EXCLUDED_FILE = 'scripts/excluded.test.mjs';
const MISSING_FILE = 'scripts/missing.test.mjs';
const IGNORED_FILE = 'ignored.test.mjs';
const IGNORE_FILE = '.gitignore';
const IGNORE_TEXT = 'ignored.test.mjs\n';
const NON_TEST = 'scripts/source.mjs';
const LINK_FILE = 'scripts/x.test.mjs';
const DANGLING_FILE = 'scripts/y.test.mjs';
const LINKED_TEST = 'scripts/nested/linked.test.mjs';
const FIFO_TEST = 'scripts/fifo.test.mjs';
const INVALID_UTF8_BYTE = 0xff;
const TEST_SUFFIX = '.test.mjs';
const nonUtf8Leaf = Buffer.concat([Buffer.from([INVALID_UTF8_BYTE]), Buffer.from(TEST_SUFFIX)]);
const NON_UTF8_HEX = '736372697074732fff2e746573742e6d6a73';
const NESTED_FOLDER = 'scripts/nested';
const TARGET_FOLDER = '.git/linked-target';
const OUTSIDE_TRACKED = 'outside/tracked.test.mjs';
const OUTSIDE_UNTRACKED = 'outside/untracked.test.mjs';
const CANON_FILE = 'canon/equal.test.mjs';
const MIRROR_FILE = 'kit/canon/equal.test.mjs';
const KIT_KEEP_FILE = 'kit/keep.test.mjs';
const DIVERGENT_SOURCE = 'export const fixture = false;\n';
const REASON = 'fixture exclusion';
const MISSING_SUITE = 'missing-suite';
const EMPTY_SUITE = 'empty-suite';
const UNMATCHED_EXCLUSION = 'unmatched-exclusion';
const NOT_REGULAR = 'not-regular-test-file';
const UNREACHED_FILE = 'unreached-test-file';
const GIT_FAILED = 'git-listing-failed';
const GIT_INDEX_PATH = '.git/index';
const STRING_TYPE = 'string';
const ONE_FINDING = 1;
const EMPTY_LENGTH = 0;
const CONFLICT_BRANCH = 'other-side';
const CHECKOUT_SIDE = ['checkout', '-qb', CONFLICT_BRANCH];
const CHECKOUT_PREVIOUS = ['checkout', '-q', '-'];
const MERGE_COMMAND = 'merge';
const LIST_UNMERGED = ['ls-files', '--unmerged', '--'];
const validList = composeList({ exclusions: [{ path: EXCLUDED_FILE, reason: REASON }] });
const validText = JSON.stringify(validList);
const TEXT_SETUP = 'text';
const LINK_SETUP = 'link';
const LINK_TARGET_FILE = 'target.json';
const STRAY_KEY = 'strayKey';
const UNREADABLE_DEFECT = 'unreadable';
const FIFO_CLASS = 'FIFO';
const CHILD_TIMEOUT = 3000;
const KILL_SIGNAL = 'SIGKILL';
const TEXT_ENCODING = 'utf8';
const SUCCESS_EXIT = 0;
const MODULE_INPUT_FLAG = '--input-type=module';
const EVALUATE_FLAG = '-e';
const readInChild = `const { readSuiteList } = await import(${JSON.stringify(new URL('./list.mjs', import.meta.url).href)});
try { readSuiteList(process.argv[1]); } catch (error) { process.stdout.write(error.message); }`;
const composeReaderText = (overrides) => JSON.stringify({ ...composeList(), ...overrides });
const composeExclusions = (paths = []) => paths.map((path) => ({ path, reason: REASON }));
const readerRows = [
  { name: 'symbolic link at the file', setup: LINK_SETUP, text: validText, defect: 'symbolic link' },
  { name: 'duplicate key', setup: TEXT_SETUP, text: '{"schema":1,"schema":1,"suites":["scripts/"],"exclusions":[]}', defect: ['malformed', '"schema"'] },
  { name: 'unknown top key', setup: TEXT_SETUP, text: composeReaderText({ [STRAY_KEY]: 0 }), defect: JSON.stringify(STRAY_KEY) },
  { name: 'unknown exclusion key', setup: TEXT_SETUP, text: composeReaderText({ exclusions: [{ path: 'a.test.mjs', reason: 'fixture', [STRAY_KEY]: 0 }] }), defect: JSON.stringify(STRAY_KEY) },
  { name: 'wrong type of suites', setup: TEXT_SETUP, text: composeReaderText({ suites: false }), defect: '"suites"' },
  { name: 'exclusions not an array', setup: TEXT_SETUP, text: composeReaderText({ exclusions: {} }), defect: '"exclusions"' },
  { name: 'wrong schema', setup: TEXT_SETUP, text: composeReaderText({ schema: 2 }), defect: 'schema' },
  { name: 'empty suites', setup: TEXT_SETUP, text: composeReaderText({ suites: [] }), defect: 'empty' },
  { name: 'unclean suite path', setup: TEXT_SETUP, text: composeReaderText({ suites: ['a/../scripts/'] }), defect: '"a/../scripts/"' },
  { name: 'missing final slash', setup: TEXT_SETUP, text: composeReaderText({ suites: ['scripts'] }), defect: '"scripts"' },
  { name: 'unclean exclusion path', setup: TEXT_SETUP, text: composeReaderText({ exclusions: composeExclusions(['a/../b.test.mjs']) }), defect: '"a/../b.test.mjs"' },
  { name: 'non-test exclusion', setup: TEXT_SETUP, text: composeReaderText({ exclusions: [{ path: 'a.mjs', reason: 'fixture' }] }), defect: '"a.mjs"' },
  { name: 'non-string reason', setup: TEXT_SETUP, text: composeReaderText({ exclusions: [{ path: 'a.test.mjs', reason: 1 }] }), defect: 'reason' },
  { name: 'duplicate suite', setup: TEXT_SETUP, text: composeReaderText({ suites: [SCRIPTS_SUITE, SCRIPTS_SUITE] }), defect: '"scripts/"' },
  { name: 'nested suite', setup: TEXT_SETUP, text: composeReaderText({ suites: [SCRIPTS_SUITE, 'scripts/nested/'] }), defect: ['"scripts/"', '"scripts/nested/"'] },
  { name: 'duplicate exclusion', setup: TEXT_SETUP, text: composeReaderText({ exclusions: [{ path: 'a.test.mjs', reason: 'first' }, { path: 'a.test.mjs', reason: 'second' }] }), defect: '"a.test.mjs"' },
  { name: 'empty reason', setup: TEXT_SETUP, text: composeReaderText({ exclusions: [{ path: 'a.test.mjs', reason: '' }] }), defect: 'reason' },
  { name: 'whitespace reason', setup: TEXT_SETUP, text: composeReaderText({ exclusions: [{ path: 'a.test.mjs', reason: '  ' }] }), defect: 'reason' },
];

const writeSource = (root, { path, source = TEST_SOURCE }) => writeFixtureText(root, { relativePath: path, text: source });
const writeSources = (root, paths) => {
  for (const path of paths) writeSource(root, { path });
};
const replaceWithFifo = ({ root }) => {
  rmSync(join(root, FIFO_TEST));
  makeFifo(join(root, FIFO_TEST));
};
const makeLinkedFolder = ({ root }) => {
  renameSync(join(root, NESTED_FOLDER), join(root, TARGET_FOLDER));
  symlinkSync(join(root, TARGET_FOLDER), join(root, NESTED_FOLDER));
};
const TRACKED = 'tracked';
const UNTRACKED = 'untracked';
const TEXT_FILE = 'text';
const LINK_FILE_KIND = 'link';
const composeTrackedFiles = (paths) => paths.map((path) => ({ path, state: TRACKED, kind: TEXT_FILE }));
const judgeRows = [
  { name: 'missing suite', suites: [SCRIPTS_SUITE], expected: [{ kind: MISSING_SUITE, path: SCRIPTS_SUITE }] },
  { name: 'empty suite', folders: [SCRIPTS_SUITE], expected: [{ kind: EMPTY_SUITE, path: SCRIPTS_SUITE }] },
  { name: 'non-test only', files: composeTrackedFiles([NON_TEST]), expected: [{ kind: EMPTY_SUITE, path: SCRIPTS_SUITE }] },
  { name: 'excluded only', files: composeTrackedFiles([EXCLUDED_FILE]), excluded: [EXCLUDED_FILE], expected: [{ kind: EMPTY_SUITE, path: SCRIPTS_SUITE }] },
  { name: 'identical mirror only', suites: [CANON, KIT], files: composeTrackedFiles([CANON_FILE, MIRROR_FILE]), pairs: PAIRS, expected: [{ kind: EMPTY_SUITE, path: KIT }] },
  { name: 'unmatched exclusion', files: composeTrackedFiles([KEEP_FILE]), excluded: [MISSING_FILE], expected: [{ kind: UNMATCHED_EXCLUSION, path: MISSING_FILE }] },
  { name: 'tracked link', files: [...composeTrackedFiles([KEEP_FILE]), { path: LINK_FILE, state: TRACKED, kind: LINK_FILE_KIND, target: KEEP_FILE }], expected: [{ kind: NOT_REGULAR, path: LINK_FILE }] },
  { name: 'dangling tracked link', files: [...composeTrackedFiles([KEEP_FILE]), { path: DANGLING_FILE, state: TRACKED, kind: LINK_FILE_KIND, target: MISSING_FILE }], expected: [{ kind: NOT_REGULAR, path: DANGLING_FILE }] },
  { name: 'tracked test under replaced folder', files: composeTrackedFiles([KEEP_FILE, LINKED_TEST]), afterStage: makeLinkedFolder, expected: [{ kind: NOT_REGULAR, path: LINKED_TEST }] },
  { name: 'tracked test replaced by a FIFO', files: composeTrackedFiles([KEEP_FILE, FIFO_TEST]), afterStage: replaceWithFifo, expected: [{ kind: NOT_REGULAR, path: FIFO_TEST }] },
  { name: 'unreached tracked and untracked tests', files: [...composeTrackedFiles([KEEP_FILE, OUTSIDE_TRACKED]), { path: OUTSIDE_UNTRACKED, state: UNTRACKED, kind: TEXT_FILE }],
    expected: [{ kind: UNREACHED_FILE, path: OUTSIDE_TRACKED }, { kind: UNREACHED_FILE, path: OUTSIDE_UNTRACKED }] },
  { name: 'ignored test is no finding', files: [...composeTrackedFiles([KEEP_FILE]), { path: IGNORE_FILE, state: UNTRACKED, kind: TEXT_FILE, source: IGNORE_TEXT },
    { path: IGNORED_FILE, state: UNTRACKED, kind: TEXT_FILE }], expected: [] },
  { name: 'accepted tree', suites: [CANON, KIT], files: composeTrackedFiles([CANON_FILE, MIRROR_FILE, KIT_KEEP_FILE]), pairs: PAIRS, expected: [] },
];
const writeSeedFile = (root, file) => {
  if (file.kind === LINK_FILE_KIND) return symlinkSync(join(root, file.target), join(root, file.path));
  return writeSource(root, file);
};
const seedJudgement = (repository, row) => {
  const { root, check } = repository;
  const files = row.files ?? [];
  for (const folder of row.folders ?? []) mkdirSync(join(root, folder), { recursive: true });
  for (const file of files.filter((file) => file.state === TRACKED)) writeSeedFile(root, file);
  check(GIT_ADD_ARGUMENTS);
  row.afterStage?.(repository);
  for (const file of files.filter((file) => file.state === UNTRACKED)) writeSeedFile(root, file);
};

const IGNORED_SUITE_FILE = 'scripts/ignored.test.mjs';
const SPACE_FILE = 'scripts/with space.test.mjs';
const TAB = '\t';
const TAB_FILE = `scripts/with${TAB}tab.test.mjs`;
const UNTRACKED_FILE = 'scripts/untracked.test.mjs';
const CONFLICT_FILE = 'scripts/conflict.test.mjs';
const DIVERGENT_CANON = 'canon/divergent.test.mjs';
const DIVERGENT_MIRROR = 'kit/canon/divergent.test.mjs';
const MISSING_CANON_MIRROR = 'kit/canon/missing.test.mjs';
const EXCLUDED_CANON = 'canon/excluded.test.mjs';
const EXCLUDED_CANON_MIRROR = 'kit/canon/excluded.test.mjs';
const OUTSIDE_CANON = 'outside/equal.test.mjs';
const OUTSIDE_MIRROR = 'kit/outside/equal.test.mjs';
const CONFLICT_SOURCE = 'export const fixture = 3;\n';
const COMMIT_SIDE = ['commit', '-qam', 'side'];
const COMMIT_MAIN = ['commit', '-qam', 'main'];
const MERGE_FAILURE = 1;
const TRACKED_FILES = [KEEP_FILE, SPACE_FILE, TAB_FILE, EXCLUDED_FILE, MISSING_FILE, CONFLICT_FILE, CANON_FILE, MIRROR_FILE,
  DIVERGENT_CANON, DIVERGENT_MIRROR, MISSING_CANON_MIRROR, EXCLUDED_CANON, EXCLUDED_CANON_MIRROR, OUTSIDE_CANON, OUTSIDE_MIRROR];
const EXPECTED_FILES = [KEEP_FILE, SPACE_FILE, TAB_FILE, UNTRACKED_FILE, CONFLICT_FILE, CANON_FILE, DIVERGENT_CANON,
  DIVERGENT_MIRROR, MISSING_CANON_MIRROR, EXCLUDED_CANON_MIRROR, OUTSIDE_MIRROR];
const createConflict = ({ root, check, run }) => {
  check(GIT_COMMIT_ARGUMENTS);
  check(CHECKOUT_SIDE);
  writeSource(root, { path: CONFLICT_FILE, source: DIVERGENT_SOURCE });
  check(COMMIT_SIDE);
  check(CHECKOUT_PREVIOUS);
  writeSource(root, { path: CONFLICT_FILE, source: CONFLICT_SOURCE });
  check(COMMIT_MAIN);
  const mergeOutcome = run([MERGE_COMMAND, CONFLICT_BRANCH]);
  assert.ifError(mergeOutcome.error);
  assert.equal(mergeOutcome.signal, null);
  assert.equal(mergeOutcome.status, MERGE_FAILURE, mergeOutcome.stderr);
  assert.ok(check([...LIST_UNMERGED, CONFLICT_FILE]).stdout.includes(CONFLICT_FILE));
};
const seedExpansion = (repository) => {
  const { root, check } = repository;
  writeSources(root, TRACKED_FILES);
  writeSource(root, { path: DIVERGENT_MIRROR, source: DIVERGENT_SOURCE });
  writeSource(root, { path: IGNORE_FILE, source: IGNORE_TEXT });
  check(GIT_ADD_ARGUMENTS);
  createConflict(repository);
  rmSync(join(root, MISSING_FILE));
  writeSources(root, [UNTRACKED_FILE, IGNORED_FILE, IGNORED_SUITE_FILE, NON_TEST]);
};

const prepareListPath = (listPath, row) => {
  if (row.setup !== LINK_SETUP) return writeFileSync(listPath, row.text);
  const targetPath = join(dirname(listPath), LINK_TARGET_FILE);
  writeFileSync(targetPath, row.text);
  return symlinkSync(targetPath, listPath);
};

describe('spec:suite-list/S1 the reader over literal texts accepts a valid list and refuses, naming the file and the defect, a FIFO at the file\'s path, read without blocking, a ' +
  'symbolic link at the file\'s path, a duplicate key, an unknown key at the top and in an exclusion, a suites value of the wrong type, an exclusions value that is no array, a schema ' +
  'other than 1, an empty suites array, a suite path holding a .. segment, a suite path that does not end in /, an exclusion path holding a .. segment, an exclusion path that does not ' +
  'end in .test.mjs, a reason that is no string, a duplicate suite, two suites where one lies inside the other, a duplicate exclusion, and an exclusion whose reason is empty or only ' +
  'white space', () => {
  it('valid list', async (context) => {
    const { readSuiteList } = await import('./list.mjs');
    const listPath = join(makeTemporaryDirectory(context), LIST_FILE);
    writeFileSync(listPath, validText);
    assert.deepEqual(readSuiteList(listPath), validList);
  });
  for (const row of readerRows) {
    it(row.name, async (context) => {
      const { readSuiteList } = await import('./list.mjs');
      const listPath = join(makeTemporaryDirectory(context), LIST_FILE);
      prepareListPath(listPath, row);
      assert.throws(() => readSuiteList(listPath), (error) => {
        assert.ok(error instanceof Error);
        assert.ok(error.message.includes(listPath), error.message);
        const defectText = error.message.replaceAll(listPath, EMPTY_TEXT);
        assert.ok([].concat(row.defect).every((token) => defectText.includes(token)), error.message);
        return true;
      });
      return undefined;
    });
  }
  it('FIFO at the file\'s path', (context) => {
    const root = makeTemporaryDirectory(context);
    const listPath = join(root, LIST_FILE);
    makeFifo(listPath);
    const child = spawnSync(process.execPath, [MODULE_INPUT_FLAG, EVALUATE_FLAG, readInChild, listPath],
      { encoding: TEXT_ENCODING, env: makeEnvironment(root), timeout: CHILD_TIMEOUT, killSignal: KILL_SIGNAL });
    assert.ifError(child.error);
    assert.equal(child.status, SUCCESS_EXIT, child.stderr);
    assert.ok(child.stdout.includes(listPath), child.stdout);
    const defectText = child.stdout.replaceAll(listPath, EMPTY_TEXT);
    assert.ok([UNREADABLE_DEFECT, FIFO_CLASS].every((token) => defectText.includes(token)), child.stdout);
  });
});
describe('spec:suite-list/S2 the judgement over a temp git repository refuses, naming each finding and running nothing, a missing suite, an empty suite folder, a suite holding only a non-test file, a suite ' +
  'whose only test file is excluded, a suite whose only test file is a byte-equal mirror copy whose canon runs, an exclusion naming no git-listed test file, a tracked symbolic link named x.test.mjs under ' +
  'a suite, a dangling tracked symbolic link named y.test.mjs under a suite, a tracked test file whose folder was replaced by a symbolic link, a tracked test file replaced by a FIFO, a tracked test file ' +
  'and an untracked one git does not ignore that no suite reaches, each named, and a git listing that fails, as one listing a tracked test file whose name is not UTF-8 does, naming its hex; a test file ' +
  'git ignores is no finding; a tree that keeps every rule is accepted', () => {
  for (const row of judgeRows) {
    it(row.name, async (context) => {
      const { judgeSuiteList } = await import('./list.mjs');
      const repository = makeRepository(context);
      seedJudgement(repository, row);
      const list = composeList({ suites: row.suites, exclusions: composeExclusions(row.excluded) });
      const findings = judgeSuiteList(repository.root, { list, pairs: row.pairs ?? [], environment: repository.environment });
      assert.deepEqual(findings, row.expected);
    });
  }
  it('a tracked test file whose name is not UTF-8 fails the listing naming its hex', async (context) => {
    const { judgeSuiteList } = await import('./list.mjs');
    const repository = makeRepository(context);
    writeSource(repository.root, { path: KEEP_FILE });
    writeFileSync(Buffer.concat([Buffer.from(join(repository.root, SCRIPTS_SUITE)), nonUtf8Leaf]), TEST_SOURCE);
    repository.check(GIT_ADD_ARGUMENTS);
    const findings = judgeSuiteList(repository.root, { list: composeList(), pairs: [], environment: repository.environment });
    assert.equal(findings.length, ONE_FINDING);
    const [finding] = findings;
    assert.equal(finding.kind, GIT_FAILED);
    assert.ok(finding.cause.includes(NON_UTF8_HEX), finding.cause);
  });
  it('failed git listing is a finding', async (context) => {
    const { judgeSuiteList } = await import('./list.mjs');
    const root = makeTemporaryDirectory(context);
    writeSource(root, { path: KEEP_FILE });
    const findings = judgeSuiteList(root, { list: composeList(), pairs: [], environment: makeEnvironment(root, { PATH: makeTemporaryDirectory(context) }) });
    assert.equal(findings.length, ONE_FINDING);
    const [finding] = findings;
    assert.equal(finding.kind, GIT_FAILED);
    assert.equal(typeof finding.cause, STRING_TYPE);
    assert.ok(finding.cause.length > EMPTY_LENGTH);
  });
});
describe('spec:suite-list/S3 the expansion over a temp git repository with GIT_DIR and GIT_WORK_TREE naming another repository in the caller\'s environment: the files are the tracked and untracked-not-ignored ' +
  'test files under the suites, sorted, minus the exclusions; a listed path gone from disk is skipped; a test file whose name holds a space stays one file, and a path git lists twice (an unmerged index ' +
  'entry) runs once; a mirror test copy byte-equal to its canon is left out, while a divergent copy, a copy with no canon file, a byte-equal copy whose canon is excluded and one whose canon lies under no ' +
  'suite each stay in the list', () => {
  it('expands the intended repository once per file with only eligible mirrors omitted', async (context) => {
    const { expandSuiteList } = await import('./list.mjs');
    const repository = makeRepository(context);
    seedExpansion(repository);
    const otherRepository = makeRepository(context);
    writeSource(otherRepository.root, { path: KIT_KEEP_FILE });
    otherRepository.check(GIT_ADD_ARGUMENTS);
    const environment = { ...repository.environment, GIT_DIR: join(otherRepository.root, GIT_DIRECTORY), GIT_WORK_TREE: otherRepository.root,
      GIT_COMMON_DIR: join(otherRepository.root, GIT_DIRECTORY), GIT_INDEX_FILE: join(otherRepository.root, GIT_INDEX_PATH) };
    const list = composeList({ suites: [SCRIPTS_SUITE, CANON, KIT], exclusions: composeExclusions([EXCLUDED_FILE, EXCLUDED_CANON]) });
    const files = expandSuiteList(repository.root, { list, pairs: [...PAIRS, OUTSIDE_PAIR], environment });
    assert.deepEqual(files, EXPECTED_FILES.toSorted());
  });
});
