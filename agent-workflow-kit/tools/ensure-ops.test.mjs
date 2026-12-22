import { it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, linkSync, lstatSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { readPriorBody } from '../../scripts/testing/flat-release.mjs';
import { EMPTY_TEXT, LINE_FEED, SPACE, SUCCESS_EXIT, TEXT_ENCODING } from '../../scripts/testing/process-text/index.mjs';
import { makeTemporaryDirectory } from '../../scripts/testing/repository-builders/index.mjs';
import { readFamily } from '../references/scripts/family.mjs';
import { DOCS_TREE, INDEX, KIT_FOLDER, PACKAGE_JSON, SCRIPTS } from '../references/scripts/shared/index.mjs';
import { composeFailure, composeOutcome, ensureIndex, ensureOrchestration } from './ensure-ops.mjs';
import {
  ACCESS_DENIED, BUNDLE_UNREADABLE_CAUSE, CURRENT, EMPTY_LENGTH, FAILED, FIRST_ENTRY, MALFORMED_JSON, NO_CALL_COUNT,
  OUTCOME_SEPARATOR, PACKAGE_MANIFEST, SINGLE_CALL_COUNT, UNICODE_PATTERN, WRONG_NODE_CAUSE, MISSING_PATH_CODE,
  copyProject, denyAccessToPath, freezeRows, kitRoot, makeCodedError, recordSpawn, testRows, FILE_KIND, makeStat,
} from './ensure.test/harness.test.mjs';
import { CANON_README, CONFIG_REL, KNOWN_PRIOR_README } from './orchestration-config.mjs';
import { NOTE_ROUTE } from './orchestration-readme.mjs';
import { escapeRegExp } from './repo-lex.mjs';
import { snapshotTree, writeFixture } from '../test/tier-walk-harness.test.mjs';
import { SCRIPT_PRIORS } from './script-priors/index.mjs';

const BUNDLE_DIRECTORY = 'references/scripts';
const bundleRoot = join(kitRoot, BUNDLE_DIRECTORY);
const DOC_BODY = '---\ntype: state\nlastUpdated: 2026-08-15\nscope: session\nstaleAfter: never\nowner: none\nmaxLines: 10\n---\n\n# a\n';
const FIRST_DOC = 'a.md';
const ADDED_DOC = 'b.md';
const REMOVE_TREE = Object.freeze({ recursive: true, force: true });
const SIZE_MODULE = 'docs-size';
const SCHEMA_MODULE = 'spec-schema';
const SHARED_MODULE = 'shared';
const DEPLOYED_ROLE = 'deployed';
const CHECKER_FILE = 'check-docs-size.mjs';
const CHECKER_PATH = `${SIZE_MODULE}/${CHECKER_FILE}`;
const CHECKER_SUITE = 'docs-size/check-docs-size.test.mjs';
const FLAT_READER = 'spec-schema.mjs';
const READER = `${SCHEMA_MODULE}/${FLAT_READER}`;
const PRIOR_CHECKER_VERSION = '7.0.0';
const EXCESS_DOC_COUNT = 85;
const EXTRA_DOC_PREFIX = 'extra-';
const MARKDOWN_SUFFIX = '.md';
const CHECK_INDEX = '--check-index';
const ENSURE_INDEX = '--ensure-index';
const PROBE_TIMEOUT = 500;
const TIMEOUT_CODE = 'ETIMEDOUT';
const KILL_SIGNAL = 'SIGKILL';
const ALREADY_EXISTS = 'EEXIST';
const OPEN_OPERATION = 'open';
const RENAME_OPERATION = 'rename';
const UNLINK_OPERATION = 'unlink';
const REJECTED = 1;
const REFUSED = 2;
const GENERATOR_FAILURE = 3;
const SEED_PROBES = 2;
const SECOND_KEPT_PROBE = 2;
const FOUND_BYTES = 'found bytes\n';
const BROKEN_RENDER = 'garbage\n';
const BROKEN_GENERATOR_MESSAGE = 'boom\n';
const EDIT = '// mine\n';
const REJECTING_CHECKER = 'process.exit(1);\n';
const ACCEPTING_CHECKER = '// accepts every navigator\n';
const TRAPPING_CHECKER = "process.on('SIGTERM', () => {});\nsetTimeout(() => {}, 20000);\n";
const FIRST_PROBE_REJECTS = "import { existsSync, writeFileSync } from 'node:fs';\nif (!existsSync('first-ran')) { writeFileSync('first-ran', ''); process.exit(1); }\n";
const OVER_CAP_INDEX = '---\nmaxLines: 2\n---\nx\ny\n';
const ELSEWHERE_DOC = 'elsewhere.md';
const ELSEWHERE_BODY = '# elsewhere\n';
const ELSEWHERE_CONFIG = 'elsewhere.json';
const REGENERATED = 'regenerated';
const CUSTOMIZED = 'customized-preserved';
const WOULD_REGENERATE = 'would-regenerate';
const SEEDED = 'seeded';
const WOULD_SEED = 'would-seed';
const REFRESHED = 'note-refreshed';
const WOULD_REFRESH = 'would-refresh-note';
const MALFORMED_PRESERVED = 'malformed-preserved';
const NOTE_KEEPS_RECIPES = '(every recipe you set is kept)';
const PLAN_AUTHORING = 'plan-authoring';
const AUTHORING_RECIPE = Object.freeze({ review: 'solo' });
const RECIPES = Object.freeze({
  [PLAN_AUTHORING]: AUTHORING_RECIPE, 'plan-execution': Object.freeze({ review: 'council', execute: 'delegated' }),
});
const DIFFERING_NOTE = 'another note';
const EMPTY_CONFIG = Object.freeze({});
const JSON_INDENT = 2;
const GATES_OPERATION = 'gates';
const INVALID_TOKEN = 'invented-token';
const INVALID_CAUSE = 'invented-cause';
const TEMPLATE_UNREADABLE = 'template-unreadable';
const VOCABULARY_DETAIL = 'x';
const TEMPLATE_UNREADABLE_LINE = TEMPLATE_UNREADABLE + OUTCOME_SEPARATOR + VOCABULARY_DETAIL;
const UNKNOWN_OUTCOME = 'unknown-outcome';
const UNKNOWN_CAUSE = 'unknown-cause';
const KNOWN_OUTCOME = 'known-outcome';
const KNOWN_CAUSE = 'known-cause';
const GENERATION = 'generation';
const VERIFICATION = 'verification';
const PREVIEW = 'preview';
const REPLY_STAGE_LABELS = Object.freeze({ [VERIFICATION]: 'a run', [PREVIEW]: PREVIEW });
const RACE_READABLE = 'readable';
const RACE_UNREADABLE = 'unreadable';
const RACE_ABSENT = 'absent';
const RACE_VANISHED = 'vanished';
const ORIGINAL_SUITE = 'original-suite';
const EDITED_SUITE = 'edited-suite';
const RESTORE_BYTES = 'restore-bytes';
const RESTORE_ABSENCE = 'restore-absence';
const REJECTED_INDEX_ROUTE = "the spec layer's write of the bundled modules the project's hook loads, then this step again";
const RESTORED_INDEX = 'the navigator was put back byte for byte';
const NOTHING_WRITTEN = 'nothing was written';
const NOTHING_WRITTEN_NOTE = 'nothing written';
const restoredIndexSuffix = OUTCOME_SEPARATOR.trimStart() + RESTORED_INDEX;
const nothingWrittenSuffix = OUTCOME_SEPARATOR.trimStart() + NOTHING_WRITTEN;
const REJECTED_INDEX_ROUTE_SUFFIX = `The route: ${REJECTED_INDEX_ROUTE}`;
const NOTE_ROUTE_SEPARATOR = '; ';
const DETAIL_SEPARATOR = ': ';
const BUNDLED_REGENERATION = `${INDEX}: written from the source frontmatter${OUTCOME_SEPARATOR}the navigator is in sync again`;
const GENERATOR_REGENERATED = `ensure-index: ${REGENERATED}${OUTCOME_SEPARATOR}${INDEX}${LINE_FEED}`;
const buildKitRelativePath = (path) => posix.join(KIT_FOLDER, path);
const keptChecker = buildKitRelativePath(CHECKER_PATH);
const projectJudge = `the project's own checker (${keptChecker} ${CHECK_INDEX})`;
const acceptedByProject = `in sync under ${projectJudge} and within the maxLines it stamps`;
const GENERATOR_REJECTED = 'the bundled generator exited with code 3: boom';
const LAUNCH_DENIED = 'spawn EACCES';
const PERMISSION_DENIED = `${ACCESS_DENIED}: permission denied, `;
const CONFIG_READ_DENIED = `${ACCESS_DENIED}: unreadable`;
const CONFIG_VANISHED = `${MISSING_PATH_CODE}: it vanished`;
const GENERATOR_NOT_FOUND = 'spawn ENOENT';
const VERIFICATION_ERROR = 'spawn EAGAIN';
const SCANDIR_ERROR = `${PERMISSION_DENIED}scandir ${DOCS_TREE}${LINE_FEED}`;
const QUOTED_VERDICT = `${ACCESS_DENIED}: cannot read /x/is stale/${DOCS_TREE}${OUTCOME_SEPARATOR}run --write-index if it is stale${LINE_FEED}`;
const STALE_VERDICT = `[check-docs-size] FAIL: ${INDEX} is stale (out of sync with source frontmatter).\n`;
const PROBE_FAILED_CAUSE = 'index-probe-failed';
const WRITE_REFUSED_CAUSE = 'write-refused';
const WRITER_REFUSAL = `ensure-index: ${WRITE_REFUSED_CAUSE}${OUTCOME_SEPARATOR}${DOCS_TREE} is a symlink${LINE_FEED}`;
const PROBE_REFUSAL = `ensure-index: probe-failed${OUTCOME_SEPARATOR}/x/${INDEX}: ${ACCESS_DENIED}${LINE_FEED}`;
const GENERATOR_FAILED_CAUSE = 'generator-failed';
const RACE_UNRESOLVED_CAUSE = 'race-unresolved';
const STALE_AFTER_WRITE_CAUSE = 'index-stale-after-write';
const GENERATOR_UNLAUNCHABLE_CAUSE = 'generator-unlaunchable';
const UNEXPECTED_ERROR_CAUSE = 'unexpected-error';
const MAY_HAVE_WRITTEN = /may already have been written|may already have landed/u;
const bundleReadFailureStart = `${keptChecker}: the bundled module could not be read, so ${NOTHING_WRITTEN}${OUTCOME_SEPARATOR}reinstall the kit. ${ACCESS_DENIED}`;
const READ_BACK_FAILURE_START = `${INDEX}: the navigator could not be read back after the bundled write (${ACCESS_DENIED}`;
const JUDGED_NOTE = /customi[sz]ed|preserved|verbatim|your own wording|edited|kept aside/iu;
const RELATIVE_IMPORT = /(?:from|import)\s*\(?\s*'(\.{1,2}\/[^']+)'/gu;
const STAMP_SPACE = /^maxLines: /mu;
const STAMP_TAB = 'maxLines:\t';
const MAY_STAND = /may stand/u;
const CLAIMS_RESTORED = /was put back/u;
const ABSENCE_RESTORED = /found absent, it was removed again/u;
const TOKEN_VOCABULARY_CLOSED = /the token vocabulary is closed/u;
const CAUSE_VOCABULARY_CLOSED = /the cause vocabulary is closed/u;
const SYMLINK_DETAIL = /symlink/u;
const SEED_COLLISION_DETAIL = /appeared while this run was seeding it/u;
const NOTHING_THERE_NOW = /nothing is there now/u;
const PRESERVED_UNTOUCHED = /preserved untouched, nothing written/u;
const SHARED_MODULES_DETAIL = 'the checker loads shared files';
const PORTABLE_NAVIGATOR_DETAIL = 'the navigator can be copied to another root';
const PUBLICATION_ATTEMPT_DETAIL = 'create-only publication was attempted once';
const NO_PUBLICATION_DETAIL = 'a no-op ensure does not publish the file';
const HOOK_MODULE_NOTE_START = "a module the project's hook loads (";
const HOOK_DIRECTORY_DETAIL = `exists but is a directory${OUTCOME_SEPARATOR}the project's hook loads it, so nothing was read or written; resolve it by hand and re-run`;
const acceptedIndexLine = `${INDEX}: ${acceptedByProject}${OUTCOME_SEPARATOR}${NOTHING_WRITTEN_NOTE}`;
const regeneratedKeptLine = `${INDEX}: written by the bundled generator${OUTCOME_SEPARATOR}${acceptedByProject}`;
const rejectedKeptLine = `${INDEX}: ${projectJudge} rejected the bundled render on its index check (it exited with code 1), and the navigator as found did not pass it either (its index check)${OUTCOME_SEPARATOR}${RESTORED_INDEX}. ${REJECTED_INDEX_ROUTE_SUFFIX}`;
const keptLaunchFailedLine = `${PROBE_FAILED_CAUSE}${OUTCOME_SEPARATOR}${INDEX}: ${projectJudge} could not be launched or did not answer in time (${LAUNCH_DENIED})${OUTCOME_SEPARATOR}${NOTHING_WRITTEN}`;
const keptPreviewLine = `${HOOK_MODULE_NOTE_START}${keptChecker}) is not the bundled one: unless the spec-layer step of this run first refreshes every such module, the real run judges the navigator by ${projectJudge} and puts back a write it rejects`;
const LAST_LINE = -1;
const TEXT_END = '$';
const ANY_TEXT = '[\\s\\S]*';
const ANY_LINE_TEXT = '.*';
const startWithCause = (cause, tail = EMPTY_TEXT) => new RegExp(`^${escapeRegExp(cause + OUTCOME_SEPARATOR)}${tail}`, UNICODE_PATTERN);
const indexSymlinkFailurePattern = startWithCause(WRONG_NODE_CAUSE, `${ANY_LINE_TEXT}a symlink`);
const probeFailedPattern = startWithCause(PROBE_FAILED_CAUSE);
const writeRefusedPattern = startWithCause(WRITE_REFUSED_CAUSE);
const generatorFailedPattern = startWithCause(GENERATOR_FAILED_CAUSE);
const bundleUnreadablePattern = startWithCause(BUNDLE_UNREADABLE_CAUSE, escapeRegExp(bundleReadFailureStart));
const raceUnresolvedPattern = startWithCause(RACE_UNRESOLVED_CAUSE);
const staleAfterWritePattern = startWithCause(STALE_AFTER_WRITE_CAUSE);
const staleCauseMention = new RegExp(escapeRegExp(STALE_AFTER_WRITE_CAUSE), UNICODE_PATTERN);
const generatorUnlaunchablePattern = startWithCause(GENERATOR_UNLAUNCHABLE_CAUSE);
const readBackFailedPattern = startWithCause(UNEXPECTED_ERROR_CAUSE, escapeRegExp(READ_BACK_FAILURE_START));
const generatorFailureDetailPattern = startWithCause(GENERATOR_FAILED_CAUSE, escapeRegExp(`${INDEX}: ${GENERATOR_REJECTED}${OUTCOME_SEPARATOR}${RESTORED_INDEX}`) + TEXT_END);
const PUT_BACK_FAILURE_START = `${INDEX}: putting the navigator back failed (`;
const buildPutBackPattern = (detail = EMPTY_TEXT) => startWithCause(WRITE_REFUSED_CAUSE, escapeRegExp(PUT_BACK_FAILURE_START) + detail);
const putBackFailedPattern = buildPutBackPattern();
const putBackGeneratorFailurePattern = buildPutBackPattern(`${ANY_TEXT}after ${escapeRegExp(GENERATOR_REJECTED)}`);
const timeoutMessagePattern = new RegExp(TIMEOUT_CODE, UNICODE_PATTERN);
const timedOutProbePattern = startWithCause(PROBE_FAILED_CAUSE, `${ANY_TEXT}${escapeRegExp(TIMEOUT_CODE)}`);
const killedMessagePattern = new RegExp(`killed on signal ${KILL_SIGNAL}`, UNICODE_PATTERN);
const putBackTimeoutPattern = buildPutBackPattern(`${ANY_TEXT}after ${escapeRegExp(projectJudge)} could not answer \\(${ANY_LINE_TEXT}${TIMEOUT_CODE}`);
const timeoutErrorMessage = `spawnSync ${process.execPath} ${TIMEOUT_CODE}`;
const generatorPath = join(bundleRoot, CHECKER_PATH);

