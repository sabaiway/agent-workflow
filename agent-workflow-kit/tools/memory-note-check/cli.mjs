#!/usr/bin/env node
// memory-note-check/cli.mjs — docs/ai/specs/kit/memory-note-check/index.md

import { isDirectRun } from '../direct-run.mjs';
import { runHookWriterCommand } from '../hook-writer/index.mjs';
import { writeMemoryNoteCheck } from './index.mjs';

const COMMAND_NAME = 'memory-note-check';

if (isDirectRun(import.meta.url)) {
  const [, , ...commandArguments] = process.argv;
  process.exitCode = runHookWriterCommand({ name: COMMAND_NAME, write: writeMemoryNoteCheck, commandArguments, streams: process });
}
