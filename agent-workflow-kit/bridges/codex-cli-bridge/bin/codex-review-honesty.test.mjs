import { FAKE_FINAL_MESSAGE_ENV, VERDICT_REFUSED_EXIT, SHIP_VERDICT_VALUE, REVISE_VERDICT_VALUE } from './codex-wrapper-vocabulary.test.mjs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY, REVIEW_SCHEMA_ENV, SUCCESS, createWrapperSuite, readReviewReceipts, runReview,
} from './codex-wrapper-harness.test.mjs';

const { makeReviewSandbox } = createWrapperSuite();
const UNCOUNTABLE = /findings array the wrapper cannot/;
const MISSING_VERDICT = /Verdict/;
const RETRY_REVIEW = /re-run/i;
const SCHEMA_SUCCESSES = [
  ['a LEGAL multiline JSON final message (key/value split across lines) parses and attests', '{\n  "verdict":\n  "ship",\n  "findings": []\n}', SHIP_VERDICT_VALUE, 0],
  ['a DECOY "verdict" inside a findings STRING never substitutes the top-level field',
    '{"verdict":"revise","findings":[{"severity":"nit","location":"doc","issue":"the text \\"verdict\\": \\"ship\\" appeared in a doc line","suggested_change":"none"}]}',
    REVISE_VERDICT_VALUE, 0],
  ['CODEX_REVIEW_SCHEMA=1 reads the schema verdict field',
    '{"findings":[{"severity":"blocker"},{"severity":"major"},{"severity":"minor"}],"verdict":"ship","notes":"ok"}', SHIP_VERDICT_VALUE, 2],
];
const FAILED_REVIEWS = [
  ['an OUT-OF-ENUM top-level verdict dies on the D4 arm (no receipt)', '{"verdict":"maybe","findings":[]}', REVIEW_SCHEMA_ENV, [MISSING_VERDICT]],
  ['MALFORMED JSON in schema mode dies on the D4 arm (no receipt)', '{not json', REVIEW_SCHEMA_ENV, [MISSING_VERDICT]],
  ['a non-array findings field fails the run with NO receipt', '{"findings":"nope","verdict":"ship"}', REVIEW_SCHEMA_ENV, [UNCOUNTABLE]],
  ['an unknown finding severity fails the run with NO receipt', '{"findings":[{"severity":"huge"}],"verdict":"ship"}', REVIEW_SCHEMA_ENV, [UNCOUNTABLE]],
  ['a VERDICT-LESS final message: non-zero exit, NO receipt, the stated re-run recovery',
    'prose without the mandated verdict line', {}, [MISSING_VERDICT, RETRY_REVIEW]],
  ['an EMPTY final message is the same failed run (non-zero, no receipt)', EMPTY, {}, []],
];

const assertFailedReview = (execution, { fixture, diagnostics }) => {
  assert.equal(execution.status, VERDICT_REFUSED_EXIT, execution.stderr);
  assert.deepEqual(readReviewReceipts(fixture), []);
  for (const diagnostic of diagnostics) assert.match(execution.stderr, diagnostic);
};
const reviewMessage = (fixture, { payload, environment: environmentOverrides }) =>
  runReview(fixture, { environment: { ...environmentOverrides, [FAKE_FINAL_MESSAGE_ENV]: payload } });

describe('codex-review — schema-mode verdict is parsed STRUCTURALLY (M2) — spec:plan-review-loop/S28', () => {
  for (const [title, payload, verdict, blocking] of SCHEMA_SUCCESSES) {
    it(title, () => {
      const fixture = makeReviewSandbox();
      const execution = reviewMessage(fixture, { payload, environment: REVIEW_SCHEMA_ENV });
      assert.equal(execution.status, SUCCESS, execution.stderr);
      const [receipt] = readReviewReceipts(fixture);
      assert.equal(receipt.verdict, verdict);
      assert.equal(receipt.blocking, blocking);
    });
  }
});

describe('codex-review.sh — wrapper honesty: a failed review leaves no receipt (D4)', () => {
  for (const [title, payload, environment, diagnostics] of FAILED_REVIEWS) {
    it(title, () => {
      const fixture = makeReviewSandbox();
      const execution = reviewMessage(fixture, { payload, environment });
      assertFailedReview(execution, { fixture, diagnostics });
    });
  }
});
