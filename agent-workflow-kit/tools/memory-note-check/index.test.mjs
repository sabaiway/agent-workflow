import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { makeHookProject, plantFileLink } from '../../../scripts/testing/repository-builders/index.mjs';
import { SETTINGS } from '../../references/scripts/shared/index.mjs';
import { STAGE_GUARD_HOOK_COMMAND, STAGE_GUARD_MATCHER, buildStageGuardEntry } from '../stage-write-guard/index.mjs';
import { UNSAFE_BYPASS_MODE } from '../velocity-profile.mjs';

const HOOK = '.claude/hooks/memory-note-check.mjs';
const EVENT = 'PreToolUse';
const OTHER_EVENT = 'PostToolUse';
const MATCHER = 'Write|Edit|MultiEdit';
const COMMAND = 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/memory-note-check.mjs"';
const COMMAND_HOOK_TYPE = 'command';
const DOOR_NAMES = Object.freeze([
  'MEMORY_NOTE_HOOK_COMMAND', 'MEMORY_NOTE_MATCHER', 'buildMemoryNoteEntry', 'isMemoryNoteWired', 'writeMemoryNoteCheck',
]);

const composeEntry = (matcher, command) => ({ matcher, hooks: [{ type: COMMAND_HOOK_TYPE, command }] });
const composeWiredSettings = (event, ...entries) => ({ hooks: { [event]: entries } });
const entry = composeEntry(MATCHER, COMMAND);
const stageGuardEntry = buildStageGuardEntry();
const foreignSettings = composeWiredSettings(EVENT, stageGuardEntry);
const BYPASS_PERMISSIONS = { defaultMode: UNSAFE_BYPASS_MODE };

const DRY_RUN_TITLE = 'agent-workflow memory note check hook — DRY RUN (no changes; re-run with --apply)';
const APPLY_TITLE = 'agent-workflow memory note check hook — APPLY';
const WOULD_PLACE = '  - .claude/hooks/memory-note-check.mjs: would place';
const PLACED = '  - .claude/hooks/memory-note-check.mjs: placed';
const WOULD_APPEND = '  - .claude/settings.json: would add one element to the existing hooks.PreToolUse array';
const APPENDED = '  - .claude/settings.json: added one element to the existing hooks.PreToolUse array';
const WOULD_ADD_HOOKS = '  - .claude/settings.json: would add the hooks key with the PreToolUse entry';
const ADDED_HOOKS = '  - .claude/settings.json: added the hooks key with the PreToolUse entry';
const WIRED_IN_LOCAL = '  - .claude/settings.json: already wired via .claude/settings.local.json — not duplicated';
const TRUST_POSTURE = 'trust posture: the check reads the payload of each Write, Edit and MultiEdit and, for a note in Claude Code\'s memory folder, that note, and prints one deny, one line naming what it could not read, or nothing; it makes no network call, writes nothing and approves nothing.';
const RELOAD = 'settings hot-reload: the check runs from the next file write — no session restart needed.';
const NOTHING_TO_CHANGE = 'nothing to change: the memory note check hook is placed, current and wired';
const LINK_REFUSAL = '[agent-workflow-kit] .claude/hooks/memory-note-check.mjs exists but is not a regular file — refusing to touch it';
const UNKNOWN_ARGUMENT = 'unknown argument: --unknown';
const USAGE = 'usage: memory-note-check [--apply] --cwd <root>';
const APPLY_FLAG = '--apply';
const DIRECTORY_FLAG = '--cwd';
const UNKNOWN_FLAG = '--unknown';
const REFUSED_EXIT = 1;
const USAGE_EXIT = 2;

const joinLines = (...lines) => lines.join(LINE_FEED);
const composeDryReport = (settingsLine) => joinLines(DRY_RUN_TITLE, WOULD_PLACE, settingsLine, TRUST_POSTURE);
const appendedReport = joinLines(APPLY_TITLE, PLACED, APPENDED, TRUST_POSTURE, RELOAD);

const projectRows = [
  {
    name: 'adds exactly its entry beside the stage guard\'s, whose longer matcher a partial match would take for its own',
    project: { settings: foreignSettings },
    dryReport: composeDryReport(WOULD_APPEND),
    appliedReport: appendedReport,
    settingsAfter: composeWiredSettings(EVENT, stageGuardEntry, entry),
  },
  {
    name: 'adds its entry in the bypass permission mode, which the unsafe-mode refusal would stop',
    project: { settings: { permissions: BYPASS_PERMISSIONS } },
    dryReport: composeDryReport(WOULD_ADD_HOOKS),
    appliedReport: joinLines(APPLY_TITLE, PLACED, ADDED_HOOKS, TRUST_POSTURE, RELOAD),
    settingsAfter: { permissions: BYPASS_PERMISSIONS, ...composeWiredSettings(EVENT, entry) },
  },
  {
    name: 'adds no entry where the local settings file alone holds it, which a look at the project file alone would repeat',
    project: { settings: foreignSettings, local: composeWiredSettings(EVENT, entry) },
    dryReport: composeDryReport(WIRED_IN_LOCAL),
    appliedReport: joinLines(APPLY_TITLE, PLACED, WIRED_IN_LOCAL, TRUST_POSTURE),
    settingsAfter: foreignSettings,
  },
];

