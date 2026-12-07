import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const REGEXP_SPECIAL_CHARACTERS = /[\\^$.*+?()[\]{}|]/g;
const ESCAPED_MATCH = '\\$&';
const escapeRegExp = (text) => text.replace(REGEXP_SPECIAL_CHARACTERS, ESCAPED_MATCH);
const REPORTER_FILE = 'reporter.mjs';
const RELATIVE_MODULE_PREFIX = './';
// The literal specifiers are what the family census reads as this suite loading reporter.mjs (spec script-family S4).
const importReporter = () => import('./reporter.mjs');
const importAllFilesReporter = () => import('./reporter.mjs?all-files');
const TEMP_PREFIX = 'test-reporter-';
const PROJECT_NAME = 'project';
const LINE_BREAK = '\n';
const PATTERN_END = '$';
const trailingLineBreakPattern = new RegExp(escapeRegExp(LINE_BREAK) + PATTERN_END);
const SPACE = ' ';
const LOCATION_SEPARATOR = ':';
const composeLinePosition = (line) => LOCATION_SEPARATOR + line + LOCATION_SEPARATOR;
const composePosition = (line, column) => composeLinePosition(line) + column;
const composeLocation = (file, position) => file + position;
const OBJECT_KEY_PREFIX = 'key';
const REPORTER_FLAG_PREFIX = '--test-reporter=';
const LAST_REPORT_LINE_INDEX = -1;
const LAST_FAILURE_LINE_INDEX = -1;
const LAST_BLOCK_INDEX = -1;
const FIRST_BLOCK_INDEX = 0;
const FIRST_REPORT_LINE_INDEX = 0;
const FIRST_SLOWEST_LABEL_INDEX = 0;
const FIRST_TEXT_CHARACTER_INDEX = 0;
const FIRST_CAPTURE_INDEX = 1;
const EMPTY_COUNT = 0;
const EMPTY_LIST = Object.freeze([]);
const FIRST_ORDINAL = 1;
const STDERR_LINES_PER_BLOCK = 1;
const CODE_WITHOUT_VALUES_LINE_INDEX = 2;
const STDERR_LINE_INDEX = 2;
const SLOWEST_LINE_INDEX = 0;
const REPORTER_ERROR_LINE_INDEX = 0;
const DIAGNOSTIC_LINE_INDEX = 0;
const NOT_FOUND_INDEX = -1;
const PENULTIMATE_LINE_INDEX = -2;
const ANTE_PENULTIMATE_LINE_INDEX = -3;
const SECOND_VALUE_LINE_INDEX = 3;
const HEAD_LINE_INDEX = 0;
const CAUSE_LINE_INDEX = 1;
const PATH_SEPARATOR = ' > ';
const CLOSING_PARENTHESIS = ')';
const OPENING_PARENTHESIS = '(';
const composeReporterErrorLine = (prefix, message) => prefix + message + CLOSING_PARENTHESIS;
const STRING_TYPE = 'string';
const TEST_FILE_SUFFIX = '.test.mjs';
const composeNumberedFile = (prefix, number) => prefix + number + TEST_FILE_SUFFIX;
const TIMED_FILE_PREFIX = 'timed-';
const INVALID_FILE_PREFIX = 'invalid-';
const NOTE_PREFIX = 'note ';
const composeNoteText = (index) => NOTE_PREFIX + index;
const FIRST_VALUE_LINE_INDEX = 2;
const AFTER_VALUE_LINE_INDEX = 4;
const EMPTY_TEXT = '';
const TEXT_ENCODING = 'utf8';
const TEST_FLAG = '--test';
const STDOUT_DESTINATION = '--test-reporter-destination=stdout';
const ISOLATION_FLAG = '--test-isolation=none';
const UNKNOWN_COUNT = '?';
const GREEN_COUNTS = { tests: 1, suites: 0, pass: 1, fail: 0, cancelled: 0, skipped: 0, todo: 0, duration_ms: 2.5 };
const GREEN_FIXTURE_COUNTS = { ...GREEN_COUNTS, tests: 2, pass: 2 };
const TWO_FILE_COUNTS = { ...GREEN_COUNTS, tests: 4, pass: 4 };
const SUMMARY_SEPARATOR = ' · ';
const TEST_COUNT_NAME = 'tests';
const FAIL_COUNT_NAME = 'fail';
const TOTAL_COUNT_NAMES = [TEST_COUNT_NAME, 'pass', FAIL_COUNT_NAME, 'cancelled', 'skipped', 'todo'];
const composeCountText = (name, count) => name + SPACE + count;
const composeTotalsLine = (readCount) => TOTAL_COUNT_NAMES.map((name) => composeCountText(name, readCount(name))).join(SUMMARY_SEPARATOR);
const composeTotals = (counts) => composeTotalsLine((name) => counts[name] ?? UNKNOWN_COUNT);
const COUNT_FORM = /(\d+)/;
const totalLinePattern = new RegExp(`^${composeTotalsLine(() => COUNT_FORM.source)}$`);
const greenFixtureTotalLine = composeTotals(GREEN_FIXTURE_COUNTS);
const twoFileTotalLine = composeTotals(TWO_FILE_COUNTS);
const greenTotalLine = composeTotals(GREEN_COUNTS);
const unknownTotalLine = composeTotals({});
const VALUE_CAP = 500;
const ELLIPSIS = '…';
const composeOmittedMark = (unit) => new RegExp(`\\.\\.\\. \\d+ more ${unit}s?`);
const CHARACTER_UNIT = 'character';
const ITEM_UNIT = 'item';
const formatterMark = composeOmittedMark(CHARACTER_UNIT);
const arrayMark = composeOmittedMark(ITEM_UNIT);
const DEPTH_MARK = /\[Object\]|\[Array\]/;
const LARGE_SIZE = 10 * 1024 * 1024;
const LONG_STRING_SIZE = 2000;
const OBJECT_KEY_COUNT = 1000;
const REPEAT_CHARACTER = 'x';
const STACK_CAP = 8192;
const STDERR_CAP = 4096;
const PARENTHESIS_FILE = 'frame(with-paren).mjs';
const FRAME_FILE = 'frame.mjs';
const FRAME_COLUMN = 7;
const FRAME_LINE = 1;
const FRAME_MESSAGE = 'frame';
const FRAME_SOURCE = `throw new Error("${FRAME_MESSAGE}");`;
const DETAIL_PREFIX = '  ';
const FRAME_WORD = 'at ';
const FRAME_PREFIX = DETAIL_PREFIX + FRAME_WORD;
const SOURCE_GAP = '  ';
const FAILURE_TYPE = 'testCodeFailure';
const STACK_INDENT = '    ';
const STACK_FRAME_PREFIX = STACK_INDENT + FRAME_WORD;
const FIXTURE_INDENT = '  ';
const BLOCK_DEPTH = 1;
const NESTED_BLOCK_DEPTH = 2;
const INNER_BLOCK_DEPTH = 3;
const indentFixtureLine = (depth, text) => FIXTURE_INDENT.repeat(depth) + text;
const BLANK_STDERR_TEXT = '  ';
const composeNamedFrame = (name, location) => STACK_FRAME_PREFIX + name + SPACE + OPENING_PARENTHESIS + location + CLOSING_PARENTHESIS;
const ASYNC_FRAME_PREFIX = STACK_FRAME_PREFIX + 'async ';
const FRAME_CASES = [{ prefix: ASYNC_FRAME_PREFIX, file: FRAME_FILE }, { prefix: STACK_FRAME_PREFIX, file: PARENTHESIS_FILE }];
const framePosition = composePosition(FRAME_LINE, FRAME_COLUMN);
const composeFrame = (file, { prefix = FRAME_PREFIX, position = framePosition } = {}) => prefix + composeLocation(file, position);
const composeStackFrame = (file) => composeFrame(file, { prefix: STACK_FRAME_PREFIX });
const SLOWEST_COUNT = 10;
const DURATION_STEP = 1250;
const DECIMAL_POINT = '.';
const SECONDS_SUFFIX = 's';
const composeSecondsLabel = (wholeSeconds, tenths) => wholeSeconds + DECIMAL_POINT + tenths + SECONDS_SUFFIX;
const TIMED_SECONDS_PARTS = [[1, 3], [2, 5], [3, 8], [5, 0], [6, 3], [7, 5], [8, 8], [10, 0], [11, 3], [12, 5], [13, 8], [15, 0]];
const FILE_TIME_PREFIX = 'file: ';
const SLOWEST_PREFIX = 'slowest: ';
const TAIL_PREFIX = 'after the last file: ';
const composeSlowestLine = (labels) => SLOWEST_PREFIX + labels.join(SUMMARY_SEPARATOR);
const secondsForm = `\\d+${escapeRegExp(DECIMAL_POINT)}\\d${SECONDS_SUFFIX}`;
const composeFileTimeLabel = (file, seconds) => file + SPACE + seconds;
const slowestFileForm = composeFileTimeLabel(/.+/.source, secondsForm);
const slowestForm = new RegExp(`^${SLOWEST_PREFIX}${slowestFileForm}(?:${SUMMARY_SEPARATOR}${slowestFileForm})*$`);
const tailForm = new RegExp(`^${TAIL_PREFIX}${secondsForm}$`);
const invalidDurations = [-1, Infinity, -Infinity, NaN, '1000', undefined];
const ZERO_DURATION = 0;
const ZERO_WHOLE_SECONDS = 0;
const ZERO_TENTHS = 0;
const DIAGNOSTIC_COUNT = 20000;
const LARGER_DIAGNOSTIC_COUNT = DIAGNOSTIC_COUNT * 2;
const NESTED_DEPTH = 100;
const NESTED_LEAF = { leaf: true };
const ARRAY_LENGTH = 10000;
const customInspect = Symbol.for('nodejs.util.inspect.custom');
const CUSTOM_INSPECT_ERROR = 'custom inspect must not run';
const ERROR_NAME = 'Error';
const TYPE_ERROR_NAME = 'TypeError';
const LOAD_FILE = 'load.test.mjs';
const DIAGNOSTIC_PREFIX = 'diagnostic: ';
const REPORTER_LINE_PREFIX = 'reporter: ';
const droppedDiagnosticPattern = new RegExp(`^${REPORTER_LINE_PREFIX}${COUNT_FORM.source} more diagnostics were dropped$`);
const composeReporterErrorPrefix = (message) => REPORTER_LINE_PREFIX + message + SPACE + OPENING_PARENTHESIS;
const RENDER_ERROR_MESSAGE = 'an event could not be rendered';
const STREAM_ERROR_MESSAGE = 'the event stream ended with an error';
const renderErrorPrefix = composeReporterErrorPrefix(RENDER_ERROR_MESSAGE);
const streamErrorPrefix = composeReporterErrorPrefix(STREAM_ERROR_MESSAGE);
const CLASS_SEPARATOR = ': ';
const ERROR_HEAD_PREFIX = ERROR_NAME + CLASS_SEPARATOR;
const TYPE_ERROR_HEAD_PREFIX = TYPE_ERROR_NAME + CLASS_SEPARATOR;
const DROPPED_ERROR = TYPE_ERROR_HEAD_PREFIX + 'past the bound';
const FAILURE_TYPE_SEPARATOR = ': ';
const FAILURE_CAUSE_PREFIX = DETAIL_PREFIX + FAILURE_TYPE + FAILURE_TYPE_SEPARATOR;
const CAUSE_PREFIX = FAILURE_CAUSE_PREFIX + ERROR_HEAD_PREFIX;
const EXPECTED_PREFIX = DETAIL_PREFIX + 'expected: ';
const ACTUAL_PREFIX = DETAIL_PREFIX + 'actual:   ';
const TEST_FAILED = 'test failed';
const TEST_DIAGNOSTIC = 'test:diagnostic';
const TEST_SUMMARY = 'test:summary';
const TEST_FAILURE = 'test:fail';
const TEST_STDERR = 'test:stderr';
const TEST_START = 'test:start';
const DRIVE_TEST_NAME = 'case';
const DRIVE_LINE = 3;
const TOP_LEVEL = 0;
const FAILURE_PREFIX = 'FAIL ';
const composeFailureHead = (file, { line, name }) => FAILURE_PREFIX + file + LOCATION_SEPARATOR + line + SPACE + name;

