#!/usr/bin/env node
import { setTimeout as pause } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { findRun, parseGitHubRepository, waitForRun } from '../../agent-workflow-kit/tools/ci-suite/index.mjs';
import { isDirectRun } from '../../agent-workflow-kit/tools/direct-run.mjs';
import { runGhProcess, runGitProcess } from '../../agent-workflow-kit/tools/git-process/index.mjs';
import { loadGhToken, REPO_ROOT as repositoryRoot } from './dispatch-publish.mjs';

const GREEN_EXIT = 0;
const NO_ANSWER_EXIT = 1;
const REFUSED_EXIT = 2;
const SUCCESS_STATUS = 0;
const ARGUMENT_START = 2;
const TEXT_OPTION = Object.freeze({ type: 'string', multiple: true });
const OPTIONS = Object.freeze({ ref: TEXT_OPTION, head: TEXT_OPTION, 'token-file': TEXT_OPTION });
const GITHUB_HOST = 'github.com';
const REMOTE = 'origin';
const FETCH_FLAGS = Object.freeze([]);
const PUSH_FLAGS = Object.freeze(['--push', '--all']);
const WORKFLOW = 'ci.yml';
const SUCCESS = 'success';
const READ = 'read';
const NONE = 'none';
const LIMIT = 'limit';
const FAILED = 'failed';
const SPACE = ' ';
const EMPTY_TEXT = '';
const LINE_FEED = '\n';
const LAST_LINE_END = /\r?\n$/;
const HIDDEN_TOKEN = '<token>';
const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const LOOK_INTERVAL = 15 * SECOND;
const LONGEST_APPEARANCE = 2 * MINUTE;
const LONGEST_WAIT = 60 * MINUTE;

const takeOnlyValue = (values, option) => {
  const [value, ...repeatedValues] = values[option] ?? [];
  if (!value || repeatedValues.length > 0) throw new Error(`--${option} is required once, with a value that is not empty`);
  return value;
};

const readToken = (tokenFile) => {
  const token = loadGhToken(tokenFile);
  if (token.trim() === EMPTY_TEXT) throw new Error(`--token-file: ${tokenFile} holds nothing but space`);
  return token;
};

const readRequest = (argumentsList) => {
  try {
    const { values } = parseArgs({ args: argumentsList, options: OPTIONS });
    const [ref, head, tokenFile] = Object.keys(OPTIONS).map((option) => takeOnlyValue(values, option));
    return { kind: READ, ref, head, token: readToken(tokenFile) };
  } catch (error) {
    return { kind: FAILED, cause: error.message };
  }
};

const readAddresses = async (flags, { directory, environment, runGit }) => {
  const argumentsList = ['remote', 'get-url', ...flags, REMOTE];
  const outcome = await runGit(argumentsList, { cwd: directory, env: environment });
  if (!outcome.error && outcome.status === SUCCESS_STATUS) return { kind: READ, addresses: outcome.stdout.trimEnd().split(LINE_FEED) };
  const { status, signal, error, stderr } = outcome;
  const details = [error?.message || undefined, stderr === EMPTY_TEXT ? undefined : stderr.replace(LAST_LINE_END, EMPTY_TEXT)].filter((text) => text !== undefined);
  return { kind: FAILED, cause: [`git ${argumentsList.join(SPACE)} gave no address: exit ${status}, signal ${signal}`, ...details].join(LINE_FEED) };
};

const readRepository = async (dependencies) => {
  const answers = await Promise.all([FETCH_FLAGS, PUSH_FLAGS].map((flags) => readAddresses(flags, dependencies)));
  const failedAnswer = answers.find(({ kind }) => kind === FAILED);
  if (failedAnswer !== undefined) return failedAnswer;
  const repositories = answers.flatMap(({ addresses }) => addresses).map((address) => parseGitHubRepository(address));
  if (repositories.includes(undefined)) return { kind: FAILED, cause: `a URL of the remote "${REMOTE}" names no repository on ${GITHUB_HOST}` };
  const [repository] = repositories;
  if (repositories.every(({ owner, name }) => owner === repository.owner && name === repository.name)) return { kind: READ, repository };
  return { kind: FAILED, cause: `the fetch and the push URLs of the remote "${REMOTE}" name more than one repository` };
};

