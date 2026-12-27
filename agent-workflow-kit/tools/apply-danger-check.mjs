#!/usr/bin/env node
import { existsSync, lstatSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  APPLY_ASK_RULE, CLAUDE_DIR, RENDER_OWNED_REDLINE_RULES,
  SAFE_DEFAULT_MODES, SETTINGS_FILE, SETTINGS_LOCAL_FILE, UNIVERSAL_READONLY_ALLOWLIST,
  deriveKitToolsAllowlist, detectAtRoot, mergeAutonomySettings,
  readSettingsFile, selectCoreSeedEntries, writeAutonomyProfile, writeVelocityProfile,
} from './velocity-profile.mjs';
import { KIT_GROUNDING_TOOL, bundledSandboxRecipe, usedBridges } from './bridge-sandbox-recipe.mjs';
import { homeRelative, mergeAllowWrite, stateDirsOf } from './bridge-state-dirs.mjs';
import { nearestExistingDir, worktreesGrantDir, worktreesGrantHoldsHome } from './worktrees.mjs';
import { loadConfig } from './orchestration-config.mjs';
import { HOOK_FILE_REL, HOOKS_DIR, PRE_TOOL_USE_EVENT, TARGET_CURRENT, buildHookSettingsEntry, describeCoreSeedRecovery, fsDeps, isHookWired, mergeHookEntry, planTarget, readBundledHook, readHookWiring, writeGateHook } from './gate-hook.mjs';
import { planCoreSeeds } from './core-seeds/index.mjs';
import { STATE_BLOCK_HOOK_FILE_REL, buildStopHookEntry, isStopHookWired, mergeStopEntry, writeStateBlockHook } from './state-block-hook.mjs';
import { buildStageGuardEntry, isStageGuardWired, writeStageGuard } from './stage-write-guard/index.mjs';
import { buildAgentModelEntry, isAgentModelWired, writeAgentModelReport } from './agent-model-report/index.mjs';
import { buildMemoryNoteEntry, isMemoryNoteWired, writeMemoryNoteCheck } from './memory-note-check/index.mjs';
import { POST_TOOL_USE_EVENT, mergeHookEntryInto } from './hook-writer/index.mjs';
import { AGENT_MODEL_HOOK, MEMORY_NOTE_HOOK, STAGE_GUARD_HOOK } from '../references/scripts/shared/index.mjs';
import { writeMcp } from './mcp.mjs';
import { ENABLED_KEY, MCP_JSON_REL, SERVERS_KEY, SERVER_NAME, allowRulesFor, buildServerEntry } from './mcp-registration.mjs';
import { AGENTS_DIR, agentsAccepted, kitAgentNames, writeCheapAgents } from './cheap-agents.mjs';
import { planFor } from './jev-skill.mjs';
import { SKILL_FILES, claudeDirOf, skillAccepted, skillState, skillTargets } from './jev-facts.mjs';
import { findOnPath } from './detect-backends.mjs';
import { consoleArgv } from './write-lanes.mjs';
import { readDeployedScripts, INSTALLER_REL, formatPlan, planGitHooks } from './git-hooks.mjs';
import { ATTRIBUTION_HIDDEN, ATTRIBUTION_KEY, writeAttribution } from './attribution.mjs';
import { globalRemovalOf, planGlobalRemoval } from './hide-footprint.mjs';
import { isDirectRun } from './direct-run.mjs';
import { dirCovers as covers } from './declared-paths.mjs';

