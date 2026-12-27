// hook-writer/index.mjs — docs/ai/specs/kit/hook-writer.md

import { basename, join, resolve } from 'node:path';
import {
  CLAUDE_DIR,
  EXPECTED_WORKFLOW_VERSION,
  SETTINGS_FILE,
  SETTINGS_LOCAL_FILE,
  WORKFLOW_STAMP,
  readSettingsFile,
} from '../velocity-profile.mjs';
import {
  GATE_HOOK_DIVERGED,
  HOOKS_DIR,
  TARGET_CURRENT,
  assertDirSafe,
  assertHooksShape,
  assertSafeModes,
  assertSettingsWritable,
  assertStampCurrent,
  formatJson,
  fsDeps,
  makeGateHookError,
  planTarget,
  readBundledHook,
  readStamp,
  writeHookFile,
} from '../gate-hook.mjs';
import { fileLine } from '../distribution-files/index.mjs';
import { isPlainObject } from '../flow-vocabulary.mjs';

export { runHookWriterCommand } from './command.mjs';

export const POST_TOOL_USE_EVENT = 'PostToolUse';

const BUNDLED_HOOKS_FOLDER = '../../references/hooks';
const TEXT_ENCODING = 'utf8';
const LINE_FEED = '\n';
const COMMAND_HOOK_TYPE = 'command';

const PLACEMENT_CREATE = 'create';
const PLACEMENT_KEEP = 'keep';
const PLACEMENT_REPLACE = 'replace';

const MERGE_NO_HOOKS = 'no-hooks';
const MERGE_NO_EVENT = 'no-event';
const MERGE_APPEND = 'append';

const HOOK_CURRENT = 'already current';
const WORDS_BY_PLACEMENT = Object.freeze({
  [PLACEMENT_CREATE]: Object.freeze({ planned: 'would place', applied: 'placed' }),
  [PLACEMENT_KEEP]: Object.freeze({ planned: HOOK_CURRENT, applied: HOOK_CURRENT }),
});
const MERGE_PLANNED = 'would add';
const MERGE_APPLIED = 'added';
const HEADER_DRY_RUN = 'DRY RUN (no changes; re-run with --apply)';
const HEADER_APPLY = 'APPLY';
const FILE_STATE_HOOK = 'hook';
const FILE_WRITTEN = 'written';
const STAMP_ABSENT = 'none';

const findMergeCase = (settings, event) => {
  if (!isPlainObject(settings) || settings.hooks === undefined) return MERGE_NO_HOOKS;
  return settings.hooks[event] === undefined ? MERGE_NO_EVENT : MERGE_APPEND;
};

export const mergeHookEntryInto = (settings, event, entry) => {
  const settingsBefore = isPlainObject(settings) ? settings : {};
  const hooksBefore = isPlainObject(settingsBefore.hooks) ? settingsBefore.hooks : {};
  const entriesBefore = Array.isArray(hooksBefore[event]) ? hooksBefore[event] : [];
  return { ...settingsBefore, hooks: { ...hooksBefore, [event]: [...entriesBefore, entry] } };
};

// One look decides: planTarget reads the text of a file that stands there and of nothing else, so a file whose text it
// never read is a create, whose exclusive write refuses one that appears later.
const choosePlacement = ({ hookPath, hook, bundleContent, filesystem }) => {
  const standingTexts = [];
  const readStanding = (path, encoding) => {
    const text = filesystem.readFile(path, encoding);
    standingTexts.push(text);
    return text;
  };
  const target = planTarget(hookPath, hook.hookFile, bundleContent, { ...filesystem, readFile: readStanding });
  if (target.action === TARGET_CURRENT) return PLACEMENT_KEEP;
  return standingTexts.length > 0 ? PLACEMENT_REPLACE : PLACEMENT_CREATE;
};

const planHookWrites = ({ hook, projectRoot, dependencies }) => {
  const filesystem = fsDeps(dependencies);
  const settingsPath = join(projectRoot, SETTINGS_FILE);
  const readerSeams = { ...dependencies, cwd: projectRoot };
  const bundleContent = readBundledHook({ ...dependencies, bundlePath: dependencies.bundlePath ?? hook.bundlePath });
  const stamp = readStamp(join(projectRoot, WORKFLOW_STAMP), filesystem);
  assertDirSafe(join(projectRoot, CLAUDE_DIR), CLAUDE_DIR, filesystem);
  assertDirSafe(join(projectRoot, HOOKS_DIR), HOOKS_DIR, filesystem);
  const placement = choosePlacement({ hookPath: join(projectRoot, hook.hookFile), hook, bundleContent, filesystem });
  assertSettingsWritable(settingsPath, filesystem);
  const projectSettings = readSettingsFile(settingsPath, readerSeams);
  const localSettings = readSettingsFile(join(projectRoot, SETTINGS_LOCAL_FILE), readerSeams);
  if (hook.refusesUnsafeModes) assertSafeModes(projectSettings.data, localSettings.data, hook.lines.bypassReason);
  assertHooksShape(projectSettings.data, SETTINGS_FILE, hook.event);
  const wiredInProject = hook.isWired(projectSettings.data);
  const wiredInLocal = hook.isWired(localSettings.data);
  return {
    placePlanned: placement !== PLACEMENT_KEEP,
    mergePlanned: !wiredInProject && !wiredInLocal,
    projectDir: projectRoot,
    bundleContent,
    stamp,
    stampOk: stamp === EXPECTED_WORKFLOW_VERSION,
    placement,
    projectSettings,
    localSettings,
    wiredInProject,
    wiredInLocal,
    mergeCase: findMergeCase(projectSettings.data, hook.event),
  };
};

