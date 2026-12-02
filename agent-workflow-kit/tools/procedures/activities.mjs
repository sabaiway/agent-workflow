import { SLOT_RECIPES } from '../recipes.mjs';

export const soloRecipe = 'solo';
export const PLAN_AUTHORING = 'plan-authoring';
export const PLAN_EXECUTION = 'plan-execution';
export const FEEDBACK_TRIAGE = 'feedback-triage';
export const EPIC = 'epic';
export const TASK = 'task';
export const reviewSlot = 'review';
export const executeSlot = 'execute';
export const codexReview = 'codex-review';
export const agyReview = 'agy-review';
export const reviewRecipes = Object.freeze(SLOT_RECIPES.review.filter((recipe) => recipe !== soloRecipe));
export const isEpicLensReview = (activity, slot) => activity === EPIC && slot === reviewSlot;
