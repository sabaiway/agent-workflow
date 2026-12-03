// The engine's lens rules theme and the shell-form clause it shares with the orchestration canon.
// The engine reads only its own files, so the kit's precedence line and the theme's title are copied here.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const referencesRoot = join(dirname(fileURLToPath(import.meta.url)), '..', 'references');
const themePath = join(referencesRoot, 'rules', 'lens.md');
const orchestrationPath = join(referencesRoot, 'orchestration.md');
const UTF8 = 'utf8';
const LINE_FEED = '\n';
const CARRIAGE_LINE_FEED = '\r\n';
const SPACE = ' ';
const EMPTY = '';
const SINGLE_OCCURRENCE = 1;
const FRONTMATTER_FENCE = '---';
const BULLET_LEAD = '- ';
const KIT_NAME = 'agent-workflow-kit';
const TITLE = '# Planning, review and process-fidelity invariants';
const PRECEDENCE_LINE = "The kit block of AGENTS.md is the kit's and is rewritten on every upgrade; it and docs/ai/rules/effective/ govern over any copy of kit text elsewhere in this project's files; text of your own goes outside the block, and a change to a kit rule goes in its theme's file under docs/ai/rules/local/.";
const maxLinesPattern = /^maxLines:\s*(\d+)\s*$/u;
const planReviewPattern = /plan[- ]review|reviews? (a|the) plan/iu;
const specReviewPattern = /spec review/iu;
const neverReviewedPattern = /\bnever reviewed\b/iu;
const whitespacePattern = /\s+/gu;
const finalLineFeedPattern = /\n$/u;
const ONE_DEFINITION_LINE = "- **One definition per setting and location.** A setting or a location lives once, in its one definition or config, and every reader takes it from there; a check reads a location only where a rule needs it. Every review applies this to the contracts, the plan's ledger and the staged diff alike: a hard-coded or duplicated setting or location is a finding.";
const HEAVY_REVIEW_LEAD = '- **Heavy review';
const CONVERGENCE_LEAD = '- **Convergence bar.**';
const COST_LANES_LEAD = '- **Cost lanes';
const TEST_AS_SPEC_LEAD = '- **Test-as-spec';
const EXIT_PLAN_MODE_LEAD = '- **ExitPlanMode';
const CARRIER_CLAUSE = 'a task that needs to run commands keeps a full-tool subagent; an authoring slice rides the no-shell author vehicle';
const SHELL_FORM_CLAUSE = 'a command an allow rule approves is issued as ONE plain pipeline per call (a `;`/`&&` chain or env-prefixed invocation never matches a prefix allow rule)';
const RETIRED_SHELL_FORM = 'own shell form';
const reviewLeads = Object.freeze(['- **Finding scope', '- **Spec-first.**', '- **Fold minimally', HEAVY_REVIEW_LEAD]);

const disciplineTokens = Object.freeze([
  'fold by code', 'file:line', 'right altitude', '0 blockers + 0 majors', 'test-as-spec', 'no code-mechanics',
  'at the diff', 'characterize-first', '≤2 rounds', 'crossover', 'backend divergence', 'diff-review',
  'self-consistency', 'checked syntax', 'logic-bearing',
  'exitplanmode', 'every round', 'finding-origin', 'cheapest adequate executor',
  'no named guardrail does not move down', 'red lines never move down', 'salvage recorded state first',
  'forbidden lane downgrade', 'plain pipeline per call', 'vehicle mandate a host cannot satisfy',
  'stay at the frontier lane', 'no deterministic gate classifies a dispatch', 'unbatched writer scatter',
  'finding scope (plan-execution)', 'narrow fix', 'never queued', 'write/remove decision', 'routes to subtraction',
  'spec-first', 'governing spec', 'zero, one or many', 'no global union', 'before approval', 'spec review',
  'lands with the code', 'adoption shim', 'adoption state', 'never a licence',
  'one definition or config', 'hard-coded or duplicated',
]);

const orchestrationKept = Object.freeze([
  'a command an allow rule approves is issued as one plain pipeline per call',
  'never matches a prefix allow rule',
]);
const orchestrationGone = Object.freeze([RETIRED_SHELL_FORM, 'each such call is a prompt']);

const heavyReviewClauses = Object.freeze([
  { label: "has the spec review read the plan's ledger", pattern: /\bplan's ledger\b/u },
  { label: "reads the plan's ledger in the spec review's rounds", pattern: /\bsame rounds\b/u },
]);

const authoringClauses = Object.freeze([
  {
    label: 'Test-as-spec names the authoring fold scenario and the tests session',
    lead: TEST_AS_SPEC_LEAD,
    patterns: [
      /\bauthoring\b[^.]*\bscenario\b|\bscenario\b[^.]*\bauthoring\b/iu,
      /\bfold\w*\b/iu,
      /\btest\b[^.]*\b(?:written|write\w*)\b[^.]*\btests session\b|\bwrite\w*\b[^.]*\btest\b[^.]*\btests session\b/iu,
    ],
  },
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
const foldWhitespace = (text) => text.toLowerCase().replace(whitespacePattern, SPACE);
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
    const maxLines = frontmatter.map((line) => maxLinesPattern.exec(line)?.[1]).find((limit) => limit !== undefined);
    const lineCount = text.replace(finalLineFeedPattern, EMPTY).split(LINE_FEED).length;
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
    assert.deepEqual(disciplineTokens.filter((token) => !theme.includes(token)), []);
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
      missing: orchestrationKept.filter((phrase) => !orchestration.includes(phrase)),
      standing: orchestrationGone.filter((phrase) => orchestration.includes(phrase)),
    }, { missing: [], standing: [] });
  });
});

describe('spec:story-flow/S4 the spec review reads the plan and the plan has no review of its own', () => {
  for (const lead of reviewLeads) {
    it(`the ${lead}** bullet stands once and names the spec review`, () => {
      const bullets = readBody().filter((line) => line.startsWith(lead));
      assert.equal(bullets.length, SINGLE_OCCURRENCE);
      assert.match(bullets[0], specReviewPattern);
    });
  }

  for (const { label, pattern } of heavyReviewClauses) {
    it(`the heavy-review bullet ${label}`, () => {
      assert.match(findBullet(HEAVY_REVIEW_LEAD), pattern);
    });
  }

  it('the heavy-review bullet does not keep the plan out of the spec review', () => {
    assert.doesNotMatch(findBullet(HEAVY_REVIEW_LEAD), neverReviewedPattern);
  });

  it('no bullet gives the plan a review of its own', () => {
    assert.deepEqual(readBody().filter((line) => planReviewPattern.test(line)), []);
  });
});

describe('spec:stage-render/S9 authoring folds name scenarios and execution waits for the approval record and next-session line', () => {
  for (const { label, lead, patterns } of authoringClauses) {
    it(label, () => {
      const bullet = findBullet(lead);
      assert.deepEqual(patterns.filter((pattern) => !pattern.test(bullet)), []);
    });
  }
});
