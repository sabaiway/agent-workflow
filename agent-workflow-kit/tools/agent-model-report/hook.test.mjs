import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import fileSystem, { chmodSync, cpSync, mkdirSync, renameSync, symlinkSync, unlinkSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import {
  DENIED_ACCESS, NO_PERMISSIONS, makeTemporaryDirectory, skipWhereRootReads,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { AGENTS_DIR, HOOKS_DIR, VEHICLES } from '../../references/scripts/shared/index.mjs';
import { assertDeepFrozen, writeFixtureJson, writeFixtureText } from '../../references/scripts/test-support/index.mjs';

const HOOK_FILE = 'agent-model-report.mjs';
const HOOK_EVENT = 'PostToolUse';
const AGENT_TOOL = 'Agent';
const FORMER_AGENT_TOOL = 'Task';
const SETTING_KEY = 'agent-model-report';
const EVERY_RUN_MODE = 'every-run';
const DIFFERENCE_MODE = 'differences';
const FAILURE_EXIT = 1;
const NO_JSON = 'not json';
const NOT_A_TEXT = 42;
const RECURSIVE_OPTIONS = Object.freeze({ recursive: true });

const AGENT = 'executor';
const AGENT_FILE = 'executor.md';
const LOCAL_AGENT_FILE = 'executor.local.md';
const UNNAMED_AGENT = '(no type named)';
const MIXED_NAME_AGENT = 'Review_Lens-2';
const MODEL = 'claude-opus-5-6';
const FAMILY = 'opus';
const SUFFIXED_MODEL = 'claude-opus-5-6[1m]';
const OTHER_SUFFIX_MODEL = 'claude-opus-5-6[2m]';
const TWICE_SUFFIXED_MODEL = 'claude-opus-5-6[1m][1m]';
const OTHER_SUFFIXED_MODEL = 'claude-sonnet-5-2[1m]';
const DATED_MODEL = 'claude-opus-5-6-20261201';
const OTHER_MODEL = 'claude-sonnet-5-2';
const STARTED_ON_MODEL = Object.freeze({ status: 'completed', resolvedModel: MODEL });
const STARTED_ON_OTHER = Object.freeze({ status: 'completed', resolvedModel: OTHER_MODEL });
const NO_START_REPORT = 'no model it started on';
const NAMES_NONE = 'no model (its agent file names none)';
const NO_FILE_TAKEN = 'an unknown model (the call names none, and no project agent file was taken for this name)';
const DENIED_READ = 'EACCES';
const NOT_A_DIRECTORY = 'ENOTDIR';
const NO_TARGET = 'ENOENT';
const NO_REGULAR_FILE = 'it is no regular file';
const NOT_CLOSED = 'its frontmatter is not closed';
const REPEATED_MODEL_LINE = 'it holds more than one model line';
const NO_ONE_VALUE = 'its model line gives no one value';

const NAME_LINE = 'name: executor';
const OTHER_NAME_LINE = 'name: Executor';
const FAMILY_LINE = 'model: opus';
const OTHER_FAMILY_LINE = 'model: sonnet';
const MODEL_LINE = 'model: claude-opus-5-6';
const FENCE = '---';
const WINDOWS_LINE_END = '\r\n';

const hookUrl = new URL(`../../references/hooks/${HOOK_FILE}`, import.meta.url);
const hookSource = fileURLToPath(hookUrl);
const importHook = () => import(hookUrl.href);
const runFile = promisify(execFile);

const composeAgentFile = (lines) => [FENCE, ...lines, FENCE, 'The body.', ''].join(LINE_FEED);
const composeModelFiles = (lines) => ({ [AGENT_FILE]: composeAgentFile([NAME_LINE, ...lines]) });
const composeWindowsFiles = (lines) => ({ [AGENT_FILE]: composeModelFiles(lines)[AGENT_FILE].replaceAll(LINE_FEED, WINDOWS_LINE_END) });
const familyFile = composeAgentFile([NAME_LINE, FAMILY_LINE]);
const modelFile = composeAgentFile([NAME_LINE, MODEL_LINE]);
const otherNameFile = composeAgentFile([OTHER_NAME_LINE, MODEL_LINE]);

const composeUnreadable = (reason) => `an unknown model (its agent file gives no readable model: ${reason})`;
const composeLine = ({ agent = AGENT, asked, report, ending = EMPTY_TEXT }) =>
  `agent model report: ${agent}, asked for ${asked}; the CLI reports ${report}${ending}`;
const composeCallAsk = (model) => `${model} (named by the call)`;
const composeFileAsk = (model) => `${model} (named by its agent file)`;
const composeStart = (model) => `it started on ${model}`;
const composeUsed = (start, used) => `${start}, and the models used: ${used}`;
const composeCallUserLine = ({ agent = AGENT, model, report }) => `agent ${agent} was asked to run on ${model}; the CLI reports ${report}`;
const composeFileUserLine = ({ model, report }) => `agent executor names ${model} in its agent file; the CLI reports ${report}`;
const familyByCall = composeCallAsk(FAMILY);
const familyByFile = composeFileAsk(FAMILY);
const modelByCall = composeCallAsk(MODEL);
const modelByFile = composeFileAsk(MODEL);
const modelReport = composeStart(MODEL);
const otherReport = composeStart(OTHER_MODEL);
const callUserLine = composeCallUserLine({ model: MODEL, report: otherReport });
const composeAnswer = ({ line, userLine }) => ({
  hookSpecificOutput: { hookEventName: HOOK_EVENT, additionalContext: line },
  ...(userLine === undefined ? {} : { systemMessage: userLine }),
});

const composePayload = ({ tool = AGENT_TOOL, input = { subagent_type: AGENT }, response }) =>
  ({ hook_event_name: HOOK_EVENT, tool_name: tool, tool_input: input, tool_response: response });
const composeModelCall = (model) => ({ subagent_type: AGENT, model });
const composeCompletedRun = (modelsUsed) => ({ ...STARTED_ON_MODEL, modelsUsed });

const writeAgentFiles = (agentsFolder, files) => {
  for (const [relativePath, text] of Object.entries(files)) writeFixtureText(agentsFolder, { relativePath, text });
};
const makeProject = (context, files = {}) => {
  const root = makeTemporaryDirectory(context);
  const agentsFolder = join(root, AGENTS_DIR);
  writeAgentFiles(agentsFolder, files);
  return { root, agentsFolder, settingsFile: join(root, VEHICLES) };
};
const layText = (text) => ({ root }) => writeFixtureText(root, { relativePath: VEHICLES, text });
const layDocument = (document) => ({ root }) => writeFixtureJson(root, { relativePath: VEHICLES, document });
const layEveryRun = layDocument({ [SETTING_KEY]: EVERY_RUN_MODE });
const composeReport = async ({ agentsFolder, settingsFile }, payload) => {
  const { composeAgentModelReport } = await importHook();
  return composeAgentModelReport(payload, { agentsFolder, settingsFile });
};

const NAMES_NEVER_LOOKED_UP = [
  { kind: 'a colon', agent: 'plugin:reviewer' },
  { kind: 'a separator, which would reach another folder,', agent: 'nested/reviewer' },
  { kind: 'a dot', agent: 'reviewer.local' },
  { kind: 'a letter outside ASCII', agent: 'reviewer\u00e9' },
];
const composeNamedFiles = (name) => ({ [`${name}.md`]: composeAgentFile([`name: ${name}`, MODEL_LINE]) });
const reportedRuns = [
  {
    name: 'a background launch, which carries no models used, is reported like a completed run', files: { [AGENT_FILE]: modelFile },
    response: { isAsync: true, status: 'async_launched', resolvedModel: MODEL }, asked: modelByFile, report: modelReport,
  },
  { name: 'a built-in agent in a project with no agents folder is reported, its ask unknown', input: { subagent_type: 'Explore' }, agent: 'Explore' },
  {
    name: 'a name of capitals, a digit, "-" and "_" is plain, and its <name>.local.md is looked for', input: { subagent_type: MIXED_NAME_AGENT },
    files: { [`${MIXED_NAME_AGENT}.local.md`]: composeAgentFile([`name: ${MIXED_NAME_AGENT}`, FAMILY_LINE]) }, agent: MIXED_NAME_AGENT, asked: familyByFile,
  },
  ...NAMES_NEVER_LOOKED_UP.map(({ kind, agent }) => (
    { name: `a name holding ${kind} is never looked up`, input: { subagent_type: agent }, files: composeNamedFiles(agent), agent })),
  {
    name: 'a call with no type is reported and leads to no file named after the missing type', input: {},
    files: composeNamedFiles('undefined'), agent: UNNAMED_AGENT,
  },
  { name: 'an empty type is no type', input: { subagent_type: EMPTY_TEXT }, agent: UNNAMED_AGENT },
  { name: 'a type that is a number is no type', input: { subagent_type: NOT_A_TEXT }, agent: UNNAMED_AGENT },
  { name: 'a call whose tool input is null is still reported', input: null, agent: UNNAMED_AGENT },
  { name: 'a call with no type keeps the model it names', input: { model: FAMILY }, agent: UNNAMED_AGENT, asked: familyByCall },
  {
    name: '<name>.md wins where both files give the name', asked: familyByFile,
    files: { [AGENT_FILE]: familyFile, [LOCAL_AGENT_FILE]: composeAgentFile([NAME_LINE, OTHER_FAMILY_LINE]) },
  },
  {
    name: 'a <name>.md that gives another name is passed over for <name>.local.md, its exact model making no user line',
    files: { [AGENT_FILE]: otherNameFile, [LOCAL_AGENT_FILE]: familyFile }, asked: familyByFile,
  },
  { name: 'files that both give another name leave the ask unknown', files: { [AGENT_FILE]: otherNameFile, [LOCAL_AGENT_FILE]: otherNameFile } },
  {
    name: 'a file whose first line opens no frontmatter is passed over', asked: familyByFile,
    files: { [AGENT_FILE]: `${LINE_FEED}${modelFile}`, [LOCAL_AGENT_FILE]: familyFile },
  },
  { name: 'a file with no name line is passed over, its file name proving nothing', files: { [AGENT_FILE]: composeAgentFile([MODEL_LINE]) } },
  {
    name: 'a file with two name lines gives neither the first nor the last',
    files: {
      [AGENT_FILE]: composeAgentFile([NAME_LINE, OTHER_NAME_LINE, MODEL_LINE]),
      [LOCAL_AGENT_FILE]: composeAgentFile([OTHER_NAME_LINE, NAME_LINE, MODEL_LINE]),
    },
  },
  {
    name: 'a name is read with its quotes and its comment left off', asked: familyByFile,
    files: { [AGENT_FILE]: composeAgentFile(['name:  "executor"  # the vehicle', FAMILY_LINE]) },
  },
];
const unreportedPayloads = [
  { name: 'another tool, the former name of this one', payload: composePayload({ tool: FORMER_AGENT_TOOL, response: STARTED_ON_MODEL }) },
  { name: 'a response that is null', payload: composePayload({ response: null }) },
  { name: 'a response that is a list', payload: composePayload({ response: [STARTED_ON_MODEL] }) },
  { name: 'a response that is a text', payload: composePayload({ response: MODEL }) },
  { name: 'a payload that is null', payload: null },
];

describe('spec:agent-model-report/S1 which run is reported, and whose file is read', () => {
  for (const { name, files, input, response = STARTED_ON_OTHER, agent, asked = NO_FILE_TAKEN, report = otherReport } of reportedRuns) {
    it(name, async (context) => {
      const answer = await composeReport(makeProject(context, files), composePayload({ input, response }));
      assert.deepEqual(answer, composeAnswer({ line: composeLine({ agent, asked, report }) }));
    });
  }

  for (const { name, payload } of unreportedPayloads) {
    it(`${name} gives nothing`, async (context) => {
      assert.equal(await composeReport(makeProject(context, { [AGENT_FILE]: modelFile }), payload), undefined);
    });
  }
});

const namedAsks = [
  { name: 'the model of a call is trimmed', input: composeModelCall(' \tclaude-opus-5-6 \n'), asked: modelByCall },
  { name: 'a blank model of a call falls back to the file', input: composeModelCall(' \t'), files: { [AGENT_FILE]: modelFile } },
  { name: 'a model of a call that is a number falls back to the file', input: composeModelCall(NOT_A_TEXT), files: { [AGENT_FILE]: modelFile } },
  { name: 'single quotes are left off', files: composeModelFiles(["model: 'claude-opus-5-6'"]) },
  { name: 'spaces, quotes and a comment together give the exact id', files: composeModelFiles(['model:   "claude-opus-5-6"  # pinned']) },
  { name: 'tabs stand around a value and before a comment', files: composeModelFiles(['model:\tclaude-opus-5-6\t# pinned']) },
  { name: 'a value needs no space after the colon', files: composeModelFiles(['model:claude-opus-5-6']) },
  { name: 'CRLF line ends leave nothing in the value', files: composeWindowsFiles([MODEL_LINE]) },
  { name: 'the closing line may end the file', files: { [AGENT_FILE]: [FENCE, NAME_LINE, MODEL_LINE, FENCE].join(LINE_FEED) } },
].map((row) => ({ asked: modelByFile, ...row }));
const noModelAsks = [
  { name: 'no model line names none', files: composeModelFiles(['effort: high']) },
  { name: 'a bare model line names none', files: composeModelFiles(['model:']) },
  { name: 'white space after a bare model line is no value', files: composeModelFiles(['model: \t ']) },
  { name: 'a bare model line with a CRLF end names none', files: composeWindowsFiles(['model:']) },
  { name: 'an indented name or model line belongs to another key', files: composeModelFiles(['settings:', '  name: another', '  model: claude-opus-5-6']) },
  {
    name: 'a model line after the frontmatter is body, a later "---" notwithstanding',
    files: { [AGENT_FILE]: [FENCE, NAME_LINE, FENCE, MODEL_LINE, FENCE, EMPTY_TEXT].join(LINE_FEED) },
  },
].map((row) => ({ asked: NAMES_NONE, ...row }));
const unreadableAsks = [
  { name: 'three model lines give neither the first nor the last', files: composeModelFiles([FAMILY_LINE, MODEL_LINE, OTHER_FAMILY_LINE]), reason: REPEATED_MODEL_LINE },
  { name: 'a bare model line counts beside a second one', files: composeModelFiles(['model:', MODEL_LINE]), reason: REPEATED_MODEL_LINE },
  {
    name: 'an unclosed frontmatter stops the search before <name>.local.md', reason: NOT_CLOSED,
    files: { [AGENT_FILE]: [FENCE, MODEL_LINE, EMPTY_TEXT].join(LINE_FEED), [LOCAL_AGENT_FILE]: familyFile },
  },
  { name: 'a value holding a space is not its first word', files: composeModelFiles(['model: claude opus']) },
  { name: 'a comment alone is no bare line', files: composeModelFiles(['model: # pinned']) },
  { name: 'a "#" inside a value starts no comment', files: composeModelFiles(['model: opus#pinned']) },
  { name: 'empty quotes are no bare line', files: composeModelFiles(['model: ""']) },
  { name: 'only a pair of quotes is left off', files: composeModelFiles(['model: "opus\'']) },
  { name: 'only one pair of quotes is left off', files: composeModelFiles(['model: ""opus""']) },
  { name: 'a comment is cut before the quotes are read', files: composeModelFiles(['model: "opus # pinned"']) },
].map(({ name, files, reason = NO_ONE_VALUE }) => ({ name, files, asked: composeUnreadable(reason) }));

describe('spec:agent-model-report/S2 what was asked', () => {
  for (const { name, files, input, asked } of [...namedAsks, ...noModelAsks, ...unreadableAsks]) {
    it(name, async (context) => {
      const answer = await composeReport(makeProject(context, files), composePayload({ input, response: STARTED_ON_MODEL }));
      assert.deepEqual(answer, composeAnswer({ line: composeLine({ asked, report: modelReport }) }));
    });
  }
});

const differingRuns = [
  { ran: 'a start that only begins with the asked id', response: { resolvedModel: DATED_MODEL }, report: composeStart(DATED_MODEL) },
  { ran: 'no start', response: {}, report: NO_START_REPORT },
  { ran: 'an empty start', response: { resolvedModel: EMPTY_TEXT }, report: NO_START_REPORT },
  { ran: 'a start that is a number', response: { resolvedModel: NOT_A_TEXT }, report: NO_START_REPORT },
  { ran: 'no start beside the asked model used', response: { modelsUsed: [MODEL] }, report: composeUsed(NO_START_REPORT, MODEL) },
  {
    ran: 'one of the models used, neither the first nor the last', response: composeCompletedRun([MODEL, OTHER_MODEL, MODEL]),
    report: composeUsed(modelReport, 'claude-opus-5-6, claude-sonnet-5-2, claude-opus-5-6'),
  },
];
const INEXACT_MODELS = Object.freeze(['claude-opus-latest', 'opus[1m]', 'inherit']);
const inexactAsks = [
  ...INEXACT_MODELS.map((model) => ({ name: `${model} named by the call`, input: composeModelCall(model), asked: composeCallAsk(model) })),
  { name: 'an agent file that names no model', files: composeModelFiles([]), asked: NAMES_NONE },
];
const inexactRuns = [
  {
    response: { resolvedModel: OTHER_MODEL, modelsUsed: [OTHER_MODEL, MODEL] },
    report: composeUsed(otherReport, 'claude-sonnet-5-2, claude-opus-5-6'),
  },
  { response: {}, report: NO_START_REPORT },
];

describe('spec:agent-model-report/S3 the user line stands on a difference from an exact ask alone', () => {
  for (const { ran, response, report } of differingRuns) {
    it(`an exact model named by the call differs from ${ran}`, async (context) => {
      const answer = await composeReport(makeProject(context), composePayload({ input: composeModelCall(MODEL), response }));
      assert.deepEqual(answer, composeAnswer({ line: composeLine({ asked: modelByCall, report }), userLine: composeCallUserLine({ model: MODEL, report }) }));
    });
  }

  it('an exact model named by the agent file differs from another start, in the form of the file', async (context) => {
    const answer = await composeReport(makeProject(context, { [AGENT_FILE]: modelFile }), composePayload({ response: STARTED_ON_OTHER }));
    assert.deepEqual(answer, composeAnswer({
      line: composeLine({ asked: modelByFile, report: otherReport }), userLine: composeFileUserLine({ model: MODEL, report: otherReport }),
    }));
  });

  it('an exact model makes no user line where every reported model equals it', async (context) => {
    const answer = await composeReport(makeProject(context, { [AGENT_FILE]: modelFile }), composePayload({ response: composeCompletedRun([MODEL, MODEL]) }));
    const report = composeUsed(modelReport, 'claude-opus-5-6, claude-opus-5-6');
    assert.deepEqual(answer, composeAnswer({ line: composeLine({ asked: modelByFile, report }) }));
  });

  for (const { name, files, input, asked } of inexactAsks) {
    it(`${name} makes no user line, whatever ran`, async (context) => {
      const project = makeProject(context, files);
      for (const { response, report } of inexactRuns) {
        const answer = await composeReport(project, composePayload({ input, response }));
        assert.deepEqual(answer, composeAnswer({ line: composeLine({ asked, report }) }), report);
      }
    });
  }
});

const suffixRows = [
  {
    name: 'a suffix on the ask alone, whatever it holds, is no difference', model: OTHER_SUFFIX_MODEL, response: composeCompletedRun([MODEL]),
    report: composeUsed(modelReport, MODEL),
  },
  {
    name: 'a suffix on the reported models alone is no difference', model: MODEL,
    response: { resolvedModel: SUFFIXED_MODEL, modelsUsed: [SUFFIXED_MODEL] }, report: composeUsed(composeStart(SUFFIXED_MODEL), SUFFIXED_MODEL),
  },
  {
    name: 'one suffix on two different ids makes them no equals', model: SUFFIXED_MODEL, response: { resolvedModel: OTHER_SUFFIXED_MODEL },
    report: composeStart(OTHER_SUFFIXED_MODEL), differs: true,
  },
  {
    name: 'only one suffix is left off', model: MODEL, response: { resolvedModel: TWICE_SUFFIXED_MODEL },
    report: composeStart(TWICE_SUFFIXED_MODEL), differs: true,
  },
];

describe('spec:agent-model-report/S4 one trailing bracketed suffix is no difference', () => {
  for (const { name, model, response, report, differs = false } of suffixRows) {
    it(name, async (context) => {
      const answer = await composeReport(makeProject(context), composePayload({ input: composeModelCall(model), response }));
      assert.deepEqual(answer, composeAnswer({
        line: composeLine({ asked: composeCallAsk(model), report }), userLine: differs ? composeCallUserLine({ model, report }) : undefined,
      }));
    });
  }
});

const unreadableAgents = [
  {
    name: 'a file with no read permission', reason: DENIED_READ, access: DENIED_ACCESS,
    lay: ({ agentsFolder }) => {
      writeAgentFiles(agentsFolder, { [AGENT_FILE]: modelFile, [LOCAL_AGENT_FILE]: modelFile });
      chmodSync(join(agentsFolder, AGENT_FILE), NO_PERMISSIONS);
    },
  },
  {
    name: 'a directory at the entry', reason: NO_REGULAR_FILE,
    lay: ({ agentsFolder }) => {
      writeAgentFiles(agentsFolder, { [LOCAL_AGENT_FILE]: modelFile });
      mkdirSync(join(agentsFolder, AGENT_FILE));
    },
  },
  {
    name: 'a dangling link at the entry, which is no missing entry,', reason: NO_TARGET,
    lay: ({ agentsFolder }) => {
      writeAgentFiles(agentsFolder, { [LOCAL_AGENT_FILE]: modelFile });
      symlinkSync(join(agentsFolder, 'nowhere.md'), join(agentsFolder, AGENT_FILE));
    },
  },
  {
    name: 'a regular file where the agents folder should be', reason: NOT_A_DIRECTORY,
    lay: ({ root }) => writeFixtureText(root, { relativePath: AGENTS_DIR, text: modelFile }),
  },
];
const layReadableAgent = ({ agentsFolder }) => writeAgentFiles(agentsFolder, { [AGENT_FILE]: familyFile });

const composeUnderMocks = async (context, { project, payload }) => {
  syncBuiltinESMExports();
  try {
    return await composeReport(project, payload);
  } finally {
    context.mock.restoreAll();
    syncBuiltinESMExports();
  }
};
const SYNCHRONOUS_NAME = /Sync$/u;
const recordAgentPaths = async (context, { project, payload }) => {
  const recordedPaths = [];
  for (const name of Object.keys(fileSystem).filter((key) => SYNCHRONOUS_NAME.test(key) && fileSystem[key] !== undefined)) {
    const callThrough = fileSystem[name];
    context.mock.method(fileSystem, name, (...callArguments) => {
      recordedPaths.push(String(callArguments[0]));
      return callThrough(...callArguments);
    });
  }
  const answer = await composeUnderMocks(context, { project, payload });
  return { answer, agentPaths: recordedPaths.filter((path) => path.includes(project.agentsFolder)) };
};

describe('spec:agent-model-report/S5 an agent file that cannot be read', () => {
  for (const { name, reason, access, lay } of unreadableAgents) {
    it(`${name} gives the reason and what ran, no user line and no step to the next file`, async (context) => {
      if (skipWhereRootReads(context, { access })) return;
      const project = makeProject(context);
      lay(project);
      const answer = await composeReport(project, composePayload({ response: STARTED_ON_OTHER }));
      assert.deepEqual(answer, composeAnswer({ line: composeLine({ asked: composeUnreadable(reason), report: otherReport }) }));
    });
  }

  it('a call that names its model is reported with no agent file looked up or read, beside a readable file and each unreadable one', async (context) => {
    const payload = composePayload({ input: composeModelCall(MODEL), response: STARTED_ON_OTHER });
    const answer = composeAnswer({ line: composeLine({ asked: modelByCall, report: otherReport }), userLine: callUserLine });
    for (const { name, lay } of [...unreadableAgents, { name: 'a readable file', lay: layReadableAgent }]) {
      const project = makeProject(context);
      lay(project);
      assert.deepEqual(await recordAgentPaths(context, { project, payload }), { answer, agentPaths: [] }, name);
    }
  });

  it('the same recorder sees the agent file where the call names no model', async (context) => {
    const project = makeProject(context);
    layReadableAgent(project);
    const { agentPaths } = await recordAgentPaths(context, { project, payload: composePayload({ response: STARTED_ON_OTHER }) });
    assert.equal(agentPaths.includes(join(project.agentsFolder, AGENT_FILE)), true);
  });

  it('a link to a regular file outside the agents folder is followed, not refused', async (context) => {
    const project = makeProject(context, { [LOCAL_AGENT_FILE]: modelFile });
    writeAgentFiles(project.root, { [AGENT_FILE]: familyFile });
    symlinkSync(join(project.root, AGENT_FILE), join(project.agentsFolder, AGENT_FILE));
    const answer = await composeReport(project, composePayload({ response: STARTED_ON_OTHER }));
    assert.deepEqual(answer, composeAnswer({ line: composeLine({ asked: familyByFile, report: otherReport }) }));
  });
});

const makeEveryRunProject = (context) => {
  const project = makeProject(context, { [AGENT_FILE]: modelFile });
  layEveryRun(project);
  return project;
};
const runHookFile = (context, { hook = hookSource, settingsFile, input }) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [hook, settingsFile], {
    input, cwd: makeTemporaryDirectory(context), env: {}, encoding: TEXT_ENCODING,
  });
  return { status, stdout, stderr };
};
const UNREPORTED_USES = [
  { name: 'a list that holds a null', modelsUsed: [OTHER_MODEL, null] },
  { name: 'a list that holds a number', modelsUsed: [OTHER_MODEL, NOT_A_TEXT] },
  { name: 'a list that holds an empty text', modelsUsed: [OTHER_MODEL, EMPTY_TEXT] },
  { name: 'an empty list', modelsUsed: [] },
  { name: 'a text', modelsUsed: OTHER_MODEL },
  { name: 'a null', modelsUsed: null },
];

