import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { computeTreeFingerprint, resolveBase, EVIDENCE_BASENAME } from '../core-evidence.mjs';
import { faultEnvironment, faultPhrase, readFaultMarks } from '../checker-verdict/fault-harness.test.mjs';
import { GIT_MAX_BUFFER } from '../git-env.mjs';
import { makeEnvironment, runGit, makeTemporaryDirectory, makeCommittedRepository, GIT_DIRECTORY } from '../../../scripts/testing/repository-builders/index.mjs';
import { composeLcov, SOURCE_TEXT, SOURCE_LINES, swapEnvironment, LCOV_VARIABLE, LINE_FEED, makeCodedError, patchFilesystemPath, PAIRS_PATH } from '../coverage-check-harness.test.mjs';

import { runCommandLine } from '../coverage-check.mjs';
import { COVERAGE_DECLARED_REL as LIST } from '../coverage-declared/index.mjs';
import { LCOV_BASENAME, composeCommitment, composeCoverageBlock, ATTESTATION_NONCE_VARIABLE, ATTESTATION_FINGERPRINT_VARIABLE, ATTESTATION_BASE_VARIABLE, ATTESTATION_DECLARED_VARIABLE } from './index.mjs';
import { runCheckerTail } from '../checker-block/index.mjs';
import { judgeBlock } from '../checker-verdict/index.mjs';
import { escapeRegExp } from '../repo-lex.mjs';

