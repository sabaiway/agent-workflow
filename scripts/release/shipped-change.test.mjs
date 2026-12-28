import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync as spawnSynchronously } from 'node:child_process';
import { readFileSync as readFile, rmSync as removePath } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath as convertFileAddressToPath } from 'node:url';
import { writeFixtureJson, writeFixtureText } from '../../agent-workflow-kit/references/scripts/test-support/index.mjs';
import { cloneFixtureRepo as cloneFixtureRepository, makeFixtureRepo as makeFixtureRepository } from '../testing/fixture-repo.mjs';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING, TEXT_TYPE } from '../testing/process-text/index.mjs';
import {
  copyRepositoryTemplate, GIT_ADD_ARGUMENTS, GIT_COMMIT_COMMAND, GIT_CONFIGURATION_OPTION, GIT_DIRECTORY, GIT_DIRECTORY_VARIABLE,
  GIT_HEAD, gitIdentityOptions, GIT_IGNORE_FILE, GIT_QUIET_MESSAGE_OPTION, GIT_REVISION_COMMAND, GIT_SHOW_COMMAND, makeEnvironment,
  makeRepositoryTemplate, makeTemporaryDirectory, runGit as runFixtureGit,
} from '../testing/repository-builders/index.mjs';
import { runGitProcess } from '../../agent-workflow-kit/tools/git-process/index.mjs';

const SCRIPT = './shipped-change.mjs';
const scriptPath = convertFileAddressToPath(new URL(SCRIPT, import.meta.url));
const DIRECTORY = 'agent-workflow-memory';
const VERSION = '1.0.0';
const TAG = `${DIRECTORY}-v${VERSION}`;
const PACKAGE_NAME = `@fixture/${DIRECTORY}`;
const MANIFEST = Object.freeze({ name: PACKAGE_NAME, version: VERSION });
const FRESH_INTEGRITY = 'sha512-fresh';
const PUBLISHED_INTEGRITY = 'sha512-published';
const PACK_FILENAME = 'fixture-agent-workflow-memory-1.0.0.tgz';
const PACK_ENTRY = Object.freeze({ filename: PACK_FILENAME, integrity: FRESH_INTEGRITY });
const ARRAY_RECORD = Object.freeze([PACK_ENTRY]);
const INVALID_JSON = '{';
const NON_STRING_FIELD = 17;
const PACK_RECORD = 'pack.json';
const PACKUMENT = 'packument.json';
const OUTPUT = 'output';
const RETAINED_OUTPUT = 'retained=yes\n';
const WORKFLOW = '.github/workflows/_publish-one.yml';
const TAG_LINE = 'tag="${{ inputs.dir }}-v$ver"\n';
const INVALID_WORKFLOW = Object.freeze({ relativePath: WORKFLOW, text: 'tag="${{ inputs.dir }}@$ver"\n' });
const TAG_WORKFLOW = Object.freeze({ relativePath: WORKFLOW, text: TAG_LINE });
const ROOT_MANIFEST = 'package.json';
const PACKAGE_MANIFEST = `${DIRECTORY}/${ROOT_MANIFEST}`;
const PACKAGE_SOURCE = `${DIRECTORY}/index.js`;
const OUTSIDE_SOURCE = 'other/index.js';
const ROOT_RULE_FILES = Object.freeze(['.gitattributes', GIT_IGNORE_FILE, '.npmignore']);
const ROOT_PATHS = Object.freeze([...ROOT_RULE_FILES, ROOT_MANIFEST]);
const baseFiles = Object.freeze([
  Object.freeze({ relativePath: PACKAGE_SOURCE, text: 'export const count = 1;\n' }),
  TAG_WORKFLOW,
  Object.freeze({ relativePath: ROOT_MANIFEST, text: '{"private":true}\n' }),
  Object.freeze({ relativePath: OUTSIDE_SOURCE, text: 'outside\n' }),
  ...ROOT_RULE_FILES.map((relativePath) => (Object.freeze({ relativePath, text: EMPTY_TEXT }))),
]);
const CHANGED_TEXT = 'changed\n';
const CHANGED_ROOT_MANIFEST = '{"private":false}\n';
const PACK_COMMAND = 'node index.js';
const PREPACK = 'prepack';
const LATER_MANIFEST = Object.freeze({ ...MANIFEST, version: '9.9.9', scripts: Object.freeze({ [PREPACK]: PACK_COMMAND }) });
const JUDGE_FLAGS = Object.freeze({ root: '--root', directory: '--dir', targetRevision: '--to',
  packRecordFile: '--packed', packumentFile: '--packument', outputFile: '--github-output' });
