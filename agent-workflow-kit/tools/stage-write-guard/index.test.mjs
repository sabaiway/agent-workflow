import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { lstatSync, readFileSync, readdirSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { STAGE_GUARD_HOOK as HOOK } from '../../references/scripts/shared/index.mjs';
import { LOCAL, SETTINGS, makeHookProject, plantLink, snapshot } from '../hook-writer/hook-harness.test.mjs';
import * as door from './index.mjs';

const { buildStageGuardEntry, isStageGuardWired, writeStageGuard } = door;

const PROJECT_PREFIX = 'stage-guard-writer-';
const CLAUDE_DIRECTORY = '.claude';
const HOOKS_DIRECTORY = '.claude/hooks';
const COMMAND = 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/stage-write-guard.mjs"';
const OTHER_COMMAND = 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/other.mjs"';
const MATCHER = 'Write|Edit|MultiEdit|NotebookEdit';
const OTHER_MATCHER = 'Write';
const COMMAND_HOOKS = Object.freeze([Object.freeze({ type: 'command', command: COMMAND })]);
const ENTRY = Object.freeze({ matcher: MATCHER, hooks: COMMAND_HOOKS });
const OTHER_MATCHER_ENTRY = Object.freeze({ matcher: OTHER_MATCHER, hooks: COMMAND_HOOKS });
const OTHER_COMMAND_ENTRY = Object.freeze({ matcher: MATCHER, hooks: Object.freeze([Object.freeze({ type: 'command', command: OTHER_COMMAND })]) });
const FOREIGN_WRITE_ENTRY = Object.freeze({ matcher: 'Bash', hooks: Object.freeze([Object.freeze({ type: 'command', command: 'echo pre' })]) });
const FOREIGN_STOP_ENTRY = Object.freeze({ matcher: 'foreign', hooks: Object.freeze([Object.freeze({ type: 'command', command: 'echo stop' })]) });
const PERMISSIONS = Object.freeze({ allow: Object.freeze(['Read']), defaultMode: 'default' });
const BYPASS_PERMISSIONS = Object.freeze({ defaultMode: 'bypassPermissions' });
const UNKNOWN_PERMISSIONS = Object.freeze({ defaultMode: 'unknownMode' });
const OLDER_HOOK = 'older guard\n';
const FOREIGN_TEXT = 'foreign bytes\n';
const FOREIGN_FILE = 'foreign-guard.mjs';
const JSON_INDENT = 2;

const DOOR_NAMES = Object.freeze([
  'STAGE_GUARD_HOOK_COMMAND', 'STAGE_GUARD_MATCHER', 'buildStageGuardEntry', 'isStageGuardWired', 'writeStageGuard',
]);
const DRY_RUN_TITLE = 'agent-workflow stage guard hook — DRY RUN (no changes; re-run with --apply)';
const APPLY_TITLE = 'agent-workflow stage guard hook — APPLY';
const WOULD_PLACE = '  - .claude/hooks/stage-write-guard.mjs: would place';
const WOULD_REPLACE = '  - .claude/hooks/stage-write-guard.mjs: differs from the body the kit writes for it — would be written with that body; a hook of your own goes in .claude/hooks/<name>.local.mjs';
const REPLACED = '  - .claude/hooks/stage-write-guard.mjs: differs from the body the kit writes for it — written with that body; a hook of your own goes in .claude/hooks/<name>.local.mjs';
const PLACED = '  - .claude/hooks/stage-write-guard.mjs: placed';
const WOULD_APPEND = '  - .claude/settings.json: would add one element to the existing hooks.PreToolUse array';
const APPENDED = '  - .claude/settings.json: added one element to the existing hooks.PreToolUse array';
const WOULD_ADD_HOOKS = '  - .claude/settings.json: would add the hooks key with the PreToolUse entry';
const ADDED_HOOKS = '  - .claude/settings.json: added the hooks key with the PreToolUse entry';
const WIRED_IN_PROJECT = '  - .claude/settings.json: already wired';
const WIRED_IN_LOCAL = '  - .claude/settings.json: already wired via .claude/settings.local.json — not duplicated';
const TRUST_POSTURE = 'trust posture: the guard reads the stage record and the orchestration config on each file write of the edit tools and prints one deny or nothing; it makes no network call, writes nothing and approves nothing.';
const RELOAD = 'settings hot-reload: the guard runs from the next file write — no session restart needed.';
const NOTHING_TO_CHANGE = 'nothing to change: the stage guard hook is placed, current and wired';
const LINK_REFUSAL = '[agent-workflow-kit] .claude/hooks/stage-write-guard.mjs exists but is not a regular file — refusing to touch it';
const USAGE = 'usage: stage-write-guard [--apply] --cwd <root>';
const APPLY_FLAG = '--apply';
const DIRECTORY_FLAG = '--cwd';
const REFUSED_EXIT = 1;
const USAGE_EXIT = 2;
const LINK_CODE = 'GATE_HOOK_SYMLINK';
const DIVERGED_CODE = 'GATE_HOOK_DIVERGED';

const USAGE_ROWS = Object.freeze([
  Object.freeze({ name: 'no --cwd', argumentsList: Object.freeze([]), line: '--cwd <root> is required' }),
  Object.freeze({ name: '--cwd with no directory', argumentsList: Object.freeze([DIRECTORY_FLAG]), line: '--cwd needs a directory argument' }),
  Object.freeze({ name: 'an unknown argument', argumentsList: Object.freeze(['--unknown']), line: 'unknown argument: --unknown' }),
]);

const commandPath = fileURLToPath(new URL('./cli.mjs', import.meta.url));
const bundleText = readFileSync(new URL('../../references/hooks/stage-write-guard.mjs', import.meta.url), TEXT_ENCODING);

const composeForeignSettings = (...entries) => ({
  hooks: { PreToolUse: [FOREIGN_WRITE_ENTRY, ...entries], Stop: [FOREIGN_STOP_ENTRY] }, permissions: PERMISSIONS,
});
const composeWiredSettings = (...entries) => ({ hooks: { PreToolUse: entries } });
const joinLines = (...lines) => lines.join(LINE_FEED);

const makeProject = (context, options) => makeHookProject(context, { prefix: PROJECT_PREFIX, hookRel: HOOK, ...options });

const readClaudeTree = (root) => Object.fromEntries(readdirSync(join(root, CLAUDE_DIRECTORY), { recursive: true }).map((name) => {
  const path = join(CLAUDE_DIRECTORY, name);
  const isDirectory = statSync(join(root, path)).isDirectory();
  return [path, isDirectory ? undefined : readFileSync(join(root, path), TEXT_ENCODING)];
}));
const composeClaudeTree = ({ settings, local }) => {
  const documents = [[SETTINGS, settings], [LOCAL, local]].filter(([, document]) => document !== undefined);
  const texts = documents.map(([path, document]) => [path, `${JSON.stringify(document, undefined, JSON_INDENT)}${LINE_FEED}`]);
  return { [HOOKS_DIRECTORY]: undefined, [HOOK]: bundleText, ...Object.fromEntries(texts) };
};

const readWrittenPaths = (writeFile) => writeFile.mock.calls.map(({ arguments: [path] }) => path);

const runCommand = (argumentsList) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [commandPath, ...argumentsList], { encoding: TEXT_ENCODING });
  return { status, stdout, stderr };
};

