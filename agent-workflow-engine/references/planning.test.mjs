import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CLOSING_CHECK_PATTERN, EMPTY, LINE_FEED, MAINTAINER_OR_USER_PATTERN, NO_ORDER_RESTATEMENT, NO_PROOF_RESTATEMENT, PARAGRAPH_BREAK, PLANNING_FILE, PLANNING_HEADING,
  ROUND_LIMIT_PATTERN, SECTION_MARKER, SENTENCE_BOUNDARY, SINGLE_OCCURRENCE, UTF8, declareClauseGroups, listHeadings, listMatchingSentences, matchesPattern, normalize, readBetween, readLastSection, readNamedBullet, readNormalizedSection, readSearchText, readTextsAfter, referencesRoot, splitBullets,
} from './canon-text.test.mjs';

const CODE_FENCE = '```';
const AMENDMENT_LEAD = '**A ledger-only miss found after the approval is an amendment entry.**';
const DIFF_LIMIT_LEAD = 'When a size limit fires at the diff,';
const HAND_OUT_LEAD = "A hand-out starts with the story's changes staged";
const HAND_OUT_READ = 'only then does the orchestrator run';
const HAND_OUT_REFUSAL = 'A run whose tests answer otherwise';
const CHECK_FIELD = / Check: |(?=\b[Cc][Hh][Ee][Cc][Kk]:)/u;
const COST_FIELD = / Cost: |(?=\b[Cc][Oo][Ss][Tt]:)/u;
const COST_BREAK = ';';
const MARKER_ONLY_LEAD = " A file that gains only a scenario's marker";
const TESTS_CHECK = 'running them; each test the session makes or binds shows the proof that section sets for its kind, the other tests pass, and the self-review leaves no rule break in a first-level file neither fixed nor reasoned.';
const WRITER_LEAD = '**What every writer has before the first edit.**';
const RETURN_LEAD = '**What every run returns.**';
const CLOSING_CHECK_NAME = '*Before the work is handed on*';
const CLOSING_CHECK_POINTER = `See ${CLOSING_CHECK_NAME}.`;
const CHECK_TURN_LEAD = '**The check turn.**';
const READ_OPENING = "When every run and its check turn have stopped, each path the listing shows outside the union of the out rows' Files,";
const BRIDGE_ROW_COST = 'one bridge run per row handed to a bridge, plus every repair run that reaches a CLI, and one more for each check turn that does.';
const DIFF_REVIEW_CHECK = 'the diff review has ended as plan-execution step 5 states, the review obligations for the current tree satisfied.';
const DIFF_REVIEW_COST = 'one whole read per member, then the move reads, same-tree asks and fold asks plan-execution step 5 requires.';
const COUNT_QUESTION = 'When a plan exceeds a count, ask whether every part is needed, whether the work belongs in one plan and whether the plan is logical and optimal.';
const CUT_OR_SPLIT = 'Otherwise, cut what is not needed or split by task along independently verifiable boundaries, never to fit the count.';
const EXCLUDED_COPY = "The orchestrator also copies, beside the session record, every git-excluded path a run could write that the flow keeps there (in a hidden deployment `docs/ai`, the governing contracts included): the excluded paths' pre-run tree. A copy that cannot be made whole stops the hand-out before its first dispatch.";
const EXCLUDED_RESTORE = "each copied path is restored wholesale from its pre-run copy, entries the copy lacks deleted, and only then does the orchestrator run each row's tests on that tree";
const SPLIT_DEFINITION = 'A split (code and its existing cases moved into modules, no new logic, no new case)';
const WRONG_TEST_SENTENCE = 'A writer of code that finds a test wrong never edits it: it finishes what that test does not decide, stops and returns the scenario or contract sentence the test breaks.';
const CODE_PROMPT_SENTENCE = "Every code prompt but a check turn's says so, and says that writers send each other no message.";
const BUDGET_PATTERN = /\bbudgets?\b/iu;
const BUDGET_OR_TOTAL_PATTERN = /\bbudgets?\b|\btotal\b/iu;
const LEDGER_BUDGET_OR_TOTAL_PATTERN = /\bbudgets?\b|\btotal:|\btotal\s+row\b|\*\*total\b|(?:^|[.!?:]\s+|\|\s*|(?:^|\s)(?:[-+*]|#+|\d+[.)]) )[*_]*total\b/imu;
const DROPPED_FIELDS_PATTERN = /\b(?:drop(?:ping)?|remov(?:e|ing))\b[^.]*\bsize field\b[^.]*\btotal line\b/giu;
const OLD_FILE_RAISE_PATTERN = /\bold file\b.*\bdebt row\b.*\braise\b/iu;
const CLOSING_CHECK_LEAD_PATTERN = /(?:^\s*|[.!?:]\s+|(?:^|\s)(?:[-+*]|\d+[.)])\s+|[*_])(?:What every run returns|The check turn)\./iu;
const SKELETON_LINES = [
  '# Plan: <title>', '## Goal and boundary', '## Module ledger',
  '## Verification', '## Phase: Cleanup', '## Next steps',
];
const QUEUE_OPT_IN = 'The opening sentence has a rung too: append `--require-names` and a row whose name is not a sentence' + LINE_FEED
  + 'refuses. It is an OPT-IN a project adds once its rows are named \u2014 without the flag a nameless row is' + LINE_FEED
  + 'only a note, so the gate line a project wrote before this rule keeps its verdict byte for byte.' + LINE_FEED;
const FIRST_SESSION = 'session 1';
const SECOND_SESSION = 'session 2';
const STEP_SESSIONS = {
  spec: FIRST_SESSION, plan: FIRST_SESSION, tests: SECOND_SESSION, code: SECOND_SESSION, diffReview: SECOND_SESSION, release: SECOND_SESSION,
};
const SESSION_SENTENCES = [
  "After the epic a story runs in two sessions: the first is spec and plan and ends on the recorded yes; the second runs the stages `tests`, `code` and `diff-review` in turn, the last of them being the diff review, release and record with the plan's Phase: Cleanup.",
  "Each stage of the second is written through the slot writer and rendered, its approval check repeated, and between two stages of one session only the slot file is written for the next stage's start, with no handover and no start prompt.",
  'Where the slot writer or the renderer refuses, the repeated approval check included, the refusal is settled before the next stage starts.',
  'No code is written before the `tests` stage has ended.',
  'A text that says the tests, the code or the diff review session means that stage, whichever session runs it.',
  'A storyless plan runs the same two sessions.',
];

const stageConditionParagraph = [
  'Two stages follow each other in one session only on two conditions. ',
  "`tests` and `code` do so only where different writers write them: each stage by fresh writer runs, none a resume of the other stage's, or one of the two, never both, by the orchestrator, its retries and its folds in that stage included. ",
  '`code` and `diff-review` do so only where a member besides the orchestrator reads the diff. ',
  "Laying down a writer's or a member's exact text is no writing in this sense, and the text of a fix that changes checked behaviour is laid only after its test has shown red. ",
  'The orchestrator judges the conditions after the one retry on the fallback model, where there is one, and no tool judges them. ',
  'Each boundary is judged by itself: one that fails adds one session and leaves the next pair to its own condition. ',
  'Where a condition fails, as in a Solo project, on a host with no subagent and no bridge, or where only the orchestrator could still write a retry, the stage it concerns starts, or goes on, in a session of its own, by the render command the close names for that checkout. ',
  'A second quota refusal still stops the story, as *The task* states.',
].join(EMPTY);

const repairParagraphs = [
  [
    'A repair makes a released version, the published version or the deployed commit its users run, keep a promise that version already makes: a sentence of its contract, its help text or a document it shipped. ',
    'The promise does not change; a value the contract quotes may be corrected so that the same promise holds. ',
    'A repair is one session from its report to its release, over the same stages: `spec-and-plan`, `waiting-on-approval`, `tests`, `code` and `diff-review`, each written through the slot writer and rendered in turn, so a repair broken off resumes at its stage. ',
    'It starts from a tree that holds no other uncommitted change and with no held plan claiming a file it edits. ',
    "Where that is not so, the user is asked which work goes first, before the repair's first slot file is written or, where a claim shows later, at once. ",
    'Where it is the other work, the repair stays a queue row, and one already begun is given up, to start anew in its turn. ',
    'Where it is the repair, all that the other work changed or wrote, in git or out of it, what is staged told apart, is first copied to a folder under the plans directory, checked against its source and taken out. ',
    'The report becomes one queue row, which the first slot file names; a slot file in place that names other work is copied before it. ',
    'When the repair has ended or is given up, the work taken out is put back, as a change to the tree as it then stands, never as old files laid over it, and that slot file after it. ',
    'No condition on stages of one session, above or in *The task*, binds it: its test stands red on the released version before the fix.',
  ].join(EMPTY),
  [
    "A repair's plan is short and, its contract rows included, takes no spec review: steps 4 and 5 of plan-authoring are skipped. ",
    "Its Goal and boundary quotes the promise and names the released version, the input and the wrong outcome reported, and each file whose unmoved text and layout are left as they are; its checks are the plan-shape gate, the spec gate as for any plan, and the user's recorded yes before any test or code. ",
    "The smallest test that catches the break, made in the order the code rules' Tests section sets, is red for the reported reason on scratch copies of the released version and of the commit the repair starts from; both runs, each with its version and outcome, stand in the session record before `code` is rendered, and a repair resumed without them goes back to `tests`. ",
    'Where the test passes on that commit, the fix already stands there: none is written, and that test is reviewed and released with it. ',
    'The diff holds only that test, what turns it green, the unavoidable edits of files that read what the fix changes (an old assertion that pins the wrong value, a generated copy), a corrected quoted value, the version and changelog lines and the tracked records; an edit beyond that is taken out, and an independent defect the released version already has becomes its own queue row. ',
    'A first-level file the plan does not name, or another change of a contract that keeps the promise, is written into the approved part of the plan, the contract change into its revision too. ',
    'The spec gate and the structure command the Module ledger names run again; where `node <kit>/tools/plan-approval/cli.mjs check <plan>` then refuses for anything but the missing yes, that is settled first; the yes is asked and recorded again, and every member that has read the change reads that too.',
  ].join(EMPTY),
  [
    "The yes covers the old rule breaks in the unmoved text and the layout of the files Goal and boundary names for it: the decided register carries that from the first read, they become one debt row per file, and none is brought to the user; a break the repair's own change makes is not covered. ",
    "The diff review's brief also carries the plan, both runs, and the approved and the landed text of each changed contract, since a contract outside git is in no diff, and asks whether the quoted promise stands in the released version and whether the diff changes any other promise or adds behaviour the quoted one does not state. ",
    'Where the released version proves to keep its promise, the report is answered and its queue row closed. ',
    'Where that version makes no such promise, or the fix needs such a behaviour or a changed promise, the work is a story, and the queue row stays open for it, to start at `spec-and-plan` in its turn; the slot writer takes that stage from any other. ',
    'In both cases, and where a repair is given up, its own changes, and no other, are taken out of the tree and, by a copy taken before its first edit there, of the contract store, and its plan takes the Cleanup of an aborted plan, without `--verify`, since its rows were not delivered.',
  ].join(EMPTY),
];

const returnParagraph = [
  `${RETURN_LEAD} Beside its result a run returns each break its closing check, the code rules' ${CLOSING_CHECK_NAME}, found and could not fix, with its \`file:line\`, the rule or sentence it breaks or the input and the wrong outcome, and the reason. `,
  "Its check turn returns the run's whole result again, with each break it fixed and each it left, its `file:line`, the rule or sentence it breaks or the input and the wrong outcome and, for one it left, the reason; none is a normal answer. ",
  "The orchestrator settles each break left, and each test a run returns as wrong, before the stage ends, or before it accepts a slice of `routine`, as a finding of its own self-review: a writer the conditions of *The story flow* permit fixes it, or it is left with a reason the project's rules allow; one neither fixed nor so left keeps the stage open. ",
  'Where a text below states a route for a wrong test, that route is followed in the cases it covers. ',
  'A changed text that a review member gave or accepted takes the fold ask again before it is laid.',
].join(EMPTY);

const checkTurnParagraph = [
  `${CHECK_TURN_LEAD} When every run of a hand-out has stopped, and before the read that follows, each run that wrote a file, was not interrupted, returned no test as wrong, stopped on no red line and can be resumed is resumed once, in the same hand-out and inside its own Files, `,
  `with one task: make the code rules' check ${CLOSING_CHECK_NAME} now, on its finished change as it stands, whatever it checked before its return. `,
  "The turn goes on under the run's own brief, its Reads, commands and settled findings included; its prompt carries only that task and what its carrier needs for an invocation, in place of what a resumed prompt quotes. ",
  "A match found in another out row's Files is returned, never taken as a new dependency. ",
  'The read starts when these turns have stopped and judges a run and its turn as one run: a turn that changes nothing is no run without an edit, one that breaks off makes its run an interrupted one, and one refused before it started counts as a run that cannot be resumed. ',
  'A test the turn returns as wrong takes the route of one a run returns. ',
  "Where a run cannot be resumed nothing is added: its own check and the stage's self-review stand.",
].join(EMPTY);

const planning = readFileSync(join(referencesRoot, PLANNING_FILE), UTF8);
const normalizedPlanning = normalize(planning);
const tierHeadings = [PLANNING_HEADING.epic, PLANNING_HEADING.task, PLANNING_HEADING.queue];
const paragraphs = planning.split(PARAGRAPH_BREAK);
const normalizedParagraphs = paragraphs.map(normalize);
const readSection = (heading) => readNormalizedSection(planning, heading);
const readParagraph = (lead) => normalizedParagraphs.find((paragraph) => paragraph.startsWith(lead)) ?? EMPTY;
const readSectionParagraphs = (heading) => readLastSection(planning, heading).trim().split(PARAGRAPH_BREAK).map(normalize);
const tellsOfClosingCheck = (paragraph) => matchesPattern(paragraph, CLOSING_CHECK_LEAD_PATTERN) || (paragraph !== CLOSING_CHECK_POINTER && matchesPattern(paragraph, CLOSING_CHECK_PATTERN));
const readFlowStep = (name) => readNamedBullet(paragraphs.flatMap(splitBullets), name);

const sections = {
  shape: normalize(readBetween(planning, { start: `${SECTION_MARKER}${PLANNING_HEADING.shape}${LINE_FEED}`, end: readLastSection(planning, PLANNING_HEADING.moduleLedger) })),
  ledger: readSection(PLANNING_HEADING.moduleLedger),
  verification: readSection(PLANNING_HEADING.verification),
  whatGetsCut: readSection(PLANNING_HEADING.whatGetsCut),
  unrunSyntax: readSection(PLANNING_HEADING.unrunSyntax),
  cleanup: readSection(PLANNING_HEADING.cleanup),
  epic: readSection(PLANNING_HEADING.epic),
  task: readSection(PLANNING_HEADING.task),
  queue: readSection(PLANNING_HEADING.queue),
  readCold: readSection(PLANNING_HEADING.readCold),
  storyFlow: readSection(PLANNING_HEADING.storyFlow),
};
const flowSteps = {
  spec: readFlowStep('Spec'), plan: readFlowStep('Plan'), tests: readFlowStep('Tests'), code: readFlowStep('Code'),
  diffReview: readFlowStep('Diff review'), release: readFlowStep('Release and record'),
};
const readTextsAfterField = (step, field) => readTextsAfter(readSearchText(step), field).length === SINGLE_OCCURRENCE ? readTextsAfter(step, field) : [];
const readStepCost = (step) => {
  const costs = readTextsAfterField(step, COST_FIELD);
  return costs.length === SINGLE_OCCURRENCE ? costs[0] : EMPTY;
};
const readStepSession = (step) => {
  const [session] = readStepCost(step).split(COST_BREAK);
  return session;
};
const flowParagraphs = readSectionParagraphs(PLANNING_HEADING.storyFlow);
const taskParagraphs = readSectionParagraphs(PLANNING_HEADING.task);
const splitParagraph = flowParagraphs.find((paragraph) => paragraph.includes(SPLIT_DEFINITION)) ?? EMPTY;
const handOutRead = readBetween(sections.task, { start: HAND_OUT_READ, end: HAND_OUT_REFUSAL });
const amendment = readParagraph(AMENDMENT_LEAD);
const diffLimit = readParagraph(DIFF_LIMIT_LEAD);

const clauseGroups = [
  {
    name: "spec:plan-shape-ownership/S16 The epic names running claims, the first yes and each refusal's route",
    rows: [
      { wrongText: 'a claim binds with no yes, or a landed one still binds', text: sections.epic, clause: "A claim binds only while a plan carrying its story holds a yes on its current text; a landed story's claim is free ground." },
      { wrongText: 'a later yes takes the ground', text: sections.epic, clause: 'The first recorded yes wins.' },
      { wrongText: 'an owns overlap has no route through its story', text: sections.epic, clause: "For an owns overlap, wait for the running plan's Cleanup, or carry the change in its story (revise its plan; the yes is asked again)." },
      { wrongText: 'a shared overlap has no order route, or a storyless plan no story to name', text: sections.epic, clause: 'For shared overlap in one epic, wait for Cleanup or declare a transitive depends-on order between the stories; for a storyless plan, wait for Cleanup or name the story that carries the file.' },
      { wrongText: "a start over a held plan's path cannot narrow its claim", text: sections.epic, clause: "When starting a story whose claim meets a held plan's path, wait for that plan's Cleanup or narrow the claim if the story does not need the path; for shared overlap in one epic, the same order route applies." },
      { wrongText: 'a story another plan holds gets a second plan', text: sections.epic, clause: 'If the story is already held by another plan, carry the change in that plan (revise it; the yes is asked again).' },
      { wrongText: "a path outside the claims has no route to the story's row", text: sections.epic, clause: "For a path outside the story's claims but inside the declared practice, claim the path in the story's row." },
      { wrongText: 'an edited approved part keeps its old yes', text: sections.epic, clause: 'When an approved part is edited, the yes is asked again at once.' },
      { wrongText: 'the yes is asked over a standing wait note', text: sections.epic, clause: 'A wait note from the named-plan check means the yes is not asked until the check runs again with no wait.' },
      { wrongText: 'a plan is drafted before Research lists the running claims and the held plans', text: sections.epic, clause: "Before a plan is drafted, its Research lists the claims of running stories over the intended paths and, for a story plan, the held plans whose rows meet its story's claims, with the same next steps." },
    ],
  },
  {
    name: 'spec:plan-structure/S12 the amendment paragraph records a claim-taking entry again before work under it',
    rows: [
      { wrongText: 'an unclaimed path is written before its claim', text: amendment, clause: "A path no claim of the story covers takes the epic row's claim first." },
      { wrongText: 'a claim-taking entry works under the old record or asks a new yes', text: amendment, clause: "An entry that takes the epic row's claim first changes the approved claims, so the plan is recorded again from its essence file, with no new ask before any work under the amendment; that record meets the start rule." },
    ],
  },
  {
    name: 'planning.md states what a plan holds for the tools that read it (plan-shape, fold-scope, now)',
    rows: [
      { wrongText: 'a story line takes another form, or a storyless plan is refused', text: sections.shape, clause: "A plan carrying an epic story names it with exactly one line `Story: S<N> of <ID>` (`<ID>` is the epic's file stem under `docs/ai/epics/`); zero such lines is a storyless plan and stays legal." },
      { wrongText: 'a plan with no governing spec names no adoption state', text: sections.shape, clause: 'a ZERO names the adoption state it relies on (not adopted · adopting — either with a recorded decline — · nothing spec-covered touched); a bare zero is never a licence.' },
      { wrongText: 'a sweep is split per file or asserts no count', text: sections.ledger, clause: 'A wide mechanical change — one edit repeated across N files — is a single row whose path is a glob, whose responsibility states the invariant every site must satisfy, and whose count is asserted.' },
      { wrongText: 'a row commits, or runs out of order', text: sections.ledger, clause: '**The rows ARE the steps.** They execute top to bottom in the tests and code sessions and none of them commits; a row may only anchor on a path above it or on existing code.' },
      { wrongText: 'the steps carry a numbering of their own', text: sections.ledger, clause: 'There is no separate step/phase numbering — the only phases are session boundaries in a multi-session plan, and Cleanup.' },
      { wrongText: 'prose beside the bullets counts as a criterion', text: sections.verification, clause: '**The acceptance criteria ARE the `- ` bullets.** Every top-level `- ` bullet in this section is one acceptance criterion, and they are the whole list — nothing outside a bullet is one.' },
      { wrongText: 'a claim may span two bullets', text: sections.verification, clause: 'A claim matches WITHIN ONE bullet: a literal spanning two is not in scope, because bullets are reordered, split and deleted independently.' },
      { wrongText: 'a Verification with no bullet still declares criteria', text: sections.verification, clause: 'A Verification written as prose with no bullets therefore declares NO criteria, and every finding against that plan is a new invariant: the closed list fails closed.' },
      { wrongText: 'the epic gate has no command to declare', text: sections.epic, clause: "`node <kit>/tools/epic-shape-cli.mjs --check docs/ai/epics/<ID>.md`, declared as a project gate over the repo's own epic" },
      { wrongText: 'a plan file is committed', text: sections.cleanup, clause: 'Plan files are **ephemeral, gitignored, never committed**.' },
      { wrongText: 'Cleanup searches the tracked tree alone, or before the plan files', text: sections.cleanup, clause: 'checks with `find docs/plans -name "*<plan stem>*"` that no files of the plan remain, then with `git grep "<plan stem>"` and `git grep --cached "<plan stem>"` over the tracked and staged trees that no plan references remain there' },
    ],
  },
  {
    name: 'spec:plan-review-loop/S13 Shape caps the plan, names the authoring checker and budgets three sections',
    rows: [
      { wrongText: 'the cap counts the whole file or other numbers', text: sections.shape, clause: "A plan's approved part is capped at **100 lines and at most 45 ledger rows**." },
      { wrongText: 'the authoring check runs after the approval', text: sections.shape, clause: "While it is drafted and before the maintainer's approval, run `node <kit>/tools/plan-shape-cli.mjs --check <plan>`." },
      { wrongText: 'Goal and boundary has another budget', text: sections.shape, clause: '- **Goal and boundary** (10 lines)' },
      { wrongText: 'Module ledger has another budget', text: sections.shape, clause: '- **Module ledger** (60 lines)' },
      { wrongText: 'Verification has another budget', text: sections.shape, clause: '- **Verification** (20 lines)' },
    ],
  },
  {
    name: 'spec:plan-review-loop/S47 Shape asks the plan questions past a count and the code rules question at a diff limit',
    rows: [
      { wrongText: 'a count is answered by a cut with no question asked', text: sections.shape, clause: COUNT_QUESTION },
      { wrongText: 'a justified plan has no reason line or no label for it', text: sections.shape, clause: 'If so, write one unfenced, unindented reason line starting with `One plan: ` in Goal and boundary.' },
      { wrongText: 'a plan is cut or split to fit the count', text: sections.shape, clause: CUT_OR_SPLIT },
      { wrongText: "a row's byte cap takes a reason", text: sections.shape, clause: 'The 200-byte cap on a row takes no reason.' },
      { wrongText: 'a limit at the diff asks for the number, not for the code rules', text: diffLimit, clause: "When a size limit fires at the diff, ask whether the project's code rules were kept." },
      { wrongText: 'code is split or compressed for the number', text: diffLimit, clause: 'Never split or compress code for the number.' },
      { wrongText: 'a broken rule in a first-level file takes a raise with no blocking fact', text: diffLimit, clause: 'A broken rule in a first-level file is fixed along its seam; only a named fact that blocks the fix takes a recorded raise with its debt row.' },
      { wrongText: 'a dependent file past a limit has no route', text: diffLimit, clause: 'A dependent file that its unavoidable edit pushes past a limit takes that route: its dependent status is the named fact, and its other old breaks keep their place.' },
    ],
  },
  {
    name: 'spec:story-flow/S21 the five-field ledger, the held old form, the one ledger command and the Plan step',
    rows: [
      { wrongText: 'a row has a sixth field or another order', text: sections.ledger, clause: `${CODE_FENCE} <check-id> | <verb> | <path> | <responsibility> | <anchor> ${CODE_FENCE}` },
      { wrongText: 'a delete row carries its dash elsewhere', text: sections.ledger, clause: 'A `delete` row carries `—` in its anchor alone.' },
      { wrongText: "the row's cap counts its path or its anchor", text: sections.ledger, clause: 'A row is capped at **200 UTF-8 bytes** counted over id, verb and responsibility after trimming, including their two ` | ` separators.' },
      { wrongText: 'a held plan in the old form owes a new approval', text: sections.ledger, clause: 'Dropping the size field and the total line from a held plan in the old form that no armed flow has adopted changes no contract and takes no new approval.' },
      { wrongText: 'a plan an armed flow adopted is moved to the new kit', text: sections.ledger, clause: 'A plan that an armed flow already adopted in the old form is carried to its Cleanup with the kit and engine pair in use at its adoption.' },
      { wrongText: 'the ledger is checked by several commands or by another one', text: sections.verification, clause: 'The ledger is validated by ONE command: `node <kit>/tools/plan-shape-cli.mjs --verify <plan>`.' },
      { wrongText: 'the ledger check runs after the final gates or in one session alone', text: sections.verification, clause: "Run it before the final gates of the story's last session and again first at Cleanup." },
      { wrongText: 'Cleanup deletes before it verifies', text: sections.cleanup, clause: 'Cleanup runs `node <kit>/tools/plan-shape-cli.mjs --verify <plan>` FIRST, before anything is migrated or deleted,' },
      { wrongText: 'the Plan step leaves out the order or the Verification commands', text: flowSteps.plan, clause: 'Result: the ledger, with files, order and the Verification commands.' },
    ],
  },
  {
    name: 'spec:story-flow/S14 the spec review reads the ledger, one commit follows the diff review, the Code step points to the proof',
    rows: [
      { wrongText: 'the spec review asks what is missing or leaves the ledger unread', text: sections.whatGetsCut, clause: "**The spec review, reading the plan's ledger in its rounds, asks what to cut, not what is missing.**" },
      { wrongText: 'the story is committed before its diff review has ended', text: sections.ledger, clause: "The story's staged diff is reviewed and committed once, after its diff review has ended." },
      { wrongText: 'Cleanup writes tracked text after the review', text: sections.cleanup, clause: "**Cleanup writes no tracked text after the review.** Where `docs/ai`, the queue or the debt queue is tracked, the plan's durable outputs (the decision record, the changelog entry, the epic row's state, the queue's update, the debt rows the story closes or its spec review opened) are written and staged before the diff review," },
      { wrongText: 'a bridge reviews an epic, or more than two rounds do', text: sections.epic, clause: 'an epic is reviewed by the lens alone, whatever `epic.review` resolves to: one review-lens read per round, at most two rounds, of the brief the kit renders, `node <kit>/tools/epic-shape-cli.mjs --review-brief docs/ai/epics/<ID>.md`, whose guard holds the round at concept altitude, so no bridge run is spent on an epic.' },
      { wrongText: 'what is open after the last round of an epic review has no route, or one of its own', text: sections.epic, clause: "what is open after the last round is settled as the epic's step 5 of [`procedures.md`](procedures.md) states" },
      { wrongText: 'a changed test runs on the moved tree or shows no proof of its kind', text: flowSteps.code, clause: "A test found wrong is changed only back to what its scenario states and, run on a scratch copy of the tree the tests session recorded, shows the proof the code rules' Tests section sets for its kind." },
      { wrongText: 'the Code step leaves open who corrects a wrong test, so its writer does', text: flowSteps.code, clause: '*The task* states who corrects it.' },
      { wrongText: 'the code session ends on a red suite, a red gate or a rule break left with no reason', text: flowSteps.code, clause: 'Check: the suites and `run-gates --pre-review` pass, and the self-review leaves no rule break in a first-level file neither fixed nor reasoned.' },
    ],
  },
  {
    name: 'spec:story-flow/S34 the diff review ends as plan-execution step 5 states, and a minor that moved nothing reaches the next plan',
    rows: [
      { wrongText: 'the review owes a verdict no degrade can stand for, or drops a member quietly', text: flowSteps.diffReview, clause: 'Result: the review of the staged diff ended as plan-execution step 5 states, every committable output of the story (package changelogs, version bumps, release notes, tracked records) staged before it; a member the recipe names but cannot run takes the routes step 5 states, never a quiet drop.' },
      { wrongText: 'a minor that moved nothing is lost with the session record or written to a tracked file', text: sections.cleanup, clause: 'Before it deletes the session record, Cleanup writes each real minor that moved nothing to the debt queue where `git check-ignore` confirms git ignores that file, else to the hand-over file, the git-ignored `docs/plans/debt-handoff.md`.' },
      { wrongText: 'nobody reads the minors a Cleanup handed on, or a row no commit holds is deleted', text: sections.cleanup, clause: "The next plan's Research reads that file, its change stages the rows, and its Cleanup deletes from it the rows that plan's commit holds, and the file once it is empty, before it writes its own minors." },
    ],
  },
  {
    name: 'spec:story-flow/S20 The task copies the git-excluded paths before a hand-out and restores them wholesale in the read',
    rows: [
      { wrongText: 'an excluded path a run could write has no copy, one kept apart from the session record (S40), or one that fails and stops nothing', text: sections.task, clause: EXCLUDED_COPY },
      { wrongText: 'a copied path keeps an entry the run added, or is restored after the tests', text: sections.task, clause: EXCLUDED_RESTORE },
    ],
  },
  {
    name: 'spec:story-flow/S40 The task records a hand-out before its dispatch and sends the test rows out before the code rows',
    rows: [
      { wrongText: 'a hand-out leaves no record, one made after the dispatch, or one with no pointer to the rule that owns its facts', text: sections.task, clause: "Nothing is drafted around it, and its only record is the facts the orchestrator writes into the session record before the dispatch, as the Story sessions rule states: the orchestrator's prompt is the brief, the index is the tree its run starts from, and the row's tests are its one check." },
      { wrongText: 'a code row goes out beside a test row, or independent test rows wait for each other', text: sections.task, clause: 'Where one session carries both stages, the test rows go out first, side by side as far as they are independent, then the code rows; no code is written while a test of the story is being written.' },
    ],
  },
  {
    name: 'spec:story-flow/S41 The task has a test the writer of code finds wrong returned, settled and corrected by another writer, and a test for a review finding shown red before its fix',
    rows: [
      { wrongText: 'the writer of code edits a test it finds wrong, drops the rest of the row, or returns no ground, or the rule for code prompts stands away from it', text: sections.task, clause: `${WRONG_TEST_SENTENCE} ${CODE_PROMPT_SENTENCE}` },
      { wrongText: 'the work of such a run is restored away before a copy of it stands', text: sections.task, clause: 'A run that returns such a test is not accepted, but its work is kept: before any restore the orchestrator copies the Files of every such run beside the session record, and where a copy cannot be made, nothing is restored.' },
      { wrongText: 'the kept Files are laid back before the start tree is recorded, or staged, or judged without the part laid back', text: sections.task, clause: "Once the start of that row's next code hand-out is recorded, the orchestrator lays the copied Files back into the work tree, unstaged, for that row alone, and the row's whole change against that start tree is what is judged and, on acceptance alone, staged; a row whose copy was lost is written anew." },
      { wrongText: 'the writer of code or the code settles the dispute, or a contract that is silent has no route', text: sections.task, clause: 'The orchestrator settles the dispute by the contract or, where the contract does not decide it, by the route for a contract change; a test found right stays, and the next code prompt carries that decision.' },
      { wrongText: 'a wrong test is corrected on a tree that holds code, or by the writer of that code', text: sections.task, clause: 'A test found wrong is corrected on a scratch copy of the tree the `tests` stage recorded, by a fresh writer in the test role where one session carries both stages, else by whoever carries the row.' },
      { wrongText: 'the prompt of that run names the path in the copy as its File, or no root to write in', text: sections.task, clause: "Its prompt names the test's path in the repository as its one File and the copy as the root it writes in; the approval check runs at the repository's root, and every edit and run is made in the copy." },
      { wrongText: 'the read after a hand-out judges that run and restores it, or a corrected test is accepted with no proof', text: sections.task, clause: "The read after a hand-out does not judge that run: the orchestrator runs the test's proof in the copy and accepts the run where it changed that one File alone and the test shows the proof the code rules' Tests section sets for its kind, else it is retried like any run not accepted." },
      { wrongText: 'the corrected test is laid in with other files, unstaged, recorded with no blob or run, or the recorded tests tree is replaced', text: sections.task, clause: 'The orchestrator then lays that one test into the tree, stages it, names its path, its blob and the run in the session record, and the recorded tests tree never moves.' },
      { wrongText: 'each dispute of a hand-out is settled in a run of its own', text: sections.task, clause: 'The disputes of one hand-out are settled together, and a test file several of them name is corrected once, in one run.' },
      { wrongText: 'a fix for a review finding goes out before its test is red, or on a test that passes', text: sections.task, clause: 'A test for a review finding whose fix changes checked behaviour is shown red on the staged tree before the fix is handed out or an exact text of it is laid; one that passes there does not catch the finding, and no fix goes out on it.' },
      { wrongText: 'one writer writes a test for a review finding and its fix in a session that carries both stages, where the fix changes no checked behaviour too', text: sections.task, clause: 'Where one session carries both stages, a test for any review finding and its fix have different writers; laying down an exact text is no writing.' },
      { wrongText: 'a test a review finding asks for is sent to a tree on which its proof cannot show', text: sections.task, clause: "Any other test written or corrected after the `tests` stage recorded its tree is proven on the tree that can show its kind's proof. That is the staged tree for any test a review finding or its fold asks for. Every other one, one that `code` returns to that stage for included, is made and proven as a test found wrong is." },
      { wrongText: 'a scratch copy lacks the excluded paths or an earlier corrected test', text: sections.task, clause: 'Each scratch copy holds the tree the `tests` stage recorded, with the saved copy of the excluded paths and every test added or corrected so far laid in.' },
      { wrongText: 'a run in the copy that reads the work tree counts, or a missing excluded input is passed over', text: sections.task, clause: 'In that copy a run that reads the enclosing work tree, by path or through git, is no proof, and where a proof needs an excluded input the copy lacks and its contents from before the code cannot be shown, the work stops with that input named.' },
      { wrongText: 'the scratch copy stays while a suite or gate runs, or a code hand-out starts before the test is laid', text: sections.task, clause: 'The scratch copy is removed before any suite or gate of the work tree runs, and no code hand-out runs until the test is laid.' },
    ],
  },
  {
    name: 'spec:session-rules/S14 The queue offers a seeded queue and keeps the names check opt-in',
    rows: [
      { wrongText: 'a project with no queue is offered none, or one whose gate line cannot require names', text: sections.queue, clause: "A project with no queue is offered a seeded one by the kit's full-flow offer: the seed states the row shape and holds no row, so its gate line can carry `--require-names` from the first row." },
      { wrongText: 'one byte of the opt-in paragraph moves', text: readLastSection(planning, PLANNING_HEADING.queue), clause: QUEUE_OPT_IN },
    ],
  },
  {
    name: 'spec:stage-render/S10 the split is approved and recorded before edits, and the task prompt carries the dispatch part',
    rows: [
      { wrongText: 'a split is edited before its Module list is approved and recorded', text: sections.storyFlow, clause: `${SPLIT_DEFINITION} is one session in two parts: its Module list is a plan approved and recorded before the first edit,` },
      { wrongText: 'the Module list hides the breaks of a moved file or holds code', text: sections.storyFlow, clause: 'naming per moved file its recorded violations and the rule breaks a read-only review finds, with no code and no test;' },
      { wrongText: 'the split leaves the fixes of its moved files out', text: sections.storyFlow, clause: 'then the split, which carries the fixes of its moved files that change no contract, case or printed text' },
      { wrongText: 'a split takes a break that changes a contract, or fixes code no test covers', text: sections.storyFlow, clause: '(any other break makes the work a story; a fix in code no test covers needs a characterizing case first, which makes the work a story)' },
      { wrongText: 'each part of a split asks its own yes', text: sections.storyFlow, clause: 'One yes covers both parts.' },
      { wrongText: 'a bridge prompt carries no approval block beside its contract block', text: sections.task, clause: 'A bridge prompt also carries one `aw-dispatch-contract` block holding a fresh nonce for every bridge invocation, a retry and a fold included (`codex-exec --nonce <n> <prompt file>`), beside the `aw-plan-approval` block the stage renderer prints,' },
    ],
  },
  {
    name: 'spec:story-flow/S23 the Tests step, the un-run syntax trigger and the read after a hand-out make each test in the one order, its proof named by pointer',
    rows: [
      { wrongText: 'a scenario has no test, a test another order, or a kind the plan does not name', text: flowSteps.tests, clause: "Result: a test per scenario the story binds (or per acceptance bullet of a plan that governs no spec), made in the order the code rules' Tests section sets, the plan naming per scenario which kind it is," },
      { wrongText: 'the tests stage records no tree or keeps no copy of its excluded inputs, or a return to it replaces them (S41)', text: flowSteps.tests, clause: 'The session records the staged tree its run judged and copies, beside the session record, the git-excluded paths its tests read and those a hand-out copies; the tree and the copies are recorded once, before any code of the story stands, and no return to the stage replaces them.' },
      { wrongText: 'a file that gains only a marker is not read whole', text: flowSteps.tests, clause: "A file that gains only a scenario's marker is first-level, read whole." },
      { wrongText: 'un-run syntax triggers a test in another order or session', text: sections.unrunSyntax, clause: "A finding that wants one is the trigger for a test found or made in the order the code rules' Tests section sets, in the tests session instead." },
      { wrongText: 'a returned test, a marker-only binding included, is accepted with no proof', text: handOutRead, clause: "in the tests session each new or rewritten test, a marker-only binding included, shows the proof the code rules' Tests section sets for its kind, each of the kind the plan names for its scenario; in the code session they pass." },
    ],
  },
];

declareClauseGroups(clauseGroups);

const forbiddenWords = [
  { wrongText: 'The task calls checkpoint.mjs (S10 of checkpoint)', text: sections.task, pattern: /checkpoint\.mjs/ },
  { wrongText: 'The task calls task-brief.mjs (S10 of checkpoint)', text: sections.task, pattern: /task-brief\.mjs/ },
  { wrongText: 'The task holds a fence that cuts its section (S10 of checkpoint)', text: sections.task, pattern: new RegExp(CODE_FENCE) },
  { wrongText: "the quota retry starts from the task's checkpoint (S7)", text: sections.task, pattern: /from the task's checkpoint/ },
  { wrongText: 'the quota retry is a recorded dispatch (S7)', text: sections.task, pattern: /as a recorded dispatch/ },
  { wrongText: 'The task still copies the excluded paths into a scratch directory, beside the new place (S40)', text: sections.task, pattern: /\bscratch directory\b/iu },
  { wrongText: 'The task lists the facts of the record of a hand-out beside its pointer to the Story sessions rule (S40)', text: sections.task, pattern: /\bstatus listing\b|\bwriters\b[^.]*\bstart tree\b/iu },
  { wrongText: 'the deleted whole-file byte cap is back (S13)', text: normalizedPlanning, pattern: /8000 bytes/ },
  { wrongText: 'an old file that grew takes a debt row and a raise naming it (S47)', text: diffLimit, pattern: OLD_FILE_RAISE_PATTERN },
  { wrongText: 'the Module ledger holds a budget or a total line (S21)', text: readSectionParagraphs(PLANNING_HEADING.moduleLedger).join(LINE_FEED), pattern: LEDGER_BUDGET_OR_TOTAL_PATTERN },
  { wrongText: 'the Module ledger commits per row beside the one commit of the story (S14)', text: sections.ledger, pattern: /each row is one logical commit/iu },
  { wrongText: 'The epic names the maintainer or the user (S14)', text: sections.epic, pattern: MAINTAINER_OR_USER_PATTERN },
  { wrongText: 'Verification names a budget or a total (S21)', text: sections.verification, pattern: BUDGET_OR_TOTAL_PATTERN },
  { wrongText: 'The plan must read cold names a budget or a total (S21)', text: sections.readCold, pattern: BUDGET_OR_TOTAL_PATTERN },
  { wrongText: 'the Plan step names a budget (S21)', text: flowSteps.plan, pattern: BUDGET_PATTERN },
  { wrongText: 'the Diff review step limits the rounds by at most, within, no more than, ≤, two rounds, or round two, the last round or a third round (S34)', text: flowSteps.diffReview, pattern: ROUND_LIMIT_PATTERN },
  { wrongText: 'every debt row of the diff review waits for folds, a minor that moved nothing included (S34)', text: sections.cleanup, pattern: /a debt row the diff review opens is staged with that round's folds;/ },
  { wrongText: 'the Code step tells the proof of a kind again (S14)', text: flowSteps.code, pattern: NO_PROOF_RESTATEMENT },
  { wrongText: 'the Tests step tells the order again (S23)', text: flowSteps.tests, pattern: NO_ORDER_RESTATEMENT },
  { wrongText: 'the Tests step tells the proof of a kind again (S23)', text: flowSteps.tests, pattern: NO_PROOF_RESTATEMENT },
  { wrongText: 'the un-run syntax trigger tells the order again (S23)', text: sections.unrunSyntax, pattern: NO_ORDER_RESTATEMENT },
  { wrongText: 'the un-run syntax trigger tells the proof of a kind again (S23)', text: sections.unrunSyntax, pattern: NO_PROOF_RESTATEMENT },
  { wrongText: 'the read after a hand-out tells the order again (S23)', text: handOutRead, pattern: NO_ORDER_RESTATEMENT },
  { wrongText: 'the read after a hand-out tells the proof of a kind again (S23)', text: handOutRead, pattern: NO_PROOF_RESTATEMENT },
];

const QUOTA_RETRY_PATTERN = /\bquota\b|`executor-fallback`|`executor` itself/iu;
const QUOTA_RETRY_SENTENCES = [
  "A run of the executor vehicle refused for its model's quota is retried once, in the next hand-out, by a new prompt to the `executor-fallback` vehicle, on that file's model unless the user names another, and the session record names the model asked for and the outcome; a second refusal stops the story.",
  "Where the agents writer's preview does not show `.claude/agents/executor-fallback.md` already current, or this session's agent list shows no `executor-fallback`, there is no such retry: the run is handled as any run not accepted, and the session record names the reason.",
];

const CODE_PROMPT_PATTERN = /\ba writer of code that finds a test wrong\b|\bevery code prompt\b/iu;
const HAND_OUT_PRECONDITION_PATTERN = /\bFrom the hand-out until its read\b|\bthe orchestrator writes only\b/iu;
const HAND_OUT_PRECONDITION = "From the hand-out until its read no other session or person writes a path git lists or the copy holds, and the orchestrator writes only the Files of a row it carries itself and its records outside the copied paths, the prompt of a bridge's check turn among them — the orchestrator's precondition, stated so the choice is owned.";
const TASK_SENTENCE_LIMITS = [
  { name: 'spec:executor-vehicle/S7 catches a retry on `executor` itself, on a model neither the file nor the user names, in the same hand-out, a second time, with no fallback file or agent list to ride, or unrecorded, and any other word on it beside the rule', pattern: QUOTA_RETRY_PATTERN, allowedSentences: QUOTA_RETRY_SENTENCES },
  { name: "catches any other word on what a writer of code does with a test it finds wrong, a code prompt that leaves that rule out or lets writers message each other, and a check turn's prompt that has to carry it, in those two sentences or in another beside them (story-flow S41)", pattern: CODE_PROMPT_PATTERN, allowedSentences: [WRONG_TEST_SENTENCE, CODE_PROMPT_SENTENCE] },
  { name: "catches a hand-out that forbids the orchestrator to write the prompt of a bridge's check turn, or allows it only later (story-flow S47)", pattern: HAND_OUT_PRECONDITION_PATTERN, allowedSentences: [HAND_OUT_PRECONDITION] },
];

describe('planning.md: the only sentences of The task that may speak of a thing', () => {
  const theTask = { sentences: sections.task.split(SENTENCE_BOUNDARY) };
  for (const { name, pattern, allowedSentences } of TASK_SENTENCE_LIMITS) {
    it(name, () => assert.deepEqual(listMatchingSentences(theTask, pattern), allowedSentences));
  }
});

describe('planning.md: what a run returns beside its result', () => {
  it('spec:story-flow/S46 catches a run that returns no unfixed break, a check turn that returns less than the whole result with each break it fixed or left, a break left that nobody settles before the stage ends, a changed text laid with no new ask, and the return paragraph lost, reworded, moved from its place in The task right after what every writer has, given a second under its lead or told again elsewhere than in the paragraph on the check turn', () => {
    const writerIndex = taskParagraphs.findIndex((paragraph) => paragraph.startsWith(WRITER_LEAD));
    assert.equal(taskParagraphs[writerIndex + 1], returnParagraph);
    assert.deepEqual(normalizedParagraphs.filter(tellsOfClosingCheck), [returnParagraph, checkTurnParagraph]);
  });
});

describe('planning.md: the check turn after a hand-out', () => {
  it('spec:story-flow/S47 catches a hand-out with no check turn, one reworded or moved from its place between how a hand-out starts and the read, and a read that starts before the check turns have stopped', () => {
    const handOutIndex = taskParagraphs.findIndex((paragraph) => paragraph.startsWith(HAND_OUT_LEAD));
    const [checkTurn, read = EMPTY] = taskParagraphs.slice(handOutIndex + 1);
    assert.equal(checkTurn, checkTurnParagraph);
    assert.equal(read.slice(0, READ_OPENING.length), READ_OPENING);
  });
});

describe('planning.md: what a scenario keeps out of a place', () => {
  for (const { wrongText, text, pattern } of forbiddenWords) {
    it(`catches a text where ${wrongText}`, () => assert.equal(matchesPattern(text, pattern), false, `${pattern} is met in: ${text}`));
  }
});

const listStepChecks = (step, end) => readTextsAfterField(step, CHECK_FIELD).map((text) => {
  const [check] = text.split(end);
  return check;
});
const stepChecks = [
  { wrongText: 'a Tests step whose check drops the run, the proof of a bound test, the other tests or the self-review, or a second check beside it (S23)', step: flowSteps.tests, end: MARKER_ONLY_LEAD, check: TESTS_CHECK },
  { wrongText: 'a Diff review step with a check of its own beside the end step 5 states (S34)', step: flowSteps.diffReview, end: COST_FIELD, check: DIFF_REVIEW_CHECK },
];
const stepCosts = [
  { wrongText: 'a Tests step (S47) with a cost that leaves out the bridge run of a row, of a repair or of a check turn', step: flowSteps.tests, cost: BRIDGE_ROW_COST },
  { wrongText: 'a Code step (S47) with a cost that leaves out the bridge run of a row, of a repair or of a check turn', step: flowSteps.code, cost: BRIDGE_ROW_COST },
  { wrongText: 'a Diff review step (S34) with a cost that has every member read the whole change each round', step: flowSteps.diffReview, cost: DIFF_REVIEW_COST },
];

describe('planning.md: the check and the cost of a step', () => {
  for (const { wrongText, step, end, check } of stepChecks) {
    it(`catches ${wrongText}`, () => assert.deepEqual(listStepChecks(step, end), [check]));
  }

  for (const { wrongText, step, cost } of stepCosts) {
    it(`catches ${wrongText}`, () => {
      const [, ...costParts] = readStepCost(step).split(COST_BREAK);
      assert.equal(costParts.join(COST_BREAK).trim(), cost);
    });
  }
});

describe('spec:story-flow/S39 planning.md: a story runs in two sessions over four stages', () => {
  it('catches a step whose cost names another session than the first for spec and plan and the second for the four steps after them, or that holds a second cost', () => {
    assert.deepEqual(Object.fromEntries(Object.entries(flowSteps).map(([name, step]) => [name, readStepSession(step)])), STEP_SESSIONS);
  });

  it('catches a story of four sessions, a stage started over a refused write or render, a file besides the slot file between two stages, code before the tests have ended, or the retired ban kept beside the new text', () => {
    const [sessionText] = splitParagraph.split(SPLIT_DEFINITION);
    assert.deepEqual(sessionText.trim().split(SENTENCE_BOUNDARY), SESSION_SENTENCES);
  });

  it("spec:story-flow/S35 catches the conditions on two stages in one session lost, changed or moved, a story flow that ends with no repair route, or with a sentence of the route added, dropped, changed or moved, or either put before the split's paragraph or apart from it", () => {
    assert.deepEqual(flowParagraphs.slice(flowParagraphs.indexOf(splitParagraph) + 1), [stageConditionParagraph, ...repairParagraphs]);
  });
});

const orderCases = [
  { wrongText: 'Shape that cuts or splits before it asks (S47)', text: sections.shape, earlier: COUNT_QUESTION, later: CUT_OR_SPLIT },
  { wrongText: 'read that restores the excluded paths before their copy is taken (S20)', text: sections.task, earlier: EXCLUDED_COPY, later: EXCLUDED_RESTORE },
];

describe('planning.md: places and order', () => {
  it('spec:checkpoint/S10 catches The task away from its place between The epic and The queue', () => {
    assert.deepEqual(listHeadings(planning).filter((heading) => tierHeadings.includes(heading)), tierHeadings);
  });

  it('catches a skeleton heading that is renamed, moved, added or dropped', () => {
    assert.deepEqual(readBetween(planning, { start: CODE_FENCE, end: CODE_FENCE }).trim().split(LINE_FEED), SKELETON_LINES);
  });

  for (const { wrongText, text, earlier, later } of orderCases) {
    it(`catches a ${wrongText}`, () => assert.ok(text.indexOf(earlier) < text.indexOf(later)));
  }

  it('catches a canon that states the dropped size field and total line twice (S21)', () => {
    assert.equal([...readSearchText(normalizedPlanning).matchAll(DROPPED_FIELDS_PATTERN)].length, SINGLE_OCCURRENCE);
  });
});
