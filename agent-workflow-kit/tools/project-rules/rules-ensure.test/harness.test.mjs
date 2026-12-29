// The one run of the upgrade op rules its suites share, with its fixtures and its expected texts; it holds no case.
// Contract: docs/ai/specs/kit/project-rules/rules-ensure.md.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { dirname } from 'node:path/posix';
import { ALARM_WORDS, INTERNAL_NAMES, hits } from '../../../../scripts/testing/composed-lines-scan.mjs';
import { EMPTY_TEXT, TEXT_ENCODING } from '../../../../scripts/testing/process-text/index.mjs';
import { writeFixtureText } from '../../../references/scripts/test-support/index.mjs';
import { writeDocsAiFileAtomic } from '../../atomic-write.mjs';
import { ENSURE_TOKENS, FAILURE_CAUSES } from '../../ensure-vocabulary.mjs';
import { tempDir } from '../../inject-methodology.test/engine-harness.test.mjs';
import { ensureRules } from '../index.mjs';
import {
  DERIVED_PATHS, KIT_HOME, KIT_TEXT, LAYOUT_EFFECTIVE_FILE, LAYOUT_KIT_FILE, LOCAL_TEXT, ONE_THEME, PROJECT_LAYOUT_THEME_NAME,
  RECORD_FILE, THEME_ENTRIES, composeEntry, composeRecordText, composeRefreshedLine, composeReplacedLine, digestOf, snapshotTree,
} from '../rules-harness.test.mjs';

// The space in both prefixes makes every printed command show its shell quoting.
const KIT_PREFIX = 'rules kit ';
const PROJECT_PREFIX = 'rules project ';
const DEPLOYMENT_FILE = 'docs/ai/.keep';
const SNAPSHOT_FIELD_SEPARATOR = '\t';
const TOKEN_WORD_SEPARATOR = '-';
const TEMPORARY_SUFFIX_PATTERN = Object.freeze(/\.[^./]+\.tmp$/);
const NOT_LETTERS_PATTERN = Object.freeze(/[^a-z]+/);
const CAUSE_SEPARATOR = ' — ';
const PRESERVED_TOKEN = 'customized-preserved';
const LEFT_BEHIND_NAME = 'left-behind';
const REMOVAL_REFUSED = 'the temp file is held';

export const RUN_TOKENS = Object.freeze({
  failed: 'failed',
  pending: 'pending',
  seeded: 'seeded',
  refreshed: 'refreshed',
  regenerated: 'regenerated',
  alreadyCurrent: 'already-current',
  wouldSeed: 'would-seed',
  wouldRefresh: 'would-refresh',
  wouldRegenerate: 'would-regenerate',
});
export const rulesDirectory = dirname(LAYOUT_KIT_FILE);
export const effectiveDirectory = dirname(LAYOUT_EFFECTIVE_FILE);
export const COPIED_PATHS = Object.freeze([LAYOUT_KIT_FILE, LAYOUT_EFFECTIVE_FILE, RECORD_FILE]);
export const EDITED_TEXT = `${KIT_TEXT}My own rule.\n`;
export const PRIOR_TEXT = '---\ntype: rules\n---\n\n# Project layout\n\nThe body an earlier release shipped.\n';
export const NOT_JSON_TEXT = '{ not json\n';
export const NOT_JSON_REASON = 'not JSON';
export const NO_WRITES = Object.freeze({ changedPaths: Object.freeze([]), writtenPaths: Object.freeze([]) });

const priorCatalog = Object.freeze([Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, release: '14.0.0', sha256: digestOf(PRIOR_TEXT) })]);
export const composePriorCatalog = () => ({ priors: priorCatalog });

export const composeTemplateText = (themeName) => {
  if (themeName === PROJECT_LAYOUT_THEME_NAME) return KIT_TEXT;
  return `---\ntype: rules\nmaxLines: 80\n---\n\n# ${themeName}\n\nA rule of ${themeName}.\n`;
};

const makeTree = (prefix, files) => {
  const root = tempDir(prefix);
  for (const [relativePath, text] of Object.entries(files)) writeFixtureText(root, { relativePath, text });
  return root;
};

export const makeKitRoot = () => makeTree(KIT_PREFIX, Object.fromEntries(
  THEME_ENTRIES.filter(({ home }) => home === KIT_HOME).map(({ name, template }) => [template, composeTemplateText(name)]),
));
const sharedKitRoot = makeKitRoot();

export const findThemes = (themeNames) => themeNames.map((themeName) => THEME_ENTRIES.find(({ name }) => name === themeName));

export const composeCopiedTree = (text) => Object.freeze({
  [LAYOUT_KIT_FILE]: text,
  [LAYOUT_EFFECTIVE_FILE]: text,
  [RECORD_FILE]: composeRecordText({ [PROJECT_LAYOUT_THEME_NAME]: composeEntry({ kit: text, effective: text }) }),
});
export const currentTree = composeCopiedTree(KIT_TEXT);
export const composeOccupiedPath = (path) => ({ [`${path}/occupant.md`]: LOCAL_TEXT });

