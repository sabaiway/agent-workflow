import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AUTHORING, EXECUTION, JSON_FLAG, OVERRIDE, SUCCESS, assertPrintedForEveryReview, buildProject, councilOverride, readBlock, run, SOLO_REVIEW } from '../harness.test.mjs';
import { READY, NEEDS_SKILL } from '../../detect-backends.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { shellQuoteArg } from '../../repo-lex.mjs';

const BLOCK = 'specCheck';
const blockHeading = /Spec store \(the feature-spec layer\)/;

const REGISTER = 'docs/plans/spec-ops.list';

const buildExpectedBlock = async () => {
  const { kitToolPaths } = await import('../index.mjs');
  return [
    'Spec store (the feature-spec layer) — state what this session changed, then let the checker judge the store against it:',
    `  • node ${shellQuoteArg(kitToolPaths.specCheck)} --ops-file ${shellQuoteArg(REGISTER)}   (or --op '<add|modify|remove>=docs/ai/specs/<slug>.md', repeatable; rename=<old>:<new>)`,
    `  • node ${shellQuoteArg(kitToolPaths.specCheck)} --all — the whole store instead: unlisted child vs orphan, acyclicity, store-wide slug uniqueness, module overlap.`,
    `  • ${REGISTER} is SESSION SCRATCH: this session writes it, the plan's Cleanup deletes it. It is never defaulted — an unnamed register would attest a post-state nobody declared. Advisory: nothing records that it ran.`,
  ];
};

describe('procedures CLI — the spec-check block: plan-execution ONLY, unconditional across recipes', () => {
  it('PRINTS under solo, reviewed AND council — the store is judged whoever reviews the change', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    await assertPrintedForEveryReview(workingDirectory, { heading: blockHeading, block: 'spec-check' });
  });

  it('carries the populated commands and NAMES the session register it chose', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    assert.deepEqual(await readBlock([EXECUTION, OVERRIDE, SOLO_REVIEW], { block: BLOCK, workingDirectory, codex: NEEDS_SKILL, agy: NEEDS_SKILL }), await buildExpectedBlock());
  });

  it('renders a shell-safe command — the op placeholder is inert, never bare shell syntax', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const lines = await readBlock([EXECUTION], { block: BLOCK, workingDirectory, codex: READY, agy: READY });
    assert.ok(lines[1].includes(`'${REGISTER}'`) || lines[1].includes(REGISTER), 'the register is rendered through the shell quoter');
    assert.ok(!lines[1].includes('--op <add'), 'the op placeholder is quoted, so < and | are inert');
    assert.ok(!lines.some((line) => line.includes('`')), 'no backtick reaches a line meant to be pasted');
  });

  it('the rendered tool path is ABSOLUTE and self-locating — it runs from any cwd', async (testContext) => {
    const fromElsewhere = buildProject(testContext);
    const { kitToolPaths } = await import('../index.mjs');
    const lines = JSON.parse((await run([EXECUTION, JSON_FLAG], { workingDirectory: fromElsewhere.workingDirectory, codex: READY, agy: READY })).stdout).specCheck;
    assert.deepEqual(lines, await buildExpectedBlock(), 'the block does not depend on the cwd it was rendered from');
    assert.equal(kitToolPaths.specCheck, join(import.meta.dirname, '../../spec-check-cli.mjs'), 'the tool locates itself in the kit tools directory');
    assert.equal(readFileSync(kitToolPaths.specCheck, 'utf8').length > 0, true, 'and the rendered path really is a file');
  });

  it('plan-authoring prints NEITHER the block nor the checker (non-vacuous — the same tokens flip)', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const answer = await run([AUTHORING, ...councilOverride], { workingDirectory, codex: READY, agy: READY });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.ok(!blockHeading.test(answer.stdout), 'the block is plan-execution-scoped');
    assert.ok(!answer.stdout.includes('spec-check-cli.mjs'), 'and so is its checker command');
    assert.deepEqual(await readBlock([AUTHORING], { block: BLOCK, workingDirectory, codex: READY, agy: READY }), [], 'the structured key is empty, never absent');
  });

  it('the JSON key set stays ADDITIVE — specCheck joins the others, none is dropped or renamed', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const jsonRender = JSON.parse((await run([EXECUTION, JSON_FLAG], { workingDirectory, codex: READY, agy: READY })).stdout);
    for (const key of ['activity', 'section', 'slots', 'reviewLoop', 'groundingPreStep', 'costLanes', 'foldLane', 'foldScope', 'specCheck', 'robustnessBrief', 'autonomy', 'declaredPractice']) {
      assert.ok(key in jsonRender, `the --json contract keeps "${key}"`);
    }
    assert.ok(Array.isArray(jsonRender.specCheck), 'specCheck is an array of lines, like its siblings');
  });
});
