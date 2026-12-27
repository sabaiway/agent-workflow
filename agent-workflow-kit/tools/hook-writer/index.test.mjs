import assert from 'node:assert/strict';
import {
  existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, symlinkSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { LINE_FEED, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { makeHookProject, plantFileLink, readProjectTree } from '../../../scripts/testing/repository-builders/index.mjs';
import { CLAUDE_DIR, SETTINGS } from '../../references/scripts/shared/index.mjs';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { EXPECTED_WORKFLOW_VERSION } from '../velocity-profile.mjs';

const ROOT = '/projects/sample';
const HOOK = '.claude/hooks/sample-kit-hook.mjs';
const BUNDLE = 'kit/sample-kit-hook.mjs';
const BUNDLE_TEXT = 'export const sample = 1;\n';
const OLDER_TEXT = 'older body\n';
const FOREIGN_FILE = 'foreign.mjs';
const FOREIGN_TEXT = 'foreign bytes\n';
const LATE_TEXT = 'late bytes\n';
const STALE_STAMP = '0.0.0';
const RECURSIVE_OPTIONS = Object.freeze({ recursive: true });

const EVENT = 'PostToolUse';
const COMMAND_HOOK_TYPE = 'command';
const COMMAND = 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/sample-kit-hook.mjs"';
const ENTRY = Object.freeze({ matcher: 'Write', hooks: Object.freeze([Object.freeze({ type: COMMAND_HOOK_TYPE, command: COMMAND })]) });
const FOREIGN_COMMAND_HOOK = Object.freeze({ type: COMMAND_HOOK_TYPE, command: 'echo foreign' });
const FOREIGN_PRE_TOOL_USE_ENTRY = Object.freeze({ matcher: 'Bash', hooks: Object.freeze([FOREIGN_COMMAND_HOOK]) });
const FOREIGN_EVENT_ENTRY = Object.freeze({ matcher: 'foreign', hooks: Object.freeze([FOREIGN_COMMAND_HOOK]) });
const PERMISSIONS = Object.freeze({ allow: Object.freeze(['Read']), defaultMode: 'default' });
const BYPASS_PERMISSIONS = Object.freeze({ defaultMode: 'bypassPermissions' });
const UNKNOWN_PERMISSIONS = Object.freeze({ defaultMode: 'unknownMode' });
const UNWIRED_SETTINGS = Object.freeze({
  hooks: Object.freeze({ PreToolUse: Object.freeze([FOREIGN_PRE_TOOL_USE_ENTRY]), [EVENT]: Object.freeze([FOREIGN_EVENT_ENTRY]) }),
  permissions: PERMISSIONS,
});
const WIRED_SETTINGS = Object.freeze({
  hooks: Object.freeze({ PreToolUse: Object.freeze([FOREIGN_PRE_TOOL_USE_ENTRY]), [EVENT]: Object.freeze([FOREIGN_EVENT_ENTRY, ENTRY]) }),
  permissions: PERMISSIONS,
});
const ENTRY_ALONE_SETTINGS = Object.freeze({ hooks: Object.freeze({ [EVENT]: Object.freeze([ENTRY]) }) });

const CREATE = 'create';
const REPLACE = 'replace';
const KEEP = 'keep';
const NO_HOOKS = 'no-hooks';
const NO_EVENT = 'no-event';
const APPEND = 'append';

const TITLE = 'sample kit hook';
const COMMAND_NOTE = 'command: the sample note';
const RELOAD = 'the sample hook runs from the next file write';
const MERGE_WORDING = 'the sample entry after the standing ones';
const BYPASS_REASON = 'refusing to wire the sample hook beside it';
const TRUST_POSTURE = 'trust posture: the sample hook reads nothing and approves nothing.';
const NOTHING_TO_CHANGE = 'nothing to change: the sample kit hook is placed, current and wired';
const LINES = Object.freeze({
  title: TITLE,
  commandNote: COMMAND_NOTE,
  reload: RELOAD,
  merge: Object.freeze({ [APPEND]: MERGE_WORDING }),
  bypassReason: BYPASS_REASON,
  trustPosture: TRUST_POSTURE,
  nothingToChange: NOTHING_TO_CHANGE,
});

const STAMP_REFUSAL = Object.freeze({
  code: 'GATE_HOOK_STAMP',
  message: `[agent-workflow-kit] not a deployed agent-workflow project at lineage ${EXPECTED_WORKFLOW_VERSION} (found ${STALE_STAMP}) — run init/upgrade first`,
});
const MALFORMED_REFUSAL = Object.freeze({
  code: 'GATE_HOOK_MALFORMED',
  message: `[agent-workflow-kit] .claude/settings.json: "hooks.${EVENT}" must be an array`,
});
const LINK_REFUSAL = Object.freeze({
  code: 'GATE_HOOK_SYMLINK',
  message: `[agent-workflow-kit] ${HOOK} exists but is not a regular file — refusing to touch it`,
});
const LATE_CHANGE_REFUSAL = Object.freeze({
  code: 'GATE_HOOK_SYMLINK',
  message: `[agent-workflow-kit] ${HOOK} changed before the write — refusing to write through it (no settings change made); re-run`,
});
const DIVERGED_REFUSAL = Object.freeze({
  code: 'GATE_HOOK_DIVERGED',
  message: `[agent-workflow-kit] ${HOOK} changed after placement — refusing to wire an unknown script as a ${EVENT} hook (no settings change made); re-run`,
});
const BYPASS_REFUSAL = Object.freeze({
  code: 'GATE_HOOK_UNSAFE_MODE',
  message: `[agent-workflow-kit] bypassPermissions appears in Claude settings - ${BYPASS_REASON} (.claude/settings.json: "bypassPermissions")`,
});
const UNKNOWN_MODE_REFUSAL = Object.freeze({
  code: 'GATE_HOOK_UNSAFE_MODE',
  message: '[agent-workflow-kit] an unsafe or unknown permissions.defaultMode is present in Claude settings - accepted modes: default, acceptEdits, plan (.claude/settings.local.json: "unknownMode")',
});

const PLACEMENT_ROWS = Object.freeze([
  { name: 'absent, left out by an apply that only replaces', writes: [HOOK], facts: { placement: CREATE, placePlanned: true } },
  { name: 'differing, kept by a look at its presence alone', hook: OLDER_TEXT, writes: [HOOK], facts: { placement: REPLACE, placePlanned: true } },
  { name: 'current, written again by an apply that always writes', hook: BUNDLE_TEXT, writes: [], facts: { placement: KEEP, placePlanned: false } },
]);
const WIRING_ROWS = Object.freeze([
  {
    name: 'wired in neither file, its foreign neighbours dropped by a replaced array',
    project: { settings: UNWIRED_SETTINGS },
    writes: [SETTINGS],
    settingsAfter: WIRED_SETTINGS,
    facts: { mergePlanned: true },
  },
  {
    name: 'wired in the project file, doubled by an apply that always merges',
    project: { settings: WIRED_SETTINGS },
    writes: [],
    settingsAfter: WIRED_SETTINGS,
    facts: { mergePlanned: false, wiredInProject: true },
  },
  {
    name: 'wired in the local file alone, missed by a look at the project file alone',
    project: { settings: UNWIRED_SETTINGS, local: ENTRY_ALONE_SETTINGS },
    writes: [],
    settingsAfter: UNWIRED_SETTINGS,
    facts: { mergePlanned: false, wiredInLocal: true },
  },
]);
const placementAndWiringRows = PLACEMENT_ROWS.flatMap((placement) => WIRING_ROWS.map((wiring) => ({ placement, wiring })));

const UNSAFE_MODE_ROWS = Object.freeze([
  {
    name: 'the bypass mode in the project file, reported by wrong code without the reason of the description',
    project: { settings: { permissions: BYPASS_PERMISSIONS } },
    error: BYPASS_REFUSAL,
    settingsAfter: { permissions: BYPASS_PERMISSIONS, ...ENTRY_ALONE_SETTINGS },
  },
  {
    name: 'an unknown mode in the local file, missed by a look at the project file alone',
    project: { local: { permissions: UNKNOWN_PERMISSIONS } },
    error: UNKNOWN_MODE_REFUSAL,
    settingsAfter: ENTRY_ALONE_SETTINGS,
  },
]);

const loadDoor = () => import('./index.mjs');
const readSource = (relativePath) => readFileSync(new URL(relativePath, import.meta.url), TEXT_ENCODING);
const leaveAlone = () => undefined;

const makeProject = (context, options) => {
  const root = makeHookProject(context, { hookLocation: HOOK, ...options });
  writeFixtureText(root, { relativePath: BUNDLE, text: BUNDLE_TEXT });
  return root;
};
const runsSampleCommand = ({ command }) => command === COMMAND;
const isSampleWired = (settings) => settings?.hooks?.[EVENT]?.some(({ hooks }) => hooks.some(runsSampleCommand)) === true;
const describeSampleHook = (root, overrides = {}) => Object.freeze({
  hookFile: HOOK,
  bundlePath: join(root, BUNDLE),
  event: EVENT,
  entry: ENTRY,
  isWired: isSampleWired,
  refusesUnsafeModes: true,
  lines: LINES,
  ...overrides,
});

const composeSettingsAnswer = (settings) => (settings === undefined
  ? { present: false }
  : { present: true, data: settings, eol: LINE_FEED });
const composeOutcome = ({ root, settings, local, ...facts }) => ({
  wrote: false,
  dryRun: true,
  placement: CREATE,
  placePlanned: true,
  mergePlanned: true,
  mergeCase: APPEND,
  wiredInProject: false,
  wiredInLocal: false,
  stamp: EXPECTED_WORKFLOW_VERSION,
  stampOk: true,
  projectDir: root,
  bundleContent: BUNDLE_TEXT,
  projectSettings: composeSettingsAnswer(settings),
  localSettings: composeSettingsAnswer(local),
  ...facts,
});
const composeDryReport = ({ hookFile, wording }) => [
  `agent-workflow ${TITLE} — DRY RUN (no changes; re-run with --apply)`,
  `  - ${hookFile}: would place`,
  `  - .claude/settings.json: would add ${wording}`,
  `  ${COMMAND_NOTE}`,
  TRUST_POSTURE,
].join(LINE_FEED);
const composeAppliedReport = ({ hookFile, wording }) => [
  `agent-workflow ${TITLE} — APPLY`,
  `  - ${hookFile}: placed`,
  `  - .claude/settings.json: added ${wording}`,
  `  ${COMMAND_NOTE}`,
  TRUST_POSTURE,
  `settings hot-reload: ${RELOAD} — no session restart needed.`,
].join(LINE_FEED);

const dropIdentity = ({ name, link, bytes, children }) => ({
  name, link, text: bytes?.toString(TEXT_ENCODING), children: children?.map(dropIdentity),
});
const readProjectContents = (root) => readProjectTree(root).map(dropIdentity);
const readSettingsEntry = (root) => readProjectTree(join(root, CLAUDE_DIR)).find(({ name }) => name === basename(SETTINGS));
const readStandingEntry = (path) => (lstatSync(path).isSymbolicLink()
  ? { link: readlinkSync(path) }
  : { text: readFileSync(path, TEXT_ENCODING) });

const recordWrites = ({ beforeWrite = leaveAlone, afterWrite = leaveAlone } = {}) => {
  const paths = [];
  const writeFile = (path, ...details) => {
    paths.push(path);
    beforeWrite(path);
    writeFileSync(path, ...details);
    afterWrite(path);
  };
  return { paths, writeFile };
};

const refusalRows = [
  { name: 'a malformed event shape, replaced by a merge that never looks', project: { settings: { hooks: { [EVENT]: {} } } }, error: MALFORMED_REFUSAL },
  { name: 'a link at the hook path, written through by a plain write', prepare: (root) => plantFileLink(root, HOOK), error: LINK_REFUSAL },
  ...UNSAFE_MODE_ROWS,
];

const replaceByLink = ({ hookPath, foreignPath }) => {
  unlinkSync(hookPath);
  symlinkSync(foreignPath, hookPath);
};
const replaceByForeignText = ({ hookPath }) => writeFileSync(hookPath, FOREIGN_TEXT);
const layLateFile = ({ hookPath }) => {
  mkdirSync(dirname(hookPath), RECURSIVE_OPTIONS);
  writeFileSync(hookPath, LATE_TEXT);
};
const claimHookPresent = ({ hookPath }) => ({ exists: (path) => path === hookPath || existsSync(path) });
const answerLink = ({ foreignPath }) => ({ link: foreignPath });
const disturbedRows = [
  {
    name: 'a differing file swapped for a link before its write, followed by a plain open',
    hook: OLDER_TEXT,
    disturbBefore: replaceByLink,
    error: LATE_CHANGE_REFUSAL,
    composeStanding: answerLink,
  },
  {
    name: 'a file an earlier look saw, gone when judged and back before the write, written over where that look decides',
    composeSeams: claimHookPresent,
    disturbBefore: layLateFile,
    error: LATE_CHANGE_REFUSAL,
    composeStanding: () => ({ text: LATE_TEXT }),
  },
  {
    name: 'a placed file swapped for a link after its write, wired by an apply that never looks again',
    disturbAfter: replaceByLink,
    error: LINK_REFUSAL,
    composeStanding: answerLink,
  },
  {
    name: 'a placed file swapped for other bytes after its write, wired by a second look at its kind alone',
    disturbAfter: replaceByForeignText,
    error: DIVERGED_REFUSAL,
    composeStanding: () => ({ text: FOREIGN_TEXT }),
  },
];

describe('spec:hook-writer/S1 a description\'s dry run plans exactly what its apply writes', () => {
  const contentsByWiring = new Map(WIRING_ROWS.map((wiring) => {
    const expectedRoot = makeProject({ after }, { ...wiring.project, settings: wiring.settingsAfter, hook: BUNDLE_TEXT });
    return [wiring, readProjectContents(expectedRoot)];
  }));
  for (const { placement, wiring } of placementAndWiringRows) {
    it(`the hook file ${placement.name}; the entry ${wiring.name}`, async (context) => {
      const { writeKitHook } = await loadDoor();
      const root = makeProject(context, { ...wiring.project, hook: placement.hook });
      const hook = describeSampleHook(root);
      const before = readProjectTree(root);
      const writes = [...placement.writes, ...wiring.writes];
      const planned = composeOutcome({ root, ...wiring.project, ...placement.facts, ...wiring.facts });
      assert.deepEqual(writeKitHook(hook, { cwd: root, dryRun: true }), planned);
      assert.deepEqual(readProjectTree(root), before);
      const { paths, writeFile } = recordWrites();
      const applied = writeKitHook(hook, { cwd: root, dryRun: false }, { writeFile });
      assert.deepEqual(applied, { ...planned, dryRun: false, wrote: writes.length > 0 });
      assert.deepEqual(paths, writes.map((path) => join(root, path)));
      assert.deepEqual(readProjectContents(root), contentsByWiring.get(wiring));
    });
  }

  it('formatKitHookResult prints the description\'s own lines for a dry run, given a merge wording of the formatter\'s own by wrong code', async () => {
    const { formatKitHookResult } = await loadDoor();
    const outcome = composeOutcome({ root: ROOT, settings: UNWIRED_SETTINGS });
    const report = composeDryReport({ hookFile: HOOK, wording: MERGE_WORDING });
    assert.equal(formatKitHookResult(describeSampleHook(ROOT), outcome), report);
  });

  it('formatKitHookResult prints the one line for nothing to change over a hook placed, current and wired, for the dry run too and not for the apply alone', async () => {
    const { formatKitHookResult } = await loadDoor();
    const outcome = composeOutcome({ root: ROOT, settings: WIRED_SETTINGS, placement: KEEP, placePlanned: false, mergePlanned: false, wiredInProject: true });
    const reports = [true, false].map((dryRun) => formatKitHookResult(describeSampleHook(ROOT), { ...outcome, dryRun }));
    assert.deepEqual(reports, [NOTHING_TO_CHANGE, NOTHING_TO_CHANGE]);
  });
});

describe('spec:hook-writer/S2 the apply stops before any write, with gate-hook\'s error codes', () => {
  it('a stamp behind the head, reported by the dry run, stops the apply, which wrong code would leave to the report', async (context) => {
    const { writeKitHook } = await loadDoor();
    const root = makeProject(context, { settings: UNWIRED_SETTINGS, stamp: STALE_STAMP });
    const hook = describeSampleHook(root);
    const before = readProjectTree(root);
    const planned = composeOutcome({ root, settings: UNWIRED_SETTINGS, stamp: STALE_STAMP, stampOk: false });
    assert.deepEqual(writeKitHook(hook, { cwd: root, dryRun: true }), planned);
    assert.throws(() => writeKitHook(hook, { cwd: root, dryRun: false }), STAMP_REFUSAL);
    assert.deepEqual(readProjectTree(root), before);
  });

  for (const { name, project, prepare = leaveAlone, error } of refusalRows) {
    it(`the dry run and the apply refuse and write nothing: ${name}`, async (context) => {
      const { writeKitHook } = await loadDoor();
      const root = makeProject(context, project);
      prepare(root);
      const before = readProjectTree(root);
      for (const dryRun of [true, false]) {
        assert.throws(() => writeKitHook(describeSampleHook(root), { cwd: root, dryRun }), error);
        assert.deepEqual(readProjectTree(root), before);
      }
    });
  }

  for (const { name, project, settingsAfter } of UNSAFE_MODE_ROWS) {
    it(`a description that applies no unsafe-mode refusal installs, stopped by a refusal that ignores the description: ${name}`, async (context) => {
      const { writeKitHook } = await loadDoor();
      const root = makeProject(context, project);
      const hook = describeSampleHook(root, { refusesUnsafeModes: false });
      assert.deepEqual(writeKitHook(hook, { cwd: root, dryRun: true }), composeOutcome({ root, ...project, mergeCase: NO_HOOKS }));
      writeKitHook(hook, { cwd: root, dryRun: false });
      const expectedRoot = makeProject(context, { ...project, settings: settingsAfter, hook: BUNDLE_TEXT });
      assert.deepEqual(readProjectContents(root), readProjectContents(expectedRoot));
    });
  }

  for (const row of disturbedRows) {
    it(`the apply refuses and leaves the settings untouched: ${row.name}`, async (context) => {
      const { disturbBefore = leaveAlone, disturbAfter = leaveAlone, composeSeams = leaveAlone } = row;
      const { writeKitHook } = await loadDoor();
      const root = makeProject(context, { settings: UNWIRED_SETTINGS, hook: row.hook });
      const places = { hookPath: join(root, HOOK), foreignPath: join(root, FOREIGN_FILE) };
      writeFileSync(places.foreignPath, FOREIGN_TEXT);
      const settingsBefore = readSettingsEntry(root);
      const { paths, writeFile } = recordWrites({
        beforeWrite: (path) => path === places.hookPath && disturbBefore(places),
        afterWrite: (path) => path === places.hookPath && disturbAfter(places),
      });
      const dependencies = { ...composeSeams(places), writeFile };
      assert.throws(() => writeKitHook(describeSampleHook(root), { cwd: root, dryRun: false }, dependencies), row.error);
      assert.deepEqual(paths, [places.hookPath]);
      assert.deepEqual(readStandingEntry(places.hookPath), row.composeStanding(places));
      assert.deepEqual(readSettingsEntry(root), settingsBefore);
      assert.equal(readFileSync(places.foreignPath, TEXT_ENCODING), FOREIGN_TEXT);
    });
  }
});

const DOOR_NAMES = Object.freeze([
  'POST_TOOL_USE_EVENT', 'describeKitHook', 'formatKitHookResult', 'mergeHookEntryInto', 'runHookWriterCommand', 'writeKitHook',
]);
const REFUSAL_NAMES = Object.freeze(['assertSafeModes', 'assertStampCurrent']);
const GATE_HOOK_IMPORT = /import\s*\{([^{}]*)\}\s*from\s*['"]\.\.\/gate-hook\.mjs['"]/gu;

describe('spec:hook-writer/S3 the door exports exactly its six names and imports the two refusals from gate-hook.mjs', () => {
  it('the door exports exactly its six names, a former or a private one among them by wrong code', async () => {
    assert.deepEqual(Object.keys(await loadDoor()).sort(), DOOR_NAMES);
  });

  it('the door imports the two refusals from gate-hook.mjs by name, a refusal restated in place of its import by wrong code', () => {
    const importedNames = [...readSource('./index.mjs').matchAll(GATE_HOOK_IMPORT)].flatMap(([, names]) => names.split(',').map((name) => name.trim()));
    assert.deepEqual(REFUSAL_NAMES.filter((name) => !importedNames.includes(name)), []);
  });
});

const BUNDLED_HOOK = '.claude/hooks/state-block-guard.mjs';
const BUNDLED_HOOK_SOURCE = '../../references/hooks/state-block-guard.mjs';
const BUNDLED_EVENT = 'PreCompact';
const BUNDLED_MATCHER = 'manual';
const BUNDLED_COMMAND = 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/state-block-guard.mjs" --sample';
const BUNDLED_COMMAND_HOOK = Object.freeze({ type: COMMAND_HOOK_TYPE, command: BUNDLED_COMMAND });
const BUNDLED_ENTRY = Object.freeze({ matcher: BUNDLED_MATCHER, hooks: Object.freeze([BUNDLED_COMMAND_HOOK]) });
const BUNDLED_WORDING = 'the PreCompact key beside the existing hooks';
const BUNDLED_LINES = Object.freeze({
  title: TITLE, commandNote: COMMAND_NOTE, reload: RELOAD, trustPosture: TRUST_POSTURE, nothingToChange: NOTHING_TO_CHANGE,
});
const BYPASS_SETTINGS = Object.freeze({
  permissions: BYPASS_PERMISSIONS, hooks: Object.freeze({ PreToolUse: Object.freeze([FOREIGN_PRE_TOOL_USE_ENTRY]) }),
});
const BYPASS_WIRED_SETTINGS = Object.freeze({
  permissions: BYPASS_PERMISSIONS,
  hooks: Object.freeze({ PreToolUse: Object.freeze([FOREIGN_PRE_TOOL_USE_ENTRY]), [BUNDLED_EVENT]: Object.freeze([BUNDLED_ENTRY]) }),
});

const composeBundledEventSettings = (entry) => ({ hooks: { [BUNDLED_EVENT]: [entry] } });
const predicateRows = [
  {
    name: 'the command beside a foreign one in a second entry, missed by a look at the first of each',
    settings: { hooks: { [BUNDLED_EVENT]: [FOREIGN_PRE_TOOL_USE_ENTRY, { matcher: BUNDLED_MATCHER, hooks: [FOREIGN_COMMAND_HOOK, BUNDLED_COMMAND_HOOK] }] } },
    wired: true,
  },
  {
    name: 'another matcher that holds the word, taken by a partial match',
    settings: composeBundledEventSettings({ matcher: `${BUNDLED_MATCHER}|auto`, hooks: [BUNDLED_COMMAND_HOOK] }),
    wired: false,
  },
  {
    name: 'a longer command, taken by a look at its start',
    settings: composeBundledEventSettings({ matcher: BUNDLED_MATCHER, hooks: [{ type: COMMAND_HOOK_TYPE, command: `${BUNDLED_COMMAND} --extra` }] }),
    wired: false,
  },
  { name: 'the entry under another event, taken by a look at every event', settings: { hooks: { [EVENT]: [BUNDLED_ENTRY] } }, wired: false },
];

const describeBundledHook = async () => {
  const { describeKitHook } = await loadDoor();
  return describeKitHook({
    hookFile: BUNDLED_HOOK, event: BUNDLED_EVENT, matcher: BUNDLED_MATCHER, command: BUNDLED_COMMAND, lines: BUNDLED_LINES,
  });
};
const makeBypassProject = (context, options = {}) => makeHookProject(context, {
  hookLocation: BUNDLED_HOOK, settings: BYPASS_SETTINGS, ...options,
});
const composeBundledOutcome = (root) => composeOutcome({
  root, settings: BYPASS_SETTINGS, bundleContent: readSource(BUNDLED_HOOK_SOURCE), mergeCase: NO_EVENT,
});

describe('spec:hook-writer/S5 a hook described once by its file, event, matcher, command and lines', () => {
  it('the entry is the matcher and one command hook, a fixed matcher or command given by wrong code', async () => {
    const { entry } = await describeBundledHook();
    assert.deepEqual(entry, BUNDLED_ENTRY);
  });

  for (const { name, settings, wired } of predicateRows) {
    it(`isWired answers ${wired} for ${name}`, async () => {
      const { isWired } = await describeBundledHook();
      assert.equal(isWired(settings), wired);
    });
  }

  it('write called with a root alone answers the dry run and its report and writes nothing, an apply by default in wrong code', async (context) => {
    const { write } = await describeBundledHook();
    const root = makeBypassProject(context);
    const before = readProjectTree(root);
    assert.deepEqual(write({ cwd: root }), {
      ...composeBundledOutcome(root), report: composeDryReport({ hookFile: BUNDLED_HOOK, wording: BUNDLED_WORDING }),
    });
    assert.deepEqual(readProjectTree(root), before);
  });

  it('write with dryRun false places the bundled file and the entry beside an unsafe mode, refused or left a dry run by wrong code', async (context) => {
    const { write } = await describeBundledHook();
    const root = makeBypassProject(context);
    assert.deepEqual(write({ cwd: root, dryRun: false }), {
      ...composeBundledOutcome(root),
      wrote: true,
      dryRun: false,
      report: composeAppliedReport({ hookFile: BUNDLED_HOOK, wording: BUNDLED_WORDING }),
    });
    const expectedRoot = makeBypassProject(context, { settings: BYPASS_WIRED_SETTINGS, hook: readSource(BUNDLED_HOOK_SOURCE) });
    assert.deepEqual(readProjectContents(root), readProjectContents(expectedRoot));
  });
});
