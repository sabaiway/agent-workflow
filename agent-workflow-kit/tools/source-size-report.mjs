import { AGENT_RULES, RULES_EFFECTIVE } from '../references/scripts/shared/index.mjs';
import { escapeLineText, placeFinding } from './checker-block/index.mjs';
import { SOURCE_SIZE_CONFIG_REL, SOURCE_SIZE_WARNING_PREFIX, SOURCE_SIZE_WHY, configPathFor, escapeForLine, isLineUnsafe, jsonForLine } from './source-size-refusal.mjs';
import { KIT_FOLDER_ROOT, SOURCE_SIZE_SCHEMA, practiceFacts } from './source-size-config.mjs';
import { SOURCE_SIZE_TOOL_PATH, dqUnsafePath } from './source-size-gate-cmd.mjs';
import { hasDroppedRecord, hasLoweredRecord, stopsOf, warningsOf } from './source-size-judge.mjs';
import { GROWTH_REASON_PLACEHOLDER, INITIAL_ADOPTION_REASON, helpText, isRaise, limitLines, mintReasonOf } from './source-size/index.mjs';

export { GROWTH_REASON_PLACEHOLDER };

export const CHECKER_NAME = 'source-size';
const LINE_PREFIX = `${CHECKER_NAME}: `;
const NOTE_PREFIX = `${LINE_PREFIX}NOTE — `;
const REFUSED_PREFIX = `${LINE_PREFIX}REFUSED — `;
const REVIEW_FOCUS_PREFIX = `${LINE_PREFIX}REVIEW FOCUS — `;
const WITHHELD_PREFIX = `${LINE_PREFIX}no paste-ready command is printed — `;
const ADOPT_PREFIX = `${LINE_PREFIX}--adopt `;
const BASELINE_PREFIX = `${LINE_PREFIX}baseline `;
const PASS_PREFIX = `${LINE_PREFIX}PASS`;
const EMPTY_TEXT = '';
const NO_RECORDED_VALUE = 'none';
const FINAL_FULL_STOP_OFFSET = -1;
const formatConfigPath = (projectDirectory) => escapeForLine(configPathFor(projectDirectory));

export const SCHEMA1_TEMPLATE_README = 'Source-size practice: declared scope + thresholds + the recorded ratchet. Authored keys: schema, defaults, roots, exclude, extensions. Machine keys: baseline, aggregate — each recorded entry carries a reason, and a recorded size is debt, not permission. Strict JSON — unknown keys refused.';
export const SCHEMA2_TEMPLATE_README = 'Source-size practice: declared scope + the recorded ratchet; the limits are the kit\'s, kept in its code. Authored keys: schema, roots, exclude, extensions, limits (a project\'s reasoned overrides of a kit limit). Machine keys: baseline, aggregate, layout — each recorded entry carries a reason, and a recorded size is debt, not permission. Strict JSON — unknown keys refused.';
const REVISION_12_TEMPLATE_README = 'Source-size practice: declared scope + the recorded ratchet; the limits are the kit\'s, kept in its code. Authored keys: schema, roots, exclude, extensions, limits (a project\'s reasoned overrides of a kit limit). Machine keys: baseline, layout — each recorded entry carries a reason, and a recorded size is debt, not permission. Strict JSON — unknown keys refused.';
export const TEMPLATE_README = 'Source-size practice: declared scope + the recorded ratchet; the limits are the kit\'s, kept in its code. Authored keys: schema, roots, exclude, extensions, limits (a project\'s reasoned overrides of a kit limit). Machine keys: baseline, layout — each recorded entry is an exception with its own reason, never permission to grow. Strict JSON — unknown keys refused.';
export const TEMPLATE_READMES = Object.freeze({ schema1: SCHEMA1_TEMPLATE_README, schema2: SCHEMA2_TEMPLATE_README });
export const EARLIER_TEMPLATE_READMES = Object.freeze([SCHEMA1_TEMPLATE_README, SCHEMA2_TEMPLATE_README, REVISION_12_TEMPLATE_README]);

const AUTHORING_INSTRUCTION = 'Create it with this content, replacing every placeholder value:';
const JSON_INDENT = 2;

export const composeAuthoringTemplate = () => JSON.stringify({
  _README: TEMPLATE_README,
  schema: SOURCE_SIZE_SCHEMA,
  roots: ['<a directory this practice covers>'],
  exclude: [],
  extensions: ['<.an-extension-this-practice-covers>'],
}, null, JSON_INDENT);