const readBundle = (path) => readFileSync(join(bundleRoot, path));
const buildKeptPath = (root, path) => join(root, buildKitRelativePath(path));
const buildIndexPath = (root) => join(root, INDEX);
const buildConfigPath = (root) => join(root, CONFIG_REL);
const editKeptModule = (root, path) =>
  writeFileSync(buildKeptPath(root, path), readBundle(path).toString(TEXT_ENCODING) + EDIT);
const isGeneratorLaunch = ({ argumentsList: [script] }) => script === generatorPath;
const launchedGenerator = ({ calls }) => calls.some(isGeneratorLaunch);
const readConfig = (root) => JSON.parse(readFileSync(buildConfigPath(root), TEXT_ENCODING));
const writeConfigFixture = (root, config) =>
  writeFileSync(buildConfigPath(root), JSON.stringify(config, null, JSON_INDENT) + LINE_FEED);
const writeDoc = (root, name) => writeFixture(join(root, DOCS_TREE, name), DOC_BODY);
const writeChecker = (root, body) => writeFileSync(buildKeptPath(root, CHECKER_PATH), body);
const readPriorChecker = () => readPriorBody(SCRIPT_PRIORS.find(({ file, firstShipped }) =>
  file === CHECKER_FILE && firstShipped === PRIOR_CHECKER_VERSION));
