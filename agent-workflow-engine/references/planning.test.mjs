import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BOLD_MARK, BULLET_LEAD, EMPTY, LINE_FEED, NO_ORDER_RESTATEMENT, NO_PROOF_RESTATEMENT, PARAGRAPH_BREAK, PLANNING_FILE, PLANNING_HEADING, SECTION_LEAD, SECTION_MARKER,
  SINGLE_OCCURRENCE, TEST_ORDER, TEST_PROOF, UNCOVERED_FIX_IS_A_STORY, UTF8, normalize, readNormalizedSection, referencesRoot, splitBullets,
} from './canon-text.test.mjs';

const planning = readFileSync(join(referencesRoot, PLANNING_FILE), UTF8);
const flattened = normalize(planning);
const FLOW_STEP = { plan: 'Plan', code: 'Code', tests: 'Tests' };
const HAND_OUT_READ = 'only then does the orchestrator run';
const HAND_OUT_REFUSAL = 'A run whose tests answer otherwise';
const CODE_FENCE = '```';
const LEADING_PART_COUNT = 1;
const DIFF_LIMIT_SCENARIO = 'S47';
const REVIEW_LOOP_SCENARIO = 'S14';
const EXCLUDED_COPY_SCENARIO = 'S20';
const AMENDMENT_LEAD = '**A ledger-only miss found after the approval is an amendment entry.**';
const REASON_LINE_LABEL = 'One plan: ';
const sectionBudgets = [
  { heading: 'Goal and boundary', lineBudget: 10 },
  { heading: PLANNING_HEADING.moduleLedger, lineBudget: 60 },
  { heading: PLANNING_HEADING.verification, lineBudget: 20 },
];
const composeHeadingLine = (heading) => `${SECTION_MARKER}${heading}`;
const [epicLine, taskLine, queueLine] = [PLANNING_HEADING.epic, PLANNING_HEADING.task, PLANNING_HEADING.queue].map(composeHeadingLine);
const DIFF_LIMIT_FIRST_LEVEL = "A broken rule in a first-level file is fixed along its seam; only a named fact that blocks the fix takes a recorded raise with its debt row.";
const DIFF_LIMIT_END = "A dependent file that its unavoidable edit pushes past a limit takes that route: its dependent status is the named fact, and its other old breaks keep their place.";
const SKELETON_HEADINGS = [
  '# Plan: <title>', '## Goal and boundary', '## Module ledger',
  '## Verification', '## Phase: Cleanup', '## Next steps',
];
const OPT_IN = 'The opening sentence has a rung too: append `--require-names` and a row whose name is not a sentence' + LINE_FEED
  + 'refuses. It is an OPT-IN a project adds once its rows are named \u2014 without the flag a nameless row is' + LINE_FEED
  + 'only a note, so the gate line a project wrote before this rule keeps its verdict byte for byte.' + LINE_FEED;

const readSection = (heading) => readNormalizedSection(planning, heading);
const readBetween = (text, { start, end }) => {
  const [, afterStart = EMPTY] = text.split(start);
  const [between] = afterStart.split(end);
  return between;
};
const findText = (text, pattern) => text.match(pattern)?.[0] ?? EMPTY;
const readFlowStep = (name) => normalize(planning.split(PARAGRAPH_BREAK).flatMap(splitBullets)
  .find((bullet) => bullet.startsWith(`${BULLET_LEAD}${name}${BOLD_MARK}`)) ?? EMPTY);
const assertPatterns = (scenario, cases) => {
  for (const [text, reason, pattern] of cases) assert.match(text, pattern, `${scenario}: ${reason}`);
};
const assertNoPatterns = (scenario, cases) => {
  for (const [text, reason, pattern] of cases) assert.doesNotMatch(text, pattern, `${scenario}: ${reason}`);
};

