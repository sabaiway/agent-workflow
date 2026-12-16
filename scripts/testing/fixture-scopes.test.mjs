import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync as copyPath, mkdirSync as makeDirectory, readFileSync as readFile, renameSync as moveFile } from 'node:fs';
import { tmpdir as findTemporaryDirectory } from 'node:os';
import { dirname as getDirectoryName, join, posix as portablePath, resolve } from 'node:path';
import { fileURLToPath as convertFileAddressToPath, pathToFileURL as convertPathToFileAddress } from 'node:url';
import { spawnSync as spawnProcess } from 'node:child_process';
import { GIT_MAX_BUFFER as GIT_MAXIMUM_BUFFER, resolveGitLocation } from '../../agent-workflow-kit/tools/git-env.mjs';
import { writeFixtureText } from '../../agent-workflow-kit/references/scripts/test-support/index.mjs';
import { MIRROR_PAIRS } from '../sync-mirrors/index.mjs';
import { cloneFixtureRepo as cloneFixtureRepository, addFixtureSubmodule, updateFixtureSubmodules } from './fixture-repo.mjs';
import { EMPTY_TEXT, LINE_FEED, SPACE, SUCCESS_EXIT, TEXT_ENCODING } from './process-text/index.mjs';
import {
  GIT_COMMAND, GIT_CONFIGURATION_COMMAND, GIT_CONFIGURATION_OPTION, GIT_ADD_COMMAND, GIT_COMMIT_COMMAND, GIT_LIST_FILES_COMMAND,
  GIT_QUIET_MESSAGE_OPTION, gitIdentityOptions, GIT_WORKING_DIRECTORY_OPTION, GIT_LOCAL_OPTION, GIT_IGNORE_FILE, makeEnvironment, makeTemporaryDirectory,
} from './repository-builders/index.mjs';