const machineTokens = [...ENSURE_TOKENS, ...FAILURE_CAUSES].filter((token) => token.includes(TOKEN_WORD_SEPARATOR));

const findAlarmWords = (text) => {
  const words = text.toLowerCase().split(NOT_LETTERS_PATTERN);
  return ALARM_WORDS.filter((alarmWord) => words.includes(alarmWord.toLowerCase()));
};

const cutCause = (line) => {
  const [cause] = line.split(CAUSE_SEPARATOR);
  assert.ok(FAILURE_CAUSES.includes(cause), line);
  return line.slice(cause.length + CAUSE_SEPARATOR.length);
};

const assertUserGradeLines = ({ failed, lines }) => {
  const [firstLine, ...laterLines] = lines;
  const sentences = failed ? [cutCause(firstLine), ...laterLines] : lines;
  for (const sentence of sentences) {
    assert.deepEqual(hits(sentence, [...machineTokens, ...INTERNAL_NAMES]), [], sentence);
    assert.deepEqual(failed ? [] : findAlarmWords(sentence), [], sentence);
  }
};

const assertRunToken = ({ token, failed }) => {
  assert.notEqual(token, PRESERVED_TOKEN);
  assert.equal(failed, token === RUN_TOKENS.failed);
};

const composeRecordingSeams = ({ root, writtenPaths, dependencies }) => {
  const { writeFile = writeFileSync, write = writeDocsAiFileAtomic } = dependencies;
  return {
    writeFile: (temporaryPath, ...content) => {
      writtenPaths.push(relative(root, temporaryPath).replace(TEMPORARY_SUFFIX_PATTERN, EMPTY_TEXT));
      return writeFile(temporaryPath, ...content);
    },
    write: (...recordWrite) => {
      const [, recordPath] = recordWrite;
      writtenPaths.push(recordPath);
      return write(...recordWrite);
    },
  };
};

const listChangedPaths = (treeBefore, treeAfter) => {
  const changedEntries = [
    ...treeBefore.filter((entry) => !treeAfter.includes(entry)),
    ...treeAfter.filter((entry) => !treeBefore.includes(entry)),
  ];
  return [...new Set(changedEntries.map((entry) => entry.split(SNAPSHOT_FIELD_SEPARATOR)[0]))].sort();
};

const readTextIfPresent = (path) => (existsSync(path) ? readFileSync(path, TEXT_ENCODING) : undefined);

// writes holds the paths whose tree entry differs after the run and, in order, each path the op tried to write;
// readTexts(paths) maps each path to its text now, undefined where nothing stands.
export const runRulesOperation = ({
  files = {}, root = makeTree(PROJECT_PREFIX, { [DEPLOYMENT_FILE]: EMPTY_TEXT, ...files }), prepare = () => {}, dryRun = false, composeDependencies = () => ({}),
} = {}) => {
  prepare(root);
  const treeBefore = snapshotTree(root);
  const writtenPaths = [];
  const dependencies = { themes: ONE_THEME, ...composeDependencies(root) };
  const recordingSeams = composeRecordingSeams({ root, writtenPaths, dependencies });
  const outcome = ensureRules({ cwd: root, kitRoot: sharedKitRoot, dryRun, deps: { ...dependencies, ...recordingSeams } });
  assertRunToken(outcome);
  assertUserGradeLines(outcome);
  return {
    ...outcome,
    root,
    kitRoot: sharedKitRoot,
    writes: { changedPaths: listChangedPaths(treeBefore, snapshotTree(root)), writtenPaths },
    readTexts: (paths) => Object.fromEntries(paths.map((path) => [path, readTextIfPresent(join(root, path))])),
  };
};

export const assertFailedRun = (run, lines) => assert.deepEqual({ token: run.token, lines: run.lines }, { token: RUN_TOKENS.failed, lines });

export const composeStuckTemporaryFile = (path) => (root) => ({
  rand: () => LEFT_BEHIND_NAME,
  rm: (temporaryPath) => {
    if (temporaryPath.startsWith(join(root, path))) throw new Error(REMOVAL_REFUSED);
    rmSync(temporaryPath, { force: true });
  },
});

// ── the expected texts, each written out here once ──────────────────────────────────────────────

export const composeTemporaryFileNote = (root, path) =>
  `${path}: the write stands, but its temp file could not be removed — delete it by hand: ${join(root, path)}.${LEFT_BEHIND_NAME}.tmp`;