const FILENAME_FLAG = '--filename';
const PREVIOUS = 'previous';
const ABSENT = 'absent';
const CURRENT = 'current';
const YES = 'yes';
const NO = 'no';
const DRIFT_LINE = 'differing integrities, unchanged covered source and no pack declarations';
const REPAIR_LINE = 'differing integrities, repair the current lightweight tag';
const ELSEWHERE_LINE = 'equal integrities, tag at another commit';
const EQUAL_REPAIR_LINE = 'equal integrities, repair the absent or current tag';
const CHANGE_EXIT = 1;
const FAILURE_EXIT = 2;
const ERROR_PREFIX = '::error::';
const ONE_LINE = /^[^\n]+\n$/u;
const BUMP = 'bump';
const DISABLED_DEADLINE = 0;
const REPOSITORY_DIRECTORY = 'repository';
const ORIGIN_DIRECTORY = 'origin.git';
const OTHER_REPOSITORY = 'other-repository';
const ORIGIN = 'origin';
const TAG_REFERENCE = `refs/tags/${TAG}`;
const BRANCH_NAMESPACE = 'refs/heads/';
const BARE_ARGUMENTS = Object.freeze(['--bare']);
const PUSH = 'push';
const REMOTE = 'remote';
const ADD_ORIGIN = Object.freeze([REMOTE, 'add', ORIGIN]);
const REPLACE_ORIGIN = Object.freeze([REMOTE, 'set-url', ORIGIN]);
const TAG_COMMAND = 'tag';
const ANNOTATION = Object.freeze(['-a', '-m', 'fixture tag']);
const COMMIT = Object.freeze([GIT_COMMIT_COMMAND, '--allow-empty', GIT_QUIET_MESSAGE_OPTION, 'fixture change']);
const identityOptions = Object.freeze([
  ...gitIdentityOptions, GIT_CONFIGURATION_OPTION, 'commit.gpgsign=false', GIT_CONFIGURATION_OPTION, 'tag.gpgsign=false',
]);
const TOP_LEVEL = Object.freeze([GIT_REVISION_COMMAND, '--show-toplevel']);
const VERIFY_COMMIT = Object.freeze([GIT_REVISION_COMMAND, '--verify', '--end-of-options']);
const HEAD_QUERY = Object.freeze([GIT_REVISION_COMMAND, GIT_HEAD]);
const FETCH = 'fetch';
const LIST_REMOTE = 'ls-remote';
const FETCH_ARGUMENTS = Object.freeze([FETCH, '--no-tags', ORIGIN]);
const DIFF_ARGUMENTS = Object.freeze(['--literal-pathspecs', 'diff', '--name-only', '--no-renames', '-z']);
const PATH_SEPARATOR = '--';
const PEELED_TAG_REFERENCE = `${TAG_REFERENCE}^{}`;
const TAG_QUERY = Object.freeze([LIST_REMOTE, ORIGIN, TAG_REFERENCE, PEELED_TAG_REFERENCE]);
const FIXTURE_TARGET = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const FIXTURE_PREVIOUS = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
const UNIQUE_FILE = 'unique.txt';
const UNIQUE_TEXT = 'only in the remote repository\n';
const OBJECT_DIRECTORY = 'objects';
const FANOUT_LENGTH = 2;
const FIRST_POSITION = 0;
const NEXT_POSITION = 1;
const READER = 'spec:shipped-change/S1';
const JUDGMENT = 'spec:shipped-change/S2';
const FAILURE = 'spec:shipped-change/S3';
const COMMITTED = 'spec:shipped-change/S4';

const runWithoutDeadline = (commandArguments, options) =>
  runGitProcess(commandArguments, { ...options, deadlineMs: DISABLED_DEADLINE });
