import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY, PERMISSION_CODE } from './harness.test.mjs';

const FAILURE_MESSAGE = 'the read failed';
const cases = [
  ['code with a message', Object.assign(new Error(FAILURE_MESSAGE), { code: PERMISSION_CODE }), PERMISSION_CODE],
  ['code with an empty message', Object.assign(new Error(EMPTY), { code: PERMISSION_CODE }), PERMISSION_CODE],
  ['message without a code', new Error(FAILURE_MESSAGE), FAILURE_MESSAGE],
];

describe('spec:grounding/S20 — a failure answers its code or its message', () => {
  for (const [name, failure, expected] of cases) {
    it(name, async () => {
      const { describeFailureCode } = await import('./failures.mjs');
      assert.equal(describeFailureCode(failure), expected);
    });
  }
});
