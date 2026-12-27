// stage-write-guard/index.mjs — docs/ai/specs/kit/stage-write-guard.md

import { STAGE_GUARD_HOOK } from '../../references/scripts/shared/index.mjs';
import { PRE_TOOL_USE_EVENT } from '../gate-hook.mjs';
import { describeKitHook } from '../hook-writer/index.mjs';

const TITLE = 'stage guard hook';
const RELOAD = 'the guard runs from the next file write';
const TRUST_POSTURE = 'trust posture: the guard reads the stage record and the orchestration config on each file write of the edit tools and prints one deny or nothing; it makes no network call, writes nothing and approves nothing.';
const NOTHING_TO_CHANGE = 'nothing to change: the stage guard hook is placed, current and wired';

export const STAGE_GUARD_MATCHER = 'Write|Edit|MultiEdit|NotebookEdit';
export const STAGE_GUARD_HOOK_COMMAND = `node "$CLAUDE_PROJECT_DIR/${STAGE_GUARD_HOOK}"`;

const stageGuardHook = describeKitHook({
  hookFile: STAGE_GUARD_HOOK,
  event: PRE_TOOL_USE_EVENT,
  matcher: STAGE_GUARD_MATCHER,
  command: STAGE_GUARD_HOOK_COMMAND,
  lines: { title: TITLE, reload: RELOAD, trustPosture: TRUST_POSTURE, nothingToChange: NOTHING_TO_CHANGE },
});

export const buildStageGuardEntry = () => structuredClone(stageGuardHook.entry);

export const isStageGuardWired = stageGuardHook.isWired;

export const writeStageGuard = stageGuardHook.write;
