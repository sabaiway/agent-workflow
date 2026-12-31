import { dirname, resolve, join } from 'node:path';
import { KIT_GROUNDING_TOOL } from '../bridge-sandbox-recipe.mjs';
import { PROCEDURES_FRAGMENT_REL } from '../engine-source.mjs';
import { escapeForDisplay, isSeedablePathToken, shellQuoteArg } from '../repo-lex.mjs';

const KIT_ROOT_FROM_MODULE = '../..';
const TOOL_LOCATIONS = Object.freeze({
  grounding: KIT_GROUNDING_TOOL,
  reviewRounds: 'tools/review-rounds-cli.mjs',
  repoSearch: 'tools/repo-search.mjs',
  feedbackRecord: 'tools/feedback-record-cli.mjs',
  foldScope: 'tools/fold-scope-cli.mjs',
  specCheck: 'tools/spec-check-cli.mjs',
  robustnessBrief: 'tools/robustness-brief.mjs',
  command: 'tools/procedures/cli.mjs',
});
const kitRoot = resolve(import.meta.dirname, KIT_ROOT_FROM_MODULE);
const canonFolder = dirname(PROCEDURES_FRAGMENT_REL);
export const kitToolPaths = Object.freeze({
  ...Object.fromEntries(Object.entries(TOOL_LOCATIONS).map(([tool, location]) => [tool, join(kitRoot, location)])),
  kitRoot,
  relativeCommand: TOOL_LOCATIONS.command,
});
export const renderToolPath = (path) => isSeedablePathToken(path) ? path : shellQuoteArg(path);
export const composeLocationLines = (toolPaths, engineFolder) => [
  `\`<kit>\` below is \`${escapeForDisplay(toolPaths.kitRoot)}\`; a linked file such as \`planning.md\` stands in \`${escapeForDisplay(engineFolder)}/${canonFolder}\`.`,
];