const PARENT_DIRECTORY = '..';
const repositoryRoot = resolve(getDirectoryName(convertFileAddressToPath(import.meta.url)), PARENT_DIRECTORY, PARENT_DIRECTORY);
const ROOT_HELPER = 'scripts/testing/fixture-repo.mjs';
const HELPER_PATHS = Object.freeze([
  ROOT_HELPER, 'codex-cli-bridge/bin/codex-fixtures-harness.test.mjs', 'antigravity-cli-bridge/bin/agy-review-harness.test.mjs',
]);
const CENSUS_PATH = 'scripts/testing/fixture-scopes.test.mjs';
const MODULE_EXTENSION = '.mjs';
const PATH_SEPARATOR = '/';
const ZERO_BYTE_SEPARATOR = '\0';
const TRACKED_FILE_ARGUMENTS = Object.freeze([GIT_LIST_FILES_COMMAND, '-z']);
const WORK_TREE = 'work-tree';
const INITIALIZE_COMMAND = 'init';
const CLONE_COMMAND = 'clone';
const SUBMODULE_COMMAND = 'submodule';
const UPDATE_COMMAND = 'update';
const PUSH_COMMAND = 'push';
const REPOSITORY_COMMANDS = Object.freeze([INITIALIZE_COMMAND, CLONE_COMMAND, SUBMODULE_COMMAND]);
const SUBMODULE_OPERATIONS = Object.freeze([GIT_ADD_COMMAND, UPDATE_COMMAND]);
const OPENING_TOKENS = Object.freeze({ array: '[', call: '(', object: '{' });
const openingTokens = Object.freeze(Object.values(OPENING_TOKENS));
const CLOSING_TOKENS = Object.freeze([']', ')', '}']);
const PROPERTY_SEPARATOR = ':';
const ARGUMENT_SEPARATOR = ',';
const RETURN_KEYWORD = 'return';
const COMPARISON_OPERATORS = Object.freeze(['===', '!==', '==', '!=']);
const ASSERTION = Object.freeze({ name: 'assert', listMethod: 'deepEqual', lookbehind: 3, memberAccess: '.', memberAccessLookbehind: 2 });
const OPTION_PREFIX = '-';
const MESSAGE_OPTIONS = Object.freeze(['-m', GIT_QUIET_MESSAGE_OPTION]);
const TOKEN_GRAMMAR = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\[\s\S]|[^'\\])*'|"(?:\\[\s\S]|[^"\\])*"|`(?:\\[\s\S]|[^`\\])*`|\/(?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\n\\])+\/[dgimsuvy]*|[\w$]+|\.\.\.|===|!==|==|!=|[^\s]/g;
const COMMENT_OPENING = /^\/(?=[/*])/;
const LITERAL_OPENING = /^["'`]/;
const SPREAD_ARGUMENT = /^\.\.\. [\w$]+$/;
const IDENTIFIER_OPENING = /^[\w$]/;
const REPOSITORY_MAKER_NAME = /^make\w*Repo$/;
const SCOPED_PACKAGE_NAME = /^@[^/]+\//;
const RUNNER_OFFSETS = Object.freeze({ g: Object.freeze([0, 1]), gs: Object.freeze([0]), git: Object.freeze([0, 1]), gitIn: Object.freeze([1, 2]) });
const SEQUENCE_START = 0;
const FIRST_ARGUMENT_POSITION = 0;
const NEIGHBOR_TOKEN_OFFSET = 1;
const NEIGHBOR_ARGUMENT_OFFSET = 1;
const LAST_ELEMENT_OFFSET = -1;
const ARGUMENT_NOT_FOUND = -1;
const SINGLE_ARGUMENT = 1;
const QUOTE_WIDTH = 1;
const OPTION_PAIR_LENGTH = 2;
const CLONE_MINIMUM_ARGUMENTS = 3;
const FIRST_LINE = 1;
const PASSING = 'passing';
const INVOKING = 'invoking';
const UNCLASSIFIED = 'unclassified';

const runProcess = ({ program, argumentsList, directory, environment }, expectedStatus = SUCCESS_EXIT) => {
  const { error, signal, status, stdout: output, stderr: diagnostics } = spawnProcess(program, argumentsList, {
    cwd: directory, env: environment, encoding: TEXT_ENCODING, maxBuffer: GIT_MAXIMUM_BUFFER,
  });
  assert.ifError(error);
  assert.equal(signal, null);
  assert.equal(status, expectedStatus, `${program} ${argumentsList.join(SPACE)} in ${directory}: ${output}${diagnostics}`);
  return { output, diagnostics };
};
const runGit = (argumentsList, scope) => runProcess({ ...scope, program: GIT_COMMAND, argumentsList }).output;
const listTracked = (environment) => {
  const location = resolveGitLocation(repositoryRoot, { env: environment });
  assert.equal(location.state, WORK_TREE, location.cause);
  assert.equal(resolve(location.top), repositoryRoot);
  return runGit(TRACKED_FILE_ARGUMENTS, { directory: repositoryRoot, environment }).split(ZERO_BYTE_SEPARATOR).filter(Boolean);
};
const tokenize = (source) => {
  const tokens = [];
  const openings = [];
  for (const match of source.matchAll(TOKEN_GRAMMAR)) {
    const [spelling] = match;
    if (COMMENT_OPENING.test(spelling)) continue;
    const isLiteral = LITERAL_OPENING.test(spelling);
    const token = {
      spelling, word: isLiteral ? spelling.slice(QUOTE_WIDTH, -QUOTE_WIDTH) : spelling,
      isLiteral, position: tokens.length, offset: match.index, parent: openings.at(LAST_ELEMENT_OFFSET),
    };
    tokens.push(token);
    if (openingTokens.includes(spelling)) openings.push(token);
    if (CLOSING_TOKENS.includes(spelling) && openings.length) openings.pop().end = token.position;
  }
  return tokens;
};
const splitArguments = (tokens, parent) => {
  const separators = tokens.slice(parent.position + NEIGHBOR_TOKEN_OFFSET, parent.end)
    .filter((token) => token.parent === parent && token.spelling === ARGUMENT_SEPARATOR).map((token) => token.position);
  const bounds = [parent.position, ...separators, parent.end];
  return bounds.slice(SEQUENCE_START, LAST_ELEMENT_OFFSET)
    .map((start, index) => tokens.slice(start + NEIGHBOR_TOKEN_OFFSET, bounds[index + NEIGHBOR_ARGUMENT_OFFSET])).filter((part) => part.length);
};
const spellArgument = (part) => part.map((token) => token.spelling).join(SPACE);
const hasOnlyGlobalOptions = (parts) => {
  const [firstPart = [], secondPart] = parts;
  const [option] = firstPart;
  return !parts.length || (parts.length === SINGLE_ARGUMENT && SPREAD_ARGUMENT.test(spellArgument(firstPart)))
    || (parts.length === OPTION_PAIR_LENGTH && option?.word === GIT_CONFIGURATION_OPTION
      && secondPart.length === SINGLE_ARGUMENT);
};
const hasGitInvocationPrefix = (prefix) => prefix.some(([first, ...rest], index) => first?.word === GIT_COMMAND && !rest.length
  && hasOnlyGlobalOptions(prefix.slice(index + NEIGHBOR_ARGUMENT_OFFSET)));
const readRunnerOffsets = (callee) => (Object.hasOwn(RUNNER_OFFSETS, callee) ? RUNNER_OFFSETS[callee] : []);
const hasInvocationPrefix = (prefix, callee) => readRunnerOffsets(callee).some((offset) =>
  prefix.length >= offset && hasOnlyGlobalOptions(prefix.slice(offset))
    && prefix.slice(SEQUENCE_START, offset).every(([first, ...rest]) => first && !rest.length && IDENTIFIER_OPENING.test(first.word)))
  || hasGitInvocationPrefix(prefix);
const isCommandShape = ({ word, followingWord, remainingCount, hasOptionOrEnd }) => {
  if (word === SUBMODULE_COMMAND) return SUBMODULE_OPERATIONS.includes(followingWord);
  if (word === CLONE_COMMAND) return remainingCount >= CLONE_MINIMUM_ARGUMENTS;
  return hasOptionOrEnd;
};
const isAssertion = (tokens, opening) => opening.spelling === OPENING_TOKENS.call
  && tokens[opening.position - ASSERTION.lookbehind]?.spelling === ASSERTION.name
  && tokens[opening.position - ASSERTION.memberAccessLookbehind]?.spelling === ASSERTION.memberAccess;
const classifyLiteral = (tokens, token) => {
  const { parent, word } = token;
  const previous = tokens[token.position - NEIGHBOR_TOKEN_OFFSET]?.spelling;
  if ((previous === PROPERTY_SEPARATOR && parent?.spelling === OPENING_TOKENS.object) || previous === RETURN_KEYWORD
    || COMPARISON_OPERATORS.includes(previous)
    || COMPARISON_OPERATORS.includes(tokens[token.position + NEIGHBOR_TOKEN_OFFSET]?.spelling)) return PASSING;
  const insideArray = parent?.spelling === OPENING_TOKENS.array;
  const insideCall = parent?.spelling === OPENING_TOKENS.call;
  if (!insideArray && !insideCall) return UNCLASSIFIED;
  const parts = splitArguments(tokens, parent);
  const position = parts.findIndex(([first, ...rest]) => first === token && !rest.length);
  if (position === ARGUMENT_NOT_FOUND) return UNCLASSIFIED;
  const words = parts.map(([first, ...rest]) => rest.length ? spellArgument([first, ...rest]) : first.word);
  const [firstWord] = words;
  const [, [secondArgumentOpening] = []] = parts;
  const callee = tokens[parent.position - NEIGHBOR_TOKEN_OFFSET]?.spelling;
  const followingWord = words[position + NEIGHBOR_ARGUMENT_OFFSET];
  const remainingCount = parts.length - position;
  const hasOptionOrEnd = followingWord?.startsWith(OPTION_PREFIX) || remainingCount === SINGLE_ARGUMENT;
  const hasCommandShape = isCommandShape({ word, followingWord, remainingCount, hasOptionOrEnd });
  const prefix = parts.slice(SEQUENCE_START, position);
  const isAssertionList = insideArray && parts.length === SINGLE_ARGUMENT && tokens.slice(SEQUENCE_START, parent.position).some((opening) =>
    isAssertion(tokens, opening) && opening.end > parent.position
      && tokens[opening.position - NEIGHBOR_TOKEN_OFFSET]?.spelling === ASSERTION.listMethod);
  const states = [
    [PASSING, isAssertion(tokens, parent) || isAssertionList],
    [PASSING, MESSAGE_OPTIONS.includes(words[position - NEIGHBOR_ARGUMENT_OFFSET])],
    [PASSING, insideCall && REPOSITORY_MAKER_NAME.test(callee ?? EMPTY_TEXT)],
    [PASSING, insideCall && callee === GIT_COMMAND && position === FIRST_ARGUMENT_POSITION
      && secondArgumentOpening?.spelling === OPENING_TOKENS.array],
    [INVOKING, insideArray && hasCommandShape && (hasOnlyGlobalOptions(prefix) || hasGitInvocationPrefix(prefix))],
    [INVOKING, insideCall && hasCommandShape && hasInvocationPrefix(prefix, callee)],
    [PASSING, insideArray && words.slice(SEQUENCE_START, position).some((argument) => SCOPED_PACKAGE_NAME.test(argument))],
    [PASSING, insideArray && parts.every(([first, ...rest]) => first?.isLiteral && !rest.length)
      && ((position > FIRST_ARGUMENT_POSITION && !REPOSITORY_COMMANDS.includes(firstWord) && !firstWord.startsWith(OPTION_PREFIX))
        || (word === INITIALIZE_COMMAND && parts.length > SINGLE_ARGUMENT && !hasOptionOrEnd))],
  ];
  const [state] = states.find(([, proven]) => proven) ?? [];
  return state ?? UNCLASSIFIED;
};
const scanSources = (sources) => {
  const findings = { invoking: [], unclassified: [] };
  for (const { path, text } of sources) {
    const tokens = tokenize(text);
    for (const token of tokens.filter(({ isLiteral, word }) => isLiteral && REPOSITORY_COMMANDS.includes(word))) {
      findings[classifyLiteral(tokens, token)]?.push({ path, line: text.slice(SEQUENCE_START, token.offset).split(LINE_FEED).length });
    }
  }
  return findings;
};
const SECOND_LINE = 2;
const UNCLASSIFIED_SOURCES = Object.freeze([Object.freeze(["\nconst word = 'init';", SECOND_LINE]), Object.freeze(["toString('init', '-q')", FIRST_LINE])]);
const shapeSources = Object.freeze({
  [INVOKING]: Object.freeze([
    "['init', '-q']", '[`init`]', '["clone", bare, other]', "g('init', '-q')",
    "git('setup', 'init', '-q')", "git(cwd, 'init', '-q')", "gitIn(root, env, 'init', '-q')",
    "sh(dir, 'git', 'init', '-q')", "[['init', '-q'], ['config', 'user.name', 'x']]",
    "git(cwd, '-c', 'protocol.file.allow=always', 'submodule', 'add')", "[...IDENTITY, 'init', '-q', '--bare', cwd]",
    "['submodule', 'update', '--init']", "['git', 'init', '-q']", "assert(g('init', '-q'))",
  ]),
  [PASSING]: Object.freeze([
    "['commit', '-m', 'init']", "['commit', '-qm', 'submodule']", "['init', 'email', 'name']",
    "['binary', 'submodule', 'non-regular']", "assert.deepEqual([...(hit ? [] : ['init'])], [])",
    "({ event: 'init' })", "assert.equal(x.kind, 'submodule')", "return 'submodule'",
    "makeRepo('submodule')", "// 'init'\n/* 'clone' */", "assert.ok(ok, 'git init for the move lines')",
    "spawnSync('npx', ['@sabaiway/agent-workflow-kit@latest', 'init'])", '/git init .* failed/',
  ]),
  [UNCLASSIFIED]: Object.freeze(UNCLASSIFIED_SOURCES.map(([text]) => text)),
});
const SHAPE_TITLE = 'classifies the shape table and reports each unclassified literal with its line';
const TRACKED_TITLE = 'finds no invoking source or unclassified literal in the tracked canonical tree';
const CENSUS_TITLE = 'spec:fixture-isolation/S5 the invocation census';
const isCanonicalSource = (path) => path.endsWith(MODULE_EXTENSION) && path !== CENSUS_PATH && !HELPER_PATHS.includes(path)
  && !MIRROR_PAIRS.some(({ mirror }) => mirror.endsWith(PATH_SEPARATOR) ? path.startsWith(mirror) : path === mirror);