describe('spec:agent-model-report/S6 the hook file as its wired command runs it', () => {
  it('a payload that is no JSON fails with one line on standard error and exit 1', (context) => {
    const { settingsFile } = makeEveryRunProject(context);
    assert.deepEqual(runHookFile(context, { settingsFile, input: NO_JSON }), {
      status: FAILURE_EXIT, stdout: EMPTY_TEXT, stderr: `agent model report: the payload is no JSON${LINE_FEED}`,
    });
  });

  it('a payload that is not reported prints nothing, every-run notwithstanding', (context) => {
    const { settingsFile } = makeEveryRunProject(context);
    const input = JSON.stringify(composePayload({ response: null }));
    assert.deepEqual(runHookFile(context, { settingsFile, input }), { status: SUCCESS_EXIT, stdout: EMPTY_TEXT, stderr: EMPTY_TEXT });
  });

  it('a reported run prints one object with both lines, its agent file found beside the folder of the hook', (context) => {
    const { root, settingsFile } = makeEveryRunProject(context);
    const hook = join(root, HOOKS_DIR, HOOK_FILE);
    cpSync(hookSource, hook);
    const input = JSON.stringify(composePayload({ response: STARTED_ON_MODEL }));
    const { status, stdout, stderr } = runHookFile(context, { hook, settingsFile, input });
    const line = composeLine({ asked: modelByFile, report: modelReport });
    assert.deepEqual({ status, stderr }, { status: SUCCESS_EXIT, stderr: EMPTY_TEXT });
    assert.deepEqual(JSON.parse(stdout), composeAnswer({ line, userLine: line }));
  });

  for (const { name, modelsUsed } of UNREPORTED_USES) {
    it(`models used given as ${name} are not reported, nor what is left of them`, async (context) => {
      const payload = composePayload({ input: composeModelCall(MODEL), response: composeCompletedRun(modelsUsed) });
      const line = composeLine({ asked: modelByCall, report: modelReport });
      assert.deepEqual(await composeReport(makeProject(context), payload), composeAnswer({ line }));
    });
  }
});