const TOOLS = dirname(fileURLToPath(import.meta.url));
const SKILL_KIT = 'jev-skill.not-current';
const SKILL_VARIANTS = ['jev-skill', SKILL_KIT];
const VELOCITY_VARIANTS = ['velocity-core', 'kit-tools-tier', 'bridge-tier'];
const CORE_SEEDS = 'core-seeds';
const ALLOW_KEY = 'permissions.allow';
const PERMISSIONS_KEY = 'permissions';
const REMOVED = 'removed';
const [GATE_KIT, STOP, STOP_KIT] = ['gate-hook.not-current', 'state-block', 'state-block.not-current'];
const offeredHooks = Object.freeze([
  Object.freeze({
    offer: 'stage-guard',
    kitItem: 'stage-guard.not-current',
    event: PRE_TOOL_USE_EVENT,
    hookFile: STAGE_GUARD_HOOK,
    buildEntry: buildStageGuardEntry,
    isWired: isStageGuardWired,
    writerSeam: 'writeStageGuard',
    writeHook: writeStageGuard,
  }),
  Object.freeze({
    offer: 'agent-model',
    kitItem: 'agent-model.not-current',
    event: POST_TOOL_USE_EVENT,
    hookFile: AGENT_MODEL_HOOK,
    buildEntry: buildAgentModelEntry,
    isWired: isAgentModelWired,
    writerSeam: 'writeAgentModelReport',
    writeHook: writeAgentModelReport,
  }),
  Object.freeze({
    offer: 'memory-note',
    kitItem: 'memory-note.not-current',
    event: PRE_TOOL_USE_EVENT,
    hookFile: MEMORY_NOTE_HOOK,
    buildEntry: buildMemoryNoteEntry,
    isWired: isMemoryNoteWired,
    writerSeam: 'writeMemoryNoteCheck',
    writeHook: writeMemoryNoteCheck,
  }),
]);
const findOfferedHook = (variant) => offeredHooks.find(({ offer, kitItem }) => variant === offer || variant === kitItem);
const HOOK_VARIANTS = ['gate-hook', GATE_KIT];
const STOP_VARIANTS = [STOP, STOP_KIT];
const kitHookVariants = Object.freeze([GATE_KIT, STOP_KIT, ...offeredHooks.map(({ kitItem }) => kitItem)]);
const wiringPredicates = Object.freeze({
  [GATE_KIT]: isHookWired,
  [STOP_KIT]: isStopHookWired,
  ...Object.fromEntries(offeredHooks.map(({ kitItem, isWired }) => [kitItem, isWired])),
});
const MCP_VARIANTS = ['mcp-channel', 'mcp-channel.differing'];
const AGENTS_KIT = 'agents.not-current';
const AGENT_VARIANTS = ['agents', 'executor-vehicle', AGENTS_KIT];
const GIT_VARIANTS = ['enforcement', 'commit-guard', 'hook-checks'];
const WORKTREES = 'worktrees-dir';
const ATTRIBUTION = 'attribution';
const FOOTPRINT = 'footprint-global';
const variants = [...VELOCITY_VARIANTS, 'autonomy-render', ...HOOK_VARIANTS, ...STOP_VARIANTS, ...offeredHooks.flatMap(({ offer, kitItem }) => [offer, kitItem]), ...MCP_VARIANTS, ...AGENT_VARIANTS, ...SKILL_VARIANTS, ...GIT_VARIANTS, WORKTREES, ATTRIBUTION, FOOTPRINT, CORE_SEEDS];
const POST_TOOL_USE_KEY = `hooks.${POST_TOOL_USE_EVENT}`;
const HOOK_KEYS = ['hooks.PreToolUse', 'hooks.Stop', POST_TOOL_USE_KEY];
const CREDENTIALS = 'sandbox.credentials.envVars';
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const stable = (value) => object(value)
  ? `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`
  : Array.isArray(value) ? `[${value.map(stable).join(',')}]` : JSON.stringify(value);
const equal = (left, right) => stable(left) === stable(right);
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const textValue = (value) => typeof value === 'string' ? value : JSON.stringify(value);

export const CHANGE_CLASSES = Object.freeze([
  'hosts reachable', 'paths writable', 'commands outside the sandbox',
  'prompts removed', 'commands the harness runs', 'nothing widened',
]);
export const KEY_TABLE = Object.freeze({
  'sandbox.network.allowedDomains': 0,
  'sandbox.filesystem.allowWrite': 1,
  'sandbox.excludedCommands': 2,
  'permissions.allow': 3,
  'permissions.defaultMode': 3,
  'sandbox.autoAllowBashIfSandboxed': 3,
  'permissions.ask': 3,
  'permissions.deny': 3,
  'sandbox.enabled': 3,
  'hooks.PreToolUse': 4,
  'hooks.Stop': 4,
  [POST_TOOL_USE_KEY]: 4,
  [ENABLED_KEY]: 4,
  [SERVERS_KEY]: 4,
  [CREDENTIALS]: 5,
  [ATTRIBUTION_KEY]: 5,
});
const SCALARS = ['permissions.defaultMode', 'sandbox.enabled', 'sandbox.autoAllowBashIfSandboxed', ATTRIBUTION_KEY];
const valid = (key, value, element = false) => {
  if (key.startsWith(`${SERVERS_KEY}.`) || key === SERVERS_KEY) return object(value);
  if (key === ATTRIBUTION_KEY) return object(value) || typeof value === 'boolean';
  if (key === 'permissions.defaultMode') return typeof value === 'string';
  if (SCALARS.includes(key)) return typeof value === 'boolean';
  if (!element) return Array.isArray(value) && value.every((entry) => valid(key, entry, true));
  if (key === CREDENTIALS) return object(value) && typeof value.name === 'string' && typeof value.mode === 'string';
  return HOOK_KEYS.includes(key) ? object(value) : typeof value === 'string';
};
const keyOf = (key) => key.startsWith(`${SERVERS_KEY}.`) ? SERVERS_KEY : key;

