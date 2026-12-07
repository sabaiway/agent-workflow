import { closeSync, constants, fstatSync, openSync, readSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { inspect } from 'node:util';

const QUIET_FAILURE_TYPES = Object.freeze(['subtestsFailed', 'cancelledByParent']);
const FAIL_COUNT_KEY = 'fail';
const CANCELLED_COUNT_KEY = 'cancelled';
const TOTAL_KEYS = Object.freeze(['tests', 'pass', FAIL_COUNT_KEY, CANCELLED_COUNT_KEY, 'skipped', 'todo']);
const CLOSING_KEYS = Object.freeze([...TOTAL_KEYS, 'suites', 'duration_ms']);
const EVENT_START = 'test:start';
const EVENT_STDERR = 'test:stderr';
const EVENT_SUMMARY = 'test:summary';
const EVENT_DIAGNOSTIC = 'test:diagnostic';
const EVENT_FAILURE = 'test:fail';
const EXPECTED_KEY = 'expected';
const ACTUAL_KEY = 'actual';
const ERROR_HEAD = /^[A-Za-z_$][\w$]*(?: \[[\w$]+\])?: /;
const FATAL_HEAD = 'FATAL ERROR: ';
const FRAME_PREFIX = /^\s*at (?:async )?/;
const NAMED_FRAME = /^.*? \((?<location>.*)\)$/;
const FRAME_LOCATION = /^(?<file>.+):(?<line>\d+):(?<column>\d+)$/;
const TEXT_CAP = 500;
const STACK_CAP = 8192;
const STDERR_CAP = 4096;
const DIAGNOSTIC_CAP = 100;
const SOURCE_BYTE_CAP = 1024 * 1024;
const INSPECT_STRING_CAP = 400;
const INSPECT_ARRAY_CAP = 50;
const INSPECT_DEPTH_CAP = 4;
const SLOWEST_COUNT = 10;
const MILLISECONDS_PER_SECOND = 1000;
const SECOND_DECIMAL_COUNT = 1;
const EMPTY_TEXT = '';
const EMPTY_COUNT = 0;
const MINIMUM_DURATION = 0;
const FIRST_LINE_LIMIT = 1;
const LINE_NUMBER_BASE = 1;
const ONE_DIAGNOSTIC = 1;
const FIRST_INDEX = 0;
const LINE_ENDING_PATTERN = /\r?\n/;
const WRAPPED_LINE_PATTERN = /\n\s*/g;
const TOP_LEVEL = 0;
const LINE_BREAK = '\n';
const SPACE = ' ';
const DETAIL_INDENT = '  ';
const SOURCE_GAP = '  ';
const FIELD_SEPARATOR = ': ';
const PATH_SEPARATOR = ' > ';
const SUMMARY_SEPARATOR = ' · ';
const UNKNOWN = '?';
const ELLIPSIS = '…';
const OBJECT_TYPE = 'object';
const STRING_TYPE = 'string';
const FILE_URL_PREFIX = 'file:';
const PARENT_DIRECTORY = '..';
const DEPENDENCY_DIRECTORY = 'node_modules';
const FRAME_WORD = 'at ';
const SOURCE_ENCODING = 'utf8';
const TEXT_COPY_ENCODING = 'utf16le';
const ALL_FILES_QUERY = '?all-files';
const FAILURE_PREFIX = 'FAIL ';
const EXPECTED_PREFIX = 'expected: ';
const ACTUAL_PREFIX = 'actual:   ';
const STDERR_PREFIX = 'stderr: ';
const DIAGNOSTIC_PREFIX = 'diagnostic: ';
const FILE_TIME_PREFIX = 'file: ';
const SLOWEST_PREFIX = 'slowest: ';
const TAIL_PREFIX = 'after the last file: ';
const REPORTER_PREFIX = 'reporter: ';
const RENDER_ERROR_PREFIX = REPORTER_PREFIX + 'an event could not be rendered';
const STREAM_ERROR_PREFIX = REPORTER_PREFIX + 'the event stream ended with an error';
const UNREADABLE_ERROR = 'an unreadable error';
const NO_FAILURE_LINE = REPORTER_PREFIX + 'the run failed and no test reported a failure' + LINE_BREAK;
const DROPPED_DIAGNOSTIC_SUFFIX = ' more diagnostics were dropped';
const MALFORMED_EVENT = 'expected a test runner event object';
const MISSING_EVENT_DETAIL = 'expected details for event ';
const INSPECT_OPTIONS = Object.freeze({
  maxStringLength: INSPECT_STRING_CAP,
  maxArrayLength: INSPECT_ARRAY_CAP,
  depth: INSPECT_DEPTH_CAP,
  customInspect: false,
});
const sourceOpenMode = constants.O_RDONLY | constants.O_NONBLOCK;

const isObject = (candidate) => typeof candidate === OBJECT_TYPE && candidate !== null;
const cutText = (message, limit) => {
  const text = String(message ?? EMPTY_TEXT);
  if (text.length <= limit) return text;
  // A retained string slice can otherwise keep the entire original string alive.
  return Buffer.from(text.slice(FIRST_INDEX, limit), TEXT_COPY_ENCODING).toString(TEXT_COPY_ENCODING);
};
const readFirstLine = (text) => text.split(LINE_BREAK, FIRST_LINE_LIMIT)[FIRST_INDEX];
const readMessage = (message) => readFirstLine(cutText(message, TEXT_CAP));
const resolveFile = (file, directory) => {
  const location = String(file ?? EMPTY_TEXT);
  return resolve(directory, location.startsWith(FILE_URL_PREFIX) ? fileURLToPath(location) : location);
};
const showFile = (file, directory) => file == null ? UNKNOWN : relative(directory, resolveFile(file, directory));

const readErrorLine = (error) => {
  try {
    return readMessage(isObject(error) ? error.message ?? String(error) : error);
  } catch {
    return UNREADABLE_ERROR;
  }
};

const showAssertion = (operand) => {
  const text = inspect(operand, { ...INSPECT_OPTIONS, breakLength: Infinity }).replace(WRAPPED_LINE_PATTERN, SPACE);
  return text.length > TEXT_CAP ? text.slice(FIRST_INDEX, TEXT_CAP) + ELLIPSIS : text;
};

const readSource = (descriptor, line) => {
  const status = fstatSync(descriptor);
  if (!status.isFile() || status.size > SOURCE_BYTE_CAP) return EMPTY_TEXT;
  const buffer = Buffer.alloc(status.size);
  const byteCount = readSync(descriptor, buffer);
  return buffer.toString(SOURCE_ENCODING, FIRST_INDEX, byteCount).split(LINE_ENDING_PATTERN)[Number(line) - LINE_NUMBER_BASE]?.trim() ?? EMPTY_TEXT;
};

const readSourceLine = (file, line) => {
  try {
    const descriptor = openSync(file, sourceOpenMode);
    try {
      return readSource(descriptor, line);
    } finally {
      closeSync(descriptor);
    }
  } catch {
    return EMPTY_TEXT;
  }
};

const readFrameLocation = (location) => {
  const frame = FRAME_LOCATION.exec(location)?.groups;
  if (frame && (frame.file.startsWith(FILE_URL_PREFIX) || isAbsolute(frame.file))) return frame;
  return undefined;
};

const readFrame = (text) => {
  if (!FRAME_PREFIX.test(text)) return undefined;
  const location = text.replace(FRAME_PREFIX, EMPTY_TEXT);
  const namedLocation = NAMED_FRAME.exec(location)?.groups.location;
  return readFrameLocation(location) ?? (namedLocation && readFrameLocation(namedLocation));
};

const findProjectFrame = (stack, directory) => {
  for (const text of cutText(stack, STACK_CAP).split(LINE_BREAK)) {
    const frame = readFrame(text);
    if (!frame) continue;
    const file = resolveFile(frame.file, directory);
    const relativeFile = relative(directory, file);
    if (!relativeFile || isAbsolute(relativeFile) || relativeFile.split(sep).some((part) => part === PARENT_DIRECTORY || part === DEPENDENCY_DIRECTORY)) continue;
    return { ...frame, file, relativeFile };
  }
  return undefined;
};

const renderCodeLine = (cause, directory) => {
  if (!isObject(cause)) return undefined;
  const frame = findProjectFrame(cause.stack, directory);
  if (!frame) return undefined;
  const source = readSourceLine(frame.file, frame.line);
  return `${DETAIL_INDENT}${FRAME_WORD}${frame.relativeFile}:${frame.line}:${frame.column}${source ? SOURCE_GAP + source : EMPTY_TEXT}`;
};

const readStderrLine = (text) => {
  const lines = text.split(LINE_BREAK).map((line) => line.trim()).filter(Boolean);
  return lines.find((line) => line.startsWith(FATAL_HEAD))
    ?? lines.find((line) => ERROR_HEAD.test(line) && !line.startsWith(FRAME_WORD)) ?? lines[FIRST_INDEX];
};

const renderFailurePath = (detail, names) => [
  ...Array.from({ length: detail.nesting ?? TOP_LEVEL }, (unused, index) => names[index] ?? UNKNOWN), detail.name,
].join(PATH_SEPARATOR);

const renderCauseLine = (error, cause) => {
  const name = isObject(cause) ? cause.name : undefined;
  const classPrefix = typeof name === STRING_TYPE && name ? name + FIELD_SEPARATOR : EMPTY_TEXT;
  return DETAIL_INDENT + (error?.failureType ?? UNKNOWN) + FIELD_SEPARATOR + classPrefix
    + readMessage(isObject(cause) ? cause.message : cause);
};

const renderAssertionLines = (cause) => {
  if (!isObject(cause) || !Object.hasOwn(cause, EXPECTED_KEY) || !Object.hasOwn(cause, ACTUAL_KEY)) return [];
  return [DETAIL_INDENT + EXPECTED_PREFIX + showAssertion(cause.expected), DETAIL_INDENT + ACTUAL_PREFIX + showAssertion(cause.actual)];
};

const renderStderrLine = (detail, run) => {
  if ((detail.nesting ?? TOP_LEVEL) !== TOP_LEVEL || typeof detail.name !== STRING_TYPE) return undefined;
  const file = resolveFile(detail.file, run.directory);
  if (resolveFile(detail.name, run.directory) !== file) return undefined;
  const text = readStderrLine(run.fileErrors.get(file) ?? EMPTY_TEXT);
  return text ? DETAIL_INDENT + STDERR_PREFIX + text : undefined;
};

const renderFailure = (detail, run) => {
  const error = detail.details?.error;
  const cause = error?.cause ?? error;
  const file = resolveFile(detail.file, run.directory);
  const path = renderFailurePath(detail, run.fileNames.get(file) ?? []);
  const head = `${FAILURE_PREFIX}${showFile(detail.file, run.directory)}:${detail.line ?? UNKNOWN} ${path}`;
  const lines = [head, renderCauseLine(error, cause), ...renderAssertionLines(cause),
    renderCodeLine(cause, run.directory), renderStderrLine(detail, run)];
  return lines.filter((line) => line !== undefined).join(LINE_BREAK) + LINE_BREAK;
};

const rememberTestName = (detail, run) => {
  const file = resolveFile(detail.file, run.directory);
  const names = run.fileNames.get(file) ?? [];
  names[detail.nesting] = detail.name;
  run.fileNames.set(file, names);
};

const rememberStderr = (detail, run) => {
  const file = resolveFile(detail.file, run.directory);
  const text = run.fileErrors.get(file) ?? EMPTY_TEXT;
  const remaining = STDERR_CAP - text.length;
  if (remaining) run.fileErrors.set(file, text + cutText(detail.message, remaining));
};

const rememberSummary = (detail, run) => {
  const arrival = performance.now();
  if (detail.file === undefined) {
    run.green = detail.success === true;
    run.closingArrival = arrival;
    return;
  }
  run.lastFileArrival = arrival;
  const duration = detail.duration_ms;
  if (Number.isFinite(duration) && duration >= MINIMUM_DURATION) run.fileTimes.set(showFile(detail.file, run.directory), duration);
};

const rememberDiagnostic = (detail, run) => {
  const message = readMessage(detail.message);
  const [key, count] = message.split(SPACE);
  if (detail.file === undefined && CLOSING_KEYS.includes(key)) {
    if (TOTAL_KEYS.includes(key)) run.totals.set(key, count);
    return;
  }
  if (run.diagnostics.length < DIAGNOSTIC_CAP) run.diagnostics.push(DIAGNOSTIC_PREFIX + message + LINE_BREAK);
  else run.droppedDiagnosticCount += ONE_DIAGNOSTIC;
};

const renderRelevantFailure = (detail, run) => {
  if (detail.todo || detail.skip || QUIET_FAILURE_TYPES.includes(detail.details?.error?.failureType)) return undefined;
  run.failed = true;
  return renderFailure(detail, run);
};

const eventReaders = Object.freeze({
  [EVENT_START]: rememberTestName,
  [EVENT_STDERR]: rememberStderr,
  [EVENT_SUMMARY]: rememberSummary,
  [EVENT_DIAGNOSTIC]: rememberDiagnostic,
  [EVENT_FAILURE]: renderRelevantFailure,
});

const readEvent = (event, run) => {
  if (!isObject(event)) throw new Error(MALFORMED_EVENT);
  const { type, data: detail } = event;
  if (typeof type !== STRING_TYPE) throw new Error(MALFORMED_EVENT);
  if (!Object.hasOwn(eventReaders, type)) return undefined;
  if (!isObject(detail)) throw new Error(MISSING_EVENT_DETAIL + type);
  return eventReaders[type](detail, run);
};

const renderEvent = (event, run) => {
  try {
    const text = readEvent(event, run);
    return text ? [text] : [];
  } catch (error) {
    return [`${RENDER_ERROR_PREFIX} (${readErrorLine(error)})${LINE_BREAK}`];
  }
};

const isRed = (run) => run.green === undefined
  ? Number(run.totals.get(FAIL_COUNT_KEY)) > EMPTY_COUNT || Number(run.totals.get(CANCELLED_COUNT_KEY)) > EMPTY_COUNT
  : !run.green;

const renderDiagnostics = (run) => {
  if (!isRed(run)) return [];
  const lines = [...run.diagnostics];
  if (run.droppedDiagnosticCount) lines.push(REPORTER_PREFIX + run.droppedDiagnosticCount + DROPPED_DIAGNOSTIC_SUFFIX + LINE_BREAK);
  if (!run.failed && !lines.length) lines.push(NO_FAILURE_LINE);
  return lines;
};

const showSeconds = (duration) => `${(duration / MILLISECONDS_PER_SECOND).toFixed(SECOND_DECIMAL_COUNT)}s`;
const renderTimes = (run, allFiles) => {
  if (!run.fileTimes.size) return [];
  const times = [...run.fileTimes].sort(([, firstDuration], [, secondDuration]) => secondDuration - firstDuration);
  const chosen = allFiles ? times : times.slice(FIRST_INDEX, SLOWEST_COUNT);
  const labels = chosen.map(([file, duration]) => file + SPACE + showSeconds(duration));
  const lines = allFiles ? labels.map((label) => FILE_TIME_PREFIX + label + LINE_BREAK)
    : [SLOWEST_PREFIX + labels.join(SUMMARY_SEPARATOR) + LINE_BREAK];
  return [...lines, TAIL_PREFIX + showSeconds((run.closingArrival ?? run.endArrival) - run.lastFileArrival) + LINE_BREAK];
};

const renderTotals = (totals) => TOTAL_KEYS.map((key) => key + SPACE + (totals.get(key) ?? UNKNOWN)).join(SUMMARY_SEPARATOR) + LINE_BREAK;

export const createReporter = ({ allFiles } = {}) => async function* reportTests(source) {
  const run = {
    fileNames: new Map(), fileErrors: new Map(), fileTimes: new Map(), totals: new Map(),
    diagnostics: [], droppedDiagnosticCount: EMPTY_COUNT, failed: false, directory: process.cwd(),
  };
  try {
    for await (const event of source) {
      yield* renderEvent(event, run);
    }
    run.endArrival = performance.now();
  } catch (error) {
    run.endArrival = performance.now();
    yield `${STREAM_ERROR_PREFIX} (${readErrorLine(error)})${LINE_BREAK}`;
  }
  yield* renderDiagnostics(run);
  yield* renderTimes(run, allFiles);
  yield renderTotals(run.totals);
};

export default createReporter({ allFiles: new URL(import.meta.url).search === ALL_FILES_QUERY });
