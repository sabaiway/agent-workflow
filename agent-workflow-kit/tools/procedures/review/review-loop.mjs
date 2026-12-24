import { EPIC, PLAN_EXECUTION, reviewRecipes } from '../activities.mjs';
import { FLOW_STATES } from '../session/index.mjs';

const REVIEW_LOOP_HEADER = 'Review-loop economics (procedures.md Fold + loop · orchestration.md §4) — the review this recipe runs:';
const FOLD_LIKE_ANY_OTHER = " is a fold like any other, through the fold ask and its raiser's re-read";
const ASK_PER_SET_OF_FOLDS = ' in ONE ask per set of folds proposed then,';
const NEVER_TO_THE_MAINTAINER = ', never taken to the maintainer.';
const THIN_PLAN_LINE = '  • Route an all-mechanics/CI or prose-only artifact to a thin plan + diff-review; run a self-consistency read before every re-review.';
const DIVERGENCE_LINE = `  • Backend divergence (one backend grounded-ships while another keeps revising mechanics) IS the crossover stop: resolving it at altitude${FOLD_LIKE_ANY_OTHER}.`;

const ROUND_EVIDENCE_RULE = '  • Each round MUST emit {round N · finding-origin tally (first-draft / fold-induced / mechanics) · per-backend verdict}';
const ROUND_EVIDENCE_CROSSOVER = ' so the crossover is a computed signal';
const ROUND_EVIDENCE_SOURCE = ": the verdicts read from the round's receipts and each lens member's answer.";
const INSTRUMENT_LINE = "  • The computed instrument for THIS loop: a test a code fold adds or changes shows the proof the code rules' Tests section sets for its kind, and a fix that changes checked behaviour is run red before the fix, the session record naming that run; an unavailable backend gets an explicit core-evidence degrade record, never a silent skip; then stage everything, run the reviews on the STAGED tree, and mint the ONE receipt with run-gates --final; the commit is gated by commit-guard --check (the D13 ordering: any edit after the final run re-stales it); read the loop state statelessly with core-evidence summary.";

const ASK_LEAD = '  • Before every fold of a finding raised by a review member (a bridge backend or a placed lens): after the round, ASK each member that raised a finding in ONE ask per round';
const ASK_COUNT_AFTER_THE_LAST_ROUND = `, or after the last round of a spec review${ASK_PER_SET_OF_FOLDS}`;
const WAIT_AND_READ = 'WAIT for a usable answer or its recorded failure, READ, then';
const ASK_PAYLOAD = ` carrying all of its findings with their proposed folds, whether each fold solves its finding and adds no new problem; ${WAIT_AND_READ} edit only as accepted or corrected`;
const ASK_ROUTE_FOR_A_HELD_FINDING = ", or by step 5's route for a finding still held";
const ASK_FORMS = ' — agy: agy-review --continue --decided @f --focus "Findings and proposed folds: <each finding with the decision it settles, its exact fold and every place the search found>. Does each proposed fold solve its finding and add no new problem? If a finding is the second case against the same check, reply with the replacement invariant, not an added case. Reply accept, or correct with exact replacement text, per fold."; codex: fresh codex-review plan <consult-brief> with the same payload written before the working tree changes; a placed lens: re-dispatch the same lens vehicle with the same payload. A self-review finding, or any finding when no review member ran, is folded directly — the exemption is the finding\'s ORIGIN, never the recipe word on the slot line.';
const ASK_SKIP = ' With no armed flow chain the ask is skipped in one case: every raiser of the findings a fold touches has already given or accepted that exact text; a yes given to one text does not cover a changed one.';
const ASK_HOME_AFTER_THE_LAST_ROUND = ' After the last round of a spec review plan-authoring step 5 governs every edit instead, that of a self-review finding included.';
const SPEC_REVIEW_ASK_LINE = ASK_LEAD + ASK_COUNT_AFTER_THE_LAST_ROUND + ASK_PAYLOAD + ASK_FORMS + ASK_HOME_AFTER_THE_LAST_ROUND;
const DIFF_REVIEW_ASK_LINE = ASK_LEAD + ASK_PAYLOAD + ASK_ROUTE_FOR_A_HELD_FINDING + ASK_FORMS;
const ARMED_ASK_LINE = '  • ARMED pre-fold sequence for a bridge-raised finding: the round is open → dispatch that bridge\'s consult with a nonce → WAIT and READ → fold accepted or corrected → flow-writer consult-attestation <planId> --backend <id> --nonce <n> --proposed-fix-digest <the-sha256-of-the-fold-text> → then edit. A lens-raised finding re-dispatches the lens without a nonce, WAIT and READ, then edit as accepted or corrected — it mints no manifest and no attestation — only its per-round participation rides its internal-attestation.';

