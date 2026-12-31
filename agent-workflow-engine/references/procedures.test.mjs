import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ACTIVITY, CLOSING_CHECK_PATTERN, EMPTY, LINE_FEED, MAINTAINER_OR_USER_PATTERN, NO_ORDER_RESTATEMENT, NO_PROOF_RESTATEMENT, NOT_FOUND, PARAGRAPH_BREAK, PLANNING_FILE, PLANNING_HEADING, PROOF_BAR, REPLACEMENT_BAR, ROUND_LIMIT_PATTERN,
  SECTION_LEAD, SENTENCE_BOUNDARY,
  UTF8, extractBlock, listHeadings, listMatchingSentences, matchesPattern, normalize, readBetween, readLastSection, readSearchText, referencesRoot,
} from './canon-text.test.mjs';

const PROCEDURES_FILE = 'procedures.md';
const AUTHORING_STEP = Object.freeze({ research: 1, draft: 2, selfReview: 3, review: 4, fold: 5, approval: 6 });
const EXECUTION_STEP = Object.freeze({ dispatch: 2, implement: 3, selfReview: 4, review: 5, gates: 6, commit: 7, closing: 8 });
const EPIC_STEP = Object.freeze({ draft: 2, check: 3, review: 4, fold: 5, land: 6 });
const SPLIT_STEP = Object.freeze({ moduleList: 1, split: 3 });
const DESIGN_CONSULT_STEP = Object.freeze({ consult: 2, record: 4 });
const TRIAGE_STEP = Object.freeze({ check: 3, review: 4, rows: 5, fold: 6 });
const TASK_STEP = Object.freeze({ prompt: 1, verify: 3, return: 4 });
const ROUTINE_STEP = Object.freeze({ name: 1, resolve: 2, carry: 3, verify: 4, commit: 5 });
const PART = Object.freeze({ split: 'Split', designConsult: 'Design consult' });

const PART_STEP_NUMBERS = Object.freeze([1, 2, 3, 4]);
const EXECUTION_STEP_NUMBERS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]);

const PART_MARKER = '### ';
const SLOTS_LEAD = 'Slots:';
const HEADING_LINE_COUNT = 1;
const FIRST_STEP_OPENING = `${LINE_FEED}1. `;
const RE_CHECK_MARK = '**The re-check**';
const INSTRUMENTS_MARK = 'Its instruments:';
const AMENDMENTS_MARK = '`amendments:`';

const RULES_BRIEF_SENTENCE = "Every member's brief, for every recipe, carries the procedures tool's rules brief.";
const NO_EARLIER_NOTE_SENTENCE = 'If it prints none, drop the earlier note.';
const PLAN_ROUNDS_ENDING = 'the plan has no rounds of its own.';
const SPEC_REVIEW_SENTENCE = `**review {recipe}** — the spec review: it reads the spec and every contract the story creates or revises (a live sibling's revision as the new contract states it) and the plan's ledger with its Goal and boundary and Verification, in the same rounds, at most two rounds; ${PLAN_ROUNDS_ENDING}`;
const REPAIR_SKIP_SENTENCE = "A repair's plan and its contract rows skip this step and step 5, and with them all that the stage asks of a review, as [`planning.md`](planning.md), *The story flow*, states.";
const DIRECT_IMPLEMENTATION_SENTENCE = 'Otherwise implement directly.';
const DISPATCH_ORDER_SENTENCE = "Before a row's dispatch, and before `flow-writer adoption` on an armed flow, run `node <kit>/tools/robustness-brief.mjs --plan <plan> --coverage`, fix the tags, run `node <kit>/tools/plan-structure/cli.mjs <plan>`, and only then generate the brief.";
const ROBUSTNESS_BLOCK_SENTENCE = 'The dispatch brief — Delegated or Subagent — carries the generated robustness-literals block for every tagged row.';
const WRITER_LIST_SENTENCE = "**What every writer has before the first edit.** Every Delegated or Subagent execution brief and every new or resumed task prompt quotes its ledger rows verbatim, their overflow declarations (the declared edge of the governing contract or the *Goal and boundary* line that holds what a row could not) and the applicable scenario lines or, where no spec governs, the Verification lines.";
const WRITER_PATHS_SENTENCE = "It lists the paths of any governing contract, the applicable effective rules files the project's root `AGENTS.md` names, the code rules among them for a shipped text too, the reused modules, the test harnesses and every other file it must read, and it names the suites and gates to run for each file the writer may change, a code file's paired suite where no other is named and one exists.";
const RUN_RETRY_SENTENCE = "A run not accepted is retried by a new prompt with a fresh nonce, a resume of its session, or the orchestrator's own edit, in the next hand-out.";
const BRIDGE_CODE_FOLD_SENTENCE = "A fold of code a bridge wrote is a hand-out of one row resumed on that run's session (`codex-exec --resume <session id> --nonce <n> <prompt file>`), the session id read from the `sessionId` of the run's exec receipt.";
const SLICE_HAND_OUT_SENTENCE = "The slices this step's `execute` carrier takes are a hand-out, started and read as *The task* states.";
const OWN_CHECK_SENTENCE = "Before you stage a change of your own, a row you carry, a fold or a text you lay down, make the code rules' check *Before the work is handed on* on it as a step of its own.";
const FILE_READ_WHOLE_AGAIN_SENTENCE = "A file is read whole again, once each time, only where that member's earlier whole read does not cover it: a fold makes it first-level, a fold rewrites it whole, or a rule that applies to it changed.";
const NO_JUDGED_TREE_SENTENCE = 'A member with no judged tree, one that has given no complete answer in this review, reads the whole change as its first read; one that returns after a degrade reads from the tree it last judged.';
const REVIEW_END_SENTENCE = '**The end** — the review ends when every member the recipe names has shipped the current tree by these reads or carries a degrade record the gate admits for it, and no finding is open, with no limit of rounds and no finding sent to the maintainer.';
const LAST_ROUND_SETTLED_SENTENCE = 'After the last round nothing is folded unread: a new real minor goes to the debt queue, never a break of a project rule in a first-level file, and every open blocker and major, a new one included, is settled by the orchestrator, none going to the maintainer.';
const SELF_REVIEW_RUNS_SENTENCE = "Run the test files the session's rows touch; for when they run and for a red gate, see step 6.";
const EPIC_DEGRADE_SENTENCE = 'Where no lens gives any answer over the brief, the review closes with a stated degrade the maintainer weighs at the go.';
const EPIC_ROUNDS_SENTENCE = "At most two rounds: what is open after the last is settled as plan-authoring step 5 states, never taken to the maintainer, each fold of it kept at altitude and re-read by the lens over the brief rendered again; the lens is the one member here, whatever `epic.review` resolves to; once it has given any answer over the brief, a read it can no longer make or complete is the orchestrator's, never a bridge's, and stands as the lens's, and step 4's degrade does not apply; a cut is named when the go is asked; a surviving finding at altitude becomes a story or a non-goal, never a mechanism.";
const OPEN_FORK_SENTENCE = "**Record** — the design record the waiting work reads; a fork left open goes to the maintainer.";

const NEXT_STEP_ROWS = Object.freeze([
  { catches: 'two next steps after one read, or a read of the tree told from an ask on it', sentence: "**After every read, one next step** — a read is a member's read of the tree or its ask on an unmoved one." },
  { catches: 'an incomplete answer, or a ship with no receipt, taken for a verdict, or its finding lost', sentence: "(1) No complete answer (silence, a refused run, a required read not given, a ship without the receipt the gate requires): it gives no usable verdict and leaves that member's base where it was, but a finding it supports by what it did read is settled like any other." },
  { catches: 'a member never asked again after a cause that can be corrected, or a failed lens read made by nobody', sentence: "A cause that can be corrected is named and corrected and the member is asked again; otherwise the failure is recorded, and for a lens the orchestrator makes the read and says so, that read standing as the lens's verdict." },
  { catches: 'a fold made before every point of the round is settled', sentence: '(2) Every read of the round answered or its failure recorded: each point is settled by itself, whatever the verdict says, and all of them before any fold.' },
  { catches: 'a settled point argued again on the same evidence, or kept against new evidence', sentence: 'A point settled on unchanged evidence stays settled; new evidence that disproves its disposition opens it again.' },
  { catches: 'an open point folded past the ask, or one nothing resolves left with the work going on', sentence: 'An open point a member raised moves the tree only through the fold ask, its one skip or the route for a finding still held, the rule for a second finding on one fix included; one that no permitted fold and no reason resolves stops the work.' },
  { catches: 'a move, or a changed rule or amendment, read by its raiser alone', sentence: '(3) The tree moved, or a rule or plan amendment it is judged by changed: every member reads the move from its own base.' },
  { catches: 'a dead veto on an unmoved tree, or a member asked again with nothing new to give it', sentence: "(4) Nothing moved and a member's verdict is not ship-class with no blocker or major of its open: it is asked again on the same tree, a bridge by a fresh grounded code-mode run, once where its verdict breaks the rule on verdicts, with the inconsistency and the register named, and once for each decision or withdrawal no read has given it yet, a fold ask being no such read." },
  { catches: 'an earlier verdict left beside the new one, or a veto lifted by words', sentence: "The new answer replaces the earlier one, and only a ship receipt the gate takes lifts a bridge's veto." },
  { catches: 'the work stopped over settled points a harmless fold would close', sentence: '(5) Nothing moved and nothing is left to ask: where settled points their members still hold are all that keeps a needed verdict from ship, they are folded together if no such fold breaks a test, rule, contract or other finding, and (3) follows.' },
  { catches: 'a failed bridge closed with no record, or a degrade beside its own veto', sentence: 'Otherwise a bridge whose read failed closes with a degrade record where the gate admits one and no veto of its stands.' },
  { catches: 'a close with a needed verdict missing', sentence: 'Where a verdict the end needs is still missing, nothing ships and the work stops.' },
]);

