import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as velocity from './velocity-profile.mjs';
import * as hook from './gate-hook.mjs';
import { writeMcp } from './mcp.mjs';
import { buildServerEntry } from './mcp-registration.mjs';
import { writeCheapAgents } from './cheap-agents.mjs';
import { main as jevSkillMain, planFor } from './jev-skill.mjs';
import { SKILL_FILES, SKILL_PINS, skillState, skillTargets } from './jev-facts.mjs';
import { detectBackends, findOnPath } from './detect-backends.mjs';
import { ACTIVITIES } from './carriers.mjs';
import * as lanes from './write-lanes.mjs';
import { spawnSync } from 'node:child_process';
import { hermeticGitEnv } from './git-env.mjs';
import { shellQuoteArg } from './repo-lex.mjs';
import { homeRelative, mergeAllowWrite } from './bridge-state-dirs.mjs';
import { SOURCE_SIZE_DEFAULTS } from './source-size-config.mjs';
import { ruleThemes, deriveThemePaths } from './project-rules/index.mjs';
import { planGitHooks } from './git-hooks.mjs';
import { INSTALLER_ENTRY as installerEntry, deployedWriteOrder, installerClosure, readGitHookBundle } from './git-hooks-harness.test.mjs';
import { KIT_COMMANDS } from '../references/scripts/run.mjs';
import * as shared from '../references/scripts/shared/index.mjs';
import { makeFixtureRepo } from '../../scripts/testing/fixture-repo.mjs';
const services = await import('./services/index.mjs').catch(() => ({}));
const leaf = await import('./state-block-hook.mjs').catch(() => ({}));
const worktrees = await import('./worktrees.mjs');
const need = (name) => {
  if (!(name in leaf)) throw new Error(name + ' is absent');
  return leaf[name];
};
const danger = await import('./apply-danger-check.mjs').catch((cause) => new Proxy({}, {
  get: (_, name) => {
    if (name === 'then') return undefined;
    return () => {
      throw new Error(`apply-danger-check.mjs unavailable: ${String(name)}`, { cause });
    };
  },
}));
const TOOLS = dirname(fileURLToPath(import.meta.url));
const SETTINGS = '.claude/settings.json';
const localSettingsFile = velocity.SETTINGS_LOCAL_FILE;
const OLD = '// an earlier kit hook body\n';
const CORE_SEEDS = 'core-seeds';
const coreEntries = velocity.UNIVERSAL_READONLY_ALLOWLIST.slice(0, 2);
const ALLOW_KEY = 'permissions.allow';
const ASK_KEY = 'permissions.ask';
const DENY_KEY = 'permissions.deny';
const FOREIGN_FIRST = 'Bash(foreign-reader:*)';
const FOREIGN_SECOND = 'Bash(other-reader:*)';
const FOREIGN_ADDED = 'Bash(third-reader:*)';
const FOREIGN_HOOK = '.claude/hooks/x.local.mjs';
const VARIANTS = ['velocity-core', 'kit-tools-tier', 'bridge-tier', 'autonomy-render', 'gate-hook',
  'mcp-channel', 'mcp-channel.differing', 'agents', 'executor-vehicle',
  'jev-skill', 'worktrees-dir'];
const CLASSES = ['hosts reachable', 'paths writable', 'commands outside the sandbox', 'prompts removed',
  'commands the harness runs', 'nothing widened'];
const NOTHING = CLASSES[5];
const askRule = () => {
  if (!('APPLY_ASK_RULE' in velocity)) throw new Error('APPLY_ASK_RULE is absent');
  return velocity.APPLY_ASK_RULE;
};
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const sorted = (entries) => entries.map((entry) => JSON.stringify(entry)).sort();
const textValue = (value) => typeof value === 'string' ? value : JSON.stringify(value);
const lineOf = ({ key, change, value, previous, class: kind }) =>
  `  ${key}: ${change} ${change === 'altered' ? `${textValue(previous)} → ` : ''}${textValue(value)} — ${kind ?? 'unknown'}`;
const atKey = (key, value) => key.split('.').reduceRight((child, name) => ({ [name]: child }), value);
const put = (path, bytes) => {
  fs.mkdirSync(dirname(path), { recursive: true });
  fs.writeFileSync(path, bytes);
};
const json = (path) => fs.existsSync(path) ? JSON.parse(fs.readFileSync(path, 'utf8')) : null;
const getBridgeHosts = (bridge) => services.mergeServices(
  json(join(TOOLS, `../bridges/${bridge}/capability.json`)).services, services.loadServiceFragments()).hosts;
const tree = (root) => {
  const entries = {};
  const walk = (path) => {
    const stat = fs.lstatSync(path);
    const key = relative(root, path);
    if (stat.isSymbolicLink()) entries[key] = ['link', stat.mode, fs.readlinkSync(path)];
    else if (stat.isDirectory()) {
      entries[key] = ['dir', stat.mode];
      for (const name of fs.readdirSync(path).sort()) walk(join(path, name));
    } else entries[key] = ['file', stat.mode, fs.readFileSync(path).toString('hex')];
  };
  walk(root);
  return entries;
};
const hashes = (f) => [f.root, f.home, ...(f.env.CODEX_HOME ? [resolve(f.root, f.env.CODEX_HOME)] : [])]
  .map((path) => sha(JSON.stringify(tree(path))));
