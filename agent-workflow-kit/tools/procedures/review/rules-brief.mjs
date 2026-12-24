import { PLAN_AUTHORING, PLAN_EXECUTION } from '../activities.mjs';

const REVIEW_LINES = Object.freeze([
  'Rules brief — review of touched files:',
  '  • Every reviewer receives each existing first-level file whole, through its own read or in its brief, in the diff review at its first read and again only where plan-execution step 5 names it, and judges it against the effective rules files of the touched-file rule.',
  '  • A file not yet created is judged in the spec review by its proposed contract. An unavailable required read must be stated, never reported as done. The orchestrator reads the files when no member runs.',
  '  • Self-review at the end of the tests and code sessions reads every first-level file whole, using the read-only lens where restricted-tool vehicles exist, otherwise by the orchestrator, with findings by file and line. A model read is no gate.',
  '  • A project-rule break in a first-level file, including a break of a rule of the code rules\' Tests section, is a major, whatever the member\'s severity, section, verdict or receipt; fold it unless it carries a reason in one of three forms: the rule does not apply, and why; a named fact blocks it; the user decided it, by the plan approval\'s yes over that named part. Judge a dependent file only on its unavoidable edit.',
  '  • For every test the story adds, changes or deletes, counted from the story\'s base (not the diff review\'s own base), ask which break only it catches, compared with which neighbour by file and line, and whether it is the cheapest form the code rules\' Tests section allows. A changed or deleted test is asked per old assertion, never by one answer for the whole test: each old assertion it touched is accounted for as the code rules\' Tests section states. Answers list only the breaks found, each with its file and line and the fix; in the spec review the question reads each scenario and test row of the ledger.',
  '  • Copy each touched test file\'s time from the last test report the unit-tests gate wrote, naming the run that wrote it. State whether the file changed since that run, or whether that cannot be told; mark a time whose run cannot be named unreliable. State a missing time, never fill it by an extra run. A time is a signal to read a file, never a finding alone.',
]);

export const composeRulesBrief = ({ activity, toolPaths }) => {
  if (activity !== PLAN_AUTHORING && activity !== PLAN_EXECUTION) return [];
  return [
    ...REVIEW_LINES,
    `  • In the codex focus text and the lens brief, name the rules files. For a reviewer without file access, run node "${toolPaths.grounding}" --rules to supply their paths and content.`,
  ];
};
