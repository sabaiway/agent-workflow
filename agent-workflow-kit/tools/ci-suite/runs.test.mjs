import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED } from '../../../scripts/testing/process-text/index.mjs';
import {
  absentGh, answerNextCall, assertHoldsTexts, CALL_KINDS, CLOCK_TICK, composeAnsweredRun, composeJsonOutcome, composeOutcome, composeRefusal, composeRunEntry,
  composeRunLink, ENDED_BY_DEADLINE, ENDED_BY_SIGNAL, FAILED_CONCLUSION, GH_API_CALL, githubTarget, GITHUB_PAGE_SIZE, GOING, makeGitHubWorld, makeSha, MINUTE, ONE_ENTRY_PAGE, QUEUED, readWords,
  REFUSED_CALL_EXIT, REPOSITORY, RUN_LIST_FIELD, SECOND, SERVER_REFUSAL_LINE, TEXT_ANSWER, WORKFLOW, WORKFLOW_FOLDER, WORKFLOW_PATH,
} from './ci-suite-harness.test.mjs';

const BRANCH = 'release+fix&more';
const headSha = makeSha('a');
const otherSha = makeSha('b');
const OTHER_BRANCH = 'topic';
const OTHER_HOST = 'github.example';
const UNEVEN_LIMIT = 10 * MINUTE + CLOCK_TICK;
const WAITING_AT = 2 * MINUTE;
const COMPLETED_AT = 5 * MINUTE;
const statusChanges = Object.freeze([Object.freeze([CLOCK_TICK, GOING.status]), Object.freeze([WAITING_AT, 'waiting'])]);
const RUN_ID = 10;
const OLDEST_ID = 2;
const SMALLER_ID = 9;
const GREATER_ID = 11;
const OTHER_WORKFLOW_PATH = `${WORKFLOW_FOLDER}/release.yml`;
const PATH_AT_BRANCH = `${WORKFLOW_PATH}@${BRANCH}`;
const PATH_AT_FULL_REF = `${WORKFLOW_PATH}@refs/heads/${BRANCH}`;
const PER_PAGE = '100';
const RUN_FIELDS = Object.freeze(['id', 'event', 'head_branch', 'head_sha', 'path', 'status', 'conclusion', 'html_url']);
const COMPARED_FIELDS = Object.freeze(['event', 'head_branch', 'head_sha', 'path']);
const REQUEST_WITH_QUERY = /\S+\?\S+/g;
const SIGN_IN_EXIT = 4;
const SIGN_IN_REFUSAL = `gh: To use GitHub CLI, please sign in.  ${LINE_FEED}${LINE_FEED}gh: Try authenticating with: gh auth login  ${LINE_FEED}`;

const composeListedRun = (changes) => composeRunEntry({ id: RUN_ID, head_branch: BRANCH, head_sha: headSha, ...changes });
const composeExpectedRun = (changes) => composeAnsweredRun({ id: RUN_ID, ...changes });
const composeRunPages = (...pages) => pages.map((entries) => ({ total_count: entries.length, [RUN_LIST_FIELD]: entries }));
const omitField = (entry, omittedField) => Object.fromEntries(Object.entries(entry).filter(([field]) => field !== omittedField));

const composeQuestion = (target) => ({
  host: target.host, owner: target.owner, name: target.name, workflow: WORKFLOW, branch: BRANCH, headSha,
});

const findRunIn = async (world) => {
  const { findRun } = await import('./runs.mjs');
  return findRun(composeQuestion(world.target), world.dependencies);
};

const waitForRunIn = async (world, questionFields = { path: WORKFLOW_PATH }) => {
  const { waitForRun } = await import('./runs.mjs');
  return waitForRun({ ...composeQuestion(world.target), id: RUN_ID, ...questionFields }, world.dependencies);
};

const readCauseWords = (cause) => readWords(cause.replaceAll(REQUEST_WITH_QUERY, EMPTY_TEXT));

