#!/usr/bin/env node
// stage-write-guard/cli.mjs — docs/ai/specs/kit/stage-write-guard.md

import { isDirectRun } from '../direct-run.mjs';
import { runHookWriterCommand } from '../hook-writer/index.mjs';
import { writeStageGuard } from './index.mjs';

const COMMAND_NAME = 'stage-write-guard';

if (isDirectRun(import.meta.url)) {
  const [, , ...commandArguments] = process.argv;
  process.exitCode = runHookWriterCommand({ name: COMMAND_NAME, write: writeStageGuard, commandArguments, streams: process });
}