const OWN_NOTE = 'Note: own words';
const OWN_DIAGNOSTIC_LINE = DIAGNOSTIC_PREFIX + OWN_NOTE;
const EXIT_SUCCESS = 0;
const EXIT_FAILURE = 1;
const TIME_AND_TOTALS_LINE_COUNT = 3;
const TOTALS_ONLY_COUNT = 1;
const SECOND_GREEN_FILE = 'second.test.mjs';
const GREEN_TEST_FILE = 'green.test.mjs';
const MESSAGE_READ_ERROR = 'no message';
const STRING_READ_ERROR = 'no string';
const PRIMITIVE_READ_ERROR = 'no primitive';
const STDERR_HEAD = 'plain head';
const STDERR_PREFIX = DETAIL_PREFIX + 'stderr: ';
const isStderrLine = (line) => line.startsWith(STDERR_PREFIX.trimEnd());
const STDERR_LINE = STDERR_PREFIX + STDERR_HEAD;
const NESTED_RUN_TESTS_MESSAGE = "the nested run's tests ran";
const REPORTER_EXIT_CODE_MESSAGE = 'the reporter sets no exit code';
const EVAL_ARGUMENTS = ['--eval', '0'];
const CALLABLE_TYPE = 'function';
const FACTORY_MODE = 'createReporter allFiles';
const QUERY_MODE = 'default with all-files query';
const NESTED_FAILURE_BLOCK_LINE_COUNT = 5;
const VALUE_FAILURE_REPORT_LINE_COUNT = 5;
const CAUSE_FAILURE_REPORT_LINE_COUNT = 3;
const REPORTER_ERROR_REPORT_LINE_COUNT = 2;
const STDERR_FAILURE_REPORT_LINE_COUNT = 4;
const DIAGNOSTIC_REPORT_LINE_COUNT = 2;
const DIAGNOSTIC_WITH_TIMES_COUNT = 4;
const RED_SHARED_LINE_COUNTS = { withoutTimes: DIAGNOSTIC_REPORT_LINE_COUNT, withTimes: DIAGNOSTIC_WITH_TIMES_COUNT };
const GREEN_SHARED_LINE_COUNTS = { withoutTimes: TOTALS_ONLY_COUNT, withTimes: TIME_AND_TOTALS_LINE_COUNT };
const STDERR_MULTIPLIER = 10;
const STDERR_CHUNK_LENGTH = STDERR_CAP * STDERR_MULTIPLIER;
const NESTED_FILE = 'nested.test.mjs';
const KINDS_FILE = 'kinds.test.mjs';
const QUIET_FILE = 'quiet.test.mjs';
const BROKEN_IMPORT_FILE = 'broken-import.test.mjs';
const SYNTAX_ERROR_FILE = 'syntax-error.test.mjs';
const NOISY_FILE = 'noisy.test.mjs';
const VALUES_FILE = 'values.test.mjs';
const FRAMES_FILE = 'frames.test.mjs';
const LATE_FILE = 'late.test.mjs';
const TODO_ERROR = 'todo broke';
const SKIPPED_ERROR = 'after skip';
const SUPPRESSED_WORDS = [TODO_ERROR, SKIPPED_ERROR, 'did not finish'];
const SUPPRESSED_WORD_MESSAGE_PREFIX = 'nothing prints ';
const DEPENDENCY_TEST_LINE = 6;
const DEPENDENCY_TEST_NAME = 'a dependency throws';
const OUTSIDE_TEST_LINE = 9;
const OUTSIDE_TEST_NAME = 'a file outside throws';
const INTERNAL_TEST_LINE = 12;
const INTERNAL_TEST_NAME = 'node throws';
const QUIET_CHILD_TEST_LINE = 4;
const QUIET_PARENT_NAME = 'parent';
const QUIET_CHILD_NAME = 'fails';
const QUIET_CHILD_TEST_NAME = QUIET_PARENT_NAME + PATH_SEPARATOR + QUIET_CHILD_NAME;
const QUIET_TIMEOUT_TEST_LINE = 6;
const QUIET_TIMEOUT_TEST_NAME = 'times out over its child';
const NESTED_ASSERTION_TEST_LINE = 6;
const OUTER_TEST_NAME = 'outer';
const INNER_TEST_NAME = 'inner';
const COMPARISON_TEST_NAME = 'compares';
const nestedAssertionTestName = [OUTER_TEST_NAME, INNER_TEST_NAME, COMPARISON_TEST_NAME].join(PATH_SEPARATOR);
const PRIMITIVE_TEST_LINE = 5;
const PRIMITIVE_TEST_NAME = 'a string';
const TYPE_ERROR_TEST_LINE = 3;
const TYPE_ERROR_TEST_NAME = 'type error';
const TIMEOUT_TEST_LINE = 4;
const TIMEOUT_TEST_NAME = 'slow';
const TIMEOUT_TEST_MILLISECONDS = 20;
const QUIET_TIMEOUT_MILLISECONDS = 30;
const KEEP_ALIVE_MILLISECONDS = 1000;
// A nested run that never ends fails its cell with ETIMEDOUT instead of holding the suite.
const NESTED_RUN_TIMEOUT_MILLISECONDS = 60000;
const NESTED_RUN_KILL_SIGNAL = 'SIGKILL';
// The body never settles, so only the runner's own timer ends it; the interval keeps the file alive until then.
const KEEP_ALIVE_SOURCE = `const keepAlive = setInterval(() => {}, ${KEEP_ALIVE_MILLISECONDS}); testContext.after(() => clearInterval(keepAlive));`;
const NULL_TEST_LINE = 6;
const NULL_TEST_NAME = 'null';
const NOISY_TEST_LINE = 4;
const NOISY_TEST_NAME = 'top';
const BIGINT_TEST_LINE = 7;
const BIGINT_TEST_NAME = 'bigint';
const CIRCULAR_TEST_LINE = 8;
const CIRCULAR_TEST_NAME = 'circular';
const LONG_STRING_TEST_LINE = 9;
const LONG_STRING_TEST_NAME = 'long';
const FRAME_COLUMN_FORM = /\d+/;
const composeCodePattern = ({ file, line, source }, { exact = true } = {}) => new RegExp(
  `^${escapeRegExp(composeFrame(file, { position: composeLinePosition(line) }))}${FRAME_COLUMN_FORM.source}${escapeRegExp(SOURCE_GAP + source)}${exact ? PATTERN_END : EMPTY_TEXT}`,
);
const DEPENDENCY_SOURCE_LINE = 7;
const OUTSIDE_SOURCE_LINE = 10;
const INTERNAL_SOURCE_LINE = 13;
const DEPENDENCY_CALL = 'explode();';
const OUTSIDE_CALL = 'throwOutside();';
const INTERNAL_CALL = "readFileSync('/no/such/file/anywhere');";
const frameSkipCases = [
  [composeFailureHead(FRAMES_FILE, { line: DEPENDENCY_TEST_LINE, name: DEPENDENCY_TEST_NAME }), composeCodePattern({ file: FRAMES_FILE, line: DEPENDENCY_SOURCE_LINE, source: DEPENDENCY_CALL })],
  [composeFailureHead(FRAMES_FILE, { line: OUTSIDE_TEST_LINE, name: OUTSIDE_TEST_NAME }), composeCodePattern({ file: FRAMES_FILE, line: OUTSIDE_SOURCE_LINE, source: OUTSIDE_CALL })],
  [composeFailureHead(FRAMES_FILE, { line: INTERNAL_TEST_LINE, name: INTERNAL_TEST_NAME }), composeCodePattern({ file: FRAMES_FILE, line: INTERNAL_SOURCE_LINE, source: INTERNAL_CALL })],
];
const MALFORMED_EVENTS = [null, { type: TEST_FAILURE }, { type: TEST_START }];
const MISSING_TODO_COUNTS = { tests: 3, suites: 1, pass: 3, fail: 0, cancelled: 0, skipped: 0, duration_ms: 1.5 };
const RED_COUNTS = { ...GREEN_COUNTS, fail: 1 };
const redTotalLine = composeTotals(RED_COUNTS);
const CANCELLED_COUNTS = { ...GREEN_COUNTS, cancelled: 1 };
const RED_COUNT_CASES = [RED_COUNTS, CANCELLED_COUNTS];
const GETTER_ERROR_HEAD = 'getter broke';
const STREAM_ERROR_HEAD = 'stream broke';
const SECOND_ERROR_LINE = 'second line';
const composeTwoLineMessage = (head) => head + LINE_BREAK + SECOND_ERROR_LINE;
const UNREADABLE_ERROR_FALLBACK = 'an unreadable error';
const NO_FAILURE_LINE = REPORTER_LINE_PREFIX + 'the run failed and no test reported a failure';
const quietHeads = [composeFailureHead(QUIET_FILE, { line: QUIET_CHILD_TEST_LINE, name: QUIET_CHILD_TEST_NAME }), composeFailureHead(QUIET_FILE, { line: QUIET_TIMEOUT_TEST_LINE, name: QUIET_TIMEOUT_TEST_NAME })];
const expectedNestedHead = composeFailureHead(NESTED_FILE, { line: NESTED_ASSERTION_TEST_LINE, name: nestedAssertionTestName });
const ASSERTION_ERROR_NAME = 'AssertionError';
const ASSERTION_MESSAGE = 'Expected values to be strictly equal:';
const OLD_TEXT = 'old text';
const NEW_TEXT = 'new text';
const SINGLE_QUOTE = "'";
const quoteText = (text) => SINGLE_QUOTE + text + SINGLE_QUOTE;
const IT_OPENER = 'it(';
const DESCRIBE_OPENER = 'describe(';
const composeItOpener = (name) => IT_OPENER + quoteText(name);
const composeDescribeOpener = (name) => DESCRIBE_OPENER + quoteText(name);
const FIELD_SEPARATOR = ': ';
const composeField = (key, printedValue) => key + FIELD_SEPARATOR + printedValue;
const expectedNestedLines = [
  expectedNestedHead, FAILURE_CAUSE_PREFIX + ASSERTION_ERROR_NAME + CLASS_SEPARATOR + ASSERTION_MESSAGE,
  EXPECTED_PREFIX + quoteText(NEW_TEXT), ACTUAL_PREFIX + quoteText(OLD_TEXT),
];
const NESTED_SOURCE_LINE = 7;
const nestedAssertionSource = `assert.equal(${quoteText(OLD_TEXT)}, ${quoteText(NEW_TEXT)});`;
const nestedSourcePattern = composeCodePattern({ file: NESTED_FILE, line: NESTED_SOURCE_LINE, source: nestedAssertionSource });
const BIGINT_VALUES = { expected: 2n, actual: 1n };
const BIGINT_SUFFIX = 'n';
const bigintLines = [EXPECTED_PREFIX + BIGINT_VALUES.expected + BIGINT_SUFFIX, ACTUAL_PREFIX + BIGINT_VALUES.actual + BIGINT_SUFFIX];
const CIRCULAR_OBJECT_NAME = 'loop';
const CIRCULAR_NAME_KEY = 'name';
const circularNameField = composeField(CIRCULAR_NAME_KEY, quoteText(CIRCULAR_OBJECT_NAME));
const CIRCULAR_SELF_KEY = 'self';
const CIRCULAR_REFERENCE_NUMBER = 1;
const FIELD_LIST_SEPARATOR = ', ';
const composeObjectText = (fields) => `{ ${fields.join(FIELD_LIST_SEPARATOR)} }`;
const circularNameObjectText = composeObjectText([circularNameField]);
const circularExpectedLine = EXPECTED_PREFIX + circularNameObjectText;
const CIRCULAR_REFERENCE_MARK = `[Circular *${CIRCULAR_REFERENCE_NUMBER}]`;
const circularActualLine = `${ACTUAL_PREFIX}<ref *${CIRCULAR_REFERENCE_NUMBER}> ${composeObjectText([circularNameField, composeField(CIRCULAR_SELF_KEY, CIRCULAR_REFERENCE_MARK)])}`;
const makeCircularNameObject = () => ({ [CIRCULAR_NAME_KEY]: CIRCULAR_OBJECT_NAME });
const makeCircularObject = () => {
  const circularObject = makeCircularNameObject();
  circularObject[CIRCULAR_SELF_KEY] = circularObject;
  return circularObject;
};
const DRIVE_FILE = 'drive.test.mjs';
const composeDriveHead = (file) => composeFailureHead(file, { line: DRIVE_LINE, name: DRIVE_TEST_NAME });
const driveHead = composeDriveHead(DRIVE_FILE);
const DIFFER_MESSAGE = 'differ';
const driveAssertionLines = [driveHead, FAILURE_CAUSE_PREFIX + ASSERTION_ERROR_NAME + CLASS_SEPARATOR + DIFFER_MESSAGE];
const VALUE_PAIR = { expected: 1, actual: 2 };
const incompleteValueCases = [
  { ownValues: { expected: VALUE_PAIR.expected }, inheritedValues: {} },
  { ownValues: { actual: VALUE_PAIR.actual }, inheritedValues: {} },
  { ownValues: {}, inheritedValues: VALUE_PAIR },
];
const PRIMITIVE_MESSAGE = 'plain string';
const primitiveFailureBlock = [composeFailureHead(KINDS_FILE, { line: PRIMITIVE_TEST_LINE, name: PRIMITIVE_TEST_NAME }), FAILURE_CAUSE_PREFIX + PRIMITIVE_MESSAGE];
const typeErrorHead = composeFailureHead(KINDS_FILE, { line: TYPE_ERROR_TEST_LINE, name: TYPE_ERROR_TEST_NAME });
const TYPE_ERROR_MESSAGE = 'boom';
const TYPE_ERROR_LINE = FAILURE_CAUSE_PREFIX + TYPE_ERROR_HEAD_PREFIX + TYPE_ERROR_MESSAGE;
const typeErrorSourcePrefix = composeItOpener(TYPE_ERROR_TEST_NAME);
const typeErrorFramePattern = composeCodePattern({ file: KINDS_FILE, line: TYPE_ERROR_TEST_LINE, source: typeErrorSourcePrefix }, { exact: false });
const timeoutHead = composeFailureHead(KINDS_FILE, { line: TIMEOUT_TEST_LINE, name: TIMEOUT_TEST_NAME });
const TIMEOUT_FAILURE_TYPE = 'testTimeoutFailure';
const composeLineStartPattern = (prefix, restForm = EMPTY_TEXT) => new RegExp(`^${escapeRegExp(prefix)}${restForm}`);
const TIMEOUT_FAILURE_PREFIX = DETAIL_PREFIX + TIMEOUT_FAILURE_TYPE + FAILURE_TYPE_SEPARATOR;
const timeoutLinePattern = composeLineStartPattern(TIMEOUT_FAILURE_PREFIX, /\S/.source);
const nullHead = composeFailureHead(KINDS_FILE, { line: NULL_TEST_LINE, name: NULL_TEST_NAME });
const NULL_CAUSE_LINE = CAUSE_PREFIX + 'null';
const NO_VALUE_LINES_MESSAGE = 'no expected or actual line';
const NO_FILE_FAILURE_MESSAGE = 'a top-level test is no file-level failure';
const valuesPattern = new RegExp(`^(?:${[EXPECTED_PREFIX, ACTUAL_PREFIX].map((prefix) => escapeRegExp(prefix.trimEnd())).join('|')})`);
const LOAD_CAUSE_LINE = FAILURE_CAUSE_PREFIX + TEST_FAILED;
const LOAD_LINE = 1;
const ABSENT_LINE_MARK = '?';
const loadLineForm = `(${LOAD_LINE}|${escapeRegExp(ABSENT_LINE_MARK)})`;
const LINE_SLOT = '\u0000';
const composeFileFailureHeadPattern = (file) => {
  const [headStart, headEnd] = composeFailureHead(file, { line: LINE_SLOT, name: file }).split(LINE_SLOT);
  return new RegExp(`^${escapeRegExp(headStart)}${loadLineForm}${escapeRegExp(headEnd)}${PATTERN_END}`);
};
const missingImportHeadPattern = composeFileFailureHeadPattern(BROKEN_IMPORT_FILE);
const MISSING_MODULE_ROOT = '/x/';
const MISSING_MODULE_FILE = 'no-such-module.mjs';
const MISSING_IMPORT_MESSAGE = ERROR_NAME + ' [ERR_MODULE_NOT_FOUND]' + CLASS_SEPARATOR + 'Cannot find module ';
const missingImportErrorPattern = composeLineStartPattern(STDERR_PREFIX + MISSING_IMPORT_MESSAGE);
const syntaxErrorHeadPattern = composeFileFailureHeadPattern(SYNTAX_ERROR_FILE);
const SYNTAX_ERROR_NAME = 'SyntaxError';
const syntaxErrorLinePattern = composeLineStartPattern(STDERR_PREFIX + SYNTAX_ERROR_NAME + CLASS_SEPARATOR);
const noisyHead = composeFailureHead(NOISY_FILE, { line: NOISY_TEST_LINE, name: NOISY_TEST_NAME });
const NOISY_MESSAGE = 'top broke';
const NOISY_CAUSE_LINE = CAUSE_PREFIX + NOISY_MESSAGE;
const composeLoadHead = (name) => composeFailureHead(LOAD_FILE, { line: LOAD_LINE, name });
const loadHead = composeLoadHead(LOAD_FILE);
const missingImportStderrText = MISSING_IMPORT_MESSAGE + quoteText(MISSING_MODULE_ROOT + MISSING_MODULE_FILE);
const WARNING_HEAD = 'Warning: written before the failure';
const COLLECTOR_TRACE = '[123:0x123] 123 ms: Mark-Compact 1000 -> 999 MB';
const FATAL_HEAD = 'FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory';
const PLAIN_STDERR_TEXT = 'plain words of the file';
const NESTED_LEVEL = 1;
const OTHER_TEST_NAME = 'a test';
const STDERR_CHUNK_ERROR_MESSAGE = 'written by a test';
const STDERR_TEST_MESSAGE = ERROR_HEAD_PREFIX + STDERR_CHUNK_ERROR_MESSAGE + LINE_BREAK;
const MODULE_LOADER_FRAME_NAME = 'ModuleLoader.resolve';
const MODULE_LOADER_FILE = 'node:internal/modules/esm/loader';
const MODULE_LOADER_LINE = 1;
const MODULE_LOADER_COLUMN = 1;
const moduleLoaderLocation = composeLocation(MODULE_LOADER_FILE, composePosition(MODULE_LOADER_LINE, MODULE_LOADER_COLUMN));
const NODE_INTERNAL_FRAME_NAME = 'Object.readFileSync';
const NODE_INTERNAL_FILE = 'node:fs';
const NODE_INTERNAL_LINE = 441;
const NODE_INTERNAL_COLUMN = 20;
const nodeInternalLocation = composeLocation(NODE_INTERNAL_FILE, composePosition(NODE_INTERNAL_LINE, NODE_INTERNAL_COLUMN));
const RELATIVE_FRAME_NAME = 'relative';
const RELATIVE_FRAME_FILE = 'lib/relative.mjs';
const RELATIVE_FRAME_LINE = 9;
const RELATIVE_FRAME_COLUMN = 9;
const relativeFrameLocation = composeLocation(RELATIVE_FRAME_FILE, composePosition(RELATIVE_FRAME_LINE, RELATIVE_FRAME_COLUMN));
const DEPENDENCY_FRAME_NAME = 'dependency';
const OUTSIDE_FRAME_NAME = 'outside';
const SIBLING_FRAME_NAME = 'sibling';
const TEST_CONTEXT_FRAME_NAME = 'TestContext.<anonymous>';
const OTHER_STDERR_FILE = 'other.test.mjs';
const OTHER_STDERR_MESSAGE = TYPE_ERROR_HEAD_PREFIX + 'written by another file';
const MORE_STDERR_TEXT = 'more words';
const stderrChunkCases = [
  { name: 'own error head', nesting: TOP_LEVEL, failureName: LOAD_FILE, head: loadHead, chunks: [
    { message: OTHER_STDERR_MESSAGE + LINE_BREAK, file: OTHER_STDERR_FILE },
    { message: composeNamedFrame(MODULE_LOADER_FRAME_NAME, moduleLoaderLocation) + LINE_BREAK, file: LOAD_FILE },
    { message: missingImportStderrText + LINE_BREAK, file: LOAD_FILE },
  ], expectedLines: [STDERR_PREFIX + missingImportStderrText] },
  { name: 'first non-blank line', nesting: TOP_LEVEL, failureName: LOAD_FILE, head: loadHead, chunks: [
    { message: LINE_BREAK + BLANK_STDERR_TEXT + LINE_BREAK, file: LOAD_FILE },
    { message: BLANK_STDERR_TEXT + PLAIN_STDERR_TEXT + LINE_BREAK, file: LOAD_FILE },
    { message: MORE_STDERR_TEXT + LINE_BREAK, file: LOAD_FILE },
  ], expectedLines: [STDERR_PREFIX + PLAIN_STDERR_TEXT] },
  { name: 'blank chunks', nesting: TOP_LEVEL, failureName: LOAD_FILE, head: loadHead, chunks: [
    { message: LINE_BREAK, file: LOAD_FILE }, { message: BLANK_STDERR_TEXT + SPACE + LINE_BREAK, file: LOAD_FILE },
  ], expectedLines: [] },
  { name: 'a nested failure', nesting: NESTED_LEVEL, failureName: LOAD_FILE,
    head: composeLoadHead(OUTER_TEST_NAME + PATH_SEPARATOR + LOAD_FILE),
    chunks: [{ message: STDERR_TEST_MESSAGE, file: LOAD_FILE }], expectedLines: [] },
  { name: 'a failure not named after its file', nesting: TOP_LEVEL, failureName: OTHER_TEST_NAME,
    head: composeLoadHead(OTHER_TEST_NAME), chunks: [{ message: STDERR_TEST_MESSAGE, file: LOAD_FILE }], expectedLines: [] },
  { name: 'fatal head takes priority over an earlier identifier head', nesting: TOP_LEVEL, failureName: LOAD_FILE, head: loadHead, chunks: [
    { message: WARNING_HEAD + LINE_BREAK, file: LOAD_FILE },
    { message: COLLECTOR_TRACE + LINE_BREAK, file: LOAD_FILE },
    { message: FATAL_HEAD + LINE_BREAK, file: LOAD_FILE },
  ], expectedLines: [STDERR_PREFIX + FATAL_HEAD] },
];
const bigintHead = composeFailureHead(VALUES_FILE, { line: BIGINT_TEST_LINE, name: BIGINT_TEST_NAME });
const circularHead = composeFailureHead(VALUES_FILE, { line: CIRCULAR_TEST_LINE, name: CIRCULAR_TEST_NAME });
const circularReferencePattern = new RegExp(`^${escapeRegExp(ACTUAL_PREFIX)}.*${escapeRegExp(CIRCULAR_REFERENCE_MARK)}`);
const longStringHead = composeFailureHead(VALUES_FILE, { line: LONG_STRING_TEST_LINE, name: LONG_STRING_TEST_NAME });
const SHORT_VALUE_TEXT = 'y';
const shortExpectedLine = EXPECTED_PREFIX + quoteText(SHORT_VALUE_TEXT);
const shortActualLine = ACTUAL_PREFIX + quoteText(SHORT_VALUE_TEXT);
const STRING_HEAD = SINGLE_QUOTE + REPEAT_CHARACTER;
const FOREIGN_TEST_COUNT = 99;
const FOREIGN_FAIL_COUNT = 7;
const foreignTestCountText = composeCountText(TEST_COUNT_NAME, FOREIGN_TEST_COUNT);
const foreignFailCountText = composeCountText(FAIL_COUNT_NAME, FOREIGN_FAIL_COUNT);
const missingTodoTotalLine = composeTotals(MISSING_TODO_COUNTS);
const ZERO_FILE = 'zero.test.mjs';
const zeroFileTime = composeSlowestLine([composeFileTimeLabel(ZERO_FILE, composeSecondsLabel(ZERO_WHOLE_SECONDS, ZERO_TENTHS))]);
const composeFileTimePattern = (file) => new RegExp(composeFileTimeLabel(escapeRegExp(file), secondsForm));
const firstGreenTimePattern = composeFileTimePattern(GREEN_TEST_FILE);
const secondGreenTimePattern = composeFileTimePattern(SECOND_GREEN_FILE);
const CUSTOM_READABLE_KEY = 'readable';
const CUSTOM_READABLE_VALUE = true;
const CUSTOM_READABLE_OBJECT = { [CUSTOM_READABLE_KEY]: CUSTOM_READABLE_VALUE };
const customReadableField = composeField(CUSTOM_READABLE_KEY, CUSTOM_READABLE_VALUE);

