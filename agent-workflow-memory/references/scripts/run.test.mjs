import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, copyFileSync, existsSync, symlinkSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { setImmediate as nextMacrotask } from 'node:timers/promises';
import { readFamily } from './family.mjs';
import * as sharedLocations from './shared/index.mjs';

const BOUNDS_LOCATION_EXPORT = 'TEST_BOUNDS';
const { KIT_COMMAND: commandLocation, [BOUNDS_LOCATION_EXPORT]: boundsLocation } = sharedLocations;

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const ONE_DIAGNOSTIC_LINE_MESSAGE = 'one diagnostic line';
const PROMISE_RETURN_MESSAGE = 'runCommand returns a promise';
const CLOSED_GUARD_MESSAGE = 'the guard failed closed: runCommand did not run';
const GENERATED_REGION_MESSAGE = 'generated locations region';
const GENERATED_BOUNDS_MESSAGE = 'generated bounds location';
const RED_BLOCK_MESSAGE = 'red fixture failure block';
const NO_PASSING_LINE_MESSAGE = 'no passing-test line';
const LCOV_DESTINATION_MESSAGE = 'lcov at AW_LCOV_FILE';
const STALE_REPORT_MESSAGE = 'stale report replaced';
const SLOWEST_LINE_MESSAGE = 'slowest line';
const REPORT_TAIL_MESSAGE = 'report tail';
const BOUNDS_READ_ORDER_MESSAGE = 'bounds accessed before target or for check';
const SAFE_PROCESS_ID_MESSAGE = 'fixture pid greater than one';
const HEAP_LIMIT_MESSAGE = 'heap limit named in the failure';
const TREE_READY_MESSAGE = 'runner and grandchild ready';
const GRANDCHILD_ALIVE_MESSAGE = 'grandchild alive before cleanup';
const GRANDCHILD_GONE_MESSAGE = 'grandchild gone after bounded group cleanup';
const GROUP_KILL_MESSAGE = 'SIGKILL ends the group';
const GROUP_SIGNAL_MESSAGE = 'signal delivered to the group';
const NO_SETTLE_WAIT_MESSAGE = 'no settle wait before SIGKILL';
const NO_SETTLE_LINE_MESSAGE = 'no settle line after a fired guard or a forwarded signal';
const NO_UNBOUNDED_ADMISSION_MESSAGE = 'no admission without bounds';
const ZERO = 0;
const ONE = 1;
const TWO = 2;
const THREE = 3;
const FOUR = 4;
const FIVE = 5;
const TEN = 10;
const TWO_HUNDRED_FIFTY_SIX = 256;
const FOUR_THOUSAND_NINETY_SIX = 4096;
const DOCS_SIZE = 'docs-size';
const ARCHIVE_CHANGELOG = 'archive-changelog';
const ARCHIVE_ISSUES = 'archive-issues';
const ARCHIVE_DECISIONS = 'archive-decisions';
const INSTALL_GIT_HOOKS = 'install-git-hooks';
const INHERITED_STREAM = 'inherit';
const PROBE_TEXT = 'seen';
const MEMORY_PROBE_ERROR = 'memory probe failed';
const UNCHANGED_PROBE = 'unchanged';
const ACCESS_DENIED = 'EACCES';
const NO_SUCH_PROCESS = 'ESRCH';
const NO_SUCH_FILE = 'ENOENT';
const OPERATION_NOT_PERMITTED = 'EPERM';
const NOT_A_DIRECTORY = 'ENOTDIR';
const INVALID_ARGUMENT = 'EINVAL';
const CENSUS_ALIVE = 'alive';
const CENSUS_GONE = 'gone';
const CENSUS_FAILING = 'failing';
const CENSUS_SETTLING_ANSWERS = [CENSUS_ALIVE, CENSUS_ALIVE, CENSUS_GONE];
const FILE_KIND = 'file';
const DIRECTORY_KIND = 'directory';
const LINK_KIND = 'link';
const REMOVE_OPERATION = 'remove';
const APPEND_OPERATION = 'append';
const LSTAT_OPERATION = 'lstat';
const READ_OPERATION = 'read';
const TARGET_OPERATION = 'target';
const WRITING_SUFFIX = '.writing';
const CHECK_FLAG = '--check';
const RUN_COMMAND_EXPORT = 'runCommand';
const JUDGE_BOUNDS_EXPORT = 'judgeTestBounds';
const ADMIT_CONCURRENCY_EXPORT = 'admitConcurrency';
const REWRITE_CONCURRENCY_EXPORT = 'rewriteConcurrency';
const READ_NESTED_CONCURRENCY_EXPORT = 'readNestedConcurrency';
const COMMANDS_EXPORT = 'KIT_COMMANDS';
const UNIT_TESTS_NAME_EXPORT = 'UNIT_TESTS_NAME';
const UNIT_TESTS_REPORTER_EXPORT = 'UNIT_TESTS_REPORTER';
const HELP_TAIL_ARGUMENT = 'x';
const NON_DECIMAL_CONCURRENCY = 'x';
const SPACED_ARGUMENT = 'a b';
const INJECTED_FAILURE = 'injected failure';
const SECOND_ERROR_LINE = 'not another line';
const FAIL_PREFIX = 'FAIL ';
const FILE_CHECK_SEAM = 'isFile';
const SPAWN_SEAM = 'spawn';
const REMOVE_REPORT_SEAM = 'removeReport';
const APPEND_REPORT_SEAM = 'appendReport';
const MEMORY_READER_SEAM = 'readAvailableMemory';
const LSTAT_BOUNDS_SEAM = 'lstatBounds';
const READ_BOUNDS_SEAM = 'readBounds';
const PARALLELISM_SEAM = 'availableParallelism';
const START_SEAM = 'start';
const SETTLE_WAIT_SEAM = 'settleWaitMilliseconds';
const GROUP_POLL_SEAM = 'groupPollMilliseconds';
const COMPLETION_BOUND_SEAM = 'completionBoundMilliseconds';
const MONOTONIC_TIME_SEAM = 'readMonotonicTime';
const WAIT_SEAM = 'wait';
const KILL_SEAM = 'kill';
const SET_GUARD_TIMEOUT_SEAM = 'setGuardTimeout';
const CLEAR_GUARD_TIMEOUT_SEAM = 'clearGuardTimeout';
const GROUP_PROBE_SEAM = 'probeGroup';
const GLOB_SEAM = 'glob';
const READ_TEST_FILE_SEAM = 'readTestFile';
const LAUNCH_COMMAND_FIELD = 'command';
const LAUNCH_ARGUMENTS_FIELD = 'argumentList';
const LAUNCH_OPTIONS_FIELD = 'options';
const MALFORMED_JSON = '{';
const JSON_CAUSE = 'JSON';
const SCHEMA_FIELD = 'schema';
const HEAP_FIELD = 'heapMiB';
const GUARD_FIELD = 'hangGuardSeconds';
const OBJECT_CAUSE = 'object';
const EMPTY_TEXT = '';
const CLOSE_EVENT = 'close';
const EXIT_EVENT = 'exit';
const ERROR_EVENT = 'error';
const MESSAGE_EVENT = 'message';
const LINE_EVENT = 'line';
const LISTENING_EVENT = 'listening';
const PIPE_STREAM = 'pipe';
const IGNORED_STREAM = 'ignore';
const REPORT_SEPARATOR = ' · ';
const RECORD_FILE = 'record.json';
const DECOY_FILE = 'decoy.txt';
const MISSING_ENTRY = 'no-such-entry-point.mjs';
const IMPORT_ENTRY = 'import-command.mjs';
const LINKED_ENTRY = 'linked-run.mjs';
const INVALID_LEADING_ZERO = '02';
const CHECK_VALUE_ARGUMENT = 'k=v';
const TEST_FILE_SUFFIX = '.test.mjs';
const RUNNER_GLOB_ARGUMENT = 'tools/*' + TEST_FILE_SUFFIX;
const RUNNER_EXTRA_ARGUMENT = '--x=1';
const COMMAND_EXPORTS = [COMMANDS_EXPORT, UNIT_TESTS_NAME_EXPORT, UNIT_TESTS_REPORTER_EXPORT, ADMIT_CONCURRENCY_EXPORT, JUDGE_BOUNDS_EXPORT, READ_NESTED_CONCURRENCY_EXPORT, REWRITE_CONCURRENCY_EXPORT, RUN_COMMAND_EXPORT];
const HELP_FLAGS = ['--help', '-h'];
const TEXT_ONE = '1';
const TEXT_ZERO = '0';
const BOUNDS_SCHEMA = ONE;
const INVALID_SCHEMA_TEXT = TEXT_ONE;
const STACK_LINE_PATTERN = /^\s+at /m;
const EMPTY_LIST = Object.freeze([]);
const EMPTY_OPTIONS = Object.freeze({});
const EMPTY_ENVIRONMENT = Object.freeze({});
const NEGATIVE_ONE = -1;
const LAST_ITEM_INDEX = NEGATIVE_ONE;
const FAILED_CHILD_STATUS = NEGATIVE_ONE;
const SINGLE_ITEM_COUNT = ONE;
const NO_LISTENERS_COUNT = ZERO;
const CLEANUP_DIAGNOSTIC_COUNT = TWO;
const ENTRY_ARGUMENT_INDEX = ONE;
const RESERVED_PROCESS_ID_BOUND = ONE;
const EMPTY_CLOCK_MILLISECONDS = ZERO;
const NO_SETTLE_ALLOWANCE_MILLISECONDS = ZERO;
const FIRST_ITEM_INDEX = ZERO;
const COMMAND_ARGUMENT_OFFSET = TWO;
const INTEGER_STEP = ONE;
const NEXT_SCHEMA = BOUNDS_SCHEMA + INTEGER_STEP;
const RECURSIVE_REMOVAL_OPTIONS = { recursive: true, force: true };
const FORCE_REMOVAL_OPTIONS = { force: true };
const RECURSIVE_DIRECTORY_OPTIONS = { recursive: true };
const EMPTY_LAUNCHES = [EMPTY_LIST, EMPTY_LIST];
const INHERITED_STREAMS = [INHERITED_STREAM, INHERITED_STREAM, INHERITED_STREAM];
const PROCESS_OUTPUT_EVENT = 'data';
const GUARD_FIRE_MESSAGE = 'fire';
const POSIX_GROUP_SKIP_REASON = 'POSIX process groups are unavailable on Windows';
const GROUP_NOT_ENDED_TEXT = 'could not be ended';
const GROUP_NOT_CHECKED_TEXT = 'could not be checked';
const CHILD_KILLED_TEXT = 'killed by';
const PROCESSES_LEFT_TEXT = 'processes were left';
const FUNCTION_TYPE = 'function';
const STRING_TYPE = 'string';
const DEPLOYED_ROLE = 'deployed';
const GENERATED_REGION_BODY_OFFSET = ONE;
const MODULE_COMMENT_PATTERN = /\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/;
const SOURCE_LINE_START_PATTERN = /^[\t ]*/;
const moduleTriviaPattern = new RegExp(`(?:\\s|${MODULE_COMMENT_PATTERN.source})*`);
const moduleExportFromPattern = new RegExp(`\\bexport\\b${moduleTriviaPattern.source}(?:\\*[^'"\x60;]*?|\\{[^}]*\\})${moduleTriviaPattern.source}from\\b`);
const moduleTokenPattern = new RegExp(`${SOURCE_LINE_START_PATTERN.source}(?:${MODULE_COMMENT_PATTERN.source})|(?<moduleToken>\\bimport\\b(?!${moduleTriviaPattern.source}\\.${moduleTriviaPattern.source}meta\\b)|${moduleExportFromPattern.source}|\\brequire${moduleTriviaPattern.source}\\(|\\bcreateRequire\\b)`, 'gm');
const NODE_MODULE_SPECIFIER_PATTERN = /(['"`])node:[a-zA-Z0-9_/-]+\1/;
const nodeModulePattern = new RegExp(`^(?:(?:import\\b(?:[^'"\x60;()]*?\\bfrom)?|${moduleExportFromPattern.source})${moduleTriviaPattern.source}${NODE_MODULE_SPECIFIER_PATTERN.source}|(?:import|require)${moduleTriviaPattern.source}\\(${moduleTriviaPattern.source}${NODE_MODULE_SPECIFIER_PATTERN.source}${moduleTriviaPattern.source}\\))`);
const generatedRegionBegin = `// generated from agent-workflow-memory/references/scripts/shared/locations.mjs by ${sharedLocations.SYNC_MIRRORS}; do not edit`;
const GENERATED_REGION_END = '// end of the generated locations';
const expectedBoundsLine = `const ${BOUNDS_LOCATION_EXPORT} = ${JSON.stringify(boundsLocation)};`;
const LATER_KIT_PATTERN = /later kit/i;
const UPGRADE_PATTERN = /upgrade/i;
const HEAP_LIMIT_PATTERN = /heap (?:out of memory|limit)|allocation failed/i;
const MEMORY_WORD = 'memory';
const REFUSAL_WORD_STEM = 'refus';
const LOWER_HEAP_PATTERN = /lower cap|lower.*heap/i;
const MORE_MEMORY_PATTERN = /more.*memory/i;
const EXTRA_BOUNDS_FIELD = 'extra';
const BOUNDS_VALID_KIND = 'valid';
const BOUNDS_INVALID_KIND = 'invalid';
const REPORT_TAIL_PATTERN = /^after the last file: \d+\.\ds$/;
const TEST_FLAG = '--test';
const REPORTER_FLAG = '--test-reporter=';
const LCOV_REPORTER = 'lcov';
const COVERAGE_FLAGS = ['--experimental-test-coverage', REPORTER_FLAG + LCOV_REPORTER];
const REPORTER_DESTINATION_FLAG = '--test-reporter-destination=';
const ALL_FILES_QUERY = '?all-files';
const STDOUT_DESTINATION = 'stdout';
const IPC_STREAM = 'ipc';
const PROCESS_TREE_STREAMS = [IGNORED_STREAM, PIPE_STREAM, PIPE_STREAM, IPC_STREAM];
const GRANDCHILD_STREAMS = [IGNORED_STREAM, PIPE_STREAM, IGNORED_STREAM];
const WRITE_FILE_IMPORT_SOURCE = "import { writeFileSync } from 'node:fs';";
const TEST_IMPORT_SOURCE = "import { test } from 'node:test';";
const ASSERT_IMPORT_SOURCE = "import assert from 'node:assert/strict';";
const SPAWN_IMPORT_SOURCE = "import { spawn } from 'node:child_process';";
const ATOMIC_WRITE_IMPORT_SOURCE = "import { writeFileSync, renameSync } from 'node:fs';";
const EVENTS_IMPORT_SOURCE = "import { once } from 'node:events';";
const READLINE_IMPORT_SOURCE = "import { createInterface } from 'node:readline';";
const CONNECTION_IMPORT_SOURCE = "import { createConnection } from 'node:net';";
const SERVER_IMPORT_SOURCE = "import { createServer } from 'node:net';";
const APPEND_FILE_IMPORT_SOURCE = "import { appendFileSync } from 'node:fs';";
const MACROTASK_IMPORT_SOURCE = "import { setImmediate as nextMacrotask, setTimeout as delay } from 'node:timers/promises';";

const TARGETS = {
  [DOCS_SIZE]: 'docs-size/check-docs-size.mjs',
  [ARCHIVE_CHANGELOG]: 'archives/archive-changelog.mjs',
  [ARCHIVE_ISSUES]: 'archives/archive-issues.mjs',
  [ARCHIVE_DECISIONS]: 'archives/archive-decisions.mjs',
  [INSTALL_GIT_HOOKS]: 'git-hooks/install-git-hooks.mjs',
};
const checkNames = Object.keys(TARGETS);
const UNIT_TESTS = 'unit-tests';
const knownNames = [...checkNames, UNIT_TESTS];
const REPORTER = 'test-reporter/reporter.mjs';
const COMMAND_FILE = 'run.mjs';
const GROUP_PROCESS_ID_FILE = 'group.pid';
const KIT_FOLDER_PATH = 'scripts/agent-workflow';
const REPORT_FILE = 'agent-workflow-test-report.txt';
const LCOV_FILE = 'fixture-lcov.info';
const ENCODING = 'utf8';
const LINE_BREAK = '\n';
const TREE_IMPORT_SOURCE = `${APPEND_FILE_IMPORT_SOURCE}${LINE_BREAK}${SERVER_IMPORT_SOURCE}${LINE_BREAK}${EVENTS_IMPORT_SOURCE}${LINE_BREAK}${READLINE_IMPORT_SOURCE}${LINE_BREAK}${MACROTASK_IMPORT_SOURCE}`;
const SPACE = ' ';
const COLON = ':';
const PATH_SEPARATOR = '/';
const ROOT_FLAG_PREFIX = '--root=';
const DECOY_MARKER_TEXT = 'the decoy ran';
const SUCCESS = ZERO;
const FAILURE = ONE;
const REFUSAL = TWO;
const BYTES_PER_KIBIBYTE = 1024;
const BYTES_PER_MEBIBYTE = BYTES_PER_KIBIBYTE * BYTES_PER_KIBIBYTE;
const HEAP_MEBIBYTES = 64;
const MINIMUM_GUARD_SECONDS = 60;
const MAXIMUM_GUARD_SECONDS = 86400;
const GUARD_ENDPOINTS = [MINIMUM_GUARD_SECONDS, MAXIMUM_GUARD_SECONDS];
const MILLISECONDS_PER_SECOND = 1000;
const DEFAULT_BOUNDS = { [SCHEMA_FIELD]: BOUNDS_SCHEMA, [HEAP_FIELD]: HEAP_MEBIBYTES, [GUARD_FIELD]: MINIMUM_GUARD_SECONDS };
const ROOM_MEBIBYTES = FOUR_THOUSAND_NINETY_SIX;
const INHERITED_HEAP_MEBIBYTES = FOUR_THOUSAND_NINETY_SIX;
const PARALLELISM = FOUR;
const NATIVE_RESERVE_MEBIBYTES = TWO_HUNDRED_FIFTY_SIX;
const DEFAULT_NESTED_FACTOR = ONE;
const SINGLE_FILE_NEED = HEAP_MEBIBYTES + DEFAULT_NESTED_FACTOR * NATIVE_RESERVE_MEBIBYTES;
const INSUFFICIENT_MEMORY_MEBIBYTES = SINGLE_FILE_NEED - INTEGER_STEP;
const RUNNER_PROCESS_ID = 12345;
const HEAP_OPTION = '--max-old-space-size=';
const INHERITED_HEAP_OPTION = HEAP_OPTION + INHERITED_HEAP_MEBIBYTES;
const BOUNDED_NODE_OPTIONS_TEXT = `${INHERITED_HEAP_OPTION}${SPACE}${HEAP_OPTION}${HEAP_MEBIBYTES}`;
const CHECK_ARGUMENT_PREFIX = [SPACED_ARGUMENT, CHECK_VALUE_ARGUMENT];
const CHECK_ARGUMENTS = [...CHECK_ARGUMENT_PREFIX, CHECK_FLAG];
const RUNNER_ARGUMENTS = [SPACED_ARGUMENT, RUNNER_GLOB_ARGUMENT, RUNNER_EXTRA_ARGUMENT];
const FIXTURE_TEST_FOLDER = 'tests';
const GREEN_FIXTURE_NAME = 'green';
const buildFixturePath = (name, suffix = TEST_FILE_SUFFIX) => `${FIXTURE_TEST_FOLDER}${PATH_SEPARATOR}${name}${suffix}`;
const greenFile = buildFixturePath(GREEN_FIXTURE_NAME);
const redFile = buildFixturePath('red');
const mixedFixtureFiles = [redFile, greenFile];
const greenOnlyFiles = [greenFile];
const runawayFile = buildFixturePath('runaway');
const runawayFiles = [runawayFile, greenFile];
const RUNAWAY_FAILURE_COUNT = ONE;
const treeFile = buildFixturePath('process-tree');
const treeFiles = [treeFile];
const NO_FAILURE_COUNT = ZERO;
const NO_CANCELLED_COUNT = ZERO;
const NO_SKIPPED_COUNT = ZERO;
const NO_TODO_COUNT = ZERO;
const UNIT_TEST_ARGUMENTS = [UNIT_TESTS];
const greenUnitArguments = [UNIT_TESTS, ...greenOnlyFiles];
const RUNNER_UNIT_ARGUMENTS = [UNIT_TESTS, ...RUNNER_ARGUMENTS];
const DOCS_SIZE_ARGUMENTS = [DOCS_SIZE];
const CHANGELOG_CHECK_ARGUMENTS = [ARCHIVE_CHANGELOG, CHECK_FLAG];
const DECISIONS_CHECK_ARGUMENTS = [ARCHIVE_DECISIONS, CHECK_FLAG];
const DECISIONS_ARGUMENTS = [ARCHIVE_DECISIONS];
const CHANGELOG_ARGUMENTS = [ARCHIVE_CHANGELOG];
const CHECK_FLAG_ARGUMENTS = [CHECK_FLAG];
const MISSING_TARGET_NAMES = [ARCHIVE_ISSUES, INSTALL_GIT_HOOKS];
const MEMORY_READER_THROW_TITLE = 'a memory reader throw answers with the command name and error first line';
const buildThrowTitle = (seam) => `a throw from ${seam} exits ${FAILURE} with the error first line and no stack`;
const throwingSeams = [
  { title: buildThrowTitle(FILE_CHECK_SEAM), seam: FILE_CHECK_SEAM, argumentsList: DOCS_SIZE_ARGUMENTS, bounds: undefined, commandName: DOCS_SIZE, errorLine: INJECTED_FAILURE },
  { title: buildThrowTitle(SPAWN_SEAM), seam: SPAWN_SEAM, argumentsList: DOCS_SIZE_ARGUMENTS, bounds: undefined, commandName: DOCS_SIZE, errorLine: INJECTED_FAILURE },
  { title: MEMORY_READER_THROW_TITLE, seam: MEMORY_READER_SEAM, argumentsList: UNIT_TEST_ARGUMENTS, bounds: DEFAULT_BOUNDS, commandName: UNIT_TESTS, errorLine: MEMORY_PROBE_ERROR },
];
const OMITTED_FILE_CHECK_SEAMS = [FILE_CHECK_SEAM];
const invalidNames = ['nope', 'constructor', 'toString', 'hasOwnProperty', TARGETS[DOCS_SIZE]];
const KIT_RECORD_VARIABLE = 'KIT_RECORD';
const KIT_DECOY_VARIABLE = 'KIT_DECOY';
const KIT_EXIT_VARIABLE = 'KIT_EXIT';
const KIT_PROBE_VARIABLE = 'KIT_PROBE';
const NODE_OPTIONS_VARIABLE = 'NODE_OPTIONS';
const COVERAGE_FILE_VARIABLE = 'AW_LCOV_FILE';
const GIT_DIRECTORY_VARIABLE = 'AW_GIT_DIR';
const PROBE_ENVIRONMENT = { [KIT_PROBE_VARIABLE]: PROBE_TEXT };
const INHERITED_HEAP_ENVIRONMENT = { [NODE_OPTIONS_VARIABLE]: INHERITED_HEAP_OPTION };
const INHERITED_PROBE_ENVIRONMENT = { ...INHERITED_HEAP_ENVIRONMENT, [KIT_PROBE_VARIABLE]: UNCHANGED_PROBE };
const buildExitEnvironment = (exitCode) => ({ [KIT_EXIT_VARIABLE]: String(exitCode) });
const DEFAULT_BOUNDS_OPTIONS = { bounds: DEFAULT_BOUNDS };

const STUB_OUTPUT = 'stub-out';
const STUB_ERROR = 'stub-err';
const TEMPORARY_PREFIX = 'kit command #1 %41-';
const LINK_EXIT_CODE = FIVE;
const CHECK_EXIT_CODE = THREE;
const SETTLED_RUNNER_EXIT_CODE = THREE;
const RUNNER_EXIT_CODE = FOUR;
const STALE_REPORT = 'stale report';
const SPAWN_ERROR_MESSAGE = 'spawn went wrong';
const SPAWN_ERROR_WITH_CODE = `${SPAWN_ERROR_MESSAGE}${COLON}${SPACE}${NO_SUCH_FILE}`;
const DEFAULT_PARALLELISM_FOR_LOWERING = FIVE;
const LOWERED_CONCURRENCY = TWO;
const LOWERED_MEMORY = SINGLE_FILE_NEED * LOWERED_CONCURRENCY;
const ORIGINAL_CONCURRENCY = FOUR;
const LOWERED_EXPECTATION = { availableMiB: LOWERED_MEMORY, needMiB: SINGLE_FILE_NEED, previous: ORIGINAL_CONCURRENCY, next: LOWERED_CONCURRENCY };
const EARLIER_CONCURRENCY = 6;
const INVALID_CONCURRENCY = ZERO;
const MINIMUM_CONCURRENCY = ONE;
const MINIMUM_HEAP_MEBIBYTES = ONE;
const NESTED_FACTOR = THREE;
const SMALL_NESTED_FACTOR = TWO;
const EXTRA_GREEN_FILE_COUNT = 9;
const SLOWEST_FILE_COUNT = TEN;
const extraGreenFiles = Array.from(Array(EXTRA_GREEN_FILE_COUNT).keys(), (index) => buildFixturePath(`${GREEN_FIXTURE_NAME}-${index}`));
const reportFixtureFiles = [...mixedFixtureFiles, ...extraGreenFiles];
const REPORT_FAILURE_COUNT = ONE;
const buildTotalsLine = (testCount, failureCount) => [
  `tests ${testCount}`, `pass ${testCount - failureCount}`, `fail ${failureCount}`,
  `cancelled ${NO_CANCELLED_COUNT}`, `skipped ${NO_SKIPPED_COUNT}`, `todo ${NO_TODO_COUNT}`,
].join(REPORT_SEPARATOR);
const reportTotalsLine = buildTotalsLine(reportFixtureFiles.length, REPORT_FAILURE_COUNT);
const FILE_PREFIX = 'file: ';
const SLOWEST_PREFIX = 'slowest: ';
const WINDOWS_PLATFORM = 'win32';
const isWindows = process.platform === WINDOWS_PLATFORM;
const ORDINARY_TRIGGER = 'ordinary';
const GUARD_TRIGGER = 'guard';
const GUARD_DIAGNOSTIC_TEXT = 'guard';
const GREEN_TEST_NAME = 'the green one';
const RED_TEST_NAME = 'the red one';
const FAILING_ASSERTION_ACTUAL = ONE;
const FAILING_ASSERTION_EXPECTED = TWO;
const RED_TEST_BODY = ` assert.equal(${FAILING_ASSERTION_ACTUAL}, ${FAILING_ASSERTION_EXPECTED}); `;
const buildSimpleTestSource = ({ testName, extraImport = EMPTY_TEXT, testBody = EMPTY_TEXT }) =>
  [TEST_IMPORT_SOURCE, extraImport, `test(${JSON.stringify(testName)}, () => {${testBody}});`].filter(Boolean).join(LINE_BREAK) + LINE_BREAK;
const greenTestSource = buildSimpleTestSource({ testName: GREEN_TEST_NAME });
const redTestSource = buildSimpleTestSource({ testName: RED_TEST_NAME, extraImport: ASSERT_IMPORT_SOURCE, testBody: RED_TEST_BODY });
const mixedTotalsLine = buildTotalsLine(mixedFixtureFiles.length, REPORT_FAILURE_COUNT);
const greenTotalsLine = buildTotalsLine(greenOnlyFiles.length, NO_FAILURE_COUNT);
const runawayTotalsLine = buildTotalsLine(runawayFiles.length, RUNAWAY_FAILURE_COUNT);
const treeTotalsLine = buildTotalsLine(treeFiles.length, NO_FAILURE_COUNT);
const reporterOutput = greenTotalsLine + LINE_BREAK;
const POSIX_SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'];
const KILL_SIGNAL = 'SIGKILL';
const CHILD_TIMEOUT_MILLISECONDS = 15000;
const PROCESS_TREE_TIMEOUT_MILLISECONDS = 20000;
const PROCESS_TREE_OPTIONS = Object.freeze({ timeout: PROCESS_TREE_TIMEOUT_MILLISECONDS });
const PROCESS_SIGNAL_PROBE = ZERO;
const MAXIMUM_DIAGNOSTIC_CHARACTERS = 500;
const POLL_MILLISECONDS = TEN;
const SETTLE_MILLISECONDS = 100;
const COMPLETION_MILLISECONDS = 200;
const RECORD_FILE_FIELD = 'file';
const RECORD_EXECUTABLE_FIELD = 'executable';
const RECORD_ARGUMENTS_FIELD = 'argv';
const RECORD_DIRECTORY_FIELD = 'cwd';
const RECORD_PROBE_FIELD = 'probe';
const stubSource = `${WRITE_FILE_IMPORT_SOURCE}
const recordPath = process.env[${JSON.stringify(KIT_RECORD_VARIABLE)}];
if (recordPath) writeFileSync(recordPath, JSON.stringify({ ${RECORD_FILE_FIELD}: import.meta.url, ${RECORD_EXECUTABLE_FIELD}: process.execPath,
  ${RECORD_ARGUMENTS_FIELD}: process.argv.slice(${COMMAND_ARGUMENT_OFFSET}), ${RECORD_DIRECTORY_FIELD}: process.cwd(), ${RECORD_PROBE_FIELD}: process.env[${JSON.stringify(KIT_PROBE_VARIABLE)}] }));
console.log(${JSON.stringify(STUB_OUTPUT)});
console.error(${JSON.stringify(STUB_ERROR)});
process.exitCode = Number(process.env[${JSON.stringify(KIT_EXIT_VARIABLE)}] ?? ${SUCCESS});
`;
const decoySource = `${WRITE_FILE_IMPORT_SOURCE}
writeFileSync(process.env[${JSON.stringify(KIT_DECOY_VARIABLE)}], ${JSON.stringify(DECOY_MARKER_TEXT)});
`;

const CONCURRENCY_FLAG = '--test-concurrency';
const buildConcurrencyFlag = (concurrency) => `${CONCURRENCY_FLAG}=${concurrency}`;
const invalidConcurrencyFlag = buildConcurrencyFlag(INVALID_CONCURRENCY);
const originalConcurrencyFlag = buildConcurrencyFlag(ORIGINAL_CONCURRENCY);
const earlierConcurrencyFlag = buildConcurrencyFlag(EARLIER_CONCURRENCY);
const loweredConcurrencyFlag = buildConcurrencyFlag(LOWERED_CONCURRENCY);
const buildGreenArguments = (flag) => [flag, ...greenOnlyFiles];
const loweredGreenArguments = buildGreenArguments(loweredConcurrencyFlag);
const originalConcurrencyArguments = [originalConcurrencyFlag];
const resolveTarget = (root, target) => join(root, ...target.split(PATH_SEPARATOR));
const resolveKitPath = (root) => resolveTarget(root, KIT_FOLDER_PATH);
const buildDeployedPath = (target) => [KIT_FOLDER_PATH, target].join(PATH_SEPARATOR);
const resolveCheckTarget = (name, root = scriptDirectory) => resolveTarget(root, TARGETS[name]);
const buildCheckArguments = (root) => [...CHECK_ARGUMENT_PREFIX, ROOT_FLAG_PREFIX + root, CHECK_FLAG];
const buildNamedArguments = (name, argumentsList) => [name, ...argumentsList];
const buildUnitArguments = (argumentsList = EMPTY_LIST) => buildNamedArguments(UNIT_TESTS, argumentsList);
const resolveFileUrl = (file) => pathToFileURL(file).href;
const buildImportSource = (entry) => `await import(${JSON.stringify(resolveFileUrl(entry))});`;
const resolveReporterPath = (kit = scriptDirectory) => resolveTarget(kit, REPORTER);
const resolveReporterUrl = (kit) => resolveFileUrl(resolveReporterPath(kit));
const buildReporterFlag = (url) => `${REPORTER_FLAG}${url}`;
const buildReporterDestination = (destination) => `${REPORTER_DESTINATION_FLAG}${destination}`;
const convertToBytes = (mebibytes) => mebibytes * BYTES_PER_MEBIBYTE;
const buildMemoryText = (mebibytes) => `${mebibytes} MiB`;
const buildDriveContext = (root, environment) => ({ root, environment });
const buildBoundedDriveContext = (root, environment) => ({ ...buildDriveContext(root, environment), ...DEFAULT_BOUNDS_OPTIONS });
const buildReportEnvironment = (root) => ({ [GIT_DIRECTORY_VARIABLE]: root });
const buildReportPath = (root) => join(root, REPORT_FILE);
const buildExportMessage = (name) => `${name} export`;
const buildBoundsPath = (root) => {
  assert.equal(typeof boundsLocation, STRING_TYPE, buildExportMessage(BOUNDS_LOCATION_EXPORT));
  return join(root, boundsLocation);
};
const buildCoverageEnvironment = (lcovPath) => ({ [COVERAGE_FILE_VARIABLE]: lcovPath });
const buildLcovPath = (root) => join(root, LCOV_FILE);
const buildCommandPath = (root) => join(root, COMMAND_FILE);
const buildGroupFilePath = (root) => join(root, GROUP_PROCESS_ID_FILE);
const buildCheckLaunchArguments = (name, argumentsList) => [resolveCheckTarget(name), ...argumentsList];
const buildCheckHelpTail = (flag) => [flag, HELP_TAIL_ARGUMENT];
const splitLines = (body) => body.trimEnd().split(LINE_BREAK);
const countLinesContaining = (body, wording) => splitLines(body).filter((line) => line.includes(wording)).length;
const buildDiagnosticMessage = (word, body) => `diagnostic names ${word}: ${body.slice(FIRST_ITEM_INDEX, MAXIMUM_DIAGNOSTIC_CHARACTERS)}`;
const assertOneLine = (body, ...words) => {
  assert.equal(splitLines(body).length, SINGLE_ITEM_COUNT, ONE_DIAGNOSTIC_LINE_MESSAGE);
  for (const word of words) assert.ok(body.includes(word), buildDiagnosticMessage(word, body));
  assert.doesNotMatch(body, STACK_LINE_PATTERN);
};
const buildWholeWordPattern = (word) => new RegExp(`\\b${word}\\b`);
const assertLowered = (body, { availableMiB, needMiB, previous, next, paths = EMPTY_LIST }) => {
  const availableMemoryText = buildMemoryText(availableMiB);
  const neededMemoryText = buildMemoryText(needMiB);
  assertOneLine(body, availableMemoryText, neededMemoryText, ...paths);
  const diagnosticWithoutMemory = body.replace(availableMemoryText, EMPTY_TEXT).replace(neededMemoryText, EMPTY_TEXT);
  for (const concurrency of [previous, next]) assert.match(diagnosticWithoutMemory, buildWholeWordPattern(concurrency));
};
const expandLiteralPattern = (pattern) => [pattern];
const createTwoLineError = (firstLine) => new Error([firstLine, SECOND_ERROR_LINE].join(LINE_BREAK));
const makeError = (code, message = code) => Object.assign(new Error(message), { code });
const throwError = (code) => { throw makeError(code); };
const throwAccessDenied = () => throwError(ACCESS_DENIED);
const throwMissingProcess = () => throwError(NO_SUCH_PROCESS);
const readLoweredAvailableMemory = () => convertToBytes(LOWERED_MEMORY);
const placeFile = (file, body) => {
  mkdirSync(dirname(file), RECURSIVE_DIRECTORY_OPTIONS);
  writeFileSync(file, body);
};
const createTemporaryDirectory = () => realpathSync(mkdtempSync(join(tmpdir(), TEMPORARY_PREFIX)));
const createRoot = (testContext) => {
  const root = createTemporaryDirectory();
  testContext.after(() => rmSync(root, RECURSIVE_REMOVAL_OPTIONS));
  return root;
};
const TEMPORARY_DIRECTORY_VARIABLE = 'TMPDIR';
const buildEnvironment = (overrides) => ({ [TEMPORARY_DIRECTORY_VARIABLE]: tmpdir(), ...overrides });
const executeChild = ({ entry, argumentsList, workingDirectory, environment = EMPTY_ENVIRONMENT }) => {
  const child = spawnSync(process.execPath, [entry, ...argumentsList], {
    cwd: workingDirectory, encoding: ENCODING, env: buildEnvironment(environment), timeout: CHILD_TIMEOUT_MILLISECONDS, killSignal: KILL_SIGNAL,
  });
  if (child.error) throw child.error;
  return child;
};
const createDeployment = (testContext) => {
  const root = createRoot(testContext);
  const kit = resolveKitPath(root);
  const entry = buildCommandPath(kit);
  mkdirSync(kit, RECURSIVE_DIRECTORY_OPTIONS);
  copyFileSync(buildCommandPath(scriptDirectory), entry);
  placeFile(resolveReporterPath(kit), readFileSync(resolveReporterPath(), ENCODING));
  return { root, kit, entry };
};
const createCheckDeployment = (testContext) => {
  const deployment = createDeployment(testContext);
  const { kit, entry } = deployment;
  const outside = createRoot(testContext);
  const recordPath = join(outside, RECORD_FILE);
  const decoyMarkerPath = join(outside, DECOY_FILE);
  const decoyRoots = [outside, resolveKitPath(outside)];
  const targets = Object.values(TARGETS);
  for (const target of targets) placeFile(resolveTarget(kit, target), stubSource);
  const decoyPaths = targets.flatMap((target) => decoyRoots.map((base) => resolveTarget(base, target)));
  for (const decoyPath of decoyPaths) placeFile(decoyPath, decoySource);
  const runChild = (argumentsList, { environment = EMPTY_ENVIRONMENT, invokedEntry = entry } = EMPTY_OPTIONS) => {
    rmSync(recordPath, FORCE_REMOVAL_OPTIONS);
    return executeChild({ entry: invokedEntry, argumentsList, workingDirectory: outside,
      environment: { [KIT_RECORD_VARIABLE]: recordPath, [KIT_DECOY_VARIABLE]: decoyMarkerPath, ...environment } });
  };
  const readRecord = () => existsSync(recordPath) ? JSON.parse(readFileSync(recordPath, ENCODING)) : undefined;
  return { ...deployment, outside, decoyMarkerPath, runChild, readRecord, recordPath };
};
// The literal specifier is what the family census reads as this suite loading run.mjs (spec script-family S4).
const importCommandModule = (entry) => (entry === undefined ? import('./run.mjs') : import(entry));
const importCommandFunction = async (name, entry) => {
  const commandModule = await importCommandModule(entry);
  const commandFunction = commandModule[name];
  assert.equal(typeof commandFunction, FUNCTION_TYPE, buildExportMessage(name));
  return commandFunction;
};
const createCheckedUnitDeployment = async (testContext) => {
  await importCommandFunction(RUN_COMMAND_EXPORT);
  const deployment = createDeployment(testContext);
  const { root, entry } = deployment;
  const reportPath = buildReportPath(root);
  const lcovPath = buildLcovPath(root);
  placeFile(join(root, redFile), redTestSource);
  placeFile(join(root, greenFile), greenTestSource);
  const runChild = (argumentsList, environment = EMPTY_ENVIRONMENT) => executeChild({
    entry, argumentsList: buildUnitArguments(argumentsList), workingDirectory: root, environment,
  });
  return { ...deployment, reportPath, lcovPath, runChild };
};
const buildRunnerFlags = ({ kit = scriptDirectory, environment = EMPTY_ENVIRONMENT }) => {
  const reporterUrl = resolveReporterUrl(kit);
  return [
    TEST_FLAG,
    ...(environment[COVERAGE_FILE_VARIABLE] ? [...COVERAGE_FLAGS, buildReporterDestination(environment[COVERAGE_FILE_VARIABLE])] : EMPTY_LIST),
    buildReporterFlag(reporterUrl), buildReporterDestination(STDOUT_DESTINATION),
    ...(environment[GIT_DIRECTORY_VARIABLE] ? [buildReporterFlag(reporterUrl + ALL_FILES_QUERY), buildReporterDestination(buildReportPath(environment[GIT_DIRECTORY_VARIABLE]))] : EMPTY_LIST),
  ];
};
const makeStatus = (status = SUCCESS) => ({ status, signal: null });
const makeSignal = (signal = KILL_SIGNAL) => ({ ...makeStatus(null), signal });
const makeSpawnError = (error) => ({ ...makeStatus(null), error });
const makeFailedSpawnAnswer = () => makeSpawnError(new Error(SPAWN_ERROR_MESSAGE));
const makeStats = (kind) => ({
  isFile: () => kind === FILE_KIND, isDirectory: () => kind === DIRECTORY_KIND, isSymbolicLink: () => kind === LINK_KIND,
});
const createFakeChild = (processId) => Object.assign(new EventEmitter(), { pid: processId });
const doNothing = () => undefined;
const returnTrue = () => true;
const returnFalse = () => false;
const startFakeChild = (status = SUCCESS, beforeClose = doNothing) => {
  const child = createFakeChild(RUNNER_PROCESS_ID);
  queueMicrotask(() => {
    child.emit(EXIT_EVENT, status, null);
    queueMicrotask(() => {
      beforeClose();
      child.emit(CLOSE_EVENT, status, null);
    });
  });
  return child;
};
const startFailedChild = () => {
  const child = createFakeChild(undefined);
  queueMicrotask(() => {
    child.emit(ERROR_EVENT, makeError(ACCESS_DENIED));
    child.emit(CLOSE_EVENT, FAILED_CHILD_STATUS, null);
  });
  return child;
};
const OUTPUT_TEXT_FIELD = 'outputText';
const ERROR_TEXT_FIELD = 'errorText';
const createCapturedStream = (streams, field) => ({
  write: (body) => { streams[field] += body; return true; },
});
const driveCommand = async (argumentsList, {
  root, environment = EMPTY_ENVIRONMENT, bounds, spawnAnswer = makeStatus(), overrides = EMPTY_OPTIONS, entry, omittedSeams = EMPTY_LIST,
} = EMPTY_OPTIONS) => {
  const runCommand = await importCommandFunction(RUN_COMMAND_EXPORT, entry);
  const workingDirectory = root ?? createTemporaryDirectory();
  const calls = [];
  const starts = [];
  const operations = [];
  const timers = [];
  const clearedTimers = [];
  const listeners = new Map();
  const listenedSignals = [];
  const streams = { [OUTPUT_TEXT_FIELD]: EMPTY_TEXT, [ERROR_TEXT_FIELD]: EMPTY_TEXT };
  const clock = { elapsed: EMPTY_CLOCK_MILLISECONDS };
  const waits = [];
  const dependencies = {
    environment,
    workingDirectory: () => workingDirectory,
    [SPAWN_SEAM]: (launch) => { calls.push(launch); return spawnAnswer; },
    [START_SEAM]: (launch) => { starts.push(launch); return startFakeChild(); },
    [FILE_CHECK_SEAM]: returnTrue,
    [LSTAT_BOUNDS_SEAM]: (file) => {
      operations.push([LSTAT_OPERATION, file]);
      if (bounds === undefined) throwError(NO_SUCH_FILE);
      return makeStats(FILE_KIND);
    },
    [READ_BOUNDS_SEAM]: (file) => { operations.push([READ_OPERATION, file]); return JSON.stringify(bounds); },
    [REMOVE_REPORT_SEAM]: (file) => { operations.push([REMOVE_OPERATION, file]); },
    [APPEND_REPORT_SEAM]: (file, body) => { operations.push([APPEND_OPERATION, file, body]); },
    [MEMORY_READER_SEAM]: () => convertToBytes(ROOM_MEBIBYTES),
    [PARALLELISM_SEAM]: () => PARALLELISM,
    [GLOB_SEAM]: expandLiteralPattern,
    [READ_TEST_FILE_SEAM]: () => greenTestSource,
    [KILL_SEAM]: returnTrue,
    [GROUP_PROBE_SEAM]: throwMissingProcess,
    [SET_GUARD_TIMEOUT_SEAM]: (callback, milliseconds) => { const timer = { callback, milliseconds }; timers.push(timer); return timer; },
    [CLEAR_GUARD_TIMEOUT_SEAM]: (timer) => { clearedTimers.push(timer); },
    [SETTLE_WAIT_SEAM]: SETTLE_MILLISECONDS,
    [GROUP_POLL_SEAM]: POLL_MILLISECONDS,
    [COMPLETION_BOUND_SEAM]: COMPLETION_MILLISECONDS,
    [WAIT_SEAM]: async (milliseconds) => { waits.push(milliseconds); clock.elapsed += milliseconds; },
    [MONOTONIC_TIME_SEAM]: () => clock.elapsed,
    addSignalListener: (signal, listener) => { listenedSignals.push(signal); listeners.set(signal, listener); return process; },
    removeSignalListener: (signal, listener) => {
      assert.equal(listeners.get(signal), listener);
      listeners.delete(signal);
      return process;
    },
    stdout: createCapturedStream(streams, OUTPUT_TEXT_FIELD),
    stderr: createCapturedStream(streams, ERROR_TEXT_FIELD),
    ...overrides,
  };
  const includedDependencies = Object.fromEntries(Object.entries(dependencies).filter(([seam]) => !omittedSeams.includes(seam)));
  try {
    const completion = runCommand([...argumentsList], includedDependencies);
    assert.ok(completion instanceof Promise, PROMISE_RETURN_MESSAGE);
    const exitCode = await completion;
    return { code: exitCode, calls, starts, operations, timers, clearedTimers, listenedSignals, listeners, waits, elapsed: clock.elapsed, ...streams };
  } finally {
    if (root === undefined) rmSync(workingDirectory, RECURSIVE_REMOVAL_OPTIONS);
  }
};
const assertNoLaunches = (commandRun) => assert.deepEqual([commandRun.calls, commandRun.starts], EMPTY_LAUNCHES);
const assertNotSpawned = (commandRun, code) => {
  assert.equal(commandRun.code, code);
  assertNoLaunches(commandRun);
};
const assertExitDiagnostic = (commandRun, { code, words }) => {
  assert.equal(commandRun.code, code);
  assertOneLine(commandRun.errorText, ...words);
};
const assertUnspawnedDiagnostic = (commandRun, expectation) => {
  assertExitDiagnostic(commandRun, expectation);
  assertNoLaunches(commandRun);
};
const assertNoReportAppend = (commandRun) => assert.ok(!commandRun.operations.some(([operation]) => operation === APPEND_OPERATION));
const assertAbsentFile = (file) => assert.equal(existsSync(file), false);
const buildUsageMessage = (name) => `usage names ${name}`;
const assertUsage = (body) => {
  assert.ok(body.includes(commandLocation));
  for (const name of knownNames) assert.ok(body.includes(name), buildUsageMessage(name));
};
const readDeployedPaths = () => readFamily(scriptDirectory).filter((entry) => entry.role === DEPLOYED_ROLE).map((entry) => entry.path);

const assertSingleLaunchWire = (launches, expectedArguments) => {
  assert.equal(launches.length, SINGLE_ITEM_COUNT);
  const [launch] = launches;
  assert.equal(launch[LAUNCH_COMMAND_FIELD], process.execPath);
  assert.deepEqual(launch[LAUNCH_ARGUMENTS_FIELD], expectedArguments);
  const standardStreams = launch[LAUNCH_OPTIONS_FIELD].stdio;
  assert.deepEqual(standardStreams === INHERITED_STREAM ? INHERITED_STREAMS : standardStreams, INHERITED_STREAMS);
  return launch;
};
const MODULE_REFERENCE_MESSAGE_PREFIX = 'unproved module reference at offset ';
const buildModuleReferenceMessage = (offset) => MODULE_REFERENCE_MESSAGE_PREFIX + offset;
const assertNodeOnlyImports = (commandSource) => {
  for (const match of commandSource.matchAll(moduleTokenPattern)) {
    if (match.groups.moduleToken === undefined) continue;
    assert.ok(nodeModulePattern.test(commandSource.slice(match.index)), buildModuleReferenceMessage(match.index));
  }
};
const importRefusalMessagePattern = new RegExp(MODULE_REFERENCE_MESSAGE_PREFIX);
const IMPORT_PROOF_CASES = [
  ['an aliased createRequire import', "import { createRequire as load } from 'node:module';"],
];

describe('spec:kit-command/S1 the frozen names, the command path and the direct-run guard', () => {
  it('an import in-process with an unresolvable process.argv[1] runs nothing and leaves the exit code as it was', async () => {
    const [entryArgumentBefore, exitCodeBefore] = [process.argv[ENTRY_ARGUMENT_INDEX], process.exitCode];
    process.argv[ENTRY_ARGUMENT_INDEX] = join(scriptDirectory, MISSING_ENTRY);
    try {
      await importCommandFunction(RUN_COMMAND_EXPORT);
      await nextMacrotask();
      assert.equal(process.exitCode, exitCodeBefore, CLOSED_GUARD_MESSAGE);
    } finally {
      process.argv[ENTRY_ARGUMENT_INDEX] = entryArgumentBefore;
      process.exitCode = exitCodeBefore;
    }
  });

  it('KIT_COMMANDS is frozen and maps the five names in order to deployed entries; run.mjs has exactly eight exports and only node: imports; the shared index exports KIT_COMMAND', async () => {
    const commandModule = await importCommandModule();
    const commands = commandModule[COMMANDS_EXPORT];
    assert.ok(Object.isFrozen(commands));
    assert.deepEqual(Object.entries(commands), Object.entries(TARGETS));
    const deployedPaths = readDeployedPaths();
    assert.deepEqual(Object.values(commands).filter((target) => !deployedPaths.includes(target)), EMPTY_LIST);
    const commandSource = readFileSync(buildCommandPath(scriptDirectory), ENCODING);
    assertNodeOnlyImports(commandSource);
    assert.deepEqual(Object.keys(commandModule), COMMAND_EXPORTS);
    assert.equal(commandLocation, buildDeployedPath(COMMAND_FILE));
    const sourceLines = splitLines(commandSource);
    const regionBeginIndex = sourceLines.indexOf(generatedRegionBegin);
    const regionEndIndex = sourceLines.indexOf(GENERATED_REGION_END);
    assert.ok(regionBeginIndex >= FIRST_ITEM_INDEX && regionEndIndex > regionBeginIndex, GENERATED_REGION_MESSAGE);
    assert.ok(sourceLines.slice(regionBeginIndex + GENERATED_REGION_BODY_OFFSET, regionEndIndex).includes(expectedBoundsLine), GENERATED_BOUNDS_MESSAGE);
  });

  for (const [name, source] of IMPORT_PROOF_CASES) {
    it(`the node-only import proof refuses ${name}`, () => {
      assert.throws(() => assertNodeOnlyImports(source), importRefusalMessagePattern);
    });
  }

  it('an import of run.mjs prints nothing and spawns nothing; a direct run through a symlinked entry runs runCommand and sets the exit code', (testContext) => {
    const fixture = createCheckDeployment(testContext);
    const importEntry = join(fixture.outside, IMPORT_ENTRY);
    placeFile(importEntry, buildImportSource(fixture.entry));
    const importChild = executeChild({ entry: importEntry, argumentsList: EMPTY_LIST, workingDirectory: fixture.outside, environment: { [KIT_RECORD_VARIABLE]: fixture.recordPath } });
    assert.deepEqual([importChild.status, importChild.stdout, importChild.stderr, fixture.readRecord()], [SUCCESS, EMPTY_TEXT, EMPTY_TEXT, undefined]);
    const linkedEntry = join(fixture.outside, LINKED_ENTRY);
    symlinkSync(fixture.entry, linkedEntry);
    const linkedChild = fixture.runChild(CHANGELOG_CHECK_ARGUMENTS, { environment: buildExitEnvironment(LINK_EXIT_CODE), invokedEntry: linkedEntry });
    assert.equal(linkedChild.status, LINK_EXIT_CODE, linkedChild.stderr);
    const linkedRecord = fixture.readRecord();
    assert.deepEqual([linkedRecord[RECORD_FILE_FIELD], linkedRecord[RECORD_ARGUMENTS_FIELD]], [resolveFileUrl(resolveCheckTarget(ARCHIVE_CHANGELOG, fixture.kit)), CHECK_FLAG_ARGUMENTS]);
  });
});

describe('spec:kit-command/S2 each name runs its target, resolved from run.mjs, with every argument unchanged', () => {
  it('from the kit folder with the cwd outside it: execPath, the target, the arguments in order, the same cwd and env, the child\'s code', (testContext) => {
    const fixture = createCheckDeployment(testContext);
    const argumentsList = buildCheckArguments(fixture.outside);
    const [name] = checkNames;
    const child = fixture.runChild(buildNamedArguments(name, argumentsList), { environment: { ...PROBE_ENVIRONMENT, ...buildExitEnvironment(CHECK_EXIT_CODE) } });
    assert.equal(child.status, CHECK_EXIT_CODE);
    assert.deepEqual(fixture.readRecord(), { [RECORD_FILE_FIELD]: resolveFileUrl(resolveCheckTarget(name, fixture.kit)), [RECORD_EXECUTABLE_FIELD]: process.execPath, [RECORD_ARGUMENTS_FIELD]: argumentsList, [RECORD_DIRECTORY_FIELD]: fixture.outside, [RECORD_PROBE_FIELD]: PROBE_TEXT });
    assert.deepEqual([child.stdout, child.stderr], [STUB_OUTPUT + LINE_BREAK, STUB_ERROR + LINE_BREAK]);
    assertAbsentFile(fixture.decoyMarkerPath);
  });

  it('every check name spawns its own target with the ordered arguments and preserves the exit code, cwd, environment and streams', async (testContext) => {
    const root = createRoot(testContext);
    const environment = PROBE_ENVIRONMENT;
    const argumentsList = buildCheckArguments(root);
    for (const name of checkNames) {
      const commandRun = await driveCommand(buildNamedArguments(name, argumentsList), buildDriveContext(root, environment));
      assert.equal(commandRun.code, SUCCESS);
      assert.deepEqual(commandRun.starts, EMPTY_LIST);
      const checkLaunch = assertSingleLaunchWire(commandRun.calls, buildCheckLaunchArguments(name, argumentsList));
      assert.equal(checkLaunch[LAUNCH_OPTIONS_FIELD].cwd, root);
      assert.deepEqual(checkLaunch[LAUNCH_OPTIONS_FIELD].env, environment);
    }
  });
});

describe('spec:kit-command/S3 a signal, a spawn error, a missing target and a throw each exit 1 with one line', () => {
  it('a child killed by a signal exits 1 with one stderr line naming the name and the signal', async () => {
    const commandRun = await driveCommand(CHANGELOG_ARGUMENTS, { spawnAnswer: makeSignal() });
    assertExitDiagnostic(commandRun, { code: FAILURE, words: [ARCHIVE_CHANGELOG, KILL_SIGNAL] });
  });

  it('a spawn error exits 1 with one stderr line naming the name and the error', async () => {
    const spawnErrorDrive = await driveCommand(DECISIONS_CHECK_ARGUMENTS, { spawnAnswer: makeSpawnError(makeError(NO_SUCH_FILE, SPAWN_ERROR_WITH_CODE)) });
    assertExitDiagnostic(spawnErrorDrive, { code: FAILURE, words: [ARCHIVE_DECISIONS, SPAWN_ERROR_MESSAGE, NO_SUCH_FILE] });
    assert.equal(spawnErrorDrive.outputText, EMPTY_TEXT);
    const statuslessDrive = await driveCommand(DECISIONS_ARGUMENTS, { spawnAnswer: makeStatus(null) });
    assert.equal(statuslessDrive.code, FAILURE);
  });

  it('a target that is absent or a directory exits 1 with one stderr line naming the name and its deployed path, nothing spawned', async (testContext) => {
    const fixture = createCheckDeployment(testContext);
    rmSync(resolveCheckTarget(ARCHIVE_ISSUES, fixture.kit));
    const directoryTargetPath = resolveCheckTarget(INSTALL_GIT_HOOKS, fixture.kit);
    rmSync(directoryTargetPath);
    mkdirSync(directoryTargetPath);
    for (const name of MISSING_TARGET_NAMES) {
      const commandRun = await driveCommand(buildNamedArguments(name, CHECK_FLAG_ARGUMENTS), {
        root: fixture.outside, entry: resolveFileUrl(fixture.entry), omittedSeams: OMITTED_FILE_CHECK_SEAMS,
      });
      assertUnspawnedDiagnostic(commandRun, { code: FAILURE, words: [name, buildDeployedPath(TARGETS[name])] });
      assert.equal(commandRun.outputText, EMPTY_TEXT);
    }
  });

  for (const { title, seam, argumentsList, bounds, commandName, errorLine } of throwingSeams) {
    it(title, async () => {
      const commandRun = await driveCommand(argumentsList, { bounds, overrides: { [seam]: () => { throw createTwoLineError(errorLine); } } });
      assertUnspawnedDiagnostic(commandRun, { code: FAILURE, words: [commandName, errorLine] });
      assert.ok(!commandRun.errorText.includes(SECOND_ERROR_LINE));
    });
  }
});

describe('spec:kit-command/S4 the usage, help and an unknown name are the command\'s own answers', () => {
  it('no name prints the usage on stderr, exit 2; --help or -h first prints it on stdout, exit 0; none spawns', async () => {
    const namelessDrive = await driveCommand(EMPTY_LIST);
    assertNotSpawned(namelessDrive, REFUSAL);
    assert.equal(namelessDrive.outputText, EMPTY_TEXT);
    assertUsage(namelessDrive.errorText);
    for (const flag of HELP_FLAGS) {
      const helpDrive = await driveCommand([flag]);
      assertNotSpawned(helpDrive, SUCCESS);
      assert.equal(helpDrive.errorText, EMPTY_TEXT);
      assertUsage(helpDrive.outputText);
    }
  });

  it('after a name --help and -h reach the target unchanged', async () => {
    for (const flag of HELP_FLAGS) {
      const helpTail = buildCheckHelpTail(flag);
      const commandRun = await driveCommand(buildNamedArguments(DOCS_SIZE, helpTail));
      assert.equal(commandRun.code, SUCCESS);
      assertSingleLaunchWire(commandRun.calls, buildCheckLaunchArguments(DOCS_SIZE, helpTail));
    }
  });

  it('an unknown name, constructor and toString included, exits 2 with one stderr line naming it and every known name, nothing spawned', async () => {
    for (const name of invalidNames) {
      const commandRun = await driveCommand(buildNamedArguments(name, CHECK_FLAG_ARGUMENTS));
      assertUnspawnedDiagnostic(commandRun, { code: REFUSAL, words: [name, ...knownNames] });
      assert.equal(commandRun.outputText, EMPTY_TEXT);
    }
  });
});

const assertRunnerWire = (commandRun, { environment = EMPTY_ENVIRONMENT, argumentsList, guarded = false }) => {
  assert.equal(commandRun.code, SUCCESS);
  const launches = guarded ? commandRun.starts : commandRun.calls;
  return assertSingleLaunchWire(launches, [...buildRunnerFlags({ environment }), ...argumentsList]);
};
const buildFailurePrefix = (file) => `${FAIL_PREFIX}${file}${COLON}`;
const buildFileLinePrefix = (file) => `${FILE_PREFIX}${file}${SPACE}`;
const readTotalsLine = (reportText) => splitLines(reportText).at(LAST_ITEM_INDEX);
const assertMissingReporter = (commandRun) => assertUnspawnedDiagnostic(commandRun, { code: FAILURE, words: [UNIT_TESTS, buildDeployedPath(REPORTER)] });
const assertRedReport = (body, totalsLine) => {
  assert.ok(splitLines(body).some((line) => line.startsWith(buildFailurePrefix(redFile)) && line.includes(RED_TEST_NAME)), RED_BLOCK_MESSAGE);
  assert.ok(!body.includes(GREEN_TEST_NAME), NO_PASSING_LINE_MESSAGE);
  assert.equal(readTotalsLine(body), totalsLine);
};
const reportSeamCases = [
  [REMOVE_REPORT_SEAM, (commandRun) => assertNotSpawned(commandRun, FAILURE)],
  [APPEND_REPORT_SEAM, (commandRun) => assert.equal(commandRun.calls.length, SINGLE_ITEM_COUNT)],
];
const reportSpawnAnswerCases = [
  [makeSignal, KILL_SIGNAL],
  [makeFailedSpawnAnswer, SPAWN_ERROR_MESSAGE],
];

describe('spec:kit-command/S10 unit-tests runs the Node test runner with coverage only when AW_LCOV_FILE is set', () => {
  it('UNIT_TESTS_NAME and UNIT_TESTS_REPORTER are exported, the reporter a deployed entry', async () => {
    const commandModule = await importCommandModule();
    const reporterPath = commandModule[UNIT_TESTS_REPORTER_EXPORT];
    assert.deepEqual([commandModule[UNIT_TESTS_NAME_EXPORT], reporterPath], [UNIT_TESTS, REPORTER]);
    assert.ok(readDeployedPaths().includes(reporterPath));
  });

  it('in-process with AW_LCOV_FILE set, unset or empty it spawns execPath with precisely the ordered flags, then every argument unchanged', async (testContext) => {
    const root = createRoot(testContext);
    for (const environment of [buildCoverageEnvironment(buildLcovPath(root)), EMPTY_ENVIRONMENT, buildCoverageEnvironment(EMPTY_TEXT)]) {
      const commandRun = await driveCommand(RUNNER_UNIT_ARGUMENTS, buildBoundedDriveContext(root, environment));
      assertRunnerWire(commandRun, { environment, argumentsList: RUNNER_ARGUMENTS, guarded: true });
      assert.equal(commandRun.errorText, EMPTY_TEXT);
    }
    const nonzeroDrive = await driveCommand(UNIT_TEST_ARGUMENTS, { spawnAnswer: makeStatus(RUNNER_EXIT_CODE) });
    assert.equal(nonzeroDrive.code, RUNNER_EXIT_CODE);
  });

  it('as a child over a failing and a passing fixture it prints the FAIL block and the totals line, writes the lcov and exits 1; the passing fixture alone exits 0 without lcov', async (testContext) => {
    const fixture = await createCheckedUnitDeployment(testContext);
    const failingChild = fixture.runChild(mixedFixtureFiles, buildCoverageEnvironment(fixture.lcovPath));
    assert.equal(failingChild.status, FAILURE);
    assertRedReport(failingChild.stdout, mixedTotalsLine);
    assert.ok(existsSync(fixture.lcovPath), LCOV_DESTINATION_MESSAGE);
    rmSync(fixture.lcovPath);
    const passingChild = fixture.runChild(greenOnlyFiles);
    assert.equal(passingChild.status, SUCCESS);
    assert.equal(readTotalsLine(passingChild.stdout), greenTotalsLine);
    assertAbsentFile(fixture.lcovPath);
  });
});

describe('spec:kit-command/S11 unit-tests report destinations and own refusals', () => {
  it('AW_GIT_DIR unset or empty adds no report destination or removal; set adds the all-files pair after stdout', async (testContext) => {
    const root = createRoot(testContext);
    for (const environment of [EMPTY_ENVIRONMENT, buildReportEnvironment(EMPTY_TEXT), buildReportEnvironment(root), { ...buildReportEnvironment(root), ...buildCoverageEnvironment(buildLcovPath(root)) }]) {
      const commandRun = await driveCommand(RUNNER_UNIT_ARGUMENTS, buildDriveContext(root, environment));
      assertRunnerWire(commandRun, { environment, argumentsList: RUNNER_ARGUMENTS });
      const hasReportDestination = Boolean(environment[GIT_DIRECTORY_VARIABLE]);
      assert.deepEqual(commandRun.operations.filter(([operation]) => operation === REMOVE_OPERATION), hasReportDestination ? [[REMOVE_OPERATION, buildReportPath(root)]] : EMPTY_LIST);
      if (!hasReportDestination) assertNoReportAppend(commandRun);
    }
  });

  it('eleven fixtures replace the stale report with all file times and stdout names ten', async (testContext) => {
    const fixture = await createCheckedUnitDeployment(testContext);
    for (const file of extraGreenFiles) placeFile(join(fixture.root, file), greenTestSource);
    placeFile(fixture.reportPath, STALE_REPORT);
    const child = fixture.runChild(reportFixtureFiles, buildReportEnvironment(fixture.root));
    assert.equal(child.status, FAILURE);
    const reportText = readFileSync(fixture.reportPath, ENCODING);
    assert.ok(!reportText.includes(STALE_REPORT), STALE_REPORT_MESSAGE);
    for (const body of [reportText, child.stdout]) assertRedReport(body, reportTotalsLine);
    const reportLines = splitLines(reportText);
    const fileLines = reportLines.filter((line) => line.startsWith(FILE_PREFIX));
    assert.equal(fileLines.length, reportFixtureFiles.length);
    for (const file of reportFixtureFiles) assert.equal(fileLines.filter((line) => line.startsWith(buildFileLinePrefix(file))).length, SINGLE_ITEM_COUNT, file);
    const slowestLine = splitLines(child.stdout).find((line) => line.startsWith(SLOWEST_PREFIX));
    assert.ok(slowestLine, SLOWEST_LINE_MESSAGE);
    assert.equal(slowestLine.slice(SLOWEST_PREFIX.length).split(REPORT_SEPARATOR).length, SLOWEST_FILE_COUNT);
    assert.ok(reportLines.some((line) => REPORT_TAIL_PATTERN.test(line)), REPORT_TAIL_MESSAGE);
  });

  it('a lowered concurrency diagnostic is appended after the reporter output', async (testContext) => {
    const root = createRoot(testContext);
    const reportPath = buildReportPath(root);
    const reportChunks = [];
    const commandRun = await driveCommand(buildUnitArguments(originalConcurrencyArguments), {
      ...buildBoundedDriveContext(root, buildReportEnvironment(root)),
      overrides: {
        [MEMORY_READER_SEAM]: readLoweredAvailableMemory,
        [START_SEAM]: () => startFakeChild(SUCCESS, () => reportChunks.push(reporterOutput)),
        [APPEND_REPORT_SEAM]: (file, body) => { assert.equal(file, reportPath); reportChunks.push(body); },
      },
    });
    assert.equal(commandRun.code, SUCCESS);
    assertLowered(commandRun.errorText, LOWERED_EXPECTATION);
    assert.equal(reportChunks.join(EMPTY_TEXT), reporterOutput + commandRun.errorText);
  });

  it('a failed spawn removes the stale report and leaves none; report removal or append errors name the report', async (testContext) => {
    const root = createRoot(testContext);
    const environment = buildReportEnvironment(root);
    const reportPath = buildReportPath(root);
    placeFile(reportPath, STALE_REPORT);
    const removedPaths = [];
    const failedDrive = await driveCommand(UNIT_TEST_ARGUMENTS, {
      root, environment, spawnAnswer: makeFailedSpawnAnswer(),
      overrides: { [REMOVE_REPORT_SEAM]: (file) => { removedPaths.push(file); rmSync(file); } },
    });
    assert.equal(failedDrive.code, FAILURE);
    assert.deepEqual(removedPaths, [reportPath]);
    assertAbsentFile(reportPath);
    assertNoReportAppend(failedDrive);
    const guardedFailureDrive = await driveCommand(UNIT_TEST_ARGUMENTS, { ...buildBoundedDriveContext(root, environment), overrides: { [START_SEAM]: startFailedChild } });
    assertExitDiagnostic(guardedFailureDrive, { code: FAILURE, words: [UNIT_TESTS, ACCESS_DENIED] });
    assertNoReportAppend(guardedFailureDrive);
    for (const [seam, assertLaunch] of reportSeamCases) {
      const commandRun = await driveCommand(UNIT_TEST_ARGUMENTS, {
        root, environment, spawnAnswer: makeSignal(), overrides: { [seam]: throwAccessDenied },
      });
      assert.equal(commandRun.code, FAILURE);
      assert.equal(countLinesContaining(commandRun.errorText, REPORT_FILE), SINGLE_ITEM_COUNT);
      assert.doesNotMatch(commandRun.errorText, STACK_LINE_PATTERN);
      assertLaunch(commandRun);
    }
  });

  it('the reporter absent or a directory prints the missing-target line, exit 1, nothing spawned', async () => {
    const commandRun = await driveCommand(UNIT_TEST_ARGUMENTS, { overrides: { [FILE_CHECK_SEAM]: (file) => {
      assert.equal(file, resolveReporterPath());
      return false;
    } } });
    assertMissingReporter(commandRun);
  });

  it('a signal and a spawn error answer as for a check', async (testContext) => {
    const root = createRoot(testContext);
    const environment = buildReportEnvironment(root);
    for (const [createSpawnAnswer, wording] of reportSpawnAnswerCases) {
      const commandRun = await driveCommand(UNIT_TEST_ARGUMENTS, { root, environment, spawnAnswer: createSpawnAnswer() });
      assertExitDiagnostic(commandRun, { code: FAILURE, words: [UNIT_TESTS, wording] });
    }
  });
});

const HEAP_FRACTION = 1.5;
const INVALID_BOUNDS_SCHEMA_ZERO = ZERO;
const INVALID_HEAP_ZERO_MEBIBYTES = ZERO;
const NON_OBJECT_BOUNDS_NUMBER = ONE;
const HEAP_STRING = '1024';
const GUARD_FRACTION = 60.5;
const GUARD_STRING = '1800';
const DANGLING_LINK_NAME = 'dangling link';
const DIRECTORY_BOUNDS_NAME = 'directory';
const LINK_REFUSAL_TEXT = 'link';
const FILE_REFUSAL_TEXT = 'file';
const boundsFileCases = [
  { name: `${LSTAT_OPERATION} ${ACCESS_DENIED}`, seam: LSTAT_BOUNDS_SEAM, readFileState: throwAccessDenied, wording: ACCESS_DENIED },
  { name: `${LSTAT_OPERATION} ${NOT_A_DIRECTORY}`, seam: LSTAT_BOUNDS_SEAM, readFileState: () => throwError(NOT_A_DIRECTORY), wording: NOT_A_DIRECTORY },
  { name: DANGLING_LINK_NAME, seam: LSTAT_BOUNDS_SEAM, readFileState: () => makeStats(LINK_KIND), wording: LINK_REFUSAL_TEXT },
  { name: DIRECTORY_BOUNDS_NAME, seam: LSTAT_BOUNDS_SEAM, readFileState: () => makeStats(DIRECTORY_KIND), wording: FILE_REFUSAL_TEXT },
  { name: `${READ_OPERATION} ${ACCESS_DENIED}`, seam: READ_BOUNDS_SEAM, readFileState: throwAccessDenied, wording: ACCESS_DENIED },
];
const boundsCases = [
  [`missing ${SCHEMA_FIELD}`, { [HEAP_FIELD]: MINIMUM_HEAP_MEBIBYTES, [GUARD_FIELD]: MINIMUM_GUARD_SECONDS }, SCHEMA_FIELD],
  [`missing ${HEAP_FIELD}`, { [SCHEMA_FIELD]: BOUNDS_SCHEMA, [GUARD_FIELD]: MINIMUM_GUARD_SECONDS }, HEAP_FIELD],
  [`missing ${GUARD_FIELD}`, { [SCHEMA_FIELD]: BOUNDS_SCHEMA, [HEAP_FIELD]: MINIMUM_HEAP_MEBIBYTES }, GUARD_FIELD],
  ['unknown key', { ...DEFAULT_BOUNDS, [EXTRA_BOUNDS_FIELD]: true }, EXTRA_BOUNDS_FIELD],
  [`${SCHEMA_FIELD} zero`, { ...DEFAULT_BOUNDS, [SCHEMA_FIELD]: INVALID_BOUNDS_SCHEMA_ZERO }, SCHEMA_FIELD],
  [`${SCHEMA_FIELD} string`, { ...DEFAULT_BOUNDS, [SCHEMA_FIELD]: INVALID_SCHEMA_TEXT }, SCHEMA_FIELD],
  ['heap zero', { ...DEFAULT_BOUNDS, [HEAP_FIELD]: INVALID_HEAP_ZERO_MEBIBYTES }, HEAP_FIELD],
  ['heap fraction', { ...DEFAULT_BOUNDS, [HEAP_FIELD]: HEAP_FRACTION }, HEAP_FIELD],
  ['heap string', { ...DEFAULT_BOUNDS, [HEAP_FIELD]: HEAP_STRING }, HEAP_FIELD],
  ['heap unsafe integer', { ...DEFAULT_BOUNDS, [HEAP_FIELD]: Number.MAX_SAFE_INTEGER + INTEGER_STEP }, HEAP_FIELD],
  ['guard below range', { ...DEFAULT_BOUNDS, [GUARD_FIELD]: MINIMUM_GUARD_SECONDS - INTEGER_STEP }, GUARD_FIELD],
  ['guard fraction', { ...DEFAULT_BOUNDS, [GUARD_FIELD]: GUARD_FRACTION }, GUARD_FIELD],
  ['guard string', { ...DEFAULT_BOUNDS, [GUARD_FIELD]: GUARD_STRING }, GUARD_FIELD],
  ['guard above range', { ...DEFAULT_BOUNDS, [GUARD_FIELD]: MAXIMUM_GUARD_SECONDS + INTEGER_STEP }, GUARD_FIELD],
  ['array', EMPTY_LIST, OBJECT_CAUSE],
  ['null', null, OBJECT_CAUSE],
  ['number', NON_OBJECT_BOUNDS_NUMBER, OBJECT_CAUSE],
];
const buildBoundsRefusalText = (judgment) => `${judgment.field ?? EMPTY_TEXT}${SPACE}${judgment.cause}`;
const assertBoundsRefusal = (judgment, wording) => {
  assert.equal(judgment.kind, BOUNDS_INVALID_KIND);
  assert.ok(buildBoundsRefusalText(judgment).includes(wording), wording);
};
const assertBoundsFileRefusal = (commandRun, wording) => assertUnspawnedDiagnostic(commandRun, { code: REFUSAL, words: [boundsLocation, wording] });

describe('spec:kit-command/S12 strict bounds validation, file states and guarded start', () => {
  it('judgeTestBounds accepts both guard endpoints and returns both bound values', async () => {
    const judgeTestBounds = await importCommandFunction(JUDGE_BOUNDS_EXPORT);
    for (const hangGuardSeconds of GUARD_ENDPOINTS) {
      const judgment = judgeTestBounds(JSON.stringify({ [SCHEMA_FIELD]: BOUNDS_SCHEMA, [HEAP_FIELD]: MINIMUM_HEAP_MEBIBYTES, [GUARD_FIELD]: hangGuardSeconds }));
      assert.deepEqual(judgment, { kind: BOUNDS_VALID_KIND, [HEAP_FIELD]: MINIMUM_HEAP_MEBIBYTES, [GUARD_FIELD]: hangGuardSeconds });
    }
  });

  for (const [name, bounds, wording] of boundsCases) {
    it(`judgeTestBounds refuses ${name} and names its field or cause`, async () => {
      const judgeTestBounds = await importCommandFunction(JUDGE_BOUNDS_EXPORT);
      assertBoundsRefusal(judgeTestBounds(JSON.stringify(bounds)), wording);
    });
  }

  it('judgeTestBounds refuses malformed JSON and a later schema names the upgrade remedy', async () => {
    const judgeTestBounds = await importCommandFunction(JUDGE_BOUNDS_EXPORT);
    assertBoundsRefusal(judgeTestBounds(MALFORMED_JSON), JSON_CAUSE);
    const futureJudgment = judgeTestBounds(JSON.stringify({ ...DEFAULT_BOUNDS, [SCHEMA_FIELD]: NEXT_SCHEMA }));
    assertBoundsRefusal(futureJudgment, SCHEMA_FIELD);
    assert.match(futureJudgment.cause, LATER_KIT_PATTERN);
    assert.match(futureJudgment.cause, UPGRADE_PATTERN);
  });

  it('an absent bounds file starts the plain runner with no line and no guard', async () => {
    const commandRun = await driveCommand(RUNNER_UNIT_ARGUMENTS);
    assertRunnerWire(commandRun, { argumentsList: RUNNER_ARGUMENTS });
    assert.deepEqual([commandRun.errorText, commandRun.starts, commandRun.timers], [EMPTY_TEXT, EMPTY_LIST, EMPTY_LIST]);
  });

  for (const { name, seam, readFileState, wording } of boundsFileCases) {
    it(`a bounds file with ${name} refuses before spawn`, async () => {
      const commandRun = await driveCommand(UNIT_TEST_ARGUMENTS, { ...DEFAULT_BOUNDS_OPTIONS, overrides: { [seam]: readFileState } });
      assertBoundsFileRefusal(commandRun, wording);
    });
  }

  it('invalid bounds refuse after removal of a stale report and target check', async (testContext) => {
    const root = createRoot(testContext);
    const reportPath = buildReportPath(root);
    const operationOrder = [];
    const boundsPath = buildBoundsPath(root);
    placeFile(reportPath, STALE_REPORT);
    const commandRun = await driveCommand(UNIT_TEST_ARGUMENTS, {
      root, environment: buildReportEnvironment(root),
      overrides: {
        [REMOVE_REPORT_SEAM]: (file) => { operationOrder.push(REMOVE_OPERATION); rmSync(file); },
        [FILE_CHECK_SEAM]: () => { operationOrder.push(TARGET_OPERATION); return true; },
        [LSTAT_BOUNDS_SEAM]: (file) => { assert.equal(file, boundsPath); operationOrder.push(LSTAT_OPERATION); return makeStats(FILE_KIND); },
        [READ_BOUNDS_SEAM]: (file) => { assert.equal(file, boundsPath); operationOrder.push(READ_OPERATION); return MALFORMED_JSON; },
      },
    });
    assertBoundsFileRefusal(commandRun, JSON_CAUSE);
    assert.deepEqual(operationOrder, [REMOVE_OPERATION, TARGET_OPERATION, LSTAT_OPERATION, READ_OPERATION]);
    assertAbsentFile(reportPath);
    assertNoReportAppend(commandRun);
  });

  it('valid bounds add the inherited heap cap in a new environment and arm the guarded group leader', async (testContext) => {
    const root = createRoot(testContext);
    const boundsPath = buildBoundsPath(root);
    const environment = { ...INHERITED_PROBE_ENVIRONMENT };
    const commandRun = await driveCommand(greenUnitArguments, buildBoundedDriveContext(root, environment));
    const runnerLaunch = assertRunnerWire(commandRun, { environment, argumentsList: greenOnlyFiles, guarded: true });
    assert.deepEqual(commandRun.calls, EMPTY_LIST);
    assert.deepEqual(commandRun.operations, [[LSTAT_OPERATION, boundsPath], [READ_OPERATION, boundsPath]]);
    const runnerOptions = runnerLaunch[LAUNCH_OPTIONS_FIELD];
    assert.equal(Boolean(runnerOptions.detached), !isWindows);
    assert.notEqual(runnerOptions.env, environment);
    assert.deepEqual(runnerOptions.env, { ...environment, [NODE_OPTIONS_VARIABLE]: BOUNDED_NODE_OPTIONS_TEXT });
    assert.deepEqual(environment, INHERITED_PROBE_ENVIRONMENT);
    assert.equal(commandRun.timers.length, SINGLE_ITEM_COUNT);
    const [guardTimer] = commandRun.timers;
    assert.equal(guardTimer.milliseconds, MINIMUM_GUARD_SECONDS * MILLISECONDS_PER_SECOND);
    assert.deepEqual(commandRun.clearedTimers, commandRun.timers);
    if (!isWindows) assert.deepEqual([...commandRun.listenedSignals].sort(), [...POSIX_SIGNALS].sort());
    assert.equal(commandRun.listeners.size, NO_LISTENERS_COUNT);
    assert.equal(commandRun.errorText, EMPTY_TEXT);
  });

  it('missing reporter wins over malformed bounds; check names ignore malformed bounds', async () => {
    const overrides = {
      [LSTAT_BOUNDS_SEAM]: () => { assert.fail(BOUNDS_READ_ORDER_MESSAGE); },
      [READ_BOUNDS_SEAM]: () => MALFORMED_JSON,
    };
    const missingReporterDrive = await driveCommand(UNIT_TEST_ARGUMENTS, { overrides: { ...overrides, [FILE_CHECK_SEAM]: returnFalse } });
    assertMissingReporter(missingReporterDrive);
    for (const name of checkNames) {
      const commandRun = await driveCommand(buildNamedArguments(name, CHECK_ARGUMENTS), { overrides });
      assert.equal(commandRun.code, SUCCESS);
      assertSingleLaunchWire(commandRun.calls, buildCheckLaunchArguments(name, CHECK_ARGUMENTS));
      assert.deepEqual([commandRun.starts, commandRun.errorText], [EMPTY_LIST, EMPTY_TEXT]);
    }
  });
});

const RUNAWAY_MEBIBYTES = TWO_HUNDRED_FIFTY_SIX;
const RUNAWAY_INDEX_WIDTH = FOUR;
const EMPTY_ALLOCATION_LENGTH = ZERO;
const RUNAWAY_FILL_CHARACTER = 'x';
const RUNAWAY_TEST_NAME = 'finite heap allocation';
const RUNAWAY_LENGTH_MESSAGE = 'fixture length';
const PADDING_DIGIT = TEXT_ZERO;
const JSON_STRING_DELIMITER = '"';
const DETACHED_RUNNER_MESSAGE = 'runner must lead its own group';
const CHILD_PROCESS_ID_SOURCE = 'String(child.pid)';
const CURRENT_PROCESS_ID_SOURCE = 'String(process.pid)';
const NO_RUNNER_OBSERVER_SOURCE = 'const observeRunner = () => undefined;';
const GRANDCHILD_PROCESS_ID_FILE = 'grandchild.pid';
const KILL_LOG_FILE = 'group-signals.txt';
const isProcessAlive = (processId) => {
  try {
    return process.kill(processId, PROCESS_SIGNAL_PROBE);
  } catch (error) {
    if (error.code === NO_SUCH_PROCESS) return false;
    throw error;
  }
};
const killGroup = (processId) => {
  try {
    process.kill(isWindows ? processId : -processId, KILL_SIGNAL);
  } catch (error) {
    if (error.code !== NO_SUCH_PROCESS) throw error;
  }
};
const readProcessId = (file) => {
  const processId = Number(readFileSync(file, ENCODING));
  assert.ok(Number.isSafeInteger(processId) && processId > RESERVED_PROCESS_ID_BOUND, SAFE_PROCESS_ID_MESSAGE);
  return processId;
};
const killRecordedGroup = (groupFilePath) => {
  if (existsSync(groupFilePath)) killGroup(readProcessId(groupFilePath));
};
const buildAtomicWriteSource = (file, contentSource) => {
  const temporaryPathSource = JSON.stringify(file + WRITING_SUFFIX);
  return `writeFileSync(${temporaryPathSource}, ${contentSource});
renameSync(${temporaryPathSource}, ${JSON.stringify(file)});`;
};
const buildAppendJsonLineSource = (file, contentSource) => `appendFileSync(${JSON.stringify(file)}, JSON.stringify(${contentSource}) + ${JSON.stringify(LINE_BREAK)});`;
const recordingStartSource = `
  ${START_SEAM}: ({ ${LAUNCH_COMMAND_FIELD}: command, ${LAUNCH_ARGUMENTS_FIELD}: argumentList, ${LAUNCH_OPTIONS_FIELD}: options }) => {
    if (${!isWindows} && !options.detached) throw new Error(${JSON.stringify(DETACHED_RUNNER_MESSAGE)});
    const child = spawn(command, argumentList, options);
    if (child.pid !== undefined) {
${buildAtomicWriteSource(GROUP_PROCESS_ID_FILE, CHILD_PROCESS_ID_SOURCE)}
    }
    observeRunner(child);
    return child;
  },
`;
const runawayTestSource = `${TEST_IMPORT_SOURCE}
test(${JSON.stringify(RUNAWAY_TEST_NAME)}, () => {
  // Parsing distinct strings materializes them instead of reserving only rope nodes.
  const heldStrings = Array.from(Array(${RUNAWAY_MEBIBYTES}).keys(), (index) =>
    JSON.parse(${JSON.stringify(JSON_STRING_DELIMITER)} + String(index).padStart(${RUNAWAY_INDEX_WIDTH}, ${JSON.stringify(PADDING_DIGIT)}) + ${JSON.stringify(RUNAWAY_FILL_CHARACTER)}.repeat(${BYTES_PER_MEBIBYTE} - ${RUNAWAY_INDEX_WIDTH}) + ${JSON.stringify(JSON_STRING_DELIMITER)}));
  if (heldStrings.reduce((length, text) => length + text.length, ${EMPTY_ALLOCATION_LENGTH}) !== ${RUNAWAY_MEBIBYTES * BYTES_PER_MEBIBYTE}) throw new Error(${JSON.stringify(RUNAWAY_LENGTH_MESSAGE)});
});
`;
const placeBounds = (root, bounds = DEFAULT_BOUNDS) => placeFile(buildBoundsPath(root), JSON.stringify(bounds));
const createGuardedDeployment = async (testContext) => {
  const fixture = await createCheckedUnitDeployment(testContext);
  placeBounds(fixture.root);
  const groupFilePath = buildGroupFilePath(fixture.root);
  return { ...fixture, groupFilePath, cleanUpGroup: () => killRecordedGroup(groupFilePath) };
};
const writeChildEntry = (fixture, { name, extraImports = EMPTY_TEXT, before = EMPTY_TEXT, dependencies = EMPTY_TEXT, after = EMPTY_TEXT }) => {
  const entry = join(fixture.root, name);
  placeFile(entry, `import { ${RUN_COMMAND_EXPORT} } from ${JSON.stringify(resolveFileUrl(fixture.entry))};
${SPAWN_IMPORT_SOURCE}
${ATOMIC_WRITE_IMPORT_SOURCE}
${extraImports}
${before || NO_RUNNER_OBSERVER_SOURCE}
process.exitCode = await ${RUN_COMMAND_EXPORT}(process.argv.slice(${COMMAND_ARGUMENT_OFFSET}), {
  ${MEMORY_READER_SEAM}: () => ${convertToBytes(ROOM_MEBIBYTES)}, ${PARALLELISM_SEAM}: () => ${PARALLELISM},
  ${recordingStartSource}
  ${dependencies}
});
${after}
`);
  return entry;
};
const BOUNDED_ENTRY = 'bounded-command.mjs';
const writeBoundedEntry = (fixture) => writeChildEntry(fixture, { name: BOUNDED_ENTRY });

describe('spec:kit-command/S13 a finite runaway hits the inherited runner heap cap', () => {
  it('the runaway alone fails with the heap limit named and the passing file remains green', async (testContext) => {
    const fixture = await createGuardedDeployment(testContext);
    placeFile(join(fixture.root, runawayFile), runawayTestSource);
    try {
      const child = executeChild({
        entry: writeBoundedEntry(fixture), argumentsList: buildUnitArguments(runawayFiles),
        workingDirectory: fixture.root, environment: INHERITED_HEAP_ENVIRONMENT,
      });
      assert.equal(child.status, FAILURE);
      const failures = splitLines(child.stdout).filter((line) => line.startsWith(FAIL_PREFIX));
      assert.equal(failures.length, RUNAWAY_FAILURE_COUNT);
      const [runawayFailure] = failures;
      assert.ok(runawayFailure.startsWith(buildFailurePrefix(runawayFile)));
      assert.ok(HEAP_LIMIT_PATTERN.test(child.stdout), HEAP_LIMIT_MESSAGE);
      assert.equal(readTotalsLine(child.stdout), runawayTotalsLine);
    } finally {
      fixture.cleanUpGroup();
    }
  });
});

const posixSkipOptions = { skip: isWindows ? POSIX_GROUP_SKIP_REASON : false };
const GRANDCHILD_ENTRY = 'grandchild.mjs';
const READINESS_SOCKET = 'tree-ready.sock';
const READINESS_LINE = 'grandchild ready';
const TREE_TEST_NAME = 'process tree';
const READINESS_MISMATCH_MESSAGE = 'bad readiness line';
const readinessCheckSource = `if (line !== ${JSON.stringify(READINESS_LINE)}) throw new Error(${JSON.stringify(READINESS_MISMATCH_MESSAGE)});`;
const readinessLineSource = JSON.stringify(READINESS_LINE + LINE_BREAK);
const FIXTURE_HANG = 'FIXTURE_HANG';
const HANG_ENABLED_TEXT = TEXT_ONE;
const WAIT_LOG_FILE = 'group-waits.txt';
const WAIT_LOG_KILLED_FIELD = 'killed';
const WAIT_RECORD_SOURCE = `{ milliseconds, ${WAIT_LOG_KILLED_FIELD}: state.killed }`;
const SIGNAL_RECORD_SOURCE = '[processId, signal]';
const grandchildSource = `${ATOMIC_WRITE_IMPORT_SOURCE}
${CONNECTION_IMPORT_SOURCE}
for (const signal of ${JSON.stringify(POSIX_SIGNALS)}) process.on(signal, () => undefined);
${buildAtomicWriteSource(GRANDCHILD_PROCESS_ID_FILE, CURRENT_PROCESS_ID_SOURCE)}
const socket = createConnection(${JSON.stringify(READINESS_SOCKET)}, () => {
  socket.write(${readinessLineSource});
  process.stdout.write(${readinessLineSource});
});
socket.on(${JSON.stringify(ERROR_EVENT)}, (error) => { throw error; });
`;
const treeTestSource = `${TEST_IMPORT_SOURCE}
${SPAWN_IMPORT_SOURCE}
${EVENTS_IMPORT_SOURCE}
${READLINE_IMPORT_SOURCE}
test(${JSON.stringify(TREE_TEST_NAME)}, async () => {
  const child = spawn(process.execPath, [${JSON.stringify(GRANDCHILD_ENTRY)}], { stdio: ${JSON.stringify(GRANDCHILD_STREAMS)}, env: ${JSON.stringify(EMPTY_ENVIRONMENT)} });
  const lines = createInterface({ input: child.stdout });
  const [line] = await once(lines, ${JSON.stringify(LINE_EVENT)});
  ${readinessCheckSource}
  lines.close();
  child.stdout.destroy();
  if (process.env[${JSON.stringify(FIXTURE_HANG)}]) { await once(child, ${JSON.stringify(EXIT_EVENT)}); return; }
  child.unref();
});
`;
const TREE_ENTRY = 'tree-command.mjs';
const writeTreeEntry = (fixture) => writeChildEntry(fixture, {
  name: TREE_ENTRY,
  extraImports: TREE_IMPORT_SOURCE,
  before: `const state = { elapsed: ${EMPTY_CLOCK_MILLISECONDS}, killed: false };
const runner = {};
const observeRunner = (child) => { runner.completion = once(child, ${JSON.stringify(CLOSE_EVENT)}); };
const grandchild = {};
const server = createServer((socket) => {
  grandchild.completion = once(socket, ${JSON.stringify(CLOSE_EVENT)});
  const lines = createInterface({ input: socket });
  lines.once(${JSON.stringify(LINE_EVENT)}, (line) => {
    ${readinessCheckSource}
    lines.close();
    socket.resume();
    process.send(${JSON.stringify(READINESS_LINE)});
  });
});
server.listen(${JSON.stringify(READINESS_SOCKET)});
await once(server, ${JSON.stringify(LISTENING_EVENT)});`,
  dependencies: `${SETTLE_WAIT_SEAM}: ${SETTLE_MILLISECONDS},
  ${GROUP_POLL_SEAM}: ${POLL_MILLISECONDS},
  ${COMPLETION_BOUND_SEAM}: ${COMPLETION_MILLISECONDS},
  ${MONOTONIC_TIME_SEAM}: () => state.elapsed,
  ${WAIT_SEAM}: async (milliseconds) => {
    ${buildAppendJsonLineSource(WAIT_LOG_FILE, WAIT_RECORD_SOURCE)}
    if (state.killed) await Promise.all([runner.completion, grandchild.completion, delay(milliseconds)]);
    else await nextMacrotask();
    state.elapsed += milliseconds;
  },
  ${KILL_SEAM}: (processId, signal) => {
    const sent = process.kill(processId, signal);
    if (signal === ${JSON.stringify(KILL_SIGNAL)}) state.killed = true;
    ${buildAppendJsonLineSource(KILL_LOG_FILE, SIGNAL_RECORD_SOURCE)}
    return sent;
  },
  ${SET_GUARD_TIMEOUT_SEAM}: (callback) => {
    process.once(${JSON.stringify(MESSAGE_EVENT)}, callback);
    return callback;
  },
  ${CLEAR_GUARD_TIMEOUT_SEAM}: (callback) => process.off(${JSON.stringify(MESSAGE_EVENT)}, callback),`,
  after: `server.close();
process.disconnect();`,
});
const readJsonLines = (file) => existsSync(file) ? splitLines(readFileSync(file, ENCODING)).map((line) => JSON.parse(line)) : EMPTY_LIST;
const includesGroupSignal = (sentSignals, { groupProcessId, signal }) => sentSignals.some(([processId, sentSignal]) => processId === -groupProcessId && sentSignal === signal);
const captureChildOutput = (child) => {
  const processOutput = { stdout: EMPTY_TEXT, stderr: EMPTY_TEXT };
  for (const streamName of Object.keys(processOutput)) {
    child[streamName].setEncoding(ENCODING).on(PROCESS_OUTPUT_EVENT, (chunk) => { processOutput[streamName] += chunk; });
  }
  return processOutput;
};
const runProcessTree = async (testContext, trigger) => {
  const lifecycle = {};
  testContext.after(() => lifecycle.cleanUp?.());
  const fixture = await createGuardedDeployment(testContext);
  placeFile(join(fixture.root, GRANDCHILD_ENTRY), grandchildSource);
  placeFile(join(fixture.root, treeFile), treeTestSource);
  const grandchildFilePath = join(fixture.root, GRANDCHILD_PROCESS_ID_FILE);
  const isInterruptedRun = trigger !== ORDINARY_TRIGGER;
  const forwardsSignal = POSIX_SIGNALS.includes(trigger);
  const child = spawn(process.execPath, [writeTreeEntry(fixture), ...buildUnitArguments(treeFiles)], {
    cwd: fixture.root, env: buildEnvironment(isInterruptedRun ? { [FIXTURE_HANG]: HANG_ENABLED_TEXT } : EMPTY_ENVIRONMENT),
    stdio: PROCESS_TREE_STREAMS,
  });
  const processOutput = captureChildOutput(child);
  const completion = new Promise((resolve) => {
    child.once(CLOSE_EVENT, (status, signal) => resolve({ status, signal }));
    child.once(ERROR_EVENT, (error) => resolve({ error }));
  });
  const readiness = once(child, MESSAGE_EVENT).then(([message]) => message);
  const cleanUp = async () => {
    if (lifecycle.finished) return;
    lifecycle.finished = true;
    if (child.exitCode === null && child.signalCode === null) child.kill(KILL_SIGNAL);
    fixture.cleanUpGroup();
    await completion;
  };
  lifecycle.cleanUp = cleanUp;
  try {
    assert.equal(await Promise.race([readiness, completion]), READINESS_LINE, TREE_READY_MESSAGE);
    const grandchildProcessId = readProcessId(grandchildFilePath);
    if (isInterruptedRun) assert.ok(isProcessAlive(grandchildProcessId), GRANDCHILD_ALIVE_MESSAGE);
    if (trigger === GUARD_TRIGGER) child.send(GUARD_FIRE_MESSAGE);
    if (forwardsSignal) child.kill(trigger);
    const childOutcome = await completion;
    assert.ifError(childOutcome.error);
    assert.deepEqual([childOutcome.status, childOutcome.signal], [FAILURE, null]);
    assert.equal(isProcessAlive(grandchildProcessId), false, GRANDCHILD_GONE_MESSAGE);
    const groupProcessId = readProcessId(fixture.groupFilePath);
    const sentSignals = readJsonLines(join(fixture.root, KILL_LOG_FILE));
    assert.ok(includesGroupSignal(sentSignals, { groupProcessId, signal: KILL_SIGNAL }), GROUP_KILL_MESSAGE);
    if (forwardsSignal) assert.ok(includesGroupSignal(sentSignals, { groupProcessId, signal: trigger }), GROUP_SIGNAL_MESSAGE);
    const waits = readJsonLines(join(fixture.root, WAIT_LOG_FILE));
    if (isInterruptedRun) assert.deepEqual(waits.filter((entry) => !entry[WAIT_LOG_KILLED_FIELD]), EMPTY_LIST, NO_SETTLE_WAIT_MESSAGE);
    return processOutput;
  } finally {
    await cleanUp();
  }
};
const createGroupProbe = (answers, fallback) => {
  const remainingAnswers = [...answers];
  return () => {
    const censusAnswer = remainingAnswers.shift() ?? fallback;
    if (censusAnswer === CENSUS_GONE) throwMissingProcess();
    if (censusAnswer === CENSUS_FAILING) throwError(INVALID_ARGUMENT);
    return true;
  };
};
const armImmediateGuard = (callback) => {
  queueMicrotask(callback);
  return { callback };
};
const startSilentChild = () => createFakeChild(RUNNER_PROCESS_ID);
const INACTIVE_GUARD_TIMER = Object.freeze({});
const skipGuardTimer = () => INACTIVE_GUARD_TIMER;
const failKill = () => throwError(OPERATION_NOT_PERMITTED);
const completionCases = [
  { name: 'SIGKILL fails', settleAllowance: NO_SETTLE_ALLOWANCE_MILLISECONDS, expectedTexts: [GUARD_DIAGNOSTIC_TEXT, OPERATION_NOT_PERMITTED], censusFallback: CENSUS_ALIVE, [KILL_SEAM]: failKill, [START_SEAM]: startSilentChild, [SET_GUARD_TIMEOUT_SEAM]: armImmediateGuard },
  { name: 'group never stops answering and runner never exits', settleAllowance: NO_SETTLE_ALLOWANCE_MILLISECONDS, expectedTexts: [GUARD_DIAGNOSTIC_TEXT], censusFallback: CENSUS_ALIVE, [KILL_SEAM]: returnTrue, [START_SEAM]: startSilentChild, [SET_GUARD_TIMEOUT_SEAM]: armImmediateGuard },
  { name: 'group gone but runner never exits', settleAllowance: NO_SETTLE_ALLOWANCE_MILLISECONDS, expectedTexts: [GUARD_DIAGNOSTIC_TEXT], censusFallback: CENSUS_GONE, [KILL_SEAM]: returnTrue, [START_SEAM]: startSilentChild, [SET_GUARD_TIMEOUT_SEAM]: armImmediateGuard },
  { name: 'runner reaped but group still answers', settleAllowance: SETTLE_MILLISECONDS, expectedTexts: [PROCESSES_LEFT_TEXT], censusFallback: CENSUS_ALIVE, [KILL_SEAM]: returnTrue, [START_SEAM]: startFakeChild, [SET_GUARD_TIMEOUT_SEAM]: skipGuardTimer },
];
const SETTLE_PROBE_FAILURE_CASES = [
  { name: 'then the group is gone', answers: [CENSUS_FAILING], fallback: CENSUS_GONE, expectedTexts: [GROUP_NOT_CHECKED_TEXT] },
  { name: 'at every probe', answers: EMPTY_LIST, fallback: CENSUS_FAILING, expectedTexts: [GROUP_NOT_CHECKED_TEXT, GROUP_NOT_ENDED_TEXT] },
];

const buildInterruptionTitle = (trigger) => trigger === GUARD_TRIGGER
  ? 'the injected guard ends the hung process group including its grandchild'
  : `${trigger} reaches the group and ends the descendant ignoring it with no settle line`;

describe('spec:kit-command/S14 POSIX group cleanup, forwarded signals and bounded completion', posixSkipOptions, () => {
  for (const trigger of [GUARD_TRIGGER, ...POSIX_SIGNALS]) {
    it(buildInterruptionTitle(trigger), PROCESS_TREE_OPTIONS, async (testContext) => {
      const processOutput = await runProcessTree(testContext, trigger);
      assertOneLine(processOutput.stderr, trigger === GUARD_TRIGGER ? GUARD_DIAGNOSTIC_TEXT : trigger);
    });
  }
  it('ordinary runner exit ends a descendant left by a passing file', PROCESS_TREE_OPTIONS, async (testContext) => {
    const processOutput = await runProcessTree(testContext, ORDINARY_TRIGGER);
    assertOneLine(processOutput.stderr, PROCESSES_LEFT_TEXT);
    assert.equal(readTotalsLine(processOutput.stdout), treeTotalsLine);
  });

  it('settle polls allow a group member to finish and preserve the runner exit code', async () => {
    const killCalls = [];
    const commandRun = await driveCommand(UNIT_TEST_ARGUMENTS, {
      ...DEFAULT_BOUNDS_OPTIONS,
      overrides: {
        [START_SEAM]: () => startFakeChild(SETTLED_RUNNER_EXIT_CODE),
        [GROUP_PROBE_SEAM]: createGroupProbe(CENSUS_SETTLING_ANSWERS, CENSUS_GONE),
        [KILL_SEAM]: (processId, signal) => { killCalls.push([processId, signal]); return true; },
      },
    });
    assert.deepEqual([commandRun.code, commandRun.errorText, killCalls], [SETTLED_RUNNER_EXIT_CODE, EMPTY_TEXT, EMPTY_LIST]);
    assert.ok(commandRun.elapsed >= POLL_MILLISECONDS && commandRun.elapsed <= SETTLE_MILLISECONDS);
  });

  for (const { name, settleAllowance, expectedTexts, censusFallback, [KILL_SEAM]: sendKill, [START_SEAM]: startChild, [SET_GUARD_TIMEOUT_SEAM]: armGuard } of completionCases) {
    it(`bounded cleanup reports could not be ended once when ${name}`, async () => {
      const skipsSettleWait = settleAllowance === NO_SETTLE_ALLOWANCE_MILLISECONDS;
      const cleanupActivity = { killed: false, settleWaits: [], elapsed: EMPTY_CLOCK_MILLISECONDS };
      const commandRun = await driveCommand(UNIT_TEST_ARGUMENTS, {
        ...DEFAULT_BOUNDS_OPTIONS,
        overrides: {
          [START_SEAM]: () => startChild(), [SET_GUARD_TIMEOUT_SEAM]: armGuard, [GROUP_PROBE_SEAM]: createGroupProbe(EMPTY_LIST, censusFallback),
          [KILL_SEAM]: (processId, signal) => { cleanupActivity.killed = true; return sendKill(processId, signal); },
          [WAIT_SEAM]: async (milliseconds) => {
            if (!cleanupActivity.killed) cleanupActivity.settleWaits.push(milliseconds);
            cleanupActivity.elapsed += milliseconds;
          },
          [MONOTONIC_TIME_SEAM]: () => cleanupActivity.elapsed,
        },
      });
      assert.equal(commandRun.code, FAILURE);
      const errorLines = splitLines(commandRun.errorText);
      assert.equal(countLinesContaining(commandRun.errorText, GROUP_NOT_ENDED_TEXT), SINGLE_ITEM_COUNT);
      assert.ok(cleanupActivity.elapsed <= COMPLETION_MILLISECONDS + settleAllowance + POLL_MILLISECONDS);
      assert.equal(cleanupActivity.settleWaits.reduce((elapsed, milliseconds) => elapsed + milliseconds, NO_SETTLE_ALLOWANCE_MILLISECONDS), settleAllowance);
      if (skipsSettleWait) assert.deepEqual(cleanupActivity.settleWaits, EMPTY_LIST);
      assert.ok(!commandRun.errorText.includes(CHILD_KILLED_TEXT));
      assert.equal(errorLines.length, CLEANUP_DIAGNOSTIC_COUNT);
      for (const expectedText of expectedTexts) assert.ok(commandRun.errorText.includes(expectedText), expectedText);
      if (skipsSettleWait) assert.ok(!commandRun.errorText.includes(PROCESSES_LEFT_TEXT), NO_SETTLE_LINE_MESSAGE);
    });
  }

  for (const { name, answers, fallback, expectedTexts } of SETTLE_PROBE_FAILURE_CASES) {
    it(`a group probe failing in the settle wait ${name} ends the group and names the failure`, async () => {
      const sentSignals = [];
      const commandRun = await driveCommand(UNIT_TEST_ARGUMENTS, {
        ...DEFAULT_BOUNDS_OPTIONS,
        overrides: {
          [START_SEAM]: () => startFakeChild(),
          [GROUP_PROBE_SEAM]: createGroupProbe(answers, fallback),
          [KILL_SEAM]: (processId, signal) => { sentSignals.push(signal); return true; },
        },
      });
      const errorLines = splitLines(commandRun.errorText);
      assert.equal(commandRun.code, FAILURE);
      assert.deepEqual(sentSignals, [KILL_SIGNAL]);
      assert.equal(errorLines.length, expectedTexts.length);
      for (const [index, expectedText] of expectedTexts.entries()) {
        assert.ok(errorLines[index].includes(expectedText) && errorLines[index].includes(INVALID_ARGUMENT), errorLines[index]);
      }
    });
  }

  it('a signal received during the settle wait is forwarded and wins over the wait', async () => {
    const [, forwardedSignal] = POSIX_SIGNALS;
    const signalListeners = new Map();
    const sentSignals = [];
    const deliverSignalOnce = () => {
      const interruptOnSignal = signalListeners.get(forwardedSignal);
      signalListeners.delete(forwardedSignal);
      interruptOnSignal?.();
    };
    const commandRun = await driveCommand(UNIT_TEST_ARGUMENTS, {
      ...DEFAULT_BOUNDS_OPTIONS,
      overrides: {
        [START_SEAM]: () => startFakeChild(),
        [GROUP_PROBE_SEAM]: () => (sentSignals.includes(KILL_SIGNAL) ? throwMissingProcess() : true),
        [KILL_SEAM]: (processId, signal) => { sentSignals.push(signal); return true; },
        [WAIT_SEAM]: async () => deliverSignalOnce(),
        addSignalListener: (signal, listener) => { signalListeners.set(signal, listener); return process; },
        removeSignalListener: (signal) => { signalListeners.delete(signal); return process; },
      },
    });
    assert.equal(commandRun.code, FAILURE);
    assert.deepEqual(sentSignals, [forwardedSignal, KILL_SIGNAL]);
    assertOneLine(commandRun.errorText, forwardedSignal);
    assert.ok(!commandRun.errorText.includes(PROCESSES_LEFT_TEXT), NO_SETTLE_LINE_MESSAGE);
  });
});

const DOUBLE_DASH = '--';
const NEED_MEBIBYTES = HEAP_MEBIBYTES + NESTED_FACTOR * NATIVE_RESERVE_MEBIBYTES;
const SMALL_NESTED_NEED = HEAP_MEBIBYTES + SMALL_NESTED_FACTOR * NATIVE_RESERVE_MEBIBYTES;
const FITTING_NESTED_CONCURRENCY = THREE;
const concurrencyCases = [
  ['fits', LOWERED_CONCURRENCY, NEED_MEBIBYTES * LOWERED_CONCURRENCY, LOWERED_CONCURRENCY],
  ['lowered', ORIGINAL_CONCURRENCY, NEED_MEBIBYTES * FITTING_NESTED_CONCURRENCY, FITTING_NESTED_CONCURRENCY],
  ['refused', MINIMUM_CONCURRENCY, NEED_MEBIBYTES - INTEGER_STEP, undefined],
];
const NESTED_FIXTURE_NAME = 'nested';
const DIRECTORY_FIXTURE_NAME = 'directory';
const nestedFile = buildFixturePath(NESTED_FIXTURE_NAME);
const unreadableFile = buildFixturePath('unreadable');
const directoryFixturePath = buildFixturePath(DIRECTORY_FIXTURE_NAME, EMPTY_TEXT);
const fixtureGlobPattern = buildFixturePath('*');
const CONCURRENCY_OPTION_PREFIX = 'concurrency: ';
const NESTED_TEST_NAME = 'nested';
const buildNestedTestSource = (concurrency) => `test(${JSON.stringify(NESTED_TEST_NAME)}, { ${CONCURRENCY_OPTION_PREFIX}${concurrency} }, () => {});`;
const nestedTestSource = buildNestedTestSource(NESTED_FACTOR);
const smallNestedTestSource = buildNestedTestSource(SMALL_NESTED_FACTOR);
const IGNORED_CONCURRENCY_VALUES = [TEXT_ZERO, 'named', 'true', '-2', '5.5'];
const ignoredConcurrencyTexts = IGNORED_CONCURRENCY_VALUES.map((concurrencyText) => `${CONCURRENCY_OPTION_PREFIX}${concurrencyText}`);
const mixedNestedConcurrencyTexts = [nestedTestSource, smallNestedTestSource, ...ignoredConcurrencyTexts];
const unreadablePaths = [directoryFixturePath, unreadableFile];
const admissionPaths = [fixtureGlobPattern, ...unreadablePaths];
const ADMISSION_AVAILABLE_MEBIBYTES = SMALL_NESTED_NEED * FITTING_NESTED_CONCURRENCY;
const postSeparatorArguments = [DOUBLE_DASH, invalidConcurrencyFlag];
const argumentsWithoutFlag = [greenFile, ...postSeparatorArguments];
const fittingArguments = [loweredConcurrencyFlag, ...argumentsWithoutFlag];
const unboundedArguments = buildGreenArguments(invalidConcurrencyFlag);
const buildRewriteArguments = (firstFlag, lastFlag) => [firstFlag, greenFile, lastFlag, ...postSeparatorArguments];
const oldConcurrencyArguments = buildRewriteArguments(earlierConcurrencyFlag, originalConcurrencyFlag);
const rewrittenConcurrencyArguments = buildRewriteArguments(loweredConcurrencyFlag, loweredConcurrencyFlag);
const admissionLargestFiles = [greenFile, nestedFile];
const invalidConcurrencyFlags = [CONCURRENCY_FLAG, invalidConcurrencyFlag, buildConcurrencyFlag(INVALID_LEADING_ZERO), buildConcurrencyFlag(NON_DECIMAL_CONCURRENCY)];
const buildAdmissionArguments = (firstFlag, lastFlag) => [firstFlag, ...admissionPaths, lastFlag, DOUBLE_DASH, nestedFile, invalidConcurrencyFlag];
const admissionArguments = buildAdmissionArguments(earlierConcurrencyFlag, originalConcurrencyFlag);
const loweredAdmissionArguments = buildAdmissionArguments(loweredConcurrencyFlag, loweredConcurrencyFlag);
const nestedAdmissionExpectation = { availableMiB: ADMISSION_AVAILABLE_MEBIBYTES, needMiB: NEED_MEBIBYTES, previous: ORIGINAL_CONCURRENCY, next: LOWERED_CONCURRENCY, paths: unreadablePaths };

describe('spec:kit-command/S15 memory admission and concurrency arguments', () => {
  for (const [kind, concurrency, availableMiB, expectedConcurrency] of concurrencyCases) {
    it(`admitConcurrency answers ${kind} using heap plus nested reserve`, async () => {
      const admitConcurrency = await importCommandFunction(ADMIT_CONCURRENCY_EXPORT);
      const admission = admitConcurrency({ [HEAP_FIELD]: HEAP_MEBIBYTES, nestedFactor: NESTED_FACTOR, concurrency, availableBytes: convertToBytes(availableMiB) });
      assert.equal(admission.kind, kind);
      assert.equal(admission.concurrency, expectedConcurrency);
      assert.equal(admission.needMiB, NEED_MEBIBYTES);
    });
  }

  it('rewriteConcurrency rewrites each pre-separator flag or inserts one, leaving paths and post-separator flags unchanged', async () => {
    const rewriteConcurrency = await importCommandFunction(REWRITE_CONCURRENCY_EXPORT);
    const originalArguments = [...oldConcurrencyArguments];
    assert.deepEqual(rewriteConcurrency(originalArguments, LOWERED_CONCURRENCY), rewrittenConcurrencyArguments);
    assert.deepEqual(rewriteConcurrency([...argumentsWithoutFlag], LOWERED_CONCURRENCY), fittingArguments);
    const [firstOriginalFlag] = originalArguments;
    assert.equal(firstOriginalFlag, earlierConcurrencyFlag);
  });

  it('readNestedConcurrency takes the largest positive integer literal across texts and ignores nonnumeric options', async () => {
    const readNestedConcurrency = await importCommandFunction(READ_NESTED_CONCURRENCY_EXPORT);
    assert.equal(readNestedConcurrency(mixedNestedConcurrencyTexts), NESTED_FACTOR);
    assert.equal(readNestedConcurrency(ignoredConcurrencyTexts), DEFAULT_NESTED_FACTOR);
    assert.equal(readNestedConcurrency(EMPTY_LIST), DEFAULT_NESTED_FACTOR);
  });

  for (const largestFile of admissionLargestFiles) {
    it(`memory admission expands glob in the cwd, counts a post-separator file, lowers both flags and names unreadable paths: largest factor in ${largestFile}`, async (testContext) => {
      const root = createRoot(testContext);
      const directoryPath = join(root, directoryFixturePath);
      const unreadablePath = join(root, unreadableFile);
      const largestPath = join(root, largestFile);
      const globCalls = [];
      const readPaths = [];
      const commandRun = await driveCommand(buildUnitArguments(admissionArguments), {
        root, ...DEFAULT_BOUNDS_OPTIONS,
        overrides: {
          [MEMORY_READER_SEAM]: () => convertToBytes(ADMISSION_AVAILABLE_MEBIBYTES),
          [GLOB_SEAM]: (pattern, options) => {
            globCalls.push([pattern, options.cwd]);
            return pattern === fixtureGlobPattern ? greenOnlyFiles : expandLiteralPattern(pattern);
          },
          [FILE_CHECK_SEAM]: (file) => file !== directoryPath,
          [READ_TEST_FILE_SEAM]: (file) => {
            readPaths.push(file);
            if (file === unreadablePath) throwError(ACCESS_DENIED);
            if (file === largestPath) return nestedTestSource;
            return smallNestedTestSource;
          },
        },
      });
      assertRunnerWire(commandRun, { guarded: true, argumentsList: loweredAdmissionArguments });
      assert.ok(globCalls.some(([pattern, workingDirectory]) => pattern === fixtureGlobPattern && workingDirectory === root));
      assert.ok(readPaths.includes(join(root, greenFile)));
      assert.ok(readPaths.includes(join(root, nestedFile)));
      assert.ok(!readPaths.includes(directoryPath));
      assertLowered(commandRun.errorText, nestedAdmissionExpectation);
    });
  }

  const loweringCases = [
    { name: 'default concurrency is parallelism less one and a lowering inserts a flag before paths', glob: expandLiteralPattern, paths: EMPTY_LIST },
    { name: 'a glob that fails names its pattern as unreadable with the cause and still lowers', glob: throwAccessDenied, paths: [`${greenFile} (${ACCESS_DENIED})`] },
  ];
  for (const { name, glob, paths } of loweringCases) {
    it(name, async () => {
      const overrides = { [MEMORY_READER_SEAM]: readLoweredAvailableMemory, [PARALLELISM_SEAM]: () => DEFAULT_PARALLELISM_FOR_LOWERING, [GLOB_SEAM]: glob };
      const commandRun = await driveCommand(greenUnitArguments, { ...DEFAULT_BOUNDS_OPTIONS, overrides });
      assertRunnerWire(commandRun, { guarded: true, argumentsList: loweredGreenArguments });
      assertLowered(commandRun.errorText, { ...LOWERED_EXPECTATION, paths });
    });
  }

  it('a run that does not fit even one file is refused for memory without spawning', async () => {
    const commandRun = await driveCommand(greenUnitArguments, {
      ...DEFAULT_BOUNDS_OPTIONS, overrides: { [MEMORY_READER_SEAM]: () => convertToBytes(INSUFFICIENT_MEMORY_MEBIBYTES) },
    });
    assertUnspawnedDiagnostic(commandRun, { code: FAILURE, words: [buildMemoryText(INSUFFICIENT_MEMORY_MEBIBYTES), buildMemoryText(SINGLE_FILE_NEED), MEMORY_WORD, REFUSAL_WORD_STEM] });
    assert.match(commandRun.errorText, LOWER_HEAP_PATTERN);
    assert.match(commandRun.errorText, MORE_MEMORY_PATTERN);
  });

  for (const flag of invalidConcurrencyFlags) {
    it(`invalid concurrency ${flag} refuses before spawning under bounds`, async () => {
      const commandRun = await driveCommand(buildUnitArguments(buildGreenArguments(flag)), DEFAULT_BOUNDS_OPTIONS);
      assertUnspawnedDiagnostic(commandRun, { code: REFUSAL, words: [CONCURRENCY_FLAG] });
    });
  }

  it('a fitting run and unbounded runs preserve the argument tail and emit no admission line', async () => {
    const boundedDrive = await driveCommand(buildUnitArguments(fittingArguments), DEFAULT_BOUNDS_OPTIONS);
    assertRunnerWire(boundedDrive, { argumentsList: fittingArguments, guarded: true });
    assert.equal(boundedDrive.errorText, EMPTY_TEXT);
    const plainDrive = await driveCommand(buildUnitArguments(unboundedArguments), { overrides: { [MEMORY_READER_SEAM]: () => assert.fail(NO_UNBOUNDED_ADMISSION_MESSAGE) } });
    assertRunnerWire(plainDrive, { argumentsList: unboundedArguments });
    assert.equal(plainDrive.errorText, EMPTY_TEXT);
  });
});
