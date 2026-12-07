import { EXIT_FAILURE, EXIT_SUCCESS, EXIT_USAGE, fail } from './failure.mjs';
import { repositoryRoot } from './manifest.mjs';
import { applyChange, planAllMirrors } from './mirrors.mjs';

const USAGE = 'usage: sync-mirrors.mjs [--check] [--root <dir>]';
const LOG_PREFIX = '[sync-mirrors]';
const HELP_FLAGS = Object.freeze(['--help', '-h']);
const CHECK_FLAG = '--check';
const ROOT_FLAG = '--root';
const PREVIEW_PREFIX = 'would';
const NO_OPTIONS = Object.freeze({ check: false, help: false });

const readArgument = (parsing, argument) => {
  if (parsing.awaitingRoot && argument === undefined) throw fail(EXIT_USAGE, `${ROOT_FLAG} requires a directory argument`);
  if (parsing.awaitingRoot) return { options: { ...parsing.options, root: argument }, awaitingRoot: false };
  if (HELP_FLAGS.includes(argument)) return { ...parsing, options: { ...parsing.options, help: true } };
  if (argument === CHECK_FLAG) return { ...parsing, options: { ...parsing.options, check: true } };
  if (argument !== ROOT_FLAG) throw fail(EXIT_USAGE, `unknown argument "${argument}"\n${USAGE}`);
  return { ...parsing, awaitingRoot: true };
};

const parseArguments = (argumentList) => {
  const parsed = Array.from(argumentList).reduce(readArgument, { options: NO_OPTIONS, awaitingRoot: false });
  return parsed.awaitingRoot ? readArgument(parsed, undefined).options : parsed.options;
};

// --check is report-only: it applies nothing and names each would-be change.
const applyOrPreviewChange = (change, check) => (check ? `${PREVIEW_PREFIX} ${change.action}` : applyChange(change));

const syncAndReportPlan = ({ plan, check, log }) => {
  for (const change of plan.changes) log(`${plan.family}: ${applyOrPreviewChange(change, check)} ${change.relativePath}`);
  log(`${plan.family}: ${plan.changes.length} change(s), ${plan.identical} identical`);
  return plan.changes.length;
};

const syncMirrors = ({ root, check, log }) => {
  const total = planAllMirrors(root).map((plan) => syncAndReportPlan({ plan, check, log })).reduce((sum, count) => sum + count, 0);
  if (total === 0) {
    log(`${LOG_PREFIX} all mirrors in sync — nothing to do.`);
    return EXIT_SUCCESS;
  }
  if (check) {
    log(`${LOG_PREFIX} ${total} would-be change(s) — run without --check to apply.`);
    return EXIT_FAILURE;
  }
  log(`${LOG_PREFIX} applied ${total} change(s).`);
  return EXIT_SUCCESS;
};

export const runCli = (argumentList, context = {}) => {
  const { log = console.log, logError = console.error, root: defaultRoot = repositoryRoot } = context;
  try {
    const options = parseArguments(argumentList);
    if (options.help) {
      log(USAGE);
      return EXIT_SUCCESS;
    }
    return syncMirrors({ root: options.root ?? defaultRoot, check: options.check, log });
  } catch (error) {
    logError(`${LOG_PREFIX} ${error.message}`);
    return error.exitCode ?? EXIT_FAILURE;
  }
};
