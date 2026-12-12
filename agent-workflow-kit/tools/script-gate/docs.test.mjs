import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { GATES_MODE, RECOMMENDATIONS_MODE, assertCapabilityMarker, findCandidateParagraph, readModeDocument, normalizeWhitespace, requirePatterns, findApplyLane, LINE_SEPARATOR, COMMIT_GUARD_PATTERN, GATE_MATRIX_PATTERN, manifestNamePattern } from '../../test/mode-doc-harness.test.mjs';

const SCRIPT_GATE = 'script-gate';
const DECLARE_FLAG = '--declare';
const GATES_INIT_PATH = '../gates-init.mjs';
const GATES_DOCUMENT_LABEL = 'gates.md';
const GATES_INIT_HEADER_LABEL = 'gates-init.mjs header';
const LINT_CLASS_EXPORT = 'the lint class export';
const COMMENT_PREFIX = '//';
const EMPTY_TEXT = '';
const SPACE = ' ';
const SCRIPT_GATE_ENTRY = 'script-gate/cli.mjs';
const readGatesInitHeader = () => readFileSync(new URL(GATES_INIT_PATH, import.meta.url)).toString().split(LINE_SEPARATOR)
  .filter((line) => line.startsWith(COMMENT_PREFIX)).map((line) => line.replace(/^\/\/\s?/, EMPTY_TEXT)).join(SPACE);
const splitSentences = (text) => normalizeWhitespace(text).split(/(?<=[.!?])\s+|\s*•\s*/);
const NO_REFUSAL_SENTENCE = 'no sentence refuses a run by name';
const EMPTY_LENGTH = 0;
const RUN_BY_NAME = '`<pm> run <name>`';
const PREVIEW_LINE = 'node ${CLAUDE_SKILL_DIR}/tools/script-gate/cli.mjs --cwd <project> --declare <script>';
const candidateFacts = Object.freeze([
  /advisor/i, /`script-gate`/, /by (?:its )?name/i, /`pre`/, /`post`/, /later edit/i, manifestNamePattern, /diff/i,
  /another id/i, /not count/i, /id the item names|named id/i, /declin/i, /dropped|left out|removed/i, /preview line/i,
  COMMIT_GUARD_PATTERN, /armed/i, GATE_MATRIX_PATTERN,
]);
const selectRefusalSentences = (text) => splitSentences(text).filter((sentence) => sentence.includes(RUN_BY_NAME) && /\bnever\b/i.test(sentence));

const describeUnscopedRefusals = ([label, text]) => {
  const sentences = selectRefusalSentences(text);
  if (sentences.length === EMPTY_LENGTH) return [`${label}: ${NO_REFUSAL_SENTENCE}`];
  return sentences.filter((sentence) => !/fill/i.test(sentence)).map((sentence) => `${label}: ${sentence}`);
};

describe("spec:script-gate/S11 shipped text: gates.md declares the script-gate capability and carries its candidate paragraph naming the advisor item, the preview line, each name of the lint class read from its export, never a literal, the run by name with its pre and post scripts and the residual that a later script edit changes the gate, the sentence that a gate under another id whose cmd is not the composed command does not count and giving it the named id does, and the commit-guard sentence; gates.md's and gates-init.mjs's sentence refusing a run by name is scoped to the fill's offer; SCRIPT_GATE_WHATS say no declared gate carries the script's id, never that no gate runs it; the lane paragraph of recommendations.md names script-gate among the items whose printed lines run on a yes over the relayed preview", () => {
  it('the gates doc declares the capability and carries the candidate paragraph', async () => {
    const { LINT_CLASS_NAMES: lintClassNames } = await import('../gates-init.mjs');
    assert.ok(Array.isArray(lintClassNames) && lintClassNames.length > EMPTY_LENGTH, LINT_CLASS_EXPORT);
    const text = readModeDocument(GATES_MODE);
    assertCapabilityMarker(text, SCRIPT_GATE);
    const paragraph = findCandidateParagraph(text, { entry: SCRIPT_GATE_ENTRY, flag: DECLARE_FLAG });
    const clause = normalizeWhitespace(paragraph);
    assert.ok(clause.includes(PREVIEW_LINE), PREVIEW_LINE);
    for (const name of lintClassNames) assert.ok(clause.includes(`\`${name}\``), name);
    requirePatterns(clause, candidateFacts);
  });

  it('the gates doc and the gates-init header refuse a run by name only of the fill', () => {
    const unscoped = [[GATES_DOCUMENT_LABEL, readModeDocument(GATES_MODE)], [GATES_INIT_HEADER_LABEL, readGatesInitHeader()]].flatMap(describeUnscopedRefusals);
    assert.deepEqual(unscoped, []);
  });

  it('the WHAT says no declared gate carries the id, never that no gate runs the script', async () => {
    const { SCRIPT_GATE_WHATS: scriptGateWhats } = await import('./probe.mjs');
    const what = scriptGateWhats[SCRIPT_GATE];
    assert.match(what, /declared gate/i);
    assert.match(what, /\bid\b/i);
    assert.doesNotMatch(what, /no gate runs/i);
  });

  it('the Recommendations lane paragraph names script-gate', () => {
    const lane = findApplyLane(readModeDocument(RECOMMENDATIONS_MODE));
    assert.match(lane, /script-gate/);
  });
});
