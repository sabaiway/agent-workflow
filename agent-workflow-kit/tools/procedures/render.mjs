import { isSwitchSlot } from '../recipes.mjs';
import { AUTHOR_ROLE, slotRole, dispatchForm, parallelLine } from '../carriers.mjs';
import { CONFIG_REL } from '../orchestration-config.mjs';
import { isEpicLensReview, reviewSlot, executeSlot } from './activities.mjs';
import { resolveEffectiveCarrier, composeSlotWarnings, composeContractLines } from './dispatch/index.mjs';
import { composeReviewLoop, composeFeedbackTriage, composeGroundingStep, composeReadersSweep } from './review/index.mjs';
import { composeFindingScope, composeSpecCheck, composeRobustnessBrief, composeFoldLane } from './execution/index.mjs';
import { composeAutonomy, costLaneLines, flowStates, composeFlowHalves, composeDeclaredPractice } from './session/index.mjs';

const sourceLabels = Object.freeze({ default: 'computed default', config: `from ${CONFIG_REL}`, override: 'from --override' });
const LINE_END = '\n';
const SLOT_DETAIL_INDENT = '      ';
const COST_LANES = 'costLanes';
const JSON_INDENT = 2;
const BACKEND_SEPARATOR = ' + ';
const EPIC_LENS_LABEL = ' → the lens review: one review-lens read of the rendered brief; epic.review dispatches no bridge';
const describeBackends = (backends, lensReview) => {
  if (lensReview) return EPIC_LENS_LABEL;
  const [firstBackend, ...otherBackends] = backends ?? [];
  if (firstBackend === undefined) return '';
  if (otherBackends.length) return ` → run every backend every round: ${backends.join(BACKEND_SEPARATOR)}`;
  return ` → ${firstBackend}`;
};
const describeSlot = (slot, { activity, carrier }) => {
  if (isSwitchSlot(slot.slotType)) return `  ${parallelLine({ value: slot.recipe, carrier })} — ${sourceLabels[slot.source]}`;
  const arrow = slot.degradedFrom ? ` (requested ${slot.degradedFrom} → degraded)` : '';
  return `  ${slot.slot}: ${slot.recipe} — ${sourceLabels[slot.source]}${arrow}${describeBackends(slot.backends, isEpicLensReview(activity, slot.slot))}`;
};
const buildSlot = (slot, { activity, carrier, blocks, contractLines }) => {
  const form = slot.vehicles.flatMap((vehicle) => dispatchForm({ activity, slot: slot.slot, state: vehicle.state }));
  const lines = [
    describeSlot(slot, { activity, carrier }),
    ...(slot.reason ? [`${SLOT_DETAIL_INDENT}↳ ${slot.reason}`] : []),
    ...(slot.slot === reviewSlot ? blocks.feedbackTriage : []),
    ...form.map((line) => `${SLOT_DETAIL_INDENT}${line}`),
    ...contractLines,
    ...(slot.slot === executeSlot && blocks.foldLane.length ? ['', ...blocks.foldLane] : []),
  ];
  const fields = {
    recipe: slot.recipe, source: slot.source, degradedFrom: slot.degradedFrom, reason: slot.reason, backends: slot.backends, contracts: slot.contracts,
    ...(slot.roster ? { roster: slot.roster } : {}),
    ...(slotRole(activity, slot.slot) === AUTHOR_ROLE && form.length ? { dispatchForm: form } : {}),
  };
  return { name: slot.slot, lines, fields };
};
export const composeBlocks = (inputs) => {
  const { activity, section, configSource, slots, flowState, config, autonomy, warnings, declaration } = inputs;
  const flowHalves = composeFlowHalves(config?.flow, flowState);
  const blocks = {
    reviewLoop: composeReviewLoop({ ...inputs, flowArmed: flowState?.state === flowStates.armed }),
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
    activity, section, configSource, blocks,
    slots: slots.map((slot) => buildSlot(slot, { activity, carrier, blocks, contractLines: slot.contracts.flatMap((contract) => composeContractLines(contract)) })),
    warnings: [...warnings, ...composeSlotWarnings(inputs)],
  };
};
const humanOrder = Object.freeze(['flowHalves', 'autonomy', 'readersSweep', 'groundingPreStep', 'reviewLoop', 'foldScope', 'specCheck', 'robustnessBrief', COST_LANES, 'declaredPractice']);
export const renderHuman = ({ activity, section, slots, blocks, warnings }) => [
  section, '',
  `resolved recipes for "${activity}" (read-only — the orchestrator runs the recipe via the bridge skills, the executor vehicle for carry or the author vehicle for author, and owns any commit; every other carrier never commits):`,
  ...slots.flatMap((slot) => slot.lines),
  ...humanOrder.flatMap((name) => blocks[name]?.length || name === COST_LANES ? ['', ...blocks[name]] : []),
  ...(warnings.length ? ['', 'warnings:', ...warnings.map((warning) => `  ⚠ ${warning}`)] : []),
].join(LINE_END);
export const renderJson = ({ activity, section, slots, blocks, configSource, warnings }) => JSON.stringify({
  activity, section,
  slots: Object.fromEntries(slots.map((slot) => [slot.name, slot.fields])),
  ...blocks, configSource, warnings,
}, null, JSON_INDENT);