const placeHookFile = (hook, { plan, filesystem }) => {
  const isCreated = plan.placement === PLACEMENT_CREATE;
  if (isCreated) filesystem.mkdir(join(plan.projectDir, HOOKS_DIR), { recursive: true });
  writeHookFile(join(plan.projectDir, hook.hookFile), hook.hookFile, plan.bundleContent, isCreated, filesystem);
};

const wireEntry = (hook, { plan, filesystem }) => {
  const placedTarget = planTarget(join(plan.projectDir, hook.hookFile), hook.hookFile, plan.bundleContent, filesystem);
  if (placedTarget.action !== TARGET_CURRENT) {
    throw makeGateHookError(
      GATE_HOOK_DIVERGED,
      `${hook.hookFile} changed after placement — refusing to wire an unknown script as a ${hook.event} hook (no settings change made); re-run`,
    );
  }
  const settingsAfter = mergeHookEntryInto(plan.projectSettings.data, hook.event, hook.entry);
  filesystem.writeFile(
    join(plan.projectDir, SETTINGS_FILE),
    formatJson(settingsAfter, plan.projectSettings.eol ?? LINE_FEED),
    TEXT_ENCODING,
  );
};

export const writeKitHook = (hook, { cwd, dryRun = true } = {}, dependencies = {}) => {
  const plan = planHookWrites({ hook, projectRoot: resolve(cwd ?? dependencies.cwd ?? process.cwd()), dependencies });
  if (dryRun) return { wrote: false, dryRun: true, ...plan };

  assertStampCurrent(plan.stamp);
  const filesystem = fsDeps(dependencies);
  if (plan.placePlanned) placeHookFile(hook, { plan, filesystem });
  if (plan.mergePlanned) wireEntry(hook, { plan, filesystem });
  return { wrote: plan.placePlanned || plan.mergePlanned, dryRun: false, ...plan };
};

const composePlacementLine = (hook, { placement, dryRun }) => {
  if (placement === PLACEMENT_REPLACE) {
    return fileLine({ rel: hook.hookFile, state: FILE_STATE_HOOK }, dryRun ? undefined : FILE_WRITTEN, dryRun);
  }
  const { planned, applied } = WORDS_BY_PLACEMENT[placement];
  return `${hook.hookFile}: ${dryRun ? planned : applied}`;
};

const composeSettingsLine = (hook, outcome) => {
  if (outcome.wiredInProject) return `${SETTINGS_FILE}: already wired`;
  if (outcome.wiredInLocal) return `${SETTINGS_FILE}: already wired via ${SETTINGS_LOCAL_FILE} — not duplicated`;
  return `${SETTINGS_FILE}: ${outcome.dryRun ? MERGE_PLANNED : MERGE_APPLIED} ${hook.lines.merge[outcome.mergeCase]}`;
};

export const formatKitHookResult = (hook, outcome) => {
  if (!outcome.placePlanned && !outcome.mergePlanned) return hook.lines.nothingToChange;
  const commandNoteLines = hook.lines.commandNote === undefined ? [] : [`  ${hook.lines.commandNote}`];
  const stampLines = outcome.stampOk
    ? []
    : [`note: no current deployment stamp found (${outcome.stamp ?? STAMP_ABSENT}) — --apply will refuse until init/upgrade runs.`];
  const reloadLines = outcome.dryRun || !outcome.mergePlanned
    ? []
    : [`settings hot-reload: ${hook.lines.reload} — no session restart needed.`];
  return [
    `agent-workflow ${hook.lines.title} — ${outcome.dryRun ? HEADER_DRY_RUN : HEADER_APPLY}`,
    `  - ${composePlacementLine(hook, outcome)}`,
    `  - ${composeSettingsLine(hook, outcome)}`,
    ...commandNoteLines,
    hook.lines.trustPosture,
    ...stampLines,
    ...reloadLines,
  ].join(LINE_FEED);
};

const composeCommandEntry = ({ matcher, command }) => Object.freeze({
  matcher,
  hooks: Object.freeze([Object.freeze({ type: COMMAND_HOOK_TYPE, command })]),
});

const composeMergeLines = (event) => Object.freeze({
  [MERGE_NO_HOOKS]: `the hooks key with the ${event} entry`,
  [MERGE_NO_EVENT]: `the ${event} key beside the existing hooks`,
  [MERGE_APPEND]: `one element to the existing hooks.${event} array`,
});

const makeWiringPredicate = ({ event, matcher, command }) => {
  const runsCommand = (hook) => isPlainObject(hook) && hook.type === COMMAND_HOOK_TYPE && hook.command === command;
  const isWiredEntry = (entry) => isPlainObject(entry)
    && entry.matcher === matcher
    && Array.isArray(entry.hooks)
    && entry.hooks.some(runsCommand);
  return (settings) => {
    const entries = isPlainObject(settings) && isPlainObject(settings.hooks) ? settings.hooks[event] : undefined;
    return Array.isArray(entries) && entries.some(isWiredEntry);
  };
};

export const describeKitHook = ({ hookFile, event, matcher, command, lines }) => {
  const entry = composeCommandEntry({ matcher, command });
  const isWired = makeWiringPredicate({ event, matcher, command });
  const hook = Object.freeze({
    hookFile,
    bundlePath: resolve(import.meta.dirname, BUNDLED_HOOKS_FOLDER, basename(hookFile)),
    event,
    entry,
    isWired,
    refusesUnsafeModes: false,
    lines: Object.freeze({ ...lines, merge: composeMergeLines(event) }),
  });
  const write = (options, dependencies) => {
    const outcome = writeKitHook(hook, options, dependencies);
    return { ...outcome, report: formatKitHookResult(hook, outcome) };
  };
  return Object.freeze({ entry, isWired, write });
};