const dryAppendReport = joinLines(DRY_RUN_TITLE, WOULD_PLACE, WOULD_APPEND, TRUST_POSTURE);
const appliedAppendReport = joinLines(APPLY_TITLE, PLACED, APPENDED, TRUST_POSTURE, RELOAD);
const dryFirstHooksReport = joinLines(DRY_RUN_TITLE, WOULD_PLACE, WOULD_ADD_HOOKS, TRUST_POSTURE);
const appliedFirstHooksReport = joinLines(APPLY_TITLE, PLACED, ADDED_HOOKS, TRUST_POSTURE, RELOAD);

const projectStates = [
  {
    state: 'wired in the project file, the hook file differing',
    before: { settings: composeForeignSettings(ENTRY), hook: OLDER_HOOK },
    dryReport: joinLines(DRY_RUN_TITLE, WOULD_REPLACE, WIRED_IN_PROJECT, TRUST_POSTURE),
    report: joinLines(APPLY_TITLE, REPLACED, WIRED_IN_PROJECT, TRUST_POSTURE),
    writes: [HOOK],
    after: { settings: composeForeignSettings(ENTRY) },
  },
  {
    state: 'wired in the local file alone, the hook file absent',
    before: { local: composeWiredSettings(ENTRY) },
    dryReport: joinLines(DRY_RUN_TITLE, WOULD_PLACE, WIRED_IN_LOCAL, TRUST_POSTURE),
    report: joinLines(APPLY_TITLE, PLACED, WIRED_IN_LOCAL, TRUST_POSTURE),
    writes: [HOOK],
    after: { local: composeWiredSettings(ENTRY) },
  },
  {
    state: 'holding the command under another matcher',
    before: { settings: composeForeignSettings(OTHER_MATCHER_ENTRY) },
    dryReport: dryAppendReport,
    report: appliedAppendReport,
    writes: [HOOK, SETTINGS],
    after: { settings: composeForeignSettings(OTHER_MATCHER_ENTRY, ENTRY) },
  },
  {
    state: 'holding another command under the matcher',
    before: { settings: composeForeignSettings(OTHER_COMMAND_ENTRY) },
    dryReport: dryAppendReport,
    report: appliedAppendReport,
    writes: [HOOK, SETTINGS],
    after: { settings: composeForeignSettings(OTHER_COMMAND_ENTRY, ENTRY) },
  },
  {
    state: 'in the bypass permission mode',
    before: { settings: { permissions: BYPASS_PERMISSIONS } },
    dryReport: dryFirstHooksReport,
    report: appliedFirstHooksReport,
    writes: [HOOK, SETTINGS],
    after: { settings: { permissions: BYPASS_PERMISSIONS, ...composeWiredSettings(ENTRY) } },
  },
  {
    state: 'in an unknown permission mode of the local file',
    before: { local: { permissions: UNKNOWN_PERMISSIONS } },
    dryReport: dryFirstHooksReport,
    report: appliedFirstHooksReport,
    writes: [HOOK, SETTINGS],
    after: { settings: composeWiredSettings(ENTRY), local: { permissions: UNKNOWN_PERMISSIONS } },
  },
];

