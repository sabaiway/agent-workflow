// agent-model-report/index.mjs — docs/ai/specs/kit/agent-model-report/index.md

import { basename, resolve } from 'node:path';
import { AGENT_MODEL_HOOK, VEHICLES } from '../../references/scripts/shared/index.mjs';
import { describeHookWiring, formatKitHookResult, writeKitHook } from '../hook-writer/index.mjs';

const POST_TOOL_USE_EVENT = 'PostToolUse';
const BUNDLED_HOOKS_FOLDER = '../../references/hooks';
const TITLE = 'agent model report hook';
const RELOAD = 'the report runs from the next agent run';
const TRUST_POSTURE = `trust posture: the report reads the payload of each agent run, that agent's file in this project and ${VEHICLES}, and prints which model was asked for and which the CLI reports; it makes no network call, writes nothing and approves nothing.`;
const NOTHING_TO_CHANGE = 'nothing to change: the agent model report hook is placed, current and wired';

export const AGENT_MODEL_MATCHER = 'Agent';
export const AGENT_MODEL_HOOK_COMMAND = `node "$CLAUDE_PROJECT_DIR/${AGENT_MODEL_HOOK}" "$CLAUDE_PROJECT_DIR/${VEHICLES}"`;

const agentModelWiring = describeHookWiring({
  event: POST_TOOL_USE_EVENT,
  matcher: AGENT_MODEL_MATCHER,
  command: AGENT_MODEL_HOOK_COMMAND,
});

export const buildAgentModelEntry = () => structuredClone(agentModelWiring.entry);

export const isAgentModelWired = agentModelWiring.isWired;

const agentModelHook = Object.freeze({
  fileRel: AGENT_MODEL_HOOK,
  bundlePath: resolve(import.meta.dirname, BUNDLED_HOOKS_FOLDER, basename(AGENT_MODEL_HOOK)),
  event: POST_TOOL_USE_EVENT,
  entry: agentModelWiring.entry,
  isWired: isAgentModelWired,
  refusesUnsafeModes: false,
  lines: Object.freeze({
    title: TITLE,
    reload: RELOAD,
    merge: agentModelWiring.merge,
    trustPosture: TRUST_POSTURE,
    nothingToChange: NOTHING_TO_CHANGE,
  }),
});

export const writeAgentModelReport = ({ cwd, dryRun = true } = {}, deps = {}) => {
  const outcome = writeKitHook(agentModelHook, { cwd, dryRun }, deps);
  return { ...outcome, report: formatKitHookResult(agentModelHook, outcome) };
};
