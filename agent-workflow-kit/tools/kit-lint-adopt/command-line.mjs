import { join } from 'node:path';
import { shellQuoteArg } from '../repo-lex.mjs';

export const APPLY_FLAG = '--apply';
export const REFRESH_FLAG = '--refresh';
export const MIGRATE_FLAG = '--migrate';
export const PRUNE_FLAG = '--prune';
export const WORKING_DIRECTORY_FLAG = '--cwd';
export const HELP_FLAG = '--help';
export const COMMAND_SEPARATOR = ' ';
export const LIST_SEPARATOR = ', ';
export const EMPTY_TEXT = '';
export const ITEM_PREFIX = '  - ';
export const EXIT_CODES = Object.freeze({ success: 0, stop: 1, usage: 2 });
export const INSTALL_CHECK_STATES = Object.freeze({ printed: 'printed', withheld: 'withheld' });
const COMMAND_FILE = 'cli.mjs';
export const commandPath = join(import.meta.dirname, COMMAND_FILE);
const NODE_COMMAND = 'node';
const APPLY_ON_YES = "apply on the user's yes";
const AFTER_INSTALL = ', after the install line';
const GREEN_CHECK = ' and its green check';
const applyTiming = Object.freeze({
  [INSTALL_CHECK_STATES.printed]: `${AFTER_INSTALL}${GREEN_CHECK}`,
  [INSTALL_CHECK_STATES.withheld]: AFTER_INSTALL,
});

export const composeStop = (head, cause) => ({ code: EXIT_CODES.stop, lines: [`${head} stopped — ${cause}`] });

export const composeCommandLine = (flags, root) => [NODE_COMMAND, shellQuoteArg(commandPath), ...flags, WORKING_DIRECTORY_FLAG, shellQuoteArg(root)].join(COMMAND_SEPARATOR);

export const composeApplyLine = ({ flags, root, installCheck }) =>
  `${APPLY_ON_YES}${applyTiming[installCheck] ?? EMPTY_TEXT}: ${composeCommandLine(flags, root)}`;
