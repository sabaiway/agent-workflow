import { AGENTS_FILE, fail } from '../../../references/scripts/shared/index.mjs';
import { PLAN_HEADINGS } from '../../plan-shape.mjs';
import { RULES_FLAG } from '../arguments.mjs';
import { STOP } from '../failures.mjs';

export const LINE_END = '\n';
const trailingLineEnds = /\n+$/;
const headingPattern = /^## /;
const constraintsPattern = /^## .*Hard Constraints$/;
const PLAN_SECTION_COUNT = 3;
const constraintsHeading = { shown: String(constraintsPattern), matches: (line) => constraintsPattern.test(line) };
export const slicedPlanHeadings = PLAN_HEADINGS.slice(0, PLAN_SECTION_COUNT);
const planHeadings = slicedPlanHeadings.map((heading) => ({ shown: heading, matches: (line) => line === heading }));

export const sliceSection = (text, { heading, label }) => {
  const lines = text.split(LINE_END);
  const matches = lines.flatMap((line, index) => heading.matches(line.trim()) ? [index] : []);
  if (matches.length === 0) throw fail(STOP, `${label}: required section "${heading.shown}" not found — STOP (nothing sliced)`);
  if (matches.length > 1) throw fail(STOP, `${label}: section "${heading.shown}" appears ${matches.length} times — must be exactly one; STOP (never guess which)`);
  const [start] = matches;
  const end = lines.findIndex((line, index) => index > start && headingPattern.test(line));
  return lines.slice(start, end < 0 ? lines.length : end).join(LINE_END).replace(trailingLineEnds, LINE_END);
};

export const assembleFacts = ({ constraintsText, autonomyText, rulesText, planText, planLabel, extraTexts = [] }) => {
  const constraintsSection = constraintsText === undefined ? undefined : sliceSection(constraintsText, { heading: constraintsHeading, label: AGENTS_FILE });
  const planSections = planText === undefined ? [] : planHeadings.map((heading) => sliceSection(planText, { heading, label: planLabel }));
  return [constraintsSection, autonomyText, rulesText, ...planSections, ...extraTexts].filter((part) => part !== undefined).join(LINE_END);
};

export const assembleWithRules = (sections, { rules, budget }) => {
  const included = [];
  for (const rule of rules) {
    included.push(rule.text);
    if (Buffer.byteLength(assembleFacts({ ...sections, rulesText: included.join(LINE_END) })) > budget) throw fail(STOP, `${RULES_FLAG} '${rule.path}' does not fit the assembled facts byte budget — STOP`);
  }
  return assembleFacts({ ...sections, ...(included.length ? { rulesText: included.join(LINE_END) } : {}) });
};