const describePermissionDenial = (operation) => PERMISSION_DENIED + operation;
const refuseOperation = (operation) => () => { throw makeCodedError(ACCESS_DENIED, describePermissionDenial(operation)); };
const denyOpen = (path, shouldDeny) => ({
  readFile: denyAccessToPath(path, { message: describePermissionDenial(OPEN_OPERATION), shouldDeny }).accessPath,
});

const readRelativeImports = (path) => [...readBundle(path).toString(TEXT_ENCODING).matchAll(RELATIVE_IMPORT)]
  .map(([, relativeImport]) => posix.join(posix.dirname(path), relativeImport));

const readHookModules = () => {
  const deployed = readFamily(bundleRoot).filter(({ role }) => role === DEPLOYED_ROLE);
  const paths = new Set(deployed.map(({ path }) => path));
  const reached = new Set(deployed.filter(({ module }) => module === SIZE_MODULE).map(({ path }) => path));
  for (const path of reached)
    for (const dependency of readRelativeImports(path).filter((dependency) => paths.has(dependency))) reached.add(dependency);
  const modules = deployed.filter(({ module, path }) =>
    module === SIZE_MODULE || module === SCHEMA_MODULE || (module === SHARED_MODULE && reached.has(path)));
  assert.ok(modules.some(({ module }) => module === SHARED_MODULE), SHARED_MODULES_DETAIL);
  return modules.map(({ path }) => path);
};

const hookModules = Object.freeze(readHookModules());

const makeDocsTemplate = (context) => {
  const root = makeTemporaryDirectory(context);
  writeDoc(root, FIRST_DOC);
  writeFixture(join(root, PACKAGE_JSON), JSON.stringify(PACKAGE_MANIFEST));
  return root;
};

const makeKeptTemplate = (context, template) => {
  const root = copyProject(context, template);
  for (const path of hookModules) {
    writeFixture(buildKeptPath(root, path), readBundle(path));
  }
  writeDoc(root, ADDED_DOC);
  return root;
};

