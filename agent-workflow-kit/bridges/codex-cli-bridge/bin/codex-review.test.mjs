import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NEWLINE } from './codex-fixtures-harness.test.mjs';
import {
  CODE_MODE, NONCE_OPTION, PLAN_FILE, PLAN_MODE, PROBE_ENVIRONMENT, WAITING_CHANGE_FILE, PROBE_NONCE,
  EFFORT_SETTING, FOCUS_PREFIX, MODEL_SETTING,
  SHIP_VERDICT, MEDIUM_EFFORT, HOST_PROFILE_MODEL, FAKE_FINAL_MESSAGE_ENV,
  BACKEND_KEY, FINGERPRINT_KEY, NONCE_KEY, SCHEMA_KEY, FINDINGS_KEY, UTF8_LOCALE, REVISE_VERDICT_VALUE, LOCALE_OVERRIDE_ENV, NODE_OPTIONS_ENV,
  NODE_REQUIRE_FLAG,
  SAFE_NONCE_GRAMMAR_TEXT, missingNonceValueDiagnostic, formatDuplicateNoncePattern, formatDisagreeingNoncePattern, JSON_EXTENSION, DURATION_KEY, BLOCKING_KEY, escapeRegex,
} from './codex-wrapper-vocabulary.test.mjs';
import {
  EMPTY, ENCODING, REVIEW_PLAN_ARGUMENTS, SUCCESS,
  assertReviewReceiptKeys, codexManifest, createWrapperSuite, hashBytes, readOptionalFile, readReviewReceipts, runReview,
  assertPreSpendRefusal, assertSuccess, formatFilesystemPreload, formatHookError, writeExecutable, writeFifo, BACKEND, SHELL_HEAD, GIT_DIRECTORY, sha256HexPattern, ARTIFACT_PATH_KEY,
  TRANSFER_PARAMETER_LIST,
} from './codex-wrapper-harness.test.mjs';

const { makeReviewSandbox } = createWrapperSuite();
const REVIEW_NONCE_ENV = 'AW_REVIEW_NONCE';
const REVIEW_RECEIPTS_ENV = 'AW_REVIEW_RECEIPTS';
const REVIEW_FAKE_DATE_STATE_ENV = 'REVIEW_FAKE_DATE_STATE';
const LANGUAGE_ENV = 'LANG';
const FINDING_MANIFEST_PREFIX = 'agent-workflow-finding-manifest-';
const MANIFEST_PREFIX = FINDING_MANIFEST_PREFIX + BACKEND + '-';
const DURATION_START = 500;
const REVIEW_DURATION = 7;
const FINGERPRINT_RECEIPT_COUNT = 3;
const IDEMPOTENT_REVIEW_RECEIPT_COUNT = 2;
const REVIEW_DURATION_PREFIX = 'review duration:';
const reviewDurationPattern = new RegExp(`^${REVIEW_DURATION_PREFIX} ${REVIEW_DURATION}s$`, 'm');
const DURATION_END = DURATION_START + REVIEW_DURATION;
const REVIEW_TIMESTAMP = '2026-07-03T12:00:00Z';
const blockingReview = ['[major] — a.txt:1 — x — y', `Verdict: ${REVISE_VERDICT_VALUE}`].join(NEWLINE);
const SHIP_REVIEW = { [FAKE_FINAL_MESSAGE_ENV]: SHIP_VERDICT };
const dateScript = [
  SHELL_HEAD,
  'set -eu',
  'case "$*" in',
  '  "+%s")',
  `    if [[ -e "$${REVIEW_FAKE_DATE_STATE_ENV}" ]]; then printf "%s\\n" "${DURATION_END}"; else`,
  `      : >"$${REVIEW_FAKE_DATE_STATE_ENV}"; printf "%s\\n" "${DURATION_START}"; fi ;;`,
  `  "-u +%Y-%m-%dT%H:%M:%SZ") printf "%s\\n" "${REVIEW_TIMESTAMP}" ;;`,
  '  *) printf "unexpected date arguments: %s\\n" "$*" >&2; exit 2 ;;',
  'esac',
].join(NEWLINE);
const PERMISSION_ERROR = 'EPERM';
const permissionFailure = formatHookError({ code: PERMISSION_ERROR, diagnostic: PERMISSION_ERROR });
const TEMPORARY_EXTENSION = '.tmp';
const findingsWithByteOrderMark = ['\uFEFFFinding A', SHIP_VERDICT].join(NEWLINE);
const unlinkFailureHook = {
  method: 'unlinkSync', parameters: 'path', predicate: `String(path).includes('${TEMPORARY_EXTENSION}')`,
  replacement: permissionFailure,
};
const linkFailureHook = {
  method: 'linkSync', parameters: TRANSFER_PARAMETER_LIST, predicate: String(true),
  replacement: permissionFailure,
};
const unlinkFailurePreload = formatFilesystemPreload([unlinkFailureHook]);
const unlinkAndLinkFailurePreload = formatFilesystemPreload([unlinkFailureHook, linkFailureHook]);
const reviewContract = codexManifest.roles.review.contract;
const formatManifestPath = ({ repository }, nonce) => join(repository, GIT_DIRECTORY, `${MANIFEST_PREFIX}${nonce}${JSON_EXTENSION}`);
const DATE_COMMAND = 'date';
const DATE_CAPTURE_FILE = 'date-called';
const OVERRIDE_RECEIPTS_FILE = 'my-receipts.jsonl';
const UNLINK_FAILURE_PRELOAD_FILE = 'unlink-fail-preload.cjs';
const ORPHAN_FAILURE_PRELOAD_FILE = 'orphan-fail-preload.cjs';
const MANIFEST_TARGET_FILE = 'manifest-target-copy.json';
const MISSING_RECEIPT_DIRECTORY = 'no-such-dir';
const RECEIPT_FAILURE_FILE = 'execution.jsonl';
const NONCED_FOCUS_ARGUMENTS = ['look', 'harder'];
const noncedFocusPattern = new RegExp(FOCUS_PREFIX + NONCED_FOCUS_ARGUMENTS.join(' '));
const backendReceiptPattern = new RegExp(`"${BACKEND_KEY}":"${BACKEND}"`);
const PRE_EXISTING_FINDINGS_TEXT = 'other bytes';
const formatPreExistingManifest = (nonce) => JSON.stringify({
  [SCHEMA_KEY]: 1, [BACKEND_KEY]: BACKEND, [NONCE_KEY]: nonce, [FINGERPRINT_KEY]: null, [FINDINGS_KEY]: PRE_EXISTING_FINDINGS_TEXT,
}) + NEWLINE;

