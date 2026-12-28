import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED } from '../../../scripts/testing/process-text/index.mjs';
import { GIT_HEAD, runGit } from '../../../scripts/testing/repository-builders/index.mjs';
import { writeFixtureDocument, writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { loadAutonomy } from '../autonomy-config.mjs';
import { decideIndexLag } from '../commit-guard.mjs';
import { computeWorkingState } from '../core-evidence-tree.mjs';
import { ATTESTATION_BASE_VARIABLE, ATTESTATION_FINGERPRINT_VARIABLE } from '../coverage-check/index.mjs';
import {
  answerNextCall, CALL_KINDS, composeArtifactEntry, composeOutcome, composeRunEntry, composeUserUrl, configure, COVERAGE_VARIABLE, ENDED_BY_SIGNAL, FETCH_URL, FETCH_URL_KEY, GIT_FAILURE,
  GIT_FAILURE_EXIT, GIT_FAILURE_LINE, githubTarget, GREEN_EXIT, LATER_TEXT, LINK_FOLDER_VARIABLE, listObjects, listPublicationCalls, listServerKinds, makeProjectTemplate,
  makeSha, makeWorld, PROJECT_BRANCH, PUSH_URL, PUSH_URL_KEY, REFUSED_EXIT, REMOVE_REMOTE, runCommandIn, TOKEN, TRACKED_FILE,
} from './ci-suite-harness.test.mjs';

const RUN_ID = 7;
const AUTONOMY_FILE = 'docs/ai/autonomy.json';
const HANDED_VARIABLES = Object.freeze([
  COVERAGE_VARIABLE, LINK_FOLDER_VARIABLE, ATTESTATION_FINGERPRINT_VARIABLE, ATTESTATION_BASE_VARIABLE,
]);
const FINAL_RUN_TEXTS = Object.freeze(['run-gates', '--final']);
const FACT_MARKS = Object.freeze(['no commit', 'detached', 'redlines.push', 'redlines.network', 'redlines.credentials']);
const FINGERPRINT_LENGTH = 64;
const otherParent = makeSha('f');
const otherFingerprint = 'e'.repeat(FINGERPRINT_LENGTH);
const SUBCOMMAND = /^[a-z][a-z-]+$/;
const UNSET_PUSH_URL = Object.freeze(['--unset', PUSH_URL_KEY]);
const PUBLISHING_REMOTE = 'publishing';
const repositoryQuestions = Object.freeze([CALL_KINDS.RUN_LIST, CALL_KINDS.BRANCH_LIST, CALL_KINDS.ARTIFACT_LIST, CALL_KINDS.DOWNLOAD]);
const URL_TEXTS = Object.freeze([TOKEN, 'project.name.git']);

const template = makeProjectTemplate({ after });
const spawnFailure = Object.freeze({
  status: GIT_FAILURE_EXIT, signal: null, error: undefined, stdout: Buffer.from(EMPTY_TEXT), stderr: Buffer.from(GIT_FAILURE.stderr),
});

const setAutonomy = ({ directory }, document) => writeFixtureDocument(directory, { relativePath: AUTONOMY_FILE, document });
const changeTrackedFile = ({ directory }) => writeFixtureText(directory, { relativePath: TRACKED_FILE, text: LATER_TEXT });

const failSynchronousCall = (world, argument) => world.replaceNextCall({
  matches: ({ isSynchronous, argumentsList }) => isSynchronous === true && argumentsList.includes(argument), answer: () => spawnFailure,
});
const answerPushUrls = (world, stdout) => world.replaceNextCall({
  matches: ({ argumentsList }) => argumentsList.includes('get-url'), answer: () => composeOutcome({ stdout }),
});
const failUntrackedProbe = (world) => failSynchronousCall(world, '--others');

const proveIn = async (world, environmentChanges) => {
  const { provePreconditions } = await import('./preconditions.mjs');
  const { dependencies } = world;
  return provePreconditions({ ...dependencies, environment: { ...dependencies.environment, ...environmentChanges } });
};

const assertNothingDone = (world, objects) => {
  assert.deepEqual(listServerKinds(world), []);
  assert.equal(listObjects(world.directory), objects);
  assert.deepEqual(world.readRemoteBranches(), []);
};

const readRefusal = async (world, environmentChanges) => {
  const objects = listObjects(world.directory);
  const { lines, ...answer } = await proveIn(world, environmentChanges);
  assert.deepEqual(answer, { kind: 'refused' });
  assertNothingDone(world, objects);
  return lines;
};

const selectTexts = (lines, texts) => {
  const refusal = lines.join(LINE_FEED).toLowerCase();
  return texts.filter((text) => refusal.includes(text.toLowerCase()));
};

const readAutonomyRefusal = ({ directory }) => {
  try {
    loadAutonomy(directory);
  } catch (error) {
    return error.message;
  }
  return assert.fail('the fixture is an autonomy file its reader takes');
};

const variableRows = Object.freeze([
  { name: `${COVERAGE_VARIABLE} absent is no default path`, changes: { [COVERAGE_VARIABLE]: undefined }, texts: FINAL_RUN_TEXTS },
  { name: `${COVERAGE_VARIABLE} empty is no path`, changes: { [COVERAGE_VARIABLE]: EMPTY_TEXT }, texts: FINAL_RUN_TEXTS },
  { name: `${LINK_FOLDER_VARIABLE} absent is not read from git`, changes: { [LINK_FOLDER_VARIABLE]: undefined }, texts: [] },
  { name: `${LINK_FOLDER_VARIABLE} empty is no folder`, changes: { [LINK_FOLDER_VARIABLE]: EMPTY_TEXT }, texts: [] },
  ...[ATTESTATION_FINGERPRINT_VARIABLE, ATTESTATION_BASE_VARIABLE].flatMap((variable) => [
    { name: `${variable} absent is not passed over for the other one`, changes: { [variable]: undefined }, texts: FINAL_RUN_TEXTS },
    { name: `${variable} empty is not taken as handed`, changes: { [variable]: EMPTY_TEXT }, texts: FINAL_RUN_TEXTS },
  ]),
  {
    name: 'neither the fingerprint nor the parent is no run of its own right',
    changes: { [ATTESTATION_FINGERPRINT_VARIABLE]: undefined, [ATTESTATION_BASE_VARIABLE]: undefined }, texts: FINAL_RUN_TEXTS,
  },
]);

const indexRows = Object.freeze([
  { name: 'an unstaged change, which the index alone hides', arrange: changeTrackedFile },
  {
    name: 'an untracked file, which a check of tracked files alone passes over',
    arrange: ({ directory }) => writeFixtureText(directory, { relativePath: 'later.mjs', text: LATER_TEXT }),
  },
  {
    name: 'a skip-worktree bit over a changed file, which git diff passes over',
    arrange: (world) => {
      runGit(world.directory, ['update-index', '--skip-worktree', TRACKED_FILE]);
      changeTrackedFile(world);
    },
  },
]);

const factRows = Object.freeze([
  {
    name: 'no commit yet is no HEAD that could not be read',
    arrange: ({ directory }) => runGit(directory, ['update-ref', '-d', GIT_HEAD]), marks: ['no commit'], texts: [],
  },
  {
    name: 'a HEAD that cannot be read is not no commit yet',
    arrange: (world) => failSynchronousCall(world, '--verify'), marks: [], texts: [GIT_HEAD, `git rev-parse ended with exit ${GIT_FAILURE_EXIT}`],
  },
  {
    name: 'a detached HEAD is no branch named HEAD',
    arrange: ({ directory }) => runGit(directory, ['checkout', '--quiet', '--detach']), marks: ['detached'], texts: [],
  },
  ...['push', 'network', 'credentials'].map((redline) => ({
    name: `an autonomy file that denies ${redline} alone, where another key is read`,
    arrange: (world) => setAutonomy(world, { redlines: { [redline]: 'deny' } }), marks: [`redlines.${redline}`], texts: [AUTONOMY_FILE],
  })),
]);

const MALFORMED_AUTONOMY_ROWS = Object.freeze([
  { name: 'text that is not JSON is no absent file', document: '{ "redlines": ' },
  { name: 'a value no red line takes is no permission', document: { redlines: { push: 'never' } } },
]);

const remoteRows = Object.freeze([
  {
    name: 'no push remote, where origin is taken as set', pushUrl: PUSH_URL, arrange: (world) => configure(world, REMOVE_REMOTE),
    texts: [githubTarget.remote, 'remote'],
  },
  {
    name: 'two push URLs, where the first one read is taken', pushUrl: PUSH_URL,
    arrange: (world) => configure(world, ['--add', PUSH_URL_KEY, 'git@github.com:example-owner/project.name.git']), texts: [githubTarget.remote, 'push URL'],
  },
  {
    name: 'one push URL and an empty second record, where code that drops an empty record takes the one', pushUrl: PUSH_URL,
    arrange: (world) => answerPushUrls(world, PUSH_URL + LINE_FEED + LINE_FEED), texts: [githubTarget.remote, 'push URLs'],
  },
  {
    name: 'a push URL on another host, where the owner and the name alone are read', pushUrl: 'https://TOKEN@gitlab.example/example-owner/project.name.git',
    arrange: () => {}, texts: [githubTarget.remote, githubTarget.host],
  },
  {
    name: 'a push URL with no owner and name, where the host alone is read', pushUrl: 'https://TOKEN@github.com/project.name.git', arrange: () => {},
    texts: [githubTarget.remote, 'repository'],
  },
]);

const failedReadRows = Object.freeze([
  { name: 'an exit that is not the one of an unset key', outcome: GIT_FAILURE, cause: GIT_FAILURE_LINE },
  { name: 'an end by a signal, with no exit at all', outcome: ENDED_BY_SIGNAL, cause: ENDED_BY_SIGNAL.signal },
]);

const provenRows = Object.freeze([
  { name: 'an absent autonomy file, where the computed defaults deny the network', arrange: () => {} },
  {
    name: 'an autonomy file that denies the other three red lines alone',
    arrange: (world) => setAutonomy(world, { redlines: { commit: 'deny', publish: 'deny', fs_outside_repo: 'deny' } }),
  },
  {
    name: 'an autonomy file that sets the three to ask',
    arrange: (world) => setAutonomy(world, { redlines: { push: 'ask', network: 'ask', credentials: 'ask' } }),
  },
  {
    name: 'the parent and the fingerprint handed, where reading them again hides that they differ', arrange: () => {},
    environmentChanges: { [ATTESTATION_BASE_VARIABLE]: otherParent, [ATTESTATION_FINGERPRINT_VARIABLE]: otherFingerprint },
    answerChanges: { parent: otherParent, fingerprint: otherFingerprint },
  },
]);

const REMOTE_SOURCES = Object.freeze([
  { key: `branch.${PROJECT_BRANCH}.pushRemote`, remote: 'branch-push' },
  { key: 'remote.pushDefault', remote: 'default-push' },
  { key: `branch.${PROJECT_BRANCH}.remote`, remote: 'branch-fetch' },
]);

const targetRows = Object.freeze([
  ...REMOTE_SOURCES.map(({ key, remote }, position) => ({
    name: `${key} wins over every source below it`,
    settings: REMOTE_SOURCES.slice(position).flatMap((source) => [
      [source.key, source.remote], [`remote.${source.remote}.url`, FETCH_URL], [`remote.${source.remote}.pushurl`, `https://github.com/example-owner/${source.remote}.git`],
    ]),
    changes: { remote, name: remote },
  })),
  {
    name: 'a remote with no push URL of its own is written to at its URL', settings: [UNSET_PUSH_URL, [FETCH_URL_KEY, PUSH_URL]], changes: {},
  },
  {
    name: 'a rewrite of push URLs is applied, where the setting read alone names no repository',
    settings: [UNSET_PUSH_URL, [FETCH_URL_KEY, 'work:example-owner/project.name.git'], ['url.https://github.com/.pushInsteadOf', 'work:']], changes: {},
  },
  {
    name: 'the user of an https push URL is handed on', settings: [[PUSH_URL_KEY, 'https://TOKEN@github.com/example-owner/project.name.git']],
    changes: { pushUser: 'TOKEN' },
  },
  {
    name: 'the user and the password of an https push URL are handed on whole',
    settings: [[PUSH_URL_KEY, 'https://user:TOKEN@github.com/example-owner/project.name.git']], changes: { pushUser: 'user:TOKEN' },
  },
  {
    name: 'the user of an ssh push URL is no secret to take out', settings: [[PUSH_URL_KEY, 'ssh://git@github.com/example-owner/project.name.git']], changes: {},
  },
]);

const REPOSITORY_ROWS = Object.freeze([
  { url: 'https://github.com/example-owner/project.name.git' },
  { url: 'https://github.com/example-owner/project.name' },
  { url: 'https://user:TOKEN@github.com/example-owner/project.name.git' },
  { url: 'ssh://git@github.com/example-owner/project.name.git' },
  { url: 'ssh://git@github.com/example-owner/project.name' },
  { url: 'git@github.com:example-owner/project.name.git' },
  { url: 'git@github.com:example-owner/project.name' },
  { url: 'https://github.com/example-owner/project.github.git', name: 'project.github' },
]);

const FOREIGN_URL_ROWS = Object.freeze([
  { name: 'another host by https', url: 'https://gitlab.example/example-owner/project.name.git' },
  { name: 'another host by ssh', url: 'ssh://git@gitlab.example/example-owner/project.name.git' },
  { name: 'an ssh alias of the host', url: 'git@github-work:example-owner/project.name.git' },
  { name: 'a host that only ends the same', url: 'https://notgithub.com/example-owner/project.name.git' },
  { name: 'a host that only begins the same', url: 'https://github.com.example/example-owner/project.name.git' },
  { name: 'the host as the user of another one', url: 'https://github.com@gitlab.example/example-owner/project.name.git' },
  { name: 'the host as a folder of another one', url: 'https://gitlab.example/github.com/example-owner/project.name.git' },
  { name: 'the host as a folder of this machine', url: '/srv/github.com/example-owner/project.name.git' },
  { name: 'no path', url: 'https://github.com/' },
  { name: 'a name with no owner', url: 'git@github.com:project.name.git' },
  { name: 'an owner with no name', url: 'https://github.com/example-owner/.git' },
  { name: 'a path below a repository', url: 'https://github.com/example-owner/project.name/tree' },
]);

const listGitReads = ({ calls }) => calls.filter(({ kind, isSynchronous }) => kind === CALL_KINDS.GIT && isSynchronous !== true);

const failGitRead = ({ world, position, outcome }) => world.replaceNextCall({
  matches: (call) => listGitReads(world).indexOf(call) === position, answer: () => composeOutcome(outcome),
});

const answerPushWithGreenRun = (world) => answerNextCall(world, { kind: CALL_KINDS.PUSH, answer: (passThrough) => {
  const outcome = passThrough();
  const [candidate] = world.readRemoteBranches();
  world.server.runs = [composeRunEntry({ id: RUN_ID, head_sha: candidate.sha })];
  world.server.artifacts = [composeArtifactEntry({ id: RUN_ID, runId: RUN_ID })];
  return outcome;
} });

// spec:ci-suite/S5
describe('a fact not proven before the network is a refusal that names it', () => {
  for (const { name, changes, texts } of variableRows) {
    it(name, async (context) => {
      const lines = await readRefusal(makeWorld(context, { template }), changes);

      const namedVariables = selectTexts(lines, HANDED_VARIABLES);
      assert.notDeepEqual(namedVariables, [], lines.join(LINE_FEED));
      assert.deepEqual(namedVariables.filter((variable) => !Object.hasOwn(changes, variable)), []);
      assert.deepEqual(selectTexts(lines, texts), texts);
    });
  }

  for (const { name, arrange } of indexRows) {
    it(`${name} is relayed in the words of the commit guard`, async (context) => {
      const world = makeWorld(context, { template });
      arrange(world);
      const { directory, dependencies } = world;
      const expectedRefusal = decideIndexLag(computeWorkingState(directory, { env: dependencies.environment }));

      assert.deepEqual(await readRefusal(world), expectedRefusal.lines);
    });
  }

  it('a working state that cannot be read is no clean tree', async (context) => {
    const world = makeWorld(context, { template });
    failUntrackedProbe(world);

    assert.deepEqual(await readRefusal(world), decideIndexLag(null).lines);
  });

  for (const { name, arrange, marks, texts } of factRows) {
    it(name, async (context) => {
      const world = makeWorld(context, { template });
      arrange(world);

      const lines = await readRefusal(world);

      assert.deepEqual(selectTexts(lines, FACT_MARKS), marks, lines.join(LINE_FEED));
      assert.deepEqual(selectTexts(lines, texts), texts, lines.join(LINE_FEED));
    });
  }

  for (const { name, document } of MALFORMED_AUTONOMY_ROWS) {
    it(`an autonomy file with ${name}`, async (context) => {
      const world = makeWorld(context, { template });
      setAutonomy(world, document);
      const readerWords = [readAutonomyRefusal(world)];

      assert.deepEqual(selectTexts(await readRefusal(world), readerWords), readerWords);
    });
  }

  for (const { name, pushUrl, arrange, texts } of remoteRows) {
    it(`${name} is named with the remote and without the URL`, async (context) => {
      const world = makeWorld(context, { template, pushUrl });
      arrange(world);

      const lines = await readRefusal(world);

      assert.deepEqual(selectTexts(lines, texts), texts, lines.join(LINE_FEED));
      assert.deepEqual(selectTexts(lines, URL_TEXTS), []);
    });
  }

  it('an address in the place of the name of a remote is named without its user, where code that relays git as it is prints the secret', async (context) => {
    const world = makeWorld(context, { template });
    configure(world, [`branch.${PROJECT_BRANCH}.pushRemote`, composeUserUrl(TOKEN)]);

    const lines = await readRefusal(world);

    assert.deepEqual(selectTexts(lines, [TOKEN, PUSH_URL]), [PUSH_URL], lines.join(LINE_FEED));
  });

  for (const { name, outcome, cause } of failedReadRows) {
    it(`each git read of the push remote that fails by ${name} is not taken for an unset key`, async (context) => {
      const provenWorld = makeWorld(context, { template });
      await proveIn(provenWorld);
      const gitReads = listGitReads(provenWorld);
      assert.notDeepEqual(gitReads, []);

      for (const [position, { argumentsList }] of gitReads.entries()) {
        const world = makeWorld(context, { template });
        failGitRead({ world, position, outcome });
        const expectedTexts = [argumentsList.find((word) => SUBCOMMAND.test(word)), cause];

        assert.deepEqual(selectTexts(await readRefusal(world), expectedTexts), expectedTexts);
      }
    });
  }

  it('the whole command exits 2 on the lines of the refusal and starts nothing after it', async (context) => {
    const world = makeWorld(context, { template });
    const objects = listObjects(world.directory);
    failUntrackedProbe(world);

    assert.equal(await runCommandIn(world), REFUSED_EXIT);
    assert.deepEqual(world.errorLines, decideIndexLag(null).lines);
    assert.deepEqual(world.outputLines, []);
    assertNothingDone(world, objects);
  });

  for (const { name, arrange, environmentChanges, answerChanges } of provenRows) {
    it(`goes on with ${name}`, async (context) => {
      const world = makeWorld(context, { template });
      arrange(world);
      const { parent, fingerprint, gitDirectory, coveragePath } = world;

      assert.deepEqual(await proveIn(world, environmentChanges), {
        kind: 'proven', target: githubTarget, parent, fingerprint, gitDirectory, coveragePath, ...answerChanges,
      });
    });
  }
});

// spec:ci-suite/S6
describe('one repository answers and is written to, the one of the push remote', () => {
  for (const { name, settings, changes } of targetRows) {
    it(name, async (context) => {
      const world = makeWorld(context, { template });
      for (const setting of settings) configure(world, setting);

      const { target } = await proveIn(world);

      assert.deepEqual(target, { ...githubTarget, ...changes });
    });
  }

  for (const { url, name = githubTarget.name } of REPOSITORY_ROWS) {
    it(`parseGitHubRepository reads ${url} whole`, async () => {
      const { parseGitHubRepository } = await import('./preconditions.mjs');

      assert.deepEqual(parseGitHubRepository(url), { owner: githubTarget.owner, name });
    });
  }

  for (const { name, url } of FOREIGN_URL_ROWS) {
    it(`parseGitHubRepository answers nothing for ${name}: ${url}`, async () => {
      const { parseGitHubRepository } = await import('./preconditions.mjs');

      assert.equal(parseGitHubRepository(url), undefined);
    });
  }

  it('the whole command asks the repository of the push URL and hands git the name of the remote, never origin or a URL', async (context) => {
    const world = makeWorld(context, { template });
    configure(world, [PUSH_URL_KEY, FETCH_URL]);
    configure(world, [`remote.${PUBLISHING_REMOTE}.url`, FETCH_URL]);
    configure(world, [`remote.${PUBLISHING_REMOTE}.pushurl`, PUSH_URL]);
    configure(world, [`branch.${PROJECT_BRANCH}.pushRemote`, PUBLISHING_REMOTE]);
    answerPushWithGreenRun(world);

    assert.equal(await runCommandIn(world), GREEN_EXIT, world.errorLines.join(LINE_FEED));

    const askedKinds = new Set(world.calls.map(({ kind }) => kind));
    assert.deepEqual(repositoryQuestions.filter((kind) => !askedKinds.has(kind)), []);
    assert.deepEqual(listPublicationCalls(world).map(({ kind, argumentsList }) => ({
      kind, namesRemote: argumentsList.includes(PUBLISHING_REMOTE), foreignWords: argumentsList.filter((word) => word === githubTarget.remote || word.includes(githubTarget.host)),
    })), [CALL_KINDS.PUSH, CALL_KINDS.DELETION].map((kind) => ({ kind, namesRemote: true, foreignWords: [] })));
  });
});