const LATE_FAILURE_MESSAGE = 'late failure';
const lateDiagnosticPattern = new RegExp(`^${DIAGNOSTIC_PREFIX}.*${LATE_FAILURE_MESSAGE}`);
const UNSUPPORTED_ISOLATION = 'this Node takes no --test-isolation flag';
const UNREADABLE_SOURCE_SEGMENTS = ['no-such-dir-of-the-reporter-suite', 'missing.test.mjs'];
const nodeInternalFrame = composeNamedFrame(NODE_INTERNAL_FRAME_NAME, nodeInternalLocation);
const relativeFrame = composeNamedFrame(RELATIVE_FRAME_NAME, relativeFrameLocation);
const DEPENDENCY_SOURCE = 'node_modules/dep/index.mjs';
const OUTSIDE_SOURCE = 'outside-the-project.mjs';
const SIBLING_SOURCE = 'near.mjs';
const SIBLING_SUFFIX = '-sibling';
const DEEP_MESSAGE = 'deep';
const SHALLOW_MESSAGE = 'shallow';
const BEFORE_DIRECTORY_CHANGE = 'before directory change';
const reporterUrl = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), REPORTER_FILE)).href;

const DEPENDENCY_FRAME_LINE = 2;
const DEPENDENCY_FRAME_COLUMN = 3;
const OUTSIDE_FRAME_LINE = 4;
const OUTSIDE_FRAME_COLUMN = 5;
const SIBLING_FRAME_LINE = 5;
const SIBLING_FRAME_COLUMN = 5;
const MISSING_SOURCE_LINE = 6;
const MISSING_SOURCE_COLUMN = 7;
const dependencyPosition = composePosition(DEPENDENCY_FRAME_LINE, DEPENDENCY_FRAME_COLUMN);
const outsidePosition = composePosition(OUTSIDE_FRAME_LINE, OUTSIDE_FRAME_COLUMN);
const siblingPosition = composePosition(SIBLING_FRAME_LINE, SIBLING_FRAME_COLUMN);
const missingSourcePosition = composePosition(MISSING_SOURCE_LINE, MISSING_SOURCE_COLUMN);