export const diffFiles = (before, after) => {
  const entries = [];
  const scalar = (key, left, right) => {
    if (equal(left, right)) return;
    if (left === undefined) entries.push({ key, change: 'added', value: right });
    else if (right === undefined) entries.push({ key, change: 'removed', value: left });
    else entries.push({ key, change: 'altered', value: right, previous: left });
  };
  const walk = (left, right, key) => {
    if (equal(left, right)) return;
    const known = Object.hasOwn(KEY_TABLE, key);
    if (known && [left, right].some((value) => value !== undefined && !valid(key, value))) {
      scalar(key, left, right);
    } else if (key === SERVERS_KEY) {
      for (const name of new Set([...Object.keys(left ?? {}), ...Object.keys(right ?? {})])) {
        scalar(`${key}.${name}`, left?.[name], right?.[name]);
      }
    } else if (known && !SCALARS.includes(key)) {
      const old = left ?? [];
      const next = right ?? [];
      const unpaired = old.filter((value) => !next.some((entry) => equal(value, entry)));
      const changes = next.filter((value) => !old.some((entry) => equal(value, entry))).map((value) => {
        const at = key === CREDENTIALS ? unpaired.findIndex((entry) => entry.name === value.name) : -1;
        return at < 0 ? { key, change: 'added', value } : { key, change: 'altered', value, previous: unpaired.splice(at, 1)[0] };
      });
      for (const value of unpaired) entries.push({ key, change: 'removed', value });
      entries.push(...changes);
    } else if (!known && (key === '' || Object.keys(KEY_TABLE).some((path) => path.startsWith(`${key}.`)))
      && [left, right].every((value) => value === undefined || object(value))) {
      for (const name of new Set([...Object.keys(left ?? {}), ...Object.keys(right ?? {})])) {
        walk(left?.[name], right?.[name], key ? `${key}.${name}` : name);
      }
    } else scalar(key, left, right);
  };
  walk(before ?? {}, after ?? {}, '');
  const order = Object.keys(KEY_TABLE);
  const rank = (key) => order.includes(keyOf(key)) ? order.indexOf(keyOf(key)) : order.length;
  return entries.sort((a, b) => rank(a.key) - rank(b.key));
};

const classOf = ({ key, change, value }) => {
  const base = keyOf(key);
  if (!Object.hasOwn(KEY_TABLE, base)) return null;
  let index = KEY_TABLE[base];
  if (change === 'removed') index = ['permissions.ask', 'permissions.deny', CREDENTIALS].includes(key) ? 3 : 5;
  else if (['permissions.ask', 'permissions.deny'].includes(key)) index = 5;
  else if (key === 'permissions.defaultMode') index = value === 'acceptEdits' ? 3 : 5;
  else if (key === 'sandbox.enabled') index = value === false ? 3 : 5;
  else if (key === 'sandbox.autoAllowBashIfSandboxed') index = value === true ? 3 : 5;
  return CHANGE_CLASSES[index];
};
export const judgeChange = ({ variant, files, scope }) => {
  const entries = [];
  const refused = [];
  for (const { path, before, after } of files) {
    const refusedKey = scope.refuseFile?.({ path, before, after });
    if (refusedKey !== undefined) {
      refused.push({ path, key: refusedKey, reason: `beyond the declared scope of ${variant}` });
      continue;
    }
    for (const diff of diffFiles(before, after)) {
      const entry = { ...diff, path, class: classOf(diff) };
      entries.push(entry);
      const { key, change } = diff;
      const atKey = (data) => key.split('.').reduce((value, name) => value?.[name], data);
      const wrongType = [atKey(before), atKey(after)].some((value) => value !== undefined && !valid(key, value));
      const reason = entry.class === null ? 'unknown key' : wrongType ? 'wrong type'
        : key === CREDENTIALS && change !== 'added' ? 'credentials entry removed or altered'
          : !scope.admits(entry) ? `beyond the declared scope of ${variant}` : null;
      if (reason) refused.push({ path, key, reason });
    }
    const listKey = scope.refuseList?.({ path, before, after });
    const isNamed = refused.some((refusal) => refusal.path === path && refusal.key === listKey);
    if (listKey !== undefined && !isNamed) refused.push({ path, key: listKey, reason: `beyond the declared scope of ${variant}` });
  }
  return { entries, refused };
};
const footprintPlan = (facts, deps) => (deps.planGlobalRemoval ?? planGlobalRemoval)({ env: facts.env, home: facts.home }, facts.root, { home: facts.home });
const writerFacts = (facts, deps) => ({
  ...deps, ...facts,
  detect: deps.detect ?? facts.detect,
  findWrapper: (name) => findOnPath(name, { getenv: facts.env }).state === 'present',
  findOnPath: (name) => findOnPath(name, { getenv: facts.env }),
});
// A kit hook variant writes neither settings file, so a device there (a sandbox mask over an absent file) reads
// as absent; its acceptance is judged by the check from the two settings files with the writer's own predicate.
const SETTINGS_FILES = [SETTINGS_FILE, SETTINGS_LOCAL_FILE];
const unmaskedLstat = (facts) => (path, ...args) => {
  const stat = lstatSync(path, ...args);
  if (stat?.isCharacterDevice() && SETTINGS_FILES.some((settingsFile) => path === join(facts.root, settingsFile))) throw Object.assign(new Error(`ENOENT: ${path}`), { code: 'ENOENT' });
  return stat;
};
const isWiredInSettings = (isWired, facts) => SETTINGS_FILES.some((settingsFile) => isWired(readSettingsFile(join(facts.root, settingsFile), { lstat: unmaskedLstat(facts), cwd: facts.root }).data));
const findHookFile = (variant) => {
  if (HOOK_VARIANTS.includes(variant)) return HOOK_FILE_REL;
  if (STOP_VARIANTS.includes(variant)) return STATE_BLOCK_HOOK_FILE_REL;
  return findOfferedHook(variant)?.hookFile;
};
const skillIo = (deps) => ({ lstat: deps.lstat ?? lstatSync, readdir: deps.readdir ?? readdirSync, readFile: deps.readFile ?? readFileSync, pins: deps.pins });

