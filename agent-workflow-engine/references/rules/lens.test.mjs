// The engine's lens rules theme and the shell-form clause it shares with the orchestration canon.
// The engine reads only its own files, so the kit's precedence line and the theme's title are copied here.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LINE_FEED, ORCHESTRATION_FILE, UTF8, normalize, referencesRoot } from '../canon-text.test.mjs';

const themePath = join(referencesRoot, 'rules', 'lens.md');
const orchestrationPath = join(referencesRoot, ORCHESTRATION_FILE);
const CARRIAGE_LINE_FEED = '\r\n';
const EMPTY = '';
const SINGLE_OCCURRENCE = 1;
const FRONTMATTER_FENCE = '---';
const BULLET_LEAD = '- ';
const BOLD_MARK = '**';
const KIT_NAME = 'agent-workflow-kit';
const TITLE = '# Planning, review and process-fidelity invariants';
const PRECEDENCE_LINE = "The kit block of AGENTS.md is the kit's and is rewritten on every upgrade; it and docs/ai/rules/effective/ govern over any copy of kit text elsewhere in this project's files; text of your own goes outside the block, and a change to a kit rule goes in its theme's file under docs/ai/rules/local/.";
const MAX_LINES_PATTERN = /^maxLines:\s*(\d+)\s*$/u;
const PLAN_REVIEW_PATTERN = /plan[- ]review|reviews? (a|the) plan/iu;
const NEVER_REVIEWED_PATTERN = /\bnever reviewed\b/iu;
const FINAL_LINE_FEED_PATTERN = /\n$/u;
const ONE_DEFINITION_LINE = "- **One definition per setting and location.** A setting or a location lives once, in its one definition or config, and every reader takes it from there; a check reads a location only where a rule needs it. Every review applies this to the contracts, the plan's ledger and the staged diff alike: a hard-coded or duplicated setting or location is a finding.";
const HEAVY_REVIEW_LEAD = '- **Heavy review';
const CONVERGENCE_LEAD = '- **Convergence bar.**';
const COST_LANES_LEAD = '- **Cost lanes';
const EXIT_PLAN_MODE_LEAD = '- **ExitPlanMode';
const CARRIER_CLAUSE = 'a task that needs to run commands keeps a full-tool subagent; an authoring slice rides the no-shell author vehicle';
const SHELL_FORM_CLAUSE = 'a command an allow rule approves is issued as ONE plain pipeline per call (a `;`/`&&` chain or env-prefixed invocation never matches a prefix allow rule)';
const RETIRED_SHELL_FORM = 'own shell form';
const FINDING_SCOPE_LEAD = '- **Finding scope';
const REVIEW_CLAUSES = [
  { lead: FINDING_SCOPE_LEAD, clause: "During EXECUTION only — a spec and its plan under authoring have no shipped behaviour to call a live defect in, so the spec review carries none of this." },
  { lead: '- **Spec-first.**', clause: "A NEW feature's draft spec exists AT the spec review (a `create` row); a change to a governed contract rides the plan as its proposed revision (a `modify` row); approval confirms plan and contract atomically, and the revision lands with the code." },
  { lead: '- **Fold minimally', clause: "A spec under the spec review, like the ephemeral plan beside it, is prose with no executable checker; fold **minimally, in ONE place** and run a **self-consistency** read across the spec before every re-review" },
  { lead: HEAVY_REVIEW_LEAD, clause: "The spec review settles the contract and reads the plan's ledger in the same rounds (≤2 rounds, stop at the pre-existing→fold-induced crossover); the plan has no rounds of its own and is checked by its shape gate, that reading and the approval;" },
];

const FINDING_BAR = "a finding counts only if it changes a **WRITE/REMOVE decision**, is a false statement in shipped text, or is a break of a project rule in a first-level file;";
const REASON_LINE = "- **No half-measure without a reason.** No plan, fold or proposal leaves a part of a first-level file (project-layout, Old code) undone without a named reason in one of three forms: the rule does not apply, and why; a named fact blocks it; the user decided it, which is the plan approval's yes over that named part. More work, the stage's shape or a workaround that keeps a checker quiet is never a reason. A planned undone part lives in the plan's goal and boundary, work left in a debt row, a lint-checked break left in a settings exception with its files and reason, and an ignore only for a file the lint cannot read; a reason covers one change, so an exception standing on a first-level file, a global one included, is named again in that change's plan or removed. The spec review and the diff review judge each reason, and one outside the forms is a major.";
const MAJOR_LINE = "- **A project-rule break in a first-level file is a major.** Every review brief, for every recipe, solo and degraded included, asks to read every first-level file whole against the effective rules files, and so does the self-review at the end of the tests and the code sessions; a model read is not a gate. A break of a project rule in a first-level file counts as a major whatever a member's own severity scale, section, verdict or receipt says, is folded unless it carries a reason, and is never sent to debt or below the bar; a round is not clean while one stands neither fixed nor reasoned, and in the diff review its fix moves the staged tree, so the old receipts go stale. A dependent file is judged only on its unavoidable edit. This overrides the Finding scope bar and any rule that sends a real minor to debt, for these breaks.";