const PRINTED_LENGTH = 100;
const OUTPUT_LIMIT = 10_000;
const FILLER = 'a';
const LIST_SEPARATOR = ', ';
const OUTSIDE_BASIC_PLANE = '\u{1f600}';
const LOWEST_CONTROL = '\u0001';
const OVERLONG_LENGTH = 250;
const almostFull = FILLER.repeat(PRINTED_LENGTH - 2);
const printedTails = [
  { name: 'an escape character is escaped', tail: 'a\u001bb', printed: 'a\\u001bb' },
  { name: 'the delete character is a control character', tail: 'a\u007fb', printed: 'a\\u007fb' },
  { name: 'a control character above ASCII is escaped', tail: 'a\u009bb', printed: 'a\\u009bb' },
  { name: 'U+2028 is escaped', tail: 'a\u2028b', printed: 'a\\u2028b' },
  { name: 'U+2029 is escaped', tail: 'a\u2029b', printed: 'a\\u2029b' },
  { name: '100 code points in 101 code units are not cut', tail: `${almostFull}${OUTSIDE_BASIC_PLANE}`, printed: `${almostFull}${OUTSIDE_BASIC_PLANE}` },
  { name: 'a cut falls after a whole code point', tail: `${almostFull}${OUTSIDE_BASIC_PLANE}a`, printed: `${almostFull}${OUTSIDE_BASIC_PLANE}…` },
  { name: 'a value ending in a line feed is cut before it is escaped', tail: `${almostFull}\na`, printed: `${almostFull}\\u000a…` },
];

