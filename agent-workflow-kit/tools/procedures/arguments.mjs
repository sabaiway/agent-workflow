import { ACTIVITIES } from '../recipes.mjs';
import { assertSlotRecipe } from '../orchestration-config.mjs';
import { fail } from '../../references/scripts/shared/index.mjs';

const USAGE_ERROR = 2;
const JSON_FLAG = '--json';
const OVERRIDE_FLAG = '--override';
const OVERRIDE_REQUIRED = '--override requires <slot>=<value>';
const OPTION_PREFIX = '-';
const LONG_OPTION_PREFIX = '--';
const ASSIGNMENT_SEPARATOR = '=';
const ACTIVITY_SEPARATOR = ', ';
const overridePrefix = OVERRIDE_FLAG + ASSIGNMENT_SEPARATOR;
const knownActivities = Object.keys(ACTIVITIES).join(ACTIVITY_SEPARATOR);

const parseOverride = (activity, token) => {
  const separator = token.indexOf(ASSIGNMENT_SEPARATOR);
  if (separator <= 0) throw fail(USAGE_ERROR, `--override must be <slot>=<value> (got "${token}")`);
  const slot = token.slice(0, separator);
  const recipe = token.slice(separator + 1);
  const { slots } = ACTIVITIES[activity];
  if (slot in slots && !Object.hasOwn(slots, slot)) throw fail(USAGE_ERROR, `unknown slot "${slot}" for ${activity}`);
  assertSlotRecipe(activity, slot, recipe);
  return [slot, recipe];
};
const parseOverrides = (activity, tokens) => {
  const overrides = {};
  for (const token of tokens) {
    const [slot, recipe] = parseOverride(activity, token);
    if (Object.hasOwn(overrides, slot)) throw fail(USAGE_ERROR, `--override: duplicate override for slot "${slot}"`);
    overrides[slot] = recipe;
  }
  return overrides;
};
const consumeArgument = (state, argument) => {
  if (state.awaitingOverride) {
    if (argument.startsWith(LONG_OPTION_PREFIX)) throw fail(USAGE_ERROR, OVERRIDE_REQUIRED);
    return { ...state, awaitingOverride: false, tokens: [...state.tokens, argument] };
  }
  if (argument === JSON_FLAG) return { ...state, json: true };
  if (argument === OVERRIDE_FLAG) return { ...state, awaitingOverride: true };
  if (argument.startsWith(overridePrefix)) return { ...state, tokens: [...state.tokens, argument.slice(overridePrefix.length)] };
  if (argument.startsWith(OPTION_PREFIX)) throw fail(USAGE_ERROR, `unknown flag: ${argument}`);
  if (state.activity !== undefined) throw fail(USAGE_ERROR, `unexpected argument: ${argument}`);
  return { ...state, activity: argument };
};
export const parseArguments = (commandArguments) => {
  const { activity, json, tokens, awaitingOverride } = commandArguments.reduce(consumeArgument, { json: false, tokens: [], awaitingOverride: false });
  if (awaitingOverride) throw fail(USAGE_ERROR, OVERRIDE_REQUIRED);
  if (!activity) throw fail(USAGE_ERROR, `missing <activity> (known: ${knownActivities})`);
  if (!Object.hasOwn(ACTIVITIES, activity)) throw fail(USAGE_ERROR, `unknown activity "${activity}" (known: ${knownActivities})`);
  return { activity, overrides: parseOverrides(activity, tokens), json };
};