export const formatStatedLimitLines = (configuration) =>
  limitLines(configuration.limits, { escape: escapeForLine, recorded: configuration.layout !== null }).map((line) => `${LINE_PREFIX}${line}`);

const KIT_FOLDER_LINE = `${NOTE_PREFIX}${KIT_FOLDER_ROOT} is the kit's own folder, so nothing in it is judged here; the kit's own repository judges its files`;

const formatExcludedLine = ({ entry, count, carried }) => {
  const lead = `${NOTE_PREFIX}the "exclude" entry "${escapeForLine(entry)}" leaves out`;
  if (count > 0) return `${lead} ${count} tracked path(s) under the declared roots`;
  const literalPrefix = `${lead} nothing: an entry is a literal path prefix, never a pattern, and`;
  return carried === 0 ? `${literalPrefix} no tracked path carries it` : `${literalPrefix} the ${carried} tracked path(s) that carry it lie outside every declared root`;
};

export const formatNotJudgedLines = (projectDirectory, { absent, configuration, layout, excluded = [] }) => {
  if (absent) return [`${NOTE_PREFIX}${formatConfigPath(projectDirectory)} is absent, so the kit's values judge layout alone and no file is judged on lines or bytes`, KIT_FOLDER_LINE];
  return [
    ...(configuration.extensions.length === 0 ? [`${NOTE_PREFIX}${formatConfigPath(projectDirectory)} declares no extension, so no file is judged on lines or bytes`] : []),
    ...(layout ? [] : [`${NOTE_PREFIX}${formatConfigPath(projectDirectory)} records no "layout", so entries per directory, depth and files per root are not judged; --write-baseline --layout --reason "<text>" starts it`]),
    ...excluded.map(formatExcludedLine),
    KIT_FOLDER_LINE,
  ];
};

const WITHHELD_SHELL = `${WITHHELD_PREFIX}this project's path does not survive double-quoting, so a rendered command could run somewhere other than the project it names.`;
const WITHHELD_LINE = `${WITHHELD_PREFIX}this project's path carries a character that cannot appear in a rendered line, and escaping it would change the path the shell receives.`;
const WRITE_MODE = '--write-baseline';
const LAYOUT_FLAG = '--layout';
const selectRegenerationMode = (layout) => (layout ? `${WRITE_MODE} ${LAYOUT_FLAG}` : WRITE_MODE);
const formatWithheldLane = (layout = false) => `Run the regenerator yourself with the working directory set to this project (source-size-check.mjs ${selectRegenerationMode(layout)}, plus --reason "<text>" for any raise).`;
const defaultWithheldLane = formatWithheldLane();
const SCHEMA1_WITHHELD_LANE = 'Run source-size-check.mjs --write-baseline with the working directory set to this project.';
const WITHHELD_ADOPT_LANE =`Run source-size-check.mjs --adopt --reason "${INITIAL_ADOPTION_REASON}" yourself, with the working directory set to this project — it mints the record and declares the gate in one step.`;

const COMMAND_KIND = 'command';
const WITHHELD_KIND = 'withheld';

// Escaping a path for display would change what the shell receives.
const renderCommand = ({ projectDirectory, mode, reason }) => {
  const paths = [SOURCE_SIZE_TOOL_PATH, projectDirectory];
  if (paths.some(isLineUnsafe)) return { kind: WITHHELD_KIND, withheld: WITHHELD_LINE };
  if (paths.some(dqUnsafePath)) return { kind: WITHHELD_KIND, withheld: WITHHELD_SHELL };
  return { kind: COMMAND_KIND, command: `node "${SOURCE_SIZE_TOOL_PATH}" ${mode} --cwd "${projectDirectory}"${reason === undefined ? EMPTY_TEXT : ` --reason "${reason}"`}` };
};
const renderRegenerator = ({ projectDirectory, reason, layout = false }) => renderCommand({ projectDirectory, mode: selectRegenerationMode(layout), reason });
const describeWithheld = (rendered, lane) => `${rendered.withheld} ${lane}`;
const formatCommandLine = (rendered, lane) => (rendered.kind === COMMAND_KIND ? `  ${rendered.command}` : describeWithheld(rendered, lane));
const selectRemedy = (rendered, lane) => (rendered.kind === COMMAND_KIND ? rendered.command : lane);
const listWithheld = (rendered) => (rendered.kind === WITHHELD_KIND ? [rendered.withheld] : []);

