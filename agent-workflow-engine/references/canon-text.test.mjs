import assert from 'node:assert/strict';
import { dirname } from 'node:path';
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
export const TEST_ORDER = /order.*code rules' Tests section/i;
export const NO_ORDER_RESTATEMENT = /existing case[^.]*unchanged[^.]*tightened case|new row of the table[^.]*new case only/i;
export const TEST_PROOF = /proof (?:that section|the code rules' Tests section) sets for (?:its|each|a test's) kind/i;
export const NO_PROOF_RESTATEMENT = /\btest of new behaviour\b[^.;]*\b(?:fails?|red)\b|absence of a name the plan adds|fails? (?:first )?for the reason its scenario|unintended change|still caught|break of the case it replaces|assertion that (?:already )?catch/i;
export const UNCOVERED_FIX_IS_A_STORY = /fix in code no test covers[^.]*characteriz\w* case first[^.]*makes the work a story/i;
export const PARAGRAPH_BREAK = /\r?\n\s*\r?\n/;
export const ACTIVITY = Object.freeze({
  authoring: 'plan-authoring', execution: 'plan-execution', routine: 'routine', triage: 'feedback-triage', epic: 'epic', task: 'task',
});
export const PLANNING_HEADING = Object.freeze({
  shape: 'Shape', moduleLedger: 'Module ledger', verification: 'Verification', whatGetsCut: 'What gets cut',
  unrunSyntax: 'Un-run syntax never ships in prose', readCold: 'The plan must read cold', cleanup: "Cleanup, and the plan's own life",
  epic: 'The epic', task: 'The task', queue: 'The queue', storyFlow: 'The story flow',
});

const WHITESPACE_RUN = /\s+/g;
const SINGLE_SPACE = ' ';

export const normalize = (text) => text.replace(WHITESPACE_RUN, SINGLE_SPACE);
export const splitBullets = (paragraph) => paragraph.split(LINE_FEED + BULLET_LEAD).map((part, index) => (index === 0 ? part : BULLET_LEAD + part));
export const listHeadings = (text) => text.split(LINE_FEED).filter((line) => line.startsWith(SECTION_MARKER))
  .map((line) => line.slice(SECTION_MARKER.length).trim());
// The last heading, so a fenced skeleton that repeats a heading earlier is never read.
export const readLastSection = (text, heading) => {
  const start = text.lastIndexOf(`${SECTION_LEAD}${heading}${LINE_FEED}`);
  assert.notEqual(start, NOT_FOUND, `no ${SECTION_MARKER}${heading}`);
  const end = text.indexOf(SECTION_LEAD, start + SECTION_LEAD.length + heading.length);
  return text.slice(start, end === NOT_FOUND ? undefined : end);
};
export const readNormalizedSection = (text, heading) => normalize(readLastSection(text, heading));