const removeCoreEntries = (settings, entries) => ({ ...settings, permissions: { ...settings.permissions,
  allow: settings.permissions.allow.filter((entry) => !entries.includes(entry)) } });

const findDifferentKey = (before, after) => [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])]
  .find((key) => !equal(before?.[key], after?.[key]));

const findCoreSeedRefusal = ({ path, before, after }) => {
  if (path !== SETTINGS_FILE) return path;
  const entries = selectCoreSeedEntries(before);
  const expected = entries.length ? removeCoreEntries(before, entries) : before;
  if (equal(expected, after)) return undefined;
  if (!equal(expected?.permissions, after?.permissions)) {
    const key = findDifferentKey(expected?.permissions, after?.permissions);
    return key === undefined ? PERMISSIONS_KEY : `${PERMISSIONS_KEY}.${key}`;
  }
  return findDifferentKey(expected, after) ?? path;
};

const admitCoreHookPath = ({ path, directory }, facts) => {
  if (path !== join(facts.root, directory ? HOOKS_DIR : HOOK_FILE_REL)) return false;
  if (!readHookWiring(facts.root, {}).hookWired) return false;
  return planTarget(join(facts.root, HOOK_FILE_REL), HOOK_FILE_REL, readBundledHook(), fsDeps()).action !== TARGET_CURRENT;
};

const scopeCoreSeeds = (facts) => ({
  refuseFile: findCoreSeedRefusal,
  admitsRun: () => false,
  admits: ({ path, key, change, value }) => path === SETTINGS_FILE && key === ALLOW_KEY && change === REMOVED && UNIVERSAL_READONLY_ALLOWLIST.includes(value),
  admitsPath: (path, directory = false) => admitCoreHookPath({ path, directory }, facts),
});

// Key by key an equal second entry adds nothing, so an offered hook's list is judged whole in each file, against the check's own.
const composeHookListRefusal = ({ event, buildEntry }, { isEntryDue }) => ({ path, before, after }) => {
  const expected = isEntryDue && path === SETTINGS_FILE ? mergeHookEntryInto(before, event, buildEntry()) : before;
  return equal(expected?.hooks?.[event], after?.hooks?.[event]) ? undefined : `hooks.${event}`;
};