const assertFailure = (answer, { kind = 'failed', words = [], lines = [], ending = EMPTY_TEXT }) => {
  const { cause = EMPTY_TEXT, ...rest } = answer;
  assert.deepEqual(rest, { kind });
  assertHoldsTexts(cause, [GH_API_CALL, REPOSITORY, ...lines]);
  assert.deepEqual(words.filter((word) => !readCauseWords(cause).includes(word)), [], cause);
  assert.equal(cause.slice(cause.length - ending.length), ending);
};

const assertForeignField = (answer, field) => {
  assertFailure(answer, {});
  const causeWords = readCauseWords(answer.cause);
  assert.deepEqual(COMPARED_FIELDS.filter((comparedField) => causeWords.includes(comparedField)), [field], answer.cause);
};

const foundRows = Object.freeze([
  {
    name: 'the greatest id is taken by number, wherever it stands in the list',
    runs: [composeListedRun({ id: SMALLER_ID }), composeListedRun(), composeListedRun({ id: OLDEST_ID })],
  },
  {
    name: 'the newest run on a later page is not lost',
    pageSize: ONE_ENTRY_PAGE,
    runs: [composeListedRun({ id: SMALLER_ID }), composeListedRun(), composeListedRun({ id: OLDEST_ID })],
  },
  {
    name: 'a greater id of another workflow is not taken',
    runs: [composeListedRun({ id: GREATER_ID, path: OTHER_WORKFLOW_PATH }), composeListedRun()],
  },
  {
    name: 'a file name that only begins the same is another workflow',
    runs: [composeListedRun({ id: GREATER_ID, path: `${WORKFLOW_PATH}.yml` }), composeListedRun()],
  },
  {
    name: 'a file name that only ends the same is another workflow',
    runs: [composeListedRun({ id: GREATER_ID, path: `${WORKFLOW_FOLDER}/slow-${WORKFLOW}` }), composeListedRun()],
  },
  {
    name: 'a path at another branch is not taken',
    runs: [composeListedRun({ id: GREATER_ID, path: `${WORKFLOW_PATH}@${OTHER_BRANCH}` }), composeListedRun()],
  },
  {
    name: 'a path at the branch is not passed over for an older bare one',
    runs: [composeListedRun({ id: SMALLER_ID }), composeListedRun({ path: PATH_AT_BRANCH })],
    changes: { path: PATH_AT_BRANCH },
  },
  {
    name: 'a path at the full ref of the branch is not passed over for an older bare one',
    runs: [composeListedRun({ id: SMALLER_ID }), composeListedRun({ path: PATH_AT_FULL_REF })],
    changes: { path: PATH_AT_FULL_REF },
  },
  {
    name: 'a run that is going is found with its null conclusion, not passed over for a completed one',
    runs: [composeListedRun({ id: SMALLER_ID }), composeListedRun(QUEUED)],
    changes: QUEUED,
  },
  {
    name: 'a link that holds a line feed is escaped in the run itself, where code that escapes it at one print leaves it broken at the others',
    runs: [composeListedRun({ html_url: `${composeRunLink(RUN_ID)}\nextra` })],
    changes: { link: `${composeRunLink(RUN_ID)}\\u000aextra` },
  },
]);

const absentRows = Object.freeze([
  { name: 'an empty list is no failure', runs: [] },
  { name: 'a list of other workflows alone is no failure and no run', runs: [composeListedRun({ path: OTHER_WORKFLOW_PATH })] },
]);

const foreignRows = Object.freeze([
  { field: 'event', foreignValue: 'pull_request' },
  { field: 'head_branch', foreignValue: OTHER_BRANCH },
  { field: 'head_sha', foreignValue: otherSha },
]);

const foreignLists = Object.freeze([
  { name: 'the green run taken', composeRuns: (foreignField) => [composeListedRun(foreignField)] },
  {
    name: 'a run of another workflow beside the one asked for',
    composeRuns: (foreignField) => [composeListedRun(), composeListedRun({ id: SMALLER_ID, path: OTHER_WORKFLOW_PATH, ...foreignField })],
  },
]);

const foreignReadRows = Object.freeze([
  ...[...foreignRows, { field: 'path', foreignValue: OTHER_WORKFLOW_PATH }].map((row) => ({ ...row, wrongCode: 'code that trusts the id takes the answer' })),
  {
    field: 'path', foreignValue: PATH_AT_FULL_REF,
    wrongCode: 'code that takes every spelling of the workflow takes one the list did not give',
  },
  {
    field: 'path', foreignValue: WORKFLOW_PATH, questionFields: {},
    wrongCode: 'code that takes the reply path when the request omits it accepts the reply',
  },
]);

