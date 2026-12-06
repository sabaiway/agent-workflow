import { PLAN_AUTHORING, PLAN_EXECUTION } from '../activities.mjs';

const REVIEW_LINES = Object.freeze([
  'Rules brief — review of touched files:',
  '  • Every reviewer receives each existing first-level file whole, through its own read or in its brief, and judges it against the effective rules files of the touched-file rule.',
  '  • A file not yet created is judged in the spec review by its proposed contract. An unavailable required read must be stated, never reported as done. The orchestrator reads the files when no member runs.',
  '  • Self-review at the end of the tests and code sessions reads every first-level file whole, using the read-only lens where restricted-tool vehicles exist, otherwise by the orchestrator, with findings by file and line. A model read is no gate.',
  '  • A project-rule break in a first-level file is a major, whatever the member\'s severity, section, verdict or receipt; fold it unless it carries a reason in one of three forms: the rule does not apply, and why; a named fact blocks it; the user decided it, by the plan approval\'s yes over that named part. Judge a dependent file only on its unavoidable edit.',
]);

export const composeRulesBrief = ({ activity, toolPaths }) => {
  if (activity !== PLAN_AUTHORING && activity !== PLAN_EXECUTION) return [];
  return [
    ...REVIEW_LINES,
    `  • In the codex focus text and the lens brief, name the rules files. For a reviewer without file access, run node "${toolPaths.grounding}" --rules to supply their paths and content.`,
  ];
};
