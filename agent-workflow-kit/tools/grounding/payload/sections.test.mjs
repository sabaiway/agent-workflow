import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTONOMY_HEADING, EMPTY, FACT_TEXT, LINE_END, OTHER_HEADING, PLAN_PATH, RULES_FLAG, agentsText, assertReadStop,
  causes, constraintsSection, expectedRules, planSections, planText, rulesText,
} from '../harness.test.mjs';

const HEADING = '## Selected';
const LABEL = 'fixture document';
const heading = { shown: HEADING, matches: (line) => line === HEADING };
const sectionDescriptor = { heading, label: LABEL };
const INTRODUCTION = '# Introduction\n\n';
const SECTION_BODY = 'line one\n\n  ## Indented\n### Nested\nline two';
const autonomyText = `${AUTONOMY_HEADING}\n\npolicy fact\n`;
const SECOND_EXTRA = 'second fact without a newline';
const extraTexts = [FACT_TEXT, SECOND_EXTRA];
const assemblyRequest = { constraintsText: agentsText, autonomyText, planText, planLabel: PLAN_PATH, extraTexts };
const expectedParts = [constraintsSection, autonomyText, rulesText, ...planSections, ...extraTexts];
const expectedPayload = expectedParts.join(LINE_END);

const sliceCases = [
  ['interior headings stay, next unindented heading ends slice', HEADING, `\n\n\n${OTHER_HEADING}\nignored`, LINE_END],
  ['heading has surrounding whitespace', `  ${HEADING}  `, LINE_END, LINE_END],
  ['heading ends in carriage return', `${HEADING}\r`, LINE_END, LINE_END],
  ['no newline at end', HEADING, EMPTY, EMPTY],
];
const refusalCases = [
  ['missing', OTHER_HEADING, causes.notFound],
  ['duplicated', [HEADING, OTHER_HEADING, HEADING].join(LINE_END), causes.duplicated],
  ['triplicated', [HEADING, HEADING, HEADING].join(LINE_END), 'appears 3 times'],
];
const assemblyCases = [
  ['all parts', { ...assemblyRequest, rulesText }, expectedParts],
  ['no autonomy, no gap', { ...assemblyRequest, autonomyText: undefined, rulesText }, [constraintsSection, rulesText, ...planSections, ...extraTexts]],
];

describe('spec:grounding/S8 exact slices and assembly order', () => {
  for (const [name, headingLine, suffix, ending] of sliceCases) {
    it(name, async () => {
      const { sliceSection } = await import('./sections.mjs');
      const body = `${headingLine}\n${SECTION_BODY}`;
      assert.equal(sliceSection(INTRODUCTION + body + suffix, sectionDescriptor), body + ending);
    });
  }
  for (const [name, document, cause] of refusalCases) {
    it(name, async () => {
      const { sliceSection } = await import('./sections.mjs');
      assertReadStop(() => sliceSection(document, sectionDescriptor), [LABEL, heading.shown, cause]);
    });
  }
  for (const [name, request, parts] of assemblyCases) {
    it(name, async () => {
      const { assembleFacts } = await import('./sections.mjs');
      assert.equal(assembleFacts(request), parts.join(LINE_END));
    });
  }
  it('rules fit exactly in the assembled payload', async () => {
    const { assembleWithRules } = await import('./sections.mjs');
    assert.equal(assembleWithRules(assemblyRequest, { rules: expectedRules, budget: Buffer.byteLength(expectedPayload) }), expectedPayload);
  });
  it('first rule that does not fit names its file', async () => {
    const { assembleWithRules } = await import('./sections.mjs');
    const budget = Buffer.byteLength([constraintsSection, autonomyText, expectedRules[0].text, ...planSections, ...extraTexts].join(LINE_END));
    assertReadStop(() => assembleWithRules(assemblyRequest, { rules: expectedRules, budget }), [`${RULES_FLAG} '${expectedRules[1].path}' ${causes.rulesOverBudget}`]);
  });
});
