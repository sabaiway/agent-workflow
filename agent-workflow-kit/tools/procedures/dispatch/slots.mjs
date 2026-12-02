import { ACTIVITIES, isSwitchSlot, resolveActivityRecipe, planRecipe } from '../../recipes.mjs';
import { slotRole } from '../../carriers.mjs';
import { wrapperCmdFor, wrapperContractFor } from '../../detect-backends.mjs';
import { allowedLabel, loadRegistry } from '../../bridge-settings-read.mjs';
import { FEEDBACK_TRIAGE, isEpicLensReview, soloRecipe } from '../activities.mjs';
import { describeFailure } from '../failures.mjs';

const INVALID_REGISTRY = 'expected a Map';
const CARRIER_SLOT_TYPE = 'carrier';
const SLOT_SEPARATOR = ',';
const DISPLAY_SEPARATOR = ', ';

const loadSettings = (load) => {
  try {
    const registry = load();
    if (!(registry instanceof Map)) throw new Error(INVALID_REGISTRY);
    return { registry, warnings: [] };
  } catch (error) {
    return { registry: new Map(), warnings: [`bridge-settings registry load failed (${describeFailure(error)}) — rendering without host settings.`] };
  }
};
const selectSettings = (registry, command) => [...registry.values()]
  .filter((setting) => (setting.appliesTo ?? []).includes(command))
  .map((setting) => ({ key: setting.key, allowed: allowedLabel(setting), retired: setting.retired ?? null }));

const resolveContracts = (dispatch, registry) => dispatch
  .map(({ backend, role }) => ({ backend, role, cmd: wrapperCmdFor(backend, role), contract: wrapperContractFor(backend, role) }))
  .filter((contract) => contract.cmd && contract.contract)
  .map((contract) => ({ ...contract, settings: selectSettings(registry, contract.cmd) }));

const resolveSlot = ({ slot, slotType }, { activity, config, detection, overrides, surveyLens, registry }) => {
  const resolved = resolveActivityRecipe({ config: config ?? {}, readiness: detection, activity, slot, override: overrides[slot], surveyLens });
  if (isSwitchSlot(slotType) || isEpicLensReview(activity, slot)) return { slot, slotType, ...resolved, backends: [], contracts: [], vehicles: [] };
  const role = slotRole(activity, slot);
  const { dispatch } = resolved.roster ? { dispatch: [] } : planRecipe(resolved.recipe, detection, role);
  const vehicles = dispatch.filter((step) => step.vehicle != null).map((step) => ({ backend: step.backend, state: step.vehicle }));
  const bridged = dispatch.filter((step) => step.vehicle == null);
  const backends = bridged.map((step) => wrapperCmdFor(step.backend, step.role)).filter(Boolean);
  const contracts = activity === FEEDBACK_TRIAGE ? [] : resolveContracts(bridged, registry);
  return { slot, slotType, ...resolved, backends, contracts, vehicles };
};
export const resolveSlots = (inputs) => {
  const { registry, warnings } = loadSettings(inputs.loadBridgeSettingsRegistry ?? (() => loadRegistry({})));
  const slots = Object.entries(ACTIVITIES[inputs.activity].slots)
    .map(([slot, slotType]) => resolveSlot({ slot, slotType }, { ...inputs, registry }));
  return { slots, warnings };
};
export const resolveEffectiveCarrier = (slots) => slots.find((slot) => slot.slotType === CARRIER_SLOT_TYPE)?.recipe ?? soloRecipe;
const slotPattern = /^Slots:[ \t]*(.+?)[ \t]*$/mu;
const composeOverrideWarnings = (slots) => slots.filter((slot) => slot.overrideUnsatisfied)
  .map((slot) => `override "${slot.slot}=${slot.degradedFrom}" could not be satisfied here — degraded to ${slot.recipe} (${slot.reason}). Tell the user.`);
const composeSkewWarnings = (section, activity) => {
  const listed = section.match(slotPattern)?.[1].split(SLOT_SEPARATOR).map((name) => name.trim()).filter(Boolean);
  const registry = Object.keys(ACTIVITIES[activity].slots);
  if (listed == null || listed.join(SLOT_SEPARATOR) === registry.join(SLOT_SEPARATOR)) return [];
  return [`the installed engine's canon lists slots (${listed.join(DISPLAY_SEPARATOR)}) for ${activity} while this kit's registry names (${registry.join(DISPLAY_SEPARATOR)}) — the resolved lines follow the registry; the engine and this kit are out of step — /agent-workflow-kit status names which member is behind: upgrade that one. Tell the user.`];
};
export const composeSlotWarnings = ({ slots, section, activity }) => [...composeOverrideWarnings(slots), ...composeSkewWarnings(section, activity)];
