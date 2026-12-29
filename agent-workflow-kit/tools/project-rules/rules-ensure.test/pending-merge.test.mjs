// The merge the op rules reports where a local file stands, legacy entries included. Contract: docs/ai/specs/kit/project-rules/rules-ensure.md.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { SUCCESS_EXIT } from '../../../../scripts/testing/process-text/index.mjs';
import { shellQuoteArg } from '../../repo-lex.mjs';
import { checkRules } from '../index.mjs';
import { RECORD_SCHEMA } from '../rules-check.mjs';
import { main as runRulesCommand } from '../rules-cli.mjs';
import {
  KIT_TEXT, LAYOUT_EFFECTIVE_FILE, LAYOUT_KIT_FILE, LAYOUT_LOCAL_FILE, LENS_THEME_NAME, LOCAL_TEXT, MERGED_FATES, MERGED_TEXT, ONE_THEME,
  PROJECT_LAYOUT_THEME_NAME, RECORD_FILE, composeEntry, composeLegacyEntry, composeRecordText, digestOf, makeEngine,
} from '../rules-harness.test.mjs';
import {
  EDITED_TEXT, MERGE_LINE_LEAD, NOT_JSON_TEXT, NO_WRITES, PRIOR_TEXT, RULES_COMMAND_FILE, RUN_TOKENS, composeMergeLine, composePriorCatalog, composeStuckTemporaryFile,
  composeTemporaryFileNote, currentTree, findThemes, layoutLines, runRulesOperation,
} from './harness.test.mjs';

const MERGE_SCENARIO = 'spec:project-rules/S20 with a local file a proved recorded merge, judged against the kit file as the run leaves it, writes no more than the kit file, and every other state is pending with one merge-needed line saying that the merged file takes the frontmatter of the theme\'s kit file, with a higher maxLines where the merged rules need more lines, and the exact record command';
const LEGACY_SCENARIO = 'spec:project-rules/S47 legacy records keep copies, reopen merges with S20\'s merge-needed line, whose merged file takes the frontmatter of the theme\'s kit file, and migrate only on a write';
const TEMPORARY_FILE_CASE = 'a pending seed whose temp file could not be removed names that file in a line of its own, never only on a copy theme';
const LEGACY_COPY_CASE = 'a schema 1 copy whose entry matches is already-current, never migrated by a write';
const LEGACY_CARRIED_CASE = 'a write for another theme carries the legacy entry of an unsupplied lens, never dropping it or giving it fates';
const RECORDED_CASE = 'after the record command with proving fates the op is already-current and the check current, never pending again';
const LEGACY_SCHEMA = 1;
const KIT_WRITE = Object.freeze({ changedPaths: Object.freeze([LAYOUT_KIT_FILE]), writtenPaths: Object.freeze([LAYOUT_KIT_FILE]) });

const mergeEntry = composeEntry({ kit: KIT_TEXT, local: LOCAL_TEXT, effective: MERGED_TEXT, fates: MERGED_FATES });
const composeLayoutRecord = (entry, schema = RECORD_SCHEMA) => composeRecordText({ [PROJECT_LAYOUT_THEME_NAME]: entry }, schema);
const UNRECORDED_TREE = { [LAYOUT_LOCAL_FILE]: LOCAL_TEXT, [LAYOUT_EFFECTIVE_FILE]: MERGED_TEXT };
const mergedTree = { [LAYOUT_KIT_FILE]: KIT_TEXT, ...UNRECORDED_TREE, [RECORD_FILE]: composeLayoutRecord(mergeEntry) };
const editedKitTree = { ...mergedTree, [LAYOUT_KIT_FILE]: EDITED_TEXT };
const composeTreeWithEntry = (change) => ({ ...mergedTree, [RECORD_FILE]: composeLayoutRecord({ ...mergeEntry, ...change }) });
const editUnderItsDigest = { ...composeTreeWithEntry({ kit: digestOf(EDITED_TEXT) }), [LAYOUT_KIT_FILE]: EDITED_TEXT };
const PRIOR_KIT_TREE = { [LAYOUT_KIT_FILE]: PRIOR_TEXT, ...UNRECORDED_TREE };

const recordedMergeRows = [
  { label: 'a matching proved entry and a present effective file: nothing written, never the same merge asked for again', files: mergedTree, kitLine: layoutLines.kitCurrent, token: RUN_TOKENS.alreadyCurrent, writes: NO_WRITES },
  {
    label: 'an edited kit file under an entry recording the template digest: the recorded merge, never pending on the bytes found',
    files: editedKitTree, kitLine: layoutLines.kitReplaced, token: RUN_TOKENS.refreshed, writes: KIT_WRITE,
  },
  { label: 'a dry run over a matching proved entry: already-current, never a would- token', files: mergedTree, dryRun: true, kitLine: layoutLines.kitCurrent, token: RUN_TOKENS.alreadyCurrent, writes: NO_WRITES },
  {
    label: 'a dry run over that edited kit file: judged against the template a run would leave, never pending on the bytes found',
    files: editedKitTree, dryRun: true, kitLine: layoutLines.kitWouldBeReplaced, token: RUN_TOKENS.wouldRefresh, writes: NO_WRITES,
  },
];

