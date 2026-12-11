import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  LINE_FEED, PARAGRAPH_BREAK, PLANNING_FILE, PLANNING_HEADING, SECTION_LEAD, SECTION_MARKER, UTF8, TEST_ORDER, NO_ORDER_RESTATEMENT, normalize, readLastSection, referencesRoot,
} from './canon-text.test.mjs';

const planning = readFileSync(join(referencesRoot, PLANNING_FILE), UTF8);
const flattened = normalize(planning);
const FLOW_STEP = { plan: 'Plan', code: 'Code', tests: 'Tests' };
const HAND_OUT_READ = 'only then does the orchestrator run';
const HAND_OUT_REFUSAL = 'A run whose tests answer otherwise';
const CODE_FENCE = '```';
const DIFF_LIMIT_SCENARIO = 'S47';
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

const readSection = (heading) => normalize(readLastSection(planning, heading));
const BULLET_LEAD = '- **';
const BOLD_END = '**';
const splitBullets = (paragraph) => paragraph.split(LINE_FEED + BULLET_LEAD).map((part, index) => (index === 0 ? part : BULLET_LEAD + part));
const readFlowStep = (name) => normalize(planning.split(PARAGRAPH_BREAK).flatMap(splitBullets)
  .find((bullet) => bullet.startsWith(`${BULLET_LEAD}${name}${BOLD_END}`)) ?? '');