const FIXTURE_TEST_IMPORT = "import { it } from 'node:test';";
const FIXTURE_SUITE_IMPORT = "import { describe, it } from 'node:test';";
const FIXTURE_ASSERT_IMPORT = "import assert from 'node:assert/strict';";
const FIXTURE_BLOCK_END = '});';
const FIXTURE_PASSING_TEST = "it('passes', () => {});";
const DEPENDENCY_FIXTURE_FILE = 'node_modules/helper/index.mjs';
const OUTSIDE_FIXTURE_FILE = '../outside/helper.mjs';
const redFixture = {
  [NESTED_FILE]: [
    FIXTURE_SUITE_IMPORT,
    FIXTURE_ASSERT_IMPORT,
    EMPTY_TEXT,
    `${composeDescribeOpener(OUTER_TEST_NAME)}, () => {`,
    indentFixtureLine(BLOCK_DEPTH, `${composeDescribeOpener(INNER_TEST_NAME)}, () => {`),
    indentFixtureLine(NESTED_BLOCK_DEPTH, `${composeItOpener(COMPARISON_TEST_NAME)}, () => {`),
    indentFixtureLine(INNER_BLOCK_DEPTH, nestedAssertionSource),
    indentFixtureLine(NESTED_BLOCK_DEPTH, FIXTURE_BLOCK_END),
    indentFixtureLine(BLOCK_DEPTH, FIXTURE_BLOCK_END),
    FIXTURE_BLOCK_END,
  ],
  [KINDS_FILE]: [
    FIXTURE_TEST_IMPORT,
    EMPTY_TEXT,
    `${typeErrorSourcePrefix}, () => { throw new TypeError(${quoteText(TYPE_ERROR_MESSAGE)}); });`,
    `${composeItOpener(TIMEOUT_TEST_NAME)}, { timeout: ${TIMEOUT_TEST_MILLISECONDS} }, (testContext) => new Promise(() => { ${KEEP_ALIVE_SOURCE} }));`,
    `${composeItOpener(PRIMITIVE_TEST_NAME)}, () => { throw ${quoteText(PRIMITIVE_MESSAGE)}; });`,
    `${composeItOpener(NULL_TEST_NAME)}, () => { throw null; });`,
  ],
  [QUIET_FILE]: [
    FIXTURE_SUITE_IMPORT,
    EMPTY_TEXT,
    `${composeDescribeOpener(QUIET_PARENT_NAME)}, () => {`,
    indentFixtureLine(BLOCK_DEPTH, `${composeItOpener(QUIET_CHILD_NAME)}, () => { throw new Error('child broke'); });`),
    FIXTURE_BLOCK_END,
    `${composeItOpener(QUIET_TIMEOUT_TEST_NAME)}, { timeout: ${QUIET_TIMEOUT_MILLISECONDS} }, async (testContext) => {`,
    indentFixtureLine(BLOCK_DEPTH, `${KEEP_ALIVE_SOURCE} await testContext.test('child', () => new Promise(() => {}));`),
    FIXTURE_BLOCK_END,
    "it('skipped', { skip: true }, () => {});",
    `it('todo throws', { todo: true }, () => { throw new Error(${quoteText(TODO_ERROR)}); });`,
    "it('todo passes', { todo: true }, () => {});",
    `it('skips then throws', (testContext) => { testContext.skip(); throw new Error(${quoteText(SKIPPED_ERROR)}); });`,
    FIXTURE_PASSING_TEST,
  ],
  [BROKEN_IMPORT_FILE]: [`import { missing } from ${quoteText(RELATIVE_MODULE_PREFIX + MISSING_MODULE_FILE)};`, 'missing();'],
  [SYNTAX_ERROR_FILE]: [FIXTURE_TEST_IMPORT, EMPTY_TEXT, "it('never runs', () => {", indentFixtureLine(BLOCK_DEPTH, 'foo('), FIXTURE_BLOCK_END],
  [NOISY_FILE]: [
    FIXTURE_TEST_IMPORT,
    EMPTY_TEXT,
    "process.stderr.write('Warning: noise from the file\\n');",
    `${composeItOpener(NOISY_TEST_NAME)}, () => { throw new Error(${quoteText(NOISY_MESSAGE)}); });`,
  ],
  [VALUES_FILE]: [
    FIXTURE_TEST_IMPORT,
    FIXTURE_ASSERT_IMPORT,
    EMPTY_TEXT,
    `const circular = ${circularNameObjectText};`,
    `circular.${CIRCULAR_SELF_KEY} = circular;`,
    EMPTY_TEXT,
    `${composeItOpener(BIGINT_TEST_NAME)}, () => assert.equal(${BIGINT_VALUES.actual}${BIGINT_SUFFIX}, ${BIGINT_VALUES.expected}${BIGINT_SUFFIX}));`,
    `${composeItOpener(CIRCULAR_TEST_NAME)}, () => assert.deepEqual(circular, ${circularNameObjectText}));`,
    `${composeItOpener(LONG_STRING_TEST_NAME)}, () => assert.equal(${quoteText(REPEAT_CHARACTER)}.repeat(${LONG_STRING_SIZE}), ${quoteText(SHORT_VALUE_TEXT)}));`,
  ],
  [FRAMES_FILE]: [
    FIXTURE_TEST_IMPORT,
    "import { readFileSync } from 'node:fs';",
    `import { explode } from ${quoteText(RELATIVE_MODULE_PREFIX + DEPENDENCY_FIXTURE_FILE)};`,
    `import { throwOutside } from ${quoteText(OUTSIDE_FIXTURE_FILE)};`,
    EMPTY_TEXT,
    `${composeItOpener(DEPENDENCY_TEST_NAME)}, () => {`,
    indentFixtureLine(BLOCK_DEPTH, DEPENDENCY_CALL),
    FIXTURE_BLOCK_END,
    `${composeItOpener(OUTSIDE_TEST_NAME)}, () => {`,
    indentFixtureLine(BLOCK_DEPTH, OUTSIDE_CALL),
    FIXTURE_BLOCK_END,
    `${composeItOpener(INTERNAL_TEST_NAME)}, () => {`,
    indentFixtureLine(BLOCK_DEPTH, INTERNAL_CALL),
    FIXTURE_BLOCK_END,
  ],
};
const FIXTURE_HELPERS = {
  [DEPENDENCY_FIXTURE_FILE]: ["export const explode = () => { throw new Error('from a dependency'); };"],
  [OUTSIDE_FIXTURE_FILE]: ["export const throwOutside = () => { throw new Error('from outside the project'); };"],
};
const GREEN_FIXTURE = {
  [GREEN_TEST_FILE]: [
    FIXTURE_TEST_IMPORT,
    EMPTY_TEXT,
    FIXTURE_PASSING_TEST,
    "it('notes', (testContext) => { testContext.diagnostic('Note: written by the test'); });",
  ],
};
const lateFixture = {
  [LATE_FILE]: [
    FIXTURE_TEST_IMPORT,
    EMPTY_TEXT,
    "it('ends before its work', () => {",
    indentFixtureLine(BLOCK_DEPTH, `setImmediate(() => { throw new Error(${quoteText(LATE_FAILURE_MESSAGE)}); });`),
    FIXTURE_BLOCK_END,
  ],
};

