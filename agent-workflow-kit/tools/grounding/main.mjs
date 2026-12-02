import { assertContext } from './context.mjs';
import { AUTONOMY_FLAG, EXTRA_FLAG, FILE_PREFIX, HELP_ALIAS, HELP_FLAG, PLAN_FLAG, RESERVE_FLAG, RULES_FLAG, parseArguments } from './arguments.mjs';
import { composeHelp } from './help.mjs';
import { STOP } from './failures.mjs';
import { resolveTemporaryRoots, resolveWorkTree, workTreeState } from './location/index.mjs';
import { assembleWithRules, BUDGET_VARIABLE, NOTICE_PREFIX, resolveBudget, trimToBudget } from './payload/index.mjs';
import { readAutonomyFacts, readConstraints, readExtras, readPlan, readRulesFacts } from './facts/index.mjs';
import { judgeScratchDestination, writeFacts } from './destination/index.mjs';

const SUCCESS = 0;

const resolveRoot = (flag, context) => {
  const location = resolveWorkTree({ ...context, flag });
  return location.state === workTreeState ? location.top : context.workingDirectory;
};

const collectExtras = (extras, context) => {
  const needsLocation = extras.some((extra) => extra.startsWith(FILE_PREFIX));
  const location = needsLocation ? resolveWorkTree({ ...context, flag: EXTRA_FLAG }) : undefined;
  const temporaryRoots = needsLocation ? resolveTemporaryRoots(context) : undefined;
  return readExtras({ extras, workingDirectory: context.workingDirectory, location, temporaryRoots });
};

const collectFacts = (parsed, context) => {
  const { workingDirectory } = context;
  const constraintsText = parsed.constraints ? readConstraints(workingDirectory) : undefined;
  const autonomyText = parsed.autonomy ? readAutonomyFacts(resolveRoot(AUTONOMY_FLAG, context)) : undefined;
  const planText = parsed.plan === undefined ? undefined : readPlan(parsed.plan, { workingDirectory, location: resolveWorkTree({ ...context, flag: PLAN_FLAG }) });
  const extraTexts = collectExtras(parsed.extra, context);
  const ruleFacts = parsed.rules ? readRulesFacts(resolveRoot(RULES_FLAG, context)) : [];
  return { sections: { constraintsText, autonomyText, planText, planLabel: parsed.plan, extraTexts }, rules: ruleFacts };
};

const assembleAnswer = (parsed, context) => {
  const budget = resolveBudget(context.environment, parsed.reserve);
  const { sections, rules } = collectFacts(parsed, context);
  const payload = assembleWithRules(sections, { rules, budget });
  const { text, trimmedBytes } = trimToBudget(payload, budget);
  const stderr = trimmedBytes > 0
    ? `${NOTICE_PREFIX} TRIM: assembled ${Buffer.byteLength(payload)} bytes > budget ${budget} (${BUDGET_VARIABLE} minus ${RESERVE_FLAG} ${parsed.reserve}) — dropped ${trimmedBytes} tail bytes; the cut is marked in-band.`
    : '';
  if (parsed.out === undefined) return { code: SUCCESS, stdout: text, stderr };
  const destination = judgeScratchDestination(parsed.out, context);
  return { code: SUCCESS, stdout: writeFacts({ destination, shown: parsed.out, text }, context.writeFile), stderr };
};

export const runGrounding = (commandArguments, context) => {
  try {
    if (commandArguments.includes(HELP_FLAG) || commandArguments.includes(HELP_ALIAS)) return { code: SUCCESS, stdout: composeHelp(), stderr: '' };
    assertContext(context);
    return assembleAnswer(parseArguments(commandArguments), context);
  } catch (failure) {
    return { code: failure.exitCode ?? STOP, stdout: '', stderr: `grounding: ${failure.message}` };
  }
};
