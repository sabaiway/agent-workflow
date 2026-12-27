// memory-note-check/index.mjs — docs/ai/specs/kit/memory-note-check/index.md

import { MEMORY_NOTE_HOOK } from '../../references/scripts/shared/index.mjs';
import { PRE_TOOL_USE_EVENT } from '../gate-hook.mjs';
import { describeKitHook } from '../hook-writer/index.mjs';

const TITLE = 'memory note check hook';
const RELOAD = 'the check runs from the next file write';
const TRUST_POSTURE = 'trust posture: the check reads the payload of each Write, Edit and MultiEdit and, for a note in Claude Code\'s memory folder, that note, and prints one deny, one line naming what it could not read, or nothing; it makes no network call, writes nothing and approves nothing.';
const NOTHING_TO_CHANGE = 'nothing to change: the memory note check hook is placed, current and wired';

export const MEMORY_NOTE_MATCHER = 'Write|Edit|MultiEdit';
export const MEMORY_NOTE_HOOK_COMMAND = `node "$CLAUDE_PROJECT_DIR/${MEMORY_NOTE_HOOK}"`;

const memoryNoteHook = describeKitHook({
  hookFile: MEMORY_NOTE_HOOK,
  event: PRE_TOOL_USE_EVENT,
  matcher: MEMORY_NOTE_MATCHER,
  command: MEMORY_NOTE_HOOK_COMMAND,
  lines: { title: TITLE, reload: RELOAD, trustPosture: TRUST_POSTURE, nothingToChange: NOTHING_TO_CHANGE },
});

export const buildMemoryNoteEntry = () => structuredClone(memoryNoteHook.entry);

export const isMemoryNoteWired = memoryNoteHook.isWired;

export const writeMemoryNoteCheck = memoryNoteHook.write;
