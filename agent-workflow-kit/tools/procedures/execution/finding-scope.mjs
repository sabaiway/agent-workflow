import { QUEUE } from '../../../references/scripts/shared/index.mjs';
import { shellQuoteArg } from '../../repo-lex.mjs';
import { PLAN_EXECUTION } from '../activities.mjs';
import { composePlanOperand, composeRefusedPlanCaveat, PLAN_FILE_PLACEHOLDER } from '../plans.mjs';

const FINDING_SCOPE_HEADER = 'Finding scope (procedures.md plan-execution step 5) — the rule is the section above; this is the checker it names:';

export const composeFindingScope = ({ activity, config, listing, toolPaths }) => {
  if (activity !== PLAN_EXECUTION) return [];
  const declared = config?.flow?.debtQueue;
  const queue = declared ?? QUEUE;
  const plan = composePlanOperand(listing, shellQuoteArg(PLAN_FILE_PLACEHOLDER));
  return [
    FINDING_SCOPE_HEADER,
    `  • node ${shellQuoteArg(toolPaths.foldScope)} --class '<in-scope|new-invariant|blocking>' --claim '<the invariant>' --plan ${plan} --queue ${shellQuoteArg(queue)}`,
    `  • --queue is ${declared ? `${declared}, the declared flow.debtQueue` : `${queue}, the planning lifecycle queue (no flow.debtQueue is declared)`}. Advisory: nothing records that it ran, so a skipped or late call is indistinguishable from a pre-edit declaration.`,
    ...composeRefusedPlanCaveat(listing),
  ];
};