const SPLIT_QUALITY_FOCUS = `${REVIEW_FOCUS_PREFIX}a recorded size went DOWN or disappeared: check that this is real decomposition and not the same coupling spread across more files (paste this line into the review dispatch focus).`;
const RAISE_FOCUS_END = 'judge whether the project\'s code rules were kept for that entry; a raise holds only a size the rules justify, or a broken rule whose fix a named fact blocks, its reason naming the fact and its debt row (paste this line into the review dispatch focus).';
const RAISE_REVIEW_FOCUS = `${REVIEW_FOCUS_PREFIX}this write RAISED a recorded size: read each raised entry's reason and ${RAISE_FOCUS_END}`;
const HAND_RECORD_FOCUS = `${REVIEW_FOCUS_PREFIX}the entries above RAISE a recorded size once recorded by hand: give the review each one's recorded and new value and its reason, read each reason and ${RAISE_FOCUS_END}`;

const WHY_LINE = `${LINE_PREFIX}WHY — ${SOURCE_SIZE_WHY}`;
const closeRefusal = (lines) => [...lines, WHY_LINE];

const formatPracticeLine = (configuration) => {
  const facts = practiceFacts(configuration);
  return `${LINE_PREFIX}practice — caps ${facts.maxLines} lines · ${facts.maxLineBytes} bytes per line over ${facts.roots} declared root(s) · ${facts.recordedFiles} file(s) carry a recorded size, each an exception with its reason: growth the regeneration would raise stops and takes a reason, asking again whether the project's code rules were kept; a record above the tree or gone warns until the regeneration lowers or removes it.`;
};

export const formatAbsentRefusalLines = (projectDirectory) => closeRefusal([
  `${REFUSED_PREFIX}${formatConfigPath(projectDirectory)} is absent, so the scope of this practice is undeclared.`,
  'Scope is DECLARED, never guessed: the kit ships no default file-type list, because a fixed one would silently exempt every unlisted language.',
  AUTHORING_INSTRUCTION,
  composeAuthoringTemplate(),
]);

const formatUnmintedSentence = (projectDirectory) => `${formatConfigPath(projectDirectory)} is AUTHORED but not yet MINTED (it holds no "baseline", the per-file record), so the ratchet holds no file of this tree.`;
const MINT_LINE = 'Mint it — the regenerator records what this tree already carries; recording a value for the first time is a raise, so it takes a reason';
const formatUnmintedLane = (reason) => `Run source-size-check.mjs --write-baseline --reason "${reason}" with the working directory set to this project.`;

export const formatUnmintedRefusalLines = (projectDirectory, { configuration }) => {
  const reason = mintReasonOf(configuration);
  const rendered = renderRegenerator({ projectDirectory, reason });
  return closeRefusal([
    `${REFUSED_PREFIX}${formatUnmintedSentence(projectDirectory)}`,
    `${MINT_LINE}:`,
    formatCommandLine(rendered, formatUnmintedLane(reason)),
  ]);
};

export const unmintedStopBlock = (projectDirectory, { configuration }) => {
  const reason = mintReasonOf(configuration);
  const rendered = renderRegenerator({ projectDirectory, reason });
  return {
    failed: escapeLineText(formatUnmintedSentence(projectDirectory).slice(0, FINAL_FULL_STOP_OFFSET)),
    findings: [{ place: SOURCE_SIZE_CONFIG_REL, text: MINT_LINE }],
    remedies: [selectRemedy(rendered, formatUnmintedLane(reason))],
    after: closeRefusal(listWithheld(rendered)),
  };
};

// Escape path fields before rendering; hand-record entries instead use JSON escaping.
const escapeFinding = (finding) => ({
  ...finding,
  ...(finding.rel === undefined ? {} : { rel: escapeForLine(finding.rel) }),
  ...(finding.root === undefined ? {} : { root: escapeForLine(finding.root) }),
  ...(finding.dir === undefined ? {} : { dir: escapeForLine(finding.dir) }),
});

