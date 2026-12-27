import assert from 'node:assert/strict';
import { posix } from 'node:path';
import { before, describe, it } from 'node:test';

import { isScratchPlanName, PLANS_REL } from '../plan-files.mjs';
import {
  assertKitFrontmatter, assertNoPlaceholders, readLayoutFrontmatterKeys, COMMUNICATION_THEME_NAME, EMPTY_COUNT, KIT_PATH_PATTERN, MISSING_INDEX,
  NEXT_LINE_OFFSET, PROJECT_LAYOUT_THEME_NAME, readLinesAfterTitle, readThemeTemplateText, readTitleLine, STORY_SESSIONS_THEME_NAME,
} from './rules-harness.test.mjs';

const layoutFrontmatterKeys = readLayoutFrontmatterKeys();

const LAYOUT_SCENARIO = 'spec:project-rules/S2 the bundled project-layout template carries frontmatter and its title, then, after the precedence line S27 pins, plain prose sections with no key and no placeholder, stating each layout prescription of the themes part, and the prose of its sections The spec mirrors the module and Old code, their non-blank lines trimmed and joined by single spaces, are each exactly the sentence the themes part states';
const SESSION_THEME_SCENARIO = 'spec:project-rules/S26 the kit templates references/rules/communication.md and references/rules/story-sessions.md each carry frontmatter with the keys and maxLines form of project-layout.md and a title, then, after the precedence line S27 pins, the body of the kit rules template\'s outgoing Communication or Story sessions section with its heading dropped and no number naming a section of another file, the communication body also carrying the question bullet of S39, and neither names a kit path; how each body ends is spec session-rules S1\'s';
const QUESTION_SCENARIO = 'spec:project-rules/S39 the communication template\'s body carries the bullet led by A question is answered, not acted on exactly once, directly after the Lead with the result bullet and before the Two blocks for the user bullet, and it carries only asks for information or an opinion changes nothing, A request phrased as a question, work the user already approved run as before, undo it yourself in the same turn when it is your own and safely reversible and otherwise say plainly what was changed';
const SESSION_RECORD_SCENARIO = 'spec:story-flow/S42 the story-sessions theme template names the session record by a file name the kit\'s plan-file convention takes for scratch, never for a plan in flight, and that name and the folder of the excluded copies both hold the plan\'s stem';
const LAYOUT_CASE = 'catches a project-layout template that loses its frontmatter, its title or a layout prescription, gains a list, a key, a number or a placeholder, or changes either of the two section sentences';
const SESSION_THEME_CASE = 'catches a template that loses its frontmatter form, its title or its body, or gains a heading, a section number or a kit path';
const QUESTION_CASE = 'catches a communication body whose question bullet is missing, doubled, out of its place between its two neighbours, or short of one of its five tokens';
const SESSION_RECORD_CASE = 'catches a theme that names no session record, a record name the kit takes for a plan in flight, and a record or copies name without the stem of the plan';