describe('spec:agent-model-report/S7 how values are printed', () => {
  for (const { name, tail, printed } of printedTails) {
    it(`${name}, in each value of both lines`, async (context) => {
      const input = { subagent_type: `9${tail}`, model: `6${tail}` };
      const response = { resolvedModel: `7${tail}`, modelsUsed: [`8${tail}`] };
      const report = composeUsed(composeStart(`7${printed}`), `8${printed}`);
      assert.deepEqual(await composeReport(makeProject(context), composePayload({ input, response })), composeAnswer({
        line: composeLine({ agent: `9${printed}`, asked: composeCallAsk(`6${printed}`), report }),
        userLine: composeCallUserLine({ agent: `9${printed}`, model: `6${printed}`, report }),
      }));
    });
  }

  it('the value of an agent file is escaped in both lines', async (context) => {
    const project = makeProject(context, composeModelFiles(['model: claude\u001b-5']));
    assert.deepEqual(await composeReport(project, composePayload({ response: STARTED_ON_OTHER })), composeAnswer({
      line: composeLine({ asked: composeFileAsk('claude\\u001b-5'), report: otherReport }),
      userLine: composeFileUserLine({ model: 'claude\\u001b-5', report: otherReport }),
    }));
  });

  it('the list of models used is cut as one value, not entry by entry', async (context) => {
    const entry = FILLER.repeat(PRINTED_LENGTH / 2);
    const response = { resolvedModel: MODEL, modelsUsed: [entry, entry] };
    const answer = await composeReport(makeProject(context), composePayload({ input: composeModelCall(FAMILY), response }));
    const printed = `${entry}${LIST_SEPARATOR}${entry.slice(LIST_SEPARATOR.length)}…`;
    assert.deepEqual(answer, composeAnswer({ line: composeLine({ asked: familyByCall, report: composeUsed(modelReport, printed) }) }));
  });

  it('two values alike in what is printed and different after it are different', async (context) => {
    const shared = '5'.repeat(PRINTED_LENGTH);
    const payload = composePayload({ input: composeModelCall(`${shared}a`), response: { resolvedModel: `${shared}b` } });
    const model = `${shared}…`;
    const report = composeStart(model);
    assert.deepEqual(await composeReport(makeProject(context), payload), composeAnswer({
      line: composeLine({ asked: composeCallAsk(model), report }), userLine: composeCallUserLine({ model, report }),
    }));
  });

  it('four long values of control characters stay below the output limit under every-run, which they pass uncut', async (context) => {
    const project = makeProject(context);
    layEveryRun(project);
    const long = LOWEST_CONTROL.repeat(OVERLONG_LENGTH);
    const payload = composePayload({ input: { subagent_type: long, model: long }, response: { resolvedModel: long, modelsUsed: [long] } });
    assert.equal(JSON.stringify(await composeReport(project, payload)).length < OUTPUT_LIMIT, true);
  });
});

