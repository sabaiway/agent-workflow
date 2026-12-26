// stage-write-guard/index.mjs — docs/ai/specs/kit/stage-write-guard.md

import { basename, resolve } from 'node:path';
import { STAGE_GUARD_HOOK } from '../../references/scripts/shared/index.mjs';
import { PRE_TOOL_USE_EVENT } from '../gate-hook.mjs';
import { describeHookWiring, formatKitHookResult, writeKitHook } from '../hook-writer/index.mjs';

const BUNDLED_HOOKS_FOLDER = '../../references/hooks';
const TITLE = 'stage guard hook';
const RELOAD = 'the guard runs from the next file write';
const TRUST_POSTURE = 'trust posture: the guard reads the stage record and the orchestration config on each file write of the edit tools and prints one deny or nothing; it makes no network call, writes nothing and approves nothing.';
const NOTHING_TO_CHANGE = 'nothing to change: the stage guard hook is placed, current and wired';

export const STAGE_GUARD_MATCHER = 'Write|Edit|MultiEdit|NotebookEdit';
export const STAGE_GUARD_HOOK_COMMAND = `node "$CLAUDE_PROJECT_DIR/${STAGE_GUARD_HOOK}"`;

const stageGuardWiring = describeHookWiring({
  event: PRE_TOOL_USE_EVENT,
  matcher: STAGE_GUARD_MATCHER,
  command: STAGE_GUARD_HOOK_COMMAND,
});

export const buildStageGuardEntry = () => structuredClone(stageGuardWiring.entry);

export const isStageGuardWired = stageGuardWiring.isWired;

const stageGuardHook = Object.freeze({
  fileRel: STAGE_GUARD_HOOK,
  bundlePath: resolve(import.meta.dirname, BUNDLED_HOOKS_FOLDER, basename(STAGE_GUARD_HOOK)),
  event: PRE_TOOL_USE_EVENT,
  entry: stageGuardWiring.entry,
  isWired: isStageGuardWired,
  refusesUnsafeModes: false,
  lines: Object.freeze({
    title: TITLE,
    reload: RELOAD,
    merge: stageGuardWiring.merge,
    trustPosture: TRUST_POSTURE,
    nothingToChange: NOTHING_TO_CHANGE,
  }),
});

export const writeStageGuard = ({ cwd, dryRun = true } = {}, deps = {}) => {
  const outcome = writeKitHook(stageGuardHook, { cwd, dryRun }, deps);
  return { ...outcome, report: formatKitHookResult(stageGuardHook, outcome) };
};
