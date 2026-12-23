import { spawn } from 'node:child_process';
import { accessSync, statSync, constants } from 'node:fs';
import { delimiter, isAbsolute, sep } from 'node:path';

export const CODEX_BRIDGE = 'codex-cli-bridge';
export const AGY_BRIDGE = 'antigravity-cli-bridge';
const MILLISECONDS_PER_SECOND = 1000;

// CODEX_CATALOG_TIMEOUT_S in codex-exec.sh and AGY_CATALOG_TIMEOUT in agy-catalog.sh.
export const CATALOG_BOUNDS_MILLISECONDS = Object.freeze({ [CODEX_BRIDGE]: 15000, [AGY_BRIDGE]: 30000 });
// The catalog --kill-after in codex-exec.sh and AGY_CATALOG_KILL_GRACE in agy-catalog.sh.
export const CATALOG_KILL_GRACE_MILLISECONDS = 5000;

export const CATALOG_STATES = Object.freeze({
  OFFERED: 'offered',
  UNREADABLE: 'unreadable',
  NOT_INSTALLED: 'not-installed',
});

const CONTROL_BYTE = /[\u0000-\u001f\u007f]/u;
const TRAILING_CARRIAGE_RETURN = /\r$/u;
const LINE_ENDING = '\n';
const FIELD_SEPARATOR = '\t';
const EMPTY = '';
const FIRST_CHARACTER = 0;
const SEPARATOR_LENGTH = 1;
const MISSING_INDEX = -1;
const LIST_VISIBILITY = 'list';
const NO_JSON = 'its output is not JSON';
const NO_MODELS_ARRAY = 'it carries no models[]';
const INVALID_SLUG = 'an offered entry carries no usable slug';
const NO_MODELS = 'it offers no model';
const API_KEY_SUFFIX = /_API_KEY$/u;
const LOCAL_BIN = '.local/bin';
const CANDIDATE_STATES = Object.freeze({ EXECUTABLE: 'executable', UNAVAILABLE: 'unavailable', FAILED: 'failed' });
const ABSENT_PATH_CODES = Object.freeze(['ENOENT', 'ENOTDIR']);
const NOT_EXECUTABLE_CODES = Object.freeze(['EACCES', 'EPERM']);
const MISSING_PROCESS = 'ESRCH';
const STOP_SIGNAL = 'SIGTERM';
const KILL_SIGNAL = 'SIGKILL';
const WINDOWS_PLATFORM = 'win32';
const CATALOG_STREAMS = Object.freeze(['ignore', 'pipe', 'ignore']);
const OUTPUT_ENCODING = 'utf-8';
const INVALID_ENCODING = 'its output is not valid UTF-8';
const SUCCESS = 0;
const EMPTY_OUTPUT_LENGTH = 0;
const READING_FAILURE_SEPARATOR = '; ';
const OUTPUT_DATA_EVENT = 'data';
const ERROR_EVENT = 'error';
const CLOSE_EVENT = 'close';

export const buildUnreadableCatalog = (cause) => ({ state: CATALOG_STATES.UNREADABLE, cause, entries: [] });
export const buildOfferedCatalog = (entries) => ({ state: CATALOG_STATES.OFFERED, cause: null, entries });

const isRecord = (candidate) => candidate !== null && typeof candidate === 'object';
const isCatalogString = (candidate) => typeof candidate === 'string' && candidate !== EMPTY && !CONTROL_BYTE.test(candidate);

const parseDocument = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const readEfforts = (levels) => {
  if (!Array.isArray(levels) || !levels.every((level) => isRecord(level) && isCatalogString(level.effort))) return null;
  return levels.map((level) => level.effort);
};

export const parseCodexCatalog = (text) => {
  const document = parseDocument(text);
  if (document === undefined) return buildUnreadableCatalog(NO_JSON);
  if (!isRecord(document) || !Array.isArray(document.models)) return buildUnreadableCatalog(NO_MODELS_ARRAY);
  const offered = document.models.filter((entry) => isRecord(entry) && entry.visibility === LIST_VISIBILITY);
  if (offered.some((entry) => !isCatalogString(entry.slug))) return buildUnreadableCatalog(INVALID_SLUG);
  if (!offered.length) return buildUnreadableCatalog(NO_MODELS);
  return buildOfferedCatalog(offered.map((entry) => ({
    model: entry.slug,
    efforts: readEfforts(entry.supported_reasoning_levels),
  })));
};

