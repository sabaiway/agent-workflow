import { PLAN_AUTHORING } from '../activities.mjs';
import { renderToolPath } from '../tool-paths.mjs';

const SWEEP_HEADER = 'Readers sweep (before the first review) — for every changed config key, registry entry, exported constant, receipt field or canon sentence, search by name and by value:';
const REGISTERED_SEARCH_LINE = '  use: repo_search {"pattern": "<the literal>"} — the kit\'s read-only MCP tool (registration complete; if it is not loaded in this session, the command below)';
const CLASSIFICATION_LINE = '  classify every reader the search instrument lists as a ledger row, a stated non-goal, or unchanged with its proof';

export const composeReadersSweep = ({ activity, registered, toolPaths }) => {
  if (activity !== PLAN_AUTHORING) return [];
  return [
    SWEEP_HEADER,
    ...(registered ? [REGISTERED_SEARCH_LINE] : []),
    `  run: node ${renderToolPath(toolPaths.repoSearch)} --pattern <the literal> (a pattern carrying a shell-significant byte goes through --pattern-file <f> instead)`,
    CLASSIFICATION_LINE,
  ];
};