const failedCallRows = Object.freeze([
  { name: 'gh absent', outcome: absentGh, words: [absentGh.error.code] },
  {
    name: 'a refused sign-in as gh wrote it but for its last line end, where code that trims the text or drops a line loses some',
    outcome: { status: SIGN_IN_EXIT, stderr: SIGN_IN_REFUSAL + LINE_FEED }, words: [String(SIGN_IN_EXIT)], ending: LINE_FEED + SIGN_IN_REFUSAL,
  },
  { name: 'a call ended by its deadline', outcome: ENDED_BY_DEADLINE, words: [ENDED_BY_DEADLINE.signal] },
  { name: 'a call ended by a signal from outside', outcome: ENDED_BY_SIGNAL, words: [ENDED_BY_SIGNAL.signal] },
  { name: 'a body that is not JSON', outcome: TEXT_ANSWER, words: ['JSON'] },
  { name: 'an empty body', outcome: { stdout: EMPTY_TEXT }, words: ['JSON'] },
  { name: 'a body of null, where code that reads a field of it rejects', outcome: { stdout: 'null' }, words: [] },
  { name: 'a body of one empty object, where code that walks it as asked for rejects', outcome: { stdout: '{}' }, words: [] },
]);

const unexpectedListRows = Object.freeze([
  { name: 'JSON with no workflow_runs', document: [{ total_count: 0 }], words: [RUN_LIST_FIELD] },
  { name: 'workflow_runs that is no list', document: [{ total_count: 0, [RUN_LIST_FIELD]: {} }], words: [RUN_LIST_FIELD] },
  { name: 'a later page with no workflow_runs', document: [...composeRunPages([composeListedRun()]), {}], words: [RUN_LIST_FIELD] },
  { name: 'a run whose id is text', document: composeRunPages([composeListedRun({ id: String(RUN_ID) })]), words: ['id'] },
  ...RUN_FIELDS.map((field) => ({ name: `a run with no ${field}`, document: composeRunPages([omitField(composeListedRun(), field)]), words: [field] })),
]);

const unexpectedRunRows = Object.freeze([
  { name: 'a run whose id is text', document: composeListedRun({ id: String(RUN_ID) }), words: ['id'] },
  { name: 'a run of another id', document: composeListedRun({ id: GREATER_ID }), words: ['id'] },
  ...RUN_FIELDS.map((field) => ({ name: `a run with no ${field}`, document: omitField(composeListedRun(), field), words: [field] })),
]);

const composeFailureRows = (unexpectedRows) => [
  ...failedCallRows, ...unexpectedRows.map(({ document, ...row }) => ({ ...row, outcome: composeJsonOutcome(document) })),
];

const failingFunctions = Object.freeze([
  {
    title: 'findRun', kind: CALL_KINDS.RUN_LIST, ask: findRunIn, goodBody: composeRunPages([]), rows: composeFailureRows(unexpectedListRows),
  },
  {
    title: 'waitForRun', kind: CALL_KINDS.RUN, ask: waitForRunIn, goodBody: composeListedRun(), rows: composeFailureRows(unexpectedRunRows),
  },
]);

const lateOutcomeRows = Object.freeze([
  {
    name: 'a call ended by its deadline with no time left is the limit with its cause, where code that sees an ended child names a failed call and code that ends on the limit alone drops what gh wrote',
    outcome: { ...ENDED_BY_DEADLINE, stderr: SIGN_IN_REFUSAL + LINE_FEED },
    assertAnswer: (answer) => assertFailure(answer, { kind: 'limit', words: [ENDED_BY_DEADLINE.signal], ending: LINE_FEED + SIGN_IN_REFUSAL }),
  },
  {
    name: 'a good answer that came after the time handed is the limit alone, where code that reads the time before the call alone takes it',
    outcome: {}, assertAnswer: (answer) => assert.deepEqual(answer, { kind: 'limit' }),
  },
  {
    name: 'a call that itself exits with a failure after the time handed stays failed, where code that asks for the time first loses its cause',
    outcome: composeRefusal(SERVER_REFUSAL_LINE), assertAnswer: (answer) => assertFailure(answer, { words: [String(REFUSED_CALL_EXIT)], ending: LINE_FEED + SERVER_REFUSAL_LINE }),
  },
]);

