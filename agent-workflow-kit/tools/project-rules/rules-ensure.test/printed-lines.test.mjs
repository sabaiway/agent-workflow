// A direct call of each export of rules-ensure-lines.mjs, the one module that words the op rules.
// Contract: docs/ai/specs/kit/project-rules/rules-ensure.md.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { INSTALL, LENS_FILE } from '../../inject-methodology.test/engine-harness.test.mjs';
import {
  CORE_RULES_THEME_NAME, DERIVED_PATHS, LAYOUT_EFFECTIVE_FILE, LAYOUT_KIT_FILE, LENS_THEME_NAME, ONE_THEME, PROJECT_LAYOUT_THEME_NAME, RECORD_FILE, requireExport,
} from '../rules-harness.test.mjs';
import {
  DIRECTORY_REASON, NOTHING_LANDED, NOT_JSON_REASON, RULES_COMMAND_FILE, rulesDirectory, composeExpectedLines, composeKitTemplateErrorText, composeLandedNote,
  composeLinkedDirectoryReason, composeMergeLine, composeReadErrorText, composeRefusedWriteText, composeSeedRaceText, composeUnvouchedRecordText, composeWrongNodeText, layoutLines,
} from './harness.test.mjs';

const THEME_LINES_SCENARIO = 'spec:project-rules/S20 composeThemeLines prints one theme\'s lines, its merge-needed line saying that the merged file takes the frontmatter of that theme\'s own kit file, with a higher maxLines where the merged rules need more lines';
const UNSUPPLIED_SCENARIO = 'spec:project-rules/S29 composeUnsuppliedLine names a theme no installed engine supplies by what stands at its kit path';
const SURVEY_TEXT_SCENARIO = 'spec:project-rules/S18 composeTemplateFailureText and composePathFailureText word each failed read of the survey';
const WRITE_TEXT_SCENARIO = 'spec:project-rules/S21 composeWriteFailureText words each failed write with the files already written';
const LINES_MODULE = './rules-ensure-lines.mjs';
const KIT_ROOT = "/opt/the user's kit";
const QUOTED_COMMAND = `'/opt/the user'\\''s kit/${RULES_COMMAND_FILE}'`;
const PROJECT_ROOT = "/home/a user's/project";
const QUOTED_PROJECT_ROOT = "'/home/a user'\\''s/project'";
const TEMPLATE_DIGEST = 'the-template-digest';
const LOCAL_DIGEST = 'the-local-digest';
const MESSAGE = 'the disk is full';

const coreRulesLines = composeExpectedLines(CORE_RULES_THEME_NAME);
const composeCopyDestination = (effectiveState, recordWrite = true) => ({ mode: 'copy', effectiveState, recordWrite });
const PENDING_DESTINATION = Object.freeze({ mode: 'pending', localDigest: LOCAL_DIGEST });
const composeExpectedMergeLine = (themeName, isKitUnwritten = false) => composeMergeLine({
  themeName, commandArgument: QUOTED_COMMAND, projectArgument: QUOTED_PROJECT_ROOT, kitDigest: TEMPLATE_DIGEST, localDigest: LOCAL_DIGEST, isKitUnwritten,
});