const composeAnchor = (heading) => `*${heading}*`;
const pointedPlanningHeadings = [
  PLANNING_HEADING.moduleLedger, PLANNING_HEADING.whatGetsCut, PLANNING_HEADING.unrunSyntax, PLANNING_HEADING.readCold,
  PLANNING_HEADING.cleanup, PLANNING_HEADING.epic, PLANNING_HEADING.task,
];
const EXECUTION_ONLY_WORDS = [/Finding scope/u, /SUBTRACTION/u, /REPLACEMENT invariant/u];
const RETIRED_ROUND_WORDS = [/round render/u, /review-rounds/u, /ARMED flow/u, /consult-attestation/u, /internal-attestation/u, /--proposed-fix-digest/u, /round-open/u];
const RETIRED_TRIAGE_WORDS = [/fixable-bug/u, /inherent-layer-residual/u, /\bescalate\b/iu];
const RETIRED_FLOW_WORDS = [
  /--walk\b/u, /owes a walk/u, /custody-lost/u, /cap reached/u, /core-evidence red-proof/u, /red-proofs/u, /`queued`/u, /`escalated`/u, /`rejected`/u,
];
const RETIRED_ENDING_WORDS = [/Authoring loop applies/u, /\bCLEAN\b/u, /0 blockers/u, /never folded and re-checked/u, /crossover|divergence/iu];
const RETIRED_LENS_PLACE = [/\bbeside the bridges\b/iu];
const RESTATED_ROUTE_PATTERN = /whole broken invariant|disproving fact|simpler form|text of the rule or contract decides/iu;
const RETIRED_HELD_SESSION_WORDS = [/held id/iu, /substitution/iu, /<fold-brief>/u, /held until the row's commit/u];
const RETIRED_TASK_WORDS = [/checkpoint/iu, /task-brief/u, /\bstamp\b/u, /dispatch open/u, /--dispatch\b/u, /held[- ]session/iu, /chain/u];
const RETIRED_ROW_COMMIT_WORDS = [/commits per ledger row/iu, /Each ledger row is one logical commit/iu];

const PROJECT_PATH_PATTERN = /docs\/|agent-workflow-kit\/|agent-workflow-engine\//u;
const WHOLE_READ_PATTERN = /\bwhole\b/iu;
const RUN_PATTERN = /\b(?:runs?|running|suites?|gates?)\b/iu;
const SCENARIO_LINES_PATTERN = /\bscenario lines\b/iu;
const RESUME_PATTERN = /\bresum\w*/iu;
const runSentBackPattern = new RegExp(`${RESUME_PATTERN.source}|\\bturns?\\b|\\bsen(?:ds?|t|ding)\\b.*\\bback\\b`, RESUME_PATTERN.flags);
const COMMIT_PATTERN = /\bcommit\b/iu;
const BUDGET_PATTERN = /\bbudgets?\b|\bbackstops?\b/iu;
const AMENDMENT_SIZE_PATTERN = /\b(?:budgets?|(?:size|tolerance) bands?|rais(?:e[sd]?|ing))\b|--write-baseline/iu;
const SENTENCE_END = /[.!?]$/u;
const STEP_LINE = /^(?<number>\d+)\. /u;
const STEP_TITLE = /^(?<number>\d+\.) \*\*(?<title>.+?)\*\*/u;
const partBoundary = new RegExp(`${LINE_FEED}(?=${PART_MARKER})`);

const proceduresText = readFileSync(join(referencesRoot, PROCEDURES_FILE), UTF8);
const planning = readFileSync(join(referencesRoot, PLANNING_FILE), UTF8);

const readStepNumber = (line) => STEP_LINE.exec(line)?.groups.number;
const getStepNumbers = (section) => section.split(LINE_FEED).map(readStepNumber).filter((number) => number !== undefined).map(Number);
const getStepTitles = (section) => section.split(LINE_FEED).filter((line) => STEP_LINE.test(line)).map((line) => STEP_TITLE.exec(line)?.groups ?? { number: line, title: EMPTY }).map(({ number, title }) => `${number} ${title}`);
const getContentLines = (text) => text.split(LINE_FEED).map((line) => line.trim()).filter(Boolean);
const readSection = (activity, part) => {
  const [main, ...parts] = readLastSection(proceduresText, activity).split(partBoundary);
  return part === undefined ? main : parts.find((body) => body.startsWith(PART_MARKER + part + LINE_FEED)) ?? EMPTY;
};
const readStep = (section, number) => {
  const lines = section.split(LINE_FEED);
  const start = lines.findIndex((line) => readStepNumber(line) === String(number));
  assert.notEqual(start, NOT_FOUND, `numbered step ${number} exists`);
  return extractBlock(lines, { start, isEnd: (line) => readStepNumber(line) !== undefined }).replace(STEP_LINE, EMPTY);
};

const composePlace = (name, rawText) => {
  const text = normalize(rawText).trim();
  return { name, text, sentences: text.split(SENTENCE_BOUNDARY) };
};
const readStepPlace = ({ activity, part, number }) => composePlace(`${part ?? activity} step ${number}`, readStep(readSection(activity, part), number));
const readIntroductionPlace = (activity) => {
  const [introduction] = readSection(activity).split(FIRST_STEP_OPENING);
  return composePlace(`the opening of ${activity}`, getContentLines(introduction).slice(HEADING_LINE_COUNT).filter((line) => !line.startsWith(SLOTS_LEAD)).join(LINE_FEED));
};
const readPlanningPlace = (heading) => composePlace(`planning.md ${heading}`, getContentLines(readLastSection(planning, heading)).slice(HEADING_LINE_COUNT).join(LINE_FEED));

const declareSentenceCases = (place, rows) => {
  for (const { catches, sentence } of rows) {
    it(`${place.name} rules out ${catches}`, () => assert.deepEqual(place.sentences.filter((placeSentence) => placeSentence === sentence), [sentence]));
  }
};
const containsSentence = (text, sentence) => readSearchText(text).toLowerCase().includes(readSearchText(sentence).toLowerCase().replace(SENTENCE_END, EMPTY));
const declareFollowingSentenceCase = ({ name, sentences }, { catches, lead, sentence, anchor = lead, before = [] }) => {
  it(`${name} rules out ${catches}`, () => {
    const followers = sentences.flatMap((text, index) => containsSentence(text, anchor) ? [[...sentences.slice(index - before.length, index), text, sentences[index + 1]]] : []);
    const copies = sentences.filter((text) => containsSentence(text, sentence));
    assert.deepEqual({ followers, copies }, { followers: [[...before, lead, sentence]], copies: [sentence] });
  });
};
const declareLastSentenceCase = ({ name, sentences }, { catches, sentence }) => {
  it(`${name} rules out ${catches}`, () => assert.deepEqual(sentences.slice(sentences.indexOf(sentence)), [sentence]));
};
const declareWholeTextCase = (place, { catches, text }) => it(`${place.name} rules out ${catches}`, () => assert.equal(place.text, text));
const listMatchedPatterns = ({ text }, patterns) => patterns.filter((pattern) => matchesPattern(text, pattern));

const [preambleText] = proceduresText.split(SECTION_LEAD);
const preamble = composePlace('the start of a session', preambleText);
const authoringResearch = readStepPlace({ activity: ACTIVITY.authoring, number: AUTHORING_STEP.research });
const authoringDraft = readStepPlace({ activity: ACTIVITY.authoring, number: AUTHORING_STEP.draft });
const authoringSelfReview = readStepPlace({ activity: ACTIVITY.authoring, number: AUTHORING_STEP.selfReview });
const authoringReview = readStepPlace({ activity: ACTIVITY.authoring, number: AUTHORING_STEP.review });
const authoringFold = readStepPlace({ activity: ACTIVITY.authoring, number: AUTHORING_STEP.fold });
const authoringApproval = readStepPlace({ activity: ACTIVITY.authoring, number: AUTHORING_STEP.approval });
const executionDispatch = readStepPlace({ activity: ACTIVITY.execution, number: EXECUTION_STEP.dispatch });
const executionImplement = readStepPlace({ activity: ACTIVITY.execution, number: EXECUTION_STEP.implement });
const executionSelfReview = readStepPlace({ activity: ACTIVITY.execution, number: EXECUTION_STEP.selfReview });
const executionReview = readStepPlace({ activity: ACTIVITY.execution, number: EXECUTION_STEP.review });
const executionGatesStep = readStepPlace({ activity: ACTIVITY.execution, number: EXECUTION_STEP.gates });
const executionCommit = readStepPlace({ activity: ACTIVITY.execution, number: EXECUTION_STEP.commit });
const executionClosing = readStepPlace({ activity: ACTIVITY.execution, number: EXECUTION_STEP.closing });
const [reviewBeforeReCheckText] = executionReview.text.split(RE_CHECK_MARK);
const reCheckText = readBetween(executionReview.text, { start: RE_CHECK_MARK, end: INSTRUMENTS_MARK });
const reviewBeforeReCheck = composePlace(executionReview.name, reviewBeforeReCheckText);
const executionReCheck = composePlace(`the re-check of ${executionReview.name}`, RE_CHECK_MARK + reCheckText);
const routineVerify = readStepPlace({ activity: ACTIVITY.routine, number: ROUTINE_STEP.verify });
const taskPrompt = readStepPlace({ activity: ACTIVITY.task, number: TASK_STEP.prompt });
const taskVerify = readStepPlace({ activity: ACTIVITY.task, number: TASK_STEP.verify });
const moduleLedger = readPlanningPlace(PLANNING_HEADING.moduleLedger);
const theTask = readPlanningPlace(PLANNING_HEADING.task);
const readActivityPlace = (activity) => composePlace(activity, readSection(activity));
const authoringActivity = readActivityPlace(ACTIVITY.authoring);
const triageActivity = readActivityPlace(ACTIVITY.triage);
const epicActivity = readActivityPlace(ACTIVITY.epic);
const designConsultSection = readSection(ACTIVITY.epic, PART.designConsult);
const designConsult = composePlace(`${ACTIVITY.epic}, ${PART.designConsult}`, designConsultSection);
const taskActivity = readActivityPlace(ACTIVITY.task);
const wholeCanon = composePlace(PROCEDURES_FILE, proceduresText);

const pointerRows = pointedPlanningHeadings.map((heading) => ({
  heading, pointer: composeAnchor(heading), text: heading === PLANNING_HEADING.whatGetsCut ? authoringSelfReview.text : normalize(proceduresText),
}));

describe('procedures.md declares its activities, their Slots lines and their steps', () => {
  it('rules out an activity dropped, renamed or added past the registry', () => {
    assert.deepEqual(listHeadings(proceduresText), Object.values(ACTIVITY));
  });

  for (const [activity, slotsLine] of [
    [ACTIVITY.authoring, 'Slots: author, fold, review'], [ACTIVITY.execution, 'Slots: execute, review'], [ACTIVITY.routine, 'Slots: carrier, parallel'],
    [ACTIVITY.triage, 'Slots: review'], [ACTIVITY.epic, 'Slots: author, review'], [ACTIVITY.task, 'Slots: author, execute'],
  ]) {
    it(`${activity} rules out a slot renamed, reordered or moved below its first content line`, () => {
      const [firstContentLine] = getContentLines(readSection(activity)).slice(HEADING_LINE_COUNT);
      assert.equal(firstContentLine, slotsLine);
    });
  }

  for (const { name, section, titles } of [
    { name: ACTIVITY.triage, section: readSection(ACTIVITY.triage), titles: ['1. Record', '2. Verify', '3. Check', '4. review {recipe}', '5. Rows', '6. Fold'] },
    { name: ACTIVITY.epic, section: readSection(ACTIVITY.epic), titles: ['1. Brief', '2. Draft', '3. Check', '4. review {recipe}', '5. Fold', '6. Land'] },
    { name: ACTIVITY.task, section: readSection(ACTIVITY.task), titles: ['1. Prompt', '2. Execute', '3. Verify', '4. Return'] },
  ]) {
    it(`${name} rules out a step added, dropped, renamed or renumbered`, () => assert.deepEqual(getStepTitles(section), titles));
  }

  for (const { heading, pointer, text } of pointerRows) {
    it(`the pointer ${pointer} rules out a lost pointer and a heading planning.md no longer holds`, () => {
      assert.deepEqual({ isPointedTo: text.includes(pointer), isHeading: listHeadings(planning).includes(heading) }, { isPointedTo: true, isHeading: true });
    });
  }
});

describe('the opening of procedures.md names the one who commits', () => {
  declareSentenceCases(preamble, [
    { catches: 'a commit owned or made by another carrier', sentence: '**When an activity has a commit boundary, the orchestrator owns that commit; every other carrier never commits** (`orchestration.md` §6).' },
  ]);
});

describe('spec:plan-shape-ownership/S17 the approval waits and the recovery follows the cause of a refusal', () => {
  declareSentenceCases(authoringApproval, [
    { catches: 'a yes asked while the check still prints a wait note', sentence: 'If `--check <plan>` prints a wait note, no yes is asked until the check runs again with no wait.' },
    { catches: 'work under an amendment that changes the claims before the plan is recorded again', sentence: "If an amendment changes the story's claims, record the plan again from its essence file before any work under the amendment, with no new ask." },
  ]);
  declareSentenceCases(preamble, [
    { catches: 'waiting-on-approval written for a refusal no approval answers', sentence: 'With no matching record, write `waiting-on-approval` only when the approval check names recording or a new yes as its next step and the named stage is record-gated or none was named.' },
    { catches: 'a render made after a refusal nobody followed, or a free stage held for a record', sentence: "Follow every other refusal's step and check again before rendering; a stage that is not record-gated is written as named." },
  ]);
});

describe('spec:stage-render/S8 the start recovery, the two parts, the recorded approval and the dispatch part', () => {
  declareSentenceCases(preamble, [
    { catches: 'a start from free text, or from the main tree alone', sentence: "**Render the stage at session start.** Run the next-session line under the handover's `## Next session`: `node <kit>/tools/stage-render/cli.mjs <slot file>`, or the linked work tree's start prompt command or the main work tree's start prompt command." },
    { catches: "a prompt's first line taken for an explicit opening, or a different render left unsaid", sentence: "The start prompt's first line is a label, not an explicit opening for any recovery trigger; when the rendered stage, plan or queue row differs from the label, say so and follow the render." },
    { catches: 'a recovery run over a good render', sentence: 'When the render succeeds, run no recovery, whatever started the session.' },
    { catches: 'a recovery trigger dropped or invented', sentence: 'Otherwise recover only when there is no Next session section, it is free text, its slot file is absent or refused, the slot file names a record-gated stage whose plan has no matching record, or a valid slot file names another plan or another stage than the session was explicitly opened for (a plan or stage the session did not name is no difference).' },
    { catches: 'an approved plan sent to any stage but the named one or tests', sentence: 'With a matching record, write the stage the session was opened for, or `tests`, the first stage after an approval, when none was named.' },
    { catches: 'a plan asked for a stage that needs none', sentence: 'A stage whose slots name no plan is written as named.' },
    { catches: 'an empty queue the agent decided on by itself', sentence: 'Write `empty-queue` only when the user says no work is open.' },
    { catches: 'a slot file written by hand, or never rendered', sentence: "Use the writer (`--write`) with the slots the stage's config names, then render the slot file." },
    { catches: 'a second slot file beside a valid one', sentence: 'Write the one slot file over a valid one too, never a second file, and put its render line in the handover at the close.' },
  ]);

  for (const { name, section } of [
    { name: designConsult.name, section: designConsultSection },
    { name: `${ACTIVITY.execution}, ${PART.split}`, section: readSection(ACTIVITY.execution, PART.split) },
  ]) {
    it(`${name} rules out a part missing, renumbered or read as an activity with slots`, () => {
      assert.deepEqual({ numbers: getStepNumbers(section), slotsLines: getContentLines(section).filter((line) => line.startsWith(SLOTS_LEAD)) }, { numbers: PART_STEP_NUMBERS, slotsLines: [] });
    });
  }

  declareSentenceCases(authoringDraft, [
    { catches: 'a test written before the approval', sentence: 'Write no code and no test before the approval; a fold names its scenario instead.' },
  ]);
  declareSentenceCases(authoringApproval, [
    { catches: 'a yes given to a text nobody saved, or never recorded', sentence: 'Save the essence shown in `docs/plans/<plan stem>-essence.txt`; on the chat yes run `node <kit>/tools/plan-approval/cli.mjs record <plan> --essence-file <file>`.' },
    { catches: 'a plan called done with no record, no next-session line or no Cleanup', sentence: '**Definition of Done:** a plan in `docs/plans/` ending with **Phase: Cleanup**, its approval record and the next-session line the writer prints — all without the user asking.' },
  ]);
  declareSentenceCases(executionDispatch, [
    { catches: 'a dispatch brief with no approval block', sentence: 'It also carries the `aw-plan-approval` block printed by `node <kit>/tools/stage-render/cli.mjs --dispatch <plan>`.' },
  ]);
  declareSentenceCases(taskPrompt, [
    { catches: 'a task prompt with no approval block', sentence: 'The prompt carries the dispatch part, the `aw-plan-approval` block the stage renderer prints for the plan, as plan-execution step 2 names it.' },
  ]);
});

describe('spec:plan-review-loop/S18 the readers sweep, one fold ask per member per round and the replacement invariant', () => {
  declareSentenceCases(authoringSelfReview, [
    { catches: 'a sweep after the first review, by name alone, or past what the search lists', sentence: '**Self-review** — run the **readers sweep before the first review**: for every config key, registry entry, exported constant, receipt field or canon sentence the plan changes, use literal repository searches by name and by value to list its readers (validators, renders, seeds, docs and the tests that pin the text), bounded to what the search instrument lists.' },
    { catches: 'a reader found and left with no answer', sentence: 'Every reader becomes a ledger row, a stated non-goal, or unchanged with the test or fixture that proves it.' },
  ]);
  declareSentenceCases(authoringFold, [
    { catches: 'one ask per finding, a fold edited before the answer or its recorded failure, an ask silent on the other places found, or folds of the last round with no ask of their own', sentence: "Then write every fold you propose and **ASK** each member that raised a finding (a finding raised by a **review member**) in ONE ask per round, or after the last round in ONE ask per set of folds proposed then, carrying all of that member's findings with their proposed folds and every place the search found, whether each fold solves its finding and adds no new problem; **WAIT** for a usable answer or its recorded failure, **READ**, then hand the folds as accepted or corrected, or, after the last round, as settled below, to the resolved `fold` carrier." },
    { catches: 'a member with no form to be asked in', sentence: 'Forms: `agy-review --continue --decided @f` for agy, a fresh `codex-review plan <consult-brief>` for codex, or a fresh re-dispatch of the same lens vehicle for a lens member; write the findings and folds before the tree changes.' },
  ]);
  declareSentenceCases(executionReview, [
    { catches: 'an edit before the answer, one ask per finding, or a finding still held left with no route', sentence: '**The fold ask** — a finding raised by a **review member** takes **ASK**, **WAIT** for a usable answer or its recorded failure, **READ**, in ONE ask per member per round (forms: plan-authoring step 5), and is folded only as accepted or corrected, or by the route below for a finding still held; a self-review finding is folded directly.' },
    { catches: 'a second case against one check answered with one more case', sentence: 'When a second finding on one fix is a second case against the same check bullet, the fold proposes the REPLACEMENT invariant — the closing clause — never an added case, and its consult asks for it.' },
  ]);
});

describe("spec:story-flow/S36 a repair's plan takes no spec review", () => {
  declareFollowingSentenceCase(authoringReview, {
    catches: "a repair's plan sent to the spec review, or its exception put elsewhere in the step", lead: SPEC_REVIEW_SENTENCE, sentence: REPAIR_SKIP_SENTENCE, anchor: PLAN_ROUNDS_ENDING,
  });
});

describe("the spec review's walk-around lens (spec story-flow, part review-loop)", () => {
  declareSentenceCases(authoringReview, [
    { catches: 'a brief that names no state walking around a check', sentence: 'The review brief of EVERY member (bridge focus, agy `--facts`, the lens brief) carries the walk-around lens: for every check bullet of each governing spec, name the invariant it proves and one state that walks around it; a named state rewrites the spec BEFORE code, as a `modify` row of the plan.' },
  ]);
});

describe('spec:plan-review-loop/S48 the exact plan is checked before each review brief and before the approval', () => {
  declareSentenceCases(authoringReview, [
    { catches: 'a brief sent over an unchecked plan', sentence: 'Before each review brief, run `node <kit>/tools/plan-shape-cli.mjs --check <plan>` on the exact plan.' },
    { catches: 'a brief silent on the note its check printed', sentence: 'If that run prints a note, carry it in the brief.' },
    { catches: 'a brief that still carries an earlier note', sentence: NO_EARLIER_NOTE_SENTENCE },
  ]);
  declareSentenceCases(authoringApproval, [
    { catches: 'an unchecked plan, no essence, or one silent on a cut, shown for the yes', sentence: 'Run `node <kit>/tools/plan-shape-cli.mjs --check <plan>` on the exact plan, then present its essence with its contracts in the dialogue language the user set in the kit: what the user gets, what changes and where, what is not done, the declared residuals and risks, every cut made to settle a spec-review finding, the release and any hand step — short and plain, no internal id and no important detail lost.' },
    { catches: 'an approval silent on the note its check printed', sentence: 'Carry any other note that run prints when presenting the plan for approval.' },
    { catches: 'an approval that still carries an earlier note', sentence: NO_EARLIER_NOTE_SENTENCE },
  ]);
});

describe('spec:plan-structure/S9 the order from coverage to brief, and the amendment entries a review is told', () => {
  it('spec:robustness-literals/S8 plan-execution step 2 rules out a brief with no literals block, or one written before the coverage run, the tag fix and the structure check', () => {
    const orderedSentences = [DIRECT_IMPLEMENTATION_SENTENCE, DISPATCH_ORDER_SENTENCE, ROBUSTNESS_BLOCK_SENTENCE];
    assert.deepEqual(executionDispatch.sentences.filter((sentence) => orderedSentences.includes(sentence)), orderedSentences);
  });

  declareSentenceCases(executionReview, [
    { catches: 'a brief sent over a broken plan, silent on an amendment entry, or left as it was when the list changed', sentence: 'Before each diff-review or re-check brief is sent, `node <kit>/tools/plan-structure/cli.mjs <plan>` exits 0 and the brief lists every amendment entry it prints; when that list changes after a brief was sent, the brief is refreshed and the members read the change before their verdicts are relied on.' },
  ]);
  declareSentenceCases(moduleLedger, [
    { catches: 'an entry that waits for a new yes, or that no review is told of', sentence: "An entry takes no new approval and the diff review's brief lists it." },
    { catches: 'a changed contract or a foreign path taken in as an entry', sentence: "A path another story owns, a change of an approved contract, a new Module and a new file under an approved sweep's glob return to the spec review." },
    { catches: 'a new test for a missed reader written in the code stage, or sent to a session of tests alone', sentence: 'A missed reader that needs a new test returns to the `tests` stage.' },
    { catches: 'entries nothing judges', sentence: "Mid-flow, `node <kit>/tools/plan-structure/cli.mjs <plan>` judges the plan's structure and prints every entry." },
  ]);

  it('planning.md Module ledger rules out a second amendment paragraph and a budget, a size band or a raise in the one it has', () => {
    const amendmentParagraphs = readLastSection(planning, PLANNING_HEADING.moduleLedger).split(PARAGRAPH_BREAK).filter((paragraph) => paragraph.includes(AMENDMENTS_MARK));
    assert.deepEqual(amendmentParagraphs.map((paragraph) => matchesPattern(normalize(paragraph), AMENDMENT_SIZE_PATTERN)), [false]);
  });
});

describe('spec:held-session/S6 a fold of code a bridge wrote goes back to that run', () => {
  declareSentenceCases(executionReview, [
    { catches: 'a fold sent to a new session, or with no nonce or no approval block', sentence: "Its instruments: when `execute` resolved to Delegated, a fold of a review finding in code a bridge wrote is handed back to that run's session, `codex-exec --resume <session id> --nonce <n> <prompt file>`, with a new prompt and a fresh nonce, the session id read from the `sessionId` of the run's exec receipt; the new prompt carries the dispatch part (`node <kit>/tools/stage-render/cli.mjs --dispatch <plan>`)." },
    { catches: 'suites or a commit left to the delegate', sentence: 'The orchestrator may make the fold itself, still runs the suites, verifies the returned diff and owns the commit, and folds by hand what the delegate cannot reach.' },
  ]);

  it('plan-execution rules out a step added, dropped or renumbered', () => assert.deepEqual(getStepNumbers(readSection(ACTIVITY.execution)), EXECUTION_STEP_NUMBERS));
});

describe('spec:carriers/S10 the author slots ride the author vehicle, the subagent branch stands beside Delegated and the routine keeps its steps', () => {
  declareSentenceCases(authoringDraft, [
    { catches: 'a draft with no carrier, no brief, no agent-list condition or no owner', sentence: "The resolved `author` carrier drafts — Solo: the orchestrator writes it; Subagent: the orchestrator writes a BRIEF (goal, governing specs, ledger constraints, files), dispatches the author vehicle under `orchestration.md` §4's condition; it drafts the plan and any `create` / `modify` spec row from it, and the orchestrator reviews the draft as its own before step 3." },
  ]);
  declareSentenceCases(authoringFold, [
    { catches: 'a Solo round nobody folds', sentence: 'Solo: orchestrator edits.' },
    { catches: 'a round folded on another vehicle, or with no self-consistency read', sentence: "Subagent: the round's findings with their dispositions are the slice; dispatch the author vehicle under `orchestration.md` §4's condition; it edits the plan or contract and returns; orchestrator runs the self-consistency read." },
  ]);
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.epic, number: EPIC_STEP.draft }), [
    { catches: 'an epic drafted without its brief, off the author vehicle or unchecked', sentence: "Solo: the orchestrator writes it; Subagent: the orchestrator writes the brief of step 1, dispatches the author vehicle under `orchestration.md` §4's condition; it drafts the file from it, and the orchestrator runs the shape check on the draft as its own before step 3." },
  ]);
  declareSentenceCases(executionDispatch, [
    { catches: 'a Delegated run started after the integration', sentence: '**If `execute` resolved to Delegated, dispatch execution FIRST** — the backend returns a diff (codex-exec) *before* you integrate.' },
    { catches: 'overlapping slices, reworded red lines or a dispatch that blocks', sentence: '**If `execute` resolved to Subagent**, split the ledger into file-disjoint slices, exact wording where wording is a red line, dispatch each slice to the executor vehicle in the background.' },
    { catches: 'a returned slice taken on its word', sentence: 'For either recipe, verify every returned slice by running its suites yourself before step 3 (for the runs, see step 6).' },
  ]);
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.routine, number: ROUTINE_STEP.name }), [
    { catches: 'an open-ended chore, overlapping slices or a changelog handed out', sentence: '**Name the chore and its slices** — gate triage, sweeps, regeneration, fixture builds; never the changelog; each slice bounded and file-disjoint.' },
  ]);
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.routine, number: ROUTINE_STEP.resolve }), [
    { catches: 'a slot of the routine left unresolved', sentence: '**Resolve the recipe** — `carrier` and `parallel` from `docs/ai/orchestration.json` + readiness (`--override <slot>=<value>` per run).' },
  ]);
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.routine, number: ROUTINE_STEP.carry }), [
    { catches: 'a Solo chore handed out', sentence: '**Carry it** — Solo: the orchestrator does it.' },
    { catches: 'a read-only chore sent to the executor', sentence: 'Subagent classifies each slice: read-only (a sweep, gate triage) rides its placed read-only vehicle, or is carried Solo with a stated reason when that vehicle is absent; write-capable (a regeneration, a fixture build) rides the executor.' },
    { catches: 'the parallel switch left with no effect', sentence: 'Dispatch in the background, concurrently when `parallel` is on.' },
  ]);
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.routine, number: ROUTINE_STEP.commit }), [
    { catches: 'a carrier that commits, or a commit made for a read-only chore', sentence: '**The commit boundary is unchanged** — when an accepted slice changed the tree, the orchestrator alone commits; a read-only chore has no commit boundary; a carrier never commits.' },
  ]);
});