const writeProject = (directory, files) => {
  for (const [path, lines] of Object.entries(files)) {
    mkdirSync(dirname(resolve(directory, path)), { recursive: true });
    writeFileSync(resolve(directory, path), `${lines.join(LINE_BREAK)}${LINE_BREAK}`);
  }
};

// A fresh empty environment per spawn: a coverage run writes NODE_V8_COVERAGE into the object it is handed.
const createChildEnvironment = () => ({});
const makeTemporaryRoot = () => realpathSync(mkdtempSync(join(tmpdir(), TEMP_PREFIX)));
const removeTemporaryRoot = (root) => rmSync(root, { recursive: true, force: true });
const runInTemporaryWorkingDirectory = async (runInDirectory) => {
  const originalDirectory = process.cwd();
  const root = makeTemporaryRoot();
  try {
    process.chdir(root);
    return await runInDirectory(root);
  } finally {
    process.chdir(originalDirectory);
    removeTemporaryRoot(root);
  }
};
const splitReportLines = (reportText) => reportText.replace(trailingLineBreakPattern, EMPTY_TEXT).split(LINE_BREAK);
const runNodeTests = (directory, { files, flags = EMPTY_LIST }) => {
  const argumentsList = [TEST_FLAG, ...flags, REPORTER_FLAG_PREFIX + reporterUrl, STDOUT_DESTINATION, ...files];
  const outcome = spawnSync(process.execPath, argumentsList, {
    cwd: directory, env: createChildEnvironment(), encoding: TEXT_ENCODING, timeout: NESTED_RUN_TIMEOUT_MILLISECONDS, killSignal: NESTED_RUN_KILL_SIGNAL,
  });
  assert.ifError(outcome.error);
  const lines = splitReportLines(outcome.stdout);
  assert.ok(Number(totalLinePattern.exec(lines.at(LAST_REPORT_LINE_INDEX))?.[FIRST_CAPTURE_INDEX]) > EMPTY_COUNT, NESTED_RUN_TESTS_MESSAGE);
  return { status: outcome.status, lines };
};
const runFixture = (files, flags = EMPTY_LIST) => {
  const root = makeTemporaryRoot();
  const directory = join(root, PROJECT_NAME);
  try {
    writeProject(directory, { ...FIXTURE_HELPERS, ...files });
    return runNodeTests(directory, { files: Object.keys(files), flags });
  } finally {
    removeTemporaryRoot(root);
  }
};
const runRed = (files) => runFixture(Object.fromEntries(files.map((file) => [file, redFixture[file]])));
const supportsIsolationFlag = () => {
  const outcome = spawnSync(process.execPath, [ISOLATION_FLAG, ...EVAL_ARGUMENTS], {
    env: createChildEnvironment(), timeout: NESTED_RUN_TIMEOUT_MILLISECONDS, killSignal: NESTED_RUN_KILL_SIGNAL,
  });
  assert.ifError(outcome.error);
  return outcome.status === EXIT_SUCCESS;
};
const isolationFlagSupported = supportsIsolationFlag();

const collectBlocks = (lines) => lines.reduce((blocks, line) => {
  if (line.startsWith(FAILURE_PREFIX)) return [...blocks, [line]];
  return line.startsWith(DETAIL_PREFIX) && blocks.length ? [...blocks.slice(FIRST_BLOCK_INDEX, LAST_BLOCK_INDEX), [...blocks.at(LAST_BLOCK_INDEX), line]] : blocks;
}, []);
const findBlock = (lines, head) => collectBlocks(lines).find(([first]) => (typeof head === STRING_TYPE ? first === head : head.test(first)))
  ?? assert.fail(`no block headed ${head}`);

const resolveInWorkingDirectory = (file) => join(process.cwd(), file);
const driveFile = resolveInWorkingDirectory(DRIVE_FILE);
const makeCountDiagnosticEvents = (counts = GREEN_COUNTS) => Object.entries(counts).map(([name, count]) => ({ type: TEST_DIAGNOSTIC, data: { nesting: TOP_LEVEL, message: composeCountText(name, count) } }));
const makeOwnDiagnostic = (message) => ({ type: TEST_DIAGNOSTIC, data: { file: driveFile, line: DRIVE_LINE, nesting: TOP_LEVEL, message } });
const makeOwnNoteDiagnostic = () => makeOwnDiagnostic(OWN_NOTE);
const makeSummary = (success, file) => ({ type: TEST_SUMMARY, data: { file, success, counts: {} } });
const makeClosingEvents = (success) => [...makeCountDiagnosticEvents(), makeSummary(success)];
const timeCases = [
  { name: 'green with closing summary', closingCountValues: GREEN_COUNTS, closingSummaryEvents: [makeSummary(true)], expectedDiagnosticLines: [] },
  { name: 'red with closing summary', closingCountValues: RED_COUNTS, closingSummaryEvents: [makeSummary(false)], expectedDiagnosticLines: [OWN_DIAGNOSTIC_LINE] },
  { name: 'green without closing summary', closingCountValues: GREEN_COUNTS, closingSummaryEvents: [], expectedDiagnosticLines: [] },
  { name: 'red without closing summary', closingCountValues: RED_COUNTS, closingSummaryEvents: [], expectedDiagnosticLines: [OWN_DIAGNOSTIC_LINE] },
];
const makeFailure = (cause, overrides = {}) => ({ type: TEST_FAILURE, data: { name: DRIVE_TEST_NAME, nesting: TOP_LEVEL, file: driveFile, line: DRIVE_LINE, details: { error: { failureType: FAILURE_TYPE, cause } }, ...overrides } });
const makeStackFailure = ({ stack, message = FRAME_MESSAGE }, overrides = {}) => makeFailure({ name: ERROR_NAME, message, stack }, overrides);
const makeNamelessFrameFailure = (file) => makeStackFailure({ stack: composeStackFrame(file) }, { file });
const isCodeLine = (line) => line.startsWith(FRAME_PREFIX);
const findCodeLine = (lines) => lines.find(isCodeLine);
const writeFrameFile = (root, source) => {
  const file = join(root, FRAME_FILE);
  writeFileSync(file, source);
  return file;
};
const makeUnreadableError = () => Object.defineProperties(new Error(), {
  message: { get: () => { throw new Error(MESSAGE_READ_ERROR); } },
  toString: { value: () => { throw new Error(STRING_READ_ERROR); } },
  [Symbol.toPrimitive]: { value: () => { throw new Error(PRIMITIVE_READ_ERROR); } },
});

const throwAfter = async function* (events, streamError) {
  yield* events;
  throw streamError;
};
const streamEvents = async function* (source) {
  yield* source;
};
const collectReport = async (reporter, source) => {
  const exitCode = process.exitCode;
  const chunks = [];
  for await (const chunk of reporter(streamEvents(source))) chunks.push(chunk);
  assert.equal(process.exitCode, exitCode, REPORTER_EXIT_CODE_MESSAGE);
  return splitReportLines(chunks.join(EMPTY_TEXT));
};
const findReportedCodeLine = async (reporter, stack) => findCodeLine(await collectReport(reporter, [makeStackFailure({ stack })]));
const isRenderErrorLine = (line) => line.startsWith(renderErrorPrefix)
  && line.endsWith(CLOSING_PARENTHESIS) && line.length > renderErrorPrefix.length + CLOSING_PARENTHESIS.length;
