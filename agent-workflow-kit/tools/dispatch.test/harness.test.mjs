import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { URL } from 'node:url';
import { EMPTY_TEXT, LINE_FEED, SPACE, SUCCESS_EXIT } from '../../../scripts/testing/process-text/index.mjs';
import { makeTemporaryDirectory } from '../../../scripts/testing/repository-builders/index.mjs';
import { PATH_ENV } from '../../../codex-cli-bridge/bin/codex-wrapper-vocabulary.test.mjs';
import { main } from '../dispatch.mjs';
import { DELEGATION_STORE_BASENAME } from '../dispatch-store.mjs';
import { execReceiptBasename } from '../exec-receipt.mjs';
import { UNICODE_PATTERN } from '../ensure.test/harness.test.mjs';
import { escapeRegExp } from '../repo-lex.mjs';

const WORKSPACE_MODULE_PATH = '../../../scripts/testing/dispatch-workspace/index.mjs';
const workspaceModuleUrl = new URL(WORKSPACE_MODULE_PATH, import.meta.url);
export const loadDispatchWorkspace = () => import(workspaceModuleUrl.href);

export const copyTemplateWorkspace = async (caseContext, template) => {
  const { copyDispatchWorkspace } = await loadDispatchWorkspace();
  return copyDispatchWorkspace(caseContext, template);
};

export const verifyOnWorkspaceCopy = (verify, row) => async (caseContext, template) =>
  verify(await copyTemplateWorkspace(caseContext, template), row);

const SYSTEM_SEARCH_PATH = '/usr/bin:/bin';
export const prependSearchPath = ({ [PATH_ENV]: searchPath = SYSTEM_SEARCH_PATH, ...environment }, directory) =>
  ({ ...environment, [PATH_ENV]: directory + delimiter + searchPath });

export const REFUSAL_EXIT = 1;
export const USAGE_EXIT = 2;
export const UNANSWERED_EXIT = 3;
export const EMPTY_LIST = Object.freeze([]);
export const FIXTURE_INSTANT = '2026-08-09T10:00:00.000Z';
const FIXTURE_HASH_ALGORITHM = 'sha256';
const FIXTURE_HASH_ENCODING = 'hex';
export const hashBytes = (bytes) => createHash(FIXTURE_HASH_ALGORITHM).update(bytes).digest(FIXTURE_HASH_ENCODING);
export const NO_STORE_OVERRIDE = Object.freeze({});
export const makeOutsideWorkspace = (context) => ({
  root: makeTemporaryDirectory(context), environment: NO_STORE_OVERRIDE, now: () => FIXTURE_INSTANT,
});
export const STORE_ENVIRONMENT_NAME = 'AW_DELEGATION_STORE';
export const makeStoreEnvironment = (storePath) => ({ [STORE_ENVIRONMENT_NAME]: storePath });
export const overrideStore = (workspace, storePath) =>
  ({ ...workspace, storePath, environment: { ...workspace.environment, ...makeStoreEnvironment(storePath) } });
export const makePlainDirectory = (context) => {
  const root = makeTemporaryDirectory(context);
  const storePath = join(root, DELEGATION_STORE_BASENAME);
  return { root, storePath, environment: makeStoreEnvironment(storePath), now: () => FIXTURE_INSTANT };
};
export const runDispatchWithInjections = ({ root, environment, now }, { argumentsList, ...injections }) =>
  main(argumentsList, { cwd: root, env: environment, now, ...injections });
const OBJECT_TYPE = 'object';
export const FUNCTION_TYPE = 'function';
export const freezeFixture = (fixture) => {
  if (fixture === null || typeof fixture !== OBJECT_TYPE) return fixture;
  Object.values(fixture).forEach(freezeFixture);
  return Object.freeze(fixture);
};
export const COMMITTED_KIND = 'committed';
const UNBORN_KIND = 'unborn';
export const IGNORING_KIND = 'ignoring';
export const UNBORN_SHAPE = Object.freeze({ kind: UNBORN_KIND });
export const NO_WORK_TREE = /not inside a git work tree/u;
export const UNBORN_REFUSAL = /unborn/u;
const RATIO_PRECISION = 3;
export const formatFixtureRatio = (ratio) => ratio.toFixed(RATIO_PRECISION);
export const makeLiteralPattern = (text, { prefixSource = EMPTY_TEXT, suffixSource = EMPTY_TEXT } = {}) =>
  new RegExp(prefixSource + escapeRegExp(text) + suffixSource, UNICODE_PATTERN);
