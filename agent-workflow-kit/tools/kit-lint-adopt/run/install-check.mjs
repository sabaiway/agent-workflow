import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareVersionToBounds, VERSION_ANSWERS } from '../../../references/scripts/kit-lint/index.mjs';
import { NPM_LOCK, PACKAGE_JSON } from '../../../references/scripts/shared/index.mjs';
import { COREPACK_NO_NETWORK } from '../../gates-init.mjs';
import { EMPTY_TEXT, INSTALL_CHECK_STATES } from '../command-line.mjs';
import { describeCannotBeRead, isRegularFile, NPM } from '../project/index.mjs';
import { RUN_STATES, runCommand } from './command.mjs';

const NPM_SUCCESS = 0;
const NPM_DRY_RUN_LOWEST = '10.6.0';
const NPM_SHRINKWRAP = 'npm-shrinkwrap.json';
const VERSION_COMMAND = `${COREPACK_NO_NETWORK} ${NPM} --version`;
const PROJECT_INSTALL = `${NPM} ci`;
const DRY_RUN_COMMAND = `${COREPACK_NO_NETWORK} ${PROJECT_INSTALL} --dry-run --offline --ignore-scripts`;
const OUTPUT_LINE_BOUNDARY = /\r?\n/u;
const FINAL_LINE_BOUNDARY = /\r?\n$/u;
const WITHHELD_PREFIX = "install check withheld: the packages' peer contracts are not checked here";
const LOCKFILE_REQUIRED = `the kit runs ${NPM}'s own check only in an ${NPM} project with a regular ${NPM_LOCK}`;
const NPM_START_FAILURE = `${NPM} could not start`;
const UNFINISHED_CHECK = `${NPM}'s offline check did not finish`;
const ALREADY_RED = `${NPM}'s offline check is already red before the install`;
const CHECK_TIMING = `${NPM}'s own check of ${PACKAGE_JSON}, the lockfile and the packages' peer contracts: run it in the project root only after an install that exited ${NPM_SUCCESS}`;
const KEEP_FILES = `before the install, keep the bytes of each of ${PACKAGE_JSON}, ${NPM_LOCK} and ${NPM_SHRINKWRAP} that stands. If a file cannot be kept, stop before the install.`;
const RED_CHECK = `any exit other than ${NPM_SUCCESS} is red, including a check that could not start or was interrupted. Put each kept file back and compare it byte for byte. Name any file that cannot be put back with its cause. Only once every kept file is back and compared, run the project's own install (${PROJECT_INSTALL}) once, outside the sandbox at once, and relay npm's lines, a failure of that install whole. Run no apply and leave the item pending.`;

const withholdCheck = (cause, details = []) => ({
  state: INSTALL_CHECK_STATES.withheld,
  lines: [`${WITHHELD_PREFIX}: ${cause}`, ...details],
});

const checkLockfile = (layout, { root, seams }) => {
  if (layout.packageManager !== NPM) return LOCKFILE_REQUIRED;
  const file = join(root, NPM_LOCK);
  try {
    if (!isRegularFile(file, seams)) return LOCKFILE_REQUIRED;
    (seams.readFile ?? readFileSync)(file);
    return undefined;
  } catch (error) {
    return describeCannotBeRead(NPM_LOCK, error);
  }
};

const splitStreamLines = (stream) => stream.replace(FINAL_LINE_BOUNDARY, EMPTY_TEXT).split(OUTPUT_LINE_BOUNDARY);

const selectPrintedLines = ({ stderr, stdout }) => [stderr, stdout].filter(Boolean).flatMap(splitStreamLines);

export const describeInstallCheck = ({ root, layout, seams = {} }) => {
  const lockfileStop = checkLockfile(layout, { root, seams });
  if (lockfileStop !== undefined) return withholdCheck(lockfileStop);
  const npmRun = { root, subject: NPM, seams };
  const versionRun = runCommand({ ...npmRun, command: VERSION_COMMAND });
  if (versionRun.state === RUN_STATES.failed) return withholdCheck(`${NPM_START_FAILURE} (${versionRun.cause})`);
  if (versionRun.status !== NPM_SUCCESS) return withholdCheck(`${NPM_START_FAILURE} (exit ${versionRun.status})`, selectPrintedLines(versionRun));
  const version = versionRun.stdout.trim();
  if (compareVersionToBounds(version, { lowest: NPM_DRY_RUN_LOWEST }) !== VERSION_ANSWERS.inside) {
    return withholdCheck(`${NPM} reports ${JSON.stringify(version)}. The check needs an exact release from ${NPM_DRY_RUN_LOWEST} up. An older ${NPM} would run the dry run as a real install.`);
  }
  const dryRun = runCommand({ ...npmRun, command: DRY_RUN_COMMAND });
  if (dryRun.state === RUN_STATES.failed) return withholdCheck(`${UNFINISHED_CHECK} (${dryRun.cause})`);
  if (dryRun.status !== NPM_SUCCESS) return withholdCheck(`${ALREADY_RED} (exit ${dryRun.status})`, selectPrintedLines(dryRun));
  return { state: INSTALL_CHECK_STATES.printed, lines: [CHECK_TIMING, DRY_RUN_COMMAND, KEEP_FILES, RED_CHECK] };
};
