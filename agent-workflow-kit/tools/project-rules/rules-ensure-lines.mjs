// The printed text of the upgrade op `rules`, composed from what happened: pure, it reads no file, no environment
// and no clock, and it writes nothing. Contract: docs/ai/specs/kit/project-rules/rules-ensure.md.

import { join } from 'node:path';
import { EXPECTED_ENGINE_NAME } from '../engine-source.mjs';
import { FAMILY_MEMBERS } from '../family-members.mjs';
import { KIT_CHECKER_CLAIMS } from '../gates-declaration.mjs';
import { shellQuoteArg } from '../repo-lex.mjs';
import { RECORD_PATH } from './themes.mjs';

const EMPTY_TEXT = '';
const LIST_SEPARATOR = ', ';
const TOOLS_DIRECTORY = 'tools';
const RULES_CLAIM_ID = 'project-rules';
const UNWRITTEN_FATE = 'would';
const FOREIGN_OUTCOME = 'foreign';
const NOTHING_LANDED = 'nothing was written before it';
const SEED_RACE = 'appeared while this run was creating it and does not hold the bytes this run carried — something is writing there underneath this run; nothing further written, re-run when the tree is settled';

const enginePackage = FAMILY_MEMBERS.find(({ name }) => name === EXPECTED_ENGINE_NAME).npm;
const rulesCommandPath = KIT_CHECKER_CLAIMS.find(({ id: claimId }) => claimId === RULES_CLAIM_ID).path;

// ── the lines of one theme ───────────────────────────────────────────────────────────────────────

const ABSENT_KIT_TEXTS = Object.freeze({
  written: 'created from the bundled template',
  stood: 'appeared while this run was creating it and holds the bundled template — it stands',
  would: 'absent — would be created from the bundled template',
});
const PRIOR_KIT_TEXTS = Object.freeze({
  written: 'held the body an earlier release shipped — refreshed to the bundled template',
  would: 'holds the body an earlier release shipped — would be refreshed to the bundled template',
});
const OTHER_KIT_TEXTS = Object.freeze({
  written: 'differs from every body this kit knows it shipped — replaced by the bundled template',
  would: 'differs from every body this kit knows it shipped — would be replaced by the bundled template',
});

const kitTextComposers = Object.freeze({
  current: () => 'already the bundled template — nothing written',
  absent: ({ fate }) => ABSENT_KIT_TEXTS[fate],
  prior: ({ fate }) => PRIOR_KIT_TEXTS[fate],
  other: ({ fate, local }) => `${OTHER_KIT_TEXTS[fate]}; a rule meant to last goes in ${local}, where it wins`,
});

const composeKitLine = ({ paths: { kit, local }, kitState }, fate) => `${kit}: ${kitTextComposers[kitState]({ fate, local })}`;

const createdCopyComposers = Object.freeze({
  written: (kit) => `created as a copy of ${kit}`,
  stood: (kit) => `appeared while this run was creating it and holds the copy of ${kit} — it stands`,
  would: (kit) => `absent — would be created as a copy of ${kit}`,
});
const staleCopyComposers = Object.freeze({
  written: (kit) => `rebuilt from ${kit}`,
  would: (kit) => `differs from ${kit} — would be rebuilt as its copy`,
});
const editedCopyComposers = Object.freeze({
  written: (kit) => `rebuilt as a copy of ${kit}`,
  would: staleCopyComposers.would,
});

const copyTextComposers = Object.freeze({
  current: ({ kit }) => `already the copy of ${kit} — nothing written`,
  absent: ({ fate, kit }) => createdCopyComposers[fate](kit),
  stale: ({ fate, kit }) => staleCopyComposers[fate](kit),
  edited: ({ fate, kit, local }) => `${editedCopyComposers[fate](kit)}, dropping an edit made to it; edits belong in ${local}`,
});

const recordTextComposers = Object.freeze({
  written: (effective) => `records what ${effective} was built from`,
  would: (effective) => `would record what ${effective} is built from`,
});
const replacedRecordTextComposers = Object.freeze({
  written: ({ effective, unreadableReason }) => `was unreadable (${unreadableReason}) — replaced by a record of what ${effective} was built from`,
  would: ({ effective, unreadableReason }) => `is unreadable (${unreadableReason}) — would be replaced by a record of what ${effective} is built from`,
});