const themeLineRows = [
  {
    label: 'every file absent and written: created, never rebuilt',
    kitState: 'absent', destination: composeCopyDestination('absent'), fates: { kit: 'written', effective: 'written', record: 'written' },
    lines: [layoutLines.kitCreated, layoutLines.copyCreated, layoutLines.recordWritten],
  },
  {
    label: 'both seeds stood: never called created',
    kitState: 'absent', destination: composeCopyDestination('absent'), fates: { kit: 'stood', effective: 'stood', record: 'written' },
    lines: [layoutLines.kitStood, layoutLines.copyStood, layoutLines.recordWritten],
  },
  {
    label: 'every file absent on a dry run: would be created, never said done',
    kitState: 'absent', destination: composeCopyDestination('absent'), fates: { kit: 'would', effective: 'would', record: 'would' },
    lines: [layoutLines.kitWouldBeCreated, layoutLines.copyWouldBeCreated, layoutLines.recordWouldBeWritten],
  },
  {
    label: 'nothing to write: never a claim of a write',
    kitState: 'current', destination: composeCopyDestination('current', false), fates: {},
    lines: [layoutLines.kitCurrent, layoutLines.copyCurrent, layoutLines.recordCurrent],
  },
  {
    label: 'a prior refreshed and a stale copy rebuilt: never a dropped edit',
    kitState: 'prior', destination: composeCopyDestination('stale'), fates: { kit: 'written', effective: 'written', record: 'written' },
    lines: [layoutLines.kitRefreshed, layoutLines.copyRebuilt, layoutLines.recordWritten],
  },
  {
    label: 'a prior and a stale copy on a dry run: would be refreshed and rebuilt, never said done',
    kitState: 'prior', destination: composeCopyDestination('stale'), fates: { kit: 'would', effective: 'would', record: 'would' },
    lines: [layoutLines.kitWouldBeRefreshed, layoutLines.copyWouldBeRebuilt, layoutLines.recordWouldBeWritten],
  },
  {
    label: 'a differing kit file replaced and an edited copy rebuilt: the local file and the dropped edit named, never a silent rebuild',
    kitState: 'other', destination: composeCopyDestination('edited'), fates: { kit: 'written', effective: 'written', record: 'written' },
    lines: [layoutLines.kitReplaced, layoutLines.editDropped, layoutLines.recordWritten],
  },
  {
    label: 'a differing kit file and an edited copy on a dry run: the edit it would drop named, never said dropped',
    kitState: 'other', destination: composeCopyDestination('edited'), fates: { kit: 'would', effective: 'would', record: 'would' },
    lines: [layoutLines.kitWouldBeReplaced, layoutLines.editWouldBeDropped, layoutLines.recordWouldBeWritten],
  },
  {
    label: 'an unreadable record replaced: its reason named, never a plain record line',
    kitState: 'current', destination: composeCopyDestination('current'), fates: { record: 'written' }, unreadableReason: NOT_JSON_REASON,
    lines: [layoutLines.kitCurrent, layoutLines.copyCurrent, layoutLines.unreadableRecordReplaced],
  },
  {
    label: 'an unreadable record on a dry run: would be replaced, its reason named, never said done',
    kitState: 'current', destination: composeCopyDestination('current'), fates: { record: 'would' }, unreadableReason: NOT_JSON_REASON,
    lines: [layoutLines.kitCurrent, layoutLines.copyCurrent, layoutLines.unreadableRecordWouldBeReplaced],
  },
  {
    label: 'a recorded merge: never a merge to do',
    kitState: 'current', destination: { mode: 'merged' }, fates: {},
    lines: [layoutLines.kitCurrent, layoutLines.mergeRecorded],
  },
  {
    label: 'a pending merge after the kit seed landed: its command holds at once, never only after another run',
    kitState: 'absent', destination: PENDING_DESTINATION, fates: { kit: 'written' },
    lines: [layoutLines.kitCreated, composeExpectedMergeLine(PROJECT_LAYOUT_THEME_NAME)],
  },
  {
    label: 'a pending merge on a dry run that would seed the kit file: its command holds once the real run has written it, never at once',
    kitState: 'absent', destination: PENDING_DESTINATION, fates: { kit: 'would' },
    lines: [layoutLines.kitWouldBeCreated, composeExpectedMergeLine(PROJECT_LAYOUT_THEME_NAME, true)],
  },
  {
    label: 'a pending merge of code-rules: its own paths and theme, never those of another theme',
    themeName: CORE_RULES_THEME_NAME, kitState: 'current', destination: PENDING_DESTINATION, fates: {},
    lines: [coreRulesLines.kitCurrent, composeExpectedMergeLine(CORE_RULES_THEME_NAME)],
  },
];

describe(THEME_LINES_SCENARIO, () => {
  for (const { label, themeName = PROJECT_LAYOUT_THEME_NAME, kitState, destination, fates, unreadableReason, lines } of themeLineRows) {
    it(label, async () => {
      const composeThemeLines = await requireExport(LINES_MODULE, 'composeThemeLines');
      const { kit, local, effective } = DERIVED_PATHS[themeName];
      const plan = { name: themeName, paths: { kit, local, effective }, kitState, templateDigest: TEMPLATE_DIGEST, destination };
      assert.deepEqual(composeThemeLines({ plan, fates, kitRoot: KIT_ROOT, cwd: PROJECT_ROOT, unreadableReason }), lines);
    });
  }
});

const { kit: lensKitPath } = DERIVED_PATHS[LENS_THEME_NAME];
const UNSUPPLIED_ROWS = [
  { label: 'an absent kit file: not laid, never said to stand', isKitAbsent: true, fate: 'not laid' },
  { label: 'a kit file standing: left as it is, never said to be missing', isKitAbsent: false, fate: 'left as it is' },
];

