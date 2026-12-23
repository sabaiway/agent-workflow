// agy-review-honesty.test.mjs — the round-1 hardening pins for the D4/D5 arms (strip Phase 4):
// the verdict parse is EXACT (an inexact heading or a token buried mid-line never attests —
// `NOT SHIP` must not read as SHIP), and an explicitly empty AGY_MODEL is a one-off on every
// branch: refused pre-spend unless AGY_PROBE=1, whose receipt records posture.model null.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeSandbox, readReceipts, run, REMOVE_SANDBOX } from './agy-review-harness.test.mjs';

const GROUNDED_REVIEW = ['code', '--facts', 'a tiny fact'];
const UNGROUNDED_REVIEW = ['code', '--ungrounded'];
const PLAN_FILE = 'plan.md';
const PLAN_ARTIFACT = '# a plan artifact\n';
const ARTIFACT_REVIEWS = [['plan', PLAN_FILE], ['diff', PLAN_FILE]];

describe('agy-review — the verdict parse is EXACT (M1): a buried token never attests', () => {
  it('`NOT SHIP` on the verdict line is a FAILED run — never a SHIP receipt', async (context) => {
    const sandbox = makeSandbox();
    context.after(() => rmSync(sandbox.home, REMOVE_SANDBOX));
    const review = await run(sandbox, { args: GROUNDED_REVIEW, env: { AGY_FAKE_OUTPUT: '### Verdict\nNOT SHIP — blocked.' } });
    const receipts = readReceipts(sandbox.repo);
    assert.notEqual(review.status, 0, 'NOT SHIP must never read as SHIP');
    assert.equal(receipts.length, 0);
  });

  it('an INEXACT heading (`### Verdicts`) never parses — the D4 failed-run arm owns it', async (context) => {
    const sandbox = makeSandbox();
    context.after(() => rmSync(sandbox.home, REMOVE_SANDBOX));
    const review = await run(sandbox, { args: GROUNDED_REVIEW, env: { AGY_FAKE_OUTPUT: '### Verdicts\nSHIP — but under the wrong heading.' } });
    const receipts = readReceipts(sandbox.repo);
    assert.notEqual(review.status, 0);
    assert.equal(receipts.length, 0);
  });

  it('a WORD-PREFIX (`SHIPPING it`) never matches; a full stop after the word (`SHIP.`) does', async (context) => {
    const sandbox = makeSandbox();
    context.after(() => rmSync(sandbox.home, REMOVE_SANDBOX));
    const refused = await run(sandbox, { args: GROUNDED_REVIEW, env: { AGY_FAKE_OUTPUT: '### Verdict\nSHIPPING it today.' } });
    const refusedReceipts = readReceipts(sandbox.repo);
    assert.notEqual(refused.status, 0, 'SHIPPING is not in the closed vocabulary');
    assert.equal(refusedReceipts.length, 0);
    const acceptedSandbox = makeSandbox();
    context.after(() => rmSync(acceptedSandbox.home, REMOVE_SANDBOX));
    const review = await run(acceptedSandbox, { args: GROUNDED_REVIEW, env: { AGY_FAKE_OUTPUT: '### Verdict\nSHIP.' } });
    assert.equal(review.status, 0, review.stderr);
    assert.equal(readReceipts(acceptedSandbox.repo)[0].verdict, 'SHIP');
  });
});

describe('agy-review — an explicitly empty AGY_MODEL is a one-off on every branch (M3)', () => {
  it('plan, diff, --ungrounded and grounded code with AGY_MODEL= refuse pre-spend naming unset AGY_MODEL', async (context) => {
    for (const args of [...ARTIFACT_REVIEWS, UNGROUNDED_REVIEW, GROUNDED_REVIEW]) {
      const sandbox = makeSandbox();
      context.after(() => rmSync(sandbox.home, REMOVE_SANDBOX));
      if (args.includes(PLAN_FILE)) writeFileSync(join(sandbox.repo, PLAN_FILE), PLAN_ARTIFACT);
      const review = await run(sandbox, { args, env: { AGY_MODEL: '' } });
      const receipts = readReceipts(sandbox.repo);
      assert.equal(review.status, 2, `${args.join(' ')}: ${review.stderr}`);
      assert.equal(review.invoked, false, 'refused BEFORE any spend');
      assert.equal(receipts.length, 0);
      assert.match(review.stderr, /unset AGY_MODEL/, 'the remedy names unsetting it');
    }
  });

  it('under AGY_PROBE=1 plan and diff modes with AGY_MODEL= run and record posture.model null', async (context) => {
    for (const args of ARTIFACT_REVIEWS) {
      const sandbox = makeSandbox();
      context.after(() => rmSync(sandbox.home, REMOVE_SANDBOX));
      writeFileSync(join(sandbox.repo, PLAN_FILE), PLAN_ARTIFACT);
      const review = await run(sandbox, { args, env: { AGY_MODEL: '', AGY_PROBE: '1', AGY_FAKE_OUTPUT: '### Verdict\nSHIP — fine.' } });
      const receipts = readReceipts(sandbox.repo);
      assert.equal(review.status, 0, `${args[0]} must run as a probe: ${review.stderr}`);
      assert.equal(review.invoked, true);
      assert.deepEqual(receipts[0].posture, { model: null }, 'an unknowable model is recorded null');
    }
  });
});