const describePredatingKitStop = (schema) => `a kit that predates schema ${schema} stops by name until that copy is upgraded`;
const describeBand = (finding) => `over the limit ${finding.allowed} but within its band (up to ${finding.ceiling})`;
const NAMED_PATH_LIMIT = 3;
const LIST_SEPARATOR = ', ';
const formatNamedPaths = (paths) => `${paths.slice(0, NAMED_PATH_LIMIT).map(escapeForLine).join(LIST_SEPARATOR)}${paths.length > NAMED_PATH_LIMIT ? ` and ${paths.length - NAMED_PATH_LIMIT} more` : EMPTY_TEXT}`;
const RECORDED_EXCEPTION_ENDING = 'a recorded exception holds the size it was reasoned for, not growth past it';

const OVER_DEFAULT_KIND = 'over-default';
const GREW_KIND = 'grew';
const ROOT_UNRECORDED_KIND = 'root-unrecorded';
const findingFormatters = Object.freeze({
  [OVER_DEFAULT_KIND]: (finding) => `${finding.dimension} ${finding.actual} exceeds the declared default ${finding.allowed} beyond its band (up to ${finding.ceiling})`,
  [GREW_KIND]: (finding) => `${finding.dimension} ${finding.actual} exceeds its recorded baseline ${finding.recorded} — ${RECORDED_EXCEPTION_ENDING}`,
  [ROOT_UNRECORDED_KIND]: (finding) => `declared root carries NO recorded files count (${finding.actual} files measured) — the layout record must mirror the declared roots exactly`,
  'root-grew': (finding) => `files ${finding.actual} exceeds its recorded ${finding.recorded} beyond its band (up to ${finding.ceiling})`,
  'dir-over': (finding) => `${finding.dimension} ${finding.actual} exceeds the limit ${finding.allowed} beyond its band (up to ${finding.ceiling})`,
  'dir-grew': (finding) => `${finding.dimension} ${finding.actual} exceeds its recorded ${finding.recorded} — ${RECORDED_EXCEPTION_ENDING}`,
});

const warningFormatters = Object.freeze({
  'within-band': (finding) => `${finding.rel}: ${finding.dimension} ${finding.actual} is ${describeBand(finding)} — no record is kept; past ${finding.ceiling} it stops`,
  stale: (finding) => `${finding.rel}: ${finding.dimension} ${finding.actual} is under the recorded ${finding.recorded} — the regeneration lowers it`,
  'record-obsolete': (finding) => `${finding.rel}: ${finding.dimension} ${finding.actual} is within its band (up to ${finding.ceiling}), so its record is obsolete — the regeneration removes it`,
  'entry-gone': (finding) => `${finding.rel}: recorded in "baseline" but no longer in scope — split, renamed or deleted; the regeneration removes it`,
  'sum-record': (finding) => `"aggregate" records a line sum for ${finding.roots} root(s), which the check no longer judges or records — the regeneration removes it${finding.schema === SOURCE_SIZE_SCHEMA ? EMPTY_TEXT : ` and writes schema ${SOURCE_SIZE_SCHEMA}, on which ${describePredatingKitStop(SOURCE_SIZE_SCHEMA)}`}`,
  'root-band': (finding) => `${finding.root}: files ${finding.actual} is over its recorded ${finding.recorded} but within its band (up to ${finding.ceiling}) — past ${finding.ceiling} it stops`,
  'root-stale': (finding) => `${finding.root}: files ${finding.actual} is under the recorded ${finding.recorded} — the regeneration lowers it`,
  'root-gone': (finding) => `${finding.root}: recorded in "layout"."roots" but no longer a declared root — the regeneration removes it`,
  'store-record': (finding) => `${finding.root}: recorded in "layout"."roots", but files per root no longer judges the spec store — the regeneration removes it`,
  'dir-band': (finding) => `${finding.dir}: ${finding.dimension} ${finding.actual} is ${describeBand(finding)} — past ${finding.ceiling} it stops`,
  'dir-stale': (finding) => `${finding.dir}: ${finding.dimension} ${finding.actual} is under the recorded ${finding.recorded} — the regeneration lowers it`,
  'dir-obsolete': (finding) => (finding.actual > finding.ceiling ? `${finding.dir}: its depth record ${finding.recorded} no longer sits on the shallowest directory beyond the depth band — the regeneration removes it` : `${finding.dir}: ${finding.dimension} ${finding.actual} is within its band (up to ${finding.ceiling}), so its record is obsolete — the regeneration removes it`),
  'dir-gone': (finding) => `${finding.dir}: recorded in "layout"."directories" but no directory the run judges — the regeneration removes it`,
  untracked: (finding) => `${finding.paths.length} path(s) this run would judge are untracked and not ignored, so the index-based scope did not include them: ${formatNamedPaths(finding.paths)}`,
  unstaged: (finding) => `${finding.paths.length} judged file(s) hold work-tree bytes that differ from the index, and the work tree's bytes are the ones measured: ${formatNamedPaths(finding.paths)}`,
});

