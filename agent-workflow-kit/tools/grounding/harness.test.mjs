import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, constants, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { makeFixtureRepo } from '../../../scripts/testing/fixture-repo.mjs';
import { replacePathsWithTokens } from '../../../scripts/testing/path-tokens.mjs';
import { hermeticGitEnv, withGitPath } from '../git-env.mjs';
import { AUTONOMY_REL } from '../autonomy-config.mjs';
import { PLAN_HEADINGS } from '../plan-shape.mjs';
import { TOUCHED_FILE_THEMES, deriveThemePaths } from '../project-rules/index.mjs';
import { AGENTS_FILE, GIT_DIR, GITIGNORE } from '../../references/scripts/shared/index.mjs';

export const SUCCESS = 0;
export const STOP = 1;
export const USAGE_ERROR = 2;
export const HELP_FLAG = '--help';
export const HELP_ALIAS = '-h';
export const UNKNOWN_FLAG = '--bogus';
export const CONSTRAINTS_FLAG = '--constraints';
export const AUTONOMY_FLAG = '--autonomy';
export const RULES_FLAG = '--rules';
export const PLAN_FLAG = '--plan';
export const EXTRA_FLAG = '--extra';
export const OUT_FLAG = '--out';
export const RESERVE_FLAG = '--reserve-bytes';
export const BUDGET_SETTING = 'AGY_MAX_PROMPT_BYTES';
export const LINE_END = '\n';
export const TEXT_ENCODING = 'utf8';
export const WORD_GAP = ' ';
const FLAG_PREFIX = '--';
export const EMPTY = '';
export const ROOT = '/';
export const SYSTEM_TEMPORARY = '/tmp';
export const OUTSIDE_PATH = '/grounding-absent-fixture.md';
export const PLAN_PATH = 'plan.md';
export const RELATIVE_COMMAND = 'tools/grounding/cli.mjs';
export const MISSING_PATH = 'missing.md';
export const DOTDOT_PATH = '..facts';
export const ALIAS_DIRECTORY = 'alias';
export const LINKED_DIRECTORY = 'linked';
export const SUBDIRECTORY = 'sub';
export const INSIDE_PLAN_LINK = 'inside-plan.md';
export const OUTSIDE_PLAN_LINK = 'outside-plan.md';
export const EXTRA_PATH = 'extra.md';
export const extraReference = `@${EXTRA_PATH}`;
export const FACT_TEXT = 'fixture fact\n';
export const TRIM_BUDGET = 200;
export const longFact = FACT_TEXT.repeat(TRIM_BUDGET);
export const ABSENT = 'absent';
export const PRESENT = 'present';
export const UNREADABLE = 'unreadable';
export const WORK_TREE = 'work-tree';
export const NO_REPOSITORY = 'not-a-repository';
export const FRESH_KIND = 'repo-fresh';
export const TEMP_KIND = 'temp';
export const CREATE_ONLY_FLAG = 'wx';
export const rewriteOptions = Object.freeze({ flag: constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | constants.O_NOFOLLOW });
export const TOP_PROBE = '--show-toplevel';
export const FAILED_CODE = 73;
export const SIGNAL = 'SIGTERM';
export const MISSING_CODE = 'ENOENT';
export const NOT_DIRECTORY_CODE = 'ENOTDIR';
export const PERMISSION_CODE = 'EACCES';
export const WRONG_TYPE_NUMBER = 42;
export const CONTEXT_FIELD = 'context';
export const ENVIRONMENT_FIELD = 'environment';
export const TEMPORARY_DIRECTORY_FIELD = 'temporaryDirectory';
export const AUTONOMY_HEADING = '## Autonomy policy';
export const OTHER_HEADING = '## Other';
export const CONSTRAINTS_HEADING = '## Hard Constraints';
const CONSTRAINT_RULE = 'Ask before commit';
const SUBDIRECTORY_RULE = 'Subdirectory rule';
export const MISSING_CONSTRAINTS_TEXT = '# Project\n';
export const constraintsSection = `${CONSTRAINTS_HEADING}\n\n| Rule | Enforcement |\n|------|-------------|\n| ${CONSTRAINT_RULE} | process |\n`;
export const agentsText = `# Project\n\nIntroduction.\n\n${constraintsSection}\n## Quick Commands\n\nnone\n`;
export const replaceConstraintRule = (text) => text.replace(CONSTRAINT_RULE, SUBDIRECTORY_RULE);
const PLAN_SECTION_COUNT = 3;
export const planHeadings = Object.freeze(PLAN_HEADINGS.slice(0, PLAN_SECTION_COUNT));
export const cleanupHeading = PLAN_HEADINGS[PLAN_SECTION_COUNT];
const planBodies = Object.freeze(['Outcome. Non-goals: other changes.', 'c1 | create | src/sample.mjs | exports sample | src/other.mjs', '1. gates green']);
export const planSections = Object.freeze(planHeadings.map((heading, index) => `${heading}\n\n${planBodies[index]}\n`));
export const planText = ['# Plan: sample\n', ...planSections, `${cleanupHeading}\n\ndelete the plan\n`].join(LINE_END);
export const POLICY_TEXT = '{ "plan-authoring": { "autonomy": "sandbox" }, "plan-execution": { "autonomy": "sandbox" } }\n';
export const SEED_POLICY_TEXT = '{ "_README": "fixture" }\n';
export const MALFORMED_POLICY_TEXT = '{ nope';
export const INVALID_POLICY_TEXT = '{ "redlines": { "commit": "maybe" } }\n';
export const rulePaths = Object.freeze(TOUCHED_FILE_THEMES.map((theme) => deriveThemePaths(theme).effective));
export const ruleTexts = Object.freeze(['# Project layout\n\n  exact layout text\n', '# Core rules\n\n  exact core text\n', '# JS and TS rules\n\nexact JS text\n\n']);
export const expectedRules = Object.freeze(rulePaths.map((path, index) => ({ path, text: `${path}\n${ruleTexts[index]}` })));
export const rulesText = expectedRules.map((rule) => rule.text).join(LINE_END);
export const duplicateAgentsText = `${agentsText}\n${constraintsSection}`;
export const dropPlanSection = (heading) => planText.replace(heading, OTHER_HEADING);
export const duplicatePlanSection = (heading) => `${planText}\n${heading}\nsecond\n`;
export const kitRoot = join(import.meta.dirname, '../..');
const TEMPORARY_PREFIX = 'grounding-test-';
const GIT_EXECUTABLE = 'git';
const SHELL = '/bin/sh';
const SHELL_COMMAND_FLAG = '-c';
const FIND_GIT_COMMAND = 'command -v git';
const FIFO_COMMAND = 'mkfifo';
const DIRECTORY_LINK = 'dir';
const COMMIT_MESSAGE = 'fixture commit';
const FAILURE_MESSAGE = 'fixture failure';
const ROOT_SKIP_REASON = 'root reads a mode-0 file';
const LOOP_OPENING = 'for argument in "$@"; do';
const LOOP_END = 'done';
export const CONDITION_END = '  fi';
const SINGLE_QUOTE = "'";
const ESCAPED_QUOTE = "'\\''";
export const UNICODE_FLAG = 'u';
const signalPrefix = /^SIG/;
const stagingArguments = Object.freeze(['add', '-A']);
const fixtureCommitArguments = Object.freeze(['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm']);
const detachedWorkTreeArguments = Object.freeze(['worktree', 'add', '--detach']);
const bareOptions = Object.freeze(['--bare']);
const EXECUTABLE_MODE = 0o755;
export const UNREADABLE_MODE = 0;
export const IGNORED_PATH = 'scratch/facts.md';
export const TRACKED_PATH = 'tracked.md';
const ignoreText = `scratch/\n${DOTDOT_PATH}\n`;
const TARGET_PATH = 'target.md';
export const LINK_PATH = 'link.md';
export const UNIGNORED_PATH = 'unignored.md';
export const MISSING_PARENT_PATH = 'missing/facts.md';
export const FILE_PARENT_PATH = 'file-parent/facts.md';
export const DIRECTORY_PATH = 'directory';
export const FIFO_PATH = 'fifo';
export const UNREADABLE_PATH = 'unreadable.md';
export const INVALID_UTF8_PATH = 'invalid.md';
export const BLANK_PATH = 'blank.md';
const EXISTING_TEXT = 'existing bytes\n';
const BLANK_TEXT = ' \n\t';
const TEMPORARY_FACT = 'temporary fact\n\n';
const PROJECT_DIRECTORY = 'project';
const invalidUtf8 = Object.freeze([0xff]);
const MARK_PATH = 'git-called';
const ROOT_USER = 0;
const REDIRECTED_DIRECTORY = 'redirected';
export const unknownArgumentCause = `unknown argument: ${UNKNOWN_FLAG}`;
export const causes = Object.freeze({
  notFound: 'not found', duplicated: 'appears 2 times', absentFile: 'unreadable (ENOENT)', directoryFile: 'unreadable (EISDIR)',
  deniedFile: 'unreadable (EACCES)', notRegular: 'not a regular file (directory)', malformedPolicy: 'malformed JSON',
  rulesOverBudget: 'does not fit the assembled facts byte budget', unresolvedProject: 'cannot resolve the project from',
  outsideTemporary: 'not under a system temp root', outsideExtra: 'resolves outside the work tree and the system temp surface',
  missingParent: 'parent directory does not exist', nonRegularDestination: 'non-regular destination',
  notInteger: 'is not a non-negative integer',
});
const PROJECT_TOKEN = '<project>';
const KIT_TOKEN = '<kit>';
const TEMPORARY_TOKEN = '<temporary>';
const SYSTEM_TEMPORARY_TOKEN = '<system-temporary>';

