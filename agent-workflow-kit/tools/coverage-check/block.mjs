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
    composeVerdict: () => 'the declared list is unusable',
    remedy: `fix what each finding above names in ${COVERAGE_DECLARED_REL}, then re-run`,
  },
  {
    composeVerdict: () => 'the lcov file is unusable',
    remedy: 'let the declared unit-tests gate write the lcov file as a regular file this run can read, then re-run',
  },
  {
    composeVerdict: (count) => `${count} changed Node line(s) or file(s) uncovered`,
    remedy: `delete a line no input reaches; assert any other by a case made in the order the code rules' Tests section sets, a new branch's test failing before the branch exists and existing behaviour pinned as a characterization; a case that only executes the line is no remedy; a changed file nothing ran: reach it by its suite or, where nothing runs it at its repository path, name it in ${COVERAGE_DECLARED_REL}; reach a fail-closed refusal branch by an injected failure whose case asserts the refusal`,
  },
  {
    composeVerdict: (count) => `${count} red-proof obligation(s) unmet`,
    remedy: 're-observe each red proof above on its pre-fix tree, or restore its bound test until it runs green N/N',
  },
  {
    composeVerdict: () => 'the evidence store is unusable',
    remedy: 'repair or move aside the evidence store above, then re-run',
  },
  {
    composeVerdict: () => 'the attestation context was refused',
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

const buildOptionalFindings = (path, text) => text ? [{ path, text }] : [];

export const buildEvidenceFindings = buildOptionalFindings;

export const buildAttestationFindings = buildOptionalFindings;

const hasFindings = (findings) => findings.length > EMPTY_COUNT;

export const isRed = (classes) => classes.some(hasFindings);

export const composeCoverageBlock = ({ root, classes, after }) => {
  if (!isRed(classes)) return after;
  const metClasses = classes.map((findings, index) => ({ findings, ...classTexts[index] }))
    .filter(({ findings }) => hasFindings(findings));
  return composeCheckerBlock({
    name: CHECKER_NAME,
    root,
    failed: metClasses.map(({ findings, composeVerdict }) => composeVerdict(findings.length)).join(CLASS_SEPARATOR),
    findings: metClasses.flatMap(({ findings }) => findings),
    remedies: metClasses.map(({ remedy }) => remedy),
    after,
  });
};
