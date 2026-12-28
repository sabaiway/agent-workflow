import { renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CI_SUITE_LINE_OPENING } from '../ci-suite-row/index.mjs';
import { MINUTE, parseArguments, PARSED } from './arguments.mjs';
import { EXPIRED, takeArtifact, TAKEN } from './artifact.mjs';
import { composeBranchName, deleteCandidateBranch, LEFT, MADE, makeCandidate, pushCandidate, PUSHED, useTemporaryFolder } from './candidate.mjs';
import { omitLinkFolder, provePreconditions, PROVEN } from './preconditions.mjs';
import { COMPLETED, FAILED, findRun, FOUND, LIMIT, LINE_FEED, NONE, POLL_INTERVAL, waitForRun } from './runs.mjs';

const GREEN_EXIT = 0;
const NO_ANSWER_EXIT = 1;
const REFUSED_EXIT = 2;
const LONGEST_APPEARANCE = 2 * MINUTE;
const LINK_FILE = 'agent-workflow-ci-run.txt';
const EVERY_CANDIDATE = '**';
const SUCCESS = 'success';
const FAILURE_CONCLUSIONS = Object.freeze(['failure', 'timed_out', 'startup_failure']);
const EMPTY_CONCLUSIONS = Object.freeze(['cancelled', 'stale']);
const SMALLEST_RUN_ID = 0;
const STEPS = Object.freeze({
  FACTS: 'the proof of the facts before the network', CANDIDATE: 'the making of the candidate', LOOK: 'the look for an earlier run', PUSH: 'the push',
  WAIT: 'the wait for the run', DOWNLOAD: 'the download of the artifact',
});

const tell = ({ writeOutput }, text) => {
  for (const line of text.split(LINE_FEED)) writeOutput(CI_SUITE_LINE_OPENING + line);
};

const explain = ({ writeError }, lines) => {
  for (const line of lines.flatMap((text) => text.split(LINE_FEED))) writeError(line);
};

const describeLimit = ({ limitMinutes }, step) => `the limit of ${limitMinutes} minutes ran out during ${step}`;

const endWithoutAnswer = (session, { answer, step, run }) => {
  const limitLines = answer.kind === LIMIT ? [describeLimit(session, step)] : [];
  explain(session, [...limitLines, answer.cause, run?.link].filter((line) => line !== undefined));
  return NO_ANSWER_EXIT;
};

const announceRun = async (session, { link }) => {
  tell(session, link);
  const linkPath = join(session.gitDirectory, LINK_FILE);
  const { kind, cause, notes } = await useTemporaryFolder(session.gitDirectory, (folder) => {
    const writtenPath = join(folder, LINK_FILE);
    writeFileSync(writtenPath, link + LINE_FEED);
    renameSync(writtenPath, linkPath);
    return { kind: MADE };
  });
  if (kind === FAILED) tell(session, `the link of the run could not be written to ${linkPath}: ${cause}`);
  for (const note of notes) tell(session, note);
};

const nameStandingBranch = (session, reason) => tell(session, `the branch ${session.question.branch} may still stand on the remote "${session.target.remote}": ${reason}`);

const removeBranch = async (session) => {
  const { kind, cause } = await deleteCandidateBranch(session, session.dependencies);
  if (kind === LEFT) nameStandingBranch(session, cause);
};

const takeRunArtifact = (session, run) => {
  const { target, question, artifact, coveragePath, dependencies } = session;
  return takeArtifact({ target, workflow: question.workflow, artifact, run, coveragePath }, dependencies);
};

const settleArtifact = async (session, { run, answer }) => {
  for (const note of answer.notes) tell(session, note);
  const { owner, name, workflow } = session.question;
  if (answer.kind === TAKEN) tell(session, `the run ${run.id} of ${workflow} in ${owner}/${name} is green on this tree, and its artifact stands at ${session.coveragePath}`);
  const exitCode = answer.kind === TAKEN ? GREEN_EXIT : endWithoutAnswer(session, { answer, step: STEPS.DOWNLOAD, run });
  await removeBranch(session);
  return exitCode;
};

const settleRed = async (session, run) => {
  const { host, owner, name, workflow } = session.question;
  explain(session, [`the run ${run.id} of ${workflow} in ${owner}/${name} is not green: it ended with ${run.conclusion}`, run.link]);
  if (FAILURE_CONCLUSIONS.includes(run.conclusion)) {
    explain(session, ['where its cause lies outside the tree, name that cause and run its failed jobs again:', `gh run rerun ${run.id} --failed -R ${host}/${owner}/${name}`]);
  }
  await removeBranch(session);
  return NO_ANSWER_EXIT;
};

