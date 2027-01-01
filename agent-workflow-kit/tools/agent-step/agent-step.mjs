// Contract: docs/ai/specs/kit/install/init-project/apply-route.md, the route of an agent's step.
import { join, posix } from 'node:path';
import { KIT_LINT_STATE, KIT_LINT_SUPPRESSIONS } from '../../references/scripts/shared/index.mjs';
import { INSTALLER_REL, KIT_SCRIPTS_DIR } from '../node-evidence.mjs';
import { shellQuoteArg } from '../repo-lex.mjs';
import { isLineUnsafe, jsonForLine } from '../source-size-refusal.mjs';

const BUNDLED_SCRIPTS = 'references/scripts';
const bundledInstaller = posix.join(BUNDLED_SCRIPTS, posix.relative(KIT_SCRIPTS_DIR, INSTALLER_REL));

export const OWN_STEP = 'your own step — ';
export const AGENT_STEP = "the agent's step on your yes — ";
export const RERUN_ADVISOR = ', then run /agent-workflow-kit recommendations';

export const LOST_RECORD_STEP = `${AGENT_STEP}restore ${KIT_LINT_SUPPRESSIONS} from git in a visible deployment,`
  + ` or else remove ${KIT_LINT_STATE} and adopt anew, which records every current violation as old`
  + ` on the adopt's own yes${RERUN_ADVISOR}`;

export const describeUncopyablePath = (toolsDirectory) => (isLineUnsafe(toolsDirectory)
  ? `the kit's tools path ${jsonForLine(toolsDirectory)} carries a character a report prints escaped — a command or a hook line copied from it would not name the file`
  : undefined);

export const composeInstallerStep = (toolsDirectory) => describeUncopyablePath(toolsDirectory)
  ?? `${AGENT_STEP}copy ${shellQuoteArg(join(toolsDirectory, '..', bundledInstaller))} to ${INSTALLER_REL},`
  + ` then run /agent-workflow-kit upgrade, which places every other kit script in ${KIT_SCRIPTS_DIR}/;`
  + " your yes accepts the kit's enforcement scripts in this project";