const unchanged = (f, run) => {
  const before = hashes(f);
  try {
    return run();
  } finally {
    assert.deepEqual(hashes(f), before, 'project and synthetic home unchanged');
    assert.equal(process.exit.mock.callCount(), 0, 'main never calls process.exit');
  }
};
const fixture = (t) => {
  const base = fs.mkdtempSync(join(tmpdir(), 'danger-check-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const root = join(base, 'root');
  const home = join(base, 'home');
  const bin = join(base, 'bin');
  fs.mkdirSync(home);
  put(join(root, 'docs/ai/.workflow-version'), `${velocity.EXPECTED_WORKFLOW_VERSION}\n`);
  put(join(root, 'docs/ai/autonomy.json'), JSON.stringify({ 'plan-execution': { autonomy: 'sandbox' } }));
  put(join(root, 'docs/ai/worktrees.json'), JSON.stringify({ parentDir: 'wt' }));
  fs.mkdirSync(join(root, 'wt'));
  for (const name of [...velocity.BRIDGE_REVIEW_WRAPPERS, 'codex', 'agy', 'codex-exec', 'agy-run', 'bwrap', 'socat', 'claude']) {
    put(join(bin, name), '#!/bin/sh\nexit 0\n');
    fs.chmodSync(join(bin, name), 0o755);
  }
  put(join(home, '.codex/auth.json'), '{}');
  put(join(home, '.gemini/antigravity-cli/antigravity-oauth-token'), '{}');
  put(join(bin, 'package.json'), JSON.stringify({ name: '@anthropic-ai/claude-code', version: '2.1.291' }));
  t.mock.method(process, 'exit', () => {
    throw new Error('main must return without exiting');
  });
  return { toolsDir: TOOLS, root, home, bin, platform: process.platform,
    env: { HOME: home, PATH: `${bin}:${dirname(process.execPath)}`,
      CODEX_CLI_BRIDGE_DIR: join(TOOLS, '../bridges/codex-cli-bridge'),
      ANTIGRAVITY_CLI_BRIDGE_DIR: join(TOOLS, '../bridges/antigravity-cli-bridge') } };
};
const capture = (f, spawn) => {
  const lines = [];
  const errors = [];
  const io = { ...f, log: (line) => lines.push(line), error: (line) => errors.push(line) };
  if (spawn) io.spawn = spawn;
  return { io, lines, errors };
};
const argvFor = (variant, f) => ['--variant', variant, '--cwd', f.root,
  ...(f.claudeDir ? ['--claude-dir', f.claudeDir] : [])];
const digestResult = (result) => {
  assert.match(result.digest, /^[0-9a-f]{64}$/);
  assert.equal(result.lines.at(-1), `digest: ${result.digest}`);
  assert.equal(result.digest, sha(result.lines.slice(0, -1).join('\n')));
};
const writerDeps = (f) => ({ ...f,
  findWrapper: (name) => findOnPath(name, { getenv: f.env }).state === 'present',
  findOnPath: (name) => findOnPath(name, { getenv: f.env }) });
const expectedPlan = (variant, f, deps = {}) => {
  const files = [];
  const writes = [];
  const temporaries = [];
  const worktreesDirectories = [];
  const addFile = (path, after) => files.push({ path, before: json(join(f.root, path)), after });
  if (['velocity-core', 'kit-tools-tier', 'bridge-tier'].includes(variant)) {
    const p = velocity.writeVelocityProfile({ cwd: f.root, dryRun: true,
      kitTools: variant === 'kit-tools-tier', bridgeTier: variant === 'bridge-tier' }, writerDeps(f));
    const before = p.projectSettings.data ?? {};
    const after = structuredClone(before);
    after.permissions = { ...before.permissions, allow: [...(before.permissions?.allow ?? []),
      ...p.toAdd, ...p.tierToAdd, ...p.bridgeToAdd] };
    if ((p.askToAdd ?? []).length) after.permissions.ask = [...(before.permissions?.ask ?? []), ...p.askToAdd];
    if (p.excludedToAdd.length || p.hostsToAdd.length) after.sandbox = {
      ...before.sandbox, excludedCommands: [...(before.sandbox?.excludedCommands ?? []), ...p.excludedToAdd],
      network: { ...before.sandbox?.network,
        allowedDomains: [...(before.sandbox?.network?.allowedDomains ?? []), ...p.hostsToAdd] } };
    if ((p.dirsToAdd ?? []).length) after.sandbox = { ...after.sandbox,
      filesystem: { ...before.sandbox?.filesystem,
        allowWrite: [...(before.sandbox?.filesystem?.allowWrite ?? []), ...(p.dirsToAdd ?? [])] } };
    addFile(SETTINGS, after);
  } else if (variant === 'autonomy-render') {
    const render = velocity.writeAutonomyProfile({ cwd: f.root, apply: false }, writerDeps(f));
    addFile(SETTINGS, velocity.mergeAutonomySettings(json(join(f.root, SETTINGS)), render));
  } else if (variant === 'gate-hook') {
    const p = hook.writeGateHook({ cwd: f.root, dryRun: true });
    if (p.wirePlanned) addFile(SETTINGS, hook.mergeHookEntry(p.projectSettings.data));
    const path = join(f.root, hook.HOOK_FILE_REL);
    if (p.placePlanned) writes.push({ path, bytes: p.bundleContent });
    if (p.replacePlanned) writes.push({ path, bytes: p.bundleContent, replaces: fs.readFileSync(path) });
  } else if (variant === 'state-block') {
    const p = need('writeStateBlockHook')({ cwd: f.root, dryRun: true });
    if (p.mergePlanned) addFile(SETTINGS, need('mergeStopEntry')(p.projectSettings.data));
    const path = join(f.root, '.claude/hooks/state-block-guard.mjs');
    if (p.placement === 'create') writes.push({ path, bytes: p.bundleContent });
    if (p.placement === 'replace') writes.push({ path, bytes: p.bundleContent, replaces: fs.readFileSync(path) });
  } else if (variant.startsWith('mcp-channel')) {
    const p = writeMcp({ cwd: f.root, dryRun: true, replace: variant.endsWith('.differing') }).plan;
    if (p.writeMcpJson) addFile('.mcp.json', JSON.parse(p.mcpBody));
    if (p.writeSettings) addFile(SETTINGS, JSON.parse(p.settingsBody));
  } else if (['agents', 'executor-vehicle', 'agents.not-current'].includes(variant)) {
    const p = writeCheapAgents({ cwd: f.root, dryRun: true });
    for (const item of p.plan.filter(({ action }) => ['place', 're-derive'].includes(action))) {
      writes.push({ path: item.abs, bytes: item.content, ...(item.action === 're-derive' ? { replaces: fs.readFileSync(item.abs) } : {}) });
    }
  } else if (variant === 'worktrees-dir') {
    const p = velocity.writeVelocityProfile({ cwd: f.root, dryRun: true, worktrees: true }, writerDeps(f));
    addFile('.claude/settings.local.json', mergeAllowWrite(json(join(f.root, '.claude/settings.local.json')) ?? {}, p.worktreesDirToAdd ?? []));
    worktreesDirectories.push(...(p.worktreesDirsToCreate ?? []));
  } else {
    const p = planFor({ ...f, ...deps, lstat: fs.lstatSync, readdir: fs.readdirSync, readFile: fs.readFileSync });
    for (const target of p.targets.filter(({ action }) => ['install', 'replace'].includes(action))) {
      writes.push({ path: target.path, directory: true });
      const stem = basename(target.path);
      temporaries.push(`temporary: ${dirname(target.root)}/.${stem}.kit-tmp-*`);
      if (target.action === 'replace') temporaries.push(`temporary: ${dirname(target.root)}/.${stem}.kit-old-*`);
    }
  }
  const directories = new Set();
  for (const path of worktreesDirectories) directories.add(path);
  for (const path of [...files.map(({ path }) => join(f.root, path)), ...writes.map(({ path }) => path)]) {
    for (let parent = dirname(path); !fs.existsSync(parent); parent = dirname(parent)) directories.add(parent);
  }
  return { files, writes, temporaries, directories: [...directories] };
};
const printablePath = (f, path) => path.startsWith(`${f.root}/`) ? relative(f.root, path) : path;
const assertPreview = (variant, f, result, plan) => {
  digestResult(result);
  assert.deepEqual(result.refused, []);
  const expected = danger.judgeChange({ variant, files: plan.files, scope: danger.scopeOf(variant, f) });
  assert.deepEqual(expected.refused, []);
  assert.deepEqual(result.lines.filter((line) => line.startsWith('  ')), expected.entries.map(lineOf));
  assert.deepEqual(result.lines.filter((line) => line.endsWith(':')),
    plan.files.filter(({ before, after }) => danger.diffFiles(before, after).length).map(({ path }) => `${path}:`));
  for (const write of plan.writes) {
    const prefix = `writes: ${printablePath(f, write.path)} sha256:`;
    const line = result.lines.find((item) => item.startsWith(prefix));
    assert.ok(line, prefix);
    if (write.directory) assert.match(line.slice(prefix.length), /^[0-9a-f]{64}$/);
    else {
      const replaces = write.replaces === undefined ? '' : ` — replaces sha256:${sha(write.replaces)}`;
      assert.equal(line, prefix + sha(write.bytes) + replaces);
    }
  }
  for (const path of plan.directories) assert.ok(result.lines.includes(`writes: ${printablePath(f, path)}/ created`));
  assert.deepEqual(result.lines.filter((line) => line.startsWith('temporary: ')).sort(), plan.temporaries.sort());
  assert.ok(result.lines.includes(`scope: within the declared scope of ${variant}`));
};
const copyFixture = (t, f) => {
  const copy = fixture(t);
  for (const key of ['root', 'home', 'bin']) {
    fs.rmSync(copy[key], { recursive: true, force: true });
    fs.cpSync(f[key], copy[key], { recursive: true });
  }
  if (f.claudeDir) copy.claudeDir = join(copy.home, relative(f.home, f.claudeDir));
  return copy;
};
const assertAppliedPaths = (f, before, result, files) => {
  const after = snapshot(f);
  const changed = Object.keys(after).filter((path) => JSON.stringify(after[path]) !== JSON.stringify(before[path]));
  assert.deepEqual(Object.keys(before).filter((path) => !(path in after)), [], 'apply removes no standing path');
  const paths = result.lines.filter((line) => line.startsWith('writes: ')).map((line) =>
    line.slice(8).replace(/ — replaces sha256:[0-9a-f]{64}$/, '').replace(/ sha256:[0-9a-f]{64}$/, '').replace(/\/ created$/, ''));
  const rest = changed.filter((path) => !files.includes(path));
  for (const path of rest) assert.ok(paths.some((p) => path === p || path.startsWith(`${p}/`)), `unprinted write: ${path}`);
  for (const path of paths) assert.ok(rest.some((p) => p === path || p.startsWith(`${path}/`)), `unchanged printed path: ${path}`);
};
const snapshot = (f) => ({ ...tree(f.root),
  ...Object.fromEntries(Object.entries(tree(f.home)).map(([p, v]) => [join(f.home, p), v])) });
const asDevice = (t, path, body) => {
  const original = fs.lstatSync;
  const mocked = t.mock.method(fs, 'lstatSync', (file, ...args) => file === path ? Object.assign(Object.create(original(file)),
    { isCharacterDevice: () => true, isFile: () => false, isDirectory: () => false, isSymbolicLink: () => false }) : original(file, ...args));
  syncBuiltinESMExports();
  try {
    return body();
  } finally {
    mocked.mock.restore();
    syncBuiltinESMExports();
  }
};

const LIST_ROWS = [
  ['permissions.allow', 'Bash(ls:*)', CLASSES[3], NOTHING],
  ['permissions.ask', 'Bash(git commit:*)', NOTHING, CLASSES[3]],
  ['permissions.deny', 'Bash(npm publish:*)', NOTHING, CLASSES[3]],
  ['sandbox.network.allowedDomains', 'example.test', CLASSES[0], NOTHING],
  ['sandbox.filesystem.allowWrite', '/scratch', CLASSES[1], NOTHING],
  ['sandbox.excludedCommands', 'codex-review', CLASSES[2], NOTHING],
  ['hooks.PreToolUse', hook.buildHookSettingsEntry(), CLASSES[4], NOTHING],
  ['hooks.Stop', { hooks: [{ type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/state-block-guard.mjs"', timeout: 10 }] }, CLASSES[4], NOTHING],
  ['hooks.PostToolUse', { matcher: 'Agent', hooks: [{ type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/agent-model-report.mjs" "$CLAUDE_PROJECT_DIR/docs/ai/vehicles.json"' }] }, CLASSES[4], NOTHING],
  ['enabledMcpjsonServers', 'agent-workflow', CLASSES[4], NOTHING],
];
const SCALAR_ROWS = [
  ['permissions.defaultMode', ['default', 'acceptEdits', 'plan'], [NOTHING, CLASSES[3], NOTHING]],
  ['sandbox.enabled', [false, true], [CLASSES[3], NOTHING]],
  ['sandbox.autoAllowBashIfSandboxed', [false, true], [NOTHING, CLASSES[3]]],
];
const judged = (before, after, path = SETTINGS) =>
  danger.judgeChange({ variant: 'table', files: [{ path, before, after }], scope: { admits: () => true } });

describe('spec:init-project/S21 closed classification table and key-level diff', () => {
  it('exports a frozen closed table and pure entry points', () => {
    assert.deepEqual(danger.diffFiles(null, {}), []);
    assert.deepEqual(danger.CHANGE_CLASSES, CLASSES);
    assert.ok(Object.isFrozen(danger.CHANGE_CLASSES));
    assert.ok(Object.isFrozen(danger.KEY_TABLE));
    assert.deepEqual(Object.keys(danger.KEY_TABLE).sort(),
      [...LIST_ROWS, ...SCALAR_ROWS].map(([key]) => key).concat('sandbox.credentials.envVars', 'mcpServers', 'attribution').sort());
    assert.equal(danger.CHANGE_CLASSES[danger.KEY_TABLE.attribution], NOTHING);
    for (const name of ['judgeChange', 'scopeOf', 'plannedChange', 'checkApply', 'main']) assert.equal(typeof danger[name], 'function');
  });
  for (const [key, value, addedClass, removedClass] of LIST_ROWS) it(`${key}: additions and removals over absent, empty and populated files`, () => {
    const populated = atKey(key, [value]);
    for (const empty of [null, {}, atKey(key, [])]) {
      for (const [before, after, change, kind] of [[empty, populated, 'added', addedClass], [populated, empty, 'removed', removedClass]]) {
        const entry = { key, change, value };
        assert.deepEqual(danger.diffFiles(before, after), [entry]);
        assert.deepEqual(judged(before, after), { entries: [{ ...entry, path: SETTINGS, class: kind }], refused: [] });
      }
    }
    assert.deepEqual(danger.diffFiles(populated, structuredClone(populated)), []);
    const replacement = typeof value === 'string' ? `${value}-other` : { ...value, matcher: 'Write' };
    assert.deepEqual(sorted(danger.diffFiles(populated, atKey(key, [replacement]))),
      sorted([{ key, change: 'removed', value }, { key, change: 'added', value: replacement }]));
  });
  for (const [key, values, kinds] of SCALAR_ROWS) it(`${key}: each value and both directions, including scalar removals`, () => {
    for (const [index, value] of values.entries()) {
      const after = atKey(key, value);
      for (const prior of [undefined, ...values.filter((v) => v !== value)]) {
        for (const before of prior === undefined ? [null, {}] : [atKey(key, prior)]) {
          const entry = prior === undefined ? { key, change: 'added', value } : { key, change: 'altered', value, previous: prior };
          assert.deepEqual(danger.diffFiles(before, after), [entry]);
          assert.deepEqual(judged(before, after), { entries: [{ ...entry, path: SETTINGS, class: kinds[index] }], refused: [] });
        }
      }
      for (const empty of [null, {}]) assert.deepEqual(danger.diffFiles(after, empty), [{ key, change: 'removed', value }]);
      assert.deepEqual(danger.diffFiles(after, structuredClone(after)), []);
    }
  });
  it('credentials compare by name, add deny without widening, and refuse every removal or alteration', () => {
    const key = 'sandbox.credentials.envVars';
    const value = { name: 'TOKEN', mode: 'deny' };
    const populated = atKey(key, [value]);
    for (const before of [null, {}, atKey(key, [])]) {
      assert.deepEqual(judged(before, populated), { entries: [{ path: SETTINGS, key, change: 'added', value, class: NOTHING }], refused: [] });
    }
    const masked = { name: 'NPM_TOKEN', mode: 'mask' };
    for (const [before, after, entry] of [
      [atKey(key, [{ ...masked, mode: 'deny' }, masked]), atKey(key, [{ ...masked, mode: 'deny' }]), { change: 'removed', value: masked }],
      [populated, {}, { change: 'removed', value }],
      [populated, atKey(key, [{ ...value, mode: 'mask' }]), { change: 'altered', value: { ...value, mode: 'mask' }, previous: value }],
      [populated, atKey(key, [{ ...value, extra: true }]), { change: 'altered', value: { ...value, extra: true }, previous: value }]]) {
      assert.deepEqual(danger.diffFiles(before, after), [{ key, ...entry }]);
      assert.deepEqual(judged(before, after).refused, [{ path: SETTINGS, key, reason: 'credentials entry removed or altered' }]);
    }
    const twice = atKey(key, [{ name: 'GITHUB_TOKEN', mode: 'deny' }, { name: 'GITHUB_TOKEN', mode: 'deny' }]);
    assert.deepEqual(danger.diffFiles(twice, atKey(key, [{ name: 'GITHUB_TOKEN', mode: 'deny' }])), []);
    assert.deepEqual(danger.diffFiles(populated, atKey(key, [{ mode: 'deny', name: 'TOKEN' }])), []);
    assert.deepEqual(sorted(danger.diffFiles(populated, atKey(key, [{ name: 'OTHER', mode: 'deny' }]))),
      sorted([{ key, change: 'removed', value }, { key, change: 'added', value: { name: 'OTHER', mode: 'deny' } }]));
  });
  it('MCP servers diff individually and classify additions, alterations and removals', () => {
    const key = 'mcpServers.agent-workflow';
    const value = buildServerEntry(join(TOOLS, 'mcp-server.mjs'));
    const populated = { mcpServers: { 'agent-workflow': value } };
    for (const empty of [null, {}, { mcpServers: {} }]) {
      for (const [before, after, change, kind] of [[empty, populated, 'added', CLASSES[4]], [populated, empty, 'removed', NOTHING]]) {
        assert.deepEqual(danger.diffFiles(before, after), [{ key, change, value }]);
        const result = danger.judgeChange({ variant: 'table', files: [{ path: '.mcp.json', before, after }], scope: { admits: () => true } });
        assert.deepEqual(result, { entries: [{ path: '.mcp.json', key, change, value, class: kind }], refused: [] });
      }
    }
    const altered = buildServerEntry('/other.mjs');
    const after = { mcpServers: { 'agent-workflow': altered } };
    assert.deepEqual(danger.diffFiles(populated, after), [{ key, change: 'altered', value: altered, previous: value }]);
    assert.deepEqual(judged(populated, after, '.mcp.json'), {
      entries: [{ path: '.mcp.json', key, change: 'altered', value: altered, previous: value, class: CLASSES[4] }], refused: [] });
    assert.deepEqual(sorted(danger.diffFiles(populated, { mcpServers: { other: value } })), sorted([
      { key, change: 'removed', value }, { key: 'mcpServers.other', change: 'added', value }]));
    assert.deepEqual(judged(null, { mcpServers: { other: value } }, '.mcp.json'), {
      entries: [{ path: '.mcp.json', key: 'mcpServers.other', change: 'added', value, class: CLASSES[4] }], refused: [] });
    assert.deepEqual(danger.diffFiles(populated, structuredClone(populated)), []);
  });
  const refusals = [
    ['env', { A: '1' }, 'unknown key'], ['sandbox.foo', 1, 'unknown key'],
    ['sandbox.credentials.files', ['/secret'], 'unknown key'],
    ...LIST_ROWS.map(([key]) => [key, 'not-an-array', 'wrong type']),
    ['sandbox.enabled', 'true', 'wrong type'], ['sandbox.autoAllowBashIfSandboxed', 1, 'wrong type'],
    ['permissions.defaultMode', false, 'wrong type'], ['mcpServers', [], 'wrong type'],
    ['sandbox.credentials.envVars', [{ mode: 'deny' }], 'wrong type'],
  ];
  for (const [key, value, reason] of refusals) it(`${key}: refuses ${reason} despite an admitting scope`, () => {
    const path = key === 'mcpServers' ? '.mcp.json' : SETTINGS;
    for (const [before, after, change, changedValue] of [[null, atKey(key, value), 'added', value],
      [atKey(key, value), {}, 'removed', value], [atKey(key, value), atKey(key, null), 'altered', null]]) {
      const entry = { key, change, value: changedValue, ...(change === 'altered' ? { previous: value } : {}) };
      assert.deepEqual(danger.diffFiles(before, after), [entry]);
      const result = judged(before, after, path);
      assert.deepEqual(result.refused, [{ path, key, reason }]);
      if (reason === 'unknown key') assert.deepEqual(result.entries, [{ ...entry, path, class: null }]);
    }
  });
});

describe('spec:init-project/S22 real writers, declared scopes and unchanged trees', () => {
  for (const variant of VARIANTS) it(`${variant}: real preview, created directories, copy apply and already applied`, (t) => {
    const f = fixture(t);
    if (variant.endsWith('.differing')) put(join(f.root, '.mcp.json'), JSON.stringify({ mcpServers: { 'agent-workflow': buildServerEntry('/old.mjs') } }));
    const originalHashes = hashes(f);
    const plan = unchanged(f, () => expectedPlan(variant, f));
    unchanged(f, () => {
      const result = danger.checkApply(variant, f);
      assertPreview(variant, f, result, plan);
      if (variant.endsWith('.differing')) assert.ok(result.lines.some((line) => line.startsWith('  mcpServers.agent-workflow: altered ')
        && line.split(' → ')[0].includes('/old.mjs') && line.split(' → ')[1]?.includes(join(TOOLS, 'mcp-server.mjs'))));
      assert.deepEqual(danger.checkApply(variant, f), result, 'stable digest');
      const cli = capture(f, () => { throw new Error('preview spawned'); });
      assert.equal(danger.main(argvFor(variant, f), cli.io), 0);
      assert.deepEqual(cli.lines, result.lines);
      assert.deepEqual(cli.errors, []);
    });
    const copy = copyFixture(t, f);
    const before = snapshot(copy);
    const settingsBefore = new Map([SETTINGS, '.mcp.json', '.claude/settings.local.json'].map((path) => [path, json(join(copy.root, path))]));
    const result = unchanged(copy, () => danger.checkApply(variant, copy));
    const cli = capture(copy);
    assert.equal(danger.main([...argvFor(variant, copy), '--apply', '--expect', result.digest], cli.io), 0);
    assert.deepEqual(cli.lines, result.lines);
    for (const [path, data] of settingsBefore) {
      const entries = danger.diffFiles(data, json(join(copy.root, path)));
      const header = result.lines.indexOf(`${path}:`);
      const printed = header < 0 ? [] : result.lines.slice(header + 1).filter((line, i, tail) =>
        line.startsWith('  ') && tail.slice(0, i).every((prior) => prior.startsWith('  ')));
      const judgedEntries = danger.judgeChange({ variant, files: [{ path, before: data, after: json(join(copy.root, path)) }], scope: danger.scopeOf(variant, copy) });
      assert.deepEqual(printed, judgedEntries.entries.map(lineOf));
      assert.deepEqual(sorted(judgedEntries.entries.map(({ path: _, class: __, ...entry }) => entry)), sorted(entries));
    }
    assertAppliedPaths(copy, before, result, [SETTINGS, '.mcp.json', '.claude/settings.local.json']);
    unchanged(copy, () => {
      const applied = danger.checkApply(variant, copy);
      digestResult(applied);
      assert.deepEqual(applied.lines.slice(0, -1), [`nothing to change: ${variant} is already applied`]);
      assert.deepEqual(applied.refused, []);
      assert.equal(danger.main(argvFor(variant, copy), capture(copy).io), 0);
    });
    assert.deepEqual(hashes(f), originalHashes, 'original retained while copy applied');
  });
  const createCoreFixture = (testContext, { wired = false, hookBytes, local = false, allow = coreEntries } = {}) => {
    const fixtureProject = fixture(testContext);
    const settings = { permissions: { allow, ask: [FOREIGN_FIRST], deny: [FOREIGN_SECOND], defaultMode: 'default' } };
    put(join(fixtureProject.root, SETTINGS), JSON.stringify(wired ? hook.mergeHookEntry(settings) : settings));
    if (hookBytes !== undefined) put(join(fixtureProject.root, hook.HOOK_FILE_REL), hookBytes);
    if (local) put(join(fixtureProject.root, localSettingsFile), JSON.stringify(atKey(ALLOW_KEY, coreEntries)));
    return fixtureProject;
  };
  const assertCorePreview = (fixtureProject, preview) => {
    const settings = json(join(fixtureProject.root, SETTINGS));
    const removed = settings.permissions.allow.filter((entry) => velocity.UNIVERSAL_READONLY_ALLOWLIST.includes(entry));
    assert.deepEqual(preview.lines.filter((line) => line.startsWith('  ')),
      removed.map((entry) => lineOf({ key: ALLOW_KEY, change: 'removed', value: entry, class: NOTHING })));
    assert.deepEqual(preview.refused, []);
    assert.ok(preview.lines.includes(`scope: within the declared scope of ${CORE_SEEDS}`));
    assert.ok(!preview.lines.some((line) => line.includes(localSettingsFile)));
    digestResult(preview);
  };
  const coreBundle = fs.readFileSync(hook.BUNDLED_HOOK_PATH);
  const interleaved = [FOREIGN_FIRST, coreEntries[0], FOREIGN_SECOND, coreEntries[1], FOREIGN_FIRST];
  const createLine = `writes: ${hook.HOOK_FILE_REL} sha256:${sha(coreBundle)}`;
  const coreCases = [
    ['unwired', {}, []],
    ['wired current', { wired: true, hookBytes: coreBundle }, []],
    ['wired old', { wired: true, hookBytes: OLD }, [`${createLine} \u2014 replaces sha256:${sha(OLD)}`]],
    ['wired absent', { wired: true }, [createLine, 'writes: .claude/hooks/ created']],
    ['foreign entries interleaved and repeated', { allow: interleaved }, []],
    ['local seeds, unwired', { local: true }, []],
    ['local seeds, wired current', { local: true, wired: true, hookBytes: coreBundle }, []],
  ];
  for (const [title, setup, writes] of coreCases) it(`core-seeds: ${title}, exact preview, real copy apply, and no remaining change`, (testContext) => {
    const fixtureProject = createCoreFixture(testContext, setup);
    const preview = unchanged(fixtureProject, () => danger.checkApply(CORE_SEEDS, fixtureProject));
    assertCorePreview(fixtureProject, preview);
    assert.deepEqual(preview.lines.filter((line) => line.startsWith('writes: ')), writes);
    unchanged(fixtureProject, () => {
      assert.deepEqual(danger.checkApply(CORE_SEEDS, fixtureProject), preview);
      const consoleRun = capture(fixtureProject, () => { throw new Error('preview spawned'); });
      assert.equal(danger.main(argvFor(CORE_SEEDS, fixtureProject), consoleRun.io), 0);
      assert.deepEqual(consoleRun.lines, preview.lines);
      assert.deepEqual(consoleRun.errors, []);
    });
    const copy = copyFixture(testContext, fixtureProject);
    const before = snapshot(copy);
    const settingsBefore = json(join(copy.root, SETTINGS));
    const consoleRun = capture(copy, (argumentList, options) => {
      const outcome = spawnSync(process.execPath, argumentList.slice(1), { cwd: options.cwd, env: options.env, encoding: 'utf8' });
      assert.deepEqual([outcome.status, outcome.signal, outcome.error], [0, null, undefined], outcome.stderr);
      return outcome;
    });
    assert.equal(danger.main([...argvFor(CORE_SEEDS, copy), '--apply', '--expect', preview.digest], consoleRun.io), 0, consoleRun.errors.join('\n'));
    assert.deepEqual(consoleRun.lines, preview.lines);
    const written = json(join(copy.root, SETTINGS));
    assert.deepEqual(written, { ...settingsBefore, permissions: { ...settingsBefore.permissions,
      allow: settingsBefore.permissions.allow.filter((entry) => !velocity.UNIVERSAL_READONLY_ALLOWLIST.includes(entry)) } });
    assert.deepEqual(danger.diffFiles(settingsBefore, written).map((entry) => lineOf({ ...entry, class: NOTHING })),
      preview.lines.filter((line) => line.startsWith('  ')));
    assertAppliedPaths(copy, before, preview, [SETTINGS]);
    const after = snapshot(copy);
    const changedPaths = Object.keys(after).filter((path) => JSON.stringify(after[path]) !== JSON.stringify(before[path]));
    const printedPaths = writes.map((line) => line.slice('writes: '.length).split(' sha256:')[0].replace(/\/ created$/, ''));
    assert.deepEqual(changedPaths.sort(), [SETTINGS, ...printedPaths].sort());
    if (writes.length) assert.deepEqual(fs.readFileSync(join(copy.root, hook.HOOK_FILE_REL)), coreBundle);
    assert.deepEqual(unchanged(copy, () => danger.checkApply(CORE_SEEDS, copy)).lines.slice(0, -1),
      [`nothing to change: ${CORE_SEEDS} is already applied`]);
  });
  const structuralPlants = [
    ['foreign order', SETTINGS, ALLOW_KEY, [FOREIGN_SECOND, FOREIGN_FIRST, FOREIGN_FIRST]],
    ['foreign repeat', SETTINGS, ALLOW_KEY, [FOREIGN_FIRST, FOREIGN_SECOND]],
    ['foreign removal', SETTINGS, ALLOW_KEY, [FOREIGN_FIRST, FOREIGN_FIRST]],
    ['foreign addition', SETTINGS, ALLOW_KEY, [FOREIGN_FIRST, FOREIGN_SECOND, FOREIGN_FIRST, FOREIGN_ADDED]],
    ['another key', SETTINGS, 'permissions.defaultMode', 'plan'],
    ['ask removal', SETTINGS, ASK_KEY, []],
    ['deny removal', SETTINGS, DENY_KEY, []],
    ['local file', localSettingsFile, ALLOW_KEY, []],
  ];
  for (const [title, path, key, replacement] of structuralPlants) it(`core-seeds: refuses ${title} naming ${key} or ${path}`, (testContext) => {
    const fixtureProject = createCoreFixture(testContext, { allow: interleaved, local: true });
    const projectBefore = json(join(fixtureProject.root, SETTINGS));
    const projectAfter = { ...projectBefore, permissions: { ...projectBefore.permissions,
      allow: projectBefore.permissions.allow.filter((entry) => !velocity.UNIVERSAL_READONLY_ALLOWLIST.includes(entry)) } };
    const scope = unchanged(fixtureProject, () => danger.scopeOf(CORE_SEEDS, fixtureProject));
    assert.deepEqual(unchanged(fixtureProject, () => danger.judgeChange({
      variant: CORE_SEEDS, files: [{ path: SETTINGS, before: projectBefore, after: projectAfter }], scope,
    })).refused, []);
    const before = json(join(fixtureProject.root, path));
    const after = structuredClone(before);
    after.permissions.allow = before.permissions.allow.filter((entry) => !velocity.UNIVERSAL_READONLY_ALLOWLIST.includes(entry));
    after.permissions[key.split('.')[1]] = replacement;
    const judgement = unchanged(fixtureProject, () => danger.judgeChange({
      variant: CORE_SEEDS, files: [{ path, before, after }], scope,
    }));
    assert.ok(judgement.refused.some((entry) => entry.path === path && (entry.key === key || entry.key === path)),
      JSON.stringify(judgement));
  });
  const hookPlants = [
    ['another hook file', { wired: true, hookBytes: OLD }, FOREIGN_HOOK],
    ['unwired hook', { hookBytes: OLD }, hook.HOOK_FILE_REL],
    ['current hook', { wired: true, hookBytes: coreBundle }, hook.HOOK_FILE_REL],
  ];
  for (const [title, setup, path] of hookPlants) it(`core-seeds: refuses a write to ${title}`, async (testContext) => {
    const { planCoreSeeds } = await import('./core-seeds/index.mjs');
    const fixtureProject = createCoreFixture(testContext, setup);
    const plan = unchanged(fixtureProject, () => planCoreSeeds({ root: fixtureProject.root }));
    const plantPlan = () => ({ ...plan, hookWired: true, hookCurrent: false,
      hookChange: { path: join(fixtureProject.root, path), content: coreBundle.toString('utf8') } });
    const judgement = unchanged(fixtureProject, () => danger.checkApply(CORE_SEEDS, fixtureProject, { planCoreSeeds: plantPlan }));
    assert.ok(judgement.refused.some((entry) => entry.path === path && entry.key === path), JSON.stringify(judgement));
    assert.equal(judgement.lines.at(-2), 'nothing written');
    unchanged(fixtureProject, () => {
      const consoleRun = capture(fixtureProject, () => { throw new Error('refused writer spawned'); });
      consoleRun.io.planCoreSeeds = plantPlan;
      assert.equal(danger.main([...argvFor(CORE_SEEDS, fixtureProject), '--apply', '--expect', judgement.digest], consoleRun.io), 1);
      assert.deepEqual(consoleRun.lines, judgement.lines);
      assert.deepEqual(consoleRun.errors, []);
    });
  });
  const stopCases = [
    ['malformed settings', {}, (fixtureProject) => put(join(fixtureProject.root, SETTINGS), '{')],
    ['linked project settings', {}, (fixtureProject) => {
      const settings = join(fixtureProject.root, SETTINGS);
      const target = join(fixtureProject.root, 'settings-copy.json');
      put(target, fs.readFileSync(settings));
      fs.rmSync(settings);
      fs.symlinkSync(target, settings);
    }],
  ];
  for (const [title, setup, prepare] of stopCases) it(`core-seeds: real writer stop for ${title}, exit 3 before judgement`, async (testContext) => {
    const { planCoreSeeds } = await import('./core-seeds/index.mjs');
    const fixtureProject = createCoreFixture(testContext, setup);
    prepare(fixtureProject);
    unchanged(fixtureProject, () => {
      assert.throws(() => planCoreSeeds({ root: fixtureProject.root }), (error) => {
        assert.equal(typeof error.code, 'string');
        const consoleRun = capture(fixtureProject, () => { throw new Error('stopped writer spawned'); });
        assert.equal(danger.main(argvFor(CORE_SEEDS, fixtureProject), consoleRun.io), 3);
        assert.deepEqual([...consoleRun.lines, ...consoleRun.errors], [error.message]);
        return true;
      });
    });
  });
  it('core-seeds: local seeds over a wired old hook exit 3 naming the local file and its entries', (testContext) => {
    const fixtureProject = createCoreFixture(testContext, { wired: true, hookBytes: OLD, local: true });
    unchanged(fixtureProject, () => {
      const consoleRun = capture(fixtureProject, () => { throw new Error('stopped writer spawned'); });
      assert.equal(danger.main(argvFor(CORE_SEEDS, fixtureProject), consoleRun.io), 3);
      const message = [...consoleRun.lines, ...consoleRun.errors].join('\n');
      for (const name of [localSettingsFile, ...coreEntries]) assert.ok(message.includes(name), message);
    });
  });
  for (const path of [SETTINGS, localSettingsFile]) it(`core-seeds: masked ${path} exits 3 before judgement`, (testContext) => {
    const fixtureProject = createCoreFixture(testContext, { local: true });
    unchanged(fixtureProject, () => asDevice(testContext, join(fixtureProject.root, path), () => {
      const consoleRun = capture(fixtureProject, () => { throw new Error('masked writer spawned'); });
      assert.equal(danger.main(argvFor(CORE_SEEDS, fixtureProject), consoleRun.io), 3);
      assert.deepEqual(consoleRun.lines, [`masked: ${path}`]);
      assert.deepEqual(consoleRun.errors, []);
    }));
  });
  const plants = [
    ['a host of a bridge no slot uses', 'bridge-tier', 'sandbox.network.allowedDomains', () => {
      const [agy, codex] = ['antigravity-cli-bridge', 'codex-cli-bridge'].map(getBridgeHosts);
      return agy.find((host) => !codex.includes(host));
    }],
    ['non-wrapper exclusion', 'bridge-tier', 'sandbox.excludedCommands', () => 'codex-exec'],
    ['unaudited allow', 'velocity-core', 'permissions.allow', () => 'Bash(node:*)'],
    ...['velocity-core', 'kit-tools-tier', 'bridge-tier'].map((variant) => ['core allow', variant, ALLOW_KEY, () => coreEntries[0]]),
    ['writer apply rule', 'kit-tools-tier', 'permissions.allow', () => `Bash(node ${join(TOOLS, 'gate-hook.mjs')} --apply)`],
    ['source-size write rule', 'kit-tools-tier', 'permissions.allow', () => `Bash(node ${join(TOOLS, 'source-size-check.mjs')} --write-baseline)`],
    ['final gates rule', 'kit-tools-tier', 'permissions.allow', (f) => `Bash(node ${join(TOOLS, 'run-gates.mjs')} --cwd ${f.root} --final)`],
    ['foreign hook command', 'gate-hook', 'hooks.PreToolUse', () => ({ matcher: 'Bash', hooks: [{ type: 'command', command: 'node other.mjs' }] })],
    ['other MCP server path', 'mcp-channel', 'mcpServers.agent-workflow', () => buildServerEntry('/other/mcp-server.mjs')],
    ['unsafe default mode', 'autonomy-render', 'permissions.defaultMode', () => 'bypassPermissions'],
  ];
  for (const [title, variant, key, valueOf] of plants) it(`${variant}: refuses ${title} naming ${key}`, (t) => {
    const f = fixture(t);
    fs.rmSync(join(f.bin, 'agy-review'));
    const value = valueOf(f);
    assert.notEqual(value, undefined, 'fixture has a bridge-specific host');
    unchanged(f, () => {
      const after = atKey(key, LIST_ROWS.some(([name]) => key === name) ? [value] : value);
      const path = key.startsWith('mcpServers.') ? '.mcp.json' : SETTINGS;
      assert.deepEqual(danger.diffFiles(null, after), [{ key, change: 'added', value }]);
      const result = danger.judgeChange({ variant, files: [{ path, before: null, after }], scope: danger.scopeOf(variant, f) });
      assert.deepEqual(result.refused, [{ path, key, reason: `beyond the declared scope of ${variant}` }]);
    });
  });
  it('a render with no claude refuses and names every removed credentials entry, exit 1', (t) => {
    const f = fixture(t);
    fs.rmSync(join(f.bin, 'claude'));
    const entries = ['NPM_TOKEN', 'GITHUB_TOKEN'].map((name) => ({ name, mode: 'deny' }));
    put(join(f.root, SETTINGS), JSON.stringify(atKey('sandbox.credentials.envVars', entries)));
    unchanged(f, () => {
      const result = danger.checkApply('autonomy-render', f);
      assert.equal(result.refused.length, entries.length);
      for (const value of entries) assert.ok(result.lines.some((line) =>
        line.startsWith(`  sandbox.credentials.envVars: removed ${JSON.stringify(value)} — `)));
      for (const refused of result.refused) assert.deepEqual(refused, {
        path: SETTINGS, key: 'sandbox.credentials.envVars', reason: 'credentials entry removed or altered' });
      assert.ok(result.lines.includes('nothing written'));
      const cli = capture(f, () => { throw new Error('refusal spawned'); });
      assert.equal(danger.main(argvFor('autonomy-render', f), cli.io), 1);
      assert.deepEqual(cli.lines, result.lines);
    });
  });
  it('a planned write outside the variant scope refuses naming its path, nothing written', (t) => {
    const f = fixture(t);
    const claudeDir = join(f.home, 'elsewhere');
    const scoped = skillTargets({ home: f.home, claudeDir: join(f.home, '.claude') }).map(({ path }) => path);
    const outside = skillTargets({ home: f.home, claudeDir }).map(({ path }) => path).filter((path) => !scoped.includes(path));
    unchanged(f, () => {
      const result = danger.checkApply('jev-skill', f, { claudeDir });
      assert.equal(outside.length, 1);
      assert.ok(result.refused.some(({ path, key }) => path === outside[0] && key === outside[0]));
      assert.ok(result.refused.every(({ reason }) => reason === 'beyond the declared scope of jev-skill'));
      assert.equal(result.lines.at(-2), 'nothing written');
    });
  });
  it('a character-device settings mask halts before judgement and prints masked at exit 3', (t) => {
    const f = fixture(t);
    put(join(f.root, SETTINGS), '{}');
    unchanged(f, () => {
      const original = fs.lstatSync;
      const mocked = t.mock.method(fs, 'lstatSync', (path, ...args) => path === join(f.root, SETTINGS)
        ? Object.assign(Object.create(original(path)), { isCharacterDevice: () => true, isFile: () => false })
        : original(path, ...args));
      syncBuiltinESMExports();
      try {
        assert.throws(() => danger.checkApply('velocity-core', f), (error) =>
          error.code === 'CHECK_HALTED' && JSON.stringify(error.lines) === JSON.stringify([`masked: ${SETTINGS}`]));
        const cli = capture(f, () => ({ status: 0 }));
        assert.equal(danger.main(argvFor('velocity-core', f), cli.io), 3);
        assert.deepEqual(cli.lines, [`masked: ${SETTINGS}`]);
      } finally {
        mocked.mock.restore();
        syncBuiltinESMExports();
      }
    });
  });
  for (const [title, setup] of [
    ['malformed settings', (f) => put(join(f.root, SETTINGS), '{')],
    ['unsafe mode', (f) => put(join(f.root, SETTINGS), JSON.stringify(atKey('permissions.defaultMode', 'bypassPermissions')))],
    ['symlinked target', (f) => {
      put(join(f.root, 'other.json'), '{}');
      fs.mkdirSync(join(f.root, '.claude'));
      fs.symlinkSync(join(f.root, 'other.json'), join(f.root, SETTINGS));
    }],
  ]) it(`writer dry-run refusal: ${title}, exit 3`, (t) => {
    const f = fixture(t);
    setup(f);
    unchanged(f, () => {
      let message;
      try {
        velocity.writeVelocityProfile({ cwd: f.root, dryRun: true }, writerDeps(f));
      } catch (error) {
        message = error.message;
      }
      assert.ok(message, 'real writer refuses the fixture');
      assert.throws(() => danger.checkApply('velocity-core', f), (error) =>
        error.code === 'CHECK_HALTED' && JSON.stringify(error.lines) === JSON.stringify([message]));
      const cli = capture(f, () => ({ status: 0 }));
      assert.equal(danger.main(argvFor('velocity-core', f), cli.io), 3);
      assert.ok([...cli.lines, ...cli.errors].includes(message));
    });
  });
  it('an unreadable bridge manifest preserves the real writer refusal and exits 3', (t) => {
    const f = fixture(t);
    const path = join(TOOLS, '../bridges/codex-cli-bridge/capability.json');
    unchanged(f, () => {
      const original = fs.readFileSync;
      const mocked = t.mock.method(fs, 'readFileSync', (file, ...args) => {
        if (file === path) throw Object.assign(new Error('fixture manifest unreadable'), { code: 'EACCES' });
        return original(file, ...args);
      });
      syncBuiltinESMExports();
      try {
        let message;
        try {
          velocity.writeVelocityProfile({ cwd: f.root, dryRun: true, bridgeTier: true }, writerDeps(f));
        } catch (error) {
          message = error.message;
        }
        assert.ok(message, 'the real writer refuses an unreadable manifest');
        assert.throws(() => danger.checkApply('bridge-tier', f), (error) =>
          error.code === 'CHECK_HALTED' && JSON.stringify(error.lines) === JSON.stringify([message]));
        const cli = capture(f, () => ({ status: 0 }));
        assert.equal(danger.main(argvFor('bridge-tier', f), cli.io), 3);
        assert.ok([...cli.lines, ...cli.errors].includes(message));
      } finally {
        mocked.mock.restore();
        syncBuiltinESMExports();
      }
    });
  });
});

describe('spec:jev-guide/S38 the danger check over jev-skill.not-current by proof over the real plan', () => {
  const KIT_SKILL = 'jev-skill.not-current';
  const BEYOND = `beyond the declared scope of ${KIT_SKILL}`;
  const VENDORED = Object.fromEntries(Object.entries(SKILL_FILES).map(([name, shipped]) => [name, fs.readFileSync(join(TOOLS, '../references/vendor/typesafe-ai', shipped))]));
  const PAIRS = { current: VENDORED, earlier: { 'SKILL.md': 'earlier skill\n', LICENSE: 'earlier license\n' },
    foreign: { ...VENDORED, 'notes.txt': 'mine\n' }, nopin: { 'SKILL.md': 'no pin skill\n', LICENSE: 'no pin license\n' } };
  // A second pin, matching no entry of SKILL_PINS, placed after SKILL_PINS[0]: the plan and the acceptance both read it.
  const pins = [...SKILL_PINS, { tag: 'fixture-earlier', commit: 'fixture', digests: Object.fromEntries(Object.keys(SKILL_FILES).map((name) => [name, sha(PAIRS.earlier[name])])) }];
  const skillHome = (f, states) => skillTargets({ home: f.home, claudeDir: join(f.home, '.claude') }).map(({ path }, index) => {
    for (const [name, bytes] of Object.entries(PAIRS[states[index]] ?? {})) put(join(path, name), bytes);
    return path;
  });
  const assertRefusesEveryWrite = (result, plan) => {
    const paths = [...plan.writes.map(({ path }) => path), ...plan.directories].sort();
    assert.ok(plan.writes.length > 0, 'something is planned');
    assert.deepEqual(result.refused.map(({ path }) => path).sort(), paths);
    for (const path of paths) assert.ok(result.lines.includes(`refused: ${path} ${path} — ${BEYOND}`), path);
    assert.equal(result.lines.at(-2), 'nothing written');
  };
  const refusedRun = (f) => capture(f, () => { throw new Error('a refused check spawned'); });

  it('over one current, one absent and one earlier target: writes and temporaries within scope, exit 0 with --claude-dir; the real apply on a copy leaves every target current', (t) => {
    const f = fixture(t);
    skillHome(f, ['current', null, 'earlier']);
    f.claudeDir = join(f.home, '.claude');
    unchanged(f, () => {
      const plan = expectedPlan(KIT_SKILL, f, { pins });
      assert.equal(plan.writes.length, 2);
      const result = danger.checkApply(KIT_SKILL, f, { pins });
      assertPreview(KIT_SKILL, f, result, plan);
      assert.deepEqual(result.lines.filter((line) => line.endsWith(':') || line.startsWith('masked:')), [], 'no settings file is read or changed');
      assert.equal(danger.main(argvFor(KIT_SKILL, f), capture(f).io), 0);
    });
    const copy = copyFixture(t, f);
    const before = snapshot(copy);
    const result = unchanged(copy, () => danger.checkApply(KIT_SKILL, copy, { pins }));
    const quiet = { log: () => {}, error: () => {} };
    assert.equal(jevSkillMain(['--apply', '--claude-dir', copy.claudeDir], { ...quiet, home: copy.home, env: {}, platform: process.platform, pins }), 0);
    assertAppliedPaths(copy, before, result, []);
    const io = { lstat: fs.lstatSync, readdir: fs.readdirSync, readFile: fs.readFileSync, pins };
    assert.deepEqual(skillTargets({ home: copy.home, claudeDir: copy.claudeDir }).map((target) => skillState(target, io).state), ['current', 'current', 'current']);
  });

  it('over a home where no target reads current or earlier, each planned write and created directory is refused, nothing written, exit 1', (t) => {
    for (const states of [[null, null, null], ['foreign', null, 'nopin']]) {
      const f = fixture(t);
      skillHome(f, states);
      unchanged(f, () => {
        const result = danger.checkApply(KIT_SKILL, f);
        assertRefusesEveryWrite(result, expectedPlan(KIT_SKILL, f));
        const cli = refusedRun(f);
        assert.equal(danger.main(argvFor(KIT_SKILL, f), cli.io), 1);
        assert.deepEqual(cli.lines, result.lines);
      });
    }
  });

  it('a --claude-dir whose judged targets hold no copy at a kit pin is refused though <home>/.claude holds a current one', (t) => {
    const f = fixture(t);
    skillHome(f, [null, 'current', null]);
    f.claudeDir = join(f.home, 'elsewhere');
    unchanged(f, () => {
      const result = danger.checkApply(KIT_SKILL, f);
      assertRefusesEveryWrite(result, expectedPlan(KIT_SKILL, f));
      assert.equal(danger.main(argvFor(KIT_SKILL, f), refusedRun(f).io), 1);
    });
  });

  it('over a home whose every target reads earlier by the second pin: a writes: line per target with both temporary prefixes, within scope', (t) => {
    const f = fixture(t);
    skillHome(f, ['earlier', 'earlier', 'earlier']);
    unchanged(f, () => {
      const plan = expectedPlan(KIT_SKILL, f, { pins });
      assert.deepEqual([plan.writes.length, plan.temporaries.length], [3, 6]);
      const result = danger.checkApply(KIT_SKILL, f, { pins });
      assertPreview(KIT_SKILL, f, result, plan);
      assert.equal(result.lines.some((line) => line.startsWith('writes: ') && line.includes(' — replaces')), false);
    });
  });

  it('a plan read current through node:fs is refused when the acceptance, read through the check\'s own seams, finds the last copy gone', (t) => {
    const f = fixture(t);
    const [codex] = skillHome(f, ['current', null, null]);
    const lstat = (path, ...args) => {
      if (path === codex || path.startsWith(`${codex}/`)) throw Object.assign(new Error(`ENOENT: ${path}`), { code: 'ENOENT' });
      return fs.lstatSync(path, ...args);
    };
    unchanged(f, () => {
      const plan = expectedPlan(KIT_SKILL, f);
      assert.equal(plan.writes.length, 2, 'the plan reads the Codex copy current');
      assertRefusesEveryWrite(danger.checkApply(KIT_SKILL, f, { lstat }), plan);
    });
  });

  it('over an accepted home a planted plan\'s writes outside the skill targets are refused, with their created directories', (t) => {
    const f = fixture(t);
    skillHome(f, ['current', 'current', 'current']);
    const roots = [join(f.home, '.agents', 'skills', 'other'), join(f.home, '.ssh')];
    const planted = roots.map((root) => ({ agent: 'planted', base: f.home, root, path: join(root, 'typesafe-ai'), state: 'absent', tag: null, reason: null, action: 'install' }));
    const owns = [];
    const planOf = (io) => {
      const own = planFor(io);
      owns.push(own.targets.map(({ action }) => action));
      return { ...own, targets: [...own.targets, ...planted] };
    };
    unchanged(f, () => {
      const result = danger.checkApply(KIT_SKILL, f, { planFor: planOf });
      assert.deepEqual(owns.at(-1), ['keep', 'keep', 'keep'], 'the check plans through deps.planFor over jev-skill\'s own plan');
      assert.deepEqual(result.refused.map(({ path }) => path).sort(), [...planted.map(({ path }) => path), ...roots].sort());
      assert.ok(result.refused.every(({ reason }) => reason === BEYOND));
      assert.equal(result.lines.at(-2), 'nothing written');
    });
  });
});

describe('spec:init-project/S39 — the danger check over worktrees-dir by proof', () => {
  const variant = 'worktrees-dir';
  const local = '.claude/settings.local.json';
  const key = 'sandbox.filesystem.allowWrite';
  const reason = 'beyond the declared scope of worktrees-dir';
  const needWorktrees = (name) => {
    if (!(name in worktrees)) throw new Error(name + ' is absent');
    return worktrees[name];
  };
  const worktreesFixture = (t) => {
    const f = fixture(t);
    put(join(f.root, 'docs/ai/worktrees.json'), JSON.stringify({ parentDir: '../farm/deep' }));
    return f;
  };
  const unchangedWorktrees = (f, run) => unchanged(f, () => {
    const before = tree(dirname(f.root));
    try {
      return run();
    } finally {
      assert.deepEqual(tree(dirname(f.root)), before, 'whole temporary tree unchanged');
    }
  });
  for (const underHome of [false, true]) it(`no local file: exact ${underHome ? 'home-relative' : 'absolute'} grant and ordered created directories`, (t) => {
    const f = worktreesFixture(t);
    const parent = underHome ? join(f.home, 'wt') : join(dirname(f.root), 'farm/deep');
    if (underHome) put(join(f.root, 'docs/ai/worktrees.json'), JSON.stringify({ parentDir: parent }));
    unchangedWorktrees(f, () => {
      const result = danger.checkApply(variant, f);
      digestResult(result);
      assert.deepEqual(result.refused, []);
      const entry = underHome ? '~/wt' : parent;
      assert.deepEqual(result.lines, [
        `${local}:`, `  ${key}: added ${entry} — paths writable`, 'writes: .claude/ created',
        ...(!underHome ? [`writes: ${dirname(parent)}/ created`] : []),
        `writes: ${parent}/ created`, `scope: within the declared scope of ${variant}`, `digest: ${result.digest}`,
      ]);
      assert.equal(result.lines.some((line) => line.startsWith(SETTINGS) || line.startsWith('  permissions.')), false);
      const spawn = t.mock.fn(() => { throw new Error('preview spawned'); });
      const cli = capture(f, spawn);
      assert.equal(danger.main(argvFor(variant, f), cli.io), 0);
      assert.equal(spawn.mock.callCount(), 0);
      assert.deepEqual(cli.lines, result.lines);
      assert.deepEqual(cli.errors, []);
      assert.equal(entry, homeRelative(needWorktrees('worktreesGrantDir')(f.root), f.home));
    });
  });
  it('plants: only the extra grant is refused; foreign grants, project settings, removal, ask rule and outside directory are refused', (t) => {
    const f = worktreesFixture(t);
    const parent = join(dirname(f.root), 'farm/deep');
    unchangedWorktrees(f, () => {
      const scope = danger.scopeOf(variant, f);
      const result = danger.judgeChange({ variant, files: [{ path: local, before: null,
        after: atKey(key, [parent, '/elsewhere']) }], scope });
      assert.deepEqual(result.entries, [parent, '/elsewhere'].map((value) => ({ path: local, key,
        change: 'added', value, class: CLASSES[1] })));
      assert.deepEqual(result.refused, [{ path: local, key, reason }]);
      assert.equal(scope.admits(result.entries[0]), true);
      assert.equal(scope.admits(result.entries[1]), false);
      for (const [path, entryKey, before, after] of [
        [local, key, null, atKey(key, ['/elsewhere'])],
        [SETTINGS, key, null, atKey(key, [parent])],
        [local, key, atKey(key, ['/x']), atKey(key, [])],
        [local, key, atKey(key, [parent]), atKey(key, [])],
        [local, 'permissions.ask', null, atKey('permissions.ask', [askRule()])],
      ]) assert.deepEqual(danger.judgeChange({ variant, files: [{ path, before, after }], scope }).refused,
        [{ path, key: entryKey, reason }]);
      assert.equal(scope.admitsPath(join(dirname(f.root), 'elsewhere'), true), false);
      for (const path of [join(f.root, '.claude'), dirname(parent), parent]) assert.equal(scope.admitsPath(path, true), true, path);
    });
  });
  for (const coveringAncestor of [false, true]) it(`local ${coveringAncestor ? 'covering ancestor' : 'exact entry'} with existing parent: nothing to change`, (t) => {
    const f = worktreesFixture(t);
    const parent = join(dirname(f.root), 'farm/deep');
    fs.mkdirSync(parent, { recursive: true });
    put(join(f.root, local), JSON.stringify(atKey(key, [coveringAncestor ? dirname(f.root) : parent])));
    unchangedWorktrees(f, () => {
      const result = danger.checkApply(variant, f);
      digestResult(result);
      assert.deepEqual(result.refused, []);
      assert.deepEqual(result.lines, [`nothing to change: ${variant} is already applied`, `digest: ${result.digest}`]);
    });
  });
  it('local entry with absent parent: only the missing parent and ancestor are printed, no settings line', (t) => {
    const f = worktreesFixture(t);
    const parent = join(dirname(f.root), 'farm/deep');
    put(join(f.root, local), JSON.stringify(atKey(key, [parent])));
    unchangedWorktrees(f, () => {
      const result = danger.checkApply(variant, f);
      digestResult(result);
      assert.deepEqual(result.refused, []);
      assert.deepEqual(result.lines, [`writes: ${dirname(parent)}/ created`, `writes: ${parent}/ created`,
        `scope: within the declared scope of ${variant}`, `digest: ${result.digest}`]);
      assert.equal(result.lines.includes(`${local}:`), false);
    });
  });
  it('masked local settings: exit 3, masked line alone and nothing spawned', (t) => {
    const f = worktreesFixture(t);
    put(join(f.root, local), '{}');
    unchangedWorktrees(f, () => {
      const original = fs.lstatSync;
      const mocked = t.mock.method(fs, 'lstatSync', (path, ...args) => path === join(f.root, local)
        ? Object.assign(Object.create(original(path)), { isCharacterDevice: () => true, isFile: () => false })
        : original(path, ...args));
      syncBuiltinESMExports();
      try {
        const spawn = t.mock.fn(() => { throw new Error('masked local settings spawned'); });
        const cli = capture(f, spawn);
        const code = danger.main(argvFor(variant, f), cli.io);
        assert.equal(spawn.mock.callCount(), 0);
        assert.equal(code, 3);
        assert.deepEqual(cli.lines, [`masked: ${local}`]);
        assert.deepEqual(cli.errors, []);
        assert.throws(() => danger.checkApply(variant, f), (error) =>
          error.code === 'CHECK_HALTED' && JSON.stringify(error.lines) === JSON.stringify([`masked: ${local}`]));
      } finally {
        mocked.mock.restore();
        syncBuiltinESMExports();
      }
    });
  });
  for (const [title, setup, code, message] of [
    ['parent is home', (f) => put(join(f.root, 'docs/ai/worktrees.json'), JSON.stringify({ parentDir: f.home })),
      'VELOCITY_WORKTREES_HOME', /the worktrees parent dir .* is the home or holds it/],
    ['parent holds home', (f) => put(join(f.root, 'docs/ai/worktrees.json'), JSON.stringify({ parentDir: dirname(f.root) })),
      'VELOCITY_WORKTREES_HOME', /the worktrees parent dir .* is the home or holds it/],
    ['symlinked home resolves to the default parent holding the root', (f) => {
      fs.rmSync(join(f.root, 'docs/ai/worktrees.json'));
      const link = join(dirname(f.root), 'linked-home');
      fs.symlinkSync(dirname(f.root), link);
      f.home = link;
      f.env.HOME = link;
    }, 'VELOCITY_WORKTREES_HOME', /the worktrees parent dir .* is the home or holds it/],
    ['parent names a regular file', (f) => {
      put(join(dirname(f.root), 'ordinary-file'), 'sentinel');
      put(join(f.root, 'docs/ai/worktrees.json'), JSON.stringify({ parentDir: '../ordinary-file' }));
    }, 'VELOCITY_MALFORMED', /docs\/ai\/worktrees\.json: parentDir names an existing non-directory:/],
    ['malformed worktrees config', (f) => put(join(f.root, 'docs/ai/worktrees.json'), '{ nope'),
      'VELOCITY_MALFORMED', /docs\/ai\/worktrees\.json: malformed JSON/],
    ['malformed local allowWrite', (f) => put(join(f.root, local), JSON.stringify(atKey(key, ['']))),
      'VELOCITY_MALFORMED', /settings\.local\.json: sandbox\.filesystem\.allowWrite must be an array of non-blank strings/],
    ['symlinked local settings', (f) => {
      put(join(f.root, 'other.json'), '{}');
      fs.mkdirSync(join(f.root, '.claude'));
      fs.symlinkSync(join(f.root, 'other.json'), join(f.root, local));
    }, 'VELOCITY_SYMLINK', /settings\.local\.json exists but is not a regular file - refusing to clobber it/],
  ]) it(`writer refusal: ${title}, exit 3, its message alone and nothing spawned`, (t) => {
    const f = worktreesFixture(t);
    setup(f);
    unchangedWorktrees(f, () => {
      const spawn = t.mock.fn(() => { throw new Error('writer refusal spawned'); });
      const cli = capture(f, spawn);
      const status = danger.main(argvFor(variant, f), cli.io);
      assert.equal(spawn.mock.callCount(), 0);
      assert.equal(status, 3);
      const messages = [];
      assert.throws(() => velocity.writeVelocityProfile({ cwd: f.root, dryRun: true, worktrees: true }, writerDeps(f)), (error) => {
        assert.equal(error.code, code);
        assert.match(error.message, message);
        messages.push(error.message);
        return true;
      });
      assert.deepEqual(cli.lines, messages);
      assert.deepEqual(cli.errors, []);
      assert.throws(() => danger.checkApply(variant, f), (error) =>
        error.code === 'CHECK_HALTED' && JSON.stringify(error.lines) === JSON.stringify(messages));
    });
  });
  it('writer bypassed: the independent scope refuses a home-holding grant', (t) => {
    const f = worktreesFixture(t);
    put(join(f.root, 'docs/ai/worktrees.json'), JSON.stringify({ parentDir: f.home }));
    unchangedWorktrees(f, () => {
      const entry = homeRelative(f.home, f.home);
      assert.equal(entry, '~');
      const result = danger.judgeChange({ variant, files: [{ path: local, before: null, after: atKey(key, [entry]) }],
        scope: danger.scopeOf(variant, f) });
      assert.deepEqual(result.refused, [{ path: local, key, reason }]);
      assert.equal(needWorktrees('worktreesGrantDir')(f.root), f.home);
    });
  });
  it('real copy apply creates exactly the printed directories and local diff; project settings stay absent; next check has nothing to change', (t) => {
    const f = worktreesFixture(t);
    const original = tree(dirname(f.root));
    const originalHashes = hashes(f);
    const copy = copyFixture(t, f);
    const base = dirname(copy.root);
    const before = tree(base);
    const homeBefore = hashes(copy)[1];
    const result = unchangedWorktrees(copy, () => danger.checkApply(variant, copy));
    digestResult(result);
    const cli = capture(copy);
    assert.equal(danger.main([...argvFor(variant, copy), '--apply', '--expect', result.digest], cli.io), 0);
    assert.deepEqual(cli.lines, result.lines);
    assert.deepEqual(cli.errors, []);
    assert.equal(fs.statSync(join(base, 'farm/deep')).isDirectory(), true);
    const written = json(join(copy.root, local));
    const entries = danger.diffFiles(null, written);
    const judgedEntries = danger.judgeChange({ variant, files: [{ path: local, before: null, after: written }],
      scope: danger.scopeOf(variant, copy) });
    assert.deepEqual(judgedEntries.refused, []);
    assert.deepEqual(entries, [{ key, change: 'added', value: join(base, 'farm/deep') }]);
    assert.deepEqual(result.lines.filter((line) => line.startsWith('  ')), judgedEntries.entries.map(lineOf));
    assert.deepEqual(sorted(judgedEntries.entries.map(({ path: _, class: __, ...entry }) => entry)), sorted(entries));
    const after = tree(base);
    const changed = Object.keys(after).filter((path) => JSON.stringify(after[path]) !== JSON.stringify(before[path]));
    const directories = result.lines.filter((line) => line.startsWith('writes: '))
      .map((line) => relative(base, resolve(copy.root, line.slice(8).replace(/\/ created$/, ''))));
    assert.deepEqual(changed.sort(), [...directories, relative(base, join(copy.root, local))].sort());
    assert.deepEqual(Object.keys(before).filter((path) => !(path in after)), []);
    assert.equal(fs.existsSync(join(copy.root, SETTINGS)), false);
    assert.equal(hashes(copy)[1], homeBefore);
    unchangedWorktrees(copy, () => {
      const applied = danger.checkApply(variant, copy);
      digestResult(applied);
      assert.deepEqual(applied.refused, []);
      assert.deepEqual(applied.lines, [`nothing to change: ${variant} is already applied`, `digest: ${applied.digest}`]);
    });
    assert.deepEqual(tree(dirname(f.root)), original);
    assert.deepEqual(hashes(f), originalHashes);
  });
  it('CLI accepts --variant worktrees-dir', (t) => {
    const f = worktreesFixture(t);
    unchangedWorktrees(f, () => {
      const spawn = t.mock.fn(() => { throw new Error('CLI preview spawned'); });
      const cli = capture(f, spawn);
      assert.equal(danger.main(['--variant', 'worktrees-dir', '--cwd', f.root], cli.io), 0);
      assert.equal(spawn.mock.callCount(), 0);
      const result = danger.checkApply(variant, f);
      digestResult(result);
      assert.deepEqual(cli.lines, result.lines);
      assert.deepEqual(cli.errors, []);
    });
  });
});

describe('spec:init-project/S29 the danger check over the hook writers by proof', () => {
  const stopPath = '.claude/hooks/state-block-guard.mjs';
  const stopEntry = LIST_ROWS.find(([key]) => key === 'hooks.Stop')[1];
  const oldBytes = '// earlier placed runtime\n';
  const exerciseWriter = (t, variant, f, inspect) => {
    const originalHashes = hashes(f);
    unchanged(f, () => {
      const result = danger.checkApply(variant, f);
      assertPreview(variant, f, result, expectedPlan(variant, f));
      inspect(result);
      assert.deepEqual(danger.checkApply(variant, f), result, 'stable digest');
      const cli = capture(f, () => { throw new Error('preview spawned'); });
      assert.equal(danger.main(argvFor(variant, f), cli.io), 0);
      assert.deepEqual(cli.lines, result.lines);
      assert.deepEqual(cli.errors, []);
    });
    const copy = copyFixture(t, f);
    const before = snapshot(copy);
    const settingsBefore = json(join(copy.root, SETTINGS));
    const result = unchanged(copy, () => danger.checkApply(variant, copy));
    const cli = capture(copy);
    assert.equal(danger.main([...argvFor(variant, copy), '--apply', '--expect', result.digest], cli.io), 0);
    assert.deepEqual(cli.lines, result.lines);
    assert.deepEqual(cli.errors, []);
    const entries = danger.diffFiles(settingsBefore, json(join(copy.root, SETTINGS)));
    assert.deepEqual(result.lines.filter((line) => line.startsWith('  ')),
      entries.map((entry) => lineOf({ ...entry, class: CLASSES[4] })));
    assertAppliedPaths(copy, before, result, [SETTINGS]);
    unchanged(copy, () => {
      const applied = danger.checkApply(variant, copy);
      digestResult(applied);
      assert.deepEqual(applied.refused, []);
      assert.deepEqual(applied.lines.slice(0, -1), [`nothing to change: ${variant} is already applied`]);
      const preview = capture(copy, () => { throw new Error('already-applied preview spawned'); });
      assert.equal(danger.main(argvFor(variant, copy), preview.io), 0);
      assert.deepEqual(preview.lines, applied.lines);
      assert.deepEqual(preview.errors, []);
    });
    assert.deepEqual(hashes(f), originalHashes, 'original retained while copy applied');
  };
  it('gate-hook: a differing unwired hook prints the replaces form and the entry, copy apply and already applied', (t) => {
    const f = fixture(t);
    put(join(f.root, hook.HOOK_FILE_REL), oldBytes);
    put(join(f.root, SETTINGS), '{}');
    const bundle = fs.readFileSync(join(TOOLS, '../references/hooks/gate-approve.mjs'));
    exerciseWriter(t, 'gate-hook', f, (result) => {
      assert.ok(result.lines.includes(`writes: ${hook.HOOK_FILE_REL} sha256:${sha(bundle)} — replaces sha256:${sha(oldBytes)}`));
      assert.deepEqual(result.lines.filter((line) => line.startsWith('  ')), [
        lineOf({ key: 'hooks.PreToolUse', change: 'added', value: hook.buildHookSettingsEntry(), class: CLASSES[4] }),
      ]);
    });
  });
  it('--variant gate-hook.marker-stale, read-lane.stale and read-lane.missing each exit 2', (t) => {
    const f = fixture(t);
    unchanged(f, () => {
      for (const variant of ['gate-hook.marker-stale', 'read-lane.stale', 'read-lane.missing']) {
        const cli = capture(f, () => { throw new Error('retired variant spawned'); });
        assert.equal(danger.main(argvFor(variant, f), cli.io), 2, variant);
      }
    });
  });
  for (const placement of ['fresh', 'append', 'replace']) it(`state-block: ${placement}, real preview, copy apply and already applied`, (t) => {
    const f = fixture(t);
    if (placement === 'append') put(join(f.root, SETTINGS), JSON.stringify({
      hooks: { Stop: [{ hooks: [{ type: 'command', command: 'node foreign-stop.mjs' }] }] },
    }));
    if (placement === 'replace') {
      put(join(f.root, stopPath), oldBytes);
      put(join(f.root, SETTINGS), JSON.stringify(atKey('hooks.Stop', [stopEntry])));
    }
    const bundle = fs.readFileSync(join(TOOLS, '../references/hooks/state-block-guard.mjs'));
    exerciseWriter(t, 'state-block', f, (result) => {
      const entry = need('buildStopHookEntry')();
      assert.deepEqual(entry, stopEntry);
      const replaces = placement === 'replace' ? ` — replaces sha256:${sha(oldBytes)}` : '';
      assert.ok(result.lines.includes(`writes: ${stopPath} sha256:${sha(bundle)}${replaces}`));
      assert.equal(result.lines.includes(`${SETTINGS}:`), placement !== 'replace');
      assert.deepEqual(result.lines.filter((line) => line.startsWith('  ')), placement === 'replace' ? [] : [
        lineOf({ key: 'hooks.Stop', change: 'added', value: entry, class: CLASSES[4] }),
      ]);
      if (placement === 'fresh') assert.ok(result.lines.includes('writes: .claude/ created'));
      if (placement !== 'replace') assert.ok(result.lines.includes('writes: .claude/hooks/ created'));
    });
  });
  const plants = [
    ['another Stop command', 'node foreign-stop.mjs'],
    ['bundled Stop command with --require-block', `${stopEntry.hooks[0].command} --require-block`],
  ];
  for (const [title, command] of plants) it(`state-block: refuses ${title} naming hooks.Stop`, (t) => {
    const f = fixture(t);
    const value = { hooks: [{ ...stopEntry.hooks[0], command }] };
    unchanged(f, () => {
      const result = danger.judgeChange({ variant: 'state-block',
        files: [{ path: SETTINGS, before: null, after: atKey('hooks.Stop', [value]) }],
        scope: danger.scopeOf('state-block', f) });
      assert.deepEqual(result.refused, [{ path: SETTINGS, key: 'hooks.Stop',
        reason: 'beyond the declared scope of state-block' }]);
    });
  });
  it('state-block: non-array hooks.Stop preserves the writer refusal at exit 3, never spawning', (t) => {
    const f = fixture(t);
    put(join(f.root, SETTINGS), JSON.stringify(atKey('hooks.Stop', {})));
    unchanged(f, () => {
      const spawn = t.mock.fn(() => { throw new Error('malformed Stop spawned'); });
      const cli = capture(f, spawn);
      const code = danger.main(argvFor('state-block', f), cli.io);
      assert.equal(spawn.mock.callCount(), 0);
      assert.equal(code, 3);
      const message = `${SETTINGS}: "hooks.Stop" must be an array`;
      assert.ok(cli.lines.some((line) => line.includes(message)));
      let writerMessage;
      assert.throws(() => need('writeStateBlockHook')({ cwd: f.root, dryRun: true }), (error) => {
        writerMessage = error.message;
        return error.code === 'GATE_HOOK_MALFORMED' && error.message.includes(message);
      });
      assert.deepEqual(cli.lines, [writerMessage]);
      assert.deepEqual(cli.errors, []);
      assert.throws(() => danger.checkApply('state-block', f), (error) =>
        error.code === 'CHECK_HALTED' && JSON.stringify(error.lines) === JSON.stringify([writerMessage]));
    });
  });
  for (const variant of ['state-block', 'gate-hook']) it(`${variant}: character-device settings mask exits 3 before judgement, never spawning`, (t) => {
    const f = fixture(t);
    put(join(f.root, SETTINGS), '{}');
    if (variant === 'gate-hook') put(join(f.root, hook.HOOK_FILE_REL), oldBytes);
    unchanged(f, () => {
      const original = fs.lstatSync;
      const mocked = t.mock.method(fs, 'lstatSync', (path, ...args) => path === join(f.root, SETTINGS)
        ? Object.assign(Object.create(original(path)), { isCharacterDevice: () => true, isFile: () => false })
        : original(path, ...args));
      syncBuiltinESMExports();
      try {
        const spawn = t.mock.fn(() => { throw new Error('masked settings spawned'); });
        const cli = capture(f, spawn);
        const code = danger.main(argvFor(variant, f), cli.io);
        assert.equal(spawn.mock.callCount(), 0);
        assert.equal(code, 3);
        assert.deepEqual(cli.lines, [`masked: ${SETTINGS}`]);
        assert.deepEqual(cli.errors, []);
        assert.throws(() => danger.checkApply(variant, f), (error) =>
          error.code === 'CHECK_HALTED' && JSON.stringify(error.lines) === JSON.stringify([`masked: ${SETTINGS}`]));
      } finally {
        mocked.mock.restore();
        syncBuiltinESMExports();
      }
    });
  });
  for (const variant of ['gate-hook', 'state-block']) it(`${variant}: hook bytes changed after the check print the new result at exit 5, never spawning`, (t) => {
    const f = fixture(t);
    const path = variant === 'state-block' ? stopPath : hook.HOOK_FILE_REL;
    put(join(f.root, path), oldBytes);
    put(join(f.root, SETTINGS), JSON.stringify(variant === 'state-block'
      ? atKey('hooks.Stop', [stopEntry]) : hook.mergeHookEntry({})));
    const first = unchanged(f, () => danger.checkApply(variant, f));
    digestResult(first);
    assertPreview(variant, f, first, expectedPlan(variant, f));
    const editedBytes = '// edited after the check\n';
    put(join(f.root, path), editedBytes);
    unchanged(f, () => {
      const current = danger.checkApply(variant, f);
      assertPreview(variant, f, current, expectedPlan(variant, f));
      assert.notEqual(current.digest, first.digest);
      assert.deepEqual(first.lines.filter((line) => !line.startsWith('digest: ')).map((line) =>
        line.replace(` — replaces sha256:${sha(oldBytes)}`, ` — replaces sha256:${sha(editedBytes)}`)),
      current.lines.filter((line) => !line.startsWith('digest: ')));
      const spawn = t.mock.fn(() => { throw new Error('changed hook spawned'); });
      const cli = capture(f, spawn);
      const code = danger.main([...argvFor(variant, f), '--apply', '--expect', first.digest], cli.io);
      assert.equal(spawn.mock.callCount(), 0);
      assert.equal(code, 5);
      assert.deepEqual(cli.lines, current.lines);
      assert.deepEqual(cli.errors, []);
    });
  });
});

const sharedIndexEntry = 'shared/index.mjs';
const installerPath = `${shared.KIT_FOLDER}/${installerEntry}`;
const deployGitHookFiles = (root, paths) => {
  for (const path of paths) put(join(root, shared.KIT_FOLDER, path), readGitHookBundle(path));
};
const assertRunsDigest = (lines, argv) => {
  const runs = lines.filter((line) => line.startsWith('runs: '));
  assert.equal(runs.length, 1);
  const match = /^runs: (.+) sha256:([0-9a-f]{64})$/.exec(runs[0]);
  assert.ok(match, runs[0]);
  assert.equal(match[1], argv.map(shellQuoteArg).join(' '));
  return match[2];
};
const assertSharedEditStopsApply = (t, f, variant, flags) => {
  const argv = ['node', installerPath, ...flags];
  const preview = unchanged(f, () => danger.checkApply(variant, f));
  const runsDigest = assertRunsDigest(preview.lines, argv);
  fs.appendFileSync(join(f.root, shared.KIT_FOLDER, sharedIndexEntry), '// edited after the yes\n');
  const spawn = t.mock.fn(() => ({ status: 0 }));
  const cli = capture(f, spawn);
  const code = unchanged(f, () => danger.main([...argvFor(variant, f), '--apply', '--expect', preview.digest], cli.io));
  assert.deepEqual([code, spawn.mock.callCount()], [5, 0]);
  assert.notEqual(assertRunsDigest(cli.lines, argv), runsDigest);
  assert.deepEqual(cli.errors, []);
};

describe('spec:init-project/S36 the danger check over the two git-hook writers by proof', () => {
  // The kit mirror's deployed entries, each copied to scripts/agent-workflow/<path>.
  const names = deployedWriteOrder();
  const kit = shared.KIT_FOLDER;
  const guardFlags = ['--commit-guard', join(TOOLS, 'commit-guard.mjs')];
  const kept = 'markdown-blocks.test.mjs';
  // Each folder a fresh copy creates, deepest first per path in copy order; scripts/ only while absent.
  const createdFolders = (scriptsStands) => [...new Set(names.flatMap((name) => {
    const parts = `${kit}/${name}`.split('/');
    return parts.slice(1).map((_, index) => parts.slice(0, index + 1).join('/')).reverse();
  }))].filter((folder) => !scriptsStands || folder !== 'scripts');
  const initGit = (f) => {
    const git = findOnPath('git', { getenv: process.env }).path;
    assert.ok(git, 'git is on the host PATH');
    f.env = hermeticGitEnv({ ...f.env, PATH: `${f.env.PATH}:${dirname(git)}` }, f.home);
    makeFixtureRepo((args) => { const child = spawnSync('git', args, { env: f.env }); assert.equal(child.status, 0, String(child.stderr)); }, f.root, ['-q']);
    return f;
  };
  const project = (t, deployed = false) => {
    const f = initGit(fixture(t));
    if (deployed) deployGitHookFiles(f.root, names);
    return f;
  };
  const preview = (f, variant, writes = []) => unchanged(f, () => {
    const result = danger.checkApply(variant, f);
    digestResult(result);
    assert.deepEqual(result.refused, []);
    const argv = ['node', installerPath, ...(variant === 'commit-guard' ? guardFlags : [])];
    assert.deepEqual(result.lines.slice(0, -3), writes);
    assert.equal(result.lines.at(-2), `scope: within the declared scope of ${variant}`);
    const runsDigest = assertRunsDigest(result.lines.slice(-3, -2), argv);
    return { ...result, runsDigest };
  });
  for (const standing of [false, true]) it(`enforcement: fresh git root, kept test ${standing}, ordered bundled writes and run`, (t) => {
    const f = project(t);
    if (standing) put(join(f.root, 'scripts', kept), 'foreign bytes\n');
    preview(f, 'enforcement', [...names.map((name) => `writes: ${kit}/${name} sha256:${sha(readGitHookBundle(name))}`),
      ...createdFolders(standing).map((folder) => `writes: ${folder}/ created`)]);
  });
  it('enforcement: character-device settings mask does not halt main or print masked', (t) => {
    const f = project(t);
    put(join(f.root, SETTINGS), '{}');
    unchanged(f, () => {
      const original = fs.lstatSync;
      const mocked = t.mock.method(fs, 'lstatSync', (path, ...args) => path === join(f.root, SETTINGS)
        ? Object.assign(Object.create(original(path)), { isCharacterDevice: () => true, isFile: () => false })
        : original(path, ...args));
      syncBuiltinESMExports();
      try {
        const cli = capture(f, () => { throw new Error('preview spawned'); });
        assert.equal(danger.main(argvFor('enforcement', f), cli.io), 0);
        assert.equal(cli.lines.some((line) => line.startsWith('masked:')), false);
        assert.deepEqual(cli.errors, []);
      } finally {
        mocked.mock.restore();
        syncBuiltinESMExports();
      }
    });
  });
  it('enforcement: deployed root always prints the installer run with a stable digest', (t) => {
    const f = project(t, true);
    assert.deepEqual(preview(f, 'enforcement'), preview(project(t, true), 'enforcement'));
  });
  it('commit-guard: deployed root prints only its guarded run; absent installer exits 3 without spawning', (t) => {
    const f = project(t, true);
    preview(f, 'commit-guard');
    fs.unlinkSync(join(f.root, installerPath));
    unchanged(f, () => {
      const spawn = t.mock.fn(() => { throw new Error('absent installer spawned'); });
      assert.equal(danger.main(argvFor('commit-guard', f), capture(f, spawn).io), 3);
      assert.equal(spawn.mock.callCount(), 0);
    });
  });
  it('commit-guard: shared/index.mjs edited after the preview exits 5 without spawning', (t) => {
    assertSharedEditStopsApply(t, project(t, true), 'commit-guard', guardFlags);
  });
  for (const outside of ['copy', 'runs']) it(`enforcement: planted ${outside} outside scope exits 1, nothing written`, (t) => {
    const f = project(t);
    const planned = planGitHooks({ root: f.root, variant: 'enforcement' });
    const shown = ['node', outside === 'runs' ? 'scripts/other.mjs' : installerPath];
    const plan = { ...planned,
      copies: outside === 'copy' ? [{ rel: 'elsewhere/x.mjs', path: join(f.root, 'elsewhere/x.mjs'), action: 'created',
        bytes: readGitHookBundle(installerEntry) }] : [],
      runs: { ...planned.runs, argv: ['node', join(f.root, shown[1])], shown } };
    unchanged(f, () => {
      const spawn = t.mock.fn(() => { throw new Error('refused plan spawned'); });
      const cli = capture(f, spawn);
      assert.equal(danger.main(argvFor(plan.variant, f), { ...cli.io, planGitHooks: () => plan }), 1);
      assertRunsDigest(cli.lines, shown);
      assert.ok(cli.lines.some((line) => line.startsWith(outside === 'copy' ? 'refused: elsewhere/x.mjs ' : 'refused: runs: ')));
      assert.ok(cli.lines.includes('nothing written'));
      assert.equal(spawn.mock.callCount(), 0);
    });
  });
  it('enforcement: real apply on a copy writes exactly the printed paths and pre-commit with the printed hashes', (t) => {
    const f = project(t);
    const copy = initGit(copyFixture(t, f));
    const result = unchanged(copy, () => danger.checkApply('enforcement', copy));
    digestResult(result);
    const before = snapshot(copy);
    assert.equal(danger.main([...argvFor('enforcement', copy), '--apply', '--expect', result.digest], capture(copy).io), 0);
    const after = snapshot(copy);
    const writes = result.lines.filter((line) => line.startsWith('writes: '));
    const paths = writes.map((line) => line.slice(8).replace(/ sha256:[0-9a-f]{64}$|\/ created$/g, ''));
    const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])]
      .filter((path) => (!path.startsWith('.git/') || path === '.git/hooks/pre-commit') && JSON.stringify(before[path]) !== JSON.stringify(after[path]));
    assert.deepEqual(changed.sort(), [...paths, '.git/hooks/pre-commit'].sort());
    for (const line of writes.filter((line) => line.includes(' sha256:'))) {
      const [path, hash] = line.slice(8).split(' sha256:');
      assert.equal(sha(fs.readFileSync(join(copy.root, path))), hash);
    }
    assert.equal(assertRunsDigest(result.lines, ['node', installerPath]), preview(copy, 'enforcement').runsDigest);
  });
  it('enforcement: installer edited after the yes exits 5 without spawning', (t) => {
    const f = project(t, true);
    const result = preview(f, 'enforcement');
    fs.appendFileSync(join(f.root, installerPath), '// edited after the yes\n');
    unchanged(f, () => {
      const spawn = t.mock.fn(() => { throw new Error('changed installer spawned'); });
      assert.equal(danger.main([...argvFor('enforcement', f), '--apply', '--expect', result.digest], capture(f, spawn).io), 5);
      assert.equal(spawn.mock.callCount(), 0);
    });
  });
  it('enforcement: unmanaged hook exits 6 and rolls back created copies, keeping the test and hook bytes', (t) => {
    const f = project(t);
    const hookPath = join(f.root, '.git/hooks/pre-commit');
    put(hookPath, '#!/bin/sh\nexit 0\n');
    put(join(f.root, 'scripts', kept), 'foreign bytes\n');
    const result = unchanged(f, () => danger.checkApply('enforcement', f));
    const cli = capture(f);
    assert.equal(danger.main([...argvFor('enforcement', f), '--apply', '--expect', result.digest], cli.io), 6);
    assert.deepEqual(cli.errors, ['apply exited 1']);
    for (const name of names) assert.equal(fs.existsSync(join(f.root, kit, name)), false, name);
    assert.equal(fs.readFileSync(join(f.root, 'scripts', kept), 'utf8'), 'foreign bytes\n');
    assert.equal(fs.readFileSync(hookPath, 'utf8'), '#!/bin/sh\nexit 0\n');
  });
  for (const variant of ['enforcement', 'commit-guard']) it(`CLI accepts --variant ${variant} with its lines`, (t) => {
    const f = project(t, true);
    const cli = capture(f, () => { throw new Error('preview spawned'); });
    assert.equal(unchanged(f, () => danger.main(argvFor(variant, f), cli.io)), 0);
    assert.deepEqual(cli.lines, preview(f, variant).lines);
    assert.deepEqual(cli.errors, []);
  });
});

describe('spec:init-project/S63 the danger check over hook-checks by proof', () => {
  const [ambient, reset] = [{ ...process.env }, (keep, env) => { for (const key of Object.keys(process.env)) if (!keep(key)) delete process.env[key]; Object.assign(process.env, env); }];
  before(() => reset((key) => !/^git_/i.test(key) && key !== 'NODE_TEST_CONTEXT',
    { GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' }));
  after(() => reset((key) => key in ambient, ambient));
  const RULE = '# Project layout\n';
  const bundled = readGitHookBundle(installerEntry);
  const prior = fs.readFileSync(join(TOOLS, '../test/fixtures/script-priors/4.0.0/install-git-hooks.mjs.txt'));
  const [rules, layout] = [['--rules-check', join(TOOLS, 'project-rules/rules-cli.mjs')], ['--layout-check', join(TOOLS, 'source-size-check.mjs')]];
  const deployment = (t, installer, { theme = true, config } = {}) => {
    const f = fixture(t);
    f.env = hermeticGitEnv({ ...f.env, PATH: `${f.env.PATH}:${dirname(findOnPath('git', { getenv: process.env }).path)}` }, f.home);
    delete f.env.NODE_TEST_CONTEXT;
    makeFixtureRepo((args) => assert.equal(spawnSync('git', args, { env: f.env }).status, 0), f.root, ['-q']);
    const themed = theme ? { ...Object.fromEntries(ruleThemes.flatMap(({ name }) => [deriveThemePaths(name).kit, deriveThemePaths(name).effective]).map((path) => [path, RULE])), [deriveThemePaths(ruleThemes[0].name).record]: JSON.stringify({ schema: 1, themes: Object.fromEntries(ruleThemes.map(({ name }) => [name, { kit: sha(RULE), local: 'absent', effective: sha(RULE) }])) }) } : {};
    if (installer === bundled) deployGitHookFiles(f.root, installerClosure());
    else put(join(f.root, installerPath), installer);
    for (const [path, bytes] of Object.entries({ 'docs/ai/source-size.json': config, ...themed })) if (bytes !== undefined) put(join(f.root, path), bytes);
    return f;
  };
  const runsArgv = (flags) => ['node', installerPath, ...flags];
  const plannedHookChecks = (f) => planGitHooks({ root: f.root, variant: 'hook-checks' });
  const plantedRuns = (f, plan, flags) => ({ ...plan.runs, argv: ['node', join(f.root, installerPath), ...flags], shown: runsArgv(flags) });
  const assertHookChecksPreview = (lines, flags) => {
    assert.deepEqual(lines.slice(1, -1), ['scope: within the declared scope of hook-checks']);
    assert.match(lines.at(-1), /^digest: [0-9a-f]{64}$/);
    return assertRunsDigest(lines.slice(0, 1), runsArgv(flags));
  };
  const main = (f, argv = [], io = {}, cli = capture(f, () => { throw new Error('spawned'); })) =>
    ({ code: unchanged(f, () => danger.main([...argvFor('hook-checks', f), ...argv], { ...cli.io, ...io })), ...cli });
  const schema1 = { config: JSON.stringify({ schema: 1, defaults: SOURCE_SIZE_DEFAULTS, roots: ['src'], exclude: [], extensions: ['.mjs'] }) };
  describe('spec:init-project/S76 the installer\'s bare runs: line admitted for hook-checks', () => {
    it('admits the bare runs argv at exit 0 and refuses another flag or tool path at exit 1', (t) => {
      const f = deployment(t, bundled);
      const planned = plannedHookChecks(f);
      for (const [flags, code] of [[['--other'], 1], [['--rules-check', '/elsewhere/rules-cli.mjs'], 1], [[], 0]]) {
        const plan = { ...planned, roles: [], runs: plantedRuns(f, planned, flags) };
        const result = main(f, [], { planGitHooks: () => plan });
        assert.equal(result.code, code, flags.join(' '));
        assertRunsDigest(result.lines, runsArgv(flags));
        assert.ok(result.lines.includes(code ? 'nothing written' : 'scope: within the declared scope of hook-checks'));
      }
    });
    it('the real check on a copy admits the flat switch and its apply rewrites only the hook to the kit-command lines', (t) => {
      const { KIT_COMMAND } = shared;
      assert.ok(KIT_COMMAND, 'KIT_COMMAND is absent from shared/index.mjs');
      const source = deployment(t, bundled, { theme: false, ...schema1 }); const f = copyFixture(t, source); f.env = hermeticGitEnv(source.env, f.home);
      put(join(f.root, 'scripts/install-git-hooks.mjs'), fs.readFileSync(join(TOOLS, '../test/fixtures/script-priors/8.4.0/install-git-hooks.mjs.txt'))); assert.equal(spawnSync(process.execPath, [join(f.root, 'scripts/install-git-hooks.mjs')], { cwd: f.root, env: f.env }).status, 0);
      deployGitHookFiles(f.root, [KIT_COMMAND.slice(shared.KIT_FOLDER.length + 1), ...Object.values(KIT_COMMANDS)]);
      const before = snapshot(f);
      const result = main(f);
      assert.equal(result.code, 0);
      assertHookChecksPreview(result.lines, []);
      assert.equal(danger.main([...argvFor('hook-checks', f), '--apply', '--expect', result.lines.at(-1).slice(8)], capture(f).io), 0);
      const after = snapshot(f);
      assert.deepEqual(Object.keys(after).filter((path) => JSON.stringify(before[path]) !== JSON.stringify(after[path])), ['.git/hooks/pre-commit']);
      const hook = fs.readFileSync(join(f.root, '.git/hooks/pre-commit'), 'utf8').split('\n');
      for (const line of ['docs-size', 'docs-size --check-index', ...['changelog', 'issues', 'decisions'].map((name) => `archive-${name} --check`)]) assert.ok(hook.includes(`node ${KIT_COMMAND} ${line}`), line);
    });
  });
  for (const [title, installer, opts, flags] of [['prior, both lines', prior, {}, [...rules, ...layout]], ['current, both lines', bundled, {}, [...rules, ...layout]],
    ['current, the rules line alone', bundled, schema1, rules], ['prior, the layout line alone', prior, { theme: false }, layout]]) it(`${title}: the runs line alone, scope within, the CLI accepts --variant hook-checks, edited after the yes exit 5`, (t) => {
    const f = deployment(t, installer, opts);
    const result = unchanged(f, () => danger.checkApply('hook-checks', f));
    digestResult(result);
    const digest = assertHookChecksPreview(result.lines, flags);
    const cli = main(f);
    assert.deepEqual([cli.code, cli.lines, cli.errors], [0, result.lines, []]);
    fs.appendFileSync(join(f.root, installerPath), '// edited after the yes\n');
    const changed = main(f, ['--apply', '--expect', result.digest]);
    assert.equal(changed.code, 5);
    assert.notEqual(assertHookChecksPreview(changed.lines, flags), digest);
  });
  it('hook-checks: shared/index.mjs edited after the preview exits 5 without spawning', (t) => {
    assertSharedEditStopsApply(t, deployment(t, bundled), 'hook-checks', [...rules, ...layout]);
  });
  for (const [title, { flags = rules, write }] of [
    ['another flag', { flags: ['--commit-guard', join(TOOLS, 'commit-guard.mjs')] }], ['another tool path', { flags: ['--rules-check', '/elsewhere/rules-cli.mjs'] }],
    ['the lines out of order', { flags: [...layout, ...rules] }], ['a planted write of the installer', { write: installerPath }], ['a planted write of another path', { write: 'scripts/other.mjs' }]]) it(`refuses ${title}, exit 1, nothing spawned`, (t) => {
    const f = deployment(t, prior);
    const planned = plannedHookChecks(f);
    const plan = { ...planned,
      copies: write ? [{ rel: write, path: join(f.root, write), action: 'created', bytes: bundled }] : [],
      runs: plantedRuns(f, planned, flags) };
    const cli = main(f, [], { planGitHooks: () => plan });
    assert.deepEqual([cli.code, cli.lines.filter((line) => line.startsWith('refused: ')).map((line) => line.startsWith(`refused: ${write ?? 'runs:'} `)), cli.lines.at(-2)], [1, [true], 'nothing written']);
    assertRunsDigest(cli.lines, runsArgv(flags));
  });
  it('the real apply over the current installer writes nothing the leaf placed and arms the printed lines; the next check is the leaf\'s refusal, exit 3', (t) => {
    const source = deployment(t, bundled);
    const f = copyFixture(t, source);
    f.env = hermeticGitEnv(source.env, f.home);
    const [result, earlier] = [unchanged(f, () => danger.checkApply('hook-checks', f)), snapshot(f)];
    assert.equal(assertHookChecksPreview(result.lines, [...rules, ...layout]),
      assertHookChecksPreview(unchanged(source, () => danger.checkApply('hook-checks', source)).lines, [...rules, ...layout]));
    assert.equal(danger.main([...argvFor('hook-checks', f), '--apply', '--expect', result.digest], capture(f).io), 0);
    const later = snapshot(f);
    assert.deepEqual(Object.keys(later).filter((path) => (!path.startsWith('.git/') || path === '.git/hooks/pre-commit')
      && JSON.stringify(earlier[path]) !== JSON.stringify(later[path])).sort(), ['.git/hooks/pre-commit']);
    const hook = fs.readFileSync(join(f.root, '.git/hooks/pre-commit'), 'utf8').split('\n');
    for (const [flag, path] of [rules, layout]) assert.ok(hook.includes(`node "${path}" --check # ${flag.slice(2)}`), flag);
    const next = main(f);
    assert.deepEqual([next.code, next.lines], [3, ['nothing to plan — the rules-check line: armed; the layout-check line: armed']]);
  });
});

describe('spec:init-project/S26 — the velocity variants admit exactly the apply ask rule', () => {
  for (const variant of ['velocity-core', 'kit-tools-tier', 'bridge-tier']) it(`${variant}: lacking the rule prints it added, nothing widened, within scope; carrying it prints no ask entry`, (t) => {
    const f = fixture(t);
    const result = unchanged(f, () => danger.checkApply(variant, f));
    const rule = askRule();
    assert.ok(result.lines.includes(`  permissions.ask: added ${rule} — nothing widened`));
    assert.ok(velocity.UNIVERSAL_READONLY_ALLOWLIST.every((entry) => result.lines.every((line) => !line.includes(entry))));
    assert.ok(result.lines.includes(`scope: within the declared scope of ${variant}`));
    assert.deepEqual(result.refused, []);
    put(join(f.root, SETTINGS), JSON.stringify({ permissions: { ask: [rule] } }));
    assert.equal(unchanged(f, () => danger.checkApply(variant, f)).lines.some((line) => line.startsWith('  permissions.ask:')), false);
  });
  for (const variant of ['velocity-core', 'kit-tools-tier', 'bridge-tier']) it(`${variant}: planted other ask entry and removal of the rule are refused naming permissions.ask; the rule alone is admitted`, (t) => {
    const f = fixture(t);
    const rule = askRule();
    for (const [before, after, refused] of [
      [null, atKey('permissions.ask', ['Bash(git push:*)']), [{ path: SETTINGS, key: 'permissions.ask', reason: `beyond the declared scope of ${variant}` }]],
      [atKey('permissions.ask', [rule]), atKey('permissions.ask', []), [{ path: SETTINGS, key: 'permissions.ask', reason: `beyond the declared scope of ${variant}` }]],
      [null, atKey('permissions.ask', [rule]), []],
    ]) assert.deepEqual(unchanged(f, () => danger.judgeChange({ variant, files: [{ path: SETTINGS, before, after }],
      scope: danger.scopeOf(variant, f) })).refused, refused);
  });
  it('the autonomy-render scope is unchanged', (t) => {
    const scope = danger.scopeOf('autonomy-render', fixture(t));
    const rule = askRule();
    assert.equal(scope.admits({ path: SETTINGS, key: 'permissions.ask', change: 'added', value: rule }), false);
    assert.equal(scope.admits({ path: SETTINGS, key: 'permissions.ask', change: 'added', value: velocity.RENDER_OWNED_REDLINE_RULES[0] }), true);
  });
  it('real velocity-core apply on a copy: diffFiles(before, written) equals the printed entries, the ask entry included', (t) => {
    const f = fixture(t);
    const copy = copyFixture(t, f);
    const before = json(join(copy.root, SETTINGS));
    const result = unchanged(copy, () => danger.checkApply('velocity-core', copy));
    assert.equal(danger.main([...argvFor('velocity-core', copy), '--apply', '--expect', result.digest], capture(copy).io), 0);
    const judgedEntries = danger.judgeChange({ variant: 'velocity-core',
      files: [{ path: SETTINGS, before, after: json(join(copy.root, SETTINGS)) }], scope: danger.scopeOf('velocity-core', copy) });
    assert.deepEqual(result.lines.filter((line) => line.startsWith('  ')),
      danger.diffFiles(before, json(join(copy.root, SETTINGS))).map((entry, i) => lineOf({ ...entry, class: judgedEntries.entries[i].class })));
    const rule = askRule();
    assert.ok(result.lines.includes(`  permissions.ask: added ${rule} — nothing widened`));
    assert.deepEqual(result.lines.filter((line) => line.startsWith('  ')), [lineOf({
      key: ASK_KEY, change: 'added', value: rule, class: NOTHING,
    })]);
  });
});
describe('spec:velocity-profile/S8 used bridge scope, additions only and state-dir refusals', () => {
  const codexHosts = () => getBridgeHosts('codex-cli-bridge');
  const agyHost = () => getBridgeHosts('antigravity-cli-bridge').find((host) => !codexHosts().includes(host));
  const grounding = `Bash(node "${join(TOOLS, 'grounding/cli.mjs')}":*)`;
  const setReviews = (f, review = 'reviewed') => put(join(f.root, 'docs/ai/orchestration.json'),
    JSON.stringify(Object.fromEntries(Object.entries(ACTIVITIES)
      .filter(([, activity]) => Object.values(activity.slots).includes('review'))
      .map(([name]) => [name, { review }]))));
  const judge = (f, key, value, change = 'added') => danger.judgeChange({ variant: 'bridge-tier',
    files: [{ path: SETTINGS, before: change === 'removed' ? atKey(key, [value]) : null,
      after: change === 'removed' ? {} : atKey(key, [value]) }], scope: danger.scopeOf('bridge-tier', f) });
  for (const external of [false, true]) it(`real reviewed preview: ${external ? 'outside-home CODEX_HOME' : '~/.codex'} with exact classes`, (t) => {
    const f = fixture(t);
    setReviews(f);
    const dir = external ? join(dirname(f.root), 'codex-state') : '~/.codex';
    if (external) {
      f.env.CODEX_HOME = dir;
      put(join(dir, 'auth.json'), '{}');
    }
    unchanged(f, () => {
      assert.deepEqual(detectBackends({ getenv: f.env, home: f.home }).map(({ readiness }) => readiness), ['ready', 'ready', 'needs-skill']);
      const result = danger.checkApply('bridge-tier', f);
      assertPreview('bridge-tier', f, result, expectedPlan('bridge-tier', f));
      for (const [key, value, kind] of [
        ['sandbox.excludedCommands', 'codex-review *', CLASSES[2]],
        ...codexHosts().map((host) => ['sandbox.network.allowedDomains', host, CLASSES[0]]),
        ['sandbox.filesystem.allowWrite', dir, CLASSES[1]],
      ]) assert.ok(result.lines.includes(lineOf({ key, value, change: 'added', class: kind })), `${key}: ${value} — ${kind}`);
      assert.deepEqual(judge(f, 'sandbox.filesystem.allowWrite', dir).refused, []);
      assert.deepEqual(judge(f, 'sandbox.network.allowedDomains', codexHosts()[0]).refused, []);
      const cli = capture(f, () => { throw new Error('preview spawned'); });
      assert.equal(danger.main(argvFor('bridge-tier', f), cli.io), 0);
      assert.deepEqual(cli.lines, result.lines);
    });
  });
  const plants = [
    ['unused agy host', 'sandbox.network.allowedDomains', agyHost],
    ['unused agy dir', 'sandbox.filesystem.allowWrite', '~/.gemini/antigravity-cli'],
    ['unused agy allow', 'permissions.allow', 'Bash(agy-review code:*)'],
    ['bare codex-review exclusion', 'sandbox.excludedCommands', 'codex-review'],
    ['outside derived dirs', 'sandbox.filesystem.allowWrite', '/scratch'],
    ['foreign grounding with agy used', 'permissions.allow', 'Bash(node "/other-kit/tools/grounding/cli.mjs":*)', 'added', 'council'],
    ['installed grounding with agy unused', 'permissions.allow', grounding],
    ['removed codex allow', 'permissions.allow', 'Bash(codex-review code:*)', 'removed'],
    ['removed codex exclusion', 'sandbox.excludedCommands', 'codex-review *', 'removed'],
    ['removed codex host', 'sandbox.network.allowedDomains', () => codexHosts()[0], 'removed'],
    ['removed codex dir', 'sandbox.filesystem.allowWrite', '~/.codex', 'removed'],
  ];
  for (const [title, key, valueOf, change, review] of plants) it(`refuses ${title} naming ${key}; admits used codex dir`, (t) => {
    const f = fixture(t);
    setReviews(f, review);
    const value = typeof valueOf === 'function' ? valueOf() : valueOf;
    unchanged(f, () => {
      assert.notEqual(value, undefined, 'fixture has a bridge-specific host');
      const result = judge(f, key, value, change);
      assert.deepEqual(result.refused, [{ path: SETTINGS, key, reason: 'beyond the declared scope of bridge-tier' }], title);
      if (review === 'council') assert.deepEqual(judge(f, 'permissions.allow', grounding).refused, []);
      assert.deepEqual(judge(f, 'sandbox.network.allowedDomains', codexHosts()[0]).refused, []);
      assert.deepEqual(judge(f, 'sandbox.filesystem.allowWrite', '~/.codex').refused, [], 'used codex dir admitted');
    });
  });
  it('main refuses the real grounding rule at another installed kit path, exit 1 without spawning', (t) => {
    const f = fixture(t);
    setReviews(f, 'council');
    const otherKit = { ...f, toolsDir: join(f.root, 'other-kit/tools') };
    unchanged(f, () => {
      const result = danger.checkApply('bridge-tier', otherKit);
      assert.deepEqual(result.refused, [{ path: SETTINGS, key: 'permissions.allow', reason: 'beyond the declared scope of bridge-tier' }]);
      assert.ok(result.lines.includes(lineOf({ key: 'permissions.allow', value: grounding, change: 'added', class: CLASSES[3] })));
      assert.ok(result.lines.includes('nothing written'));
      const cli = capture(otherKit, () => { throw new Error('refused apply spawned'); });
      assert.equal(danger.main([...argvFor('bridge-tier', f), '--apply', '--expect', result.digest], cli.io), 1);
      assert.deepEqual(cli.lines, result.lines);
      assert.deepEqual(judge(f, 'sandbox.filesystem.allowWrite', '~/.codex').refused, [], 'used codex dir admitted');
    });
  });
  for (const parent of [false, true]) it(`CODEX_HOME at ${parent ? 'root and home parent' : 'synthetic home'}: writer message, exit 3`, (t) => {
    const f = fixture(t);
    setReviews(f);
    f.env.CODEX_HOME = parent ? dirname(f.root) : f.home;
    put(join(f.env.CODEX_HOME, 'auth.json'), '{}');
    unchanged(f, () => {
      const messages = [];
      assert.throws(() => velocity.writeVelocityProfile({ cwd: f.root, dryRun: true, bridgeTier: true }, writerDeps(f)), (error) => {
        assert.match(error.message, /CODEX_HOME/);
        messages.push(error.message);
        return true;
      }, 'real writer refuses unsafe CODEX_HOME');
      assert.throws(() => danger.checkApply('bridge-tier', f), (error) =>
        error.code === 'CHECK_HALTED' && JSON.stringify(error.lines) === JSON.stringify(messages));
      const cli = capture(f, () => { throw new Error('writer refusal spawned'); });
      assert.equal(danger.main(argvFor('bridge-tier', f), cli.io), 3);
      assert.deepEqual(cli.lines, messages);
      assert.deepEqual(cli.errors, []);
    });
  });
  it('a relative CODEX_HOME resolves against the project root, never the caller cwd', (t) => {
    const f = fixture(t);
    setReviews(f);
    f.env.CODEX_HOME = 'codex-state';
    put(join(f.root, 'codex-state/auth.json'), '{}');
    const dir = join(f.root, 'codex-state');
    unchanged(f, () => {
      assert.notEqual(process.cwd(), f.root, 'the caller runs outside the project root');
      const result = danger.checkApply('bridge-tier', f);
      assert.ok(result.lines.includes(lineOf({ key: 'sandbox.excludedCommands', value: 'codex-review *', change: 'added', class: CLASSES[2] })));
      assert.ok(result.lines.includes(lineOf({ key: 'sandbox.filesystem.allowWrite', value: dir, change: 'added', class: CLASSES[1] })));
      const plan = velocity.writeVelocityProfile({ cwd: f.root, dryRun: true, bridgeTier: true }, writerDeps(f));
      assert.deepEqual([plan.excludedToAdd, plan.dirsToAdd], [['codex-review *'], [dir]]);
    });
  });
});

describe('spec:init-project/S47 the danger check over in-session writers by proof', () => {
  const hidden = { commit: '', pr: '', sessionUrl: false };
  const local = '.claude/settings.local.json';
  const header = '# agent-workflow-kit hidden mode (machine-local, applies to every repo on this host)';
  const legacy = [header, '/AGENTS.md', '/scripts/check-docs-size.mjs'];
  const loadName = async (module, name) => {
    const loaded = await import(module).catch((cause) => ({ cause }));
    return loaded[name] ?? (() => { throw new Error(`${name} is absent`, { cause: loaded.cause }); });
  };
  const configureGlobal = (f) => {
    put(join(f.home, '.gitconfig'), '[core]\n\texcludesFile = ~/.gitignore_global\n');
    return { ...f, env: { ...f.env, PATH: process.env.PATH, HOME: f.home,
      GIT_CONFIG_GLOBAL: join(f.home, '.gitconfig'), GIT_CONFIG_NOSYSTEM: '1' } };
  };
  const writesLine = (path, before, after) =>
    `writes: ${path} sha256:${sha(Buffer.from(after, 'latin1'))} — replaces sha256:${sha(Buffer.from(before, 'latin1'))}`;
  for (const prior of [null, { attribution: { commit: 'old', pr: 'old' } }]) {
    it(`attribution: ${prior ? 'altered' : 'added'} hidden object, nothing widened, copy apply matches printed diff`, async (t) => {
      const f = fixture(t);
      if (prior) put(join(f.root, SETTINGS), JSON.stringify(prior));
      const writeAttribution = await loadName('./attribution.mjs', 'writeAttribution');
      const originalHashes = hashes(f);
      unchanged(f, () => {
        const plan = writeAttribution({ cwd: f.root, dryRun: true }, writerDeps(f));
        assert.equal(plan.planned, true);
        assert.deepEqual(plan.after, { ...prior, attribution: hidden });
        const result = danger.checkApply('attribution', f);
        assertPreview('attribution', f, result, { files: [{ path: SETTINGS, before: plan.before, after: plan.after }],
          writes: [], temporaries: [], directories: plan.claudeDirAbsent ? [join(f.root, '.claude')] : [] });
        assert.equal(result.lines[0], `${SETTINGS}:`);
        assert.equal(result.lines[1], lineOf({ key: 'attribution', value: hidden, class: NOTHING,
          change: prior ? 'altered' : 'added', ...(prior ? { previous: prior.attribution } : {}) }));
      });
      const copy = copyFixture(t, f);
      const before = snapshot(copy);
      const result = unchanged(copy, () => danger.checkApply('attribution', copy));
      assert.equal(danger.main([...argvFor('attribution', copy), '--apply', '--expect', result.digest], capture(copy).io), 0);
      const entries = danger.diffFiles(prior, json(join(copy.root, SETTINGS)));
      assert.deepEqual(result.lines.filter((line) => line.startsWith('  ')), entries.map((entry) => lineOf({ ...entry, class: NOTHING })));
      assertAppliedPaths(copy, before, result, [SETTINGS]);
      assert.deepEqual(hashes(f), originalHashes);
    });
  }
  for (const settings of [{ attribution: hidden }, { attribution: false }, { includeCoAuthoredBy: false }]) {
    it(`attribution: hidden settings ${JSON.stringify(settings)} have nothing to change`, async (t) => {
      const f = fixture(t);
      put(join(f.root, SETTINGS), JSON.stringify(settings));
      const writeAttribution = await loadName('./attribution.mjs', 'writeAttribution');
      unchanged(f, () => {
        assert.equal(writeAttribution({ cwd: f.root, dryRun: true }, writerDeps(f)).planned, false);
        const result = danger.checkApply('attribution', f);
        digestResult(result);
        assert.deepEqual(result.lines, ['nothing to change: attribution is already applied', `digest: ${result.digest}`]);
        assert.deepEqual(result.refused, []);
      });
    });
  }
  for (const [title, path, before, after, key] of [
    ['other value', SETTINGS, null, { attribution: true }, 'attribution'],
    ['second key', SETTINGS, null, { attribution: hidden, includeCoAuthoredBy: false }, 'includeCoAuthoredBy'],
    ['local key', local, null, { attribution: hidden }, 'attribution'],
    ['hidden key removal', SETTINGS, { attribution: hidden }, {}, 'attribution'],
  ]) it(`attribution: planted ${title} is refused naming ${key}`, (t) => {
    const f = fixture(t);
    unchanged(f, () => {
      const result = danger.judgeChange({ variant: 'attribution', files: [{ path, before, after }], scope: danger.scopeOf('attribution', f) });
      assert.deepEqual(result.refused, [{ path, key, reason: key === 'includeCoAuthoredBy' ? 'unknown key' : 'beyond the declared scope of attribution' }]);
      assert.deepEqual(result.entries, judged(before, after, path).entries);
      assert.ok(result.entries.some((entry) => entry.key === 'attribution' && entry.class === NOTHING));
    });
  });
  for (const path of [SETTINGS, local]) it(`attribution: masked ${path} exits 3`, (t) => {
    const f = fixture(t);
    put(join(f.root, path), '{}');
    unchanged(f, () => {
      const original = fs.lstatSync;
      const mocked = t.mock.method(fs, 'lstatSync', (file, ...args) => file === join(f.root, path)
        ? Object.assign(Object.create(original(file)), { isCharacterDevice: () => true, isFile: () => false }) : original(file, ...args));
      syncBuiltinESMExports();
      try {
        const cli = capture(f, () => { throw new Error('masked settings spawned'); });
        assert.equal(danger.main(argvFor('attribution', f), cli.io), 3);
        assert.deepEqual(cli.lines, [`masked: ${path}`]);
        assert.deepEqual(cli.errors, []);
      } finally {
        mocked.mock.restore();
        syncBuiltinESMExports();
      }
    });
  });
  for (const [key, value] of [['attribution', 'wrong'], ['includeCoAuthoredBy', 'wrong']]) {
    it(`attribution: wrong-typed ${key} preserves the writer refusal at exit 3`, async (t) => {
      const f = fixture(t);
      put(join(f.root, SETTINGS), JSON.stringify({ [key]: value }));
      const writeAttribution = await loadName('./attribution.mjs', 'writeAttribution');
      unchanged(f, () => {
        const messages = [];
        assert.throws(() => writeAttribution({ cwd: f.root, dryRun: true }, writerDeps(f)), (error) => {
          assert.match(error.message, /\bATTRIBUTION_MALFORMED\b/);
          assert.match(error.message, new RegExp(`\\b${key}\\b`));
          messages.push(error.message);
          return true;
        });
        const cli = capture(f, () => { throw new Error('wrong-typed settings spawned'); });
        assert.equal(danger.main(argvFor('attribution', f), cli.io), 3);
        assert.deepEqual(cli.lines, messages);
        assert.deepEqual(cli.errors, []);
      });
    });
  }
  for (const [title, before, after] of [
    ['interleaved user line', `${header}\nkeep\n${legacy.slice(1).join('\n')}\n`, 'keep\n'],
    ['blank separator before block', `keep\n\n${legacy.join('\n')}\n`, 'keep\n\n'],
    ['trailing blank', `${legacy.join('\n')}\nkeep\n\n`, 'keep\n\n'],
    ['CRLF', `keep\r\n${legacy.join('\r\n')}\r\n`, 'keep\r\n'],
    ['mixed endings', `keep\r\n${header}\r/AGENTS.md\nuser\r/scripts/check-docs-size.mjs\r\n`, 'keep\r\nuser\r'],
    ['no final newline', `${legacy.join('\n')}\nkeep`, 'keep'],
    ['non-UTF-8 byte', `caf\xe9\n${legacy.join('\n')}\n`, 'caf\xe9\n'],
  ]) it(`footprint-global: ${title}, exact digests and removed spans, real copy apply`, async (t) => {
    const f = configureGlobal(fixture(t));
    const path = join(f.home, '.gitignore_global');
    put(path, Buffer.from(before, 'latin1'));
    const globalRemovalOf = await loadName('./hide-footprint.mjs', 'globalRemovalOf');
    const planGlobalRemoval = await loadName('./hide-footprint.mjs', 'planGlobalRemoval');
    const originalHashes = hashes(f);
    unchanged(f, () => {
      assert.deepEqual(globalRemovalOf(before), { after, removedLines: legacy });
      assert.deepEqual(planGlobalRemoval({ env: f.env }, f.root, { home: f.home }), { source: path, before, after, removedLines: legacy });
      const result = danger.checkApply('footprint-global', f);
      digestResult(result);
      assert.deepEqual(result.refused, []);
      assert.deepEqual(result.lines, [writesLine(path, before, after), ...legacy.map((line) => `removes: ${line}`),
        'scope: within the declared scope of footprint-global', `digest: ${result.digest}`]);
      assert.ok(result.lines[0].endsWith(` — replaces sha256:${sha(fs.readFileSync(path))}`));
      const cli = capture(f, () => { throw new Error('preview spawned'); });
      assert.equal(danger.main(argvFor('footprint-global', f), cli.io), 0);
      assert.deepEqual(cli.lines, result.lines);
      assert.deepEqual(cli.errors, []);
    });
    const copy = configureGlobal(copyFixture(t, f));
    const copyPath = join(copy.home, '.gitignore_global');
    const snapshotBefore = snapshot(copy);
    const beforeBytes = fs.readFileSync(copyPath);
    const result = unchanged(copy, () => danger.checkApply('footprint-global', copy));
    const cli = capture(copy);
    assert.equal(danger.main([...argvFor('footprint-global', copy), '--apply', '--expect', result.digest], cli.io), 0);
    const afterBytes = fs.readFileSync(copyPath);
    assert.deepEqual(afterBytes, Buffer.from(after, 'latin1'));
    assert.equal(result.lines[0], `writes: ${copyPath} sha256:${sha(afterBytes)} — replaces sha256:${sha(beforeBytes)}`);
    assert.deepEqual(cli.lines, result.lines);
    assert.deepEqual(cli.errors, []);
    assertAppliedPaths(copy, snapshotBefore, result, []);
    assert.deepEqual(hashes(f), originalHashes);
  });
  it('footprint-global: another cwd prints the same absolute writes path', (t) => {
    const f = configureGlobal(fixture(t));
    const path = join(f.home, '.gitignore_global');
    put(path, `${legacy.join('\n')}\nkeep\n`);
    unchanged(f, () => {
      const first = capture(f);
      assert.equal(danger.main(argvFor('footprint-global', f), first.io), 0);
      const cwd = process.cwd();
      try {
        process.chdir(f.home);
        const cli = capture(f);
        assert.equal(danger.main(['--variant', 'footprint-global', '--cwd', relative(f.home, f.root)], cli.io), 0);
        assert.deepEqual(cli.lines, first.lines);
        assert.equal(cli.lines[0], writesLine(path, `${legacy.join('\n')}\nkeep\n`, 'keep\n'));
      } finally {
        process.chdir(cwd);
      }
    });
  });
  for (const [title, content] of [
    ['unset core.excludesFile', `${legacy.join('\n')}\n`], ['absent file', null],
    ['no recognised line', 'user\n'], ['only generic lines', '/AGENTS.md\n/CLAUDE.md\n/docs/ai/\n/docs/plans/\n/.claude/skills/\n'],
  ]) it(`footprint-global: ${title} has nothing to change`, (t) => {
    const f = configureGlobal(fixture(t));
    if (content !== null) put(join(f.home, '.gitignore_global'), content);
    if (title === 'unset core.excludesFile') put(join(f.home, '.gitconfig'), '');
    unchanged(f, () => {
      const result = danger.checkApply('footprint-global', f);
      digestResult(result);
      assert.deepEqual(result.lines, ['nothing to change: footprint-global is already applied', `digest: ${result.digest}`]);
      assert.deepEqual(result.refused, []);
      const cli = capture(f, () => { throw new Error('empty preview spawned'); });
      assert.equal(danger.main(argvFor('footprint-global', f), cli.io), 0);
      assert.deepEqual(cli.lines, result.lines);
      assert.deepEqual(cli.errors, []);
    });
  });
  for (const title of ['unrecognised line removed', 'generic-only file', 'before differs', 'after differs']) {
    it(`footprint-global: planted ${title} refuses naming the file at exit 1`, async (t) => {
      const f = configureGlobal(fixture(t));
      const path = join(f.home, '.gitignore_global');
      const before = title === 'generic-only file' ? '/AGENTS.md\n/docs/ai/\n' : `caf\xe9\n${legacy.join('\n')}\n`;
      put(path, Buffer.from(before, 'latin1'));
      const globalRemovalOf = await loadName('./hide-footprint.mjs', 'globalRemovalOf');
      unchanged(f, () => {
        const core = globalRemovalOf(before);
        const plan = title === 'generic-only file' ? { source: path, before, after: '', removedLines: ['/AGENTS.md', '/docs/ai/'] }
          : { source: path, before: title === 'before differs' ? before.replace('\xe9', '\ufffd') : before,
            after: title === 'unrecognised line removed' ? '' : title === 'after differs' ? `${core.after}extra\n` : core.after,
            removedLines: title === 'unrecognised line removed' ? ['caf\xe9', ...core.removedLines] : core.removedLines };
        const deps = { planGlobalRemoval: () => plan };
        const result = danger.checkApply('footprint-global', f, deps);
        digestResult(result);
        assert.deepEqual(result.refused.map(({ path, key }) => ({ path, key })), [{ path, key: path }]);
        assert.ok(result.lines.some((line) => line.startsWith(`refused: ${path} ${path} — `)));
        assert.ok(result.lines.includes('nothing written'));
        const cli = capture(f, () => { throw new Error('planted removal spawned'); });
        assert.equal(danger.main([...argvFor('footprint-global', f), '--apply', '--expect', result.digest], { ...cli.io, ...deps }), 1);
        assert.deepEqual(cli.lines, result.lines);
        assert.deepEqual(cli.errors, []);
      });
    });
  }
  const AGENTS_KIT = 'agents.not-current';
  const kitNames = ['author.md', 'changelog-skeleton.md', 'executor-fallback.md', 'executor.md', 'gate-triage.md', 'mechanical-sweep.md', 'review-lens-opus-xhigh.md', 'review-lens.md'];
  const kitRels = kitNames.map((name) => `.claude/agents/${name}`);
  const kitTree = (t, f = fixture(t)) => {
    for (const [rel, body] of [['.claude/agents/executor.md', 'differing body\n'], ['.claude/agents/review-lens.md', 'edited lens\n'], ['.claude/agents/doc-research.md', 'own vehicle\n'],
      ['docs/ai/orchestration.json', JSON.stringify({ 'plan-execution': { review: ['review-lens:opus:xhigh'] } })]]) put(join(f.root, rel), body);
    return f;
  };
  it('agents.not-current over a placed component: a writes line per planned place or re-derive, the scope exactly the kit agent paths', (t) => {
    const f = kitTree(t);
    const plan = expectedPlan(AGENTS_KIT, f);
    assert.deepEqual(plan.writes.map(({ path }) => basename(path)).sort(), kitNames);
    unchanged(f, () => {
      const result = danger.checkApply(AGENTS_KIT, f);
      assertPreview(AGENTS_KIT, f, result, plan);
      const cli = capture(f, () => { throw new Error('CLI preview spawned'); });
      assert.deepEqual([result.lines.filter((line) => line.startsWith('writes: ')).length, danger.main(argvFor(AGENTS_KIT, f), cli.io), cli.lines], [plan.writes.length, 0, result.lines]);
    });
    const [scope, planted] = [danger.scopeOf(AGENTS_KIT, f), ['.claude/agents/doc-research.md', 'docs/ai/notes.md', '.claude/agents/sub/executor.md'].map((rel) => join(f.root, rel))];
    assert.deepEqual([...[...plan.writes.map(({ path }) => path), ...planted].map((path) => scope.admitsPath(path)), scope.admitsPath(join(f.root, '.claude/agents'), true)], [...plan.writes.map(() => true), false, false, false, true]);
  });
  const derivedLens = '.claude/agents/review-lens-opus-xhigh.md';
  const removePlacedKitFiles = (f) => ['executor.md', 'review-lens.md'].forEach((name) => fs.rmSync(join(f.root, '.claude/agents', name)));
  for (const [title, prepare, code, named] of [
    ['a tree holding no regular kit agent file: each planned write refused naming it, exit 1', removePlacedKitFiles, 1, kitRels.map((rel) => `refused: ${rel} ${rel} — `)],
    ['a tree holding a regular author.md and executor-fallback.md alone: each planned write refused naming it, exit 1', (f) => {
      removePlacedKitFiles(f);
      put(join(f.root, '.claude/agents/author.md'), 'own author vehicle\n');
      put(join(f.root, '.claude/agents/executor-fallback.md'), 'own fallback vehicle\n');
    }, 1, kitRels.map((rel) => `refused: ${rel} ${rel} — `)],
    ["a linked configured derived lens: the writer's refusal naming it, exit 3", (f) => fs.symlinkSync(join(f.root, 'docs/ai/autonomy.json'), join(f.root, derivedLens)), 3, [derivedLens]],
    ["an orchestration config the reader rejects: the writer's refusal, exit 3", (f) => put(join(f.root, 'docs/ai/orchestration.json'), '{ not json'), 3, ['docs/ai/orchestration.json']],
  ]) it(`agents.not-current over ${title}, nothing written`, (t) => {
    const f = kitTree(t);
    prepare(f);
    unchanged(f, () => {
      const cli = capture(f, () => { throw new Error('refusal spawned'); });
      assert.deepEqual([danger.main(argvFor(AGENTS_KIT, f), cli.io), named.filter((text) => !cli.lines.some((line) => line.includes(text)))], [code, []], cli.lines.join('\n'));
      if (code === 1) assert.deepEqual([cli.lines.filter((line) => line.startsWith('refused: ')).length, cli.lines.at(-2)], [named.length, 'nothing written']);
    });
  });
  for (const variant of ['attribution', 'footprint-global']) it(`CLI accepts --variant ${variant}`, (t) => {
    const f = variant === 'footprint-global' ? configureGlobal(fixture(t)) : fixture(t);
    unchanged(f, () => {
      const cli = capture(f, () => { throw new Error('CLI preview spawned'); });
      assert.equal(danger.main(argvFor(variant, f), cli.io), 0);
      assert.deepEqual(cli.lines, danger.checkApply(variant, f).lines);
      assert.deepEqual(cli.errors, []);
    });
  });
});

const bundleOf = (kit) => fs.readFileSync(join(TOOLS, '../references/hooks', kit.bundle));
const within = (kit) => `scope: within the declared scope of ${kit.variant}`;
const refusedWrite = (kit, rel) => `refused: ${rel} ${rel} — beyond the declared scope of ${kit.variant}`;
const run = (f, kit) => {
  const cli = capture(f, () => { throw new Error('preview spawned'); });
  return { code: danger.main(argvFor(kit.variant, f), cli.io), lines: cli.lines };
};
const assertRefusedUnwired = (kit, { code, lines }, title) => {
  assert.equal(code, 1, `${title}: ${lines.join('\n')}`);
  assert.ok(lines.includes(refusedWrite(kit, kit.rel)), `${title}: ${lines.join('\n')}`);
  assert.ok(lines.some((line) => line.startsWith(`refused: ${SETTINGS} ${kit.key} — `)), `${title}: ${lines.join('\n')}`);
  assert.deepEqual([lines.at(-2), lines.filter((line) => line.startsWith('masked:'))], ['nothing written', []], title);
};

describe('spec:init-project/S73 the danger check over the two kit hook variants by proof', () => {
  const STOP_COMMAND = 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/state-block-guard.mjs"';
  const KITS = [
    { variant: 'gate-hook.not-current', rel: hook.HOOK_FILE_REL, other: '.claude/hooks/state-block-guard.mjs', key: 'hooks.PreToolUse',
      bundle: 'gate-approve.mjs', writer: 'writeGateHook', entry: hook.buildHookSettingsEntry(), bare: { matcher: 'Bash', hooks: [{ type: 'command', command: hook.HOOK_COMMAND }] } },
    { variant: 'state-block.not-current', rel: '.claude/hooks/state-block-guard.mjs', other: hook.HOOK_FILE_REL, key: 'hooks.Stop',
      bundle: 'state-block-guard.mjs', writer: 'writeStateBlockHook', entry: { hooks: [{ type: 'command', command: STOP_COMMAND, timeout: 10 }] }, bare: { hooks: [{ type: 'command', command: STOP_COMMAND }] } },
  ];
  const tree = (t, kit, { wired = SETTINGS, hookBytes = OLD, entry = kit.entry } = {}) => {
    const f = fixture(t);
    put(join(f.root, SETTINGS), JSON.stringify(wired === SETTINGS ? atKey(kit.key, [entry]) : {}));
    if (wired === localSettingsFile) put(join(f.root, localSettingsFile), JSON.stringify(atKey(kit.key, [entry])));
    if (hookBytes !== null) put(join(f.root, kit.rel), hookBytes);
    return f;
  };
  for (const kit of KITS) it(`${kit.variant} over a wired hook: a differing file replaces, an absent one creates, a current one has nothing to change`, (t) => {
    for (const [state, hookBytes] of [['differing', OLD], ['absent', null], ['current', bundleOf(kit)]]) {
      const f = tree(t, kit, { hookBytes });
      const writes = `writes: ${kit.rel} sha256:${sha(bundleOf(kit))}${state === 'differing' ? ` — replaces sha256:${sha(OLD)}` : ''}`;
      const expected = state === 'current' ? [`nothing to change: ${kit.variant} is already applied`]
        : [writes, ...(state === 'absent' ? ['writes: .claude/hooks/ created'] : []), within(kit)];
      const { code, lines } = unchanged(f, () => run(f, kit));
      assert.deepEqual([code, lines.slice(0, -1)], [0, expected], state);
    }
  });
  for (const path of [SETTINGS, localSettingsFile]) it(`gate-hook.not-current: a core entry in ${path} stops a differing or absent hook at exit 3`, (testContext) => {
    const kit = KITS[0];
    for (const hookBytes of [OLD, null]) {
      const fixtureProject = tree(testContext, kit, { hookBytes });
      const settings = json(join(fixtureProject.root, path)) ?? {};
      const coreEntry = coreEntries[0];
      put(join(fixtureProject.root, path), JSON.stringify({ ...settings, permissions: { allow: [coreEntry] } }));
      unchanged(fixtureProject, () => {
        assert.throws(() => hook.writeGateHook({ cwd: fixtureProject.root, dryRun: true }), (error) => {
          assert.ok(error.message.includes(path));
          assert.ok(error.message.includes(coreEntry));
          const consoleRun = capture(fixtureProject, () => { throw new Error('stopped refresh spawned'); });
          assert.equal(danger.main(argvFor(kit.variant, fixtureProject), consoleRun.io), 3);
          assert.deepEqual([...consoleRun.lines, ...consoleRun.errors], [error.message]);
          return true;
        });
      });
    }
  });
  for (const kit of KITS) it(`${kit.variant} over an unwired hook refuses each planned write and the planned entry at exit 1`, (t) => {
    const cases = [['differing', OLD, null], ['absent', null, null], ...(kit.key === 'hooks.PreToolUse' ? [['another matcher', OLD, { ...kit.bare, matcher: 'Write' }]] : [])];
    for (const [title, hookBytes, entry] of cases) {
      const f = tree(t, kit, { wired: entry ? SETTINGS : null, hookBytes, entry: entry ?? kit.entry });
      unchanged(f, () => {
        const result = run(f, kit);
        assertRefusedUnwired(kit, result, title);
        if (hookBytes === null) assert.ok(result.lines.includes(refusedWrite(kit, '.claude/hooks')), title);
      });
    }
  });
  for (const kit of KITS) it(`${kit.variant}: a link or a device at the kit hook path, or a device at .claude/hooks, is the writer's refusal at exit 3`, (t) => {
    for (const [title, rel] of [['link', kit.rel], ['device', kit.rel], ['device', '.claude/hooks']]) {
      const f = tree(t, kit, { hookBytes: title === 'link' ? null : '' });
      if (title === 'link') {
        fs.mkdirSync(join(f.root, '.claude/hooks'), { recursive: true });
        fs.symlinkSync(join(f.root, 'docs/ai/autonomy.json'), join(f.root, kit.rel));
      }
      const result = unchanged(f, () => title === 'link' ? run(f, kit) : asDevice(t, join(f.root, rel), () => run(f, kit)));
      assert.equal(result.code, 3, `${title} ${rel}: ${result.lines.join('\n')}`);
      assert.ok(result.lines.some((line) => line.includes(rel)), `${title} ${rel}`);
      assert.deepEqual(result.lines.filter((line) => line.startsWith('masked:')), [], `${title} ${rel}`);
    }
  });
  for (const kit of KITS) it(`${kit.variant}: a masked local file beside a wired project file is within scope; a masked project file reads as unwired`, (t) => {
    const wired = tree(t, kit);
    put(join(wired.root, localSettingsFile), '');
    const admitted = unchanged(wired, () => asDevice(t, join(wired.root, localSettingsFile), () => run(wired, kit)));
    assert.deepEqual([admitted.code, admitted.lines.at(-2), admitted.lines.filter((line) => line.startsWith('masked:'))], [0, within(kit), []], admitted.lines.join('\n'));
    const masked = tree(t, kit, { wired: null });
    put(join(masked.root, SETTINGS), '');
    put(join(masked.root, localSettingsFile), '{}');
    assertRefusedUnwired(kit, unchanged(masked, () => asDevice(t, join(masked.root, SETTINGS), () => run(masked, kit))), 'masked project file');
  });
  it('each variant wired only in settings.local.json, and state-block.not-current under another copy of the runtime, is admitted within scope', (t) => {
    for (const kit of KITS) {
      const f = tree(t, kit, { wired: localSettingsFile, entry: kit.bare });
      unchanged(f, () => assert.deepEqual(((r) => [r.code, r.lines.at(-2)])(run(f, kit)), [0, within(kit)], kit.variant));
    }
    const kit = KITS[1];
    const copy = { hooks: [{ type: 'command', command: 'node agent-workflow-kit/references/hooks/state-block-guard.mjs --require-block' }] };
    const f = tree(t, kit, { hookBytes: null, entry: copy });
    const result = unchanged(f, () => run(f, kit));
    assert.deepEqual([result.code, result.lines[0], result.lines.at(-2)], [0, `writes: ${kit.rel} sha256:${sha(bundleOf(kit))}`, within(kit)], result.lines.join('\n'));
  });
  for (const kit of KITS) it(`${kit.variant}: the real apply on a copy writes exactly the hook file, and a file edited after the yes is exit 5`, (t) => {
    const f = tree(t, kit);
    put(join(f.root, localSettingsFile), '{"otherLocal":"kept"}\n');
    const copy = copyFixture(t, f);
    const before = snapshot(copy);
    const settingsBytes = [SETTINGS, localSettingsFile].map((rel) => fs.readFileSync(join(copy.root, rel)));
    const result = unchanged(copy, () => danger.checkApply(kit.variant, copy));
    const cli = capture(copy);
    assert.equal(danger.main([...argvFor(kit.variant, copy), '--apply', '--expect', result.digest], cli.io), 0, cli.errors.join('\n'));
    assert.deepEqual(fs.readFileSync(join(copy.root, kit.rel)), bundleOf(kit));
    assert.deepEqual([SETTINGS, localSettingsFile].map((rel) => fs.readFileSync(join(copy.root, rel))), settingsBytes);
    assertAppliedPaths(copy, before, result, []);
    const first = unchanged(f, () => danger.checkApply(kit.variant, f));
    put(join(f.root, kit.rel), '// edited after the yes\n');
    const edited = capture(f, () => { throw new Error('edited hook spawned'); });
    assert.equal(danger.main([...argvFor(kit.variant, f), '--apply', '--expect', first.digest], edited.io), 5);
  });
  for (const kit of KITS) it(`${kit.variant}: a planted path or entry over a wired hook, and an injected writer answer over unwired settings, is refused`, (t) => {
    const f = tree(t, kit);
    const scope = danger.scopeOf(kit.variant, f);
    assert.deepEqual([kit.rel, kit.other, '.claude/hooks/x.local.mjs'].map((rel) => scope.admitsPath(join(f.root, rel))), [true, false, false]);
    const planted = danger.judgeChange({ variant: kit.variant, files: [{ path: SETTINGS, before: {}, after: atKey(kit.key, [kit.entry]) }], scope });
    assert.deepEqual(planted.refused.map(({ path, key }) => ({ path, key })), [{ path: SETTINGS, key: kit.key }]);
    const unwired = tree(t, kit, { wired: null, hookBytes: null });
    const real = (kit.writer === 'writeGateHook' ? hook.writeGateHook : need('writeStateBlockHook'))({ cwd: unwired.root, dryRun: true });
    const answer = { ...real, wirePlanned: false, mergePlanned: false, wiredInProject: true };
    const result = unchanged(unwired, () => danger.checkApply(kit.variant, unwired, { [kit.writer]: () => answer }));
    assert.deepEqual([result.lines.includes(refusedWrite(kit, kit.rel)), result.lines.at(-2)], [true, 'nothing written'], result.lines.join('\n'));
  });
});

const ABSENT = 'absent';
const checkedHooks = [
  {
    title: 'spec:stage-write-guard/S9 the danger check over stage-guard and stage-guard.not-current by proof',
    variant: 'stage-guard',
    rel: '.claude/hooks/stage-write-guard.mjs',
    event: 'PreToolUse',
    key: 'hooks.PreToolUse',
    bundle: 'stage-write-guard.mjs',
    writer: 'writeStageGuard',
    loadWriter: async () => {
      const guard = await import('./stage-write-guard/index.mjs');
      return { buildEntry: guard.buildStageGuardEntry, isWired: guard.isStageGuardWired, writeHook: guard.writeStageGuard };
    },
  },
  {
    title: 'spec:agent-model-report/S11 the danger check over agent-model and agent-model.not-current by proof',
    variant: 'agent-model',
    rel: '.claude/hooks/agent-model-report.mjs',
    event: 'PostToolUse',
    key: 'hooks.PostToolUse',
    bundle: 'agent-model-report.mjs',
    writer: 'writeAgentModelReport',
    loadWriter: async () => {
      const report = await import('./agent-model-report/index.mjs');
      return { buildEntry: report.buildAgentModelEntry, isWired: report.isAgentModelWired, writeHook: report.writeAgentModelReport };
    },
  },
  {
    title: 'spec:memory-note-check/S14 the danger check over memory-note and memory-note.not-current by proof',
    variant: 'memory-note',
    rel: '.claude/hooks/memory-note-check.mjs',
    event: 'PreToolUse',
    key: 'hooks.PreToolUse',
    bundle: 'memory-note-check.mjs',
    writer: 'writeMemoryNoteCheck',
    loadWriter: async () => {
      const check = await import('./memory-note-check/index.mjs');
      return { buildEntry: check.buildMemoryNoteEntry, isWired: check.isMemoryNoteWired, writeHook: check.writeMemoryNoteCheck };
    },
  },
];

for (const offer of checkedHooks) describe(offer.title, () => {
  const kit = { ...offer, variant: `${offer.variant}.not-current` };
  const foreignCommand = { type: 'command', command: 'node foreign-guard.mjs' };
  const composeOtherCommandEntry = (entry) => ({ ...entry, hooks: [foreignCommand] });
  const composeOtherMatcherEntry = (entry) => ({ ...entry, matcher: hook.HOOK_MATCHER });
  const makeHookTree = (testContext, { settings = {}, local, hookBytes = OLD } = {}) => {
    const project = fixture(testContext);
    if (settings !== ABSENT) put(join(project.root, SETTINGS), JSON.stringify(settings));
    if (local !== undefined) put(join(project.root, localSettingsFile), JSON.stringify(local));
    if (hookBytes !== ABSENT) put(join(project.root, offer.rel), hookBytes);
    return project;
  };
  const selectWrites = (lines) => lines.filter((line) => line.startsWith('writes: ')).sort();
  const composeHookWrite = (hookBytes) => `writes: ${offer.rel} sha256:${sha(bundleOf(offer))}${hookBytes === ABSENT ? '' : ` — replaces sha256:${sha(hookBytes)}`}`;

  it(`${offer.variant} prints the hook file and the ${offer.event} entry it adds, the entry only while neither settings file is wired and the file only while it is not current`, async (testContext) => {
    const { buildEntry } = await offer.loadWriter();
    const wiring = atKey(offer.key, [buildEntry()]);
    const entryLine = lineOf({ key: offer.key, change: 'added', value: buildEntry(), class: CLASSES[4] });
    const cases = [
      ['a fresh project', { settings: ABSENT, hookBytes: ABSENT }, [composeHookWrite(ABSENT), 'writes: .claude/ created', 'writes: .claude/hooks/ created'], [entryLine]],
      ['an unwired differing hook', {}, [composeHookWrite(OLD)], [entryLine]],
      ['an unwired current hook', { hookBytes: bundleOf(offer) }, [], [entryLine]],
      ['a differing hook wired only in settings.local.json', { local: wiring }, [composeHookWrite(OLD)], []],
    ];
    for (const [title, setup, writes, entries] of cases) {
      const project = makeHookTree(testContext, setup);
      const { code, lines } = unchanged(project, () => run(project, offer));
      assert.equal(code, 0, `${title}: ${lines.join('\n')}`);
      assert.deepEqual([selectWrites(lines), lines.filter((line) => line.startsWith('  '))], [[...writes].sort(), entries], title);
      assert.equal(lines.includes(`${SETTINGS}:`), entries.length > 0, title);
      assert.equal(lines.at(-2), within(offer), title);
    }
  });
  it(`${offer.variant} refuses a planted ${offer.event} entry beyond its own, naming ${offer.key}`, async (testContext) => {
    const { buildEntry } = await offer.loadWriter();
    const project = makeHookTree(testContext);
    const plants = [
      ['another command under the hook matcher', [composeOtherCommandEntry(buildEntry())]],
      ['the hook command under another matcher', [composeOtherMatcherEntry(buildEntry())]],
      ['its own entry twice', [buildEntry(), buildEntry()]],
    ];
    for (const [title, entries] of plants) {
      const verdict = unchanged(project, () => danger.judgeChange({ variant: offer.variant,
        files: [{ path: SETTINGS, before: null, after: atKey(offer.key, entries) }], scope: danger.scopeOf(offer.variant, project) }));
      assert.deepEqual(verdict.refused, [{ path: SETTINGS, key: offer.key, reason: `beyond the declared scope of ${offer.variant}` }], title);
    }
  });
  it(`${offer.variant} over a hook wired in either settings file refuses a planned entry, whatever the writer answers`, async (testContext) => {
    const { buildEntry, writeHook } = await offer.loadWriter();
    const wiring = atKey(offer.key, [buildEntry()]);
    for (const [title, setup] of [['project', { settings: wiring }], ['local', { local: wiring }]]) {
      const project = makeHookTree(testContext, setup);
      const answer = { ...writeHook({ cwd: project.root, dryRun: true }), mergePlanned: true };
      const refusal = unchanged(project, () => danger.checkApply(offer.variant, project, { [offer.writer]: () => answer }));
      const refusedEntry = `refused: ${SETTINGS} ${offer.key} — beyond the declared scope of ${offer.variant}`;
      assert.deepEqual([refusal.lines.filter((line) => line.startsWith('refused: ')), refusal.lines.at(-2)], [[refusedEntry], 'nothing written'], title);
    }
  });
  it(`${offer.variant} classifies every entry beside its own entry twice and names each key it refuses`, async (testContext) => {
    const { buildEntry } = await offer.loadWriter();
    const project = makeHookTree(testContext);
    const own = { key: offer.key, value: buildEntry() };
    const after = { ...atKey(offer.key, [buildEntry(), buildEntry()]), ...atKey(ALLOW_KEY, [FOREIGN_FIRST]) };
    const verdict = unchanged(project, () => danger.judgeChange({ variant: offer.variant, files: [{ path: SETTINGS, before: {}, after }], scope: danger.scopeOf(offer.variant, project) }));
    assert.deepEqual(verdict.entries.map(({ key, value }) => ({ key, value })), [{ key: ALLOW_KEY, value: FOREIGN_FIRST }, own, own]);
    assert.deepEqual(verdict.refused.map(({ key }) => key), [ALLOW_KEY, offer.key]);
  });
  it(`${offer.variant} and ${kit.variant} over a wired hook refuse any change of the ${offer.event} list in either settings file: a second copy, another order`, async (testContext) => {
    const { buildEntry } = await offer.loadWriter();
    const own = buildEntry();
    const foreign = composeOtherMatcherEntry(buildEntry());
    const project = makeHookTree(testContext, { settings: atKey(offer.key, [own]) });
    const changes = [
      { title: 'a second copy of the entry', before: [own], after: [own, own] },
      { title: 'the same entries in another order', before: [foreign, own], after: [own, foreign] },
    ];
    const cases = [offer, kit].flatMap(({ variant }) => [SETTINGS, localSettingsFile].flatMap((path) => changes.map((change) => ({ ...change, variant, path }))));
    for (const { variant, path, title, before, after } of cases) {
      const files = [{ path, before: atKey(offer.key, before), after: atKey(offer.key, after) }];
      const { refused } = danger.judgeChange({ variant, files, scope: danger.scopeOf(variant, project) });
      assert.deepEqual(refused, [{ path, key: offer.key, reason: `beyond the declared scope of ${variant}` }], `${variant}, ${path}: ${title}`);
    }
  });
  it(`${offer.variant}: a hook wired after the scope is taken moves no verdict of that scope`, async (testContext) => {
    const { buildEntry } = await offer.loadWriter();
    const project = makeHookTree(testContext);
    const files = [{ path: SETTINGS, before: {}, after: atKey(offer.key, [buildEntry()]) }];
    const scope = danger.scopeOf(offer.variant, project);
    put(join(project.root, SETTINGS), JSON.stringify(atKey(offer.key, [buildEntry()])));
    assert.deepEqual(danger.judgeChange({ variant: offer.variant, files, scope }).refused, []);
  });
  it(`${offer.variant}: a character-device settings mask exits 3 before judgement, never spawning`, (testContext) => {
    const project = makeHookTree(testContext);
    unchanged(project, () => asDevice(testContext, join(project.root, SETTINGS), () => {
      const spawn = testContext.mock.fn(() => { throw new Error('masked settings spawned'); });
      const consoleRun = capture(project, spawn);
      assert.deepEqual([danger.main(argvFor(offer.variant, project), consoleRun.io), consoleRun.lines, consoleRun.errors, spawn.mock.callCount()], [3, [`masked: ${SETTINGS}`], [], 0]);
    }));
  });
  it(`${offer.variant}: the real apply on a copy places the hook and wires its entry, and then has nothing to change`, async (testContext) => {
    const { buildEntry, isWired } = await offer.loadWriter();
    const copy = copyFixture(testContext, makeHookTree(testContext, { settings: { otherKey: 'kept' } }));
    const before = snapshot(copy);
    const preview = unchanged(copy, () => danger.checkApply(offer.variant, copy));
    const consoleRun = capture(copy);
    assert.equal(danger.main([...argvFor(offer.variant, copy), '--apply', '--expect', preview.digest], consoleRun.io), 0, consoleRun.errors.join('\n'));
    assert.deepEqual(consoleRun.lines, preview.lines);
    assert.deepEqual(fs.readFileSync(join(copy.root, offer.rel)), bundleOf(offer));
    const settings = json(join(copy.root, SETTINGS));
    assert.deepEqual([settings.otherKey, settings.hooks[offer.event], isWired(settings)], ['kept', [buildEntry()], true]);
    assertAppliedPaths(copy, before, preview, [SETTINGS]);
    const applied = unchanged(copy, () => danger.checkApply(offer.variant, copy));
    assert.deepEqual(applied.lines.slice(0, -1), [`nothing to change: ${offer.variant} is already applied`]);
  });
  it(`${kit.variant} over a wired hook prints the hook file alone: a differing file replaces, an absent one creates, a current one has nothing to change`, async (testContext) => {
    const { buildEntry } = await offer.loadWriter();
    const wiring = atKey(offer.key, [buildEntry()]);
    const hookStates = [
      ['differing', OLD, [composeHookWrite(OLD), within(kit)]],
      ['absent', ABSENT, [composeHookWrite(ABSENT), 'writes: .claude/hooks/ created', within(kit)]],
      ['current', bundleOf(kit), [`nothing to change: ${kit.variant} is already applied`]],
    ];
    for (const [where, setup] of [['project', { settings: wiring }], ['local', { local: wiring }]]) {
      for (const [state, hookBytes, expected] of hookStates) {
        const project = makeHookTree(testContext, { ...setup, hookBytes });
        const { code, lines } = unchanged(project, () => run(project, kit));
        assert.deepEqual([code, lines.slice(0, -1)], [0, expected], `${where} ${state}`);
      }
    }
  });
  it(`${kit.variant} over an unwired hook refuses each planned write and the planned entry at exit 1`, async (testContext) => {
    const { buildEntry } = await offer.loadWriter();
    const cases = [
      ['differing', OLD, {}],
      ['absent', ABSENT, {}],
      ['another matcher', OLD, atKey(offer.key, [composeOtherMatcherEntry(buildEntry())])],
      ['another command', OLD, atKey(offer.key, [composeOtherCommandEntry(buildEntry())])],
    ];
    for (const [title, hookBytes, settings] of cases) {
      const project = makeHookTree(testContext, { settings, hookBytes });
      const refusal = unchanged(project, () => run(project, kit));
      assertRefusedUnwired(kit, refusal, title);
      assert.equal(refusal.lines.includes(refusedWrite(kit, '.claude/hooks')), hookBytes === ABSENT, title);
    }
  });
  it(`${kit.variant}: the real apply on a copy writes exactly the hook file, both settings files byte-equal, and a file edited after the yes is exit 5`, async (testContext) => {
    const { buildEntry } = await offer.loadWriter();
    const project = makeHookTree(testContext, { settings: atKey(offer.key, [buildEntry()]) });
    put(join(project.root, localSettingsFile), '{"otherLocal":"kept"}\n');
    const copy = copyFixture(testContext, project);
    const before = snapshot(copy);
    const readSettingsBytes = () => [SETTINGS, localSettingsFile].map((path) => fs.readFileSync(join(copy.root, path)));
    const settingsBefore = readSettingsBytes();
    const preview = unchanged(copy, () => danger.checkApply(kit.variant, copy));
    const consoleRun = capture(copy);
    assert.equal(danger.main([...argvFor(kit.variant, copy), '--apply', '--expect', preview.digest], consoleRun.io), 0, consoleRun.errors.join('\n'));
    assert.deepEqual(fs.readFileSync(join(copy.root, offer.rel)), bundleOf(kit));
    assert.deepEqual(readSettingsBytes(), settingsBefore);
    assertAppliedPaths(copy, before, preview, []);
    const first = unchanged(project, () => danger.checkApply(kit.variant, project));
    put(join(project.root, offer.rel), '// edited after the yes\n');
    const edited = capture(project, () => { throw new Error('edited hook spawned'); });
    assert.equal(danger.main([...argvFor(kit.variant, project), '--apply', '--expect', first.digest], edited.io), 5);
  });
  it(`${kit.variant} admits only its hook file, refuses a planted entry over a wired hook, and judges the wiring itself, never from the writer answer`, async (testContext) => {
    const { buildEntry, writeHook } = await offer.loadWriter();
    const project = makeHookTree(testContext, { settings: atKey(offer.key, [buildEntry()]) });
    const scope = danger.scopeOf(kit.variant, project);
    assert.deepEqual([offer.rel, hook.HOOK_FILE_REL, '.claude/hooks/state-block-guard.mjs', SETTINGS].map((path) => scope.admitsPath(join(project.root, path))), [true, false, false, false]);
    const planted = danger.judgeChange({ variant: kit.variant, files: [{ path: SETTINGS, before: {}, after: atKey(offer.key, [buildEntry()]) }], scope });
    assert.deepEqual(planted.refused.map(({ path, key }) => ({ path, key })), [{ path: SETTINGS, key: offer.key }]);
    const unwired = makeHookTree(testContext, { hookBytes: ABSENT });
    const answer = { ...writeHook({ cwd: unwired.root, dryRun: true }), mergePlanned: false };
    const refusal = unchanged(unwired, () => danger.checkApply(kit.variant, unwired, { [offer.writer]: () => answer }));
    assert.deepEqual([refusal.lines.includes(refusedWrite(kit, offer.rel)), refusal.lines.at(-2)], [true, 'nothing written'], refusal.lines.join('\n'));
  });
});

describe('spec:init-project/S23 CLI usage, consent digest and exact apply argv', () => {
  const usageRows = [
    ['--help', 0], ['-h', 0], ['--unknown', 2], ['--variant', 2], ['--cwd', 2], ['--claude-dir', 2], ['--expect', 2],
    ['--variant velocity-core --cwd <file>', 2], ['--variant velocity-core --cwd <root> --claude-dir <dir>', 2],
    ['--variant read-lane --cwd <root>', 2], ['--variant jev-connect --cwd <root>', 2],
    ['--variant jev-skill.earlier --cwd <root>', 2], ['--variant jev-skill.earlier --cwd <root> --claude-dir <dir>', 2],
    ['--variant velocity-core --cwd <root> --apply', 2], ['--variant velocity-core --cwd <root> --expect <hex>', 2],
    ...['short', 'A'.repeat(64), 'g'.repeat(64)].map((hex) => [`--variant velocity-core --cwd <root> --apply --expect ${hex}`, 2]),
    ['--help --variant velocity-core', 2], ['-h --cwd <root>', 2],
  ];
  for (const [title, code] of usageRows) it(`usage ${code}: ${title}, nothing read`, (t) => {
    const f = fixture(t);
    put(join(f.root, 'ordinary-file'), 'sentinel');
    const values = { '<root>': f.root, '<file>': join(f.root, 'ordinary-file'), '<dir>': join(f.home, '.claude'), '<hex>': 'a'.repeat(64) };
    const argv = title.split(' ').map((arg) => values[arg] ?? arg);
    unchanged(f, () => {
      const cli = capture(f, () => { throw new Error('usage spawned'); });
      const mocked = t.mock.method(fs, 'readFileSync', () => { throw new Error('usage read a file'); });
      syncBuiltinESMExports();
      try {
        assert.equal(danger.main(argv, cli.io), code);
        assert.equal(mocked.mock.callCount(), 0);
        if (code === 0) {
          assert.match(cli.lines.join('\n'), /usage/i);
          assert.deepEqual(cli.errors, []);
          assert.doesNotMatch(cli.lines.join('\n'), /digest:|scope:|writes:/);
        } else assert.ok(cli.errors.length);
      } finally {
        mocked.mock.restore();
        syncBuiltinESMExports();
      }
    });
  });
  for (const variant of VARIANTS) it(`${variant}: equal digest spawns exact FORMS argv; mismatch 5; writer failure 6`, (t) => {
    const f = fixture(t);
    if (variant.startsWith('jev-skill')) f.claudeDir = join(f.home, 'override');
    unchanged(f, () => {
      const result = danger.checkApply(variant, f);
      digestResult(result);
      for (const status of [0, 7]) {
        const calls = [];
        const cli = capture(f, (argv, opts) => {
          calls.push({ argv, opts });
          return { status };
        });
        const code = danger.main([...argvFor(variant, f), '--apply', '--expect', result.digest], cli.io);
        assert.equal(code, status === 0 ? 0 : 6);
        assert.deepEqual(cli.lines, result.lines);
        assert.deepEqual(cli.errors, status === 0 ? [] : ['apply exited 7']);
        const facts = f.claudeDir ? { ...f, env: { ...f.env, CLAUDE_CONFIG_DIR: f.claudeDir } } : f;
        assert.deepEqual(calls, [{ argv: lanes.consoleArgv(variant, facts).apply,
          opts: { cwd: f.root, env: f.env, stdio: 'inherit' } }]);
      }
      const mismatch = capture(f, () => { throw new Error('changed digest spawned'); });
      const different = `${result.digest[0] === '0' ? '1' : '0'}${result.digest.slice(1)}`;
      assert.equal(danger.main([...argvFor(variant, f), '--apply', '--expect', different], mismatch.io), 5);
      assert.deepEqual(mismatch.lines, result.lines);
    });
  });
  it('a refused apply exits 1 and never spawns, even with its equal digest', (t) => {
    const f = fixture(t);
    fs.rmSync(join(f.bin, 'claude'));
    put(join(f.root, SETTINGS), JSON.stringify(atKey('sandbox.credentials.envVars', [{ name: 'NPM_TOKEN', mode: 'deny' }])));
    unchanged(f, () => {
      const result = danger.checkApply('autonomy-render', f);
      assert.ok(result.refused.length);
      const cli = capture(f, () => { throw new Error('refused apply spawned'); });
      assert.equal(danger.main([...argvFor('autonomy-render', f), '--apply', '--expect', result.digest], cli.io), 1);
      assert.deepEqual(cli.lines, result.lines);
    });
  });
});
