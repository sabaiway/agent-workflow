import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { LINE_FEED } from '../../../scripts/testing/process-text/index.mjs';
import { PLANS_REL } from '../plan-files.mjs';
import { extractSection } from '../procedures-canon/index.mjs';

export const PLAN = `${PLANS_REL}/guide.md`;
export const PLAN_TEXT = '# Guide\n';
export const NOTES_DOCUMENT = `${PLANS_REL}/notes.md`;
export const DECISIONS_HEADING = 'Decisions';
export const NOTES_TEXT = `## ${DECISIONS_HEADING}\nKeep the scope.\n`;
export const QUEUE_ROW = 'GUIDE';
export const SLOT_SCHEMA = 1;
export const SLOT_DATE = '2026-11-25';
export const SLOT_VALUES = Object.freeze({
  plan: PLAN, 'queue-row': `${QUEUE_ROW}-1`, decisions: Object.freeze([Object.freeze({ path: NOTES_DOCUMENT, heading: DECISIONS_HEADING })]),
});
export const EPIC_STAGE = 'epic';
export const DESIGN_CONSULT_STAGE = 'design-consult';
export const SPEC_AND_PLAN_STAGE = 'spec-and-plan';
export const WAITING_ON_APPROVAL_STAGE = 'waiting-on-approval';
export const TESTS_STAGE = 'tests';
export const CODE_STAGE = 'code';
export const DIFF_REVIEW_STAGE = 'diff-review';
export const SPLIT_MODULES_STAGE = 'split-modules';
export const SPLIT_EDITS_STAGE = 'split-edits';
export const PAUSE_STAGE = 'pause';
export const EMPTY_QUEUE_STAGE = 'empty-queue';
export const GATED_STAGES = Object.freeze([TESTS_STAGE, CODE_STAGE, DIFF_REVIEW_STAGE, SPLIT_EDITS_STAGE]);
const KIT_FROM_HERE = '../..';
const ENGINE_FROM_KIT = '../agent-workflow-engine';
export const kitRoot = resolve(import.meta.dirname, KIT_FROM_HERE);
export const engineRoot = resolve(kitRoot, ENGINE_FROM_KIT);
const PART_HEADING = /^### /m;
const STEP_START = /^(?=\d+\. )/m;
const STEP_NUMBER = /^(\d+)\. /;
const CLOSING_PARAGRAPH = '\n**Definition of Done:**';

export const composeSlots = (stage, slotKinds) => ({
  schema: SLOT_SCHEMA, stage, date: SLOT_DATE,
  ...Object.fromEntries(Object.entries(slotKinds).map(([name, kind]) => [name, SLOT_VALUES[kind]])),
});

const readStepNumber = (text) => Number(STEP_NUMBER.exec(text)?.[1]);

export const readSteps = (canon, { activity, part, from, to }) => {
  const [wholeActivity, ...parts] = extractSection(canon, activity).split(PART_HEADING);
  const partText = part === null ? wholeActivity : parts.find((text) => text.startsWith(`${part}${LINE_FEED}`));
  assert.ok(partText, `${activity}: missing part ${part}`);
  const [stepsText] = partText.split(CLOSING_PARAGRAPH);
  const steps = stepsText.split(STEP_START).filter((text) => readStepNumber(text) >= from && readStepNumber(text) <= to);
  assert.deepEqual(steps.map(readStepNumber), Array.from(Array(to - from + 1).keys(), (offset) => from + offset));
  return steps.map((text) => text.trimEnd());
};
