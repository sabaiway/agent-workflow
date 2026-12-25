import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { CANON_README, applySetOps, validateConfig } from './orchestration-config.mjs';
import { validateRoster } from './review-roster.mjs';

const EXECUTION = 'plan-execution';
const REVIEW_SLOT = 'review';
const ACCEPTED_CONFIGS = Object.freeze([
  Object.freeze(['a roster on each review slot, a lens of a model family among them', Object.freeze({
    'plan-authoring': Object.freeze({ review: Object.freeze(['codex-review', 'review-lens:opus:high']) }),
    [EXECUTION]: Object.freeze({ review: Object.freeze(['agy-review']) }),
  })]),
  Object.freeze(['a lens of an exact model id, whose token holds hyphens', Object.freeze({
    [EXECUTION]: Object.freeze({ review: Object.freeze(['review-lens:claude-opus-5-6:high']) }),
  })]),
]);

const REFUSED_ROSTERS = Object.freeze([
  Object.freeze(['an empty array', Object.freeze([])]),
  Object.freeze(['a bridge member with a suffix', Object.freeze(['codex-review:opus:high'])]),
  Object.freeze(['a lens member with one token', Object.freeze(['review-lens:opus'])]),
  Object.freeze(['a model token outside its grammar', Object.freeze(['review-lens:claude-opus-5.6:high'])]),
  Object.freeze(['a derived member with no bundled template', Object.freeze(['other-lens:opus:high'])]),
  Object.freeze(['two members of one resolved stem', Object.freeze(['review-lens:opus:high', 'review-lens-opus-high'])]),
]);
const REFUSED_EXIT = 1;
const captureRosterRefusal = (roster) => {
  try {
    validateRoster(roster);
  } catch (error) {
    return error.message;
  }
  return assert.fail('the roster module accepts the roster');
};

describe('orchestration config review roster (spec:review-roster/S2)', () => {
  for (const [title, config] of ACCEPTED_CONFIGS) {
    it(`accepts ${title}`, () => assert.equal(validateConfig(config), config));
  }

  it('refuses a roster array on a slot that is no review slot', () => {
    assert.throws(() => validateConfig({ [EXECUTION]: { execute: ['codex-review'] } }), {
      exitCode: REFUSED_EXIT,
      message: 'docs/ai/orchestration.json: invalid value ["codex-review"] for execute slot of "plan-execution" (execute accepts: solo, delegated, subagent)',
    });
  });

  for (const [title, review] of REFUSED_ROSTERS) {
    it(`refuses ${title} as a config error naming the slot`, () => {
      assert.throws(() => validateConfig({ [EXECUTION]: { review } }), {
        exitCode: REFUSED_EXIT,
        message: `docs/ai/orchestration.json: invalid review roster for "plan-execution.review" (${captureRosterRefusal(review)})`,
      });
    });
  }

  it('applySetOps takes the last of two rosters set on one slot', () => {
    assert.deepEqual(applySetOps({}, [
      { kind: 'set', activity: EXECUTION, slot: REVIEW_SLOT, recipe: ['codex-review'] },
      { kind: 'set', activity: EXECUTION, slot: REVIEW_SLOT, recipe: ['agy-review', 'review-lens'] },
    ]), { [EXECUTION]: { [REVIEW_SLOT]: ['agy-review', 'review-lens'] } });
  });

  it('the onboarding note gives the roster array in its hand-edit form and names no reviewer flag', () => {
    assert.ok(CANON_README.includes('or an explicit roster array such as ["codex-review", "agy-review", "review-lens"] in hand-edit form;'));
    assert.doesNotMatch(CANON_README, /add-reviewer|remove-reviewer/u);
  });
});