export const scopeOf = (variant, facts, deps = {}) => {
  if (variant === CORE_SEEDS) return scopeCoreSeeds(facts);
  const allowed = {};
  const set = (key, values) => {
    allowed[key] = (value) => values.some((entry) => equal(entry, value));
  };
  if (VELOCITY_VARIANTS.includes(variant)) {
    const allow = [];
    if (variant === 'kit-tools-tier') allow.push(...deriveKitToolsAllowlist({ projectDir: facts.root }));
    if (variant === 'bridge-tier') {
      const detect = deps.detect ?? facts.detect ?? (() => detectAtRoot(facts.root, { env: facts.env, home: facts.home }));
      const used = usedBridges(loadConfig(facts.root).config, detect());
      const recipe = bundledSandboxRecipe(used, { env: facts.env, home: facts.home, groundingAbsPath: join(facts.toolsDir, '..', KIT_GROUNDING_TOOL) });
      allow.push(...recipe.allow);
      set('sandbox.excludedCommands', recipe.excludedCommands);
      set('sandbox.network.allowedDomains', recipe.hosts);
      set('sandbox.filesystem.allowWrite', stateDirsOf(recipe.dirEntries, facts));
    }
    set('permissions.allow', allow);
    set('permissions.ask', [APPLY_ASK_RULE]);
  } else if (variant === 'autonomy-render') {
    set('permissions.defaultMode', SAFE_DEFAULT_MODES);
    set('sandbox.enabled', [true]);
    set('sandbox.autoAllowBashIfSandboxed', [true, false]);
    set('permissions.ask', RENDER_OWNED_REDLINE_RULES);
    set('permissions.deny', RENDER_OWNED_REDLINE_RULES);
    allowed[CREDENTIALS] = (value) => value.mode === 'deny';
  } else if (variant === ATTRIBUTION) set(ATTRIBUTION_KEY, [ATTRIBUTION_HIDDEN]);
  const grantDir = variant === WORKTREES ? worktreesGrantDir(facts.root, facts) : null;
  if (grantDir !== null && !worktreesGrantHoldsHome(grantDir, facts.home, facts)) {
    set('sandbox.filesystem.allowWrite', [homeRelative(grantDir, facts.home)]);
  }
  const offeredHook = findOfferedHook(variant);
  if (variant === 'gate-hook') set('hooks.PreToolUse', [buildHookSettingsEntry()]);
  else if (variant === STOP) set('hooks.Stop', [buildStopHookEntry()]);
  else if (variant === offeredHook?.offer) set(`hooks.${offeredHook.event}`, [offeredHook.buildEntry()]);
  else if (MCP_VARIANTS.includes(variant)) {
    set(`${SERVERS_KEY}.${SERVER_NAME}`, [buildServerEntry(join(facts.toolsDir, 'mcp-server.mjs'))]);
    set(ENABLED_KEY, [SERVER_NAME]);
    set('permissions.allow', allowRulesFor());
  }
  const judged = SKILL_VARIANTS.includes(variant) ? skillTargets({ home: facts.home,
    claudeDir: facts.claudeDir ?? claudeDirOf(facts.env, facts.home, facts.platform).dir }) : [];
  // The kit skill variant's scope holds only while the check's own judgement accepts the component, never read from the plan.
  const targets = variant !== SKILL_KIT || skillAccepted(judged.map((target) => ({ ...target, ...skillState(target, skillIo(deps)) }))) ? judged : [];
  const accepted = !kitHookVariants.includes(variant) || isWiredInSettings(wiringPredicates[variant], facts);
  const hookFile = accepted ? findHookFile(variant) : undefined;
  const filePaths = hookFile === undefined ? [] : [join(facts.root, hookFile)];
  const directories = !accepted || SKILL_VARIANTS.includes(variant) || variant === FOOTPRINT ? [] : [join(facts.root, CLAUDE_DIR)];
  const globalFile = variant === FOOTPRINT ? footprintPlan(facts, deps)?.source : undefined;
  if (globalFile) filePaths.push(globalFile);
  if (hookFile !== undefined) directories.push(join(facts.root, HOOKS_DIR));
  if (AGENT_VARIANTS.includes(variant)) directories.push(join(facts.root, AGENTS_DIR));
  const kitNames = variant === AGENTS_KIT ? kitAgentNames(facts.root) : [];
  if (kitNames.length && agentsAccepted(facts.root, { names: kitNames })) filePaths.push(...kitNames.map((name) => join(facts.root, AGENTS_DIR, name)));
  else if (kitNames.length) directories.splice(0);
  const existingAncestor = grantDir === null ? null : nearestExistingDir(grantDir, facts);
  for (let at = grantDir; at !== existingAncestor; at = dirname(at)) directories.push(at);
  for (const target of targets) {
    for (let at = target.root; at !== target.base && covers(target.base, at); at = dirname(at)) directories.push(at);
    filePaths.push(target.path);
  }
  if (GIT_VARIANTS.includes(variant)) {
    // Each deployed path under the kit folder, and each folder on its way below the root.
    const copies = variant === 'hook-checks' ? [] : readDeployedScripts().map(({ deployed }) => join(facts.root, deployed));
    directories.splice(0);
    for (const path of copies) {
      for (let at = dirname(path); at !== facts.root && covers(facts.root, at) && !directories.includes(at); at = dirname(at)) directories.push(at);
    }
    filePaths.push(...copies);
  }
  const rules = ['--rules-check', join(facts.toolsDir, 'project-rules', 'rules-cli.mjs')];
  const layout = ['--layout-check', join(facts.toolsDir, 'source-size-check.mjs')];
  const flagSets = variant === 'hook-checks' ? [[], rules, layout, [...rules, ...layout]]
    : variant === 'commit-guard' ? [['--commit-guard', join(facts.toolsDir, 'commit-guard.mjs')]] : [[]];
  const runs = GIT_VARIANTS.includes(variant) ? flagSets.map((flags) => ['node', INSTALLER_REL, ...flags]) : [];
  return {
    refuseList: offeredHook && composeHookListRefusal(offeredHook, {
      isEntryDue: variant === offeredHook.offer && !isWiredInSettings(offeredHook.isWired, facts),
    }),
    admitsRun: (argv) => runs.some((run) => equal(argv, run)),
    admits: ({ path, key, change, value }) => {
      const correctFile = key.startsWith(`${SERVERS_KEY}.`) ? path === MCP_JSON_REL
        : path === (variant === WORKTREES ? SETTINGS_LOCAL_FILE : SETTINGS_FILE);
      const gains = variant === 'bridge-tier' || variant === WORKTREES || HOOK_KEYS.includes(key) || key === ENABLED_KEY || key === CREDENTIALS
        || (VELOCITY_VARIANTS.includes(variant) && key === 'permissions.ask');
      return correctFile && (!gains || change === 'added') && !(key === ATTRIBUTION_KEY && change === 'removed') && Boolean(allowed[key]?.(value));
    },
    admitsPath: (path, directory = false) => directory ? directories.includes(path) : filePaths.includes(path)
      || (variant !== AGENTS_KIT && AGENT_VARIANTS.includes(variant) && covers(join(facts.root, AGENTS_DIR), path)),
  };
};