const installDate = (fixture) => {
  writeExecutable(join(fixture.binaryDirectory, DATE_COMMAND), dateScript);
  return { [REVIEW_FAKE_DATE_STATE_ENV]: join(fixture.root, DATE_CAPTURE_FILE) };
};

const REVIEW_NONCES = {
  findingManifest: 'r1-d1',
  alternate: 'n2',
  unsafeEnvironment: '../escape',
  nonAscii: 'r\u00e91',
  unsafeFlag: 'a/b',
  unlinkFailure: 'orph1',
  failedMint: 'orphf1',
  removableTemporaryFile: 'orphf2',
  symlink: 'sym1',
  fifo: 'fifo1',
  byteOrderMark: 'b1',
  planEnvironment: 'p1',
  failedReview: 'r9',
  codeFlag: 'f1-d1',
  planFlag: 'p2',
  agreed: 'n3',
  leadingDash: '--n1',
};
const DOUBLE_QUOTE_PATH_REFUSAL = /double quote/;
const BACKSLASH_PATH_REFUSAL = /backslash/;
const CONTROL_BYTE_PATH_REFUSAL = /control byte/;
const REVIEW_RECEIPT_APPEND_FAILURE = /could not append the review receipt/;
const REVIEW_SUCCEEDED = 'the review itself still succeeds (the artifact lane failed loudly)';
const NO_CLOBBER_DIAGNOSTIC = /DIFFERENT bytes or is not a regular file/;
const RECEIPT_EXCLUDED_DIAGNOSTIC = /receipt append is EXCLUDED/;
const PLANTED_MANIFEST_TEXT = 'planted different bytes\n';
const ORPHAN_TEXT = 'orphan left at:';
const orphanDiagnostic = new RegExp(ORPHAN_TEXT);
const orphanPathDiagnostic = new RegExp(String.raw`${ORPHAN_TEXT} \S*${escapeRegex(TEMPORARY_EXTENSION)}`);
const safeNonceGrammar = new RegExp(SAFE_NONCE_GRAMMAR_TEXT);
const duplicateNonce = formatDuplicateNoncePattern();
const nonceRefusals = [
  {
    title: 'an unsafe nonce refuses PRE-SPEND (exit 2, codex never runs) — a non-ASCII letter refuses under a UTF-8 locale too',
    attempts: [
      { options: { environment: { [REVIEW_NONCE_ENV]: REVIEW_NONCES.unsafeEnvironment } }, diagnostic: safeNonceGrammar },
      { options: { environment: { [REVIEW_NONCE_ENV]: REVIEW_NONCES.nonAscii, [LOCALE_OVERRIDE_ENV]: UTF8_LOCALE, [LANGUAGE_ENV]: UTF8_LOCALE } }, diagnostic: safeNonceGrammar },
    ],
  },
  {
    title: 'an unsafe --nonce value refuses PRE-SPEND (exit 2, codex never runs) — same grammar as the env screen',
    attempts: [{ options: { argumentsList: [CODE_MODE, NONCE_OPTION, REVIEW_NONCES.unsafeFlag] }, diagnostic: safeNonceGrammar }],
  },
  {
    title: 'a missing value, a duplicate flag, and a disagreeing env+flag pair each refuse pre-spend',
    attempts: [
      { options: { argumentsList: [CODE_MODE, NONCE_OPTION] }, diagnostic: missingNonceValueDiagnostic },
      { options: { argumentsList: [CODE_MODE, NONCE_OPTION, PROBE_NONCE, NONCE_OPTION, REVIEW_NONCES.alternate] }, diagnostic: duplicateNonce },
      { options: { argumentsList: [CODE_MODE, NONCE_OPTION, PROBE_NONCE], environment: { [REVIEW_NONCE_ENV]: REVIEW_NONCES.alternate } }, diagnostic: formatDisagreeingNoncePattern(NONCE_OPTION, REVIEW_NONCE_ENV) },
    ],
  },
  {
    title: 'an EMPTY --nonce value refuses pre-spend under the grammar screen (presence is tracked separately from the value)',
    attempts: [{ options: { argumentsList: [CODE_MODE, NONCE_OPTION, EMPTY] }, diagnostic: safeNonceGrammar }],
  },
  {
    title: 'a duplicate --nonce after an EMPTY first value still refuses as a duplicate — an empty value never erases presence',
    attempts: [{ options: { argumentsList: [CODE_MODE, NONCE_OPTION, EMPTY, NONCE_OPTION, REVIEW_NONCES.alternate] }, diagnostic: duplicateNonce }],
  },
];