describe(UNSUPPLIED_SCENARIO, () => {
  for (const { label, isKitAbsent, fate } of UNSUPPLIED_ROWS) {
    it(label, async () => {
      const composeUnsuppliedLine = await requireExport(LINES_MODULE, 'composeUnsuppliedLine');
      const line = `${lensKitPath}: ${fate} — no installed engine supplies the lens rules theme; install or refresh it with ${INSTALL}`;
      assert.equal(composeUnsuppliedLine({ themeName: LENS_THEME_NAME, kitPath: lensKitPath, isKitAbsent }), line);
    });
  }
});

const [{ template: layoutTemplate }] = ONE_THEME;
const linkedDirectoryReason = composeLinkedDirectoryReason(rulesDirectory);
const surveyTextRows = [
  {
    label: 'a template of the kit: the kit to reinstall named, never the engine',
    exportName: 'composeTemplateFailureText', input: { kitPath: LAYOUT_KIT_FILE, template: layoutTemplate, home: 'kit', message: MESSAGE },
    text: composeKitTemplateErrorText({ kitPath: LAYOUT_KIT_FILE, template: layoutTemplate, message: MESSAGE }),
  },
  {
    label: 'a template of the engine: the engine named, never the kit to reinstall',
    exportName: 'composeTemplateFailureText', input: { kitPath: lensKitPath, template: LENS_FILE, home: 'engine', message: MESSAGE },
    text: `${lensKitPath}: the installed engine's template ${LENS_FILE} could not be read, so nothing was written — ${MESSAGE}`,
  },
  {
    label: 'a foreign directory on the path: the reader\'s own words, never a node kind',
    exportName: 'composePathFailureText', input: { path: LAYOUT_KIT_FILE, read: { outcome: 'foreign', code: linkedDirectoryReason } },
    text: composeWrongNodeText(LAYOUT_KIT_FILE, linkedDirectoryReason),
  },
  {
    label: 'a foreign node at the path: its kind named, never undefined',
    exportName: 'composePathFailureText', input: { path: LAYOUT_KIT_FILE, read: { outcome: 'foreign', className: 'directory' } },
    text: composeWrongNodeText(LAYOUT_KIT_FILE, DIRECTORY_REASON),
  },
  {
    label: 'an error read with a code: the code named, never the bare outcome',
    exportName: 'composePathFailureText', input: { path: RECORD_FILE, read: { outcome: 'error', code: 'EIO' } }, text: composeReadErrorText(RECORD_FILE, 'EIO'),
  },
  {
    label: 'a failed read with no code: its outcome named, never undefined',
    exportName: 'composePathFailureText', input: { path: RECORD_FILE, read: { outcome: 'error' } }, text: composeReadErrorText(RECORD_FILE, 'error'),
  },
];

const KIT_MOVED_MESSAGE = 'the kit file moved';
const writeTextRows = [
  {
    label: 'a refused write with nothing before it: never an empty list of files',
    input: { path: LAYOUT_KIT_FILE, failure: { kind: 'refused', message: MESSAGE }, written: [] }, text: composeRefusedWriteText({ path: LAYOUT_KIT_FILE, message: MESSAGE, landedNote: NOTHING_LANDED }),
  },
  {
    label: 'a seed that met other bytes: the race named, never a refusal',
    input: { path: LAYOUT_EFFECTIVE_FILE, failure: { kind: 'seed-race' }, written: [LAYOUT_KIT_FILE] },
    text: composeSeedRaceText(LAYOUT_EFFECTIVE_FILE, composeLandedNote([LAYOUT_KIT_FILE])),
  },
  {
    label: 'a refused record: the condition and its message named, never a refused write',
    input: { path: RECORD_FILE, failure: { kind: 'record-refused', condition: 'kit-moved', message: KIT_MOVED_MESSAGE }, written: [] },
    text: composeUnvouchedRecordText(`kit-moved: ${KIT_MOVED_MESSAGE}`, NOTHING_LANDED),
  },
].map((row) => ({ exportName: 'composeWriteFailureText', ...row }));

const assertComposedText = async ({ exportName, input, text }) => {
  const composeText = await requireExport(LINES_MODULE, exportName);
  assert.equal(composeText(input), text);
};

describe(SURVEY_TEXT_SCENARIO, () => {
  for (const row of surveyTextRows) it(row.label, () => assertComposedText(row));
});

describe(WRITE_TEXT_SCENARIO, () => {
  for (const row of writeTextRows) it(row.label, () => assertComposedText(row));
});