describe('spec:carriers/S17 epic and task bind to their planning headings, and a row carried as tasks keeps its boundary', () => {
  declareSentenceCases(readIntroductionPlace(ACTIVITY.epic), [
    { catches: 'an epic read against another heading', sentence: "An epic binds to [`planning.md`](planning.md)'s *The epic*." },
    { catches: 'an epic committed at a boundary of its own', sentence: 'It has no commit boundary of its own: the file lives in the memory substrate and is committed, where that substrate is tracked, by the orchestrator.' },
  ]);
  declareSentenceCases(readIntroductionPlace(ACTIVITY.task), [
    { catches: 'a task with a commit or a review of its own', sentence: "A task binds to *The task* and runs inside its story's tests or code session: no commit boundary and no review of its own — the row's tests are its one check, and the story commits after its diff review." },
  ]);
  declareSentenceCases(executionDispatch, [
    { catches: "a row's fold, review or gates handed to its tasks", sentence: "When a row is carried as tasks, the `task` activity carries each prompt and each run (its section below): the orchestrator writes the prompt, whatever `task.author` resolves to, the `task.execute` carrier runs it, and the read after the hand-out and the row's tests verify it before it is accepted as above; the row's fold and the story's review and gates stay here." },
  ]);
});

describe('spec:carriers/S21 the task names no retired tool and folds on its own run', () => {
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.task, number: TASK_STEP.return }), [
    { catches: 'a fold that starts a new session', sentence: "**Return** — an accepted run's Files are staged and are the story's row from plan-execution step 3 onward; a fold of code a bridge wrote resumes that run's session with `--resume`, its session id read from the run's exec receipt." },
  ]);
});