const runRecordedIndex = (root, { dryRun, deps: dependencies = {}, recorder = recordSpawn(root) } = {}) => ({
  answer: ensureIndex({ cwd: root, kitRoot, dryRun, deps: { spawnSync: recorder.spawnSync, ...dependencies } }), recorder,
});
const runIndex = (root, options) => runRecordedIndex(root, options).answer;

const makeCurrentTemplate = (context, template) => {
  const root = copyProject(context, template);
  assert.equal(runIndex(root).token, REGENERATED);
  assert.ok(!readFileSync(buildIndexPath(root), TEXT_ENCODING).includes(root), PORTABLE_NAVIGATOR_DETAIL);
  return root;
};

const runNote = (root, options) => ensureOrchestration({ cwd: root, ...options });
const hasCheckerPath = (root, { argumentsList: [script] }) => script === join(root, keptChecker);
const getProjectLaunches = (root, calls) => calls.filter(({ argumentsList: [script] }) =>
  script.startsWith(join(root, SCRIPTS)));
const getOtherLaunches = (calls) => calls.filter((launch) => !isGeneratorLaunch(launch));
const setRejected = (root, kind = RESTORE_BYTES) => {
  writeChecker(root, REJECTING_CHECKER);
  if (kind === RESTORE_BYTES) writeFileSync(buildIndexPath(root), FOUND_BYTES);
};

const makeSpawnError = (error, signal = null) =>
  Object.freeze({ error: Object.freeze(error), status: null, signal, stdout: EMPTY_TEXT, stderr: EMPTY_TEXT });
const makeExit = (status, { stdout = EMPTY_TEXT, stderr = EMPTY_TEXT } = {}) => Object.freeze({ status, stdout, stderr });
const generatorFailure = makeExit(GENERATOR_FAILURE, { stderr: BROKEN_GENERATOR_MESSAGE });
const generatorSuccess = makeExit(SUCCESS_EXIT, { stdout: GENERATOR_REGENERATED });

const recordBrokenGenerator = (root) => recordSpawn(root, (launch) => {
  if (!isGeneratorLaunch(launch)) return undefined;
  writeFileSync(buildIndexPath(root), BROKEN_RENDER);
  return generatorFailure;
});

const recordSecondTimeout = (root) => recordSpawn(root, (launch, calls) =>
  hasCheckerPath(root, launch) && calls.filter((entry) => hasCheckerPath(root, entry)).length === SECOND_KEPT_PROBE
    ? makeSpawnError(makeCodedError(TIMEOUT_CODE, timeoutErrorMessage), KILL_SIGNAL) : undefined);

const prepareUnreadableRender = (root) => {
  writeChecker(root, FIRST_PROBE_REJECTS);
  const recorder = recordSpawn(root);
  return { recorder, deps: denyOpen(buildIndexPath(root), () => launchedGenerator(recorder)) };
};

const assertFailure = (answer, cause) => {
  assert.equal(answer.token, FAILED);
  assert.match(answer.lines[FIRST_ENTRY], cause);
};

const assertRestored = (root, line) => {
  assert.ok(line.endsWith(restoredIndexSuffix), line);
  assert.equal(readFileSync(buildIndexPath(root), TEXT_ENCODING), FOUND_BYTES);
};

const assertPutBackFailure = (answer, cause) => {
  assertFailure(answer, cause);
  assert.equal(answer.failed, true);
  assert.match(answer.lines[FIRST_ENTRY], MAY_STAND);
  assert.doesNotMatch(answer.lines[FIRST_ENTRY], CLAIMS_RESTORED);
};

const acceptedKeptRows = freezeRows([
  { name: 'the kept probe accepts a navigator with modified reader', setup: (root) => editKeptModule(root, READER) },
  { name: 'the kept probe accepts a navigator with accepting checker', setup: (root) => writeChecker(root, ACCEPTING_CHECKER) },
  { name: 'the kept probe accepts a navigator with tab in cap stamp', setup: (root) => {
    writeChecker(root, ACCEPTING_CHECKER);
    const path = buildIndexPath(root);
    writeFileSync(path, readFileSync(path, TEXT_ENCODING).replace(STAMP_SPACE, STAMP_TAB));
  } },
]);
const bundledPathRows = freezeRows([
  { name: 'edited test file only', setup: (root) => editKeptModule(root, CHECKER_SUITE) },
  { name: 'absent checker', setup: (root) => rmSync(buildKeptPath(root, CHECKER_PATH)) },
  { name: 'absent checker beside a reader directory', setup: (root) => {
    rmSync(buildKeptPath(root, CHECKER_PATH));
    rmSync(buildKeptPath(root, READER));
    mkdirSync(buildKeptPath(root, READER));
  } },
  { name: 'scripts is a regular file', setup: (root) => {
    rmSync(join(root, SCRIPTS), REMOVE_TREE);
    writeFileSync(join(root, SCRIPTS), EMPTY_TEXT);
  } },
]);
const putBackRows = freezeRows([
  { name: 'rename fails after rejection', kind: RESTORE_BYTES, operation: RENAME_OPERATION, record: recordSpawn, cause: putBackFailedPattern },
  { name: 'unlink fails after rejection', kind: RESTORE_ABSENCE, operation: UNLINK_OPERATION, record: recordSpawn, cause: putBackFailedPattern },
  { name: 'rename fails after a generator failure', kind: RESTORE_BYTES, operation: RENAME_OPERATION, record: recordBrokenGenerator,
    cause: putBackGeneratorFailurePattern },
  { name: 'rename fails after a timed-out second probe', kind: RESTORE_BYTES, operation: RENAME_OPERATION, record: recordSecondTimeout,
    cause: putBackTimeoutPattern },
]);
const restoredFailureRows = freezeRows([
  { name: 'a generator failure after the launch puts back and keeps its cause',
    prepare: (root) => ({ recorder: recordBrokenGenerator(root) }), cause: generatorFailureDetailPattern },
  { name: 'a second probe that times out is index-probe-failed after the put-back',
    prepare: (root) => ({ recorder: recordSecondTimeout(root) }), cause: timedOutProbePattern },
  { name: 'a navigator unreadable after the bundled write is put back as unexpected-error',
    prepare: prepareUnreadableRender, cause: readBackFailedPattern },
]);

const checkRestoredFailure = ({ root }, row) => {
  setRejected(root);
  const answer = runIndex(root, row.prepare(root));
  assertFailure(answer, row.cause);
  assertRestored(root, answer.lines[FIRST_ENTRY]);
};

const checkAcceptedKept = ({ root }, { setup }) => {
  setup(root);
  const before = readFileSync(buildIndexPath(root));
  const { answer, recorder } = runRecordedIndex(root);
  assert.deepEqual([answer.token, answer.lines[FIRST_ENTRY]], [CURRENT, acceptedIndexLine]);
  assert.equal(launchedGenerator(recorder), false);
  assert.deepEqual(readFileSync(buildIndexPath(root)), before);
};

