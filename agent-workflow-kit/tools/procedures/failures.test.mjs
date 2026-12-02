import { it } from 'node:test';
import assert from 'node:assert/strict';

const REFUSAL = 'the probe refused its input';
const failureCases = [
  ['an error answers its message', new Error(REFUSAL), REFUSAL],
  ['an error with an empty message answers itself', new Error(''), 'Error'],
  ['a thrown string answers itself', REFUSAL, REFUSAL],
  ['a thrown undefined answers its name', undefined, 'undefined'],
  ['a thrown null answers its name', null, 'null'],
];

for (const [name, failure, text] of failureCases) {
  it(name, async () => {
    const { describeFailure } = await import('./failures.mjs');
    assert.equal(describeFailure(failure), text);
  });
}
