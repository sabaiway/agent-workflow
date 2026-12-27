import { lstatSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { SINGLE_TARGET, composeWriteChange, summarizePlan } from './changes.mjs';
import { EXIT_FAILURE, REFUSAL, fail } from './failure.mjs';
import { LINE_BREAK, decodeStrictUtf8 } from './text.mjs';

const DELETE_CHARACTER = '\u007f';
const ESCAPED_DELETE_CHARACTER = '\\u007f';
const MALFORMED_REGION = 'expected exactly one begin line and one later end line enclosing a valid region';
const TEXT_KIND = 'text';
const UNREADABLE_KIND = 'unreadable';
const NOT_REGULAR_FILE = 'expected a regular file without symbolic links in its path';
const START_INDEX = 0;
const LAST_SEGMENT_END = -1;
const MARKER_COUNT = 1;
const NEXT_LINE_OFFSET = 1;

export const renderLiteral = (literal) => JSON.stringify(literal).replaceAll(DELETE_CHARACTER, ESCAPED_DELETE_CHARACTER);

export const renderDefinition = (name, text) => `const ${name} = ${text};`;

export const listConstantLines = (constants) => Object.entries(constants).map(([name, literal]) => renderDefinition(name, renderLiteral(literal)));

const admitEveryRegion = () => true;

const readRegularFile = (root, path) => {
  const directories = path.split(sep).slice(START_INDEX, LAST_SEGMENT_END);
  const target = join(root, path);
  const isRealPath = directories.every((directory, index) => lstatSync(join(root, ...directories.slice(START_INDEX, index), directory)).isDirectory())
    && lstatSync(target).isFile();
  if (isRealPath) return readFileSync(target);
  throw new Error(NOT_REGULAR_FILE);
};

const decodeTarget = (root, path) => {
  try {
    return { kind: TEXT_KIND, text: decodeStrictUtf8(readRegularFile(root, path)) };
  } catch (error) {
    return { kind: UNREADABLE_KIND, error };
  }
};

const findLineIndexes = (lines, marker) => lines.flatMap((line, index) => (line === marker ? [index] : []));

export const refuseGeneratedFile = (path, reason) => fail(EXIT_FAILURE, `${path}: ${REFUSAL}: ${reason}`);

// A region is rewritten only between exactly one begin line and one later end line its admit accepts;
// every other state of the file is refused before any family writes.
export const planGeneratedRegion = (root, region) => {
  const { path, begin, end, rendered, admit = admitEveryRegion } = region;
  const target = join(root, path);
  const decoded = decodeTarget(root, path);
  if (decoded.kind === UNREADABLE_KIND) throw refuseGeneratedFile(path, decoded.error.message);
  const lines = decoded.text.split(LINE_BREAK);
  const beginIndexes = findLineIndexes(lines, begin);
  const endIndexes = findLineIndexes(lines, end);
  const [beginIndex] = beginIndexes;
  const [endIndex] = endIndexes;
  const isAdmitted = beginIndexes.length === MARKER_COUNT && endIndexes.length === MARKER_COUNT && endIndex > beginIndex
    && admit(lines.slice(beginIndex + NEXT_LINE_OFFSET, endIndex));
  if (!isAdmitted) throw refuseGeneratedFile(path, MALFORMED_REGION);
  if (lines.slice(beginIndex, endIndex + NEXT_LINE_OFFSET).join(LINE_BREAK) === rendered) return summarizePlan([], SINGLE_TARGET);
  const content = [...lines.slice(START_INDEX, beginIndex), rendered, ...lines.slice(endIndex + NEXT_LINE_OFFSET)].join(LINE_BREAK);
  return summarizePlan([composeWriteChange({ relativePath: path, target, content })], SINGLE_TARGET);
};
