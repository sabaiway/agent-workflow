import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTONOMY_FLAG, CONSTRAINTS_FLAG, EMPTY, EXTRA_FLAG, FACT_TEXT, MISSING_PATH, OUT_FLAG, PLAN_FLAG, PLAN_PATH,
  RESERVE_FLAG, RULES_FLAG, UNICODE_FLAG, UNKNOWN_FLAG, USAGE_ERROR, extraReference, unknownArgumentCause,
} from './harness.test.mjs';

const RESERVE = 12;
const LAST_RESERVE = 30;
const BARE_REFERENCE = '@';
const reserveArgument = String(RESERVE);
const operandCases = [
  [EXTRA_FLAG, /--extra requires <text\|@file> \(repeatable\)/u],
  [PLAN_FLAG, /--plan requires a <path>/u],
  [OUT_FLAG, /--out requires a <path>/u],
];
const refusedReserves = [EMPTY, '-1', '+1', '1.5', '1e2', ' 1', 'lots', RULES_FLAG];
const reserveMessage = /--reserve-bytes requires a non-negative integer/u;
const emptyMessage = /nothing to assemble/u;
const refusedCases = [
  ...operandCases.flatMap(([flag, message]) => [
    [`${flag} missing operand`, [CONSTRAINTS_FLAG, flag], message],
    [`${flag} empty operand`, [CONSTRAINTS_FLAG, flag, EMPTY], message],
    [`${flag} flag as operand`, [CONSTRAINTS_FLAG, flag, RULES_FLAG], message],
  ]),
  ['bare extra reference', [EXTRA_FLAG, BARE_REFERENCE], operandCases[0][1]],
  ['missing reserve', [CONSTRAINTS_FLAG, RESERVE_FLAG], reserveMessage],
  ...refusedReserves.map((operand) => [
    `invalid reserve ${JSON.stringify(operand)}`, [CONSTRAINTS_FLAG, RESERVE_FLAG, operand], reserveMessage,
  ]),
  ['unknown argument', [CONSTRAINTS_FLAG, UNKNOWN_FLAG], new RegExp(unknownArgumentCause, UNICODE_FLAG)],
  ['nothing to assemble', [], emptyMessage],
  ['out alone', [OUT_FLAG, MISSING_PATH], emptyMessage],
  ['reserve alone', [RESERVE_FLAG, reserveArgument], emptyMessage],
];

const defaults = { constraints: false, autonomy: false, rules: false, plan: undefined, out: undefined, reserve: 0, extra: [] };
const sourceArguments = [CONSTRAINTS_FLAG, AUTONOMY_FLAG, RULES_FLAG, PLAN_FLAG, PLAN_PATH, EXTRA_FLAG, FACT_TEXT];
const acceptedCases = [
  ['constraints alone', [CONSTRAINTS_FLAG], { constraints: true }],
  ['autonomy alone', [AUTONOMY_FLAG], { autonomy: true }],
  ['rules alone', [RULES_FLAG], { rules: true }],
  ['plan alone', [PLAN_FLAG, PLAN_PATH], { plan: PLAN_PATH }],
  ['extra alone', [EXTRA_FLAG, FACT_TEXT], { extra: [FACT_TEXT] }],
  ['all sources', sourceArguments, { constraints: true, autonomy: true, rules: true, plan: PLAN_PATH, extra: [FACT_TEXT] }],
  ['several extras', [EXTRA_FLAG, FACT_TEXT, EXTRA_FLAG, extraReference], { extra: [FACT_TEXT, extraReference] }],
  ['reserve with input', [CONSTRAINTS_FLAG, RESERVE_FLAG, reserveArgument], { constraints: true, reserve: RESERVE }],
  ['zero reserve with input', [CONSTRAINTS_FLAG, RESERVE_FLAG, String(defaults.reserve)], { constraints: true }],
  ['out with input', [CONSTRAINTS_FLAG, OUT_FLAG, MISSING_PATH], { constraints: true, out: MISSING_PATH }],
  ['repeated plan', [PLAN_FLAG, MISSING_PATH, PLAN_FLAG, PLAN_PATH], { plan: PLAN_PATH }],
  ['repeated out', [CONSTRAINTS_FLAG, OUT_FLAG, PLAN_PATH, OUT_FLAG, MISSING_PATH], { constraints: true, out: MISSING_PATH }],
  ['repeated reserve', [CONSTRAINTS_FLAG, RESERVE_FLAG, reserveArgument, RESERVE_FLAG, String(LAST_RESERVE)], { constraints: true, reserve: LAST_RESERVE }],
];

describe('spec:grounding/S4 — parser refuses usage errors and accepts assembling arguments', () => {
  for (const [name, commandArguments, message] of refusedCases) {
    it(name, async () => {
      const { parseArguments } = await import('./arguments.mjs');
      assert.throws(() => parseArguments(commandArguments), { exitCode: USAGE_ERROR, message });
    });
  }
  for (const [name, commandArguments, overrides] of acceptedCases) {
    it(name, async () => {
      const { parseArguments } = await import('./arguments.mjs');
      assert.deepEqual(parseArguments(commandArguments), { ...defaults, ...overrides });
    });
  }
});
