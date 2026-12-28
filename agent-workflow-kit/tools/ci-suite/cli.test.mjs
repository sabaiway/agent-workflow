import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { realGit, skipWithoutGit } from '../../../scripts/testing/hostile-git/index.mjs';
import { EMPTY_TEXT, LINE_FEED, SPACE, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { GIT_COMMAND, GIT_CONFIGURATION_OPTION } from '../../../scripts/testing/repository-builders/index.mjs';
import { writeFixtureJson, writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { shellQuoteArg } from '../repo-lex.mjs';
import {
  ARTIFACT_FLAG, CHILD_TIME_LIMIT, composeRunLink, FAILED_CONCLUSION, GH_COMMAND, GREEN, GREEN_EXIT, makeProjectTemplate, makeWorld, NO_ANSWER_EXIT,
  PUSH_URL, readCoverage, REFUSED_EXIT, WORKFLOW, WORKFLOW_FLAG, writeProgram,
} from './ci-suite-harness.test.mjs';

const RUN_ID = 41;
const ASKED_ARTIFACT = 'linux-lcov';
const ASKED_LCOV_TEXT = 'TN:\nSF:source.mjs\nDA:1,2\nend_of_record\n';
const WORKFLOW_ARGUMENTS = Object.freeze([WORKFLOW_FLAG, WORKFLOW]);
const EVERY_ARGUMENT = Object.freeze([...WORKFLOW_ARGUMENTS, ARTIFACT_FLAG, ASKED_ARTIFACT]);
const RERUN_COMMAND = `gh run rerun ${RUN_ID}`;
const VERDICT_AND_LINK = 2;
const LINK_ALONE = 1;
const NO_LINE = 0;
const GH_PROGRAM = 'gh.mjs';
const GH_FACTS = 'gh-facts.json';
// The other artifact stands first, so a download that names none does not bring back the asked one.
const GH_PROGRAM_TEXT = `
import { readFileSync } from 'node:fs';
const OTHER_ARTIFACT_ID = 1;
const ASKED_ARTIFACT_ID = 2;
const ANY_DEADLINE = 1;
const [factsPath, ...argumentsList] = process.argv.slice(2);
const facts = JSON.parse(readFileSync(factsPath));
const { composeArtifactEntry, composeRunEntry, makeGitHubWorld, writeArtifactFile } = await import(facts.harnessUrl);
const { runGit } = await import(facts.repositoryBuildersUrl);
const objects = runGit(facts.directory, ['cat-file', '--batch-all-objects', '--batch-check=%(objecttype) %(objectname)']);
const candidates = [...objects.matchAll(/^commit (.+)$/gm)].map(([, sha]) => sha).filter((sha) => sha !== facts.parent);
const { server, dependencies } = makeGitHubWorld({ after: () => {} });
server.runs = candidates.map((sha) => composeRunEntry({ id: facts.runId, head_sha: sha, conclusion: facts.conclusion }));
server.artifacts = [
  composeArtifactEntry({ id: OTHER_ARTIFACT_ID, runId: facts.runId }),
  composeArtifactEntry({ id: ASKED_ARTIFACT_ID, runId: facts.runId, name: facts.artifact, fill: (folder) => writeArtifactFile(folder, facts.lcovText) }),
];
const outcome = await dependencies.runGh(argumentsList, { env: {}, deadlineMs: ANY_DEADLINE });
process.stdout.write(outcome.stdout);
process.stderr.write(outcome.stderr);
process.exitCode = outcome.status;
`;

const cliPath = join(import.meta.dirname, 'cli.mjs');
const runLink = composeRunLink(RUN_ID);
const moduleUrls = Object.freeze({
  harnessUrl: import.meta.resolve('./ci-suite-harness.test.mjs'),
  repositoryBuildersUrl: import.meta.resolve('../../../scripts/testing/repository-builders/index.mjs'),
});

const composeShellCommand = (words) => words.map(shellQuoteArg).join(SPACE);

const writeGitProgram = (path, remoteDirectory) => {
  const remoteOptions = [GIT_CONFIGURATION_OPTION, `url.${remoteDirectory}.insteadOf=${PUSH_URL}`];
  writeProgram(path, [
    'export GIT_ALLOW_PROTOCOL=file',
    `for word in "$@"; do if [ "$word" = push ]; then exec ${composeShellCommand([realGit, ...remoteOptions])} "$@"; fi; done`,
    `exec ${composeShellCommand([realGit])} "$@"`,
  ]);
};

const writeGhProgram = (programDirectory, facts) => {
  writeFixtureText(programDirectory, { relativePath: GH_PROGRAM, text: GH_PROGRAM_TEXT });
  writeFixtureJson(programDirectory, { relativePath: GH_FACTS, document: facts });
  const programWords = [process.execPath, join(programDirectory, GH_PROGRAM), join(programDirectory, GH_FACTS)];
  writeProgram(join(programDirectory, GH_COMMAND), [`exec ${composeShellCommand(programWords)} "$@"`]);
};

const makeSiblingDirectory = (directory, name) => {
  const sibling = join(dirname(directory), name);
  mkdirSync(sibling);
  return sibling;
};

const runCommand = (world, { argumentsList, conclusion }) => {
  const programDirectory = makeSiblingDirectory(world.directory, 'programs');
  writeGitProgram(join(programDirectory, GIT_COMMAND), world.remoteDirectory);
  writeGhProgram(programDirectory, {
    ...moduleUrls, directory: world.directory, parent: world.parent, runId: RUN_ID, conclusion,
    artifact: ASKED_ARTIFACT, lcovText: ASKED_LCOV_TEXT,
  });
  return spawnSync(process.execPath, [cliPath, ...argumentsList], {
    cwd: world.directory, encoding: TEXT_ENCODING, timeout: CHILD_TIME_LIMIT,
    env: { ...world.dependencies.environment, PATH: programDirectory, TMPDIR: makeSiblingDirectory(world.directory, 'temporary') },
  });
};

const listNamedTexts = (text) => [runLink, RERUN_COMMAND, ARTIFACT_FLAG].filter((namedText) => text.includes(namedText));
const countDistinctLines = (text) => new Set(text.split(LINE_FEED).filter((line) => line !== EMPTY_TEXT)).size;
const listEmptyStreams = (child) => ['stdout', 'stderr'].filter((stream) => child[stream] === EMPTY_TEXT);

const exitRows = Object.freeze([
  {
    name: 'a green run exits 0, its verdict on stdout beside the link, and hands on the artifact asked for, not the first one listed',
    argumentsList: EVERY_ARGUMENT, conclusion: GREEN.conclusion, leastOutputLines: VERDICT_AND_LINK,
    expected: { exitCode: GREEN_EXIT, outputNames: [runLink], errorNames: [], emptyStreams: ['stderr'], coverage: ASKED_LCOV_TEXT },
  },
  {
    name: 'a failed run exits 1, not 0, and its cause is on stderr, not on stdout',
    argumentsList: EVERY_ARGUMENT, conclusion: FAILED_CONCLUSION, leastOutputLines: LINK_ALONE,
    expected: { exitCode: NO_ANSWER_EXIT, outputNames: [runLink], errorNames: [runLink, RERUN_COMMAND], emptyStreams: [], coverage: undefined },
  },
  {
    name: 'a missing flag exits 2, not 1, and is named on stderr, not on stdout',
    argumentsList: WORKFLOW_ARGUMENTS, conclusion: GREEN.conclusion, leastOutputLines: NO_LINE,
    expected: { exitCode: REFUSED_EXIT, outputNames: [], errorNames: [ARTIFACT_FLAG], emptyStreams: ['stdout'], coverage: undefined },
  },
]);

// spec:ci-suite/S17
describe('the ci-suite command as a process', { skip: skipWithoutGit }, () => {
  const template = makeProjectTemplate({ after });

  for (const { name, argumentsList, conclusion, leastOutputLines, expected } of exitRows) {
    it(name, (context) => {
      const world = makeWorld(context, { template });

      const child = runCommand(world, { argumentsList, conclusion });

      assert.ifError(child.error);
      assert.deepEqual({
        exitCode: child.status, outputNames: listNamedTexts(child.stdout), errorNames: listNamedTexts(child.stderr),
        emptyStreams: listEmptyStreams(child), coverage: readCoverage(world),
      }, expected, child.stderr);
      assert.ok(countDistinctLines(child.stdout) >= leastOutputLines, child.stdout);
    });
  }
});
