import { resolve } from 'node:path';
import { SETTINGS_FILE } from '../velocity-profile.mjs';
import { STOP, applyCoreSeeds } from './apply.mjs';
import { describeNothingToRemove, planCoreSeeds } from './plan.mjs';

const APPLY_FLAG = '--apply';
const PREVIEW_FLAG = '--dry-run';
const DIRECTORY_FLAG = '--cwd';
const HELP_FLAG = '--help';
const FLAG_PREFIX = '-';
const knownFlags = Object.freeze([APPLY_FLAG, PREVIEW_FLAG, DIRECTORY_FLAG, HELP_FLAG]);
const SUCCESS = 0;
const USAGE_ERROR = 2;
const EMPTY = '';
const LINE_END = '\n';
const USAGE = 'usage: core-seeds [--dry-run | --apply] [--cwd <dir>] [--help]';
const REPEATED_FLAG = 'repeated flag';
const UNKNOWN_FLAG = 'unknown argument';
const DIRECTORY_REQUIRED = '--cwd needs a directory argument';
const CONFLICTING_MODES = '--apply and --dry-run cannot be used together';
const PREVIEW_HEADER = 'core-seeds — DRY RUN (no changes)';
const CONFIGURATION_WARNING = 'You may have written an entry by hand and the change takes that configuration away.';
const REDUCTIONS_NOTE = 'See the core-seeds note of the recommendations.md mode document for the declared reductions.';
const REMOVE_LABEL = 'would remove';
const HOOK_LABEL = 'would write current';

const failUsage = (message) => Object.assign(new Error(message), { exitCode: USAGE_ERROR });

const parseArguments = (commandArguments, options) => {
  const [flag, ...remaining] = commandArguments;
  if (flag === undefined) return options;
  if (!knownFlags.includes(flag)) throw failUsage(`${UNKNOWN_FLAG}: ${flag}`);
  if (options.flags.includes(flag)) throw failUsage(`${REPEATED_FLAG}: ${flag}`);
  const flags = [...options.flags, flag];
  if (flag === DIRECTORY_FLAG) {
    const [directory, ...rest] = remaining;
    if (!directory || directory.startsWith(FLAG_PREFIX)) throw failUsage(DIRECTORY_REQUIRED);
    return parseArguments(rest, { flags, directory });
  }
  return parseArguments(remaining, { ...options, flags });
};

const describePreview = (plan) => {
  if (!plan.projectEntries.length) return [describeNothingToRemove(plan)];
  const lines = [PREVIEW_HEADER, `${SETTINGS_FILE}: ${REMOVE_LABEL}`, ...plan.projectEntries];
  if (plan.hookChange) lines.push(`${plan.hookChange.path}: ${HOOK_LABEL}`);
  return [...lines, CONFIGURATION_WARNING, REDUCTIONS_NOTE];
};

const answerSuccess = (text) => ({ code: SUCCESS, stdout: text + LINE_END, stderr: EMPTY });

export const runCoreSeeds = (commandArguments, { workingDirectory, dependencies }) => {
  try {
    const { flags, directory } = parseArguments(commandArguments, { flags: [], directory: workingDirectory });
    if (flags.includes(APPLY_FLAG) && flags.includes(PREVIEW_FLAG)) throw failUsage(CONFLICTING_MODES);
    if (flags.includes(HELP_FLAG)) return answerSuccess(USAGE);
    const root = resolve(workingDirectory, directory);
    const lines = flags.includes(APPLY_FLAG)
      ? applyCoreSeeds({ root }, dependencies).lines
      : describePreview(planCoreSeeds({ root }, dependencies));
    return answerSuccess(lines.join(LINE_END));
  } catch (error) {
    return { code: error.exitCode ?? STOP, stdout: EMPTY, stderr: error.message + LINE_END };
  }
};