const IMPORT_TIMEOUT_MILLISECONDS = 20_000;

describe('spec:agent-model-report/S8 the hook file taken as a module', () => {
  it('imported alone from an empty folder, its own path as the first argument, it resolves every import, prints nothing and leaves an open standard input unread', async (context) => {
    const directory = makeTemporaryDirectory(context);
    const hook = join(directory, HOOK_FILE);
    cpSync(hookSource, hook);
    const program = `await import(${JSON.stringify(pathToFileURL(hook).href)});`;
    const output = await runFile(process.execPath, ['--input-type=module', '--eval', program, hook], {
      cwd: directory, env: {}, timeout: IMPORT_TIMEOUT_MILLISECONDS,
    });
    assert.deepEqual({ ...output }, { stdout: EMPTY_TEXT, stderr: EMPTY_TEXT });
  });

  it('it exports the setting, frozen through, and the one composer, and nothing else', async () => {
    const hook = await importHook();
    assert.deepEqual(Object.keys(hook).sort(), ['AGENT_MODEL_REPORT_SETTING', 'composeAgentModelReport']);
    assert.deepEqual(hook.AGENT_MODEL_REPORT_SETTING, { key: SETTING_KEY, values: [DIFFERENCE_MODE, EVERY_RUN_MODE] });
    assertDeepFrozen(hook.AGENT_MODEL_REPORT_SETTING);
  });
});

