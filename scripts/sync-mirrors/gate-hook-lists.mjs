import { UNIVERSAL_READONLY_ALLOWLIST } from '../../agent-workflow-kit/tools/velocity-profile.mjs';
import { GATES, LANES } from '../../agent-workflow-memory/references/scripts/shared/index.mjs';
import { planGeneratedRegion, renderLiteral } from './generated-region.mjs';
import { KIT_HOOKS } from './manifest.mjs';
import { LINE_BREAK } from './text.mjs';

const GATE_HOOK = `${KIT_HOOKS}/gate-approve.mjs`;
const GATE_HOOK_LISTS_BEGIN = '// generated from agent-workflow-kit/tools/velocity-profile.mjs and agent-workflow-memory/references/scripts/shared/locations.mjs by scripts/sync-mirrors.mjs; do not edit';
const GATE_HOOK_LISTS_END = '// end of the generated lists';

// The bundled gate hook's generated region (spec kit/install/init-project, part gate-hook-lists).
export const renderGateHookLists = (readonlyCore, locations) => [
  GATE_HOOK_LISTS_BEGIN,
  `export const GATES_REL = ${renderLiteral(locations.GATES)};`,
  `export const LANES_REL = ${renderLiteral(locations.LANES)};`,
  'export const READ_LANE_CORE = Object.freeze([',
  ...readonlyCore.map((allowRule) => `  ${renderLiteral(allowRule)},`),
  ']);',
  GATE_HOOK_LISTS_END,
].join(LINE_BREAK);

export const planGateHookLists = (root) => planGeneratedRegion(root, {
  path: GATE_HOOK,
  begin: GATE_HOOK_LISTS_BEGIN,
  end: GATE_HOOK_LISTS_END,
  rendered: renderGateHookLists(UNIVERSAL_READONLY_ALLOWLIST, { GATES, LANES }),
});
