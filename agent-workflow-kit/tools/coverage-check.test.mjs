import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import fs, { writeFileSync, symlinkSync, readFileSync, existsSync, mkdirSync, cpSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { computeTreeFingerprint } from './core-evidence.mjs';
import { judgeBlock } from './checker-verdict/index.mjs';
import { GIT_MAX_BUFFER } from './git-env.mjs';
import { runCheckerTail } from './checker-block/index.mjs';
import {
  CHECKER_NAME, LCOV_BASENAME, composeCommitment, ATTESTATION_VARIABLES, ATTESTATION_NONCE_VARIABLE,
  ATTESTATION_FINGERPRINT_VARIABLE, ATTESTATION_BASE_VARIABLE, ATTESTATION_DECLARED_VARIABLE,
} from './coverage-check/index.mjs';
import { runCommandLine } from './coverage-check.mjs';
import { COVERAGE_DECLARED_REL } from './coverage-declared/index.mjs';
import { EVIDENCE_BASENAME } from './core-evidence-store-read.mjs';
import { escapeRegExp } from './repo-lex.mjs';
import {
  GIT_COMMAND, GIT_DIRECTORY, GIT_DIRECTORY_VARIABLE, QUIET_INIT_ARGUMENTS, makeTemporaryDirectory, makeEnvironment, runGit, initializeRepository,
} from '../../scripts/testing/repository-builders/index.mjs';
import { LCOV_VARIABLE, makeCodedError } from './coverage-check-harness.test.mjs';

const INDIVIDUAL_ATTESTATION_NAMES = Object.freeze({
  ATTESTATION_NONCE_VARIABLE, ATTESTATION_FINGERPRINT_VARIABLE, ATTESTATION_BASE_VARIABLE, ATTESTATION_DECLARED_VARIABLE,
});
const MULTILINE_FLAGS = 'm';
const GLOBAL_MULTILINE_FLAGS = 'gm';
const DOT_ALL_FLAGS = 's';
const BASE_FILE = 'base.txt';
const REV_PARSE = 'rev-parse';
const BASE_QUERY = [REV_PARSE, '--verify', '--quiet', 'HEAD'];
const GIT_CONFIG_COMMAND = 'config';
const GIT_USER_SETTINGS = [['user.email', 'probe@example.com'], ['user.name', 'probe']];
const STAGE_ALL_ARGUMENTS = ['add', '-A'];
const COMMIT_BASE_ARGUMENTS = ['commit', '-qm', 'base'];
const LCOV_SOURCE_TAG = 'SF:';
const LCOV_LINE_TAG = 'DA:';
const LCOV_FIELD_SEPARATOR = ',';
const LCOV_RECORD_END = 'end_of_record';
const LINE_HIT = 1;
const LINE_MISSED = 0;
const OTHER_SOURCE_PATH = '/nowhere/else.mjs';
const FINAL_START_KIND = 'final-start';
const RED_PROOF_KIND = 'red-proof';
const SPAWN_MISSING_CODE = 'ENOENT';
const DASH_SEPARATOR = ' — ';
const SOURCE_FILE = 'lib.mjs';
const SOURCE = 'export const a = 1;\nexport const b = 2;\nexport const c = 3;\n';
const UNCOVERED_LINE = 2;
const SOURCE_LINES = [1, UNCOVERED_LINE, 3];
const coveredWithGap = SOURCE_LINES.filter((line) => line !== UNCOVERED_LINE);
const NONCE = 'n0nce';
const NONE_TOKEN = 'none';
const RED_PROOF_RERUNS = { AW_CORE_EVIDENCE_RERUNS: '1' };
const TEST_FILE = 'lib.test.mjs';
const TEST_NAME = 'pinned case';
const TEST_ID_SEPARATOR = '#';
const TEST_ID = `${TEST_FILE}${TEST_ID_SEPARATOR}${TEST_NAME}`;
const GREEN_TEST_BODY = 'assert.equal(1, 1)';
const RED_TEST_BODY = 'assert.equal(1, 2)';
const GREEN_TEST = `import { test } from 'node:test';\nimport assert from 'node:assert/strict';\ntest('${TEST_NAME}', () => { ${GREEN_TEST_BODY}; });\n`;
const redTest = GREEN_TEST.replace(GREEN_TEST_BODY, RED_TEST_BODY);
const BASE_SOURCE = 'base\n';
const EXTRA_SOURCE = `${SOURCE}export const neverExecuted = (n) => n * 2;\n`;
const OUTSIDE_LCOV = 'outside.info';
const MALFORMED_STORE = 'not json at all\n';
const MALFORMED_LIST = '{broken';
const HEX_FINGERPRINT_LENGTH = 64;
const otherFingerprint = 'a'.repeat(HEX_FINGERPRINT_LENGTH);
const preFixFingerprint = 'b'.repeat(HEX_FINGERPRINT_LENGTH);
const otherFileHash = 'c'.repeat(HEX_FINGERPRINT_LENGTH);
const SUCCESS_EXIT = 0;
const FAILURE_EXIT = 1;
const SINGLE_LINE = 1;
const NO_LINES = 0;
const EMPTY_TEXT = '';
const MACHINE_LINE_COUNT = 2;
const EVIDENCE_SCHEMA = 1;
const OBSERVED_RED_RUNS = 1;
const PERMISSION_DENIED_CODE = 'EACCES';
const IO_ERROR_CODE = 'EIO';
const NO_ERROR_CODE_TEXT = 'no code';
const GIT_EXIT_128 = 128;
const GIT_OTHER_EXIT = 2;
const TERMINATION_SIGNAL = 'SIGTERM';
const THROW_MESSAGE = 'launch threw';
const GIT_FATAL_MESSAGE = 'fatal: another failure';
const GIT_FAILURE_MESSAGE = 'git failed';
const GIT_ERROR_STATE = 'error';
const BARE_STATE = 'no-work-tree';
const REDIRECTED_STATE = 'redirected';
const ENVIRONMENT_ONLY_STATE = 'env-only';
const MISSING_START_STATE = 'missing-start';
const STALE_LCOV_STATE = 'stale';
const DIRECTORY_STATE = 'directory';
const ATTESTED_STATE = 'attested';
const MALFORMED_LIST_STATE = 'malformed-list';
const UNMET_RECORD_STATE = 'unmet-record';
const LINE_FEED = '\n';
const PLACE_SEPARATOR = ': ';
const ROOT_PLACE = '.';
const C_LOCALE = 'C';
const CHECKER_PREFIX = `${CHECKER_NAME}${PLACE_SEPARATOR}`;
const DIGEST_PREFIX = `${CHECKER_PREFIX}lcov-sha256=`;
const ATTESTED_PREFIX = `${CHECKER_PREFIX}attested=`;
const NO_VERDICT_PREFIX = `${CHECKER_PREFIX}NO VERDICT${DASH_SEPARATOR}`;
const NO_BYTES_TEXT = 'no lcov bytes were read at the checked path';
const TREE_MOVED = 'the tree MOVED';
const NO_RECORDED_ATTEMPT = 'matches no recorded final-run attempt';
const CHECK_ARGUMENTS = ['--check', '--cwd'];
const NO_READ_NOTE = /(?:no lcov (?:was |is )?read|reads? no lcov)/i;
const FINAL_RUN = /run-gates\.mjs --final/;
const FINAL_TIMESTAMP = '2026-07-27T00:00:00Z';
const RED_TIMESTAMP = '2026-07-17T00:00:00Z';
const PASS_PATTERN = /PASS/;
const SKIPPED_PATTERN = /skipped-no-lcov/;
const noDigestPattern = new RegExp(`^${DIGEST_PREFIX}${NONE_TOKEN}$`, MULTILINE_FLAGS);
const notAttestedPattern = new RegExp(`^${ATTESTED_PREFIX}no$`, MULTILINE_FLAGS);
const digestPattern = new RegExp(`^${DIGEST_PREFIX}[0-9a-f]{${HEX_FINGERPRINT_LENGTH}}$`, MULTILINE_FLAGS);
const noVerdictPattern = new RegExp(`^${NO_VERDICT_PREFIX}`);
const noBytesPattern = new RegExp(`^${NO_VERDICT_PREFIX}${NO_BYTES_TEXT}`, MULTILINE_FLAGS);
const declaredFindingPattern = new RegExp(`^${escapeRegExp(COVERAGE_DECLARED_REL)}${PLACE_SEPARATOR}.*JSON`, MULTILINE_FLAGS);
const missingSourcePattern = new RegExp(`${escapeRegExp(SOURCE_FILE)}.*absent from coverage`);
const uncoveredLinePattern = new RegExp(`^${escapeRegExp(SOURCE_FILE)}:${UNCOVERED_LINE}${PLACE_SEPARATOR}`, MULTILINE_FLAGS);
const rootFindingPattern = new RegExp(`^${escapeRegExp(ROOT_PLACE)}${PLACE_SEPARATOR}`, MULTILINE_FLAGS);
const unmetTestPattern = new RegExp(`^${escapeRegExp(TEST_FILE)}${PLACE_SEPARATOR}.*${TEST_NAME}`, MULTILINE_FLAGS);
const FAIL_PREFIX = `${CHECKER_PREFIX}FAIL`;
const UNEXPECTED_PREFIX = `${FAIL_PREFIX}${DASH_SEPARATOR}unexpected error:`;
const formerUncoveredHeaderPattern = new RegExp(`^${FAIL_PREFIX}${DASH_SEPARATOR}uncovered/unattributed changed Node lines:`, MULTILINE_FLAGS);
const LEGACY_BLOCK_PATTERN = /^  |REFUSED/m;
const NO_COVERAGE_RUN_PATTERN = /no coverage check ran/i;
const MALFORMED_PATTERN = /malformed/;
const NOT_REGULAR_FILE_PATTERN = /not a regular file/;
const SYMLINK_PATTERN = /symlink/;
const FILE_STATUS_METHOD = 'lstatSync';
const FILE_READ_METHOD = 'readFileSync';
const failurePattern = new RegExp(`^${FAIL_PREFIX}`, MULTILINE_FLAGS);
const remedyPattern = new RegExp(`^${CHECKER_PREFIX}REMEDY${DASH_SEPARATOR}`);
const machineLinePattern = new RegExp(`^(?:${DIGEST_PREFIX}|${ATTESTED_PREFIX})`, MULTILINE_FLAGS);
const OUTSIDE_REPOSITORY_OUTPUT = `${CHECKER_PREFIX}not a git work tree — nothing to check${LINE_FEED}`;
const QUERY_REMEDY = 'fix the cause';
const HOST_ATTESTATION = 'host-context';
const ATTESTATION_NAME_COUNT = 4;
const BARE_INIT_ARGUMENTS = ['--bare', ...QUIET_INIT_ARGUMENTS];
const QUERY_PAIR_SIZE = 2;
const STRIPPED_QUERY_OFFSET = 1;
const GIT_VARIABLE_PATTERN = /^GIT_/i;
const STRING_TYPE = 'string';
const NOT_A_DIRECTORY_CODE = 'ENOTDIR';
const PERMISSION_DENIED_MESSAGE = 'permission denied';
const IO_ERROR_MESSAGE = 'i/o error';
const STATUS_FAILED_MESSAGE = 'status failed';
const OTHER_TREE_STATE = 'other-tree';
const OTHER_NONCE_STATE = 'other-nonce';
const RECORDED_NONCE = 'the-real-nonce';
const GUESSED_NONCE = 'a-guess';
const DIGEST_ALGORITHM = 'sha256';
const DIGEST_ENCODING = 'hex';
const UNMATCHED_TEST_NAME = 'no such test name';
const START_INDEX = 0;
const LAST_INDEX = -1;
const FIRST_INDEX = 0;
const FUNCTION_TYPE = 'function';
const MODULE_LOAD_MESSAGE = 'runCommandLine is exported by coverage-check.mjs';
const MISSING_LIST_EXPORT_MESSAGE = 'ATTESTATION_VARIABLES export is missing';
const MISSING_COMMITMENT_MESSAGE = 'composeCommitment export is missing';
const REFUSED_PATH_EXIT_MESSAGE = 'the fail-closed refusal keeps its own exit 1';
const STALE_READ_MESSAGE = 'the stale lcov was read';
const NO_INVOCATION_MESSAGE = 'no injected git invocation';
const composeMissingExportMessage = (exportName) => `${exportName} export is missing`;
const countMatches = (stdout, pattern) => (stdout.match(new RegExp(pattern.source, GLOBAL_MULTILINE_FLAGS)) ?? []).length;
const assertMachineLinesOnce = (stdout, expectedDigestPattern = noDigestPattern) => {
  assert.equal(countMatches(stdout, machineLinePattern), MACHINE_LINE_COUNT, stdout);
  assert.equal(countMatches(stdout, expectedDigestPattern), SINGLE_LINE, stdout);
  assert.equal(countMatches(stdout, notAttestedPattern), SINGLE_LINE, stdout);
  assert.doesNotMatch(stdout, PASS_PATTERN);
};
const assertCoverageFindings = (commandOutcome, { exit, findings }) => {
  assert.equal(commandOutcome.code, exit, commandOutcome.stdout);
  for (const finding of findings) assert.match(commandOutcome.stdout, finding);
};
const assertRedBlock = (stdout, place) => {
  assert.deepEqual(judgeBlock(stdout, { name: CHECKER_NAME, places: [place] }), []);
  assert.doesNotMatch(stdout, LEGACY_BLOCK_PATTERN);
};
const getAttestationNames = () => {
  assert.ok(Array.isArray(ATTESTATION_VARIABLES), MISSING_LIST_EXPORT_MESSAGE);
  for (const [exportName, environmentName] of Object.entries(INDIVIDUAL_ATTESTATION_NAMES)) {
    assert.ok(typeof environmentName === STRING_TYPE && environmentName !== EMPTY_TEXT, composeMissingExportMessage(exportName));
  }
  assert.deepEqual(new Set(ATTESTATION_VARIABLES), new Set(Object.values(INDIVIDUAL_ATTESTATION_NAMES)));
  assert.equal(ATTESTATION_VARIABLES.length, ATTESTATION_NAME_COUNT);
  return ATTESTATION_VARIABLES;
};
const isStrippedDiscovery = (index) => index % QUERY_PAIR_SIZE === STRIPPED_QUERY_OFFSET;
const repositoryTemplateRoot = (() => {
  const root = makeTemporaryDirectory({ after });
  initializeRepository(root);
  for (const setting of GIT_USER_SETTINGS) runGit(root, [GIT_CONFIG_COMMAND, ...setting]);
  writeFileSync(join(root, BASE_FILE), BASE_SOURCE);
  runGit(root, STAGE_ALL_ARGUMENTS);
  runGit(root, COMMIT_BASE_ARGUMENTS);
  return root;
})();
const makeRepository = (context) => {
  const root = makeTemporaryDirectory(context);
  cpSync(repositoryTemplateRoot, root, { recursive: true });
  writeFileSync(join(root, SOURCE_FILE), SOURCE);
  return { root };
};
const getLcovPath = (root) => join(root, GIT_DIRECTORY, LCOV_BASENAME);
const composeLcovRecord = (sourcePath, lineHits) => {
  const recordText = lineHits.map(([line, hits]) => `${LCOV_LINE_TAG}${line}${LCOV_FIELD_SEPARATOR}${hits}`).join(LINE_FEED);
  return `${LCOV_SOURCE_TAG}${sourcePath}${LINE_FEED}${recordText}${LINE_FEED}${LCOV_RECORD_END}${LINE_FEED}`;
};
const getLcovBytes = (root, coveredLines) => composeLcovRecord(join(root, SOURCE_FILE),
  SOURCE_LINES.map((line) => [line, coveredLines.includes(line) ? LINE_HIT : LINE_MISSED]));
const writeLcovBytes = (root, lcovText) => writeFileSync(getLcovPath(root), lcovText);
const writeLcov = (root, coveredLines = SOURCE_LINES) => writeLcovBytes(root, getLcovBytes(root, coveredLines));
const getStorePath = (root) => join(root, GIT_DIRECTORY, EVIDENCE_BASENAME);
const makeLcovEnvironment = (root, extraEnvironment = {}) => makeEnvironment(root, { [LCOV_VARIABLE]: getLcovPath(root), ...extraEnvironment });
const runCoverageCommand = (root, environment = makeLcovEnvironment(root)) =>
  runCommandLine([...CHECK_ARGUMENTS, root], { environment });

describe('coverage-check — the fixed kit-owned lcov path (D3(d))', () => {
  it('module exists (authored red-first)', () => {
    assert.equal(typeof runCommandLine, FUNCTION_TYPE, MODULE_LOAD_MESSAGE);
  });
});

const fileStatusRows = [
  { code: NOT_A_DIRECTORY_CODE, getStatusPath: (root) => join(root, BASE_FILE, LCOV_BASENAME), fault: undefined },
  { code: PERMISSION_DENIED_CODE, getStatusPath: getLcovPath, fault: makeCodedError(PERMISSION_DENIED_MESSAGE, PERMISSION_DENIED_CODE) },
  { code: IO_ERROR_CODE, getStatusPath: getLcovPath, fault: makeCodedError(IO_ERROR_MESSAGE, IO_ERROR_CODE) },
  { code: undefined, getStatusPath: getLcovPath, fault: new Error(STATUS_FAILED_MESSAGE) },
];

const runWithLcovPatch = (context, { method, lcovPath, handleLcov, run }) => {
  const original = fs[method];
  const mocked = context.mock.method(fs, method, (path, ...argumentsList) => {
    if (path === lcovPath) handleLcov(path);
    return original(path, ...argumentsList);
  });
  syncBuiltinESMExports();
  try {
    return run();
  } finally {
    mocked.mock.restore();
    syncBuiltinESMExports();
  }
};

describe('coverage-check --check — the status of the lcov path — spec:checker-verdict/S16', () => {
  const runWithLcovStatus = (context, { root, lcovPath, fault }) => runWithLcovPatch(context, {
    method: FILE_STATUS_METHOD, lcovPath, handleLcov: () => { if (fault) throw fault; },
    run: () => runCoverageCommand(root, makeLcovEnvironment(root, { [LCOV_VARIABLE]: lcovPath })),
  });
  for (const { code, getStatusPath, fault } of fileStatusRows) {
    it(`a status failing with ${code ?? NO_ERROR_CODE_TEXT} exits 1 naming the path, both machine lines once, no PASS`, (context) => {
      const { root } = makeRepository(context);
      const lcovPath = getStatusPath(root);
      writeLcov(root);
      const { code: exit, stdout } = runWithLcovStatus(context, { root, lcovPath, fault });
      const place = relative(root, lcovPath);
      const findings = stdout.split(LINE_FEED).filter((line) => line.startsWith(`${place}${PLACE_SEPARATOR}`));
      const [firstFinding] = findings;
      assert.deepEqual([exit, findings.length, firstFinding?.includes(code ?? fault.message)], [FAILURE_EXIT, SINGLE_LINE, true], stdout);
      assertMachineLinesOnce(stdout);
      assertRedBlock(stdout, place);
      assert.doesNotMatch(stdout, formerUncoveredHeaderPattern);
    });
  }
  it('an lcov path that does not exist keeps skipped-no-lcov: exit 0, and 1 beside a malformed store as today', (context) => {
    const { root } = makeRepository(context);
    const lcovPath = getLcovPath(root);
    const noStoreOutcome = runWithLcovStatus(context, { root, lcovPath });
    assert.match(noStoreOutcome.stdout, NO_COVERAGE_RUN_PATTERN);
    writeFileSync(getStorePath(root), MALFORMED_STORE);
    const malformedStoreOutcome = runWithLcovStatus(context, { root, lcovPath });
    assert.deepEqual([noStoreOutcome, malformedStoreOutcome].map((commandOutcome) => [commandOutcome.code, SKIPPED_PATTERN.test(commandOutcome.stdout), MALFORMED_PATTERN.test(commandOutcome.stdout)]), [[SUCCESS_EXIT, true, false], [FAILURE_EXIT, true, true]], noStoreOutcome.stdout + malformedStoreOutcome.stdout);
  });
});

const getTreeFingerprint = (root) => computeTreeFingerprint(root, { env: makeEnvironment(root) });
const getTreeBase = (root) => runGit(root, BASE_QUERY).trim();
const writeRecord = (root, record) => writeFileSync(getStorePath(root), `${JSON.stringify(record)}${LINE_FEED}`);
const getAttestationIdentity = (root, { fingerprint, base }) => ({
  treeFingerprint: fingerprint ?? getTreeFingerprint(root),
  treeBase: base ?? getTreeBase(root),
});
const makeAttestationEnvironment = (root, { nonce = NONCE, fingerprint, base } = {}) => {
  getAttestationNames();
  const { treeFingerprint, treeBase } = getAttestationIdentity(root, { fingerprint, base });
  return makeLcovEnvironment(root, {
    [ATTESTATION_NONCE_VARIABLE]: nonce,
    [ATTESTATION_FINGERPRINT_VARIABLE]: treeFingerprint,
    [ATTESTATION_BASE_VARIABLE]: treeBase, [ATTESTATION_DECLARED_VARIABLE]: NONE_TOKEN,
  });
};
const recordStart = (root, { nonce = NONCE, fingerprint, base } = {}) => {
  assert.equal(typeof composeCommitment, FUNCTION_TYPE, MISSING_COMMITMENT_MESSAGE);
  const { treeFingerprint, treeBase } = getAttestationIdentity(root, { fingerprint, base });
  writeRecord(root, {
    schema: EVIDENCE_SCHEMA, kind: FINAL_START_KIND, fingerprint: treeFingerprint,
    attempt: composeCommitment({ nonce, fingerprint: treeFingerprint, base: treeBase }), timestamp: FINAL_TIMESTAMP,
  });
};
const startAttestation = (root) => {
  recordStart(root);
  return makeAttestationEnvironment(root);
};
const assertRefusalBlock = ({ code, stdout }, refusalFact) => {
  assert.equal(code, FAILURE_EXIT, stdout);
  assertRedBlock(stdout, ROOT_PLACE);
  assert.match(stdout, new RegExp(`${rootFindingPattern.source}.*${refusalFact}`, 'm'));
  assert.equal(countMatches(stdout, rootFindingPattern), SINGLE_LINE);
  assertMachineLinesOnce(stdout, digestPattern);
};

const otherFileLcov = composeLcovRecord(OTHER_SOURCE_PATH, [[SINGLE_LINE, LINE_HIT]]);
const UNSUPPORTED_FILE = 'x.ts';
const UNSUPPORTED_SOURCE = 'export const a: number = 1;\n';
const coverageRows = [
  { name: 'a changed file ABSENT from the lcov map is a file-level red (never non-executable by silence)',
    prepareCoverage: (root) => writeLcovBytes(root, otherFileLcov), exit: FAILURE_EXIT, findings: [missingSourcePattern] },
  { name: 'changed unsupported-source files are LISTED (outside the narrowed Node domain, stated)',
    prepareCoverage: (root) => { writeFileSync(join(root, UNSUPPORTED_FILE), UNSUPPORTED_SOURCE); writeLcov(root); },
    exit: SUCCESS_EXIT, findings: [new RegExp(`unsupported-source.*${escapeRegExp(UNSUPPORTED_FILE)}`, DOT_ALL_FLAGS)] },
];

describe('coverage-check --check — the coverage arm', () => {
  for (const row of coverageRows) it(row.name, (context) => {
    const { root } = makeRepository(context);
    row.prepareCoverage(root);
    assertCoverageFindings(runCoverageCommand(root), row);
  });
  it('does NOT certify a line added after the lcov was produced — the false-green regression', (context) => {
    const { root } = makeRepository(context);
    const environment = startAttestation(root);
    writeLcov(root);
    writeFileSync(join(root, SOURCE_FILE), EXTRA_SOURCE);
    const commandOutcome = runCoverageCommand(root, environment);
    assertRefusalBlock(commandOutcome, TREE_MOVED);
  });
});

const refusalRows = [
  { name: 'a handshake describing ANOTHER tree is a refusal, never a verdict', state: OTHER_TREE_STATE,
    record: {}, handed: { fingerprint: otherFingerprint }, refusalFact: TREE_MOVED },
  { name: 'a handshake matching NO recorded attempt is a refusal (the store lost the start)', state: MISSING_START_STATE,
    record: undefined, handed: undefined, refusalFact: NO_RECORDED_ATTEMPT },
  { name: 'a DIFFERENT nonce never matches the recorded commitment (the persisted half is not replayable)', state: OTHER_NONCE_STATE,
    record: { nonce: RECORDED_NONCE }, handed: { nonce: GUESSED_NONCE }, refusalFact: NO_RECORDED_ATTEMPT },
];

describe('coverage-check --check — the attestation handshake', () => {
  it('a valid handshake over a SKIPPED coverage arm never attests', (context) => {
    const { root } = makeRepository(context);
    const commandOutcome = runCoverageCommand(root, startAttestation(root));
    assert.equal(commandOutcome.code, SUCCESS_EXIT, commandOutcome.stdout);
    assertMachineLinesOnce(commandOutcome.stdout);
    assert.match(commandOutcome.stdout, noBytesPattern);
  });

  it('a valid handshake over a REFUSED lcov path never attests', (context) => {
    const { root } = makeRepository(context);
    const outsideDirectory = makeTemporaryDirectory(context);
    const outsideLcovPath = join(outsideDirectory, OUTSIDE_LCOV);
    writeFileSync(outsideLcovPath, getLcovBytes(root, SOURCE_LINES));
    symlinkSync(outsideLcovPath, getLcovPath(root));
    const commandOutcome = runCoverageCommand(root, startAttestation(root));
    assert.equal(commandOutcome.code, FAILURE_EXIT, REFUSED_PATH_EXIT_MESSAGE);
    assertMachineLinesOnce(commandOutcome.stdout);
    assert.match(commandOutcome.stdout, NOT_REGULAR_FILE_PATTERN);
    assert.match(commandOutcome.stdout, SYMLINK_PATTERN);
  });

  for (const row of refusalRows) it(row.name, (context) => {
    const { root } = makeRepository(context);
    writeLcov(root);
    if (row.state !== MISSING_START_STATE) recordStart(root, row.record);
    const commandOutcome = runCoverageCommand(root, makeAttestationEnvironment(root, row.handed));
    assertRefusalBlock(commandOutcome, row.refusalFact);
  });
});

const makeRedProofRecord = (root, overrides = {}) => {
  const testId = overrides.testId ?? TEST_ID;
  const file = testId.slice(START_INDEX, testId.indexOf(TEST_ID_SEPARATOR));
  const filePath = join(root, file);
  const currentFileHash = existsSync(filePath) ? createHash(DIGEST_ALGORITHM).update(readFileSync(filePath)).digest(DIGEST_ENCODING) : otherFileHash;
  const fileHash = overrides.fileHash ?? currentFileHash;
  return {
    schema: EVIDENCE_SCHEMA, kind: RED_PROOF_KIND, testId, file, fileHash,
    runs: OBSERVED_RED_RUNS, reds: OBSERVED_RED_RUNS,
    base: getTreeBase(root),
    fingerprint: overrides.fingerprint ?? preFixFingerprint,
    timestamp: RED_TIMESTAMP,
  };
};
const redProofRows = [
  { name: 'a zero-match testId fails (the pattern selects no test)', testSource: GREEN_TEST,
    getOverrides: () => ({ testId: `${TEST_FILE}${TEST_ID_SEPARATOR}${UNMATCHED_TEST_NAME}` }), exit: FAILURE_EXIT, findings: [/selects no test|zero-match/] },
  { name: 'an EQUAL pre-fix fingerprint is refused — nothing changed since the red (reuse/forgery)',
    testSource: GREEN_TEST, getOverrides: (root) => ({ fingerprint: getTreeFingerprint(root) }), exit: FAILURE_EXIT, findings: [/pre-fix fingerprint EQUALS the current tree|nothing changed/] },
  { name: 'a bound test whose CONTENT changed since the observation fails custody (hash mismatch)',
    testSource: GREEN_TEST, getOverrides: () => ({ fileHash: otherFileHash }), exit: FAILURE_EXIT, findings: [/hash|content changed/] },
  { name: 'a bound test observed RED at the final run fails (the fix never landed)',
    testSource: redTest, getOverrides: () => ({}), exit: FAILURE_EXIT, findings: [/not green|declared fix is red/i] },
];

describe('coverage-check --check — the D3(c) red-proof verification arm', () => {
  for (const row of redProofRows) it(row.name, (context) => {
    const { root } = makeRepository(context);
    writeFileSync(join(root, TEST_FILE), row.testSource);
    writeLcov(root);
    writeRecord(root, makeRedProofRecord(root, row.getOverrides(root)));
    const commandOutcome = runCoverageCommand(root, makeLcovEnvironment(root, RED_PROOF_RERUNS));
    assertCoverageFindings(commandOutcome, row);
  });
});

const noReadRows = [
  { name: 'unset variable ignores stale uncovered lcov', state: STALE_LCOV_STATE, lcovVariableValue: undefined, exit: SUCCESS_EXIT },
  { name: 'empty variable ignores stale uncovered lcov', state: STALE_LCOV_STATE, lcovVariableValue: EMPTY_TEXT, exit: SUCCESS_EXIT },
  { name: 'unset variable ignores lcov directory', state: DIRECTORY_STATE, lcovVariableValue: undefined, exit: SUCCESS_EXIT },
  { name: 'empty variable ignores lcov directory', state: DIRECTORY_STATE, lcovVariableValue: EMPTY_TEXT, exit: SUCCESS_EXIT },
  { name: 'valid attestation with no variable withholds verdict for no bytes', state: ATTESTED_STATE, lcovVariableValue: undefined, exit: SUCCESS_EXIT },
  { name: 'malformed declared list stays red without the variable', state: MALFORMED_LIST_STATE, lcovVariableValue: undefined, exit: FAILURE_EXIT },
  { name: 'unmet red-proof stays red without the variable', state: UNMET_RECORD_STATE, lcovVariableValue: undefined, exit: FAILURE_EXIT },
];
const UNUSABLE_LCOV_PATTERN = /lcov file is unusable/;
const ONLY_PATTERN = /only/i;
const assertNoRead = (commandOutcome, { exit, validContext }) => {
  assert.equal(commandOutcome.code, exit, commandOutcome.stdout);
  assert.equal(commandOutcome.stderr, EMPTY_TEXT);
  assertMachineLinesOnce(commandOutcome.stdout);
  const notes = commandOutcome.stdout.split(LINE_FEED).filter((line) => NO_READ_NOTE.test(line));
  assert.equal(notes.length, SINGLE_LINE);
  const [noReadNote] = notes;
  assert.match(noReadNote, FINAL_RUN);
  assert.match(noReadNote, ONLY_PATTERN);
  for (const pattern of [uncoveredLinePattern, UNUSABLE_LCOV_PATTERN, SKIPPED_PATTERN]) assert.doesNotMatch(commandOutcome.stdout, pattern);
  assert.match(commandOutcome.stdout.split(LINE_FEED).at(LAST_INDEX), validContext ? noBytesPattern : noVerdictPattern);
  if (exit === SUCCESS_EXIT) assert.doesNotMatch(commandOutcome.stdout, failurePattern);
};
const prepareNoRead = (root, row) => {
  if (row.state === DIRECTORY_STATE) mkdirSync(getLcovPath(root));
  else writeLcov(root, coveredWithGap);
  if (row.state === MALFORMED_LIST_STATE) {
    const path = join(root, COVERAGE_DECLARED_REL);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, MALFORMED_LIST);
  }
  if (row.state === UNMET_RECORD_STATE) writeRecord(root, makeRedProofRecord(root));
};
const runNoRead = (context, { root, environment }) => {
  const lcovReads = [];
  const commandOutcome = runWithLcovPatch(context, {
    method: FILE_READ_METHOD, lcovPath: getLcovPath(root), handleLcov: (path) => lcovReads.push(path),
    run: () => runCoverageCommand(root, environment),
  });
  assert.deepEqual(lcovReads, [], STALE_READ_MESSAGE);
  return commandOutcome;
};

