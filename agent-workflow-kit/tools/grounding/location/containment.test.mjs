import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DOTDOT_PATH, ROOT } from '../harness.test.mjs';

const PROJECT = '/project';
const CHILD = '/project/facts';
const cases = [
  ['root itself', PROJECT, PROJECT, true],
  ['child', PROJECT, CHILD, true],
  ['deep child', PROJECT, `${CHILD}/nested/leaf`, true],
  ['sibling with shared prefix', PROJECT, '/project-other/facts', false],
  ['two leading dots in a name', PROJECT, `${PROJECT}/${DOTDOT_PATH}`, true],
  ['parent', PROJECT, ROOT, false],
  ['filesystem root contains its files', ROOT, CHILD, true],
];

describe('spec:grounding/S18 containment by path segment', () => {
  for (const [name, root, path, expected] of cases) {
    it(name, async () => {
      const { isWithin } = await import('./containment.mjs');
      assert.equal(isWithin(root, path), expected);
    });
  }
});
