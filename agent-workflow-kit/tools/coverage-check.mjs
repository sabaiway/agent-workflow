#!/usr/bin/env node
import { resolve } from 'node:path';
import { resolveGitLocation } from './git-env.mjs';
import { isDirectRun } from './direct-run.mjs';
import { resolveDeclaredListPath, readDeclaredList, judgeDeclaredList, declaredPassLine } from './coverage-declared/index.mjs';
import { composeUsageRefusal } from '../references/scripts/shared/index.mjs';
import { runCheckerTail } from './checker-block/index.mjs';
import { computeTreeFingerprint, resolveBase, resolveEvidencePath, readEvidence } from './core-evidence.mjs';
import {
  CHECKER_NAME, composeCoverageBlock, composeWithheldLine, isRed, composeHelp, composeUsage,
  buildDeclaredFindings, buildLcovFindings, buildUncoveredFindings, buildRedProofFindings,
  buildEvidenceFindings, buildAttestationFindings, checkCoverage, verifyRedProofs,
  ATTESTATION_VARIABLES, ATTESTING, REFUSED, removeAttestationVariables, judgeAttestation, NO_BYTES_NO_VERDICT,
  FINDINGS_ABOVE, FINDINGS_BELOW, composeNoContextReason,
  CHECKED, STORE_FAILED, LCOV_UNUSABLE, WORK_TREE, NOT_A_REPOSITORY, composeGitLocationError,
} from './coverage-check/index.mjs';

const SUCCESS_EXIT_CODE = 0;
const USAGE_EXIT_CODE = 2;
const ERROR_EXIT_CODE = 1;
const NOT_FOUND = -1;
const LINE_FEED = '\n';
const EMPTY_TEXT = '';
const LINE_PREFIX = `${CHECKER_NAME}: `;
const ERROR_REMEDY = 'fix the cause the stack below names, then re-run';
const OUTSIDE_REPOSITORY = `${LINE_PREFIX}not a git work tree — nothing to check`;
const NONE_TOKEN = 'none';
const YES_TOKEN = 'yes';
const NO_TOKEN = 'no';
const HELP_ARGUMENTS = ['--help', '-h'];
const WORKING_DIRECTORY_ARGUMENT = '--cwd';
const CHECK_ARGUMENT = '--check';
const MISSING_WORKING_DIRECTORY = '--cwd needs a directory';
const WORKING_DIRECTORY_ARGUMENT_COUNT = 2;
const CHECK_ARGUMENT_COUNT = 1;
const VALUE_OFFSET = 1;
const FIRST_INDEX = 0;
const ARGUMENT_OFFSET = 2;
const EMPTY_COUNT = 0;
const NO_EVIDENCE = Object.freeze({ records: [], malformed: EMPTY_COUNT });

const readIdentity = (workingDirectory) => ({
  fingerprint: computeTreeFingerprint(workingDirectory), base: resolveBase(workingDirectory),
});

const buildFindingClasses = ({ root, coverage, redProof, storePath, attestation }) => [
  buildDeclaredFindings(coverage.declared),
  buildLcovFindings(coverage.kind === LCOV_UNUSABLE ? coverage.lcovFailure : undefined),
  buildUncoveredFindings(coverage.failures),
  buildRedProofFindings(redProof.kind === CHECKED ? redProof.failures : []),
  redProof.kind === STORE_FAILED ? buildEvidenceFindings(resolve(storePath), redProof.storeFailure) : buildEvidenceFindings(storePath, undefined),
  buildAttestationFindings(root, attestation.kind === REFUSED ? attestation.refusal : undefined),
];

const composeVerifiedLines = (redProof) => {
  if (redProof.kind !== CHECKED || redProof.failures.length || !redProof.verifiedCount) return [];
  return [`${LINE_PREFIX}${redProof.verifiedCount} red-proof record(s) verified green N/N with custody intact`];
};

// A red block prints its findings above the after lines, a green run below them.
const composeWithheldLines = ({ attestation, contextValid, attesting, failed }) => {
  if (attestation.kind === REFUSED || attesting) return [];
  if (contextValid) return [composeWithheldLine(NO_BYTES_NO_VERDICT)];
  return [composeWithheldLine(composeNoContextReason(failed ? FINDINGS_ABOVE : FINDINGS_BELOW))];
};

const composeAfterLines = ({ coverage, redProof, attestation, contextValid, attesting, failed }) => [
  `${LINE_PREFIX}lcov-sha256=${coverage.lcovSha256 ?? NONE_TOKEN}`,
  ...coverage.notes.map((note) => LINE_PREFIX + note),
  ...coverage.declared.lines,
  ...composeVerifiedLines(redProof),
  `${LINE_PREFIX}attested=${attesting ? YES_TOKEN : NO_TOKEN}`,
  ...composeWithheldLines({ attestation, contextValid, attesting, failed }),
  ...(attesting && !failed ? [declaredPassLine(coverage.declared.notJudged.length)] : []),
];