const bindFixtureGit = (root) => (commandArguments) => runFixtureGit(root, [...identityOptions, ...commandArguments]).trim();
const writeRecord = (fixture, text) => writeFixtureText(fixture.temporary, { relativePath: PACK_RECORD, text });
const writeOutput = (fixture, text) => writeFixtureText(fixture.temporary, { relativePath: OUTPUT, text });
const makeScope = (context, publishedIntegrity = PUBLISHED_INTEGRITY) => {
  const root = makeTemporaryDirectory(context);
  const fixture = { root, temporary: root, directory: DIRECTORY, targetRevision: FIXTURE_TARGET, environment: makeEnvironment(root),
    packRecordFile: join(root, PACK_RECORD), packumentFile: join(root, PACKUMENT), outputFile: join(root, OUTPUT) };
  writeRecord(fixture, JSON.stringify(ARRAY_RECORD));
  writeFixtureJson(root, { relativePath: PACKUMENT, document: { versions: { [VERSION]: { dist: { integrity: publishedIntegrity } } } } });
  writeOutput(fixture, EMPTY_TEXT);
  return fixture;
};
const commitFixture = (runGit) => {
  runGit(GIT_ADD_ARGUMENTS);
  runGit(COMMIT);
  return runGit(HEAD_QUERY);
};
const pushTag = (runGit, { target, annotation = [] }) => {
  runGit([TAG_COMMAND, ...annotation, TAG, target]);
  runGit([PUSH, ORIGIN, TAG_REFERENCE]);
};
const buildTemplate = (temporary) => makeRepositoryTemplate({
  directory: join(temporary, REPOSITORY_DIRECTORY), runner: bindFixtureGit(temporary),
  files: [...baseFiles, { relativePath: PACKAGE_MANIFEST, text: JSON.stringify(MANIFEST) }],
});
const prepareRepository = (fixture, { template, position = PREVIOUS, annotation, baseFile, changedPath, branch }) => {
  const root = join(fixture.temporary, REPOSITORY_DIRECTORY);
  copyRepositoryTemplate({ template, directory: root, runner: bindFixtureGit(fixture.temporary) });
  const runGit = bindFixtureGit(root);
  const origin = makeFixtureRepository(runGit, join(fixture.temporary, ORIGIN_DIRECTORY), BARE_ARGUMENTS);
  runGit([...ADD_ORIGIN, origin]);
  if (baseFile) writeFixtureText(root, baseFile);
  const previous = baseFile ? commitFixture(runGit) : runGit(HEAD_QUERY);
  if (changedPath) writeFixtureText(root, { relativePath: changedPath,
    text: changedPath === ROOT_MANIFEST ? CHANGED_ROOT_MANIFEST : CHANGED_TEXT });
  const targetRevision = commitFixture(runGit);
  if (position !== ABSENT) pushTag(runGit, { target: position === CURRENT ? targetRevision : previous, annotation });
  if (branch) runGit([PUSH, ORIGIN, `${previous}:${BRANCH_NAMESPACE}${branch}`]);
  return { ...fixture, root, runGit, origin, previous, targetRevision };
};
const bindRepository = (temporary) => {
  const templateBuild = {};
  return async (context, options = {}) => {
    templateBuild.promise ??= Promise.resolve().then(() => buildTemplate(temporary));
    const template = await templateBuild.promise;
    return prepareRepository(makeScope(context, options.integrity), { ...options, template });
  };
};
const getJudgeArguments = (fixture) => Object.entries(JUDGE_FLAGS).flatMap(([key, flag]) => [flag, fixture[key]]);
const runInProcess = async (runCommandLine, { fixture, commandArguments = getJudgeArguments(fixture), runGit = runWithoutDeadline }) => {
  const output = [];
  const errors = [];
  const status = await runCommandLine({ commandArguments, environment: fixture.environment, runGit,
    standardOutput: { write: (text) => output.push(text) }, standardError: { write: (text) => errors.push(text) } });
  return { status, standardOutput: output.join(EMPTY_TEXT), standardError: errors.join(EMPTY_TEXT) };
};
const runChild = (fixture, overrides = {}) => {
  const childProcessOutcome = spawnSynchronously(process.execPath, [scriptPath, ...getJudgeArguments(fixture)],
    { cwd: fixture.temporary, env: { ...fixture.environment, ...overrides }, encoding: TEXT_ENCODING });
  assert.ifError(childProcessOutcome.error);
  assert.equal(childProcessOutcome.signal, null);
  return { status: childProcessOutcome.status, standardOutput: childProcessOutcome.stdout, standardError: childProcessOutcome.stderr };
};
const checkCauses = (message, causes) => causes.forEach((cause) => assert.ok(message.includes(cause), `missing ${cause} in ${message}`));
const checkError = (exitCode, causes) => (error) => {
  assert.equal(error.exitCode, exitCode, error.message);
  checkCauses(error.message, causes);
  return true;
};
const checkInvocation = ({ status, standardOutput, standardError }, {
  fixture, exitCode = SUCCESS_EXIT, line, causes = [], output = EMPTY_TEXT,
}) => {
  assert.equal(status, exitCode, standardError);
  assert.equal(standardOutput, line === undefined ? EMPTY_TEXT : line + LINE_FEED);
  assert.equal(readFile(fixture.outputFile, TEXT_ENCODING), output);
  if (exitCode === SUCCESS_EXIT) return assert.equal(standardError, EMPTY_TEXT);
  assert.ok(standardError.startsWith(ERROR_PREFIX), standardError);
  assert.match(standardError, ONE_LINE);
  checkCauses(standardError, causes);
};
const getNoOperationLine = (noOperation) => `noop=${noOperation}${LINE_FEED}`;
const getChangeCauses = (commit, causes = []) =>
  [DIRECTORY, VERSION, FRESH_INTEGRITY, PUBLISHED_INTEGRITY, `tag ${TAG} ${commit}`, BUMP, ...causes];

