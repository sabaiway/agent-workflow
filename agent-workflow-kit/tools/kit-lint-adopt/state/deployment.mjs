import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KIT_FOLDER } from '../../../references/scripts/shared/index.mjs';
import { FAMILY_FILE, readFamily } from '../../../references/scripts/family.mjs';
import { composeInstallerStep } from '../../agent-step/index.mjs';
import { describeReadFailure, NOT_REGULAR } from '../project/index.mjs';

export const LINT_PLUGIN_MODULE = 'lint-plugin';
export const LINT_MODULE = 'kit-lint';
export const DEPLOYMENT_STATES = Object.freeze({ placed: 'placed', stopped: 'stopped' });
const MIRROR_MISMATCH = 'differs from the kit mirror';
const DEPLOYED_ROLE = 'deployed';
const mirrorDirectory = dirname(fileURLToPath(import.meta.resolve('../../../references/scripts/family.mjs')));
const toolsDirectory = join(import.meta.dirname, '..', '..');
const placingStep = "the kit upgrade places the kit's lint files where the kit's enforcement scripts stand; "
  + `where this project has none of them, ${composeInstallerStep(toolsDirectory)}`;

const selectLintFamilyPaths = () => readFamily(mirrorDirectory)
  .filter((entry) => entry.role === DEPLOYED_ROLE && [LINT_MODULE, LINT_PLUGIN_MODULE].includes(entry.module))
  .map(({ path }) => path);

export const readLintFamilyPaths = (seams = {}) => {
  try {
    return (seams.readLintFamilyPaths ?? selectLintFamilyPaths)();
  } catch (error) {
    throw new Error(describeReadFailure(join(mirrorDirectory, FAMILY_FILE), error));
  }
};

export const readMirrorBytes = (relativePath, seams = {}) => {
  const file = join(mirrorDirectory, relativePath);
  try {
    return (seams.readFile ?? readFileSync)(file);
  } catch (error) {
    throw new Error(describeReadFailure(file, error));
  }
};

const describeMismatch = (file, cause) => `${file}: ${cause}; ${placingStep}`;

const compareDeployedFile = (relativePath, { root, seams }) => {
  const expected = readMirrorBytes(relativePath, seams);
  const file = join(root, KIT_FOLDER, relativePath);
  try {
    if (!(seams.stat ?? statSync)(file).isFile()) return describeMismatch(file, NOT_REGULAR);
    const deployed = (seams.readFile ?? readFileSync)(file);
    return Buffer.from(expected).equals(Buffer.from(deployed)) ? undefined : describeMismatch(file, MIRROR_MISMATCH);
  } catch (error) {
    return describeMismatch(file, error.message);
  }
};

export const checkLintDeployment = (root, seams = {}) => {
  try {
    const paths = readLintFamilyPaths(seams);
    const stop = paths.map((path) => compareDeployedFile(path, { root, seams })).find(Boolean);
    if (stop !== undefined) return { state: DEPLOYMENT_STATES.stopped, stop };
    return { state: DEPLOYMENT_STATES.placed };
  } catch (error) {
    return { state: DEPLOYMENT_STATES.stopped, stop: error.message };
  }
};
