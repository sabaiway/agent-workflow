import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ACTIVITY, EMPTY, LINE_FEED, NO_ORDER_RESTATEMENT, NO_PROOF_RESTATEMENT, NOT_FOUND, PARAGRAPH_BREAK, PLANNING_FILE, PLANNING_HEADING, SECTION_LEAD, SECTION_MARKER,
  SINGLE_OCCURRENCE, TEST_ORDER, TEST_PROOF, UNCOVERED_FIX_IS_A_STORY, UTF8, listHeadings, normalize, readLastSection, readNormalizedSection, referencesRoot,
} from './canon-text.test.mjs';

const PROCEDURES_FILE = 'procedures.md';
const activityNames = Object.values(ACTIVITY);
const AUTHORING_STEP = Object.freeze({ research: 1, draft: 2, selfReview: 3, review: 4, fold: 5, approval: 6 });
const EXECUTION_STEP = Object.freeze({ dispatch: 2, implement: 3, selfReview: 4, review: 5, gates: 6, closing: 8 });
const EPIC_STEP = Object.freeze({ draft: 2, review: 4 });
const SPLIT_STEP = Object.freeze({ moduleList: 1, split: 3 });
const TRIAGE_STEP = Object.freeze({ fold: 6 });
const TASK_STEP = Object.freeze({ prompt: 1, verify: 3, return: 4 });
const ROUTINE_STEP = Object.freeze({ verify: 4 });
const FOUR_STEP_NUMBERS = Object.freeze([1, 2, 3, 4]);
const SIX_STEP_NUMBERS = Object.freeze([1, 2, 3, 4, 5, 6]);
const EIGHT_STEP_NUMBERS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]);
const TASK_STEP_TITLES = Object.freeze(['**Prompt**', '**Execute**', '**Verify**', '**Return**']);
const TRIAGE_STEP_TITLES = Object.freeze(['Record', 'Verify', 'Check', 'review {recipe}', 'Rows', 'Fold']);
const EPIC_STEP_TITLES = Object.freeze(['Brief', 'Draft', 'Check', 'review', 'Fold', 'Land']);
const SLOTS_LINE = Object.freeze({
  authoring: 'Slots: author, fold, review', execution: 'Slots: execute, review', routine: 'Slots: carrier, parallel',
  triage: 'Slots: review', epic: 'Slots: author, review', task: 'Slots: author, execute',
});
const SLOTS_CONTENT_LINE_INDEX = 1;

const PART_MARKER = '### ';
const SPLIT_PART = 'Split';
const DESIGN_CONSULT_PART = 'Design consult';
const SUBAGENT_ARM = 'Subagent:';
const CLEAN_MARK = 'CLEAN';
const DONE_MARKER = 'Definition of Done';
const RE_CHECK_MARK = '**The re-check**';
const INSTRUMENTS_MARK = 'Its instruments:';
const FINDING_SCOPE_MARK = '**Finding scope**';
const AMENDMENTS_MARK = '`amendments:`';
const PROJECT_STAGES_MARK = 'workflow:kit';
const CLEANUP_PHASE_MARK = 'Phase: Cleanup';
const DIRECT_IMPLEMENTATION = 'Otherwise implement directly.';
const DISPATCH_BRIEF_OPENING = 'The dispatch brief';
const RETIRED_TASK_BRIEF = 'each brief';
const FINAL_GATE = 'run-gates --final';
const RETIRED_LEDGER = 'review-ledger';
const STRUCTURE_COMMAND = 'plan-structure/cli.mjs <plan>';
const HELD_SESSION_SENTENCE_GROUP = Object.freeze({ start: 'when `execute` resolved to Delegated', end: 'what the delegate cannot reach.', maxBytes: 726 });

const MAX_PROCEDURES_TO_PLANNING_RATIO = 1.45;

const composeAnchor = (heading) => `*${heading}*`;
const taskAnchor = composeAnchor(PLANNING_HEADING.task);
const planningAnchors = [
  PLANNING_HEADING.moduleLedger, PLANNING_HEADING.whatGetsCut, PLANNING_HEADING.unrunSyntax, PLANNING_HEADING.readCold,
  PLANNING_HEADING.cleanup, PLANNING_HEADING.epic, PLANNING_HEADING.task,
];
const PLANNING_ONLY_TOKENS = ['Substep', '<check-id>'];
const CONVERGENCE_TOKENS = [
  '0 blockers + 0 majors', 'test-as-spec', 'no code-mechanics', 'at the diff', 'characterize-first',
  '≤2 rounds', 'crossover', 'backend divergence', 'diff-review', 'self-consistency',
  'checked syntax', 'logic-bearing',
];
const DEFERRAL_ROW_FIELDS = ['the invariant', 'the origin `file:line`', 'the narrow fix', 'its proof', 'a residual exposure declared NOT live'];
const EXECUTION_ONLY_TOKENS = ['Finding scope', 'WRITE/REMOVE', 'SUBTRACTION'];
const EXECUTION_INSTRUMENT_TOKENS = ['core-evidence degrade', FINAL_GATE, 'commit-guard --check'];
const FOLD_GROUP_TOKENS = ['--resume', 'runs the suites', 'owns the commit'];
const DISPATCH_ORDER_TOKENS = ['--coverage', 'fix the tags', STRUCTURE_COMMAND, 'generated robustness-literals block'];
const READERS_SWEEP_TOKENS = ['config key', 'registry entry', 'exported constant', 'receipt field', 'canon sentence', 'ledger row', 'stated non-goal', 'unchanged'];
const CONSULT_ORDER = ['ASK', 'WAIT', 'READ', 'accepted or corrected'];
const FOLD_ASK_TOKENS = ['raised by a **review member**', ...CONSULT_ORDER, 'folded directly'];
const RETIRED_ROUND_TOKENS = ['round render', 'review-rounds', 'ARMED flow', 'consult-attestation', 'internal-attestation', '--proposed-fix-digest', 'round-open'];
const FOLD_ASK_FORMS = [
  '`agy-review --continue --decided @f` for agy', '`codex-review plan <consult-brief>` for codex', 'a fresh re-dispatch of the same lens vehicle for a lens member',
];
const FOLD_CARRIER_TOKENS = ['resolved `fold` carrier', 'Solo', 'Subagent', 'self-consistency read'];
const taskTokens = [taskAnchor, 'no commit boundary', "row's tests"];
const TASK_RETURN_TOKENS = ['--resume', 'exec receipt'];
const TASK_ROW_TOKENS = ['When a row is carried as tasks', 'each prompt and each run'];
const TRIAGE_DONE_TOKENS = ['a checked record', 'its rows in the queue', 'the ratchet moved by exactly the rows rendered'];
const TRIAGE_COMMAND_TOKENS = ['--check <record>', '--excerpts', '--rows <record>', 'queue-audit --check'];
const EPIC_TOKENS = [
  '*The epic*', 'no commit boundary of its own', 'epic-shape-cli --check <epic>', 'epic-shape-cli --review-brief <epic>', 'never the file',
  'epic-shape-cli --fold', 'At most two rounds', '--close',
];

const SUBTRACTION_BAR = 'a repeat finding in one subarea routes to SUBTRACTION, not a fourth patch.';
const WALK_AROUND_CLAUSE = 'The review brief of EVERY member (bridge focus, agy `--facts`, the lens brief) carries the walk-around lens: for every check bullet of each governing spec, name the invariant it proves and one state that walks around it; a named state rewrites the spec BEFORE code, as a `modify` row of the plan.';
const SECOND_CASE_CLAUSE = 'When the repeat finding named by bar 2 is a second case against the same check bullet, the fold proposes the REPLACEMENT invariant — the closing clause — never an added case, and its consult asks for it.';
const STRUCTURE_BEFORE_BRIEF_CLAUSE = 'Before each diff-review or re-check brief is sent, `node <kit>/tools/plan-structure/cli.mjs <plan>` exits 0 and the brief lists every amendment entry it prints;';
const AMENDMENT_APPROVAL_CLAUSE = "An entry takes no new approval and the diff review's brief lists it.";
const EXECUTION_FOLD_ASK_CLAUSE = '**ASK**, **WAIT**, **READ** in the fold ask, ONE ask per member per round, fold only as accepted or corrected';
const ROBUSTNESS_BLOCK_CLAUSE = 'The dispatch brief — Delegated or Subagent — carries the generated robustness-literals block for every tagged row.';
const TRIAGE_FOLD_CLAUSE = '**Fold** only a false statement in shipped copy';
const AUTHORING_FOLD_CLAUSES = [
  "round two gives every member the folded artifact whole, the decided register (each round-one finding with its disposition) and each fold's diff",
  'a fold of the last round is re-read by the member that raised it, one run over the folded artifact whole, every fold diff of that round and the register; a fold not accepted, or whose re-read is not ship-class, goes to the maintainer, who cuts the clause or rules.',
  'resolving the major at altitude is a fold like any other, never a close of its own',
  'with no third round',
];
const EXECUTION_REVIEW_CLAUSES = [
  "story's staged diff",
  'a fold of the last round is re-read by its raiser inside the re-check; one not accepted or not ship-class goes to the maintainer.',
  "**The re-check** — when the staged tree moves after a member's last ship-class verdict (a fold of the last round, a tracked record edited, a version bumped), every member, the lens included, reads",
];
const EPIC_REVIEW_CLAUSES = [
  'one review-lens read over the RENDERED brief, never the file, whatever `epic.review` resolves to:',
  'so no bridge run is spent on an epic.',
];

