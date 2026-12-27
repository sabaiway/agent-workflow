import { chmodSync, copyFileSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { readBridgeManifests } from './canon-read.mjs';
import { COPY_ACTION, DELETE_ACTION, WRITE_ACTION } from './changes.mjs';
import { EXIT_FAILURE, fail } from './failure.mjs';
import { planGateHookLists } from './gate-hook-lists.mjs';
import { planMemoryNoteFolders } from './harness-folder-regions.mjs';
import { planKitCommandLocations } from './kit-command-locations.mjs';
import { BRIDGE_DIRECTORIES, MIRROR_PAIRS, PRUNE_PAIR, SCRIPTS_CANON, TREE_SUFFIX } from './manifest.mjs';
import { planCoverageMirrors } from './coverage-mirrors.mjs';
import { planFileSync, planTemplatesSync, planTreeSync } from './mirror-trees.mjs';
import { planPostureDefaults } from './posture-defaults.mjs';
import { planServiceFacts } from './service-facts.mjs';
import { planStageGuardLocations } from './stage-guard-locations.mjs';

const MODE_BITS = 0o777;
const SERVICE_FACTS_FAMILY = 'service-facts';
const GATE_HOOK_LISTS_FAMILY = 'gate-hook-lists';
const STAGE_GUARD_LOCATIONS_FAMILY = 'stage-guard-locations';
const POSTURE_DEFAULTS_FAMILY = 'posture-defaults';
const MEMORY_NOTE_FOLDERS_FAMILY = 'memory-note-folders';
const KIT_COMMAND_LOCATIONS_FAMILY = 'kit-command-locations';
const BRIDGE_FAMILY_PREFIX = 'bridge:';
const REFERENCE_SCRIPTS_FAMILY = 'reference-scripts';
const TEMPLATES_FAMILY = 'templates';
const PAYLOAD_PRUNE_FAMILY = 'payload-prune';

const COVERAGE_MIRRORS_FAMILY = 'coverage-mirrors';
const LIST_SEPARATOR = ', ';

const requirePair = (canon) => {
  const pair = MIRROR_PAIRS.find((candidate) => candidate.canon === canon);
  if (pair === undefined) throw fail(EXIT_FAILURE, `no mirror pair for "${canon}" in MIRROR_PAIRS`);
  return pair;
};

const requireTreePair = (canon) => requirePair(canon + TREE_SUFFIX);

const createParent = (target) => mkdirSync(dirname(target), { recursive: true });

const changeHandlers = Object.freeze({
  [DELETE_ACTION]: Object.freeze({ pastTense: 'deleted', apply: (change) => rmSync(change.target) }),
  [WRITE_ACTION]: Object.freeze({
    pastTense: 'written',
    apply: (change) => {
      createParent(change.target);
      writeFileSync(change.target, change.content);
    },
  }),
  [COPY_ACTION]: Object.freeze({
    pastTense: 'copied',
    apply: (change) => {
      createParent(change.target);
      copyFileSync(change.source, change.target);
      chmodSync(change.target, statSync(change.source).mode & MODE_BITS);
    },
  }),
});

export const applyChange = (change) => {
  const handler = changeHandlers[change.action];
  handler.apply(change);
  return handler.pastTense;
};

// The generated families come first, so the trees after them copy their writes; every plan is computed before any change applies.
export const planAllMirrors = (root) => {
  const manifests = readBridgeManifests(root);
  const generatedPlans = [
    { family: SERVICE_FACTS_FAMILY, ...planServiceFacts(root, manifests) },
    { family: GATE_HOOK_LISTS_FAMILY, ...planGateHookLists(root) },
    { family: STAGE_GUARD_LOCATIONS_FAMILY, ...planStageGuardLocations(root) },
    { family: POSTURE_DEFAULTS_FAMILY, ...planPostureDefaults(root, manifests) },
    { family: MEMORY_NOTE_FOLDERS_FAMILY, ...planMemoryNoteFolders(root) },
    { family: KIT_COMMAND_LOCATIONS_FAMILY, ...planKitCommandLocations(root) },
    { family: COVERAGE_MIRRORS_FAMILY, ...planCoverageMirrors(root) },
  ];
  const pendingChanges = generatedPlans.flatMap((plan) => plan.changes);
  return [
    ...generatedPlans,
    ...BRIDGE_DIRECTORIES.map((bridge) => ({ family: `${BRIDGE_FAMILY_PREFIX}${bridge}`, ...planTreeSync(root, { ...requireTreePair(bridge), pendingChanges }) })),
    { family: REFERENCE_SCRIPTS_FAMILY, ...planTreeSync(root, { ...requireTreePair(SCRIPTS_CANON), pendingChanges }) },
    { family: TEMPLATES_FAMILY, ...planTemplatesSync(root) },
    { family: PAYLOAD_PRUNE_FAMILY, ...planFileSync(root, requirePair(PRUNE_PAIR.canon)) },
  ];
};

export const syncBridgeMirror = (root, bridge) => {
  if (!BRIDGE_DIRECTORIES.includes(bridge)) {
    throw fail(EXIT_FAILURE, `not a bridge dir: "${bridge}" (bridges: ${BRIDGE_DIRECTORIES.join(LIST_SEPARATOR)})`);
  }
  const { changes } = planTreeSync(root, requireTreePair(bridge));
  for (const change of changes) applyChange(change);
  return changes;
};
