import { isSwitchSlot } from '../recipes.mjs';
import { AUTHOR_ROLE, slotRole, dispatchForm, parallelLine } from '../carriers.mjs';
import { CONFIG_REL } from '../orchestration-config.mjs';
import { isEpicLensReview, reviewSlot, executeSlot } from './activities.mjs';
import { resolveEffectiveCarrier, composeSlotWarnings, composeContractLines } from './dispatch/index.mjs';
import { composeRulesBrief, composeReviewLoop, composeFeedbackTriage, composeGroundingStep, composeReadersSweep } from './review/index.mjs';
import { composeFindingScope, composeSpecCheck, composeRobustnessBrief, composeFoldLane } from './execution/index.mjs';
import { composeAutonomy, costLaneLines, composeFlowHalves, composeDeclaredPractice } from './session/index.mjs';
import { composeLocationLines } from './tool-paths.mjs';

const SOURCE_LABELS = Object.freeze({ default: 'computed default', config: `from ${CONFIG_REL}`, override: 'from --override' });
const LINE_END = '\n';
const SLOT_DETAIL_INDENT = '      ';
const COST_LANES = 'costLanes';
const JSON_INDENT = 2;
const BACKEND_SEPARATOR = ' + ';
const BACKEND_ARROW = ' → ';
const EVERY_BACKEND_LEAD = 'run every backend every round: ';
const EPIC_LENS_LABEL = `${BACKEND_ARROW}the lens review: one review-lens read of the rendered brief; epic.review dispatches no bridge`;
const EMPTY_TEXT = '';
const BLANK_LINE = '';
const SLOT_INDENT = '  ';
const SOURCE_SEPARATOR = ' — ';
const REASON_MARK = '↳ ';
const WARNINGS_HEADING = 'warnings:';
const WARNING_MARK = '  ⚠ ';
const formatRecipesHeading = (activity) => `resolved recipes for "${activity}" (read-only — the orchestrator runs the recipe via the bridge skills, the executor vehicle for carry or the author vehicle for author, and owns any commit; every other carrier never commits):`;
const describeBackends = (backends, lensReview) => {
  if (lensReview) return EPIC_LENS_LABEL;
  const [firstBackend, ...otherBackends] = backends ?? [];
  if (firstBackend === undefined) return EMPTY_TEXT;
  if (otherBackends.length) return `${BACKEND_ARROW}${EVERY_BACKEND_LEAD}${backends.join(BACKEND_SEPARATOR)}`;
  return `${BACKEND_ARROW}${firstBackend}`;
};
const describeSlot = (slot, { activity, carrier }) => {
  if (isSwitchSlot(slot.slotType)) return `${SLOT_INDENT}${parallelLine({ value: slot.recipe, carrier })}${SOURCE_SEPARATOR}${SOURCE_LABELS[slot.source]}`;
  const degradedNote = slot.degradedFrom ? ` (requested ${slot.degradedFrom} → degraded)` : EMPTY_TEXT;
  return `${SLOT_INDENT}${slot.slot}: ${slot.recipe}${SOURCE_SEPARATOR}${SOURCE_LABELS[slot.source]}${degradedNote}${describeBackends(slot.backends, isEpicLensReview(activity, slot.slot))}`;
};
const buildSlot = (slot, { activity, carrier, blocks, contractLines }) => {
  const formLines = slot.vehicles.flatMap((vehicle) => dispatchForm({ activity, slot: slot.slot, state: vehicle.state }));
  const lines = [
    describeSlot(slot, { activity, carrier }),
    ...(slot.reason ? [`${SLOT_DETAIL_INDENT}${REASON_MARK}${slot.reason}`] : []),
    ...(slot.slot === reviewSlot ? blocks.feedbackTriage : []),
    ...formLines.map((line) => `${SLOT_DETAIL_INDENT}${line}`),
    ...contractLines,
    ...(slot.slot === executeSlot && blocks.foldLane.length ? [BLANK_LINE, ...blocks.foldLane] : []),
  ];
  const fields = {
    recipe: slot.recipe, source: slot.source, degradedFrom: slot.degradedFrom, reason: slot.reason, backends: slot.backends, contracts: slot.contracts,
    ...(slot.roster ? { roster: slot.roster } : {}),
    ...(slotRole(activity, slot.slot) === AUTHOR_ROLE && formLines.length ? { dispatchForm: formLines } : {}),
  };
  return { name: slot.slot, lines, fields };
};
export const composeBlocks = (inputs) => {
  const { activity, section, configSource, slots, flowState, config, autonomy, warnings, declaration, toolPaths, engineFolder } = inputs;
  const flowHalves = composeFlowHalves(config?.flow, flowState);
  const blocks = {
    rulesBrief: composeRulesBrief(inputs),
    reviewLoop: composeReviewLoop(inputs),
    readersSweep: composeReadersSweep(inputs),
    groundingPreStep: composeGroundingStep(inputs),
    feedbackTriage: composeFeedbackTriage(inputs),
    costLanes: costLaneLines,
    foldScope: composeFindingScope(inputs),
    specCheck: composeSpecCheck(inputs),
    robustnessBrief: composeRobustnessBrief(inputs),
    foldLane: composeFoldLane(inputs),
    autonomy: composeAutonomy(activity, autonomy),
    declaredPractice: composeDeclaredPractice(declaration),
    ...(flowHalves === undefined ? {} : { flowHalves }),
  };
  const carrier = resolveEffectiveCarrier(slots);
  return {
    activity, locations: composeLocationLines(toolPaths, engineFolder), section, configSource, blocks,
    slots: slots.map((slot) => buildSlot(slot, { activity, carrier, blocks, contractLines: slot.contracts.flatMap((contract) => composeContractLines(contract)) })),
    warnings: [...warnings, ...composeSlotWarnings(inputs)],
  };
};
const HUMAN_ORDER = Object.freeze(['flowHalves', 'autonomy', 'readersSweep', 'groundingPreStep', 'rulesBrief', 'reviewLoop', 'foldScope', 'specCheck', 'robustnessBrief', COST_LANES, 'declaredPractice']);
export const renderHuman = ({ activity, locations, section, slots, blocks, warnings }) => [
  ...locations, BLANK_LINE,
  section, BLANK_LINE,
  formatRecipesHeading(activity),
  ...slots.flatMap((slot) => slot.lines),
  ...HUMAN_ORDER.flatMap((name) => blocks[name]?.length || name === COST_LANES ? [BLANK_LINE, ...blocks[name]] : []),
  ...(warnings.length ? [BLANK_LINE, WARNINGS_HEADING, ...warnings.map((warning) => `${WARNING_MARK}${warning}`)] : []),
].join(LINE_END);
export const renderJson = ({ activity, locations, section, slots, blocks, configSource, warnings }) => JSON.stringify({
  activity, locations, section,
  slots: Object.fromEntries(slots.map((slot) => [slot.name, slot.fields])),
  ...blocks, configSource, warnings,
}, null, JSON_INDENT);
