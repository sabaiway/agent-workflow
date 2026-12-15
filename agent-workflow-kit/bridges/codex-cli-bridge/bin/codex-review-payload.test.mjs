import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { MISSING_FILE, NEWLINE, RECURSIVE, makeFixtureRepo } from './codex-fixtures-harness.test.mjs';
import {
  PAYLOAD_LIMIT_SETTING, JEV_PREFIX, formatUnreachableJev,
  INLINE_CHANGE_SET, PLAN_FILE, PRECOMPUTED_DIFF_PREFIX, SMALL_REVIEW_PAYLOAD_LIMIT,
  FALLBACK_CODEX_VERSION, FLAG_ENABLED, FOCUS_PREFIX, REVIEW_ROLE, FAKE_DIFF_PATH_ENV,
  AGENTS_FILE, CONFIGURATION_DIRECTORY_ENV,
  FAKE_FINAL_MESSAGE_ENV, FAKE_SCHEMA_FAILURE_ENV,
  HOME_ENV, CODEX_HOME_ENV, SANDBOX_FLAG, READ_ONLY_SANDBOX, OUTPUT_SCHEMA_FLAG,
  CODEX_FAKE_DIFF_COPY_ENV, CODEX_FAKE_DIFF_PERMISSIONS_ENV, CODEX_FAKE_VERSION_ENV,
  formatArgumentLinePattern,
  REVIEW_NAME, SHELL_EXTENSION, SOURCE_PREFIX, VERDICT_KEY, FINDINGS_KEY, SHIP_VERDICT_VALUE,
} from './codex-wrapper-vocabulary.test.mjs';
import {
  EMPTY, ENCODING, PENDING_TEXT, REVIEW_DEFAULT_ARGUMENTS, REVIEW_PLAN_ARGUMENTS,
  REVIEW_SCHEMA_ENV, createWrapperSuite, finalMessagePattern,
  readCapturedEnvironment, readOptionalFile, readReviewReceipts, resolveReviewCodexHome,
  reviewWrapperPath, runFixtureGit, runReview, assertSuccess, GIT_DIRECTORY,
  escapeRegex, readPostureBanner, writeLargeReviewFile,
} from './codex-wrapper-harness.test.mjs';

const { makeReviewSandbox } = createWrapperSuite();
const FOCUS = 'watch the parser';
const shipSchema = JSON.stringify({ [VERDICT_KEY]: SHIP_VERDICT_VALUE, [FINDINGS_KEY]: [] });
const FILE_FENCE = /with ONE exception/;
const MINIMUM_FULL_PAYLOAD = 4000;
const PRIVATE_MODE = '600';
const DIFF_PATH_CAPTURE_FILE = 'cap-diffpath';
const DIFF_PERMISSIONS_CAPTURE_FILE = 'cap-perms';
const DIFF_COPY_CAPTURE_FILE = 'cap-diffcopy';
const MAP_DIRECTORY = 'deeply/nested/fixture/directory/for/the/repo/file/map/budget';
const MAP_FILE_COUNT = 100;
const REPOSITORY_MAP_BUDGET = /^AW_REVIEW_MAP_BUDGET_BYTES=(\d+)$/m;
const inlinePayloadBudgetPattern = new RegExp(String.raw`^${PAYLOAD_LIMIT_SETTING}="\$\{${PAYLOAD_LIMIT_SETTING}:-(\d+)\}"$`, 'm');
const MAP_COLUMNS = ['aa-untouched', 'zz-modified'];
const schemaFlagPattern = formatArgumentLinePattern(OUTPUT_SCHEMA_FLAG);
const PLAIN_FINDINGS_FORMAT = /one per line/;
const STAGED_FILE = 'staged.mjs';
const STAGED_LINE = 'export const sample = 1';
const STAGED_TEXT = STAGED_LINE + NEWLINE;
const UNSTAGED_LINE = 'an unstaged edit';
const UNSTAGED_AGENTS_TEXT = '# AGENTS\n\nHard Constraints: none.\n' + UNSTAGED_LINE + NEWLINE;
const payloadSections = [
  ['=== repo file map (git ls-files) ===', PLAN_FILE],
  ['=== git status (porcelain) ===', 'A  ' + STAGED_FILE],
  ['=== staged diff (git diff --cached) ===', '+' + STAGED_LINE],
  ['=== unstaged diff (git diff) ===', '+' + UNSTAGED_LINE],
  ['=== untracked file contents ===', PENDING_TEXT.trimEnd()],
];
const AGENTS_CONTEXT_DIRECTIVE = /already merged into your context/;
const PLAN_BODY_TEXT = /Do a thing in two steps/;
const PLAN_READ_FENCE = /the plan above plus the in-repo code/;
const ASSEMBLED_CHANGE_SET = /assembled change set/i;
const NO_PENDING_CHANGES = /no uncommitted changes to review/;
const GIT_STATUS_DIRECTIVE = /Run \x60git status --short\x60/;
const STRUCTURED_FINDINGS_FORMAT = /JSON object matching the provided output schema/;
const OUTSIDE_SECRET_FILE = 'outside-secret.txt';
const DIFF_FIXTURE_FILE = 'unique.txt';
const NESTED_REPOSITORY_FILE = 'inner.txt';

