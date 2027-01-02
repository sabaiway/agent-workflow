#!/usr/bin/env node

import { realpathSync, statSync } from 'node:fs';
import { isAbsolute, sep } from 'node:path';
import { isDirectRun } from '../direct-run.mjs';
import { isHex64 } from '../flow-vocabulary.mjs';
import { PLANS_REL } from '../plan-files.mjs';
import { readPlansInFlight } from '../plan-shape-facts.mjs';
import { RECORD, CHECK, REPORT, ESSENCE_FLAG, DIGEST_FLAG, DIRECTORY_FLAG, EXIT_ACCEPT, EXIT_REFUSE, EXIT_USAGE, LINE_ENDING,
  OUTCOME_LINES, isOperand, readApproval, recordApproval } from './record.mjs';

export { OUTCOME_LINES, readApproval };

const FIRST_ARGUMENT_INDEX = 2;

const parseRecord = ([plan, flag, essenceFile, ...extra]) =>
  isOperand(plan) && flag === ESSENCE_FLAG && isOperand(essenceFile) && !extra.length ? { plan, essenceFile } : undefined;

const parseCheck = ([plan, ...options]) => {
  if (!isOperand(plan)) return undefined;
  if (!options.length) return { plan };
  const [flag, approval, ...extra] = options;
  return flag === DIGEST_FLAG && isHex64(approval) && !extra.length ? { plan, approval } : undefined;
};

const parseReport = (options) => {
  if (!options.length) return {};
  const [flag, target, ...extra] = options;
  return flag === DIRECTORY_FLAG && target && !extra.length ? { target } : undefined;
};

const composeAcceptedLine = (plan, { written, match, entry, recordPath }) => {
  const { approval } = match ?? entry;
  return written ? OUTCOME_LINES.recorded({ plan, approval, recordPath }) : OUTCOME_LINES.accepted(plan, approval);
};

const composeOutcomeLines = (plan, answer) => {
  if (answer.exitCode === EXIT_ACCEPT) return [composeAcceptedLine(plan, answer)];
  const composeStopLine = answer.exitCode === EXIT_REFUSE ? OUTCOME_LINES.refused : OUTCOME_LINES.error;
  const findings = answer.verdict?.result.findings ?? [];
  return [composeStopLine(plan, answer.reason), ...findings.map((finding) => OUTCOME_LINES.finding(plan, finding))];
};

const composePlanLines = (plan, answer) => ({
  exitCode: answer.exitCode,
  malformedLines: (answer.malformedLines ?? []).map((line) => OUTCOME_LINES.malformed(answer.recordPath, line)),
  outcomeLines: composeOutcomeLines(plan, answer),
});

const splitStreams = ({ exitCode, malformedLines, outcomeLines }) => exitCode === EXIT_ACCEPT
  ? { exitCode, diagnosticLines: malformedLines, outputLines: outcomeLines }
  : { exitCode, diagnosticLines: [...malformedLines, ...outcomeLines], outputLines: [] };

const runRecord = ({ plan, essenceFile }, { directory, environment }) =>
  splitStreams(composePlanLines(plan, recordApproval({ directory, environment, plan, essenceFile })));

const runCheck = ({ plan, approval }, { directory, environment }) =>
  splitStreams(composePlanLines(plan, readApproval({ cwd: directory, env: environment, plan, approval })));

const resolveTarget = (directory, target) => {
  const path = realpathSync.native(isAbsolute(target) ? target : `${directory}${sep}${target}`);
  if (!statSync(path).isDirectory()) throw new Error(`${path} is not a directory`);
  return path;
};

const readPlace = (place, read) => {
  try {
    return read();
  } catch (error) {
    throw Object.assign(new Error(error.message, { cause: error }), { place });
  }
};

const countAnswers = (answers, exitCode) => answers.filter((answer) => answer.exitCode === exitCode).length;

const composeCountLine = (answers, untitled) => answers.length
  ? OUTCOME_LINES.counted({
    inFlight: answers.length, accepted: countAnswers(answers, EXIT_ACCEPT), refused: countAnswers(answers, EXIT_REFUSE), untitled,
  })
  : OUTCOME_LINES.noneInFlight(untitled);

const composeReportLines = (answers) => answers.flatMap(({ malformedLines, outcomeLines }, index) => {
  const printedLines = answers.slice(0, index).flatMap((earlier) => earlier.malformedLines);
  return [...malformedLines.filter((line) => !printedLines.includes(line)), ...outcomeLines];
});

const runReport = ({ target }, { directory, environment }) => {
  try {
    const root = target === undefined ? directory : readPlace(target, () => resolveTarget(directory, target));
    const { plans, skipped = 0 } = readPlace(PLANS_REL, () => readPlansInFlight(root));
    const answers = plans.map(({ identity }) => composePlanLines(identity, readApproval({ cwd: root, env: environment, plan: identity })));
    return {
      exitCode: countAnswers(answers, EXIT_USAGE) ? EXIT_USAGE : EXIT_ACCEPT,
      diagnosticLines: [],
      outputLines: [...composeReportLines(answers), composeCountLine(answers, skipped)],
    };
  } catch (error) {
    if (error.place === undefined) throw error;
    return { exitCode: EXIT_USAGE, diagnosticLines: [], outputLines: [OUTCOME_LINES.error(error.place, error.message)] };
  }
};

const commands = Object.freeze({
  [RECORD]: { parse: parseRecord, run: runRecord },
  [CHECK]: { parse: parseCheck, run: runCheck },
  [REPORT]: { parse: parseReport, run: runReport },
});

const runCommand = ([name, ...operands], scope) => {
  const command = Object.hasOwn(commands, name) ? commands[name] : undefined;
  const parsedOperands = command?.parse(operands);
  if (parsedOperands === undefined) return { exitCode: EXIT_USAGE, diagnosticLines: [OUTCOME_LINES.usage()], outputLines: [] };
  return command.run(parsedOperands, scope);
};

export const main = (argv = process.argv.slice(FIRST_ARGUMENT_INDEX), io = {}) => {
  const writeOutput = io.stdout ?? ((text) => process.stdout.write(text));
  const writeDiagnostic = io.stderr ?? ((text) => process.stderr.write(text));
  const { exitCode, diagnosticLines, outputLines } = runCommand(argv, { directory: io.cwd ?? process.cwd(), environment: io.env ?? process.env });
  diagnosticLines.forEach((line) => writeDiagnostic(`${line}${LINE_ENDING}`));
  outputLines.forEach((line) => writeOutput(`${line}${LINE_ENDING}`));
  return exitCode;
};

if (isDirectRun(import.meta.url)) process.exitCode = main();