const ACCEPTS = 'accepts';
const REJECTS = 'rejects';
const ARRAY_RECORD_CASE = Object.freeze([ACCEPTS, 'npm 11 array', ARRAY_RECORD]);
const VALID_RECORDS = Object.freeze([ARRAY_RECORD_CASE, Object.freeze([ACCEPTS, 'npm 12 keyed record', Object.freeze({ [PACKAGE_NAME]: PACK_ENTRY })])]);
const RECORD_CASES = Object.freeze([
  ...VALID_RECORDS, Object.freeze([REJECTS, 'not JSON', INVALID_JSON]), Object.freeze([REJECTS, 'empty array', Object.freeze([])]),
  Object.freeze([REJECTS, 'two entries', Object.freeze([PACK_ENTRY, PACK_ENTRY])]), Object.freeze([REJECTS, 'two keys', Object.freeze({ first: PACK_ENTRY, second: PACK_ENTRY })]),
  Object.freeze([REJECTS, 'missing filename', Object.freeze([Object.freeze({ integrity: FRESH_INTEGRITY })])]), Object.freeze([REJECTS, 'non-string filename', Object.freeze([Object.freeze({ ...PACK_ENTRY, filename: NON_STRING_FIELD })])]),
  Object.freeze([REJECTS, 'missing integrity', Object.freeze([Object.freeze({ filename: PACK_FILENAME })])]), Object.freeze([REJECTS, 'non-string integrity', Object.freeze([Object.freeze({ ...PACK_ENTRY, integrity: NON_STRING_FIELD })])]),
]);
const FILENAME_CASES = Object.freeze([ARRAY_RECORD_CASE, Object.freeze([REJECTS, 'bad record', INVALID_JSON])]);
const MISSING_VERSION = `missing integrity for version ${VERSION}`;
const encodeRecord = (record) => typeof record === TEXT_TYPE ? record : JSON.stringify(record);
const registerReader = (makeRepository) => describe(`${READER} the reader`, () => {
  for (const [kind, description, record] of RECORD_CASES) it(`${READER} reader ${kind} ${description}`, async () => {
    const { readPackRecord } = await import(SCRIPT);
    const readRecord = () => readPackRecord(encodeRecord(record), PACK_RECORD);
    if (kind === ACCEPTS) return assert.deepEqual(readRecord(), PACK_ENTRY);
    assert.throws(readRecord, checkError(FAILURE_EXIT, [PACK_RECORD]));
  });
  for (const [kind, description, record] of FILENAME_CASES) it(`${READER} --filename ${kind} ${description}`, async (context) => {
    const { runCli: runCommandLine } = await import(SCRIPT);
    const fixture = makeScope(context);
    writeRecord(fixture, encodeRecord(record));
    const invocationOutcome = await runInProcess(runCommandLine, { fixture, commandArguments: [FILENAME_FLAG, fixture.packRecordFile] });
    const expectedInvocation = kind === ACCEPTS ? { line: PACK_FILENAME } : { exitCode: FAILURE_EXIT, causes: [fixture.packRecordFile] };
    checkInvocation(invocationOutcome, { fixture, ...expectedInvocation });
  });
  it(`${READER} packument without the version names its file`, async (context) => {
    const { judgeShippedChange } = await import(SCRIPT);
    const fixture = await makeRepository(context);
    writeFixtureJson(fixture.temporary, { relativePath: PACKUMENT, document: { versions: {} } });
    await assert.rejects(judgeShippedChange(fixture, { runGit: runWithoutDeadline }),
      checkError(FAILURE_EXIT, [fixture.packumentFile, MISSING_VERSION]));
  });
  it(`${READER} child exits 2 for a bad packed record`, (context) => {
    const fixture = makeScope(context);
    writeRecord(fixture, INVALID_JSON);
    checkInvocation(runChild(fixture), { fixture, exitCode: FAILURE_EXIT, causes: [fixture.packRecordFile] });
  });
});