describe('spec:feedback-triage/S12 a field report ends in checked rows', () => {
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.triage, number: TRIAGE_STEP.check }), [
    { catches: 'a row written from an unchecked record', sentence: '**Check** — `feedback-record-cli --check <record>` exits 0 before any row is written: the shape, every anchor on the checkout, the HEAD.' },
  ]);
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.triage, number: TRIAGE_STEP.review }), [
    { catches: 'a review of the report in place of the record', sentence: "**review {recipe}** over the verdicts — the record is the artifact: `--excerpts` first, then the bridges in plan mode over the record, the excerpts as agy's `--facts` payload, the round table on the record." },
  ]);
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.triage, number: TRIAGE_STEP.rows }), [
    { catches: 'rows worded by hand and never audited', sentence: '**Rows** — `feedback-record-cli --rows <record>` renders the skeleton queue rows and the ratchet line; paste and word them, then `queue-audit --check`.' },
  ]);
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.triage, number: TRIAGE_STEP.fold }), [
    { catches: 'a fold of anything but a false shipped statement', sentence: '**Fold** only a false statement in shipped copy, red-first; everything else is a row, or an already-queued / declined disposition that opens none.' },
    { catches: 'a triage called done with no rows, or a ratchet moved by another count', sentence: 'Definition of Done: a checked record, its rows in the queue, the ratchet moved by exactly the rows rendered (unmoved when the record opens none).' },
  ]);
});

describe('spec:story-flow/S11 plan-authoring folds, re-reads and never sends a first-level rule break to debt', () => {
  declareSentenceCases(authoringFold, [
    { catches: 'a fold its raiser refused or never answered made before the last round, or its finding dropped', sentence: 'Before the last round a finding whose fold is refused or left unanswered stays open, unfolded, and goes to the next round.' },
    { catches: 'a third round, a round two that reads less than the folded artifact, the register and the diffs, or a finding still open that round two never judges', sentence: "Cap architecture review at **≤2 rounds**, with no third round: round two gives every member the folded artifact whole, the decided register (each round-one finding with its disposition, or that it is still open) and each fold's diff, judges every finding still open, one no fold touched included, and re-raises nothing the register settles unless a fold made it false." },
    { catches: 'a round judged on an unfinished read, a read nobody completes, or a member with no usable verdict counted as clean', sentence: 'A round is judged once every required read is complete or a stated degrade stands for it: a member that leaves its read incomplete is asked once more, and what it still leaves unread the orchestrator reads on the same artifact, whole where the unread part cannot be told, the register naming the reader and the outcome; what the member did find stays, the round tally gives for each named member its usable verdict, one from a completed read, or "no usable verdict", only usable ones count toward CLEAN or the crossover, and CLEAN still takes a ship-class verdict from every named member.' },
    { catches: 'a last round that is always round two, so a fold after an earlier stop takes no re-read', sentence: 'The last round is round two, or an earlier one that is CLEAN or that the crossover stops.' },
    { catches: 'a fold of the last round left unread by its raiser, read without the later fold diffs, or one run per finding', sentence: 'After each set of folds made after the last round, each member whose findings it folds re-reads the folded artifact whole in one run, with every fold diff made after that round and the register.' },
    { catches: 'a re-read of the diffs alone, or a break outside them ignored', sentence: 'That re-read judges those diffs and what they break elsewhere; a break it notices outside them is a finding like any other.' },
    { catches: 'a major closed by being raised to altitude', sentence: '**Backend divergence** (one ships, one keeps revising mechanics) IS the **crossover**: resolving the major at altitude is a fold like any other, never a close of its own or the exhausting of that backend.' },
    { catches: 'a rule break sent to debt during the rounds, or a self-review finding put to a member', sentence: 'Self-review findings, or findings with no review member, are folded directly before a remaining round; a real minor goes to the debt queue, never a break of a project rule in a first-level file.' },
    { catches: 'a finding with two next steps, or one chosen before it is known to be disputed', sentence: 'Each has one next step, set first by whether it is disputed.' },
    { catches: 'a refused or unanswered fold taken for no dispute, or an answer that patches a fold made after the last round', sentence: 'A finding is disputed where it is held to be wrong, contradicts another, or has a fold, a replacement or a cut that its raiser refuses or leaves unanswered; it is answered, and an answer that changes a fold made after that round replaces that fold whole, against every finding on it, or cuts it.' },
    { catches: 'a cut the essence never names, or a fold made after the last round patched once more', sentence: 'An undisputed one that a cut of a clause or a row the goal does not need settles is cut, to a debt row or an open item of a later story, the essence of step 6 naming the cut; any other against a fold made after that round has that fold replaced, never patched; every other one is folded.' },
    { catches: 'a replacement or an answer with a route of its own, or a cut that breaks a rule', sentence: 'The replacement and the answer take the routes plan-execution step 5 states; a cut is a fold like any other and breaks no rule.' },
    { catches: 'a fold made with no ask, or one nobody re-reads where its raiser is silent or there is none', sentence: 'A fold of a finding a member raised takes the fold ask, and every fold takes the re-read above, made by one other member the recipe names where its raiser gives no complete answer to that read or no member raised the finding, and by the orchestrator where none does.' },
    { catches: 'a review ended over an open finding, a close kept after a later fold made it false, or an incomplete answer that closes a finding', sentence: 'The review ends when no blocker or major is open, each closed by a ship-class re-read or by a reasoned decision in the register, and a later fold that makes a close false opens it again; a complete answer is ship-class exactly when it lists no blocker or major the register does not settle, and an answer that is not complete closes nothing.' },
    { catches: 'a finding no fold settles left unnamed or let through, or sent on in place of its design question', sentence: 'Where no fold holds and no cut keeps the goal, the work stops with the finding named in the session record; the design question it leaves, never the finding, goes to a design consult, whose outcome comes back as a fold of that finding.' },
    { catches: 'a rule break dropped with no reason', sentence: 'Such a rule break is folded unless it carries a reason.' },
    { catches: "a rule break counted by its member's own scale", sentence: 'A break of a project rule in a first-level file counts as a major whatever severity, section, verdict or receipt its member gave it.' },
    { catches: 'a round called clean over a standing rule break', sentence: 'A round holding one neither fixed nor reasoned is not clean.' },
    { catches: 'a re-read that ships over a rule break', sentence: 'A re-read holding such a break is not ship-class.' },
    { catches: 'a round called clean by its folds, or by one member alone', sentence: 'CLEAN is **0 blockers + 0 majors** from each named member, each verdict ship-class on the artifact as it stands; folding ≠ convergence.' },
    { catches: 'a ready backend dropped from a round', sentence: 'Council runs every named backend **every round** (recipe fidelity, `orchestration.md` §4).' },
    { catches: 'a round that emits no verdicts', sentence: "Each round MUST emit **{round N · finding-origin tally · per-backend verdict}**: the verdicts read from the round's receipts and each lens's answer, plus the orchestrator's finding-origin tally." },
  ]);
});

