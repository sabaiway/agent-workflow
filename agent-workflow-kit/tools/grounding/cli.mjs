#!/usr/bin/env node
import { tmpdir } from 'node:os';
import { isDirectRun } from '../direct-run.mjs';
import { runGrounding } from './index.mjs';
import { LINE_END } from './payload/index.mjs';

const ARGUMENT_START = 2;
const terminateLine = (text) => text.endsWith(LINE_END) ? text : text + LINE_END;

if (isDirectRun(import.meta.url)) {
  const answer = runGrounding(process.argv.slice(ARGUMENT_START), { workingDirectory: process.cwd(), environment: process.env, temporaryDirectory: tmpdir() });
  if (answer.stdout) process.stdout.write(terminateLine(answer.stdout));
  if (answer.stderr) process.stderr.write(terminateLine(answer.stderr));
  process.exitCode = answer.code;
}