const assertTailLine = (lines) => assert.match(lines.at(PENULTIMATE_LINE_INDEX) ?? EMPTY_TEXT, tailForm);
const assertTimeLines = (lines) => {
  assert.match(lines.at(ANTE_PENULTIMATE_LINE_INDEX) ?? EMPTY_TEXT, slowestForm);
  assertTailLine(lines);
};
const describePrintedLength = (printedText) => `printed length ${printedText.length}`;
const assertBoundedText = (printedText, cap) => assert.ok(printedText.length <= cap, `${describePrintedLength(printedText)}, cap ${cap}`);
const assertFormatterMark = (printedText, mark) => {
  assertBoundedText(printedText, VALUE_CAP);
  assert.ok(mark.test(printedText), `formatter mark missing: ${describePrintedLength(printedText)}`);
};
const assertThreeTimeLines = (lines) => {
  assert.equal(lines.length, TIME_AND_TOTALS_LINE_COUNT);
  assertTimeLines(lines);
};
const assertTotalLine = (lines, totalLine) => assert.equal(lines.at(LAST_REPORT_LINE_INDEX), totalLine);
const assertGreenVerdict = ({ status, lines }, totalLine) => {
  assert.equal(status, EXIT_SUCCESS);
  assertTotalLine(lines, totalLine);
};
const assertGreenRun = (outcome, totalLine) => {
  assertGreenVerdict(outcome, totalLine);
  assertThreeTimeLines(outcome.lines);
};
const assertSharedRunLineCount = (lines, { withoutTimes, withTimes }) => {
  assert.ok([withoutTimes, withTimes].includes(lines.length), `line count ${lines.length}`);
  if (lines.length === withTimes) assertTimeLines(lines);
};
const assertSharedGreenRun = (outcome) => {
  assertGreenVerdict(outcome, greenFixtureTotalLine);
  assertSharedRunLineCount(outcome.lines, GREEN_SHARED_LINE_COUNTS);
};
const makeFileSummary = (file, duration) => ({ type: TEST_SUMMARY, data: { file: resolveInWorkingDirectory(file), success: true, duration_ms: duration } });
const readTimedFileEvents = (timedFiles) => timedFiles.map(({ event }) => event);
const makeTimedFiles = () => TIMED_SECONDS_PARTS.map(([wholeSeconds, tenths], index) => {
  const fileOrdinal = index + FIRST_ORDINAL;
  const file = composeNumberedFile(TIMED_FILE_PREFIX, fileOrdinal);
  const duration = fileOrdinal * DURATION_STEP;
  return { event: makeFileSummary(file, duration), label: composeFileTimeLabel(file, composeSecondsLabel(wholeSeconds, tenths)) };
});
const makeValuedFailure = (ownValues, inheritedValues = {}) => makeFailure(
  Object.assign(Object.create(inheritedValues), { name: ASSERTION_ERROR_NAME, message: DIFFER_MESSAGE }, ownValues),
);
const makeMessageFailure = (message) => makeFailure({ name: ERROR_NAME, message });
const makeLargeText = () => REPEAT_CHARACTER.repeat(LARGE_SIZE);
const makeIndexes = (count) => [...Array(count).keys()];
const makeDiagnosticEvents = (count) => makeIndexes(count).map((index) => makeOwnDiagnostic(composeNoteText(index)));
const makeThrowingCauseFailure = (error) => makeFailure({ get message() { throw error; } });
const makeStderr = (message, file) => ({ type: TEST_STDERR, data: { file, message } });
const makeLoadFailure = (overrides = {}) => makeFailure(TEST_FAILED, { name: LOAD_FILE, file: resolveInWorkingDirectory(LOAD_FILE), line: LOAD_LINE, ...overrides });
const makeOuterStartEvent = () => ({ type: TEST_START, data: { name: OUTER_TEST_NAME, nesting: TOP_LEVEL, file: resolveInWorkingDirectory(LOAD_FILE) } });
const readPrintedValue = (line, prefix) => {
  assert.ok(typeof line === STRING_TYPE, `missing ${prefix} line`);
  assert.ok(line.startsWith(prefix), `missing ${prefix}: ${describePrintedLength(line)}`);
  return line.slice(prefix.length);
};
const assertPrintedValueMark = (lines, { lineIndex, prefix, mark }) => assertFormatterMark(readPrintedValue(lines[lineIndex], prefix), mark);
const assertUnknownTotalLine = (lines) => assertTotalLine(lines, unknownTotalLine);
const assertDiagnosticLimit = (lines, count) => {
  const droppedDiagnosticMatch = droppedDiagnosticPattern.exec(lines.at(PENULTIMATE_LINE_INDEX));
  assert.ok(droppedDiagnosticMatch, `no dropped-diagnostics line among ${lines.length} lines`);
  const keptDiagnosticLines = lines.slice(FIRST_REPORT_LINE_INDEX, PENULTIMATE_LINE_INDEX);
  assert.ok(keptDiagnosticLines.length > EMPTY_COUNT && keptDiagnosticLines.length < count, `kept ${keptDiagnosticLines.length} diagnostics`);
  assert.equal(keptDiagnosticLines.length + Number(droppedDiagnosticMatch[FIRST_CAPTURE_INDEX]), count);
  for (const [index, line] of keptDiagnosticLines.entries()) assert.equal(line, DIAGNOSTIC_PREFIX + composeNoteText(index));
  assertUnknownTotalLine(lines);
  return keptDiagnosticLines.length;
};

const reporterModeCases = [
  { name: FACTORY_MODE, makeReporter: ({ createReporter }) => {
    assert.equal(typeof createReporter, CALLABLE_TYPE);
    return createReporter({ allFiles: true });
  } },
  { name: QUERY_MODE, makeReporter: async () => (await importAllFilesReporter()).default },
];
const reporterErrorCases = [
  { name: 'render failure', prefix: renderErrorPrefix, head: GETTER_ERROR_HEAD,
    makeSource: (error, events = EMPTY_LIST) => [makeThrowingCauseFailure(error), ...events] },
  { name: 'stream error', prefix: streamErrorPrefix, head: STREAM_ERROR_HEAD, makeSource: (error, events = EMPTY_LIST) => throwAfter(events, error) },
];
const STDERR_FIRST_CHUNK = STDERR_HEAD + LINE_BREAK;
const STDERR_FINAL_CHUNK = LINE_BREAK + DROPPED_ERROR;
const stderrBoundCases = [
  { name: 'one large chunk', makeChunks: () => [STDERR_FIRST_CHUNK + REPEAT_CHARACTER.repeat(STDERR_CHUNK_LENGTH) + STDERR_FINAL_CHUNK] },
  { name: 'a stream of small chunks', makeChunks: () => [
    STDERR_FIRST_CHUNK, ...Array.from({ length: STDERR_CHUNK_LENGTH }, () => REPEAT_CHARACTER), STDERR_FINAL_CHUNK,
  ] },
];

describe('spec:test-reporter/S1 an assertion failure in a nested suite prints its block', () => {
  it('the file and line, the path through both suites, the cause, expected and actual, and the code line', async () => {
    await importReporter();
    const nestedBlock = findBlock(runRed([NESTED_FILE]).lines, expectedNestedHead);
    assert.deepEqual(nestedBlock.slice(HEAD_LINE_INDEX, expectedNestedLines.length), expectedNestedLines);
    assert.match(nestedBlock.at(LAST_FAILURE_LINE_INDEX) ?? EMPTY_TEXT, nestedSourcePattern);
    assert.equal(nestedBlock.length, NESTED_FAILURE_BLOCK_LINE_COUNT, nestedBlock.join(LINE_BREAK));
  });
});

describe('spec:test-reporter/S2 the cause line of each failure kind', () => {
  it('a TypeError, a timeout, a thrown string and a thrown null', async () => {
    await importReporter();
    const { lines } = runRed([KINDS_FILE]);
    const typeErrorBlock = findBlock(lines, typeErrorHead);
    assert.equal(typeErrorBlock[CAUSE_LINE_INDEX], TYPE_ERROR_LINE);
    assert.deepEqual(typeErrorBlock.filter((line) => valuesPattern.test(line)), [], NO_VALUE_LINES_MESSAGE);
    assert.match(typeErrorBlock[CODE_WITHOUT_VALUES_LINE_INDEX] ?? EMPTY_TEXT, typeErrorFramePattern);
    assert.match(findBlock(lines, timeoutHead)[CAUSE_LINE_INDEX] ?? EMPTY_TEXT, timeoutLinePattern);
    assert.deepEqual(findBlock(lines, primitiveFailureBlock[HEAD_LINE_INDEX]), primitiveFailureBlock);
    assert.equal(findBlock(lines, nullHead)[CAUSE_LINE_INDEX], NULL_CAUSE_LINE);
  });
});

describe('spec:test-reporter/S3 what prints no block, and the exit codes', () => {
  it('a subtestsFailed parent, a cancelledByParent child, skipped and todo tests print nothing; the red run exits 1', async () => {
    await importReporter();
    const { status, lines } = runRed([QUIET_FILE]);
    assert.equal(status, EXIT_FAILURE);
    const blocks = collectBlocks(lines);
    const heads = blocks.map(([head]) => head);
    assert.deepEqual(heads, quietHeads);
    for (const word of SUPPRESSED_WORDS) {
      assert.deepEqual(lines.filter((line) => line.includes(word)), [], SUPPRESSED_WORD_MESSAGE_PREFIX + word);
    }
    const blockLines = blocks.flat();
    assert.deepEqual(lines.slice(FIRST_REPORT_LINE_INDEX, blockLines.length), blockLines);
    assertThreeTimeLines(lines.slice(blockLines.length));
  });

  it('a green run prints the slowest line, after-the-last-file line and totals alone and exits 0', async () => {
    await importReporter();
    assertGreenRun(runFixture(GREEN_FIXTURE), greenFixtureTotalLine);
  });

  it('a green run under shared isolation prints its shared lines alone and exits 0', async (testContext) => {
    await importReporter();
    if (!isolationFlagSupported) return testContext.skip(UNSUPPORTED_ISOLATION);
    assertSharedGreenRun(runFixture(GREEN_FIXTURE, [ISOLATION_FLAG]));
  });
});

describe('spec:test-reporter/S4 a file that fails to load prints the error head of its own standard error', () => {
  it('a missing import and a syntax error, each a file-level block; a top-level failure prints no stderr line', async () => {
    await importReporter();
    const { lines } = runRed([BROKEN_IMPORT_FILE, SYNTAX_ERROR_FILE, NOISY_FILE]);
    const missingImportBlock = findBlock(lines, missingImportHeadPattern);
    assert.equal(missingImportBlock[CAUSE_LINE_INDEX], LOAD_CAUSE_LINE);
    assert.match(missingImportBlock.at(LAST_FAILURE_LINE_INDEX), missingImportErrorPattern);
    const syntaxErrorBlock = findBlock(lines, syntaxErrorHeadPattern);
    assert.match(syntaxErrorBlock.at(LAST_FAILURE_LINE_INDEX), syntaxErrorLinePattern);
    for (const blockLines of [missingImportBlock, syntaxErrorBlock]) assert.equal(blockLines.filter(isStderrLine).length, STDERR_LINES_PER_BLOCK);
    const topLevelBlock = findBlock(lines, noisyHead);
    assert.equal(topLevelBlock[CAUSE_LINE_INDEX], NOISY_CAUSE_LINE);
    assert.deepEqual(topLevelBlock.filter(isStderrLine), [], NO_FILE_FAILURE_MESSAGE);
  });

  it("driven directly: FATAL ERROR takes precedence over its own file's identifier error head, else the first non-blank line, else no line", async () => {
    const { default: reporter } = await importReporter();
    for (const { name, chunks, expectedLines, nesting, failureName, head } of stderrChunkCases) {
      const events = [makeOuterStartEvent(), ...chunks.map(({ message, file }) => makeStderr(message, file)), makeLoadFailure({ nesting, name: failureName })];
      assert.deepEqual(await collectReport(reporter, events), [head, LOAD_CAUSE_LINE, ...expectedLines, unknownTotalLine], name);
    }
  });
});

