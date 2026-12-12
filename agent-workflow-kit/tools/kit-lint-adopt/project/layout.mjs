import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { BUN_LOCK, BUN_LOCKB, PACKAGE_JSON, PLUG_AND_PLAY_LOADER, PNPM_WORKSPACE, YARN_SETTINGS } from '../../../references/scripts/shared/index.mjs';
import { detectPackageManager } from '../../package-manager.mjs';
import { PROJECT_STATES, readCheckedManifest } from './manifest.mjs';

const YARN_MODERN = /^yarn@(\d+)/u;
const FIRST_MODERN_YARN = 2;
const MANAGER_SEPARATOR = '@';
const DEFAULT_PACKAGE_MANAGER = 'npm';
const SUPPORTED_MANAGERS = Object.freeze([DEFAULT_PACKAGE_MANAGER, 'pnpm', 'yarn']);
const YARN_STOP = 'Yarn 2 or later layout is not supported';

const inspectLayout = ({ root, manifest, exists }) => {
  const [, yarnMajor] = YARN_MODERN.exec(manifest?.packageManager) ?? [];
  if (exists(join(root, YARN_SETTINGS))) return `${join(root, YARN_SETTINGS)}: ${YARN_STOP}`;
  if (Number(yarnMajor) >= FIRST_MODERN_YARN) return `${join(root, PACKAGE_JSON)}: ${YARN_STOP}`;
  if (exists(join(root, PLUG_AND_PLAY_LOADER))) return `${join(root, PLUG_AND_PLAY_LOADER)}: Plug'n'Play layout is not supported`;
  const bunLock = [BUN_LOCK, BUN_LOCKB].find((file) => exists(join(root, file)));
  if (bunLock) return `${join(root, bunLock)}: bun layout is not supported`;
  const [namedManager] = manifest?.packageManager?.split(MANAGER_SEPARATOR) ?? [];
  if (namedManager !== undefined && !SUPPORTED_MANAGERS.includes(namedManager)) return `${join(root, PACKAGE_JSON)}: packageManager ${namedManager} is not supported`;
  return undefined;
};

export const readLayout = ({ root, manifest, seams = {} }) => {
  try {
    const checked = readCheckedManifest({ root, manifest });
    const exists = seams.exists ?? existsSync;
    const packageManager = detectPackageManager(root, seams);
    const stop = inspectLayout({ root, manifest: checked, exists });
    if (stop !== undefined) return { state: PROJECT_STATES.stopped, stop, packageManager };
    const workspaceRoot = exists(join(root, PNPM_WORKSPACE)) || checked?.workspaces !== undefined;
    return { state: PROJECT_STATES.ready, packageManager, workspaceRoot };
  } catch (error) {
    return { state: PROJECT_STATES.stopped, stop: error.message, packageManager: DEFAULT_PACKAGE_MANAGER };
  }
};
