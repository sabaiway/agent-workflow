#!/usr/bin/env node
// stage-write-guard.mjs — docs/ai/specs/kit/stage-write-guard.md

import { spawnSync } from 'node:child_process';
import {
  closeSync, constants as fileConstants, existsSync, fstatSync, lstatSync, openSync, readFileSync, readlinkSync, realpathSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, extname, isAbsolute, join, parse, relative, resolve, sep } from 'node:path';
import { buffer as readStreamBytes } from 'node:stream/consumers';

// generated from agent-workflow-memory/references/scripts/shared/locations.mjs, agent-workflow-kit/tools/stage-render/ (index.mjs, stages.json) and scripts/sync-mirrors/harness-folders.mjs by scripts/sync-mirrors.mjs; do not edit
const DOCS = "docs";
const DOCS_TREE = "docs/ai";
const PLANS = "docs/plans";
const ORCHESTRATION = "docs/ai/orchestration.json";
const STAGE_GUARD_HOOK = ".claude/hooks/stage-write-guard.mjs";
const STAGE_RECORD_BASENAME = "agent-workflow-stage.json";
const SLOT_FILE_NAME = "next-session.json";
const RENDER_LINE = "node <kit>/tools/stage-render/cli.mjs docs/plans/next-session.json";
const STAGE_IDS = ["epic","design-consult","spec-and-plan","waiting-on-approval","tests","code","diff-review","split-modules","split-edits","pause","empty-queue"];
const EMPTY_TEXT = "";
const PARENT_SEGMENT = "..";
const NO_ENTRY_CODE = "ENOENT";
const PATH_BYTES = "buffer";
const PATH_ENCODING = "utf-8";
const CONFIGURATION_FOLDER = ".claude";
const PROJECTS_FOLDER = "projects";
const MEMORY_FOLDER = "memory";
const decodePath = (pathBytes) => new TextDecoder(PATH_ENCODING, { fatal: true, ignoreBOM: true }).decode(pathBytes);
const findNativePath = (path) => decodePath(realpathSync.native(path, PATH_BYTES));
const followSegment = (folder, segment) => {
  if (segment === PARENT_SEGMENT) return { reachedFolder: findNativePath(`${folder}${sep}${segment}`), linkSegments: [] };
  const entryPath = join(folder, segment);
  const entry = lstatSync(entryPath, { throwIfNoEntry: false });
  if (entry === undefined) return { reachedFolder: entryPath, linkSegments: [] };
  if (!entry.isSymbolicLink()) return { reachedFolder: findNativePath(entryPath), linkSegments: [] };
  const linkTarget = decodePath(readlinkSync(entryPath, PATH_BYTES));
  const { root } = parse(linkTarget);
  return { reachedFolder: root === EMPTY_TEXT ? folder : root, linkSegments: linkTarget.slice(root.length).split(sep) };
};
const resolveRealPath = (path) => {
  const wholePath = resolve(path);
  try {
    return findNativePath(wholePath);
  } catch (error) {
    if (error.code !== NO_ENTRY_CODE) throw error;
  }
  const { root } = parse(wholePath);
  const walk = { folder: findNativePath(root), pendingSegments: wholePath.slice(root.length).split(sep).reverse() };
  while (walk.pendingSegments.length) {
    const { reachedFolder, linkSegments } = followSegment(walk.folder, walk.pendingSegments.pop());
    walk.folder = reachedFolder;
    walk.pendingSegments.push(...linkSegments.reverse());
  }
  return walk.folder;
};
const findConfigFolder = (environment, findHomeFolder) => {
  const { CLAUDE_CONFIG_DIR: configuredFolder = EMPTY_TEXT, HOME: homeFolder = EMPTY_TEXT } = environment;
  if (isAbsolute(configuredFolder)) return resolve(configuredFolder);
  return join(isAbsolute(homeFolder) ? homeFolder : findHomeFolder(), CONFIGURATION_FOLDER);
};
const listSegmentsUnder = (folder, path) => {
  const relativePath = relative(folder, path);
  const segments = relativePath.split(sep);
  const [firstSegment] = segments;
  if (relativePath === EMPTY_TEXT || firstSegment === PARENT_SEGMENT || isAbsolute(relativePath)) return undefined;
  return segments;
};
// end of the generated locations