const composeRecordText = ({ effective, recordWrite, fate, unreadableReason }) => {
  if (!recordWrite) return `already records what ${effective} was built from — nothing written`;
  if (unreadableReason === undefined) return recordTextComposers[fate](effective);
  return replacedRecordTextComposers[fate]({ effective, unreadableReason });
};

const composeCopyLines = ({ plan: { paths, destination }, fates, unreadableReason }) => {
  const { kit, local, effective } = paths;
  const { effectiveState, recordWrite } = destination;
  return [
    `${effective}: ${copyTextComposers[effectiveState]({ fate: fates.effective, kit, local })}`,
    `${RECORD_PATH}: ${composeRecordText({ effective, recordWrite, fate: fates.record, unreadableReason })}`,
  ];
};

const composeMergeLine = ({ plan: { name, paths, templateDigest, destination }, fates, kitRoot, cwd }) => {
  const { kit, local, effective } = paths;
  const rulesCommand = shellQuoteArg(join(kitRoot, TOOLS_DIRECTORY, rulesCommandPath));
  const recordCommand = `node ${rulesCommand} --record --theme ${name} --kit ${templateDigest} --local ${destination.localDigest} --effective <the sha256 of the merged file> --cwd ${shellQuoteArg(cwd)}`;
  const condition = fates.kit === UNWRITTEN_FATE ? ` — this command holds once the real run has written ${kit}` : EMPTY_TEXT;
  return `merge needed — merge ${kit} and ${local} into ${effective}: by meaning, the local file wins a conflict, each rule appears once, only the final meaning is written, with no mark of where a rule came from, `
    + `the merged file takes the frontmatter of ${kit}, with a higher maxLines where the merged rules need more lines, and the user is shown what changed; then record it: ${recordCommand}${condition}`;
};

const destinationComposers = Object.freeze({
  pending: (request) => [composeMergeLine(request)],
  merged: ({ plan: { paths: { kit, local, effective } } }) => [`${effective}: already the recorded merge of ${kit} and ${local} — nothing written`],
  copy: composeCopyLines,
});

export const composeThemeLines = ({ plan, fates, kitRoot, cwd, unreadableReason }) => [
  composeKitLine(plan, fates.kit),
  ...destinationComposers[plan.destination.mode]({ plan, fates, kitRoot, cwd, unreadableReason }),
];

export const composeUnsuppliedLine = ({ themeName, kitPath, isKitAbsent }) =>
  `${kitPath}: ${isKitAbsent ? 'not laid' : 'left as it is'} — no installed engine supplies the ${themeName} rules theme; install or refresh it with npx ${enginePackage}@latest init`;

// ── the failure texts, each beside the cause the op names ────────────────────────────────────────

const templateFailureComposers = Object.freeze({
  kit: ({ template, message }) => `the bundled template ${template} could not be read, so nothing was written — reinstall the kit. ${message}`,
  engine: ({ template, message }) => `the installed engine's template ${template} could not be read, so nothing was written — ${message}`,
});

export const composeTemplateFailureText = ({ kitPath, template, home, message }) => `${kitPath}: ${templateFailureComposers[home]({ template, message })}`;

export const composePathFailureText = ({ path, read }) => {
  if (read.outcome !== FOREIGN_OUTCOME) return `${path}: could not be read (${read.code ?? read.outcome}) — nothing was written`;
  return `${path}: ${read.code ?? `it is a ${read.className}, not a regular file`} — nothing was read or written; resolve it by hand, then re-run`;
};

const writeFailureComposers = Object.freeze({
  refused: ({ message }) => message,
  'seed-race': () => SEED_RACE,
  'record-refused': ({ condition, message }) =>
    `the record could not vouch for the files (${condition}: ${message}), so they changed underneath this run; nothing further written, re-run when the tree is settled`,
});

export const composeWriteFailureText = ({ path, failure, written }) => {
  const landed = written.length === 0 ? NOTHING_LANDED : `already written by this run and not rolled back: ${written.join(LIST_SEPARATOR)}`;
  return `${path}: ${writeFailureComposers[failure.kind](failure)} — ${landed}`;
};
