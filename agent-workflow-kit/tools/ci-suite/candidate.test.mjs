import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED, SPACE, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import {
  GIT_ADD_ARGUMENTS, GIT_COMMIT_ARGUMENTS, GIT_DIRECTORY, GIT_HEAD, GIT_REVISION_COMMAND, GIT_SHOW_COMMAND, gitIdentityOptions, runGit,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import {
  answerNextCall, assertHoldsTexts, CALL_KINDS, CANDIDATE_BRANCH_PREFIX, composeJsonOutcome, composeOutcome, composeRefusal, composeUserUrl,
  configure, ENDED_BY_DEADLINE, FETCH_URL, GH_API_CALL, GIT_FAILURE, GIT_FAILURE_LINE, githubTarget, LATER_TEXT, listObjects, listPublicationCalls,
  listPublications, listServerKinds, makeProjectTemplate, makeSha, makeWorld, MINUTE, NO_ANSWER_EXIT, NOT_FOUND_LINE, plantPrePushHook, PUSH_URL,
  PUSH_URL_KEY, readAttempt, REMOVE_REMOTE, REPOSITORY, runCommandIn, setRemoteBranch, TOKEN, TRACKED_FILE,
} from './ci-suite-harness.test.mjs';

const latinBytes = Buffer.from([0x63, 0x61, 0x66, 0xe9, 0x0a]);
const SUBFOLDER = 'packages';
const SETTING_KEY = /^[^=]+=/;
const CLOCKS = Object.freeze([
  Object.freeze({ GIT_AUTHOR_DATE: '1500000000 +0000', GIT_COMMITTER_DATE: '1500000000 +0000', TZ: 'UTC' }),
  Object.freeze({ GIT_AUTHOR_DATE: '1600000000 +0900', GIT_COMMITTER_DATE: '1600000000 +0900', TZ: 'Asia/Tokyo' }),
]);
const SKIP_WORDS = Object.freeze(['[skip ci]', '[ci skip]', '[no ci]', '[skip actions]', '[actions skip]', 'skip-checks:']);
const WRITE_TREE = 'write-tree';
const COMMIT_TREE = 'commit-tree';
const GIT_PATH_OPTION = '--git-path';
const projectIndexFile = join(GIT_DIRECTORY, 'index');
const PUSH_FLAGS = Object.freeze(['--no-follow-tags', '--recurse-submodules=no']);
const HOOK_RECORD = '.git/pre-push-record';
const HOOK_TEXT = `#!/bin/sh
while read -r local_ref local_sha remote_ref remote_sha; do
  if [ "$local_ref" = "(delete)" ]; then exit 1; fi
  echo "$remote_ref" >> ${HOOK_RECORD}
done
`;

const template = makeProjectTemplate({ after });
const readSettingValue = (setting) => setting.replace(SETTING_KEY, EMPTY_TEXT);
const [, nameSetting, , addressSetting] = gitIdentityOptions;
const projectIdentity = `${readSettingValue(nameSetting)} <${readSettingValue(addressSetting)}>`;

const stage = ({ directory }, file) => {
  writeFixtureText(directory, file);
  runGit(directory, GIT_ADD_ARGUMENTS);
};
const stageLaterText = (world) => stage(world, { relativePath: TRACKED_FILE, text: LATER_TEXT });

const moveHead = ({ directory }, message) => {
  const sha = runGit(directory, [COMMIT_TREE, `${GIT_HEAD}^{tree}`, '-p', GIT_HEAD, '-m', message]).trim();
  runGit(directory, ['update-ref', GIT_HEAD, sha]);
};

const removeIndex = ({ directory }) => rmSync(join(directory, projectIndexFile));
const commitEmptyTreeAndRemoveIndex = (world) => {
  runGit(world.directory, ['rm', '-r', '-f', '--quiet', '.']);
  runGit(world.directory, GIT_COMMIT_ARGUMENTS);
  removeIndex(world);
};
const replaceIndexWithFolder = (world) => {
  removeIndex(world);
  mkdirSync(join(world.directory, projectIndexFile));
};

const takeChangeOffBeforeCall = (world, { word, putBack = () => {} }) => world.replaceNextCall({
  matches: ({ argumentsList }) => argumentsList.includes(word),
  answer: (passThrough) => {
    runGit(world.directory, ['read-tree', GIT_HEAD]);
    const outcome = passThrough();
    putBack();
    return outcome;
  },
});

// The index is read by the copy made after its path is asked for, or by the call that writes the tree.
const takeChangeOffAroundTheTree = (world) => {
  takeChangeOffBeforeCall(world, { word: GIT_PATH_OPTION });
  takeChangeOffBeforeCall(world, { word: WRITE_TREE, putBack: () => runGit(world.directory, GIT_ADD_ARGUMENTS) });
};

const makeCandidateIn = async (world, { attempt = world, changes } = {}) => {
  const { makeCandidate } = await import('./candidate.mjs');
  const { parent, fingerprint } = attempt;
  return makeCandidate({ parent, fingerprint }, { ...world.dependencies, ...changes });
};

const makeCandidateSha = async (world, options) => {
  const { sha, ...answer } = await makeCandidateIn(world, options);
  assert.deepEqual(answer, { kind: 'made' });
  return sha;
};

const formatCommit = ({ directory, commit, format }) => runGit(directory, [GIT_SHOW_COMMAND, '--no-patch', `--format=${format}`, commit]).trim();
const readDates = (directory, commit) => formatCommit({ directory, commit, format: '%at %ct' }).split(SPACE).map(Number);

const assertCandidate = ({ directory }, sha) => {
  const fields = formatCommit({ directory, commit: sha, format: '%T%n%P%n%an <%ae>%n%cn <%ce>' }).split(LINE_FEED);
  assert.deepEqual(fields, [runGit(directory, [WRITE_TREE]).trim(), runGit(directory, [GIT_REVISION_COMMAND, GIT_HEAD]).trim(), projectIdentity, projectIdentity]);
};

const readProjectState = (directory) => [
  ['symbolic-ref', GIT_HEAD], ['for-each-ref'], ['ls-files', '--stage'], ['status', '--porcelain', '--ignored'],
].map((argumentsList) => runGit(directory, argumentsList));
const readIndexBytes = (directory) => readFileSync(join(directory, projectIndexFile));

const listPrivateFolders = ({ calls }) => calls
  .map(({ options }) => ({ ...options.env, ...options.extraEnv }).GIT_INDEX_FILE)
  .filter((indexFile) => indexFile !== undefined)
  .map((indexFile) => dirname(indexFile));

const assertNothingLeftOrSent = (world) => {
  assert.deepEqual(listPrivateFolders(world).filter((folder) => existsSync(folder)), []);
  assert.deepEqual(listServerKinds(world), []);
  assert.deepEqual(world.readRemoteBranches(), []);
};

const makeCandidateWorld = (context, { pushUrl = PUSH_URL } = {}) => {
  const world = makeWorld(context, { template, pushUrl });
  const { directory, parent } = world;
  const tree = runGit(directory, [WRITE_TREE]).trim();
  const sha = runGit(directory, [COMMIT_TREE, tree, '-p', parent, '-m', 'candidate']).trim();
  return { ...world, sha, branch: CANDIDATE_BRANCH_PREFIX + sha };
};

const makeStandingWorld = (context, options) => {
  const world = makeCandidateWorld(context, options);
  setRemoteBranch(world, { name: world.branch, sha: world.sha });
  return world;
};

const moveBranchDuringCall = (world, kind) => answerNextCall(world, { kind, answer: (passThrough) => {
  setRemoteBranch(world, { name: world.branch, sha: world.parent });
  return passThrough();
} });

const pushIn = async ({ target, sha, dependencies }, changes) => {
  const { pushCandidate } = await import('./candidate.mjs');
  return pushCandidate({ target: { ...target, ...changes }, sha }, dependencies);
};

const deleteIn = async ({ target, sha, dependencies }, changes) => {
  const { deleteCandidateBranch } = await import('./candidate.mjs');
  return deleteCandidateBranch({ target: { ...target, ...changes }, sha }, dependencies);
};

const assertOneRefPushed = (world, standingBranches) => {
  const { directory, remoteDirectory, branch, sha } = world;
  const expectedRefs = [...standingBranches, { name: branch, sha }].map(({ name, sha: standingSha }) => `refs/heads/${name} ${standingSha}`).toSorted();
  const refs = runGit(remoteDirectory, ['for-each-ref', '--format=%(refname) %(objectname)']).trim().split(LINE_FEED);
  assert.deepEqual(refs, expectedRefs);
  assert.equal(readFileSync(join(directory, HOOK_RECORD), TEXT_ENCODING), `refs/heads/${branch}${LINE_FEED}`);
  const { argumentsList } = listPublicationCalls(world).find(({ kind }) => kind === CALL_KINDS.PUSH);
  assert.deepEqual(PUSH_FLAGS.filter((flag) => !argumentsList.includes(flag)), []);
};

const plantFollowedTag = (world) => {
  configure(world, ['push.followTags', 'true']);
  runGit(world.directory, ['tag', '--annotate', '--message', 'released', 'released', GIT_HEAD]);
};

const changeRows = Object.freeze([
  { name: 'a changed index', change: stageLaterText },
  { name: 'a moved HEAD under the same index', change: (world) => moveHead(world, 'moved') },
]);

const readingRows = Object.freeze([
  {
    name: 'diff.mnemonicPrefix set, where a difference of two commits is written with other prefixes',
    arrange: (world) => configure(world, ['diff.mnemonicPrefix', 'true']),
  },
  {
    name: 'a staged file that is no UTF-8, where a difference read as text has other bytes',
    arrange: (world) => stage(world, { relativePath: 'latin.txt', text: latinBytes }),
  },
  {
    name: 'a subfolder as the start under diff.relative, where a difference read there leaves the change out', folder: SUBFOLDER,
    arrange: (world) => {
      stage(world, { relativePath: join(SUBFOLDER, TRACKED_FILE), text: LATER_TEXT });
      configure(world, ['diff.relative', 'true']);
    },
  },
  {
    name: 'an absent index over a commit of the empty tree, where code that needs a file to copy stops',
    arrange: commitEmptyTreeAndRemoveIndex,
  },
]);

const refusedRows = Object.freeze([
  {
    name: 'another parent under the same difference, which a check of the fingerprint alone passes',
    disturb: (world) => moveHead(world, 'moved'), word: 'parent',
  },
  { name: 'another index than the one of the attempt', disturb: stageLaterText, word: 'fingerprint' },
  {
    name: 'a change taken off the index and put back around the tree, which a second read of the index passes',
    disturb: takeChangeOffAroundTheTree, word: 'fingerprint',
  },
  {
    name: 'an index that cannot be copied, which code that passes over every failed copy reads as an empty one',
    disturb: replaceIndexWithFolder, word: projectIndexFile,
  },
]);

const failedCallRows = Object.freeze([WRITE_TREE, COMMIT_TREE, 'diff'].flatMap((subcommand) => [
  {
    name: `git ${subcommand} that fails is a cause in the words of git`, subcommand, elapsed: 0,
    outcome: GIT_FAILURE, kind: 'failed', texts: [subcommand, GIT_FAILURE_LINE],
  },
  {
    name: `git ${subcommand} ended at the limit is the limit and starts nothing more`, subcommand, elapsed: MINUTE,
    outcome: ENDED_BY_DEADLINE, kind: 'limit', texts: [],
  },
]));

const pushedRows = Object.freeze([
  { name: 'an absent branch is made', listStanding: () => [] },
  {
    name: 'a branch whose name only begins the same is not the branch and stays',
    listStanding: ({ branch, sha }) => [{ name: `${branch}0`, sha }],
  },
]);

const deletionSteps = Object.freeze([
  { step: 'the deletion after a run', ask: deleteIn, kind: 'left' },
  { step: 'the deletion before a push', ask: pushIn, kind: 'failed' },
]);

const movedUrlRows = Object.freeze([
  {
    name: 'a push URL that names another repository by then', setting: [PUSH_URL_KEY, composeUserUrl(TOKEN, FETCH_URL)],
  },
  { name: 'a push URL that cannot be read by then', setting: REMOVE_REMOTE },
]);

const failedReadRows = Object.freeze([
  { name: 'a refusal that reads like an absent branch', outcome: composeRefusal(NOT_FOUND_LINE), texts: [NOT_FOUND_LINE] },
  { name: 'a page that is no list', outcome: composeJsonOutcome([{}]), texts: [] },
  { name: 'an entry with no ref', outcome: composeJsonOutcome([[{ object: { type: 'commit', sha: makeSha('a') } }]]), texts: ['ref'] },
]);

// spec:ci-suite/S7
describe('one tree on one parent is one candidate, and one ref carries it out', () => {
  it('two clocks and two time zones give one sha, over a project that does not move, where code that writes the tree from the live index changes its bytes', async (context) => {
    const world = makeWorld(context, { template });
    const { directory, dependencies, parent } = world;
    const state = readProjectState(directory);
    const indexBytes = readIndexBytes(directory);

    const shas = [];
    for (const clock of CLOCKS) {
      shas.push(await makeCandidateSha(world, { changes: { environment: { ...dependencies.environment, ...clock } } }));
    }

    assert.deepEqual(readIndexBytes(directory), indexBytes);
    const [sha, laterSha] = shas;
    assert.equal(laterSha, sha);
    assert.deepEqual(readProjectState(directory), state);
    assertCandidate(world, sha);
    const [parentDate] = readDates(directory, parent);
    assert.deepEqual(readDates(directory, sha).filter((date) => date >= parentDate), [], 'the dates were taken from the clock');
    assert.notDeepEqual(listPrivateFolders(world), []);
    assertNothingLeftOrSent(world);
  });

  for (const { name, change } of changeRows) {
    it(`${name} gives another candidate`, async (context) => {
      const world = makeWorld(context, { template });
      const sha = await makeCandidateSha(world);
      change(world);

      const laterSha = await makeCandidateSha(world, { attempt: readAttempt(world.directory) });

      assert.notEqual(laterSha, sha);
      assertCandidate(world, laterSha);
    });
  }

  it('the message holds no skip word of the commit under it', async (context) => {
    const world = makeWorld(context, { template });
    const { directory } = world;
    moveHead(world, SKIP_WORDS.join(LINE_FEED));

    const commit = await makeCandidateSha(world, { attempt: readAttempt(directory) });

    const message = formatCommit({ directory, commit, format: '%B' }).toLowerCase();
    assert.deepEqual(SKIP_WORDS.filter((word) => message.includes(word)), []);
  });

  for (const { name, arrange, folder = EMPTY_TEXT } of readingRows) {
    it(`goes on with ${name}`, async (context) => {
      const world = makeWorld(context, { template });
      arrange(world);
      const { directory } = world;

      const sha = await makeCandidateSha(world, { attempt: readAttempt(directory), changes: { directory: join(directory, folder) } });

      assertCandidate(world, sha);
    });
  }

  for (const { name, disturb, word } of refusedRows) {
    it(`refuses ${name}`, async (context) => {
      const world = makeWorld(context, { template });
      disturb(world);

      const { cause, ...answer } = await makeCandidateIn(world);

      assert.deepEqual(answer, { kind: 'failed' });
      assertHoldsTexts(cause, [word]);
      assertNothingLeftOrSent(world);
    });
  }

  it('refuses a temporary directory that does not exist, where code that asks the system for one or makes this one goes on and code that commits first leaves objects', async (context) => {
    const world = makeWorld(context, { template });
    const { temporaryDirectory: standingDirectory } = world.dependencies;
    const temporaryDirectory = join(standingDirectory, 'absent');
    const objects = listObjects(world.directory);

    const { cause, ...answer } = await makeCandidateIn(world, { changes: { temporaryDirectory } });

    assert.deepEqual(answer, { kind: 'failed' });
    assertHoldsTexts(cause, [temporaryDirectory]);
    assert.deepEqual(readdirSync(standingDirectory), []);
    assert.equal(listObjects(world.directory), objects);
    assertNothingLeftOrSent(world);
  });

  it('the whole command exits 1 on a candidate that is not the tree of the attempt, with no gh call and no push', async (context) => {
    const world = makeWorld(context, { template });
    takeChangeOffAroundTheTree(world);

    assert.equal(await runCommandIn(world), NO_ANSWER_EXIT);
    assert.notDeepEqual(world.errorLines, []);
    assert.deepEqual(world.outputLines, []);
    assertNothingLeftOrSent(world);
  });

  for (const { name, listStanding } of pushedRows) {
    it(`${name}, with no tag beside it and through the hook of the project`, async (context) => {
      const world = makeCandidateWorld(context);
      const standingBranches = listStanding(world);
      for (const standingBranch of standingBranches) setRemoteBranch(world, standingBranch);
      plantFollowedTag(world);
      plantPrePushHook(world, HOOK_TEXT);

      assert.deepEqual(await pushIn(world), { kind: 'pushed' });
      assert.deepEqual(listPublications(world), [CALL_KINDS.PUSH]);
      assertOneRefPushed(world, standingBranches);
    });
  }

  it('a branch that appeared after the look is left where it is, where a push with no lease moves it on', async (context) => {
    const world = makeCandidateWorld(context);
    const { branch, parent } = world;
    moveBranchDuringCall(world, CALL_KINDS.PUSH);

    const { cause, ...answer } = await pushIn(world);

    assert.deepEqual(answer, { kind: 'failed' });
    assertHoldsTexts(cause, [branch]);
    assert.deepEqual(world.readRemoteBranches(), [{ name: branch, sha: parent }]);
  });
});

describe('a git call that ends badly while the candidate is made', () => {
  for (const { name, subcommand, elapsed, outcome, kind, texts } of failedCallRows) {
    it(name, async (context) => {
      const world = makeWorld(context, { template, limitMilliseconds: MINUTE });
      world.replaceNextCall({
        matches: ({ argumentsList }) => argumentsList.includes(subcommand),
        answer: () => {
          world.clock.advance(elapsed);
          return composeOutcome(outcome);
        },
      });

      const { cause = EMPTY_TEXT, ...answer } = await makeCandidateIn(world);

      assert.deepEqual(answer, { kind });
      assertHoldsTexts(cause, texts);
      assert.ok(world.calls.at(-1).argumentsList.includes(subcommand));
      assertNothingLeftOrSent(world);
    });
  }
});

// spec:ci-suite/S12
describe('the branch is deleted only where the proven repository still holds it at the candidate', () => {
  it('a branch at the candidate is deleted past a hook that refuses deletions', async (context) => {
    const world = makeStandingWorld(context);
    plantPrePushHook(world, HOOK_TEXT);

    assert.deepEqual(await deleteIn(world), { kind: 'deleted' });
    assert.deepEqual(world.readRemoteBranches(), []);
  });

  it('before a push a branch at the candidate is deleted first, past the hook, and the push goes through it', async (context) => {
    const world = makeStandingWorld(context);
    plantPrePushHook(world, HOOK_TEXT);

    assert.deepEqual(await pushIn(world), { kind: 'pushed' });
    assert.deepEqual(listPublications(world), [CALL_KINDS.DELETION, CALL_KINDS.PUSH]);
    assertOneRefPushed(world, []);
  });

  it('a branch already gone needs nothing, and one whose name only begins the same stays', async (context) => {
    const world = makeCandidateWorld(context);
    const neighbour = { name: `${world.branch}0`, sha: world.sha };
    setRemoteBranch(world, neighbour);

    assert.deepEqual(await deleteIn(world), { kind: 'absent' });
    assert.deepEqual(world.readRemoteBranches(), [neighbour]);
  });

  it('a branch that stands at another commit is left and named, not taken for one already gone', async (context) => {
    const world = makeCandidateWorld(context);
    const movedBranch = { name: world.branch, sha: world.parent };
    setRemoteBranch(world, movedBranch);

    const { cause, ...answer } = await deleteIn(world);

    assert.deepEqual(answer, { kind: 'left' });
    assertHoldsTexts(cause, [world.branch]);
    assert.deepEqual(world.readRemoteBranches(), [movedBranch]);
  });

  for (const { step, ask, kind } of deletionSteps) {
    for (const { name, setting } of movedUrlRows) {
      it(`${step}: ${name} leaves the branch, and nothing goes out`, async (context) => {
        const world = makeStandingWorld(context);
        const { branch, sha } = world;
        configure(world, setting);

        const { cause, ...answer } = await ask(world);

        assert.deepEqual(answer, { kind });
        assertHoldsTexts(cause, [branch, githubTarget.remote]);
        assert.equal(cause.includes(TOKEN), false, cause);
        assert.deepEqual(listPublications(world), []);
        assert.deepEqual(world.readRemoteBranches(), [{ name: branch, sha }]);
      });
    }

    it(`${step}: a branch that moved after the look is left, where code that forces the deletion removes it`, async (context) => {
      const world = makeStandingWorld(context);
      const { branch, parent } = world;
      moveBranchDuringCall(world, CALL_KINDS.DELETION);

      const { cause, ...answer } = await ask(world);

      assert.deepEqual(answer, { kind });
      assertHoldsTexts(cause, [branch]);
      assert.deepEqual(listPublications(world), [CALL_KINDS.DELETION]);
      assert.deepEqual(world.readRemoteBranches(), [{ name: branch, sha: parent }]);
    });

    for (const pushUser of [TOKEN, `user:${TOKEN}`]) {
      it(`${step}: a refusal is relayed line by line with ${pushUser} in neither stream`, async (context) => {
        const pushUrl = composeUserUrl(pushUser);
        const world = makeStandingWorld(context, { pushUrl });
        const { branch } = world;
        const outputLines = [`To ${pushUrl}`, `!\t(delete):refs/heads/${branch}\t[remote rejected] (refused by a rule)`];
        const errorLines = ['remote: github.com keeps this branch', `error: failed to push some refs to '${pushUrl}'`];
        const refusal = { ...composeRefusal(errorLines.join(LINE_FEED)), stdout: outputLines.join(LINE_FEED) };
        answerNextCall(world, { kind: CALL_KINDS.DELETION, answer: () => refusal });

        const { cause, ...answer } = await ask(world, { pushUser });

        assert.deepEqual(answer, { kind });
        assert.equal(cause.includes(TOKEN), false, cause);
        assertHoldsTexts(cause.replaceAll('@', EMPTY_TEXT), [branch, ...[...outputLines, ...errorLines].map((line) => line.replace(`${pushUser}@`, EMPTY_TEXT))]);
        assert.deepEqual(listPublications(world), [CALL_KINDS.DELETION]);
      });
    }
  }
});

// spec:ci-suite/S14
describe('a failed read of the remote branch is no absent branch, and nothing is pushed on it', () => {
  for (const { name, outcome, texts } of failedReadRows) {
    it(name, async (context) => {
      const world = makeCandidateWorld(context);
      answerNextCall(world, { kind: CALL_KINDS.BRANCH_LIST, answer: () => composeOutcome(outcome) });

      const { cause, ...answer } = await pushIn(world);

      assert.deepEqual(answer, { kind: 'failed' });
      assertHoldsTexts(cause, [GH_API_CALL, REPOSITORY, ...texts]);
      assert.deepEqual(listPublications(world), []);
    });
  }
});