const absenceRestorationRows = freezeRows([
  { kind: ORIGINAL_SUITE, name: 'a prior checker with the original suite restores absence' },
  { kind: EDITED_SUITE, name: 'a prior checker with an edited suite restores absence' },
]);
const checkAbsentRestoration = ({ root }, { kind }) => {
  writeChecker(root, readPriorChecker());
  if (kind === EDITED_SUITE) writeFileSync(buildKeptPath(root, CHECKER_SUITE), EDIT);
  for (const index of Array.from({ length: EXCESS_DOC_COUNT }).keys()) {
    writeDoc(root, `${EXTRA_DOC_PREFIX}${index}${MARKDOWN_SUFFIX}`);
  }
  const answer = runIndex(root);
  assert.equal(answer.token, CUSTOMIZED);
  assert.equal(existsSync(buildIndexPath(root)), false);
  assert.match(answer.lines[FIRST_ENTRY], ABSENCE_RESTORED);
  assert.ok(answer.lines[FIRST_ENTRY].endsWith(REJECTED_INDEX_ROUTE_SUFFIX), answer.lines[FIRST_ENTRY]);
};

const checkBundledRoute = (root) => {
  const { answer, recorder } = runRecordedIndex(root);
  assert.deepEqual([answer.token, answer.lines[FIRST_ENTRY], getProjectLaunches(root, recorder.calls)], [REGENERATED, BUNDLED_REGENERATION, []]);
  return recorder;
};

const prepareModuleDirectory = (root, path) => {
  const target = buildKeptPath(root, path);
  rmSync(target);
  mkdirSync(target);
  return { deps: denyOpen(buildKeptPath(root, READER)) };
};

const prepareKeptLaunchDenial = (root) => {
  setRejected(root);
  const recorder = recordSpawn(root, (launch) => hasCheckerPath(root, launch)
    ? makeSpawnError(makeCodedError(ACCESS_DENIED, LAUNCH_DENIED)) : undefined);
  return { recorder };
};

const prepareRealTimeout = (root) => {
  writeChecker(root, TRAPPING_CHECKER);
  return { deps: { keptProbeTimeoutMs: PROBE_TIMEOUT } };
};

const prepareUnreadableBundle = (root) => {
  writeChecker(root, REJECTING_CHECKER);
  return { deps: denyOpen(generatorPath) };
};

const checkRealTimeout = (line, { calls }) => {
  assert.match(line, probeFailedPattern);
  assert.match(line, timeoutMessagePattern);
  assert.match(line, killedMessagePattern);
  assert.ok(line.endsWith(nothingWrittenSuffix));
  assert.deepEqual(calls.map(({ options }) => [options.timeout, options.killSignal]), [[PROBE_TIMEOUT, KILL_SIGNAL]]);
};

const preWriteFailureRows = freezeRows([
  { name: 'a kept probe that cannot launch fails before a write or bundled launch', prepare: prepareKeptLaunchDenial,
    check: (line, recorder) => {
      assert.equal(line, keptLaunchFailedLine);
      assert.equal(launchedGenerator(recorder), false);
    } },
  { name: 'a checker that traps SIGTERM and outlasts the timeout is killed and index-probe-failed',
    prepare: prepareRealTimeout, check: checkRealTimeout },
  { name: 'an unreadable bundled module is bundle-unreadable with nothing written',
    prepare: prepareUnreadableBundle, check: (line) => assert.match(line, bundleUnreadablePattern) },
  ...[READER, CHECKER_PATH].map((path) => ({
    name: `a directory at ${path} fails before reading a hook module`,
    prepare: (root) => prepareModuleDirectory(root, path),
    check: (line) => assert.equal(line, `${WRONG_NODE_CAUSE}${OUTCOME_SEPARATOR}${buildKitRelativePath(path)}${DETAIL_SEPARATOR}${HOOK_DIRECTORY_DETAIL}`),
  })),
]);

const checkPreWriteFailure = ({ root }, row) => {
  const options = row.prepare(root);
  const before = snapshotTree(root);
  const { answer, recorder } = runRecordedIndex(root, options);
  assert.equal(answer.token, FAILED);
  row.check(answer.lines[FIRST_ENTRY], recorder);
  assert.deepEqual(snapshotTree(root), before);
};

const testProjectCopy = ({ context, template }, { name, check }) =>
  context.test(name, (caseContext) => check(copyProject(caseContext, template), caseContext));

const testProjectRows = ({ context, template }, { rows, readName, check }) => testRows(context, {
  rows, readName, check: (row, caseContext) => check({ root: copyProject(caseContext, template), context: caseContext }, row),
});

const checkPutBackRow = ({ root }, row) => {
  setRejected(root, row.kind);
  const options = { recorder: row.record(root), deps: { [row.operation]: refuseOperation(row.operation) } };
  assertPutBackFailure(runIndex(root, options), row.cause);
};

const checkKeptNavigator = async (context, { keptTemplate, currentKeptTemplate }) => {
  const fixture = { context, template: keptTemplate };
  await testProjectRows({ context, template: currentKeptTemplate }, { rows: acceptedKeptRows, check: checkAcceptedKept });
  await testProjectCopy(fixture, { name: 'exit 0 over a navigator past its own stamp requires regeneration', check: (root) => {
    writeChecker(root, ACCEPTING_CHECKER);
    writeFileSync(buildIndexPath(root), OVER_CAP_INDEX);
    const { answer, recorder } = runRecordedIndex(root);
    assert.ok(recorder.calls.some(({ argumentsList: [script, option] }) => script === generatorPath && option === ENSURE_INDEX));
    assert.deepEqual([answer.token, answer.lines[FIRST_ENTRY]], [REGENERATED, regeneratedKeptLine]);
  } });
  await testProjectCopy(fixture, { name: 'a rejected write is put back byte for byte as customized-preserved', check: (root) => {
    setRejected(root);
    const answer = runIndex(root);
    assert.deepEqual([answer.token, answer.failed, readFileSync(buildIndexPath(root), TEXT_ENCODING)], [CUSTOMIZED, false, FOUND_BYTES]);
    assert.equal(answer.lines[FIRST_ENTRY], rejectedKeptLine);
  } });
  await testProjectRows(fixture, { rows: absenceRestorationRows, check: checkAbsentRestoration });
  await testProjectRows(fixture, { rows: restoredFailureRows, check: checkRestoredFailure });
  await testProjectRows(fixture, { rows: putBackRows, check: checkPutBackRow });
  await testProjectRows(fixture, { rows: preWriteFailureRows, check: checkPreWriteFailure });
  await testProjectCopy(fixture, { name: 'the dry run launches no project code and names the project checker', check: (root) => {
    writeChecker(root, REJECTING_CHECKER);
    const { answer, recorder } = runRecordedIndex(root, { dryRun: true });
    assert.deepEqual(getProjectLaunches(root, recorder.calls), []);
    assert.equal(answer.lines.at(LAST_LINE), keptPreviewLine);
  } });
  await testProjectRows(fixture, {
    rows: bundledPathRows, readName: ({ name }) => `${name} keeps the bundled route`,
    check: ({ root }, row) => {
      row.setup(root);
      checkBundledRoute(root);
    },
  });
};