const PROJECT_PATH_PATTERN = /docs\/|agent-workflow-kit\/|agent-workflow-engine\//u;
const FIRST_LEVEL_MAJOR_PATTERN = /(?:break of a project rule|project-rule break)[^.]*first-level file[^.]*(?:counts?|counted) as (?:a )?major[^.]*whatever[^.]*severity[^.]*section[^.]*verdict[^.]*receipt/i;
const BRIEF_CONTENT = /\b(?:brief|it)\b(?: also)? (?:includes|lists|carries|gives)\b/i;
const SENTENCE_BOUNDARY = /(?<=[.!?])\s+/u;
const STEP_LINE = /^(\d+)\. /;
const partBoundary = new RegExp(`${LINE_FEED}(?=${PART_MARKER})`);

const procedures = readFileSync(join(referencesRoot, PROCEDURES_FILE), UTF8);
const planning = readFileSync(join(referencesRoot, PLANNING_FILE), UTF8);

const readAfter = (text, marker) => text.split(marker)[1] ?? EMPTY;
const readStepNumber = (line) => STEP_LINE.exec(line)?.[1];
const getStepNumbers = (section) => section.split(LINE_FEED).map(readStepNumber).filter((number) => number !== undefined).map(Number);
const getContentLines = (text) => text.split(LINE_FEED).map((line) => line.trim()).filter(Boolean);
const extractBlock = (lines, { start, isEnd }) => {
  const remaining = lines.slice(start + 1);
  const end = remaining.findIndex(isEnd);
  return [lines[start], ...remaining.slice(0, end === NOT_FOUND ? undefined : end)].join(LINE_FEED);
};
const getSection = (text, { heading, part }) => {
  const lines = text.split(LINE_FEED);
  const start = lines.findIndex((line) => line.trim() === SECTION_MARKER + heading);
  if (start === NOT_FOUND) return undefined;
  const [main, ...parts] = extractBlock(lines, { start, isEnd: (line) => line.startsWith(SECTION_MARKER) }).split(partBoundary);
  return part === undefined ? main : parts.find((body) => body.split(LINE_FEED)[0] === PART_MARKER + part);
};
const getSlotsLine = (section) => getContentLines(section)[SLOTS_CONTENT_LINE_INDEX] ?? EMPTY;

const getStep = (section, number) => {
  const lines = section.split(LINE_FEED);
  const start = lines.findIndex((line) => readStepNumber(line) === String(number));
  assert.notEqual(start, NOT_FOUND, `numbered step ${number} exists`);
  return extractBlock(lines, { start, isEnd: (line) => readStepNumber(line) !== undefined });
};
const preamble = normalize(procedures.split(SECTION_LEAD)[0]);
const readSectionStep = (section, number) => normalize(getStep(section, number));
const readActivitySection = (activity, part) => getSection(procedures, { heading: activity, part });
const readStep = (activity, number) => readSectionStep(readActivitySection(activity), number);
const readPlace = (activity, number) => ({ place: `${activity} step ${number}`, text: readStep(activity, number) });
const readPlanningPlace = (heading) => ({ place: `planning.md ${heading}`, text: readNormalizedSection(planning, heading) });
const readReCheck = (reviewStep) => readAfter(reviewStep, RE_CHECK_MARK).split(INSTRUMENTS_MARK)[0];
const readHeldSessionGroup = (text) => {
  const start = text.indexOf(HELD_SESSION_SENTENCE_GROUP.start);
  assert.notEqual(start, NOT_FOUND, 'the held-session sentence group keeps its opening anchor');
  const end = text.indexOf(HELD_SESSION_SENTENCE_GROUP.end, start);
  assert.notEqual(end, NOT_FOUND, 'the held-session sentence group keeps its closing anchor');
  return text.slice(start, end + HELD_SESSION_SENTENCE_GROUP.end.length);
};

const assertClause = (text, clause) => assert.ok(text.includes(clause), `missing clause: ${clause}`);
const assertClauses = (text, clauses) => {
  for (const clause of clauses) assertClause(text, clause);
};
const assertStepTitles = (section, titles) => {
  for (const [index, title] of titles.entries()) assert.ok(readSectionStep(section, index + 1).includes(title), `step ${index + 1} names ${title}`);
};
const filterSentences = (text, patterns) => text.split(SENTENCE_BOUNDARY).filter((sentence) => patterns.every((pattern) => pattern.test(sentence)));
const assertSentence = (text, { catches, patterns }) => assert.ok(filterSentences(text, patterns).length > 0, `no one sentence rules out ${catches}`);
const declareSentenceCases = (rows) => {
  for (const { place, text, catches, patterns } of rows) it(`${place} rules out ${catches}`, () => assertSentence(text, { catches, patterns }));
};

const assertAuthorFoldAsk = (step) => {
  assert.match(step, /whether each fold solves its finding and adds no new problem/i);
  for (const [reason, pattern] of [
    ['one ask per member', /\bONE ask\b/i],
    ['one ask per round', /\bper round\b/i],
    ["all of that member's findings with their proposed folds", /\ball\b[^.]*\bfindings\b[^.]*\bproposed folds\b/i],
  ]) assert.match(step, pattern, `the fold ask is not ${reason}`);
  assertClauses(step, FOLD_ASK_FORMS);
  assertClauses(step, FOLD_CARRIER_TOKENS);
};
const assertExecutionFoldAsk = (step) => assertClause(step, EXECUTION_FOLD_ASK_CLAUSE);

const authoringResearch = readPlace(ACTIVITY.authoring, AUTHORING_STEP.research);
const authoringDraft = readPlace(ACTIVITY.authoring, AUTHORING_STEP.draft);
const authoringReview = readPlace(ACTIVITY.authoring, AUTHORING_STEP.review);
const authoringFold = readPlace(ACTIVITY.authoring, AUTHORING_STEP.fold);
const executionDispatch = readPlace(ACTIVITY.execution, EXECUTION_STEP.dispatch);
const executionImplement = readPlace(ACTIVITY.execution, EXECUTION_STEP.implement);
const executionReview = readPlace(ACTIVITY.execution, EXECUTION_STEP.review);
const routineVerify = readPlace(ACTIVITY.routine, ROUTINE_STEP.verify);
const taskPrompt = readPlace(ACTIVITY.task, TASK_STEP.prompt);
const taskVerify = readPlace(ACTIVITY.task, TASK_STEP.verify);