export const parseAgyCatalog = (text) => {
  const entries = [];
  for (const line of text.split(LINE_ENDING)) {
    const separator = line.indexOf(FIELD_SEPARATOR);
    if (separator === MISSING_INDEX) continue;
    const model = line.slice(FIRST_CHARACTER, separator);
    const display = line.slice(separator + SEPARATOR_LENGTH).replace(TRAILING_CARRIAGE_RETURN, EMPTY);
    if (isCatalogString(model) && isCatalogString(display)) entries.push({ model, display });
  }
  return entries.length ? buildOfferedCatalog(entries) : buildUnreadableCatalog(NO_MODELS);
};

const CODEX_COMMAND = 'codex';
const AGY_COMMAND = 'agy';
const CODEX_CATALOG_ARGUMENTS = Object.freeze(['debug', 'models']);
const AGY_CATALOG_ARGUMENTS = Object.freeze(['models']);
const CONFIGURATION_OPTION = '-c';
const CODEX_PROVIDER_OVERRIDE = 'model_provider=openai';
const CODEX_BASE_URL_KEY = 'OPENAI_BASE_URL';
const ARGUMENT_SEPARATOR = ' ';
const readers = Object.freeze({
  [CODEX_BRIDGE]: {
    command: CODEX_COMMAND,
    arguments: [...CODEX_CATALOG_ARGUMENTS, CONFIGURATION_OPTION, CODEX_PROVIDER_OVERRIDE],
    label: [CODEX_COMMAND, ...CODEX_CATALOG_ARGUMENTS].join(ARGUMENT_SEPARATOR),
    parse: parseCodexCatalog,
    excludedKeys: [CODEX_BASE_URL_KEY],
  },
  [AGY_BRIDGE]: {
    command: AGY_COMMAND,
    arguments: AGY_CATALOG_ARGUMENTS,
    label: [AGY_COMMAND, ...AGY_CATALOG_ARGUMENTS].join(ARGUMENT_SEPARATOR),
    parse: parseAgyCatalog,
    excludedKeys: [],
  },
});

// Not join(): it drops `symlink/..` by the text, while the system follows the symlink first.
const appendPath = (directory, name) => `${directory}${sep}${name}`;

export const buildCatalogEnvironment = (bridge, environment) => {
  const readConfiguration = Object.hasOwn(readers, bridge) ? readers[bridge] : undefined;
  const childEnvironment = Object.fromEntries(Object.entries(environment)
    .filter(([key]) => !API_KEY_SUFFIX.test(key) && !readConfiguration?.excludedKeys.includes(key)));
  if (bridge === AGY_BRIDGE && childEnvironment.HOME && isAbsolute(childEnvironment.HOME)) {
    childEnvironment.PATH = [appendPath(childEnvironment.HOME, LOCAL_BIN), childEnvironment.PATH].filter(Boolean).join(delimiter);
  }
  return childEnvironment;
};

const describeInspectionFailure = ({ candidate, error, expectedCodes }) => {
  if (expectedCodes.includes(error.code)) return { state: CANDIDATE_STATES.UNAVAILABLE };
  return {
    state: CANDIDATE_STATES.FAILED,
    error: new Error(`cannot inspect ${candidate} (${error.code ?? error.message})`, { cause: error }),
  };
};

const inspectPermission = (candidate) => {
  try {
    accessSync(candidate, constants.X_OK);
    return { state: CANDIDATE_STATES.EXECUTABLE };
  } catch (error) {
    return describeInspectionFailure({ candidate, error, expectedCodes: NOT_EXECUTABLE_CODES });
  }
};

const inspectCandidate = (candidate) => {
  try {
    if (!statSync(candidate).isFile()) return { state: CANDIDATE_STATES.UNAVAILABLE };
  } catch (error) {
    return describeInspectionFailure({ candidate, error, expectedCodes: ABSENT_PATH_CODES });
  }
  return inspectPermission(candidate);
};

const resolveOnPath = (command, searchPath) => {
  const failures = [];
  for (const directory of String(searchPath ?? EMPTY).split(delimiter)) {
    if (!isAbsolute(directory)) continue;
    const candidate = appendPath(directory, command);
    const inspection = inspectCandidate(candidate);
    if (inspection.state === CANDIDATE_STATES.EXECUTABLE) return candidate;
    if (inspection.state === CANDIDATE_STATES.FAILED) failures.push(inspection.error);
  }
  const [firstFailure] = failures;
  if (firstFailure) throw firstFailure;
  return undefined;
};