describe('spec:story-flow/S12 plan-execution step 5 reviews the staged diff, its re-check reads the move, and its briefs carry the evidence of every changed test and behaviour fix', () => {
  declareSentenceCases(executionReview, [
    { catches: 'a review of anything but the whole staged story', sentence: "**review {recipe}** — the **heavy review at the diff** (*The plan must read cold*), once, on the story's staged diff (from the tree the previous story's diff review judged when stories of one release are staged together, else from HEAD), every committable output staged before it: real code + full suite." },
    { catches: 'an ask skipped with an armed chain, on one raiser alone or on a changed text', sentence: 'Outside an armed flow chain the ask is skipped where every raiser of the findings a fold touches has already given or accepted that exact text; a yes to one text does not cover a changed one.' },
    { catches: "a rule break counted by its member's own scale, or fixed under the old receipts", sentence: 'A break of a project rule in a first-level file counts as a major whatever severity, section, verdict or receipt its member gave it; its fix moves the staged tree and makes the old receipts stale.' },
    { catches: 'an account written after its test is edited or deleted, or a proof never recorded', sentence: 'The session record takes the account of every affected old assertion before its test is edited or deleted, and the proof once it is obtained.' },
    { catches: 'a brief that drops a changed, renamed or deleted test, its two texts, its scenario line, its proof or an old-assertion account', sentence: "From that record the brief lists, for every test path shown by `git diff --cached --no-renames --name-only <base>` (the tree the tests session recorded, or for a split the base of the diff), a renamed one under both its names, and for every test a fold touched, its text before and after, its scenario line and the proof the code rules' Tests section sets for its kind, and it lists the old-assertion accounts of every test changed or deleted since the story's base, the tests session's own included." },
    { catches: "the two texts told in no one file, or a re-check's taken from another base than the member's", sentence: "The two texts are one `git diff --cached --no-renames <base> -- <those paths>` from that base or, in a re-check, from the member's own, written to a git-ignored file whose name holds the plan's stem and which the brief names." },
    { catches: 'a member that opens no files left with the name of that file alone', sentence: "A member that opens no files also gets that file's contents in its brief." },
    { catches: "a brief sent with no texts for a changed test, or one held back for a fold's test with no net change", sentence: "Where a test path differs from that base and the file cannot be written or is empty, the brief is not sent; a fold's test with no net change is given by its recorded proof and disposition alone." },
    { catches: 'a re-check brief with no evidence for its own changes', sentence: "Each re-check's brief carries the same evidence for its own changes." },
    { catches: 'a behaviour fix judged with no failing run cited because its test is unchanged', sentence: 'The diff-review and re-check briefs cite the pre-fix run that failed for the stated reason for every fix they judge that changes checked behaviour, including when the test is unchanged.' },
    { catches: 'a fold test made outside the order or without the proof of its kind', sentence: "A test a fold adds or changes is found or made in the order the code rules' Tests section sets and shows its kind's proof." },
    { catches: 'a behaviour fix handed out or laid before its test ran failing on the staged tree', sentence: 'A fix that changes checked behaviour is folded red first, its test run failing on the staged tree before the fix is handed out or laid, the run named in the session record.' },
    { catches: 'a fold that leaves open who writes its test and who its fix', sentence: 'Who writes that test and who its fix, *The task* states.' },
  ]);
  declareSentenceCases(executionReCheck, [
    { catches: 'a move the lens never reads, a read from another base, or a move read without what it breaks elsewhere', sentence: '**The re-check** — whatever moves the staged tree (a fold, a tracked record, a version) makes the old receipts stale, and every member, the lens included, reads the diff from the tree it last judged to the staged tree and what that diff breaks elsewhere, with the decided register, one fresh grounded code-mode run per bridge.' },
    { catches: 'a changed rule or amendment that no member reads, or one re-check per move', sentence: 'A changed rule outside git or a changed plan amendment is a move of what it governs though the tree is the same, and the moves made before one re-check share it.' },
    { catches: 'a base nobody recorded, or one moved by an incomplete answer', sentence: "At each read the session record names the judged tree (`git write-tree` of the index) and the rules and amendments it was judged by, together the base of that member's next read; a base moves only with a complete answer, whatever its verdict." },
    { catches: 'a break outside the move ignored, or its fix left unread', sentence: 'A break noticed outside the move is a finding like any other, and its fix is read as a move.' },
    { catches: 'a re-check made for an ignored path, or skipped for a changed rule', sentence: 'A move confined to paths no review reads needs no re-check, unless it changes a rule that applies to the reviewed files.' },
  ]);
});

describe('spec:story-flow/S29 each member reads the whole change once, a finding carries its proof, and every read has one next step', () => {
  declareSentenceCases(reviewBeforeReCheck, [
    { catches: 'a tree, a rule or an amendment moved under a running read, the opening one included', sentence: "**One set of bytes** — at the lens's opening read and at every round, every reviewable output is staged first, the work tree equals the staged tree, and neither they nor the rules and plan amendments the reads are judged by move until every read of the round has a complete answer or a recorded failure." },
    { catches: 'verdicts of an interrupted round counted, or its findings thrown away', sentence: "Where one moves all the same, the round's verdicts count for nothing and no base moves: the findings its reads support are kept and checked against the new inputs before a fold, and the reads are made again on one fixed set." },
    { catches: 'a bridge handed a portion, or a first-level file read in part', sentence: '**The first read** — every member the recipe names reads the whole staged diff once, with every first-level file whole, a bridge in one run and never a portion.' },
    { catches: 'a lens of the roster with no read, one lens over the whole change, or parts with nobody on what joins them', sentence: 'One read is made by each lens the roster names, or by the review lens where no roster names one, the orchestrator making it and saying so where that lens cannot run; each such read is split by module directory, the parts in parallel, plus one part that reads what joins the modules.' },
    { catches: 'the verdict of the last part taken for the lens, or one verdict for two lenses', sentence: "The parts of one lens give that lens's one verdict, after every part has completed and over all their findings, and the orchestrator completes a failed part on the same bytes and says so." },
    { catches: 'a brief that asks for the worst break', sentence: 'Every brief asks for all breaks, not the worst.' },
    { catches: 'a member left to its own bar of a finding or of a verdict', sentence: 'Every brief also states what counts as a finding and when a verdict is ship-class, as below.' },
    { catches: 'a member that opens no files judging bytes it never got', sentence: 'A member that opens no files gets, at its first read, the bytes of every first-level file it must read whole and, at a later read, the move and the callers or contracts the move touches; a required read whose bytes could not be given is stated.' },
    { catches: 'a ship over an open major, a revise over a minor, or a settled point listed as blocking', sentence: 'A verdict is ship-class (`ship`, `ship with nits`) exactly when it lists no blocker or major the decided register does not settle; a settled point is never listed again as blocking.' },
    { catches: 'a minor that opens a read of its own, or is lost', sentence: 'A real minor goes to the debt queue and moves nothing by itself: its debt row rides a move another fold makes, else the session record marks it closed to debt and Cleanup writes it.' },
  ]);

  it(`${executionReview.name} rules out a next step lost, reworded, cut from its case or put before an earlier one`, () => {
    const [firstRow] = NEXT_STEP_ROWS;
    const start = reviewBeforeReCheck.sentences.indexOf(firstRow.sentence);
    assert.notEqual(start, NOT_FOUND, `missing: ${firstRow.sentence}`);
    assert.deepEqual(NEXT_STEP_ROWS.map(({ catches }, index) => ({ catches, sentence: reviewBeforeReCheck.sentences[start + index] })), NEXT_STEP_ROWS);
  });
});

