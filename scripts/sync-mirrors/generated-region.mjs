import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SINGLE_TARGET, composeWriteChange, summarizePlan } from './changes.mjs';
import { EXIT_FAILURE, REFUSAL, fail } from './failure.mjs';
import { LINE_BREAK, decodeStrictUtf8 } from './text.mjs';

const DELETE_CHARACTER = '\u007f';
const ESCAPED_DELETE_CHARACTER = '\\u007f';
const MALFORMED_REGION = 'expected exactly one begin line and one later end line enclosing a valid region';
const TEXT_KIND = 'text';
const UNREADABLE_KIND = 'unreadable';

export const renderLiteral = (literal) => JSON.stringify(literal).replaceAll(DELETE_CHARACTER, ESCAPED_DELETE_CHARACTER);

const admitEveryRegion = () => true;

const decodeTarget = (read, target) => {
  try {
    return { kind: TEXT_KIND, text: decodeStrictUtf8(read(target)) };
  } catch (error) {
    return { kind: UNREADABLE_KIND, error };
  }
};

const findLineIndexes = (lines, marker) => lines.flatMap((line, index) => (line === marker ? [index] : []));

const refuseRegion = (path, reason) => fail(EXIT_FAILURE, `${path}: ${REFUSAL}: ${reason}`);

// A region is rewritten only between exactly one begin line and one later end line its admit accepts;
// every other state of the file is refused before any family writes.
export const planGeneratedRegion = (root, region) => {
  const { path, begin, end, rendered, read = readFileSync, admit = admitEveryRegion } = region;
  const target = join(root, path);
  const decoded = decodeTarget(read, target);
  if (decoded.kind === UNREADABLE_KIND) throw refuseRegion(path, decoded.error.message);
  const lines = decoded.text.split(LINE_BREAK);
  const beginIndexes = findLineIndexes(lines, begin);
  const endIndexes = findLineIndexes(lines, end);
  const [beginIndex] = beginIndexes;
  const [endIndex] = endIndexes;
  const isAdmitted = beginIndexes.length === 1 && endIndexes.length === 1 && endIndex > beginIndex
    && admit(lines.slice(beginIndex + 1, endIndex));
  if (!isAdmitted) throw refuseRegion(path, MALFORMED_REGION);
  if (lines.slice(beginIndex, endIndex + 1).join(LINE_BREAK) === rendered) return summarizePlan([], SINGLE_TARGET);
  const content = [...lines.slice(0, beginIndex), rendered, ...lines.slice(endIndex + 1)].join(LINE_BREAK);
  return summarizePlan([composeWriteChange({ relativePath: path, target, content })], SINGLE_TARGET);
};