const EQUAL = 'equal';
const DIFFERING = 'differing';
const describeNoOperation = (noOperation, judgmentLine) => Object.freeze({ noOperation, judgmentLine });
const integrityOutcomes = Object.freeze([
  Object.freeze([EQUAL, FRESH_INTEGRITY, Object.freeze({
    [PREVIOUS]: describeNoOperation(YES, ELSEWHERE_LINE), [ABSENT]: describeNoOperation(NO, EQUAL_REPAIR_LINE),
    [CURRENT]: describeNoOperation(NO, EQUAL_REPAIR_LINE),
  })]),
  Object.freeze([DIFFERING, PUBLISHED_INTEGRITY, Object.freeze({
    [PREVIOUS]: describeNoOperation(YES, DRIFT_LINE), [ABSENT]: CHANGE_EXIT, [CURRENT]: describeNoOperation(NO, REPAIR_LINE),
  })]),
]);
const tagCases = Object.freeze(integrityOutcomes.flatMap(([description, integrity, outcomes]) => [
  Object.freeze([`${description} integrities with previous tag`, Object.freeze({ integrity }), outcomes[PREVIOUS]]),
  Object.freeze([`${description} integrities with absent tag`, Object.freeze({ integrity, position: ABSENT }), outcomes[ABSENT]]),
  Object.freeze([`${description} integrities with current tag`, Object.freeze({ integrity, position: CURRENT }), outcomes[CURRENT]]),
  Object.freeze([`an annotated current tag refuses ${description} integrities`, Object.freeze({ integrity, position: CURRENT, annotation: ANNOTATION }), FAILURE_EXIT, `annotated tag ${TAG}`]),
]));
const BRANCH_CASES = Object.freeze([
  Object.freeze([`branch ${TAG} with differing integrities`, Object.freeze({ integrity: PUBLISHED_INTEGRITY, position: ABSENT, branch: TAG }), CHANGE_EXIT]),
  Object.freeze([`branch ${TAG_REFERENCE} with differing integrities`, Object.freeze({ integrity: PUBLISHED_INTEGRITY, position: ABSENT, branch: TAG_REFERENCE }),
    FAILURE_EXIT, BRANCH_NAMESPACE + TAG_REFERENCE]),
]);
const declarations = Object.freeze([
  ...[PREPACK, 'prepare', 'postpack'].map((key) => Object.freeze([key, Object.freeze({ scripts: Object.freeze({ [key]: PACK_COMMAND }) })])),
  ...['bundleDependencies', 'bundledDependencies'].map((key) => Object.freeze([key, Object.freeze({ [key]: Object.freeze([]) })])),
]);
const judgmentCases = Object.freeze([
  ...tagCases, ...BRANCH_CASES,
  Object.freeze(['an outside change leaves differing integrities unchanged', Object.freeze({ changedPath: OUTSIDE_SOURCE }), describeNoOperation(YES, DRIFT_LINE)]),
  Object.freeze(['an annotated previous tag reports its peeled commit', Object.freeze({ annotation: ANNOTATION, changedPath: PACKAGE_SOURCE }), CHANGE_EXIT, PACKAGE_SOURCE]),
  ...[PACKAGE_SOURCE, ...ROOT_PATHS].map((path) => Object.freeze([`differing integrities refuse changed ${path}`, Object.freeze({ changedPath: path }), CHANGE_EXIT, path])),
  ...declarations.map(([key, fields]) => Object.freeze([`differing integrities refuse declared ${key}`,
    Object.freeze({ baseFile: Object.freeze({ relativePath: PACKAGE_MANIFEST, text: JSON.stringify({ ...MANIFEST, ...fields }) }) }), CHANGE_EXIT, key])),
]);
const APPEND_CASES = Object.freeze([Object.freeze([PREVIOUS, YES, DRIFT_LINE]), Object.freeze([CURRENT, NO, REPAIR_LINE])]);
const registerJudgment = (makeRepository) => describe(`${JUDGMENT} the judgment`, () => {
  for (const [description, setup, expectedOutcome, cause] of judgmentCases) it(`${JUDGMENT} ${description}`, async (context) => {
    const { judgeShippedChange } = await import(SCRIPT);
    const fixture = await makeRepository(context, setup);
    const judgment = judgeShippedChange(fixture, { runGit: runWithoutDeadline });
    if (expectedOutcome === FAILURE_EXIT) return assert.rejects(judgment, checkError(FAILURE_EXIT, [cause]));
    if (expectedOutcome === CHANGE_EXIT) return assert.rejects(judgment, checkError(CHANGE_EXIT,
      getChangeCauses(setup.position === ABSENT ? ABSENT : fixture.previous, cause ? [cause] : [])));
    assert.deepEqual(await judgment, expectedOutcome);
  });
  for (const [position, noOperation, line] of APPEND_CASES) it(`${JUDGMENT} CLI appends exactly noop=${noOperation}`, async (context) => {
    const { runCli: runCommandLine } = await import(SCRIPT);
    const fixture = await makeRepository(context, { position });
    writeOutput(fixture, RETAINED_OUTPUT);
    checkInvocation(await runInProcess(runCommandLine, { fixture }),
      { fixture, line, output: RETAINED_OUTPUT + getNoOperationLine(noOperation) });
  });
  it(`${JUDGMENT} child exits 1 for a changed package file`, async (context) => {
    const fixture = await makeRepository(context, { changedPath: PACKAGE_SOURCE });
    checkInvocation(runChild(fixture), { fixture, exitCode: CHANGE_EXIT, causes: getChangeCauses(fixture.previous, [PACKAGE_SOURCE]) });
  });
});