const ENTIRE_TEXT = Object.freeze({ prefixSource: '^', suffixSource: '$' });
const TEXT_START = Object.freeze({ prefixSource: '^' });
export const makeWholeTextPattern = (text) => makeLiteralPattern(text, ENTIRE_TEXT);
export const makeTextStartPattern = (text) => makeLiteralPattern(text, TEXT_START);
export const BINARY_KIND = 'binary';
export const makeBinaryRefusalPattern = (path) => makeLiteralPattern(`this lane will not measure (${BINARY_KIND} ${path}`);
export const HELP_HEADER = /^dispatch — the delegation engine/u;
export const FORM_OK_PATTERN = /^dispatch check: FORM OK/u;
const FORM_VIOLATION = /FORM VIOLATION[\s\S]*/u;
export const makeFormViolationPattern = (field) => makeLiteralPattern(field, { prefixSource: FORM_VIOLATION.source });
const CANNOT_READ_PREFIX = 'cannot read ';
const UNKNOWN_ARGUMENT_PREFIX = 'unknown argument: ';
export const makeReadRefusal = (path = EMPTY_TEXT) => makeLiteralPattern(CANNOT_READ_PREFIX + path);
export const makeUnknownArgumentRefusal = (argument) => makeLiteralPattern(UNKNOWN_ARGUMENT_PREFIX + argument);
export const LEDGER_READ_OK = 'ok';
export const BASE_PATH = 'base.txt';
export const basePathPattern = makeLiteralPattern(BASE_PATH);
export const LINK_PATH = 'link';
export const INJECTED_REPOSITORY_ROOT = '/fixture';
export const FIRST_SOURCE = 'src/a.mjs';
export const SECOND_SOURCE = 'src/b.mjs';
export const THIRD_SOURCE = 'src/c.mjs';
export const INITIAL_BASE = 'base\n';
export const INITIAL_SOURCE = 'export {};\n';
export const PATH_SEPARATOR = '/';
const RELATIVE_STORE_PATH = 'rel/delegation.jsonl';
export const storeOverridePaths = Object.freeze({
  makeRelativePath: () => RELATIVE_STORE_PATH,
  makePathWithTrailingSeparator: (root) => root + PATH_SEPARATOR,
});
export const DOCS_DIRECTORY = 'docs';
export const PLANS_DIRECTORY = DOCS_DIRECTORY + PATH_SEPARATOR + 'plans';
export const PLANS_PREFIX = PLANS_DIRECTORY + PATH_SEPARATOR;
export const AI_DIRECTORY = DOCS_DIRECTORY + PATH_SEPARATOR + 'ai';
export const FIXTURE_PLAN_STEM = 'fixture';
export const BRIEF_NAME_PREFIX = 'TASK-';
export const BRIEF_PREFIX = PLANS_PREFIX + BRIEF_NAME_PREFIX;
export const FIRST_BRIEF_SUFFIX = '-T1.md';
const SECOND_BRIEF_SUFFIX = '-T2.md';
export const FIRST_BRIEF = BRIEF_PREFIX + FIXTURE_PLAN_STEM + FIRST_BRIEF_SUFFIX;
export const SECOND_BRIEF = BRIEF_PREFIX + FIXTURE_PLAN_STEM + SECOND_BRIEF_SUFFIX;
export const FIRST_TASK = 'task-a';
export const SECOND_TASK = 'task-b';
export const UNTASKED_THREAD = 'untasked';
export const FIRST_SESSION = 'session-a';
export const SECOND_SESSION = 'session-b';
export const SUCCESS_OUTCOME = 'success';
export const NO_RECEIPT_FLAG = '--no-receipt';
export const FIRST_CHANGE = 'export const value = 1;\n';
export const SECOND_CHANGE = 'export const value = 2;\n';
export const FIRST_SOURCE_CHANGE = 'export const a = 1;\n';
export const FIRST_SOURCE_REVISION = 'export const a = 2;\n';
export const SECOND_SOURCE_CHANGE = 'export const b = 1;\n';
export const SECOND_SOURCE_REVISION = 'export const b = 2;\n';
export const BASE_FILE = Object.freeze({ relativePath: BASE_PATH, text: INITIAL_BASE });
export const COMMITTED_BASE_SHAPE = Object.freeze({ kind: COMMITTED_KIND, files: Object.freeze([BASE_FILE]) });
export const COMMITTED_TASK_SHAPE = Object.freeze({
  kind: COMMITTED_KIND, files: Object.freeze([
    BASE_FILE,
    Object.freeze({ relativePath: FIRST_SOURCE, text: INITIAL_SOURCE }),
    Object.freeze({ relativePath: SECOND_SOURCE, text: INITIAL_SOURCE }),
  ]),
});