const jsonAt = (path) => existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
const regularBytes = (path) => lstatSync(path, { throwIfNoEntry: false })?.isFile() ? readFileSync(path) : undefined;
const halted = (lines) => Object.assign(new Error(lines.join('\n')), { code: 'CHECK_HALTED', lines });
const planCoreSeedChange = (facts, { deps, writerDeps }) => {
  const plan = (deps.planCoreSeeds ?? planCoreSeeds)({ root: facts.root }, writerDeps);
  if (!plan.projectEntries.length) return { files: [], writes: [] };
  if (plan.hookChange && plan.localEntries.length) throw halted([describeCoreSeedRecovery({ root: facts.root, ...plan })]);
  const before = readSettingsFile(join(facts.root, SETTINGS_FILE), { cwd: facts.root }).data;
  return {
    files: [{ path: SETTINGS_FILE, before, after: removeCoreEntries(before, plan.projectEntries) }],
    writes: plan.hookChange ? [{ path: plan.hookChange.path, bytes: plan.hookChange.content }] : [],
  };
};
const planOfferedHookChange = ({ event, hookFile, buildEntry, writerSeam, writeHook }, { root, dependencies, writerDependencies }) => {
  const plan = (dependencies[writerSeam] ?? writeHook)({ cwd: root, dryRun: true }, writerDependencies);
  const settingsBefore = plan.projectSettings.data;
  return {
    files: plan.mergePlanned ? [{ path: SETTINGS_FILE, before: settingsBefore, after: mergeHookEntryInto(settingsBefore, event, buildEntry()) }] : [],
    writes: plan.placePlanned ? [{ path: join(root, hookFile), bytes: plan.bundleContent }] : [],
  };
};
const settingsVariants = Object.freeze([
  ...VELOCITY_VARIANTS, 'autonomy-render', 'gate-hook', STOP, ...offeredHooks.map(({ offer }) => offer), WORKTREES, ATTRIBUTION, CORE_SEEDS,
]);
const listMaskablePaths = (variant) => {
  if (settingsVariants.includes(variant)) return SETTINGS_FILES;
  return MCP_VARIANTS.includes(variant) ? [MCP_JSON_REL, SETTINGS_FILE] : [];
};
const listMaskedFiles = (variant, facts) => listMaskablePaths(variant)
  .filter((path) => lstatSync(join(facts.root, path), { throwIfNoEntry: false })?.isCharacterDevice())
  .map((path) => `masked: ${path}`);