const LINK_TARGET = 'elsewhere.json';
const LINK_AT_OPEN = 'ELOOP';
const followsLinkAtOpen = fileSystem.constants.O_NOFOLLOW === undefined;
const composeEnding = (reason) => `; the setting ${SETTING_KEY} was not read (${reason}), so the user sees differences alone`;
const noObjectEnding = composeEnding('it holds no JSON object');
const neitherValueEnding = composeEnding(`its value is neither ${DIFFERENCE_MODE} nor ${EVERY_RUN_MODE}`);
const layDanglingLink = ({ root, settingsFile }) => {
  mkdirSync(dirname(settingsFile), RECURSIVE_OPTIONS);
  symlinkSync(join(root, LINK_TARGET), settingsFile);
};
const settingRows = [
  { name: 'differences gives the user differences alone', lay: layDocument({ [SETTING_KEY]: DIFFERENCE_MODE }) },
  { name: 'an absent key is the default and says nothing', lay: layDocument({ executor: { model: FAMILY } }) },
  { name: 'a wrong value of another key changes nothing', lay: layDocument({ executor: NOT_A_TEXT, [SETTING_KEY]: EVERY_RUN_MODE }), everyRun: true },
  { name: 'a file that is no JSON is named', lay: layText(NO_JSON), ending: composeEnding('it is no JSON') },
  { name: 'a file that holds a list is named', lay: layDocument([EVERY_RUN_MODE]), ending: noObjectEnding },
  { name: 'a file that holds null is named', lay: layDocument(null), ending: noObjectEnding },
  { name: 'a value in other letters is neither', lay: layDocument({ [SETTING_KEY]: 'Every-Run' }), ending: neitherValueEnding },
  { name: 'a null value is no absent key', lay: layDocument({ [SETTING_KEY]: null }), ending: neitherValueEnding },
  {
    name: 'a directory is no regular file', ending: composeEnding(NO_REGULAR_FILE),
    lay: ({ settingsFile }) => mkdirSync(settingsFile, RECURSIVE_OPTIONS),
  },
  {
    name: 'a link is not followed to a file that says every-run', ending: composeEnding(NO_REGULAR_FILE),
    lay: (project) => {
      layDanglingLink(project);
      writeFixtureJson(project.root, { relativePath: LINK_TARGET, document: { [SETTING_KEY]: EVERY_RUN_MODE } });
    },
  },
  { name: 'a dangling link is no absent file', lay: layDanglingLink, ending: composeEnding(NO_REGULAR_FILE) },
  {
    name: 'a file with no read permission is named', access: DENIED_ACCESS, ending: composeEnding(DENIED_READ),
    lay: (project) => {
      layEveryRun(project);
      chmodSync(project.settingsFile, NO_PERMISSIONS);
    },
  },
];

