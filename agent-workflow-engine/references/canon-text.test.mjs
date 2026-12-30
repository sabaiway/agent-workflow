import assert from 'node:assert/strict';
import { dirname } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

export const UTF8 = 'utf8';
export const LINE_FEED = '\n';
export const EMPTY = '';
export const NOT_FOUND = -1;
export const SINGLE_OCCURRENCE = 1;
export const BOLD_MARK = '**';
export const referencesRoot = dirname(fileURLToPath(import.meta.url));
export const BULLET_LEAD = '- **';
export const PLANNING_FILE = 'planning.md';
export const ORCHESTRATION_FILE = 'orchestration.md';
export const SECTION_MARKER = '## ';
export const SECTION_LEAD = LINE_FEED + SECTION_MARKER;
export const NO_ORDER_RESTATEMENT = /existing case[^.]*unchanged[^.]*tightened case|new row of the table[^.]*new case only/i;
export const NO_PROOF_RESTATEMENT = /\btest of new behaviour\b[^.;]*\b(?:fails?|red)\b|absence of a name the plan adds|fails? (?:first )?for the reason its scenario|unintended change|still caught|break of the case it replaces|assertion that (?:already )?catch/i;
export const ROUND_LIMIT_PATTERN = /\b(?:at most|within|no more than)\b[^.]*\brounds?\b|≤\s*\d+\s*rounds?\b|\b(?:two|2) rounds\b|\bround two\b|\blast round\b|\bthird round\b/iu;
export const MAINTAINER_OR_USER_PATTERN = /\b(?:maintainers?|users?)\b/iu;
export const CLOSING_CHECK_PATTERN = /\bBefore the work is handed on\b|\bclosing check\b/iu;
export const CARRIER_CLAUSE = 'a task that needs to run commands keeps a full-tool subagent; an authoring slice rides the no-shell author vehicle';
export const PROOF_BAR = 'a finding counts only if it quotes the broken rule, contract sentence or promise with the breaking text at file:line, or gives the input and the wrong outcome;';
export const REPLACEMENT_BAR = 'a second finding on one fix **routes to SUBTRACTION** or to a replacement of the fix, never to one more patch.';
export const SENTENCE_BOUNDARY = /(?<=[.!?])\s+/u;
export const PARAGRAPH_BREAK = /\r?\n\s*\r?\n/;
export const ACTIVITY = Object.freeze({
  authoring: 'plan-authoring', execution: 'plan-execution', routine: 'routine', triage: 'feedback-triage', epic: 'epic', task: 'task',
});
export const PLANNING_HEADING = Object.freeze({
  shape: 'Shape', moduleLedger: 'Module ledger', verification: 'Verification', whatGetsCut: 'What gets cut',
  unrunSyntax: 'Un-run syntax never ships in prose', readCold: 'The plan must read cold', cleanup: "Cleanup, and the plan's own life",
  epic: 'The epic', task: 'The task', queue: 'The queue', storyFlow: 'The story flow',
});

const BULLET_BREAK = /\n(?=- )/;
const WHITESPACE_RUN = /\s+/g;
const EMPHASIS_MARK = /\*+|(?<!\w)_+|_+(?!\w)/gu;
export const SINGLE_SPACE = ' ';

export const normalize = (text) => text.replace(WHITESPACE_RUN, SINGLE_SPACE);
export const readSearchText = (text) => text.replace(EMPHASIS_MARK, EMPTY);
export const matchesPattern = (text, pattern) => pattern.test(text) || pattern.test(readSearchText(text));
export const splitBullets = (paragraph) => paragraph.split(BULLET_BREAK);
export const readNamedBullet = (bullets, name) => normalize(bullets.find((bullet) => bullet.startsWith(`${BULLET_LEAD}${name}${BOLD_MARK}`)) ?? EMPTY);
export const listHeadings = (text) => text.split(LINE_FEED).filter((line) => line.startsWith(SECTION_MARKER))
  .map((line) => line.slice(SECTION_MARKER.length).trim());
export const extractBlock = (lines, { start, isEnd }) => {
  const end = lines.findIndex((line, index) => index > start && isEnd(line));
  return lines.slice(start, end === NOT_FOUND ? undefined : end).join(LINE_FEED);
};
// The last heading, so a fenced skeleton that repeats a heading earlier is never read.
export const readLastSection = (text, heading) => {
  const lines = text.split(LINE_FEED);
  const start = lines.findLastIndex((line) => line.trimEnd() === SECTION_MARKER + heading);
  assert.notEqual(start, NOT_FOUND, `no ${SECTION_MARKER}${heading}`);
  return extractBlock(lines, { start, isEnd: (line) => line.startsWith(SECTION_MARKER) });
};
export const readNormalizedSection = (text, heading) => normalize(readLastSection(text, heading));
export const readBetween = (text, { start, end }) => {
  const [, afterStart = EMPTY] = text.split(start);
  const [between] = afterStart.split(end);
  return between;
};
export const readTextsAfter = (text, lead) => {
  const [, ...textsAfter] = text.split(lead);
  return textsAfter;
};
export const listMatchingSentences = ({ sentences }, pattern) => sentences.filter((sentence) => matchesPattern(sentence, pattern));
export const countOccurrences = (text, part) => readTextsAfter(text, part).length;
export const declareClauseGroups = (groups) => {
  for (const { name, rows } of groups) {
    describe(name, () => {
      for (const { wrongText, text, clause } of rows) {
        it(`catches a text where ${wrongText}`, () => assert.equal(countOccurrences(text, clause), SINGLE_OCCURRENCE, `not there once: ${clause}`));
      }
    });
  }
};