describe('spec:test-reporter/S5 values the plain printer cannot print', () => {
  it('a BigInt, a circular object and a value longer than the cap each print one line', async () => {
    await importReporter();
    const { lines } = runRed([VALUES_FILE]);
    assert.deepEqual(findBlock(lines, bigintHead).slice(FIRST_VALUE_LINE_INDEX, AFTER_VALUE_LINE_INDEX), bigintLines);
    const circularBlock = findBlock(lines, circularHead);
    assert.equal(circularBlock[FIRST_VALUE_LINE_INDEX], circularExpectedLine);
    assert.match(circularBlock[SECOND_VALUE_LINE_INDEX] ?? EMPTY_TEXT, circularReferencePattern);
    const longValueBlock = findBlock(lines, longStringHead);
    assert.equal(longValueBlock[FIRST_VALUE_LINE_INDEX], shortExpectedLine);
    const printedActual = readPrintedValue(longValueBlock[SECOND_VALUE_LINE_INDEX], ACTUAL_PREFIX);
    assertFormatterMark(printedActual, formatterMark);
    assert.ok(printedActual.startsWith(STRING_HEAD), describePrintedLength(printedActual));
  });

  it('driven directly: a cause owning both values prints both exact lines; one owned, or both inherited, prints neither', async () => {
    const { default: reporter } = await importReporter();
    assert.deepEqual(await collectReport(reporter, [makeValuedFailure(BIGINT_VALUES)]), [...driveAssertionLines, ...bigintLines, unknownTotalLine]);
    assert.deepEqual(await collectReport(reporter, [makeValuedFailure({ expected: makeCircularNameObject(), actual: makeCircularObject() })]),
      [...driveAssertionLines, circularExpectedLine, circularActualLine, unknownTotalLine]);
    const manyKeyObject = Object.fromEntries(makeIndexes(OBJECT_KEY_COUNT).map((index) => [OBJECT_KEY_PREFIX + index, index]));
    const longValueReport = await collectReport(reporter, [makeValuedFailure({ expected: manyKeyObject, actual: SHORT_VALUE_TEXT })]);
    assert.deepEqual(longValueReport.slice(FIRST_REPORT_LINE_INDEX, driveAssertionLines.length), driveAssertionLines);
    assert.equal(longValueReport.length, VALUE_FAILURE_REPORT_LINE_COUNT);
    assertUnknownTotalLine(longValueReport);
    const printedExpected = readPrintedValue(longValueReport[FIRST_VALUE_LINE_INDEX], EXPECTED_PREFIX);
    assert.equal(printedExpected.length, VALUE_CAP + ELLIPSIS.length);
    assert.ok(printedExpected.endsWith(ELLIPSIS), describePrintedLength(printedExpected));
    assert.equal(longValueReport[SECOND_VALUE_LINE_INDEX], shortActualLine);
    const incompleteExpectedLines = [...driveAssertionLines, unknownTotalLine];
    for (const { ownValues, inheritedValues } of incompleteValueCases) {
      assert.deepEqual(await collectReport(reporter, [makeValuedFailure(ownValues, inheritedValues)]), incompleteExpectedLines);
    }
  });
});

describe('spec:test-reporter/S6 malformed events and a failing stream never throw', () => {
  it('a null event and an event with no data print at most one reporter line each, and the next event is read', async () => {
    const { default: reporter } = await importReporter();
    for (const malformedEvent of MALFORMED_EVENTS) {
      const lines = await collectReport(reporter, [malformedEvent, ...makeCountDiagnosticEvents()]);
      assertTotalLine(lines, greenTotalLine);
      assert.ok(lines.length <= REPORTER_ERROR_REPORT_LINE_COUNT && lines.slice(FIRST_REPORT_LINE_INDEX, LAST_REPORT_LINE_INDEX).every(isRenderErrorLine), lines.join(LINE_BREAK));
    }
  });

  for (const { name, prefix, head, makeSource } of reporterErrorCases) {
    it(`a ${name} prints one reporter line naming its first line, then the totals; an unreadable error its fallback`, async () => {
      const { default: reporter } = await importReporter();
      assert.deepEqual(await collectReport(reporter, makeSource(new Error(composeTwoLineMessage(head)), makeCountDiagnosticEvents())),
        [composeReporterErrorLine(prefix, head), greenTotalLine]);
      assert.deepEqual(await collectReport(reporter, makeSource(makeUnreadableError())), [composeReporterErrorLine(prefix, UNREADABLE_ERROR_FALLBACK), unknownTotalLine]);
    });
  }
});

describe('spec:test-reporter/S7 the totals come from the closing diagnostics that carry no file', () => {
  it("a test's own diagnostic with a file never moves them, and a missing count prints a question mark", async () => {
    const { default: reporter } = await importReporter();
    assert.deepEqual(await collectReport(reporter, [makeOwnDiagnostic(foreignTestCountText), ...makeCountDiagnosticEvents(MISSING_TODO_COUNTS), makeOwnDiagnostic(foreignFailCountText)]),
      [missingTodoTotalLine]);
  });
});

describe('spec:test-reporter/S8 the code line is the first frame inside the working directory', () => {
  it('real frames under node_modules, outside the project and in node internals are skipped', async () => {
    await importReporter();
    const { lines } = runRed([FRAMES_FILE]);
    for (const [head, codePattern] of frameSkipCases) {
      assert.deepEqual(findBlock(lines, head).filter(isCodeLine).map((line) => codePattern.test(line)), [true], head);
    }
  });

  it('an unreadable source prints the location alone; no qualifying frame prints no code line', async () => {
    const { default: reporter } = await importReporter();
    const workingDirectory = process.cwd();
    const missingSource = join(...UNREADABLE_SOURCE_SEGMENTS);
    const makeCauseFailure = (message, frames) => makeStackFailure({ message, stack: [ERROR_HEAD_PREFIX + message, ...frames].join(LINE_BREAK) });
    const excludedFrames = [
      nodeInternalFrame,
      composeNamedFrame(DEPENDENCY_FRAME_NAME, composeLocation(resolveInWorkingDirectory(DEPENDENCY_SOURCE), dependencyPosition)),
      composeNamedFrame(OUTSIDE_FRAME_NAME, composeLocation(join(dirname(workingDirectory), OUTSIDE_SOURCE), outsidePosition)),
      composeNamedFrame(SIBLING_FRAME_NAME, composeLocation(join(workingDirectory + SIBLING_SUFFIX, SIBLING_SOURCE), siblingPosition)),
      relativeFrame,
    ];
    assert.deepEqual(await collectReport(reporter, [makeCauseFailure(DEEP_MESSAGE, [...excludedFrames, composeNamedFrame(TEST_CONTEXT_FRAME_NAME, composeLocation(pathToFileURL(resolveInWorkingDirectory(missingSource)).href, missingSourcePosition))])]),
      [driveHead, CAUSE_PREFIX + DEEP_MESSAGE, composeFrame(missingSource, { position: missingSourcePosition }), unknownTotalLine]);
    assert.deepEqual(await collectReport(reporter, [makeCauseFailure(SHALLOW_MESSAGE, excludedFrames)]), [driveHead, CAUSE_PREFIX + SHALLOW_MESSAGE, unknownTotalLine]);
  });

  for (const { prefix, file } of FRAME_CASES) {
    it(`a nameless frame with prefix ${JSON.stringify(prefix.trim())} in ${file} wins over a later frame`, async () => {
      const { default: reporter } = await importReporter();
      const stack = [composeFrame(resolveInWorkingDirectory(file), { prefix }), composeStackFrame(driveFile)].join(LINE_BREAK);
      assert.equal(await findReportedCodeLine(reporter, stack), composeFrame(file));
    });
  }

  it('a changed working directory after the reporter starts moves neither head nor code line', async () => {
    const { default: reporter } = await importReporter();
    await runInTemporaryWorkingDirectory(async (root) => {
      const changedDirectory = join(root, PROJECT_NAME);
      mkdirSync(changedDirectory);
      const file = writeFrameFile(root, FRAME_SOURCE);
      const directoryChangeEvents = (async function* () {
        yield makeOwnDiagnostic(BEFORE_DIRECTORY_CHANGE);
        process.chdir(changedDirectory);
        yield makeNamelessFrameFailure(file);
      })();
      const lines = await collectReport(reporter, directoryChangeEvents);
      assert.equal(lines[HEAD_LINE_INDEX], composeDriveHead(FRAME_FILE));
      assert.equal(findCodeLine(lines), composeFrame(FRAME_FILE) + SOURCE_GAP + FRAME_SOURCE);
    });
  });
});

describe('spec:test-reporter/S10 a red run never reads green', () => {
  it('a test whose asynchronous work throws after it ended prints the diagnostic line and exits 1, under each isolation', async (testContext) => {
    await importReporter();
    const isolatedOutcome = runFixture(lateFixture);
    assert.equal(isolatedOutcome.status, EXIT_FAILURE, isolatedOutcome.lines.join(LINE_BREAK));
    const diagnosticIndex = isolatedOutcome.lines.findIndex((line) => lateDiagnosticPattern.test(line));
    assert.ok(diagnosticIndex !== NOT_FOUND_INDEX, isolatedOutcome.lines.join(LINE_BREAK));
    if (!isolationFlagSupported) return testContext.skip(UNSUPPORTED_ISOLATION);
    const sharedOutcome = runFixture(lateFixture, [ISOLATION_FLAG]);
    assert.equal(sharedOutcome.status, EXIT_FAILURE, sharedOutcome.lines.join(LINE_BREAK));
    assertSharedRunLineCount(sharedOutcome.lines, RED_SHARED_LINE_COUNTS);
    assert.match(sharedOutcome.lines[DIAGNOSTIC_LINE_INDEX], lateDiagnosticPattern);
  });

  it("a failing closing summary, or failing counts with none, prints a test's own diagnostic line", async () => {
    const { default: reporter } = await importReporter();
    const diagnosticVerdictCases = [
      { events: makeClosingEvents(false), expectedTotalLine: greenTotalLine },
      ...RED_COUNT_CASES.map((redCounts) => ({ events: makeCountDiagnosticEvents(redCounts), expectedTotalLine: composeTotals(redCounts) })),
    ];
    for (const { events, expectedTotalLine } of diagnosticVerdictCases) assert.deepEqual(await collectReport(reporter, [makeOwnNoteDiagnostic(), ...events]), [OWN_DIAGNOSTIC_LINE, expectedTotalLine]);
  });

  it('a failing summary with no failure event prints the no-failure line; a green verdict prints the totals alone', async () => {
    const { default: reporter } = await importReporter();
    const failedSummaryEvents = makeClosingEvents(false);
    const noFailureLines = [NO_FAILURE_LINE, greenTotalLine];
    const todoFailure = makeFailure(new Error(TODO_ERROR), { todo: true });
    const closingCountDiagnosticEvents = makeCountDiagnosticEvents();
    const greenTotalLines = [greenTotalLine];
    const verdictCases = [
      { events: failedSummaryEvents, expectedLines: noFailureLines },
      { events: [todoFailure, ...failedSummaryEvents], expectedLines: noFailureLines },
      { events: [makeOwnNoteDiagnostic(), ...closingCountDiagnosticEvents], expectedLines: greenTotalLines },
      { events: [makeOwnNoteDiagnostic(), makeSummary(false, driveFile), ...makeClosingEvents(true)], expectedLines: greenTotalLines },
      { events: [makeOwnNoteDiagnostic(), ...makeCountDiagnosticEvents(RED_COUNTS), makeSummary(true)], expectedLines: [redTotalLine] },
    ];
    for (const { events, expectedLines } of verdictCases) assert.deepEqual(await collectReport(reporter, events), expectedLines);
  });
});