const pendingRows = [
  { label: 'no record: never taken for a merge', files: { [LAYOUT_KIT_FILE]: KIT_TEXT, ...UNRECORDED_TREE }, kitLine: layoutLines.kitCurrent },
  { label: 'matching digests with unproved fates: never the recorded merge', files: composeTreeWithEntry({ fates: [] }), kitLine: layoutLines.kitCurrent },
  { label: 'an unreadable record: never replaced here', files: { ...mergedTree, [RECORD_FILE]: NOT_JSON_TEXT }, kitLine: layoutLines.kitCurrent },
  { label: 'an entry with a moved kit digest: never overlooked', files: composeTreeWithEntry({ kit: digestOf('another kit') }), kitLine: layoutLines.kitCurrent },
  { label: 'an entry with a moved local digest: never overlooked', files: composeTreeWithEntry({ local: digestOf('another local') }), kitLine: layoutLines.kitCurrent },
  { label: 'an entry with a moved effective digest: never overlooked', files: composeTreeWithEntry({ effective: digestOf('another effective') }), kitLine: layoutLines.kitCurrent },
  {
    label: 'the effective file absent under a matching entry: never created as a copy',
    files: { [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_LOCAL_FILE]: LOCAL_TEXT, [RECORD_FILE]: composeLayoutRecord(mergeEntry) }, kitLine: layoutLines.kitCurrent,
  },
  {
    label: 'an edited kit file under an entry recording the edited digest: the template digest, never that of the bytes found',
    files: editUnderItsDigest, kitLine: layoutLines.kitReplaced, writes: KIT_WRITE,
  },
  {
    label: 'a dry run that would replace an edited kit file: the command holds after the real run, never at once',
    files: editUnderItsDigest, dryRun: true, kitLine: layoutLines.kitWouldBeReplaced, isKitUnwritten: true,
  },
  {
    label: 'a local file alone: the kit file seeded, never a copy laid for the absent effective file',
    files: { [LAYOUT_LOCAL_FILE]: LOCAL_TEXT }, kitLine: layoutLines.kitCreated, writes: KIT_WRITE,
  },
  { label: 'the kit file absent: seeded, pending outranking the seed', files: UNRECORDED_TREE, kitLine: layoutLines.kitCreated, writes: KIT_WRITE },
  {
    label: 'a dry run that would seed the kit file: the command holds after the real run, never at once',
    files: UNRECORDED_TREE, dryRun: true, kitLine: layoutLines.kitWouldBeCreated, isKitUnwritten: true,
  },
  {
    label: 'a prior kit file: refreshed, the template digest, never that of the prior',
    files: PRIOR_KIT_TREE, composeDependencies: composePriorCatalog, kitLine: layoutLines.kitRefreshed, writes: KIT_WRITE,
  },
  {
    label: 'a dry run that would refresh the kit file: the command holds after the real run, never at once',
    files: PRIOR_KIT_TREE, composeDependencies: composePriorCatalog, dryRun: true, kitLine: layoutLines.kitWouldBeRefreshed, isKitUnwritten: true,
  },
  {
    label: 'a dry run over a kit file already the template: the command holds at once, never only after the real run',
    files: { [LAYOUT_KIT_FILE]: KIT_TEXT, ...UNRECORDED_TREE }, dryRun: true, kitLine: layoutLines.kitCurrent,
  },
];

const legacyMergeRows = [
  { schema: LEGACY_SCHEMA, effective: MERGED_TEXT, reason: 'never the recorded merge its digests match' },
  { schema: RECORD_SCHEMA, effective: `${KIT_TEXT}\nTests live in test/.\n`, reason: 'never the recorded merge, though it holds with no fates' },
].map(({ schema, effective, reason }) => ({
  label: `a legacy merge in schema ${schema}: ${reason}`,
  files: {
    ...mergedTree,
    [LAYOUT_EFFECTIVE_FILE]: effective,
    [RECORD_FILE]: composeLayoutRecord(composeLegacyEntry(composeEntry({ kit: KIT_TEXT, local: LOCAL_TEXT, effective })), schema),
  },
  kitLine: layoutLines.kitCurrent,
}));

