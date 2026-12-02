import { PLAN_EXECUTION } from '../activities.mjs';
import { renderToolPath } from '../tool-paths.mjs';
import { composePlanOperand, composeDiscoveryCaveat, PLAN_FILE_PLACEHOLDER } from '../plans.mjs';

const ROBUSTNESS_HEADER = 'Robustness brief (every tagged ledger row) — generate the concrete literals before dispatch:';

const NO_PLAN_ACTION = 'populate --plan with the plan in flight.';
export const composeRobustnessBrief = ({ activity, listing, toolPaths }) => {
  if (activity !== PLAN_EXECUTION) return [];
  const operand = composePlanOperand(listing, PLAN_FILE_PLACEHOLDER);
  return [
    ROBUSTNESS_HEADER,
    `  • node ${renderToolPath(toolPaths.robustnessBrief)} --plan ${operand}`,
    ...composeDiscoveryCaveat(listing, NO_PLAN_ACTION),
  ];
};
