import assert from 'node:assert/strict';
import { lstatSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { NPM_LOCK, PACKAGE_JSON } from '../../../references/scripts/shared/index.mjs';
import { escapeRegExp } from '../../repo-lex.mjs';
import {
  accessErrorPattern, assertTreeUnchanged, buildFileNamePattern, createFailingRead, createModuleTest, createReadyLayout,
  createRoot, doNothing, ESLINT_PACKAGE, FIRST_INDEX, KILL_SIGNAL, LINE_SEPARATOR, MISSING_FILE, missingFilePattern,
  NPM, OWN_INSTALL_PATTERN, placeNpmLockfile, PNPM, snapshotTree, STOP_EXIT, writeManifest, YARN,
} from '../project-harness.test.mjs';
import {
  assertSpawnCall, createEslintSpawn, createFailedSpawn, createNpmAnswers, createSignalledSpawn, createSpawnAnswer,
  NPM_CHECK_COMMANDS, NPM_DRY_RUN_COMMAND, NPM_VERSION_COMMAND, WITHHELD_CHECK_PATTERN,
} from '../spawn-harness.test.mjs';

const testInstallCheck = createModuleTest(() => import('./install-check.mjs'));
const testCommandLine = createModuleTest(() => import('../command-line.mjs'));
const WITHHELD = 'withheld';
const FIRST_RELAYED_LINE = 1;
const PRINTED = 'printed';
const INSTALL_CHECK_STATES = Object.freeze({ printed: PRINTED, withheld: WITHHELD });
const OLD_NPM_VERSION = '10.5.9';
const PRERELEASE_NPM_VERSION = '11.0.0-rc.1';
const EMPTY_OUTPUT_LINE = '';
const STDOUT_START_INDEX = -2;
const ERROR_DETAIL = 'npm error detail';
const ERROR_SUMMARY = 'npm error summary';
const VERSION_ERRORS = Object.freeze([
  'npm error Corepack could not provide npm', EMPTY_OUTPUT_LINE, ERROR_DETAIL, 'npm error the network is off', ERROR_SUMMARY,
]);
const FIRST_DRY_RUN_ERROR = 'npm error code ERESOLVE';
const SECOND_DRY_RUN_ERROR = 'npm error   peer typescript from fixture';
const DRY_RUN_ERRORS = Object.freeze([FIRST_DRY_RUN_ERROR, EMPTY_OUTPUT_LINE, ERROR_DETAIL, SECOND_DRY_RUN_ERROR, ERROR_SUMMARY]);
const NPM_SHRINKWRAP = 'npm-shrinkwrap.json';
const VERSION_ONLY = Object.freeze([NPM_VERSION_COMMAND]);
const START_FAILURE_PATTERN = /\bnpm\b.*\b(?:could not|cannot|did not) start\b/i;
const UNFINISHED_CHECK_PATTERN = /\boffline check\b.*\bdid not finish\b/i;
const NO_STATUS_PATTERN = /\b(?:no|missing) (?:exit )?status\b/i;
const RED_CHECK_PATTERN = /already red before the install/;
const printedCheckPatterns = [
  buildFileNamePattern(PACKAGE_JSON),
  buildFileNamePattern(NPM_LOCK),
  buildFileNamePattern(NPM_SHRINKWRAP),
  /\b(?:keep|keeps|keeping|kept)\b/i,
  /\bred\b/i,
  /\b(?:put\b.*\bback|restor\w*)\b/i,
  /\b(?:compar\w*|verif\w*|byte for byte)\b/i,
  OWN_INSTALL_PATTERN,
  /\bnpm ci\b(?!\s+--dry-run)/,
  /\bpending\b/i,
];

const placeLockfileLink = (root) => symlinkSync(join(root, PACKAGE_JSON), join(root, NPM_LOCK));
const refuseLockfileStat = (root) => createFailingRead({ file: join(root, NPM_LOCK), read: lstatSync });
const refuseLockfileRead = (root) => createFailingRead({ file: join(root, NPM_LOCK) });
const answerMissingNpm = createFailedSpawn(MISSING_FILE);
const answerSignal = createSignalledSpawn(KILL_SIGNAL);
const signalPattern = new RegExp(KILL_SIGNAL);
const answerNoStatus = () => createSpawnAnswer({ status: null });
const closeLines = (lines) => `${lines.join(LINE_SEPARATOR)}${LINE_SEPARATOR}`;
const createRedAnswer = (errorLines) => () => createSpawnAnswer({
  status: STOP_EXIT, stderr: closeLines(errorLines.slice(FIRST_INDEX, STDOUT_START_INDEX)), stdout: closeLines(errorLines.slice(STDOUT_START_INDEX)),
});

const installCheckCases = [
  { label: 'withholds for pnpm beside an npm lockfile', packageManager: PNPM, placeLockfile: placeNpmLockfile, patterns: [WITHHELD_CHECK_PATTERN] },
  { label: 'withholds for yarn beside an npm lockfile', packageManager: YARN, placeLockfile: placeNpmLockfile, patterns: [WITHHELD_CHECK_PATTERN] },
  { label: 'withholds for npm with no lockfile', patterns: [WITHHELD_CHECK_PATTERN] },
  { label: 'withholds for npm with a lockfile link', placeLockfile: placeLockfileLink, patterns: [WITHHELD_CHECK_PATTERN] },
  {
    label: 'names a lockfile whose lstat is refused', placeLockfile: placeNpmLockfile, selectLstat: refuseLockfileStat,
    patterns: [buildFileNamePattern(NPM_LOCK), accessErrorPattern],
  },
  {
    label: 'names a regular lockfile whose read is refused', placeLockfile: placeNpmLockfile, selectReadFile: refuseLockfileRead,
    patterns: [buildFileNamePattern(NPM_LOCK), accessErrorPattern],
  },
  {
    label: 'withholds when npm --version cannot start', placeLockfile: placeNpmLockfile, npmAnswers: { answerVersion: answerMissingNpm },
    commands: VERSION_ONLY, patterns: [START_FAILURE_PATTERN, missingFilePattern],
  },
  {
    label: 'withholds when npm --version ends on a signal', placeLockfile: placeNpmLockfile, npmAnswers: { answerVersion: answerSignal },
    commands: VERSION_ONLY, patterns: [START_FAILURE_PATTERN, signalPattern],
  },
  {
    label: 'withholds and relays every line of both streams when npm --version exits non-zero', placeLockfile: placeNpmLockfile,
    npmAnswers: { answerVersion: createRedAnswer(VERSION_ERRORS) }, commands: VERSION_ONLY, patterns: [START_FAILURE_PATTERN],
    errorLines: VERSION_ERRORS,
  },
  {
    label: 'withholds without a dry run under npm 10.5.9', placeLockfile: placeNpmLockfile, npmAnswers: { version: OLD_NPM_VERSION },
    commands: VERSION_ONLY, patterns: [new RegExp(escapeRegExp(OLD_NPM_VERSION))],
  },
  {
    label: 'withholds without a dry run under a prerelease of npm 11', placeLockfile: placeNpmLockfile, npmAnswers: { version: PRERELEASE_NPM_VERSION },
    commands: VERSION_ONLY, patterns: [new RegExp(escapeRegExp(PRERELEASE_NPM_VERSION))],
  },
  {
    label: 'withholds when the dry run cannot start', placeLockfile: placeNpmLockfile, npmAnswers: { answerDryRun: answerMissingNpm },
    commands: NPM_CHECK_COMMANDS, patterns: [UNFINISHED_CHECK_PATTERN, missingFilePattern],
  },
  {
    label: 'withholds when the dry run ends on a signal', placeLockfile: placeNpmLockfile, npmAnswers: { answerDryRun: answerSignal },
    commands: NPM_CHECK_COMMANDS, patterns: [UNFINISHED_CHECK_PATTERN, signalPattern],
  },
  {
    label: 'withholds when the dry run gives no status', placeLockfile: placeNpmLockfile, npmAnswers: { answerDryRun: answerNoStatus },
    commands: NPM_CHECK_COMMANDS, patterns: [UNFINISHED_CHECK_PATTERN, NO_STATUS_PATTERN],
  },
  {
    label: 'withholds and relays every line of both streams when the dry run exits 1', placeLockfile: placeNpmLockfile,
    npmAnswers: { answerDryRun: createRedAnswer(DRY_RUN_ERRORS) }, commands: NPM_CHECK_COMMANDS, patterns: [RED_CHECK_PATTERN],
    errorLines: DRY_RUN_ERRORS,
  },
  {
    label: 'prints the exact command and the red branch after a green dry run under npm 10.6.0', placeLockfile: placeNpmLockfile,
    commands: NPM_CHECK_COMMANDS, expectedState: PRINTED, patterns: printedCheckPatterns,
  },
];

const assertCheckLines = ({ state, lines }, { patterns, errorLines }) => {
  const text = lines.join(LINE_SEPARATOR);
  assert.ok(!text.toLowerCase().includes(ESLINT_PACKAGE), text);
  for (const pattern of patterns) assert.match(text, pattern);
  if (state === WITHHELD) assert.deepEqual(lines.slice(FIRST_RELAYED_LINE), errorLines, text);
  const commandLines = text.split(LINE_SEPARATOR).filter((line) => line.includes(NPM_DRY_RUN_COMMAND));
  assert.deepEqual(commandLines, state === PRINTED ? [NPM_DRY_RUN_COMMAND] : [], text);
};

describe('spec:kit-lint-adopt/S25 describeInstallCheck decides which npm check to print', () => {
  it('exports a frozen record of the two check states', testCommandLine(({ INSTALL_CHECK_STATES: states }) => {
    assert.deepEqual(states, INSTALL_CHECK_STATES);
    assert.ok(Object.isFrozen(states));
  }));

  for (const {
    label, packageManager = NPM, placeLockfile = doNothing, selectLstat = doNothing, selectReadFile = doNothing, npmAnswers,
    commands = [], expectedState = WITHHELD, patterns, errorLines = [],
  } of installCheckCases) {
    it(label, testInstallCheck(({ describeInstallCheck }, context) => {
      const root = createRoot(context);
      writeManifest(root);
      placeLockfile(root);
      const before = snapshotTree(root);
      const { calls, spawnSync } = createEslintSpawn(createNpmAnswers(npmAnswers));
      const layout = createReadyLayout(packageManager);
      const check = describeInstallCheck({ root, layout, seams: { spawnSync, lstat: selectLstat(root), readFile: selectReadFile(root) } });
      assert.equal(calls.length, commands.length);
      calls.forEach((call, index) => assertSpawnCall(call, { root, command: commands[index] }));
      assertTreeUnchanged(root, before);
      assert.equal(check.state, expectedState, check.lines.join(LINE_SEPARATOR));
      assertCheckLines(check, { patterns, errorLines });
    }));
  }
});
