import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const readMode = (name) => readFileSync(new URL(`../../references/modes/${name}.md`, import.meta.url), 'utf8');
const readGatesInitHeader = () => readFileSync(new URL('../gates-init.mjs', import.meta.url), 'utf8').split('\n')
  .filter((line) => line.startsWith('//')).map((line) => line.replace(/^\/\/\s?/, '')).join(' ');
const normalize = (text) => text.replace(/\s+/g, ' ');
const sentencesOf = (text) => normalize(text).split(/(?<=[.!?])\s+|\s*•\s*/);
const RUN_BY_NAME = '`<pm> run <name>`';
const PREVIEW_LINE = 'node ${CLAUDE_SKILL_DIR}/tools/script-gate/cli.mjs --cwd <project> --declare <script>';
const candidateFacts = [
  /advisor/i, /`script-gate`/, /by (?:its )?name/i, /`pre`/, /`post`/, /later edit/i, /package\.json/, /diff/i,
  /another id/i, /not count/i, /id the item names|named id/i, /declin/i, /dropped|left out|removed/i, /preview line/i,
  /commit guard/i, /armed/i, /gate matrix/i,
];
const requirePatterns = (text, patterns) => {
  for (const pattern of patterns) assert.match(text, pattern);
};
const refusalSentencesOf = (text) => sentencesOf(text).filter((sentence) => sentence.includes(RUN_BY_NAME) && /\bnever\b/i.test(sentence));

describe("spec:script-gate/S11 shipped text: gates.md declares the script-gate capability and carries its candidate paragraph naming the advisor item, the preview line, each name of the lint class read from its export, never a literal, the run by name with its pre and post scripts and the residual that a later script edit changes the gate, the sentence that a gate under another id whose cmd is not the composed command does not count and giving it the named id does, and the commit-guard sentence; gates.md's and gates-init.mjs's sentence refusing a run by name is scoped to the fill's offer; SCRIPT_GATE_WHATS say no declared gate carries the script's id, never that no gate runs it; the lane paragraph of recommendations.md names script-gate among the items whose printed lines run on a yes over the relayed preview", () => {
  it('the gates doc declares the capability and carries the candidate paragraph', async () => {
    const { LINT_CLASS_NAMES: lintClassNames } = await import('../gates-init.mjs');
    assert.ok(Array.isArray(lintClassNames) && lintClassNames.length > 0, 'the lint class export');
    const text = readMode('gates');
    assert.equal(text.split('\n').filter((line) => line === '<!-- opt-in-capability: script-gate -->').length, 1);
    const paragraph = text.split(/\n\s*\n/).find((block) => block.includes('script-gate/cli.mjs') && block.includes('--declare'));
    assert.ok(paragraph, 'the script-gate candidate paragraph');
    const clause = normalize(paragraph);
    assert.ok(clause.includes(PREVIEW_LINE), PREVIEW_LINE);
    for (const name of lintClassNames) assert.ok(clause.includes(`\`${name}\``), name);
    requirePatterns(clause, candidateFacts);
  });

  it('the gates doc and the gates-init header refuse a run by name only of the fill', () => {
    const unscoped = [['gates.md', readMode('gates')], ['gates-init.mjs header', readGatesInitHeader()]].flatMap(([label, text]) => {
      const sentences = refusalSentencesOf(text);
      if (sentences.length === 0) return [`${label}: no sentence refuses a run by name`];
      return sentences.filter((sentence) => !/fill/i.test(sentence)).map((sentence) => `${label}: ${sentence}`);
    });
    assert.deepEqual(unscoped, []);
  });

  it('the WHAT says no declared gate carries the id, never that no gate runs the script', async () => {
    const { SCRIPT_GATE_WHATS: scriptGateWhats } = await import('./probe.mjs');
    const what = scriptGateWhats['script-gate'];
    assert.match(what, /declared gate/i);
    assert.match(what, /\bid\b/i);
    assert.doesNotMatch(what, /no gate runs/i);
  });

  it('the Recommendations lane paragraph names script-gate', () => {
    const lane = readMode('recommendations').split('\n').find((line) => line.startsWith('3. **The apply-through-agent lane'));
    assert.ok(lane, 'the lane paragraph');
    assert.match(lane, /script-gate/);
  });
});