describe(CENSUS_TITLE, () => {
  it(SHAPE_TITLE, () => {
    const sources = Object.values(shapeSources).flatMap((shapes) => shapes.map((text) => ({ path: text, text })));
    assert.deepEqual(scanSources(sources), {
      invoking: shapeSources[INVOKING].map((path) => ({ path, line: FIRST_LINE })),
      unclassified: UNCLASSIFIED_SOURCES.map(([path, line]) => ({ path, line })),
    });
  });
  it(TRACKED_TITLE, (context) => {
    const sources = listTracked(makeEnvironment(makeTemporaryDirectory(context))).filter(isCanonicalSource)
      .map((path) => ({ path, text: readFile(join(repositoryRoot, path), TEXT_ENCODING) }));
    const findings = scanSources(sources);
    const message = Object.entries(findings).flatMap(([state, sites]) =>
      sites.map(({ path, line }) => `${state} ${path}:${line}`)).join(LINE_FEED);
    assert.deepEqual(findings, { invoking: [], unclassified: [] }, message);
  });
});

const MAINTENANCE_SETTING = 'maintenance.auto';
const DISABLED_SETTING = 'false';
const ASSIGNMENT_SEPARATOR = '=';
const MAINTENANCE_OVERRIDE = MAINTENANCE_SETTING + ASSIGNMENT_SEPARATOR + DISABLED_SETTING;
const fixtureOptions = Object.freeze([...gitIdentityOptions, GIT_CONFIGURATION_OPTION, 'protocol.file.allow=always']);
const COMMIT_ARGUMENTS = Object.freeze([GIT_COMMIT_COMMAND, '--allow-empty', GIT_QUIET_MESSAGE_OPTION, 'fixture']);
const TRACE_FILE = 'git.trace';
const TRACE_EVENTS = Object.freeze({ commandStart: 'start', childStart: 'child_start' });
const MAINTENANCE_COMMAND = 'maintenance';
const TRACE_TITLE = 'finds maintenance children in written traces';
const MISSING_START_EVENT = 'missing start event for';
const MAINTENANCE_TITLE = 'spec:fixture-isolation/S6 fixture commands start no maintenance child';
const REPOSITORY_DIRECTORY = 'repository';
const SOURCE_DIRECTORY = 'source';
const SUPERPROJECT_DIRECTORY = 'superproject';
const BARE_OPTION = '--bare';
const PUSH_REFSPEC = 'HEAD:refs/heads/main';
const SUBMODULE_DIRECTORY = 'vendor';
const INITIALIZE_OPTION = '--init';
const INITIALIZE_MAINTENANCE_TITLE = 'sets local maintenance immediately after init with';
const CLONE_MAINTENANCE_TITLE = 'sets local maintenance on the clone command';
const QUIET_COMMIT_TITLE = 'commits quietly with';
const QUIET_OPERATIONS_TITLE = 'clone, submodule and push commands keep maintenance disabled';
const TRANSFER_OPERATIONS = Object.freeze([CLONE_COMMAND, ...SUBMODULE_OPERATIONS, PUSH_COMMAND]);
const buildLocalQuery = (directory) => [GIT_WORKING_DIRECTORY_OPTION, directory, GIT_CONFIGURATION_COMMAND, GIT_LOCAL_OPTION, MAINTENANCE_SETTING];
const loadRepositoryHelper = async (path) => (await import(convertPathToFileAddress(join(repositoryRoot, path)).href)).makeFixtureRepo;
const commitFixture = (run, directory) => run([GIT_WORKING_DIRECTORY_OPTION, directory, ...COMMIT_ARGUMENTS]);
const checkMaintenanceSetting = (run, directory) => assert.equal(run(buildLocalQuery(directory)).trim(), DISABLED_SETTING, directory);
const readMaintenanceChildren = (path, commands) => {
  const events = readFile(path, TEXT_ENCODING).split(LINE_FEED).filter(Boolean).map((line) => JSON.parse(line));
  assert.ok(commands.every((command) => events.some(({ event, argv: argumentsList }) => event === TRACE_EVENTS.commandStart
    && command.every((word) => argumentsList?.includes(word)) && !argumentsList.includes(MAINTENANCE_COMMAND))),
  `${path}: ${MISSING_START_EVENT} ${commands.map((command) => command.join(SPACE)).join(LINE_FEED)}`);
  return events.filter(({ event, argv: argumentsList }) => event === TRACE_EVENTS.childStart && argumentsList?.includes(MAINTENANCE_COMMAND));
};
const makeTraceScope = (context) => {
  const home = makeTemporaryDirectory(context);
  const path = join(home, TRACE_FILE);
  const run = (argumentsList, extraEnvironment) =>
    runGit([...fixtureOptions, ...argumentsList], { directory: home, environment: makeEnvironment(home, extraEnvironment) });
  return { home, path, run, runTraced: (argumentsList) => run(argumentsList, { GIT_TRACE2_EVENT: path }) };
};
const checkQuietCommit = ({ path, run, runTraced, directory, commands = [] }) => {
  checkMaintenanceSetting(run, directory);
  commitFixture(runTraced, directory);
  assert.deepEqual(readMaintenanceChildren(path, [...commands, [GIT_COMMIT_COMMAND]]), [], path);
};
const recordCommands = (exercise, run = () => undefined) => {
  const calls = [];
  const created = exercise((command) => {
    calls.push(command);
    return run(command);
  });
  return { calls, created };
};
const makeSuperprojectClone = ({ home, run, superproject, source }) => {
  addFixtureSubmodule(run, superproject, source, SUBMODULE_DIRECTORY);
  commitFixture(run, superproject);
  return cloneFixtureRepository(run, superproject, join(home, REPOSITORY_DIRECTORY));
};
const checkSubmodule = ({ scope, source, operation, makeRepository }) => {
  const { home, run, runTraced } = scope;
  const superproject = makeRepository(run, join(home, SUPERPROJECT_DIRECTORY));
  commitFixture(run, superproject);
  const isAdding = operation === GIT_ADD_COMMAND;
  const checkout = isAdding ? superproject : makeSuperprojectClone({ home, run, superproject, source });
  const { calls, created } = recordCommands((record) => isAdding
    ? [addFixtureSubmodule(record, checkout, source, SUBMODULE_DIRECTORY)]
    : updateFixtureSubmodules(record, checkout, [INITIALIZE_OPTION]), runTraced);
  const directory = join(checkout, SUBMODULE_DIRECTORY);
  const argumentsList = isAdding ? [source, SUBMODULE_DIRECTORY] : [INITIALIZE_OPTION];
  assert.deepEqual(created, [directory]);
  assert.deepEqual(calls, [
    [GIT_WORKING_DIRECTORY_OPTION, checkout, GIT_CONFIGURATION_OPTION, MAINTENANCE_OVERRIDE, SUBMODULE_COMMAND, operation, ...argumentsList],
    [...buildLocalQuery(directory), DISABLED_SETTING],
  ]);
  checkQuietCommit({ ...scope, directory, commands: [[SUBMODULE_COMMAND, operation]] });
};
const checkTransfer = ({ context, source, operation, makeRepository }) => {
  const scope = makeTraceScope(context);
  const { home, path, run, runTraced } = scope;
  if (operation === CLONE_COMMAND) {
    const directory = cloneFixtureRepository(runTraced, source, join(home, REPOSITORY_DIRECTORY));
    return checkQuietCommit({ ...scope, directory, commands: [[CLONE_COMMAND]] });
  }
  if (SUBMODULE_OPERATIONS.includes(operation)) return checkSubmodule({ scope, source, operation, makeRepository });
  const bare = makeRepository(run, join(home, REPOSITORY_DIRECTORY), [BARE_OPTION]);
  checkMaintenanceSetting(run, bare);
  runTraced([GIT_WORKING_DIRECTORY_OPTION, source, PUSH_COMMAND, bare, PUSH_REFSPEC]);
  assert.deepEqual(readMaintenanceChildren(path, [[PUSH_COMMAND]]), [], path);
};