export const assertSuccess = (outcome) => {
  assert.equal(outcome.code, SUCCESS_EXIT, outcome.stderr || outcome.reason || outcome.stdout);
  return outcome;
};

export const WAVE = 'wave-a';
export const STEP_CLASS = 'code';
export const TRIAGE_CLASS = 'triage';
export const FLAG_SEPARATOR = ',';
export const CODE_AND_TRIAGE = STEP_CLASS + FLAG_SEPARATOR + TRIAGE_CLASS;
export const BACKEND = 'codex';
export const AGY_BACKEND = 'agy';
export const RATIONALE = 'a bounded change';

export const normalizeSpawnOutcome = ({ status, stdout, stderr }) => ({ code: status, stdout, stderr });
export const assertExitReasons = (outcome, { code, reasons }) => {
  assert.equal(outcome.code, code, outcome.stderr);
  for (const reason of reasons) assert.match(outcome.stderr, reason);
};
export const assertAnswerRefused = (answer, reasons) => {
  assert.equal(answer.ok, false);
  for (const reason of reasons) assert.match(answer.reason, reason);
};
export const assertRefused = (outcome, reason) => assertExitReasons(outcome, { code: REFUSAL_EXIT, reasons: [reason] });

export const assertRefusalWithoutWrite = async (workspace, { attempt, reason, details = EMPTY_LIST, mentions = EMPTY_LIST }) => {
  const before = readFileSync(workspace.storePath);
  const outcome = await attempt();
  assertExitReasons(outcome, { code: REFUSAL_EXIT, reasons: [reason, ...details] });
  for (const text of mentions) assert.ok(outcome.stderr.includes(text), outcome.stderr);
  assert.deepEqual(readFileSync(workspace.storePath), before, outcome.stderr);
  return outcome;
};

export const ONE_SECOND = 1;
export const MILLISECONDS_PER_SECOND = 1000;
export const addSeconds = (instant, seconds) =>
  new Date(Date.parse(instant) + seconds * MILLISECONDS_PER_SECOND).toISOString();
