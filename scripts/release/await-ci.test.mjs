import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EMPTY_TEXT, LINE_FEED, SPACE, TEXT_ENCODING } from '../testing/process-text/index.mjs';
import { GIT_COMMAND, makeTemporaryDirectory } from '../testing/repository-builders/index.mjs';
import {
  API_ROOT, assertHoldsTexts, CANCELLED_CONCLUSION, CHILD_TIME_LIMIT, CLOCK_TICK, composeOutcome, composeRefusal, ENDED_BY_DEADLINE, FAILED_CONCLUSION, GH_COMMAND, GOING, GREEN, makeClock,
  makeLoudRefusal, makeSha, MINUTE, SECOND, WORKFLOW_FOLDER, writeProgram,
} from '../../agent-workflow-kit/tools/ci-suite/ci-suite-harness.test.mjs';
import { shellQuoteArg } from '../../agent-workflow-kit/tools/repo-lex.mjs';

const GREEN_EXIT = 0;
const NO_ANSWER_EXIT = 1;
const REFUSED_EXIT = 2;
const MOST_CALLS = 10_000;
const REF = 'release/test';
const head = makeSha('a');
const otherHead = makeSha('b');
const TOKEN = 'fixture-token-value';
const AMBIENT_TOKEN = 'ambient-token-value';
const TOKEN_FILE_NAME = 'token file';
const ABSENT_FILE_NAME = 'absent token file';
const REF_FLAG = '--ref';
const HEAD_FLAG = '--head';
const TOKEN_FLAG = '--token-file';
const UNKNOWN_FLAG = '--branch';
const FLAG_LENGTH = 2;
const ORIGIN = 'origin';
const NO_REMOTE_EXIT = 2;
const NO_REMOTE_LINE = `error: No such remote '${ORIGIN}'`;
const PUSH_FLAG = '--push';
const ALL_FLAG = '--all';
const RUNS_ENDPOINT = 'repos/example-owner/example.name/actions/runs';
const RUNS_PATH = `/${RUNS_ENDPOINT}`;
const LIST_OPENING = `${RUNS_ENDPOINT}?`;
const FETCH_ADDRESS = 'https://github.com/example-owner/example.name.git';
const ANSWERED_ORIGIN = Object.freeze({ fetch: FETCH_ADDRESS, push: 'git@github.com:example-owner/example.name.git' });
const LIST_CALL = 'list';
const RUN_CALL = 'run';
const LIST_ARGUMENTS = Object.freeze(['--hostname', '--paginate', '--slurp', 'api', 'github.com']);
const RUN_ARGUMENTS = Object.freeze(['--hostname', 'api', 'github.com']);
const REFUSAL_LINE = 'gh: Bad credentials (HTTP 401)';
const REFUSAL_OPENING = 'gh: Bad credentials for';
const REFUSAL_ENDING = '(HTTP 401)';
const REFUSAL_WITH_TOKEN = `${REFUSAL_OPENING} ${TOKEN} ${REFUSAL_ENDING}`;
const RELAYED_LINES = Object.freeze([`${REFUSAL_LINE}  `, EMPTY_TEXT, 'gh: sign in again']);
const relayedText = RELAYED_LINES.join(LINE_FEED);
const endedCall = Object.freeze(composeOutcome({ ...ENDED_BY_DEADLINE, stderr: relayedText + LINE_FEED }));
const RUN_ID = 41;
const AWAITED_WORKFLOW = 'ci.yml';
const NO_RUN_SEEN = `no push run of ${AWAITED_WORKFLOW}`;
const RUN_ENDPOINT = `${RUNS_ENDPOINT}/${RUN_ID}`;
const RUN_LINK = `https://github.com/example-owner/example.name/actions/runs/${RUN_ID}`;
const LATER_IN_THE_WAIT = 90 * SECOND;
const SOON_AFTER_THE_PUSH = MINUTE;
const JUST_WITHIN_THE_TWO_MINUTES = 2 * MINUTE - CLOCK_TICK;
const TOO_LONG_AFTER_THE_PUSH = 3 * MINUTE;
const WITHIN_THE_LIMIT = 59 * MINUTE;
const JUST_PAST_THE_LIMIT = 60 * MINUTE + SECOND;
const PAST_THE_LIMIT = 61 * MINUTE;
const LIMIT_REACHED = 'limit of 60 minutes';
const SHELL_WILDCARD = '*';
const OUTPUT_STREAM = 'stdout';
const ERROR_STREAM = 'stderr';
const commandPath = join(import.meta.dirname, 'await-ci.mjs');
const repositoryRoot = join(import.meta.dirname, '..', '..');
const greenRun = Object.freeze({
  id: RUN_ID, event: 'push', branch: REF, sha: head, path: `${WORKFLOW_FOLDER}/${AWAITED_WORKFLOW}`,
  appearsAfter: 0, completesAfter: 0, conclusion: GREEN.conclusion,
});