export const makeTemporaryDirectory = (testContext) => {
  const directory = realpathSync(mkdtempSync(join(tmpdir(), TEMPORARY_PREFIX)));
  testContext.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
};

export const writeFixture = (path, content) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
};

export const buildProject = (testContext, { agents = agentsText, plan = planText, policy = POLICY_TEXT, rules = ruleTexts } = {}) => {
  const temporaryDirectory = makeTemporaryDirectory(testContext);
  const workingDirectory = join(temporaryDirectory, PROJECT_DIRECTORY);
  mkdirSync(workingDirectory);
  const write = (path, content) => writeFixture(join(workingDirectory, path), content);
  const files = [[AGENTS_FILE, agents], [PLAN_PATH, plan], [AUTONOMY_REL, policy], ...rules.map((text, index) => [rulePaths[index], text])];
  for (const [path, content] of files.filter(([, text]) => text !== ABSENT && text !== undefined)) write(path, content);
  return { workingDirectory, temporaryDirectory, write };
};

export const makeSubdirectory = (project) => {
  const directory = join(project.workingDirectory, SUBDIRECTORY);
  mkdirSync(directory);
  return directory;
};

export const linkAlias = (project, target = project.workingDirectory) => {
  const alias = join(project.temporaryDirectory, ALIAS_DIRECTORY);
  symlinkSync(target, alias, DIRECTORY_LINK);
  return alias;
};

