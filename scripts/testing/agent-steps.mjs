// Contracts: docs/ai/specs/kit/install/init-project/write-lanes.md, advisor-writers.md, git-hooks.md and hook-writers.md.
import { join } from 'node:path';
import { quoteArg } from '../../agent-workflow-kit/tools/jev-facts.mjs';
import { shellQuoteArg } from '../../agent-workflow-kit/tools/repo-lex.mjs';

export const OWN_STEP_OPENING = 'your own step — ';
export const AGENT_STEP_OPENING = "the agent's step on your yes — ";
export const OWN_STEP_PATTERN = /\bown step\b/iu;
export const AGENT_STEP_WRITER = 'agent step';
export const RERUN_ADVISOR = ', then run /agent-workflow-kit recommendations';

export const REVIEW_RECIPE_STEP = `${AGENT_STEP_OPENING}set up the backend the recipe names with /agent-workflow-kit setup`
  + ' (it places the bridge skill and links its wrappers; the CLI install and the sign-in it names stay yours;'
  + ' /agent-workflow-kit backends shows what is missing), or re-pick the recipe with /agent-workflow-kit set-recipe'
  + RERUN_ADVISOR;
export const UNFILLABLE_STEP = `${AGENT_STEP_OPENING}in docs/ai/gates.json declare or move a suite gate carrying the coverage reporters`
  + ` before the coverage checker (references/modes/gates.md names the exact form), or drop that checker${RERUN_ADVISOR}`;
export const UNDECLARED_CHECK_STEP = `${AGENT_STEP_OPENING}in docs/ai/gates.json declare the project's own test, lint or build command`
  + ` under an id no gate has (references/modes/gates.md names the form)${RERUN_ADVISOR}`;
export const PRODUCER_UNRECOGNIZED_STEP = `${AGENT_STEP_OPENING}in docs/ai/gates.json mark the gate that writes the lcov`
  + ` with "lcovProducer": true (references/modes/gates.md names the key), or drop the coverage checker${RERUN_ADVISOR}`;
export const LOST_RECORD_STEP = `${AGENT_STEP_OPENING}restore docs/ai/kit-lint-suppressions.json from git in a visible deployment,`
  + ' or else remove docs/ai/kit-lint-state.json and adopt anew, which records every current violation as old'
  + ` on the adopt's own yes${RERUN_ADVISOR}`;
export const WORKTREES_HOME_STEP = `${AGENT_STEP_OPENING}point docs/ai/worktrees.json parentDir at a dedicated directory${RERUN_ADVISOR}`;
export const SQUATTER_RENAME = `${AGENT_STEP_OPENING}in docs/ai/gates.json rename the "source-size" gate to an id of its own`;
export const SQUATTER_RENAME_STEP = `${SQUATTER_RENAME}${RERUN_ADVISOR}`;
export const LOCAL_ENTRIES_STEP = `${AGENT_STEP_OPENING}remove those entries from .claude/settings.local.json`;

export const composeAgentSteps = (toolsDirectory) => ({
  'review-recipe': REVIEW_RECIPE_STEP,
  'gates-inert.unfillable': UNFILLABLE_STEP,
  'gates-inert.undeclared-check': UNDECLARED_CHECK_STEP,
  'gates-inert.producer-unrecognized': PRODUCER_UNRECOGNIZED_STEP,
  'source-size.id-squatter': `${SQUATTER_RENAME}, or repoint its cmd at node "${join(toolsDirectory, 'source-size-check.mjs')}" --check${RERUN_ADVISOR}`,
  'kit-lint.lost': LOST_RECORD_STEP,
  'worktrees-dir.home': WORKTREES_HOME_STEP,
});
export const agentStepVariants = Object.keys(composeAgentSteps('.'));

export const composeUserSteps = ({ toolsDirectory, root, tuple }) => ({
  'jev-connect': `${OWN_STEP_OPENING}it asks for the key in your terminal and the key never goes into the chat`
    + ` — run in a terminal of your own: node ${quoteArg(join(toolsDirectory, 'jev-connect.mjs'))}`,
  'family-freshness': `${OWN_STEP_OPENING}a new kit version is your choice and takes effect in a new session of yours`
    + ' — run in a terminal of your own: npx @sabaiway/agent-workflow-kit@latest init',
  'sandbox-provision.installable': `${OWN_STEP_OPENING}an install into your system is yours to run — run in a terminal of your own:`
    + ` cd ${quoteArg(root)} && node ${quoteArg(join(toolsDirectory, 'autonomy-doctor.mjs'))} --apply ${quoteArg(tuple)}`,
  'sandbox-provision': `${OWN_STEP_OPENING}a change of your system the kit has no install for (the reason is this item's text)`,
});

export const composeInstallerStep = (toolsDirectory) => {
  const installer = join(toolsDirectory, '..', 'references', 'scripts', 'git-hooks', 'install-git-hooks.mjs');
  return `${AGENT_STEP_OPENING}copy ${shellQuoteArg(installer)} to scripts/agent-workflow/git-hooks/install-git-hooks.mjs,`
    + ' then run /agent-workflow-kit upgrade, which places every other kit script in scripts/agent-workflow/;'
    + " your yes accepts the kit's enforcement scripts in this project";
};