const checkClassifiedModule = ({ root }, path) => {
  editKeptModule(root, path);
  const answer = runIndex(root, { dryRun: true });
  const note = answer.lines.at(LAST_LINE) ?? EMPTY_TEXT;
  const listed = note.replace(projectJudge, EMPTY_TEXT);
  assert.ok(note.startsWith(HOOK_MODULE_NOTE_START), note);
  assert.deepEqual(hookModules.filter((module) => listed.includes(buildKitRelativePath(module))), [path], note);
};

const checkModulePaths = async (context, { docsTemplate, keptTemplate, currentKeptTemplate }) => {
  await testProjectCopy({ context, template: docsTemplate }, {
    name: "the bundled generator runs at the kit's references/scripts/docs-size/check-docs-size.mjs", check: (root) => {
      const { answer, recorder } = runRecordedIndex(root);
      assert.deepEqual([answer.token, answer.failed, recorder.calls.length > EMPTY_LENGTH, getOtherLaunches(recorder.calls)],
        [REGENERATED, false, true, []], answer.lines.join(LINE_FEED));
      assert.ok(existsSync(buildIndexPath(root)));
    },
  });
  const fixture = { context, template: keptTemplate };
  await testProjectCopy(fixture, { name: 'all current hook modules keep the bundled route', check: (root) => checkBundledRoute(root) });
  await testProjectRows(fixture, {
    rows: hookModules, readName: (path) => `a modified ${path} is classified at its deployed path`, check: checkClassifiedModule,
  });
  await testProjectCopy({ context, template: currentKeptTemplate }, { name: 'the kept probe uses --check-index and the project working directory', check: (root) => {
    writeChecker(root, ACCEPTING_CHECKER);
    const { answer, recorder } = runRecordedIndex(root);
    const launches = recorder.calls.map(({ command, argumentsList, options }) => [command, argumentsList, options.cwd]);
    assert.deepEqual([answer.token, launches], [CURRENT, [[process.execPath, [join(root, keptChecker), CHECK_INDEX], root]]]);
  } });
  await testProjectCopy({ context, template: docsTemplate }, { name: 'flat checker and reader do not activate the kept route', check: (root) => {
    writeFixture(join(root, SCRIPTS, CHECKER_FILE), REJECTING_CHECKER);
    writeFixture(join(root, SCRIPTS, FLAT_READER), EDIT);
    const { calls } = checkBundledRoute(root);
    assert.deepEqual(getOtherLaunches(calls), []);
  } });
};

const vocabularyRows = freezeRows([
  { kind: UNKNOWN_OUTCOME, name: 'unknown outcome token', term: INVALID_TOKEN, refusal: TOKEN_VOCABULARY_CLOSED },
  { kind: UNKNOWN_CAUSE, name: 'unknown failure cause', term: INVALID_CAUSE, refusal: CAUSE_VOCABULARY_CLOSED },
  { kind: KNOWN_OUTCOME, name: 'known outcome token', term: SEEDED, token: SEEDED, line: VOCABULARY_DETAIL },
  { kind: KNOWN_CAUSE, name: 'known failure cause', term: TEMPLATE_UNREADABLE, token: FAILED, line: TEMPLATE_UNREADABLE_LINE },
]);

const checkVocabulary = (row) => {
  const isOutcome = row.kind === KNOWN_OUTCOME || row.kind === UNKNOWN_OUTCOME;
  const compose = () => isOutcome
    ? composeOutcome(GATES_OPERATION, row.term, [VOCABULARY_DETAIL])
    : composeFailure(GATES_OPERATION, row.term, VOCABULARY_DETAIL);
  if (row.kind === UNKNOWN_OUTCOME || row.kind === UNKNOWN_CAUSE) {
    assert.throws(compose, row.refusal);
    return;
  }
  const answer = compose();
  assert.deepEqual([answer.token, answer.lines[FIRST_ENTRY]], [row.token, row.line]);
};

it('the closed vocabulary accepts known words and refuses unknown words', (context) =>
  testRows(context, { rows: vocabularyRows, check: checkVocabulary }));

const REPLY_OPTIONS = Object.freeze({ [GENERATION]: ENSURE_INDEX, [VERIFICATION]: CHECK_INDEX, [PREVIEW]: CHECK_INDEX });
const runGeneratorReply = (root, { kind, reply }) => {
  const recorder = recordSpawn(root, ({ argumentsList: [, option] }) => {
    if (kind === VERIFICATION && option === ENSURE_INDEX) return generatorSuccess;
    assert.equal(option, REPLY_OPTIONS[kind]);
    return reply;
  });
  return runIndex(root, { dryRun: kind === PREVIEW, recorder });
};

const expectReplyFailure = (cause, checkDetail = () => undefined) => ({ root, answer }) => {
  assertFailure(answer, cause);
  checkDetail(answer.lines.join(LINE_FEED), root);
};
const expectReplyDetail = (pattern) => (line) => assert.match(line, pattern);
const expectWriteDisclosure = expectReplyDetail(MAY_HAVE_WRITTEN);
const generatorReplyRows = freezeRows([
  { name: 'the generator fails to launch before writing', kind: GENERATION, reply: makeSpawnError(makeCodedError(MISSING_PATH_CODE, GENERATOR_NOT_FOUND)),
    check: expectReplyFailure(generatorUnlaunchablePattern, (line, root) => assert.equal(existsSync(buildIndexPath(root)), false, line)) },
  { name: 'the generator exits non-zero and may have written', kind: GENERATION, reply: generatorFailure,
    check: expectReplyFailure(generatorFailedPattern, expectWriteDisclosure) },
  { name: 'the generator relays its own write refusal', kind: GENERATION, reply: makeExit(REFUSED, { stderr: WRITER_REFUSAL }),
    check: expectReplyFailure(writeRefusedPattern, expectReplyDetail(SYMLINK_DETAIL)) },
  { name: 'the generator relays its own failed probe', kind: GENERATION, reply: makeExit(REFUSED, { stderr: PROBE_REFUSAL }),
    check: expectReplyFailure(probeFailedPattern) },
  { name: 'the verifying probe cannot launch', kind: VERIFICATION, reply: makeSpawnError(new Error(VERIFICATION_ERROR)),
    check: expectReplyFailure(probeFailedPattern, expectWriteDisclosure) },
  { name: 'exit 1 without the stale verdict', kind: VERIFICATION, reply: makeExit(REJECTED, { stderr: SCANDIR_ERROR }),
    check: expectReplyFailure(probeFailedPattern, (line) => assert.doesNotMatch(line, staleCauseMention)) },
  { name: 'exit 0 without the fresh verdict', kind: VERIFICATION, reply: makeExit(SUCCESS_EXIT), check: expectReplyFailure(probeFailedPattern) },
  ...[VERIFICATION, PREVIEW].map((kind) => ({
    name: `an error that quotes the stale words on ${REPLY_STAGE_LABELS[kind]}`,
    kind, reply: makeExit(REJECTED, { stderr: QUOTED_VERDICT }), check: expectReplyFailure(probeFailedPattern),
  })),
  { name: 'the verifying probe answers stale after a write', kind: VERIFICATION, reply: makeExit(REJECTED, { stderr: STALE_VERDICT }),
    check: expectReplyFailure(staleAfterWritePattern, expectWriteDisclosure) },
]);

