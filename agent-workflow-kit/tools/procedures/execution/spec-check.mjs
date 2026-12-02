import { PLANS_REL } from '../../plan-files.mjs';
import { shellQuoteArg } from '../../repo-lex.mjs';
import { PLAN_EXECUTION } from '../activities.mjs';

const SPEC_STORE_HEADER = 'Spec store (the feature-spec layer) — state what this session changed, then let the checker judge the store against it:';

const specOperationsRegister = `${PLANS_REL}/spec-ops.list`;
export const composeSpecCheck = ({ activity, toolPaths }) => {
  if (activity !== PLAN_EXECUTION) return [];
  return [
    SPEC_STORE_HEADER,
    `  • node ${shellQuoteArg(toolPaths.specCheck)} --ops-file ${shellQuoteArg(specOperationsRegister)}   (or --op '<add|modify|remove>=docs/ai/specs/<slug>.md', repeatable; rename=<old>:<new>)`,
    `  • node ${shellQuoteArg(toolPaths.specCheck)} --all — the whole store instead: unlisted child vs orphan, acyclicity, store-wide slug uniqueness, module overlap.`,
    `  • ${specOperationsRegister} is SESSION SCRATCH: this session writes it, the plan's Cleanup deletes it. It is never defaulted — an unnamed register would attest a post-state nobody declared. Advisory: nothing records that it ran.`,
  ];
};