const describeRun = (run, elapsed) => ({
  id: run.id, event: run.event, head_branch: run.branch, head_sha: run.sha, path: run.path, html_url: RUN_LINK,
  ...(elapsed >= run.completesAfter ? { ...GREEN, conclusion: run.conclusion } : GOING),
});
const matchesQuery = (run, query) => [['event', run.event], ['branch', run.branch], ['head_sha', run.sha]]
  .every(([name, value]) => !query.has(name) || query.get(name) === value);

const makeWorld = (context, { runs, origin, failingCall, failure, callDurations, stepAfterReading }) => {
  const state = { failureIsDue: true };
  const ghCalls = [];
  const lines = [];
  const refuse = makeLoudRefusal(context);
  const { advance, advanceAfterNextReading, readClock, readElapsed, pause } = makeClock(refuse);
  const readAnswer = (endpoint) => {
    const { pathname, searchParams } = new URL(endpoint, API_ROOT);
    const visible = runs.filter(({ appearsAfter }) => appearsAfter <= readElapsed());
    if (pathname === RUNS_PATH) {
      const listed = visible.filter((run) => matchesQuery(run, searchParams)).map((run) => describeRun(run, readElapsed()));
      return { call: LIST_CALL, expected: LIST_ARGUMENTS, body: [{ total_count: listed.length, workflow_runs: listed }] };
    }
    const asked = visible.find(({ id }) => pathname === `${RUNS_PATH}/${id}`);
    return asked && { call: RUN_CALL, expected: RUN_ARGUMENTS, body: describeRun(asked, readElapsed()) };
  };
  const runGh = async (commandArguments, options) => {
    const description = `gh ${commandArguments.join(SPACE)}`;
    const environment = { ...options.env, ...options.extraEnv };
    ghCalls.push({ description, token: environment.GH_TOKEN });
    if (ghCalls.length > MOST_CALLS) refuse('gh with no end');
    const endpoint = commandArguments.find((value) => value.startsWith('repos/')) ?? EMPTY_TEXT;
    advance(callDurations[endpoint.startsWith(LIST_OPENING) ? LIST_CALL : RUN_CALL] ?? 0);
    advanceAfterNextReading(stepAfterReading);
    const answer = readAnswer(endpoint) ?? refuse(`the test answers no such call: ${description}`);
    const others = commandArguments.filter((value) => value !== endpoint).toSorted();
    if (others.join(SPACE) !== answer.expected.join(SPACE)) refuse(`the test answers no such call: ${description}`);
    if (state.failureIsDue && answer.call === failingCall) {
      state.failureIsDue = false;
      return failure;
    }
    return composeOutcome({ stdout: JSON.stringify(answer.body) });
  };
  const runGit = async (commandArguments) => {
    const [command, action, ...rest] = commandArguments;
    const asksOrigin = command === 'remote' && action === 'get-url' && rest.at(-1) === ORIGIN
      && rest.slice(0, -1).every((flag) => [PUSH_FLAG, ALL_FLAG].includes(flag));
    if (!asksOrigin) refuse(`the test answers no such call: git ${commandArguments.join(SPACE)}`);
    const address = rest.includes(PUSH_FLAG) ? origin.push : origin.fetch;
    return address === undefined
      ? composeOutcome({ status: NO_REMOTE_EXIT, stderr: origin.errorText ?? NO_REMOTE_LINE + LINE_FEED })
      : composeOutcome({ stdout: `${address}${LINE_FEED}` });
  };
  const writeLine = (line) => lines.push(line);
  return { dependencies: { runGit, runGh, pause, readClock, writeOutput: writeLine, writeError: writeLine }, ghCalls, lines };
};