describe('spec:coverage-check/S8 reads lcov only with an explicit AW_LCOV_FILE', () => {
  for (const row of noReadRows) it(row.name, (context) => {
    const { root } = makeRepository(context);
    prepareNoRead(root, row);
    const validContext = row.state === ATTESTED_STATE;
    const environment = validContext ? startAttestation(root) : makeEnvironment(root);
    delete environment[LCOV_VARIABLE];
    if (row.lcovVariableValue !== undefined) environment[LCOV_VARIABLE] = row.lcovVariableValue;
    const commandOutcome = runNoRead(context, { root, environment });
    assertNoRead(commandOutcome, { exit: row.exit, validContext });
    if (row.state === MALFORMED_LIST_STATE) assert.match(commandOutcome.stdout, declaredFindingPattern);
    if (row.state === UNMET_RECORD_STATE) assert.match(commandOutcome.stdout, unmetTestPattern);
  });
  it('the explicitly named stale lcov still reports the uncovered line', (context) => {
    const { root } = makeRepository(context);
    writeLcov(root, coveredWithGap);
    const commandOutcome = runCoverageCommand(root);
    assertCoverageFindings(commandOutcome, { exit: FAILURE_EXIT, findings: [uncoveredLinePattern] });
  });
});

const makeHostEnvironment = (root, extraEnvironment = {}) => {
  const attestationNames = getAttestationNames();
  const hostAttestation = Object.fromEntries(attestationNames.map((name) => [name, HOST_ATTESTATION]));
  return makeEnvironment(root, { ...hostAttestation, ...extraEnvironment });
};
const emptyGitBuffer = Buffer.alloc(0);
const emptyGitAnswer = { status: SUCCESS_EXIT, signal: null, stdout: emptyGitBuffer, stderr: emptyGitBuffer };
const gitFailureRows = [
  { name: `git start fails with ${SPAWN_MISSING_CODE}`,
    respond: () => ({ ...emptyGitAnswer, status: null, error: makeCodedError(SPAWN_MISSING_CODE, SPAWN_MISSING_CODE) }),
    cause: new RegExp(SPAWN_MISSING_CODE) },
  { name: 'git throws synchronously', respond: () => { throw new Error(THROW_MESSAGE); }, cause: new RegExp(THROW_MESSAGE) },
  { name: 'git killed by a signal', respond: () => ({ ...emptyGitAnswer, status: null, signal: TERMINATION_SIGNAL }), cause: new RegExp(TERMINATION_SIGNAL) },
  { name: 'git exits 128 with another error', respond: () => ({ ...emptyGitAnswer, status: GIT_EXIT_128, stderr: Buffer.from(GIT_FATAL_MESSAGE) }), cause: new RegExp(`${GIT_EXIT_128}.*${GIT_FATAL_MESSAGE}`) },
  { name: 'git exits otherwise', respond: () => ({ ...emptyGitAnswer, status: GIT_OTHER_EXIT, stderr: Buffer.from(GIT_FAILURE_MESSAGE) }), cause: new RegExp(`${GIT_OTHER_EXIT}.*${GIT_FAILURE_MESSAGE}`) },
  { name: 'git returns an empty answer', respond: () => emptyGitAnswer, cause: /answered nothing/ },
];
const runGuardedQuery = (root, { environment, respond = spawnSync }) => {
  const invocations = [];
  const spawn = (...argumentsList) => {
    const [command, gitArguments, options] = argumentsList;
    invocations.push({ command, gitArguments, options: { ...options, env: { ...options.env } } });
    return respond(command, gitArguments, options);
  };
  const stdoutWrites = [];
  const stderrWrites = [];
  const host = { stdout: { write: (line) => stdoutWrites.push(line) }, stderr: { write: (line) => stderrWrites.push(line) } };
  const code = runCheckerTail({ name: CHECKER_NAME, exitCode: FAILURE_EXIT, remedy: QUERY_REMEDY },
    () => runCommandLine([...CHECK_ARGUMENTS, root], { environment, spawn }), host);
  assert.ok(invocations.length > NO_LINES, NO_INVOCATION_MESSAGE);
  for (const [index, { command, gitArguments, options }] of invocations.entries()) {
    const [subcommand] = gitArguments;
    assert.equal(command, GIT_COMMAND);
    assert.equal(subcommand, REV_PARSE);
    assert.equal(options.maxBuffer, GIT_MAX_BUFFER);
    assert.equal(options.env.LC_ALL, C_LOCALE);
    assert.deepEqual(ATTESTATION_VARIABLES.filter((name) => Object.hasOwn(options.env, name)), []);
    assert.equal(options.env.PATH, environment.PATH);
    if (isStrippedDiscovery(index)) assert.ok(Object.keys(options.env).every((name) => !GIT_VARIABLE_PATTERN.test(name)));
  }
  assert.deepEqual([host.exitCode, stdoutWrites.length, stderrWrites.length], [code, SINGLE_LINE, NO_LINES]);
  return { code, stdout: stdoutWrites[FIRST_INDEX] };
};
const assertUnexpected = (commandOutcome, { state, cause }) => {
  assert.equal(commandOutcome.code, FAILURE_EXIT, commandOutcome.stdout);
  const [verdictLine, remedyLine] = commandOutcome.stdout.split(LINE_FEED);
  assert.ok(verdictLine.startsWith(UNEXPECTED_PREFIX), verdictLine);
  const errorDescription = verdictLine.slice(UNEXPECTED_PREFIX.length);
  assert.match(errorDescription, new RegExp(`\\b${state}\\b`));
  assert.match(errorDescription, cause);
  assert.match(remedyLine, remedyPattern);
  assert.doesNotMatch(commandOutcome.stdout, machineLinePattern);
};
const REAL_QUERY_ROWS = [
  { name: 'bare repository', state: BARE_STATE, cause: /work tree/ },
  { name: 'redirected git directory', state: REDIRECTED_STATE, cause: /(?:git dir|common dir).*differs/ },
  { name: 'repository reached only by the environment', state: ENVIRONMENT_ONLY_STATE, cause: /reaches no repository/ },
];
const prepareRealQuery = (context, row) => {
  const root = makeTemporaryDirectory(context);
  if (row.state === BARE_STATE) {
    initializeRepository(root, BARE_INIT_ARGUMENTS);
    return { root, environment: makeHostEnvironment(root) };
  }
  const repository = makeRepository(context).root;
  const isEnvironmentOnly = row.state === ENVIRONMENT_ONLY_STATE;
  const workingDirectory = isEnvironmentOnly ? root : repository;
  if (row.state === REDIRECTED_STATE) initializeRepository(root);
  const gitDirectory = join(isEnvironmentOnly ? repository : root, GIT_DIRECTORY);
  return { root: workingDirectory, environment: makeHostEnvironment(workingDirectory, { [GIT_DIRECTORY_VARIABLE]: gitDirectory }) };
};

describe('spec:coverage-check/S9 git discovery refuses every unexpected state', () => {
  for (const row of gitFailureRows) it(row.name, (context) => {
    const { root } = makeRepository(context);
    const commandOutcome = runGuardedQuery(root, { environment: makeHostEnvironment(root), respond: row.respond });
    assertUnexpected(commandOutcome, { state: GIT_ERROR_STATE, cause: row.cause });
  });
  for (const row of REAL_QUERY_ROWS) it(row.name, (context) => {
    const { root, environment } = prepareRealQuery(context, row);
    assertUnexpected(runGuardedQuery(root, { environment }), row);
  });
  it('a real directory outside every repository stays green', (context) => {
    const root = makeTemporaryDirectory(context);
    const commandOutcome = runGuardedQuery(root, { environment: makeHostEnvironment(root) });
    assert.deepEqual(commandOutcome, { code: SUCCESS_EXIT, stdout: OUTSIDE_REPOSITORY_OUTPUT });
  });
});
