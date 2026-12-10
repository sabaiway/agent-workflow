import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PARENT_DIRECTORY = '..';
export const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), PARENT_DIRECTORY, PARENT_DIRECTORY);

const CODEX_BRIDGE = 'codex-cli-bridge';
export const AGY_BRIDGE = 'antigravity-cli-bridge';
const JEV_BRIDGE = 'typesafe-jev-bridge';
export const BRIDGE_DIRECTORIES = Object.freeze([CODEX_BRIDGE, AGY_BRIDGE, JEV_BRIDGE]);
export const BRIDGE_MANIFEST_FILE = 'capability.json';
export const composeManifestPath = (bridge) => join(bridge, BRIDGE_MANIFEST_FILE);

export const MEMORY_DIRECTORY = 'agent-workflow-memory';
export const KIT_DIRECTORY = 'agent-workflow-kit';
export const BIN_DIRECTORY = 'bin';
const REFERENCES_DIRECTORY = 'references';
const REFERENCE_SCRIPTS = `${REFERENCES_DIRECTORY}/scripts`;
const REFERENCE_TEMPLATES = `${REFERENCES_DIRECTORY}/templates`;
export const KIT_HOOKS = `${KIT_DIRECTORY}/${REFERENCES_DIRECTORY}/hooks`;
export const KIT_TOOLS = `${KIT_DIRECTORY}/tools`;
export const KIT_BRIDGES = `${KIT_DIRECTORY}/bridges`;
export const SCRIPTS_CANON = `${MEMORY_DIRECTORY}/${REFERENCE_SCRIPTS}`;
export const SCRIPTS_MIRROR = `${KIT_DIRECTORY}/${REFERENCE_SCRIPTS}`;
export const TEMPLATES_CANON = `${MEMORY_DIRECTORY}/${REFERENCE_TEMPLATES}`;
export const TEMPLATES_MIRROR = `${KIT_DIRECTORY}/${REFERENCE_TEMPLATES}`;
const PRUNE_FILE = 'payload-prune.mjs';
export const TREE_SUFFIX = '/';
// See docs/ai/specs/kit/install/upgrade-delivery/payload-prune.md.
export const PRUNE_PAIR = Object.freeze({ canon: `${MEMORY_DIRECTORY}/${BIN_DIRECTORY}/${PRUNE_FILE}`, mirror: `${KIT_TOOLS}/${PRUNE_FILE}` });

// The one list of this repository's mirror pairs (docs/ai/specs/testing/suite-list.md); a bridge the list misses stops every sync by name.
export const MIRROR_PAIRS = Object.freeze([
  Object.freeze({ canon: `${CODEX_BRIDGE}${TREE_SUFFIX}`, mirror: `${KIT_BRIDGES}/${CODEX_BRIDGE}${TREE_SUFFIX}` }),
  Object.freeze({ canon: `${AGY_BRIDGE}${TREE_SUFFIX}`, mirror: `${KIT_BRIDGES}/${AGY_BRIDGE}${TREE_SUFFIX}` }),
  Object.freeze({ canon: `${JEV_BRIDGE}${TREE_SUFFIX}`, mirror: `${KIT_BRIDGES}/${JEV_BRIDGE}${TREE_SUFFIX}` }),
  Object.freeze({ canon: `${SCRIPTS_CANON}${TREE_SUFFIX}`, mirror: `${SCRIPTS_MIRROR}${TREE_SUFFIX}` }),
  PRUNE_PAIR,
]);

export const MIRROR_TEMPLATE_FILES = Object.freeze([
  'AGENTS.md',
  'SPEC_TEMPLATE.md',
  'active_plan.md',
  'adr-record.md',
  'architecture.md',
  'autonomy.json',
  'changelog.md',
  'current_state.md',
  'env_commands.md',
  'gates.json',
  'handover.md',
  'known_issues.md',
  'orchestration.json',
  'tech_reference.md',
  'technical_specification.md',
  'adr/log.md',
  'pages/PAGE_TEMPLATE.md',
  'pages/index.md',
  'pages/shared-patterns.md',
  'specs/index.md',
]);

// Divergent between memory and the kit by design (AD-038): the sync never reads or writes them.
export const TEMPLATE_HARD_EXCLUDES = Object.freeze(['agent_rules.md', 'decisions.md']);