const assertPatterns = (scenario, cases) => {
  for (const [text, reason, pattern, absent = false] of cases) (absent ? assert.doesNotMatch : assert.match)(text, pattern, `${scenario}: ${reason}`);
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
    const paragraph = flattened.split('**A ledger-only miss found after the approval is an amendment entry.**')[1].split(composeHeadingLine(PLANNING_HEADING.verification))[0];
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
    assert.match(flattened, /capped at \*\*100 lines and at most 45 ledger rows\*\*/);
    assert.match(flattened, /plan-shape-cli\.mjs --check <plan>/);
    assert.doesNotMatch(flattened, /8000 bytes/, 'the retired whole-file byte cap must not return');
    for (const [heading, budget] of [['Goal and boundary', 10], [PLANNING_HEADING.moduleLedger, 60], [PLANNING_HEADING.verification, 20]]) {
      assert.match(flattened, new RegExp(`\\*\\*${heading}\\*\\* \\(${budget} lines\\)`), `${heading} carries its budget`);
    }
  });

  it('asks the plan questions before cutting or splitting and the code rules question at a diff limit (spec:plan-review-loop/S47)', () => {
    const shape = normalize(planning.slice(planning.indexOf(`${SECTION_LEAD}${PLANNING_HEADING.shape}${LINE_FEED}`), planning.lastIndexOf(`${SECTION_LEAD}${PLANNING_HEADING.moduleLedger}${LINE_FEED}`)));
    const cutOrSplit = /\bcut\b[^.]*\b(?:not needed|unneeded|unnecessary)\b[^.]*\bsplit\b[^.]*\bby task\b[^.]*\bnever to fit the count\b/i;
    const [beforeCutOrSplit] = shape.split(cutOrSplit, 1);
    assertPatterns(DIFF_LIMIT_SCENARIO, [
      [beforeCutOrSplit, 'Shape does not ask whether every part is needed before cutting or splitting', /\bevery part\b[^.]*\bneeded\b/i],
      [beforeCutOrSplit, 'Shape does not ask whether the work belongs in one plan before cutting or splitting', /\bbelongs?\b[^.]*\bone plan\b/i],
      [beforeCutOrSplit, 'Shape does not ask whether the plan is logical and optimal before cutting or splitting', /\bplan\b[^.]*\blogical and optimal\b/i],
      [shape, 'Shape does not say to cut unneeded work or split by task, never to fit the count', cutOrSplit],
      [shape, 'Shape does not name the reason line', /\b(?:reason line|why on one line)\b/i],
      [shape, 'Shape does not say that a row byte cap takes no reason', /(?=[^.]*\brows?\b)(?=[^.]*\bbytes?\b)[^.]*\bno reason\b/i],
    ]);
    assert.ok(shape.includes('One plan: '), 'S47: Shape does not give the literal reason line label');

    const diffLimit = planning.split(PARAGRAPH_BREAK).map(normalize)
      .find((paragraph) => /\blimit\b/i.test(paragraph) && /\bdiff\b/i.test(paragraph));
    assert.ok(diffLimit, 'S47: planning.md has no paragraph on a limit at the diff');
    assertPatterns(DIFF_LIMIT_SCENARIO, [
      [diffLimit, 'the limit at the diff does not ask whether the code rules were kept', /\b(?:ask(?:s|ing)?|were)\b[^.]*\bcode rules\b[^.]*\bkept\b/i],
      [diffLimit, 'the limit at the diff does not rule out splitting or compression for the number', /\b(?:never|do not|no)\b[^.]*\b(?:split(?:ting)?|compress(?:ion|ing)?)\b[^.]*\bfor the number\b/i],
      [diffLimit, 'the old-file debt-and-raise route remains', /\bold file\b.*\bdebt row\b.*\braise\b/i, true],
    ]);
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
    const skeleton = planning.split(CODE_FENCE)[1].trim().split(LINE_FEED);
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
    assert.equal([...flattened.matchAll(transition)].length, 1);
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

const NEW_BEHAVIOUR_PROOF = /test of new behaviour.*fails for the reason its scenario states, or on the absence of a name the plan adds/i;
const CHARACTERIZATION_PROOF = /characterization pin.*pass.*unintended change.*catches/i;
const REWRITE_PROOF = /rewrite.*keeps the checked contract.*pass.*break.*case it replaces.*still caught/i;
const MARKER_PROOF = /(?:marker-only binding|scenario whose break an existing case already catches).*passing case.*assertion.*catch.*break/i;
describe('spec:story-flow/S14 planning.md states the review loop: the spec review reads the ledger, one commit after the diff review', () => {
  const codeStep = readFlowStep(FLOW_STEP.code);
  it('What gets cut, the Module ledger, Cleanup, The epic and the Code step follow the review loop', () => assertPatterns('S14', [
    [readSection(PLANNING_HEADING.whatGetsCut), 'What gets cut does not address the spec review', /\bspec review\b/], [readSection(PLANNING_HEADING.whatGetsCut), 'What gets cut does not say the spec review reads the ledger', /\bledger\b/],
    [readSection(PLANNING_HEADING.moduleLedger), 'each ledger row is still one commit', /each row is one logical commit/i, true],
    [readSection(PLANNING_HEADING.moduleLedger), 'the story is not committed after its diff review', /\bcommit[^.]*\bafter\b[^.]*\bdiff review\b|\bdiff review\b[^.]*\bcommit/i],
    [readSection(PLANNING_HEADING.cleanup), 'tracked outputs are not written before the diff review', /\btracked\b[^.]*\bbefore the diff review\b|\bbefore the diff review\b[^.]*\btracked\b/i],
    [readSection(PLANNING_HEADING.epic), 'The epic is not reviewed by the lens alone', /\b(the|a) lens alone\b|\b(one|a single) review[- ]lens\b|\bonly by the lens\b/i],
    [codeStep, 'the wrong test is not run on the recorded tree copy', /scratch copy.*tree the tests session recorded/i],
    [codeStep, 'a changed test of new behaviour lacks its red proof', /(?:test of new behaviour.*(?:red|fail)|(?:red|fail).*test of new behaviour)/i],
    [codeStep, 'another kind does not show its own proof', /another kind[^.]*its kind's proof|(?:each|every) other kind[^.]*its kind's proof/i],
  ]));
});

describe('spec:story-flow/S20 The task copies the git-excluded paths before a hand-out and restores them wholesale in the read', () => {
  it('copies the excluded paths a run could write, then restores each copied path wholesale, entries the copy lacks deleted', () => {
    const task = readSection(PLANNING_HEADING.task);
    const copyPattern = /\bcop(y|ies)\b[^.]*\b(git-)?excluded paths?\b|\b(git-)?excluded paths?\b[^.]*\bcop(y|ies)\b/i;
    assertPatterns('S20', [[task, 'The task does not copy the excluded paths a run could write', /\bcop(y|ies)\b[^.]*\bexcluded paths?\b[^.]*\bcould write\b|\bexcluded paths?\b[^.]*\bcould write\b[^.]*\bcop(y|ies)\b/i],
      [task, 'the read does not restore each copied path wholesale', /\bcopied path\b[^.]*\bwholesale\b/i], [task, 'entries the copy lacks are not deleted', /\bentries the copy lacks\b[^.]*\bdeleted\b/i]]);
    assert.ok(task.search(copyPattern) < task.search(/\bwholesale\b/i), 'S20: the copy is not taken before the read restores from it');
  });
});

describe('planning.md — the queue spec:session-rules/S14', () => {
  const section = planning.split(queueLine)[1].split(composeHeadingLine(PLANNING_HEADING.readCold))[0];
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
    const split = flow.match(/\b(?:A|the) split\b.*$/i)?.[0] ?? '';
    assert.match(split, /\btwo parts\b/i);
    assert.match(split, /\bModule list\b/i);
    assert.match(split, /\bplan\b/i);
    assert.match(split, /\bapprov\w*\b/i);
    assert.match(split, /\brecord\w*\b/i);
    assert.match(split, /\b(?:approv\w*\b.*\brecord\w*|record\w*\b.*\bapprov\w*)\b.*\b(?:before|then)\b[^.]*\b(?:edit\w*|split)\b/i);
    assert.match(split, /Module list[^.]*nam(?:es|ing)[^.]*per moved file[^.]*recorded violations[^.]*rule breaks[^.]*read-only review/i);
    assert.match(split, /then the split[^.]*carries (?:the )?fixes[^.]*moved files[^.]*change no contract, case or printed text/i);
    assert.match(split, /any other break mak(?:es|ing) the work a story/i);
    assert.match(split, /fix in code no test covers[^.]*characteriz\w* case first[^.]*makes the work a story/i);
    assert.match(split, /\b(?:one|single) (?:yes|approval)\b[^.]*\bboth parts\b/i);
  });

  it('The task names the approval block beside the dispatch contract in the bridge prompt', () => {
    const task = readSection(PLANNING_HEADING.task);
    const prompt = task.match(/\bbridge prompt\b.*?(?=\bA hand-out\b|$)/i)?.[0] ?? '';
    assert.match(prompt, /`aw-dispatch-contract`/);
    assert.match(prompt, /`aw-plan-approval`/);
  });
});