const waitAndSettle = async (session, run) => {
  const answer = await waitForRun({ ...session.question, id: run.id, path: run.path }, session.dependencies);
  if (answer.kind !== COMPLETED) {
    nameStandingBranch(session, `its run ${run.id} is not completed`);
    return endWithoutAnswer(session, { answer, step: STEPS.WAIT, run });
  }
  if (answer.run.conclusion !== SUCCESS) return settleRed(session, answer.run);
  return settleArtifact(session, { run: answer.run, answer: await takeRunArtifact(session, answer.run) });
};

const awaitNewRun = async ({ question, dependencies }, earlierRun) => {
  const earlierId = earlierRun?.id ?? SMALLEST_RUN_ID;
  const timeLeftAfterAppearance = Math.max(dependencies.readTimeLeft() - LONGEST_APPEARANCE, 0);
  const readTimeLeft = () => dependencies.readTimeLeft() - timeLeftAfterAppearance;
  for (;;) {
    const answer = await findRun(question, { ...dependencies, readTimeLeft });
    if (answer.kind === FAILED || (answer.kind === FOUND && answer.run.id > earlierId)) return answer;
    const timeLeft = readTimeLeft();
    if (answer.kind === LIMIT || timeLeft <= 0) return { kind: dependencies.readTimeLeft() > 0 ? NONE : LIMIT, cause: answer.cause };
    await dependencies.pause(Math.min(POLL_INTERVAL, timeLeft));
  }
};

const pushAndSettle = async (session, earlierRun) => {
  const push = await pushCandidate(session, session.dependencies);
  if (push.kind === LIMIT) nameStandingBranch(session, 'no time was left to learn whether it stands');
  if (push.kind !== PUSHED) return endWithoutAnswer(session, { answer: push, step: STEPS.PUSH, run: earlierRun });
  const answer = await awaitNewRun(session, earlierRun);
  if (answer.kind === FOUND) {
    await announceRun(session, answer.run);
    return waitAndSettle(session, answer.run);
  }
  nameStandingBranch(session, 'the run it was pushed for is not known');
  if (answer.kind !== NONE) return endWithoutAnswer(session, { answer, step: STEPS.WAIT, run: earlierRun });
  const absence = `no run of ${session.question.workflow} started within ${LONGEST_APPEARANCE / MINUTE} minutes of the push: `
    + `its push trigger most likely lacks the branch pattern ${composeBranchName(EVERY_CANDIDATE)}`;
  const cause = [absence, answer.cause].filter((text) => text !== undefined).join(LINE_FEED);
  return endWithoutAnswer(session, { answer: { kind: FAILED, cause }, step: STEPS.WAIT, run: earlierRun });
};

const settleFoundRun = async (session, run) => {
  await announceRun(session, run);
  if (run.status !== COMPLETED) return waitAndSettle(session, run);
  if (EMPTY_CONCLUSIONS.includes(run.conclusion)) return pushAndSettle(session, run);
  if (run.conclusion !== SUCCESS) return settleRed(session, run);
  const answer = await takeRunArtifact(session, run);
  return answer.kind === EXPIRED ? pushAndSettle(session, run) : settleArtifact(session, { run, answer });
};

const askServer = async (session) => {
  const look = await findRun(session.question, session.dependencies);
  if (look.kind === FOUND) return settleFoundRun(session, look.run);
  return look.kind === NONE ? pushAndSettle(session) : endWithoutAnswer(session, { answer: look, step: STEPS.LOOK });
};

const refuseFacts = (session, lines) => {
  explain(session, session.dependencies.readTimeLeft() > 0 ? lines : [...lines, describeLimit(session, STEPS.FACTS)]);
  return REFUSED_EXIT;
};

export const runCiSuite = async (argumentsList, { readClock, writeOutput, writeError, ...seams }) => {
  const startedAt = readClock();
  const request = parseArguments(argumentsList);
  if (request.kind !== PARSED) {
    writeError(request.line);
    return REFUSED_EXIT;
  }
  const { workflow, artifact, limitMinutes } = request;
  const readTimeLeft = () => limitMinutes * MINUTE - (readClock() - startedAt);
  const dependencies = { ...seams, environment: omitLinkFolder(seams.environment), readTimeLeft };
  const session = { artifact, limitMinutes, writeOutput, writeError, dependencies };
  const facts = await provePreconditions({ ...seams, readTimeLeft });
  if (facts.kind !== PROVEN) return refuseFacts(session, facts.lines);
  const candidate = await makeCandidate(facts, dependencies);
  if (candidate.kind !== MADE) return endWithoutAnswer(session, { answer: candidate, step: STEPS.CANDIDATE });
  const { target, gitDirectory, coveragePath } = facts;
  const { host, owner, name } = target;
  const { sha } = candidate;
  const question = { host, owner, name, workflow, branch: composeBranchName(sha), headSha: sha };
  return askServer({ ...session, target, gitDirectory, coveragePath, sha, question });
};
