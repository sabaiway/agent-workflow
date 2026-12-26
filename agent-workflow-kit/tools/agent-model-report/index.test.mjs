import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { makeHookProject, plantFileLink } from '../../../scripts/testing/repository-builders/index.mjs';
import { SETTINGS } from '../../references/scripts/shared/index.mjs';
import { UNSAFE_BYPASS_MODE } from '../velocity-profile.mjs';

const HOOK = '.claude/hooks/agent-model-report.mjs';
const EVENT = 'PostToolUse';
const MATCHER = 'Agent';
const COMMAND = 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/agent-model-report.mjs" "$CLAUDE_PROJECT_DIR/docs/ai/vehicles.json"';
const BARE_COMMAND = 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/agent-model-report.mjs"';
const OTHER_FILE_COMMAND = 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/other.mjs" "$CLAUDE_PROJECT_DIR/docs/ai/vehicles.json"';
const FOREIGN_COMMAND = 'echo post';
const DOOR_NAMES = Object.freeze([
  'AGENT_MODEL_HOOK_COMMAND', 'AGENT_MODEL_MATCHER', 'buildAgentModelEntry', 'isAgentModelWired', 'writeAgentModelReport',
]);

const composeEntry = (matcher, ...commands) => ({ matcher, hooks: commands.map((command) => ({ type: 'command', command })) });
const entry = composeEntry(MATCHER, COMMAND);
const foreignEntry = composeEntry('Write', FOREIGN_COMMAND);
const foreignHooks = { PreToolUse: [composeEntry('Bash', 'echo pre')] };
const BYPASS_PERMISSIONS = { defaultMode: UNSAFE_BYPASS_MODE };
const foreignSettings = { hooks: { ...foreignHooks, [EVENT]: [foreignEntry] } };

const DRY_RUN_TITLE = 'agent-workflow agent model report hook — DRY RUN (no changes; re-run with --apply)';
const APPLY_TITLE = 'agent-workflow agent model report hook — APPLY';
const WOULD_PLACE = '  - .claude/hooks/agent-model-report.mjs: would place';
const PLACED = '  - .claude/hooks/agent-model-report.mjs: placed';
const WOULD_ADD = '  - .claude/settings.json: would add';
const ADDED = '  - .claude/settings.json: added';
const APPEND_WORDING = 'one element to the existing hooks.PostToolUse array';
const TRUST_POSTURE = 'trust posture: the report reads the payload of each agent run, that agent\'s file in this project and docs/ai/vehicles.json, and prints which model was asked for and which the CLI reports; it makes no network call, writes nothing and approves nothing.';
const RELOAD = 'settings hot-reload: the report runs from the next agent run — no session restart needed.';
const NOTHING_TO_CHANGE = 'nothing to change: the agent model report hook is placed, current and wired';
const LINK_REFUSAL = '[agent-workflow-kit] .claude/hooks/agent-model-report.mjs exists but is not a regular file — refusing to touch it';
const UNKNOWN_ARGUMENT = 'unknown argument: --unknown';
const USAGE = 'usage: agent-model-report [--apply] --cwd <root>';
const APPLY_FLAG = '--apply';
const DIRECTORY_FLAG = '--cwd';
const UNKNOWN_FLAG = '--unknown';
const REFUSED_EXIT = 1;
const USAGE_EXIT = 2;

const composeDryReport = (wording) => [DRY_RUN_TITLE, WOULD_PLACE, `${WOULD_ADD} ${wording}`, TRUST_POSTURE].join(LINE_FEED);
const composeAppliedReport = (wording) => [APPLY_TITLE, PLACED, `${ADDED} ${wording}`, TRUST_POSTURE, RELOAD].join(LINE_FEED);

const projectRows = [
  {
    name: 'beside a foreign entry of the event, which a replaced array would drop',
    settings: foreignSettings,
    wording: APPEND_WORDING,
    merged: { hooks: { ...foreignHooks, [EVENT]: [foreignEntry, entry] } },
  },
  {
    name: 'beside the hooks of another event, which the wording of a missing hooks key would misname',
    settings: { hooks: foreignHooks },
    wording: 'the PostToolUse key beside the existing hooks',
    merged: { hooks: { ...foreignHooks, [EVENT]: [entry] } },
  },
  {
    name: 'in the bypass permission mode, which the unsafe-mode refusal would stop',
    settings: { permissions: BYPASS_PERMISSIONS },
    wording: 'the hooks key with the PostToolUse entry',
    merged: { permissions: BYPASS_PERMISSIONS, hooks: { [EVENT]: [entry] } },
  },
];