const CAP_LINE = `  • Cap architecture review at ≤2 rounds, with no third round: raising a surviving blocker or major to an acceptance invariant or handing its mechanics to the diff review${FOLD_LIKE_ANY_OTHER}; never by exhausting the strictest backend.`;
const RE_READ_LINE = "  • Round two gives every member the folded artifact whole, the decided register (each round-one finding with its disposition: the fold, the debt row, the reason it was declined, or that it is still open) and each fold's diff; a fold of the last round is re-read by the member that raised it; after the last round nothing is folded unread.";
const STILL_OPEN_LINE = `  • What is still open after the last round of a spec review is settled as plan-authoring step 5 states${NEVER_TO_THE_MAINTAINER}`;

const FIRST_READ_LINE = '  • The first read: each member reads the whole staged diff once, with every first-level file whole, and is asked for every break, not the worst. A finding quotes the broken rule, contract sentence or promise with the breaking text at file:line, or gives the input and the wrong outcome; anything else is no finding.';
const RE_CHECK_LINE = '  • The re-check: when the staged tree moves, or a rule or plan amendment it is judged by changes, every member, the lens included, reads, with the decided register, the diff from the tree it last judged to the staged tree and what that diff breaks elsewhere, what a changed rule or amendment governs, and a file whole again only where step 5 names it; a bridge makes it as one fresh grounded code-mode run, whose receipt binds the moved tree.';
const SECOND_FINDING_LINE = '  • A second finding on one fix, whichever member raises it: never patch that fix again; settle the missing decision, state the whole broken invariant and replace the fix so that it holds against every finding raised on it so far; a part the change does not need is taken out instead; where no replacement holds, the part is taken out or the work stops with the finding open.';
const END_LINE = '  • The end: the review ends when every member the recipe names has shipped the current tree or carries a degrade record the commit gate admits for that tree, no finding is open and what the commit gate requires of that tree is met.';

const EPIC_LENS_LINES = Object.freeze([
  'Review loop (procedures.md epic · the lens review) — whatever epic.review resolves to, no bridge run is spent on an epic:',
  '  • One review-lens read per round over the brief epic-shape-cli --review-brief <epic> renders, never the file; where no lens gives any answer over it, the review closes with a stated degrade the maintainer weighs at the go.',
  `  • Before every fold of a finding the lens raised: ASK it in ONE ask per round, or after the last round${ASK_PER_SET_OF_FOLDS} carrying all of its findings with their proposed folds (a re-dispatch of the same lens vehicle), ${WAIT_AND_READ} fold only as accepted or corrected, or, after the last round, as the epic's step 5 settles it, through epic-shape-cli --fold, at concept altitude.`,
  `  • At most two rounds: what is open after the last is settled as the epic's step 5 states${NEVER_TO_THE_MAINTAINER}`,
]);

const SPEC_REVIEW_LINES = Object.freeze([
  REVIEW_LOOP_HEADER,
  SPEC_REVIEW_ASK_LINE,
  CAP_LINE,
  RE_READ_LINE,
  STILL_OPEN_LINE,
  DIVERGENCE_LINE,
  THIN_PLAN_LINE,
  ROUND_EVIDENCE_RULE + ROUND_EVIDENCE_CROSSOVER + ROUND_EVIDENCE_SOURCE,
]);
const DIFF_REVIEW_TAIL_LINES = Object.freeze([
  FIRST_READ_LINE,
  RE_CHECK_LINE,
  SECOND_FINDING_LINE,
  END_LINE,
  THIN_PLAN_LINE,
  ROUND_EVIDENCE_RULE + ROUND_EVIDENCE_SOURCE,
  INSTRUMENT_LINE,
]);

const composeDiffReviewAskLines = (flowState) => {
  if (flowState?.state === FLOW_STATES.armed) return [DIFF_REVIEW_ASK_LINE, ARMED_ASK_LINE];
  if (flowState?.state === FLOW_STATES.broken) return [DIFF_REVIEW_ASK_LINE];
  return [DIFF_REVIEW_ASK_LINE + ASK_SKIP];
};

export const composeReviewLoop = ({ slots, activity, flowState }) => {
  if (activity === EPIC) return EPIC_LENS_LINES;
  if (!slots.some((slot) => slot.roster != null || reviewRecipes.includes(slot.recipe) || reviewRecipes.includes(slot.degradedFrom))) return [];
  if (activity !== PLAN_EXECUTION) return SPEC_REVIEW_LINES;
  return [REVIEW_LOOP_HEADER, ...composeDiffReviewAskLines(flowState), ...DIFF_REVIEW_TAIL_LINES];
};
