import { fail } from '../../references/scripts/shared/index.mjs';
import { USAGE_ERROR } from './failures.mjs';

export const CONSTRAINTS_FLAG = '--constraints';
export const AUTONOMY_FLAG = '--autonomy';
export const RULES_FLAG = '--rules';
export const PLAN_FLAG = '--plan';
export const EXTRA_FLAG = '--extra';
export const OUT_FLAG = '--out';
export const RESERVE_FLAG = '--reserve-bytes';
export const HELP_FLAG = '--help';
export const HELP_ALIAS = '-h';
export const FILE_PREFIX = '@';
export const integerPattern = /^\d+$/;
const FLAG_PREFIX = '--';
const operandMessages = Object.freeze({
  [EXTRA_FLAG]: `${EXTRA_FLAG} requires <text|@file> (repeatable)`,
  [PLAN_FLAG]: `${PLAN_FLAG} requires a <path>`,
  [OUT_FLAG]: `${OUT_FLAG} requires a <path>`,
  [RESERVE_FLAG]: `${RESERVE_FLAG} requires a non-negative integer`,
});

const consumeOperand = (state, operand) => {
  const { awaiting, ...parsed } = state;
  const message = operandMessages[awaiting];
  if (!operand || operand.startsWith(FLAG_PREFIX)) throw fail(USAGE_ERROR, message);
  if (awaiting === EXTRA_FLAG && operand === FILE_PREFIX) throw fail(USAGE_ERROR, message);
  if (awaiting === RESERVE_FLAG && !integerPattern.test(operand)) throw fail(USAGE_ERROR, message);
  if (awaiting === EXTRA_FLAG) return { ...parsed, extra: [...parsed.extra, operand] };
  if (awaiting === PLAN_FLAG) return { ...parsed, plan: operand };
  if (awaiting === OUT_FLAG) return { ...parsed, out: operand };
  return { ...parsed, reserve: Number(operand) };
};

const consumeArgument = (state, argument) => {
  if (state.awaiting !== undefined) return consumeOperand(state, argument);
  if (argument === CONSTRAINTS_FLAG) return { ...state, constraints: true };
  if (argument === AUTONOMY_FLAG) return { ...state, autonomy: true };
  if (argument === RULES_FLAG) return { ...state, rules: true };
  if (Object.hasOwn(operandMessages, argument)) return { ...state, awaiting: argument };
  throw fail(USAGE_ERROR, `unknown argument: ${argument}`);
};

export const parseArguments = (commandArguments) => {
  const { awaiting, ...parsed } = commandArguments.reduce(consumeArgument, {
    constraints: false, autonomy: false, rules: false, plan: undefined, out: undefined, reserve: 0, extra: [],
  });
  if (awaiting !== undefined) throw fail(USAGE_ERROR, operandMessages[awaiting]);
  if (!parsed.constraints && !parsed.autonomy && !parsed.rules && parsed.plan === undefined && parsed.extra.length === 0) throw fail(USAGE_ERROR, `nothing to assemble — pass ${CONSTRAINTS_FLAG}, ${AUTONOMY_FLAG}, ${RULES_FLAG}, ${PLAN_FLAG} <path>, and/or ${EXTRA_FLAG} <text|@file>`);
  return parsed;
};
