import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { DENIED_ACCESS, makeTemporaryDirectory, removeDirectory, skipWhereRootReads } from '../../../scripts/testing/repository-builders/index.mjs';
import { snapshotTree } from '../../../scripts/testing/tree-snapshot/index.mjs';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import {
  answerNextCall, ARTIFACT, ARTIFACT_FILE, ARTIFACT_LIST_FIELD, assertHoldsTexts, CALL_KINDS, composeAnsweredRun, composeArtifactEntry, composeJsonOutcome,
  composeOutcome, COVERAGE_FILE, COVERAGE_FOLDER, ENDED_BY_DEADLINE, GH_API_CALL, githubTarget, GITHUB_PAGE_SIZE, LCOV_TEXT, LOCKED_ACCESS, makeGitHubWorld,
  ONE_ENTRY_PAGE, OPEN_FOLDER_ACCESS, readCoverage, readWords, REPOSITORY, SECOND, WORKFLOW, writeArtifactFile,
} from './ci-suite-harness.test.mjs';

const RUN_ID = 4242;
const runWord = String(RUN_ID);
const FIRST_ID = 1;
const SECOND_ID = 2;
const LINK_TARGET_FILE = 'linked.lcov';
const OLDER_TEXT = 'TN:older\n';
const undecodableBytes = Buffer.from([0x54, 0x4e, 0x3a, 0xff, 0x00, 0x0d, 0x0a]);
const OVERWRITE_SETTING = 'overwrite: true';
const DOWNLOAD_COMMAND = 'gh run download';
const REQUEST_ADDRESS = /repos\/\S+/g;
const REFUSAL_LINES = Object.freeze(['error downloading suite-lcov: HTTP 502', 'try the download again later']);
const REFUSAL_EXIT = 7;
const LOCKED_FOLDER = 'locked';

const completedRun = Object.freeze(composeAnsweredRun({ id: RUN_ID }));
const composeListedArtifact = (changes) => composeArtifactEntry({ id: FIRST_ID, runId: RUN_ID, ...changes });

const placeOlderFile = (root) => {
  writeFixtureText(root, { relativePath: join(COVERAGE_FOLDER, COVERAGE_FILE), text: OLDER_TEXT });
  return join(root, COVERAGE_FOLDER, COVERAGE_FILE);
};
const placeNothing = (root) => {
  mkdirSync(join(root, COVERAGE_FOLDER));
  return join(root, COVERAGE_FOLDER, COVERAGE_FILE);
};
const placeLink = (root) => {
  writeFixtureText(root, { relativePath: LINK_TARGET_FILE, text: OLDER_TEXT });
  const coveragePath = placeNothing(root);
  symlinkSync(join(root, LINK_TARGET_FILE), coveragePath);
  return coveragePath;
};
const placeUnderFile = (root) => {
  writeFixtureText(root, { relativePath: COVERAGE_FOLDER, text: OLDER_TEXT });
  return join(root, COVERAGE_FOLDER, COVERAGE_FILE);
};
const placeFolder = (root) => {
  const coveragePath = join(root, COVERAGE_FOLDER, COVERAGE_FILE);
  writeFixtureText(coveragePath, { relativePath: 'kept.txt', text: OLDER_TEXT });
  return coveragePath;
};

const makeArtifactWorld = (context, { artifacts, pageSize = GITHUB_PAGE_SIZE, placeCoverage = placeOlderFile, limitMilliseconds }) => {
  const root = makeTemporaryDirectory(context);
  const world = makeGitHubWorld(context, { limitMilliseconds });
  Object.assign(world.server, { artifacts, pageSize });
  return { ...world, root, coveragePath: placeCoverage(root) };
};

const takeArtifactIn = async ({ target, coveragePath, dependencies }) => {
  const { takeArtifact } = await import('./artifact.mjs');
  return takeArtifact({ target, workflow: WORKFLOW, artifact: ARTIFACT, run: completedRun, coveragePath }, dependencies);
};