export const plannedChange = (variant, facts, deps = {}) => {
  const files = [];
  const writes = [];
  const temporaries = [];
  const created = [];
  let runs = null;
  const offeredHook = findOfferedHook(variant);
  const writerDeps = { ...writerFacts(facts, deps), ...(kitHookVariants.includes(variant) ? { lstat: unmaskedLstat(facts) } : {}) };
  const addFile = (path, before, after) => {
    files.push({ path, before: before ?? null, after });
  };
  try {
    const masks = listMaskedFiles(variant, facts);
    if (masks.length) throw halted(masks);
    if (VELOCITY_VARIANTS.includes(variant)) {
      const plan = writeVelocityProfile({ cwd: facts.root, dryRun: true,
        kitTools: variant === 'kit-tools-tier', bridgeTier: variant === 'bridge-tier' }, writerDeps);
      const before = plan.projectSettings.data ?? {};
      let after = structuredClone(before);
      after.permissions = { ...before.permissions,
        allow: [...(before.permissions?.allow ?? []), ...plan.toAdd, ...plan.tierToAdd, ...plan.bridgeToAdd] };
      if (plan.askToAdd.length) after.permissions.ask = [...(before.permissions?.ask ?? []), ...plan.askToAdd];
      if (plan.excludedToAdd.length || plan.hostsToAdd.length) {
        after.sandbox = { ...before.sandbox };
        if (plan.excludedToAdd.length) after.sandbox.excludedCommands = [...(before.sandbox?.excludedCommands ?? []), ...plan.excludedToAdd];
        if (plan.hostsToAdd.length) after.sandbox.network = { ...before.sandbox?.network,
          allowedDomains: [...(before.sandbox?.network?.allowedDomains ?? []), ...plan.hostsToAdd] };
      }
      after = mergeAllowWrite(after, plan.dirsToAdd);
      addFile(SETTINGS_FILE, plan.projectSettings.data, after);
    } else if (variant === 'autonomy-render') {
      const render = writeAutonomyProfile({ cwd: facts.root, apply: false }, writerDeps);
      const before = jsonAt(join(facts.root, SETTINGS_FILE));
      addFile(SETTINGS_FILE, before, mergeAutonomySettings(before, render));
    } else if (HOOK_VARIANTS.includes(variant)) {
      const plan = (deps.writeGateHook ?? writeGateHook)({ cwd: facts.root, dryRun: true }, writerDeps);
      if (plan.wirePlanned) addFile(SETTINGS_FILE, plan.projectSettings.data, mergeHookEntry(plan.projectSettings.data));
      if (plan.placePlanned || plan.replacePlanned) writes.push({ path: join(facts.root, HOOK_FILE_REL), bytes: plan.bundleContent });
    } else if (STOP_VARIANTS.includes(variant)) {
      const plan = (deps.writeStateBlockHook ?? writeStateBlockHook)({ cwd: facts.root, dryRun: true }, writerDeps);
      if (plan.mergePlanned) addFile(SETTINGS_FILE, plan.projectSettings.data, mergeStopEntry(plan.projectSettings.data));
      if (['create', 'replace'].includes(plan.placement)) writes.push({ path: join(facts.root, STATE_BLOCK_HOOK_FILE_REL), bytes: plan.bundleContent });
    } else if (offeredHook) {
      const hookChange = planOfferedHookChange(offeredHook, { root: facts.root, dependencies: deps, writerDependencies: writerDeps });
      files.push(...hookChange.files);
      writes.push(...hookChange.writes);
    } else if (variant === CORE_SEEDS) {
      const coreChange = planCoreSeedChange(facts, { deps, writerDeps });
      files.push(...coreChange.files);
      writes.push(...coreChange.writes);
    } else if (MCP_VARIANTS.includes(variant)) {
      const result = writeMcp({ cwd: facts.root, dryRun: true, replace: variant === 'mcp-channel.differing' }, writerDeps);
      const { plan, registration } = result;
      if (plan.writeMcpJson) addFile(MCP_JSON_REL, registration.mcpJson.data, JSON.parse(plan.mcpBody));
      if (plan.writeSettings) addFile(SETTINGS_FILE, registration.settings.data, JSON.parse(plan.settingsBody));
    } else if (AGENT_VARIANTS.includes(variant)) {
      const plan = writeCheapAgents({ cwd: facts.root, dryRun: true }, writerDeps);
      for (const item of plan.plan.filter(({ action }) => ['place', 're-derive'].includes(action))) {
        writes.push({ path: item.abs, bytes: item.content });
      }
    } else if (SKILL_VARIANTS.includes(variant)) {
      const plan = (deps.planFor ?? planFor)({ ...writerDeps, lstat: lstatSync, readdir: readdirSync, readFile: readFileSync });
      for (const target of plan.targets.filter(({ action }) => ['install', 'replace'].includes(action))) {
        const stem = basename(target.path);
        const bytes = Object.keys(SKILL_FILES).sort().map((name) => [name,
          readFileSync(join(facts.toolsDir, '..', 'references', 'vendor', stem, SKILL_FILES[name]))]);
        writes.push({ path: target.path, bytes: Buffer.concat(bytes.flatMap(([name, body]) => [Buffer.from(`${name}\0`), body])), directory: true });
        temporaries.push(`temporary: ${dirname(target.root)}/.${stem}.kit-tmp-*`);
        if (target.action === 'replace') temporaries.push(`temporary: ${dirname(target.root)}/.${stem}.kit-old-*`);
      }
    } else if (GIT_VARIANTS.includes(variant)) {
      const plan = (deps.planGitHooks ?? planGitHooks)({ root: facts.root, variant, toolsDir: facts.toolsDir });
      for (const copy of plan.copies.filter(({ action }) => action === 'created')) writes.push({ path: copy.path, bytes: copy.bytes });
      runs = { argv: plan.runs.shown, line: formatPlan(plan).at(-1) };
    } else if (variant === WORKTREES) {
      const plan = writeVelocityProfile({ cwd: facts.root, dryRun: true, worktrees: true }, writerDeps);
      const before = plan.localSettings.data ?? null;
      addFile(SETTINGS_LOCAL_FILE, before, mergeAllowWrite(before ?? {}, plan.worktreesDirToAdd));
      created.push(...plan.worktreesDirsToCreate);
    } else if (variant === ATTRIBUTION) {
      const plan = writeAttribution({ cwd: facts.root, dryRun: true }, writerDeps);
      if (plan.planned) addFile(SETTINGS_FILE, plan.before, plan.after);
    } else if (variant === FOOTPRINT) {
      const plan = footprintPlan(facts, deps);
      if (plan !== null) {
        const bytes = readFileSync(plan.source, 'latin1');
        const core = globalRemovalOf(bytes);
        const matches = plan.before === bytes && core !== null && equal(plan.removedLines, core.removedLines) && plan.after === core.after;
        writes.push({ path: plan.source, bytes: Buffer.from(plan.after, 'latin1'), replaces: Buffer.from(plan.before, 'latin1'), removes: plan.removedLines, matches });
      }
    } else throw new Error(`unsupported variant: ${variant}`);
  } catch (error) {
    throw error.code === 'CHECK_HALTED' ? error : halted([error.message]);
  }
  const directories = new Set();
  const changedFiles = variant === CORE_SEEDS ? files : files.filter(({ before, after }) => diffFiles(before, after).length);
  for (const path of [...changedFiles.map(({ path }) => join(facts.root, path)), ...writes.map(({ path }) => path)]) {
    for (let parent = dirname(path); !existsSync(parent); parent = dirname(parent)) directories.add(parent);
  }
  for (const path of created) directories.add(path);
  return { files, writes, temporaries, directories: [...directories], runs };
};