const SCHEMA_FALLBACK_WARNING = /without the schema constraint/;
const TRUNCATED_MAP = /TRUNCATED/;
const readAgentsDirective = new RegExp(`Also read the project's root ${escapeRegex(AGENTS_FILE)}`);
const focusPattern = new RegExp(FOCUS_PREFIX + escapeRegex(FOCUS));
const CODE_DIRECTIVE = /Do not read files outside this git working tree/;

const runReviewWithLargePayload = (fixture, { argumentsList = REVIEW_DEFAULT_ARGUMENTS, environment: environmentOverrides = {} } = {}) => {
  writeLargeReviewFile(fixture);
  return runReview(fixture, { argumentsList, environment: { [PAYLOAD_LIMIT_SETTING]: SMALL_REVIEW_PAYLOAD_LIMIT, ...environmentOverrides } });
};

describe('codex-review.sh — leaner prompt + read-fence line (1.4 / 1.5)', () => {
  it('code mode: obeys AGENTS.md from context, states the read fence, no read-AGENTS action', () => {
    const execution = runReview(makeReviewSandbox());
    assertSuccess(execution);
    assert.match(execution.capturedInput, AGENTS_CONTEXT_DIRECTIVE);
    assert.doesNotMatch(execution.capturedInput, readAgentsDirective);
    assert.match(execution.capturedInput, CODE_DIRECTIVE);
  });
  it('code mode: appends extra focus', () => {
    const execution = runReview(makeReviewSandbox(), { argumentsList: [...REVIEW_DEFAULT_ARGUMENTS, FOCUS] });
    assertSuccess(execution);
    assert.match(execution.capturedInput, focusPattern);
  });
  it('plan mode: includes the plan body and a PLAN-specific read fence', () => {
    const execution = runReview(makeReviewSandbox(), { argumentsList: REVIEW_PLAN_ARGUMENTS });
    assertSuccess(execution);
    assert.match(execution.capturedInput, PLAN_BODY_TEXT);
    assert.match(execution.capturedInput, PLAN_READ_FENCE);
    assert.doesNotMatch(execution.capturedInput, ASSEMBLED_CHANGE_SET);
  });
});

describe('codex-review.sh — best-effort env read-fence (1.5)', () => {
  it('repoints HOME/XDG to a throwaway dir while keeping an absolute CODEX_HOME', () => {
    const fixture = makeReviewSandbox();
    const execution = runReview(fixture);
    assertSuccess(execution);
    const home = readCapturedEnvironment(execution, HOME_ENV);
    const configurationDirectory = readCapturedEnvironment(execution, CONFIGURATION_DIRECTORY_ENV);
    assert.ok(home && home !== fixture.home);
    assert.equal(readCapturedEnvironment(execution, CODEX_HOME_ENV), resolveReviewCodexHome(fixture));
    assert.ok(configurationDirectory?.startsWith(home));
  });
});

