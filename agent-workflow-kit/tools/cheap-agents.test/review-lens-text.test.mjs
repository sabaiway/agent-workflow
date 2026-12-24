import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LINE_FEED, SPACE } from '../../../scripts/testing/process-text/index.mjs';
import { LENS_VERDICTS } from '../review-roster.mjs';
import { LENS_FILE, readBundledBody } from './harness.test.mjs';

const SENTENCE_ROWS = Object.freeze([
  Object.freeze({
    duty: 'the description never offers the lens as a substitute',
    sentence: "Read-only ADDITIONAL review lens — an independent opinion additional to the orchestrator's own review and to whatever configured backends ran; never a substitute for either.",
  }),
  Object.freeze({
    duty: 'a finding is checked before it is listed, never left out as costlier than a missed one',
    sentence: '- **Accuracy over volume.** Check a finding before you list it: a wrong one costs the orchestrator a verification cycle and erodes trust in the whole list.',
  }),
]);
const BLOCK_ROWS = Object.freeze([
  Object.freeze({
    duty: 'the prompt never offers the lens as a substitute, nor has it leave out a break another reviewer found',
    title: 'You are an ADDITIONAL, INDEPENDENT review lens.',
    text: "You are an ADDITIONAL, INDEPENDENT review lens. Your opinion is additional to the orchestrator's own review and to whatever configured backends ran; never a substitute for either. Report every break you find, one another reviewer also found included.",
  }),
  Object.freeze({
    duty: 'every break is reported, not the worst alone',
    title: '- **Report every break, not only the worst.**',
    text: '- **Report every break, not only the worst.** List each break you find as a finding of its own, the minor ones too.',
  }),
  Object.freeze({
    duty: 'a finding is a quoted break, an input with its wrong outcome or, in a spec or an epic review, a state left undecided, never a bare opinion',
    title: '- **Read the code before judging it.**',
    text: '- **Read the code before judging it.** A finding quotes the broken rule, contract sentence or promise with the breaking text at `file:line`, or gives the input and the wrong outcome with the `file:line` of the code that gives that outcome. In a spec or an epic review it may instead name the sentence, or the place where the text is silent, and the state it leaves undecided. Anything else is no finding and does not go in the output.',
  }),
  Object.freeze({
    duty: 'a project-rule break in a first-level file is a major with the rule as its scenario, never a style preference',
    title: '- **Say what BREAKS, not what could be nicer.**',
    text: '- **Say what BREAKS, not what could be nicer.** For each finding: the defect in one sentence, then its failure scenario: the quoted break, the input and its wrong outcome, or the state left undecided. No style preferences, no restatement of design intent back to the orchestrator. A break of a project rule in a first-level file is a finding, with the rule it breaks as its failure scenario, never a style preference. Count it as a major whatever your own severity scale says.',
  }),
  Object.freeze({
    duty: 'a first-level file is read whole, not by its hunks, and a dependent one by its edit',
    title: '- **Read the whole first-level file.**',
    text: '- **Read the whole first-level file.** For every first-level file of the artifact, read it whole, not just its diff hunks, against the effective rules files. Judge a dependent file only on its unavoidable edit.',
  }),
  Object.freeze({
    duty: 'a named move is read in place of the whole files',
    title: '- **When the brief names a move, read the move.**',
    text: '- **When the brief names a move, read the move.** Read that move and what it breaks elsewhere, a caller of a changed contract included, instead of every first-level file whole. Read a file whole again only where the brief names it. A break you notice outside the move is a finding like any other.',
  }),
  Object.freeze({
    duty: 'the verdict is ship-class exactly when no open blocker or major is listed',
    title: '- **Your verdict follows your findings.**',
    text: '- **Your verdict follows your findings.** Answer `ship` or `ship with nits` exactly when you list no blocker or major the decided register does not settle. Never list a settled point again as blocking.',
  }),
]);
const WALK_AROUND_LINE = '- **When the artifact is a plan, walk around every check.** For every check bullet of each governing spec, name the invariant it proves and one state that walks around it; a named state is a finding with the replacement invariant, never an added case.';
const OUTPUT_FORM = '[severity] — file:line — the defect — the broken rule, contract sentence or promise quoted, the input and its wrong outcome, or the state left undecided — the fix direction';
const VERDICT_LINE = 'Verdict: ship | ship with nits | revise | rethink';
const VERDICT_WORDS = Object.freeze(['ship', 'ship with nits', 'revise', 'rethink']);
const TOOLS_KEY = 'tools:';
const TOOLS_LINE = 'tools: Read, Grep, Glob';
const LAST_LINE = -1;

const WHITESPACE_PATTERN = /\s+/gu;
const BLOCK_BREAK_PATTERN = /\n\s*\n|\n(?=- )/u;
const OUTPUT_FORM_PATTERN = /\bOutput: [^`]*`([^`]+)`/u;
const templateText = readBundledBody(LENS_FILE).trimEnd();
const templateLines = templateText.split(LINE_FEED);
const joinWrappedLines = (text) => text.replace(WHITESPACE_PATTERN, SPACE).trim();

describe('the bundled review lens text (spec:review-roster/S12)', () => {
  for (const { duty, title, text } of BLOCK_ROWS) {
    it(duty, () => {
      const blocks = templateText.split(BLOCK_BREAK_PATTERN).map(joinWrappedLines);
      assert.deepEqual(blocks.filter((block) => block.startsWith(title)), [text]);
    });
  }

  for (const { duty, sentence } of SENTENCE_ROWS) {
    it(duty, () => assert.ok(joinWrappedLines(templateText).includes(sentence)));
  }

  it('the walk-around bullet stands once, as one verbatim line', () => {
    assert.deepEqual(templateLines.filter((line) => line === WALK_AROUND_LINE), [WALK_AROUND_LINE]);
  });

  it('the output form has a place for each of the three proofs, never for a failing input alone', () => {
    const [, outputForm] = joinWrappedLines(templateText).match(OUTPUT_FORM_PATTERN) ?? [];
    assert.equal(outputForm, OUTPUT_FORM);
  });

  it('the last line offers the closed verdict words and no other', () => {
    assert.equal(templateLines.at(LAST_LINE), VERDICT_LINE);
  });

  it('the kit reads a lens verdict by the words the template offers', () => {
    assert.deepEqual(LENS_VERDICTS, VERDICT_WORDS);
  });

  it('the lens stays read-only: its one tools line grants no writing tool and no shell', () => {
    assert.deepEqual(templateLines.filter((line) => line.startsWith(TOOLS_KEY)), [TOOLS_LINE]);
  });
});
