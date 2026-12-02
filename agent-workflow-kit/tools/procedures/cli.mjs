#!/usr/bin/env node
import { homedir } from 'node:os';
import { isDirectRun } from '../direct-run.mjs';
import { runProcedures } from './index.mjs';

if (isDirectRun(import.meta.url)) {
  const answer = runProcedures(process.argv.slice(2), { workingDirectory: process.cwd(), environment: process.env, home: homedir() });
  if (answer.stdout) console.log(answer.stdout);
  if (answer.stderr) console.error(answer.stderr);
  process.exit(answer.code);
}