const listDownloads = ({ calls }) => calls.filter(({ kind }) => kind === CALL_KINDS.DOWNLOAD).map(({ request }) => request);
const readDownloadFolder = (world) => listDownloads(world)[0].folder;

const assertNotTaken = ({ answer, kind, causeTexts }) => {
  const { cause = EMPTY_TEXT, ...rest } = answer;
  assert.deepEqual(rest, { kind, notes: [] });
  assertHoldsTexts(cause, causeTexts);
};

const takenRows = Object.freeze([
  {
    name: 'the bytes of the file, whatever its name, take the place of the older file, where code that decodes them changes them',
    artifacts: [composeListedArtifact({ fill: (folder) => writeFileSync(join(folder, 'coverage of the suite.txt'), undecodableBytes) })],
    bytes: undecodableBytes,
  },
  { name: 'nothing at the place is no failure, where code that first removes the older file stops', placeCoverage: placeNothing, artifacts: [composeListedArtifact()] },
  {
    name: 'one unexpired on a later page beside an expired one is taken, where code that reads the first page or any expired one finds none',
    pageSize: ONE_ENTRY_PAGE, artifacts: [composeListedArtifact({ expired: true }), composeListedArtifact({ id: SECOND_ID })],
  },
]);

const refusedListRows = Object.freeze([
  {
    name: 'two unexpired of the name, where code that takes the first gives one of two answers',
    artifacts: [composeListedArtifact(), composeListedArtifact({ id: SECOND_ID })], kind: 'failed', causeTexts: [ARTIFACT, runWord, OVERWRITE_SETTING],
  },
  {
    name: 'two unexpired on two pages, where code that reads one page sees one',
    pageSize: ONE_ENTRY_PAGE, artifacts: [composeListedArtifact(), composeListedArtifact({ id: SECOND_ID })], kind: 'failed', causeTexts: [ARTIFACT, runWord, OVERWRITE_SETTING],
  },
  {
    name: 'none of the name, where code that asks for no name takes the one of another name',
    artifacts: [composeListedArtifact({ name: 'other-lcov' })], kind: 'failed', causeTexts: [ARTIFACT, WORKFLOW, runWord],
  },
  {
    name: 'each one of the name expired, where code that counts the unexpired alone answers as if none was ever listed',
    artifacts: [composeListedArtifact({ expired: true }), composeListedArtifact({ id: SECOND_ID, expired: true })], kind: 'expired', causeTexts: [ARTIFACT, runWord],
  },
]);

const refusedFolderRows = Object.freeze([
  { name: 'an empty file, where code that counts the files alone takes it', fill: (folder) => writeArtifactFile(folder, EMPTY_TEXT) },
  {
    name: 'two files, where code that takes the first entry gives one of them',
    fill: (folder) => {
      writeArtifactFile(folder);
      writeFixtureText(folder, { relativePath: 'zone.info', text: LCOV_TEXT });
    },
  },
  { name: 'a link to a file that is not empty, where code that follows it takes a file from outside the folder', fill: (folder) => symlinkSync(import.meta.filename, join(folder, ARTIFACT_FILE)) },
  { name: 'an empty folder, where code that trusts the exit of the download takes nothing for an answer', fill: () => {} },
  {
    name: 'a folder that cannot be listed, where code that reads it as empty or lets the error out names no path',
    fill: (folder) => {
      removeDirectory(folder);
      writeFileSync(folder, LCOV_TEXT);
    },
  },
]);

const unexpectedPlaceRows = Object.freeze([
  {
    name: 'a folder that cannot be made, where code that lets the error out answers nothing',
    placeCoverage: placeUnderFile, readCausePath: ({ coveragePath }) => dirname(coveragePath), downloads: [],
  },
  {
    name: 'a file that cannot be put in place, where code that empties the place first loses what stood there',
    placeCoverage: placeFolder, readCausePath: ({ coveragePath }) => coveragePath, downloads: [CALL_KINDS.DOWNLOAD],
  },
]);

