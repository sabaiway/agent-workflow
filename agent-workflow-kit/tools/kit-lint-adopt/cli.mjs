#!/usr/bin/env node
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { assertDocsAiDeployment } from '../atomic-write.mjs';
import { isDirectRun } from '../direct-run.mjs';
import { applyAdopt, previewAdopt } from './adopt.mjs';
import { previewMigrate } from './migrate.mjs';
import { applyPrune } from './prune.mjs';
import { applyRefresh, previewRefresh } from './refresh.mjs';
import { APPLY_FLAG, COMMAND_SEPARATOR, WORKING_DIRECTORY_FLAG, EMPTY_TEXT, EXIT_CODES, HELP_FLAG, MIGRATE_FLAG, PRUNE_FLAG, REFRESH_FLAG } from './command-line.mjs';
import { BELOW_LOWEST_VERSION, PREVIEW_NO_WRITES } from './probe.mjs';
import { MISSING_ENTRY } from './project/index.mjs';

const FLAG_PREFIX = '-';
const FIRST_ARGUMENT_INDEX = 2;
const MISSING_DIRECTORY_CODES = Object.freeze([MISSING_ENTRY, 'ENOTDIR']);

const usage = `usage: kit-lint-adopt/cli.mjs [${APPLY_FLAG} | ${REFRESH_FLAG} [${APPLY_FLAG}] | ${PRUNE_FLAG} | ${MIGRATE_FLAG}] [${WORKING_DIRECTORY_FLAG} <dir>] | ${HELP_FLAG}

The kit's lint gate for a JS or TS project. In previews ${PREVIEW_NO_WRITES}. No flag previews the adopt; ${APPLY_FLAG} runs it:
the count of old violations, --suppress-all once, the gate run, the record, then the kit-lint gate declared.
${REFRESH_FLAG} previews the upgrade's refresh and ${REFRESH_FLAG} ${APPLY_FLAG} records old violations only for the checks
the kit added or changed; ${PRUNE_FLAG} lowers the suppressions after a fix of old code and runs the gate.
${MIGRATE_FLAG} previews the migration of needed pinned packages ${BELOW_LOWEST_VERSION},
an installed TypeScript never among them; it takes no ${APPLY_FLAG}.
The kit installs no package: a preview prints the install line the agent runs on the yes.
Exit ${EXIT_CODES.success}: a preview that can go on, an applied step or nothing to do; ${EXIT_CODES.stop}: a stop, each cause named; ${EXIT_CODES.usage}: usage.`;

const modeRunners = Object.freeze({
  [EMPTY_TEXT]: previewAdopt,
  [APPLY_FLAG]: applyAdopt,
  [REFRESH_FLAG]: previewRefresh,
  [[APPLY_FLAG, REFRESH_FLAG].join(COMMAND_SEPARATOR)]: applyRefresh,
  [PRUNE_FLAG]: applyPrune,
  [MIGRATE_FLAG]: previewMigrate,
  [HELP_FLAG]: undefined,
});
const KNOWN_FLAGS = Object.freeze([APPLY_FLAG, REFRESH_FLAG, PRUNE_FLAG, MIGRATE_FLAG, HELP_FLAG]);

const parseTokens = (tokens, parsed) => {
  if (!tokens.length) return parsed;
  const [argument, ...rest] = tokens;
  if (argument === WORKING_DIRECTORY_FLAG) {
    const [directory, ...after] = rest;
    if (!directory || directory.startsWith(FLAG_PREFIX)) return undefined;
    return parseTokens(after, { ...parsed, directories: [...parsed.directories, directory] });
  }
  if (!KNOWN_FLAGS.includes(argument) || parsed.flags.includes(argument)) return undefined;
  return parseTokens(rest, { ...parsed, flags: [...parsed.flags, argument] });
};

const parseArguments = (argumentsList) => {
  const parsed = parseTokens(argumentsList, { flags: [], directories: [] });
  if (parsed === undefined) return undefined;
  const mode = [...parsed.flags].sort().join(COMMAND_SEPARATOR);
  const [directory, ...moreDirectories] = parsed.directories;
  if (moreDirectories.length || !Object.hasOwn(modeRunners, mode) || (mode === HELP_FLAG && directory !== undefined)) return undefined;
  return { mode, directory };
};

const checkDirectory = (directory, seams) => {
  const notDirectory = `${WORKING_DIRECTORY_FLAG} names no directory: ${directory}`;
  try {
    return (seams.stat ?? statSync)(resolve(directory)).isDirectory() ? undefined : notDirectory;
  } catch (error) {
    if (MISSING_DIRECTORY_CODES.includes(error.code)) return notDirectory;
    return `${WORKING_DIRECTORY_FLAG} cannot read ${directory} (${error.code ?? error.message})`;
  }
};

export const main = (argumentsList, seams = {}) => {
  const log = seams.log ?? console.log;
  const reportError = seams.error ?? console.error;
  const parsed = parseArguments(argumentsList);
  if (parsed === undefined) {
    reportError(`arguments not accepted: ${JSON.stringify(argumentsList)}\n${usage}`);
    return EXIT_CODES.usage;
  }
  if (parsed.mode === HELP_FLAG) {
    log(usage);
    return EXIT_CODES.success;
  }
  const directoryStop = parsed.directory === undefined ? undefined : checkDirectory(parsed.directory, seams);
  if (directoryStop) {
    reportError(directoryStop);
    return EXIT_CODES.usage;
  }
  const root = resolve(parsed.directory ?? process.cwd());
  const flowSeams = { env: process.env, reportError, ...seams };
  try {
    assertDocsAiDeployment(root, seams);
    const answer = modeRunners[parsed.mode]({ root, seams: flowSeams });
    const print = answer.code === EXIT_CODES.success ? log : reportError;
    answer.lines.forEach((line) => print(line));
    return answer.code;
  } catch (failure) {
    reportError(failure?.message ?? String(failure));
    return EXIT_CODES.stop;
  }
};

if (isDirectRun(import.meta.url)) process.exitCode = main(process.argv.slice(FIRST_ARGUMENT_INDEX));
