import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PACKAGE_JSON } from '../../references/scripts/shared/index.mjs';
import { lstatNoFollow } from '../atomic-write.mjs';
import { isNonEmptyString, isPlainObject } from '../flow-vocabulary.mjs';
import { COREPACK_NO_NETWORK, kebabIdOf, LINT_CLASS_NAMES, loadExistingDeclaration, passesNameScreens } from '../gates-init.mjs';
import { GATES_REL } from '../gates-declaration.mjs';
import { detectPackageManager } from '../package-manager.mjs';
import { discoverGateCandidates } from '../velocity-profile.mjs';

const scriptStates = Object.freeze(['gated', 'offered']);
export { scriptStates as SCRIPT_STATES };
const [gatedState, offeredState] = scriptStates;
const lintClassPattern = new RegExp(`^(${LINT_CLASS_NAMES.join('|')})([:._-]|$)`, 'i');
const readOutcomes = Object.freeze(['read', 'stopped', 'no-manifest', 'no-declaration']);
export { readOutcomes as READ_OUTCOMES };
const [readOutcome, stoppedOutcome, noManifestOutcome, noDeclarationOutcome] = readOutcomes;
const lifecycleNames = Object.freeze(['pre', 'post']);
const NPM = 'npm';
const NPM_RUN = 'run --if-present=false';
const RUN = 'run';

const stopReading = (file, error) => ({ outcome: stoppedOutcome, cause: `${file}: ${error?.message ?? error}` });

const readManifest = (root, deps) => {
  const file = join(root, PACKAGE_JSON);
  try {
    if (!lstatNoFollow(file, deps.lstat ?? lstatSync)?.isFile()) return { outcome: noManifestOutcome };
    const manifest = JSON.parse(String((deps.readFile ?? readFileSync)(file, 'utf8')));
    if (!isPlainObject(manifest)) throw new Error('expected a JSON object');
    if (Object.hasOwn(manifest, 'scripts') && !isPlainObject(manifest.scripts)) throw new Error('scripts must be a JSON object');
    return { outcome: readOutcome, manifest };
  } catch (error) {
    return stopReading(PACKAGE_JSON, error);
  }
};

const composeEntry = (name, manager) => ({
  id: kebabIdOf(name),
  title: `Project script ${name}`,
  cmd: `${COREPACK_NO_NETWORK} ${manager} ${manager === NPM ? NPM_RUN : RUN} ${name}`,
});

const readLifecycle = (name, bodies) => Object.fromEntries(lifecycleNames
  .filter((prefix) => typeof bodies[`${prefix}${name}`] === 'string')
  .map((prefix) => [prefix, bodies[`${prefix}${name}`]]));

const judgeScripts = ({ manifest, manager, gates }) => {
  const bodies = manifest.scripts ?? {};
  const seen = new Set();
  const scripts = [];
  const candidates = discoverGateCandidates(manifest).filter((candidate) =>
    isNonEmptyString(bodies[candidate.scriptName]) && passesNameScreens(candidate) && lintClassPattern.test(candidate.scriptName));
  for (const { scriptName: name } of candidates) {
    const entry = composeEntry(name, manager);
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    const gated = gates.some(({ id, cmd }) => id === entry.id || cmd === entry.cmd);
    scripts.push({ name, id: entry.id, body: bodies[name], state: gated ? gatedState : offeredState,
      ...(gated ? {} : { entry }), ...readLifecycle(name, bodies) });
  }
  return scripts;
};

const readDeclaration = (root, deps) => {
  try {
    return loadExistingDeclaration(root, deps);
  } catch (error) {
    return stopReading(GATES_REL, error);
  }
};

export const readScriptGates = ({ root, deps = {} }) => {
  const manifestRead = readManifest(root, deps);
  if (manifestRead.outcome !== readOutcome) return manifestRead;
  const declaration = readDeclaration(root, deps);
  if (declaration.outcome === stoppedOutcome) return declaration;
  if (declaration.outcome === 'missing') return { outcome: noDeclarationOutcome };
  try {
    const manager = detectPackageManager(root, deps);
    return { outcome: readOutcome, pm: manager, scripts: judgeScripts({ manifest: manifestRead.manifest, manager, gates: declaration.gates }) };
  } catch (error) {
    return stopReading(PACKAGE_JSON, error);
  }
};
