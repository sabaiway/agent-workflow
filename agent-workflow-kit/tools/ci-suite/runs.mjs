import { escapeForDisplay } from '../repo-lex.mjs';

export const ENDED = 'ended';
export const READ = 'read';
export const FOUND = 'found';
export const NONE = 'none';
export const COMPLETED = 'completed';
export const FAILED = 'failed';
export const LIMIT = 'limit';
export const REFUSED = 'refused';
export const GH_PROGRAM = 'gh';
export const PAGE_SIZE = 100;
export const EMPTY_TEXT = '';
export const LINE_FEED = '\n';
export const BRANCH_REFERENCES = 'refs/heads/';

const SUCCESS_EXIT = 0;
const SPACE = ' ';
const TEXT_TYPE = 'string';
const PUSH_EVENT = 'push';
const RUN_LIST_FIELD = 'workflow_runs';
const WORKFLOW_FOLDER = '.github/workflows';
export const POLL_INTERVAL = 15_000;

export const isText = (candidate) => typeof candidate === TEXT_TYPE;
export const joinLines = (texts) => texts.map((text) => String(text).trimEnd()).filter((text) => text !== EMPTY_TEXT).join(LINE_FEED);

const describeEnding = ({ status, error, signal, killedByDeadline }) => {
  if (error) return `failed: ${error.message}`;
  if (killedByDeadline) return `was ended by its deadline with ${signal}`;
  if (signal) return `was ended by ${signal}`;
  return `ended with exit ${status}`;
};

export const describeCall = ({ call, outcome }) => `${call} ${describeEnding(outcome)}`;
export const listStreams = (...streams) => streams.map((stream) => String(stream)).filter((stream) => stream !== EMPTY_TEXT).map((stream) => stream.replace(/\r?\n$/, EMPTY_TEXT));
export const describeFailedCall = (child) => [describeCall(child), ...listStreams(child.outcome.stderr)].join(LINE_FEED);

export const isSuccess = ({ status, error }) => !error && status === SUCCESS_EXIT;

export const runBoundedChild = async ({ program, argumentsList, options }, { directory, environment, runGit, runGh, readTimeLeft }) => {
  const deadlineMs = readTimeLeft();
  if (deadlineMs <= 0) return { kind: LIMIT };
  const runProgram = program === GH_PROGRAM ? runGh : runGit;
  const outcome = await runProgram(argumentsList, { cwd: directory, env: environment, ...options, deadlineMs });
  const call = [program, ...argumentsList].join(SPACE);
  if (outcome.killedByDeadline && readTimeLeft() <= 0) return { kind: LIMIT, call, outcome };
  return { kind: ENDED, call, outcome };
};

export const callProgram = async (request, dependencies) => {
  const child = await runBoundedChild(request, dependencies);
  // The cause of a git call can hold an address with its user.
  if (child.kind === LIMIT) return request.program === GH_PROGRAM && child.outcome !== undefined ? { kind: LIMIT, cause: describeFailedCall(child) } : { kind: LIMIT };
  if (isSuccess(child.outcome)) return child;
  return { kind: FAILED, cause: describeFailedCall(child) };
};

const refuseAnswer = (call, problem) => ({ kind: FAILED, cause: `${call} ${problem}` });

const callApi = async ({ host, argumentsList }, dependencies) => {
  const answer = await callProgram({ program: GH_PROGRAM, argumentsList: ['api', '--hostname', host, ...argumentsList] }, dependencies);
  if (answer.kind !== ENDED) return answer;
  if (dependencies.readTimeLeft() <= 0) return { kind: LIMIT };
  try {
    return { kind: READ, call: answer.call, document: JSON.parse(answer.outcome.stdout) };
  } catch (error) {
    return refuseAnswer(answer.call, `answered no JSON: ${error.message}`);
  }
};

const findUnexpectedField = (entry, fields) => fields.find(({ isHeld }) => !isHeld(Object(entry)))?.field;

const readPages = ({ document, listField, fields }) => {
  if (!Array.isArray(document) || document.length === 0) return { kind: FAILED, problem: 'answered no list of pages' };
  const lists = document.map((page) => (listField === undefined ? page : Object(page)[listField]));
  if (!lists.every((list) => Array.isArray(list))) return { kind: FAILED, problem: `answered a page with no list ${listField ?? EMPTY_TEXT}`.trimEnd() };
  const entries = lists.flat();
  const unexpectedField = entries.map((entry) => findUnexpectedField(entry, fields)).find((field) => field !== undefined);
  if (unexpectedField === undefined) return { kind: READ, entries };
  return { kind: FAILED, problem: `answered an entry whose ${unexpectedField} is missing or of another type` };
};