describe('spec:story-flow/S43 the lens opens before round 1, the bridges then read one fixed tree, and the opening read stands for the self-review of code', () => {
  declareSentenceCases(reviewBeforeReCheck, [
    { catches: 'an opening read whose verdict counts on a tree that moved under a part of it', sentence: 'The opening read is held to the same: where one moves under it, the verdicts of all its parts count for nothing, and it is made again before a bridge is sent.' },
    { catches: 'a lens that reads beside or after a bridge, one lens of a roster left for later, or an opening read over red gates', sentence: "**The opening read** — the lens, every lens of a roster together, makes its whole read before round 1 and before any bridge is sent, with `run-gates --pre-review` green and the plan's rows and Verification in its brief." },
    { catches: 'an opening read counted as a round, its findings folded with no ask or before all are settled, or an output its folds made untrue left as it was', sentence: "The opening read is no round: its findings take the routes of this step, with one fold ask of their own or its one skip, all of them are settled before any fold, its outcome is reported as a round's is, and every committable output a fold makes untrue is refreshed and staged." },
    { catches: 'bridges sent over a tree the folds still move, a second whole read by the lens, or a lens asked again where nothing moved', sentence: 'Round 1 then runs on one fixed tree: each bridge makes its one whole read, and the lens reads the move from its recorded base, its opening verdict standing for round 1 where nothing moved.' },
    { catches: "a bridge that raises again what the lens's findings settled, or judges with no plan or contracts", sentence: "Each bridge gets the plan, the contracts and the complete decided register, the lens's dispositions included." },
    { catches: 'an opening read asked of a Solo that has no lens', sentence: 'A Solo with no roster has no opening read.' },
    { catches: 'a lens sent into the first read of a Solo with no roster', sentence: "No lens is sent there for the first read either: the orchestrator's own reads are its review." },
  ]);
  declareSentenceCases(executionSelfReview, [
    { catches: 'the same bytes read whole twice in one session, that read dropped where the diff review has a session of its own, or a code stage ended with no judgement', sentence: "Where that opening read is made and `diff-review` follows in the same session, the whole read of `code`'s self-review is made once, as the opening read, in `diff-review`; `code`'s `done` is then met by the orchestrator's own judgement of the change against the ledger and Verification, with no rule break it knows of in a first-level file standing neither fixed nor reasoned." },
  ]);
});

describe('spec:story-flow/S44 a first read asks for exact texts, and the lens is re-checked by a fresh run', () => {
  declareSentenceCases(reviewBeforeReCheck, [
    { catches: 'findings that give no text to accept, so every fold takes an ask, or a finding dropped because it gives none', sentence: 'The brief of a first read also asks for the exact replacement text of each finding, so that the one skip of the fold ask below can apply; a finding given without one is a finding all the same and takes the ask.' },
  ]);
  declareSentenceCases(executionReCheck, [
    { catches: 'the reader of the first read resumed for the re-check, or a fresh lens handed the change from another base', sentence: "The lens's re-check goes to a fresh run of its vehicle over the move from its recorded base, never to a resumed reader." },
  ]);
});

describe('spec:story-flow/S45 every suite the change touches is green on the two trees that count, and none is repeated on an unmoved one', () => {
  declareSentenceCases(executionGatesStep, [
    { catches: 'a suite green on neither tree, or on one of the two alone, or a green run nobody can place', sentence: 'Every suite the change touches has a green run on the tree round 1 reads and on the tree that is committed, the session record naming the run and the tree it judged; a suite with no such run on one of the two is run there, before round 1 or before the commit.' },
    { catches: 'a suite run again over inputs that did not move, or an acceptance run or a gate not counted as its green run', sentence: "No suite is repeated where nothing it reads, in git or out of it, has moved since a green run of it, an acceptance run or a gate's included." },
    { catches: 'a green run counted for a tree whose inputs the record does not show', sentence: 'A green run counts only where the record shows that every input it read, in git or out of it, is the one of the tree it is counted for; else the suite runs again.' },
    { catches: "a mandated gate run, a writer's own run or the repeat after a rollback dropped as a repeat", sentence: "The gate runs a stage mandates are no such repeat, and a writer's own runs and the repeat after a rollback stay." },
  ]);
});

describe('spec:story-flow/S30 a second finding replaces the fix, a finding held to be wrong is decided, and the review ends by itself', () => {
  declareSentenceCases(reviewBeforeReCheck, [
    { catches: 'a fix patched once more, for the found example or against the last finding alone', sentence: '**A second finding on one fix**, its patches included and whichever member raises it, never takes one more patch: settle the missing decision, state the whole broken invariant rather than the found example, and replace the fix so that it holds against every finding raised on it, or take out a part the change does not need, its contract kept.' },
    { catches: 'replacements that go round in a circle, or a review that ships over one', sentence: 'A replacement that does not hold against one of those findings, or that returns to a form a standing finding or decision of this review took out, is no such fix: the part is taken out or the work stops with the finding open.' },
    { catches: 'a finding declined with no word to its raiser, or argued without end', sentence: '**A finding held to be wrong**, or two that contradict each other, is answered by the disproving fact, given to the raiser once in the fold ask.' },
    { catches: 'a refused or unanswered ask that blocks the work, or a preference put over a rule', sentence: 'Where the raiser still holds the finding, refuses the fold or gives no usable answer, the finding is folded if its fold breaks no test, rule, contract or other finding; otherwise the text of the rule or contract decides, and where none decides, the orchestrator picks the simpler form that keeps every checked behaviour.' },
    { catches: 'a decided finding raised again, or an armed chain left without its evidence', sentence: "The decision enters the decided register with its reason, in one of the three reason forms where it concerns a rule, and is no finding again while the text it judged stands; an armed chain's own evidence before a fold still binds." },
    { catches: 'a stop that leaves its finding or missing verdict unnamed, or sends the finding on in place of the question', sentence: '**Where a stop goes** — what is open, a finding or a verdict with no finding behind it, stays named in the session record; the design question it leaves, never the finding, goes to the spec session or a design consult, by its own procedure.' },
    { catches: 'a review closed by degrade records alone', sentence: 'What the commit gate requires of that tree holds beside it, so degrade records alone never close a review that owes a bridge verdict.' },
    { catches: 'a Solo review nobody makes, or a lens a roster names dropped', sentence: "In Solo with no roster the orchestrator's own reads are the review; a roster keeps every lens it names." },
    { catches: 'a round that emits no verdicts, or a round number read as a limit', sentence: "Each round MUST emit **{round N · finding-origin tally · per-backend verdict}**, its verdicts read from the round's receipts and each lens's answer; it names a round and limits none." },
  ]);
  declareSentenceCases(executionReview, [
    { catches: 'a degrade with no record, or a review of an unstaged tree', sentence: "`core-evidence degrade` records an unavailable backend; reviews run on the STAGED tree; step 6's `run-gates --final` mints the ONE receipt `commit-guard --check` gates the commit against." },
  ]);
});

describe('the finding scope of plan-execution step 5, the rule tools/fold-scope.mjs checks and whose bars spec project-rules, part themes, fixes', () => {
  declareSentenceCases(executionReview, [
    { catches: 'an invariant named after the edit', sentence: '**Finding scope** — every finding NAMES the invariant its fix enforces, BEFORE the edit, every round.' },
    { catches: 'a first-level rule break queued with no reason', sentence: 'A project-rule break in a first-level file is never queued without a reason: fold it, or name its reason, and only the work that reason leaves goes to a debt row.' },
    { catches: 'a finding inside the acceptance criteria deferred', sentence: "Already an acceptance criterion (*Verification*'s `- ` bullets) → **fold here**." },
    { catches: 'the found site queued with its generalization, or a deferral row with a field missing', sentence: 'It would have to be ADDED → the **narrow fix** for the found site ships now (red first where it changes checked behaviour) and ONLY the generalization is queued, as a row carrying five fields: the invariant, the origin `file:line`, the narrow fix, its proof, and a residual exposure declared NOT live.' },
    { catches: 'a finding with no narrow fix queued', sentence: 'No correct narrow fix → **blocking** — the phase does not close, and it is never queued.' },
    { catches: 'a finding counted with neither proof, or a second finding on one fix patched once more', sentence: `Two bars, before each round: ${PROOF_BAR} ${REPLACEMENT_BAR}` },
  ]);
});

describe('the Split part (spec story-flow, the bullet on two sessions per story over four stages)', () => {
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.execution, part: PART.split, number: SPLIT_STEP.moduleList }), [
    { catches: "a moved file's violations left out, or put in its ledger row", sentence: "**Module list** — a plan under the plans directory accepted by plan-shape's structure check (`node <kit>/tools/plan-structure/cli.mjs <plan>`): its Goal and boundary names the governing spec or adoption state and, per moved file, its recorded violations and the read-only lens's rule breaks; one ledger row per moved file names where it lands with its tests beside it, and the plan carries Verification." },
  ]);
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.execution, part: PART.split, number: SPLIT_STEP.split }), [
    { catches: 'a split that changes a contract, a case or a printed text, or fixes code no test covers', sentence: "The split carries the moved files' fixes that change no contract, case or printed text; any other break makes the work a story, and a fix in code no test covers needs a characterizing case first, which makes the work a story." },
  ]);
});

describe('spec:story-flow/S13 the rows run first, one diff review and one commit follow, and release outputs stand before the review', () => {
  declareSentenceCases(readIntroductionPlace(ACTIVITY.execution), [
    { catches: 'a review or a commit per row', sentence: "Steps 1 to 4 run per row, in the tests and code sessions; steps 5 to 7 run once, on the story's staged diff, so no row commits before the diff review." },
  ]);
  declareSentenceCases(executionCommit, [
    { catches: 'a commit before the review closes, or by another carrier', sentence: "**Commit boundary** — the orchestrator makes the single commit of the reviewed staged diff once the review closes (a release that ships several stories carries their diffs in its one commit); every other carrier never commits; the commit-approval policy lives in the project's own rules." },
  ]);
  declareSentenceCases(executionClosing, [
    { catches: "release outputs no review judged, a Cleanup that changes one, or one project's stages baked in", sentence: "**After the last row** — the project-declared release or extra stages (the project's own text, outside the `workflow:kit` block; this canon bakes in none) write their committable outputs before step 5, so the diff review judges them; `## Phase: Cleanup` (*Cleanup, and the plan's own life*) runs after the commit and changes nothing the review judged." },
  ]);
});

describe('spec:story-flow/S15 the epic is checked, read once by the lens and folded in at most two rounds', () => {
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.epic, number: EPIC_STEP.check }), [
    { catches: 'a review of an epic the shape gate refused', sentence: '**Check** — `epic-shape-cli --check <epic>` accepts the file, or nothing is reviewed.' },
  ]);
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.epic, number: EPIC_STEP.review }), [
    { catches: 'a bridge run spent on an epic, or a lens handed the file', sentence: '**review {recipe}** — one review-lens read over the RENDERED brief, never the file, whatever `epic.review` resolves to: write `epic-shape-cli --review-brief <epic>` to a scratch file and hand it to the lens as its artifact, so no bridge run is spent on an epic.' },
    { catches: 'a degrade weighed at the go although the lens gave an answer', sentence: EPIC_DEGRADE_SENTENCE },
  ]);
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.epic, number: EPIC_STEP.fold }), [
    { catches: 'a finding folded past the altitude filter or without the ask', sentence: '**Fold** — the findings file goes through `epic-shape-cli --fold`; only the entries it keeps are folded, through the fold ask (a lens re-dispatch carrying them), by hand, at concept altitude; then step 3 again.' },
    { catches: 'a third round, a last fold nobody reads, an open finding taken to the maintainer, a bridge in place of the lens, or a cut the go never names', sentence: EPIC_ROUNDS_SENTENCE },
  ]);
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.epic, number: EPIC_STEP.land }), [
    { catches: 'an epic never closed after its last story', sentence: "**Land** — the queue row; each story's ledger row is the go for its plan; `--close` after the last story lands, as *The epic* states." },
  ]);
  declareSentenceCases(readStepPlace({ activity: ACTIVITY.epic, part: PART.designConsult, number: DESIGN_CONSULT_STEP.record }), [
    { catches: 'an open fork sent to the maintainer by another step than the record', sentence: OPEN_FORK_SENTENCE },
  ]);
});

