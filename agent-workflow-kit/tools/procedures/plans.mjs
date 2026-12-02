import { PLANS_REL, plansInFlight, readPlanEntries } from '../plan-files.mjs';
import { isRenderableLine, shellQuoteArg, escapeForDisplay } from '../repo-lex.mjs';
import { describeFailure } from './failures.mjs';

const LISTED = 'listed';
const UNLISTED = 'unlisted';
export const PLAN_FILE_PLACEHOLDER = '<plan-file>';
const PLAN_FLAG = '--plan';
const PLAN_SEPARATOR = ', ';

export const listPlansInFlight = (workingDirectory, readEntries = readPlanEntries) => {
  try {
    const entries = readEntries(workingDirectory);
    return { state: LISTED, plans: plansInFlight(workingDirectory, () => entries) };
  } catch (error) {
    return { state: UNLISTED, failure: describeFailure(error) };
  }
};
export const composeListingWarnings = (listing) => listing.state === UNLISTED ? [`${PLANS_REL} listing failed: ${listing.failure}`] : [];
const hasRenderablePlan = (listing) => listing.state === LISTED && listing.plans.length === 1 && isRenderableLine(listing.plans[0]);
export const composePlanOperand = (listing, placeholder) =>
  hasRenderablePlan(listing) ? shellQuoteArg(`${PLANS_REL}/${listing.plans[0]}`) : placeholder;
export const composeRefusedPlanCaveat = (listing) => {
  if (listing.state === UNLISTED || listing.plans.length !== 1 || hasRenderablePlan(listing)) return [];
  const [plan] = listing.plans;
  return [`  ↳ plan discovery: the plan in flight ${escapeForDisplay(plan)} carries a character that either a review receipt or a rendered command cannot carry — ${PLAN_FLAG} stays a placeholder; rename the plan.`];
};
export const composeDiscoveryCaveat = (listing, noPlanAction) => {
  if (listing.state === UNLISTED) return [];
  const { plans } = listing;
  if (plans.length === 0) return [`  ↳ plan discovery: no plan in flight under ${PLANS_REL} — ${noPlanAction}`];
  if (plans.length > 1) return [`  ↳ plan discovery: ${plans.length} plans in flight under ${PLANS_REL} (${plans.map(escapeForDisplay).join(PLAN_SEPARATOR)}) — populate ${PLAN_FLAG} with the one under review.`];
  return composeRefusedPlanCaveat(listing);
};