const composeWiredSettings = (...entries) => ({ hooks: { [EVENT]: entries } });
const wiringRows = [
  { name: 'the command beside another in one entry, missed by a look at the first hook', settings: composeWiredSettings(composeEntry(MATCHER, FOREIGN_COMMAND, COMMAND)), wired: true },
  { name: 'the entry beside a null one, on which an unguarded read throws', settings: composeWiredSettings(null, entry), wired: true },
  { name: 'another matcher that holds the word, taken by a partial match', settings: composeWiredSettings(composeEntry('Agent|Task', COMMAND)), wired: false },
  { name: 'another hook file with the same argument, taken by a look at the argument', settings: composeWiredSettings(composeEntry(MATCHER, OTHER_FILE_COMMAND)), wired: false },
  { name: 'the bare hook path, taken by a look at the hook file alone', settings: composeWiredSettings(composeEntry(MATCHER, BARE_COMMAND)), wired: false },
  { name: 'a longer command, taken by a look at its start', settings: composeWiredSettings(composeEntry(MATCHER, `${COMMAND} --extra`)), wired: false },
  { name: 'a hook of another type, taken by a look at the command alone', settings: composeWiredSettings({ matcher: MATCHER, hooks: [{ type: 'prompt', command: COMMAND }] }), wired: false },
  { name: 'an event that is no list, on which an unguarded read throws', settings: { hooks: { [EVENT]: {} } }, wired: false },
];

const loadDoor = () => import('./index.mjs');
const readBundledHook = () => readFileSync(new URL('../../references/hooks/agent-model-report.mjs', import.meta.url), TEXT_ENCODING);
const readProjectText = (root, path) => readFileSync(join(root, path), TEXT_ENCODING);
const makeProject = (context, settings) => makeHookProject(context, { hookLocation: HOOK, settings });

const commandPath = fileURLToPath(new URL('./cli.mjs', import.meta.url));
const makeLinkedProject = (context) => {
  const root = makeProject(context, foreignSettings);
  plantFileLink(root, HOOK);
  return root;
};
const commandRows = [
  {
    name: 'an apply exits 0 with its report, a dry run\'s where --apply is lost',
    composeArguments: (context) => [APPLY_FLAG, DIRECTORY_FLAG, makeProject(context, foreignSettings)],
    outcome: { status: SUCCESS_EXIT, stdout: `${composeAppliedReport(APPEND_WORDING)}${LINE_FEED}`, stderr: EMPTY_TEXT },
  },
  {
    name: 'a writer\'s stop exits 1 with its line on standard error',
    composeArguments: (context) => [DIRECTORY_FLAG, makeLinkedProject(context)],
    outcome: { status: REFUSED_EXIT, stdout: EMPTY_TEXT, stderr: `${LINK_REFUSAL}${LINE_FEED}` },
  },
  {
    name: 'an unknown argument exits 2 with the usage line under this command\'s own name',
    composeArguments: () => [UNKNOWN_FLAG],
    outcome: { status: USAGE_EXIT, stdout: EMPTY_TEXT, stderr: `${UNKNOWN_ARGUMENT}${LINE_FEED}${USAGE}${LINE_FEED}` },
  },
];

describe('spec:agent-model-report/S9 the writer places the bundled hook and wires its entry through the hook writer', () => {
  it('the door exports exactly its five names, the command, the matcher and the entry', async () => {
    const door = await loadDoor();
    assert.deepEqual(Object.keys(door).sort(), DOOR_NAMES);
    assert.equal(door.AGENT_MODEL_HOOK_COMMAND, COMMAND);
    assert.equal(door.AGENT_MODEL_MATCHER, MATCHER);
    assert.deepEqual(door.buildAgentModelEntry(), entry);
  });

  for (const { name, settings, wording, merged } of projectRows) {
    it(`prints its own lines and adds exactly its entry ${name}`, async (context) => {
      const { writeAgentModelReport } = await loadDoor();
      const root = makeProject(context, settings);
      assert.equal(writeAgentModelReport({ cwd: root, dryRun: true }).report, composeDryReport(wording));
      assert.equal(writeAgentModelReport({ cwd: root, dryRun: false }).report, composeAppliedReport(wording));
      assert.equal(readProjectText(root, HOOK), readBundledHook());
      assert.deepEqual(JSON.parse(readProjectText(root, SETTINGS)), merged);
      assert.equal(writeAgentModelReport({ cwd: root, dryRun: false }).report, NOTHING_TO_CHANGE);
    });
  }

  for (const { name, settings, wired } of wiringRows) {
    it(`isAgentModelWired answers ${wired} for ${name}`, async () => {
      const { isAgentModelWired } = await loadDoor();
      assert.equal(isAgentModelWired(settings), wired);
    });
  }

  for (const { name, composeArguments, outcome } of commandRows) {
    it(`the command run: ${name}`, (context) => {
      const { status, stdout, stderr } = spawnSync(process.execPath, [commandPath, ...composeArguments(context)], { encoding: TEXT_ENCODING });
      assert.deepEqual({ status, stdout, stderr }, outcome);
    });
  }
});
