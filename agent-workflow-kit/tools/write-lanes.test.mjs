import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { SEVERITIES, WHATS } from './recommendations.mjs';
import { claudeDirOf, quoteArg, skillTargets } from './jev-facts.mjs';
import { classifySourceSizeGate } from './source-size-gate-cmd.mjs';
import * as lanes from './write-lanes.mjs';

const need = (mod, name) => {
  if (!(name in mod)) {
    throw new Error(`${name} is absent`);
  }
  return mod[name];
};
const TOOLS = join('/', 'home', "o'brien kit", '.claude', 'skills', 'agent-workflow-kit', 'tools');
const ROOT = join('/', 'work', 'my project');
const FORM_A = [
  'velocity-core', 'kit-tools-tier', 'bridge-tier', 'autonomy-render', 'gate-hook',
  'mcp-channel', 'mcp-channel.differing', 'agents', 'executor-vehicle', 'sandbox-provision.installable',
  'jev-skill', 'jev-skill.not-current',
  'state-block', 'stage-guard', 'enforcement', 'commit-guard', 'hook-checks',
  'worktrees-dir',
  'attribution', 'footprint-global', 'agents.not-current', 'gate-hook.not-current', 'state-block.not-current', 'stage-guard.not-current',
  'core-seeds', 'agent-model', 'agent-model.not-current', 'memory-note', 'memory-note.not-current',
];
const FORM_B = ['jev-connect'];
const FORM_C = [
  'family-freshness', 'sandbox-provision',
  'worktrees-dir.home',
];
const HARNESS = [
  'velocity-core', 'kit-tools-tier', 'bridge-tier', 'autonomy-render', 'gate-hook',
  'mcp-channel', 'mcp-channel.differing', 'agents', 'executor-vehicle', 'jev-skill',
  'state-block', 'stage-guard', 'enforcement', 'commit-guard', 'hook-checks',
  'worktrees-dir',
  'attribution', 'footprint-global',
  'core-seeds', 'agent-model', 'memory-note',
];
const KIT = ['agent-model.not-current', 'agents.not-current', 'gate-hook.not-current', 'jev-skill.not-current', 'memory-note.not-current', 'stage-guard.not-current', 'state-block.not-current'];
const RETIRED_HOOK_ARMS = ['gate-hook.marker-stale', 'read-lane.stale', 'read-lane.missing'];
const USER = [
  'jev-connect', 'family-freshness', 'sandbox-provision.installable', 'sandbox-provision', 'worktrees-dir.home',
  'gates-inert.unfillable', 'gates-inert.producer-unrecognized', 'source-size.id-squatter', 'review-recipe', 'kit-lint.lost',
  'gates-inert.undeclared-check',
];
const ENV_DEPENDENT = ['bridge-tier', 'jev-connect', 'jev-skill', 'jev-skill.not-current', 'sandbox-provision.installable'];
const WORKTREES_HOME_STEP = 'your own step — point docs/ai/worktrees.json parentDir at a dedicated directory, then run /agent-workflow-kit recommendations';
const WITH_FORMS = [...FORM_A, ...FORM_B, ...FORM_C];
const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HOME = '/home/u';
const PROJECT = '/home/u/proj';
const HOOKS = join(PROJECT, '.git', 'hooks');
const PROTECTION = { root: PROJECT, home: HOME, hooksDir: HOOKS };
const createFacts = (t) => {
  const home = mkdtempSync(join(tmpdir(), 'write-lanes-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  return { toolsDir: TOOLS, root: ROOT, env: {}, home, platform: 'linux', tuple: 'apt-get:bubblewrap,socat' };
};
const KIT_INSTALLER = join(ROOT, 'scripts', 'agent-workflow', 'git-hooks', 'install-git-hooks.mjs');
const getScriptPaths = async () => (await import('../references/scripts/family.mjs')).readFamily(join(PACKAGE_ROOT, 'references', 'scripts'))
  .filter(({ role }) => role === 'deployed').map(({ path }) => join(ROOT, 'scripts', 'agent-workflow', path));
const expectedArgv = (FACTS, claudeDir = join(FACTS.home, '.claude')) => {
  const table = [
    ['velocity-core', 'velocity-profile.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['kit-tools-tier', 'velocity-profile.mjs', ['--kit-tools', '--cwd', ROOT], ['--apply', '--kit-tools', '--cwd', ROOT]],
    ['bridge-tier', 'velocity-profile.mjs', ['--bridge-tier', '--cwd', ROOT], ['--apply', '--bridge-tier', '--cwd', ROOT]],
    ['autonomy-render', 'velocity-profile.mjs', ['--autonomy', '--cwd', ROOT], ['--autonomy', '--apply', '--cwd', ROOT]],
    ['gate-hook', 'gate-hook.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['gate-hook.not-current', 'gate-hook.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['state-block', 'state-block-hook.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['state-block.not-current', 'state-block-hook.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['stage-guard', 'stage-write-guard/cli.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['stage-guard.not-current', 'stage-write-guard/cli.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['enforcement', 'git-hooks.mjs', ['--enforcement', '--cwd', ROOT], ['--apply', '--enforcement', '--cwd', ROOT]],
    ['commit-guard', 'git-hooks.mjs', ['--commit-guard', '--cwd', ROOT], ['--apply', '--commit-guard', '--cwd', ROOT]],
    ['hook-checks', 'git-hooks.mjs', ['--hook-checks', '--cwd', ROOT], ['--apply', '--hook-checks', '--cwd', ROOT]],
    ['mcp-channel', 'mcp.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['mcp-channel.differing', 'mcp.mjs', ['--replace', '--cwd', ROOT], ['--replace', '--apply', '--cwd', ROOT]],
    ['agents', 'cheap-agents.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['executor-vehicle', 'cheap-agents.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['sandbox-provision.installable', 'autonomy-doctor.mjs', [], ['--apply', 'apt-get:bubblewrap,socat']],
    ['jev-skill', 'jev-skill.mjs', ['--claude-dir', claudeDir], ['--apply', '--claude-dir', claudeDir]],
    ['jev-skill.not-current', 'jev-skill.mjs', ['--claude-dir', claudeDir], ['--apply', '--claude-dir', claudeDir]],
    ['worktrees-dir', 'velocity-profile.mjs', ['--worktrees', '--cwd', ROOT], ['--apply', '--worktrees', '--cwd', ROOT]],
    ['attribution', 'attribution.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['footprint-global', 'hide-footprint.mjs', ['--remove-global', '--dry-run', '--dir', ROOT], ['--remove-global', '--dir', ROOT]],
    ['agents.not-current', 'cheap-agents.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['core-seeds', join('core-seeds', 'cli.mjs'), ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['agent-model', 'agent-model-report/cli.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['agent-model.not-current', 'agent-model-report/cli.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['memory-note', 'memory-note-check/cli.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
    ['memory-note.not-current', 'memory-note-check/cli.mjs', ['--cwd', ROOT], ['--apply', '--cwd', ROOT]],
  ];
  return Object.fromEntries(table.map(([variant, file, preview, apply]) => [variant, {
    preview: ['node', join(TOOLS, file), ...preview],
    apply: ['node', join(TOOLS, file), ...apply],
  }]));
};

describe("spec:init-project/S1 every key of SEVERITIES has a lane in chat, harness, kit or user, LANE_KIT is the string kit, the harness set is exactly the twenty-one harness variants (the twelve of revision 3 less read-lane.missing and, from revision 24, jev-skill.earlier, from revision 7 state-block, from revision 8 enforcement and commit-guard, from revision 9 worktrees-dir, from revision 10 attribution and footprint-global, " +
  "from revision 14 hook-checks, from revision 37 stage-guard, from revision 41 core-seeds, from revision 46 agent-model and from revision 47 memory-note), gate-hook.marker-stale, read-lane.stale and read-lane.missing being no key (revision 23) and jev-skill.earlier none (revision 24), " +
  "the kit set exactly agents.not-current (revision 22; executor-vehicle.differing in revision 21), gate-hook.not-current and state-block.not-current (revision 23), jev-skill.not-current (revision 24), stage-guard.not-current (revision 37), agent-model.not-current (revision 46) and memory-note.not-current (revision 47), the user set exactly jev-connect, family-freshness, " +
  "sandbox-provision.installable, sandbox-provision, from revision 9 worktrees-dir.home and, from revision 11, gates-inert.unfillable, gates-inert.producer-unrecognized, source-size.id-squatter and review-recipe — nine — and, from revision 38, kit-lint.lost and, from revision 48, gates-inert.undeclared-check, eleven (kit-lint.versions a user variant in revision 38 only), every other key is chat, kit-lint, kit-lint.stale and, from revision 39, kit-lint.versions and script-gate among them, mcp-channel.masked is no key, LANE_CONSOLE and routeLine are no exports, isEnvDependent is true for exactly its five variants, and laneOf throws on an unregistered variant", () => {
  it('every severity key has a frozen lane, laneOf agrees, masked is retired, and retired exports are absent', () => {
    const keys = Object.keys(SEVERITIES).sort();
    const variantLanes = need(lanes, 'VARIANT_LANES');
    const chatLane = need(lanes, 'LANE_CHAT');
    const harnessLane = need(lanes, 'LANE_HARNESS');
    const userLane = need(lanes, 'LANE_USER');
    const kitLane = need(lanes, 'LANE_KIT');
    const laneOf = need(lanes, 'laneOf');
    assert.equal(Object.isFrozen(variantLanes), true);
    assert.equal(Object.getPrototypeOf(variantLanes), Object.prototype);
    assert.deepEqual(Object.keys(variantLanes).sort(), keys);
    assert.equal(Object.hasOwn(variantLanes, 'sandbox-provision.installable'), true);
    assert.equal(Object.hasOwn(SEVERITIES, 'sandbox-provision.installable'), true);
    for (const retired of ['mcp-channel.masked', 'executor-vehicle.differing', 'jev-skill.earlier', ...RETIRED_HOOK_ARMS]) assert.equal(Object.hasOwn(variantLanes, retired) || Object.hasOwn(SEVERITIES, retired), false, retired);
    assert.deepEqual([chatLane, harnessLane, userLane, kitLane], ['chat', 'harness', 'user', 'kit']);
    assert.equal(Object.hasOwn(lanes, 'LANE_CONSOLE'), false);
    assert.equal(Object.hasOwn(lanes, 'routeLine'), false);
    for (const variant of keys) {
      assert.ok([chatLane, harnessLane, userLane, kitLane].includes(variantLanes[variant]), variant);
      assert.equal(laneOf(variant), variantLanes[variant], variant);
    }
  });

  it('the harness, kit and user sets are exact and every other key, including the named exceptions, is chat', () => {
    const keys = Object.keys(SEVERITIES);
    const variantLanes = need(lanes, 'VARIANT_LANES');
    assert.deepEqual(keys.filter((v) => variantLanes[v] === 'harness').sort(), [...HARNESS].sort());
    assert.deepEqual(keys.filter((v) => variantLanes[v] === 'kit').sort(), KIT);
    assert.deepEqual(keys.filter((v) => variantLanes[v] === 'user').sort(), [...USER].sort());
    for (const variant of keys.filter((v) => ![...HARNESS, ...KIT, ...USER].includes(v))) {
      assert.equal(variantLanes[variant], 'chat', variant);
    }
    for (const variant of ['read-lane', 'sandbox-masks', 'kit-lint', 'kit-lint.stale', 'kit-lint.versions', 'script-gate']) assert.equal(variantLanes[variant], 'chat', variant);
  });

  it('isEnvDependent is true for exactly five variants and unregistered laneOf and consoleArgv throw', (t) => {
    const FACTS = createFacts(t);
    const laneOf = need(lanes, 'laneOf');
    const consoleArgv = need(lanes, 'consoleArgv');
    const error = { name: 'Error', message: /no-such-variant/ };
    assert.throws(() => laneOf('no-such-variant'), error);
    assert.throws(() => consoleArgv('no-such-variant', FACTS), error);
    const isEnvDependent = need(lanes, 'isEnvDependent');
    for (const variant of Object.keys(SEVERITIES)) {
      assert.equal(isEnvDependent(variant), ENV_DEPENDENT.includes(variant), variant);
    }
  });

  it('isRejudged is true only for worktrees-dir, footprint-global, commit-guard and hook-checks', () => {
    const isRejudged = need(lanes, 'isRejudged');
    const variantLanes = need(lanes, 'VARIANT_LANES');
    const rejudged = ['worktrees-dir', 'footprint-global', 'commit-guard', 'hook-checks'];
    for (const variant of Object.keys(variantLanes)) {
      assert.equal(isRejudged(variant), rejudged.includes(variant), variant);
    }
  });
});

describe('spec:init-project/S2 the project list takes precedence over the home protected class', () => {
  it('each project-list path, including nested agents, hooks, skills, and the git hook, is protected', () => {
    const paths = [
      '.claude/settings.json', '.claude/settings.local.json', '.mcp.json', '.git/config', '.claude/agents',
      '.claude/agents/executor.md', '.claude/hooks/agent-workflow-gates.mjs', '.claude/hooks/stage-write-guard.mjs', '.claude/skills/x/SKILL.md',
    ].map((path) => join(PROJECT, path));
    const isProtectedPath = need(lanes, 'isProtectedPath');
    for (const path of [...paths, join(HOOKS, 'pre-commit')]) {
      assert.equal(isProtectedPath(path, PROTECTION), true, path);
    }
  });

  it('every other project path is unprotected although the project sits under the home', () => {
    const paths = ['docs/ai/acks.json', 'docs/ai/autonomy.json', 'src/a.mjs', '.claude/commands/x.md'];
    const isProtectedPath = need(lanes, 'isProtectedPath');
    for (const path of paths) {
      assert.equal(isProtectedPath(join(PROJECT, path), PROTECTION), false, path);
    }
  });

  it('home paths outside the project are protected and paths outside both are not', () => {
    const homePaths = ['/home/u/.claude/settings.json', '/home/u/.bashrc', '/home/u/other/x'];
    const outsidePaths = ['/etc/hosts', '/tmp/x'];
    const isProtectedPath = need(lanes, 'isProtectedPath');
    for (const path of homePaths) {
      assert.equal(isProtectedPath(path, PROTECTION), true, path);
    }
    for (const path of outsidePaths) {
      assert.equal(isProtectedPath(path, PROTECTION), false, path);
    }
  });

  it('core.hooksPath inside the work tree is protected and a hooksDir outside the project is refused', () => {
    const inside = { ...PROTECTION, hooksDir: join(PROJECT, '.githooks') };
    const outside = { ...PROTECTION, hooksDir: '/home/u/shared-hooks' };
    const isProtectedPath = need(lanes, 'isProtectedPath');
    assert.equal(isProtectedPath(join(PROJECT, '.githooks', 'pre-commit'), inside), true);
    assert.throws(() => isProtectedPath(join(outside.hooksDir, 'pre-commit'), outside), {
      name: 'Error', message: /hooksDir outside the project/,
    });
  });
});

describe('spec:init-project/S3 each form uses unquoted injected tool paths and declares its writes without package paths', () => {
  it('every form (a) preview and apply matches the table and jev-connect has only an apply with the unquoted tool path', (t) => {
    const FACTS = createFacts(t);
    const expected = expectedArgv(FACTS);
    const consoleArgv = need(lanes, 'consoleArgv');
    for (const variant of FORM_A) {
      assert.deepEqual(consoleArgv(variant, FACTS), expected[variant], variant);
    }
    assert.deepEqual(consoleArgv('jev-connect', FACTS), {
      preview: null, apply: ['node', join(TOOLS, 'jev-connect.mjs')],
    });
  });

  it('the jev-skill claude dir follows an absolute injected environment value and falls back for a relative one', (t) => {
    const FACTS = createFacts(t);
    const absolute = { ...FACTS, env: { CLAUDE_CONFIG_DIR: '/cc' } };
    const relative = { ...FACTS, env: { CLAUDE_CONFIG_DIR: 'relative' } };
    const expectedAbsolute = expectedArgv(FACTS, '/cc');
    const expectedRelative = expectedArgv(FACTS);
    const consoleArgv = need(lanes, 'consoleArgv');
    for (const variant of ['jev-skill', 'jev-skill.not-current']) {
      assert.deepEqual(consoleArgv(variant, absolute), expectedAbsolute[variant], variant);
      assert.deepEqual(consoleArgv(variant, relative), expectedRelative[variant], variant);
    }
  });

  it('injecting win32 changes no argv for any preview-and-apply or apply-only key', (t) => {
    const FACTS = createFacts(t);
    const windows = { ...FACTS, platform: 'win32' };
    const consoleArgv = need(lanes, 'consoleArgv');
    for (const variant of [...FORM_A, ...FORM_B]) {
      assert.deepEqual(consoleArgv(variant, windows), consoleArgv(variant, FACTS), variant);
    }
  });

  it('argv forms partition the writer variants and no argv or slot line carries the npx package root on win32', (t) => {
    const FACTS = { ...createFacts(t), platform: 'win32' };
    const keys = Object.keys(SEVERITIES);
    const consoleArgv = need(lanes, 'consoleArgv');
    const answers = keys.map((variant) => ({ variant, argv: consoleArgv(variant, FACTS) }));
    const formA = answers.filter(({ argv }) => argv !== null && argv.preview !== null && Array.isArray(argv.apply));
    const formB = answers.filter(({ argv }) => argv !== null && argv.preview === null && Array.isArray(argv.apply));
    const formC = answers.filter(({ variant, argv }) => WITH_FORMS.includes(variant) && argv === null);
    const groups = [formA, formB, formC].map((group) => group.map(({ variant }) => variant).sort());
    assert.deepEqual(groups, [[...FORM_A].sort(), [...FORM_B].sort(), [...FORM_C].sort()]);
    for (const [index, group] of groups.entries()) {
      for (const other of groups.slice(index + 1)) {
        assert.deepEqual(group.filter((v) => other.includes(v)), []);
      }
    }
    for (const { variant, argv } of answers.filter(({ variant }) => !WITH_FORMS.includes(variant))) {
      assert.equal(argv, null, variant);
    }
    for (const variant of keys) {
      const argv = consoleArgv(variant, FACTS);
      for (const element of [...(argv?.preview ?? []), ...(argv?.apply ?? [])]) {
        assert.equal(element.includes(PACKAGE_ROOT), false, `${variant}: ${element}`);
        assert.ok(!['--executor', '--reseed'].includes(element), `${variant}: ${element}`);
      }
    }
    const applySlot = need(lanes, 'applySlot');
    for (const variant of keys) {
      const slot = applySlot(variant, FACTS);
      for (const line of [slot?.check, slot?.apply].filter((line) => line != null)) {
        assert.equal(line.includes(PACKAGE_ROOT), false, variant);
      }
    }
  });

  it('writesOf matches every form (a) target, is null for form (c) and chat, and selects startup files in an empty temp home', async (t) => {
    const FACTS = createFacts(t);
    const settings = [join(ROOT, '.claude', 'settings.json')];
    const hook = [join(ROOT, '.claude', 'hooks', 'agent-workflow-gates.mjs'), ...settings];
    const mcp = [join(ROOT, '.mcp.json'), ...settings];
    const agents = [join(ROOT, '.claude', 'agents')];
    const skills = skillTargets({ home: FACTS.home, claudeDir: join(FACTS.home, '.claude') }).map(({ path }) => path);
    const expected = {
      'velocity-core': settings,
      'kit-tools-tier': settings,
      'bridge-tier': settings,
      'autonomy-render': settings,
      'gate-hook': hook,
      'gate-hook.not-current': [hook[0]],
      'state-block': [join(ROOT, '.claude', 'hooks', 'state-block-guard.mjs'), ...settings],
      'state-block.not-current': [join(ROOT, '.claude', 'hooks', 'state-block-guard.mjs')],
      'stage-guard': [join(ROOT, '.claude', 'hooks', 'stage-write-guard.mjs'), ...settings],
      'stage-guard.not-current': [join(ROOT, '.claude', 'hooks', 'stage-write-guard.mjs')],
      'commit-guard': [join(ROOT, '.git', 'hooks', 'pre-commit'), KIT_INSTALLER],
      'hook-checks': [join(ROOT, '.git', 'hooks', 'pre-commit'), KIT_INSTALLER],
      'mcp-channel': mcp,
      'mcp-channel.differing': mcp,
      agents,
      'executor-vehicle': agents,
      'sandbox-provision.installable': [],
      'jev-skill': skills,
      'jev-skill.not-current': skills,
      'worktrees-dir': [join(ROOT, '.claude', 'settings.local.json')],
      attribution: settings,
      'footprint-global': [],
      'agents.not-current': agents,
      'core-seeds': [...settings, hook[0]],
      'agent-model': [join(ROOT, '.claude', 'hooks', 'agent-model-report.mjs'), ...settings],
      'agent-model.not-current': [join(ROOT, '.claude', 'hooks', 'agent-model-report.mjs')],
      'memory-note': [join(ROOT, '.claude', 'hooks', 'memory-note-check.mjs'), ...settings],
      'memory-note.not-current': [join(ROOT, '.claude', 'hooks', 'memory-note-check.mjs')],
    };
    const nullVariants = [...new Set([...FORM_C, ...Object.keys(SEVERITIES).filter((v) => !WITH_FORMS.includes(v))])];
    const writesOf = need(lanes, 'writesOf');
    for (const variant of FORM_A.filter((v) => v !== 'enforcement')) {
      assert.deepEqual(writesOf(variant, FACTS), expected[variant], variant);
    }
    assert.deepEqual(writesOf('enforcement', FACTS), [...await getScriptPaths(), join(ROOT, '.git', 'hooks', 'pre-commit')], 'enforcement');
    for (const variant of nullVariants) {
      assert.equal(writesOf(variant, FACTS), null, variant);
    }
    assert.deepEqual(writesOf('jev-connect', { ...FACTS, env: { SHELL: '/bin/zsh' } }), [join(FACTS.home, '.zshrc')]);
    assert.deepEqual(writesOf('jev-connect', { ...FACTS, env: { SHELL: '/bin/bash' } }), [
      join(FACTS.home, '.bashrc'), join(FACTS.home, '.bash_profile'),
    ]);
    assert.deepEqual(writesOf('jev-connect', { ...FACTS, platform: 'win32', env: { SHELL: '/bin/bash' } }), []);
  });

  it('enforcement, commit-guard and hook-checks name pre-commit in a hooksDir inside or outside the project without a throw', async (t) => {
    const FACTS = createFacts(t);
    const writesOf = need(lanes, 'writesOf');
    const hooksDirs = [join(ROOT, '.githooks'), '/elsewhere/hooks'];
    for (const hooksDir of hooksDirs) {
      for (const variant of ['commit-guard', 'hook-checks']) assert.deepEqual(writesOf(variant, { ...FACTS, hooksDir }), [join(hooksDir, 'pre-commit'), KIT_INSTALLER], variant);
    }
    const scripts = await getScriptPaths();
    for (const hooksDir of hooksDirs) assert.deepEqual(writesOf('enforcement', { ...FACTS, hooksDir }), [...scripts, join(hooksDir, 'pre-commit')]);
  });
});

const expectedCheck = (variant, facts) => {
  const args = [join(facts.toolsDir, 'apply-danger-check.mjs'), '--variant', variant, '--cwd', facts.root];
  if (['jev-skill', 'jev-skill.not-current'].includes(variant)) {
    args.push('--claude-dir', claudeDirOf(facts.env, facts.home, facts.platform).dir);
  }
  return `node ${args.map(quoteArg).join(' ')}`;
};
const assertSlotLines = (slot, variant) => {
  for (const line of [slot.check, slot.apply].filter((line) => line !== null)) {
    for (const forbidden of ['applies at your next npx', 'restart the agent from that console', 'HAND-APPLY', PACKAGE_ROOT]) {
      assert.equal(line.includes(forbidden), false, `${variant}: ${forbidden}`);
    }
  }
};

describe('spec:init-project/S20 apply slots use the danger check or the user step by proof', () => {
  it('every harness and kit slot quotes the check and appends the literal digest suffix, including both Jev claude dirs on win32', (t) => {
    const base = createFacts(t);
    const fixtures = [
      { ...base, platform: 'win32' },
      { ...base, platform: 'win32', env: { CLAUDE_CONFIG_DIR: "/cc o'brien" } },
      { ...base, platform: 'win32', env: { CLAUDE_CONFIG_DIR: 'relative' } },
    ];
    const applySlot = need(lanes, 'applySlot');
    assert.deepEqual(KIT.map((variant) => need(lanes, 'VARIANT_LANES')[variant]), ['kit', 'kit', 'kit', 'kit', 'kit', 'kit', 'kit']);
    for (const facts of fixtures) {
      for (const variant of [...HARNESS, ...KIT]) {
        const check = expectedCheck(variant, facts);
        const slot = applySlot(variant, facts);
        assert.deepEqual(slot, { check, apply: `${check} --apply --expect <digest>` }, variant);
        assertSlotLines(slot, variant);
      }
    }
  });

  it('jev-connect, family-freshness and the installable doctor return user steps ending on their command on win32', (t) => {
    const facts = { ...createFacts(t), platform: 'win32' };
    const expected = {
      'jev-connect': 'your own step — it asks for the key in your terminal and the key never goes into the chat — run in a terminal of your own: '
        + `node ${quoteArg(join(facts.toolsDir, 'jev-connect.mjs'))}`,
      'family-freshness': 'your own step — run in a terminal of your own: npx @sabaiway/agent-workflow-kit@latest init',
      'sandbox-provision.installable': 'your own step (a sudo install; the doctor prints the --apply line to run next) — run in a terminal of your own: '
        + `cd ${quoteArg(facts.root)} && node ${quoteArg(join(facts.toolsDir, 'autonomy-doctor.mjs'))}`,
      'sandbox-provision': "your own step — the doctor has no install it can run for you here (the reason is this item's text) — run in a terminal of your own: "
        + `cd ${quoteArg(facts.root)} && node ${quoteArg(join(facts.toolsDir, 'autonomy-doctor.mjs'))}`,
      'worktrees-dir.home': WORKTREES_HOME_STEP,
    };
    const applySlot = need(lanes, 'applySlot');
    for (const [variant, apply] of Object.entries(expected)) {
      const slot = applySlot(variant, facts);
      assert.deepEqual(slot, { check: null, apply }, variant);
      assertSlotLines(slot, variant);
    }
  });

  it('every chat variant returns no slot on win32', (t) => {
    const facts = { ...createFacts(t), platform: 'win32' };
    const chat = Object.keys(SEVERITIES).filter((variant) => ![...HARNESS, ...KIT, ...USER].includes(variant));
    const applySlot = need(lanes, 'applySlot');
    for (const variant of chat) {
      assert.equal(applySlot(variant, facts), null, variant);
    }
  });
});

describe('spec:init-project/S38 — worktrees-dir is a harness variant and worktrees-dir.home a user one', () => {
  it('the worktrees variants have their lanes among exactly twenty-one harness severity keys', () => {
    const variantLanes = need(lanes, 'VARIANT_LANES');
    const keys = Object.keys(SEVERITIES);
    assert.equal(variantLanes['worktrees-dir'], 'harness');
    assert.equal(variantLanes['worktrees-dir.home'], 'user');
    assert.equal(keys.filter((variant) => variantLanes[variant] === 'harness').length, 21);
  });

  it('worktrees-dir uses the local settings form and quoted danger-check slot on win32 without changing the five env-dependent variants', (t) => {
    const facts = { ...createFacts(t), platform: 'win32' };
    const consoleArgv = need(lanes, 'consoleArgv');
    const writesOf = need(lanes, 'writesOf');
    const isEnvDependent = need(lanes, 'isEnvDependent');
    const applySlot = need(lanes, 'applySlot');
    assert.deepEqual(consoleArgv('worktrees-dir', facts), {
      preview: ['node', join(TOOLS, 'velocity-profile.mjs'), '--worktrees', '--cwd', ROOT],
      apply: ['node', join(TOOLS, 'velocity-profile.mjs'), '--apply', '--worktrees', '--cwd', ROOT],
    });
    assert.deepEqual(writesOf('worktrees-dir', facts), [join(ROOT, '.claude', 'settings.local.json')]);
    assert.equal(isEnvDependent('worktrees-dir'), false);
    assert.deepEqual(Object.keys(SEVERITIES).filter((variant) => isEnvDependent(variant)).sort(), [...ENV_DEPENDENT].sort());
    const check = ['node', join(TOOLS, 'apply-danger-check.mjs'), '--variant', 'worktrees-dir', '--cwd', ROOT].map(quoteArg).join(' ');
    const slot = applySlot('worktrees-dir', facts);
    assert.deepEqual(slot, { check, apply: `${check} --apply --expect <digest>` });
    assertSlotLines(slot, 'worktrees-dir');
  });

  it('worktrees-dir.home has no argv or writes and gives the parentDir user step without a command or paths', (t) => {
    const facts = { ...createFacts(t), platform: 'win32' };
    const consoleArgv = need(lanes, 'consoleArgv');
    const writesOf = need(lanes, 'writesOf');
    const isEnvDependent = need(lanes, 'isEnvDependent');
    const applySlot = need(lanes, 'applySlot');
    assert.equal(consoleArgv('worktrees-dir.home', facts), null);
    assert.equal(writesOf('worktrees-dir.home', facts), null);
    assert.equal(isEnvDependent('worktrees-dir.home'), false);
    const slot = applySlot('worktrees-dir.home', facts);
    assert.deepEqual(slot, { check: null, apply: WORKTREES_HOME_STEP });
    for (const forbidden of ['node', TOOLS, ROOT]) {
      assert.equal(slot.apply.includes(forbidden), false, forbidden);
    }
    assertSlotLines(slot, 'worktrees-dir.home');
  });

  it('preserves the absence of a worktrees.mjs import in the write-lanes source', async () => {
    const { readFileSync } = await import('node:fs');
    const source = readFileSync(new URL('./write-lanes.mjs', import.meta.url), 'utf8');
    assert.equal(source.includes('./worktrees.mjs'), false);
  });
});

describe('spec:init-project/S53 the four user variants of revision 11 by proof', () => {
  const variants = ['gates-inert.unfillable', 'gates-inert.producer-unrecognized', 'source-size.id-squatter', 'review-recipe'];

  it('the four variants are user among eleven user, twenty-one harness, seven kit and twenty-one chat keys, with no HAND-APPLY in any slot', (t) => {
    const facts = createFacts(t);
    const variantLanes = need(lanes, 'VARIANT_LANES');
    const applySlot = need(lanes, 'applySlot');
    const keys = Object.keys(SEVERITIES);
    for (const variant of variants) {
      assert.equal(variantLanes[variant], 'user', variant);
    }
    const count = (lane) => keys.filter((variant) => variantLanes[variant] === lane).length;
    assert.deepEqual(['user', 'harness', 'kit', 'chat'].map(count), [11, 21, 7, 21]);
    assert.equal(keys.length, 60);
    for (const variant of keys) {
      const slot = applySlot(variant, facts);
      for (const line of [slot?.check, slot?.apply].filter((line) => line != null)) {
        assert.equal(line.includes('HAND-APPLY'), false, variant);
      }
    }
  });

  it('the four variants have no argv, writes, environment dependence or rejudgment and return their exact user steps', (t) => {
    const facts = createFacts(t);
    const consoleArgv = need(lanes, 'consoleArgv');
    const writesOf = need(lanes, 'writesOf');
    const isEnvDependent = need(lanes, 'isEnvDependent');
    const isRejudged = need(lanes, 'isRejudged');
    const applySlot = need(lanes, 'applySlot');
    const expected = {
      'gates-inert.unfillable': 'your own step — in docs/ai/gates.json declare or move a suite gate carrying the coverage reporters before the coverage checker (references/modes/gates.md names the exact form), or drop that checker, then run /agent-workflow-kit recommendations',
      'gates-inert.producer-unrecognized': 'your own step — in docs/ai/gates.json mark the gate that writes the lcov with "lcovProducer": true (references/modes/gates.md names the key), or drop the coverage checker, then run /agent-workflow-kit recommendations',
      'source-size.id-squatter': `your own step — in docs/ai/gates.json rename the "source-size" gate to an id of its own, or repoint its cmd at node "${join(TOOLS, 'source-size-check.mjs')}" --check, then run /agent-workflow-kit recommendations`,
      'review-recipe': 'your own step — set up the backend the recipe names with /agent-workflow-kit setup (it places the bridge skill and links its wrappers, and names the CLI install and sign-in that stay yours; /agent-workflow-kit backends shows what is missing), or re-pick the recipe with /agent-workflow-kit set-recipe, then run /agent-workflow-kit recommendations',
    };
    for (const variant of variants) {
      assert.equal(consoleArgv(variant, facts), null, variant);
      assert.equal(writesOf(variant, facts), null, variant);
      assert.equal(isEnvDependent(variant), false, variant);
      assert.equal(isRejudged(variant), false, variant);
      const slot = applySlot(variant, facts);
      assert.deepEqual(slot, { check: null, apply: expected[variant] }, variant);
      if (variant === 'review-recipe') {
        for (const mode of ['setup', 'backends', 'set-recipe']) {
          assert.equal(slot.apply.includes(`/agent-workflow-kit ${mode}`), true, mode);
        }
      } else {
        assert.equal(slot.apply.startsWith('your own step — in docs/ai/gates.json '), true, variant);
        assert.equal(slot.apply.endsWith(', then run /agent-workflow-kit recommendations'), true, variant);
      }
      assertSlotLines(slot, variant);
    }
  });

  it('the write-lanes source imports the shared double-quote and line safety predicates', async () => {
    const { readFileSync } = await import('node:fs');
    const source = readFileSync(new URL('./write-lanes.mjs', import.meta.url), 'utf8');
    const lines = source.split('\n');
    for (const line of [
      "import { dqUnsafePath } from './checker-claim.mjs';",
      "import { isLineUnsafe } from './source-size-refusal.mjs';",
    ]) {
      assert.equal(lines.includes(line), true, line);
    }
  });

  it('the squatter repoint cmd through a tools symlink with a space and an apostrophe classifies canonical', (t) => {
    const base = mkdtempSync(join(tmpdir(), 'write-lanes-symlink-'));
    t.after(() => rmSync(base, { recursive: true, force: true }));
    const link = join(base, "o'brien kit tools");
    symlinkSync(join(PACKAGE_ROOT, 'tools'), link, 'dir');
    const facts = { ...createFacts(t), toolsDir: link };
    const applySlot = need(lanes, 'applySlot');
    const slot = applySlot('source-size.id-squatter', facts);
    assert.ok(slot, 'source-size.id-squatter must return a user slot');
    const expectedCmd = `node "${join(link, 'source-size-check.mjs')}" --check`;
    assert.equal(slot.apply.includes(` repoint its cmd at ${expectedCmd},`), true);
    const cmd = slot.apply.match(/repoint its cmd at (node "[^"]+" --check)/)?.[1];
    assert.equal(cmd, expectedCmd);
    assert.equal(classifySourceSizeGate(cmd, ROOT), 'canonical');
  });

  it('tools paths holding a dollar or U+2028 return only the exact squatter rename step without a cmd', (t) => {
    const facts = createFacts(t);
    const applySlot = need(lanes, 'applySlot');
    const apply = 'your own step — in docs/ai/gates.json rename the "source-size" gate to an id of its own, then run /agent-workflow-kit recommendations';
    const toolsDirs = [join(facts.home, 'kit$tools'), join(facts.home, `kit${String.fromCharCode(0x2028)}tools`)];
    for (const toolsDir of toolsDirs) {
      const slot = applySlot('source-size.id-squatter', { ...facts, toolsDir });
      assert.deepEqual(slot, { check: null, apply }, toolsDir);
      assert.equal(slot.apply.includes('node'), false, toolsDir);
      assert.equal(slot.apply.includes('--check'), false, toolsDir);
    }
  });
});

describe('spec:advisor-waits/S9 the variant gates-inert.undeclared-check in the registries', () => {
  const variant = 'gates-inert.undeclared-check';

  it('is an attention item of the user lane with the no-verification text, never an offer the agent applies or a text of its own', () => {
    assert.deepEqual([SEVERITIES[variant], lanes.VARIANT_LANES[variant], WHATS[variant]], [
      'attention', 'user', "all {n} declared gate(s) are the kit's own checkers — the matrix runs no project-verification command",
    ]);
  });

  it('has no check, argv or writes and hands over its whole step, never a gates-init command', (t) => {
    const facts = createFacts(t);
    const apply = "your own step — in docs/ai/gates.json declare the project's own test, lint or build command under an id no gate has (references/modes/gates.md names the form), then run /agent-workflow-kit recommendations";
    assert.deepEqual([lanes.applySlot(variant, facts), lanes.consoleArgv(variant, facts), lanes.writesOf(variant, facts)], [{ check: null, apply }, null, null]);
  });
});

describe('spec:init-project/S62 hook-checks in the lanes by proof', () => {
  it('uses the harness hook-checks form and quoted slot on linux and win32, with no environment dependence and rejudgment for both guard variants', (t) => {
    const git = ['node', join(TOOLS, 'git-hooks.mjs')];
    const check = `node ${[join(TOOLS, 'apply-danger-check.mjs'), '--variant', 'hook-checks', '--cwd', ROOT].map(quoteArg).join(' ')}`;
    assert.deepEqual([lanes.VARIANT_LANES['hook-checks'], lanes.isEnvDependent('hook-checks')], ['harness', false]);
    for (const facts of ['linux', 'win32'].map((platform) => ({ ...createFacts(t), platform }))) {
      assert.deepEqual(lanes.consoleArgv('hook-checks', facts), { preview: [...git, '--hook-checks', '--cwd', ROOT], apply: [...git, '--apply', '--hook-checks', '--cwd', ROOT] });
      assert.deepEqual(lanes.applySlot('hook-checks', facts), { check, apply: `${check} --apply --expect <digest>` }, facts.platform);
    }
    assert.deepEqual([lanes.isRejudged('commit-guard'), lanes.isRejudged('hook-checks')], [true, true]);
  });
  it('writesOf names exactly the pre-commit of a hooksDir inside or outside the project and the deployed installer', (t) => {
    for (const hooksDir of [join(ROOT, '.githooks'), '/elsewhere/hooks']) assert.deepEqual(lanes.writesOf('hook-checks', { ...createFacts(t), hooksDir }), [join(hooksDir, 'pre-commit'), KIT_INSTALLER]);
  });
});
