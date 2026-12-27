import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeRepository, realGit, skipWithoutGit } from '../../../scripts/testing/hostile-git/index.mjs';
import { EMPTY_TEXT, SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import {
  DENIED_ACCESS, GIT_COMMAND, GIT_DIRECTORY, NO_PERMISSIONS, makeTemporaryDirectory, skipWhereRootReads,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { writeFixtureJson, writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { hermeticGitEnv } from '../git-env.mjs';
import { shellQuoteArg } from '../repo-lex.mjs';
import { composeStageRecord, loadStages } from '../stage-render/index.mjs';

const HOOK_EVENT = 'PreToolUse';
const DENIED_DECISION = 'deny';
const SESSION = 'session';
const HOOK_LOCATION = '.claude/hooks/stage-write-guard.mjs';
const RECORD_BASENAME = 'agent-workflow-stage.json';
const SLOT_FILE_NAME = 'next-session.json';
const SLOT_FILE = 'docs/plans/next-session.json';
const RENDER_SENTENCE = 'code and tests are written only after the render of an approved plan\'s tests, code, split-edits or diff-review stage: node <kit>/tools/stage-render/cli.mjs docs/plans/next-session.json';
const NO_CODE_STAGE = 'spec-and-plan';
const NULL_STAGE_CAUSE = 'the last render recorded no stage for slot file docs/plans/next-session.json, which writes only authoring documents';
const DENIED_READ_CAUSE = 'EACCES';
const NOT_A_DIRECTORY_CAUSE = 'ENOTDIR';
const SHAPE_CAUSE = 'not a stage record of schema 1';
const NO_CWD_FAILURE = 'the guard could not judge the write (the payload names no absolute cwd)';
const NOT_A_DIRECTORY_FAILURE = 'the guard could not judge the write (ENOTDIR)';
const CODE_STAGE = 'code';
const DECOY_STAGE = 'epic';
const AUTHORING = 'authoring';
const ANY = 'any';
const RECORD_SCHEMA = 1;

const CODE = 'tools/x.mjs';
const PLAN_TEST = 'docs/plans/x.test.mjs';
const PLAN = 'docs/plans/p.md';
const CONTRACT = 'docs/ai/specs/kit/x.md';
const NOTEBOOK = 'notebooks/n.ipynb';
const PLANS_DIRECTORY = 'docs/plans';
const DOTTED_PLAN = 'docs/plans/../plans/p.md';
const PLAN_NAME = 'p.md';
const CODE_NAME = 'x.mjs';
const LEAF_LINK = 'docs/plans/alias.md';
const DIRECTORY_LINK = 'docs/plans/code-dir';
const DOCUMENT_LINK = 'docs/plans/spec-alias.md';
const PLAN_LIKE_LINK = 'docs/plans/new-alias.md';
const CODE_LIKE_LINK = 'tools/new-alias.mjs';
const OTHER_SLOT_FILE = 'docs/plans/other-session.json';
const ORCHESTRATION = 'docs/ai/orchestration.json';
const DEBT_QUEUE = 'docs/debt.md';
const CONVERGENCE_SUMMARY = 'docs/convergence.md';
const FLOW = Object.freeze({ debtQueue: DEBT_QUEUE, convergenceSummary: CONVERGENCE_SUMMARY });
const RENAMED_DEBT_QUEUE = 'docs/owed.md';
const CODE_DEBT_QUEUE = 'docs/debt.mjs';
const AUTHORING_DOCUMENTS = Object.freeze([
  PLAN, CONTRACT, 'docs/ai/epics/E.md', 'docs/plans/queue.md', SLOT_FILE, 'docs/plans/p-essence.txt', DEBT_QUEUE, CONVERGENCE_SUMMARY,
]);
const WRITE_TOOL = 'Write';
const EDIT_TOOL = 'Edit';
const MULTIPLE_EDIT_TOOL = 'MultiEdit';
const NOTEBOOK_TOOL = 'NotebookEdit';
const EVALUATED_MODULE_FLAGS = Object.freeze(['--input-type=module', '--eval']);
const OTHER_TOOLS = Object.freeze(['Bash', 'Read']);
const TOOL_ROWS = Object.freeze([
  Object.freeze({ tool: WRITE_TOOL, path: CODE }),
  Object.freeze({ tool: EDIT_TOOL, path: PLAN_TEST }),
  Object.freeze({ tool: MULTIPLE_EDIT_TOOL, path: 'tools/y.mjs' }),
  Object.freeze({ tool: NOTEBOOK_TOOL, path: NOTEBOOK }),
]);
const ANY_ROWS = Object.freeze([
  Object.freeze({ tool: WRITE_TOOL, path: CODE }),
  Object.freeze({ tool: WRITE_TOOL, path: PLAN_TEST }),
  Object.freeze({ tool: WRITE_TOOL, path: PLAN }),
  Object.freeze({ tool: NOTEBOOK_TOOL, path: NOTEBOOK }),
]);

const REPOSITORY_LABEL = 'stage-guard';
const DECOY_DIRECTORY = 'decoy';
const OUTSIDE_DIRECTORY = 'outside';
const LINKED_TREE_DIRECTORY = 'linked';
const NESTED_DIRECTORY = 'nested';
const ENTRY_LINK = 'entry';
const undecodableName = Buffer.from([0xff]);
const ENTRY_LINK_TEXT = `${LINKED_TREE_DIRECTORY}/../${DECOY_DIRECTORY}`;
const CONFIG_DIRECTORY = 'config';
const LINKED_CONFIG_DIRECTORY = 'config-link';
const DEFAULT_CONFIG_DIRECTORY = '.claude';
const ABSENT_DIRECTORY = 'gone';
const RELATIVE_DIRECTORY = 'relative';
const TRANSCRIPT_FILE = 'transcript.jsonl';
const WORK_TREE_ARGUMENTS = Object.freeze(['worktree', 'add', '--detach']);
const SHIM_DIRECTORY = 'shim';
const MEMORY_NOTE = 'projects/-work-project/memory/note.md';
const MEMORY_CODE = 'projects/-work-project/memory/x.mjs';
const NESTED_MEMORY_NOTE = 'projects/-work-project/memory/topic/note.md';
const DOTTED_MEMORY_NOTE = 'projects/-work-project/memory/../memory/note.md';
const HOST_PLAN = 'plans/plan.md';
const NESTED_HOST_PLAN = 'plans/topic/plan.md';
const RECURSIVE_OPTIONS = Object.freeze({ recursive: true });

const SHELL_HEADER = '#!/bin/sh';
const EXECUTABLE_MODE = 0o755;
const NOT_EXECUTABLE_MODE = 0o644;
const GIT_RUN = 'git rev-parse --show-toplevel --absolute-git-dir in';
const ABSENT_FAILURE = 'could not run (ENOENT)';
const NO_ANSWER_FAILURE = 'answered no work tree and git directory';
const FAILED_RUNS = Object.freeze([
  Object.freeze({ name: 'is killed', script: 'kill -KILL $$', failure: 'was killed by SIGKILL' }),
  Object.freeze({ name: 'cannot execute', script: 'exit 0', mode: NOT_EXECUTABLE_MODE, failure: 'could not run (EACCES)' }),
  Object.freeze({
    name: 'exits 128 with another wording', script: 'echo "fatal: something else entirely" >&2; exit 128',
    failure: 'exited 128: fatal: something else entirely',
  }),
  Object.freeze({ name: 'exits 1', script: 'echo "fatal: broken" >&2; exit 1', failure: 'exited 1: fatal: broken' }),
  Object.freeze({ name: 'answers nothing', script: 'exit 0', failure: NO_ANSWER_FAILURE }),
  Object.freeze({ name: 'answers garbage', script: 'echo garbage', failure: NO_ANSWER_FAILURE }),
  Object.freeze({
    name: 'answers paths without a real path', script: 'printf \'%s\\n%s\\n\' "$HOME/no-root" "$HOME/no-git-dir"',
    failure: 'answered a path without a real path (ENOENT)',
  }),
  Object.freeze({
    name: 'answers a path that is no UTF-8', script: 'printf \'%s/\\377\\n%s\\n\' "$HOME" "$HOME"',
    failure: 'answered a path without a real path (ERR_ENCODING_INVALID_ENCODED_DATA)',
  }),
]);
const TRANSLATED_REFUSAL = 'if [ "$LC_ALL" != C ]; then echo "fatal: [translated] no repository here" >&2; exit 128; fi';
const FOREIGN_LOCALE = 'xx_XX.UTF-8';

const TRUNCATED_RECORD = '{ "schema": 1, ';
const REPEATED_KEY_RECORD = `{"schema":1,"stage":"code","slotFile":"${SLOT_FILE}","writes":"authoring","writes":"any"}`;
const ESCAPED_REPEATED_KEY_RECORD = `{"schema":1,"stage":"code","slotFile":"${SLOT_FILE}","writes":"authoring","wri\\u0074es":"any"}`;
const UNREADABLE_PAYLOAD = 'not json';
const CONTENT = 'x';
const REPLACEMENT = Object.freeze({ old_string: 'a', new_string: 'b' });
const NUMERIC_PATH = 42;

const STATIC_SPECIFIER = /^\s*(?:import|export)\b[^'"]*?\bfrom\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gmu;
const DYNAMIC_IMPORT = /\bimport\s*\(\s*([^)]*)\)/gu;
const NODE_SPECIFIER = /^node:/u;
const NODE_LITERAL = /^['"]node:[^'"]+['"]$/u;
const GENERATED_REGION = /^\/\/ generated from [^\n]*\n([\s\S]*?)^\/\/ end of the generated locations$/mu;
const GENERATED_CONSTANT = /^const ([A-Z_]+) = (.+);$/gmu;

const hookPath = fileURLToPath(new URL('../../references/hooks/stage-write-guard.mjs', import.meta.url));
const stageIds = Object.keys(loadStages(readFileSync(new URL('../stage-render/stages.json', import.meta.url), TEXT_ENCODING)).stages);

const toolInputs = {
  Write: (path) => ({ file_path: path, content: CONTENT }),
  Edit: (path) => ({ file_path: path, ...REPLACEMENT }),
  MultiEdit: (path) => ({ file_path: path, edits: [{ ...REPLACEMENT }] }),
  NotebookEdit: (path) => ({ notebook_path: path, new_source: CONTENT }),
  Bash: (path) => ({ command: `touch ${path}` }),
  Read: (path) => ({ file_path: path }),
};

const locateRecord = (directory) => join(directory, GIT_DIRECTORY, RECORD_BASENAME);
const composeRecord = (changes = {}) => JSON.stringify({
  schema: RECORD_SCHEMA, stage: NO_CODE_STAGE, slotFile: SLOT_FILE, writes: AUTHORING, ...changes,
});
const composeSpacedRecord = (writes) =>
  `{\n\t"writes" : "${writes}",\r\n  "slotFile":"${SLOT_FILE}", "stage": "code",  "\\u0073chema": 1 }\n`;
const composeAnyRecord = (changes = {}) => composeRecord({ stage: CODE_STAGE, writes: ANY, ...changes });

const fillBase = ({ home, directory }) => {
  writeFixtureJson(directory, { relativePath: ORCHESTRATION, document: { flow: FLOW } });
  const decoy = join(home, DECOY_DIRECTORY);
  cpSync(directory, decoy, RECURSIVE_OPTIONS);
  writeFileSync(locateRecord(decoy), composeRecord({ stage: DECOY_STAGE }));
  mkdirSync(join(home, OUTSIDE_DIRECTORY));
  mkdirSync(join(home, CONFIG_DIRECTORY, dirname(MEMORY_NOTE)), RECURSIVE_OPTIONS);
  mkdirSync(join(home, CONFIG_DIRECTORY, dirname(HOST_PLAN)));
};

const copyWorld = (context, base) => {
  const home = makeTemporaryDirectory(context);
  cpSync(base.home, home, RECURSIVE_OPTIONS);
  const directory = join(home, basename(base.directory));
  const config = join(home, CONFIG_DIRECTORY);
  const locate = (relativePath) => join(directory, relativePath);
  return {
    home, directory, config, locate, outside: join(home, OUTSIDE_DIRECTORY),
    code: locate(CODE), plan: locate(PLAN), memoryNote: join(config, MEMORY_NOTE), recordPath: locateRecord(directory),
    environment: {
      ...hermeticGitEnv(base.environment, home), CLAUDE_PROJECT_DIR: join(home, DECOY_DIRECTORY), CLAUDE_CONFIG_DIR: config,
    },
  };
};

const writeGitShim = (world, { script, mode = EXECUTABLE_MODE }) => {
  const directory = join(world.home, SHIM_DIRECTORY);
  mkdirSync(directory);
  writeFileSync(join(directory, GIT_COMMAND), `${SHELL_HEADER}\n${script}\n`, { mode });
  return { PATH: directory };
};

const composePayload = (world, { tool = WRITE_TOOL, target, toolInput = toolInputs[tool](target), cwd = world.directory }) => JSON.stringify({
  session_id: SESSION, transcript_path: join(world.outside, TRANSCRIPT_FILE), cwd,
  hook_event_name: HOOK_EVENT, tool_name: tool, tool_input: toolInput,
});

const runGuard = (world, call) => {
  const { input = composePayload(world, call), environment = {} } = call;
  const run = spawnSync(process.execPath, [hookPath], {
    input, cwd: world.outside, env: { ...world.environment, ...environment }, encoding: TEXT_ENCODING,
  });
  assert.deepEqual({ status: run.status, stderr: run.stderr }, { status: SUCCESS_EXIT, stderr: EMPTY_TEXT });
  return run.stdout === EMPTY_TEXT ? undefined : JSON.parse(run.stdout);
};

const composeDeny = (target, cause) => ({
  hookSpecificOutput: {
    hookEventName: HOOK_EVENT,
    permissionDecision: DENIED_DECISION,
    permissionDecisionReason: `stage guard (${HOOK_LOCATION}): ${target} is refused: ${cause}; ${RENDER_SENTENCE}`,
  },
});
const composeStageCause = (stage) => (stage === null
  ? NULL_STAGE_CAUSE
  : `the recorded stage ${stage} (slot file ${SLOT_FILE}) writes only authoring documents`);
const noCodeCause = composeStageCause(NO_CODE_STAGE);
const decoyCause = composeStageCause(DECOY_STAGE);
const composeRecordCause = (recordPath, cause) => `the stage record ${recordPath} cannot be read (${cause})`;

const readParseFailure = (text) => {
  try {
    JSON.parse(text);
  } catch (error) {
    return error.message;
  }
  throw new Error(`expected no JSON in ${text}`);
};

const layText = (text) => (recordPath) => writeFileSync(recordPath, text);
const layLinkedRecord = (recordPath) => {
  const elsewhere = `${recordPath}.elsewhere`;
  writeFileSync(elsewhere, composeAnyRecord());
  symlinkSync(elsewhere, recordPath);
};
const malformedRecords = [
  { state: 'a link', cause: 'a link', lay: layLinkedRecord },
  { state: 'a directory', cause: 'not a regular file', lay: (recordPath) => mkdirSync(recordPath) },
  { state: 'not JSON', cause: readParseFailure(TRUNCATED_RECORD), lay: layText(TRUNCATED_RECORD) },
  { state: 'holding an extra key', cause: SHAPE_CAUSE, lay: layText(composeAnyRecord({ extra: true })) },
  { state: 'of schema 2', cause: SHAPE_CAUSE, lay: layText(composeAnyRecord({ schema: 2 })) },
  { state: 'of other writes', cause: SHAPE_CAUSE, lay: layText(composeRecord({ writes: 'other' })) },
  { state: 'holding a key twice', cause: SHAPE_CAUSE, lay: layText(REPEATED_KEY_RECORD) },
  { state: 'holding an escaped key twice', cause: SHAPE_CAUSE, lay: layText(ESCAPED_REPEATED_KEY_RECORD) },
  { state: 'of an unknown stage', cause: SHAPE_CAUSE, lay: layText(composeAnyRecord({ stage: 'bogus' })) },
  { state: 'naming another slot file', cause: SHAPE_CAUSE, lay: layText(composeAnyRecord({ slotFile: OTHER_SLOT_FILE })) },
];

describe('the stage write guard judges each write by the recorded stage', { skip: skipWithoutGit }, () => {
  const base = makeRepository(REPOSITORY_LABEL);
  after(base.remove);
  fillBase(base);
  const makeWorld = (context) => copyWorld(context, base);
  const makeRecordedWorld = (context, record) => {
    const world = makeWorld(context);
    writeFileSync(world.recordPath, record);
    return world;
  };

  describe('spec:stage-write-guard/S1 the decision table', () => {
    it('spec:stage-write-guard/S4 a no-code record denies a code path and a test path under docs/plans through each write tool, the deny object whole', (context) => {
      const world = makeRecordedWorld(context, composeRecord());
      for (const { tool, path } of TOOL_ROWS) {
        const target = world.locate(path);
        assert.deepEqual(runGuard(world, { tool, target }), composeDeny(target, noCodeCause), tool);
      }
    });

    it('a no-code record passes every authoring document', (context) => {
      const world = makeRecordedWorld(context, composeRecord());
      const targets = [...AUTHORING_DOCUMENTS.map(world.locate), world.memoryNote, join(world.config, HOST_PLAN)];
      for (const target of targets) assert.equal(runGuard(world, { target }), undefined, target);
    });

    it('a no-code record denies what only resembles an authoring document: code beside a memory note, a .json that is not the slot file, a note one folder below the memory folder, a host plan one folder below plans', (context) => {
      const world = makeRecordedWorld(context, composeRecord());
      const harnessTargets = [MEMORY_CODE, NESTED_MEMORY_NOTE, NESTED_HOST_PLAN].map((relativePath) => join(world.config, relativePath));
      for (const target of [...harnessTargets, world.locate(OTHER_SLOT_FILE)]) {
        assert.deepEqual(runGuard(world, { target }), composeDeny(target, noCodeCause), target);
      }
    });

    it('the debt queue is the one the config names, and a configured .mjs path admits nothing', (context) => {
      const world = makeRecordedWorld(context, composeRecord());
      const configureDebtQueue = (debtQueue) => writeFixtureJson(world.directory, {
        relativePath: ORCHESTRATION, document: { flow: { ...FLOW, debtQueue } },
      });
      const formerQueue = world.locate(DEBT_QUEUE);
      const codeQueue = world.locate(CODE_DEBT_QUEUE);
      configureDebtQueue(RENAMED_DEBT_QUEUE);
      assert.equal(runGuard(world, { target: world.locate(RENAMED_DEBT_QUEUE) }), undefined);
      assert.deepEqual(runGuard(world, { target: formerQueue }), composeDeny(formerQueue, noCodeCause));
      configureDebtQueue(CODE_DEBT_QUEUE);
      assert.deepEqual(runGuard(world, { target: codeQueue }), composeDeny(codeQueue, noCodeCause));
    });

    it('an any record passes every path', (context) => {
      const world = makeRecordedWorld(context, composeAnyRecord());
      for (const { tool, path } of ANY_ROWS) {
        assert.equal(runGuard(world, { tool, target: world.locate(path) }), undefined, `${tool} ${path}`);
      }
    });
  });

  describe('spec:stage-write-guard/S2 the record as it lies', () => {
    for (const { state, cause, lay } of malformedRecords) {
      it(`a record that is ${state} denies a code target naming the record`, (context) => {
        const world = makeWorld(context);
        lay(world.recordPath);
        assert.deepEqual(runGuard(world, { target: world.code }), composeDeny(world.code, composeRecordCause(world.recordPath, cause)));
      });
    }

    it('a malformed record passes the authoring documents, the slot file that a new render needs among them', (context) => {
      const world = makeWorld(context);
      layLinkedRecord(world.recordPath);
      for (const target of [world.plan, world.locate(SLOT_FILE), world.memoryNote]) {
        assert.equal(runGuard(world, { target }), undefined, target);
      }
    });

    it('a record with no read permission denies a code target', (context) => {
      if (skipWhereRootReads(context, { access: DENIED_ACCESS })) return;
      const world = makeRecordedWorld(context, composeAnyRecord());
      chmodSync(world.recordPath, NO_PERMISSIONS);
      assert.deepEqual(runGuard(world, { target: world.code }), composeDeny(world.code, composeRecordCause(world.recordPath, DENIED_READ_CAUSE)));
    });

    it('a record whose lstat fails other than by no entry denies a code target', (context) => {
      const world = makeWorld(context);
      const fileAsGitDirectory = world.locate(ORCHESTRATION);
      const environment = writeGitShim(world, {
        script: `printf '%s\\n%s\\n' ${shellQuoteArg(world.directory)} ${shellQuoteArg(fileAsGitDirectory)}`,
      });
      const cause = composeRecordCause(join(fileAsGitDirectory, RECORD_BASENAME), NOT_A_DIRECTORY_CAUSE);
      assert.deepEqual(runGuard(world, { target: world.code, environment }), composeDeny(world.code, cause));
    });

    it('a record of that shape in any spacing, key order or key escaping decides by its writes', (context) => {
      const world = makeRecordedWorld(context, composeSpacedRecord(ANY));
      assert.equal(runGuard(world, { target: world.code }), undefined);
      writeFileSync(world.recordPath, composeSpacedRecord(AUTHORING));
      assert.deepEqual(runGuard(world, { target: world.code }), composeDeny(world.code, composeStageCause(CODE_STAGE)));
    });

    for (const stage of [null, ...stageIds]) {
      it(`the record the renderer composes for the stage ${stage} passes a code target under any and denies it under authoring`, (context) => {
        const world = makeRecordedWorld(context, composeStageRecord({ stage, writes: ANY }));
        assert.equal(runGuard(world, { target: world.code }), undefined);
        writeFileSync(world.recordPath, composeStageRecord({ stage, writes: AUTHORING }));
        assert.deepEqual(runGuard(world, { target: world.code }), composeDeny(world.code, composeStageCause(stage)));
      });
    }
  });

  describe('spec:stage-write-guard/S3 the path judged at its real place', () => {
    it('a relative target resolves against the payload cwd, never the process cwd', (context) => {
      const world = makeRecordedWorld(context, composeRecord());
      const cwd = world.locate(PLANS_DIRECTORY);
      mkdirSync(cwd, RECURSIVE_OPTIONS);
      assert.equal(runGuard(world, { target: PLAN_NAME, cwd }), undefined);
      assert.deepEqual(runGuard(world, { target: CODE_NAME, cwd }), composeDeny(join(cwd, CODE_NAME), noCodeCause));
    });

    it('a link into code is denied and a link between two authoring documents passes', (context) => {
      const world = makeRecordedWorld(context, composeRecord());
      for (const relativePath of [CODE, CONTRACT]) writeFixtureText(world.directory, { relativePath, text: EMPTY_TEXT });
      mkdirSync(world.locate(PLANS_DIRECTORY), RECURSIVE_OPTIONS);
      const codeLink = world.locate(LEAF_LINK);
      const codeDirectoryLink = world.locate(DIRECTORY_LINK);
      const documentLink = world.locate(DOCUMENT_LINK);
      symlinkSync(world.code, codeLink);
      symlinkSync(dirname(world.code), codeDirectoryLink);
      symlinkSync(world.locate(CONTRACT), documentLink);
      for (const target of [codeLink, join(codeDirectoryLink, PLAN_NAME)]) {
        assert.deepEqual(runGuard(world, { target }), composeDeny(target, noCodeCause), target);
      }
      assert.equal(runGuard(world, { target: documentLink }), undefined);
    });

    it('a link to a file not yet written is judged where it points', (context) => {
      const world = makeRecordedWorld(context, composeRecord());
      const planLikeLink = world.locate(PLAN_LIKE_LINK);
      const codeLikeLink = world.locate(CODE_LIKE_LINK);
      for (const link of [planLikeLink, codeLikeLink]) mkdirSync(dirname(link), RECURSIVE_OPTIONS);
      symlinkSync(world.code, planLikeLink);
      symlinkSync(world.plan, codeLikeLink);
      assert.deepEqual(runGuard(world, { target: planLikeLink }), composeDeny(planLikeLink, noCodeCause));
      assert.equal(runGuard(world, { target: codeLikeLink }), undefined);
    });

    it('a tool_input path holding a .. segment is never an authoring document', (context) => {
      const world = makeRecordedWorld(context, composeRecord());
      assert.deepEqual(runGuard(world, { target: `${world.directory}/${DOTTED_PLAN}` }), composeDeny(world.plan, noCodeCause));
      assert.deepEqual(runGuard(world, { target: `${world.config}/${DOTTED_MEMORY_NOTE}` }), composeDeny(world.memoryNote, noCodeCause));
    });

    it('a memory note under a linked configuration directory passes', (context) => {
      const world = makeRecordedWorld(context, composeRecord());
      const linkedConfig = join(world.home, LINKED_CONFIG_DIRECTORY);
      const defaultConfig = join(world.home, DEFAULT_CONFIG_DIRECTORY);
      symlinkSync(world.config, linkedConfig);
      assert.equal(runGuard(world, { target: world.memoryNote, environment: { CLAUDE_CONFIG_DIR: linkedConfig } }), undefined);
      symlinkSync(world.config, defaultConfig);
      assert.equal(runGuard(world, { target: join(defaultConfig, MEMORY_NOTE), environment: { CLAUDE_CONFIG_DIR: undefined } }), undefined);
    });
  });

  describe('spec:stage-write-guard/S5 the call rows come first', () => {
    it('a git absent from PATH denies a code target and a plan naming the failure and passes a memory note, with no record present', (context) => {
      const world = makeWorld(context);
      const environment = { PATH: world.outside };
      for (const target of [world.code, world.plan]) {
        assert.deepEqual(runGuard(world, { target, environment }), composeDeny(target, `${GIT_RUN} ${world.directory} ${ABSENT_FAILURE}`), target);
      }
      assert.equal(runGuard(world, { target: world.memoryNote, environment }), undefined);
    });

    for (const { name, failure, ...shim } of FAILED_RUNS) {
      it(`a git that ${name} denies a code target naming the failure`, (context) => {
        const world = makeWorld(context);
        const environment = writeGitShim(world, shim);
        assert.deepEqual(runGuard(world, { target: world.code, environment }), composeDeny(world.code, `${GIT_RUN} ${world.directory} ${failure}`));
      });
    }

    it('a payload cwd that does not exist is a failed run, whatever the run of the target answers', (context) => {
      const world = makeWorld(context);
      const cwd = join(world.home, ABSENT_DIRECTORY);
      assert.deepEqual(runGuard(world, { target: world.code, cwd }), composeDeny(world.code, `${GIT_RUN} ${cwd} ${ABSENT_FAILURE}`));
      assert.equal(runGuard(world, { target: world.memoryNote, cwd }), undefined);
    });

    it('an internal error on a recognized write denies a code target and a plan naming it and passes a memory note', (context) => {
      const world = makeWorld(context);
      const targetUnderFile = join(world.locate(ORCHESTRATION), CODE_NAME);
      assert.deepEqual(runGuard(world, { target: CODE, cwd: null }), composeDeny(CODE, NO_CWD_FAILURE));
      for (const target of [world.code, world.plan]) {
        assert.deepEqual(runGuard(world, { target, cwd: RELATIVE_DIRECTORY }), composeDeny(target, NO_CWD_FAILURE), target);
      }
      assert.equal(runGuard(world, { target: world.memoryNote, cwd: RELATIVE_DIRECTORY }), undefined);
      assert.deepEqual(runGuard(world, { target: targetUnderFile }), composeDeny(targetUnderFile, NOT_A_DIRECTORY_FAILURE));
    });

    it('a cwd and a target in no work tree, and no present record file, give no decision', (context) => {
      const world = makeWorld(context);
      assert.equal(runGuard(world, { target: join(world.outside, CODE_NAME), cwd: world.outside }), undefined, 'no work tree');
      assert.equal(runGuard(world, { target: world.code }), undefined, 'no present record');
    });

    it('a write that leaves the recorded tree or enters it from elsewhere is judged by that tree\'s record', (context) => {
      const world = makeRecordedWorld(context, composeRecord());
      const linkedTree = join(world.home, LINKED_TREE_DIRECTORY);
      base.checkGit([...WORK_TREE_ARGUMENTS, linkedTree], { workingDirectory: world.directory, environment: world.environment });
      const calls = [
        { target: world.code, cwd: world.outside },
        { target: join(linkedTree, CODE) },
        { target: join(world.outside, CODE_NAME) },
      ];
      for (const call of calls) assert.deepEqual(runGuard(world, call), composeDeny(call.target, noCodeCause), call.target);
      writeFileSync(world.recordPath, composeAnyRecord());
      for (const call of calls) assert.equal(runGuard(world, call), undefined, call.target);
    });

    it('a cwd link that goes up through another link is the tree the system enters, not the target\'s recorded tree its text names, whose record still denies', (context) => {
      const world = makeWorld(context);
      cpSync(world.directory, join(world.outside, DECOY_DIRECTORY), RECURSIVE_OPTIONS);
      mkdirSync(join(world.outside, NESTED_DIRECTORY));
      symlinkSync(join(world.outside, NESTED_DIRECTORY), join(world.home, LINKED_TREE_DIRECTORY));
      const cwd = join(world.home, ENTRY_LINK);
      symlinkSync(ENTRY_LINK_TEXT, cwd);
      const target = join(world.home, DECOY_DIRECTORY, CODE);
      assert.deepEqual(runGuard(world, { target, cwd }), composeDeny(target, decoyCause));
    });

    it('a cwd link to a folder whose name is no UTF-8 is judged by the record of its tree, not denied for the name alone', (context) => {
      const world = makeWorld(context);
      const undecodableFolder = Buffer.concat([Buffer.from(`${world.directory}/`), undecodableName]);
      mkdirSync(undecodableFolder);
      const cwd = join(world.home, ENTRY_LINK);
      symlinkSync(undecodableFolder, cwd);
      assert.equal(runGuard(world, { target: world.code, cwd }), undefined);
      writeFileSync(world.recordPath, composeRecord());
      assert.deepEqual(runGuard(world, { target: world.code, cwd }), composeDeny(world.code, noCodeCause));
    });

    it('a run under a translated locale is read through LC_ALL=C', (context) => {
      const world = makeWorld(context);
      const environment = {
        ...writeGitShim(world, { script: `${TRANSLATED_REFUSAL}\nexec ${shellQuoteArg(realGit)} "$@"` }),
        LC_ALL: FOREIGN_LOCALE, LANG: FOREIGN_LOCALE,
      };
      assert.equal(runGuard(world, { target: join(world.outside, CODE_NAME), cwd: world.outside, environment }), undefined);
      writeFileSync(world.recordPath, composeRecord());
      assert.deepEqual(runGuard(world, { target: world.code, environment }), composeDeny(world.code, noCodeCause));
    });

    it('another tool, a list that holds a tool\'s name and is not taken for that name, a missing or non-string path field and an unreadable payload give no decision', (context) => {
      const world = makeRecordedWorld(context, composeRecord());
      const calls = [
        ...OTHER_TOOLS.map((tool) => ({ tool, target: world.code })),
        { tool: [WRITE_TOOL], toolInput: toolInputs[WRITE_TOOL](world.code) },
        { toolInput: { content: CONTENT } },
        { toolInput: { file_path: NUMERIC_PATH, content: CONTENT } },
        { tool: NOTEBOOK_TOOL, toolInput: { file_path: world.locate(NOTEBOOK), new_source: CONTENT } },
        { input: UNREADABLE_PAYLOAD },
      ];
      for (const call of calls) assert.equal(runGuard(world, call), undefined, JSON.stringify(call));
    });
  });
});

describe('spec:stage-write-guard/S6 the hook is self-contained', () => {
  const source = readFileSync(hookPath, TEXT_ENCODING);

  it('every import of its source names a node: module', () => {
    const specifiers = [...source.matchAll(STATIC_SPECIFIER)].map(([, bound, bare]) => bound ?? bare);
    const dynamicArguments = [...source.matchAll(DYNAMIC_IMPORT)].map(([, argument]) => argument.trim());
    assert.ok(specifiers.length > 0, 'the scan finds the imports of the hook');
    assert.deepEqual(specifiers.filter((specifier) => !NODE_SPECIFIER.test(specifier)), []);
    assert.deepEqual(dynamicArguments.filter((argument) => !NODE_LITERAL.test(argument)), []);
  });

  it('imported by an evaluated text that names the hook\'s own path as its first argument, it does not run', (context) => {
    const folder = makeTemporaryDirectory(context);
    const world = { directory: join(folder, ABSENT_DIRECTORY), outside: folder };
    const program = `await import(${JSON.stringify(pathToFileURL(hookPath).href)});`;
    const { status, stdout, stderr } = spawnSync(process.execPath, [...EVALUATED_MODULE_FLAGS, program, hookPath], {
      input: composePayload(world, { target: join(folder, CODE_NAME) }), cwd: folder, env: {}, encoding: TEXT_ENCODING,
    });
    assert.deepEqual({ status, stdout, stderr }, { status: SUCCESS_EXIT, stdout: EMPTY_TEXT, stderr: EMPTY_TEXT });
  });

  it('the generated region holds the record basename, the slot-file name, the hook location and the stage ids of the table', () => {
    assert.match(source, GENERATED_REGION);
    const [, region] = GENERATED_REGION.exec(source);
    const constants = Object.fromEntries([...region.matchAll(GENERATED_CONSTANT)].map(([, name, text]) => [name, JSON.parse(text)]));
    assert.equal(constants.STAGE_RECORD_BASENAME, RECORD_BASENAME);
    assert.equal(constants.SLOT_FILE_NAME, SLOT_FILE_NAME);
    assert.equal(constants.STAGE_GUARD_HOOK, HOOK_LOCATION);
    assert.deepEqual(constants.STAGE_IDS, stageIds);
  });
});