const assertBoundedCalls = (world, limitMilliseconds) => {
  const unboundedCalls = world.calls.filter(({ elapsed, options }) => options.deadlineMs > limitMilliseconds - elapsed);
  assert.deepEqual(unboundedCalls, []);
};

const assertOneFixedPause = ({ clock }, limitMilliseconds) => {
  const { pauses } = clock;
  assert.deepEqual(pauses.filter(({ milliseconds }) => milliseconds !== pauses[0].milliseconds), []);
  assert.deepEqual(pauses.filter(({ milliseconds, elapsed }) => milliseconds > limitMilliseconds - elapsed), []);
};

// spec:ci-suite/S15
describe('findRun asks for the runs of one push and takes the newest of the workflow', () => {
  for (const host of [githubTarget.host, OTHER_HOST]) {
    it(`asks ${host} once and in full, where code that fixes the host, drops a part of the query or passes --workflow asks another question`, async (context) => {
      const world = makeGitHubWorld(context, { host });

      await findRunIn(world);

      assert.deepEqual(world.calls.map(({ request, options }) => ({ request, environment: options.env })), [{
        request: {
          kind: CALL_KINDS.RUN_LIST, repository: `${host}/${REPOSITORY}`, subject: undefined,
          query: { event: 'push', branch: BRANCH, head_sha: headSha, per_page: PER_PAGE },
        },
        environment: world.dependencies.environment,
      }]);
    });
  }

  for (const { name, runs, pageSize = GITHUB_PAGE_SIZE, changes } of foundRows) {
    it(name, async (context) => {
      const world = makeGitHubWorld(context);
      Object.assign(world.server, { runs, pageSize });

      assert.deepEqual(await findRunIn(world), { kind: 'found', run: composeExpectedRun(changes) });
    });
  }

  for (const { name, runs } of absentRows) {
    it(name, async (context) => {
      const world = makeGitHubWorld(context);
      world.server.runs = runs;

      assert.deepEqual(await findRunIn(world), { kind: 'none' });
    });
  }
});

// spec:ci-suite/S2
describe('a run that is not the one asked for is a failed call naming the field', () => {
  for (const { name, composeRuns } of foreignLists) {
    for (const { field, foreignValue } of foreignRows) {
      it(`findRun, ${field} of ${name}: code that trusts the query takes the answer`, async (context) => {
        const world = makeGitHubWorld(context);
        world.server.runs = composeRuns({ [field]: foreignValue });

        assertForeignField(await findRunIn(world), field);
      });
    }
  }

  for (const { field, foreignValue, questionFields, wrongCode } of foreignReadRows) {
    it(`waitForRun, ${field} of the run read by its id: ${wrongCode}`, async (context) => {
      const world = makeGitHubWorld(context);
      world.server.runs = [composeListedRun({ [field]: foreignValue })];

      assertForeignField(await waitForRunIn(world, questionFields), field);
    });
  }
});

// spec:ci-suite/S14
describe('a failed call is never no run and is not asked again', () => {
  for (const { title, kind, ask, goodBody, rows } of failingFunctions) {
    for (const { name, outcome, words, ending } of rows) {
      it(`${title}: ${name}`, async (context) => {
        const world = makeGitHubWorld(context);
        world.server.runs = [composeListedRun()];
        answerNextCall(world, { kind, answer: () => composeOutcome({ stdout: JSON.stringify(goodBody), ...outcome }) });

        assertFailure(await ask(world), { words, ending });
        assert.equal(world.calls.length, 1);
      });
    }
  }
});