const PATH_FIELDS = Object.freeze({ Write: 'file_path', Edit: 'file_path', MultiEdit: 'file_path', NotebookEdit: 'notebook_path' });
const HOOK_EVENT_NAME = 'PreToolUse';
const DENY = 'deny';
const UTF8 = 'utf8';
const LINE_FEED = '\n';
const START_INDEX = 0;
const LAST_INDEX = -1;

const GIT = 'git';
const GIT_ARGUMENTS = Object.freeze(['rev-parse', '--show-toplevel', '--absolute-git-dir']);
const WORD_SEPARATOR = ' ';
const gitCommand = [GIT, ...GIT_ARGUMENTS].join(WORD_SEPARATOR);
const GIT_STREAMS = Object.freeze(['ignore', 'pipe', 'pipe']);
const GIT_VARIABLE = /^git_/iu;
const UNTRANSLATED_LOCALE = 'C';
const SUCCESS_EXIT = 0;
const GIT_ANSWERED_EXIT = 128;
const NOT_A_REPOSITORY = /^fatal: not a git repository\b/mu;
const NO_WORK_TREE = /^fatal: this operation must be run in a work tree\b/mu;
const GIT_OUTPUT_CEILING = 1024 * 1024;
const GIT_TIMEOUT_MILLISECONDS = 10_000;
const GIT_ANSWER_LINE_COUNT = 3;
const ERROR_OUTPUT_SHOWN = 200;

const RUN_TREE = 'tree';
const RUN_NONE = 'none';
const RUN_FAILED = 'failed';

const RECORD_ABSENT = 'absent';
const RECORD_READ = 'read';
const RECORD_UNREADABLE = 'unreadable';
const RECORD_SCHEMA = 1;
const RECORD_KEYS = Object.freeze(['schema', 'slotFile', 'stage', 'writes']);
const WRITES_ANY = 'any';
const WRITES_AUTHORING = 'authoring';
const LINK_ENTRY = 'a link';
const NO_REGULAR_FILE = 'not a regular file';
const NO_STAGE_RECORD = 'not a stage record of schema 1';
const RECORDED_WRITES = Object.freeze([WRITES_ANY, WRITES_AUTHORING]);
const JSON_STRING = /"(?:[^"\\]|\\.)*"/gu;
const FOLLOWED_BY_COLON = /^\s*:/u;
const openNoLink = fileConstants.O_RDONLY | fileConstants.O_NOFOLLOW | fileConstants.O_NONBLOCK;

const MARKDOWN = '.md';
const JSON_FILE = '.json';
const TEXT_FILE = '.txt';
const DOCS_TREE_EXTENSIONS = Object.freeze([MARKDOWN, JSON_FILE]);
const PLANS_EXTENSIONS = Object.freeze([MARKDOWN, TEXT_FILE]);
const SLOT_FILE = `${PLANS}/${SLOT_FILE_NAME}`;
const PROJECT_SEPARATOR = '/';
const BACKSLASH = '\\';
const RAW_SEGMENT_SEPARATOR = /[\\/]/u;
const CURRENT_SEGMENT = '.';
const NON_CANONICAL_SEGMENTS = Object.freeze([EMPTY_TEXT, CURRENT_SEGMENT, PARENT_SEGMENT]);
const HOST_PLANS_FOLDER = 'plans';
const MEMORY_NOTE_DEPTH = 4;
const HOST_PLAN_DEPTH = 2;

const GUARD_PREFIX = `stage guard (${STAGE_GUARD_HOOK})`;
const RENDER_SENTENCE = `code and tests are written only after the render of an approved plan's tests, code, split-edits or diff-review stage: ${RENDER_LINE}`;
const NO_ABSOLUTE_CWD = 'the payload names no absolute cwd';