describe(MAINTENANCE_TITLE, () => {
  it(TRACE_TITLE, (context) => {
    const home = makeTemporaryDirectory(context);
    const start = { event: TRACE_EVENTS.commandStart, argv: [GIT_COMMAND, GIT_COMMIT_COMMAND] };
    const child = { event: TRACE_EVENTS.childStart, argv: [GIT_COMMAND, MAINTENANCE_COMMAND] };
    const readChildren = () => readMaintenanceChildren(join(home, TRACE_FILE), [[GIT_COMMIT_COMMAND]]);
    const expectChildren = (children) => () => assert.deepEqual(readChildren(), children);
    const expectMissingStart = () => assert.throws(readChildren, (error) => error.message.includes(`${MISSING_START_EVENT} ${GIT_COMMIT_COMMAND}`));
    const traces = [[[start], expectChildren([])], [[start, child], expectChildren([child])], [[], expectMissingStart], [[child], expectMissingStart]];
    for (const [events, check] of traces) {
      writeFixtureText(home, { relativePath: TRACE_FILE, text: events.map((event) => JSON.stringify(event)).join(LINE_FEED) });
      check();
    }
  });
  for (const path of HELPER_PATHS) {
    it(`${INITIALIZE_MAINTENANCE_TITLE} ${path}`, async () => {
      const makeRepository = await loadRepositoryHelper(path);
      const { calls } = recordCommands((record) => makeRepository(record, REPOSITORY_DIRECTORY));
      assert.deepEqual(calls, [[INITIALIZE_COMMAND, REPOSITORY_DIRECTORY],
        [GIT_WORKING_DIRECTORY_OPTION, REPOSITORY_DIRECTORY, GIT_CONFIGURATION_COMMAND, MAINTENANCE_SETTING, DISABLED_SETTING]]);
    });
    it(`${QUIET_COMMIT_TITLE} ${path}`, async (context) => {
      const makeRepository = await loadRepositoryHelper(path);
      const scope = makeTraceScope(context);
      const directory = makeRepository(scope.run, join(scope.home, REPOSITORY_DIRECTORY));
      checkQuietCommit({ ...scope, directory });
    });
  }
  it(CLONE_MAINTENANCE_TITLE, () => {
    const { calls } = recordCommands((record) => cloneFixtureRepository(record, SOURCE_DIRECTORY, REPOSITORY_DIRECTORY));
    assert.deepEqual(calls, [[CLONE_COMMAND, GIT_CONFIGURATION_OPTION, MAINTENANCE_OVERRIDE, SOURCE_DIRECTORY, REPOSITORY_DIRECTORY]]);
  });
  it(QUIET_OPERATIONS_TITLE, async (context) => {
    const makeRepository = await loadRepositoryHelper(ROOT_HELPER);
    const { home, run } = makeTraceScope(context);
    const source = makeRepository(run, join(home, SOURCE_DIRECTORY));
    commitFixture(run, source);
    for (const operation of TRANSFER_OPERATIONS) {
      await context.test(operation, (cell) => checkTransfer({ context: cell, source, operation, makeRepository }));
    }
  });
});