describe('spec:stage-render/S19 the Consult step gives Fable a seat with one form and one stated skip', () => {
  declareWholeTextCase(readStepPlace({ activity: ACTIVITY.epic, part: PART.designConsult, number: DESIGN_CONSULT_STEP.consult }), {
    catches: 'a seat with no form, on another vehicle or with no model named, a skip left unsaid or taken on another condition, a member dropped or an answer nobody saves',
    text: "**Consult** — the council and Fable answer the brief; save each answer under the plans directory on arrival. Fable's seat is the `review-lens` vehicle with the per-call model `fable`; it is a stated skip where this session's agent list shows no `review-lens` with read-only tools alone, or the Agent call offers no `fable`.",
  });
});

describe('spec:story-flow/S22 Draft decides layout before implementation code and judges size at the diff', () => {
  declareSentenceCases(authoringDraft, [
    { catches: 'a layout decided after the code, or a ledger that names no exports and no tests', sentence: "**Draft** — [`planning.md`](planning.md)'s *Module ledger* decides layout before any implementation code is written by naming the module, its exports and the tests beside it." },
    { catches: 'a size predicted in a plan', sentence: 'Size is judged at the diff, never in a plan.' },
  ]);
});

const RESTATED_RUN_RULE_PATTERN = /--only <id>|no known red|red gate[^.]*re-run|red final run[^.]*same tree|repeat[^.]*no duty|every declared gate[^.]*green|never attests|red[^.]*next final run|suite[^.]*repeated where|green run counts only|green run on the tree/iu;

describe('spec:story-flow/S24 plan-execution step 6 holds the runs and every other step points to it', () => {
  declareSentenceCases(executionGatesStep, [
    { catches: 'a mandated run dropped, or kept with no receipt', sentence: "Every run a stage mandates stays with its receipt: the code session's `run-gates --pre-review`, the diff review's `run-gates --final`, and every returned slice verified by its suites." },
    { catches: 'a run repeated for no duty', sentence: 'A repeat that meets no duty of its own does not run.' },
    { catches: 'a red gate run again unchanged, or one gate taken for the final run', sentence: "A red gate is never re-run with nothing changed: its cause is fixed, in the tree or outside it, and the fix is proven by that gate alone (`--only <id>`, which never attests and never stands in for the final run's coverage check)." },
    { catches: 'a red only the final run judges proven by another run', sentence: 'A red only the final run judges is proven by the next final run once its cause is fixed.' },
    { catches: 'a final run started over a known red, or over gates a later fix voided', sentence: "The final run starts only when no known red stands: the review's folds and evidence records done, and every declared gate but the suite and the checks only the final run judges green on that tree, so a fix that moves the tree runs them there again." },
    { catches: 'a moved tree passed on an old final run, or a moved tree, rule or amendment that no member reads', sentence: "A red final run whose cause was fixed and proven runs once more on the same tree; a fix that moves the reviewed tree, or a rule or plan amendment it was judged by, goes back to step 5's re-check first, and a moved tree needs its own final run." },
  ]);
  declareSentenceCases(routineVerify, [
    { catches: "a chore's slice taken on its word", sentence: '**Verify** — every returned slice, by running its suites yourself.' },
    { catches: 'a chore with a run rule or an acceptance rule of its own', sentence: 'For the runs, see plan-execution step 6; accept the slice by plan-execution step 2.' },
  ]);
  declareWholeTextCase(taskVerify, {
    catches: 'a run rule, an acceptance rule or a quota retry of its own, in place of its pointer or beside it, tests run before the read restores the tree, a read begun before every run has stopped or one that still waits for a check turn, or a restore rule of its own (S48)',
    text: "**Verify** — the read after the hand-out, once every run has stopped: what was written outside the out rows' Files is restored as *The task* states, and only then does the orchestrator run the row's tests itself (for the runs, see plan-execution step 6) and accept a run by plan-execution step 2; a run not accepted is restored as *The task* states too and retried in the next hand-out, and a run of the executor vehicle refused for its model's quota is handled as *The task* states.",
  });
});

const RESTATED_BRIEF_LINES = [
  /(?:every|each) (?:existing )?first-level file whole[^.]*effective rules files/iu,
  /not yet created[^.]*proposed contract|unavailable (?:required )?read|orchestrator[^.]*reads[^.]*no member runs/iu,
  /read-only lens[^.]*(?:otherwise|else)[^.]*orchestrator|(?:record )?findings by file and line|model read is (?:not a|no) gate/iu,
  /(?:codex focus|lens brief)[^.]*name[^.]*rules files|grounding[^.]*--rules/iu,
  /(?:project-rule break|break of a project rule)[^.]*first-level file[^.]*major[^.]*folded unless|dependent file[^.]*unavoidable edit/iu,
  /cheapest form[^.]*code rules' Tests section|which break only[^.]*catches[^.]*neighbou?r|deleted test[^.]*approved contract change|old assertion it touched[^.]*\baccount/iu,
  /last test report[^.]*unit-tests|missing time[^.]*extra run|time[^.]*signal[^.]*finding alone/iu,
  NO_ORDER_RESTATEMENT,
];

describe('spec:story-flow/S25 the review steps carry the rules brief by pointer, and step 4 points to the order', () => {
  for (const place of [authoringReview, reviewBeforeReCheck]) {
    declareSentenceCases(place, [{ catches: 'a brief sent without the rules brief', sentence: RULES_BRIEF_SENTENCE }]);
  }
  declareSentenceCases(executionReCheck, [
    { catches: 'a re-check sent without the rules brief, or without its diff', sentence: "The re-check's brief names the git-ignored file that holds that diff and carries the procedures tool's rules brief." },
  ]);
  declareSentenceCases(executionSelfReview, [
    { catches: 'code pinned or tested outside the order of the code rules', sentence: "**Self-review** — the change against its [`planning.md`](planning.md) ledger row and the plan's Verification, under the project's reuse and clean-code rules; fold by code (cite the `file:line`); **characterize-first** and **test-as-spec** follow the order the code rules' Tests section sets; atomic, reversible edits." },
    { catches: 'a stage closed with no self-review read, one read over every module, or the read of code made beside the opening read that stands for it', sentence: "At the end of the `tests` and `code` stages, the self-review brief carries the procedures tool's rules brief; the read is per module directory, in parallel where restricted-tool vehicles exist, the one exception being the read of `code` that step 5's opening read stands for." },
  ]);
});

describe('spec:story-flow/S26 each outcome is decided in the contract before the code', () => {
  declareSentenceCases(authoringDraft, [
    { catches: "a list of the added calls alone, one made from memory, one that loses Research's names, or a draft with no list before it", sentence: 'That brief, or with no brief the orchestrator before it drafts, lists each read and each write the change adds or whose handling it changes, found from the calls the code makes, what a child process itself reads included, and the names Research found.' },
  ]);
  declareSentenceCases(authoringReview, [
    { catches: 'a review that matches only writes, only added calls or a list it was handed, does nothing where no spec governs, or never asks for the silent outcome', sentence: 'The review matches each read and each write the change adds or whose handling it changes, found the way step 2 finds them, to the governing contract, or with no governing spec to a Verification bullet, and asks on which of them that text is silent ([`specs.md`](specs.md)).' },
  ]);
  declareSentenceCases(readPlanningPlace(PLANNING_HEADING.whatGetsCut), [
    { catches: 'such an outcome refused as a request for more completeness', sentence: 'The outcome of a read or a write the change adds or whose handling it changes counts as a check, never as a request for more completeness.' },
  ]);
});

const WRITER_LIST_PATTERN = /overflow declarations?|reused modules?|test harness(?:es)?|scenario lines|rows? verbatim|paired suite|rules files?|settled findings?|\bout rows?'s? Files\b|exclusions? from reuse|return instructions|every match in those Files/iu;
const SLICE_ACCEPTANCE_PATTERN = /suite map|mapped suite|reconcil\w+ (?:its|the) changed|actual outcome|current stage requires/iu;

describe('spec:story-flow/S27 what a row names reaches every writer, and a returned slice is accepted by its checks', () => {
  declareSentenceCases(authoringResearch, [
    { catches: 'a search by the name one would give the addition, or a search owed by a change that adds nothing', sentence: 'Search for what the change is about to add by the call it would make and by the literal it would hold, never by the name one would give it; a change that adds neither searches nothing.' },
    { catches: 'a closed door walked around with no row and no reason', sentence: "What exists behind a closed door, not exported to where the change needs it, gets the rows that open it, its contract's revision included, or a named fact that blocks it." },
    { catches: 'the minors an earlier Cleanup handed on left unread', sentence: "Read the hand-over file of debt rows where it exists ([`planning.md`](planning.md), *Cleanup, and the plan's own life*)." },
  ]);
  declareSentenceCases(moduleLedger, [
    { catches: 'a row that leaves the reused name for the writer to find', sentence: 'A row whose code takes something that already exists names the exported name and the module it takes.' },
    { catches: 'a name dropped because the row has no bytes left for it', sentence: "What does not fit the row's bytes stands as a declared edge of the governing contract or, with no governing spec, as a line of *Goal and boundary*." },
  ]);
  declareSentenceCases(theTask, [
    { catches: 'Reads that are a second list beside those paths', sentence: "The orchestrator writes one prompt file from one ledger row, whatever `task.author` resolves to, as scratch under the plans directory (`EXECUTE-PROMPT-<plan stem>-<row id>.md`, deleted with the plan at Cleanup): what every writer has, stated below, the paths listed there being the prompt's Reads; its Files, the paths the carrier may write, none ignored or excluded by git; the other commands the carrier must run and those it must not; and, for a row tagged `robust:`, the generated robustness-literals block." },
    { catches: 'a fold handed out without the settled findings on the text it changes', sentence: 'A prompt that carries a fold also quotes the settled findings on the text it changes.' },
    { catches: 'a direct edit made without the reads or the settled findings a brief would give', sentence: 'Before editing directly, the orchestrator reads those same rows, declarations, lines, files and findings.' },
    { catches: 'a rollback after which only the tests of the remaining runs are repeated', sentence: 'A run whose tests answer otherwise, that fails another check plan-execution step 2 asks for, or that was interrupted or returned no edit, is not accepted: its Files are restored the same way, and after each such rollback every required check of the remaining runs, their tests included, is repeated on the restored tree and its outcome recorded.' },
  ]);
  declareFollowingSentenceCase(theTask, {
    catches: "a writer left to find the contract, the rules files, the modules, the harness or the suite to run, a shipped text written without the code rules, another out row's Files reused, the return of matches that break nothing still asked for, a bridge given no return instructions or still pointed to a check turn, that sentence put anywhere but right after the paths, or the list of paths cut off from the sentence that says whose it is",
    before: [WRITER_LIST_SENTENCE],
    lead: WRITER_PATHS_SENTENCE,
    sentence: "Separately from Reads, it names the other out rows' Files as exclusions from reuse and gives a bridge the return instructions of *What every run returns*.",
  });
  declareSentenceCases(executionDispatch, [
    { catches: 'an execution brief that names no list to follow', sentence: "Every execution brief and every prompt gives its writer what [`planning.md`](planning.md)'s *The task* states." },
    { catches: 'a slice accepted before its changed code paths are reconciled', sentence: "Before you accept a returned slice, reconcile its changed code paths with the brief's suite map and with the return." },
    { catches: 'a path with no mapped suite accepted unchecked, or a check whose outcome is assumed', sentence: 'For every recipe, Solo included, name and run a check for every path without a mapped suite, and record the actual outcome of each check.' },
    { catches: 'a slice accepted on any green, whatever its stage requires', sentence: 'Accept the slice only if every check produces the outcome the current stage requires.' },
  ]);
  declareSentenceCases(executionImplement, [
    { catches: 'a direct edit made before the reads', sentence: 'Before you edit directly, read what *The task* gives every writer.' },
  ]);
  declareSentenceCases(taskPrompt, [
    { catches: 'a task prompt that names no list to follow', sentence: '**Prompt** — the orchestrator writes one prompt file from ONE ledger row, whatever `author` resolves to: what every writer has, its Files and the commands, as *The task* states them; a bridge prompt adds a fresh nonce in its contract block.' },
  ]);
});