export const buildContext = ({ workingDirectory, temporaryDirectory, environment = { HOME: temporaryDirectory, TMPDIR: temporaryDirectory } }) =>
  ({ workingDirectory, temporaryDirectory, environment });

export const addEnvironment = (context, variables) => ({ ...context, environment: { ...context.environment, ...variables } });

export const setBudget = (context, budget) => addEnvironment(context, { [BUDGET_SETTING]: String(budget) });

export const run = async (commandArguments, context) => {
  const { runGrounding } = await import('./index.mjs');
  return runGrounding(commandArguments, context);
};

const runGit = (directory, commandArguments) => {
  const answer = spawnSync(GIT_EXECUTABLE, commandArguments, {
    cwd: directory, env: withGitPath(hermeticGitEnv({}, directory)), encoding: TEXT_ENCODING,
  });
  assert.ifError(answer.error);
  assert.equal(answer.status, SUCCESS, answer.stderr);
  return answer.stdout;
};

export const initializeRepository = (directory) =>
  makeFixtureRepo((commandArguments) => runGit(directory, commandArguments), directory);

export const commitRepository = (directory, message = COMMIT_MESSAGE) => {
  runGit(directory, stagingArguments);
  runGit(directory, [...fixtureCommitArguments, message]);
};

export const addLinkedWorkTree = (directory, workTree) => {
  runGit(directory, [...detachedWorkTreeArguments, workTree]);
  return workTree;
};

export const makeBareRepository = (directory) =>
  makeFixtureRepo((commandArguments) => runGit(directory, commandArguments), directory, bareOptions);