describe('planning.md — the plan shape', () => {
  it('spec:plan-shape-ownership/S16 names running claims, the first yes and the routes before the ask', () => {
    const section = readSection(PLANNING_HEADING.epic);
    for (const rule of [
      /a claim binds only while a plan carrying its story holds a yes on its current text/i,
      /the first recorded yes wins/i,
      /wait for .*Cleanup.*carry the change in/i,
      /declare a transitive depends-on order between the stories/i,
      /name the story that carries the file/i,
      /narrow the claim if the story does not need the path/i,
      /carry the change in .*revise it; the yes is asked again/i,
      /claim the path in .*row/i,
      /approved part.*edited.*yes is asked again at once|yes is asked again at once.*approved part.*edited/i,
      /wait note.*yes is not asked.*check.*no wait/i,
      /before a plan is drafted.*Research.*claims of running stories.*intended paths/i,
      /held plans whose rows meet .*claims.*same next steps/i,
    ]) assert.match(section, rule);
  });

  it('spec:plan-structure/S12 re-records a claim-taking amendment before work under it', () => {
    const paragraph = readBetween(flattened, { start: AMENDMENT_LEAD, end: composeHeadingLine(PLANNING_HEADING.verification) });
    assert.match(paragraph, /takes the epic row's claim first.*recorded again from its essence file/i);
    assert.match(paragraph, /no new ask before any work under .*amendment/i);
    assert.match(paragraph, /record meets the start rule/i);
  });
  it('Cleanup checks plan files and tracked and staged trees', () => {
    const cleanup = readSection(PLANNING_HEADING.cleanup);
    assert.match(cleanup, /find docs\/plans\b.*\bgit grep\b/i, 'Cleanup checks the plan files before git grep');
    assert.match(cleanup, /git grep.*(?:tracked.*staged|staged.*tracked|git grep --cached|git grep[^.]*--cached)|(?:tracked.*staged|staged.*tracked)[^.]*git grep/i, 'Cleanup checks both tracked and staged trees');
    assert.doesNotMatch(cleanup, /grep -rn "<slug>" \./);
  });

  it('names an epic story with one parseable line and keeps a storyless plan legal', () => {
    assert.match(flattened, /exactly one line `Story: S<N> of <ID>`/);
    assert.match(flattened, /zero such lines is a storyless plan and stays legal/);
  });

  it('checks the epic and renders its review brief through a fence-free canon section', () => {
    const section = readSection(PLANNING_HEADING.epic);
    assert.match(section, /epic-shape-cli\.mjs --check/);
    assert.match(section, /epic-shape-cli\.mjs --review-brief/);
    assert.ok(!section.includes(CODE_FENCE));
  });

  it('pins ## The task between The epic and The queue, fence-free, naming neither checkpoint.mjs nor task-brief.mjs (spec:checkpoint/S10)', () => {
    assert.ok(flattened.includes(taskLine));
    assert.ok(flattened.indexOf(epicLine) < flattened.indexOf(taskLine));
    assert.ok(flattened.indexOf(taskLine) < flattened.indexOf(queueLine));
    const section = readSection(PLANNING_HEADING.task);
    assert.ok(!section.includes(CODE_FENCE));
    assert.doesNotMatch(section, /checkpoint\.mjs/, 'S10: The task still calls checkpoint.mjs');
    assert.doesNotMatch(section, /task-brief\.mjs/, 'S10: The task still calls task-brief.mjs');
  });

  it('keeps the one quota retry on the posture fallback model with the model named, a second refusal stopping the story, and no checkpoint or recorded dispatch (spec:executor-vehicle/S7)', () => {
    const section = readSection(PLANNING_HEADING.task);
    const clauses = [/A run of the executor vehicle refused for its model's quota is retried once/i, /on the fallback model of the resolved vehicle posture/,
      /the `fallback` of `docs\/ai\/vehicles\.json`/, /the bundled default only when that file is absent/,
      /the model that ran it/, /a second refusal stops the story/];
    clauses.reduce((offset, clause) => {
      const match = clause.exec(section.slice(offset));
      assert.ok(match, "S7: the retry lost or reordered " + clause);
      return offset + match.index + match[0].length;
    }, 0);
    assert.doesNotMatch(section, /from the task's checkpoint/, "S7: the retry still starts from the task's checkpoint");
    assert.doesNotMatch(section, /as a recorded dispatch/, 'S7: the retry is still a recorded dispatch');
  });

  it('caps the plan by lines and ledger rows, names the authoring checker, and budgets its three sections (spec:plan-review-loop/S13)', () => {
    assert.match(flattened, /A plan's approved part is capped at \*\*100 lines and at most 45 ledger rows\*\*/);
    assert.match(flattened, /plan-shape-cli\.mjs --check <plan>/);
    assert.doesNotMatch(flattened, /8000 bytes/, 'the retired whole-file byte cap must not return');
    for (const { heading, lineBudget } of sectionBudgets) {
      assert.match(flattened, new RegExp(`\\*\\*${heading}\\*\\* \\(${lineBudget} lines\\)`), `${heading} carries its budget`);
    }
  });

  it('asks the plan questions before cutting or splitting and the code rules question at a diff limit (spec:plan-review-loop/S47)', () => {
    const shape = normalize(planning.slice(planning.indexOf(`${SECTION_LEAD}${PLANNING_HEADING.shape}${LINE_FEED}`), planning.lastIndexOf(`${SECTION_LEAD}${PLANNING_HEADING.moduleLedger}${LINE_FEED}`)));
    const cutOrSplit = /\bcut\b[^.]*\b(?:not needed|unneeded|unnecessary)\b[^.]*\bsplit\b[^.]*\bby task\b[^.]*\bnever to fit the count\b/i;
    const [beforeCutOrSplit] = shape.split(cutOrSplit, LEADING_PART_COUNT);
    assertPatterns(DIFF_LIMIT_SCENARIO, [
      [beforeCutOrSplit, 'Shape does not ask whether every part is needed before cutting or splitting', /\bevery part\b[^.]*\bneeded\b/i],
      [beforeCutOrSplit, 'Shape does not ask whether the work belongs in one plan before cutting or splitting', /\bbelongs?\b[^.]*\bone plan\b/i],
      [beforeCutOrSplit, 'Shape does not ask whether the plan is logical and optimal before cutting or splitting', /\bplan\b[^.]*\blogical and optimal\b/i],
      [shape, 'Shape does not say to cut unneeded work or split by task, never to fit the count', cutOrSplit],
      [shape, 'Shape does not name the reason line', /\b(?:reason line|why on one line)\b/i],
      [shape, 'Shape does not say that a row byte cap takes no reason', /(?=[^.]*\brows?\b)(?=[^.]*\bbytes?\b)[^.]*\bno reason\b/i],
    ]);
    assert.ok(shape.includes(REASON_LINE_LABEL), 'S47: Shape does not give the literal reason line label');

    const diffLimit = planning.split(PARAGRAPH_BREAK).map(normalize)
      .find((paragraph) => /\blimit\b/i.test(paragraph) && /\bdiff\b/i.test(paragraph));
    assert.ok(diffLimit, 'S47: planning.md has no paragraph on a limit at the diff');
    assertPatterns(DIFF_LIMIT_SCENARIO, [
      [diffLimit, 'the limit at the diff does not ask whether the code rules were kept', /\b(?:ask(?:s|ing)?|were)\b[^.]*\bcode rules\b[^.]*\bkept\b/i],
      [diffLimit, 'the limit at the diff does not rule out splitting or compression for the number', /\b(?:never|do not|no)\b[^.]*\b(?:split(?:ting)?|compress(?:ion|ing)?)\b[^.]*\bfor the number\b/i],
    ]);
    assertNoPatterns(DIFF_LIMIT_SCENARIO, [[diffLimit, 'the old-file debt-and-raise route remains', /\bold file\b.*\bdebt row\b.*\braise\b/i]]);
    assert.ok(diffLimit.includes(DIFF_LIMIT_FIRST_LEVEL), 'S47: the diff limit must carry the first-level fix and reasoned raise rule');
    assert.ok(diffLimit.trimEnd().endsWith(DIFF_LIMIT_END), 'S47: the diff limit must end with the dependent-file route');
  });

  it('a zero governing-spec citation names its adoption state, and a bare zero is never a licence', () => {
    assert.match(flattened, /a ZERO names the adoption state it relies on/);
    assert.match(flattened, /not adopted · adopting/);
    assert.match(flattened, /a bare zero is never a licence/);
  });

  it('pins the literal headings tooling extracts by exact match — the skeleton lines ARE the bare headings', () => {
    assert.match(flattened, /headings are LITERAL/);
    const skeleton = readBetween(planning, { start: CODE_FENCE, end: CODE_FENCE }).trim().split(LINE_FEED);
    assert.deepEqual(skeleton, SKELETON_HEADINGS);
  });

  it('states the five-field ledger, transition, verification timing and Plan step (spec:story-flow/S21)', () => {
    const ledger = readSection(PLANNING_HEADING.moduleLedger);
    const verification = readSection(PLANNING_HEADING.verification);
    const cleanup = readSection(PLANNING_HEADING.cleanup);
    const planStep = readFlowStep(FLOW_STEP.plan);
    assert.match(ledger, /<check-id> \| <verb> \| <path> \| <responsibility> \| <anchor>(?! *\|)/u);
    assert.match(ledger, /\bdelete\b[^.]*?(?:—[^.]*\banchor\b|\banchor\b[^.]*—)/u);
    assert.match(ledger, /\b200\b[^.]*\bbytes\b[^.]*\bid\b[^.]*\bverb\b[^.]*\bresponsibility\b/u);
    assert.doesNotMatch(ledger, /\bbudgets?\b|\btotal:|\*\*Total\b/iu);
    for (const section of [verification, readSection(PLANNING_HEADING.readCold)]) assert.doesNotMatch(section, /\bbudgets?\b|\btotal\b/iu);
    const transition = /\b(?:drop(?:ping)?|remov(?:e|ing))\b[^.]*\bsize field\b[^.]*\btotal line\b/giu;
    assert.equal([...flattened.matchAll(transition)].length, SINGLE_OCCURRENCE);
    assert.match(ledger, /\bno armed flow\b[^.]*\badopted\b[^.]*\bno contract\b[^.]*\bno new approval\b/iu);
    const carried = ledger.match(/\ban armed flow\b[^.]*\badopt(?:ed|ion)\b[^.]*\bCleanup\b[^.]*\bkit and engine\b[^.]*\badoption\b/giu);
    assert.ok(carried?.some((sentence) => /\bold form\b/iu.test(sentence)), ledger);
    assert.match(verification, /validated by ONE command: `node <kit>\/tools\/plan-shape-cli\.mjs --verify <plan>`/);
    assert.match(verification, /Per-row assertions in prose are the repetition/);
    assert.match(verification, /\bbefore the final gates\b[^.]*\b(?:last|final) session\b/iu);
    assert.match(cleanup, /`node <kit>\/tools\/plan-shape-cli\.mjs --verify <plan>`\s+FIRST, before anything is migrated or deleted/u);
    assert.match(planStep, /\bfiles\b[^.]*\border\b[^.]*\bVerification\s+commands\b/u);
    assert.doesNotMatch(planStep, /\bbudgets?\b/iu);
  });

  it('gives a wide mechanical change one legal row instead of a split', () => {
    assert.match(flattened, /A SWEEP is one row/);
    assert.match(flattened, /costs more prose than the sweep/, 'states why splitting a sweep is the worse option');
  });

  it('makes the acceptance criteria a machine-readable bullet list matched WITHIN ONE bullet', () => {
    assert.match(flattened, /The acceptance criteria ARE the `- ` bullets/);
    assert.match(flattened, /nothing outside a bullet is one/, 'the list is closed — prose beside it is not a criterion');
    assert.match(flattened, /A claim matches WITHIN ONE bullet/);
    assert.match(flattened, /bullets are reordered, split and deleted independently/, 'states WHY a cross-bullet literal is out of scope');
    assert.match(flattened, /declares NO criteria/, 'a bullet-less Verification fails closed — no criteria, not "all of them"');
  });

  it('makes the rows the steps — no second execution model', () => {
    assert.match(flattened, /The rows ARE the steps/);
    assert.match(flattened, /no separate step\/phase numbering/);
  });

  it('owes a create row its exported surface — the one thing not derivable from the checkout', () => {
    assert.match(flattened, /exported surface/);
    assert.match(flattened, /cannot be derived from it/);
  });

  it('keeps review subtractive and un-run logic out of plan prose', () => {
    assert.match(flattened, /asks what to cut, not what is missing/);
    assert.match(flattened, /deleting at least as many lower-value lines/);
    assert.match(flattened, /prose has no checker/);
  });

  it('keeps plan files ephemeral, never committed, and always cleaned up', () => {
    assert.match(flattened, /never committed/);
    assert.match(flattened, /Every plan ends with `## Phase: Cleanup`/);
  });
});

const TESTS_SECTION = /code rules' Tests section/i;
const codeStep = readFlowStep(FLOW_STEP.code);
const CODE_STEP_CASES = [
  { wrongText: 'a changed test is judged on the moved tree, not on a scratch copy of the recorded one', pattern: /\bback to (?:what )?its scenario\b[^.]*\bscratch copy\b[^.]*\btree the tests session recorded\b/i },
  { wrongText: 'a changed test shows no proof of its kind', pattern: TEST_PROOF },
  { wrongText: 'the pointer to the proof names no section', pattern: TESTS_SECTION },
  { wrongText: 'the suites and the pre-review gates only run, with no word that they pass', pattern: /\bCheck:[^.;]*\bsuites\b[^.;]*`run-gates --pre-review`[^.;]*\bpass\b/i },
  { wrongText: 'the session ends on a rule break in a first-level file neither fixed nor reasoned', pattern: /\bself-review\b[^.;]*\bno\b[^.;]*\brule breaks?\b[^.;]*\bfirst-level\b[^.;]*\bneither fixed nor reasoned\b/i },
];

describe('spec:story-flow/S14 planning.md states the review loop: the spec review reads the ledger, one commit after the diff review, the Code step points to the proof', () => {
  it('What gets cut, the Module ledger, Cleanup and The epic follow the review loop', () => {
    const whatGetsCut = readSection(PLANNING_HEADING.whatGetsCut);
    const ledger = readSection(PLANNING_HEADING.moduleLedger);
    assertPatterns(REVIEW_LOOP_SCENARIO, [
      [whatGetsCut, 'What gets cut does not address the spec review', /\bspec review\b/],
      [whatGetsCut, 'What gets cut does not say the spec review reads the ledger', /\bledger\b/],
      [ledger, 'the story is not committed after its diff review', /\bcommit[^.]*\bafter\b[^.]*\bdiff review\b|\bdiff review\b[^.]*\bcommit/i],
      [readSection(PLANNING_HEADING.cleanup), 'tracked outputs are not written before the diff review', /\btracked\b[^.]*\bbefore the diff review\b|\bbefore the diff review\b[^.]*\btracked\b/i],
      [readSection(PLANNING_HEADING.epic), 'The epic is not reviewed by the lens alone', /\b(the|a) lens alone\b|\b(one|a single) review[- ]lens\b|\bonly by the lens\b/i],
    ]);
    assertNoPatterns(REVIEW_LOOP_SCENARIO, [[ledger, 'each ledger row is still one commit', /each row is one logical commit/i]]);
  });

  for (const { wrongText, pattern } of CODE_STEP_CASES) {
    it(`catches a Code step where ${wrongText}`, () => assert.match(codeStep, pattern));
  }

  it('catches a Code step that tells again the proof of a kind of test', () => assertNoPatterns(REVIEW_LOOP_SCENARIO, [
    [codeStep, 'the step restates a proof the Tests section sets', NO_PROOF_RESTATEMENT],
  ]));
});

describe('spec:story-flow/S20 The task copies the git-excluded paths before a hand-out and restores them wholesale in the read', () => {
  it('copies the excluded paths a run could write, then restores each copied path wholesale, entries the copy lacks deleted', () => {
    const task = readSection(PLANNING_HEADING.task);
    const copyPattern = /\bcop(y|ies)\b[^.]*\b(git-)?excluded paths?\b|\b(git-)?excluded paths?\b[^.]*\bcop(y|ies)\b/i;
    assertPatterns(EXCLUDED_COPY_SCENARIO, [[task, 'The task does not copy the excluded paths a run could write', /\bcop(y|ies)\b[^.]*\bexcluded paths?\b[^.]*\bcould write\b|\bexcluded paths?\b[^.]*\bcould write\b[^.]*\bcop(y|ies)\b/i],
      [task, 'the read does not restore each copied path wholesale', /\bcopied path\b[^.]*\bwholesale\b/i], [task, 'entries the copy lacks are not deleted', /\bentries the copy lacks\b[^.]*\bdeleted\b/i]]);
    assert.ok(task.search(copyPattern) < task.search(/\bwholesale\b/i), 'S20: the copy is not taken before the read restores from it');
  });
});

describe('planning.md — the queue spec:session-rules/S14', () => {
  const section = readBetween(planning, { start: queueLine, end: composeHeadingLine(PLANNING_HEADING.readCold) });
  it('offers a project with no queue a seeded one whose gate line can carry --require-names from the first row', () => {
    const text = normalize(section);
    assert.match(text, /A project with no queue is offered a seeded one by the kit's full-flow offer/);
    assert.match(text, /holds no row, so its gate line can carry `--require-names` from the first row/);
  });

  it('keeps the opt-in paragraph byte for byte', () => {
    assert.ok(section.includes(OPT_IN), 'the opt-in paragraph is unchanged');
  });
});

describe('spec:stage-render/S10 the split is approved and recorded before edits, and the task prompt carries the dispatch part', () => {
  it('the story flow splits in two parts, the Module list approved and recorded before edits, with one yes covering both parts', () => {
    const flow = readSection(PLANNING_HEADING.storyFlow);
    const split = findText(flow, /\b(?:A|the) split\b.*$/i);
    assert.match(split, /\btwo parts\b/i);
    assert.match(split, /\bModule list\b/i);
    assert.match(split, /\bplan\b/i);
    assert.match(split, /\bapprov\w*\b/i);
    assert.match(split, /\brecord\w*\b/i);
    assert.match(split, /\b(?:approv\w*\b.*\brecord\w*|record\w*\b.*\bapprov\w*)\b.*\b(?:before|then)\b[^.]*\b(?:edit\w*|split)\b/i);
    assert.match(split, /Module list[^.]*nam(?:es|ing)[^.]*per moved file[^.]*recorded violations[^.]*rule breaks[^.]*read-only review/i);
    assert.match(split, /then the split[^.]*carries (?:the )?fixes[^.]*moved files[^.]*change no contract, case or printed text/i);
    assert.match(split, /any other break mak(?:es|ing) the work a story/i);
    assert.match(split, UNCOVERED_FIX_IS_A_STORY);
    assert.match(split, /\b(?:one|single) (?:yes|approval)\b[^.]*\bboth parts\b/i);
  });

  it('The task names the approval block beside the dispatch contract in the bridge prompt', () => {
    const task = readSection(PLANNING_HEADING.task);
    const prompt = findText(task, /\bbridge prompt\b.*?(?=\bA hand-out\b|$)/i);
    assert.match(prompt, /`aw-dispatch-contract`/);
    assert.match(prompt, /`aw-plan-approval`/);
  });
});

const testProofCases = [
  { name: 'the Tests step names the order and the proof by pointer and tells neither again', text: readFlowStep(FLOW_STEP.tests), patterns: [
    /per scenario.*story binds.*per acceptance bullet.*plan.*governs no spec/i, TEST_ORDER,
    /\bplan nam(?:es|ing)\b[^.]*\bper scenario\b[^.]*\bkind\b/i, TEST_PROOF,
    /\bfile that gains only (?:a|its) (?:scenario's )?marker (?:is|being|counts as)(?: a)? first-level\b[^.]*\bread whole\b/i,
  ] },
  { name: 'the un-run syntax trigger is a test found or made in the one order', text: readSection(PLANNING_HEADING.unrunSyntax), patterns: [
    /trigger.*(?:find|found|make|made).*test|trigger.*test.*(?:found|made)/i, TEST_ORDER,
  ] },
  { name: 'the read after a hand-out names the proof by pointer for every test, a marker-only binding included', text: readBetween(readSection(PLANNING_HEADING.task), { start: HAND_OUT_READ, end: HAND_OUT_REFUSAL }), patterns: [
    /\beach new or rewritten test\b[^.;]*\b(?:marker-only binding included|including a marker-only binding)\b[^.;]*\bproof\b/i, TEST_PROOF, TESTS_SECTION,
    /\bkind the plan names for (?:its|the|each) scenario\b/i, /in the code session they pass/i,
  ] },
];

describe('spec:story-flow/S23 the Tests step, the un-run syntax trigger and the read after a hand-out make each test in the one order, the proof of its kind named by pointer', () => {
  for (const { name, text, patterns } of testProofCases) {
    it(name, () => {
      for (const pattern of patterns) assert.match(text, pattern);
      for (const restatement of [NO_ORDER_RESTATEMENT, NO_PROOF_RESTATEMENT]) assert.doesNotMatch(text, restatement);
    });
  }
});