describe('waitForRun asks at one fixed interval until the run is completed', () => {
  it('a run already completed starts no pause, whatever it concluded', async (context) => {
    const world = makeGitHubWorld(context);
    world.server.runs = [composeListedRun({ conclusion: FAILED_CONCLUSION, path: PATH_AT_FULL_REF })];

    assert.deepEqual(await waitForRunIn(world, { path: PATH_AT_FULL_REF }), {
      kind: 'completed', run: composeExpectedRun({ conclusion: FAILED_CONCLUSION, path: PATH_AT_FULL_REF }),
    });
    assert.deepEqual(world.clock.pauses, []);
    assert.equal(world.calls.length, 1);
  });

  it('a run going is asked for again through every state but completed, and a status this code does not know is still going', async (context) => {
    const world = makeGitHubWorld(context, { limitMilliseconds: UNEVEN_LIMIT });
    world.server.runs = [composeListedRun(QUEUED)];
    for (const [elapsed, status] of statusChanges) {
      world.clock.changeAt(elapsed, () => { world.server.runs = [composeListedRun({ status, conclusion: null })]; });
    }
    world.clock.changeAt(COMPLETED_AT, () => { world.server.runs = [composeListedRun()]; });

    assert.deepEqual(await waitForRunIn(world), { kind: 'completed', run: composeExpectedRun() });
    assert.ok(world.clock.readElapsed() >= COMPLETED_AT);
    assert.equal(world.calls.length, world.clock.pauses.length + 1);
    assertOneFixedPause(world, UNEVEN_LIMIT);
    assertBoundedCalls(world, UNEVEN_LIMIT);
  });

  it('the limit ends the wait with no shortened last pause and none past it', async (context) => {
    const world = makeGitHubWorld(context, { limitMilliseconds: UNEVEN_LIMIT });
    world.server.runs = [composeListedRun(GOING)];

    assert.deepEqual(await waitForRunIn(world), { kind: 'limit' });
    assert.ok(world.clock.pauses.length > 1);
    assertOneFixedPause(world, UNEVEN_LIMIT);
    assertBoundedCalls(world, UNEVEN_LIMIT);
  });

  it('a limit that a call used up starts no pause and no second call', async (context) => {
    const world = makeGitHubWorld(context, { limitMilliseconds: UNEVEN_LIMIT });
    world.server.runs = [composeListedRun(GOING)];
    answerNextCall(world, { kind: CALL_KINDS.RUN, answer: (passThrough) => {
      world.clock.advance(UNEVEN_LIMIT);
      return passThrough();
    } });

    assert.deepEqual(await waitForRunIn(world), { kind: 'limit' });
    assert.deepEqual(world.clock.pauses, []);
    assert.equal(world.calls.length, 1);
  });

  it('a call that fails after others went well ends the wait with its cause, where code that waits on asks again', async (context) => {
    const world = makeGitHubWorld(context);
    world.server.runs = [composeListedRun(GOING)];
    world.clock.changeAt(CLOCK_TICK, () => {
      world.server.runs = [composeListedRun()];
      answerNextCall(world, { kind: CALL_KINDS.RUN, answer: () => composeRefusal(SERVER_REFUSAL_LINE) });
    });

    assertFailure(await waitForRunIn(world), { words: [String(REFUSED_CALL_EXIT)], lines: [SERVER_REFUSAL_LINE] });
    assert.equal(world.calls.length, 2);
  });
});

describe('the limit is no failed call and no answer', () => {
  for (const { title, kind, ask, goodBody } of failingFunctions) {
    it(`${title}: a limit already used up starts no call`, async (context) => {
      const world = makeGitHubWorld(context, { limitMilliseconds: SECOND });
      world.server.runs = [composeListedRun()];
      world.clock.advance(SECOND);

      assert.deepEqual(await ask(world), { kind: 'limit' });
      assert.deepEqual(world.calls, []);
    });

    for (const { name, outcome, assertAnswer } of lateOutcomeRows) {
      it(`${title}: ${name}`, async (context) => {
        const world = makeGitHubWorld(context, { limitMilliseconds: SECOND });
        answerNextCall(world, { kind, answer: () => {
          world.clock.advance(SECOND);
          return composeOutcome({ stdout: JSON.stringify(goodBody), ...outcome });
        } });

        assertAnswer(await ask(world));
        assert.equal(world.calls.length, 1);
      });
    }
  }
});