const writeTokenFile = (context, tokenText = `${TOKEN}${LINE_FEED}`) => {
  const directory = makeTemporaryDirectory(context);
  const tokenFile = join(directory, TOKEN_FILE_NAME);
  writeFileSync(tokenFile, tokenText);
  return { directory, tokenFile };
};
const makeArguments = (tokenFile) => [REF_FLAG, REF, HEAD_FLAG, head, TOKEN_FLAG, tokenFile];
const awaitAnswer = async (context, {
  runs = [greenRun], origin = ANSWERED_ORIGIN, failingCall, failure = composeRefusal(REFUSAL_LINE),
  tokenText, changeArguments = (valid) => valid, callDurations = {}, stepAfterReading = 0,
}) => {
  const { directory, tokenFile } = writeTokenFile(context, tokenText);
  const { dependencies, ghCalls, lines } = makeWorld(context, { runs, origin, failingCall, failure, callDurations, stepAfterReading });
  const { runAwaitCi } = await import('./await-ci.mjs');
  const exitCode = await runAwaitCi(changeArguments(makeArguments(tokenFile)), {
    ...dependencies, directory, environment: { PATH: '/bin', GH_TOKEN: AMBIENT_TOKEN },
  });
  assert.deepEqual(lines.filter((line) => line.includes(TOKEN)), []);
  return { exitCode, ghCalls, lines, report: lines.join(LINE_FEED) };
};

const verdictRows = [
  {
    title: 'a run first seen going and then green', catches: 'code that takes a going run for an answer',
    runs: [{ ...greenRun, completesAfter: LATER_IN_THE_WAIT }], exitCode: GREEN_EXIT, names: [],
  },
  {
    title: 'a going run whose path carries its branch', catches: 'code that asks for the run again under the bare path of the workflow',
    runs: [{ ...greenRun, path: `${greenRun.path}@refs/heads/${REF}`, completesAfter: LATER_IN_THE_WAIT }], exitCode: GREEN_EXIT, names: [],
  },
  {
    title: 'a run first seen going and then failed', catches: 'code that stops at any completed run',
    runs: [{ ...greenRun, completesAfter: LATER_IN_THE_WAIT, conclusion: FAILED_CONCLUSION }], exitCode: NO_ANSWER_EXIT, names: [FAILED_CONCLUSION, RUN_LINK],
  },
  {
    title: 'a cancelled run', catches: 'code that refuses the conclusion failure alone',
    runs: [{ ...greenRun, conclusion: CANCELLED_CONCLUSION }], exitCode: NO_ANSWER_EXIT, names: [CANCELLED_CONCLUSION, RUN_LINK],
  },
  {
    title: 'a run that appears after one minute', catches: 'code that takes the first empty list for the answer',
    runs: [{ ...greenRun, appearsAfter: SOON_AFTER_THE_PUSH, completesAfter: SOON_AFTER_THE_PUSH }], exitCode: GREEN_EXIT, names: [],
  },
  {
    title: 'a run that appears after three minutes', catches: 'code that looks for a run until the whole limit',
    runs: [{ ...greenRun, appearsAfter: TOO_LONG_AFTER_THE_PUSH, completesAfter: TOO_LONG_AFTER_THE_PUSH }], exitCode: NO_ANSWER_EXIT, names: [AWAITED_WORKFLOW], isRunRead: false,
  },
  {
    title: 'a green run in a list asked for in time and answered after three minutes', catches: 'code that reads the time before the call alone',
    callDurations: { [LIST_CALL]: TOO_LONG_AFTER_THE_PUSH }, exitCode: NO_ANSWER_EXIT, names: [NO_RUN_SEEN], isRunRead: false,
  },
  {
    title: 'two minutes that end between the look at the time after a list and the pause', catches: 'code that starts a pause of nothing',
    runs: [], callDurations: { [LIST_CALL]: JUST_WITHIN_THE_TWO_MINUTES }, stepAfterReading: CLOCK_TICK,
    exitCode: NO_ANSWER_EXIT, names: [NO_RUN_SEEN], isRunRead: false,
  },
  {
    title: 'a run green after 59 minutes', catches: 'code with a shorter limit',
    runs: [{ ...greenRun, completesAfter: WITHIN_THE_LIMIT }], exitCode: GREEN_EXIT, names: [],
  },
  {
    title: 'a run green after 61 minutes', catches: 'code with no limit or a longer one',
    runs: [{ ...greenRun, completesAfter: PAST_THE_LIMIT }], exitCode: NO_ANSWER_EXIT, names: [RUN_LINK],
  },
  {
    title: 'a green answer to a read asked for in time that came one second past the 60 minutes', catches: 'code that reads the time before the call alone and lets live start',
    callDurations: { [RUN_CALL]: JUST_PAST_THE_LIMIT }, exitCode: NO_ANSWER_EXIT, names: [LIMIT_REACHED, RUN_LINK],
  },
  {
    title: 'a green run at another sha', catches: 'code that asks for the newest run of the branch',
    runs: [{ ...greenRun, sha: otherHead }], exitCode: NO_ANSWER_EXIT, names: [AWAITED_WORKFLOW], isRunRead: false,
  },
  {
    title: 'a green run of another workflow', catches: 'code that takes any green run of the commit',
    runs: [{ ...greenRun, path: `${WORKFLOW_FOLDER}/publish.yml` }], exitCode: NO_ANSWER_EXIT, names: [AWAITED_WORKFLOW], isRunRead: false,
  },
  {
    title: 'a green run of a pull request', catches: 'code that does not ask for the event push',
    runs: [{ ...greenRun, event: 'pull_request' }], exitCode: NO_ANSWER_EXIT, names: [AWAITED_WORKFLOW], isRunRead: false,
  },
  {
    title: 'a read of the going run gh refuses once', catches: 'code that reads a failed call as a run still going',
    runs: [{ ...greenRun, completesAfter: LATER_IN_THE_WAIT }], failingCall: RUN_CALL, exitCode: NO_ANSWER_EXIT, names: [REFUSAL_LINE, RUN_LINK],
  },
  {
    title: 'a refusal of gh that holds the token', catches: 'code that relays the line as it is, and code that drops the line',
    failingCall: LIST_CALL, failure: composeRefusal(REFUSAL_WITH_TOKEN),
    exitCode: NO_ANSWER_EXIT, names: [REFUSAL_OPENING, REFUSAL_ENDING], isRunRead: false,
  },
];