describe('procedures.md — canonical activity-procedures reference', () => {
  it('spec:plan-shape-ownership/S17 stops the ask on waits and recovers by the cause of refusal', () => {
    const author = readStep(ACTIVITY.authoring, AUTHORING_STEP.approval);
    assert.match(author, /--check <plan>.*wait note.*no yes is asked/i);
    assert.match(author, /amendment.*changes the story's claims.*record.*from its essence file.*before any work/i);
    assert.match(preamble, /waiting-on-approval.*only when.*approval check.*recording or a new yes/i);
    assert.match(preamble, /every other refusal's step.*check.*again before rendering/i);
  });

  it('declares all six activities as their own `## <activity>` section', () => {
    assert.deepEqual(listHeadings(procedures), activityNames);
  });

  for (const [activity, slotsLine] of [[ACTIVITY.authoring, SLOTS_LINE.authoring], [ACTIVITY.execution, SLOTS_LINE.execution]]) {
    it(`${activity} declares \`${slotsLine}\` as its first content line`, () => {
      assert.equal(getSlotsLine(readActivitySection(activity)), slotsLine);
    });
  }

  it('binds to planning.md by named anchor — every anchor is a live heading, no numbered pointer', () => {
    const headings = listHeadings(planning);
    const flattened = normalize(procedures);
    for (const anchor of planningAnchors) {
      assert.ok(flattened.includes(composeAnchor(anchor)), `names the planning.md anchor *${anchor}*`);
      assert.ok(headings.includes(anchor), `planning.md still carries the heading "${anchor}"`);
    }
    assert.doesNotMatch(flattened, /planning\.md\)? ?§/, 'no numbered pointer into planning.md');
    for (const token of PLANNING_ONLY_TOKENS) assert.ok(!procedures.includes(token), `does not restate the planning.md vocabulary or row grammar (${token})`);
  });

  it('lands the regression-free and convergence tokens in the procedures region', () => {
    const start = procedures.indexOf(SECTION_MARKER + ACTIVITY.authoring);
    assert.notEqual(start, NOT_FOUND, 'has a plan-authoring region');
    const region = procedures.slice(start).toLowerCase();
    for (const token of CONVERGENCE_TOKENS) {
      assert.ok(region.includes(token), `procedures region carries the "${token}" token`);
    }
  });

  it('pins the per-round emission (round N · finding-origin · per-backend verdict) in BOTH activity sections', () => {
    for (const activity of [ACTIVITY.authoring, ACTIVITY.execution]) {
      const section = readActivitySection(activity);
      assert.match(section, /round N/, `${activity} §5 requires the per-round emission (round N)`);
      assert.match(section, /finding-origin/i, `${activity} §5 emits a finding-origin tally`);
      assert.match(section, /per-backend verdict/i, `${activity} §5 emits a per-backend verdict`);
    }
  });

  it('the plan-execution review STEP (5) carries the finding-scope rule + the two round bars; plan-authoring carries none', () => {
    const reviewStep = readStep(ACTIVITY.execution, EXECUTION_STEP.review);
    assert.match(reviewStep, /\*\*Finding scope\*\*/, 'the rule is named');
    assert.match(reviewStep, /NAMES the invariant its fix enforces, BEFORE the edit/, 'the decision is pre-edit, not post-hoc');
    assert.match(reviewStep, /\*\*fold here\*\*/, 'the in-scope arm');
    assert.match(reviewStep, /\*\*narrow fix\*\* for the found site ships now/, 'the deferral arm ships the narrow fix first');
    assert.match(reviewStep, /ONLY the generalization is queued/, 'only the generalization defers');
    for (const field of DEFERRAL_ROW_FIELDS) {
      assert.ok(reviewStep.includes(field), `a deferral row carries the field "${field}"`);
    }
    assert.match(reviewStep, /\*\*blocking\*\* — the phase does not close, and it is never queued/, 'the blocking arm is never a queue row');
    assert.match(reviewStep, /finding counts only if it changes a (?:\*\*)?WRITE\/REMOVE decision(?:\*\*)?,? (?:or )?is a false statement in shipped text,? or is a break of a project rule in a first-level file/, 'bar 1 — what counts as a finding');
    assert.match(readAfter(reviewStep, FINDING_SCOPE_MARK), /(?:break of a project rule|project-rule break)[^.]*first-level file[^.]*never (?:queued|sent to debt)/i, 'a first-level rule break is never queued');
    assertClause(reviewStep, SUBTRACTION_BAR);
    const authoring = normalize(readActivitySection(ACTIVITY.authoring));
    for (const token of EXECUTION_ONLY_TOKENS) {
      assert.ok(!authoring.includes(token), `plan-authoring must not carry "${token}" — the rule is plan-execution-scoped`);
    }
  });

  it('split Module list names violations and split carries fixes that change no contract, case or printed text', () => {
    const split = readActivitySection(ACTIVITY.execution, SPLIT_PART);
    const moduleList = readSectionStep(split, SPLIT_STEP.moduleList);
    assert.match(moduleList, /Goal and boundary[^.]*per moved file[^.]*recorded violations[^.]*(?:lens[^.]*rule breaks|rule breaks[^.]*lens)/i, 'the Goal and boundary names recorded violations and lens rule breaks per moved file');
    assert.doesNotMatch(moduleList, /ledger row per moved file[^.]*recorded violations/i, 'the 200-byte ledger row never carries the violation list');
    const splitStep = readSectionStep(split, SPLIT_STEP.split);
    assert.match(splitStep, /(?:carries|includes)[^.]*fixes[^.]*change no contract, case or printed text/i);
    assert.match(splitStep, UNCOVERED_FIX_IS_A_STORY, 'a fix in uncovered code makes the work a story');
  });

  it('pins the walk-around and second-case sentences in only their owning activity', () => {
    const authoring = readActivitySection(ACTIVITY.authoring);
    const execution = readActivitySection(ACTIVITY.execution);
    assert.ok(readSectionStep(authoring, AUTHORING_STEP.review).includes(WALK_AROUND_CLAUSE));
    assert.ok(!authoring.includes(SECOND_CASE_CLAUSE));
    const reviewStep = readSectionStep(execution, EXECUTION_STEP.review);
    assert.ok(reviewStep.includes(SECOND_CASE_CLAUSE));
    assert.ok(reviewStep.indexOf(SECOND_CASE_CLAUSE) > reviewStep.indexOf(SUBTRACTION_BAR), 'the second-case sentence follows bar 2 inside step 5');
    assert.ok(!execution.includes(WALK_AROUND_CLAUSE));
  });

  it('the plan-execution review STEP (5) names the degrade record and the final-gate instruments (incl. commit-guard --check); plan-authoring never does', () => {
    for (const token of EXECUTION_INSTRUMENT_TOKENS) assert.ok(executionReview.text.includes(token), `plan-execution step 5 names "${token}"`);
    const authoring = readActivitySection(ACTIVITY.authoring);
    assert.ok(!authoring.includes(FINAL_GATE) && !authoring.includes(RETIRED_LEDGER), 'plan-authoring points at neither the plan-execution loop instruments nor the retired ledger');
  });

  it('spec:held-session/S6 pins that plan-execution step 5 names no held id, no substitution and no fold brief', () => {
    const execution = readActivitySection(ACTIVITY.execution);
    const reviewStep = readSectionStep(execution, EXECUTION_STEP.review);
    const group = readHeldSessionGroup(reviewStep);
    for (const [name, pattern] of [['a held id', /held id/i], ['a substitution', /substitution/i], ['<fold-brief>', /<fold-brief>/], ["a hold until the row's commit", /held until the row's commit/]]) {
      assert.doesNotMatch(reviewStep, pattern, `S6: step 5 still names ${name}`);
    }
    for (const token of FOLD_GROUP_TOKENS) assert.ok(group.includes(token), `S6: the fold group lost ${token}`);
    assert.deepEqual(getStepNumbers(execution), EIGHT_STEP_NUMBERS);
  });

  it('spec:plan-structure/S9 plan-execution pins coverage-to-brief order and review amendments, and planning caps the approved part and defines amendments', () => {
    const execution = readActivitySection(ACTIVITY.execution);
    const dispatchStep = readSectionStep(execution, EXECUTION_STEP.dispatch);
    const positions = DISPATCH_ORDER_TOKENS.map((token) => dispatchStep.indexOf(token));
    assert.ok(positions.every((position, index) => position !== NOT_FOUND && (index === 0 || position > positions[index - 1])), `coverage, tags, structure command, block order: ${positions.join(' < ')}`);
    assert.ok(dispatchStep.indexOf(DIRECT_IMPLEMENTATION) < dispatchStep.indexOf(DISPATCH_BRIEF_OPENING), 'direct implementation precedes the dispatch brief');
    assert.doesNotMatch(dispatchStep, /plan-shape --check/);
    const reviewStep = readSectionStep(execution, EXECUTION_STEP.review);
    assertClause(reviewStep, STRUCTURE_BEFORE_BRIEF_CLAUSE);
    assert.doesNotMatch(reviewStep, /(?:after|once) (?:each |a |the )?(?:diff-review or re-check )?brief (?:is |was )?sent[^.]*plan-structure/);
    const shape = normalize(getSection(planning, { heading: PLANNING_HEADING.shape }));
    assert.doesNotMatch(shape, /The whole file is capped at/);
    const amendmentParagraphs = readLastSection(planning, PLANNING_HEADING.moduleLedger).split(PARAGRAPH_BREAK).filter((paragraph) => paragraph.includes(AMENDMENTS_MARK));
    assert.equal(amendmentParagraphs.length, SINGLE_OCCURRENCE, 'Module ledger has exactly one `amendments:` paragraph');
    const amendment = normalize(amendmentParagraphs[0]);
    assert.ok(amendment.includes(STRUCTURE_COMMAND));
    assert.match(amendment, /\breturn\w* to the spec review\b/i);
    assertClause(amendment, AMENDMENT_APPROVAL_CLAUSE);
    assert.doesNotMatch(amendment, /(?:an|each|every) (?:amendment )?entry (?:takes|needs|requires) (?:a )?(?:new )?(?:approval|yes)|(?:approval|yes) (?:is required|must be asked) for (?:an|each|every) (?:amendment )?entry/i);
    assert.doesNotMatch(amendment, /\b(?:budgets?|(?:size|tolerance) bands?|rais(?:e[sd]?|ing))\b|--write-baseline/i);
  });

  it('spec:plan-review-loop/S48 plan-authoring checks the exact plan before each review brief and approval and carries the current note', () => {
    const authoring = readActivitySection(ACTIVITY.authoring);
    const review = readSectionStep(authoring, AUTHORING_STEP.review);
    const approval = readSectionStep(authoring, AUTHORING_STEP.approval);
    assert.match(approval, /plan-shape-cli\.mjs --check <plan>.*?\bpresent\w*\b/i, 'step 6 checks the exact plan before presenting it');
    assert.match(review, /plan-shape-cli\.mjs --check <plan>.*?\bbrief\b/i, 'step 4 names the exact-plan check before its brief');
    assert.match(review, /\bbefore\b[^.]*\b(?:each|every)\b[^.]*\bbrief\b/i, 'the check precedes each review brief');

    const printedNote = /\b(?=[^.!?]*\b(?:carr\w*|includ\w*|present\w*)\b)(?=[^.!?]*\bprint\w*\b)[^.!?]*\bnote\b/i;
    assert.match(review, printedNote, 'the brief carries the note printed by its check');
    assert.match(approval, printedNote, 'the approval carries the note printed by its check');
    const dropsEarlierNote = /\b(?=[^.!?]*\bdrop\w*\b)(?=[^.!?]*\bearlier\b)(?=[^.!?]*\bnote\b)[^.!?]*\bprint\w* (?:none|nothing|no note)\b/i;
    assert.match(review, dropsEarlierNote, 'step 4 drops an earlier note when its check prints none');
    assert.match(approval, dropsEarlierNote, 'step 6 drops an earlier note when its check prints none');
  });

  it('spec:story-flow/S22 Draft decides layout before implementation code and judges size at the diff', () => {
    const section = readActivitySection(ACTIVITY.authoring);
    const draft = readSectionStep(section, AUTHORING_STEP.draft);
    assert.ok(draft.includes(composeAnchor(PLANNING_HEADING.moduleLedger)), 'the Draft step points at the ledger');
    assert.ok(readSectionStep(section, AUTHORING_STEP.selfReview).includes(composeAnchor(PLANNING_HEADING.whatGetsCut)), 'the Self-review step applies the subtraction rubric');
    assert.ok(!readActivitySection(ACTIVITY.execution).includes(PLANNING_HEADING.moduleLedger), 'the layout rule lives in plan-authoring');
    assert.match(draft, /\*Module ledger\*[^.]*\b(?:decides|determines|sets|settles)\b[^.]*\blayout\b[^.]*\bbefore any implementation code is written\b/i);
    assert.match(draft, /\b(?:judg\w*[^.]*\bsize|size\b[^.]*\bjudg\w*)\b[^.]*\bat the diff\b/i);
    assert.match(draft, /\bnever in a plan\b/i);
    assert.doesNotMatch(draft, /\b(?:budgets?|backstops?)\b/i);
  });

  it('plan-authoring step 3 opens with the readers sweep before its existing checks', () => {
    const selfReviewStep = readStep(ACTIVITY.authoring, AUTHORING_STEP.selfReview);
    assert.match(selfReviewStep, /^3\. \*\*Self-review\*\* — run the \*\*readers sweep before the first review\*\*/u);
    for (const token of READERS_SWEEP_TOKENS) {
      assert.ok(selfReviewStep.includes(token), `readers sweep names ${token}`);
    }
  });

  it('both step 5s ASK each raising member ONE ask per round, WAIT and READ before the fold edit, with no armed sequence or round render (spec:plan-review-loop/S18)', () => {
    for (const [activity, number, assertFoldAsk] of [[ACTIVITY.authoring, AUTHORING_STEP.fold, assertAuthorFoldAsk], [ACTIVITY.execution, EXECUTION_STEP.review, assertExecutionFoldAsk]]) {
      const reviewStep = readStep(activity, number);
      for (const token of FOLD_ASK_TOKENS) assert.ok(reviewStep.includes(token), `${activity} names ${token}`);
      assertFoldAsk(reviewStep);
      assert.ok(CONSULT_ORDER.every((token, index) => index === 0 || reviewStep.indexOf(CONSULT_ORDER[index - 1]) < reviewStep.indexOf(token)), `${activity} consult order`);
      for (const token of RETIRED_ROUND_TOKENS) assert.ok(!reviewStep.includes(token), `${activity} step 5 still names the round render or the armed sequence (${token})`);
    }
  });

  it('carries the terse ExitPlanMode and recipe-fidelity pointers', () => {
    assert.match(procedures, /ExitPlanMode/, 'names the ExitPlanMode boundary');
    assert.match(procedures, /recipe fidelity/i, 'names recipe fidelity');
    assert.match(procedures, /every round/i, 'every named backend every round');
  });

  it('pins the review lens inside both activity sections; the plan-prose rubric judges plans only', () => {
    const planAuthoring = readActivitySection(ACTIVITY.authoring);
    const planExecution = readActivitySection(ACTIVITY.execution);

    for (const section of [planAuthoring, planExecution]) {
      assert.match(section, /fold by code/i, 'section carries the fold-by-code lens');
      assert.match(section, /planning\.md/, 'section references planning.md');
    }
    assert.ok(!planExecution.includes(PLANNING_HEADING.whatGetsCut), 'the plan-prose rubric never judges a code change');
    assert.match(planExecution, /ledger row/, 'execution self-review is bound to the ledger row');
  });

  it('carries the load-bearing "Delegated → dispatch first" phrasing', () => {
    assert.match(
      procedures,
      /Delegated[^]*?dispatch execution FIRST/i,
      'plan-execution dispatches a Delegated execution before integrating',
    );
  });

  it('states the commit rule as a commit-BOUNDARY rule (not every activity commits; a backend never commits)', () => {
    const flattened = normalize(procedures).toLowerCase();
    assert.match(flattened, /when an activity has a commit boundary, the orchestrator owns that commit/, 'the rule is conditional on a commit boundary');
    assert.match(flattened, /never commits/, 'a backend never commits');
    assert.match(flattened, /ends at \*?\*?approval/, 'plan-authoring produces no commit (ends at approval)');
    assert.match(flattened, /plans are ephemeral, never committed/, 'plans are ephemeral and never committed');
    assert.match(procedures, /orchestration\.md/, 'cross-references the commit-rule canon');
  });

  it('stays GENERIC — no concrete project release-publishing bake-in', () => {
    assert.deepEqual([/outside the `workflow:kit`\s+block/.test(procedures), /workflow:methodology/.test(procedures)], [true, false], 'defers project stages to the project text outside the kit block, never the retired slot');
    const closing = readStep(ACTIVITY.execution, EXECUTION_STEP.closing);
    const atStages = closing.indexOf(PROJECT_STAGES_MARK);
    const atCleanup = closing.indexOf(CLEANUP_PHASE_MARK);
    assert.ok(atStages !== NOT_FOUND && atCleanup !== NOT_FOUND && atStages < atCleanup, 'plan-execution closes with the project stages, then Phase: Cleanup');
    assert.ok(!/release-engineering/.test(procedures), 'no concrete release-engineering skill bake-in');
    assert.ok(!/release-marketing/.test(procedures), 'no concrete release-marketing skill bake-in');
    assert.ok(!/Phase:\s*Release Publishing/i.test(procedures), 'no mandatory Release-Publishing phase bake-in');
  });

  it('is terse — stays within a bounded margin of the planning.md canon it binds to', () => {
    const sentenceGroup = readHeldSessionGroup(procedures);
    assert.ok(Buffer.byteLength(sentenceGroup, UTF8) < HELD_SESSION_SENTENCE_GROUP.maxBytes, 'the held-session sentence group stays under its own byte cap');
    assert.ok(procedures.length - sentenceGroup.length < planning.length * MAX_PROCEDURES_TO_PLANNING_RATIO, 'the procedures canon stays a terse pointer, not a restatement of planning.md');
  });

  it('tells the agent to READ the orchestration preference at session start', () => {
    const flattened = normalize(procedures);
    assert.match(flattened, /at the start of a planning or execution session, read/i, 'a read-at-start clause');
    assert.match(procedures, /docs\/ai\/orchestration\.json/, 'names the config to read');
    assert.match(procedures, /set-recipe/, 'points at the set-recipe writer');
  });

  it('tells the agent to READ the autonomy policy at the same session-start moment', () => {
    const flattened = normalize(procedures);
    assert.match(flattened, /Read the \*\*autonomy policy\*\* the same way and at the same moment/i, 'the autonomy read-at-start clause');
    assert.match(procedures, /docs\/ai\/autonomy\.json/, 'names the policy file to read');
    assert.match(flattened, /computed defaults ARE the policy/i, 'absent-file semantics stated');
    assert.match(flattened, /malformed\s+→ STOP loudly, never guess/i, 'malformed is a loud STOP');
    assert.match(procedures, /set-autonomy/, 'points at the set-autonomy writer');
    assert.match(flattened, /orchestration\.md.*§7/, 'points at the §7 policy canon, never restates it');
  });

  describe('spec:stage-render/S8 the start recovery, new parts, recorded approval and dispatch part', () => {
    it('the start renders the next-session line and names every recovery trigger', () => {
      assert.match(preamble, /\brender\w*\b[^.]*\bnext[- ]session\b|\bnext[- ]session\b[^.]*\brender\w*\b/i);
      assert.match(preamble, /\bstart prompt\b[^.]*\bcommand\b|\bcommand\b[^.]*\bstart prompt\b/i);
      assert.match(preamble, /\bfirst line\b[^.]*\blabel\b|\blabel\b[^.]*\bfirst line\b/i);
      assert.match(preamble, /\b(?:no|not an?)\b[^.]*\bexplicit opening\b/i);
      assert.match(preamble, /\b(?:render\w*|rendered stage)\b[^.]*\b(?:differs?|different|mismatch)\b[^.]*\b(?:says? so|report\w*|tell\w*|state\w*)\b|\b(?:says? so|report\w*|tell\w*|state\w*)\b[^.]*\b(?:render\w*|rendered stage)\b[^.]*\b(?:differs?|different|mismatch)\b/i);
      assert.match(preamble, /\b(?:render\w*\b[^.]*\bsucceed\w*|successful render\w*)\b[^.]*\b(?:no|never|not)\b[^.]*\brecover\w*\b|\b(?:no|never|not)\b[^.]*\brecover\w*\b[^.]*\b(?:successful render\w*|render\w*\b[^.]*\bsucceed\w*)\b/i);
      for (const phrase of [
        /\brecover\w*\b/i, /\b(?:no|absent|missing)\b[^.;]*\b(?:section|Next session)\b/i, /\bfree[- ]text\b/i,
        /\bslot file\b[^.]*\b(?:absent|missing)\b/i, /\bslot file\b[^.]*\brefus\w*\b/i,
        /\brecord-gated\b[^.]*\b(?:no matching record|no record match\w*|record does not match)\b/i,
        /\b(?:another|different|wrong) plan\b/i, /\b(?:another|different|wrong) (?:plan(?: or| and) (?:another )?)?stage\b/i,
      ]) assert.match(preamble, phrase);
    });

    it('the recovery writes waiting-on-approval without a matching record, tests by default with a match, and the named stage otherwise', () => {
      assert.match(preamble, /\bwaiting-on-approval\b[^.]*\b(?:no matching record|no record match\w*|without a match)\b|\b(?:no matching record|no record match\w*|without a match)\b[^.]*\bwaiting-on-approval\b/i);
      assert.match(preamble, /\b(?:matching record|record matches|with a match)\b[^.]*\btests\b|\btests\b[^.]*\b(?:matching record|record matches|with a match)\b/i);
      assert.match(preamble, /\btests\b[^.]*\b(?:none|no stage|default)\b|\b(?:none|no stage|default)\b[^.]*\btests\b/i);
      assert.match(preamble, /\b(?:not record-gated|non-record-gated)\b[^.]*\b(?:as named|named stage|opened for)\b/i);
      assert.match(preamble, /\b(?:no plan|name[s]? no plan)\b[^.]*\b(?:as named|named stage|opened for)\b/i);
      assert.match(preamble, /\bwriter\b|--write\b/i);
      assert.doesNotMatch(preamble, /\bnever\s+overwrite\b|\bwrite\s+another\b/i);
      assert.match(preamble, /\bwrite\w*\b[^.]*\b(?:one|single|same) slot file\b[^.]*\b(?:over|overwriting|replacing)\b[^.]*\bvalid\w*\b|\boverwrite\w*\b[^.]*\bvalid\w*\b[^.]*\b(?:one|single|same) slot file\b/i);
      assert.match(preamble, /\bempty-queue\b[^.]*\b(?:user|maintainer)\b[^.]*\bno work\b|\b(?:user|maintainer)\b[^.]*\bno work\b[^.]*\bempty-queue\b/i);
    });

    for (const [activity, part] of [[ACTIVITY.epic, DESIGN_CONSULT_PART], [ACTIVITY.execution, SPLIT_PART]]) {
      it(`${activity} contains the ${part} part with steps 1–4 and no Slots line`, () => {
        const body = readActivitySection(activity, part);
        assert.ok(body, `### ${part} inside ## ${activity}`);
        assert.deepEqual(getStepNumbers(body), FOUR_STEP_NUMBERS);
        assert.doesNotMatch(body, /^\s*Slots:/m);
      });
    }

    it('authoring steps 2 and 3 name the scenario instead of writing a test before approval and sweep by name and value', () => {
      const draft = readStep(ACTIVITY.authoring, AUTHORING_STEP.draft);
      assert.match(draft, /\b(?:no|never|not)\b[^.]*\btest\b[^.]*\bapproval\b|\bbefore (?:the )?approval\b[^.]*\b(?:no|never|not)\b[^.]*\btest\b/i);
      assert.match(draft, /\bfold\w*\b[^.]*\bscenario\b|\bscenario\b[^.]*\bfold\w*\b/i);
      const sweep = readStep(ACTIVITY.authoring, AUTHORING_STEP.selfReview);
      assert.match(sweep, /by (?:its )?name and by (?:its )?value/i);
      assert.match(sweep, /(?:bounded|limited|only|every reader)[^.]*\b(?:search|instrument|tool)\b[^.]*\b(?:lists?|returns?|finds?)\b/i);
    });

    it('authoring step 6 presents the essence and records the yes; Definition of Done names the record and next-session line', () => {
      const approval = readStep(ACTIVITY.authoring, AUTHORING_STEP.approval);
      assert.match(approval, /\b(?:present|show)\w*\b[^.]*\bessence\b/i);
      assert.match(approval, /\byes\b.*plan-approval\/cli\.mjs record\b|plan-approval\/cli\.mjs record\b.*\byes\b/i);
      const done = readAfter(readActivitySection(ACTIVITY.authoring), DONE_MARKER);
      for (const phrase of [/approval record/i, /next-session line/i, /without the user asking/i, /Phase: Cleanup/]) assert.match(done, phrase);
    });

    for (const [activity, step, prompt] of [[ACTIVITY.execution, EXECUTION_STEP.dispatch, 'brief'], [ACTIVITY.execution, EXECUTION_STEP.review, 'fold prompt'], [ACTIVITY.task, TASK_STEP.prompt, 'prompt']]) {
      it(`${activity} step ${step} carries the dispatch part in its ${prompt}`, () => {
        assert.match(readStep(activity, step), /aw-plan-approval|stage-render\/cli\.mjs --dispatch\b/);
      });
    }
  });

  it('pins the communication contract (deliver the artifact inline; never a bare pointer as a substitute)', () => {
    const flattened = normalize(procedures);
    assert.match(flattened, /Communication contract/i);
    assert.match(flattened, /delivers the artifact \*\*inline\*\*/, 'deliver the artifact inline');
    assert.match(procedures, /see §X/, 'names the banned bare-pointer anti-pattern');
  });

  describe('spec:carriers/S10 — the author slots dispatch the author vehicle under the agent-list condition', () => {
    const assertAuthorDispatch = (arm) => {
      assert.match(arm, /\bauthor vehicle\b/i, 'the author vehicle carries the authoring slice');
      assert.match(arm, /orchestration\.md[^.]*§4|§4[^.]*orchestration\.md/i, 'the dispatch points to orchestration.md §4');
      assert.match(arm, /\bcondition\b|\bagent[- ]list\b/i, 'the reference is to the agent-list condition');
    };

    it('plan-authoring step 2 drafts the plan and spec rows on the author vehicle; the execution branch rides beside Delegated', () => {
      const draft = readStep(ACTIVITY.authoring, AUTHORING_STEP.draft);
      assert.match(draft, /The resolved `author` carrier drafts/, 'the Draft step resolves the author carrier');
      assert.match(draft, /Solo: the orchestrator writes it/, 'the Solo arm writes the plan itself');
      assert.match(draft, /Subagent: the orchestrator writes a BRIEF/, 'the Subagent arm starts from a brief');
      assert.match(draft, /goal, governing specs, ledger\s+constraints, files/, 'what the brief carries');
      assert.match(draft, /drafts the plan and any `create` \/ `modify` spec row from it/, 'the author vehicle drafts the plan and its spec rows');
      assertAuthorDispatch(readAfter(draft, SUBAGENT_ARM));
      assert.match(draft, /reviews the draft as its own before step 3/, 'the orchestrator owns the draft it accepts');
      const dispatch = readStep(ACTIVITY.execution, EXECUTION_STEP.dispatch);
      assert.match(dispatch, /\*\*If `execute` resolved to Subagent\*\*, split the ledger into file-disjoint slices/, 'the subagent branch splits the ledger');
      assert.match(dispatch, /exact wording where wording is a red line/, 'wording is copied where it is a red line');
      assert.match(dispatch, /the executor vehicle in the background/, 'the dispatch is backgrounded');
      assert.match(dispatch, /For either recipe, verify every returned slice by running its suites yourself before step 3/, 'the orchestrator verifies every returned slice, a Delegated one included');
    });

    it('plan-authoring step 5 folds the round on the author vehicle', () => {
      const fold = readStep(ACTIVITY.authoring, AUTHORING_STEP.fold);
      const arm = readAfter(fold, SUBAGENT_ARM).split(CLEAN_MARK)[0];
      assert.match(arm, /round's findings with their dispositions/, 'the slice is the round and its dispositions');
      assertAuthorDispatch(arm);
    });

    it('epic step 2 drafts from the brief on the author vehicle', () => {
      const draft = readStep(ACTIVITY.epic, EPIC_STEP.draft);
      const arm = readAfter(draft, SUBAGENT_ARM);
      assert.match(arm, /the orchestrator writes the brief of step 1/, 'the orchestrator supplies the brief');
      assertAuthorDispatch(arm);
    });
  });

  it('S8 pins the generated robustness block in the plan-execution dispatch brief (spec:robustness-literals/S8)', () => {
    const dispatch = readStep(ACTIVITY.execution, EXECUTION_STEP.dispatch);
    assertClause(dispatch, ROBUSTNESS_BLOCK_CLAUSE);
  });

  it(`the routine activity declares \`${SLOTS_LINE.routine}\` and carries its five steps`, () => {
    const routine = readActivitySection(ACTIVITY.routine);
    assert.equal(getSlotsLine(routine), SLOTS_LINE.routine);
    const flattened = normalize(routine);
    assert.match(flattened, /1\. \*\*Name the chore and its slices\*\*/, 'step 1 names the chore and its slices');
    assert.match(flattened, /each slice bounded and file-disjoint/, 'the slices are bounded and file-disjoint');
    assert.match(flattened, /2\. \*\*Resolve the recipe\*\* — `carrier` and `parallel` from `docs\/ai\/orchestration\.json` \+ readiness/, 'step 2 resolves both slots');
    assert.match(flattened, /`--override <slot>=<value>` per run/, 'the per-run override');
    assert.match(flattened, /3\. \*\*Carry it\*\* — Solo: the orchestrator does it\. Subagent classifies each slice: read-only \(a sweep, gate triage\) rides its placed read-only vehicle, or is carried Solo with a stated reason when that vehicle is absent; write-capable \(a regeneration, a fixture build\) rides the executor\./, 'step 3 picks the vehicle by the slice class, never the executor for read-only work');
    assert.match(flattened, /never the changelog/, 'the changelog stays the orchestrator\'s');
    assert.match(flattened, /concurrently when `parallel` is on/, 'the parallel switch drives concurrency');
    assert.match(flattened, /4\. \*\*Verify\*\* — every returned slice, by running its suites yourself/, 'step 4 verifies every returned slice');
    assert.match(flattened, /5\. \*\*The commit boundary is unchanged\*\* — when an accepted slice changed the tree, the orchestrator alone commits; a read-only chore has no commit boundary; a carrier never commits/, 'step 5 keeps the commit boundary, and a read-only chore has none');
  });

  describe('epic and task canon (spec:carriers/S17)', () => {
    it('task carries its slots and the four steps Prompt, Execute, Verify, Return, with no retired tool and no held session (spec:carriers/S21)', () => {
      const section = readActivitySection(ACTIVITY.task);
      assert.equal(getSlotsLine(section), SLOTS_LINE.task);
      assert.deepEqual(getStepNumbers(section), FOUR_STEP_NUMBERS, 'S21: task has four steps');
      assertStepTitles(section, TASK_STEP_TITLES);
      const flattened = normalize(section);
      const returnStep = readSectionStep(section, TASK_STEP.return);
      for (const token of taskTokens) assert.ok(flattened.includes(token), `S21: task names ${token}`);
      for (const [name, pattern] of [['checkpoint', /checkpoint/i], ['task-brief', /task-brief/], ['stamp', /\bstamp\b/], ['dispatch open', /dispatch open/], ['--dispatch', /--dispatch\b/], ['a held session', /held[- ]session/i], ["a brief's chain", /chain/]]) assert.doesNotMatch(flattened, pattern, `S21: task still names ${name}`);
      for (const token of TASK_RETURN_TOKENS) assert.ok(returnStep.includes(token), `S21: Return folds on the run's receipt session (${token})`);
    });
    it('keeps epic and task project-neutral', () => {
      for (const activity of [ACTIVITY.epic, ACTIVITY.task]) {
        const section = readActivitySection(activity);
        assert.doesNotMatch(section, PROJECT_PATH_PATTERN, `${activity} stays project-neutral`);
      }
    });
    it('plan-execution step 2 names each prompt and each run of a row carried as tasks and keeps the row boundary', () => {
      const section = readActivitySection(ACTIVITY.execution);
      const dispatchStep = readSectionStep(section, EXECUTION_STEP.dispatch);
      for (const token of TASK_ROW_TOKENS) assert.ok(dispatchStep.includes(token), `S17: step 2 names ${token}`);
      assert.ok(!dispatchStep.includes(RETIRED_TASK_BRIEF), 'S17: step 2 still carries each brief');
    });
  });

  describe('feedback-triage canon [spec:feedback-triage/S12]', () => {
    it('carries the review-only six-step procedure and its completion rule', () => {
      const section = readActivitySection(ACTIVITY.triage);
      assert.equal(getSlotsLine(section), SLOTS_LINE.triage);
      assert.deepEqual(getStepNumbers(section), SIX_STEP_NUMBERS);
      assertStepTitles(section, TRIAGE_STEP_TITLES);
      assertClause(readStep(ACTIVITY.triage, TRIAGE_STEP.fold), TRIAGE_FOLD_CLAUSE);
      const done = getContentLines(section).find((line) => line.includes(DONE_MARKER)) ?? EMPTY;
      for (const token of TRIAGE_DONE_TOKENS) assert.ok(done.includes(token), `Definition of Done names ${token}`);
      for (const token of TRIAGE_COMMAND_TOKENS) assert.ok(section.includes(token), `section names ${token}`);
      assert.doesNotMatch(section, PROJECT_PATH_PATTERN, 'the canon stays project-neutral');
    });
  });

  it('spec:story-flow/S11 plan-authoring folds, re-reads and never sends a first-level rule break to debt', () => {
    const fold = readStep(ACTIVITY.authoring, AUTHORING_STEP.fold);
    assertClauses(fold, AUTHORING_FOLD_CLAUSES);
    assert.doesNotMatch(fold, /fixable-bug|inherent-layer-residual|\*\*escalate\*\*/);
    assert.match(fold, /real minor(?: goes to the debt queue[^.]*(?:never|not)[^.]*(?:break of a project rule|project-rule break) in a first-level file|[^.]*(?:never|not)[^.]*(?:break of a project rule|project-rule break) in a first-level file[^.]*goes to the debt queue)/i, 'S11: during rounds a first-level rule break never goes to debt');
    assert.match(fold, /After the last round[^.]*real minor(?:[^.]*debt queue[^.]*never[^.]*first-level|[^.]*never[^.]*first-level[^.]*debt queue)/i, 'S11: last-round rule breaks never go to debt');
    assert.match(fold, /(?:rule break|break of a project rule)[^.]*folded unless[^.]*reason/i, 'S11: a rule break is folded unless reasoned');
    assert.match(fold, FIRST_LEVEL_MAJOR_PATTERN, 'S11: count major across member scales');
    assert.match(fold, /(?:neither fixed nor reasoned)[^.]*not clean|not clean[^.]*neither fixed nor reasoned/i);
    assert.match(fold, /re-read[^.]*(?:first-level|holding (?:one|such a break))[^.]*not ship-class|first-level[^.]*re-read[^.]*not ship-class/i);
  });

  describe('spec:story-flow/S12 plan-execution reviews the staged diff, re-checks moves whole, and its briefs carry the evidence of every changed test and of every behaviour fix', () => {
    it('reviews the staged diff, re-reads folds and re-checks moves whole, and names no armed sequence, walk, flow disposition or red-proof record', () => {
      const review = executionReview.text;
      assertClauses(review, EXECUTION_REVIEW_CLAUSES);
      assert.match(readReCheck(review), /reads[^.]*move[^.]*diff from the tree (?:it|they) judged[^.]*every first-level file[^.]*move changes[^.]*whole[^.]*register/i, 'S12: re-check reads the move, diff, whole first-level files and register');
      assert.match(review, FIRST_LEVEL_MAJOR_PATTERN);
      assert.match(review, /fix[^.]*moves?[^.]*staged tree[^.]*receipts?[^.]*stale/i);
      assert.match(review, /re-check[^.]*(?:first-level|holding (?:one|such a break))[^.]*not ship-class|first-level[^.]*re-check[^.]*not ship-class/i);
      assert.doesNotMatch(review, /--walk\b|owes a walk|custody-lost|cap reached|core-evidence red-proof|red-proofs/);
      assert.doesNotMatch(review, /`queued`|`escalated`|`rejected`/);
    });

    declareSentenceCases([
      { ...executionReview, catches: 'an account of an old assertion written after its test is edited or deleted', patterns: [
        /\bsession record\b/i, /\baccount\w*\b.*\b(?:every|each) (?:affected )?old[- ]assertion|\b(?:every|each) (?:affected )?old[- ]assertion\b.*\baccount/i,
        /\bbefore\b.*\btest\b.*\b(?:edited|changed) or (?:deleted|removed)\b|\bbefore (?:editing|changing) or (?:deleting|removing)\b.*\btest\b/i,
      ] },
      { ...executionReview, catches: 'a session record that never takes the proof', patterns: [/\brecord\w*\b/i, /\bproof\b.*\b(?:once|when|after)\b.*\bobtained\b/i] },
      { ...executionReview, catches: 'a brief blind to a test path changed since the recorded tree or the base of a split', patterns: [
        BRIEF_CONTENT, /\bevery test path\b/i, /`git diff --cached --name-only <base>`/, /\bthe tree the tests session recorded\b/i, /\bfor a split\b.*\bbase of (?:the|its) diff\b/i,
      ] },
      { ...executionReview, catches: 'a brief that drops the test a fold deleted', patterns: [
        BRIEF_CONTENT, /\b(?:every|each) test a fold (?:touche[ds]|[a-z]+, [a-z]+ or (?:deletes|deleted|removes|removed))\b/i,
      ] },
      { ...executionReview, catches: 'a listed test without its two texts, its scenario line or its proof by pointer', patterns: [
        BRIEF_CONTENT, /\btext before and after\b/i, /\bscenario line\b/i, TEST_PROOF,
      ] },
      { ...executionReview, catches: 'a brief whose old-assertion accounts leave out those of the tests session', patterns: [
        BRIEF_CONTENT, /\bold[- ]assertion accounts?\b|\baccounts? of (?:every|each) (?:affected )?old[- ]assertion\b/i,
        /\b(?:changed or deleted|deleted or changed) since (?:the story's base|the base of the story)/i, /\btests session's own\b.*\binclud|\binclud\w*\b.*\btests session's own\b/i,
      ] },
      { ...executionReview, catches: 'a re-check brief that lists a proof alone', patterns: [/\bre-check's brief\b/i, /\bsame evidence\b/i, /\bits own (?:changes|move)\b/i] },
      { ...executionReview, catches: 'a behaviour fix judged with no failing run cited because its test is unchanged', patterns: [
        /\bdiff[- ]review\b.*\bre-check\b.*\bbriefs?\b|\bboth briefs\b/i, /\bcites?\b/i, /\bpre-fix run\b|\brun before the fix\b/i, /\bfailed for the stated reason\b/i,
        /\bevery fix\b.*\bchanges checked behaviour\b/i, /\b(?:when|where|if) the test is unchanged\b/i,
      ] },
      { ...executionReview, catches: 'a fold test made outside the order or without the proof of its kind', patterns: [
        /test.*fold.*adds or changes|fold.*test.*adds or changes/i, TEST_ORDER, /\bkind\b.*\bproof\b|\bproof\b.*\bsets for its kind\b/i,
      ] },
      { ...executionReview, catches: 'a behaviour fix folded before its test ran failing', patterns: [
        /\bfix\b.*changes checked behaviour.*failing.*before.*fix|failing.*before.*fix.*changes checked behaviour/i,
      ] },
    ]);

    it('tells the proof of no kind of test again', () => assert.doesNotMatch(executionReview.text, NO_PROOF_RESTATEMENT));
  });

  it("spec:story-flow/S13 plan-execution runs steps 1-4 per row and steps 5-7 once on the staged diff, no row commits, and step 8's stages write before step 5", () => {
    assert.doesNotMatch(normalize(procedures), /commits per ledger row|Each ledger row is one logical commit/i);
    const execution = normalize(readActivitySection(ACTIVITY.execution));
    assert.match(execution, /steps 1 (to|–|-) ?4[^.]*\bper row\b/i);
    assert.match(execution, /steps 5 (to|–|-) ?7[^.]*\bonce\b[^.]*\bstaged diff\b/i);
    assert.doesNotMatch(readStep(ACTIVITY.execution, EXECUTION_STEP.dispatch), /\bcommit\b/);
    const closing = readStep(ACTIVITY.execution, EXECUTION_STEP.closing);
    assert.match(closing, /\bbefore step 5\b/);
    assert.doesNotMatch(closing, /each through steps 1.7/);
  });

  it('spec:story-flow/S15 the epic keeps Brief, Draft, Check, the review, Fold (at most two rounds) and Land, the review one lens over the rendered brief whatever its slot resolves to', () => {
    const section = readActivitySection(ACTIVITY.epic);
    assert.equal(getSlotsLine(section), SLOTS_LINE.epic, 'S15: the Slots line changed');
    assert.deepEqual(getStepNumbers(section), SIX_STEP_NUMBERS, 'S15: the epic lost a step');
    assertStepTitles(section, EPIC_STEP_TITLES);
    for (const token of EPIC_TOKENS) assert.ok(normalize(section).includes(token), `S15: epic names ${token}`);
    const review = readStep(ACTIVITY.epic, EPIC_STEP.review);
    assertClauses(review, EPIC_REVIEW_CLAUSES);
    assert.doesNotMatch(review, /a bridge in plan mode|pays them|every member/);
  });
});

const NAMED_EXECUTION_GATES_POINTER = /plan-execution[^.]*?(?:step 6|gates step)|gates step[^.]*plan-execution/i;
const gatesPointer = new RegExp(`step 6|${NAMED_EXECUTION_GATES_POINTER.source}`, NAMED_EXECUTION_GATES_POINTER.flags);
const RUN_RULE_PATTERNS = [
  ['mandated runs and receipts, no purposeless repeats', [/every run.*stage.*mandates.*receipt/i, /repeat.*no duty.*(?:does not|never) run/i]],
  ['red gate fixed and proved by that gate alone', [/red gate.*(?:never|not).*re-run.*nothing changed/i, /cause.*fixed.*(?:tree|outside).*gate alone/i, /--only <id>/i,
    /never attests/i, /never.*stands in for.*final run.*coverage/i]],
  ['final-only red proven by the next final run', [/red.*only.*final run.*next final run.*cause.*fixed/i]],
  ['final-run preconditions and moved-tree gates', [/final run.*only when no known red/i, /folds.*evidence records.*done/i, /every declared gate.*suite.*checks only.*final run.*green.*tree/i,
    /fix.*moves the tree.*again/i]],
  ['red final rerun and moved-tree receipt', [/red final run.*cause.*fixed.*proven.*once more.*same tree/i, /moved tree.*own/i]],
  ['stage-mandated runs', [/run-gates --pre-review/i, /run-gates --final/i, /returned slice.*suites/i]],
];
const RESTATED_RUN_RULE = /--only <id>|no known red|red gate[^.]*re-run|red final run[^.]*same tree|repeat[^.]*no duty|every declared gate[^.]*green|never attests|red[^.]*next final run/i;
const runPointers = [
  { activity: ACTIVITY.execution, number: EXECUTION_STEP.dispatch, pointer: gatesPointer, patterns: [] },
  { activity: ACTIVITY.execution, number: EXECUTION_STEP.selfReview, pointer: gatesPointer, patterns: [/test files.*rows.*touch/i, /whole suite.*gates/i, /red gate.*(?:step 6|gates step)/i] },
  { activity: ACTIVITY.routine, number: ROUTINE_STEP.verify, pointer: NAMED_EXECUTION_GATES_POINTER, patterns: [] },
  { activity: ACTIVITY.task, number: TASK_STEP.verify, pointer: NAMED_EXECUTION_GATES_POINTER, patterns: [] },
];

describe('spec:story-flow/S24 plan-execution step 6 holds the runs and every other step points to it', () => {
  const runRules = readStep(ACTIVITY.execution, EXECUTION_STEP.gates);
  for (const [name, patterns] of RUN_RULE_PATTERNS) {
    it(`Gates: ${name}`, () => {
      for (const pattern of patterns) assert.match(runRules, pattern);
    });
  }

  for (const { activity, number, pointer, patterns } of runPointers) {
    it(`${activity} step ${number} points to the gates step and restates none of its run rules`, () => {
      const step = readStep(activity, number);
      assert.match(step, pointer);
      for (const pattern of patterns) assert.match(step, pattern);
      assert.doesNotMatch(step, RESTATED_RUN_RULE);
    });
  }
});

const RULES_BRIEF_POINTER = /brief[^.]*carr(?:ies|y)[^.]*(?:`?procedures`? tool's rules brief|rules brief[^.]*`?procedures`? tool)|`?procedures`? tool's rules brief[^.]*brief/i;
const RESTATED_BRIEF_LINES = [
  /(?:every|each) (?:existing )?first-level file whole[^.]*effective rules files/i,
  /not yet created[^.]*proposed contract|unavailable (?:required )?read|orchestrator[^.]*reads[^.]*no member runs/i,
  /read-only lens[^.]*(?:otherwise|else)[^.]*orchestrator|(?:record )?findings by file and line|model read is (?:not a|no) gate/i,
  /(?:codex focus|lens brief)[^.]*name[^.]*rules files|grounding[^.]*--rules/i,
  /(?:project-rule break|break of a project rule)[^.]*first-level file[^.]*major[^.]*folded unless|dependent file[^.]*unavoidable edit/i,
  /cheapest form[^.]*code rules' Tests section|which break only[^.]*catches[^.]*neighbou?r|deleted test[^.]*approved contract change|old assertion it touched[^.]*\baccount/i,
  /last test report[^.]*unit-tests|missing time[^.]*extra run|time[^.]*signal[^.]*finding alone/i,
  NO_ORDER_RESTATEMENT,
];
describe('spec:story-flow/S25 the review steps carry the rules brief by pointer, and step 4 points to the order', () => {
  const reviewStep = executionReview.text;
  const rulesBriefPointers = [
    { name: 'plan-authoring step 4', text: authoringReview.text, patterns: [] },
    { name: 'plan-execution step 4 self-review', text: readStep(ACTIVITY.execution, EXECUTION_STEP.selfReview), patterns: [
      /end of the tests and (?:the )?code sessions/i, /characterize-first.*test-as-spec/i, TEST_ORDER, /per module directory/i, /parallel.*restricted-tool vehicles/i,
    ] },
    { name: 'plan-execution step 5', text: reviewStep.split(RE_CHECK_MARK)[0], patterns: [] },
    { name: 'plan-execution re-check', text: readReCheck(reviewStep), patterns: [] },
  ];
  for (const { name, text, patterns } of rulesBriefPointers) {
    it(`${name} carries the rules brief by pointer`, () => {
      assert.match(text, RULES_BRIEF_POINTER);
      for (const pattern of patterns) assert.match(text, pattern);
      for (const pattern of RESTATED_BRIEF_LINES) assert.doesNotMatch(text, pattern);
    });
  }
});

describe('spec:story-flow/S26 each outcome is decided in the contract before the code', () => {
  declareSentenceCases([
    { ...authoringDraft, catches: 'a brief that lists only the added calls, not those whose handling changes', patterns: [
      /\bbrief\b/i, /\blists?\b/i, /\b(?:each|every) read and (?:(?:each|every) )?write\b/i, /\badds\b.*\bwhose handling it changes\b/i,
    ] },
    { ...authoringDraft, catches: 'a draft written with no brief and no list before it', patterns: [
      /\b(?:with no|without a) brief\b/i, /\borchestrator\b/i, /\bbefore (?:it drafts|drafting)\b/i, /\blists?\b/i,
    ] },
    { ...authoringDraft, catches: 'reads and writes listed from memory, those of a child process missing', patterns: [
      /\bfrom the calls the code makes\b/i, /\bchild process itself reads\b/i,
    ] },
    { ...authoringDraft, catches: 'a list that loses the names Research found', patterns: [/\blists?\b/i, /\bnames (?:that )?Research found\b/i] },
    { ...authoringReview, catches: 'a review that matches only writes, only added calls or a list it was handed, or nothing where no spec governs', patterns: [
      /\bmatches each read and each write the change adds or whose handling it changes, found the way step 2 finds them\b/i, /\bgoverning contract\b/i, /\b(?:with|where) no (?:governing spec|spec governs)\b/i, /\bVerification bullet\b/i,
    ] },
    { ...authoringReview, catches: 'a review that never asks for the silent outcome', patterns: [/\bask\w*\b.*\bwhich\b.*\bsilent\b/i] },
    { ...readPlanningPlace(PLANNING_HEADING.whatGetsCut), catches: 'such an outcome refused as a request for more completeness', patterns: [
      /\boutcomes?\b/i, /\bcounts?\b.*\ba check\b|\b(?:is|as) a check\b/i, /\b(?:never|not)\b.*\bmore completeness\b/i,
    ] },
  ]);
});

const WRITER_PROMPT = /\bnew or resumed task prompt\b/i;
const SCENARIO_LINES_PATTERN = /\bscenario lines\b/i;
const WRITER_LIST = /overflow declarations?|reused modules?|test harness(?:es)?|scenario lines|rows? verbatim|paired suite/i;
const SLICE_ACCEPTANCE = /suite map|mapped suite|reconcil\w+ (?:its|the) changed|actual outcome|current stage requires/i;
const ACCEPTANCE_POINTER = /\baccept\w*\b[^.;]*\bplan-execution(?:'s)? step 2\b|\bplan-execution(?:'s)? step 2\b[^.;]*\baccept\w*\b/i;
const moduleLedger = readPlanningPlace(PLANNING_HEADING.moduleLedger);
const theTask = readPlanningPlace(PLANNING_HEADING.task);
const writerPointers = [
  { ...executionDispatch, catches: 'an execution brief that names no list to follow', subject: /\b(?:brief|prompt)\b/i },
  { ...executionImplement, catches: 'a direct edit made before the reads', subject: /\breads?\b/i },
  { ...executionReview, catches: 'a fold prompt that names no list to follow', subject: /\bprompt\b/i },
  { ...taskPrompt, catches: 'a task prompt that names no list to follow', subject: /\bprompt\b/i },
];

describe('spec:story-flow/S27 what a row names reaches every writer, and a returned slice is accepted by its checks', () => {
  declareSentenceCases([
    { ...authoringResearch, catches: 'a search by the name one would give the addition', patterns: [
      /\bsearch\w*\b.*\badd\b/i, /\bby the call\b/i, /\bby the literal\b/i, /\b(?:never|not) by the name\b/i,
    ] },
    { ...authoringResearch, catches: 'a search owed by a change that adds neither a call nor a literal', patterns: [
      /\bneither\b.*\b(?:search\w* nothing|(?:needs|owes) no search)\b/i,
    ] },
    { ...authoringResearch, catches: 'a closed door walked around with no row and no reason', patterns: [
      /\bclosed door\b|\bdoor\b.*\bclosed\b/i, /\brows? that opens? it\b/i, /\bcontract's revision\b/i, /\bnamed fact that blocks\b/i,
    ] },
    { ...moduleLedger, catches: 'a row that leaves the reused name for the writer to find', patterns: [
      /\brow\b/i, /\bnames?\b.*\bexported names?\b/i, /\bmodule\b.*\btakes?\b/i,
    ] },
    { ...moduleLedger, catches: 'a name dropped because the row has no bytes left for it', patterns: [
      /\b(?:does|do) not fit\b/i, /\bdeclared edge of the governing contract\b/i, /\b(?:with|where|if) (?:there is )?(?:none|no)\b/i, /\bline of \*?Goal and boundary\b/i,
    ] },
    { ...theTask, catches: 'a new or resumed prompt sent without the row, its declarations or its lines', patterns: [
      /\bDelegated or Subagent execution brief\b/i, WRITER_PROMPT, /\bquot\w+\b.*\bledger rows? verbatim\b/i, /\boverflow declarations?\b/i,
      SCENARIO_LINES_PATTERN, /\bno spec governs\b.*\bVerification lines\b/i,
    ] },
    { ...theTask, catches: 'a writer left to find the contract, the modules or the harness', patterns: [
      /\blists?\b.*\bpaths?\b/i, /\bgoverning contract\b/i, /\breused modules?\b/i, /\btest harness(?:es)?\b/i, /\bevery other file it must read\b/i,
    ] },
    { ...theTask, catches: 'Reads that are a second list beside those paths', patterns: [/\bpaths\b(?! the carrier may write)[^.;]*\bReads\b|\bReads\b[^.;]*\bpaths\b/] },
    { ...theTask, catches: 'a touched file with no suite named to run', patterns: [
      /\bnames?\b.*\bsuites and gates\b/i, /\b(?:for|per|of) (?:each|every) file\b|\bper file\b/i, /\bpaired suite\b.*\bno other is named\b/i,
    ] },
    { ...theTask, catches: 'a direct edit made without the reads a brief would give', patterns: [
      /\bedit(?:s|ing)? directly\b/i, /\breads?\b/i, /\bsame rows, declarations, lines and files\b/i, /\b(?:before|first)\b/i,
    ] },
    { ...theTask, catches: 'a rollback after which only the tests of the remaining runs are repeated', patterns: [/\beach such rollback\b.*\bevery required check of the remaining runs\b.*\brepeated\b/i] },
    { ...executionDispatch, catches: 'a slice accepted before its changed code paths are reconciled', patterns: [
      /\bbefore\b.*\baccept/i, /\breconcil\w+\b/i, /\bchanged code paths\b/i, /\bsuite map\b/i, /\bthe return\b/i,
    ] },
    { ...executionDispatch, catches: 'a path with no mapped suite accepted unchecked', patterns: [
      /\bFor every recipe, Solo included, name and run a check\b/i, /\b(?:every|each) path (?:without|with no) (?:a )?mapped suite\b/i,
    ] },
    { ...executionDispatch, catches: 'a check whose outcome is assumed, not recorded', patterns: [/\brecords?\b.*\bactual outcome\b/i] },
    { ...executionDispatch, catches: 'a slice accepted on any green, whatever its stage requires', patterns: [
      /\baccept\w*\b.*\bonly (?:if|when)\b.*\b(?:every|each) check\b.*\boutcome the current stage requires\b/i,
    ] },
  ]);

  it('planning.md The task rules out an older list of reads left beside the one list of a writer', () => {
    assert.deepEqual(filterSentences(theTask.text, [SCENARIO_LINES_PATTERN]), filterSentences(theTask.text, [SCENARIO_LINES_PATTERN, WRITER_PROMPT]));
  });

  for (const { place, text, catches, subject } of writerPointers) {
    it(`${place} points to The task, rules out ${catches} and tells none of that list again`, () => {
      assert.ok(filterSentences(text, [subject]).some((sentence) => sentence.includes(taskAnchor)), `no one sentence rules out ${catches}`);
      assert.doesNotMatch(text, WRITER_LIST);
    });
  }

  for (const { place, text } of [routineVerify, taskVerify]) {
    it(`${place} points to plan-execution step 2 for the acceptance of a slice and tells none of it again`, () => {
      assertSentence(text, { catches: 'an acceptance with no rule', patterns: [ACCEPTANCE_POINTER] });
      assert.doesNotMatch(text, SLICE_ACCEPTANCE);
    });
  }
});

const LATE_STATE_ROUTE = /closing outcome|state found late|contract sentence[^.;]*\bwrong\b/i;
const LATE_STATE_RULE = /fails? a listed proof|row (?:is )?added or tightened|used unchanged|takes the closing outcome/i;
const LATE_STATE_PLACES = ['plan-execution step 5'];
const foldPlaces = [
  { ...authoringFold, searchedText: /\bthe plan and its contracts\b/i },
  { ...executionReview, searchedText: /\bfiles the approved plan names\b/i },
];

describe('spec:story-flow/S28 a fold settles its decision first', () => {
  declareSentenceCases(foldPlaces.flatMap(({ place, text, searchedText }) => [
    { place, text, catches: 'a fold written before its missing or wrong decision is settled at home', patterns: [
      /\bsettles?\b/i, /\bwhich decision was (?:missing or wrong|wrong or missing)\b/i, /\bown home\b/i, /\bbefore\b.*\bfold/i,
    ] },
    { place, text, catches: 'a search made after the ask, or for the cited place alone', patterns: [
      /\bsearch\w*\b/i, /\bbefore (?:(?:the|each|that) (?:\*\*)?ask\b|asking\b)/i, searchedText, /\bby the call\b/i, /\bthe literal\b/i, /\bin a text\b.*\bthe wording\b|\bthe wording\b.*\bin a text\b/i,
    ] },
    { place, text, catches: 'an ask silent on the other places found', patterns: [
      /\b(?:lists?|listing|carr(?:y|ies|ying))\b.*\bevery place\b.*\bfound\b/i, /\bask\b/i,
    ] },
    { place, text, catches: 'a prompt that carries the fold without its decision', patterns: [
      /\b(?:new or resumed|resumed or new)\b.*\bprompt\b/i, /\bcarr(?:y|ies|ying)\b.*\bdecision\b/i,
    ] },
  ]));

  declareSentenceCases([
    { ...executionReview, catches: 'a contract rewritten to fit code that breaks its closing outcome', patterns: [
      /\bcode that breaks a closing outcome\b/i, /\bcontract (?:is |stays |left )?unchanged\b/i, /\broute\b/i, /\bspecs\.md\b/, /\bstate found late\b/i,
    ] },
    { ...executionReview, catches: 'a wrong contract sentence patched around in the code', patterns: [
      /\bcontract sentence\b.*\bwrong\b/i, /\broute\b.*\bcontract change\b|\bcontract change\b.*\broute\b/i,
    ] },
  ]);

  it('only plan-execution step 5 names the route of a state found late, and it tells none of it again', () => {
    assert.deepEqual(foldPlaces.filter(({ text }) => LATE_STATE_ROUTE.test(text)).map(({ place }) => place), LATE_STATE_PLACES);
    assert.doesNotMatch(executionReview.text, LATE_STATE_RULE);
  });
});
