#!/usr/bin/env node
// The canon-to-mirror synchronizer's command; the module is scripts/sync-mirrors/ (spec memory/script-family).
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runCli } from './sync-mirrors/index.mjs';

// Compared by real path: an entry reached through a symbolic link resolves to its target.
const isDirectRun = (() => {
  const invoked = process.argv[1];
  if (!invoked) return false;
  try {
    return realpathSync(invoked) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();
if (isDirectRun) process.exitCode = runCli(process.argv.slice(2));