const isPlainObject = (candidate) => candidate !== null && typeof candidate === 'object' && !Array.isArray(candidate);
const describeError = (error) => error?.code ?? error?.message ?? String(error);

const findEntry = (path) => {
  try {
    return lstatSync(path);
  } catch (error) {
    if (error.code === NO_ENTRY_CODE) return undefined;
    throw error;
  }
};

const findDeepestExisting = (path) => {
  if (findEntry(path) !== undefined) return path;
  const parent = dirname(path);
  if (parent === path) throw new Error(`${path}: no existing ancestor`);
  return findDeepestExisting(parent);
};

const readRegularText = (path) => {
  const descriptor = openSync(path, openNoLink);
  try {
    if (!fstatSync(descriptor).isFile()) throw new Error(NO_REGULAR_FILE);
    return new TextDecoder(UTF8, { fatal: true, ignoreBOM: true }).decode(readFileSync(descriptor));
  } finally {
    closeSync(descriptor);
  }
};

const composeFailedRun = (failure) => ({ kind: RUN_FAILED, failure });
const composeGitEnvironment = (environment) => ({
  ...Object.fromEntries(Object.entries(environment).filter(([name]) => !GIT_VARIABLE.test(name))),
  LC_ALL: UNTRANSLATED_LOCALE,
});

const readGitAnswer = (folder, answerBytes) => {
  try {
    const lines = decodePath(answerBytes).split(LINE_FEED);
    const [root, gitFolder, lastLine] = lines;
    if (lines.length !== GIT_ANSWER_LINE_COUNT || lastLine !== EMPTY_TEXT || !isAbsolute(root) || !isAbsolute(gitFolder)) {
      return composeFailedRun(`${gitCommand} in ${folder} answered no work tree and git directory`);
    }
    const recordPath = join(findNativePath(gitFolder), STAGE_RECORD_BASENAME);
    return { kind: RUN_TREE, root: findNativePath(root), recordPath };
  } catch (error) {
    return composeFailedRun(`${gitCommand} in ${folder} answered a path without a real path (${describeError(error)})`);
  }
};

const isOutsideWorkTree = (status, errorText) => status === GIT_ANSWERED_EXIT && (NOT_A_REPOSITORY.test(errorText) || NO_WORK_TREE.test(errorText));

const runGit = (folder, environment) => {
  const run = spawnSync(GIT, GIT_ARGUMENTS, {
    cwd: folder, env: composeGitEnvironment(environment), maxBuffer: GIT_OUTPUT_CEILING, timeout: GIT_TIMEOUT_MILLISECONDS,
    stdio: GIT_STREAMS, windowsHide: true,
  });
  if (run.error) return composeFailedRun(`${gitCommand} in ${folder} could not run (${describeError(run.error)})`);
  if (run.signal) return composeFailedRun(`${gitCommand} in ${folder} was killed by ${run.signal}`);
  if (run.status === SUCCESS_EXIT) return readGitAnswer(folder, run.stdout);
  const errorText = run.stderr.toString(UTF8);
  if (isOutsideWorkTree(run.status, errorText)) return { kind: RUN_NONE };
  return composeFailedRun(`${gitCommand} in ${folder} exited ${run.status}: ${errorText.trim().slice(START_INDEX, ERROR_OUTPUT_SHOWN)}`);
};

// A folder whose real path is not found or is no UTF-8 is not the target's, so git runs in both; a run that fails in it is named.
const isSameFolder = (folder, realFolder) => {
  try {
    return findNativePath(folder) === realFolder;
  } catch {
    return false;
  }
};

const listRuns = ({ workingFolder, realTarget }, environment) => {
  const targetFolder = findDeepestExisting(dirname(realTarget));
  const workingRun = runGit(workingFolder, environment);
  return isSameFolder(workingFolder, targetFolder) ? [workingRun] : [workingRun, runGit(targetFolder, environment)];
};

const holdsParentSegment = (rawPath) => rawPath.split(RAW_SEGMENT_SEPARATOR).includes(PARENT_SEGMENT);

