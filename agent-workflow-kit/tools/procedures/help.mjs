import { ACTIVITIES, SLOT_RECIPES } from '../recipes.mjs';
import { CONFIG_REL } from '../orchestration-config.mjs';
import { AUTONOMY_REL } from '../autonomy-config.mjs';
import { SOURCE_SIZE_CONFIG_REL } from '../source-size-core.mjs';

const NAME_SEPARATOR = ', ';
const ENTRY_SEPARATOR = ';  ';
const VALUE_SEPARATOR = '|';

export const composeHelp = (toolPaths) => `procedures — read-only activity-procedures advisor for the agent-workflow family.

Usage:
  node ${toolPaths.relativeCommand} <activity> [--override <slot>=<value>]... [--json]

Activities: ${Object.keys(ACTIVITIES).join(NAME_SEPARATOR)}
Slots:      ${Object.entries(ACTIVITIES).map(([activity, definition]) => `${activity} → ${Object.keys(definition.slots).join(NAME_SEPARATOR)}`).join(ENTRY_SEPARATOR)}
Accepted values: ${Object.entries(SLOT_RECIPES).map(([type, values]) => `${type} accepts ${values.join(VALUE_SEPARATOR)}`).join(ENTRY_SEPARATOR)}

Reads the activity's procedure steps LIVE from the installed agent-workflow-engine
(references/procedures.md), resolves the effective recipe per slot from
${CONFIG_REL} + the read-only backend detector plus the executor-vehicle survey (carry) and the author-vehicle survey (author), and prints
both. A per-run
--override <slot>=<value> (repeatable) overrides the configured/default recipe for that slot.
Read-only: never writes, never commits, never runs a subscription CLI.

Also prints the project's DECLARED source-size practice (${SOURCE_SIZE_CONFIG_REL}) when it declares
one — the caps, what is recorded, and why the practice exists — as the
declaredPractice block (--json: the same lines under "declaredPractice"). A project with no such
file renders nothing; a file that cannot be read renders ONE loud UNREADABLE line and still exits 0
(the practice's own checker owns the exit code for its config).

Exit codes: 0 success (an unsatisfiable override degrades loudly, still 0);
            2 usage (unknown activity / bad --override); 1 config or engine error
            (incl. a malformed ${AUTONOMY_REL} — the advisory still renders, the exit flips).`;