const relayRows = [
  {
    title: 'a list gh refuses once', catches: 'code that reads a failed call as no run and asks again, and code that drops the blank line gh wrote',
    failingCall: LIST_CALL, failure: composeRefusal(relayedText),
    exitCode: NO_ANSWER_EXIT, callCount: 1, openings: [[LIST_OPENING]], laterLines: RELAYED_LINES,
  },
  {
    title: 'a list ended at the two minutes', catches: 'code that drops what gh wrote or prints it before the words on no run seen',
    callDurations: { [LIST_CALL]: TOO_LONG_AFTER_THE_PUSH }, failingCall: LIST_CALL, failure: endedCall,
    exitCode: NO_ANSWER_EXIT, callCount: 1, openings: [[NO_RUN_SEEN], [LIST_OPENING, ENDED_BY_DEADLINE.signal]], laterLines: RELAYED_LINES,
  },
  {
    title: 'a read of the run ended at the limit', catches: 'code that drops what gh wrote or prints it before the limit or after the link',
    callDurations: { [RUN_CALL]: JUST_PAST_THE_LIMIT }, failingCall: RUN_CALL, failure: endedCall,
    exitCode: NO_ANSWER_EXIT, callCount: 2, openings: [[LIMIT_REACHED], [RUN_ENDPOINT, ENDED_BY_DEADLINE.signal]], laterLines: [...RELAYED_LINES, RUN_LINK],
  },
  {
    title: 'an origin that cannot be read', catches: 'code that takes the failed call for a repository or for exit 1, and code that prints a blank line git did not write',
    origin: {}, exitCode: REFUSED_EXIT, callCount: 0, openings: [['git remote get-url', ORIGIN]], laterLines: [NO_REMOTE_LINE],
  },
  {
    title: 'an origin git refuses with one line feed alone', catches: 'code that takes a lone blank line for no text and drops it',
    origin: { errorText: LINE_FEED }, exitCode: REFUSED_EXIT, callCount: 0, openings: [['git remote get-url', ORIGIN]], laterLines: [EMPTY_TEXT],
  },
  {
    title: 'an origin git refuses with no word', catches: 'code that prints a blank line for an empty text',
    origin: { errorText: EMPTY_TEXT }, exitCode: REFUSED_EXIT, callCount: 0, openings: [['git remote get-url', ORIGIN]], laterLines: [],
  },
];

