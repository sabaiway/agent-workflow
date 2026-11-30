#!/usr/bin/env node
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { assertDocsAiDeployment } from '../atomic-write.mjs';
import { isDirectRun } from '../direct-run.mjs';
import { applyAdopt, previewAdopt } from './adopt.mjs';
import { MIGRATE_STOP, previewMigrate } from './migrate.mjs';
import { APPLY_FLAG, MIGRATE_FLAG, PRUNE_FLAG, REFRESH_FLAG } from './probe.mjs';
import { applyPrune, applyRefresh, checkLinkedWorkTree, previewRefresh } from './refresh.mjs';

const HELP_FLAG = '--help';
const CWD_FLAG = '--cwd';
const SUCCESS = 0;
const STOP = 1;
const USAGE_EXIT = 2;
const FLAG_PREFIX = '-';
const SET_SEPARATOR = ' ';
const ADOPT_STOP = 'kit-lint adopt: stopped —';

const USAGE = `usage: kit-lint-adopt/cli.mjs [--apply | --refresh [--apply] | --prune | --migrate] [--cwd <dir>] | --help

The kit's lint gate for a JS or TS project. No flag previews the adopt and writes nothing; --apply runs it:
the count of old violations, --suppress-all once, the gate run, the record, then the kit-lint gate declared.
--refresh previews the upgrade's refresh and --refresh --apply records old violations only for the checks
the kit added or changed; --prune lowers the suppressions after a fix of old code and runs the gate.
--migrate previews the migration of needed pinned packages outside their range; it takes no --apply.
The kit installs no package: a preview prints the install line the agent runs on the yes.
Exit 0: a preview that can go on, an applied step or nothing to do; 1: a stop, each cause named; 2: usage.`;

const linkedModes = Object.freeze(['', APPLY_FLAG, MIGRATE_FLAG]);
const modeRunners = Object.freeze({
  '': previewAdopt,
  [APPLY_FLAG]: applyAdopt,
  [REFRESH_FLAG]: previewRefresh,
  [[APPLY_FLAG, REFRESH_FLAG].join(SET_SEPARATOR)]: applyRefresh,
  [PRUNE_FLAG]: applyPrune,
  [MIGRATE_FLAG]: previewMigrate,
  [HELP_FLAG]: null,
});
const knownFlags = Object.freeze([APPLY_FLAG, REFRESH_FLAG, PRUNE_FLAG, MIGRATE_FLAG, HELP_FLAG]);

const parseTokens = (tokens, parsed) => {
  if (!tokens.length) return parsed;
  const [arg, ...rest] = tokens;
  if (arg === CWD_FLAG) {
    const [value, ...after] = rest;
    if (value === undefined || value.startsWith(FLAG_PREFIX)) return null;
    return parseTokens(after, { ...parsed, cwds: [...parsed.cwds, value] });
  }
  if (!knownFlags.includes(arg) || parsed.flags.includes(arg)) return null;
  return parseTokens(rest, { ...parsed, flags: [...parsed.flags, arg] });
};

const parseArgs = (argv) => {
  const parsed = parseTokens(argv, { flags: [], cwds: [] });
  if (parsed === null) return null;
  const set = [...parsed.flags].sort().join(SET_SEPARATOR);
  if (parsed.cwds.length > 1 || !Object.hasOwn(modeRunners, set) || (set === HELP_FLAG && parsed.cwds.length)) return null;
  return { set, cwd: parsed.cwds[0] };
};

const isDirectory = (dir, deps) => {
  try {
    return (deps.stat ?? statSync)(dir).isDirectory();
  } catch {
    return false;
  }
};

export const main = (argv = process.argv.slice(2), deps = {}) => {
  const log = deps.log ?? console.log;
  const error = deps.error ?? console.error;
  const args = parseArgs(argv);
  if (args === null) {
    error(USAGE);
    return USAGE_EXIT;
  }
  if (args.set === HELP_FLAG) {
    log(USAGE);
    return SUCCESS;
  }
  if (args.cwd !== undefined && !isDirectory(resolve(args.cwd), deps)) {
    error(`${CWD_FLAG} names no directory: ${args.cwd}`);
    return USAGE_EXIT;
  }
  const root = resolve(args.cwd ?? process.cwd());
  const flowDeps = { env: process.env, ...deps };
  try {
    assertDocsAiDeployment(root, deps);
    const linked = linkedModes.includes(args.set) ? checkLinkedWorkTree(root, flowDeps) : null;
    if (linked) {
      error(`${args.set === MIGRATE_FLAG ? MIGRATE_STOP : ADOPT_STOP} ${linked}`);
      return STOP;
    }
    const answer = modeRunners[args.set]({ root, deps: flowDeps });
    answer.lines.forEach((line) => (answer.code === SUCCESS ? log : error)(line));
    return answer.code;
  } catch (failure) {
    error(failure?.message ?? String(failure));
    return STOP;
  }
};

if (isDirectRun(import.meta.url)) process.exitCode = main(process.argv.slice(2));
