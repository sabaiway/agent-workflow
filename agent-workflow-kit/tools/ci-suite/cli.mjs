#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { setTimeout as pause } from 'node:timers/promises';
import { isDirectRun } from '../direct-run.mjs';
import { runGhProcess, runGitProcess } from '../git-process/index.mjs';
import { runCiSuite } from './ci-suite.mjs';
import { LINE_FEED } from './runs.mjs';

const ARGUMENT_START = 2;

if (isDirectRun(import.meta.url)) {
  process.exitCode = await runCiSuite(process.argv.slice(ARGUMENT_START), {
    directory: process.cwd(), environment: process.env, temporaryDirectory: tmpdir(),
    runGit: runGitProcess, runGh: runGhProcess, spawnSynchronously: spawnSync,
    readClock: () => Math.floor(performance.now()), pause,
    writeOutput: (line) => process.stdout.write(line + LINE_FEED), writeError: (line) => process.stderr.write(line + LINE_FEED),
  });
}