const findRealGit = () => {
  const answer = spawnSync(SHELL, [SHELL_COMMAND_FLAG, FIND_GIT_COMMAND], {
    env: withGitPath(hermeticGitEnv({}, SYSTEM_TEMPORARY)), encoding: TEXT_ENCODING,
  });
  assert.ifError(answer.error);
  assert.equal(answer.status, SUCCESS, answer.stderr);
  const path = answer.stdout.trim();
  assert.ok(isAbsolute(path), path);
  return path;
};

export const findGitDirectory = () => dirname(findRealGit());

export const buildPathContext = (project, path = findGitDirectory()) => addEnvironment(buildContext(project), { PATH: path });

export const installGitStub = (testContext, script) => {
  const directory = makeTemporaryDirectory(testContext);
  const gitPath = join(directory, GIT_EXECUTABLE);
  writeFileSync(gitPath, `#!${SHELL}\n${script}\n`, { mode: EXECUTABLE_MODE });
  chmodSync(gitPath, EXECUTABLE_MODE);
  return { directory, gitPath };
};

const quoteShell = (text) => `'${String(text).replaceAll(SINGLE_QUOTE, ESCAPED_QUOTE)}'`;
export const composePassThrough = () => `exec ${quoteShell(findRealGit())} "$@"`;
const composeStubAnswer = ({ code = SUCCESS, signal, text = EMPTY, stderr = EMPTY }) => {
  if (signal !== undefined) return `kill -${signal.replace(signalPrefix, EMPTY)} "$$"`;
  return `printf '%s' ${quoteShell(text)}\nprintf '%s' ${quoteShell(stderr)} >&2\nexit ${code}`;
};

export const composeArgumentLoop = (lines) => [LOOP_OPENING, ...lines, LOOP_END, composePassThrough()].join(LINE_END);

export const composeGitStub = (argument, outcome) => composeArgumentLoop([
  `  if [ "$argument" = ${quoteShell(argument)} ]; then`, composeStubAnswer(outcome), CONDITION_END,
]);

export const installMarkingGit = (testContext, { project, outcome }) => {
  const markPath = join(project.temporaryDirectory, MARK_PATH);
  const answer = outcome === undefined ? composePassThrough() : composeStubAnswer(outcome);
  const { directory } = installGitStub(testContext, `printf '%s\\n' "$*" >> ${quoteShell(markPath)}\n${answer}`);
  return { markPath, directory };
};

export const composeCodedError = (code) => Object.assign(new Error(FAILURE_MESSAGE), { code });

export const composeFailingResolver = (expectedPath) => (path) => {
  assert.equal(path, expectedPath);
  throw composeCodedError(PERMISSION_CODE);
};

export const gitSentinels = Object.freeze({ GIT_FIXTURE_SENTINEL: FACT_TEXT, git_fixture_sentinel: FACT_TEXT });

export const skipAsRoot = (readsUnreadable) =>
  ({ skip: readsUnreadable && process.getuid?.() === ROOT_USER ? ROOT_SKIP_REASON : false });

const makeFifo = (path) => {
  const answer = spawnSync(FIFO_COMMAND, [path], { env: withGitPath({}), encoding: TEXT_ENCODING });
  assert.ifError(answer.error);
  assert.equal(answer.status, SUCCESS, answer.stderr);
};

const agentsPresets = Object.freeze({
  present: agentsText, absent: ABSENT, unreadable: ABSENT, missingHeading: MISSING_CONSTRAINTS_TEXT, duplicate: duplicateAgentsText,
});
const planPresets = Object.freeze({
  present: planText, absent: ABSENT,
  ...Object.fromEntries(planHeadings.map((heading, index) => [`missing${index}`, dropPlanSection(heading)])),
  ...Object.fromEntries(planHeadings.map((heading, index) => [`duplicate${index}`, duplicatePlanSection(heading)])),
});
const policyPresets = Object.freeze({
  present: POLICY_TEXT, absent: ABSENT, seed: SEED_POLICY_TEXT, malformed: MALFORMED_POLICY_TEXT, invalid: INVALID_POLICY_TEXT, unreadable: ABSENT,
});
const rulePresets = Object.freeze({
  present: ruleTexts, absent: [], firstAbsent: [undefined, ruleTexts[1]], nonregular: [undefined, ruleTexts[1]], parentFile: [],
  redirected: [], unreadable: ruleTexts, overBudget: [ruleTexts[0], longFact],
});