export const composeExpectedLines = (themeName) => {
  const { kit, local, effective } = DERIVED_PATHS[themeName];
  return Object.freeze({
    kitCreated: `${kit}: created from the bundled template`,
    kitStood: `${kit}: appeared while this run was creating it and holds the bundled template — it stands`,
    kitWouldBeCreated: `${kit}: absent — would be created from the bundled template`,
    kitCurrent: `${kit}: already the bundled template — nothing written`,
    kitRefreshed: composeRefreshedLine(kit),
    kitWouldBeRefreshed: `${kit}: holds the body an earlier release shipped — would be refreshed to the bundled template`,
    kitReplaced: composeReplacedLine(themeName),
    kitWouldBeReplaced: `${kit}: differs from every body this kit knows it shipped — would be replaced by the bundled template; a rule meant to last goes in ${local}, where it wins`,
    copyCreated: `${effective}: created as a copy of ${kit}`,
    copyStood: `${effective}: appeared while this run was creating it and holds the copy of ${kit} — it stands`,
    copyWouldBeCreated: `${effective}: absent — would be created as a copy of ${kit}`,
    copyCurrent: `${effective}: already the copy of ${kit} — nothing written`,
    copyRebuilt: `${effective}: rebuilt from ${kit}`,
    copyWouldBeRebuilt: `${effective}: differs from ${kit} — would be rebuilt as its copy`,
    editDropped: `${effective}: rebuilt as a copy of ${kit}, dropping an edit made to it; edits belong in ${local}`,
    editWouldBeDropped: `${effective}: differs from ${kit} — would be rebuilt as its copy, dropping an edit made to it; edits belong in ${local}`,
    mergeRecorded: `${effective}: already the recorded merge of ${kit} and ${local} — nothing written`,
    recordCurrent: `${RECORD_FILE}: already records what ${effective} was built from — nothing written`,
    recordWritten: `${RECORD_FILE}: records what ${effective} was built from`,
    recordWouldBeWritten: `${RECORD_FILE}: would record what ${effective} is built from`,
    unreadableRecordReplaced: `${RECORD_FILE}: was unreadable (${NOT_JSON_REASON}) — replaced by a record of what ${effective} was built from`,
    unreadableRecordWouldBeReplaced: `${RECORD_FILE}: is unreadable (${NOT_JSON_REASON}) — would be replaced by a record of what ${effective} is built from`,
  });
};
export const layoutLines = composeExpectedLines(PROJECT_LAYOUT_THEME_NAME);

export const MERGE_LINE_LEAD = 'merge needed — ';
export const RULES_COMMAND_FILE = 'tools/project-rules/rules-cli.mjs';
// commandArgument and projectArgument come as the shell reads them, quoted where they need it.
export const composeMergeLine = ({ themeName, commandArgument, projectArgument, kitDigest, localDigest, isKitUnwritten = false }) => {
  const { kit, local, effective } = DERIVED_PATHS[themeName];
  const meaning = `${MERGE_LINE_LEAD}merge ${kit} and ${local} into ${effective}: by meaning, the local file wins a conflict, each rule appears once, only the final meaning is written, with no mark of where a rule came from, the merged file takes the frontmatter of ${kit}, with a higher maxLines where the merged rules need more lines, and the user is shown what changed`;
  const command = `node ${commandArgument} --record --theme ${themeName} --kit ${kitDigest} --local ${localDigest} --effective <the sha256 of the merged file> --cwd ${projectArgument}`;
  const condition = isKitUnwritten ? ` — this command holds once the real run has written ${kit}` : EMPTY_TEXT;
  return `${meaning}; then record it: ${command}${condition}`;
};

export const DIRECTORY_REASON = 'it is a directory, not a regular file';
export const composeLinkedDirectoryReason = (directory) => `${directory} is a symlink or not a directory`;
export const composeFailureLine = (cause, text) => `${cause}${CAUSE_SEPARATOR}${text}`;
export const composeWrongNodeText = (path, reason) => `${path}: ${reason} — nothing was read or written; resolve it by hand, then re-run`;
export const composeReadErrorText = (path, reason) => `${path}: could not be read (${reason}) — nothing was written`;
export const composeKitTemplateErrorText = ({ kitPath, template, message }) =>
  `${kitPath}: the bundled template ${template} could not be read, so nothing was written — reinstall the kit. ${message}`;

export const NOTHING_LANDED = 'nothing was written before it';
export const composeLandedNote = (paths) => `already written by this run and not rolled back: ${paths.join(', ')}`;
export const composeRefusedWriteText = ({ path, message, landedNote }) => `${path}: ${message} — ${landedNote}`;
export const composeSeedRaceText = (path, landedNote) =>
  `${path}: appeared while this run was creating it and does not hold the bytes this run carried — something is writing there underneath this run; nothing further written, re-run when the tree is settled — ${landedNote}`;
export const composeUnvouchedRecordText = (refusal, landedNote) =>
  `${RECORD_FILE}: the record could not vouch for the files (${refusal}), so they changed underneath this run; nothing further written, re-run when the tree is settled — ${landedNote}`;