describe('spec:agent-model-report/S13 the setting', () => {
  for (const { name, lay, access, ending, everyRun = false } of settingRows) {
    it(`${name}: a run with no difference, one with an unknown ask, one with a difference`, async (context) => {
      if (skipWhereRootReads(context, { access })) return;
      const project = makeProject(context);
      lay(project);
      const input = composeModelCall(MODEL);
      const equalLine = composeLine({ asked: modelByCall, report: modelReport, ending });
      const unknownLine = composeLine({ asked: NO_FILE_TAKEN, report: otherReport, ending });
      const differenceLine = composeLine({ asked: modelByCall, report: otherReport, ending });
      assert.deepEqual([
        await composeReport(project, composePayload({ input, response: STARTED_ON_MODEL })),
        await composeReport(project, composePayload({ response: STARTED_ON_OTHER })),
        await composeReport(project, composePayload({ input, response: STARTED_ON_OTHER })),
      ], [
        composeAnswer({ line: equalLine, userLine: everyRun ? equalLine : undefined }),
        composeAnswer({ line: unknownLine, userLine: everyRun ? unknownLine : undefined }),
        composeAnswer({ line: differenceLine, userLine: callUserLine }),
      ]);
    });
  }

  const swaps = [
    { name: 'a link to a file that says every-run', reason: LINK_AT_OPEN, skip: followsLinkAtOpen, prepare: ({ target, prepared }) => symlinkSync(target, prepared) },
    { name: 'a directory', reason: NO_REGULAR_FILE, prepare: ({ prepared }) => mkdirSync(prepared) },
  ];
  for (const { name, reason, skip = false, prepare } of swaps) {
    it(`${name} put in place of the file between the look and the open is not read`, { skip }, async (context) => {
      const project = makeProject(context);
      layDocument({ [SETTING_KEY]: DIFFERENCE_MODE })(project);
      writeFixtureJson(project.root, { relativePath: LINK_TARGET, document: { [SETTING_KEY]: EVERY_RUN_MODE } });
      const prepared = join(project.root, 'prepared');
      prepare({ target: join(project.root, LINK_TARGET), prepared });
      const { lstatSync } = fileSystem;
      context.mock.method(fileSystem, 'lstatSync', (path) => {
        const entry = lstatSync(path);
        if (path !== project.settingsFile) return entry;
        unlinkSync(path);
        renameSync(prepared, path);
        return entry;
      });
      const payload = composePayload({ input: composeModelCall(MODEL), response: STARTED_ON_MODEL });
      const answer = await composeUnderMocks(context, { project, payload });
      assert.deepEqual(answer, composeAnswer({ line: composeLine({ asked: modelByCall, report: modelReport, ending: composeEnding(reason) }) }));
    });
  }
});
