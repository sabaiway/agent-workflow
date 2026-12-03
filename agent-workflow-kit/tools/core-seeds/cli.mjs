#!/usr/bin/env node
import { isDirectRun } from '../direct-run.mjs';
import { runCoreSeeds } from './run.mjs';

const ARGUMENT_START = 2;

if (isDirectRun(import.meta.url)) {
  const answer = runCoreSeeds(process.argv.slice(ARGUMENT_START), { workingDirectory: process.cwd() });
  process.stdout.write(answer.stdout);
  process.stderr.write(answer.stderr);
  process.exitCode = answer.code;
}
