import { inspect } from 'node:util';
import { fail } from '../../../references/scripts/shared/index.mjs';
import { integerPattern, RESERVE_FLAG } from '../arguments.mjs';
import { STOP, USAGE_ERROR } from '../failures.mjs';

export const DEFAULT_MAX_PROMPT_BYTES = 120000;
export const BUDGET_VARIABLE = 'AGY_MAX_PROMPT_BYTES';
export const ARGV_HARD_MAX = 131000;
export const NOTICE_PREFIX = '[grounding]';
const trimMarker = `\n${NOTICE_PREFIX} TRIMMED: the assembled facts exceeded the byte budget — tail dropped; tighten the sources or raise ${RESERVE_FLAG} accounting.\n`;
const trailingReplacement = /\uFFFD+$/;

export const resolveBudget = (environment, reserve) => {
  const setting = environment[BUDGET_VARIABLE] ?? String(DEFAULT_MAX_PROMPT_BYTES);
  if (!integerPattern.test(setting)) throw fail(USAGE_ERROR, `${BUDGET_VARIABLE}='${setting}' is not a non-negative integer`);
  const maximum = Number(setting);
  if (maximum > ARGV_HARD_MAX) throw fail(USAGE_ERROR, `${BUDGET_VARIABLE}=${maximum} exceeds the OS single-argv ceiling (~${ARGV_HARD_MAX}) — the override may not exceed the ceiling (mirrors agy-review)`);
  const budget = maximum - reserve;
  if (budget <= 0) throw fail(USAGE_ERROR, `${RESERVE_FLAG} ${reserve} leaves no budget under ${BUDGET_VARIABLE}=${maximum}`);
  return budget;
};

const cutBytes = (text, budget) => Buffer.from(text).subarray(0, budget).toString().replace(trailingReplacement, '');

export const trimToBudget = (payload, budget) => {
  if (!Number.isInteger(budget) || budget <= 0) throw fail(STOP, `budget must be a positive integer, got ${inspect(budget)}`);
  const payloadSize = Buffer.byteLength(payload);
  if (payloadSize <= budget) return { text: payload, trimmedBytes: 0 };
  const keptSize = Math.max(0, budget - Buffer.byteLength(trimMarker));
  return { text: cutBytes(cutBytes(payload, keptSize) + trimMarker, budget), trimmedBytes: payloadSize - keptSize };
};