export const formatWarningLines = (findings) =>
  findings.map((finding) => `${SOURCE_SIZE_WARNING_PREFIX}${warningFormatters[finding.kind](escapeFinding(finding))}`);

// The projection preserves dimensions that did not change.
const formatSuggestedEntryLines = (verdict) => {
  const raisedPaths = [...new Set(verdict.findings.filter((finding) => finding.kind === OVER_DEFAULT_KIND || finding.kind === GREW_KIND).map((finding) => finding.rel))];
  return raisedPaths.map((relativePath) => {
    const dimensionFields = Object.entries(verdict.projected.get(relativePath)).map(([dimension, measurement]) => `"${dimension}": ${measurement}`);
    return `  ${jsonForLine(relativePath)}: { ${[...dimensionFields, `"reason": "${GROWTH_REASON_PLACEHOLDER}"`].join(LIST_SEPARATOR)} }`;
  });
};

const formatFindingPart = (finding, { projectDirectory, after }) => {
  const escapedFinding = escapeFinding(finding);
  const path = escapedFinding.rel ?? escapedFinding.root ?? escapedFinding.dir;
  const text = findingFormatters[finding.kind](escapedFinding);
  const { place, lead } = placeFinding({ root: projectDirectory, name: CHECKER_NAME, path, laterLines: after });
  return { place, text: lead + escapeLineText(text) };
};

