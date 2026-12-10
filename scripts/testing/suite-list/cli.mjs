import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { isDirectRun } from '../../../agent-workflow-kit/tools/direct-run.mjs';
import { findProjectRoot } from '../../../agent-workflow-memory/references/scripts/shared/index.mjs';
import { MIRROR_PAIRS } from '../../sync-mirrors/index.mjs';
import { describeFinding, inspectSuiteList, readSuiteList } from './list.mjs';

const LIST_PATH = 'scripts/testing/suite-list/suites.json';
const SEPARATOR = '--';
const USAGE = 'usage: node scripts/testing/suite-list/cli.mjs -- <command> [arguments...]';
const PREFIX = 'suite-list: ';
const FAILURE = 1;
const USAGE_FAILURE = 2;
const FIRST_ARGUMENT = 0;
const COMMAND_ARGUMENT = 1;
const OWN_ARGUMENTS_START = 2;
const MINIMUM_ARGUMENTS = OWN_ARGUMENTS_START;
const PROCESS_ARGUMENTS_START = 2;
const INHERIT = 'inherit';

const composeFailure = (message) => ({ code: FAILURE, errorLines: [PREFIX + message] });

const composeFindingLine = (finding) => PREFIX + describeFinding(finding);

const runCommand = ({ command, argumentsList, root, environment, spawn }) => {
  try {
    const child = spawn(command, argumentsList, { cwd: root, stdio: INHERIT, env: environment });
    if (child.error) return composeFailure(`${command}: ${child.error.code ?? child.error.message}`);
    if (child.signal) return composeFailure(`${command}: signal ${child.signal}`);
    if (!Number.isInteger(child.status)) return composeFailure(`${command}: missing exit status`);
    return { code: child.status, errorLines: [] };
  } catch (error) {
    return composeFailure(`${command}: ${error?.message ?? String(error)}`);
  }
};

export const runSuiteList = (argumentsList, { root, environment, spawn }) => {
  if (argumentsList[FIRST_ARGUMENT] !== SEPARATOR || argumentsList.length < MINIMUM_ARGUMENTS) {
    return { code: USAGE_FAILURE, errorLines: [PREFIX + USAGE] };
  }
  try {
    const list = readSuiteList(join(root, LIST_PATH));
    const { findings, files } = inspectSuiteList(root, { list, pairs: MIRROR_PAIRS, environment });
    if (findings.length) return { code: FAILURE, errorLines: findings.map(composeFindingLine) };
    return runCommand({ command: argumentsList[COMMAND_ARGUMENT], argumentsList: [...argumentsList.slice(OWN_ARGUMENTS_START), ...files], root, environment, spawn });
  } catch (error) {
    return composeFailure(error?.message ?? String(error));
  }
};

if (isDirectRun(import.meta.url)) {
  const outcome = runSuiteList(process.argv.slice(PROCESS_ARGUMENTS_START), { root: findProjectRoot(import.meta.url), environment: process.env, spawn: spawnSync });
  for (const line of outcome.errorLines) console.error(line);
  process.exitCode = outcome.code;
}
