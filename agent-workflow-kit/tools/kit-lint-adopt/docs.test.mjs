import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  GATES_MODE, RECOMMENDATIONS_MODE, assertCapabilityMarker, findCandidateParagraph, readModeDocument,
  requirePatterns, findApplyLane, findNamingExceptionRereading, normalizeWhitespace, REREADING_PATTERNS,
  LINE_SEPARATOR, GATE_MATRIX_PATTERN, manifestNamePattern,
} from '../../test/mode-doc-harness.test.mjs';
import { escapeRegExp } from '../repo-lex.mjs';
import { UPGRADE_RUNLIST } from '../upgrade-runlist.mjs';
import {
  PRUNE_FLAG, MIGRATE_FLAG, WORKING_DIRECTORY_FLAG, VARIANTS, COMMIT_GUARD_PATTERN, DIFF_REVIEW_PATTERN,
  HIDDEN_DEPLOYMENT_PATTERN, LOCKFILE_PATTERN, OWN_INSTALL_PATTERN, OWN_LINT_PATTERN, TESTS_PATTERN,
  UNDEPLOYED_HOST_PATTERN, REGEXP_IGNORE_CASE, EMPTY_MATCH_REPLACEMENT,
} from './project-harness.test.mjs';

const kitLintItem = VARIANTS.offer;
const LINT_ENTRY = 'kit-lint-adopt/cli.mjs';
const UPGRADE_MODE = 'upgrade';
const FINAL_PERIOD = /\.$/;
const STOPPED_OUTCOME = '`stopped`';

const RISK_NOTE_REQUIRED = 'kit-lint risk note';
const UPGRADE_ROW_REQUIRED = 'kit-lint upgrade checklist row with its consent clause';
const riskNotePrefix = `- \`${kitLintItem}\` — `;
const upgradeRowPattern = new RegExp(`^\\s*\\d+\\. \`${kitLintItem}\` .*? — consent \\(conditional\\): (.+)$`);
const upgradeRationaleAnchor = `**\`${kitLintItem}\` —`;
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
const clauseText = String.raw`(?:[^.;]|\.(?=\w))*`;
const INSTALL_LINE_PATTERN = /\b(?:install|that) line\b/i;
const PRINTED_CHECK_PATTERN = /\bprinted\b[^.;]*?\bcheck\b|\bcheck\b[^.;]*?\bprinted\b/i;
const APPLY_STEP_PATTERN = /(?<!\bno )\bapply\b/i;
const INSTALL_ORDER = Object.freeze([INSTALL_LINE_PATTERN, PRINTED_CHECK_PATTERN, APPLY_STEP_PATTERN]);
const APPLY_CONDITIONS_PATTERN = /\bonly (?:past|after|if|when)\b[^.;]*\binstall\b[^.;]*\bexit(?:s|ed)? 0\b[^.;]*\b(?:check\b[^.;]*\bgreen or withheld|green or withheld check)\b/i;
const CHECK_CONDITION_PATTERN = /\bonly if\b[^.;]*\bexit(?:s|ed)? 0\b[^.;]*\bprinted check\b/i;
const RED_BRANCHES_PATTERN = /\b(?:failed install|install (?:fails|failed|that did not exit 0))\b[^.;]*(?:,|\bor\b|\band\b)[^.;]*\b(?:red check|check (?:is|was|goes) red)\b/i;
const putBackPattern = new RegExp(String.raw`\b(?:put(?:s|ting)?\b${clauseText}\bback|restor\w*)\b`, REGEXP_IGNORE_CASE);
const riskRestorationPattern = new RegExp(
  String.raw`${putBackPattern.source}${clauseText}${RED_BRANCHES_PATTERN.source}|${RED_BRANCHES_PATTERN.source}${clauseText}${putBackPattern.source}`,
  REGEXP_IGNORE_CASE,
);
const redCheckOrder = String.raw`\bafter a red check\b${clauseText}\bonly\b${clauseText}\bback\b${clauseText}\bverified\b`;
const redCheckRecoveryPattern = new RegExp(
  String.raw`${redCheckOrder}${clauseText}${OWN_INSTALL_PATTERN.source}${clauseText}\band relay (?:its|all) output(?=;)`,
  REGEXP_IGNORE_CASE,
);
const redRoutePatterns = Object.freeze([
  CHECK_CONDITION_PATTERN, APPLY_CONDITIONS_PATTERN, riskRestorationPattern, /\bbyte for byte\b/i, /\bpending\b/i, redCheckRecoveryPattern,
]);
const NO_APPLY_PATTERN = /\b(?:no apply|(?:skip\w*|never runs?|do(?:es)? not run) (?:the )?apply)\b/i;
const GATES_ORDER_SENTENCE = 'the Recommendations lane keeps the files, runs the printed install line (the kit installs nothing), any printed check, the apply; with no install line the apply alone; a failed install or a red check puts them back, no apply.';
const gatesOrderPattern = new RegExp(`${previewLinePattern.source} ${escapeRegExp(GATES_ORDER_SENTENCE)}`, REGEXP_IGNORE_CASE);
const gatesPatterns = Object.freeze([
  gatesOrderPattern, ...guaranteePatterns, unarmedBehaviourPattern, pruneLinePattern,
  /runs the kit's lint config over every JS and TS rule a linter can check, through the package manager's hook-free exec form; it never loads the project's own lint config/i,
  /a file of old code moved to a new path is fixed in the move or listed in the settings' ignores/i,
  /an upgrade records old violations only for the checks the kit added or changed/i,
  /a visible deployment may run the gate's command as an optional CI step where the pinned packages are installed/i,
]);
const chatPreviewPattern = new RegExp(
  String.raw`\`${escapeRegExp(VARIANTS.stale)}\`[^.]*\`${escapeRegExp(VARIANTS.versions)}\`[^.]*\`${MIGRATE_FLAG}\`[^.]*chat previews\b[^.]*\bthe kit writes nothing\b`,
  REGEXP_IGNORE_CASE,
);
const installRiskPattern = new RegExp(String.raw`\`${manifestNamePattern.source}\`[^.;]*\b${LOCKFILE_PATTERN.source}\b`, REGEXP_IGNORE_CASE);
const migrationRiskPattern = new RegExp(
  String.raw`\bmove\b[^.;]*\bchanges\b[^.;]*\blint packages\b[^.;]*\b(?:it names|named)\b[^.;]*${OWN_LINT_PATTERN.source} and ${TESTS_PATTERN.source} may go red\b`,
  REGEXP_IGNORE_CASE,
);
const notePatterns = Object.freeze([
  ...guaranteePatterns, chatPreviewPattern, installRiskPattern,
  riskRestorationPattern, migrationRiskPattern,
  /inline disables do not hold and become counts; the gate runs only where the kit is\./i,
]);
const STALE_RISK_PATTERN = /outside its range|for good/i;
const laneConsentPattern = new RegExp(String.raw`the ${kitLintItem} items\b[^.]*\byes over the relayed preview\b`, REGEXP_IGNORE_CASE);
const keepFilesPattern = new RegExp(
  String.raw`\b(?:keep\w*\b${clauseText}${manifestNamePattern.source}${clauseText}\b(?:every|all|each)\b|${manifestNamePattern.source}${clauseText}\b(?:every|all|each)\b(?=${clauseText}\bkept\b))(?=${clauseText}\broot\b)(?=${clauseText}\bpackage manager\b)${clauseText}?\b${LOCKFILE_PATTERN.source}s?\b`,
  REGEXP_IGNORE_CASE,
);
const laneOrder = Object.freeze([
  laneConsentPattern, keepFilesPattern, INSTALL_LINE_PATTERN, PRINTED_CHECK_PATTERN, /\bapply line in the sandbox\b/i,
]);
const ownInstallOncePattern = new RegExp(String.raw`${OWN_INSTALL_PATTERN.source}${clauseText}(?<!\bonly )\bonce\b|(?<!\bonly )\bonce\b${clauseText}${OWN_INSTALL_PATTERN.source}`, REGEXP_IGNORE_CASE);
const lanePatterns = Object.freeze([
  ...redRoutePatterns, ownInstallOncePattern,
  NO_APPLY_PATTERN, /\bharness asks\b/i, /\bpackages it adds or moves\b/i,
  new RegExp(String.raw`\bmigration.s install\b[^.;]*\`${MIGRATE_FLAG}\` preview once more\b|\`${MIGRATE_FLAG}\` preview\b[^.;]*\bonce more after (?:its|the migration.s) install\b`, REGEXP_IGNORE_CASE),
  /\bnever retried\b[^.;]*\breworded\b/i,
]);
const OTHER_OUTCOME_START = /(?:^|[.!?;]\s+)On (?:a no|`stopped`)/i;
const upgradeRoutePatterns = Object.freeze([
  ...redRoutePatterns, /\bstale item\b[^.;]*\bsame upgrade\b/i,
  new RegExp(String.raw`\b(?:every|all|each)\b${clauseText}\bback\b`, REGEXP_IGNORE_CASE),
]);