const MISSING = 'missing';
const REPEATED = 'repeated';
const flags = Object.freeze([...Object.values(JUDGE_FLAGS), FILENAME_FLAG]);
const HOSTILE_ENVIRONMENT = Object.freeze({
  [GIT_DIRECTORY_VARIABLE]: '/foreign/git', GIT_WORK_TREE: '/foreign/tree', GIT_COMMON_DIR: '/foreign/common',
  GIT_CONFIG_COUNT: '1', git_object_directory: '/foreign/objects', LC_ALL: 'en_US.UTF-8', FIXTURE_MARKER: 'retained',
});
const GIT_PREFIX = /^[Gg][Ii][Tt]_/u;
const GIT_LOCALE = 'C';
const MISSING_ORIGIN = 'missing.git';
const INVALID_ROOT = 'invalid repository root';
const NO_STRING_VERSION = 'expected a string version';
const versionlessManifest = Object.freeze({ relativePath: PACKAGE_MANIFEST, text: JSON.stringify({ ...MANIFEST, version: null }) });
const VERSIONLESS_PACKUMENT = Object.freeze({ versions: Object.freeze({ null: Object.freeze({ dist: Object.freeze({ integrity: FRESH_INTEGRITY }) }) }) });
const CANNOT_READ = 'cannot read';
const INVALID_COMMIT = 'not-a-commit';
const breakFetch = (fixture) => {
  const clone = cloneFixtureRepository(fixture.runGit, fixture.origin, join(fixture.temporary, OTHER_REPOSITORY));
  const runGit = bindFixtureGit(clone);
  writeFixtureText(clone, { relativePath: UNIQUE_FILE, text: UNIQUE_TEXT });
  const target = commitFixture(runGit);
  pushTag(runGit, { target });
  const blob = runGit([GIT_REVISION_COMMAND, `${target}:${UNIQUE_FILE}`]);
  removePath(join(fixture.origin, OBJECT_DIRECTORY, blob.slice(FIRST_POSITION, FANOUT_LENGTH), blob.slice(FANOUT_LENGTH)));
  assert.ok(fixture.runGit(TAG_QUERY).includes(target));
};
const getAnsweredExchanges = (root, { commit = FIXTURE_TARGET, tagCommit = FIXTURE_PREVIOUS, tagReference = TAG_REFERENCE } = {}) => [
  [TOP_LEVEL, root + LINE_FEED], [[...VERIFY_COMMIT, `${FIXTURE_TARGET}^{commit}`], commit + LINE_FEED],
  [[GIT_SHOW_COMMAND, `${FIXTURE_TARGET}:${PACKAGE_MANIFEST}`], JSON.stringify(MANIFEST)], [TAG_QUERY, `${tagCommit}\t${tagReference}${LINE_FEED}`],
];
const answerInOrder = (exchanges, calls = []) => (commandArguments, { cwd: workingDirectory, env: environment }) => {
  const [, standardOutput] = exchanges[calls.length];
  calls.push({ commandArguments: [...commandArguments], workingDirectory, environment });
  commandArguments.push(EMPTY_TEXT);
  return { status: SUCCESS_EXIT, stdout: standardOutput, stderr: EMPTY_TEXT };
};
const writeTagLine = (fixture) => writeFixtureText(fixture.root, TAG_WORKFLOW);
const exerciseEnvironment = async (runCommandLine, fixture) => {
  writeTagLine(fixture);
  const calls = [];
  const exchanges = [
    ...getAnsweredExchanges(fixture.root),
    [[...FETCH_ARGUMENTS, FIXTURE_PREVIOUS], EMPTY_TEXT],
    [[...DIFF_ARGUMENTS, FIXTURE_PREVIOUS, FIXTURE_TARGET, PATH_SEPARATOR, DIRECTORY, ...ROOT_PATHS], EMPTY_TEXT],
  ];
  const runGit = answerInOrder(exchanges, calls);
  checkInvocation(await runInProcess(runCommandLine, { fixture: { ...fixture, environment: HOSTILE_ENVIRONMENT }, runGit }),
    { fixture, line: DRIFT_LINE, output: getNoOperationLine(YES) });
  assert.deepEqual(calls.map(({ commandArguments }) => commandArguments), exchanges.map(([commandArguments]) => commandArguments));
  for (const { workingDirectory, environment } of calls) {
    assert.equal(workingDirectory, fixture.root);
    assert.deepEqual(Object.keys(environment).filter((key) => GIT_PREFIX.test(key)), []);
    assert.equal(environment.LC_ALL, GIT_LOCALE);
    assert.equal(environment.FIXTURE_MARKER, HOSTILE_ENVIRONMENT.FIXTURE_MARKER);
  }
};