describe('spec:story-flow/S48 no run is sent back for the closing check, and the orchestrator checks its own change before staging it', () => {
  declareLastSentenceCase(executionDispatch, { catches: 'a slice still sent back for a check turn before it is accepted, slices started or read by any rule but that of a hand-out, or that sentence put anywhere but the end of the step', sentence: SLICE_HAND_OUT_SENTENCE });
  declareLastSentenceCase(executionImplement, {
    catches: 'a change, a carried row, a fold or a laid text of the orchestrator staged with no check step of its own, or that sentence put anywhere but the end of the step', sentence: OWN_CHECK_SENTENCE,
  });
  declareFollowingSentenceCase(executionReview, {
    catches: 'a fold the orchestrator makes or lays down staged unchecked, or that sentence put anywhere but right after the one that folds a round together',
    lead: 'The findings of one round are folded together.',
    sentence: 'A fold you make or lay down yourself takes the check of step 3 before you stage it.',
  });
});

const LATE_STATE_ROUTE_PATTERN = /closing outcome|state found late|contract sentence[^.;]*\bwrong\b/iu;
const LATE_STATE_RULE_PATTERN = /fails? a listed proof|row (?:is )?added or tightened|used unchanged|takes the closing outcome/iu;

describe('spec:story-flow/S28 a fold settles its decision first', () => {
  declareSentenceCases(authoringFold, [
    { catches: 'a fold written before its missing or wrong decision is settled at home', sentence: '**Fold + loop** — after a round, settle for each finding which decision was missing or wrong, in its own home (the contract\'s sentence, the name in the ledger row, the test row), before you write the fold.' },
    { catches: 'a search made after the ask, or for the cited place alone', sentence: 'Before the ask, search the plan and its contracts by the call, the literal or, in a text, the wording the finding is about.' },
    { catches: 'a prompt that carries the fold without its decision', sentence: 'A new or resumed prompt that carries a fold carries its decision.' },
  ]);
  declareSentenceCases(executionReview, [
    { catches: 'a fold made before its missing or wrong decision is settled at home', sentence: 'Settle which decision was missing or wrong, in its own home, before a fold is made or handed out.' },
    { catches: 'a search made after the ask, for the cited place alone, or kept from the member asked', sentence: 'Before the ask, search the files the approved plan names by the call, the literal or, in a text, the wording the finding is about, and list in the ask every place found.' },
    { catches: 'a prompt that carries the fold without its decision or without the list of a writer', sentence: 'A new or resumed prompt that carries a fold carries its decision, beside what *The task* gives every writer.' },
    { catches: 'a contract rewritten to fit code that breaks its closing outcome, or a wrong contract sentence patched around in the code', sentence: 'Code that breaks a closing outcome the contract states is fixed with the contract unchanged, by the route the bullet of [`specs.md`](specs.md) on the outcomes a contract decides gives a state found late; a contract sentence that is itself wrong takes the route for a contract change that [`planning.md`](planning.md) states.' },
  ]);
});

const composeRows = (places, row) => places.map((place) => ({ place, ...row }));

const forbiddenParts = [
  ...composeRows([authoringFold, executionReview], { wrongText: 'the armed sequence and the round render (S18 of plan-review-loop)', patterns: RETIRED_ROUND_WORDS }),
  { place: executionReview, wrongText: 'a held id, a substitution, a fold brief and a hold until the commit (S6 of held-session)', patterns: RETIRED_HELD_SESSION_WORDS },
  ...composeRows([triageActivity, epicActivity, taskActivity], { wrongText: 'a path only one project has (S17 of carriers)', patterns: [PROJECT_PATH_PATTERN] }),
  { place: taskActivity, wrongText: 'every retired tool, a held session and a chain (S21 of carriers)', patterns: RETIRED_TASK_WORDS },
  { place: authoringFold, wrongText: 'the cap-triage vocabulary (S11)', patterns: RETIRED_TRIAGE_WORDS },
  { place: authoringFold, wrongText: 'the routes of plan-execution step 5 told again (S11)', patterns: [RESTATED_ROUTE_PATTERN] },
  { place: executionReview, wrongText: 'a walk, a flow disposition and a red-proof record (S12)', patterns: RETIRED_FLOW_WORDS },
  { place: executionReview, wrongText: 'the lens left reading beside the bridges (S43)', patterns: RETIRED_LENS_PLACE },
  { place: executionReview, wrongText: 'the proof of a kind of test told again (S12)', patterns: [NO_PROOF_RESTATEMENT] },
  { place: executionReview, wrongText: "the spec review's ending left beside the new one (S30)", patterns: RETIRED_ENDING_WORDS },
  { place: authoringActivity, wrongText: 'the finding scope, which judges shipped behaviour alone', patterns: EXECUTION_ONLY_WORDS },
  { place: wholeCanon, wrongText: 'a commit per ledger row (S13)', patterns: RETIRED_ROW_COMMIT_WORDS },
  ...composeRows([executionDispatch, executionSelfReview, routineVerify], { wrongText: 'a run rule told again (S24)', patterns: [RESTATED_RUN_RULE_PATTERN] }),
  ...composeRows([authoringReview, executionSelfReview, reviewBeforeReCheck, executionReCheck], { wrongText: 'a line of the rules brief told again (S25)', patterns: RESTATED_BRIEF_LINES }),
  ...composeRows([executionDispatch, executionImplement, executionReview, taskPrompt], { wrongText: 'the list of a writer told again (S27)', patterns: [WRITER_LIST_PATTERN] }),
  { place: routineVerify, wrongText: 'the acceptance of a slice told again (S27)', patterns: [SLICE_ACCEPTANCE_PATTERN] },
  { place: authoringFold, wrongText: 'the route of a state found late, which plan-execution alone has (S28)', patterns: [LATE_STATE_ROUTE_PATTERN] },
  { place: executionReview, wrongText: 'the rule of the route of a state found late told again (S28)', patterns: [LATE_STATE_RULE_PATTERN] },
  { place: executionDispatch, wrongText: 'a turn, a resumed run or a run sent back anywhere in step 2 (S48)', patterns: [runSentBackPattern] },
];

describe('procedures.md: what a scenario keeps out of a place', () => {
  for (const { place, wrongText, patterns } of forbiddenParts) {
    it(`${place.name} rules out ${wrongText}`, () => assert.deepEqual(listMatchedPatterns(place, patterns), []));
  }
});

const sentenceLimits = [
  { place: executionReCheck, wrongText: 'a file read whole at every move or never again, a member with no judged tree handed the move alone, one back from a degrade handed the whole change, or any other whole read (S12)', pattern: WHOLE_READ_PATTERN, allowedSentences: [FILE_READ_WHOLE_AGAIN_SENTENCE, NO_JUDGED_TREE_SENTENCE] },
  { place: executionSelfReview, wrongText: 'the whole suite run by hand or left to the gates, a red gate answered there, or any other word on runs beside the pointer to step 6 (S24)', pattern: RUN_PATTERN, allowedSentences: [SELF_REVIEW_RUNS_SENTENCE] },
  { place: executionReview, wrongText: 'a limit of rounds worded as at most, within, no more than, ≤, two rounds, or round two, the last round or a third round (S30)', pattern: ROUND_LIMIT_PATTERN, allowedSentences: [] },
  { place: executionReview, wrongText: 'a review ended by a count of rounds, by one member or by the maintainer, and a finding sent to the maintainer or the user (S30)', pattern: MAINTAINER_OR_USER_PATTERN, allowedSentences: [REVIEW_END_SENTENCE] },
  { place: authoringFold, wrongText: 'a rule break or an unread fold let through after the last round, a finding of the spec review sent to the maintainer or the user, or either named by any other sentence (S11)', pattern: MAINTAINER_OR_USER_PATTERN, allowedSentences: [LAST_ROUND_SETTLED_SENTENCE] },
  { place: epicActivity, wrongText: 'a finding of the epic review sent to the maintainer or the user, or either named by any other sentence (S15)', pattern: MAINTAINER_OR_USER_PATTERN, allowedSentences: [EPIC_DEGRADE_SENTENCE, EPIC_ROUNDS_SENTENCE] },
  { place: designConsult, wrongText: 'anything but a fork left open sent to the maintainer or the user (S15)', pattern: MAINTAINER_OR_USER_PATTERN, allowedSentences: [OPEN_FORK_SENTENCE] },
  { place: theTask, wrongText: 'a resumed run told anywhere but in what a prompt quotes, in the retry of a run not accepted and in the fold of code a bridge wrote (S48)', pattern: RESUME_PATTERN, allowedSentences: [WRITER_LIST_SENTENCE, RUN_RETRY_SENTENCE, BRIDGE_CODE_FOLD_SENTENCE] },
  { place: wholeCanon, wrongText: "the closing check told by any sentence but the orchestrator's own of plan-execution step 3 (S48)", pattern: CLOSING_CHECK_PATTERN, allowedSentences: [OWN_CHECK_SENTENCE] },
  { place: executionDispatch, wrongText: 'a commit at the dispatch (S13)', pattern: COMMIT_PATTERN, allowedSentences: [] },
  { place: authoringDraft, wrongText: 'a budget and a backstop (S22)', pattern: BUDGET_PATTERN, allowedSentences: [] },
  { place: theTask, wrongText: 'a new or resumed prompt sent without the row, its declarations or its lines, and an older list of reads left beside the one list of a writer (S27)', pattern: SCENARIO_LINES_PATTERN, allowedSentences: [WRITER_LIST_SENTENCE] },
];

describe('the only sentences that may speak of a thing in its place', () => {
  for (const { place, wrongText, pattern, allowedSentences } of sentenceLimits) {
    it(`${place.name} rules out ${wrongText}`, () => assert.deepEqual(listMatchingSentences(place, pattern), allowedSentences));
  }
});
