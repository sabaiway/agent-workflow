// agent-model-report/index.mjs — docs/ai/specs/kit/agent-model-report/index.md

import { AGENT_MODEL_HOOK, VEHICLES } from '../../references/scripts/shared/index.mjs';
import { POST_TOOL_USE_EVENT, describeKitHook } from '../hook-writer/index.mjs';

const TITLE = 'agent model report hook';
const RELOAD = 'the report runs from the next agent run';
const TRUST_POSTURE = `trust posture: the report reads the payload of each agent run, that agent's file in this project and ${VEHICLES}, and prints which model was asked for and which the CLI reports; it makes no network call, writes nothing and approves nothing.`;
const NOTHING_TO_CHANGE = 'nothing to change: the agent model report hook is placed, current and wired';

export const AGENT_MODEL_MATCHER = 'Agent';
export const AGENT_MODEL_HOOK_COMMAND = `node "$CLAUDE_PROJECT_DIR/${AGENT_MODEL_HOOK}" "$CLAUDE_PROJECT_DIR/${VEHICLES}"`;

const agentModelHook = describeKitHook({
  hookFile: AGENT_MODEL_HOOK,
  event: POST_TOOL_USE_EVENT,
  matcher: AGENT_MODEL_MATCHER,
  command: AGENT_MODEL_HOOK_COMMAND,
  lines: { title: TITLE, reload: RELOAD, trustPosture: TRUST_POSTURE, nothingToChange: NOTHING_TO_CHANGE },
});

export const buildAgentModelEntry = () => structuredClone(agentModelHook.entry);

export const isAgentModelWired = agentModelHook.isWired;

export const writeAgentModelReport = agentModelHook.write;