const composeArtifactPage = (entries) => ({ total_count: entries.length, [ARTIFACT_LIST_FIELD]: entries });
const unexpectedListRows = Object.freeze([
  { name: 'JSON with no list of artifacts', outcome: composeJsonOutcome([{ total_count: 0 }]), word: ARTIFACT_LIST_FIELD },
  {
    name: 'an artifact that does not say whether it expired', outcome: composeJsonOutcome([composeArtifactPage([{ id: FIRST_ID, name: ARTIFACT }])]), word: 'expired',
  },
]);

const failedCallRows = Object.freeze([
  { kind: CALL_KINDS.ARTIFACT_LIST, command: GH_API_CALL, wrongCode: 'where code that reads the refusal as an empty list says that none was listed' },
  { kind: CALL_KINDS.DOWNLOAD, command: DOWNLOAD_COMMAND, wrongCode: 'where code that looks into the folder alone takes the file written before the failure' },
]);

// spec:ci-suite/S11
describe('takeArtifact puts the one file of the one artifact at the coverage path', () => {
  for (const { name, bytes = Buffer.from(LCOV_TEXT), ...row } of takenRows) {
    it(name, async (context) => {
      const world = makeArtifactWorld(context, row);

      assert.deepEqual(await takeArtifactIn(world), { kind: 'taken', notes: [] });
      assert.deepEqual(readFileSync(world.coveragePath), bytes);
      assert.deepEqual(readdirSync(dirname(world.coveragePath)), [COVERAGE_FILE]);
    });
  }

  it('a link at the place is replaced, where code that writes through it changes the file it names', async (context) => {
    const world = makeArtifactWorld(context, { placeCoverage: placeLink, artifacts: [composeListedArtifact()] });

    assert.deepEqual(await takeArtifactIn(world), { kind: 'taken', notes: [] });
    assert.equal(readCoverage(world), LCOV_TEXT);
    assert.equal(readFileSync(join(world.root, LINK_TARGET_FILE), TEXT_ENCODING), OLDER_TEXT);
  });

  it('the download asks for the run and the name into a new folder beside the place, where code that downloads into the place itself finds the older file there', async (context) => {
    const foldersFound = [];
    const world = makeArtifactWorld(context, { artifacts: [composeListedArtifact({
      fill: (folder) => {
        foldersFound.push(readdirSync(folder));
        writeArtifactFile(folder);
      },
    })] });

    await takeArtifactIn(world);

    const [{ folder, ...request }, ...laterDownloads] = listDownloads(world);
    assert.deepEqual(request, { kind: CALL_KINDS.DOWNLOAD, repository: `${githubTarget.host}/${REPOSITORY}`, subject: runWord, artifact: ARTIFACT });
    assert.equal(dirname(folder), dirname(world.coveragePath));
    assert.deepEqual(foldersFound, [[]]);
    assert.deepEqual(laterDownloads, []);
  });

  for (const { name, kind, causeTexts, ...row } of refusedListRows) {
    it(name, async (context) => {
      const world = makeArtifactWorld(context, row);
      const treeBefore = snapshotTree(world.root);

      assertNotTaken({ answer: await takeArtifactIn(world), kind, causeTexts });
      assert.deepEqual(listDownloads(world), []);
      assert.deepEqual(snapshotTree(world.root), treeBefore);
    });
  }

  for (const { name, fill } of refusedFolderRows) {
    it(name, async (context) => {
      const world = makeArtifactWorld(context, { artifacts: [composeListedArtifact({ fill })] });
      const treeBefore = snapshotTree(world.root);

      const answer = await takeArtifactIn(world);

      assertNotTaken({ answer, kind: 'failed', causeTexts: [readDownloadFolder(world)] });
      assert.deepEqual(snapshotTree(world.root), treeBefore);
    });
  }

  for (const { name, placeCoverage, readCausePath, downloads } of unexpectedPlaceRows) {
    it(name, async (context) => {
      const world = makeArtifactWorld(context, { placeCoverage, artifacts: [composeListedArtifact()] });
      const treeBefore = snapshotTree(world.root);

      assertNotTaken({ answer: await takeArtifactIn(world), kind: 'failed', causeTexts: [readCausePath(world)] });
      assert.deepEqual(listDownloads(world).map(({ kind }) => kind), downloads);
      assert.deepEqual(snapshotTree(world.root), treeBefore);
    });
  }

  for (const { name, outcome, word } of unexpectedListRows) {
    it(`${name} is a failed call naming ${word}, where code that reads it as an empty list says that none was listed`, async (context) => {
      const world = makeArtifactWorld(context, { artifacts: [composeListedArtifact()] });
      const treeBefore = snapshotTree(world.root);
      answerNextCall(world, { kind: CALL_KINDS.ARTIFACT_LIST, answer: () => outcome });

      const answer = await takeArtifactIn(world);

      assertNotTaken({ answer, kind: 'failed', causeTexts: [GH_API_CALL, REPOSITORY] });
      assert.ok(readWords(answer.cause.replaceAll(REQUEST_ADDRESS, EMPTY_TEXT)).includes(word), answer.cause);
      assert.equal(world.calls.length, 1);
      assert.deepEqual(snapshotTree(world.root), treeBefore);
    });
  }

  for (const { kind, command, wrongCode } of failedCallRows) {
    it(`a refused ${command} is relayed whole, ${wrongCode}`, async (context) => {
      const world = makeArtifactWorld(context, { artifacts: [composeListedArtifact()] });
      const treeBefore = snapshotTree(world.root);
      answerNextCall(world, {
        kind, answer: (passThrough) => {
          passThrough();
          return composeOutcome({ status: REFUSAL_EXIT, stderr: REFUSAL_LINES.join(LINE_FEED) + LINE_FEED });
        },
      });

      const answer = await takeArtifactIn(world);

      assertNotTaken({ answer, kind: 'failed', causeTexts: [command, REPOSITORY, ...REFUSAL_LINES] });
      assert.ok(readWords(answer.cause).includes(String(REFUSAL_EXIT)), answer.cause);
      assert.deepEqual(snapshotTree(world.root), treeBefore);
    });
  }

  it('a download folder that cannot be removed is named and the failure stays, where code that lets the error out loses the cause', async (context) => {
    if (skipWhereRootReads(context, { access: DENIED_ACCESS })) return;
    const world = makeArtifactWorld(context, { artifacts: [composeListedArtifact({
      fill: (folder) => {
        const lockedFolder = join(folder, LOCKED_FOLDER);
        mkdirSync(lockedFolder);
        writeArtifactFile(lockedFolder);
        chmodSync(lockedFolder, LOCKED_ACCESS);
      },
    })] });

    const { kind, cause, notes } = await takeArtifactIn(world);

    const folder = readDownloadFolder(world);
    chmodSync(join(folder, LOCKED_FOLDER), OPEN_FOLDER_ACCESS);
    assert.equal(kind, 'failed');
    assert.ok(cause.includes(folder), cause);
    assert.equal(notes.length, 1);
    assert.ok(notes[0].includes(folder), notes[0]);
    assert.equal(readCoverage(world), OLDER_TEXT);
  });

  for (const { kind, command } of failedCallRows) {
    it(`the limit during the ${kind} is the limit with its cause and leaves no folder, where code that sees an ended child names a failed call and code that ends on the limit alone drops what gh wrote`, async (context) => {
      const world = makeArtifactWorld(context, { artifacts: [composeListedArtifact()], limitMilliseconds: SECOND });
      const treeBefore = snapshotTree(world.root);
      answerNextCall(world, {
        kind, answer: (passThrough) => {
          passThrough();
          world.clock.advance(SECOND);
          return composeOutcome({ ...ENDED_BY_DEADLINE, stderr: REFUSAL_LINES.join(LINE_FEED) + LINE_FEED });
        },
      });

      assertNotTaken({
        answer: await takeArtifactIn(world), kind: 'limit', causeTexts: [command, REPOSITORY, ENDED_BY_DEADLINE.signal, REFUSAL_LINES.join(LINE_FEED)],
      });
      assert.equal(world.calls.at(-1).kind, kind);
      assert.deepEqual(snapshotTree(world.root), treeBefore);
    });
  }
});
