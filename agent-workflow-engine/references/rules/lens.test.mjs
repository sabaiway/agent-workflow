import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BOLD_MARK, CARRIER_CLAUSE, EMPTY, LINE_FEED, PROOF_BAR, REPLACEMENT_BAR, SINGLE_OCCURRENCE, UTF8, countOccurrences, readTextsAfter, referencesRoot } from '../canon-text.test.mjs';

const RULES_DIRECTORY = 'rules';
const LENS_FILE = 'lens.md';
const themePath = join(referencesRoot, RULES_DIRECTORY, LENS_FILE);
const CARRIAGE_LINE_FEED = '\r\n';
const FRONTMATTER_FENCE_LINE = '---' + LINE_FEED;
const BULLET_MARK = '- ';
const BOLD_LEAD_PART_COUNT = 2;
const KIT_NAME = 'agent-workflow-kit';
const TITLE = '# Planning, review and process-fidelity invariants';
const PRECEDENCE_LINE = "The kit block of AGENTS.md is the kit's and is rewritten on every upgrade; it and docs/ai/rules/effective/ govern over any copy of kit text elsewhere in this project's files; text of your own goes outside the block, and a change to a kit rule goes in its theme's file under docs/ai/rules/local/.";
const MAX_LINES_PATTERN = /^maxLines:\s*(\d+)\s*$/mu;
const FINAL_LINE_FEED_PATTERN = /\n$/u;
const PLAN_REVIEW_PATTERN = /plan[- ]review|reviews? (a|the) plan/iu;
const NEVER_REVIEWED_PATTERN = /\bnever reviewed\b/iu;
const RETIRED_SHELL_FORM = 'own shell form';

const FINDING_SCOPE_LEAD = '- **Finding scope';
const HEAVY_REVIEW_LEAD = '- **Heavy review';
const CONVERGENCE_LEAD = '- **Convergence bar.**';
const EXIT_PLAN_MODE_LEAD = '- **ExitPlanMode';
const COST_LANES_LEAD = '- **Cost lanes';
const FINDING_BARS_LEAD = 'Two bars declared before each round: ';
const DIVERGENCE_LEAD = 'where a regression fails a gate immediately. ';

const SHELL_FORM_CLAUSE = 'a command an allow rule approves is issued as ONE plain pipeline per call (a `;`/`&&` chain or env-prefixed invocation never matches a prefix allow rule)';
const EXECUTION_START = "Continue into execution only after the plan's approval record and next-session line exist, as a DELIBERATE transition, never an implicit slide.";
const DIVERGENCE_SENTENCE = "In the spec review **backend divergence** (one backend grounded-ships while another keeps revising mechanics) IS that crossover — resolve at altitude, don't exhaust the strictest backend; route an all-mechanics/CI or prose-only artifact to a **thin plan + diff-review**.";
const ONE_DEFINITION_LINE = "- **One definition per setting and location.** A setting or a location lives once, in its one definition or config, and every reader takes it from there; a check reads a location only where a rule needs it. Every review applies this to the contracts, the plan's ledger and the staged diff alike: a hard-coded or duplicated setting or location is a finding.";
const CONVERGENCE_LINE = "- **Convergence bar.** A spec review is CLEAN only when one round returns **0 blockers + 0 majors** and a ship-class verdict from EVERY member the recipe names (nits + a ship verdict is the stop); any other review but the diff review closes as its own procedure states. The diff review ends only when every member the recipe names has shipped the current tree by the reads plan-execution step 5 states, or carries a degrade record the gate admits for that tree, and no finding is open. Folding ≠ convergence — re-review after folding.";
const EMISSION_LINE = "- **Per-round emission.** Every review round emits **{round N · finding-origin tally · per-backend verdict}** so the spec review's crossover is a computed, visible signal, not a remembered rule.";
const TEST_AS_SPEC_LINE = "- **Test-as-spec.** Fold a code-touching finding into a TEST, not a prose paragraph — the gate is the only deterministic checker; a paragraph cannot self-check. The test is found or made in the order the code rules' Tests section sets and shows the proof that section sets for its kind; a file that gains only a scenario's marker is one the story edits for its own work. A fold during authoring names its scenario and which kind its test is; its test is written in the tests session.";
const CHARACTERIZE_FIRST_LINE = "- **Characterize-first.** Before editing UNCOVERED code (no existing case goes red on an unintended change to it), pin its current behavior in a test made in the order, and with the proof, the code rules' Tests section sets, then edit — any unintended change goes red. Never edit what has no checker; first give it one. Keep edits atomic/reversible; prefer SUBTRACTIVE folds.";
const REASON_LINE = "- **No half-measure without a reason.** No plan, fold or proposal leaves a part of a first-level file (project-layout, Old code) undone without a named reason in one of three forms: the rule does not apply, and why; a named fact blocks it; the user decided it, which is the plan approval's yes over that named part. More work, the stage's shape or a workaround that keeps a checker quiet is never a reason. A planned undone part lives in the plan's goal and boundary, work left in a debt row, a lint-checked break left in a settings exception with its files and reason, and an ignore only for a file the lint cannot read; a reason covers one change, so an exception standing on a first-level file, a global one included, is named again in that change's plan or removed. The spec review and the diff review judge each reason, and one outside the forms is a major.";
const MAJOR_LINE = "- **A project-rule break in a first-level file is a major.** Every review brief, for every recipe, solo and degraded included, asks to read every first-level file whole against the effective rules files, in the diff review at a member's first read and again only where plan-execution step 5 names it, and so does the self-review at the end of the tests and the code sessions; a model read is not a gate. A break of a project rule in a first-level file counts as a major whatever a member's own severity scale, section, verdict or receipt says, is folded unless it carries a reason, and is never sent to debt or below the bar; a round is not clean while one stands neither fixed nor reasoned, and in the diff review its fix moves the staged tree, so the old receipts go stale. A dependent file is judged only on its unavoidable edit. This overrides the Finding scope bar and any rule that sends a real minor to debt, for these breaks.";

