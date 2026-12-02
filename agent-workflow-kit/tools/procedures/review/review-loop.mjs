import { EPIC, PLAN_AUTHORING, PLAN_EXECUTION, reviewRecipes } from '../activities.mjs';

const REVIEW_LOOP_HEADER = 'Review-loop economics (procedures.md Fold + loop · orchestration.md §4) — the review this recipe runs:';
const DIVERGENCE_LINE = "  • Backend divergence (one backend grounded-ships while another keeps revising mechanics) IS the crossover stop: resolving it at altitude is a fold like any other, through the fold ask and its raiser's re-read.";
const THIN_PLAN_LINE = '  • Route an all-mechanics/CI or prose-only artifact to a thin plan + diff-review; run a self-consistency read before every re-review.';
const ROUND_EVIDENCE_LINE = "  • Each round MUST emit {round N · finding-origin tally (first-draft / fold-induced / mechanics) · per-backend verdict} so the crossover is a computed signal: the verdicts read from the round's receipts and each lens member's answer.";
const INSTRUMENT_LINE = "  • The computed instrument for THIS loop: a code fold is shown red by its test's run before the fix, the run named in the session record; an unavailable backend gets an explicit core-evidence degrade record, never a silent skip; then stage everything, run the reviews on the STAGED tree, and mint the ONE receipt with run-gates --final; the commit is gated by commit-guard --check (the D13 ordering: any edit after the final run re-stales it); read the loop state statelessly with core-evidence summary.";

const consultLine = '  • Before every fold of a finding raised by a review member (a bridge backend or a placed lens): after the round, ASK each member that raised a finding in ONE ask per round carrying all of its findings with their proposed folds, whether each fold solves its finding and adds no new problem; WAIT for its answer, READ it, then edit only as accepted or corrected — agy: agy-review --continue --decided @f --focus "Findings and proposed folds: <each finding with its exact fold>. Does each proposed fold solve its finding and add no new problem? If a finding is the second case against the same check, reply with the replacement invariant, not an added case. ' +
  'Reply accept, or correct with exact replacement text, per fold."; codex: fresh codex-review plan <consult-brief> with the same payload written before the working tree changes; a placed lens: re-dispatch the same lens vehicle with the same payload. A self-review finding, or any finding when no review member ran, is folded directly — the exemption is the finding\'s ORIGIN, never the recipe word on the slot line.';
const CAP_LINE = "  • Cap architecture review at ≤2 rounds, with no third round: a surviving blocker or major goes to one fold — raising it to an acceptance invariant or handing its mechanics to the diff review included — through the fold ask and its raiser's re-read, or to the maintainer, who cuts the clause or rules; never by exhausting the strictest backend.";
const RE_READ_LINE = "  • Round two gives every member the folded artifact whole, the decided register (each round-one finding with its disposition: the fold, the debt row, or the reason it was declined) and each fold's diff; a fold of the last round is re-read by the member that raised it, and one not accepted or whose re-read is not ship-class goes to the maintainer; after the last round nothing is folded unread.";
const RE_CHECK_LINE = "  • The re-check of a moved staged tree: when the staged tree moves after a member's last ship-class verdict (a fold of the last round, a tracked record edited, a version bumped), every member, the lens included, reads only the move with the decided register, the raiser of a folded finding judging its fold — one fresh grounded code-mode run per bridge, whose receipt binds the moved tree; a re-check that is not ship-class is never folded and re-checked again: a fold's finding goes to the maintainer, any other move is undone to the judged tree or put to the maintainer.";
const epicLensLines = Object.freeze([
  'Review loop (procedures.md epic · the lens review) — whatever epic.review resolves to, no bridge run is spent on an epic:',
  '  • One review-lens read per round over the brief epic-shape-cli --review-brief <epic> renders, never the file; where no lens can run, the review closes with a stated degrade the maintainer weighs at the go.',
  '  • Before every fold of a finding the lens raised: ASK it in ONE ask per round carrying all of its findings with their proposed folds (a re-dispatch of the same lens vehicle), WAIT, READ, then fold only as accepted or corrected, through epic-shape-cli --fold, at concept altitude.',
  '  • At most two rounds: a fold of the second round is re-read by the lens or goes to the maintainer with the go.',
]);
const ARMED_CONSULT_LINE = '  • ARMED pre-fold sequence for a bridge-raised finding: the round is open → dispatch that bridge\'s consult with a nonce → WAIT and READ → fold accepted or corrected → flow-writer consult-attestation <planId> --backend <id> --nonce <n> --proposed-fix-digest <the-sha256-of-the-fold-text> → then edit. A lens-raised finding re-dispatches the lens without a nonce, WAIT and READ, then edit as accepted or corrected — it mints no manifest and no attestation — only its per-round participation rides its internal-attestation.';
export const composeReviewLoop = ({ slots, activity, flowArmed, toolPaths }) => {
  if (activity === EPIC) return epicLensLines;
  if (!slots.some((slot) => slot.roster != null || reviewRecipes.includes(slot.recipe) || reviewRecipes.includes(slot.degradedFrom))) return [];
  return [
    REVIEW_LOOP_HEADER,
    ...([PLAN_AUTHORING, PLAN_EXECUTION].includes(activity) ? [`  • Every member's brief names the effective code rules files; name their paths in the codex focus text and the lens brief, and include their content for reviewers without file access. Run node "${toolPaths.grounding}" --rules to print the paths and content.`] : []),
    consultLine,
    ...(activity === PLAN_EXECUTION && flowArmed ? [ARMED_CONSULT_LINE] : []),
    CAP_LINE,
    RE_READ_LINE,
    ...(activity === PLAN_EXECUTION ? [RE_CHECK_LINE] : []),
    DIVERGENCE_LINE,
    THIN_PLAN_LINE,
    ROUND_EVIDENCE_LINE,
    ...(activity === PLAN_EXECUTION ? [INSTRUMENT_LINE] : []),
  ];
};