const awaitAppearance = async (question, dependencies) => {
  for (;;) {
    const answer = await findRun(question, dependencies);
    if (answer.kind !== NONE) return answer;
    const timeLeft = dependencies.readTimeLeft();
    if (timeLeft <= 0) return { kind: LIMIT };
    await dependencies.pause(Math.min(LOOK_INTERVAL, timeLeft));
  }
};

const endWithoutAnswer = (...lines) => ({ exitCode: NO_ANSWER_EXIT, lines: lines.filter((line) => line !== undefined) });

const settleRun = async (question, { run, dependencies }) => {
  const subject = `the run ${run.id} of ${question.workflow} in ${question.owner}/${question.name}`;
  const answer = await waitForRun({ ...question, id: run.id, path: run.path }, dependencies);
  if (answer.kind === FAILED) return endWithoutAnswer(answer.cause, run.link);
  if (answer.kind === LIMIT) return endWithoutAnswer(`the limit of ${LONGEST_WAIT / MINUTE} minutes ran out before ${subject} was completed`, answer.cause, run.link);
  const { conclusion } = answer.run;
  if (conclusion !== SUCCESS) return endWithoutAnswer(`${subject} is not green: it ended with ${conclusion}`, run.link);
  return { exitCode: GREEN_EXIT, lines: [`${subject} is green at ${question.headSha}`, run.link] };
};

const awaitAnswer = async (question, { countTimeLeft, ...dependencies }) => {
  const { owner, name, workflow, branch, headSha } = question;
  const look = await awaitAppearance(question, { ...dependencies, readTimeLeft: () => countTimeLeft(LONGEST_APPEARANCE) });
  if (look.kind === FAILED) return endWithoutAnswer(look.cause);
  if (look.kind === LIMIT) {
    return endWithoutAnswer(`no push run of ${workflow} on ${branch} at ${headSha} was seen in ${owner}/${name} within ${LONGEST_APPEARANCE / MINUTE} minutes`, look.cause);
  }
  return settleRun(question, { run: look.run, dependencies: { ...dependencies, readTimeLeft: () => countTimeLeft(LONGEST_WAIT) } });
};

const settleRequest = async ({ ref, head, token }, dependencies) => {
  const origin = await readRepository(dependencies);
  if (origin.kind === FAILED) return { exitCode: REFUSED_EXIT, lines: [origin.cause] };
  const question = { host: GITHUB_HOST, ...origin.repository, workflow: WORKFLOW, branch: ref, headSha: head };
  return awaitAnswer(question, { ...dependencies, environment: { ...dependencies.environment, GH_TOKEN: token } });
};

const splitLines = (text) => text.split(LINE_FEED);

export const runAwaitCi = async (argumentsList, { readClock, writeOutput, writeError, ...seams }) => {
  const startedAt = readClock();
  const request = readRequest(argumentsList);
  if (request.kind === FAILED) {
    splitLines(request.cause).forEach((line) => writeError(line));
    return REFUSED_EXIT;
  }
  const countTimeLeft = (limit) => limit - (readClock() - startedAt);
  const { exitCode, lines } = await settleRequest(request, { ...seams, countTimeLeft });
  const writeLine = exitCode === GREEN_EXIT ? writeOutput : writeError;
  splitLines(lines.join(LINE_FEED).replaceAll(request.token, HIDDEN_TOKEN)).forEach((line) => writeLine(line));
  return exitCode;
};

if (isDirectRun(import.meta.url)) {
  process.exitCode = await runAwaitCi(process.argv.slice(ARGUMENT_START), {
    directory: repositoryRoot, environment: process.env, runGit: runGitProcess, runGh: runGhProcess,
    readClock: () => Math.floor(performance.now()), pause,
    writeOutput: (line) => process.stdout.write(line + LINE_FEED), writeError: (line) => process.stderr.write(line + LINE_FEED),
  });
}
