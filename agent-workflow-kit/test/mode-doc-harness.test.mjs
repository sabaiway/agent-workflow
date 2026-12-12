import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { PACKAGE_JSON } from '../references/scripts/shared/index.mjs';
import { escapeRegExp } from '../tools/repo-lex.mjs';

export const COMMIT_GUARD_PATTERN = /commit guard/i;
export const GATE_MATRIX_PATTERN = /gate matrix/i;
export const manifestNamePattern = new RegExp(escapeRegExp(PACKAGE_JSON));
const NORMALIZED_SPACE = ' ';
export const LINE_SEPARATOR = '\n';
export const FIRST_INDEX = 0;
const MARKER_COUNT = 1;
const LANE_PARAGRAPH = 'the lane paragraph';
const REREADING_REQUIRED = 'the naming exceptions re-reading condition is present';
const REREADING_START = /(?:Where|When) [^.]*preview[^.]*`agent-workflow\/names-case`/i;
export const REREADING_PATTERNS = Object.freeze([
  /preview.*both.*`agent-workflow\/names-case`.*`@typescript-eslint\/naming-convention`.*changed ids/i,
  /no install line.*or.*adopt.s.*and.*docs\/ai\/kit-lint\.json.*`"schema": 1`/i,
  /beside.*naming-convention.*names-case.*`off`.*reason.*`files`.*`"fileKind": "ts"`/i,
  /every existing names-case exception.*`"fileKind": "js"`.*`files`.*unchanged/i,
  /write.*`"schema": 2`/i, /files.*copied (?:as they stand|unchanged)/i, /no pattern is rewritten/i,
  /preview.*on that yes.*otherwise.*no question/i, /what-changed list/i,
]);

export const findNamingExceptionRereading = (note) => {
  const start = note.search(REREADING_START);
  assert.ok(start >= FIRST_INDEX, REREADING_REQUIRED);
  return note.slice(start);
};
const APPLY_LANE_PREFIX = '3. **The apply-through-agent lane';
export const GATES_MODE = 'gates';
export const RECOMMENDATIONS_MODE = 'recommendations';

export const readModeDocument = (name) => readFileSync(new URL(`../references/modes/${name}.md`, import.meta.url)).toString();

export const normalizeWhitespace = (text) => text.replace(/\s+/g, NORMALIZED_SPACE);

export const requirePatterns = (text, patterns) => {
  const normalized = normalizeWhitespace(text);
  for (const pattern of patterns) assert.match(normalized, pattern);
};

export const assertCapabilityMarker = (text, capability) => {
  const marker = `<!-- opt-in-capability: ${capability} -->`;
  assert.equal(text.split(LINE_SEPARATOR).filter((line) => line === marker).length, MARKER_COUNT);
};

export const findCandidateParagraph = (text, { entry, flag }) => {
  const paragraph = text.split(/\n\s*\n/).find((block) => block.includes(entry) && block.includes(flag));
  assert.ok(paragraph, `${entry} candidate paragraph`);
  return paragraph;
};

export const findApplyLane = (text) => {
  const lane = text.split(LINE_SEPARATOR).find((line) => line.startsWith(APPLY_LANE_PREFIX));
  assert.ok(lane, LANE_PARAGRAPH);
  return lane;
};
