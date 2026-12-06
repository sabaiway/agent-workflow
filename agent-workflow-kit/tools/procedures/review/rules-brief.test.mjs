import { it } from 'node:test';
import assert from 'node:assert/strict';
import { AUTHORING, EXECUTION, EPIC, FEEDBACK_TRIAGE, ROUTINE, TASK, LINE_END } from '../harness.test.mjs';

const GROUNDING_PATH = '/fixture kit/tools/grounding/cli.mjs';
const GROUNDING_COMMAND = `node "${GROUNDING_PATH}" --rules`;
const ACTIVITIES = [
  ['spec:review-roster/S18 plan-authoring: rules brief present', AUTHORING, true],
  ['plan-execution: rules brief present', EXECUTION, true],
  ['epic: rules brief absent', EPIC, false],
  ['feedback-triage: rules brief absent', FEEDBACK_TRIAGE, false],
  ['routine: rules brief absent', ROUTINE, false],
  ['task: rules brief absent', TASK, false],
];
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
  ['regardless of member severity, section, verdict or receipt', /(?:whatever|regardless)[^.\n]*severity[^.\n]*section[^.\n]*verdict[^.\n]*receipt/i],
  ['fold unless reasoned in one of three forms', /fold[^.\n]*(?:unless|except)[^.\n]*reason[^.\n]*three forms[^.\n]*rule does not apply[^.\n]*named fact blocks it[^.\n]*user decided it[^.\n]*plan approval/i],
  ['dependent file only its unavoidable edit', /dependent file[^.\n]*only[^.\n]*unavoidable edit/i],
];
const FORBIDDEN_RULE_NAMES = /project-layout|code-rules(?:-js-ts)?|(?:docs\/ai|references)\/rules\//i;

const assertBrief = (lines) => {
  assert.ok(lines.length > 1, 'the brief has a heading and body');
  assert.match(lines[0], /rules/i);
  const brief = lines.join(LINE_END);
  for (const [meaning, pattern] of REQUIREMENTS) assert.match(brief, pattern, meaning);
  assert.ok(brief.includes(GROUNDING_COMMAND), GROUNDING_COMMAND);
  assert.doesNotMatch(brief, FORBIDDEN_RULE_NAMES);
};

for (const [name, activity, expected] of ACTIVITIES) {
  it(name, async () => {
    const { composeRulesBrief } = await import('./index.mjs');
    const lines = composeRulesBrief({ activity, toolPaths: { grounding: GROUNDING_PATH } });
    if (expected) assertBrief(lines);
    else assert.deepEqual(lines, []);
  });
}