// By the contract a failed lookup or a path without a real path only means that the target is no harness document.
const isHarnessDocument = (target, environment) => {
  try {
    const realTarget = resolveRealPath(target);
    if (extname(realTarget) !== MARKDOWN) return false;
    const configFolder = resolveRealPath(findConfigFolder(environment, homedir));
    const segments = listSegmentsUnder(configFolder, realTarget) ?? [];
    const [topFolder, , memoryFolder] = segments;
    return (segments.length === MEMORY_NOTE_DEPTH && topFolder === PROJECTS_FOLDER && memoryFolder === MEMORY_FOLDER)
      || (segments.length === HOST_PLAN_DEPTH && topFolder === HOST_PLANS_FOLDER);
  } catch {
    return false;
  }
};

const isInFolder = (relativePath, folder) => relativePath.startsWith(`${folder}${PROJECT_SEPARATOR}`);
const isCanonicalPath = (relativePath) => relativePath.split(PROJECT_SEPARATOR).every((segment) => !NON_CANONICAL_SEGMENTS.includes(segment));
const isAdmittedDocument = (configuredPath) => typeof configuredPath === 'string' && !configuredPath.includes(BACKSLASH)
  && isCanonicalPath(configuredPath) && isInFolder(configuredPath, DOCS) && extname(configuredPath) === MARKDOWN;

// By the contract a config that cannot be read names no document, so it admits nothing.
const listConfiguredDocuments = (root) => {
  try {
    const flow = JSON.parse(readRegularText(join(root, ORCHESTRATION)))?.flow;
    return isPlainObject(flow) ? [flow.debtQueue, flow.convergenceSummary].filter(isAdmittedDocument) : [];
  } catch {
    return [];
  }
};

const isProjectDocument = (root, realTarget) => {
  const segments = listSegmentsUnder(root, realTarget);
  if (segments === undefined) return false;
  const relativePath = segments.join(PROJECT_SEPARATOR);
  const extension = extname(relativePath);
  if (isInFolder(relativePath, DOCS_TREE) && DOCS_TREE_EXTENSIONS.includes(extension)) return true;
  if (isInFolder(relativePath, PLANS) && PLANS_EXTENSIONS.includes(extension)) return true;
  return relativePath === SLOT_FILE || listConfiguredDocuments(root).includes(relativePath);
};

const readMemberName = (text, match) => {
  const [token] = match;
  return FOLLOWED_BY_COLON.test(text.slice(match.index + token.length)) ? [JSON.parse(token)] : [];
};
const listMemberNames = (text) => [...text.matchAll(JSON_STRING)].flatMap((match) => readMemberName(text, match));

const isRecordShape = (record, text) => isPlainObject(record)
  && listMemberNames(text).sort().join() === RECORD_KEYS.join()
  && record.schema === RECORD_SCHEMA
  && (record.stage === null || STAGE_IDS.includes(record.stage))
  && record.slotFile === SLOT_FILE
  && RECORDED_WRITES.includes(record.writes);

const composeUnreadableRecord = (recordPath, reason) => ({ kind: RECORD_UNREADABLE, recordPath, reason });

const readRecord = (recordPath) => {
  try {
    const entry = findEntry(recordPath);
    if (entry === undefined) return { kind: RECORD_ABSENT };
    if (!entry.isFile()) return composeUnreadableRecord(recordPath, entry.isSymbolicLink() ? LINK_ENTRY : NO_REGULAR_FILE);
    const text = readRegularText(recordPath);
    const record = JSON.parse(text);
    return isRecordShape(record, text) ? { kind: RECORD_READ, record } : composeUnreadableRecord(recordPath, NO_STAGE_RECORD);
  } catch (error) {
    return composeUnreadableRecord(recordPath, describeError(error));
  }
};

const readRecords = (runs) => {
  const recordPaths = runs.filter(({ kind }) => kind === RUN_TREE).map(({ recordPath }) => recordPath);
  return [...new Set(recordPaths)].map(readRecord);
};