const SPEC_REVIEW_CLAUSES = [
  { wrongText: 'the spec review looks for live defects', lead: FINDING_SCOPE_LEAD, clause: 'During EXECUTION only — a spec and its plan under authoring have no shipped behaviour to call a live defect in, so the spec review carries none of this.' },
  { wrongText: 'a draft spec or a revision comes after the spec review', lead: '- **Spec-first.**', clause: "A NEW feature's draft spec exists AT the spec review (a `create` row); a change to a governed contract rides the plan as its proposed revision (a `modify` row); approval confirms plan and contract atomically, and the revision lands with the code." },
  { wrongText: 'a spec under review is folded in many places', lead: '- **Fold minimally', clause: 'A spec under the spec review, like the ephemeral plan beside it, is prose with no executable checker; fold **minimally, in ONE place** and run a **self-consistency** read across the spec before every re-review' },
  { wrongText: 'the plan has rounds of its own beside the spec review', lead: HEAVY_REVIEW_LEAD, clause: "The spec review settles the contract and reads the plan's ledger in the same rounds (≤2 rounds, stop at the pre-existing→fold-induced crossover); the plan has no rounds of its own and is checked by its shape gate, that reading and the approval;" },
];

// A Windows checkout may hold CRLF.
const readNormalized = (path) => readFileSync(path, UTF8).replaceAll(CARRIAGE_LINE_FEED, LINE_FEED);
const theme = readNormalized(themePath);
const [textBeforeFrontmatter, frontmatter, ...textAfterFrontmatter] = theme.split(FRONTMATTER_FENCE_LINE);
const [title, precedence, ...bullets] = textAfterFrontmatter.join(FRONTMATTER_FENCE_LINE).split(LINE_FEED).filter((line) => line.trim() !== EMPTY);
const body = bullets.join(LINE_FEED);

const findBullets = (lead) => bullets.filter((line) => line.startsWith(lead));
const readBullet = (lead) => {
  const bulletsWithLead = findBullets(lead);
  assert.equal(bulletsWithLead.length, SINGLE_OCCURRENCE, `the ${lead} bullet stands once`);
  return bulletsWithLead.join(LINE_FEED);
};
const readBoldLead = (line) => line.split(BOLD_MARK, BOLD_LEAD_PART_COUNT).join(BOLD_MARK);
const findBulletsLedAs = (lines) => lines.flatMap((line) => findBullets(readBoldLead(line)));

describe('the lens rules theme references/rules/lens.md', () => {
  it('catches a theme longer than its own maxLines', () => {
    const [, maxLines] = MAX_LINES_PATTERN.exec(frontmatter);
    const lineCount = theme.replace(FINAL_LINE_FEED_PATTERN, EMPTY).split(LINE_FEED).length;
    assert.ok(lineCount <= Number(maxLines), `${lineCount} lines against maxLines ${maxLines}`);
  });

  it('catches text before the frontmatter, another title or a changed precedence line', () => {
    assert.deepEqual([textBeforeFrontmatter, title, precedence], [EMPTY, TITLE, PRECEDENCE_LINE]);
  });

  it('catches a line of the body that is no bullet', () => {
    assert.deepEqual(bullets.filter((line) => !line.startsWith(BULLET_MARK)), []);
  });

  it('catches cost lanes that give an authoring slice a shell or a command task no full tools', () => {
    assert.ok(readBullet(COST_LANES_LEAD).includes(CARRIER_CLAUSE));
  });

  it('catches a theme that names a kit path', () => {
    assert.ok(!theme.includes(KIT_NAME));
  });
});