const DISCIPLINE_TOKENS = Object.freeze([
  'fold by code', 'file:line', 'right altitude', '0 blockers + 0 majors', 'no code-mechanics',
  'at the diff', 'backend divergence', 'diff-review',
  'checked syntax', 'logic-bearing',
  'every round', 'finding-origin', 'cheapest adequate executor',
  'no named guardrail does not move down', 'red lines never move down', 'salvage recorded state first',
  'forbidden lane downgrade', 'vehicle mandate a host cannot satisfy',
  'stay at the frontier lane', 'no deterministic gate classifies a dispatch', 'unbatched writer scatter',
  'finding scope (plan-execution)', 'narrow fix', 'never queued', 'routes to subtraction',
  'governing spec', 'zero, one or many', 'no global union', 'before approval', 'adoption shim', 'adoption state', 'never a licence',
]);

const ORCHESTRATION_KEPT = Object.freeze([
  'a command an allow rule approves is issued as one plain pipeline per call',
  'never matches a prefix allow rule',
]);
const ORCHESTRATION_GONE = Object.freeze([RETIRED_SHELL_FORM, 'each such call is a prompt']);

const EXIT_PLAN_MODE_CLAUSES = Object.freeze([
  {
    label: 'ExitPlanMode continues into execution only after the approval record and next-session line exist',
    lead: EXIT_PLAN_MODE_LEAD,
    patterns: [
      /\b(?:execution|execute)\b[^.]*\b(?:only after|once|only when)\b|\b(?:only after|only when)\b[^.]*\b(?:execution|execute)\b/iu,
      /\bapproval record\b/iu,
      /\bnext-session line\b/iu,
    ],
  },
]);

// A Windows checkout may hold CRLF.
const readNormalized = (path) => readFileSync(path, UTF8).replaceAll(CARRIAGE_LINE_FEED, LINE_FEED);
const readTheme = () => readNormalized(themePath);
const foldWhitespace = (text) => normalize(text).toLowerCase();
const countOccurrences = (text, part) => text.split(part).length - 1;

const parseTheme = (text) => {
  const lines = text.split(LINE_FEED);
  assert.equal(lines[0], FRONTMATTER_FENCE, 'the theme opens with frontmatter');
  const fenceIndex = lines.indexOf(FRONTMATTER_FENCE, 1);
  assert.ok(fenceIndex > 0, 'the frontmatter closes');
  const [title, precedence, ...body] = lines.slice(fenceIndex + 1).filter((line) => line.trim() !== EMPTY);
  return { frontmatter: lines.slice(1, fenceIndex), title, precedence, body };
};
const readBody = () => parseTheme(readTheme()).body;
const findBullet = (lead) => readBody().find((line) => line.startsWith(lead)) ?? EMPTY;

describe('the lens rules theme references/rules/lens.md', () => {
  it('fits its maxLines and opens with the title and the precedence line', () => {
    const text = readTheme();
    const { frontmatter, title, precedence } = parseTheme(text);
    const maxLines = frontmatter.map((line) => MAX_LINES_PATTERN.exec(line)?.[1]).find((limit) => limit !== undefined);
    const lineCount = text.replace(FINAL_LINE_FEED_PATTERN, EMPTY).split(LINE_FEED).length;
    assert.ok(lineCount <= Number(maxLines), `${lineCount} lines against maxLines ${maxLines}`);
    assert.deepEqual([title, precedence], [TITLE, PRECEDENCE_LINE]);
  });

  it('holds bullets alone after the precedence line', () => {
    const body = readBody();
    assert.ok(body.length > 0, 'the theme carries bullets');
    assert.deepEqual(body.filter((line) => !line.startsWith(BULLET_LEAD)), []);
  });

  it('carries every discipline token', () => {
    const theme = readTheme().toLowerCase();
    assert.deepEqual(DISCIPLINE_TOKENS.filter((token) => !theme.includes(token)), []);
  });

  it('keeps full tools for commands and the no-shell author vehicle for authoring in the cost lanes', () => {
    assert.ok(findBullet(COST_LANES_LEAD).includes(CARRIER_CLAUSE));
  });

  it('names no kit path', () => {
    assert.ok(!readTheme().includes(KIT_NAME));
  });
});

it('spec:project-rules/S40 carries the one-definition bullet once between Heavy review at the diff and Convergence bar', () => {
  const body = readBody();
  assert.deepEqual(body.filter((line) => line === ONE_DEFINITION_LINE), [ONE_DEFINITION_LINE]);
  const index = body.indexOf(ONE_DEFINITION_LINE);
  assert.ok(body[index - 1]?.startsWith(HEAVY_REVIEW_LEAD), 'the previous bullet is Heavy review at the diff');
  assert.ok(body[index + 1]?.startsWith(CONVERGENCE_LEAD), 'the next bullet is Convergence bar');
});

