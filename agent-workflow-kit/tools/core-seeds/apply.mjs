import { basename, join } from 'node:path';
import { SETTINGS_FILE, WORKFLOW_STAMP, selectCoreSeedEntries } from '../velocity-profile.mjs';
import {
  GATE_HOOK_SEEDED, GATE_HOOK_SYMLINK, HOOK_FILE_REL, HOOKS_DIR, TARGET_CURRENT, assertStampCurrent,
  describeCoreSeedRecovery, formatJson, fsDeps, inspectGateHook, makeGateHookError, writeHookFile,
} from '../gate-hook.mjs';
import { writeContainedFileAtomic } from '../atomic-write.mjs';
import { describeNothingToRemove, inspectCoreSeeds } from './plan.mjs';

export const STOP = 1;
const WRITE_STOP = 'CORE_SEEDS_WRITE';
const UNFINISHED_WARNING = 'may be unfinished; an unfinished settings file loses its ask, deny and hook entries until it is restored';
const partialWarning = `the entries are gone and the hook is the old one or still absent; a file ${basename(HOOK_FILE_REL)}.*.tmp may stand beside the hook`;
const SECOND_READ_STOP = 'the run removed the planned entries and did not write the hook';
const REMOVED = 'removed core entries';
const NOT_WRITTEN = 'not written: no longer wired';
const ALREADY_CURRENT = 'already current';
const WRITTEN = 'written current';

const assertDeploymentStamp = (stamp) => {
  try {
    assertStampCurrent(stamp);
  } catch (error) {
    throw makeGateHookError(error.code, `${WORKFLOW_STAMP}: ${error.message}`);
  }
};

const removeEntries = ({ root, projectSettings, projectEntries }, dependencies) => {
  const settings = projectSettings.data;
  const allow = settings.permissions.allow.filter((entry) => !projectEntries.includes(entry));
  const content = formatJson({ ...settings, permissions: { ...settings.permissions, allow } }, projectSettings.eol);
  try {
    writeHookFile(join(root, SETTINGS_FILE), SETTINGS_FILE, content, false, fsDeps(dependencies));
  } catch (error) {
    if (error.code === GATE_HOOK_SYMLINK) throw error;
    throw makeGateHookError(WRITE_STOP, `${SETTINGS_FILE}: ${error.message} (${error.code ?? WRITE_STOP}); ${SETTINGS_FILE} ${UNFINISHED_WARNING}`);
  }
};

const assertSeedsGone = (root, inspection) => {
  const projectEntries = selectCoreSeedEntries(inspection.projectSettings.data);
  const localEntries = selectCoreSeedEntries(inspection.localSettings.data);
  if (projectEntries.length || localEntries.length) {
    throw makeGateHookError(GATE_HOOK_SEEDED, describeCoreSeedRecovery({ root, projectEntries, localEntries, hookWired: inspection.hookWired }));
  }
};

const inspectAgain = (root, dependencies) => {
  try {
    const inspection = inspectGateHook({ cwd: root }, dependencies);
    assertSeedsGone(root, inspection);
    return inspection;
  } catch (error) {
    throw makeGateHookError(error.code ?? WRITE_STOP, `${error.message}; ${SECOND_READ_STOP}`);
  }
};

const writeHookBody = ({ root, content }, dependencies) => {
  try {
    fsDeps(dependencies).mkdir(join(root, HOOKS_DIR), { recursive: true });
    writeContainedFileAtomic(root, join(root, HOOK_FILE_REL), content, dependencies);
  } catch (error) {
    throw makeGateHookError(error.code ?? WRITE_STOP, `${HOOK_FILE_REL}: ${error.message} (${error.code ?? WRITE_STOP}); ${partialWarning}`);
  }
};

const publishHook = (root, dependencies) => {
  const inspection = inspectAgain(root, dependencies);
  if (!inspection.hookWired) return `${HOOK_FILE_REL}: ${NOT_WRITTEN}`;
  if (inspection.target.action === TARGET_CURRENT) return `${HOOK_FILE_REL}: ${ALREADY_CURRENT}`;
  writeHookBody({ root, content: inspection.bundleContent }, dependencies);
  return `${HOOK_FILE_REL}: ${WRITTEN}`;
};

export const applyCoreSeeds = ({ root }, dependencies = {}) => {
  try {
    const { plan, projectSettings, stamp } = inspectCoreSeeds({ root }, dependencies);
    if (!plan.projectEntries.length) return { lines: [describeNothingToRemove(plan)] };
    assertDeploymentStamp(stamp);
    if (plan.hookChange && plan.localEntries.length) {
      throw makeGateHookError(GATE_HOOK_SEEDED, describeCoreSeedRecovery({ root, ...plan }));
    }
    removeEntries({ root, projectSettings, projectEntries: plan.projectEntries }, dependencies);
    const removalLine = `${SETTINGS_FILE}: ${REMOVED}: ${plan.projectEntries.join(', ')}`;
    return { lines: plan.hookChange ? [removalLine, publishHook(root, dependencies)] : [removalLine] };
  } catch (error) {
    throw Object.assign(error, { exitCode: STOP });
  }
};
