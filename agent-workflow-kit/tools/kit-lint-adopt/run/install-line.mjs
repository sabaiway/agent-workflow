import { statSync } from 'node:fs';
import { join } from 'node:path';
import { NODE_MODULES, PACKAGE_JSON } from '../../../references/scripts/shared/index.mjs';
import { COREPACK_NO_NETWORK } from '../../gates-init.mjs';
import { describeReadFailure, MISSING_ENTRY, PROJECT_STATES, readCheckedManifest, readDeclarations, selectNeeded, VERSION_STATES } from '../project/index.mjs';
import { COMMAND_SEPARATOR, EMPTY_TEXT, LIST_SEPARATOR } from '../command-line.mjs';

export const INSTALL_STATES = Object.freeze({ none: 'none', line: 'line', stopped: 'stopped' });
const INSTALL_COMMANDS = Object.freeze({
  npm: 'npm install --save-dev --save-exact --ignore-scripts',
  pnpm: 'pnpm add --save-dev --save-exact --ignore-scripts',
  yarn: 'yarn add --dev --exact --ignore-scripts',
});
const WORKSPACE_SWITCHES = Object.freeze({ npm: '--workspaces=false', pnpm: '-w', yarn: '-W' });
const INSTALL_EFFECTS = `It needs the network (the package registry) and writes ${PACKAGE_JSON} and the lockfile (tracked changes where the project uses git), ${NODE_MODULES} and the package manager's cache`;
const INSTALL_FILE_OUTCOME = `Before the install, the agent keeps the bytes of ${PACKAGE_JSON} and of every lockfile of the project's package manager that exists at the root. If keeping any of these files fails, the agent stops before the install. The changes of ${PACKAGE_JSON} and the lockfile stay after an install that succeeds, unless a check printed with the line is red, and after a failed install the agent puts the kept files back`;
const INSTALL_LOCATION = 'install first, once, in the project root (the kit installs nothing)';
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
  if (![VERSION_STATES.missing, VERSION_STATES.movable].includes(state)) return stopInstall(`${root}: unknown install state ${state}`);
  if (!Object.hasOwn(INSTALL_COMMANDS, layout.packageManager)) return stopInstall(`Unsupported package manager: ${layout.packageManager}`);
  try {
    const declarations = readDeclarations(readCheckedManifest({ root, manifest }));
    if (Object.keys(declarations).length && isDirectoryMissing(root, seams)) return stopInstall(`${root}: ${OWN_INSTALL}`);
    const declaredMissing = selectNeeded(pins, VERSION_STATES.missing).find(({ declared }) => declared !== undefined);
    if (declaredMissing) return stopInstall(`${declaredMissing.name}: ${OWN_INSTALL}`);
    const packages = selectPackages(pins, state);
    if (!packages.length) return { state: INSTALL_STATES.none };
    const workspace = layout.workspaceRoot ? WORKSPACE_SWITCHES[layout.packageManager] : EMPTY_TEXT;
    const line = [COREPACK_NO_NETWORK, INSTALL_COMMANDS[layout.packageManager], workspace, ...packages].filter(Boolean).join(COMMAND_SEPARATOR);
    return { state: INSTALL_STATES.line, line };
  } catch (error) {
    return stopInstall(error.message);
  }
};

export const describeInstall = ({ root, line, pins, state = VERSION_STATES.missing }) => {
  const packageList = selectPackages(pins, state).join(LIST_SEPARATOR);
  const packageChanges = state === VERSION_STATES.movable
    ? `the install line sets the development-dependency declaration of each of ${packageList} to that exact version, or adds it where none stands`
    : `the install line adds ${packageList} as development dependencies at those exact versions`;
  return [
    `${packageChanges}. ${INSTALL_EFFECTS}. ${INSTALL_FILE_OUTCOME}.`,
    `${INSTALL_LOCATION}: ${root}`,
    line,
  ];
};

export const describeMissingInstall = (line) => `a needed pinned package is not installed; run its install line once first: ${line}`;