const wiringRows = [
  { name: 'the entry beside a foreign one', settings: composeWiredSettings(FOREIGN_WRITE_ENTRY, ENTRY), wired: true },
  { name: 'the command under another matcher', settings: composeWiredSettings(OTHER_MATCHER_ENTRY), wired: false },
  { name: 'another command under the matcher', settings: composeWiredSettings(OTHER_COMMAND_ENTRY), wired: false },
  { name: 'the entry under another event', settings: { hooks: { Stop: [ENTRY] } }, wired: false },
  { name: 'no hooks key', settings: {}, wired: false },
];

const swapForLink = ({ hookPath, foreignPath }) => {
  unlinkSync(hookPath);
  symlinkSync(foreignPath, hookPath);
};
const swapForOtherBytes = ({ hookPath }) => writeFileSync(hookPath, FOREIGN_TEXT);
const swapRows = [
  { name: 'a link', code: LINK_CODE, swap: swapForLink, isLink: true },
  { name: 'other bytes', code: DIVERGED_CODE, swap: swapForOtherBytes, isLink: false },
];

describe('spec:stage-write-guard/S7 the writer places the bundled hook and wires its entry through the hook writer', () => {
  it('the door exports exactly its five names, the command, the matcher and the entry', () => {
    assert.deepEqual(Object.keys(door).sort(), DOOR_NAMES);
    assert.equal(door.STAGE_GUARD_HOOK_COMMAND, COMMAND);
    assert.equal(door.STAGE_GUARD_MATCHER, MATCHER);
    assert.deepEqual(buildStageGuardEntry(), ENTRY);
  });

  it('the command prints the dry run and writes nothing, then applies it, and a second apply changes nothing', (context) => {
    const root = makeProject(context, { settings: composeForeignSettings() });
    const before = snapshot(root);
    assert.deepEqual(runCommand([DIRECTORY_FLAG, root]), { status: SUCCESS_EXIT, stdout: `${dryAppendReport}\n`, stderr: EMPTY_TEXT });
    assert.deepEqual(snapshot(root), before);
    assert.deepEqual(runCommand([APPLY_FLAG, DIRECTORY_FLAG, root]), { status: SUCCESS_EXIT, stdout: `${appliedAppendReport}\n`, stderr: EMPTY_TEXT });
    assert.deepEqual(readClaudeTree(root), composeClaudeTree({ settings: composeForeignSettings(ENTRY) }));
    const applied = snapshot(root);
    assert.equal(writeStageGuard({ cwd: root, dryRun: false }).report, NOTHING_TO_CHANGE);
    assert.deepEqual(snapshot(root), applied);
  });

  it('the apply writes the hook file before the settings file', (context) => {
    const root = makeProject(context, { settings: composeForeignSettings() });
    const writeFile = context.mock.fn(writeFileSync);
    writeStageGuard({ cwd: root, dryRun: false }, { writeFile });
    assert.deepEqual(readWrittenPaths(writeFile), [join(root, HOOK), join(root, SETTINGS)]);
  });

  for (const { state, before, dryReport, report, writes, after } of projectStates) {
    it(`in a project ${state} the apply makes exactly the writes the dry run plans`, (context) => {
      const root = makeProject(context, before);
      const unchanged = snapshot(root);
      const writeFile = context.mock.fn(writeFileSync);
      assert.equal(writeStageGuard({ cwd: root, dryRun: true }, { writeFile }).report, dryReport);
      assert.deepEqual(readWrittenPaths(writeFile), []);
      assert.deepEqual(snapshot(root), unchanged);
      assert.equal(writeStageGuard({ cwd: root, dryRun: false }, { writeFile }).report, report);
      assert.deepEqual(readWrittenPaths(writeFile), writes.map((path) => join(root, path)));
      assert.deepEqual(readClaudeTree(root), composeClaudeTree(after));
    });
  }

  it('a differing hook file is written in place', (context) => {
    const root = makeProject(context, { settings: composeForeignSettings(ENTRY), hook: OLDER_HOOK });
    const hookPath = join(root, HOOK);
    const inode = statSync(hookPath).ino;
    writeStageGuard({ cwd: root, dryRun: false });
    assert.equal(statSync(hookPath).ino, inode);
  });

  it('isStageGuardWired accepts exactly the entry of the matcher and the command under PreToolUse', () => {
    for (const { name, settings, wired } of wiringRows) assert.equal(isStageGuardWired(settings), wired, name);
  });

  it('a link at the hook path refuses the dry run and the apply, whose command prints the reason on stderr and exits 1', (context) => {
    const root = makeProject(context, { settings: composeForeignSettings() });
    plantLink(root, HOOK);
    const before = snapshot(root);
    assert.throws(() => writeStageGuard({ cwd: root, dryRun: true }), { code: LINK_CODE, message: LINK_REFUSAL });
    assert.deepEqual(snapshot(root), before);
    assert.deepEqual(runCommand([APPLY_FLAG, DIRECTORY_FLAG, root]), { status: REFUSED_EXIT, stdout: EMPTY_TEXT, stderr: `${LINK_REFUSAL}\n` });
    assert.deepEqual(snapshot(root), before);
  });

  for (const { name, argumentsList, line } of USAGE_ROWS) {
    it(`a usage error exits 2 and names itself on stderr: ${name}`, () => {
      assert.deepEqual(runCommand(argumentsList), { status: USAGE_EXIT, stdout: EMPTY_TEXT, stderr: `${line}\n${USAGE}\n` });
    });
  }

  for (const { name, code, swap, isLink } of swapRows) {
    it(`a placed hook swapped for ${name} after its write leaves the settings untouched`, (context) => {
      const root = makeProject(context, { settings: composeForeignSettings() });
      const settingsPath = join(root, SETTINGS);
      const settings = readFileSync(settingsPath);
      const inode = statSync(settingsPath).ino;
      const hookPath = join(root, HOOK);
      const foreignPath = join(root, FOREIGN_FILE);
      writeFileSync(foreignPath, FOREIGN_TEXT);
      const writeFile = (path, ...details) => {
        writeFileSync(path, ...details);
        if (path === hookPath) swap({ hookPath, foreignPath });
      };
      assert.throws(() => writeStageGuard({ cwd: root, dryRun: false }, { writeFile }), { code });
      assert.equal(lstatSync(hookPath).isSymbolicLink(), isLink);
      assert.deepEqual(readFileSync(settingsPath), settings);
      assert.equal(statSync(settingsPath).ino, inode);
      assert.equal(readFileSync(foreignPath, TEXT_ENCODING), FOREIGN_TEXT);
    });
  }
});
