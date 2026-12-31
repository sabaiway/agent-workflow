import { JSON_FLAG, LINE_END, WARNING_PREFIX } from './harness.test.mjs';

// The human render and the JSON render, each by the flags that ask for it.
export const RENDER_FLAGS = [[], [JSON_FLAG]];
export const JSON_INDENT = 2;
export const collectWarnings = (stdout) => stdout.split(LINE_END).filter((line) => line.startsWith(WARNING_PREFIX));
export const EXPECTED_LOCATIONS_LINE = '`<kit>` below is `<kit>`; a linked file such as `planning.md` stands in `<engine>/references`.';
const ENGINE_FOLDER_PLACE = '<engine>';
const FOLDER_PLACES = /(?<=is `)<kit>|<engine>/gu;
export const composeExpectedLocationsLine = ({ kitFolder, engineFolder }) => EXPECTED_LOCATIONS_LINE
  .replace(FOLDER_PLACES, (place) => (place === ENGINE_FOLDER_PLACE ? engineFolder : kitFolder));

const LOOP_HEADING = 'Review-loop economics (procedures.md Fold + loop · orchestration.md §4) — the review this recipe runs:';
const THIN_PLAN_LINE = '  • Route an all-mechanics/CI or prose-only artifact to a thin plan + diff-review; run a self-consistency read before every re-review.';
const ROUND_EMISSION_LEAD = '  • Each round MUST emit {round N · finding-origin tally (first-draft / fold-induced / mechanics) · per-backend verdict}';
const ROUND_EMISSION_SOURCE = ": the verdicts read from the round's receipts and each lens member's answer.";
const FOLD_LIKE_ANY_OTHER = " is a fold like any other, through the fold ask and its raiser's re-read";

const ASK_LEAD = '  • Before every fold of a finding raised by a review member (a bridge backend or a placed lens): after the round, ASK each member that raised a finding in ONE ask per round';
const ASK_COUNT_AFTER_THE_LAST_ROUND = ', or after the last round of a spec review in ONE ask per set of folds proposed then,';
const WAIT_AND_READ = 'WAIT for a usable answer or its recorded failure, READ, then';
const ASK_PAYLOAD = ` carrying all of its findings with their proposed folds, whether each fold solves its finding and adds no new problem; ${WAIT_AND_READ} edit only as accepted or corrected`;
const ASK_ROUTE_FOR_A_HELD_FINDING = ", or by step 5's route for a finding still held";
const ASK_FORMS = ' — agy: agy-review --continue --decided @f --focus "Findings and proposed folds: <each finding with the decision it settles, its exact fold and every place the search found>. '
  + 'Does each proposed fold solve its finding and add no new problem? If a finding is the second case against the same check, reply with the replacement invariant, not an added case. '
  + 'Reply accept, or correct with exact replacement text, per fold."; codex: fresh codex-review plan <consult-brief> with the same payload written before the working tree changes; a placed lens: re-dispatch the same lens vehicle with the same payload. '
  + "A self-review finding, or any finding when no review member ran, is folded directly — the exemption is the finding's ORIGIN, never the recipe word on the slot line.";
const ASK_HOME_AFTER_THE_LAST_ROUND = ' After the last round of a spec review plan-authoring step 5 governs every edit instead, that of a self-review finding included.';
const DIFF_REVIEW_ASK_LINE = ASK_LEAD + ASK_PAYLOAD + ASK_ROUTE_FOR_A_HELD_FINDING + ASK_FORMS;
const ASK_SKIP = ' With no armed flow chain the ask is skipped in one case: every raiser of the findings a fold touches has already given or accepted that exact text; a yes given to one text does not cover a changed one.';
const ARMED_ASK_LINE = '  • ARMED pre-fold sequence for a bridge-raised finding: the round is open → dispatch that bridge\'s consult with a nonce → WAIT and READ → fold accepted or corrected → flow-writer consult-attestation <planId> --backend <id> --nonce <n> --proposed-fix-digest <the-sha256-of-the-fold-text> → then edit. '
  + 'A lens-raised finding re-dispatches the lens without a nonce, WAIT and READ, then edit as accepted or corrected — it mints no manifest and no attestation — only its per-round participation rides its internal-attestation.';

const DIFF_REVIEW_TAIL = Object.freeze([
  '  • The first read: each member reads the whole staged diff once, with every first-level file whole, and is asked for every break, not the worst. A finding quotes the broken rule, contract sentence or promise with the breaking text at file:line, or gives the input and the wrong outcome; anything else is no finding.',
  '  • The re-check: when the staged tree moves, or a rule or plan amendment it is judged by changes, every member, the lens included, reads, with the decided register, the diff from the tree it last judged to the staged tree and what that diff breaks elsewhere, what a changed rule or amendment governs, and a file whole again only where step 5 names it; a bridge makes it as one fresh grounded code-mode run, whose receipt binds the moved tree.',
  '  • A second finding on one fix, whichever member raises it: never patch that fix again; settle the missing decision, state the whole broken invariant and replace the fix so that it holds against every finding raised on it so far; a part the change does not need is taken out instead; where no replacement holds, the part is taken out or the work stops with the finding open.',
  '  • The end: the review ends when every member the recipe names has shipped the current tree or carries a degrade record the commit gate admits for that tree, no finding is open and what the commit gate requires of that tree is met.',
  THIN_PLAN_LINE,
  ROUND_EMISSION_LEAD + ROUND_EMISSION_SOURCE,
  "  • The computed instrument for THIS loop: a test a code fold adds or changes shows the proof the code rules' Tests section sets for its kind, and a fix that changes checked behaviour is run red before the fix, the session record naming that run; an unavailable backend gets an explicit core-evidence degrade record, never a silent skip; "
  + 'then stage everything, run the reviews on the STAGED tree, and mint the ONE receipt with run-gates --final; the commit is gated by commit-guard --check (the D13 ordering: any edit after the final run re-stales it); read the loop state statelessly with core-evidence summary.',
]);

export const EXPECTED_DIFF_REVIEW_LINES = Object.freeze({
  unarmed: Object.freeze([LOOP_HEADING, DIFF_REVIEW_ASK_LINE + ASK_SKIP, ...DIFF_REVIEW_TAIL]),
  broken: Object.freeze([LOOP_HEADING, DIFF_REVIEW_ASK_LINE, ...DIFF_REVIEW_TAIL]),
  armed: Object.freeze([LOOP_HEADING, DIFF_REVIEW_ASK_LINE, ARMED_ASK_LINE, ...DIFF_REVIEW_TAIL]),
});

export const EXPECTED_SPEC_REVIEW_LINES = Object.freeze([
  LOOP_HEADING,
  ASK_LEAD + ASK_COUNT_AFTER_THE_LAST_ROUND + ASK_PAYLOAD + ASK_FORMS + ASK_HOME_AFTER_THE_LAST_ROUND,
  `  • Cap architecture review at ≤2 rounds, with no third round: raising a surviving blocker or major to an acceptance invariant or handing its mechanics to the diff review${FOLD_LIKE_ANY_OTHER}; never by exhausting the strictest backend.`,
  "  • Round two gives every member the folded artifact whole, the decided register (each round-one finding with its disposition: the fold, the debt row, the reason it was declined, or that it is still open) and each fold's diff; a fold of the last round is re-read by the member that raised it; after the last round nothing is folded unread.",
  '  • What is still open after the last round of a spec review is settled as plan-authoring step 5 states, never taken to the maintainer.',
  `  • Backend divergence (one backend grounded-ships while another keeps revising mechanics) IS the crossover stop: resolving it at altitude${FOLD_LIKE_ANY_OTHER}.`,
  THIN_PLAN_LINE,
  `${ROUND_EMISSION_LEAD} so the crossover is a computed signal${ROUND_EMISSION_SOURCE}`,
]);

export const EXPECTED_EPIC_REVIEW_LINES = Object.freeze([
  'Review loop (procedures.md epic · the lens review) — whatever epic.review resolves to, no bridge run is spent on an epic:',
  '  • One review-lens read per round over the brief epic-shape-cli --review-brief <epic> renders, never the file; where no lens gives any answer over it, the review closes with a stated degrade the maintainer weighs at the go.',
  `  • Before every fold of a finding the lens raised: ASK it in ONE ask per round, or after the last round in ONE ask per set of folds proposed then, carrying all of its findings with their proposed folds (a re-dispatch of the same lens vehicle), ${WAIT_AND_READ} fold only as accepted or corrected, or, after the last round, as the epic's step 5 settles it, through epic-shape-cli --fold, at concept altitude.`,
  "  • At most two rounds: what is open after the last is settled as the epic's step 5 states, never taken to the maintainer.",
]);

