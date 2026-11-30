#!/usr/bin/env node
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { PACKAGE_JSON } from '../../references/scripts/shared/index.mjs';
import { assertDocsAiDeployment, writeDocsAiFileAtomic } from '../atomic-write.mjs';
import { mergeCheckerGates } from '../checker-gates.mjs';
import { isDirectRun } from '../direct-run.mjs';
import { GATES_REL } from '../gates-declaration.mjs';
import { loadExistingDeclaration, TRUST_CHAIN_DISCLOSURE } from '../gates-init.mjs';
import { escapeForLine } from '../source-size-refusal.mjs';
import { composeCommandLine, CWD_FLAG, DECLARE_FLAG } from './probe.mjs';
import { READ_OUTCOMES, readScriptGates, SCRIPT_STATES } from './read.mjs';

const HELP_FLAG = '--help';
const APPLY_FLAG = '--apply';
const FLAG_PREFIX = '-';
const SUCCESS = 0;
const STOP = 1;
const USAGE_EXIT = 2;
const ARGV_OFFSET = 2;
const USAGE = 'usage: script-gate/cli.mjs --cwd <project> --declare <script>... [--apply] | --help';
const RUN_DISCLOSURE = 'The gate runs the script by its name, its current body and the pre and post scripts the package manager applies, at every run; a later edit of the script changes what the gate runs.';
const COMMIT_DISCLOSURE = 'Where the kit\'s commit guard is armed, a red run of a declared gate fails the commit; otherwise the gate runs whenever the gate matrix runs.';
const WRITE_NOUN = 'a gate declaration';
const [, offeredState] = SCRIPT_STATES;
const [, stoppedOutcome, noManifestOutcome, noDeclarationOutcome] = READ_OUTCOMES;

const parseTokens = (tokens, parsed) => {
  if (!tokens.length) return parsed;
  const [flag, ...rest] = tokens;
  if (flag === APPLY_FLAG && !parsed.apply) return parseTokens(rest, { ...parsed, apply: true });
  if (flag !== CWD_FLAG && flag !== DECLARE_FLAG) return undefined;
  const [argument, ...after] = rest;
  if (!argument || argument.startsWith(FLAG_PREFIX)) return undefined;
  if (flag === DECLARE_FLAG) return parseTokens(after, { ...parsed, names: [...new Set([...parsed.names, argument])] });
  if (parsed.cwd !== undefined) return undefined;
  return parseTokens(after, { ...parsed, cwd: argument });
};

const checkDirectory = (root, deps) => {
  try {
    if (!(deps.stat ?? statSync)(root).isDirectory()) return `${CWD_FLAG} names no directory: ${escapeForLine(root)}`;
    return undefined;
  } catch (error) {
    return `${CWD_FLAG} cannot read directory ${escapeForLine(root)}: ${escapeForLine(error?.message ?? error)}`;
  }
};

const printPreviewEntry = (script, log) => {
  log(JSON.stringify(script.entry));
  log(`${script.name}: ${escapeForLine(script.body)}`);
  if (script.pre !== undefined) log(`pre${script.name}: ${escapeForLine(script.pre)}`);
  if (script.post !== undefined) log(`post${script.name}: ${escapeForLine(script.post)}`);
};

const applyEntries = ({ root, scripts, deps, log }) => {
  const loaded = loadExistingDeclaration(root, deps);
  if (loaded.outcome === 'missing') throw new Error(`${GATES_REL} is absent`);
  const entries = scripts.map(({ entry }) => entry);
  const merge = mergeCheckerGates(loaded, entries, root);
  if (merge.refusal) throw new Error(`${GATES_REL}: ${merge.refusal}: ${merge.detail}`);
  writeDocsAiFileAtomic(root, GATES_REL, merge.body, deps, { noun: WRITE_NOUN, rel: GATES_REL });
  entries.forEach((entry) => log(JSON.stringify(entry)));
  log(TRUST_CHAIN_DISCLOSURE);
};

const judgeSelection = (reading, names) => {
  if (reading.outcome === stoppedOutcome) throw new Error(reading.cause);
  if (reading.outcome === noManifestOutcome) throw new Error(`${PACKAGE_JSON} is absent or not a regular file`);
  if (reading.outcome === noDeclarationOutcome) throw new Error(`${GATES_REL} is absent`);
  const offered = new Map(reading.scripts.filter(({ state }) => state === offeredState).map((script) => [script.name, script]));
  const refused = names.filter((name) => !offered.has(name));
  if (refused.length) return { refusal: `${DECLARE_FLAG} names scripts not offered: ${refused.map(escapeForLine).join(', ')} (offered: ${[...offered.keys()].join(', ') || 'none'})` };
  return { scripts: names.map((name) => offered.get(name)) };
};

const execute = ({ root, options, deps, log, error }) => {
  assertDocsAiDeployment(root, deps, { noun: WRITE_NOUN, rel: GATES_REL });
  const selection = judgeSelection(readScriptGates({ root, deps }), options.names);
  if (selection.refusal) {
    error(`${USAGE} — ${selection.refusal}`);
    return USAGE_EXIT;
  }
  if (options.apply) {
    applyEntries({ root, scripts: selection.scripts, deps, log });
    return SUCCESS;
  }
  selection.scripts.forEach((script) => printPreviewEntry(script, log));
  log(RUN_DISCLOSURE);
  log(COMMIT_DISCLOSURE);
  log(TRUST_CHAIN_DISCLOSURE);
  log(`${composeCommandLine(root, options.names)} ${APPLY_FLAG}`);
  return SUCCESS;
};

export const main = (argv, deps = {}) => {
  const log = deps.log ?? console.log;
  const error = deps.error ?? console.error;
  if (argv.length === 1 && argv[0] === HELP_FLAG) {
    log(USAGE);
    return SUCCESS;
  }
  const options = parseTokens(argv, { names: [], apply: false });
  if (!options?.cwd || !options.names.length) {
    error(USAGE);
    return USAGE_EXIT;
  }
  const root = resolve(options.cwd);
  const directoryProblem = checkDirectory(root, deps);
  if (directoryProblem) {
    error(`${USAGE} — ${directoryProblem}`);
    return USAGE_EXIT;
  }
  try {
    return execute({ root, options, deps, log, error });
  } catch (failure) {
    error(escapeForLine(failure?.message ?? String(failure)));
    return STOP;
  }
};

if (isDirectRun(import.meta.url)) process.exitCode = main(process.argv.slice(ARGV_OFFSET));