const composeCheckOutcome = ({ root, coverage, redProof, storePath, attestationBefore, attestationAfter }) => {
  const attestation = attestationBefore.kind === REFUSED ? attestationBefore : attestationAfter;
  const contextValid = attestation.kind === ATTESTING && attestationBefore.kind === ATTESTING;
  // A verdict requires consumed bytes, irrespective of whether the coverage passed.
  const attesting = contextValid && coverage.lcovSha256 !== null;
  const classes = buildFindingClasses({ root, coverage, redProof, storePath, attestation });
  const failed = isRed(classes);
  const after = composeAfterLines({ coverage, redProof, attestation, contextValid, attesting, failed });
  return {
    code: failed ? ERROR_EXIT_CODE : SUCCESS_EXIT_CODE,
    lines: composeCoverageBlock({ root, classes, after }),
  };
};

export const runCheck = ({ workingDirectory = process.cwd(), environment = {}, spawn } = {}) => {
  const childEnvironment = removeAttestationVariables(environment);
  const location = resolveGitLocation(workingDirectory, { env: childEnvironment, spawn });
  if (location.state === NOT_A_REPOSITORY) return { code: SUCCESS_EXIT_CODE, lines: [OUTSIDE_REPOSITORY] };
  if (location.state !== WORK_TREE) throw composeGitLocationError(location);
  const root = location.top;
  const declaredList = readDeclaredList(resolveDeclaredListPath(root));
  // Check identity on both sides of the arms to detect a tree moved during the check.
  const identityBefore = readIdentity(workingDirectory);
  const storePath = resolveEvidencePath(workingDirectory, environment);
  const evidence = storePath ? readEvidence(storePath) : NO_EVIDENCE;
  const readAttestation = (identity) => judgeAttestation({ environment, records: evidence.records, ...identity, declared: declaredList });
  const attestationBefore = readAttestation(identityBefore);
  const coverage = checkCoverage({
    root, environment,
    judgeDeclared: (changed) => judgeDeclaredList({ top: root, read: declaredList, changed }),
  });
  const redProof = verifyRedProofs({ root, environment: childEnvironment, evidence, storePath, identity: identityBefore });
  const attestationAfter = readAttestation(readIdentity(workingDirectory));
  return composeCheckOutcome({ root, coverage, redProof, storePath, attestationBefore, attestationAfter });
};

const refuseUsage = (failed) => ({
  code: USAGE_EXIT_CODE,
  stdout: composeUsageRefusal({ name: CHECKER_NAME, failed, usage: composeUsage() }).join(LINE_FEED),
  stderr: EMPTY_TEXT,
});

export const runCommandLine = (argumentsList, context = {}) => {
  if (HELP_ARGUMENTS.some((argument) => argumentsList.includes(argument))) {
    return { code: SUCCESS_EXIT_CODE, stdout: composeHelp(), stderr: EMPTY_TEXT };
  }
  const remainingArguments = [...argumentsList];
  const directoryIndex = remainingArguments.indexOf(WORKING_DIRECTORY_ARGUMENT);
  if (directoryIndex !== NOT_FOUND && remainingArguments[directoryIndex + VALUE_OFFSET] === undefined) return refuseUsage(MISSING_WORKING_DIRECTORY);
  const workingDirectory = directoryIndex === NOT_FOUND ? context.workingDirectory : remainingArguments.splice(directoryIndex, WORKING_DIRECTORY_ARGUMENT_COUNT)[VALUE_OFFSET];
  const checkIndex = remainingArguments.indexOf(CHECK_ARGUMENT);
  if (checkIndex !== NOT_FOUND) remainingArguments.splice(checkIndex, CHECK_ARGUMENT_COUNT);
  if (remainingArguments.length) return refuseUsage(`unknown argument: ${JSON.stringify(remainingArguments[FIRST_INDEX])}`);
  const { code, lines } = runCheck({ workingDirectory, environment: context.environment, spawn: context.spawn });
  return { code, stdout: lines.join(LINE_FEED), stderr: EMPTY_TEXT };
};

if (isDirectRun(import.meta.url)) {
  // Consume the attestation context before children can inherit a live capability.
  const environment = { ...process.env };
  for (const name of ATTESTATION_VARIABLES) delete process.env[name];
  runCheckerTail({ name: CHECKER_NAME, exitCode: ERROR_EXIT_CODE, remedy: ERROR_REMEDY },
    () => runCommandLine(process.argv.slice(ARGUMENT_OFFSET), { environment }), process);
}