const composeStageCause = ({ stage, slotFile }) => (stage === null
  ? `the last render recorded no stage for slot file ${slotFile}, which writes only authoring documents`
  : `the recorded stage ${stage} (slot file ${slotFile}) writes only authoring documents`);
const composeJudgeCause = (failure) => `the guard could not judge the write (${failure})`;

const allowsEveryWrite = ({ kind, record }) => kind === RECORD_ABSENT || (kind === RECORD_READ && record.writes === WRITES_ANY);
const composeRecordCause = ({ kind, record, recordPath, reason }) => (kind === RECORD_UNREADABLE
  ? `the stage record ${recordPath} cannot be read (${reason})`
  : composeStageCause(record));

const judgeTarget = ({ rawPath, workingFolder, target }, environment) => {
  const realTarget = resolveRealPath(target);
  const runs = listRuns({ workingFolder, realTarget }, environment);
  const failedRun = runs.find(({ kind }) => kind === RUN_FAILED);
  if (failedRun !== undefined) return failedRun.failure;
  const strictRecord = readRecords(runs).find((record) => !allowsEveryWrite(record));
  if (strictRecord === undefined) return undefined;
  const landingRun = runs.at(LAST_INDEX);
  const isAuthoring = !holdsParentSegment(rawPath) && landingRun.kind === RUN_TREE && isProjectDocument(landingRun.root, realTarget);
  return isAuthoring ? undefined : composeRecordCause(strictRecord);
};

const findRefusalCause = (request, environment) => {
  if (request.workingFolder === undefined) return composeJudgeCause(NO_ABSOLUTE_CWD);
  try {
    return judgeTarget(request, environment);
  } catch (error) {
    return composeJudgeCause(describeError(error));
  }
};

const findTarget = (rawPath, workingFolder) => {
  if (isAbsolute(rawPath)) return resolve(rawPath);
  return workingFolder === undefined ? undefined : resolve(workingFolder, rawPath);
};

const findRefusal = ({ rawPath, cwd }, environment) => {
  const workingFolder = typeof cwd === 'string' && isAbsolute(cwd) ? cwd : undefined;
  const target = findTarget(rawPath, workingFolder);
  if (target !== undefined && !holdsParentSegment(rawPath) && isHarnessDocument(target, environment)) return undefined;
  const cause = findRefusalCause({ rawPath, workingFolder, target }, environment);
  return cause === undefined ? undefined : `${GUARD_PREFIX}: ${target ?? rawPath} is refused: ${cause}; ${RENDER_SENTENCE}`;
};

const parseRequest = (payloadText) => {
  const payload = JSON.parse(payloadText);
  if (!isPlainObject(payload) || !Object.keys(PATH_FIELDS).includes(payload.tool_name) || !isPlainObject(payload.tool_input)) return undefined;
  const rawPath = payload.tool_input[PATH_FIELDS[payload.tool_name]];
  return typeof rawPath === 'string' && rawPath !== EMPTY_TEXT ? { rawPath, cwd: payload.cwd } : undefined;
};

// By the contract a payload that cannot be read is no decision.
const readRequest = async () => {
  try {
    const payloadBytes = await readStreamBytes(process.stdin);
    return parseRequest(payloadBytes.toString(UTF8));
  } catch {
    return undefined;
  }
};

const formatDeny = (reason) => JSON.stringify({
  hookSpecificOutput: { hookEventName: HOOK_EVENT_NAME, permissionDecision: DENY, permissionDecisionReason: reason },
});

const runHook = async () => {
  const request = await readRequest();
  const refusal = request === undefined ? undefined : findRefusal(request, process.env);
  if (refusal !== undefined) process.stdout.write(`${formatDeny(refusal)}${LINE_FEED}`);
};

// Node 23, 24.0 and 24.1 have no import.meta.main; there an entry path given to an evaluated text is no program.
const isProgramByPath = ([, entryPath]) => process._eval === undefined && entryPath !== undefined && existsSync(entryPath) && realpathSync(entryPath) === realpathSync(import.meta.filename);

if (import.meta.main ?? isProgramByPath(process.argv)) await runHook();
