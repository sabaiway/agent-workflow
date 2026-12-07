import { composeCheckerBlock } from '../checker-block/index.mjs';
import { COVERAGE_DECLARED_REL } from '../coverage-declared/index.mjs';

export const CHECKER_NAME = 'coverage-check';
const EMPTY_COUNT = 0;
const CLASS_SEPARATOR = '; ';
const WITHHELD_PREFIX = `${CHECKER_NAME}: NO VERDICT — `;
const NOT_REGULAR_LCOV = 'not a regular file (a symlink/device is never read — fail closed)';
const ABSENT_FROM_COVERAGE = 'absent from coverage — the suite never executed this changed file';
const LINE_NOT_EXECUTED = 'changed line not executed by the suite';
const classTexts = Object.freeze([
  {
    verdict: () => 'the declared list is unusable',
    remedy: `fix what each finding above names in ${COVERAGE_DECLARED_REL}, then re-run`,
  },
  {
    verdict: () => 'the lcov file is unusable',
    remedy: 'let the declared unit-tests gate write the lcov file as a regular file this run can read, then re-run',
  },
  {
    verdict: (count) => `${count} changed Node line(s) or file(s) uncovered`,
    remedy: 'cover each changed line and file above with a test that executes it, then re-run',
  },
  {
    verdict: (count) => `${count} red-proof obligation(s) unmet`,
    remedy: 're-observe each red proof above on its pre-fix tree, or restore its bound test until it runs green N/N',
  },
  {
    verdict: () => 'the evidence store is unusable',
    remedy: 'repair or move aside the evidence store above, then re-run',
  },
  {
    verdict: () => 'the attestation context was refused',
    remedy: 're-run run-gates.mjs --final on a tree no gate changes',
  },
]);

export const composeWithheldLine = (reason) => WITHHELD_PREFIX + reason;

export const buildDeclaredFindings = ({ configFailure, failures }) => configFailure
  ? [{ path: COVERAGE_DECLARED_REL, text: configFailure }] : failures;

const describeLcovFailure = (failure) => failure.error
  ? `status could not be read (${failure.error.code ?? failure.error.message})`
  : NOT_REGULAR_LCOV;

export const buildLcovFindings = (failure) => failure ? [{ path: failure.path, text: describeLcovFailure(failure) }] : [];

export const buildUncoveredFindings = (failures) => failures.map(({ path, line }) => (line === undefined
  ? { path, text: ABSENT_FROM_COVERAGE }
  : { path, line, text: LINE_NOT_EXECUTED }));

export const buildRedProofFindings = (failures) => failures.map(({ file, testId, reason }) => ({
  path: file, text: `${testId}: ${reason}`,
}));

export const buildEvidenceFindings = (path, failure) => failure ? [{ path, text: failure }] : [];

export const buildAttestationFindings = (root, refusal) => refusal ? [{ path: root, text: refusal }] : [];

export const isRed = (classes) => classes.some((findings) => findings.length > EMPTY_COUNT);

export const composeCoverageBlock = ({ root, classes, after }) => {
  if (!isRed(classes)) return after;
  const metClasses = classes.map((findings, index) => ({ findings, ...classTexts[index] }))
    .filter(({ findings }) => findings.length > EMPTY_COUNT);
  return composeCheckerBlock({
    name: CHECKER_NAME,
    root,
    failed: metClasses.map(({ findings, verdict }) => verdict(findings.length)).join(CLASS_SEPARATOR),
    findings: metClasses.flatMap(({ findings }) => findings),
    remedies: metClasses.map(({ remedy }) => remedy),
    after,
  });
};