const removeFlag = (flag) => (valid) => valid.toSpliced(valid.indexOf(flag), FLAG_LENGTH);
const repeatFlag = (flag) => (valid) => [...valid, ...valid.slice(valid.indexOf(flag), valid.indexOf(flag) + FLAG_LENGTH)];
const addUnknownFlag = (valid) => [...valid, UNKNOWN_FLAG, REF];
const leaveFlagWithoutValue = (flag) => (valid) => [...removeFlag(flag)(valid), flag];
const nameAbsentFile = (valid) => valid.with(-1, valid.at(-1).replace(TOKEN_FILE_NAME, ABSENT_FILE_NAME));
const refusalRows = [
  ...[REF_FLAG, HEAD_FLAG, TOKEN_FLAG].flatMap((flag) => [
    { title: `a missing ${flag}`, catches: 'code that goes on without it', changeArguments: removeFlag(flag), names: [flag] },
    { title: `a repeated ${flag}`, catches: 'code that takes the last one', changeArguments: repeatFlag(flag), names: [flag] },
  ]),
  {
    title: 'an unknown flag', catches: 'code that passes over what it does not know',
    changeArguments: addUnknownFlag, names: [UNKNOWN_FLAG],
  },
  {
    title: `a ${REF_FLAG} with nothing after it`, catches: 'code that goes on with an undefined value',
    changeArguments: leaveFlagWithoutValue(REF_FLAG), names: [REF_FLAG],
  },
  {
    title: 'a token file of space alone', catches: 'code that takes what loadGhToken answers as it is',
    tokenText: `${SPACE}${SPACE}${LINE_FEED}`, names: [TOKEN_FILE_NAME],
  },
  {
    title: 'a token file that is absent', catches: 'code that lets the read reject the run',
    changeArguments: nameAbsentFile, names: [ABSENT_FILE_NAME],
  },
  {
    title: 'a push URL on another host', catches: 'code that reads the fetch URL alone, and code that prints the URL',
    origin: { fetch: FETCH_ADDRESS, push: `https://${TOKEN}@gitlab.com/example-owner/example.name.git` }, names: [ORIGIN],
  },
  {
    title: 'a fetch URL of another repository', catches: 'code that reads the push URL alone, and code that prints the URL',
    origin: { ...ANSWERED_ORIGIN, fetch: `https://${TOKEN}@github.com/example-owner/another.git` }, names: [ORIGIN],
  },
];

// A double answers only a call started at the root of the repository: a real git would read the origin of the folder it stands in.
const writeAnsweringProgram = (directory, { name, answers }) => {
  const branches = answers.map(({ words, text }) => `${words.map(shellQuoteArg).join(SHELL_WILDCARD)}) printf '%s\\n' ${shellQuoteArg(text)} ;;`);
  writeProgram(join(directory, name), [
    'case "$(pwd -P) $*" in', ...branches,
    `${SHELL_WILDCARD}) printf '%s\\n' "the test answers no such call: $0 $*" >&2; exit ${NO_ANSWER_EXIT} ;;`, 'esac',
  ]);
};

const runCommand = (context, { run, changeArguments = (valid) => valid }) => {
  const { directory, tokenFile } = writeTokenFile(context);
  const answeredRun = describeRun(run, run.completesAfter);
  writeAnsweringProgram(directory, { name: GIT_COMMAND, answers: [{ words: [`${repositoryRoot} remote get-url `, ORIGIN], text: FETCH_ADDRESS }] });
  writeAnsweringProgram(directory, {
    name: GH_COMMAND,
    answers: [
      {
        words: [`${repositoryRoot} api `, `${RUNS_ENDPOINT}?`, EMPTY_TEXT],
        text: JSON.stringify([{ total_count: 1, workflow_runs: [answeredRun] }]),
      },
      { words: [`${repositoryRoot} api `, `${RUNS_ENDPOINT}/${run.id}`], text: JSON.stringify(answeredRun) },
    ],
  });
  return spawnSync(process.execPath, [commandPath, ...changeArguments(makeArguments(tokenFile))], {
    cwd: directory, env: { PATH: directory }, encoding: TEXT_ENCODING, timeout: CHILD_TIME_LIMIT,
  });
};