const checkGeneratorReply = ({ root }, row) => row.check({ root, answer: runGeneratorReply(root, row) });

const checkNavigator = async (context, { docsTemplate, currentDocsTemplate }) => {
  const fixture = { context, template: docsTemplate };
  const currentFixture = { context, template: currentDocsTemplate };
  await testProjectCopy(currentFixture, { name: 'reports already-current on a second run, byte-identical', check: (root) => {
    const before = readFileSync(buildIndexPath(root));
    assert.equal(runIndex(root).token, CURRENT);
    assert.deepEqual(readFileSync(buildIndexPath(root)), before);
  } });
  await testProjectCopy(currentFixture, { name: 'regenerates a navigator made stale by a new doc', check: (root) => {
    writeDoc(root, ADDED_DOC);
    assert.equal(runIndex(root).token, REGENERATED);
    assert.ok(readFileSync(buildIndexPath(root), TEXT_ENCODING).includes(ADDED_DOC));
  } });
  await testProjectCopy(fixture, { name: 'a symlink where the navigator belongs fails without writing through it', check: (root) => {
    const elsewhere = join(root, ELSEWHERE_DOC);
    writeFixture(elsewhere, ELSEWHERE_BODY);
    symlinkSync(elsewhere, buildIndexPath(root));
    assertFailure(runIndex(root), indexSymlinkFailurePattern);
    assert.equal(readFileSync(elsewhere, TEXT_ENCODING), ELSEWHERE_BODY);
  } });
  await testProjectCopy(fixture, { name: 'writes the navigator in a project with no package.json', check: (root) => {
    rmSync(join(root, PACKAGE_JSON));
    assert.equal(runIndex(root).token, REGENERATED);
    assert.ok(existsSync(buildIndexPath(root)));
  } });
  await testProjectCopy(fixture, { name: '--dry-run reports would-regenerate and writes nothing', check: (root) => {
    assert.equal(runIndex(root, { dryRun: true }).token, WOULD_REGENERATE);
    assert.equal(existsSync(buildIndexPath(root)), false);
  } });
  await testProjectRows(fixture, { rows: generatorReplyRows, check: checkGeneratorReply });
};

const noteRows = freezeRows([
  { name: 'differing', config: Object.freeze({ _README: DIFFERING_NOTE, ...RECIPES }),
    preview: 'the current onboarding note would be written over a different one', write: 'the current onboarding note was written over a different one', route: NOTE_ROUTE_SEPARATOR + NOTE_ROUTE },
  { name: 'prior', config: Object.freeze({ ...RECIPES, _README: KNOWN_PRIOR_README[FIRST_ENTRY] }),
    preview: 'the onboarding note matches a previous canonical and would be refreshed', write: 'the onboarding note was refreshed to the current canonical', route: EMPTY_TEXT },
  { name: 'absent', config: RECIPES,
    preview: 'the onboarding note is absent and would be written', write: 'the onboarding note was absent and is now written', route: EMPTY_TEXT },
]);
const RACE_RECIPES = Object.freeze({ [PLAN_AUTHORING]: AUTHORING_RECIPE });
const RACE_CONFIG = Object.freeze({ _README: DIFFERING_NOTE, ...RACE_RECIPES });
const configFileKind = Object.freeze(makeStat(FILE_KIND));

const checkNoteState = ({ root }, row) => {
  const stamp = (line) => CONFIG_REL + DETAIL_SEPARATOR + line + SPACE + NOTE_KEEPS_RECIPES + row.route;
  writeConfigFixture(root, row.config);
  const before = snapshotTree(root);
  const preview = runNote(root, { dryRun: true });
  assert.deepEqual([preview.token, preview.lines, snapshotTree(root)], [WOULD_REFRESH, [stamp(row.preview)], before]);
  const written = runNote(root);
  const after = snapshotTree(root);
  assert.deepEqual([written.token, written.lines], [REFRESHED, [stamp(row.write)]]);
  assert.equal(JSON.stringify(readConfig(root)), JSON.stringify({ _README: CANON_README, ...RECIPES }));
  assert.deepEqual(after, { ...before, [CONFIG_REL]: after[CONFIG_REL] });
  const again = runNote(root);
  assert.deepEqual([again.token, snapshotTree(root)], [CURRENT, after]);
  assert.deepEqual([preview, written].flatMap(({ lines }) => lines).filter((line) => JUDGED_NOTE.test(line)), []);
};

const makeConfigProbe = ({ context, configPath }, reportConfigFile) => {
  const probeConfigFile = context.mock.fn(reportConfigFile);
  return (path) => {
    if (path !== configPath) return lstatSync(path);
    const fileStatus = probeConfigFile(probeConfigFile.mock.callCount());
    if (fileStatus !== undefined) return fileStatus;
    throw makeCodedError(MISSING_PATH_CODE);
  };
};

const makeAbsentSeedProbe = (context, configPath) => makeConfigProbe({ context, configPath }, (probeCount) =>
  probeCount >= SEED_PROBES ? lstatSync(configPath) : undefined);

const seedRaceRows = freezeRows([
  { name: 'the arriving config gets the current note and keeps its recipe', kind: RACE_READABLE },
  { name: 'the arriving config cannot be read and is preserved loudly', kind: RACE_UNREADABLE },
  { name: 'the destination stays absent and the writer stops', kind: RACE_ABSENT },
  { name: 'the destination vanishes after the writer sees it', kind: RACE_VANISHED },
]);