const alterFlags = (fixture, { flag, kind }) => {
  const original = flag === FILENAME_FLAG ? [flag, fixture.packRecordFile] : getJudgeArguments(fixture);
  const position = original.indexOf(flag);
  const argumentPosition = position + NEXT_POSITION;
  if (kind === REPEATED) return [...original, flag, original[argumentPosition]];
  if (flag === FILENAME_FLAG) return [flag];
  return original.filter((argument, index) => index !== position && index !== argumentPosition);
};
const changeOrigin = (fixture) => fixture.runGit([...REPLACE_ORIGIN, join(fixture.temporary, MISSING_ORIGIN)]);
const commandFailureCases = Object.freeze([
  ...flags.flatMap((flag) => [MISSING, REPEATED].map((kind) => Object.freeze([`${kind} flag ${flag}`, Object.freeze({
    getCauses: () => [kind, flag], getArguments: (fixture) => alterFlags(fixture, { flag, kind }),
  })]))),
  ...[`./${DIRECTORY}`, `${DIRECTORY}/`].map((directory) => Object.freeze([`refuses --dir ${directory}`, Object.freeze({
    getCauses: () => [JUDGE_FLAGS.directory, directory], getArguments: (fixture) => getJudgeArguments({ ...fixture, directory }),
  })])),
  Object.freeze(['unreadable packed names its file', Object.freeze({ getCauses: ({ packRecordFile }) => [packRecordFile, CANNOT_READ],
    damage: ({ packRecordFile }) => removePath(packRecordFile) })]),
  Object.freeze(['unreadable packument names its file', Object.freeze({ getCauses: ({ packumentFile }) => [packumentFile, CANNOT_READ],
    damage: ({ packumentFile }) => removePath(packumentFile), repository: Object.freeze({}) })]),
  Object.freeze(['failed ls-remote names its cause', Object.freeze({ getCauses: () => [LIST_REMOTE], damage: changeOrigin, repository: Object.freeze({ position: ABSENT }) })]),
  Object.freeze(['failed fetch names its cause', Object.freeze({ getCauses: () => [FETCH], damage: breakFetch, repository: Object.freeze({ position: ABSENT }) })]),
  Object.freeze(['refuses root or workflow: outside', Object.freeze({ getCauses: ({ root }) => [root, ...TOP_LEVEL] })]),
  Object.freeze(['refuses root or workflow: package folder', Object.freeze({ getCauses: ({ root }) => [join(root, DIRECTORY), INVALID_ROOT],
    getArguments: (fixture) => getJudgeArguments({ ...fixture, root: join(fixture.root, DIRECTORY) }), repository: Object.freeze({}) })]),
  Object.freeze(['refuses root or workflow: workflow', Object.freeze({ getCauses: () => [WORKFLOW], repository: Object.freeze({ baseFile: INVALID_WORKFLOW }) })]),
  Object.freeze(['refuses a committed manifest with no string version', Object.freeze({
    getCauses: ({ targetRevision }) => [`${PACKAGE_MANIFEST} at ${targetRevision}`, NO_STRING_VERSION],
    damage: (fixture) => writeFixtureJson(fixture.temporary, { relativePath: PACKUMENT, document: VERSIONLESS_PACKUMENT }),
    repository: Object.freeze({ position: ABSENT, baseFile: versionlessManifest }),
  })]),
  Object.freeze(['refuses a commit answer that is no commit', Object.freeze({
    getCauses: () => [`git ${GIT_REVISION_COMMAND}: invalid commit for ${FIXTURE_TARGET}: ${INVALID_COMMIT}`],
    getExchanges: ({ root }) => getAnsweredExchanges(root, { commit: INVALID_COMMIT }) })]),
  Object.freeze(['refuses a tag answer holding only the peeled reference', Object.freeze({
    getCauses: () => [`git ${LIST_REMOTE}: missing ${TAG_REFERENCE}`], damage: writeTagLine,
    getExchanges: ({ root }) => getAnsweredExchanges(root, { tagCommit: FIXTURE_TARGET, tagReference: PEELED_TAG_REFERENCE }) })]),
]);
const registerFailures = (makeRepository) => describe(`${FAILURE} the failures`, () => {
  for (const [description, setup] of commandFailureCases) it(`${FAILURE} ${description}`, async (context) => {
    const { runCli: runCommandLine } = await import(SCRIPT);
    const { repository, getArguments = getJudgeArguments, damage, getCauses, getExchanges } = setup;
    const fixture = repository ? await makeRepository(context, repository) : makeScope(context);
    damage?.(fixture);
    writeOutput(fixture, RETAINED_OUTPUT);
    const runGit = getExchanges && answerInOrder(getExchanges(fixture));
    checkInvocation(await runInProcess(runCommandLine, { fixture, commandArguments: getArguments(fixture), runGit }),
      { fixture, exitCode: FAILURE_EXIT, causes: getCauses(fixture), output: RETAINED_OUTPUT });
  });
  it(`${FAILURE} every git call uses the root and clears inherited git variables`, async (context) => {
    const { runCli: runCommandLine } = await import(SCRIPT);
    for (const scope of [makeScope(context), makeScope(context)]) await exerciseEnvironment(runCommandLine, scope);
  });
  it(`${FAILURE} inherited GIT_DIR does not redirect the root`, async (context) => {
    const fixture = await makeRepository(context);
    const otherRepository = makeFixtureRepository(fixture.runGit, join(fixture.temporary, OTHER_REPOSITORY));
    checkInvocation(runChild(fixture, { [GIT_DIRECTORY_VARIABLE]: join(otherRepository, GIT_DIRECTORY) }),
      { fixture, line: DRIFT_LINE, output: getNoOperationLine(YES) });
  });
});

const UNCOMMITTED = 'uncommitted';
const LATER_HEAD = 'committed at a later HEAD';
const registerCommittedFacts = (makeRepository) => describe(`${COMMITTED} committed package facts`, () => {
  for (const state of [UNCOMMITTED, LATER_HEAD]) it(`${COMMITTED} package manifest ${state} leaves --to unchanged`, async (context) => {
    const { judgeShippedChange } = await import(SCRIPT);
    const fixture = await makeRepository(context);
    writeFixtureJson(fixture.root, { relativePath: PACKAGE_MANIFEST, document: LATER_MANIFEST });
    if (state === LATER_HEAD) commitFixture(fixture.runGit);
    assert.deepEqual(await judgeShippedChange(fixture, { runGit: runWithoutDeadline }), describeNoOperation(YES, DRIFT_LINE));
  });
});

describe(`${READER} ${JUDGMENT} ${FAILURE} ${COMMITTED} shipped-change`, () => {
  const makeRepository = bindRepository(makeTemporaryDirectory({ after }));
  registerReader(makeRepository);
  registerJudgment(makeRepository);
  registerFailures(makeRepository);
  registerCommittedFacts(makeRepository);
});