const testProofCases = [
  { name: 'the Tests step names the order and each kind of test proof', text: readFlowStep(FLOW_STEP.tests), patterns: [
    /per scenario.*story binds.*per acceptance bullet.*plan.*governs no spec/i, TEST_ORDER,
    /plan.*nam.*per scenario.*kind/i, NEW_BEHAVIOUR_PROOF, /imported inside the test/i, CHARACTERIZATION_PROOF,
    /no existing case goes red on that change/i, REWRITE_PROOF, /only its marker.*case's file/i, MARKER_PROOF,
    /first-level.*read whole/i,
  ] },
  { name: 'the un-run syntax trigger is a test found or made in the one order', text: readSection(PLANNING_HEADING.unrunSyntax), patterns: [
    /trigger.*(?:find|found|make|made).*test|trigger.*test.*(?:found|made)/i, TEST_ORDER,
  ] },
  { name: 'the read after a hand-out bounds the red run by kind', text: readSection(PLANNING_HEADING.task).split(HAND_OUT_READ)[1]?.split(HAND_OUT_REFUSAL)[0] ?? '', patterns: [
    NEW_BEHAVIOUR_PROOF, /characterization pin.*rewrite.*keeps the checked contract.*pass/i,
    /unintended change/i, /replaced case.*break.*still caught|break.*case it replaces.*still caught/i, MARKER_PROOF, /plan.*names.*scenario|plan.*nam.*per scenario/i,
    /in the code session they pass/i, TEST_ORDER,
  ] },
];

describe('spec:story-flow/S23 the Tests step, the un-run syntax trigger and the read after a hand-out make each test in the one order, each kind with its proof', () => {
  for (const { name, text, patterns } of testProofCases) {
    it(name, () => {
      for (const pattern of patterns) assert.match(text, pattern);
      assert.doesNotMatch(text, NO_ORDER_RESTATEMENT);
    });
  }
});
