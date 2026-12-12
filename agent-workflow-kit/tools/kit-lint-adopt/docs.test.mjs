import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GATES_MODE, RECOMMENDATIONS_MODE, assertCapabilityMarker, findCandidateParagraph, readModeDocument, requirePatterns, findApplyLane, findNamingExceptionRereading, REREADING_PATTERNS, LINE_SEPARATOR, GATE_MATRIX_PATTERN } from '../../test/mode-doc-harness.test.mjs';
import { escapeRegExp } from '../repo-lex.mjs';

import { PRUNE_FLAG, MIGRATE_FLAG, WORKING_DIRECTORY_FLAG, VARIANTS,
  COMMIT_GUARD_PATTERN, DIFF_REVIEW_PATTERN, HIDDEN_DEPLOYMENT_PATTERN, LOCKFILE_PATTERN,
  OWN_LINT_PATTERN, TESTS_PATTERN, TYPE_CHECK_PATTERN, UNDEPLOYED_HOST_PATTERN, REGEXP_IGNORE_CASE, manifestNamePattern
} from './project-harness.test.mjs';

const kitLintItem = VARIANTS.offer;
const LINT_ENTRY = 'kit-lint-adopt/cli.mjs';

const RISK_NOTE_REQUIRED = 'kit-lint risk note';
const riskNotePrefix = `- \`${kitLintItem}\` — `;
const armedGuaranteePattern = new RegExp(String.raw`where the kit's ${COMMIT_GUARD_PATTERN.source} is armed(?: \([^)]*\))?[:,] no commit raises a file's count of violations of one check, only a suppress step, whose change the ${DIFF_REVIEW_PATTERN.source} reads\b`, REGEXP_IGNORE_CASE);
const unarmedBehaviourPattern = new RegExp(`where the guard is not armed, the gate runs whenever the ${GATE_MATRIX_PATTERN.source} runs and refuses no commit`, REGEXP_IGNORE_CASE);
const hiddenLimitPattern = new RegExp(`${HIDDEN_DEPLOYMENT_PATTERN.source}(?: excludes the suppressions file, so no review sees a grown count|, where no review sees the excluded suppressions file)`, REGEXP_IGNORE_CASE);
const hostLimitPattern = new RegExp(`(?:a commit from a ${UNDEPLOYED_HOST_PATTERN.source} can raise a count|a ${UNDEPLOYED_HOST_PATTERN.source}, whose commit can raise a count)`, REGEXP_IGNORE_CASE);
const guaranteePatterns = Object.freeze([
  armedGuaranteePattern, hiddenLimitPattern, hostLimitPattern,
  /a fix can offset a new violation of the same check in the same file/i,
]);
const pruneLinePattern = new RegExp(`where the gate is declared, the agent runs \`node [^\`]*${escapeRegExp(LINT_ENTRY)} ${PRUNE_FLAG} ${WORKING_DIRECTORY_FLAG} <project>\` in the same change as a fix of old code, never in a visible deployment's linked work tree \\(the main work tree prunes at landing\\)`, REGEXP_IGNORE_CASE);
const previewLinePattern = new RegExp(`the advisor's \`${kitLintItem}\` item offers it on one yes over the preview of \`node [^\`]*${escapeRegExp(LINT_ENTRY)} ${WORKING_DIRECTORY_FLAG} <project>\`:`, REGEXP_IGNORE_CASE);
const gatesPatterns = Object.freeze([
  ...guaranteePatterns, unarmedBehaviourPattern, pruneLinePattern,
  /runs the kit's lint config over every JS and TS rule a linter can check, through the package manager's hook-free exec form; it never loads the project's own lint config/i,
  previewLinePattern,
  /a file of old code moved to a new path is fixed in the move or listed in the settings' ignores/i,
  /an upgrade records old violations only for the checks the kit added or changed/i,
  /a visible deployment may run the gate's command as an optional CI step where the pinned packages are installed/i,
]);
const chatPreviewPattern = new RegExp(`the offer, \`${escapeRegExp(VARIANTS.stale)}\` and \`${escapeRegExp(VARIANTS.versions)}\` \\(the \`${MIGRATE_FLAG}\` preview\\) are chat previews that write nothing`, REGEXP_IGNORE_CASE);
const installRiskPattern = new RegExp(`the install line adds each missing pinned package, or moves one installed outside its range, as a development dependency through the package registry, changing \`${manifestNamePattern.source}\` and the ${LOCKFILE_PATTERN.source} for good`, REGEXP_IGNORE_CASE);
const migrationRiskPattern = new RegExp(`a move changes the project's own linter and TypeScript versions, so its ${OWN_LINT_PATTERN.source}, ${TYPE_CHECK_PATTERN.source} and ${TESTS_PATTERN.source} may go red`, REGEXP_IGNORE_CASE);
const notePatterns = Object.freeze([
  ...guaranteePatterns, chatPreviewPattern, installRiskPattern, migrationRiskPattern,
  /inline disables do not hold and become counts; the gate runs only where the kit is\./i,
]);
const installLanePattern = new RegExp(`the ${kitLintItem} items and \`script-gate\`, whose printed lines run on the user's yes over the relayed preview: an install line the preview prints before its apply line, or alone in the migration's preview, runs once, outside the sandbox at once, so the harness asks showing the packages it adds or moves, then the apply line in the sandbox, or after the migration's install the \`${MIGRATE_FLAG}\` preview once more`, REGEXP_IGNORE_CASE);
const lanePatterns = Object.freeze([
  installLanePattern,
  /only an install that exited 0 moves the item on, a refusal or any other outcome leaving that line as the user's own step, never retried or reworded/i,
]);

describe('spec:kit-lint-adopt/S19 shipped mode documentation', () => {
  it('the gates doc declares the capability and describes the candidate, guarantee and limits', () => {
    const text = readModeDocument(GATES_MODE);
    assertCapabilityMarker(text, kitLintItem);
    const clause = findCandidateParagraph(text, { entry: LINT_ENTRY, flag: PRUNE_FLAG });
    requirePatterns(clause, gatesPatterns);
  });

  it('the Recommendations note and lane state the install risk and one-yes route', () => {
    const text = readModeDocument(RECOMMENDATIONS_MODE);
    const note = text.split(LINE_SEPARATOR).find((line) => line.startsWith(riskNotePrefix));
    assert.ok(note, RISK_NOTE_REQUIRED);
    requirePatterns(note, notePatterns);
    requirePatterns(findNamingExceptionRereading(note), REREADING_PATTERNS);
    requirePatterns(findApplyLane(text), lanePatterns);
  });
});
