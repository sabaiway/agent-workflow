import filesystem from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { LINE_FEED } from '../../scripts/testing/process-text/index.mjs';
import { writeFixtureText } from '../references/scripts/test-support/index.mjs';

export const LCOV_VARIABLE = 'AW_LCOV_FILE';
export const PAIRS_PATH = 'docs/ai/coverage-mirrors.json';
export const CANON_FOLDER = 'canon';
export const MIRROR_FOLDER = 'mirror';
const PATH_SEPARATOR = '/';
const SOURCE_BASENAME = 'source.mjs';
export const TREE_PAIR = Object.freeze({ canon: CANON_FOLDER + PATH_SEPARATOR, mirror: MIRROR_FOLDER + PATH_SEPARATOR });
export const CANON_FILE = CANON_FOLDER + PATH_SEPARATOR + SOURCE_BASENAME;
export const MIRROR_FILE = MIRROR_FOLDER + PATH_SEPARATOR + SOURCE_BASENAME;
export const PAIRS_SCHEMA = 1;
export const MALFORMED_PAIRS_TEXT = '{';
export const SOURCE_TEXT = 'export const a = 1;\nexport const b = 2;\nexport const c = 3;\n';
export const SOURCE_LINES = Object.freeze([1, 2, 3]);
const COVERED_HIT = 1;
const UNCOVERED_HIT = 0;
const LCOV_SOURCE_TAG = 'SF:';
const LCOV_LINE_TAG = 'DA:';
const LCOV_FIELD_SEPARATOR = ',';
const LCOV_RECORD_END = 'end_of_record';
export { LINE_FEED };

export const makeCodedError = (message, code) => Object.assign(new Error(message), { code });

export const composePairsText = ({ pairs = [TREE_PAIR], schema = PAIRS_SCHEMA, ...extra } = {}) =>
  JSON.stringify({ schema, pairs, ...extra });

export const writePairs = (root, text = composePairsText()) => writeFixtureText(root, { relativePath: PAIRS_PATH, text });

export const composeLcov = (root, { path, covered }) => {
  const lineRecords = SOURCE_LINES.map((line) => {
    const hitCount = covered.includes(line) ? COVERED_HIT : UNCOVERED_HIT;
    return `${LCOV_LINE_TAG}${line}${LCOV_FIELD_SEPARATOR}${hitCount}`;
  });
  return `${LCOV_SOURCE_TAG}${join(root, path)}${LINE_FEED}${lineRecords.join(LINE_FEED)}${LINE_FEED}${LCOV_RECORD_END}${LINE_FEED}`;
};

export const patchFilesystemPath = (context, { method, path, reactToPath, run }) => {
  const originalMethod = filesystem[method];
  const mockedMethod = context.mock.method(filesystem, method, (candidate, ...argumentsList) => {
    if (candidate === path) reactToPath(candidate);
    return originalMethod(candidate, ...argumentsList);
  });
  syncBuiltinESMExports();
  try {
    return run();
  } finally {
    mockedMethod.mock.restore();
    syncBuiltinESMExports();
  }
};

export const swapEnvironment = (context, environment) => {
  const ambientEnvironment = process.env;
  process.env = environment;
  context.after(() => { process.env = ambientEnvironment; });
};