export const readList = async ({ target, resource, listField, fields }, dependencies) => {
  const { host, owner, name } = target;
  const answer = await callApi({ host, argumentsList: ['--paginate', '--slurp', `repos/${owner}/${name}/${resource}`] }, dependencies);
  if (answer.kind !== READ) return answer;
  const pages = readPages({ document: answer.document, listField, fields });
  return pages.kind === READ ? { kind: READ, call: answer.call, entries: pages.entries } : refuseAnswer(answer.call, pages.problem);
};

const runFields = Object.freeze([
  { field: 'id', isHeld: ({ id }) => Number.isSafeInteger(id) },
  ...['event', 'head_branch', 'head_sha', 'path', 'status', 'html_url'].map((field) => ({ field, isHeld: (entry) => isText(entry[field]) })),
  { field: 'conclusion', isHeld: ({ conclusion }) => conclusion === null || isText(conclusion) },
]);

const isRunOfWorkflow = ({ path }, { workflow, branch }) => {
  const workflowPath = `${WORKFLOW_FOLDER}/${workflow}`;
  return [workflowPath, `${workflowPath}@${branch}`, `${workflowPath}@${BRANCH_REFERENCES}${branch}`].includes(path);
};

const composePushFields = ({ branch, headSha }) => ({ event: PUSH_EVENT, head_branch: branch, head_sha: headSha });

const describeForeignField = (entry, expectedFields) => {
  const foreignField = Object.keys(expectedFields).find((field) => entry[field] !== expectedFields[field]);
  if (foreignField === undefined) return undefined;
  return `answered a run whose ${foreignField} is ${JSON.stringify(entry[foreignField])}, not ${JSON.stringify(expectedFields[foreignField])}`;
};

const composeRun = ({ id, path, status, conclusion, html_url: link }) => ({ id, path, status, conclusion, link: escapeForDisplay(link) });

export const findRun = async (question, dependencies) => {
  const { branch, headSha } = question;
  const query = new URLSearchParams({ event: PUSH_EVENT, branch, head_sha: headSha, per_page: PAGE_SIZE });
  const answer = await readList({ target: question, resource: `actions/runs?${query}`, listField: RUN_LIST_FIELD, fields: runFields }, dependencies);
  if (answer.kind !== READ) return answer;
  const pushFields = composePushFields(question);
  const problem = answer.entries.map((entry) => describeForeignField(entry, pushFields)).find((description) => description !== undefined);
  if (problem !== undefined) return refuseAnswer(answer.call, problem);
  const [newestEntry] = answer.entries.filter((entry) => isRunOfWorkflow(entry, question)).toSorted((left, right) => right.id - left.id);
  return newestEntry === undefined ? { kind: NONE } : { kind: FOUND, run: composeRun(newestEntry) };
};

const describeUnexpectedRun = (entry, question) => {
  const unexpectedField = findUnexpectedField(entry, runFields);
  if (unexpectedField !== undefined) return `answered a run whose ${unexpectedField} is missing or of another type`;
  return describeForeignField(entry, { ...composePushFields(question), id: question.id, path: question.path });
};

const readRun = async (question, dependencies) => {
  const { host, owner, name, id } = question;
  const answer = await callApi({ host, argumentsList: [`repos/${owner}/${name}/actions/runs/${id}`] }, dependencies);
  if (answer.kind !== READ) return answer;
  const problem = describeUnexpectedRun(answer.document, question);
  return problem === undefined ? { kind: READ, run: composeRun(answer.document) } : refuseAnswer(answer.call, problem);
};

const pauseBetweenReads = async ({ readTimeLeft, pause }) => {
  if (readTimeLeft() <= POLL_INTERVAL) return false;
  await pause(POLL_INTERVAL);
  return true;
};

export const waitForRun = async (question, dependencies) => {
  for (;;) {
    const answer = await readRun(question, dependencies);
    if (answer.kind !== READ) return answer;
    if (answer.run.status === COMPLETED) return { kind: COMPLETED, run: answer.run };
    if (!await pauseBetweenReads(dependencies)) return { kind: LIMIT };
  }
};
