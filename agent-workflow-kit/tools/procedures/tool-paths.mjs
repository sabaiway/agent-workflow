import { resolve, join } from 'node:path';
import { KIT_GROUNDING_TOOL } from '../bridge-sandbox-recipe.mjs';
import { isSeedablePathToken, shellQuoteArg } from '../repo-lex.mjs';
const kitRoot = resolve(import.meta.dirname, '../..');
const relativeCommand = 'tools/procedures/cli.mjs';
export const kitToolPaths = Object.freeze({
  grounding: join(kitRoot, KIT_GROUNDING_TOOL),
  reviewRounds: join(kitRoot, 'tools/review-rounds-cli.mjs'),
  repoSearch: join(kitRoot, 'tools/repo-search.mjs'),
  feedbackRecord: join(kitRoot, 'tools/feedback-record-cli.mjs'),
  foldScope: join(kitRoot, 'tools/fold-scope-cli.mjs'),
  specCheck: join(kitRoot, 'tools/spec-check-cli.mjs'),
  robustnessBrief: join(kitRoot, 'tools/robustness-brief.mjs'),
  command: join(kitRoot, relativeCommand),
  relativeCommand,
});
export const renderToolPath = (path) => isSeedablePathToken(path) ? path : shellQuoteArg(path);
