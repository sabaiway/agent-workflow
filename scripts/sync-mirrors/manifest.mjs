import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PARENT_DIRECTORY = '..';
export const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), PARENT_DIRECTORY, PARENT_DIRECTORY);

export const AGY_BRIDGE = 'antigravity-cli-bridge';
export const BRIDGE_DIRS = Object.freeze(['codex-cli-bridge', AGY_BRIDGE, 'typesafe-jev-bridge']);
export const MANIFEST_FILE = 'capability.json';
export const composeManifestPath = (bridge) => join(bridge, MANIFEST_FILE);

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
// The prune both installers take (spec upgrade-delivery, part payload-prune): one canon, one kit copy.
export const PRUNE_PAIR = Object.freeze({ canon: `${MEMORY_DIRECTORY}/${BIN_DIRECTORY}/${PRUNE_FILE}`, mirror: `${KIT_TOOLS}/${PRUNE_FILE}` });

// The one template list both the sync and template-parity.test.mjs read, so the two never drift apart.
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

// Deliberately divergent between memory and the kit (AD-038): never read, never written by the sync.
export const TEMPLATE_HARD_EXCLUDES = Object.freeze(['agent_rules.md', 'decisions.md']);
