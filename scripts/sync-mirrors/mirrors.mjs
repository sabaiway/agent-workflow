import { chmodSync, copyFileSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { readBridgeManifests } from './canon-read.mjs';
import { COPY_ACTION, DELETE_ACTION, WRITE_ACTION } from './changes.mjs';
import { EXIT_FAILURE, fail } from './failure.mjs';
import { planGateHookLists } from './gate-hook-lists.mjs';
import { planKitCommandLocations } from './kit-command-locations.mjs';
import { BRIDGE_DIRS as BRIDGE_DIRECTORIES, KIT_BRIDGES, PRUNE_PAIR, SCRIPTS_CANON, SCRIPTS_MIRROR } from './manifest.mjs';
import { planFileSync, planTemplatesSync, planTreeSync } from './mirror-trees.mjs';
import { planPostureDefaults } from './posture-defaults.mjs';
import { planServiceFacts } from './service-facts.mjs';
import { planStageGuardLocations } from './stage-guard-locations.mjs';

const MODE_BITS = 0o777;
const SERVICE_FACTS_FAMILY = 'service-facts';
const GATE_HOOK_LISTS_FAMILY = 'gate-hook-lists';
const STAGE_GUARD_LOCATIONS_FAMILY = 'stage-guard-locations';
const POSTURE_DEFAULTS_FAMILY = 'posture-defaults';
const KIT_COMMAND_LOCATIONS_FAMILY = 'kit-command-locations';
const BRIDGE_FAMILY_PREFIX = 'bridge:';
const REFERENCE_SCRIPTS_FAMILY = 'reference-scripts';
const TEMPLATES_FAMILY = 'templates';
const PAYLOAD_PRUNE_FAMILY = 'payload-prune';

const composeBridgePaths = (bridge) => ({ canon: bridge, mirror: join(KIT_BRIDGES, bridge) });

const createParent = (target) => mkdirSync(dirname(target), { recursive: true });

// A copy keeps the canon's mode (its exec bit).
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

// Every family in its order; the generated families come first, so the trees after them copy their writes.
// Every plan is computed before the caller applies any change.
export const planAllMirrors = (root) => {
  const manifests = readBridgeManifests(root);
  const generatedPlans = [
    { family: SERVICE_FACTS_FAMILY, ...planServiceFacts(root, manifests) },
    { family: GATE_HOOK_LISTS_FAMILY, ...planGateHookLists(root) },
    { family: STAGE_GUARD_LOCATIONS_FAMILY, ...planStageGuardLocations(root) },
    { family: POSTURE_DEFAULTS_FAMILY, ...planPostureDefaults(root, manifests) },
    { family: KIT_COMMAND_LOCATIONS_FAMILY, ...planKitCommandLocations(root) },
  ];
  const pendingChanges = generatedPlans.flatMap((plan) => plan.changes);
  return [
    ...generatedPlans,
    ...BRIDGE_DIRECTORIES.map((bridge) => ({ family: `${BRIDGE_FAMILY_PREFIX}${bridge}`, ...planTreeSync(root, { ...composeBridgePaths(bridge), pendingChanges }) })),
    // The script family is one nested tree (spec script-family): the flat root scripts/ is no mirror.
    { family: REFERENCE_SCRIPTS_FAMILY, ...planTreeSync(root, { canon: SCRIPTS_CANON, mirror: SCRIPTS_MIRROR, pendingChanges }) },
    { family: TEMPLATES_FAMILY, ...planTemplatesSync(root) },
    { family: PAYLOAD_PRUNE_FAMILY, ...planFileSync(root, PRUNE_PAIR) },
  ];
};

// Re-syncs one bridge's kit mirror and applies it at once: version-sync.mjs --bump runs it after a bridge bump.
export const syncBridgeMirror = (root, bridge) => {
  if (!BRIDGE_DIRECTORIES.includes(bridge)) {
    throw fail(EXIT_FAILURE, `not a bridge dir: "${bridge}" (bridges: ${BRIDGE_DIRECTORIES.join(', ')})`);
  }
  const { changes } = planTreeSync(root, composeBridgePaths(bridge));
  for (const change of changes) applyChange(change);
  return changes;
};
