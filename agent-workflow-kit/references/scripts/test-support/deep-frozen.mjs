import assert from 'node:assert/strict';

const OBJECT_TYPE = 'object';

export const assertDeepFrozen = (target) => {
  if (!target || typeof target !== OBJECT_TYPE) return;
  assert.ok(Object.isFrozen(target), JSON.stringify(target));
  Object.values(target).forEach(assertDeepFrozen);
};