export const redirectRules = (project, base) => {
  const parent = dirname(join(project.workingDirectory, rulePaths[0]));
  const target = join(base, REDIRECTED_DIRECTORY);
  mkdirSync(target);
  mkdirSync(dirname(parent), { recursive: true });
  symlinkSync(target, parent, DIRECTORY_LINK);
};

const prepareRules = (project, preset) => {
  const first = join(project.workingDirectory, rulePaths[0]);
  const writers = {
    nonregular: () => mkdirSync(first),
    unreadable: () => chmodSync(first, UNREADABLE_MODE),
    parentFile: () => writeFixture(dirname(first), EXISTING_TEXT),
    redirected: () => redirectRules(project, project.temporaryDirectory),
  };
  writers[preset]?.();
};

const prepareSurface = (project, preset) => {
  const directory = project.workingDirectory;
  const path = join(directory, preset);
  const writers = {
    [DIRECTORY_PATH]: () => mkdirSync(path),
    [FIFO_PATH]: () => makeFifo(path),
    [LINK_PATH]: () => {
      project.write(TARGET_PATH, EXISTING_TEXT);
      symlinkSync(join(directory, TARGET_PATH), path);
    },
    [UNREADABLE_PATH]: () => {
      project.write(preset, EXISTING_TEXT);
      chmodSync(path, UNREADABLE_MODE);
    },
    [INVALID_UTF8_PATH]: () => project.write(preset, Buffer.from(invalidUtf8)),
    [BLANK_PATH]: () => project.write(preset, BLANK_TEXT),
    [FILE_PARENT_PATH]: () => project.write(dirname(preset), EXISTING_TEXT),
    [MISSING_PARENT_PATH]: () => undefined,
    [MISSING_PATH]: () => undefined,
    [IGNORED_PATH]: () => project.write(preset, EXISTING_TEXT),
    [TRACKED_PATH]: () => project.write(preset, EXISTING_TEXT),
    [UNIGNORED_PATH]: () => project.write(preset, EXISTING_TEXT),
  };
  assert.ok(Object.hasOwn(writers, preset), preset);
  writers[preset]();
};

const prepareRepository = (project) => {
  initializeRepository(project.workingDirectory);
  project.write(GITIGNORE, ignoreText);
  project.write(TRACKED_PATH, EXISTING_TEXT);
  mkdirSync(join(project.workingDirectory, dirname(IGNORED_PATH)));
  commitRepository(project.workingDirectory);
};

const preparePlans = (project) => {
  const outside = join(project.temporaryDirectory, PLAN_PATH);
  writeFixture(outside, planText);
  symlinkSync(outside, join(project.workingDirectory, OUTSIDE_PLAN_LINK));
  symlinkSync(join(project.workingDirectory, PLAN_PATH), join(project.workingDirectory, INSIDE_PLAN_LINK));
};

const prepareParityProject = (project, descriptor) => {
  if (descriptor.repository) prepareRepository(project);
  prepareRules(project, descriptor.rules);
  if (descriptor.agents === UNREADABLE) mkdirSync(join(project.workingDirectory, AGENTS_FILE));
  if (descriptor.policy === UNREADABLE) mkdirSync(join(project.workingDirectory, AUTONOMY_REL));
  if (descriptor.surface !== undefined) prepareSurface(project, descriptor.surface);
  if (descriptor.planLinks) preparePlans(project);
  project.write(EXTRA_PATH, FACT_TEXT);
  writeFixture(join(project.temporaryDirectory, EXTRA_PATH), TEMPORARY_FACT);
  if (descriptor.repository) project.write(join(GIT_DIR, EXTRA_PATH), FACT_TEXT);
};

const selectWorkingDirectory = (project, descriptor) => {
  if (descriptor.linked) {
    const workTree = join(project.temporaryDirectory, LINKED_DIRECTORY);
    addLinkedWorkTree(project.workingDirectory, workTree);
    return workTree;
  }
  if (descriptor.alias) return linkAlias(project);
  if (!descriptor.subdirectory) return project.workingDirectory;
  const directory = makeSubdirectory(project);
  writeFixture(join(directory, AGENTS_FILE), replaceConstraintRule(agentsText));
  return directory;
};