const composeKitTextAfter = ({ files, dryRun }) => ({ [LAYOUT_KIT_FILE]: dryRun ? files[LAYOUT_KIT_FILE] : KIT_TEXT });

const assertPendingRow = ({ kitLine, isKitUnwritten = false, writes = NO_WRITES, ...options }) => {
  const run = runRulesOperation(options);
  assert.deepEqual({ token: run.token, writes: run.writes }, { token: RUN_TOKENS.pending, writes });
  assert.deepEqual(run.readTexts([LAYOUT_KIT_FILE]), composeKitTextAfter(options));
  const mergeLine = composeMergeLine({
    themeName: PROJECT_LAYOUT_THEME_NAME, commandArgument: shellQuoteArg(join(run.kitRoot, RULES_COMMAND_FILE)), projectArgument: shellQuoteArg(run.root),
    kitDigest: digestOf(KIT_TEXT), localDigest: digestOf(LOCAL_TEXT), isKitUnwritten,
  });
  assert.deepEqual(run.lines, [kitLine, mergeLine]);
};

describe(MERGE_SCENARIO, () => {
  for (const { label, kitLine, token, writes, ...options } of recordedMergeRows) {
    it(label, () => {
      const run = runRulesOperation(options);
      assert.deepEqual({ lines: run.lines, token: run.token, writes: run.writes }, { lines: [kitLine, layoutLines.mergeRecorded], token, writes });
      assert.deepEqual(run.readTexts([LAYOUT_KIT_FILE]), composeKitTextAfter(options));
    });
  }

  for (const row of pendingRows) it(`pending: ${row.label}`, () => assertPendingRow(row));

  it(TEMPORARY_FILE_CASE, () => {
    const run = runRulesOperation({ files: UNRECORDED_TREE, composeDependencies: composeStuckTemporaryFile(LAYOUT_KIT_FILE) });
    assert.deepEqual(run.lines.filter((line) => !line.startsWith(MERGE_LINE_LEAD)), [layoutLines.kitCreated, composeTemporaryFileNote(run.root, LAYOUT_KIT_FILE)]);
  });
});

const recordProvedMerge = (root) => {
  const answer = runRulesCommand([
    '--record', '--theme', PROJECT_LAYOUT_THEME_NAME, '--kit', digestOf(KIT_TEXT), '--local', digestOf(LOCAL_TEXT), '--effective', digestOf(MERGED_TEXT),
    '--cwd', root, ...MERGED_FATES.flatMap((fate) => ['--fate', fate]),
  ]);
  assert.equal(answer.code, SUCCESS_EXIT, answer.stderr);
};

describe(LEGACY_SCENARIO, () => {
  it(LEGACY_COPY_CASE, () => {
    const legacyRecord = composeLayoutRecord(composeLegacyEntry(composeEntry({ kit: KIT_TEXT, effective: KIT_TEXT })), LEGACY_SCHEMA);
    const run = runRulesOperation({ files: { ...currentTree, [RECORD_FILE]: legacyRecord } });
    assert.deepEqual({ token: run.token, writes: run.writes }, { token: RUN_TOKENS.alreadyCurrent, writes: NO_WRITES });
  });

  for (const row of legacyMergeRows) it(row.label, () => assertPendingRow(row));

  it(LEGACY_CARRIED_CASE, () => {
    const engine = makeEngine({ lens: false });
    const legacyEntry = composeLegacyEntry(composeEntry({ kit: 'lens kit', effective: 'lens kit' }));
    const run = runRulesOperation({
      files: { [RECORD_FILE]: composeRecordText({ [LENS_THEME_NAME]: legacyEntry }, LEGACY_SCHEMA) },
      composeDependencies: () => ({ themes: findThemes([PROJECT_LAYOUT_THEME_NAME, LENS_THEME_NAME]), env: engine.env, home: engine.home }),
    });
    const themes = { [LENS_THEME_NAME]: legacyEntry, [PROJECT_LAYOUT_THEME_NAME]: composeEntry({ kit: KIT_TEXT, effective: KIT_TEXT }) };
    assert.deepEqual({ token: run.token, ...run.readTexts([RECORD_FILE]) }, { token: RUN_TOKENS.seeded, [RECORD_FILE]: composeRecordText(themes) });
  });

  it(RECORDED_CASE, () => {
    const run = runRulesOperation({ files: composeTreeWithEntry({ fates: [] }), prepare: recordProvedMerge });
    assert.deepEqual({ token: run.token, writes: run.writes }, { token: RUN_TOKENS.alreadyCurrent, writes: NO_WRITES });
    assert.deepEqual(checkRules(run.root, { themes: ONE_THEME }).map(({ verdict }) => verdict), ['current']);
  });
});
