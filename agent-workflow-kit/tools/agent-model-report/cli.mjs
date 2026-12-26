#!/usr/bin/env node
// agent-model-report/cli.mjs — docs/ai/specs/kit/agent-model-report/index.md

import { isDirectRun } from '../direct-run.mjs';
import { runHookWriterCommand } from '../hook-writer/index.mjs';
import { writeAgentModelReport } from './index.mjs';

const COMMAND_NAME = 'agent-model-report';

if (isDirectRun(import.meta.url)) {
  const [, , ...commandArguments] = process.argv;
  process.exitCode = runHookWriterCommand({ name: COMMAND_NAME, write: writeAgentModelReport, commandArguments, streams: process });
}