const signalCatalog = ({ child, processGroup }, signal) => {
  if (child.pid === undefined) return undefined;
  try {
    process.kill(processGroup ? -child.pid : child.pid, signal);
    return undefined;
  } catch (error) {
    return error.code === MISSING_PROCESS ? undefined : `${signal} for ${child.spawnfile} (${error.code ?? error.message})`;
  }
};

const decodeOutput = (bytes) => {
  try {
    return new TextDecoder(OUTPUT_ENCODING, { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return undefined;
  }
};

const collectCatalog = ({ child, processGroup, label, parse, bound, grace }) => new Promise((resolve) => {
  const output = child.stdout;
  const chunks = [];
  const errors = [];
  const lifecycle = { settled: false };
  const collectChunk = (chunk) => chunks.push(chunk);
  const sendSignal = (signal) => {
    const failure = signalCatalog({ child, processGroup }, signal);
    if (failure) errors.push(failure);
  };
  const finish = (catalog) => {
    if (lifecycle.settled) return;
    lifecycle.settled = true;
    clearTimeout(lifecycle.boundTimer);
    clearTimeout(lifecycle.graceTimer);
    chunks.length = EMPTY_OUTPUT_LENGTH;
    output?.off(OUTPUT_DATA_EVENT, collectChunk);
    output?.destroy();
    child.unref();
    resolve(catalog);
  };
  lifecycle.boundTimer = setTimeout(() => {
    lifecycle.graceTimer = setTimeout(() => {
      sendSignal(KILL_SIGNAL);
      finish(buildUnreadableCatalog([`it exceeded ${bound / MILLISECONDS_PER_SECOND}s`, ...errors].join(READING_FAILURE_SEPARATOR)));
    }, grace);
    sendSignal(STOP_SIGNAL);
  }, bound);
  output?.on(OUTPUT_DATA_EVENT, collectChunk);
  output?.on(ERROR_EVENT, (error) => {
    sendSignal(KILL_SIGNAL);
    finish(buildUnreadableCatalog([`the output of ${label} could not be read (${error.code ?? error.message})`, ...errors].join(READING_FAILURE_SEPARATOR)));
  });
  child.on(ERROR_EVENT, (error) => finish(buildUnreadableCatalog(`${label} could not start (${error.code ?? error.message})`)));
  child.once(CLOSE_EVENT, (code, signal) => {
    // A closed pipe does not prove that the process group is gone.
    if (lifecycle.graceTimer || lifecycle.settled) return;
    if (code !== SUCCESS) {
      finish(buildUnreadableCatalog(`${label} exited ${code ?? signal}`));
      return;
    }
    const text = decodeOutput(Buffer.concat(chunks));
    finish(text === undefined ? buildUnreadableCatalog(INVALID_ENCODING) : parse(text));
  });
});

const readCatalog = (bridge, context) => {
  if (!Object.hasOwn(readers, bridge)) return buildUnreadableCatalog(`no catalog reader for ${bridge}`);
  const { command, arguments: commandArguments, label, parse } = readers[bridge];
  const environment = buildCatalogEnvironment(bridge, context.getenv ?? {});
  const processGroup = process.platform !== WINDOWS_PLATFORM;
  const bound = context.catalogBoundsMilliseconds?.[bridge] ?? CATALOG_BOUNDS_MILLISECONDS[bridge];
  const grace = context.catalogKillGraceMilliseconds ?? CATALOG_KILL_GRACE_MILLISECONDS;
  try {
    const executable = resolveOnPath(command, environment.PATH);
    if (executable === undefined) {
      return { state: CATALOG_STATES.NOT_INSTALLED, cause: `${command} is not on PATH`, entries: [] };
    }
    const child = (context.spawnCatalog ?? spawn)(executable, commandArguments, { env: environment, stdio: CATALOG_STREAMS, detached: processGroup });
    return collectCatalog({ child, processGroup, label, parse, bound, grace });
  } catch (error) {
    return buildUnreadableCatalog(`${label} could not start (${error.code ?? error.message})`);
  }
};

export const readCatalogs = async (bridges, context = {}) => Object.fromEntries(await Promise.all(
  bridges.map(async (bridge) => [bridge, await readCatalog(bridge, context)]),
));