const commandRows = [
  {
    title: 'a green run', catches: 'an entry that swaps the streams, drops or does not slice the arguments, or hands on another directory',
    run: greenRun, exitCode: GREEN_EXIT, spokenStream: OUTPUT_STREAM, silentStream: ERROR_STREAM, names: [],
  },
  {
    title: 'a failed run', catches: 'an entry that swaps the streams, sets no exit code or ends every refusal with 2',
    run: { ...greenRun, conclusion: FAILED_CONCLUSION }, exitCode: NO_ANSWER_EXIT, spokenStream: ERROR_STREAM, silentStream: OUTPUT_STREAM,
    names: [FAILED_CONCLUSION, RUN_LINK],
  },
  {
    title: `a missing ${HEAD_FLAG}`, catches: 'an entry that swaps the streams, sets no exit code or ends every refusal with 1',
    run: greenRun, changeArguments: removeFlag(HEAD_FLAG), exitCode: REFUSED_EXIT, spokenStream: ERROR_STREAM, silentStream: OUTPUT_STREAM,
    names: [HEAD_FLAG],
  },
];

// spec:release-run/S22
describe('await-ci takes the answer of the pushed commit alone', () => {
  for (const { title, catches, exitCode, names, isRunRead = true, ...changes } of verdictRows) {
    it(`exits ${exitCode} for ${title}, against ${catches}`, async (context) => {
      const answer = await awaitAnswer(context, changes);
      assert.equal(answer.exitCode, exitCode);
      assert.equal(answer.ghCalls.some(({ description }) => description.includes(RUN_ENDPOINT)), isRunRead);
      assertHoldsTexts(answer.report, names);
    });
  }

  for (const { title, catches, exitCode, callCount, openings, laterLines, ...changes } of relayRows) {
    it(`exits ${exitCode} for ${title} and relays its cause as it was written, against ${catches}`, async (context) => {
      const answer = await awaitAnswer(context, changes);
      assert.deepEqual({ exitCode: answer.exitCode, callCount: answer.ghCalls.length }, { exitCode, callCount });
      const missingTexts = openings.flatMap((texts, position) => texts.filter((text) => !(answer.lines[position] ?? EMPTY_TEXT).includes(text)));
      assert.deepEqual(missingTexts, [], answer.report);
      assert.deepEqual(answer.lines.slice(openings.length), laterLines);
    });
  }

  for (const { title, catches, names, ...changes } of refusalRows) {
    it(`exits ${REFUSED_EXIT} with no gh call for ${title}, against ${catches}`, async (context) => {
      const answer = await awaitAnswer(context, changes);
      assert.equal(answer.exitCode, REFUSED_EXIT);
      assert.deepEqual(answer.ghCalls, []);
      assertHoldsTexts(answer.report, names);
    });
  }

  it('hands gh the token of the file as GH_TOKEN, against code that keeps the ambient one or the line feed', async (context) => {
    const { exitCode, ghCalls } = await awaitAnswer(context, {});
    assert.equal(exitCode, GREEN_EXIT);
    assert.deepEqual([...new Set(ghCalls.map(({ token }) => token))], [TOKEN]);
  });
});

describe('the await-ci command as a process', () => {
  for (const { title, catches, exitCode, spokenStream, silentStream, names, ...request } of commandRows) {
    it(`exits ${exitCode} for ${title} and writes to ${spokenStream} alone, against ${catches}`, (context) => {
      const child = runCommand(context, request);
      assert.ifError(child.error);
      assert.deepEqual({ exitCode: child.status, silentText: child[silentStream] }, { exitCode, silentText: EMPTY_TEXT }, child.stderr);
      assert.notEqual(child[spokenStream], EMPTY_TEXT);
      assertHoldsTexts(child[spokenStream], names);
    });
  }
});