const requireOrderedPatterns = (text, patterns) => {
  const advancePastPattern = (remaining, pattern) => {
    const match = remaining.match(pattern);
    assert.ok(match, `Expected ${pattern} in order after the preceding match: ${remaining}`);
    return remaining.slice(match.index + match[0].length);
  };
  patterns.reduce(advancePastPattern, normalizeWhitespace(text));
};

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
    requirePatterns(findNamingExceptionRereading(note), REREADING_PATTERNS);
    requirePatterns(note, notePatterns);
    assert.doesNotMatch(note, STALE_RISK_PATTERN);
    const lane = findApplyLane(text);
    requireOrderedPatterns(lane, laneOrder);
    requirePatterns(lane, lanePatterns);
  });

  it('the upgrade row copies the consent clause and the rationale gives the order and both failure routes', () => {
    const text = readModeDocument(UPGRADE_MODE);
    const row = text.split(LINE_SEPARATOR).map((line) => line.match(upgradeRowPattern)).find(Boolean);
    assert.ok(row, UPGRADE_ROW_REQUIRED);
    const entry = UPGRADE_RUNLIST.find(({ id }) => id === kitLintItem);
    const [, consent] = row;
    assert.equal(consent.replace(FINAL_PERIOD, EMPTY_MATCH_REPLACEMENT), entry.consent);
    const rationale = findCandidateParagraph(text, { entry: upgradeRationaleAnchor, flag: STOPPED_OUTCOME });
    const [installRoute] = normalizeWhitespace(rationale).split(OTHER_OUTCOME_START);
    requireOrderedPatterns(installRoute, INSTALL_ORDER);
    requirePatterns(installRoute, upgradeRoutePatterns);
  });
});