const LAYOUT_TITLE = '# Project layout';
const SESSION_THEMES = Object.freeze([
  Object.freeze({ name: COMMUNICATION_THEME_NAME, title: '# Communication' }),
  Object.freeze({ name: STORY_SESSIONS_THEME_NAME, title: '# Story sessions' }),
]);
const SECTION_PREFIX = '## ';
const MARKDOWN_SHAPE_PATTERN = Object.freeze(/^\s*(```|~~~|\||[-*+]\s|\d+[.)]\s)/);
const KEY_LINE_PATTERN = Object.freeze(/^\s*(?:[-*+]\s+)?[^\s:=]+[:=]/);
const HEADING_PATTERN = Object.freeze(/^\s*#/);
const SECTION_NUMBER_PATTERN = Object.freeze(/§ ?[0-9]|\b[0-9]+\.[0-9]+\.\s/);
const PROSE_NUMBER_PATTERN = Object.freeze(/\d/);
const WORD_SEPARATOR = ' ';
const FIRST_INDEX = 0;
const SINGLE_QUESTION = 1;

const PRESCRIPTIONS = Object.freeze([
  'A module is a directory', 'its code, its tests, its mocks, its fixtures and its command-line entry',
  'Tests live inside the module', 'index file', 'exports only what is used', 'Nothing outside reaches past the index',
  "No README repeats the module's spec", 'Modules nest by meaning', 'slice', 'shared layer', 'never nest by technical layer',
]);
const SECTION_SENTENCES = Object.freeze([
  Object.freeze({ heading: '## The spec mirrors the module', sentence: "Specs live in docs/ai/specs. A spec's path mirrors its module's path, so the name of one gives the place of the other." }),
  Object.freeze({ heading: '## Old code', sentence: 'Old code keeps its place as a recorded exception, and new code follows these rules and the code rules. A file whose bytes or path change in a change is touched. A first-level file is one the change edits for its own work (its text, its behaviour, its layout, or its own whole-file cleanup): the whole file then meets every rule of this theme and of the code rules that applies to it, its layout included. A dependent file is one edited only because a first-level file changed a contract it reads (an import name or path, a command path, a pinned text): it takes exactly those unavoidable edits and nothing else, and its other old breaks keep their place.' }),
]);
const QUESTION_LEAD = '- **A question is answered, not acted on.**';
const RESULT_LEAD = '- **Lead with the result**';
const CLOSING_LEAD = '- **Two blocks for the user.**';
const QUESTION_TOKENS = Object.freeze([
  'only asks for information or an opinion changes nothing',
  'A request phrased as a question',
  'work the user already approved run as before',
  'undo it yourself in the same turn when it is your own and safely reversible',
  'otherwise say plainly what was changed',
]);
const INLINE_CODE_MARK = '`';
const PLAN_STEM_PLACEHOLDER = '<plan stem>';
const PLAN_STEM = 'SAMPLE-STORY';
const NAMES_BESIDE_PLAN_COUNT = 2;
const NAMES_BESIDE_PLAN_MESSAGE = 'the theme names two paths beside the plan: the session record, then the folder of the copies';

const readProseLines = (templateText) => readLinesAfterTitle(templateText).slice(NEXT_LINE_OFFSET);
const isSectionHeading = (line) => line.startsWith(SECTION_PREFIX);
const joinProse = (lines) => lines.map((line) => line.trim()).join(WORD_SEPARATOR);
const readSectionProse = (bodyLines, heading) => {
  const sectionIndex = bodyLines.indexOf(heading);
  assert.notEqual(sectionIndex, MISSING_INDEX, heading);
  const sectionLines = bodyLines.slice(sectionIndex + NEXT_LINE_OFFSET);
  const nextSectionIndex = sectionLines.findIndex(isSectionHeading);
  return joinProse(sectionLines.slice(FIRST_INDEX, nextSectionIndex === MISSING_INDEX ? undefined : nextSectionIndex));
};
const readNamesBesidePlan = (templateText) => templateText.split(INLINE_CODE_MARK)
  .filter((textPart) => posix.dirname(textPart) === PLANS_REL)
  .map((path) => posix.basename(path).replace(PLAN_STEM_PLACEHOLDER, PLAN_STEM));
const findQuestionBullets = (bodyLines) => bodyLines.filter((line) => line.startsWith(QUESTION_LEAD));

describe(LAYOUT_SCENARIO, () => {
  it(LAYOUT_CASE, async () => {
    const templateText = await readThemeTemplateText(PROJECT_LAYOUT_THEME_NAME);
    assertKitFrontmatter(templateText, layoutFrontmatterKeys);
    assert.equal(readTitleLine(templateText), LAYOUT_TITLE);
    const bodyLines = readProseLines(templateText);
    assert.deepEqual(bodyLines.filter((line) => MARKDOWN_SHAPE_PATTERN.test(line)), []);
    assert.deepEqual(bodyLines.filter((line) => KEY_LINE_PATTERN.test(line)), []);
    const prose = joinProse(bodyLines);
    assert.doesNotMatch(prose, PROSE_NUMBER_PATTERN);
    assertNoPlaceholders(templateText);
    assert.deepEqual(PRESCRIPTIONS.filter((phrase) => !prose.includes(phrase)), []);
    for (const { heading, sentence } of SECTION_SENTENCES) assert.equal(readSectionProse(bodyLines, heading), sentence, heading);
  });
});

describe(SESSION_THEME_SCENARIO, () => {
  const templateReads = new Map();
  before(async () => {
    for (const { name } of SESSION_THEMES) templateReads.set(name, readThemeTemplateText(name));
    // Each cell awaits its own read, so a missing template fails the cells rather than the hook.
    await Promise.allSettled(templateReads.values());
  });

  for (const { name, title } of SESSION_THEMES) {
    it(`${name}: ${SESSION_THEME_CASE}`, async () => {
      const templateText = await templateReads.get(name);
      assertKitFrontmatter(templateText, layoutFrontmatterKeys);
      assert.equal(readTitleLine(templateText), title);
      const bodyLines = readProseLines(templateText);
      assert.ok(bodyLines.length > EMPTY_COUNT);
      assert.deepEqual(bodyLines.filter((line) => HEADING_PATTERN.test(line)), []);
      assert.deepEqual(bodyLines.filter((line) => SECTION_NUMBER_PATTERN.test(line)), []);
      assert.doesNotMatch(templateText, KIT_PATH_PATTERN);
    });
  }

  describe(QUESTION_SCENARIO, () => {
    it(QUESTION_CASE, async () => {
      const templateText = await templateReads.get(COMMUNICATION_THEME_NAME);
      const bodyLines = readProseLines(templateText);
      const questionBullets = findQuestionBullets(bodyLines);
      assert.equal(questionBullets.length, SINGLE_QUESTION);
      const [questionBullet] = questionBullets;
      const questionIndex = bodyLines.indexOf(questionBullet);
      const resultBulletIndex = bodyLines.findIndex((line) => line.startsWith(RESULT_LEAD));
      const closingBulletIndex = bodyLines.findIndex((line) => line.startsWith(CLOSING_LEAD));
      assert.notEqual(resultBulletIndex, MISSING_INDEX, RESULT_LEAD);
      assert.equal(questionIndex, resultBulletIndex + NEXT_LINE_OFFSET);
      assert.ok(questionIndex < closingBulletIndex);
      for (const token of QUESTION_TOKENS) assert.ok(questionBullet.includes(token), token);
    });
  });
});

describe(SESSION_RECORD_SCENARIO, () => {
  it(SESSION_RECORD_CASE, async () => {
    const namesBesidePlan = readNamesBesidePlan(await readThemeTemplateText(STORY_SESSIONS_THEME_NAME));
    assert.equal(namesBesidePlan.length, NAMES_BESIDE_PLAN_COUNT, NAMES_BESIDE_PLAN_MESSAGE);
    const [recordName] = namesBesidePlan;
    assert.equal(isScratchPlanName(recordName), true, recordName);
    assert.deepEqual(namesBesidePlan.filter((name) => !name.includes(PLAN_STEM)), []);
  });
});
