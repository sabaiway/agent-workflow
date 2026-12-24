import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AGY_REVIEW, AUTHORING, CODEX_REVIEW, EXECUTION, REVIEW_SLOT } from '../harness.test.mjs';
import { composeGroundingStep } from './index.mjs';

const TOOL_PATHS = Object.freeze({ grounding: '/fixture kit/tools/grounding/cli.mjs' });
const COUNCIL_SLOTS = Object.freeze([{ slot: REVIEW_SLOT, recipe: 'council', backends: [CODEX_REVIEW, AGY_REVIEW] }]);
const LISTED = 'listed';
const PLAN_NAME = 'my-feature.md';
const HEADER = 'Grounding pre-step (agy is dispatched — assemble the verified facts BEFORE the review; grounding/cli.mjs slices verbatim, judgment additions stay yours):';
const FACTS_COMMAND = '  run:  node "/fixture kit/tools/grounding/cli.mjs" --constraints --autonomy --rules --plan ';
const FACTS_OUTPUT = ' --out /tmp/review-facts.md';
const SPEC_REVIEW_LINE = '  then: agy-review plan <spec-review-file> --facts @/tmp/review-facts.md';
const CODE_REVIEW_LINE = '  then: agy-review code --facts @/tmp/review-facts.md';
const NO_PLAN_CAVEAT = '  ↳ plan discovery: no plan in flight under docs/plans — substitute the plan file you are reviewing against, or drop --plan for constraints+autonomy facts.';
const REFUSED_NAME_CAVEAT = '  ↳ plan discovery: the plan in flight a\\u000ab.md carries a character that either a review receipt or a rendered command cannot carry — --plan stays a placeholder; rename the plan.';

const composeStep = (activity, plans) => composeGroundingStep({ activity, slots: COUNCIL_SLOTS, listing: { state: LISTED, plans }, toolPaths: TOOL_PATHS });

const SPEC_REVIEW_CASES = [
  { name: 'no plan in flight: the spec review file, beside the placeholder and its caveat', plans: [], expectedLines: [HEADER, `${FACTS_COMMAND}<path>${FACTS_OUTPUT}`, SPEC_REVIEW_LINE, NO_PLAN_CAVEAT] },
  { name: 'one plan in flight: the plan feeds the facts and is never the reviewed file', plans: [PLAN_NAME], expectedLines: [HEADER, `${FACTS_COMMAND}docs/plans/my-feature.md${FACTS_OUTPUT}`, SPEC_REVIEW_LINE] },
];
describe('spec:story-flow/S32 the agy review plan-authoring renders is of the spec review file', () => {
  for (const { name, plans, expectedLines } of SPEC_REVIEW_CASES) {
    it(name, () => assert.deepEqual(composeStep(AUTHORING, plans), expectedLines));
  }
});

const PLAN_NAME_CASES = [
  { name: 'a command substitution stays inert', plan: 'a$(x).md', operand: "'docs/plans/a$(x).md'" },
  { name: 'a backtick stays inert', plan: 'a`b.md', operand: "'docs/plans/a`b.md'" },
  { name: 'a double quote, which a review receipt refuses, still fills the operand', plan: 'a"b.md', operand: "'docs/plans/a\"b.md'" },
  { name: 'a backslash, which a review receipt refuses, still fills the operand', plan: 'a\\b.md', operand: "'docs/plans/a\\b.md'" },
  { name: 'a line break keeps the placeholder and is named escaped', plan: 'a\nb.md', operand: '<path>', caveats: [REFUSED_NAME_CAVEAT] },
];
describe('the plan name in the --plan operand of the grounding pre-step', () => {
  for (const { name, plan, operand, caveats = [] } of PLAN_NAME_CASES) {
    it(name, () => assert.deepEqual(composeStep(EXECUTION, [plan]), [HEADER, `${FACTS_COMMAND}${operand}${FACTS_OUTPUT}`, CODE_REVIEW_LINE, ...caveats]));
  }
});