describe('codex-review.sh — review receipts (AD-038)', () => {
  it('a successful code review appends ONE fixture-shaped receipt (text-mode verdict parse) — spec:plan-review-loop/S20', () => {
    const fixture = makeReviewSandbox();
    const execution = runReview(fixture, { environment: { ...installDate(fixture), [FAKE_FINAL_MESSAGE_ENV]: blockingReview } });
    const receipts = readReviewReceipts(fixture);
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.equal(receipts.length, 1, 'exactly one receipt line');
    const receipt = receipts[0];
    assert.equal(receipt.schema, 1);
    assert.equal(receipt.artifact, CODE_MODE);
    assert.equal(receipt.fresh, true, 'every codex run is a fresh one-shot');
    assert.match(receipt.fingerprint, sha256HexPattern, 'a real sha256 hex fingerprint');
    assert.equal(receipt.backend, BACKEND);
    assert.equal(receipt.verdict, REVISE_VERDICT_VALUE, 'the mandated literal verdict line is parsed');
    assert.equal(receipt.grounded, true, 'codex is grounded by construction');
    assert.equal(receipt.factsHash, null, 'native grounding — no separate facts payload');
    assert.equal(receipt.wrapperVersion, codexManifest.version, 'receipt version ⟷ capability.json version');
    assert.match(receipt.timestamp, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
    assert.equal(receipt.durationS, REVIEW_DURATION);
    assert.equal(receipt.blocking, 1, 'one [major] line is blocking in the codex vocabulary');
    assert.equal(Object.hasOwn(receipt, ARTIFACT_PATH_KEY), false, 'a code receipt carries no artifact path');
    assert.match(execution.stderr, reviewDurationPattern);
    const declaredFields = [DURATION_KEY, BLOCKING_KEY, ARTIFACT_PATH_KEY];
    for (const field of declaredFields) assert.ok(reviewContract.receipt.includes(`${field} = `), `the manifest receipt contract declares ${field}`);
  });

  const probeReceiptRows = [
    { title: 'CODEX_PROBE=1 stamps probe:true and keeps the probe receipt keys', environment: PROBE_ENVIRONMENT, probe: true },
    { title: 'a normal review self-declares probe:false', environment: {}, probe: false },
    { title: 'a probe one-off still stamps probe:true', environment: { ...PROBE_ENVIRONMENT, [MODEL_SETTING]: HOST_PROFILE_MODEL, [EFFORT_SETTING]: MEDIUM_EFFORT }, probe: true },
  ];
  for (const { title, environment, probe } of probeReceiptRows) {
    it(title, () => {
      const fixture = makeReviewSandbox();
      const execution = runReview(fixture, { environment: { ...environment, ...SHIP_REVIEW } });
      assert.equal(execution.status, SUCCESS, execution.stderr);
      const [receipt] = readReviewReceipts(fixture);
      assert.equal(receipt.probe, probe);
      assertReviewReceiptKeys(receipt);
    });
  }

  it('the code-mode fingerprint tracks the uncommitted state (same tree → same hash; edit → different)', () => {
    const fixture = makeReviewSandbox();

    assertSuccess(runReview(fixture, { environment: SHIP_REVIEW }));
    assertSuccess(runReview(fixture, { environment: SHIP_REVIEW }));
    const changedFileText = 'edited after the first two reviews\n';
    writeFileSync(join(fixture.repository, WAITING_CHANGE_FILE), changedFileText);
    assertSuccess(runReview(fixture, { environment: SHIP_REVIEW }));
    const receipts = readReviewReceipts(fixture);
    assert.equal(receipts.length, FINGERPRINT_RECEIPT_COUNT);
    assert.equal(receipts[0].fingerprint, receipts[1].fingerprint, 'an unchanged tree re-fingerprints identically');
    assert.notEqual(receipts[1].fingerprint, receipts[2].fingerprint, 'an edited tree changes the fingerprint');
  });

  it('plan mode: artifact "plan", fingerprint = the artifact-file sha256 — spec:plan-review-loop/S21', () => {
    const fixture = makeReviewSandbox();
    const planBytes = readFileSync(join(fixture.repository, PLAN_FILE));
    const execution = runReview(fixture, { argumentsList: REVIEW_PLAN_ARGUMENTS, environment: SHIP_REVIEW });
    const receipts = readReviewReceipts(fixture);
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.equal(receipts[0].artifact, PLAN_MODE);
    assert.equal(receipts[0].fingerprint, hashBytes(planBytes), 'plan fingerprint = file sha256');
    assert.equal(receipts[0][ARTIFACT_PATH_KEY], PLAN_FILE, 'realpath inside the work tree normalizes repo-relative');
  });

  it('plan mode refuses an uncarriable artifact-path byte before codex runs', () => {
    for (const [name, diagnostic] of [['bad"name.md', DOUBLE_QUOTE_PATH_REFUSAL], ['bad\\name.md', BACKSLASH_PATH_REFUSAL], ['bad\nname.md', CONTROL_BYTE_PATH_REFUSAL]]) {
      const fixture = makeReviewSandbox();
      const planText = '# plan\n';
      writeFileSync(join(fixture.repository, name), planText);
      const execution = runReview(fixture, { argumentsList: [PLAN_MODE, name] });
      assertPreSpendRefusal(execution, { diagnostic });
    }
  });

  it('AW_REVIEW_RECEIPTS overrides the receipt destination', () => {
    const fixture = makeReviewSandbox();
    const override = join(fixture.root, OVERRIDE_RECEIPTS_FILE);
    const execution = runReview(fixture, { environment: { [REVIEW_RECEIPTS_ENV]: override, ...SHIP_REVIEW } });
    const defaultReceipts = readReviewReceipts(fixture);
    const overrideReceipts = readOptionalFile(override);
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.equal(defaultReceipts.length, 0, 'nothing written to the default path');
    assert.match(overrideReceipts, backendReceiptPattern);
  });

  describe('finding manifest (AW_REVIEW_NONCE)', () => {
    it('a nonce-supplied code dispatch mints the {backend, nonce}-named manifest carrying the captured findings + the receipt fingerprint', () => {
      const fixture = makeReviewSandbox();
      const execution = runReview(fixture, { environment: { ...SHIP_REVIEW, [REVIEW_NONCE_ENV]: REVIEW_NONCES.findingManifest } });
      const receipts = readReviewReceipts(fixture);
      const manifest = JSON.parse(readFileSync(formatManifestPath(fixture, REVIEW_NONCES.findingManifest), ENCODING));
      assert.equal(execution.status, SUCCESS, execution.stderr);
      assert.equal(receipts.length, 1, 'the receipt landed beside the manifest');
      assert.deepEqual(Object.keys(manifest), [SCHEMA_KEY, BACKEND_KEY, NONCE_KEY, FINGERPRINT_KEY, FINDINGS_KEY], 'the closed manifest key set, in order');
      assert.equal(manifest.schema, 1);
      assert.equal(manifest.backend, BACKEND);
      assert.equal(manifest.nonce, REVIEW_NONCES.findingManifest);
      assert.equal(manifest.fingerprint, receipts[0].fingerprint, 'the manifest binds the SAME reviewed-tree fingerprint as the receipt');
      assert.equal(manifest.findings, SHIP_VERDICT + NEWLINE, 'findings = the captured final message VERBATIM');
      assert.equal(receipts[0].nonce, REVIEW_NONCES.findingManifest, 'a nonce-supplied receipt carries the dispatch nonce — the flow round-land matcher requires exact equality (dispatch identity end-to-end)');
    });

    it('a nonce-less invocation mints NO manifest and adds NO nonce field — the receipt field set is unchanged (Decision 2 both branches)', () => {
      const fixture = makeReviewSandbox();
      const execution = runReview(fixture, { environment: SHIP_REVIEW });
      const receipts = readReviewReceipts(fixture);
      const gitEntries = readdirSync(join(fixture.repository, GIT_DIRECTORY)).filter((name) => name.startsWith(FINDING_MANIFEST_PREFIX));
      assert.equal(execution.status, SUCCESS, execution.stderr);
      assert.equal(gitEntries.length, 0, 'no nonce, no manifest');
      assertReviewReceiptKeys(receipts[0]);
    });

    it('a byte-identical re-mint is an idempotent no-op — the second receipt still lands', () => {
      const fixture = makeReviewSandbox();
      assert.equal((runReview(fixture, { environment: { ...SHIP_REVIEW, [REVIEW_NONCE_ENV]: REVIEW_NONCES.findingManifest } })).status, SUCCESS);
      const originalManifest = readFileSync(formatManifestPath(fixture, REVIEW_NONCES.findingManifest), ENCODING);
      const secondExecution = runReview(fixture, { environment: { ...SHIP_REVIEW, [REVIEW_NONCE_ENV]: REVIEW_NONCES.findingManifest } });
      const receipts = readReviewReceipts(fixture);
      const manifestAfterRetry = readFileSync(formatManifestPath(fixture, REVIEW_NONCES.findingManifest), ENCODING);
      assert.equal(secondExecution.status, SUCCESS, secondExecution.stderr);
      assert.equal(receipts.length, IDEMPOTENT_REVIEW_RECEIPT_COUNT, 'both receipts landed — the idempotent manifest no-op never excludes');
      assert.equal(manifestAfterRetry, originalManifest, 'the manifest bytes are untouched');
    });

    it('DIFFERENT bytes at the derived name refuse loudly AND EXCLUDE the receipt append (ordering, behaviorally)', () => {
      const fixture = makeReviewSandbox();
      writeFileSync(formatManifestPath(fixture, REVIEW_NONCES.findingManifest), formatPreExistingManifest(REVIEW_NONCES.findingManifest));
      const execution = runReview(fixture, { environment: { ...SHIP_REVIEW, [REVIEW_NONCE_ENV]: REVIEW_NONCES.findingManifest } });
      const receipts = readReviewReceipts(fixture);
      const manifest = readFileSync(formatManifestPath(fixture, REVIEW_NONCES.findingManifest), ENCODING);
      assert.equal(execution.status, SUCCESS, REVIEW_SUCCEEDED);
      assert.match(execution.stderr, NO_CLOBBER_DIAGNOSTIC);
      assert.match(execution.stderr, RECEIPT_EXCLUDED_DIAGNOSTIC);
      assert.equal(receipts.length, 0, 'a nonce-supplied dispatch never lands a receipt without its manifest');
      assert.ok(manifest.includes(PRE_EXISTING_FINDINGS_TEXT), 'the pre-existing manifest is never clobbered');
    });

    it('a tmp-unlink failure after a successful mint warns with the ORPHAN PATH and still appends the receipt (preload-forced; parity carries the agy twin)', () => {
      const fixture = makeReviewSandbox();
      const preloadFile = join(fixture.root, UNLINK_FAILURE_PRELOAD_FILE);
      writeFileSync(preloadFile, unlinkFailurePreload);
      const execution = runReview(fixture, { environment: { ...SHIP_REVIEW, [REVIEW_NONCE_ENV]: REVIEW_NONCES.unlinkFailure, [NODE_OPTIONS_ENV]: `${NODE_REQUIRE_FLAG} ${preloadFile}` } });
      const receipts = readReviewReceipts(fixture);
      const manifestExists = existsSync(formatManifestPath(fixture, REVIEW_NONCES.unlinkFailure));
      assert.equal(execution.status, SUCCESS, execution.stderr);
      assert.match(execution.stderr, orphanPathDiagnostic, 'the warning names the exact orphan path — never a silent leftover');
      assert.equal(manifestExists, true, 'the manifest itself was published');
      assert.equal(receipts.length, 1, 'the pair guarantee holds — minted + receipted, the orphan stated');
    });
    const manifestFailureRows = [
      { name: 'no-clobber (rc 3)', preload: unlinkFailurePreload, plantedNonces: [REVIEW_NONCES.failedMint], diagnostic: NO_CLOBBER_DIAGNOSTIC },
      { name: 'fs failure (rc 1)', preload: unlinkAndLinkFailurePreload, plantedNonces: [], diagnostic: /could not compose or write the finding manifest/ },
    ];
    for (const manifestFailure of manifestFailureRows) {
      it(`a FAILURE exit (${manifestFailure.name}) whose temp unlink also fails names the ORPHAN PATH in the error`, () => {
        const fixture = makeReviewSandbox();
        for (const nonce of manifestFailure.plantedNonces) writeFileSync(formatManifestPath(fixture, nonce), PLANTED_MANIFEST_TEXT);
        const preloadFile = join(fixture.root, ORPHAN_FAILURE_PRELOAD_FILE);
        writeFileSync(preloadFile, manifestFailure.preload);
        const execution = runReview(fixture, { environment: { ...SHIP_REVIEW, [REVIEW_NONCE_ENV]: REVIEW_NONCES.failedMint, [NODE_OPTIONS_ENV]: `${NODE_REQUIRE_FLAG} ${preloadFile}` } });
        const receipts = readReviewReceipts(fixture);
        assert.equal(execution.status, SUCCESS, REVIEW_SUCCEEDED);
        assert.match(execution.stderr, manifestFailure.diagnostic);
        assert.match(execution.stderr, orphanPathDiagnostic, 'the failure branch names the exact orphan path — never a silent leftover');
        assert.equal(receipts.length, 0, 'a failed mint still EXCLUDES the receipt');
      });
    }

    it('a FAILURE exit whose temp IS removable stays orphan-silent (no leftover, no orphan line)', () => {
      const fixture = makeReviewSandbox();
      writeFileSync(formatManifestPath(fixture, REVIEW_NONCES.removableTemporaryFile), PLANTED_MANIFEST_TEXT);
      const execution = runReview(fixture, { environment: { ...SHIP_REVIEW, [REVIEW_NONCE_ENV]: REVIEW_NONCES.removableTemporaryFile } });
      const remainingTemporaryFiles = readdirSync(join(fixture.repository, GIT_DIRECTORY)).filter((name) => name.endsWith(TEMPORARY_EXTENSION));
      assert.equal(execution.status, SUCCESS, REVIEW_SUCCEEDED);
      assert.match(execution.stderr, NO_CLOBBER_DIAGNOSTIC);
      assert.doesNotMatch(execution.stderr, orphanDiagnostic, 'a removed temp is not an orphan — the line would train readers to ignore it');
      assert.deepEqual(remainingTemporaryFiles, [], 'the temp really was removed');
    });

    it('a SYMLINK at the derived manifest path refuses and EXCLUDES the receipt — even when its target is byte-identical', () => {
      const fixture = makeReviewSandbox();
      assert.equal((runReview(fixture, { environment: { ...SHIP_REVIEW, [REVIEW_NONCE_ENV]: REVIEW_NONCES.symlink } })).status, SUCCESS);
      const manifestFile = formatManifestPath(fixture, REVIEW_NONCES.symlink);
      const target = join(fixture.repository, GIT_DIRECTORY, MANIFEST_TARGET_FILE);
      writeFileSync(target, readFileSync(manifestFile));
      rmSync(manifestFile);
      symlinkSync(target, manifestFile);
      const execution = runReview(fixture, { environment: { ...SHIP_REVIEW, [REVIEW_NONCE_ENV]: REVIEW_NONCES.symlink } });
      const receipts = readReviewReceipts(fixture);
      assert.equal(execution.status, SUCCESS, REVIEW_SUCCEEDED);
      assert.match(execution.stderr, RECEIPT_EXCLUDED_DIAGNOSTIC);
      assert.equal(receipts.length, 1, 'the second receipt is EXCLUDED — a symlinked manifest is never read through as the idempotent no-op');
    });

    it('a FIFO at the derived manifest path refuses fast and EXCLUDES the receipt (O_NONBLOCK — no hang; fix characterization)', () => {
      const fixture = makeReviewSandbox();
      const manifestFile = formatManifestPath(fixture, REVIEW_NONCES.fifo);
      writeFifo(fixture, manifestFile);
      const execution = runReview(fixture, { environment: { ...SHIP_REVIEW, [REVIEW_NONCE_ENV]: REVIEW_NONCES.fifo } });
      const receipts = readReviewReceipts(fixture);
      assert.equal(execution.status, SUCCESS, execution.stderr);
      assert.match(execution.stderr, RECEIPT_EXCLUDED_DIAGNOSTIC);
      assert.equal(receipts.length, 0, 'a FIFO manifest is never read (fstat-first) and the receipt is excluded');
    });

    it('a BOM-prefixed findings payload round-trips VERBATIM into the manifest (U+FEFF preserved)', () => {
      const fixture = makeReviewSandbox();
      const execution = runReview(fixture, { environment: { ...SHIP_REVIEW, [FAKE_FINAL_MESSAGE_ENV]: findingsWithByteOrderMark, [REVIEW_NONCE_ENV]: REVIEW_NONCES.byteOrderMark } });
      const manifest = JSON.parse(readFileSync(formatManifestPath(fixture, REVIEW_NONCES.byteOrderMark), ENCODING));
      assert.equal(execution.status, SUCCESS, execution.stderr);
      assert.equal(manifest.findings, findingsWithByteOrderMark + NEWLINE, 'the captured findings are VERBATIM — a stripped BOM would move the findingDigest');
    });

    it('plan mode with a nonce mints the manifest too (fingerprint = the artifact sha256)', () => {
      const fixture = makeReviewSandbox();
      const planBytes = readFileSync(join(fixture.repository, PLAN_FILE));
      const execution = runReview(fixture, { argumentsList: REVIEW_PLAN_ARGUMENTS, environment: { ...SHIP_REVIEW, [REVIEW_NONCE_ENV]: REVIEW_NONCES.planEnvironment } });
      const manifest = JSON.parse(readFileSync(formatManifestPath(fixture, REVIEW_NONCES.planEnvironment), ENCODING));
      assert.equal(execution.status, SUCCESS, execution.stderr);
      assert.equal(manifest.fingerprint, hashBytes(planBytes));
    });

    it('a FAILED review (no verdict) mints neither receipt nor manifest — the pair rides success only', () => {
      const fixture = makeReviewSandbox();
      const findingsWithoutVerdict = 'no verdict here';
      const execution = runReview(fixture, { environment: { [FAKE_FINAL_MESSAGE_ENV]: findingsWithoutVerdict, [REVIEW_NONCE_ENV]: REVIEW_NONCES.failedReview } });
      const receipts = readReviewReceipts(fixture);
      const manifestExists = existsSync(formatManifestPath(fixture, REVIEW_NONCES.failedReview));
      assert.notEqual(execution.status, SUCCESS);
      assert.equal(receipts.length, 0);
      assert.equal(manifestExists, false, 'no success, no manifest');
    });

    it('--nonce in code mode rides the AW_REVIEW_NONCE seam: manifest minted, receipt nonce-stamped, focus words intact', () => {
      const fixture = makeReviewSandbox();
      const execution = runReview(fixture, { argumentsList: [CODE_MODE, NONCE_OPTION, REVIEW_NONCES.codeFlag, ...NONCED_FOCUS_ARGUMENTS], environment: SHIP_REVIEW });
      const receipts = readReviewReceipts(fixture);
      const manifest = JSON.parse(readFileSync(formatManifestPath(fixture, REVIEW_NONCES.codeFlag), ENCODING));
      const capturedPrompt = execution.capturedInput;
      assert.equal(execution.status, SUCCESS, execution.stderr);
      assert.equal(manifest.nonce, REVIEW_NONCES.codeFlag);
      assert.equal(receipts[0].nonce, REVIEW_NONCES.codeFlag, 'the flag stamps the receipt exactly like the env form');
      assert.match(capturedPrompt, noncedFocusPattern, 'the flag pair is stripped — trailing focus words still ride');
    });

    it('--nonce in plan mode mints the manifest (the consult-dispatch lane) — the flag never trips the no-extra-args refusal', () => {
      const fixture = makeReviewSandbox();
      const execution = runReview(fixture, { argumentsList: [PLAN_MODE, PLAN_FILE, NONCE_OPTION, REVIEW_NONCES.planFlag], environment: SHIP_REVIEW });
      const manifestExists = existsSync(formatManifestPath(fixture, REVIEW_NONCES.planFlag));
      assert.equal(execution.status, SUCCESS, execution.stderr);
      assert.equal(manifestExists, true);
    });

    it('an agreeing env+flag nonce pair proceeds', () => {
      const fixture = makeReviewSandbox();
      const execution = runReview(fixture, { argumentsList: [CODE_MODE, NONCE_OPTION, REVIEW_NONCES.agreed], environment: { ...SHIP_REVIEW, [REVIEW_NONCE_ENV]: REVIEW_NONCES.agreed } });
      const manifestExists = existsSync(formatManifestPath(fixture, REVIEW_NONCES.agreed));
      assert.equal(execution.status, SUCCESS, execution.stderr);
      assert.equal(manifestExists, true, 'an agreeing pair is ONE seam value — the dispatch proceeds');
    });

    it('a grammar-valid leading-dash --nonce value is ACCEPTED — the flag lane spans the whole declared grammar', () => {
      const fixture = makeReviewSandbox();
      const execution = runReview(fixture, { argumentsList: [CODE_MODE, NONCE_OPTION, REVIEW_NONCES.leadingDash], environment: SHIP_REVIEW });
      const receipts = readReviewReceipts(fixture);
      const manifestExists = existsSync(formatManifestPath(fixture, REVIEW_NONCES.leadingDash));
      assert.equal(execution.status, SUCCESS, execution.stderr);
      assert.equal(manifestExists, true, 'the {backend, nonce}-named manifest lands under the leading-dash nonce');
      assert.equal(receipts[0].nonce, REVIEW_NONCES.leadingDash, 'the receipt carries the exact grammar-valid value — flag lane ≡ env lane');
    });

    for (const { title, attempts } of nonceRefusals) {
      it(title, () => {
        for (const { options, diagnostic } of attempts) assertPreSpendRefusal(runReview(makeReviewSandbox(), options), { diagnostic });
      });
    }
  });

  it('a receipt write failure warns loudly but never fails the review (fail-safe direction)', () => {
    const fixture = makeReviewSandbox();
    const execution = runReview(fixture, {
      environment: { [REVIEW_RECEIPTS_ENV]: join(fixture.repository, MISSING_RECEIPT_DIRECTORY, RECEIPT_FAILURE_FILE), ...SHIP_REVIEW },
    });
    assert.equal(execution.status, SUCCESS, 'the review run itself succeeds');
    assert.match(execution.stderr, REVIEW_RECEIPT_APPEND_FAILURE);
    assert.ok(execution.stdout.includes(SHIP_VERDICT), 'the findings still reach stdout');
  });
});
