import { EPIC, REVIEW_SLOT } from './harness.test.mjs';
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVITIES, SLOT_RECIPES } from '../recipes.mjs';

const SOLO = 'solo';
const activityConstant = /^[A-Z]+(?:_[A-Z]+)*$/;

it('spec:procedures/S13 — activity constants, review recipes and epic lens predicate follow the registry', async () => {
  const module = await import('./activities.mjs');
  const expected = Object.fromEntries(Object.keys(ACTIVITIES).map((activity) => [activity.toUpperCase().replaceAll('-', '_'), activity]));
  const constants = Object.entries(module).filter(([name]) => activityConstant.test(name));
  assert.ok(constants.length > 0);
  for (const [name, activity] of constants) {
    assert.ok(Object.hasOwn(expected, name), name);
    assert.equal(activity, expected[name]);
  }
  assert.deepEqual(module.reviewRecipes, SLOT_RECIPES.review.filter((recipe) => recipe !== SOLO));
  assert.ok(Object.isFrozen(module.reviewRecipes));
  const slots = new Set(Object.values(ACTIVITIES).flatMap((definition) => Object.keys(definition.slots)));
  const cases = [
    ...Object.keys(ACTIVITIES).flatMap((activity) => [...slots].map((slot) => ({ activity, slot, expected: activity === EPIC && slot === REVIEW_SLOT }))),
    { activity: 'not-an-activity', slot: REVIEW_SLOT, expected: false },
    { activity: EPIC, slot: 'not-a-slot', expected: false },
  ];
  for (const { activity, slot, expected: lensReview } of cases) {
    assert.equal(module.isEpicLensReview(activity, slot), lensReview, `${activity}.${slot}`);
  }
});