const checkReadableCollision = (root, context) => {
  const path = buildConfigPath(root);
  writeConfigFixture(root, RACE_CONFIG);
  const link = context.mock.fn(linkSync);
  const answer = runNote(root, { deps: { lstat: makeAbsentSeedProbe(context, path), link } });
  assert.equal(answer.token, REFRESHED);
  assert.equal(JSON.stringify(readConfig(root)), JSON.stringify({ _README: CANON_README, ...RACE_RECIPES }));
  assert.equal(link.mock.callCount(), SINGLE_CALL_COUNT, PUBLICATION_ATTEMPT_DETAIL);
};

const checkUnreadableCollision = (root, context) => {
  writeConfigFixture(root, EMPTY_CONFIG);
  const path = buildConfigPath(root);
  const before = readFileSync(path);
  const { accessPath } = denyAccessToPath(path, { message: CONFIG_READ_DENIED });
  const answer = runNote(root, { deps: { lstat: makeAbsentSeedProbe(context, path), readFile: accessPath } });
  assert.equal(answer.token, MALFORMED_PRESERVED);
  assert.equal(answer.failed, true);
  assert.match(answer.lines[FIRST_ENTRY], SEED_COLLISION_DETAIL);
  assert.deepEqual(readFileSync(path), before);
};

const checkUnavailableCollision = ({ root, context }, kind) => {
  const publishWithCollision = context.mock.fn(() => { throw makeCodedError(ALREADY_EXISTS); });
  const reportConfigFile = context.mock.fn(() => configFileKind);
  const probePath = makeConfigProbe({ context, configPath: buildConfigPath(root) }, () => {
    if (kind === RACE_VANISHED && publishWithCollision.mock.callCount() && !reportConfigFile.mock.callCount()) return reportConfigFile();
    return undefined;
  });
  const ensure = () => runNote(root, { deps: { lstat: probePath, link: publishWithCollision } });
  if (kind === RACE_ABSENT) {
    assert.throws(ensure, NOTHING_THERE_NOW);
    return;
  }
  const answer = ensure();
  assertFailure(answer, raceUnresolvedPattern);
  assert.equal(answer.failed, true);
  assert.equal(existsSync(buildConfigPath(root)), false);
};

const checkSeedRace = ({ root, context }, row) => {
  if (row.kind === RACE_READABLE) return checkReadableCollision(root, context);
  if (row.kind === RACE_UNREADABLE) return checkUnreadableCollision(root, context);
  return checkUnavailableCollision({ root, context }, row.kind);
};

const checkOrchestration = async (context, template) => {
  const fixture = { context, template };
  await testProjectCopy(fixture, { name: 'seeds an absent config, then reports already-current without writing again', check: (root, caseContext) => {
    const seeded = runNote(root);
    assert.deepEqual([seeded.token, seeded.failed, readConfig(root)._README], [SEEDED, false, CANON_README]);
    const path = buildConfigPath(root);
    const before = readFileSync(path);
    const rename = caseContext.mock.fn();
    const link = caseContext.mock.fn();
    assert.equal(runNote(root, { deps: { rename, link } }).token, CURRENT);
    assert.deepEqual(readFileSync(path), before);
    assert.equal(rename.mock.callCount() + link.mock.callCount(), NO_CALL_COUNT, NO_PUBLICATION_DETAIL);
  } });
  await context.test('spec:orchestration-note/S2 writes the current note and every recipe in order', (tableContext) =>
    testProjectRows({ context: tableContext, template }, { rows: noteRows, readName: ({ name }) => `the ${name} note`, check: checkNoteState }));
  await testProjectCopy(fixture, { name: 'malformed config is preserved untouched and marked failed', check: (root) => {
    writeFileSync(buildConfigPath(root), MALFORMED_JSON);
    const answer = runNote(root);
    assert.equal(answer.token, MALFORMED_PRESERVED);
    assert.equal(answer.failed, true);
    assert.equal(readFileSync(buildConfigPath(root), TEXT_ENCODING), MALFORMED_JSON);
    assert.match(answer.lines.join(LINE_FEED), PRESERVED_UNTOUCHED);
  } });
  await testProjectCopy(fixture, { name: 'refuses a symlink where the config belongs before reading it', check: (root) => {
    const elsewhere = join(root, ELSEWHERE_CONFIG);
    writeFixture(elsewhere, JSON.stringify({ _README: CANON_README }));
    symlinkSync(elsewhere, buildConfigPath(root));
    const answer = runNote(root);
    assertFailure(answer, indexSymlinkFailurePattern);
    assert.equal(answer.failed, true);
  } });
  await testProjectCopy(fixture, { name: '--dry-run reports would-seed and creates nothing', check: (root) => {
    assert.equal(runNote(root, { dryRun: true }).token, WOULD_SEED);
    assert.equal(existsSync(buildConfigPath(root)), false);
  } });
  await context.test('spec:orchestration-note/S3 the create-only seed judges collisions and unresolved races', (tableContext) =>
    testProjectRows({ context: tableContext, template }, { rows: seedRaceRows, check: checkSeedRace }));
  await testProjectCopy(fixture, { name: 'a config that vanishes during its first read is a race', check: (root, caseContext) => {
    const reportConfigFile = (probeCount) => probeCount < SEED_PROBES ? configFileKind : undefined;
    const probePath = makeConfigProbe({ context: caseContext, configPath: buildConfigPath(root) }, reportConfigFile);
    const readFile = () => { throw makeCodedError(MISSING_PATH_CODE, CONFIG_VANISHED); };
    const answer = runNote(root, { deps: { lstat: probePath, readFile } });
    assertFailure(answer, raceUnresolvedPattern);
    assert.equal(existsSync(buildConfigPath(root)), false);
  } });
};

it('ensures the navigator and orchestration config', async (context) => {
  const docsTemplate = makeDocsTemplate(context);
  const keptTemplate = makeKeptTemplate(context, docsTemplate);
  const currentDocsTemplate = makeCurrentTemplate(context, docsTemplate);
  const currentKeptTemplate = makeCurrentTemplate(context, keptTemplate);
  await context.test("spec:docs-navigator/S7 a hook module that is not the bundled one puts the navigator under the project's checker",
    (caseContext) => checkKeptNavigator(caseContext, { keptTemplate, currentKeptTemplate }));
  await context.test('spec:docs-navigator/S8 the index op runs the bundled generator and the kept probe at the module paths',
    (caseContext) => checkModulePaths(caseContext, { docsTemplate, keptTemplate, currentKeptTemplate }));
  await context.test('index ensure materializes and verifies the navigator',
    (caseContext) => checkNavigator(caseContext, { docsTemplate, currentDocsTemplate }));
  await context.test('orchestration ensure seeds a config or refreshes its onboarding note',
    (caseContext) => checkOrchestration(caseContext, docsTemplate));
});
