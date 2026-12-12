import { statSync } from 'node:fs';
import { join } from 'node:path';
import { NODE_MODULES, PACKAGE_JSON } from '../../../references/scripts/shared/index.mjs';
import { COREPACK_NO_NETWORK } from '../../gates-init.mjs';
import { describeReadFailure, MISSING_ENTRY, PROJECT_STATES, readCheckedManifest, readDeclarations, selectNeeded, VERSION_STATES } from '../project/index.mjs';
import { COMMAND_SEPARATOR, ITEM_PREFIX, LIST_SEPARATOR } from '../command-line.mjs';

export const INSTALL_STATES = Object.freeze({ none: 'none', line: 'line', stopped: 'stopped' });
const INSTALL_COMMANDS = Object.freeze({
  npm: 'npm install --save-dev --save-exact --ignore-scripts',
  pnpm: 'pnpm add --save-dev --save-exact --ignore-scripts',
  yarn: 'yarn add --dev --exact --ignore-scripts',
});
const NO_WORKSPACE_SWITCH = '';
const WORKSPACE_SWITCHES = Object.freeze({ npm: NO_WORKSPACE_SWITCH, pnpm: '-w', yarn: '-W' });
const INSTALL_EFFECTS = 'needs the network (the package registry), and those changes stay whatever a later step does';
const OWN_INSTALL = "run the project's own install first";

const stopInstall = (stop) => ({ state: INSTALL_STATES.stopped, stop });

const isDirectoryMissing = (root, seams) => {
  const directory = join(root, NODE_MODULES);
  try {
    return !(seams.stat ?? statSync)(directory).isDirectory();
  } catch (error) {
    if (error.code === MISSING_ENTRY) return true;
    throw new Error(describeReadFailure(directory, error));
  }
};

const selectPackages = (pins, state) => selectNeeded(pins, state).map(({ name, version }) => `${name}@${version}`);

export const composeInstallLine = ({ layout, pins, root, manifest, seams = {}, state = VERSION_STATES.missing }) => {
  if (layout.state === PROJECT_STATES.stopped) return stopInstall(layout.stop);
  if (layout.state !== PROJECT_STATES.ready) return stopInstall(`${root}: unknown layout state ${layout.state}`);
  if (![VERSION_STATES.missing, VERSION_STATES.outside].includes(state)) return stopInstall(`${root}: unknown install state ${state}`);
  if (!Object.hasOwn(INSTALL_COMMANDS, layout.packageManager)) return stopInstall(`Unsupported package manager: ${layout.packageManager}`);
  try {
    const declarations = readDeclarations(readCheckedManifest({ root, manifest }));
    if (Object.keys(declarations).length && isDirectoryMissing(root, seams)) return stopInstall(`${root}: ${OWN_INSTALL}`);
    const declaredMissing = selectNeeded(pins, VERSION_STATES.missing).find(({ declared }) => declared !== undefined);
    if (declaredMissing) return stopInstall(`${declaredMissing.name}: ${OWN_INSTALL}`);
    const packages = selectPackages(pins, state);
    if (!packages.length) return { state: INSTALL_STATES.none };
    const workspace = layout.workspaceRoot ? WORKSPACE_SWITCHES[layout.packageManager] : NO_WORKSPACE_SWITCH;
    const line = [COREPACK_NO_NETWORK, INSTALL_COMMANDS[layout.packageManager], workspace, ...packages].filter(Boolean).join(COMMAND_SEPARATOR);
    return { state: INSTALL_STATES.line, line };
  } catch (error) {
    return stopInstall(error.message);
  }
};

export const describeInstall = ({ line, pins }) => {
  const packages = selectPackages(pins.filter(({ declared }) => declared === undefined), VERSION_STATES.missing);
  return [
    `install first (the kit installs nothing; run this line once): ${line}`,
    `${ITEM_PREFIX}it adds ${packages.join(LIST_SEPARATOR)} as development dependencies, changes ${PACKAGE_JSON} and the lockfile (tracked), `
      + INSTALL_EFFECTS,
  ];
};

export const describeMissingInstall = (line) => `a needed pinned package is not installed; run its install line once first: ${line}`;