const wiringRows = [
  { name: 'the entry after the stage guard\'s, missed by a look at the first entry', settings: composeWiredSettings(EVENT, stageGuardEntry, entry), wired: true },
  { name: 'the command under the stage guard\'s matcher, taken by a partial match', settings: composeWiredSettings(EVENT, composeEntry(STAGE_GUARD_MATCHER, COMMAND)), wired: false },
  { name: 'the stage guard\'s command under the matcher, taken by a look at the matcher alone', settings: composeWiredSettings(EVENT, composeEntry(MATCHER, STAGE_GUARD_HOOK_COMMAND)), wired: false },
  { name: 'the entry under PostToolUse, taken by a look at every event', settings: composeWiredSettings(OTHER_EVENT, entry), wired: false },
];

const loadDoor = () => import('./index.mjs');
const readBundledHook = () => readFileSync(new URL('../../references/hooks/memory-note-check.mjs', import.meta.url), TEXT_ENCODING);
const readProjectText = (root, path) => readFileSync(join(root, path), TEXT_ENCODING);
const makeProject = (context, options) => makeHookProject(context, { hookLocation: HOOK, ...options });

const commandPath = fileURLToPath(new URL('./cli.mjs', import.meta.url));
const makeLinkedProject = (context) => {
  const root = makeProject(context, { settings: foreignSettings });
  plantFileLink(root, HOOK);
  return root;
};
const commandRows = [
  {
    name: 'an apply exits 0 with its report, a dry run\'s where --apply is lost',
    composeArguments: (context) => [APPLY_FLAG, DIRECTORY_FLAG, makeProject(context, { settings: foreignSettings })],
    outcome: { status: SUCCESS_EXIT, stdout: `${appendedReport}${LINE_FEED}`, stderr: EMPTY_TEXT },
  },
  {
    name: 'a linked hook file exits 1 with the refusal on standard error, exit 0 where the writer\'s stop is lost',
    composeArguments: (context) => [DIRECTORY_FLAG, makeLinkedProject(context)],
    outcome: { status: REFUSED_EXIT, stdout: EMPTY_TEXT, stderr: `${LINK_REFUSAL}${LINE_FEED}` },
  },
  {
    name: 'an unknown argument exits 2 with the usage line under this command\'s own name, not another writer\'s',
    composeArguments: () => [UNKNOWN_FLAG],
    outcome: { status: USAGE_EXIT, stdout: EMPTY_TEXT, stderr: `${UNKNOWN_ARGUMENT}${LINE_FEED}${USAGE}${LINE_FEED}` },
  },
];

describe('spec:memory-note-check/S12 the writer places the bundled hook and wires its entry through the hook writer', () => {
  it('the door exports its five names and no sixth, a matcher not the stage guard\'s, a command with no second argument, and the entry of the two', async () => {
    const door = await loadDoor();
    assert.deepEqual(Object.keys(door).sort(), DOOR_NAMES);
    assert.equal(door.MEMORY_NOTE_HOOK_COMMAND, COMMAND);
    assert.equal(door.MEMORY_NOTE_MATCHER, MATCHER);
    assert.deepEqual(door.buildMemoryNoteEntry(), entry);
  });

  for (const { name, project, dryReport, appliedReport, settingsAfter } of projectRows) {
    it(`prints its own lines, places the bundled hook, changes nothing at a second apply and ${name}`, async (context) => {
      const { writeMemoryNoteCheck } = await loadDoor();
      const root = makeProject(context, project);
      assert.equal(writeMemoryNoteCheck({ cwd: root, dryRun: true }).report, dryReport);
      assert.equal(writeMemoryNoteCheck({ cwd: root, dryRun: false }).report, appliedReport);
      assert.equal(writeMemoryNoteCheck({ cwd: root, dryRun: false }).report, NOTHING_TO_CHANGE);
      assert.equal(readProjectText(root, HOOK), readBundledHook());
      assert.deepEqual(JSON.parse(readProjectText(root, SETTINGS)), settingsAfter);
    });
  }

  for (const { name, settings, wired } of wiringRows) {
    it(`isMemoryNoteWired answers ${wired} for ${name}`, async () => {
      const { isMemoryNoteWired } = await loadDoor();
      assert.equal(isMemoryNoteWired(settings), wired);
    });
  }

  for (const { name, composeArguments, outcome } of commandRows) {
    it(`the command run: ${name}`, (context) => {
      const { status, stdout, stderr } = spawnSync(process.execPath, [commandPath, ...composeArguments(context)], { encoding: TEXT_ENCODING });
      assert.deepEqual({ status, stdout, stderr }, outcome);
    });
  }
});