const formatEmptyRootLines = (verdict) => verdict.scope.emptyRoots.map((relativePath) =>
  `${NOTE_PREFIX}the declared root "${escapeForLine(relativePath)}" matches no tracked file with a declared extension${verdict.scope.kitFolderRoots.includes(relativePath) ? ` outside the kit's own folder ${KIT_FOLDER_ROOT}` : EMPTY_TEXT}`);

const CODE_RULE_QUESTIONS = [
  `for each place above, ask first whether the project's code rules were kept; consult ${AGENT_RULES} and ${RULES_EFFECTIVE} where present`,
  'a broken rule: fix the code along its own seam; the rules kept and the size justified: record it as an exception with its reason, written by whoever runs the write, never asked of the user',
  'never split or compress a file for the number',
  'a broken rule whose fix a named fact blocks: write a debt row and record the raise with a reason that names the fact and the row; more work is never such a fact',
];
const HAND_RECORD_REMEDIES = [
  'record each raised file by hand under "baseline", with that file\'s own reason: the entries below',
  'only where one reason fits every raise of this run, regenerate instead:',
];
const HAND_RECORD_LEAD = 'Each placeholder below is replaced by that file\'s own reason; the validator accepts the rest of these bytes as they are:';
const REGENERATION_RAISES = 'This regeneration RAISES a recorded value, so the reason is REQUIRED — it is recorded in the entry it raises, and it is what the commit message and the CHANGELOG restate.';

export const checkStopBlock = ({ projectDirectory, verdict, absent = false }) => {
  const stops = stopsOf(verdict.findings);
  const warnings = warningsOf(verdict.findings);
  const entries = formatSuggestedEntryLines(verdict);
  const hasRaisedFiles = entries.length > 0;
  const limitFired = stops.some((finding) => finding.kind !== ROOT_UNRECORDED_KIND);
  const rendered = renderRegenerator({ projectDirectory, reason: GROWTH_REASON_PLACEHOLDER });
  const after = closeRefusal([
    ...formatEmptyRootLines(verdict), ...formatWarningLines(warnings),
    rendered.kind === COMMAND_KIND ? REGENERATION_RAISES : rendered.withheld,
    ...(hasRaisedFiles ? [HAND_RECORD_LEAD, ...entries] : []),
    ...(hasLoweredRecord(warnings) ? [SPLIT_QUALITY_FOCUS] : []),
    ...(hasRaisedFiles ? [HAND_RECORD_FOCUS] : []),
  ]);
  return {
    failed: escapeLineText(`${stops.length} finding(s) ${absent ? `under the kit's values (${formatConfigPath(projectDirectory)} is absent)` : `against ${formatConfigPath(projectDirectory)}`}`),
    findings: stops.map((finding) => formatFindingPart(finding, { projectDirectory, after })),
    remedies: [
      ...(limitFired ? CODE_RULE_QUESTIONS : []),
      ...(hasRaisedFiles ? HAND_RECORD_REMEDIES : []),
      selectRemedy(rendered, defaultWithheldLane),
    ],
    after,
  };
};

const formatTightenLine = (projectDirectory) => {
  const rendered = renderRegenerator({ projectDirectory });
  const remedy = rendered.kind === COMMAND_KIND ? rendered.command : describeWithheld(rendered, defaultWithheldLane);
  return `${SOURCE_SIZE_WARNING_PREFIX}a record above is lower, gone or no longer judged, so regenerating lowers or removes it with no reason: ${remedy}`;
};

export const checkReportLines = ({ projectDirectory, configuration, verdict, absent = false }) => {
  const lines = formatEmptyRootLines(verdict);
  const warnings = warningsOf(verdict.findings);
  lines.push(...formatWarningLines(warnings));
  const lowered = hasLoweredRecord(warnings);
  if (lowered || hasDroppedRecord(warnings)) lines.push(formatTightenLine(projectDirectory));
  if (lowered) lines.push(SPLIT_QUALITY_FOCUS);
  lines.push(warnings.length === 0
    ? `${PASS_PREFIX} — ${verdict.scope.files.length} in-scope file(s) within the declared caps`
    : `${PASS_PREFIX} with ${warnings.length} warning(s) — ${verdict.scope.files.length} in-scope file(s) judged and nothing beyond a band or a record; each warning above repeats on every run until it is settled`);
  return absent ? lines : [...lines, formatPracticeLine(configuration)];
};

export const formatDeltaLines = (deltas) => deltas.map(
  ({ target, dimension, from, to }) =>
    `  ${escapeForLine(target)}: ${dimension} ${from ?? NO_RECORDED_VALUE} → ${to ?? NO_RECORDED_VALUE}${isRaise({ from, to }) ? ' (raise)' : EMPTY_TEXT}`);

const formatRegenerationRefusal = ({ lead, projectDirectory, deltas, layout }) => {
  const rendered = renderRegenerator({ projectDirectory, reason: GROWTH_REASON_PLACEHOLDER, layout });
  return closeRefusal([lead, ...formatDeltaLines(deltas), formatCommandLine(rendered, formatWithheldLane(layout))]);
};

export const formatReasonRequiredLines = ({ projectDirectory, deltas, layout = false }) => formatRegenerationRefusal({
  lead: `${REFUSED_PREFIX}this regeneration RAISES ${deltas.filter(isRaise).length} recorded value(s), and a raise takes a reason (it lands verbatim in the entry it raises, in the commit message and in the CHANGELOG). The whole old→new it would write:`,
  projectDirectory, deltas, layout,
});

export const formatKitSentenceRefusedLines = ({ projectDirectory, deltas, refusedCount, layout = false }) => formatRegenerationRefusal({
  lead: `${REFUSED_PREFIX}--reason "${INITIAL_ADOPTION_REASON}" is the kit's own sentence, true only of a record half this write creates, and this regeneration RAISES ${refusedCount} value(s) in a half the config already holds. The whole old→new it would write:`,
  projectDirectory, deltas, layout,
});

export const schema1StopBlock = (projectDirectory) => {
  const rendered = renderRegenerator({ projectDirectory });
  return {
    failed: escapeLineText(`${formatConfigPath(projectDirectory)} is schema 1, which the check no longer judges`),
    findings: [{ place: SOURCE_SIZE_CONFIG_REL, text: '--write-baseline moves it off schema 1 (a raise riding it still takes --reason)' }],
    remedies: [selectRemedy(rendered, SCHEMA1_WITHHELD_LANE)],
    after: closeRefusal(listWithheld(rendered)),
  };
};

export const schemaMovedLines = ({ projectDirectory, from, to }) => [
  `${LINE_PREFIX}${formatConfigPath(projectDirectory)} ${from === undefined ? 'written at' : `moved from schema ${from} to`} schema ${to} in this write; ${describePredatingKitStop(to)}.`,
];

export const formatOverrideOutgrownLines = (projectDirectory, deltas) => [
  `${LINE_PREFIX}--override REFUSED — the record in ${formatConfigPath(projectDirectory)} no longer holds for this tree before this change, so that drift takes --write-baseline --reason first; nothing was written.`,
  ...formatReasonRequiredLines({ projectDirectory, deltas }),
];

export const formatOverrideWrittenLines = ({ projectDirectory, identifier, removed, reason }) => [
  removed
    ? `${LINE_PREFIX}${identifier} follows the kit's numbers in ${formatConfigPath(projectDirectory)} — reason: ${escapeForLine(reason)}`
    : `${LINE_PREFIX}override of ${identifier} written in ${formatConfigPath(projectDirectory)} — reason: ${escapeForLine(reason)}`,
];

export const formatOverrideUnchangedLines = (projectDirectory, identifier) => [
  `${LINE_PREFIX}${identifier} — ${formatConfigPath(projectDirectory)} already holds this, so nothing was written`,
];

export const formatAdoptAbsentRefusalLines = (projectDirectory) => {
  const rendered = renderCommand({ projectDirectory, mode: '--adopt', reason: INITIAL_ADOPTION_REASON });
  return closeRefusal([
    `${ADOPT_PREFIX}REFUSED — ${formatConfigPath(projectDirectory)} is absent, so this practice has no declared scope yet.`,
    'Reaching it here is EXPECTED, not a failure: adoption needs a declared scope, and the kit ships no default file-type list, because a fixed one would silently exempt every unlisted language.',
    AUTHORING_INSTRUCTION,
    composeAuthoringTemplate(),
    'Then re-run this same verb — it mints the record and declares the gate in one step:',
    formatCommandLine(rendered, WITHHELD_ADOPT_LANE),
  ]);
};

export const formatRecordRecognizedLines = (projectDirectory) => [
  `${LINE_PREFIX}the record in ${formatConfigPath(projectDirectory)} already holds for this tree — recognized, not regenerated (adoption never rewrites a minted record).`,
];

export const formatRecordNoLongerHoldsLines = (relativePath) => [
  `${ADOPT_PREFIX}STOPPED before declaring — the ${escapeForLine(relativePath)} gate was NOT declared, because the recorded sizes above no longer hold and the gate would refuse on every run.`,
  'Settle the record with its own reason first (the command above), then re-run --adopt: the settled record is recognized and only the gate is declared.',
];

export const formatGateAlreadyDeclaredLines = (relativePath) => [
  `${LINE_PREFIX}the ${escapeForLine(relativePath)} gate is already declared — nothing to declare; --adopt converged.`,
];

export const formatGateDeclaredLines = (relativePath, identifier) => [
  `${LINE_PREFIX}gate "${escapeForLine(identifier)}" declared in ${escapeForLine(relativePath)} — the practice now runs with the matrix.`,
];

export const formatGateRefusedLines = (relativePath, message) => closeRefusal([
  `${ADOPT_PREFIX}INCOMPLETE — the record was minted, the gate was NOT declared in ${escapeForLine(relativePath)}.`,
  `  ${escapeForLine(message)}`,
  'Fix what the line above names and re-run the same verb: the minted record is recognized, so the re-run only declares the gate.',
]);

export const formatWrittenLines = ({ projectDirectory, deltas, reason, changed }) => {
  if (!changed) return [`${BASELINE_PREFIX}unchanged — ${formatConfigPath(projectDirectory)} already records this tree`];
  if (deltas.length === 0) return [`${BASELINE_PREFIX}rewritten — no recorded value changed; ${formatConfigPath(projectDirectory)} was re-serialized`];
  return [
    `${BASELINE_PREFIX}regenerated — ${deltas.length} change(s) in ${formatConfigPath(projectDirectory)}:`,
    ...formatDeltaLines(deltas),
    ...(reason === undefined ? [] : [`reason: ${reason}`, RAISE_REVIEW_FOCUS]),
  ];
};

export const helpMessage = helpText({ SOURCE_SIZE_CONFIG_REL, SOURCE_SIZE_SCHEMA, KIT_FOLDER_ROOT });
