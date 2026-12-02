import { REVIEW_CMD_ALIASES } from '../../carriers.mjs';
import { wrapperCmdFor } from '../../detect-backends.mjs';
import { resolveActivityRecipe } from '../../recipes.mjs';
import { PLAN_EXECUTION, TASK, codexReview, executeSlot } from '../activities.mjs';

const DELEGATED = 'delegated';
const foldLaneLine = `Fold lane (execute = delegated) — a fold of code a bridge wrote resumes that run's session: ${wrapperCmdFor(REVIEW_CMD_ALIASES[codexReview].backend, executeSlot)} --resume <session id> --nonce <n> <prompt file>, the session id read from the sessionId of the run's exec receipt, with a new prompt carrying the aw-plan-approval block and a fresh nonce; the orchestrator may make the fold itself.`;
export const composeFoldLane = ({ activity, slots, config, detection }) => {
  if (![PLAN_EXECUTION, TASK].includes(activity)) return [];
  const executeRecipe = slots.find((slot) => slot.slot === executeSlot)?.recipe;
  const taskRecipe = activity === PLAN_EXECUTION ? resolveActivityRecipe({ config: config ?? {}, readiness: detection, activity: TASK, slot: executeSlot }).recipe : undefined;
  if (![executeRecipe, taskRecipe].includes(DELEGATED)) return [];
  return [foldLaneLine];
};
