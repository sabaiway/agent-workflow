import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { composeRulesBrief } from './index.mjs';
import { AUTHORING, EXECUTION, EPIC, FEEDBACK_TRIAGE, ROUTINE, TASK, LINE_END } from '../harness.test.mjs';

const GROUNDING_PATH = '/fixture kit/tools/grounding/cli.mjs';
const GROUNDING_COMMAND = `node "${GROUNDING_PATH}" --rules`;
const REQUIREMENTS = [
  ['every reviewer receives the file', /(?:every|each) (?:reviewer|member)[^.\n]*(?:gets|receives|reads|is given|must read)[^.\n]*first-level files?/i],
  ['existing first-level file whole', /(?:existing first-level files?[^.\n]*(?:whole|in full)|whole[^.\n]*existing first-level files?)/i],
  ['own read or brief', /(?:own|direct|file access)[^.\n]*read[^.\n]*\bor\b[^.\n]*brief|read access[^.\n]*\bor\b[^.\n]*brief/i],
  ['effective rules files of the touched-file rule', /effective[^.\n]*rules files[^.\n]*touched.file rule/i],
  ['not yet created, spec review, proposed contract', /(?:not yet created|not yet exist)[^.\n]*spec review[^.\n]*proposed contract/i],
  ['unavailable required read stated, not done', /unavailable[^.\n]*read[^.\n]*(?:state|report)[^.\n]*never[^.\n]*(?:done|complete)/i],
  ['orchestrator reads where no member runs', /orchestrator[^.\n]*read[^.\n]*no member runs|no member runs[^.\n]*orchestrator[^.\n]*read/i],
  ['self-review at the end of tests and code sessions', /self.review[^.\n]*end[^.\n]*tests[^.\n]*code sessions/i],
  ['self-review reads every first-level file whole', /self.review[^.\n]*every first.level file[^.\n]*whole/i],
  ['read-only lens where restricted-tool vehicles exist, otherwise orchestrator', /read.only lens[^.\n]*restricted.tool vehicles[^.\n]*(?:else|otherwise)[^.\n]*orchestrator/i],
  ['findings by file and line', /findings[^.\n]*(?:file:line|file and line)/i],
  ['model read is not a gate', /model read[^.\n]*(?:no|not a) gate/i],
  ['codex focus and lens brief name the rules files', /(?:codex focus[^.\n]*lens brief[^.\n]*(?:name|list)[^.\n]*(?:rules files|paths)|(?:name|list)[^.\n]*(?:rules files|paths)[^.\n]*codex focus[^.\n]*lens brief)/i],
  ['first-level rule break as major', /(?:project.rule break|break of a project rule)[^.\n]*first.level file[^.\n]*major|first.level project.rule break[^.\n]*major/i],
  ['a Tests-section break is a first-level major', /first.level file, including a break of a rule of the code rules' Tests section[^.\n]*major/i],
  ['regardless of member severity, section, verdict or receipt', /(?:whatever|regardless)[^.\n]*severity[^.\n]*section[^.\n]*verdict[^.\n]*receipt/i],
  ['fold unless reasoned in one of three forms', /fold[^.\n]*(?:unless|except)[^.\n]*reason[^.\n]*three forms[^.\n]*rule does not apply[^.\n]*named fact blocks it[^.\n]*user decided it[^.\n]*plan approval/i],
  ['dependent file only its unavoidable edit', /dependent file[^.\n]*only[^.\n]*unavoidable edit/i],
];
const FORBIDDEN_RULE_NAME_PATTERN = /project-layout|code-rules(?:-js-ts)?|(?:docs\/ai|references)\/rules\//i;

const TEST_QUESTION_PATTERNS = [
  /every test.*story.*adds.*changes.*deletes/i, /story's base.*diff review's.*base/i,
  /which break only.*catches/i, /neighbou?r.*file.*line/i, /cheapest form.*code rules' Tests section/i,
  /(?=[^.]*(?:changed or deleted|deleted or changed) test)(?=[^.]*each old assertion)(?=[^.]*account)[^.]*as the code rules' Tests section states/i,
  /never (?:by |with )?(?:one|a single) answer for the whole test/i,
  /only.*breaks.*file.*line.*fix/i, /spec review.*each scenario.*test row.*ledger/i,
];
const RESTATED_ACCOUNT_PATTERN = /deleted test names|(?:still|now) catch|same break|approved contract change|contract sentence|retire|session record|covered by/i;
const REPORT_TIME_PATTERNS = [
  /each touched test file.*time.*last test report.*unit-tests/i, /run.*wrote/i,
  /changed since.*run/i, /cannot be told|cannot tell/i, /run.*cannot be named.*unreliable/i,
  /missing time/i, /never.*extra run/i, /signal.*read.*never.*finding alone/i,
];
const REPORT_PATH_PATTERN = /(?:[\w.-]+\/)+[\w.-]+|[\w-]+\.(?:json|jsonl|txt|xml|log)\b/i;
const TEST_REVIEW_LINES = [
  { name: 'the test question, a changed or deleted test asked per old assertion, never once for the whole test', lead: /cheapest form/i, present: TEST_QUESTION_PATTERNS, absent: [/\bmajor\b/i, RESTATED_ACCOUNT_PATTERN] },
  { name: 'the report times, naming no report path', lead: /last test report/i, present: REPORT_TIME_PATTERNS, absent: [REPORT_PATH_PATTERN] },
];

const HEADING_LINE_COUNT = 1;
const HEADING_PATTERN = /rules/i;

const assertBrief = (lines) => {
  assert.ok(lines.length > HEADING_LINE_COUNT, 'the brief has a heading and body');
  assert.match(lines[0], HEADING_PATTERN);
  const brief = lines.join(LINE_END);
  for (const [meaning, pattern] of REQUIREMENTS) assert.match(brief, pattern, meaning);
  assert.ok(brief.includes(GROUNDING_COMMAND), GROUNDING_COMMAND);
  assert.doesNotMatch(brief, FORBIDDEN_RULE_NAME_PATTERN);
};

const composeBrief = (activity) => composeRulesBrief({ activity, toolPaths: { grounding: GROUNDING_PATH } });
const authoringBrief = composeBrief(AUTHORING);
const otherActivityCases = [
  ['plan-execution: the same rules brief', EXECUTION, authoringBrief],
  ['epic: no rules brief', EPIC, []],
  ['feedback-triage: no rules brief', FEEDBACK_TRIAGE, []],
  ['routine: no rules brief', ROUTINE, []],
  ['task: no rules brief', TASK, []],
];

describe('spec:review-roster/S18 the rules brief of the review activities', () => {
  it('plan-authoring: the rules brief carries every requirement', () => assertBrief(authoringBrief));

  for (const [name, activity, expectedLines] of otherActivityCases) {
    it(name, () => assert.deepEqual(composeBrief(activity), expectedLines));
  }

  for (const { name, lead, present, absent } of TEST_REVIEW_LINES) {
    it(`the rules brief carries ${name}`, () => {
      const line = authoringBrief.find((candidate) => lead.test(candidate));
      for (const pattern of present) assert.match(line, pattern);
      for (const pattern of absent) assert.doesNotMatch(line, pattern);
    });
  }
});