const jevFallbackPattern = new RegExp(JEV_PREFIX + formatUnreachableJev('.*').replace(/[()]/g, '\\$&') + SOURCE_PREFIX);
it('a review fallback labels Jev unreachable and delegates with a read-only sandbox', () => {
  const execution = runReview(makeReviewSandbox(), { environment: { [CODEX_FAKE_VERSION_ENV]: FALLBACK_CODEX_VERSION } });
  assertSuccess(execution);
  assert.match(execution.capturedArgumentText, formatArgumentLinePattern(SANDBOX_FLAG + NEWLINE + READ_ONLY_SANDBOX));
  assert.match(readPostureBanner(execution, { role: REVIEW_ROLE }), jevFallbackPattern);
});

const BINARY_MARKER = 'BINARY_UNTRACKED_BODY';
const NUL_BYTE = 0;
const BINARY_FILE = 'blob.bin';
const OUTSIDE_LINK = 'link-to-outside';
const OUTSIDE_MARKER = 'TOP_SECRET_LEAK_MARKER';
const OVERSIZE_MARKER = 'OVERSIZE_UNIQUE_MARKER';
const NESTED_REPOSITORY = 'nested';
const NESTED_MARKER = 'INNER_SHOULD_NOT_BE_INLINED';
const UNTRACKED_FILE_PREFIX = 'untracked: ';
const skippedBinaryPattern = new RegExp(String.raw`binary, skipped\): ${escapeRegex(BINARY_FILE)}`);
const untrackedSymlinkPattern = new RegExp(String.raw`untracked \(symlink\): ${escapeRegex(OUTSIDE_LINK)} -> `);
const skippedNestedRepositoryPattern = new RegExp(String.raw`non-regular, skipped\): ${escapeRegex(NESTED_REPOSITORY)}/`);
const TEXT_FILE_ROWS = [
  ['inlines untracked file CONTENTS, not just the path', 'untra.txt', 'UNIQUE_UNTRACKED_BODY'],
  ['handles untracked paths with spaces (NUL-safe)', 'a b c.txt', 'SPACED_BODY'],
];
const captureUntrackedReview = (fixture, { path, content }) => {
  writeFileSync(join(fixture.repository, path), content);
  const execution = runReview(fixture);
  assertSuccess(execution);
  return execution.capturedInput;
};

