import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { realpathSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import {
  GIT_DIRECTORY, GIT_DIRECTORY_VARIABLE, makeTemporaryDirectory, makeEnvironment, initializeRepository, makeCommittedRepository,
} from '../../../scripts/testing/repository-builders/index.mjs';
import {
  LCOV_VARIABLE, PAIRS_PATH, CANON_FILE, MIRROR_FILE, SOURCE_LINES, LINE_FEED, writePairs, MALFORMED_PAIRS_TEXT, composeLcov, swapEnvironment,
} from '../coverage-check-harness.test.mjs';
import { resolveLcovPath, composeCoverageKey, checkCoverage } from './coverage.mjs';
import { readDeclaredList, judgeDeclaredList } from '../coverage-declared/index.mjs';
import { runCommandLine } from '../coverage-check.mjs';
import { runCheckerTail } from '../checker-block/index.mjs';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';

const EXPECTED_BASENAME = 'agent-workflow-lcov.info';
const OVERRIDE_PATH = '/tmp/l.info';
const EXTRA_ENVIRONMENT = { [LCOV_VARIABLE]: OVERRIDE_PATH };
const SOURCE_FILE = 'lib.mjs';
const MISSING_FILE = 'vanished-under-us.mjs';
const LOOP_FILE = 'loop.mjs';
const NESTED_MISSING_FILE = 'lib.mjs/below.mjs';
const MISSING_PATHS = [MISSING_FILE, NESTED_MISSING_FILE];
const KEY_MESSAGE = 'the key must be the expected absolute path';
const LOOP_ERROR_PATTERN = /loop\.mjs.*ELOOP/;
const SOURCE = 'export const first = 1;\n';
const REDIRECTED_LOCATION_PATTERN = /git location redirected: /;
const GIT_WORK_TREE_VARIABLE = 'GIT_WORK_TREE';
const GIT_COMMON_DIRECTORY_VARIABLE = 'GIT_COMMON_DIR';

const getLcovPath = (root) => join(root, GIT_DIRECTORY, EXPECTED_BASENAME);
const prepareRepository = (root) => {
  initializeRepository(root);
  return makeEnvironment(root);
};
const prepareRedirected = (root, context) => {
  initializeRepository(root);
  const elsewhere = makeTemporaryDirectory(context);
  initializeRepository(elsewhere);
  const gitDirectory = join(elsewhere, GIT_DIRECTORY);
  return makeEnvironment(root, {
    [GIT_DIRECTORY_VARIABLE]: gitDirectory,
    [GIT_WORK_TREE_VARIABLE]: elsewhere,
    [GIT_COMMON_DIRECTORY_VARIABLE]: gitDirectory,
  });
};
const RETURNS = 'returns';
const THROWS = 'throws';
const locationRows = [
  { name: 'the variable overrides the git location', prepare: (root) => makeEnvironment(root, EXTRA_ENVIRONMENT), outcome: RETURNS, composeExpected: () => OVERRIDE_PATH },
  { name: 'a work tree uses its git directory', prepare: prepareRepository, outcome: RETURNS, composeExpected: getLcovPath },
  { name: 'outside a repository returns null', prepare: (root) => makeEnvironment(root), outcome: RETURNS, composeExpected: () => null },
  { name: 'a redirected location throws naming its state', prepare: prepareRedirected, outcome: THROWS, defect: REDIRECTED_LOCATION_PATTERN },
];

describe('resolveLcovPath outcomes', () => {
  for (const row of locationRows) {
    it(row.name, (context) => {
      const root = makeTemporaryDirectory(context);
      const environment = row.prepare(root, context);
      if (row.outcome === THROWS) return assert.throws(() => resolveLcovPath(root, environment), row.defect);
      return assert.equal(resolveLcovPath(root, environment), row.composeExpected(root));
    });
  }
});

const prepareSource = (root) => writeFixtureText(root, { relativePath: SOURCE_FILE, text: SOURCE });
const prepareLoop = (root) => symlinkSync(LOOP_FILE, join(root, LOOP_FILE));
const keyRows = [
  { name: 'regular file', path: SOURCE_FILE, prepare: prepareSource, outcome: RETURNS, composeExpected: (root) => realpathSync(join(root, SOURCE_FILE)) },
  ...MISSING_PATHS.map((path) => ({ name: `missing path ${path}`, path, prepare: prepareSource, outcome: RETURNS, composeExpected: (root) => join(root, path) })),
  { name: 'symlink loop', path: LOOP_FILE, prepare: prepareLoop, outcome: THROWS, defect: LOOP_ERROR_PATTERN },
];
describe('composeCoverageKey outcomes', () => {
  for (const row of keyRows) {
    it(row.name, (context) => {
      const root = makeTemporaryDirectory(context);
      row.prepare(root);
      if (row.outcome === THROWS) return assert.throws(() => composeCoverageKey(root, row.path), row.defect);
      return assert.equal(composeCoverageKey(root, row.path), row.composeExpected(root), KEY_MESSAGE);
    });
  }
});

const DECLARED_SCHEMA = 1;
const DECLARED_PATH = 'docs/ai/coverage-declared.json';
const GAP_LINE = 2;
const COVERED_WITH_GAP = [1, 3];
const SOURCE_TEXT = 'export const first = 1;\nexport const second = 2;\nexport const third = 3;\n';
const DIVERGENT_TEXT = 'export const first = 1;\nexport const second = 4;\nexport const third = 3;\n';
const DECLARED_REASON = 'Covered through the canon.';
const COVERAGE_READ = 'lcov-read';
const FAILURE_EXIT = 1;
const CHECKER_NAME = 'coverage-check';
const CHECK_ARGUMENT = '--check';
const WORKING_DIRECTORY_ARGUMENT = '--cwd';
const REMEDY = 'fix the pairs file';
const VERDICT_PREFIX = 'coverage-check: FAIL — unexpected error: ';
const MACHINE_LINE_PATTERN = /^coverage-check: (?:lcov-sha256|attested)=/m;
const FIRST_LINE = 0;
const FIRST_WRITE = 0;
const ONE_WRITE = 1;
const MIRROR_ABSENT = [{ path: MIRROR_FILE }];
const MIRROR_GAP = [{ path: MIRROR_FILE, line: GAP_LINE }];

const makeRepository = (context) => {
  const root = makeCommittedRepository(context, [{ relativePath: CANON_FILE, text: SOURCE_TEXT }]);
  const environment = makeEnvironment(root, { [LCOV_VARIABLE]: getLcovPath(root) });
  swapEnvironment(context, environment);
  return { root, environment };
};
const writeLcov = (root, { path = CANON_FILE, covered = SOURCE_LINES } = {}) =>
  writeFixtureText(root, { relativePath: join(GIT_DIRECTORY, EXPECTED_BASENAME), text: composeLcov(root, { path, covered }) });
const runCoverage = ({ root, environment }) => {
  const declaredRead = readDeclaredList(join(root, DECLARED_PATH));
  return checkCoverage({ root, environment, judgeDeclared: (changed) => judgeDeclaredList({ top: root, read: declaredRead, changed }) });
};
const writeMirror = (root, text = SOURCE_TEXT) => writeFixtureText(root, { relativePath: MIRROR_FILE, text });
const prepareWithoutPairs = (root, coverage = {}) => {
  writeMirror(root);
  writeLcov(root, coverage);
};
const prepareIdentical = (root, coverage = {}) => {
  writePairs(root);
  prepareWithoutPairs(root, coverage);
};
const prepareDivergent = (root, coverage = {}) => {
  writePairs(root);
  writeMirror(root, DIVERGENT_TEXT);
  writeLcov(root, coverage);
};
const prepareMissingCanon = (root) => {
  prepareIdentical(root);
  rmSync(join(root, CANON_FILE));
};
const prepareDeclared = (root) => {
  prepareIdentical(root, { covered: COVERED_WITH_GAP });
  writeFixtureText(root, { relativePath: DECLARED_PATH, text: JSON.stringify({ schema: DECLARED_SCHEMA, entries: [{ path: MIRROR_FILE, reason: DECLARED_REASON }] }) });
};
const coverageRows = [
  { name: 'identical mirror uses covered canon lines', prepare: prepareIdentical, failures: [] },
  { name: 'identical mirror reports its uncovered line', prepare: (root) => prepareIdentical(root, { covered: COVERED_WITH_GAP }), failures: MIRROR_GAP },
  { name: 'divergent mirror is absent from coverage', prepare: prepareDivergent, failures: MIRROR_ABSENT },
  { name: 'mirror with deleted canon is absent from coverage', prepare: prepareMissingCanon, failures: MIRROR_ABSENT },
  { name: 'divergent mirror uses its own coverage', prepare: (root) => prepareDivergent(root, { path: MIRROR_FILE }), failures: [] },
  { name: 'declared identical mirror is judged when the canon has executed lines', prepare: prepareDeclared, failures: MIRROR_GAP },
  { name: 'without pairs the mirror is absent from canon coverage', prepare: prepareWithoutPairs, failures: MIRROR_ABSENT },
  { name: 'without pairs the mirror reports its own uncovered line', prepare: (root) => prepareWithoutPairs(root, { path: MIRROR_FILE, covered: COVERED_WITH_GAP }), failures: MIRROR_GAP },
];
const makeMalformedRepository = (context) => {
  const repository = makeRepository(context);
  writePairs(repository.root, MALFORMED_PAIRS_TEXT);
  prepareWithoutPairs(repository.root);
  return repository;
};
const assertGuardedFailure = (repository) => {
  const { root, environment } = repository;
  const writes = [];
  const errors = [];
  const host = { stdout: { write: (text) => writes.push(text) }, stderr: { write: (text) => errors.push(text) } };
  const exitCode = runCheckerTail({ name: CHECKER_NAME, exitCode: FAILURE_EXIT, remedy: REMEDY },
    () => runCommandLine([CHECK_ARGUMENT, WORKING_DIRECTORY_ARGUMENT, root], { environment }), host);
  assert.equal(exitCode, FAILURE_EXIT);
  assert.equal(host.exitCode, FAILURE_EXIT);
  assert.deepEqual(errors, []);
  assert.equal(writes.length, ONE_WRITE);
  const verdictLine = writes[FIRST_WRITE].split(LINE_FEED)[FIRST_LINE];
  assert.ok(verdictLine.startsWith(VERDICT_PREFIX), verdictLine);
  assert.ok(verdictLine.includes(PAIRS_PATH), verdictLine);
  assert.doesNotMatch(writes[FIRST_WRITE], MACHINE_LINE_PATTERN);
};

describe('spec:coverage-check/S11 checkCoverage over a temp git repository with AW_LCOV_FILE naming an lcov that holds a canon file\'s lines and none of its mirror\'s: a changed mirror byte-equal to its canon ' +
  'yields no finding where the canon\'s changed lines are covered and lists the uncovered line where they are not; a changed divergent mirror and a changed mirror whose canon file is gone are each listed ' +
  'as absent from the coverage data, while a divergent mirror whose own lines the lcov covers yields no finding; a declared-list entry naming a byte-equal mirror whose canon has executed lines is judged, ' +
  'not left out; a malformed pairs file throws an error naming docs/ai/coverage-mirrors.json, and runCommandLine run under runCheckerTail with a host stub, as S5 runs it, over a malformed pairs file: the ' +
  'host\'s stdout opens with the verdict line naming the error, which names docs/ai/coverage-mirrors.json, no lcov-sha256= or attested= line stands and the exit code is 1; with no pairs file the arm ' +
  'answers what it answered at revision 2', () => {
  for (const row of coverageRows) {
    it(row.name, (context) => {
      const repository = makeRepository(context);
      row.prepare(repository.root);
      const coverage = runCoverage(repository);
      assert.equal(coverage.kind, COVERAGE_READ);
      assert.deepEqual(coverage.declared.notJudged, []);
      assert.deepEqual(coverage.declared.failures, []);
      assert.equal(coverage.declared.configFailure, null);
      assert.deepEqual(coverage.failures, row.failures);
    });
  }
  it('throws for malformed pairs when the coverage arm reads lcov', (context) => {
    const repository = makeMalformedRepository(context);
    assert.throws(() => runCoverage(repository), (error) => error instanceof Error && error.message.includes(PAIRS_PATH));
  });
  it('the command tail names malformed pairs without attestation or digest lines', (context) => {
    assertGuardedFailure(makeMalformedRepository(context));
  });
});
