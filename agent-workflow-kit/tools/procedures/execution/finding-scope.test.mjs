import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AUTHORING, DEBT_QUEUE, EXECUTION, OVERRIDE, PLAN_PLACEHOLDER, SUCCESS, assertPrintedForEveryReview, buildProject, councilOverride, flowConfig, readBlock, run, SOLO_REVIEW } from '../harness.test.mjs';
import { READY, NEEDS_SKILL } from '../../detect-backends.mjs';
import { shellQuoteArg } from '../../repo-lex.mjs';

const BLOCK = 'foldScope';
const blockHeading = /Finding scope \(procedures\.md plan-execution step 5\)/;

const METACHARACTER_NAME = 'a$plan`x.md';
const PLANNING_QUEUE = 'docs/plans/queue.md';
const QUEUE_DESCRIPTION = 'docs/plans/queue.md, the planning lifecycle queue (no flow.debtQueue is declared)';

const buildExpectedBlock = async ({ plan, queue, register }) => {
  const { kitToolPaths } = await import('../index.mjs');
  return [
    'Finding scope (procedures.md plan-execution step 5) — the rule is the section above; this is the checker it names:',
    `  • node ${shellQuoteArg(kitToolPaths.foldScope)} --class '<in-scope|new-invariant|blocking>' --claim '<the invariant>' --plan ${shellQuoteArg(plan)} --queue ${shellQuoteArg(queue)}`,
    `  • --queue is ${register}. Advisory: nothing records that it ran, so a skipped or late call is indistinguishable from a pre-edit declaration.`,
  ];
};

describe('procedures CLI — the finding-scope block: plan-execution ONLY, unconditional across recipes', () => {
  it('PRINTS under solo, reviewed AND council — the rule routes every finding, review-backed or not', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    await assertPrintedForEveryReview(workingDirectory, { heading: blockHeading, block: 'finding-scope' });
  });

  it('carries ONLY what the canon cannot: the populated checker command and the register it chose', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const lines = await readBlock([EXECUTION, OVERRIDE, SOLO_REVIEW], { block: BLOCK, workingDirectory, codex: NEEDS_SKILL, agy: NEEDS_SKILL });
    assert.deepEqual(lines, await buildExpectedBlock({ plan: PLAN_PLACEHOLDER, queue: PLANNING_QUEUE, register: QUEUE_DESCRIPTION }));
    for (const paraphrased of ['fold here', 'NARROW fix', 'never queued', 'WRITE/REMOVE', 'SUBTRACTION']) {
      assert.ok(!lines.some((line) => line.includes(paraphrased)), `the block must not re-state the canon token "${paraphrased}"`);
    }
  });
  it('renders a shell-safe command — placeholders inert, a metacharacter plan path quoted', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    project.addPlan(METACHARACTER_NAME);
    const lines = await readBlock([EXECUTION], { block: BLOCK, workingDirectory, codex: READY, agy: READY });
    assert.deepEqual(lines, await buildExpectedBlock({ plan: `docs/plans/${METACHARACTER_NAME}`, queue: PLANNING_QUEUE, register: QUEUE_DESCRIPTION }));
    assert.ok(lines[1].includes(`'docs/plans/a$plan\`x.md'`), 'the metacharacter path is single-quoted, so $ and the backtick are inert');
    assert.ok(!lines[1].includes('--class <in-scope'), 'the class placeholder is never bare shell syntax');
  });

  it('plan-authoring prints NEITHER the block nor the checker (non-vacuous — the same tokens flip)', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const answer = await run([AUTHORING, ...councilOverride], { workingDirectory, codex: READY, agy: READY });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.ok(!blockHeading.test(answer.stdout), 'the rule is plan-execution-scoped');
    assert.ok(!answer.stdout.includes('fold-scope-cli.mjs'), 'and so is its checker command');
  });

  it('populates --queue from a declared flow.debtQueue and NAMES that register', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    project.writeConfig(JSON.stringify({ flow: { ...flowConfig, debtQueue: DEBT_QUEUE } }));
    const answer = await run([EXECUTION], { workingDirectory, codex: READY, agy: READY });
    assert.match(answer.stdout, /--queue docs\/debt\.md$/m, 'the command is populated, never a placeholder');
    assert.match(answer.stdout, /docs\/debt\.md, the declared flow\.debtQueue/, 'which register was chosen is stated');
  });

  it('falls back to the planning lifecycle queue when none is declared, and names THAT', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const answer = await run([EXECUTION], { workingDirectory, codex: READY, agy: READY });
    assert.match(answer.stdout, /--queue docs\/plans\/queue\.md$/m);
    assert.match(answer.stdout, /no flow\.debtQueue is declared/, 'the fallback is named, never silently assumed');
    assert.deepEqual(await readBlock([AUTHORING], { block: BLOCK, workingDirectory, codex: READY, agy: READY }), [], 'plan-authoring carries no structured block');
  });
});
