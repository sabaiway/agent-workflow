import { isReadyMember } from '../../review-roster-resolve.mjs';
import { FEEDBACK_TRIAGE, EPIC, PLAN_AUTHORING, agyReview } from '../activities.mjs';
import { composePlanOperand, composeDiscoveryCaveat } from '../plans.mjs';

const GROUNDING_HEADER = 'Grounding pre-step (agy is dispatched — assemble the verified facts BEFORE the review; grounding/cli.mjs slices verbatim, judgment additions stay yours):';

const GROUNDING_FACTS_OUT = '/tmp/review-facts.md';
const PLAN_PLACEHOLDER = '<path>';
const planReviewForm = `${agyReview} plan <spec-review-file>`;
const codeReviewForm = `${agyReview} code`;
const NO_PLAN_ACTION = 'substitute the plan file you are reviewing against, or drop --plan for constraints+autonomy facts.';
export const composeGroundingStep = ({ activity, slots, listing, toolPaths }) => {
  if (activity === FEEDBACK_TRIAGE || activity === EPIC) return [];
  if (!slots.some((slot) => (slot.backends ?? []).includes(agyReview)
    || slot.roster?.some((row) => row.member === agyReview && isReadyMember(row)))) return [];
  const operand = composePlanOperand(listing, PLAN_PLACEHOLDER);
  const reviewForm = activity === PLAN_AUTHORING ? planReviewForm : codeReviewForm;
  return [
    GROUNDING_HEADER,
    `  run:  node "${toolPaths.grounding}" --constraints --autonomy --rules --plan ${operand} --out ${GROUNDING_FACTS_OUT}`,
    `  then: ${reviewForm} --facts @${GROUNDING_FACTS_OUT}`,
    ...composeDiscoveryCaveat(listing, NO_PLAN_ACTION),
  ];
};