describe('codex-review.sh — precomputed diff for code mode (2.1)', () => {
  it('no-diff preflight: a clean tree exits 0 without spending a codex run', () => {
    const fixture = makeReviewSandbox({ clean: true });
    const execution = runReview(fixture);
    assertSuccess(execution);
    assert.match(execution.stderr, NO_PENDING_CHANGES);
    assert.equal(execution.capturedInput, EMPTY);
    assert.deepEqual(readReviewReceipts(fixture), []);
  });

  it('assembles exact section headers and their repo map, status, staged, unstaged and untracked contents', () => {
    const fixture = makeReviewSandbox();
    writeFileSync(join(fixture.repository, AGENTS_FILE), UNSTAGED_AGENTS_TEXT);
    writeFileSync(join(fixture.repository, STAGED_FILE), STAGED_TEXT);
    runFixtureGit(fixture, ['add', STAGED_FILE]);
    const execution = runReview(fixture);
    assertSuccess(execution);
    const lines = execution.capturedInput.split(NEWLINE);
    const headers = payloadSections.map(([header]) => lines.indexOf(header));
    for (const [index, [header, content]] of payloadSections.entries()) {
      const start = headers[index];
      const end = headers[index + 1];
      assert.ok(start > (headers[index - 1] ?? -1), `Missing or out-of-order payload header ${header}`);
      assert.ok(lines.slice(start + 1, end).includes(content), `Missing ${content} in ${header}`);
    }
    assert.doesNotMatch(execution.capturedInput, GIT_STATUS_DIRECTIVE);
  });

  for (const [title, path, body] of TEXT_FILE_ROWS) {
    it(title, () => {
      const prompt = captureUntrackedReview(makeReviewSandbox(), { path, content: body + NEWLINE });
      assert.match(prompt, new RegExp(UNTRACKED_FILE_PREFIX + escapeRegex(path)));
      assert.match(prompt, new RegExp(escapeRegex(body)));
    });
  }

  it('skips binary untracked files (noted; raw bytes not inlined)', () => {
    const content = Buffer.concat([Buffer.from([NUL_BYTE]), Buffer.from(BINARY_MARKER)]);
    const prompt = captureUntrackedReview(makeReviewSandbox(), { path: BINARY_FILE, content });
    assert.match(prompt, skippedBinaryPattern);
    assert.ok(!prompt.includes(BINARY_MARKER), `Unexpected inline binary marker ${BINARY_MARKER}`);
  });

  it('does not follow untracked symlinks (no out-of-tree content leak)', () => {
    const fixture = makeReviewSandbox();
    const outside = join(fixture.root, OUTSIDE_SECRET_FILE);
    writeFileSync(outside, OUTSIDE_MARKER + NEWLINE);
    symlinkSync(outside, join(fixture.repository, OUTSIDE_LINK));
    const execution = runReview(fixture);
    assertSuccess(execution);
    assert.match(execution.capturedInput, untrackedSymlinkPattern);
    assert.doesNotMatch(execution.capturedInput, new RegExp(escapeRegex(OUTSIDE_MARKER)));
  });

  it('oversized → git-dir temp file: 600 perms, untruncated, carve-out fence, cleaned up', () => {
    const fixture = makeReviewSandbox();
    writeFileSync(join(fixture.repository, DIFF_FIXTURE_FILE), OVERSIZE_MARKER + NEWLINE);
    const diffModePath = join(fixture.root, DIFF_PERMISSIONS_CAPTURE_FILE);
    const diffCopyPath = join(fixture.root, DIFF_COPY_CAPTURE_FILE);
    const diffPathCapture = join(fixture.root, DIFF_PATH_CAPTURE_FILE);
    const execution = runReviewWithLargePayload(fixture, { environment: {
      [CODEX_FAKE_DIFF_PERMISSIONS_ENV]: diffModePath, [CODEX_FAKE_DIFF_COPY_ENV]: diffCopyPath, [FAKE_DIFF_PATH_ENV]: diffPathCapture,
    } });
    assertSuccess(execution);
    const diffPath = readFileSync(diffPathCapture, ENCODING);
    const diffName = basename(diffPath);
    const gitDirectory = realpathSync(join(fixture.repository, GIT_DIRECTORY));
    assert.ok(diffName.startsWith(PRECOMPUTED_DIFF_PREFIX) && diffName.length > PRECOMPUTED_DIFF_PREFIX.length,
      `the prompt names a precomputed diff to read in full: ${diffPath}`);
    assert.equal(dirname(diffPath), gitDirectory);
    assert.match(execution.capturedInput, FILE_FENCE);
    assert.doesNotMatch(execution.capturedInput, INLINE_CHANGE_SET);
    assert.equal(readOptionalFile(diffModePath).trim(), PRIVATE_MODE);
    const copiedDiff = readOptionalFile(diffCopyPath);
    assert.match(copiedDiff, new RegExp(escapeRegex(OVERSIZE_MARKER)));
    assert.ok(copiedDiff.length > MINIMUM_FULL_PAYLOAD, 'the temp file must be the full untruncated payload');
    assert.throws(() => lstatSync(diffPath), { code: MISSING_FILE }, 'the hinted diff is removed after the review exits');
    assert.deepEqual(readdirSync(gitDirectory).filter((name) => name.startsWith(PRECOMPUTED_DIFF_PREFIX)), [], 'no precomputed diff remains after the review exits');
  });
});

describe('codex-review.sh — optional structured findings (2.2)', () => {
  it('CODEX_REVIEW_SCHEMA=1 passes --output-schema to codex', () => {
    const execution = runReview(makeReviewSandbox(), { environment: { ...REVIEW_SCHEMA_ENV, [FAKE_FINAL_MESSAGE_ENV]: shipSchema } });
    assertSuccess(execution);
    assert.match(execution.capturedArgumentText, schemaFlagPattern);
    assert.match(execution.capturedInput, STRUCTURED_FINDINGS_FORMAT);
    assert.doesNotMatch(execution.capturedInput, PLAIN_FINDINGS_FORMAT);
  });
  it('falls back to a raw-text run when the schema run fails (loud; exit 0) — and parses the TEXT verdict', () => {
    const execution = runReview(makeReviewSandbox(), { environment: { ...REVIEW_SCHEMA_ENV, [FAKE_SCHEMA_FAILURE_ENV]: FLAG_ENABLED } });
    assertSuccess(execution);
    assert.match(execution.stderr, SCHEMA_FALLBACK_WARNING);
    assert.doesNotMatch(execution.capturedArgumentText, schemaFlagPattern);
    assert.match(execution.stdout, finalMessagePattern);
  });
  it('schema OFF (default) asks for one-finding-per-line text', () => {
    const execution = runReview(makeReviewSandbox());
    assertSuccess(execution);
    assert.match(execution.capturedInput, PLAIN_FINDINGS_FORMAT);
    assert.doesNotMatch(execution.capturedArgumentText, schemaFlagPattern);
  });
});