describe('spec:project-rules/S54 the shell form is the form of a command an allow rule approves', () => {
  it('the lens cost lanes carry the clause exactly once and no shell form for every call', () => {
    const body = readBody().join(LINE_FEED);
    assert.ok(findBullet(COST_LANES_LEAD).includes(SHELL_FORM_CLAUSE));
    assert.equal(countOccurrences(body, SHELL_FORM_CLAUSE), SINGLE_OCCURRENCE);
    assert.ok(!body.includes(RETIRED_SHELL_FORM));
  });

  it('the orchestration canon says the same and no longer calls each such call a prompt', () => {
    const orchestration = foldWhitespace(readNormalized(orchestrationPath));
    assert.deepEqual({
      missing: ORCHESTRATION_KEPT.filter((phrase) => !orchestration.includes(phrase)),
      standing: ORCHESTRATION_GONE.filter((phrase) => orchestration.includes(phrase)),
    }, { missing: [], standing: [] });
  });
});

describe('spec:story-flow/S4 the spec review reads the plan and the plan has no review of its own', () => {
  for (const { lead, clause } of REVIEW_CLAUSES) {
    it('the ' + lead + ' bullet stands once and carries its spec-review rule', () => {
      const bullets = readBody().filter((line) => line.startsWith(lead));
      assert.equal(bullets.length, SINGLE_OCCURRENCE);
      assert.ok(foldWhitespace(bullets[0]).includes(foldWhitespace(clause)), 'missing spec-review clause: ' + clause);
    });
  }

  it('the heavy-review bullet does not keep the plan out of the spec review', () => {
    assert.doesNotMatch(findBullet(HEAVY_REVIEW_LEAD), NEVER_REVIEWED_PATTERN);
  });

  it('no bullet gives the plan a review of its own', () => {
    assert.deepEqual(readBody().filter((line) => PLAN_REVIEW_PATTERN.test(line)), []);
  });
});

describe('spec:stage-render/S9 execution waits for the approval record and next-session line', () => {
  for (const { label, lead, patterns } of EXIT_PLAN_MODE_CLAUSES) {
    it(label, () => {
      const bullet = findBullet(lead);
      assert.deepEqual(patterns.filter((pattern) => !pattern.test(bullet)), []);
    });
  }
});

const TEST_AS_SPEC_LINE = "- **Test-as-spec.** Fold a code-touching finding into a TEST, not a prose paragraph — the gate is the only deterministic checker; a paragraph cannot self-check. The test is found or made in the order the code rules' Tests section sets, each kind with its own proof: a test that proves new behaviour fails first for the reason its scenario or finding states, or on the absence of a name the plan adds; a rewrite that keeps the checked contract names the break of the case it replaces and shows it still caught; a scenario an existing case already catches adds only its marker to that case's file, naming the passing case and the assertion that catch its break, a file the story then edits for its own work. A fold during authoring names its scenario and which kind its test is; its test is written in the tests session.";
const CHARACTERIZE_FIRST_LINE = "- **Characterize-first.** Before editing UNCOVERED code (no existing case goes red on an unintended change to it), pin its current behavior in a green test made in the order the code rules' Tests section sets, then edit — any unintended change goes red. The pin is green by nature, so it names the unintended change it catches in place of a red run. Never edit what has no checker; first give it one. Keep edits atomic/reversible; prefer SUBTRACTIVE folds.";
const assertFindingBarAndFinalBullets = (body, lines) => {
  assert.equal(countOccurrences(body.join(LINE_FEED), FINDING_BAR), SINGLE_OCCURRENCE, 'the first-level finding bar stands once');
  assert.ok(findBullet(FINDING_SCOPE_LEAD).includes(FINDING_BAR));
  assert.deepEqual(body.slice(-2), lines);
  assert.ok(body.at(-3)?.startsWith(COST_LANES_LEAD));
};
const assertAdjacentInOrder = (body, lines) => {
  const start = body.indexOf(lines[0]);
  assert.deepEqual(body.slice(start, start + lines.length), lines);
};
const exactClauses = [
  { name: 'spec:project-rules/S55 the finding bar and final two bullets pin the first-level rules', lines: [REASON_LINE, MAJOR_LINE], assertClauseContext: assertFindingBarAndFinalBullets },
  { name: 'spec:project-rules/S56 Test-as-spec and Characterize-first stand byte-equal once each, in this order', lines: [TEST_AS_SPEC_LINE, CHARACTERIZE_FIRST_LINE], assertClauseContext: assertAdjacentInOrder },
];

for (const { name, lines, assertClauseContext } of exactClauses) {
  it(name, () => {
    const body = readBody();
    const actualLines = lines.flatMap((line) => {
      const lead = line.split(BOLD_MARK, 2).join(BOLD_MARK);
      return body.filter((bullet) => bullet.startsWith(lead));
    });
    assert.deepEqual(actualLines, lines);
    assertClauseContext(body, lines);
  });
}