export const checkApply = (variant, facts, deps = {}) => {
  const plan = plannedChange(variant, facts, deps);
  const scope = scopeOf(variant, facts, deps);
  const { entries, refused } = judgeChange({ variant, files: plan.files, scope });
  const lines = [];
  const display = (path) => facts.root && covers(facts.root, path) ? relative(facts.root, path) : path;
  for (const file of plan.files) {
    const changes = entries.filter(({ path }) => path === file.path);
    if (!changes.length) continue;
    lines.push(`${file.path}:`);
    for (const entry of changes) {
      const old = entry.change === 'altered' ? `${textValue(entry.previous)} → ` : '';
      lines.push(`  ${entry.key}: ${entry.change} ${old}${textValue(entry.value)} — ${entry.class ?? 'unknown'}`);
    }
  }
  const pathLine = (path, directory, line) => {
    lines.push(line);
    if (!scope.admitsPath(path, directory)) refused.push({ path: display(path), key: display(path),
      reason: `beyond the declared scope of ${variant}` });
  };
  for (const write of plan.writes) {
    const old = write.replaces ?? (write.directory ? undefined : regularBytes(write.path));
    const replaces = old === undefined ? '' : ` — replaces sha256:${sha(old)}`;
    pathLine(write.path, false, `writes: ${display(write.path)} sha256:${sha(write.bytes)}${replaces}`);
    for (const line of write.removes ?? []) lines.push(`removes: ${line}`);
    if (write.matches === false) {
      refused.push({ path: display(write.path), key: display(write.path), reason: 'the plan is not the one the file\'s own bytes give' });
    }
  }
  for (const path of plan.directories) pathLine(path, true, `writes: ${display(path)}/ created`);
  lines.push(...plan.temporaries);
  if (plan.runs) {
    lines.push(plan.runs.line);
    if (!scope.admitsRun(plan.runs.argv)) refused.push({ path: 'runs:', key: plan.runs.argv.join(' '), reason: `beyond the declared scope of ${variant}` });
  }
  if (refused.length) {
    for (const entry of refused) lines.push(`refused: ${entry.path} ${entry.key} — ${entry.reason}`);
    lines.push('nothing written');
  } else lines.push(lines.length ? `scope: within the declared scope of ${variant}` : `nothing to change: ${variant} is already applied`);
  const digest = sha(lines.join('\n'));
  return { lines: [...lines, `digest: ${digest}`], digest, refused };
};

const USAGE = 'usage: apply-danger-check --variant <v> --cwd <root> [--claude-dir <abs>] [--apply --expect <digest>]';
const parse = (argv, platform) => {
  if (argv.length === 1 && ['--help', '-h'].includes(argv[0])) return { help: true };
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === '--apply') args.apply = true;
    else if (['--variant', '--cwd', '--claude-dir', '--expect'].includes(flag)) {
      const value = argv[index + 1];
      if (!value || value.startsWith('-')) throw new Error(`${flag} takes a value`);
      args[flag.slice(2)] = value;
      index += 1;
    } else throw new Error(`unknown argument: ${flag}`);
  }
  if (!variants.includes(args.variant) || !args.cwd) throw new Error('--variant and --cwd are required for a harness variant');
  if (args['claude-dir'] && (!SKILL_VARIANTS.includes(args.variant)
    || !(platform === 'win32' ? win32.isAbsolute : isAbsolute)(args['claude-dir']))) throw new Error('--claude-dir requires a skill variant and an absolute path');
  if (Boolean(args.apply) !== Boolean(args.expect) || (args.expect && !/^[0-9a-f]{64}$/.test(args.expect))) {
    throw new Error('--apply requires --expect with 64 lowercase hex characters');
  }
  args.root = resolve(args.cwd);
  if (!statSync(args.root).isDirectory()) throw new Error('--cwd must be a directory');
  return args;
};
export const main = (argv, io = {}) => {
  const resolved = { log: console.log, error: console.error, env: process.env, home: homedir(),
    platform: process.platform, toolsDir: TOOLS,
    spawn: (argv, options) => spawnSync(argv[0], argv.slice(1), options), ...io };
  let args;
  try {
    args = parse(argv, resolved.platform);
  } catch (error) {
    resolved.error(error.message);
    return 2;
  }
  if (args.help) {
    resolved.log(USAGE);
    return 0;
  }
  const facts = { toolsDir: resolved.toolsDir, root: args.root, env: resolved.env, home: resolved.home,
    platform: resolved.platform, claudeDir: args['claude-dir'] };
  let result;
  try {
    result = checkApply(args.variant, facts, { detect: resolved.detect, planGitHooks: resolved.planGitHooks, planGlobalRemoval: resolved.planGlobalRemoval, planCoreSeeds: resolved.planCoreSeeds });
  } catch (error) {
    for (const line of error.lines ?? [error.message]) resolved.log(line);
    return 3;
  }
  for (const line of result.lines) resolved.log(line);
  if (result.refused.length) return 1;
  if (!args.apply) return 0;
  if (args.expect !== result.digest) return 5;
  const spawnFacts = facts.claudeDir ? { ...facts, env: { ...facts.env, CLAUDE_CONFIG_DIR: facts.claudeDir } } : facts;
  const child = resolved.spawn(consoleArgv(args.variant, spawnFacts).apply,
    { cwd: facts.root, env: resolved.env, stdio: 'inherit' });
  if (child.status === 0) return 0;
  resolved.error(`apply exited ${child.status}`);
  return 6;
};

if (isDirectRun(import.meta.url)) process.exitCode = main(process.argv.slice(2));