describe('codex-review.sh — assemble & output edge cases', () => {
  it('skips a non-regular untracked path (an embedded git repo dir) without reading it', () => {
    const fixture = makeReviewSandbox();
    const nestedRepository = join(fixture.repository, NESTED_REPOSITORY);
    mkdirSync(nestedRepository);
    const nestedFixture = { ...fixture, repository: nestedRepository };
    makeFixtureRepo((argumentsList) => runFixtureGit(nestedFixture, argumentsList), nestedRepository);
    writeFileSync(join(nestedRepository, NESTED_REPOSITORY_FILE), NESTED_MARKER + NEWLINE);
    const execution = runReview(fixture);
    assertSuccess(execution);
    assert.match(execution.capturedInput, skippedNestedRepositoryPattern);
    assert.doesNotMatch(execution.capturedInput, new RegExp(escapeRegex(NESTED_MARKER)));
  });
  it('appends extra focus on the oversized (temp-file) path too', () => {
    const execution = runReviewWithLargePayload(makeReviewSandbox(), { argumentsList: [...REVIEW_DEFAULT_ARGUMENTS, FOCUS] });
    assertSuccess(execution);
    assert.match(execution.capturedInput, FILE_FENCE);
    assert.match(execution.capturedInput, focusPattern);
  });
});

const MAP_INDEX_WIDTH = 3;
const MAP_INDEX_PADDING = '0';
const formatMapFile = (prefix, index) => `${MAP_DIRECTORY}/${prefix}-file-${String(index).padStart(MAP_INDEX_WIDTH, MAP_INDEX_PADDING)}.txt`;
const writeMapFixtures = (fixture) => {
  mkdirSync(join(fixture.repository, MAP_DIRECTORY), RECURSIVE);
  const indices = [...Array(MAP_FILE_COUNT).keys()];
  const [untouched, modified] = MAP_COLUMNS;
  for (const index of indices) {
    writeFileSync(join(fixture.repository, formatMapFile(untouched, index)), `untouched ${index}\n`);
    writeFileSync(join(fixture.repository, formatMapFile(modified, index)), `body ${index} v1\n`);
  }
  runFixtureGit(fixture, ['add', '-A']);
  runFixtureGit(fixture, ['commit', '-qm', 'map fixture']);
  for (const index of indices) writeFileSync(join(fixture.repository, formatMapFile(modified, index)), `body ${index} v2 — changed\n`);
};

describe('codex-review.sh — repo file map budget (Phase 2)', () => {
  it("codex-review's assembled payload is byte-unchanged by the map budget", () => {
    const fixture = makeReviewSandbox();
    writeMapFixtures(fixture);
    const execution = runReview(fixture);
    assertSuccess(execution);
    assert.doesNotMatch(execution.capturedInput, TRUNCATED_MAP);
    for (const index of [0, MAP_FILE_COUNT - 1]) assert.ok(execution.capturedInput.includes(formatMapFile(MAP_COLUMNS[0], index)));
  });

  it('the wrapper pins a map budget no smaller than its default inline-payload cap', () => {
    const source = readFileSync(reviewWrapperPath, ENCODING);
    const pinnedMapBudget = source.match(REPOSITORY_MAP_BUDGET);
    const inlinePayloadBudget = source.match(inlinePayloadBudgetPattern);
    assert.ok(pinnedMapBudget, `${REVIEW_NAME}${SHELL_EXTENSION} must pin AW_REVIEW_MAP_BUDGET_BYTES`);
    assert.ok(inlinePayloadBudget, 'the default inline payload cap must be readable');
    assert.ok(Number(pinnedMapBudget[1]) >= Number(inlinePayloadBudget[1]));
  });
});
