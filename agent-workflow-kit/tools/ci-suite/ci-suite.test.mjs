import assert from 'node:assert/strict';
import { chmodSync, lstatSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { DENIED_ACCESS, removeDirectory, skipWhereRootReads } from '../../../scripts/testing/repository-builders/index.mjs';
import {
  answerNextCall, ARTIFACT, assertHoldsTexts, CALL_KINDS, CANCELLED_CONCLUSION, CANDIDATE_BRANCH_PREFIX, CLOCK_TICK, COMMAND_ARGUMENTS, composeArtifactEntry,
  composeJsonOutcome, composeOutcome, composeRefusal, composeRunEntry, composeRunLink, composeUserUrl, configure, ENDED_BY_DEADLINE, FAILED_CONCLUSION,
  GH_API_CALL, GOING, GREEN, GREEN_EXIT, LIMIT_FLAG, LINK_FOLDER_VARIABLE, listPublications, listServerKinds, LOCKED_ACCESS, makeProjectTemplate, makeSha, makeWorld,
  MINUTE, NO_ANSWER_EXIT, OPEN_FOLDER_ACCESS, OUTPUT_OPENING, PLAIN_ADDRESS, plantPrePushHook, QUEUED, readCoverage, readWords, REFUSED_EXIT,
  REPOSITORY, runCommandIn, SECOND, SERVER_REFUSAL_LINE, setRemoteBranch, TEXT_ANSWER, TOKEN, WORKFLOW, WORKFLOW_PATH, writeArtifactFile,
} from './ci-suite-harness.test.mjs';

const LIMIT_WORD = '37';
const LIMIT = 37 * MINUTE;
const LIMITED_ARGUMENTS = Object.freeze([...COMMAND_ARGUMENTS, LIMIT_FLAG, LIMIT_WORD]);
const LINK_FILE = 'agent-workflow-ci-run.txt';
const OLDER_ID = 7;
const FOUND_ID = 10;
const STARTED_ID = 11;
const RERUN_LINE = /gh run rerun 10 --failed (?:-R|--repo)[ =](?:github\.com\/)?example-owner\/project\.name(?![\w./-])/;
const LINK_ADDRESS = /https:\/\/\S+/g;
const STARTED_AT = MINUTE;
const COMPLETED_AT = 5 * MINUTE;
const LOOK_DURATION = 3 * MINUTE;
const LONGEST_APPEARANCE = 2 * MINUTE;
const APPEARANCE_END = LOOK_DURATION + LONGEST_APPEARANCE;
const LIST_DURATION = 5 * SECOND;
const FORCE_SIGNAL = 'SIGKILL';
const PUSH_PATTERN = 'aw-ci/**';
const foreignSha = makeSha('b');
const KEPT_LINE = 'remote: git at github.com takes no push from this sign-in';
const FORBIDDEN_ANSWER = 'The requested URL returned error: 403';
const HOOK_LINES = Object.freeze(['hook stdout one', '', 'hook stdout two  ', 'hook stderr one  ', '', 'hook stderr two']);
const HOOK_TEXT = `#!/bin/sh
echo "hook stdout one"
echo ""
echo "hook stdout two  "
echo "hook stderr one  " >&2
echo "" >&2
echo "hook stderr two" >&2
exit 1
`;
const LINK_TARGET_TEXT = 'kept\n';
const FAILED = Object.freeze({ ...GREEN, conclusion: FAILED_CONCLUSION });
const CANCELLED = Object.freeze({ ...GREEN, conclusion: CANCELLED_CONCLUSION });
const STARTED_GREEN = Object.freeze({ id: STARTED_ID, ...GREEN });
const deletedOnce = Object.freeze([CALL_KINDS.DELETION]);
const pushedOnce = Object.freeze([CALL_KINDS.PUSH]);
const pushedAndDeleted = Object.freeze([CALL_KINDS.PUSH, CALL_KINDS.DELETION]);
const deletedAndPushed = Object.freeze([CALL_KINDS.DELETION, CALL_KINDS.PUSH, CALL_KINDS.DELETION]);

const template = makeProjectTemplate({ after });

const composeLcovText = (runId) => `TN:run ${runId}\n`;
const composeHeldArtifact = (runId) => composeArtifactEntry({
  id: runId, runId, fill: (folder) => writeArtifactFile(folder, composeLcovText(runId)),
});
const composeExpiredArtifact = (runId) => composeArtifactEntry({ id: runId, runId, expired: true });

const readCandidate = ({ calls }) => {
  const { request } = calls.find(({ kind }) => kind === CALL_KINDS.RUN_LIST);
  return { sha: request.query.head_sha, name: CANDIDATE_BRANCH_PREFIX + request.query.head_sha };
};

const listRuns = (world, runs) => {
  const { sha, name } = readCandidate(world);
  world.server.runs = runs.map((run) => composeRunEntry({ head_sha: sha, head_branch: name, ...run }));
};

const composeBarePath = () => WORKFLOW_PATH;
const composePathAtBranch = (world) => `${WORKFLOW_PATH}@refs/heads/${readCandidate(world).name}`;

const placeBranch = (world, sha) => setRemoteBranch(world, { name: readCandidate(world).name, sha });
const refuseDeletions = ({ remoteDirectory }) => configure({ directory: remoteDirectory }, ['receive.denyDeletes', 'true']);

const changeBeforeNextCall = (world, { kind, change }) => answerNextCall(world, { kind, answer: (passThrough) => {
  change();
  return passThrough();
} });

const changeAfterNextCall = (world, { kind, change }) => answerNextCall(world, { kind, answer: (passThrough) => {
  const outcome = passThrough();
  change();
  return outcome;
} });

const composeFoundRuns = (found) => (found === undefined ? [] : [{ id: FOUND_ID, ...found }]);

const arrangeServer = (world, {
  found, finished, heldIds = [FOUND_ID, STARTED_ID], expiredIds = [], isBranchStanding = true, composePath = composeBarePath,
}) => {
  const foundRuns = composeFoundRuns(found);
  const listRunsAtPath = (runs) => listRuns(world, runs.map((run) => ({ path: composePath(world), ...run })));
  world.server.artifacts = [...heldIds.map(composeHeldArtifact), ...expiredIds.map(composeExpiredArtifact)];
  changeBeforeNextCall(world, { kind: CALL_KINDS.RUN_LIST, change: () => {
    if (isBranchStanding) placeBranch(world, readCandidate(world).sha);
    listRunsAtPath(foundRuns);
  } });
  changeAfterNextCall(world, { kind: CALL_KINDS.PUSH, change: () => listRunsAtPath([{ id: STARTED_ID, ...GOING }, ...foundRuns]) });
  if (finished === undefined) return;
  world.clock.changeAt(COMPLETED_AT, () => listRunsAtPath([finished, ...foundRuns.filter(({ id }) => id !== finished.id)]));
};

const makeCommandWorld = (context, { pushUrl, prepareWorld, ...serverFacts }) => {
  const world = makeWorld(context, { template, pushUrl });
  prepareWorld?.(world);
  arrangeServer(world, serverFacts);
  return world;
};

const assertBounded = ({ calls, clock }) => {
  assert.deepEqual(calls.filter(({ bound, elapsed }) => bound > LIMIT - elapsed), []);
  assert.deepEqual(clock.pauses.filter(({ milliseconds, elapsed }) => milliseconds > LIMIT - elapsed), []);
};

const runCommand = async (world) => {
  const exitCode = await runCommandIn(world, LIMITED_ARGUMENTS);
  assertBounded(world);
  return exitCode;
};

const listBranchShas = ({ readRemoteBranches }) => readRemoteBranches().map(({ sha }) => sha);
const readOutcome = (world, exitCode) => ({
  exitCode, publications: listPublications(world), coverage: readCoverage(world), branchShas: listBranchShas(world),
});

const assertErrorTexts = ({ errorLines }, expectedTexts) => assertHoldsTexts(errorLines.join(LINE_FEED), expectedTexts);

const assertBranchNamed = (world) => {
  const { name } = readCandidate(world);
  assert.ok(world.outputLines.some((line) => line.startsWith(OUTPUT_OPENING) && line.includes(name)), world.outputLines.join(LINE_FEED));
};

const RELAYED_LINES = Object.freeze(['gh: the answer was cut  ', EMPTY_TEXT, 'gh: no more came']);
const endedChild = Object.freeze(composeOutcome(ENDED_BY_DEADLINE));
const endedChildWithOutput = Object.freeze({ ...endedChild, stderr: RELAYED_LINES.join(LINE_FEED) + LINE_FEED });

const assertFoundLinkAlone = (lines) => assert.deepEqual(lines, [composeRunLink(FOUND_ID)]);
const assertEndedCallThenFoundLink = ([callLine, ...laterLines]) => {
  assertHoldsTexts(callLine, [GH_API_CALL, REPOSITORY]);
  assert.deepEqual(laterLines, [...RELAYED_LINES, composeRunLink(FOUND_ID)]);
};

const assertLimitNamed = ({ errorLines }, stepPattern) => {
  const errorText = errorLines.join(LINE_FEED).replaceAll(LINK_ADDRESS, EMPTY_TEXT);
  assert.ok(readWords(errorText).includes(LIMIT_WORD), errorText);
  assert.match(errorText, stepPattern);
};

const answeredRows = Object.freeze([
  {
    name: 'a queued run is waited on, where code that knows no such status pushes beside it',
    found: QUEUED, finished: { id: FOUND_ID, ...GREEN }, publications: deletedOnce, runId: FOUND_ID,
  },
  {
    name: 'a run in progress is waited on, where code that wants an answer at the look pushes again',
    found: GOING, finished: { id: FOUND_ID, ...GREEN }, publications: deletedOnce, runId: FOUND_ID,
  },
  {
    name: 'a run whose path carries its branch is waited on under that path, where code that hands on the bare one takes it for another run',
    found: GOING, finished: { id: FOUND_ID, ...GREEN }, composePath: composePathAtBranch, publications: deletedOnce, runId: FOUND_ID,
  },
  { name: 'a green run with its artifact is taken, where code that always pushes pays for a second run', found: GREEN, publications: deletedOnce, runId: FOUND_ID },
  {
    name: 'no run and no branch is one push, where code that always deletes first stops on the absent branch',
    isBranchStanding: false, finished: STARTED_GREEN, publications: pushedAndDeleted, runId: STARTED_ID,
  },
  {
    name: 'no run and a branch at this sha is a deletion and one push, where code that pushes over it starts no run',
    finished: STARTED_GREEN, publications: deletedAndPushed, runId: STARTED_ID,
  },
  {
    name: 'a cancelled run is pushed for, where code that takes it for a failure stops',
    found: CANCELLED, finished: STARTED_GREEN, publications: deletedAndPushed, runId: STARTED_ID,
  },
  {
    name: 'a stale run is pushed for, where code that knows cancelled alone stops',
    found: { ...GREEN, conclusion: 'stale' }, finished: STARTED_GREEN, publications: deletedAndPushed, runId: STARTED_ID,
  },
  {
    name: 'a green run whose artifact is expired is pushed for, where code that trusts the conclusion ends with no file',
    found: GREEN, finished: STARTED_GREEN, heldIds: [STARTED_ID], expiredIds: [FOUND_ID], publications: deletedAndPushed, runId: STARTED_ID,
  },
]);

const refusedRows = Object.freeze([
  ...[FAILED_CONCLUSION, 'timed_out', 'startup_failure'].map((conclusion) => ({
    name: `${conclusion} stays the answer and offers its rerun, where code that pushes on any run that is not green hides a red`,
    found: { ...GREEN, conclusion }, publications: deletedOnce, errorTexts: [composeRunLink(FOUND_ID)], isRerunOffered: true,
  })),
  {
    name: 'a conclusion this code does not know is named, where code that refuses the known failures alone takes it for green',
    found: { ...GREEN, conclusion: 'neutral' }, publications: deletedOnce, errorTexts: [composeRunLink(FOUND_ID), 'neutral'],
  },
  {
    name: 'a green run that never listed the artifact is not pushed for, where code that reads it as an expired one pushes for the same end',
    found: GREEN, heldIds: [], publications: deletedOnce, errorTexts: [composeRunLink(FOUND_ID), ARTIFACT, WORKFLOW],
  },
  {
    name: 'a run found going that ends green with its artifact expired is not pushed for, where code that pushes on every expired artifact does',
    found: GOING, finished: { id: FOUND_ID, ...GREEN }, heldIds: [], expiredIds: [FOUND_ID], publications: deletedOnce,
    errorTexts: [composeRunLink(FOUND_ID), ARTIFACT],
  },
  {
    name: 'a run pushed for that ends green with its artifact expired is not pushed for again, where code that pushes on every expired artifact never ends',
    finished: STARTED_GREEN, heldIds: [], expiredIds: [STARTED_ID], publications: deletedAndPushed, errorTexts: [composeRunLink(STARTED_ID), ARTIFACT],
  },
]);

// spec:ci-suite/S8
describe('the newest run at the look decides whether the candidate is pushed', () => {
  for (const { name, publications, runId, ...serverFacts } of answeredRows) {
    it(name, async (context) => {
      const world = makeCommandWorld(context, serverFacts);

      const exitCode = await runCommand(world);

      assert.deepEqual(readOutcome(world, exitCode), { exitCode: GREEN_EXIT, publications, coverage: composeLcovText(runId), branchShas: [] });
    });
  }

  for (const { name, publications, errorTexts, isRerunOffered = false, ...serverFacts } of refusedRows) {
    it(name, async (context) => {
      const world = makeCommandWorld(context, serverFacts);

      const exitCode = await runCommand(world);

      assert.deepEqual(readOutcome(world, exitCode), { exitCode: NO_ANSWER_EXIT, publications, coverage: undefined, branchShas: [] });
      assertErrorTexts(world, errorTexts);
      assert.equal(world.errorLines.some((line) => RERUN_LINE.test(line)), isRerunOffered, world.errorLines.join(LINE_FEED));
    });
  }
});

const CANCELLED_RUN = Object.freeze({ id: FOUND_ID, ...CANCELLED });
const OLDER_GREEN_RUN = Object.freeze({ id: OLDER_ID, ...GREEN });
const AWAITED_ROWS = Object.freeze([
  { name: 'the cancelled run still listed after the push is not awaited, where code that takes the newest run answers with it', listedAfterPush: [CANCELLED_RUN, OLDER_GREEN_RUN] },
  {
    name: 'an older green run is not taken once the newest has gone from the list, where code that passes over the newest id alone takes its file',
    listedAfterPush: [OLDER_GREEN_RUN],
  },
]);

const makeCancelledWorld = (context, { listedAfterPush, lookDuration = LOOK_DURATION }) => {
  const world = makeWorld(context, { template });
  world.server.artifacts = [OLDER_ID, STARTED_ID].map(composeHeldArtifact);
  changeBeforeNextCall(world, { kind: CALL_KINDS.RUN_LIST, change: () => {
    world.clock.advance(lookDuration);
    listRuns(world, [CANCELLED_RUN, OLDER_GREEN_RUN]);
  } });
  changeAfterNextCall(world, { kind: CALL_KINDS.PUSH, change: () => listRuns(world, listedAfterPush) });
  return world;
};

const LISTED_RUNS = Object.freeze([CANCELLED_RUN, OLDER_GREEN_RUN]);
const unansweredRows = Object.freeze([
  {
    name: 'every list answered at once, where code that counts from its start or waits to the limit ends too soon or too late',
    answerFirstList: (world, passThrough) => passThrough(),
  },
  {
    name: 'a pause that crosses the two minutes, where code that asks once more after it takes the run that came too late',
    answerFirstList: ({ clock }, passThrough) => {
      clock.advance(LIST_DURATION);
      return passThrough();
    },
  },
  {
    name: 'a list ended at the two minutes, where code that hands a list the time of the whole limit waits on or reports a failed call and code that drops what gh wrote prints the link alone',
    answerFirstList: ({ clock }) => {
      clock.advance(LONGEST_APPEARANCE + SECOND);
      return endedChildWithOutput;
    },
    assertLaterLines: assertEndedCallThenFoundLink,
  },
  {
    name: 'a list started in time that answers with the new run after them, where code that reads the time before the call alone takes a run that came too late',
    answerFirstList: ({ clock }, passThrough) => {
      clock.advance(LONGEST_APPEARANCE + SECOND);
      return passThrough();
    },
  },
  {
    name: 'the two minutes that end between the look at the time after a list and the pause, where code that starts the pause all the same starts one of nothing',
    answerFirstList: ({ clock }, passThrough) => {
      clock.advance(LONGEST_APPEARANCE - CLOCK_TICK);
      clock.advanceAfterNextReading(CLOCK_TICK);
      return passThrough();
    },
  },
]);

const wholeLimitRows = Object.freeze([
  {
    name: 'every list answered at once, where code that knows the two minutes alone blames the push trigger',
    answerFirstList: (world, passThrough) => passThrough(),
  },
  {
    name: 'a list that answers no JSON after the limit, where code that reads the answer before the time names the JSON',
    answerFirstList: ({ clock }) => {
      clock.advance(MINUTE + SECOND);
      return composeOutcome(TEXT_ANSWER);
    },
  },
  {
    name: 'the limit that ends between the look at the time after a list and the pause, where code that takes every end there for no run seen blames the push trigger',
    answerFirstList: ({ clock }, passThrough) => {
      clock.advance(MINUTE - CLOCK_TICK);
      clock.advanceAfterNextReading(CLOCK_TICK);
      return passThrough();
    },
  },
]);

// spec:ci-suite/S9
describe('after a push only a run newer than every run listed before it is awaited', () => {
  for (const { name, listedAfterPush } of AWAITED_ROWS) {
    it(name, async (context) => {
      const world = makeCancelledWorld(context, { listedAfterPush });
      world.clock.changeAt(LOOK_DURATION + STARTED_AT, () => listRuns(world, [{ id: STARTED_ID, ...GOING }, ...listedAfterPush]));
      world.clock.changeAt(LOOK_DURATION + COMPLETED_AT, () => listRuns(world, [STARTED_GREEN, ...listedAfterPush]));

      const exitCode = await runCommand(world);

      assert.deepEqual(readOutcome(world, exitCode), {
        exitCode: GREEN_EXIT, publications: pushedAndDeleted, coverage: composeLcovText(STARTED_ID), branchShas: [],
      });
    });
  }

  for (const { name, answerFirstList, assertLaterLines = assertFoundLinkAlone } of unansweredRows) {
    it(`no new run within two minutes of the push ends the wait and leaves the branch: ${name}`, async (context) => {
      const world = makeCancelledWorld(context, { listedAfterPush: LISTED_RUNS });
      answerNextCall(world, { kind: CALL_KINDS.RUN_LIST, answer: (passThrough) => answerFirstList(world, passThrough) });
      world.clock.changeAt(APPEARANCE_END + CLOCK_TICK, () => listRuns(world, [STARTED_GREEN, ...LISTED_RUNS]));

      const exitCode = await runCommand(world);

      assert.deepEqual(readOutcome(world, exitCode), {
        exitCode: NO_ANSWER_EXIT, publications: pushedOnce, coverage: undefined, branchShas: [readCandidate(world).sha],
      });
      assert.deepEqual([...new Set(listServerKinds(world))], [CALL_KINDS.RUN_LIST, CALL_KINDS.BRANCH_LIST, CALL_KINDS.PUSH]);
      const [, ...listsAfterPush] = world.calls.filter(({ kind }) => kind === CALL_KINDS.RUN_LIST);
      assert.deepEqual(listsAfterPush.map(({ bound, elapsed }) => bound - (APPEARANCE_END - elapsed)).filter((excess) => excess > 0), []);
      assert.ok(world.clock.readElapsed() >= APPEARANCE_END);
      assert.deepEqual(world.clock.pauses.filter(({ elapsed }) => elapsed >= APPEARANCE_END), []);
      const [causeLine, ...laterLines] = world.errorLines;
      assertHoldsTexts(causeLine, [PUSH_PATTERN, WORKFLOW]);
      assertLaterLines(laterLines);
      assertBranchNamed(world);
    });
  }

  for (const { name, answerFirstList } of wholeLimitRows) {
    it(`the whole limit that ends before the two minutes stays the limit: ${name}`, async (context) => {
      const world = makeCancelledWorld(context, { listedAfterPush: LISTED_RUNS, lookDuration: LIMIT - MINUTE });
      answerNextCall(world, { kind: CALL_KINDS.RUN_LIST, answer: (passThrough) => answerFirstList(world, passThrough) });

      const exitCode = await runCommand(world);

      assert.deepEqual(readOutcome(world, exitCode), {
        exitCode: NO_ANSWER_EXIT, publications: pushedOnce, coverage: undefined, branchShas: [readCandidate(world).sha],
      });
      const [limitLine, ...laterLines] = world.errorLines;
      assertLimitNamed({ errorLines: [limitLine] }, /wait/i);
      assert.equal(limitLine.includes(PUSH_PATTERN), false, limitLine);
      assertFoundLinkAlone(laterLines);
      assertBranchNamed(world);
    });
  }
});

const cancelledRows = Object.freeze([
  { name: 'a run found going', found: GOING, finished: CANCELLED_RUN, publications: deletedOnce, runId: FOUND_ID },
  { name: 'a run pushed for', finished: { id: STARTED_ID, ...CANCELLED }, publications: deletedAndPushed, runId: STARTED_ID },
]);

const listBranchTwice = (world) => {
  const { sha, name } = readCandidate(world);
  const entry = { ref: `refs/heads/${name}`, object: { type: 'commit', sha } };
  return [[entry, entry]];
};
const listBranchWithoutSha = (world) => [[{ ref: `refs/heads/${readCandidate(world).name}`, object: { type: 'commit' } }]];

const unclearBranchRows = Object.freeze([
  { name: 'an answer that lists the branch twice, where code that takes the first entry deletes and pushes', composePages: listBranchTwice },
  { name: 'an answer that lists the branch without a sha, where code that reads it as an absent branch pushes', composePages: listBranchWithoutSha },
]);

const composeSecretRefusal = (user, repeatedUser = user) => ({
  ...composeRefusal(`fatal: unable to access '${composeUserUrl(user)}/': ${FORBIDDEN_ANSWER}${LINE_FEED}${KEPT_LINE}`),
  stdout: `To ${composeUserUrl(user)}${LINE_FEED}warning: URL '${composeUserUrl(repeatedUser)}' uses plaintext credentials${LINE_FEED}`,
});

const TOKEN_AS_NAME = `${TOKEN}:x-oauth-basic`;
const REFUSED_PUSH_USER_ROWS = Object.freeze([
  { user: TOKEN, wrongCode: 'where code that relays git as it is prints it' },
  { user: `builder:${TOKEN}`, wrongCode: 'where code that takes out the name alone prints the rest' },
  {
    user: TOKEN_AS_NAME, repeatedUser: `${TOKEN}:<redacted>`,
    wrongCode: 'where code that takes out the whole user part alone prints the name git repeats with its password hidden',
  },
  {
    user: TOKEN_AS_NAME, repeatedUser: TOKEN,
    wrongCode: 'where code that knows the whole part and the hidden password alone prints the name git repeats with no password',
  },
  { user: 'git', wrongCode: 'where code that takes the word out everywhere breaks git and github.com' },
]);

// spec:ci-suite/S10
describe('a push that cannot be made or gives no run is an exit 1, never a second push', () => {
  for (const { name, publications, runId, ...serverFacts } of cancelledRows) {
    it(`${name} that ends cancelled is not pushed for again, where code that reads it as at the look pushes`, async (context) => {
      const world = makeCommandWorld(context, serverFacts);

      const exitCode = await runCommand(world);

      assert.deepEqual(readOutcome(world, exitCode), { exitCode: NO_ANSWER_EXIT, publications, coverage: undefined, branchShas: [] });
      assertErrorTexts(world, [composeRunLink(runId)]);
    });
  }

  it('a deletion the server refuses before the push stops there, where code that pushes on starts no run and waits for one', async (context) => {
    const world = makeCommandWorld(context, {});
    refuseDeletions(world);

    const exitCode = await runCommand(world);

    const { sha, name } = readCandidate(world);
    assert.deepEqual(readOutcome(world, exitCode), { exitCode: NO_ANSWER_EXIT, publications: deletedOnce, coverage: undefined, branchShas: [sha] });
    assertErrorTexts(world, [name]);
  });

  it('a branch at another sha is not touched, where code that clears the name removes it', async (context) => {
    const world = makeWorld(context, { template });
    changeBeforeNextCall(world, { kind: CALL_KINDS.RUN_LIST, change: () => placeBranch(world, world.parent) });

    const exitCode = await runCommand(world);

    assert.deepEqual(readOutcome(world, exitCode), { exitCode: NO_ANSWER_EXIT, publications: [], coverage: undefined, branchShas: [world.parent] });
    assertErrorTexts(world, [readCandidate(world).name]);
  });

  for (const { name, composePages } of unclearBranchRows) {
    it(name, async (context) => {
      const world = makeCommandWorld(context, { isBranchStanding: false });
      answerNextCall(world, { kind: CALL_KINDS.BRANCH_LIST, answer: () => composeJsonOutcome(composePages(world)) });

      const exitCode = await runCommand(world);

      assert.deepEqual(readOutcome(world, exitCode), { exitCode: NO_ANSWER_EXIT, publications: [], coverage: undefined, branchShas: [] });
      assertErrorTexts(world, [GH_API_CALL]);
    });
  }

  it('a push answered as unchanged waits for no run, where code that trusts the exit of git waits for one that never starts', async (context) => {
    const world = makeWorld(context, { template });
    changeBeforeNextCall(world, { kind: CALL_KINDS.PUSH, change: () => placeBranch(world, readCandidate(world).sha) });

    const exitCode = await runCommand(world);

    const { sha, name } = readCandidate(world);
    assert.deepEqual(readOutcome(world, exitCode), { exitCode: NO_ANSWER_EXIT, publications: pushedOnce, coverage: undefined, branchShas: [sha] });
    assertErrorTexts(world, [name]);
    assert.equal(world.calls.filter(({ kind }) => kind === CALL_KINDS.RUN_LIST).length, 1);
    assert.deepEqual(world.clock.pauses, []);
  });

  it('a push the pre-push hook refuses relays every line of both streams as it was written, where code that pushes past the hook, relays one stream or trims what it relays loses some', async (context) => {
    const world = makeCommandWorld(context, { isBranchStanding: false });
    plantPrePushHook(world, HOOK_TEXT);

    const exitCode = await runCommand(world);

    assert.deepEqual(readOutcome(world, exitCode), { exitCode: NO_ANSWER_EXIT, publications: pushedOnce, coverage: undefined, branchShas: [] });
    const hookStart = Math.max(world.errorLines.indexOf(HOOK_LINES[0]), 0);
    assert.deepEqual(world.errorLines.slice(hookStart, hookStart + HOOK_LINES.length), HOOK_LINES);
  });

  for (const { user, repeatedUser, wrongCode } of REFUSED_PUSH_USER_ROWS) {
    it(`a refused push relays its lines without the user part ${user}, ${wrongCode}`, async (context) => {
      const world = makeCommandWorld(context, {
        isBranchStanding: false, pushUrl: composeUserUrl(user),
        prepareWorld: (madeWorld) => answerNextCall(madeWorld, { kind: CALL_KINDS.PUSH, answer: () => composeSecretRefusal(user, repeatedUser) }),
      });

      const exitCode = await runCommand(world);

      assert.deepEqual(readOutcome(world, exitCode), { exitCode: NO_ANSWER_EXIT, publications: pushedOnce, coverage: undefined, branchShas: [] });
      const lines = [...world.outputLines, ...world.errorLines];
      assert.deepEqual(lines.filter((line) => line.includes(TOKEN) || line.includes(`${user}@`)), []);
      assertErrorTexts(world, [KEPT_LINE, `${PLAIN_ADDRESS}/': ${FORBIDDEN_ANSWER}`]);
    });
  }
});

const leftBranchRuns = Object.freeze([
  { title: 'a green run', state: GREEN, exitCode: GREEN_EXIT, coverage: composeLcovText(FOUND_ID) },
  { title: 'a failed run', state: FAILED, exitCode: NO_ANSWER_EXIT, coverage: undefined },
]);

const secretDeletionRows = Object.freeze([
  { name: 'before a push', publications: deletedOnce, exitCode: NO_ANSWER_EXIT, coverage: undefined },
  { name: 'after a green run', found: GREEN, publications: deletedOnce, exitCode: GREEN_EXIT, coverage: composeLcovText(FOUND_ID) },
]);

// spec:ci-suite/S12
describe('a branch that is left is named and changes no exit', () => {
  for (const { title, state, exitCode: expectedExitCode, coverage } of leftBranchRuns) {
    it(`${title} whose branch the server does not delete keeps its exit, where code that ends on the last call exits by the deletion`, async (context) => {
      const world = makeCommandWorld(context, { found: state });
      refuseDeletions(world);

      const exitCode = await runCommand(world);

      assert.deepEqual(readOutcome(world, exitCode), {
        exitCode: expectedExitCode, publications: deletedOnce, coverage, branchShas: [readCandidate(world).sha],
      });
      assertBranchNamed(world);
    });
  }

  it('a call that fails during the wait leaves the branch of the run that goes on, where code that cleans up on every exit deletes it', async (context) => {
    const world = makeCommandWorld(context, { found: GOING });
    world.clock.changeAt(STARTED_AT, () => {
      answerNextCall(world, { kind: CALL_KINDS.RUN, answer: () => composeRefusal(SERVER_REFUSAL_LINE) });
    });

    const exitCode = await runCommand(world);

    assert.deepEqual(readOutcome(world, exitCode), {
      exitCode: NO_ANSWER_EXIT, publications: [], coverage: undefined, branchShas: [readCandidate(world).sha],
    });
    assertErrorTexts(world, [composeRunLink(FOUND_ID), SERVER_REFUSAL_LINE]);
    assertBranchNamed(world);
  });

  for (const { name, found, publications, exitCode: expectedExitCode, coverage } of secretDeletionRows) {
    it(`a refused deletion ${name} shows no secret, where code that cleans the lines of a push alone prints it`, async (context) => {
      const world = makeCommandWorld(context, { found, pushUrl: composeUserUrl(TOKEN) });
      answerNextCall(world, { kind: CALL_KINDS.DELETION, answer: () => composeSecretRefusal(TOKEN) });

      const exitCode = await runCommand(world);

      assert.deepEqual(readOutcome(world, exitCode), {
        exitCode: expectedExitCode, publications, coverage, branchShas: [readCandidate(world).sha],
      });
      assert.deepEqual([...world.outputLines, ...world.errorLines].filter((line) => line.includes(TOKEN)), []);
    });
  }
});

const spendTimeLeft = ({ clock }) => clock.advance(LIMIT - clock.readElapsed());
const endedSynchronousChild = Object.freeze({
  status: null, signal: ENDED_BY_DEADLINE.signal, error: Object.assign(new Error('spawnSync git ETIMEDOUT'), { code: 'ETIMEDOUT' }),
  stdout: Buffer.from(EMPTY_TEXT), stderr: Buffer.from(EMPTY_TEXT),
});

// The child does its whole work before it is ended, so code that trusts what it left behind goes on.
const endNextCallAtLimit = (world, kind) => answerNextCall(world, { kind, answer: (passThrough) => {
  passThrough();
  spendTimeLeft(world);
  return endedChildWithOutput;
} });

const ENDED_PUSH_LINES = Object.freeze([
  `To https://${PLAIN_ADDRESS}`, `warning: URL 'https://${PLAIN_ADDRESS}' uses plaintext credentials`,
  `fatal: unable to access 'https://${PLAIN_ADDRESS}/': ${FORBIDDEN_ANSWER}`, KEPT_LINE,
]);

const limitRows = Object.freeze([
  {
    name: 'during the wait, where code that gives each child its own time waits on and code that cleans up deletes the branch',
    found: GOING, pushes: [], isBranchLeft: true, stepPattern: /wait/i, errorTexts: [composeRunLink(FOUND_ID)], assertBranch: assertBranchNamed,
  },
  {
    name: 'during the push, where code that looks for the run after it starts a child with no time left and code that keeps silent hides the branch',
    isBranchStanding: false, endedKind: CALL_KINDS.PUSH, pushes: pushedOnce, isBranchLeft: true, stepPattern: /push/i, errorTexts: [],
    assertBranch: assertBranchNamed,
  },
  {
    name: 'while the standing branch is read before the push, where code that names the branch of a started push alone hides it and code that drops the cause of the read hides what gh wrote',
    endedKind: CALL_KINDS.BRANCH_LIST, pushes: [], isBranchLeft: true, stepPattern: /push/i, errorTexts: RELAYED_LINES, assertBranch: assertBranchNamed,
  },
  {
    name: 'during the download, where code that takes the file already written answers green',
    found: GREEN, isBranchStanding: false, endedKind: CALL_KINDS.DOWNLOAD, pushes: [], isBranchLeft: false, stepPattern: /download/i,
    errorTexts: [composeRunLink(FOUND_ID)],
  },
]);

const unprovenLimitRows = Object.freeze([
  {
    name: 'the working state, where code that reads a killed git as a clean tree goes on',
    matches: ({ isSynchronous }) => isSynchronous === true, outcome: endedSynchronousChild, factPattern: /index|working|work ?tree/i,
  },
  {
    name: 'the push URL, where code that reads a killed git as an unset key goes on, and code that starts a synchronous one without the signal it cannot pass over hangs',
    matches: ({ argumentsList }) => argumentsList.includes('remote'), outcome: endedChild, factPattern: /push/i,
  },
]);

const makePushedWorld = (context, candidateWorld) => {
  const world = makeWorld(context, { template });
  const { sha, name } = readCandidate(candidateWorld);
  const composeRuns = (runs) => runs.map((run) => composeRunEntry({ head_sha: sha, ...run }));
  setRemoteBranch({ directory: candidateWorld.directory, remoteDirectory: world.remoteDirectory }, { name, sha });
  world.server.artifacts = [composeHeldArtifact(STARTED_ID)];
  world.server.runs = composeRuns([CANCELLED_RUN]);
  world.clock.changeAt(CLOCK_TICK, () => { world.server.runs = composeRuns([{ id: STARTED_ID, ...GOING }, CANCELLED_RUN]); });
  world.clock.changeAt(COMPLETED_AT, () => { world.server.runs = composeRuns([STARTED_GREEN, CANCELLED_RUN]); });
  return world;
};

// spec:ci-suite/S13
describe('one limit bounds every child and every pause', () => {
  for (const { name, endedKind, pushes, isBranchLeft, stepPattern, errorTexts, assertBranch, ...serverFacts } of limitRows) {
    it(`the limit ${name}`, async (context) => {
      const world = makeCommandWorld(context, { ...serverFacts, prepareWorld: (madeWorld) => endNextCallAtLimit(madeWorld, endedKind) });

      const exitCode = await runCommand(world);

      assert.deepEqual(
        { exitCode, coverage: readCoverage(world), pushes: listPublications(world).filter((kind) => kind === CALL_KINDS.PUSH), branchShas: listBranchShas(world) },
        { exitCode: NO_ANSWER_EXIT, coverage: undefined, pushes, branchShas: isBranchLeft ? [readCandidate(world).sha] : [] },
      );
      assertLimitNamed(world, stepPattern);
      assertErrorTexts(world, errorTexts);
      assertBranch?.(world);
    });
  }

  it('the push ended at the limit relays after the limit what it had written, where code that ends on the limit alone drops it and code that relays it as it is prints the secret', async (context) => {
    const world = makeCommandWorld(context, {
      isBranchStanding: false, pushUrl: composeUserUrl(TOKEN),
      prepareWorld: (madeWorld) => answerNextCall(madeWorld, { kind: CALL_KINDS.PUSH, answer: () => {
        spendTimeLeft(madeWorld);
        return { ...composeSecretRefusal(TOKEN), ...ENDED_BY_DEADLINE };
      } }),
    });

    const exitCode = await runCommand(world);

    assert.equal(exitCode, NO_ANSWER_EXIT);
    const [limitLine, ...laterLines] = world.errorLines;
    assertLimitNamed({ errorLines: [limitLine] }, /push/i);
    assert.deepEqual(laterLines.slice(-ENDED_PUSH_LINES.length), ENDED_PUSH_LINES);
    assert.deepEqual([...world.outputLines, ...world.errorLines].filter((line) => line.includes(TOKEN)), []);
  });

  it('the wait ended at the limit prints the limit, then the call with what gh had written and then the link, where code that ends on the limit alone drops it and code that relays it last parts the limit from its cause', async (context) => {
    const world = makeCommandWorld(context, { found: GOING, prepareWorld: (madeWorld) => endNextCallAtLimit(madeWorld, CALL_KINDS.RUN) });

    const exitCode = await runCommand(world);

    assert.equal(exitCode, NO_ANSWER_EXIT);
    const [limitLine, ...laterLines] = world.errorLines;
    assertLimitNamed({ errorLines: [limitLine] }, /wait/i);
    assertEndedCallThenFoundLink(laterLines);
  });

  for (const { name, matches, outcome, factPattern } of unprovenLimitRows) {
    it(`a git that hangs under the read of ${name}`, async (context) => {
      const world = makeCommandWorld(context, {});
      world.replaceNextCall({ matches, answer: () => {
        spendTimeLeft(world);
        return outcome;
      } });

      const exitCode = await runCommand(world);

      assert.equal(exitCode, REFUSED_EXIT);
      assert.deepEqual(listServerKinds(world), []);
      assertLimitNamed(world, factPattern);
      if (outcome === endedChild) {
        const signals = world.calls.filter(({ isSynchronous }) => isSynchronous === true).map(({ options }) => options.killSignal);
        assert.deepEqual([...new Set(signals)], [FORCE_SIGNAL]);
      }
    });
  }

  it('the limit while the candidate is judged stays named beside its folder that cannot be removed, where code that answers with the folder alone loses the limit', async (context) => {
    if (skipWhereRootReads(context, { access: DENIED_ACCESS })) return;
    const world = makeCommandWorld(context, {});
    const { temporaryDirectory } = world.dependencies;
    world.replaceNextCall({ matches: ({ isSynchronous, argumentsList }) => isSynchronous !== true && argumentsList.includes('diff'), answer: () => {
      chmodSync(temporaryDirectory, LOCKED_ACCESS);
      spendTimeLeft(world);
      return endedChild;
    } });

    const exitCode = await runCommand(world).finally(() => chmodSync(temporaryDirectory, OPEN_FOLDER_ACCESS));

    assert.equal(exitCode, NO_ANSWER_EXIT);
    assert.deepEqual(listServerKinds(world), []);
    const leftFolders = readdirSync(temporaryDirectory).map((folderName) => join(temporaryDirectory, folderName));
    assert.equal(leftFolders.length, 1);
    assertErrorTexts(world, leftFolders);
    assertLimitNamed({ errorLines: world.errorLines.map((line) => line.replaceAll(leftFolders[0], EMPTY_TEXT)) }, /candidate/i);
  });

  it('the limit during the deletion after a green answer keeps the answer and names the branch, where code that judges the last child exits 1', async (context) => {
    const world = makeCommandWorld(context, { found: GREEN });
    answerNextCall(world, { kind: CALL_KINDS.DELETION, answer: () => {
      spendTimeLeft(world);
      return endedChild;
    } });

    const exitCode = await runCommand(world);

    assert.deepEqual(readOutcome(world, exitCode), {
      exitCode: GREEN_EXIT, publications: deletedOnce, coverage: composeLcovText(FOUND_ID), branchShas: [readCandidate(world).sha],
    });
    assertBranchNamed(world);
  });

  it('with the time spent to exactly zero during any child no other child and no pause is started, where code that hands on 0 waits without end', async (context) => {
    const candidateWorld = makeCommandWorld(context, { found: GREEN });
    await runCommand(candidateWorld);
    const wholeWorld = makePushedWorld(context, candidateWorld);
    assert.equal(await runCommand(wholeWorld), GREEN_EXIT);
    assert.deepEqual(listPublications(wholeWorld), deletedAndPushed);

    for (const position of wholeWorld.calls.keys()) {
      const callCount = position + 1;
      const world = makePushedWorld(context, candidateWorld);
      world.replaceNextCall({ matches: () => world.calls.length === callCount, answer: (passThrough) => {
        const outcome = passThrough();
        spendTimeLeft(world);
        return outcome;
      } });

      const exitCode = await runCommand(world);

      assert.deepEqual(
        { startedCount: world.calls.length, latePauses: world.clock.pauses.filter(({ elapsed }) => elapsed >= LIMIT), isGreen: exitCode === GREEN_EXIT },
        { startedCount: callCount, latePauses: [], isGreen: readCoverage(world) !== undefined },
      );
    }
  });
});

const UNWRITABLE_ROWS = Object.freeze([
  { name: 'a green run', found: GREEN, expectedExitCode: GREEN_EXIT },
  { name: 'a failed run', found: FAILED, expectedExitCode: NO_ANSWER_EXIT },
]);

const readLinkFile = ({ gitDirectory }) => readFileSync(join(gitDirectory, LINK_FILE), TEXT_ENCODING);
const composeLinkText = (runId) => composeRunLink(runId) + LINE_FEED;
const listLinkOpenings = ({ outputLines }, runId) => {
  const linkLines = outputLines.filter((line) => line.includes(composeRunLink(runId)));
  return [...new Set(linkLines.map((line) => line.slice(0, OUTPUT_OPENING.length)))];
};

// spec:ci-suite/S16
describe('the link of the run last known stands in the link file and on standard output', () => {
  it('the link of the run found is replaced by the one of the run pushed for while that run goes, where code that writes at its end or once keeps the user from it', async (context) => {
    const world = makeCommandWorld(context, { found: CANCELLED, finished: STARTED_GREEN });
    const seenLinks = [];
    changeBeforeNextCall(world, { kind: CALL_KINDS.DELETION, change: () => seenLinks.push(readLinkFile(world)) });
    world.clock.changeAt(COMPLETED_AT - CLOCK_TICK, () => seenLinks.push(readLinkFile(world), ...listLinkOpenings(world, STARTED_ID)));

    const exitCode = await runCommand(world);

    assert.equal(exitCode, GREEN_EXIT);
    assert.deepEqual(seenLinks, [composeLinkText(FOUND_ID), composeLinkText(STARTED_ID), OUTPUT_OPENING]);
    assert.equal(readLinkFile(world), composeLinkText(STARTED_ID));
    assert.deepEqual(readdirSync(world.gitDirectory), [LINK_FILE]);
    assert.deepEqual(listLinkOpenings(world, FOUND_ID), [OUTPUT_OPENING]);
  });

  it('no child is handed the folder of the link file, where code that passes its own environment on hands it to git and to the hook', async (context) => {
    const world = makeCommandWorld(context, { found: CANCELLED, finished: STARTED_GREEN });

    const exitCode = await runCommand(world);

    assert.equal(exitCode, GREEN_EXIT);
    assert.equal(readLinkFile(world), composeLinkText(STARTED_ID));
    const handedCalls = world.calls.filter(({ options }) => ({ ...options.env, ...options.extraEnv })[LINK_FOLDER_VARIABLE] !== undefined);
    assert.deepEqual([...new Set(handedCalls.map(({ kind }) => kind))], []);
  });

  it('a link standing at the name is replaced, where code that writes through it changes the file it names', async (context) => {
    const world = makeCommandWorld(context, { found: GREEN });
    const linkTarget = join(world.gitDirectory, '..', 'link-target.txt');
    writeFileSync(linkTarget, LINK_TARGET_TEXT);
    symlinkSync(linkTarget, join(world.gitDirectory, LINK_FILE));

    const exitCode = await runCommand(world);

    assert.equal(exitCode, GREEN_EXIT);
    assert.ok(lstatSync(join(world.gitDirectory, LINK_FILE)).isFile());
    assert.equal(readLinkFile(world), composeLinkText(FOUND_ID));
    assert.equal(readFileSync(linkTarget, TEXT_ENCODING), LINK_TARGET_TEXT);
  });

  for (const { name, found, expectedExitCode } of UNWRITABLE_ROWS) {
    it(`${name} keeps its exit where the link cannot be written, where code that lets the error out loses the answer`, async (context) => {
      const world = makeCommandWorld(context, { found });
      removeDirectory(world.gitDirectory);
      writeFileSync(world.gitDirectory, LINK_TARGET_TEXT);

      const exitCode = await runCommand(world);

      assert.equal(exitCode, expectedExitCode);
      assert.ok(world.outputLines.some((line) => line.startsWith(OUTPUT_OPENING) && line.includes(LINK_FILE)), world.outputLines.join(LINE_FEED));
      assert.deepEqual(listLinkOpenings(world, FOUND_ID), [OUTPUT_OPENING]);
    });
  }
});

describe('an answer that cannot be trusted at the look pushes and takes nothing', () => {
  // spec:ci-suite/S2
  it('a green run of another commit exits 1 naming the field, where code that trusts the query takes its file', async (context) => {
    const world = makeCommandWorld(context, { found: { ...GREEN, head_sha: foreignSha } });

    const exitCode = await runCommand(world);

    assert.deepEqual(readOutcome(world, exitCode), {
      exitCode: NO_ANSWER_EXIT, publications: [], coverage: undefined, branchShas: [readCandidate(world).sha],
    });
    assertErrorTexts(world, ['head_sha']);
  });

  // spec:ci-suite/S14
  it('a refused list of runs exits 1 naming the call and its cause, where code that reads it as an empty list pushes', async (context) => {
    const world = makeWorld(context, { template });
    answerNextCall(world, { kind: CALL_KINDS.RUN_LIST, answer: () => composeRefusal(SERVER_REFUSAL_LINE) });

    const exitCode = await runCommand(world);

    assert.deepEqual(readOutcome(world, exitCode), { exitCode: NO_ANSWER_EXIT, publications: [], coverage: undefined, branchShas: [] });
    assertErrorTexts(world, [GH_API_CALL, REPOSITORY, SERVER_REFUSAL_LINE]);
  });
});