const entryPath = fileURLToPath(new URL('../coverage-check.mjs', import.meta.url));
const NAME = 'coverage-check';
const FAIL = `${NAME}: FAIL — `;
const REMEDY = `${NAME}: REMEDY — `;
const DIGEST = `${NAME}: lcov-sha256=`;
const ATTESTED = `${NAME}: attested=`;
const NO_VERDICT = `${NAME}: NO VERDICT — `;
const UNEXPECTED_ERROR = `${FAIL}unexpected error: `;
const PASS_LINE = `${NAME}: PASS — every changed Node line is covered`;
const NOT_A_WORK_TREE_LINE = `${NAME}: not a git work tree — nothing to check`;
const ATTESTED_YES = 'yes';
const ATTESTED_NO = 'no';
const ATTESTED_YES_LINE = `${ATTESTED}${ATTESTED_YES}`;
const ATTESTED_NO_LINE = `${ATTESTED}${ATTESTED_NO}`;
const MULTILINE_FLAG = 'm';
const CASE_INSENSITIVE_FLAG = 'i';
const machineLinePattern = new RegExp(`^(?:${escapeRegExp(DIGEST)}|${escapeRegExp(ATTESTED)})`, MULTILINE_FLAG);
const attestedLinePattern = new RegExp(`^${escapeRegExp(ATTESTED)}(?:${ATTESTED_YES}|${ATTESTED_NO})$`);
const SUCCESS_EXIT = 0;
const FAILURE_EXIT = 1;
const USAGE_EXIT = 2;
const EMPTY_TEXT = '';
const BLANK_LINE_END = LINE_FEED + LINE_FEED;
const TEMPLATE_READY = 'ready';
const TEMPLATE_FAILED = 'failed';
const DIGEST_ALGORITHM = 'sha256';
const DIGEST_ENCODING = 'hex';
const GIT_ADD_COMMAND = 'add';
const TEST_ID_SEPARATOR = '#';
const ONE_FINDING = '1';
const singleCountPattern = new RegExp(`\\b${ONE_FINDING}\\b`);
const COUNT_PATTERN = /\b\d+\b/g;
const TRAILING_LINE_FEED = /\n$/;
const REFUSED_PATTERN = /\bREFUSED\b/;
const JSON_PATTERN = /JSON/;
const NESTED_FAIL_PATTERN = /FAIL —/;
const DELETED_PATTERN = /deleted|does not exist/;
const MALFORMED_PATTERN = /malformed/;
const ABOVE_PATTERN = /\babove\b/;
const BELOW_PATTERN = /\bbelow\b/;
const LEADING_SPACE_PATTERN = /^ /;
const ANY_LINES_PATTERN = '(?:[^\n]*\n)+';
const OUT_OF_DOMAIN_TEXT = 'out-of-domain';
const AFTER_LINE_COUNT = 5;
const SINGLE_WRITE_COUNT = 1;
const ONE_OCCURRENCE = 1;
const NO_OCCURRENCE = 0;
const listDirectory = dirname(LIST);
const LIST_SCHEMA = 1;
const RECORD_SCHEMA = 1;
const RED_PROOF_KIND = 'red-proof';
const FINAL_START_KIND = 'final-start';
const RED_PROOF_RUN_COUNT = 1;
const NO_DECLARED = 'none';
const NO_DIGEST = 'none';
const EMPTY_BASE = '';
const SOURCE_FILE = 'lib.mjs';
const TEST_FILE = 'lib.test.mjs';
const COPIED_FILE = 'copied.mjs';
const HOOK_FILE = 'hook.sh';
const HOOK_TEXT = '#!/bin/sh\n';
const IGNORE_FILE = '.gitignore';
const UNCOVERED_LINE = 2;
const UNCOVERED_PLACE = SOURCE_FILE + ':' + UNCOVERED_LINE;
const UNCOVERED_TEXT = 'uncovered line';
const PROJECT_PLACE = '.';
const LINKED_FILE = 'linked.mjs';
const BASE_FILE = 'base.txt';
const BASE_TEXT = 'base\n';
const OTHER_FILE = 'other.mjs';
const RELATIVE_DIRECTORY = 'directory';
const MARKS_FILE = 'marks';
const EVIDENCE_VARIABLE = 'AW_CORE_EVIDENCE';
const RERUNS_VARIABLE = 'AW_CORE_EVIDENCE_RERUNS';
const SINGLE_RERUN = '1';
const CEILING_VARIABLE = 'GIT_CEILING_DIRECTORIES';
const ACCESS_DENIED = 'EACCES';
const DENIED_MESSAGE = 'denied';
const STATUS_WITHOUT_CODE = 'status failed without code';
const READ_REMEDY = 'restore read access to the checked lcov file';
const READ_FAULT_POINT = 'read';
const STATUS_METHOD = 'lstatSync';
const READ_METHOD = 'readFileSync';
const TIMESTAMP = '2026-11-13T00:00:00Z';
const MALFORMED_LIST = '{broken';
const MALFORMED_STORE = 'not JSON\n';
const PLACE_SEPARATOR = ': ';
const PINNED_CASE = 'pinned case';
const GREEN_TEST_TEXT = `import { test } from 'node:test';\ntest('${PINNED_CASE}', () => {});\n`;
const ATTESTATION_NONCE = 'coverage-block-nonce';
const DIGEST_LENGTH = 64;
const alternateDigest = 'a'.repeat(DIGEST_LENGTH);
const recordFingerprint = 'b'.repeat(DIGEST_LENGTH);
const HEX_DIGEST = `[0-9a-f]{${DIGEST_LENGTH}}`;
const digestPattern = new RegExp(`^${HEX_DIGEST}$`);
const digestLinePattern = new RegExp(`^${escapeRegExp(DIGEST)}(?:${HEX_DIGEST}|${NO_DIGEST})$`);
const NODE_COMMAND = 'node';
const TEXT_ENCODING = 'utf8';
const CHECK_ARGUMENT = '--check';
const CWD_ARGUMENT = '--cwd';
const HELP_ARGUMENT = '--help';
const UNKNOWN_ARGUMENT = '--mystery';
const USAGE_HEADING = 'Usage:';
const USAGE_ARGUMENT_ROWS = [[CWD_ARGUMENT], [UNKNOWN_ARGUMENT], [`${UNKNOWN_ARGUMENT}\nnext`]];
const lcovRelativePath = join(GIT_DIRECTORY, LCOV_BASENAME);
const evidenceRelativePath = join(GIT_DIRECTORY, EVIDENCE_BASENAME);
const LIST_PREFIX = `${NAME}: declared list — `;
const REASON = 'Copied elsewhere for testing.';
const DECLARED_CLASS = 'declared list';
const LCOV_CLASS = 'lcov file';
const UNCOVERED_CLASS = 'uncovered';
const RED_PROOF_CLASS = 'red-proof';
const EVIDENCE_CLASS = 'evidence store';
const ATTESTATION_CLASS = 'attestation context';
const CLASSES = [DECLARED_CLASS, LCOV_CLASS, UNCOVERED_CLASS, RED_PROOF_CLASS, EVIDENCE_CLASS, ATTESTATION_CLASS];
const NO_CONTEXT = `${NO_VERDICT}no final-run attestation context — a verdict is issued only inside the run that owns the lcov (run-gates.mjs --final); findings below are informational`;
const NO_BYTES = `${NO_VERDICT}no lcov bytes were read at the checked path, so no verdict could be issued — a run that read nothing certifies nothing; if no gate produces the file, declare a coverage PRODUCER beside the checker (references/modes/gates.md names the exact form)`;
// The attested=no paragraph's unchanged sentences, read with every run of whitespace as one space.
const ATTESTED_NO_SENTENCES = Object.freeze([
  'nothing read, nothing certified',
  'Withholding a verdict never changes an exit code: an absent lcov stays exit 0, a refused non-regular path keeps its own fail-closed exit 1, and uncovered lines still exit 1.',
  'Findings are still printed; run-gates carries the withheld verdict as coverage=not-run.',
]);
const HELP_PHRASES = Object.freeze(['attestation context refused', PAIRS_PATH, 'run-gates.mjs --final']);
const HELP_PATTERNS = Object.freeze([
  /uncovered CHANGED executable Node lines file:line/, /skipped-no-lcov/,
  /no lcov bytes were read at all \(AW_LCOV_FILE unset\s+or empty, an absent file or a refused path/,
]);
const HELP_ABSENT_PATTERNS = Object.freeze([/REFUSED/, /rides every run/]);
// Each recorded help group whose lines the current help rewrote: its first line's lead and its line count.
const REWRITTEN_HELP_GROUPS = Object.freeze([['Reads the FIXED', 3], ['An absent lcov', 1], ['other list line', 2],
  ['One anchored machine line rides every run', 2], ['  attested=no', 5], ['  REFUSED', 1]]);
const HOSTILE_PATHS = Object.freeze([' lead.mjs', 'a:b.mjs', 'back\\slash.mjs']);
const BOUND_PATHS = Object.freeze(['x:y.test.mjs', NAME]);
const ESCAPED_LEADING_SPACE = '\\u0020';
const WHITESPACE_RUN = /\s+/g;
const SPACE = ' ';
const createTemplate = () => {
  try {
    return { kind: TEMPLATE_READY, root: makeCommittedRepository({ after }, [
      { relativePath: IGNORE_FILE, text: `${LIST}${LINE_FEED}` },
      { relativePath: BASE_FILE, text: BASE_TEXT },
    ]) };
  } catch (error) {
    return { kind: TEMPLATE_FAILED, error };
  }
};
const template = createTemplate();
const makeRepository = (testContext) => {
  if (template.kind === TEMPLATE_FAILED) throw template.error;
  const root = makeTemporaryDirectory(testContext);
  cpSync(template.root, root, { recursive: true });
  writeFileSync(join(root, SOURCE_FILE), SOURCE_TEXT);
  swapEnvironment(testContext, makeEnvironment(root));
  return root;
};
const hashBytes = (bytes) => createHash(DIGEST_ALGORITHM).update(bytes).digest(DIGEST_ENCODING);
const composeFixtureLcov = (root, { covered = SOURCE_LINES, path = SOURCE_FILE } = {}) => composeLcov(root, { covered, path });
const resolveFixtureLcovPath = (root) => join(root, lcovRelativePath);
const writeLcov = (root, bytes = composeFixtureLcov(root)) => writeFileSync(resolveFixtureLcovPath(root), bytes);
const resolveStorePath = (root) => join(root, evidenceRelativePath);
const writeRecords = (root, records) => writeFileSync(resolveStorePath(root), records.map((record) => JSON.stringify(record)).join(LINE_FEED) + LINE_FEED);
const composeTestId = (file) => `${file}${TEST_ID_SEPARATOR}${PINNED_CASE}`;
const composeRedProofRecord = (root, { file = TEST_FILE, fileHash = alternateDigest } = {}) => ({
  schema: RECORD_SCHEMA, kind: RED_PROOF_KIND, testId: composeTestId(file), file, fileHash, runs: RED_PROOF_RUN_COUNT, reds: RED_PROOF_RUN_COUNT,
  base: resolveBase(root), fingerprint: recordFingerprint, timestamp: TIMESTAMP,
});
const composeListText = (paths) => JSON.stringify({ schema: LIST_SCHEMA, entries: paths.map((path) => ({ path, reason: REASON })) });
const writeList = (root, bytes) => {
  mkdirSync(join(root, listDirectory), { recursive: true });
  writeFileSync(join(root, LIST), bytes);
};
const recordStart = (root, { records = [], declared = NO_DECLARED } = {}) => {
  const fingerprint = computeTreeFingerprint(root);
  const base = resolveBase(root) ?? EMPTY_BASE;
  assert.match(fingerprint, digestPattern);
  writeRecords(root, [...records, { schema: RECORD_SCHEMA, kind: FINAL_START_KIND, fingerprint,
    attempt: composeCommitment({ nonce: ATTESTATION_NONCE, fingerprint, base }), timestamp: TIMESTAMP }]);
  return makeEnvironment(root, { [LCOV_VARIABLE]: resolveFixtureLcovPath(root), [ATTESTATION_NONCE_VARIABLE]: ATTESTATION_NONCE, [ATTESTATION_FINGERPRINT_VARIABLE]: fingerprint,
    [ATTESTATION_BASE_VARIABLE]: base, [ATTESTATION_DECLARED_VARIABLE]: declared });
};
const composeCheckArguments = (root) => [CHECK_ARGUMENT, CWD_ARGUMENT, root];
const check = (root, environment = makeEnvironment(root)) => runCommandLine(composeCheckArguments(root), { environment: { [LCOV_VARIABLE]: resolveFixtureLcovPath(root), ...environment } });
const runCommand = (argumentsList, { cwd = tmpdir(), extra = {} } = {}) => {
  const commandOutcome = spawnSync(NODE_COMMAND, [entryPath, ...argumentsList], { cwd, env: makeEnvironment(cwd, extra), encoding: TEXT_ENCODING, maxBuffer: GIT_MAX_BUFFER });
  assert.equal(commandOutcome.error, undefined);
  assert.equal(commandOutcome.signal, null);
  return { code: commandOutcome.status, stdout: commandOutcome.stdout, stderr: commandOutcome.stderr };
};
const splitLines = (stdout) => stdout.replace(TRAILING_LINE_FEED, EMPTY_TEXT).split(LINE_FEED);
const readBlock = (commandOutcome, { classes, places }) => {
  assert.equal(commandOutcome.code, FAILURE_EXIT, commandOutcome.stdout);
  assert.equal(commandOutcome.stderr, EMPTY_TEXT);
  const lines = splitLines(commandOutcome.stdout);
  assert.ok(lines[0].startsWith(FAIL), commandOutcome.stdout);
  assert.equal(lines.filter((line) => line.startsWith(FAIL)).length, ONE_OCCURRENCE);
  assert.doesNotMatch(commandOutcome.stdout, REFUSED_PATTERN);
  for (const noun of CLASSES) assert.equal(lines[0].split(noun).length - 1, classes.includes(noun) ? ONE_OCCURRENCE : NO_OCCURRENCE, lines[0]);
  assert.deepEqual([...classes].sort((leftClass, rightClass) => lines[0].indexOf(leftClass) - lines[0].indexOf(rightClass)), classes);
  const firstRemedy = lines.findIndex((line) => line.startsWith(REMEDY));
  assert.ok(firstRemedy > 1, commandOutcome.stdout);
  const findings = lines.slice(1, firstRemedy);
  for (const line of findings) assert.ok(line.indexOf(PLACE_SEPARATOR) >= 0 && line.slice(line.indexOf(PLACE_SEPARATOR) + PLACE_SEPARATOR.length).length > 0, line);
  const ownPlaces = findings.map((line) => line.slice(0, line.indexOf(PLACE_SEPARATOR)));
  assert.deepEqual(ownPlaces, places);
  const remedies = lines.filter((line) => line.startsWith(REMEDY));
  assert.equal(remedies.length, classes.length);
  assert.deepEqual(lines.slice(firstRemedy, firstRemedy + remedies.length), remedies);
  const afterLines = lines.slice(firstRemedy + remedies.length);
  assert.ok(afterLines[0].startsWith(DIGEST));
  for (const prefix of [DIGEST, ATTESTED]) {
    assert.equal(lines.filter((line) => line.startsWith(prefix)).length, ONE_OCCURRENCE);
    assert.equal(afterLines.filter((line) => line.startsWith(prefix)).length, ONE_OCCURRENCE);
  }
  assert.match(afterLines[0], digestLinePattern);
  assert.match(afterLines.find((line) => line.startsWith(ATTESTED)), attestedLinePattern);
  assert.deepEqual(judgeBlock(commandOutcome.stdout, { name: NAME, places: ownPlaces }), []);
  return { verdict: lines[0], findings, remedies, after: afterLines };
};
const failOnPath = (testContext, { method, path, fault, run }) => patchFilesystemPath(testContext, { method, path, run, reactToPath: () => {
  throw fault;
} });

const uncoveredRemedyPatterns = [
  /(?:delete|remove).*line.*no input reaches|line.*no input reaches.*(?:delete|remove)/i,
  /assert.*(?:any other|every other|otherwise).*order.*code rules' Tests section|(?:any other|every other|otherwise).*assert.*order.*code rules' Tests section/i,
  /new branch.*test.*fail.*before.*branch exists/i,
  /existing behaviour.*characterization/i,
  /only execut.*no remedy|no remedy.*only execut/i,
  new RegExp(`changed file.*nothing ran.*(?:reach|run).*suite.*or.*(?:where|if).*nothing runs it at its repository path.*(?:name|list).*${escapeRegExp(LIST)}`, CASE_INSENSITIVE_FLAG),
  /fail-closed refusal branch.*injected failure.*assert.*refusal/i,
];
const assertRemedy = (remedy) => {
  for (const pattern of uncoveredRemedyPatterns) assert.match(remedy, pattern);
};
const readUncoveredLineRemedy = (root) => composeCoverageBlock({
  root, classes: [[], [], [{ path: SOURCE_FILE, line: UNCOVERED_LINE, text: UNCOVERED_TEXT }], [], [], []], after: [],
}).find((line) => line.startsWith(REMEDY));

const prepareListLink = (root) => {
  symlinkSync(BASE_FILE, join(root, LINKED_FILE));
  runGit(root, [GIT_ADD_COMMAND, LINKED_FILE]);
  writeList(root, composeListText([LINKED_FILE]));
};
const prepareLcovDirectory = (root) => {
  rmSync(resolveFixtureLcovPath(root));
  mkdirSync(resolveFixtureLcovPath(root));
};
const prepareDeletedTest = (root) => {
  writeFileSync(join(root, TEST_FILE), SOURCE_TEXT);
  writeRecords(root, [composeRedProofRecord(root, { fileHash: hashBytes(SOURCE_TEXT) })]);
  rmSync(join(root, TEST_FILE));
};
const prepareMalformedList = (root) => writeList(root, MALFORMED_LIST);
const prepareMalformedStore = (root) => writeFileSync(resolveStorePath(root), MALFORMED_STORE);
const prepareAbsentFile = (root) => writeLcov(root, composeFixtureLcov(root, { path: OTHER_FILE }));
const coveredLines = SOURCE_LINES.filter((line) => line !== UNCOVERED_LINE);
const prepareUncoveredLine = (root) => writeLcov(root, composeFixtureLcov(root, { covered: coveredLines }));
const exercisePrepared = (prepare, places) => (root) => {
  prepare(root);
  return { outcome: check(root), places };
};
const exerciseRelativePath = (variable) => (root, testContext) => {
  const external = makeTemporaryDirectory(testContext);
  mkdirSync(join(external, RELATIVE_DIRECTORY));
  return {
    outcome: runCommand(composeCheckArguments(root), { cwd: external, extra: { [LCOV_VARIABLE]: resolveFixtureLcovPath(root), [variable]: RELATIVE_DIRECTORY } }),
    places: [join(external, RELATIVE_DIRECTORY)],
  };
};
const exerciseStatusFault = (makeFault) => (root, testContext) => ({
  outcome: failOnPath(testContext, { method: STATUS_METHOD, path: resolveFixtureLcovPath(root), fault: makeFault(), run: () => check(root) }),
  places: [lcovRelativePath],
});
const exerciseAnotherFingerprint = (root) => ({
  outcome: check(root, { ...recordStart(root), [ATTESTATION_FINGERPRINT_VARIABLE]: alternateDigest }),
  places: [PROJECT_PLACE],
});
const assertMalformedList = (block) => {
  assert.match(block.findings[0], JSON_PATTERN);
  assert.doesNotMatch(block.findings[0], NESTED_FAIL_PATTERN);
};
const assertSingleFindingCount = (block) => assert.match(block.verdict, singleCountPattern);
const assertDeletedTest = (block) => {
  assert.ok(block.findings[0].includes(composeTestId(TEST_FILE)), block.findings[0]);
  assert.match(block.findings[0], DELETED_PATTERN);
};
const assertFingerprintRefused = (block) => {
  assert.ok(block.after.at(-1).startsWith(ATTESTED));
  assert.equal(block.after.some((line) => line.startsWith(NO_VERDICT)), false);
};
const assertAbsentRemedy = (block, root) => assert.equal(block.remedies[0], readUncoveredLineRemedy(root));
const assertUncoveredRemedy = (block) => assertRemedy(block.remedies[0]);
const assertListedLink = (block) => assert.equal(block.findings[0], `${LINKED_FILE}: listed in ${LIST} but not a regular file`);
const assertStatusCode = (block) => assert.ok(block.findings[0].includes(ACCESS_DENIED));
const assertStatusMessage = (block) => assert.ok(block.findings[0].includes(STATUS_WITHOUT_CODE));
const assertMalformedStore = (block) => assert.match(block.findings[0], MALFORMED_PATTERN);

describe('spec:coverage-check/S1 each red class alone', () => {
  const cases = [
    ['malformed declared list', DECLARED_CLASS, exercisePrepared(prepareMalformedList, [LIST]), [assertMalformedList]],
    ['tracked listed link', DECLARED_CLASS, exercisePrepared(prepareListLink, [LINKED_FILE]), [assertListedLink]],
    ['lcov directory', LCOV_CLASS, exercisePrepared(prepareLcovDirectory, [lcovRelativePath]), []],
    ['lcov status EACCES', LCOV_CLASS, exerciseStatusFault(() => makeCodedError(DENIED_MESSAGE, ACCESS_DENIED)), [assertStatusCode]],
    ['lcov status without code', LCOV_CLASS, exerciseStatusFault(() => new Error(STATUS_WITHOUT_CODE)), [assertStatusMessage]],
    ['relative AW_LCOV_FILE directory', LCOV_CLASS, exerciseRelativePath(LCOV_VARIABLE), []],
    ['relative AW_CORE_EVIDENCE directory', EVIDENCE_CLASS, exerciseRelativePath(EVIDENCE_VARIABLE), []],
    ['absent changed file', UNCOVERED_CLASS, exercisePrepared(prepareAbsentFile, [SOURCE_FILE]), [assertSingleFindingCount, assertAbsentRemedy]],
    ['uncovered changed line', UNCOVERED_CLASS, exercisePrepared(prepareUncoveredLine, [UNCOVERED_PLACE]), [assertSingleFindingCount, assertUncoveredRemedy]],
    ['deleted bound test', RED_PROOF_CLASS, exercisePrepared(prepareDeletedTest, [TEST_FILE]), [assertDeletedTest, assertSingleFindingCount]],
    ['malformed evidence store', EVIDENCE_CLASS, exercisePrepared(prepareMalformedStore, [evidenceRelativePath]), [assertMalformedStore]],
    ['another fingerprint', ATTESTATION_CLASS, exerciseAnotherFingerprint, [assertFingerprintRefused]],
  ];
  for (const [name, findingClass, exercise, assertions] of cases) it(name, (testContext) => {
    const root = makeRepository(testContext);
    writeLcov(root);
    const { outcome, places } = exercise(root, testContext);
    const block = readBlock(outcome, { classes: [findingClass], places });
    for (const assertFinding of assertions) assertFinding(block, root);
  });
});

const prepareUnmetProof = (root) => writeRecords(root, [composeRedProofRecord(root)]);
const prepareCoveredWithUnmetProof = (root) => {
  writeLcov(root);
  prepareUnmetProof(root);
};
const prepareAbsentWithValidList = (root) => {
  rmSync(join(root, LIST));
  prepareAbsentFile(root);
};
const prepareAbsentWithMalformedList = (root) => {
  prepareMalformedList(root);
  prepareAbsentFile(root);
};
const classPairs = [
  { name: 'uncovered and red-proof', counts: [ONE_FINDING, ONE_FINDING], runs: [
    { prepare: prepareUncoveredLine, classes: [UNCOVERED_CLASS], places: [UNCOVERED_PLACE] },
    { prepare: prepareCoveredWithUnmetProof, classes: [RED_PROOF_CLASS], places: [TEST_FILE] },
    { prepare: prepareUncoveredLine, classes: [UNCOVERED_CLASS, RED_PROOF_CLASS], places: [UNCOVERED_PLACE, TEST_FILE] },
  ] },
  { name: 'declared list and uncovered', counts: [ONE_FINDING], runs: [
    { prepare: (root) => { writeLcov(root); prepareMalformedList(root); }, classes: [DECLARED_CLASS], places: [LIST] },
    { prepare: prepareAbsentWithValidList, classes: [UNCOVERED_CLASS], places: [SOURCE_FILE] },
    { prepare: prepareAbsentWithMalformedList, classes: [DECLARED_CLASS, UNCOVERED_CLASS], places: [LIST, SOURCE_FILE] },
  ] },
];
describe('spec:coverage-check/S2 composes two classes in order', () => {
  for (const { name, counts, runs } of classPairs) it(name, (testContext) => {
    const root = makeRepository(testContext);
    const [firstAlone, secondAlone, combined] = runs.map(({ prepare, classes, places }) => {
      prepare(root);
      return readBlock(check(root), { classes, places });
    });
    assert.deepEqual(combined.verdict.match(COUNT_PATTERN), counts);
    assert.deepEqual(combined.findings, [...firstAlone.findings, ...secondAlone.findings]);
    assert.deepEqual(combined.remedies, [...firstAlone.remedies, ...secondAlone.remedies]);
  });
});

it('spec:coverage-check/S3 preserves after-line order and withheld verdict texts', (testContext) => {
  const root = makeRepository(testContext);
  writeFileSync(join(root, HOOK_FILE), HOOK_TEXT);
  writeFileSync(join(root, COPIED_FILE), SOURCE_TEXT);
  const list = composeListText([COPIED_FILE]);
  writeList(root, list);
  writeFileSync(join(root, TEST_FILE), GREEN_TEST_TEXT);
  const records = [composeRedProofRecord(root, { fileHash: hashBytes(GREEN_TEST_TEXT) })];
  prepareUncoveredLine(root);
  const environment = { ...recordStart(root, { records, declared: hashBytes(list) }), [RERUNS_VARIABLE]: SINGLE_RERUN };
  const block = readBlock(check(root, environment), { classes: [UNCOVERED_CLASS], places: [UNCOVERED_PLACE] });
  assert.equal(block.after.length, AFTER_LINE_COUNT);
  const [, outOfDomainLine, listLine, redProofLine, attestedLine] = block.after;
  assert.match(outOfDomainLine, new RegExp(`${OUT_OF_DOMAIN_TEXT}.*${escapeRegExp(HOOK_FILE)}`));
  assert.equal(listLine, `${LIST_PREFIX}not judged, no executed line in the coverage data: ${COPIED_FILE} — ${REASON}`);
  assert.equal(redProofLine, `${NAME}: ${records.length} red-proof record(s) verified green N/N with custody intact`);
  assert.equal(attestedLine, ATTESTED_YES_LINE);
  const plain = readBlock(check(root, makeEnvironment(root, { [RERUNS_VARIABLE]: SINGLE_RERUN })), { classes: [UNCOVERED_CLASS], places: [UNCOVERED_PLACE] });
  assert.ok(plain.after.at(-1).startsWith(NO_VERDICT));
  assert.match(plain.after.at(-1), ABOVE_PATTERN);
  assert.doesNotMatch(plain.after.at(-1), BELOW_PATTERN);
  rmSync(resolveFixtureLcovPath(root));
  rmSync(join(root, TEST_FILE));
  const noBytes = readBlock(check(root, recordStart(root, { records, declared: hashBytes(list) })), { classes: [RED_PROOF_CLASS], places: [TEST_FILE] });
  assert.equal(noBytes.after.at(-1), NO_BYTES);
  rmSync(resolveStorePath(root));
  writeLcov(root, composeFixtureLcov(root) + composeFixtureLcov(root, { path: COPIED_FILE }));
  const green = check(root);
  assert.deepEqual([green.code, green.stderr, splitLines(green.stdout).at(-1)], [SUCCESS_EXIT, EMPTY_TEXT, NO_CONTEXT]);
});

describe('spec:coverage-check/S5 unexpected errors have a guarded stdout block', () => {
  it('guards the failed lcov read through the tail', (testContext) => {
    const root = makeRepository(testContext);
    writeLcov(root);
    const fault = makeCodedError(`${ACCESS_DENIED}: permission denied, open '${resolveFixtureLcovPath(root)}'`, ACCESS_DENIED);
    const writes = [];
    const errors = [];
    const host = { stdout: { write: (text) => writes.push(text) }, stderr: { write: (text) => errors.push(text) } };
    const code = failOnPath(testContext, { method: READ_METHOD, path: resolveFixtureLcovPath(root), fault, run: () =>
      runCheckerTail({ name: NAME, exitCode: FAILURE_EXIT, remedy: READ_REMEDY }, () => check(root), host) });
    assert.deepEqual([code, host.exitCode, errors, writes.length], [FAILURE_EXIT, FAILURE_EXIT, [], SINGLE_WRITE_COUNT]);
    assert.deepEqual(splitLines(writes[0]), [`${UNEXPECTED_ERROR}${fault.message.split(LINE_FEED)[0]}`, `${REMEDY}${READ_REMEDY}`, ...fault.stack.split(LINE_FEED)]);
    assert.doesNotMatch(writes[0], machineLinePattern);
  });
  it('guards the census read fault through the command line', (testContext) => {
    const root = makeRepository(testContext);
    writeLcov(root);
    const marksPath = join(makeTemporaryDirectory(testContext), MARKS_FILE);
    const commandOutcome = runCommand(composeCheckArguments(root), { cwd: root, extra: { [LCOV_VARIABLE]: resolveFixtureLcovPath(root), ...faultEnvironment({ point: READ_FAULT_POINT, entry: entryPath, marks: marksPath }) } });
    assert.deepEqual([commandOutcome.code, commandOutcome.stderr], [FAILURE_EXIT, EMPTY_TEXT]);
    const lines = splitLines(commandOutcome.stdout);
    assert.ok(lines[0].startsWith(UNEXPECTED_ERROR));
    assert.ok(lines[0].includes(faultPhrase(READ_FAULT_POINT)));
    assert.ok(lines[1].startsWith(REMEDY));
    assert.doesNotMatch(commandOutcome.stdout, machineLinePattern);
    assert.ok(readFaultMarks(marksPath).includes(entryPath));
  });
});

const RECORDED_HELP = `coverage-check — the D3(c)+(d) final-run checker (agent-workflow family).

Usage:
  node coverage-check.mjs --check [--cwd <dir>]

Reads the FIXED kit-owned lcov file (<git dir>/agent-workflow-lcov.info; AW_LCOV_FILE overrides —
produced by the declared unit-tests gate cmd's --experimental-test-coverage lcov reporters and
deleted fresh by run-gates --final), lists uncovered CHANGED executable Node lines file:line,
lists changed out-of-domain files (the coverage claim is narrowed to Node lines), and VERIFIES
every current-base red-proof record: bound test present, content hash unchanged, green N/N
(AW_CORE_EVIDENCE_RERUNS, default 3), pre-fix fingerprint differing from the current tree.
An absent lcov file (ENOENT) is a LOUD skipped-no-lcov (exit 0 — NO coverage check ran, stated).
Any other lcov status failure, a symlinked lcov path, an uncovered line, a broken red-proof
obligation, or a malformed evidence store fails (exit 1).
A changed file listed in docs/ai/coverage-declared.json (one { path, reason } entry per file nothing
runs at its repository path) with no executed line in the lcov read is not judged; it and every
other list line print on every run. An unreadable or malformed list fails (exit 1); with a context
the list must be the one the final run started with (AW_FINAL_ATTEST_DECLARED), else REFUSED.

A coverage VERDICT is issued ONLY inside the run that owns the artifact's lifetime: run-gates
--final deletes the lcov before any gate spawns and hands this checker an attestation context
(a nonce whose one-way commitment over {nonce, fingerprint, base} is the final-start attempt id).
One anchored machine line rides every run: coverage-check: attested=<yes|no>. It states whether a
coverage VERDICT was ISSUED — pass OR fail — never that coverage passed.
  attested=yes → a verdict was issued over the lcov BYTES this run read (a failing one still
                 exits 1); the predicate is the consumed digest, never the skip flag.
  attested=no  → NO VERDICT: no handshake, or no lcov bytes were read at all (an absent file or a
                 refused path — nothing read, nothing certified). Withholding a verdict never
                 changes an exit code: an absent lcov stays exit 0, a refused non-regular path
                 keeps its own fail-closed exit 1, and uncovered lines still exit 1. Findings are
                 still printed; run-gates carries the withheld verdict as coverage=not-run.
  REFUSED (exit 1) → the context describes another tree or another declared list, or matches no recorded attempt.
Residual, stated: ownership of the fixed path is CONVENTION, not enforcement — a concurrent writer
to it can still place foreign evidence (queued as LCOV-EXCLUSIVE-OWNERSHIP).

Sandbox-safe: no network; writes nothing; spawns read-only git queries and the bound-test
probes (node --test, shell-free) — the D4 sandbox lane. The attestation variables are consumed and
removed from this process's environment before anything spawns, so no child inherits the capability.
Read-only. Exit codes: 0 pass / no-verdict / skipped-loud; 1 fail or REFUSED; 2 usage.
`;
const recordedHelpLines = splitLines(RECORDED_HELP);
const rewrittenHelpGroups = [...REWRITTEN_HELP_GROUPS.map(([lead, length]) => [recordedHelpLines.findIndex((line) => line.startsWith(lead)), length]), [recordedHelpLines.length - 1, 1]];
const isGroupStart = (index) => rewrittenHelpGroups.some(([start]) => index === start);
const isInsideGroup = (index) => rewrittenHelpGroups.some(([start, length]) => index > start && index < start + length);
const composeRecordedHelpLine = (line, index) => {
  if (isGroupStart(index)) return ANY_LINES_PATTERN;
  if (isInsideGroup(index)) return EMPTY_TEXT;
  return `${escapeRegExp(line)}${LINE_FEED}`;
};
const recordedHelpPattern = new RegExp(`^${recordedHelpLines.map(composeRecordedHelpLine).join(EMPTY_TEXT)}$`);
const composeSkippedOutput = (root) => [`${DIGEST}${NO_DIGEST}`,
  `${NAME}: skipped-no-lcov: no lcov file at ${join(realpathSync(root), lcovRelativePath)} — NO coverage check ran (produce it via the declared unit-tests gate cmd's lcov reporters)`,
  ATTESTED_NO_LINE, NO_CONTEXT, EMPTY_TEXT].join(LINE_FEED);

describe('command-line help and green runs', () => {
  const helpOutcomes = [];
  const readHelp = () => {
    if (helpOutcomes.length === 0) helpOutcomes.push(runCommand([HELP_ARGUMENT]));
    return helpOutcomes[0];
  };

  it('spec:coverage-check/S4 usage refusals print only verdict and help usage', () => {
    const help = readHelp();
    assert.deepEqual([help.code, help.stderr], [SUCCESS_EXIT, EMPTY_TEXT]);
    const helpLines = splitLines(help.stdout);
    const start = helpLines.indexOf(USAGE_HEADING);
    assert.ok(start >= 0);
    const usage = helpLines.slice(start, helpLines.indexOf(EMPTY_TEXT, start));
    for (const argumentsList of USAGE_ARGUMENT_ROWS) {
      const commandOutcome = runCommand(argumentsList);
      assert.deepEqual([commandOutcome.code, commandOutcome.stderr], [USAGE_EXIT, EMPTY_TEXT]);
      const lines = splitLines(commandOutcome.stdout);
      assert.ok(lines[0].startsWith(FAIL));
      assert.ok(lines[0].includes(argumentsList[0] === CWD_ARGUMENT ? CWD_ARGUMENT : JSON.stringify(argumentsList[0])));
      assert.deepEqual(lines.slice(1), usage);
      assert.ok(commandOutcome.stdout.endsWith(LINE_FEED));
    }
    assert.deepEqual(runCommand([HELP_ARGUMENT, UNKNOWN_ARGUMENT]), help);
  });

  it('spec:coverage-check/S6 preserves the recorded green command-line runs', (testContext) => {
    const root = makeRepository(testContext);
    const bytes = composeFixtureLcov(root);
    writeLcov(root, bytes);
    const machine = `${DIGEST}${hashBytes(bytes)}${LINE_FEED}`;
    const expectGreen = (commandOutcome, stdout) => assert.deepEqual(commandOutcome, { code: SUCCESS_EXIT, stderr: EMPTY_TEXT, stdout });
    const lcovOnly = { [LCOV_VARIABLE]: resolveFixtureLcovPath(root) };
    expectGreen(runCommand(composeCheckArguments(root), { cwd: root, extra: recordStart(root) }), `${machine}${ATTESTED_YES_LINE}${LINE_FEED}${PASS_LINE}${LINE_FEED}`);
    expectGreen(runCommand(composeCheckArguments(root), { cwd: root, extra: lcovOnly }), `${machine}${ATTESTED_NO_LINE}${LINE_FEED}${NO_CONTEXT}${LINE_FEED}`);
    rmSync(resolveFixtureLcovPath(root));
    expectGreen(runCommand(composeCheckArguments(root), { cwd: root, extra: lcovOnly }), composeSkippedOutput(root));
    const outside = makeTemporaryDirectory(testContext);
    expectGreen(runCommand(composeCheckArguments(outside), { cwd: outside, extra: { [CEILING_VARIABLE]: tmpdir() } }), `${NOT_A_WORK_TREE_LINE}${LINE_FEED}`);
    const help = readHelp();
    assert.match(help.stdout, recordedHelpPattern);
    for (const pattern of HELP_ABSENT_PATTERNS) assert.doesNotMatch(help.stdout, pattern);
    for (const phrase of HELP_PHRASES) assert.ok(help.stdout.includes(phrase), phrase);
    for (const pattern of HELP_PATTERNS) assert.match(help.stdout, pattern);
    const flatHelp = help.stdout.replace(WHITESPACE_RUN, SPACE);
    for (const sentence of ATTESTED_NO_SENTENCES) assert.ok(flatHelp.includes(sentence), sentence);
    assert.ok(help.stdout.endsWith(LINE_FEED) && !help.stdout.endsWith(BLANK_LINE_END));
  });
});

it('spec:coverage-check/S7 places hostile paths at the project with their path leading', (testContext) => {
  const root = makeRepository(testContext);
  for (const file of HOSTILE_PATHS) writeFileSync(join(root, file), SOURCE_TEXT);
  prepareUncoveredLine(root);
  writeRecords(root, BOUND_PATHS.map((file) => composeRedProofRecord(root, { file })));
  const hostilePlaces = HOSTILE_PATHS.map(() => PROJECT_PLACE);
  const boundPlaces = BOUND_PATHS.map(() => PROJECT_PLACE);
  const uncoveredPlaces = [...hostilePlaces, UNCOVERED_PLACE];
  const places = [...uncoveredPlaces, ...boundPlaces];
  const uncoveredIndex = hostilePlaces.length;
  const block = readBlock(check(root), { classes: [UNCOVERED_CLASS, RED_PROOF_CLASS], places });
  for (const [index, path] of HOSTILE_PATHS.entries()) {
    assert.ok(block.findings[index].startsWith(`${PROJECT_PLACE}${PLACE_SEPARATOR}${path.replace(LEADING_SPACE_PATTERN, ESCAPED_LEADING_SPACE)}${PLACE_SEPARATOR}`), block.findings[index]);
  }
  assert.ok(block.findings[uncoveredIndex].startsWith(UNCOVERED_PLACE + PLACE_SEPARATOR));
  for (const [index, path] of BOUND_PATHS.entries()) assert.ok(block.findings[uncoveredPlaces.length + index].startsWith(`${PROJECT_PLACE}${PLACE_SEPARATOR}${path}${PLACE_SEPARATOR}`));
  assert.deepEqual(block.verdict.match(COUNT_PATTERN), [String(uncoveredPlaces.length), String(boundPlaces.length)]);
});
