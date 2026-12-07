import { lstatSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { GIT_MAX_BUFFER } from '../git-env.mjs';
import {
  authoritativeOfKind, resolveTestFile, hashFileBytes, defaultBoundArgv, parseProbeOutput, childTestEnv,
  probeKnobsFromEnv, splitTestId,
} from '../core-evidence.mjs';

export const STORE_FAILED = 'store-failed';
export const CHECKED = 'checked';
export const RESOLVED_FILE = 'resolved';
export const DELETED_FILE = 'deleted';
export const UNREADABLE_FILE = 'unreadable';
export const REFUSED_FILE = 'refused';
export const GREEN_RUN = 'green';
export const RED_RUN = 'red';
export const NO_TEST_RUN = 'no-test';
export const TIMED_OUT_RUN = 'timed-out';
export const SIGNALLED_RUN = 'signalled';
export const NOT_STARTED_RUN = 'not-started';
export const FAILED_RUN = 'failed';
const RED_PROOF_KIND = 'red-proof';
const EQUAL_FINGERPRINT = "the record's pre-fix fingerprint EQUALS the current tree — nothing changed since the observed red (reuse/forgery); re-observe on the pre-fix tree";
const CHANGED_HASH = "the bound test file's content changed since the observed red (hash mismatch) — re-observe red at the new expectations";
const ZERO_MATCH = 'the pattern selects no test (zero-match) — the declared red→green pin is gone';
const DECLARED_RED = 'the declared fix is red';
const UNPROVEN = 'no run was red, so the fix is unproven, not red';
const BOUND_FILE_PREFIX = 'the bound test file ';
const DELETED_PREFIX = 'was deleted — ';
const UNREADABLE_TEXT = 'cannot be read';
const MISSING_PATH_CODES = Object.freeze(['ENOENT', 'ENOTDIR']);
const TIMEOUT_CODE = 'ETIMEDOUT';
const NO_PROCESS_ID = 0;
const FAILED_STATUS = 1;
const PASSED_STATUS = 0;
const EXIT_CAUSE_PREFIX = 'exit ';
const TEXT_ENCODING = 'utf8';
const MILLISECONDS_PER_SECOND = 1000;
const EMPTY_TEXT = '';
const EMPTY_COUNT = 0;
const DETAIL_SEPARATOR = ', ';
const CAUSE_SEPARATOR = ', ';
// The runs that are neither green nor red, in the order their counts print.
const UNFINISHED_RUN_TEXTS = Object.freeze([
  [NO_TEST_RUN, 'selected no test'],
  [TIMED_OUT_RUN, 'timed out'],
  [SIGNALLED_RUN, 'ended by a signal'],
  [NOT_STARTED_RUN, 'not started'],
  [FAILED_RUN, 'ended with an error'],
]);

const describeFailure = (error) => error.code ?? error.message;

// One spawn outcome as one run kind; an error never reads as test output.
export const classifyProbeRun = ({ outcome, testFile }) => {
  if (outcome.error?.code === TIMEOUT_CODE) return { kind: TIMED_OUT_RUN };
  if (outcome.error && outcome.pid === NO_PROCESS_ID) return { kind: NOT_STARTED_RUN, cause: describeFailure(outcome.error) };
  if (outcome.error) return { kind: FAILED_RUN, cause: describeFailure(outcome.error) };
  if (outcome.signal) return { kind: SIGNALLED_RUN, cause: outcome.signal };
  const status = outcome.status ?? FAILED_STATUS;
  const parsed = parseProbeOutput({ stdout: outcome.stdout ?? EMPTY_TEXT, code: status, fileArg: testFile });
  // A file that fails before any test selects none too, but its exit says the run failed, not that the pin is gone.
  if (!parsed.resolvable && status !== PASSED_STATUS) return { kind: FAILED_RUN, cause: `${EXIT_CAUSE_PREFIX}${status}` };
  if (!parsed.resolvable) return { kind: NO_TEST_RUN };
  return { kind: parsed.baselineGreen ? GREEN_RUN : RED_RUN };
};

const countRuns = (runs, kind) => runs.filter((run) => run.kind === kind).length;

const composeRunDetail = (runs, [kind, text]) => {
  const matchingRuns = runs.filter((run) => run.kind === kind);
  if (matchingRuns.length === EMPTY_COUNT) return [];
  const causes = [...new Set(matchingRuns.map((run) => run.cause).filter(Boolean))];
  const causeText = causes.length > EMPTY_COUNT ? ` (${causes.join(CAUSE_SEPARATOR)})` : EMPTY_TEXT;
  return [`${matchingRuns.length} ${text}${causeText}`];
};

export const judgeProbeRuns = (runs) => {
  const greenCount = countRuns(runs, GREEN_RUN);
  if (greenCount === runs.length) return undefined;
  if (countRuns(runs, NO_TEST_RUN) === runs.length) return ZERO_MATCH;
  const redCount = countRuns(runs, RED_RUN);
  const redDetail = redCount > EMPTY_COUNT ? [`${redCount} red`] : [];
  const details = [...redDetail, ...UNFINISHED_RUN_TEXTS.flatMap((entry) => composeRunDetail(runs, entry))];
  const total = runs.length;
  return `not green ${total}/${total} at the final run (${greenCount}/${total} green, ${details.join(DETAIL_SEPARATOR)}) — ${redCount > EMPTY_COUNT ? DECLARED_RED : UNPROVEN}`;
};

export const composeCustodyReason = ({ currentHash, fileHash }) => {
  if (currentHash === null) return BOUND_FILE_PREFIX + UNREADABLE_TEXT;
  if (currentHash !== fileHash) return CHANGED_HASH;
  return undefined;
};

// The resolver reads every lstat failure as a missing file, so its own lstat seam keeps the code.
export const resolveBoundFile = ({ root, file }, lstat = lstatSync) => {
  const failures = [];
  const recordFailure = (path) => {
    try {
      return lstat(path);
    } catch (error) {
      failures.push(error);
      throw error;
    }
  };
  const resolved = resolveTestFile(root, file, { lstat: recordFailure });
  if (resolved.ok) return { kind: RESOLVED_FILE, absolutePath: resolved.abs };
  const [failure] = failures;
  if (failure === undefined) return { kind: REFUSED_FILE, reason: resolved.reason };
  if (MISSING_PATH_CODES.includes(failure.code)) return { kind: DELETED_FILE, reason: resolved.reason };
  return { kind: UNREADABLE_FILE, cause: describeFailure(failure) };
};

export const composeResolveReason = (resolution) => {
  switch (resolution.kind) {
    case DELETED_FILE: return BOUND_FILE_PREFIX + DELETED_PREFIX + resolution.reason;
    case UNREADABLE_FILE: return `${BOUND_FILE_PREFIX}${UNREADABLE_TEXT} (${resolution.cause})`;
    case REFUSED_FILE: return BOUND_FILE_PREFIX + resolution.reason;
    default: throw new Error(`no bound-file reason for the resolution kind ${JSON.stringify(resolution.kind)}`);
  }
};

// A copy of probeBound's loop (core-evidence-red-proof.mjs), which the facade does not export: debt row
// PROBE-LOOP-HAS-TWO-COPIES.
const runBoundProbes = ({ absolutePath, pattern, root, environment, rerunCount, timeoutSeconds, testFile }) =>
  Array.from({ length: rerunCount }, () => {
    const [command, ...commandArguments] = defaultBoundArgv(absolutePath, pattern);
    const outcome = spawnSync(command, commandArguments, {
      cwd: root, env: childTestEnv(environment), encoding: TEXT_ENCODING, maxBuffer: GIT_MAX_BUFFER, timeout: timeoutSeconds * MILLISECONDS_PER_SECOND,
    });
    return classifyProbeRun({ outcome, testFile });
  });

const verifyRecord = (record, { root, fingerprint, environment, rerunCount, timeoutSeconds }) => {
  if (record.fingerprint === fingerprint) return EQUAL_FINGERPRINT;
  const resolution = resolveBoundFile({ root, file: record.file });
  if (resolution.kind !== RESOLVED_FILE) return composeResolveReason(resolution);
  const custodyReason = composeCustodyReason({ currentHash: hashFileBytes(resolution.absolutePath), fileHash: record.fileHash });
  if (custodyReason) return custodyReason;
  const { pattern } = splitTestId(record.testId);
  return judgeProbeRuns(runBoundProbes({
    absolutePath: resolution.absolutePath, pattern, root, environment, rerunCount, timeoutSeconds, testFile: record.file,
  }));
};

export const verifyRedProofs = ({ root, environment, evidence, storePath, identity }) => {
  if (evidence.malformed > EMPTY_COUNT || evidence.readError) {
    const readFailure = evidence.readError ? `, read error: ${evidence.readError}` : EMPTY_TEXT;
    return { kind: STORE_FAILED, storeFailure: `evidence store unavailable (${evidence.malformed} malformed line(s)${readFailure}) — the red-proof obligations are unknown (fail closed); inspect ${storePath}` };
  }
  const boundRecords = authoritativeOfKind(evidence.records, RED_PROOF_KIND).filter((record) => record.base === identity.base);
  const { reruns: rerunCount, timeoutS: timeoutSeconds } = probeKnobsFromEnv(environment);
  const failures = boundRecords.flatMap((record) => {
    const reason = verifyRecord(record, { root, fingerprint: identity.fingerprint, environment, rerunCount, timeoutSeconds });
    return reason ? [{ file: record.file, testId: record.testId, reason }] : [];
  });
  return { kind: CHECKED, failures, verifiedCount: boundRecords.length };
};