it('spec:project-rules/S40 catches a one-definition bullet reworded, doubled or away from its place between Heavy review and Convergence bar', () => {
  const [, lineAfterHeavyReview, lineAfterOneDefinition] = bullets.slice(bullets.indexOf(readBullet(HEAVY_REVIEW_LEAD)));
  assert.deepEqual(findBulletsLedAs([ONE_DEFINITION_LINE]), [ONE_DEFINITION_LINE]);
  assert.equal(lineAfterHeavyReview, ONE_DEFINITION_LINE);
  assert.equal(lineAfterOneDefinition, readBullet(CONVERGENCE_LEAD));
});

describe('spec:project-rules/S54 the shell form is the form of a command an allow rule approves', () => {
  it('catches cost lanes that drop the clause and a second place that says it again', () => {
    assert.ok(readBullet(COST_LANES_LEAD).includes(SHELL_FORM_CLAUSE));
    assert.equal(countOccurrences(body, SHELL_FORM_CLAUSE), SINGLE_OCCURRENCE);
  });

  it('catches a theme that gives every call of the orchestrator one shell form', () => {
    assert.ok(!theme.includes(RETIRED_SHELL_FORM));
  });
});

describe('spec:story-flow/S4 the spec review reads the plan and the plan has no review of its own', () => {
  for (const { wrongText, lead, clause } of SPEC_REVIEW_CLAUSES) {
    it(`catches a theme where ${wrongText}`, () => assert.ok(readBullet(lead).includes(clause), `missing: ${clause}`));
  }

  it('catches a heavy-review bullet that keeps the plan out of the spec review', () => {
    assert.doesNotMatch(readBullet(HEAVY_REVIEW_LEAD), NEVER_REVIEWED_PATTERN);
  });

  it('catches a bullet that gives the plan a review of its own', () => {
    assert.deepEqual(bullets.filter((line) => PLAN_REVIEW_PATTERN.test(line)), []);
  });
});

it('spec:stage-render/S9 catches an execution that starts before the approval record and the next-session line exist', () => {
  assert.ok(readBullet(EXIT_PLAN_MODE_LEAD).includes(EXECUTION_START), `missing: ${EXECUTION_START}`);
});

describe('spec:project-rules/S55 the two bars of a finding and the last two bullets', () => {
  it('catches a bar that counts a finding with no broken text and no wrong outcome, one that patches a fix again, and the two doubled or in another order', () => {
    assert.deepEqual(readTextsAfter(readBullet(FINDING_SCOPE_LEAD), FINDING_BARS_LEAD), [`${PROOF_BAR} ${REPLACEMENT_BAR}`]);
    assert.deepEqual([PROOF_BAR, REPLACEMENT_BAR].map((bar) => countOccurrences(body, bar)), [SINGLE_OCCURRENCE, SINGLE_OCCURRENCE]);
  });

  it('catches a reason outside the three forms, a whole-file read at every re-check, and the two bullets doubled or away from the end after Cost lanes', () => {
    const [, ...linesAfterCostLanes] = bullets.slice(bullets.indexOf(readBullet(COST_LANES_LEAD)));
    assert.deepEqual(linesAfterCostLanes, [REASON_LINE, MAJOR_LINE]);
    assert.deepEqual(findBulletsLedAs([REASON_LINE, MAJOR_LINE]), [REASON_LINE, MAJOR_LINE]);
  });
});

describe('spec:project-rules/S57 the clean round and the crossover are the spec review\'s, and the diff review ends by its own reads', () => {
  it('catches a convergence bar that holds the diff review to one clean round', () => {
    assert.deepEqual(findBulletsLedAs([CONVERGENCE_LINE]), [CONVERGENCE_LINE]);
  });

  it('catches an emission that computes a crossover for the diff review', () => {
    assert.deepEqual(findBulletsLedAs([EMISSION_LINE]), [EMISSION_LINE]);
  });

  it('catches a divergence stop that ends the diff review', () => {
    assert.deepEqual(readTextsAfter(readBullet(HEAVY_REVIEW_LEAD), DIVERGENCE_LEAD), [DIVERGENCE_SENTENCE]);
  });
});

it('spec:project-rules/S56 catches Test-as-spec or Characterize-first telling a kind\'s proof again, reworded, doubled or in another order', () => {
  const [, lineAfterTestAsSpec] = bullets.slice(bullets.indexOf(TEST_AS_SPEC_LINE));
  assert.deepEqual(findBulletsLedAs([TEST_AS_SPEC_LINE, CHARACTERIZE_FIRST_LINE]), [TEST_AS_SPEC_LINE, CHARACTERIZE_FIRST_LINE]);
  assert.equal(lineAfterTestAsSpec, CHARACTERIZE_FIRST_LINE);
});