export const NEVER_OPENED_NONCE = 'never-opened';
export const unopenedDispatchRefusal = makeLiteralPattern(`no dispatch for nonce "${NEVER_OPENED_NONCE}" is in the store`);
export const DUPLICATE_LEDGER_REFUSAL = /line 3 carries a record the append path would have REFUSED/u;
export const LANE_CHANGE_PATH = 'delegated.txt';
export const LANE_CHANGE_TEXT = 'the delegated change\n';
export const makeForeignReceiptPattern = (backend, nonce) => makeLiteralPattern(`names {backend "${backend}", nonce "${nonce}"}`);
export const RECEIPT_FILENAME_REFUSAL = /not by the filename it was found under/u;
export const MALFORMED_RECEIPT_REFUSAL = /is REFUSED — exec receipt: the artifact is not valid JSON/u;
export const FAILED_ARTIFACT_PROBE = /a FAILED probe, not an absent one/u;
export const INVALID_UTF8_BYTES = Object.freeze([0xff, 0xfe, 0x00]);
export const ARRIVED = /ARRIVED/u;
export const ARRIVED_TERMINAL = /ARRIVED — the TERMINAL exec receipt landed/u;
export const RESERVED_PENDING = /a RESERVED receipt at /u;
export const NO_WRITER_SLOT = /NO writer slot was released/u;
export const terminalSessionPattern = makeLiteralPattern(`session ${FIRST_SESSION}`);
export const terminalArrivalDetailPattern = makeLiteralPattern(
  `outcome ${SUCCESS_OUTCOME} · exit ${SUCCESS_EXIT} · session ${FIRST_SESSION}`,
);
export const reservedRecoveryPattern = makeLiteralPattern(`absorbed from the RESERVATION, ${NO_RECEIPT_FLAG}`);
export const makeSuccessfulReturnPattern = (nonce) => makeLiteralPattern(`thread "${nonce}" answered — outcome ${SUCCESS_OUTCOME}`);
export const makeFoldedThreadPattern = (nonce) => makeLiteralPattern(`thread "${nonce}" folded and CLOSED`);
export const AWAIT_EXPIRED = /EXPIRED/u;
export const makeMissingReceiptPattern = (backend, nonce) =>
  makeLiteralPattern(`${execReceiptBasename(backend, nonce)} does not exist`);
export const NOTHING_WRITTEN = /nothing was written/u;

export const makeIneligiblePattern = (reason) => makeLiteralPattern(`INELIGIBLE (${reason})`);

export const ALPHA_STEM = 'story-alpha';
export const BETA_STEM = 'story-beta';
export const CHANGED_TEXT = 'changed\n';
export const HIDDEN_DELIVERABLES = '/docs/ai/\n/AGENTS.md\n';
export const HIDDEN_DELIVERABLE_PATH = AI_DIRECTORY + PATH_SEPARATOR + 'x.md';
export const INCLUDED_PATHS = Object.freeze(['untracked.txt', HIDDEN_DELIVERABLE_PATH, 'AGENTS.md']);
export const PROJECT_SETTINGS = '.claude/settings.json';
export const LOCAL_SETTINGS = '.claude/settings.local.json';
export const MCP_SETTINGS = '.mcp.json';
export const DEPENDENCY_PATH = 'node_modules/x.js';
export const COMMIT_REFUSAL = /names a commit, not a tree/u;
export const SEQUENCE_REFUSAL = /\bsequence\b/u;
export const OPEN_THREAD = /\bopen-thread\b/u;
export const LEDGER_REFUSAL = /\bledger\b/u;
export const THREAD_NONCE = 'thread-a';
export const CLEAN_WORD = 'CLEAN';
export const cleanBaselinePattern = makeLiteralPattern(`baseline ${CLEAN_WORD}`);
export const CHECKPOINT_REPLY_PREFIX = 'checkpoint ';
export const RESTORE_PROOF = ' proof ';
export const REFUSAL_SEPARATOR = ': ';

export const makeNamedRefusal = (pattern, detail) =>
  makeLiteralPattern(detail, { prefixSource: pattern.source + REFUSAL_SEPARATOR });

export const makeVerificationLine = ({ word, target, recomputed }) =>
  [word, target, recomputed].join(SPACE) + LINE_FEED;

export const assertStateUnchanged = (readState, exercise) => {
  const before = readState();
  exercise();
  assert.deepEqual(readState(), before);
};

export const makeCheckpointFixture = async (context, shape) => {
  const { makeDispatchTemplate } = await loadDispatchWorkspace();
  const template = makeDispatchTemplate(context, shape);
  const checkCopy = (name, exercise) =>
    context.test(name, async (caseContext) => exercise(await copyTemplateWorkspace(caseContext, template), caseContext));
  return { template, checkCopy };
};