describe('spec:test-reporter/S11 each file\'s time', () => {
  for (const { name, closingCountValues, closingSummaryEvents, expectedDiagnosticLines } of timeCases) {
    it(`prints the ten slowest files and tail: ${name}`, async () => {
      const { default: reporter } = await importReporter();
      const timedFiles = makeTimedFiles();
      const events = [makeOwnNoteDiagnostic(), ...readTimedFileEvents(timedFiles), ...makeCountDiagnosticEvents(closingCountValues),
        ...closingSummaryEvents];
      const lines = await collectReport(reporter, events);
      const expectedSlowestLabels = timedFiles.map(({ label }) => label).reverse().slice(FIRST_SLOWEST_LABEL_INDEX, SLOWEST_COUNT);
      assert.equal(lines.at(ANTE_PENULTIMATE_LINE_INDEX), composeSlowestLine(expectedSlowestLabels));
      assertTailLine(lines);
      assertTotalLine(lines, composeTotals(closingCountValues));
      assert.deepEqual(lines.slice(FIRST_REPORT_LINE_INDEX, ANTE_PENULTIMATE_LINE_INDEX), expectedDiagnosticLines);
    });
  }

  for (const { name, makeReporter } of reporterModeCases) {
    it(`${name} prints all twelve file lines`, async () => {
      const reporter = await makeReporter(await importReporter());
      const timedFiles = makeTimedFiles();
      const expectedFileLines = timedFiles.map(({ label }) => `${FILE_TIME_PREFIX}${label}`).reverse();
      const events = [...readTimedFileEvents(timedFiles), ...makeClosingEvents(true)];
      const lines = await collectReport(reporter, events);
      assert.deepEqual(lines.slice(FIRST_REPORT_LINE_INDEX, PENULTIMATE_LINE_INDEX), expectedFileLines);
      assertTailLine(lines);
      assertTotalLine(lines, greenTotalLine);
    });
  }

  it('zero duration counts; invalid durations add no files; no valid duration prints neither time line', async () => {
    const { default: reporter } = await importReporter();
    const invalidSummaries = invalidDurations.map((duration, index) => makeFileSummary(composeNumberedFile(INVALID_FILE_PREFIX, index), duration));
    const closingEvents = makeClosingEvents(true);
    const zeroSummary = makeFileSummary(ZERO_FILE, ZERO_DURATION);
    const lines = await collectReport(reporter, [...invalidSummaries, zeroSummary, ...closingEvents]);
    assertThreeTimeLines(lines);
    assert.equal(lines[SLOWEST_LINE_INDEX], zeroFileTime);
    assertTotalLine(lines, greenTotalLine);
    for (const events of [invalidSummaries, []]) assert.deepEqual(await collectReport(reporter, [...events, ...closingEvents]), [greenTotalLine]);
  });

  it('a real run over two fixture files prints both time lines in their forms', async () => {
    await importReporter();
    const outcome = runFixture({ ...GREEN_FIXTURE, [SECOND_GREEN_FILE]: GREEN_FIXTURE[GREEN_TEST_FILE] });
    assertGreenRun(outcome, twoFileTotalLine);
    assert.match(outcome.lines[SLOWEST_LINE_INDEX], firstGreenTimePattern);
    assert.match(outcome.lines[SLOWEST_LINE_INDEX], secondGreenTimePattern);
  });
});

describe('spec:test-reporter/S12 bounds are applied before rendering and retaining text', () => {
  it('a 10 MB string and an array far past the formatter limits carry the formatter marks within the cut', async () => {
    const { default: reporter } = await importReporter();
    const longString = makeLargeText();
    const longArray = makeIndexes(ARRAY_LENGTH);
    const lines = await collectReport(reporter, [makeValuedFailure({ expected: longString, actual: longArray })]);
    assert.equal(lines.length, VALUE_FAILURE_REPORT_LINE_COUNT);
    assertPrintedValueMark(lines, { lineIndex: FIRST_VALUE_LINE_INDEX, prefix: EXPECTED_PREFIX, mark: formatterMark });
    assertPrintedValueMark(lines, { lineIndex: SECOND_VALUE_LINE_INDEX, prefix: ACTUAL_PREFIX, mark: arrayMark });
    assertUnknownTotalLine(lines);
  });

  it('a deep object and an object with a throwing custom inspect are bounded without calling custom inspect', async () => {
    const { default: reporter } = await importReporter();
    const deepObject = Array.from({ length: NESTED_DEPTH }).reduce((child) => ({ child }), NESTED_LEAF);
    const customObject = { ...CUSTOM_READABLE_OBJECT, [customInspect]: () => { throw new Error(CUSTOM_INSPECT_ERROR); } };
    const lines = await collectReport(reporter, [makeValuedFailure({ expected: deepObject, actual: customObject })]);
    assert.equal(lines.length, VALUE_FAILURE_REPORT_LINE_COUNT);
    assertPrintedValueMark(lines, { lineIndex: FIRST_VALUE_LINE_INDEX, prefix: EXPECTED_PREFIX, mark: DEPTH_MARK });
    const printedActual = readPrintedValue(lines[SECOND_VALUE_LINE_INDEX], ACTUAL_PREFIX);
    assertBoundedText(printedActual, VALUE_CAP);
    assert.ok(printedActual.includes(customReadableField), describePrintedLength(printedActual));
    assertUnknownTotalLine(lines);
  });

  it('a 10 MB cause message is cut before its first line is read', async () => {
    const { default: reporter } = await importReporter();
    const lines = await collectReport(reporter, [makeMessageFailure(makeLargeText())]);
    assert.equal(lines.length, CAUSE_FAILURE_REPORT_LINE_COUNT);
    const message = readPrintedValue(lines[CAUSE_LINE_INDEX], CAUSE_PREFIX);
    assert.equal(message.length, VALUE_CAP);
  });

  for (const { name, prefix, makeSource } of reporterErrorCases) {
    it(`a 10 MB ${name} message prints one bounded reporter line`, async () => {
      const { default: reporter } = await importReporter();
      const error = new Error(makeLargeText());
      const lines = await collectReport(reporter, makeSource(error));
      assert.equal(lines.length, REPORTER_ERROR_REPORT_LINE_COUNT);
      const printedText = readPrintedValue(lines[REPORTER_ERROR_LINE_INDEX], prefix);
      assert.ok(printedText.endsWith(CLOSING_PARENTHESIS), describePrintedLength(printedText));
      assertBoundedText(printedText.slice(FIRST_TEXT_CHARACTER_INDEX, -CLOSING_PARENTHESIS.length), VALUE_CAP);
      assertUnknownTotalLine(lines);
    });
  }

  it('a first qualifying frame inside the stack cut prints its code line; one beyond it does not', async () => {
    const { default: reporter } = await importReporter();
    const frame = composeStackFrame(resolveInWorkingDirectory(FRAME_FILE));
    const insideStack = `${REPEAT_CHARACTER.repeat(STACK_CAP - frame.length - LINE_BREAK.length)}${LINE_BREAK}${frame}`;
    const outsideStack = `${REPEAT_CHARACTER.repeat(STACK_CAP)}${LINE_BREAK}${frame}`;
    assert.equal(await findReportedCodeLine(reporter, insideStack), composeFrame(FRAME_FILE));
    assert.equal(await findReportedCodeLine(reporter, outsideStack), undefined);
  });

  it('a source file past the byte cap prints its location alone', async () => {
    const { default: reporter } = await importReporter();
    await runInTemporaryWorkingDirectory(async (root) => {
      const file = writeFrameFile(root, `${FRAME_SOURCE}${LINE_BREAK}${makeLargeText()}`);
      const lines = await collectReport(reporter, [makeNamelessFrameFailure(file)]);
      assert.equal(findCodeLine(lines), composeFrame(FRAME_FILE));
    });
  });

  for (const { name, makeChunks } of stderrBoundCases) {
    it(`stderr retains only its head from ${name}`, async () => {
      const { default: reporter } = await importReporter();
      const lines = await collectReport(reporter, [...makeChunks().map((message) => makeStderr(message, LOAD_FILE)), makeLoadFailure()]);
      assert.equal(lines.length, STDERR_FAILURE_REPORT_LINE_COUNT);
      const printedStderr = lines[STDERR_LINE_INDEX];
      assert.ok(printedStderr === STDERR_LINE, describePrintedLength(printedStderr));
      assertUnknownTotalLine(lines);
    });
  }

  it('a red run cuts a 10 MB diagnostic before reading it', async () => {
    const { default: reporter } = await importReporter();
    const lines = await collectReport(reporter, [makeOwnDiagnostic(makeLargeText()), makeSummary(false)]);
    assert.equal(lines.length, DIAGNOSTIC_REPORT_LINE_COUNT);
    assert.equal(readPrintedValue(lines[DIAGNOSTIC_LINE_INDEX], DIAGNOSTIC_PREFIX).length, VALUE_CAP);
    assertUnknownTotalLine(lines);
  });

  it('a red stream retains a bounded diagnostic prefix and names dropped count; a green stream prints none', async () => {
    const { default: reporter } = await importReporter();
    const events = makeDiagnosticEvents(DIAGNOSTIC_COUNT);
    const lines = await collectReport(reporter, [...events, makeSummary(false)]);
    const keptCount = assertDiagnosticLimit(lines, DIAGNOSTIC_COUNT);
    const moreLines = await collectReport(reporter, [...makeDiagnosticEvents(LARGER_DIAGNOSTIC_COUNT), makeSummary(false)]);
    assert.equal(assertDiagnosticLimit(moreLines, LARGER_DIAGNOSTIC_COUNT), keptCount);
    const greenLines = await collectReport(reporter, [...events, makeSummary(true)]);
    assert.equal(greenLines.length, TOTALS_ONLY_COUNT);
    assertUnknownTotalLine(greenLines);
  });
});
