import { AGENTS_FILE } from '../../references/scripts/shared/index.mjs';
import { AUTONOMY_REL } from '../autonomy-config.mjs';
import { KIT_GROUNDING_TOOL } from '../bridge-sandbox-recipe.mjs';
import { CONSTRAINTS_FLAG, AUTONOMY_FLAG, RULES_FLAG, PLAN_FLAG, EXTRA_FLAG, OUT_FLAG, RESERVE_FLAG, HELP_FLAG, HELP_ALIAS } from './arguments.mjs';
import { BUDGET_VARIABLE, DEFAULT_MAX_PROMPT_BYTES, slicedPlanHeadings } from './payload/index.mjs';

const [goalHeading, ledgerHeading, verificationHeading] = slicedPlanHeadings;
const LAST_GAP = / (?=\S+$)/;
const WRAP = '\n                       ';

export const composeHelp = () => `grounding — grounded-review facts assembler for the agent-workflow family (AD-038).

Usage:
  node <kit>/${KIT_GROUNDING_TOOL} [${CONSTRAINTS_FLAG}] [${AUTONOMY_FLAG}] [${RULES_FLAG}] [${PLAN_FLAG} <path>] [${EXTRA_FLAG} <text|@file>]...
                     [${RESERVE_FLAG} <n>] [${OUT_FLAG} <path>]

  ${CONSTRAINTS_FLAG}        slice the working directory's ${AGENTS_FILE} "Hard Constraints" section verbatim
                       (exactly one matching heading, else a loud STOP)
  ${AUTONOMY_FLAG}           append the COMPUTED effective autonomy policy (resolveAutonomy over the
                       git-top ${AUTONOMY_REL}): every red-line + per-activity level, with a
                       stated source line; absent file → the computed defaults ARE the policy
                       (exit 0); malformed/unreadable → fail-closed STOP (exit 1); informational —
                       enforcement stays the sandbox + the orchestrator
  ${RULES_FLAG}             append the effective themes a touched file meets (the layout theme, then
                       the code themes) from the git top, verbatim; missing themes name the upgrade,
                       unreadable or over-budget rules STOP
  ${PLAN_FLAG} <path>        extract the plan's three canon sections verbatim + whole: "${goalHeading.replace(LAST_GAP, WRAP)}", "${ledgerHeading}", "${verificationHeading}" (each REQUIRED — a
                       missing or duplicate heading is a STOP)
  ${EXTRA_FLAG} <text|@file> append orchestrator-supplied extra facts byte-verbatim AFTER the
                       mechanical sections (repeatable, argv order; the agy-review --facts
                       convention: literal text, or @path read whole through a race-free
                       descriptor). An @file must resolve inside the PROVEN git work tree
                       (rev-parse success; the git dir itself refused) or the system temp
                       surface — anything else refuses loudly, as does a missing, empty, or
                       non-regular file. The merge happens INSIDE the tool: no shell append
                       onto the emitted facts file
  ${RESERVE_FLAG} <n>  the artifact share agy-review will add around these facts — the output
                       budget becomes ${BUDGET_VARIABLE} − n (loud tail-trim on overflow)
  ${OUT_FLAG} <path>         write instead of stdout — system-temp scratch (rewritable), or a FRESH
                       gitignored in-repo path (create-only); everything else refuses
                       (a tracked or in-repo not-ignored path is refused)
  ${HELP_FLAG}, ${HELP_ALIAS}           print this help

Feed the output to the review wrapper: agy-review code --facts @<out>. ${BUDGET_VARIABLE}
honors the wrapper's contract (default ${DEFAULT_MAX_PROMPT_BYTES}; it may not exceed the OS single-argv ceiling, and a setting
over that ceiling is rejected). Writer honesty: ${OUT_FLAG} writes ONE scratch file; nothing else is
ever written; never commits, never runs a subscription CLI.

Exit codes: 0 success; 2 usage; 1 STOP (missing/duplicate section, unreadable file, refused ${OUT_FLAG}).`;