const FAMILY_DIRECTORY = 'agent-workflow-memory/references/scripts';
const SUPPORT_INDEX = 'test-support/index.mjs';
const straySpecifier = portablePath.join(PARENT_DIRECTORY, PARENT_DIRECTORY, FAMILY_DIRECTORY, SUPPORT_INDEX);
const MISSING_EXPORT = 'fixtureScopeMissingExport';
const STRAY_FILE = 'stray-import.mjs';
const TEST_REPOSITORIES_PLACEMENT = '.test-repos/without-git';
const IGNORED_FOLDERS = Object.freeze([TEST_REPOSITORIES_PLACEMENT, 'node_modules/without-git']);
const UNTRACKED_FOLDER = 'fixture-scope/nested';
const TEST_ARGUMENTS = Object.freeze(['--test', '--test-reporter=tap', FAMILY_DIRECTORY + PATH_SEPARATOR + 'family.test.mjs']);
const FAILURE_EXIT = 1;
const FAMILY_TITLE = 'spec:fixture-isolation/S11 the family walk ignores fixture scopes and reads untracked sources';
const FAMILY_PASS_SUMMARY = /# pass [1-9]\d*\r?\n# fail 0\b/;
const STAGE_ARGUMENTS = Object.freeze([GIT_ADD_COMMAND, '--force', '.']);
const UNTRACKED_ARGUMENTS = Object.freeze([...TRACKED_FILE_ARGUMENTS, '--others']);
const IGNORED_PATH_ARGUMENTS = Object.freeze([...UNTRACKED_ARGUMENTS, '--exclude-from', GIT_IGNORE_FILE, '--', ...IGNORED_FOLDERS]);
const VISIBLE_PATH_ARGUMENTS = Object.freeze([...UNTRACKED_ARGUMENTS, '--exclude-standard', '--']);
const RECURSIVE_DIRECTORY = Object.freeze({ recursive: true });
const PRESERVE_SYMLINKS = Object.freeze({ verbatimSymlinks: true });
const TEMPORARY_DIRECTORY_VARIABLE = 'TMPDIR';
it(FAMILY_TITLE, async (context) => {
  const makeRepository = await loadRepositoryHelper(ROOT_HELPER);
  const home = makeTemporaryDirectory(context);
  const environment = makeEnvironment(home, { [TEMPORARY_DIRECTORY_VARIABLE]: findTemporaryDirectory() });
  const directory = makeRepository((command) => runGit(command, { directory: home, environment }), join(home, REPOSITORY_DIRECTORY));
  for (const path of listTracked(environment)) {
    makeDirectory(getDirectoryName(join(directory, path)), RECURSIVE_DIRECTORY);
    copyPath(join(repositoryRoot, path), join(directory, path), PRESERVE_SYMLINKS);
  }
  runGit(STAGE_ARGUMENTS, { directory, environment });
  const supportIndex = join(directory, FAMILY_DIRECTORY, SUPPORT_INDEX);
  const text = `import { ${MISSING_EXPORT} } from '${straySpecifier}';${LINE_FEED}`;
  for (const folder of IGNORED_FOLDERS) {
    writeFixtureText(directory, { relativePath: join(folder, STRAY_FILE), text });
    assert.equal(resolve(directory, folder, straySpecifier), supportIndex);
  }
  assert.equal(runGit(IGNORED_PATH_ARGUMENTS, { directory, environment }), EMPTY_TEXT);
  const family = { directory, program: process.execPath, argumentsList: TEST_ARGUMENTS, environment };
  assert.match(runProcess(family).output, FAMILY_PASS_SUMMARY);
  const path = join(UNTRACKED_FOLDER, STRAY_FILE);
  makeDirectory(getDirectoryName(join(directory, path)), RECURSIVE_DIRECTORY);
  moveFile(join(directory, TEST_REPOSITORIES_PLACEMENT, STRAY_FILE), join(directory, path));
  assert.equal(resolve(getDirectoryName(join(directory, path)), straySpecifier), supportIndex);
  assert.equal(runGit([...VISIBLE_PATH_ARGUMENTS, path], { directory, environment }), `${path}${ZERO_BYTE_SEPARATOR}`);
  const { output: failureOutput, diagnostics } = runProcess(family, FAILURE_EXIT);
  for (const name of [SUPPORT_INDEX, MISSING_EXPORT]) assert.ok((failureOutput + diagnostics).includes(name), name);
});
