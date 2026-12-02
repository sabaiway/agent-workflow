import { isReadyMember, skippedLine } from '../../review-roster-resolve.mjs';
import { CONFIG_REL } from '../../orchestration-config.mjs';
import { FEEDBACK_TRIAGE, agyReview, codexReview, reviewRecipes, reviewSlot } from '../activities.mjs';
import { renderToolPath } from '../tool-paths.mjs';

const feedbackBridgeLines = Object.freeze({
  [codexReview]: `${codexReview} plan <record>`,
  [agyReview]: `${agyReview} plan <record> --facts @<facts>`,
});
const BRIDGE_KIND = 'bridge';
const FEEDBACK_LENS_LINE = 'the Agent tool, read-only, in the background — the brief carries <record> plus <facts>';
const mintsReceipts = (review) => review.roster == null
  ? (review.backends ?? []).length > 0 || reviewRecipes.includes(review.degradedFrom)
  : review.roster.some((row) => row.kind === BRIDGE_KIND);

const renderMember = (row) => {
  if (!isReadyMember(row)) return `  then: ${row.member} — ${skippedLine(row)}`;
  if (row.kind === BRIDGE_KIND) return `  then: ${feedbackBridgeLines[row.member]}`;
  return `  then: ${row.member} — ${FEEDBACK_LENS_LINE}`;
};
const roundRenderFactLine = `  ↳ the table judges the obligation review-rounds-cli resolves from ${CONFIG_REL} (S27) — the configured recipe, or the computed default for a silent slot — never this run's --override or a degraded recipe; it reads receipts only: a backend that did not run shows as missing (no receipts when none ran), and its degrade record is judged by review-state and core-evidence summary, not here.`;
const ROUND_RENDER_NO_BRIDGE_LINE = "  • Round render: a roster with no bridge mints no receipt, so review-rounds-cli cannot supply this round's verdicts — emit the finding-origin tally plus each lens member's verdict (or silent) directly.";

export const composeFeedbackTriage = ({ activity, slots, toolPaths }) => {
  if (activity !== FEEDBACK_TRIAGE) return [];
  const review = slots.find((slot) => slot.slot === reviewSlot);
  const members = review.roster == null
    ? review.backends.map((name) => `  then: ${feedbackBridgeLines[name]}`)
    : review.roster.map(renderMember);
  return [
    `  run:  node ${renderToolPath(toolPaths.feedbackRecord)} --check <record> --excerpts <facts>`,
    ...members,
    ...(mintsReceipts(review)
      ? [
          `  then: node ${renderToolPath(toolPaths.reviewRounds)} --artifact <record> --activity ${FEEDBACK_TRIAGE}`,
          roundRenderFactLine,
        ]
      : [ROUND_RENDER_NO_BRIDGE_LINE]),
  ];
};