export const buildParityProject = (descriptor, testContext) => {
  const project = buildProject(testContext, {
    agents: agentsPresets[descriptor.agents ?? PRESENT],
    plan: planPresets[descriptor.plan ?? PRESENT],
    policy: policyPresets[descriptor.policy ?? PRESENT],
    rules: rulePresets[descriptor.rules ?? PRESENT],
  });
  prepareParityProject(project, descriptor);
  return { ...project, projectDirectory: project.workingDirectory, workingDirectory: selectWorkingDirectory(project, descriptor) };
};

const listPathReplacements = ({ projectDirectory, temporaryDirectory }) => [
  [kitRoot, KIT_TOKEN], [projectDirectory, PROJECT_TOKEN],
  [temporaryDirectory, TEMPORARY_TOKEN], [SYSTEM_TEMPORARY, SYSTEM_TEMPORARY_TOKEN],
];

const tokenize = (text, project) => replacePathsWithTokens(text, listPathReplacements(project));

const expandTokens = (text, project) => listPathReplacements(project).reduce(
  (render, [path, token]) => render.replaceAll(token, path), text,
);

export const buildParityInputs = (entry, project) => ({
  commandArguments: entry.arguments.map((argument) => expandTokens(argument, project)),
  context: addEnvironment(buildPathContext(project), entry.environment),
});

export const summarizeAnswer = (answer, project) => ({
  code: answer.code, stdout: tokenize(answer.stdout, project).split(LINE_END),
  stderr: tokenize(answer.stderr, project).split(LINE_END),
});

export const readDestination = (commandArguments, project) => {
  const position = commandArguments.lastIndexOf(OUT_FLAG);
  if (position === -1) return undefined;
  const operand = commandArguments[position + 1];
  if (!operand || operand.startsWith(FLAG_PREFIX)) return undefined;
  const path = resolve(project.workingDirectory, operand);
  try {
    const leaf = lstatSync(path);
    const regularPath = leaf.isSymbolicLink() ? realpathSync(path) : path;
    if (!lstatSync(regularPath).isFile()) return undefined;
    return tokenize(readFileSync(regularPath, TEXT_ENCODING), project);
  } catch (error) {
    if ([MISSING_CODE, NOT_DIRECTORY_CODE].includes(error.code)) return null;
    throw error;
  }
};

const CLOSE_CODE = 'EBADF';
const READ_CODE = 'EIO';
export const closeFailureCases = [
  ['absent', { outcome: 'absent', closeFailure: CLOSE_CODE }, [/absent|ENOENT/u, 'close', CLOSE_CODE]],
  ['foreign', { outcome: 'foreign', className: 'directory', isDirectory: true, closeFailure: CLOSE_CODE }, ['directory', 'close', CLOSE_CODE]],
  ['error', { outcome: 'error', code: READ_CODE, closeFailure: CLOSE_CODE }, [READ_CODE, 'close', CLOSE_CODE]],
  ['successful read, failed close', { outcome: 'error', code: `descriptor close failed (${CLOSE_CODE}) — fail closed` }, ['close failed', CLOSE_CODE]],
];

const assertSubjects = (text, subjects) => {
  for (const subject of subjects) assert.ok(subject instanceof RegExp ? subject.test(text) : text.includes(subject), text);
};

export const assertRefusal = (answer, { code, subjects }) => {
  assert.equal(answer.code, code, answer.stderr);
  assert.equal(answer.stdout, EMPTY);
  assertSubjects(answer.stderr, subjects);
};

export const assertFactsStop = (answer, subjects) => assertRefusal(answer, { code: STOP, subjects });

export const assertThrownRefusal = (read, { exitCode, prefix = EMPTY, subjects }) => {
  assert.throws(read, (error) => {
    assert.equal(error.exitCode, exitCode);
    assert.ok(error.message.startsWith(prefix), error.message);
    assertSubjects(error.message, subjects);
    return true;
  });
};

export const assertReadStop = (read, subjects) => assertThrownRefusal(read, { exitCode: STOP, subjects });

export const assertOutStop = (read, subjects) => assertThrownRefusal(read, { exitCode: STOP, prefix: OUT_FLAG, subjects });

export const includesFlag = (document, flag) => new RegExp(`(?<![\\w-])${flag}(?![\\w-])`, UNICODE_FLAG).test(document);

export const workingDirectoryWording = /working directory[^.]*AGENTS\.md|AGENTS\.md[^.]*working directory/u;
export const ceilingWording = /may\s+not\s+exceed[^.]*(?:ceiling|ARGV_HARD_MAX)/u;