export const EXPECTED_RULES_BRIEF = Object.freeze([
  'Rules brief — review of touched files:',
  '  • Every reviewer receives each existing first-level file whole, through its own read or in its brief, in the diff review at its first read and again only where plan-execution step 5 names it, and judges it against the effective rules files of the touched-file rule.',
  '  • A file not yet created is judged in the spec review by its proposed contract. An unavailable required read must be stated, never reported as done. The orchestrator reads the files when no member runs.',
  '  • Self-review at the end of the tests and code sessions reads every first-level file whole, using the read-only lens where restricted-tool vehicles exist, otherwise by the orchestrator, with findings by file and line. A model read is no gate.',
  "  • A project-rule break in a first-level file, including a break of a rule of the code rules' Tests section, is a major, whatever the member's severity, section, verdict or receipt; fold it unless it carries a reason in one of three forms: the rule does not apply, and why; a named fact blocks it; the user decided it, by the plan approval's yes over that named part. Judge a dependent file only on its unavoidable edit.",
  "  • For every test the story adds, changes or deletes, counted from the story's base (not the diff review's own base), ask which break only it catches, compared with which neighbour by file and line, and whether it is the cheapest form the code rules' Tests section allows. "
  + "A changed or deleted test is asked per old assertion, never by one answer for the whole test: each old assertion it touched is accounted for as the code rules' Tests section states. Answers list only the breaks found, each with its file and line and the fix; in the spec review the question reads each scenario and test row of the ledger.",
  "  • Copy each touched test file's time from the last test report the unit-tests gate wrote, naming the run that wrote it. State whether the file changed since that run, or whether that cannot be told; mark a time whose run cannot be named unreliable. State a missing time, never fill it by an extra run. A time is a signal to read a file, never a finding alone.",
  '  • In the codex focus text and the lens brief, name the rules files. For a reviewer without file access, run node "<kit>/tools/grounding/cli.mjs" --rules to supply their paths and content.',
]);
