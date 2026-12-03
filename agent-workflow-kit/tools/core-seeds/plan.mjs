import { join } from 'node:path';
import {
  CLAUDE_DIR, EXPECTED_WORKFLOW_VERSION, SETTINGS_FILE, WORKFLOW_STAMP, selectCoreSeedEntries,
} from '../velocity-profile.mjs';
import {
  GATE_HOOK_BYPASS_REASON, HOOK_FILE_REL, TARGET_CURRENT,
  assertDirSafe, assertNoFollow, assertSafeModes, assertSettingsWritable, fsDeps, inspectGateHook,
  planTarget, readBundledHook, readHookWiring, readStamp,
} from '../gate-hook.mjs';

const NOTHING_TO_REMOVE = 'nothing to remove';
const STALE_HOOK_ADVICE = 'gate-hook.not-current';

const assertProjectSafe = ({ root, projectSettings, localSettings }, filesystem) => {
  assertDirSafe(join(root, CLAUDE_DIR), CLAUDE_DIR, filesystem);
  assertSettingsWritable(join(root, SETTINGS_FILE), filesystem);
  assertNoFollow(SETTINGS_FILE, filesystem);
  assertSafeModes(projectSettings.data, localSettings.data, GATE_HOOK_BYPASS_REASON);
};

const checkHookCurrent = (root, dependencies) => {
  try {
    const bundleContent = readBundledHook(dependencies);
    const target = planTarget(join(root, HOOK_FILE_REL), HOOK_FILE_REL, bundleContent, fsDeps(dependencies));
    return target.action === TARGET_CURRENT;
  } catch {
    // spec:core-seeds/S7: with no project entry only an unreadable settings file stops, so a hook that cannot be judged is not current.
    return false;
  }
};

const planHook = ({ root, projectEntries, hookWired }, dependencies) => {
  if (!hookWired) return { hookCurrent: false, hookChange: undefined };
  if (!projectEntries.length) {
    return { hookCurrent: checkHookCurrent(root, dependencies), hookChange: undefined };
  }
  const inspection = inspectGateHook({ cwd: root }, dependencies);
  const hookCurrent = inspection.target.action === TARGET_CURRENT;
  const hookChange = hookCurrent ? undefined : { path: join(root, HOOK_FILE_REL), content: inspection.bundleContent };
  return { hookCurrent, hookChange };
};

export const inspectCoreSeeds = ({ root }, dependencies = {}) => {
  const filesystem = fsDeps(dependencies);
  const { projectSettings, localSettings, hookWired } = readHookWiring(root, dependencies);
  const projectEntries = selectCoreSeedEntries(projectSettings.data);
  const localEntries = selectCoreSeedEntries(localSettings.data);
  if (projectEntries.length) assertProjectSafe({ root, projectSettings, localSettings }, filesystem);
  const stamp = readStamp(join(root, WORKFLOW_STAMP), filesystem);
  const stampCurrent = stamp === EXPECTED_WORKFLOW_VERSION;
  const hook = planHook({ root, projectEntries, hookWired }, dependencies);
  return { plan: { stampCurrent, projectEntries, localEntries, hookWired, ...hook }, projectSettings, stamp };
};

export const planCoreSeeds = (options, dependencies) => inspectCoreSeeds(options, dependencies).plan;

export const describeNothingToRemove = ({ hookWired, hookCurrent, localEntries }) =>
  hookWired && !hookCurrent && !localEntries.length ? `${NOTHING_TO_REMOVE}; see ${STALE_HOOK_ADVICE}` : NOTHING_TO_REMOVE;
