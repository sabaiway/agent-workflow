import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { UNIVERSAL_READONLY_ALLOWLIST } from '../../agent-workflow-kit/tools/velocity-profile.mjs';
import { GATES, LANES } from '../../agent-workflow-memory/references/scripts/shared/index.mjs';
import {
  CHECK_FLAG, DRIFTED_FACTS, FACTS_FILE, GATE_HOOK_LISTS_FAMILY, GATE_HOOK_PATH, LINE_BREAK, SERVICE_FACTS_FAMILY, TEXT_ENCODING,
  composeMarkerRefusals, describeRun, freezeTable, makeRoot, run, seedFamily,
} from './fixture.mjs';
import { renderGateHookLists } from './gate-hook-lists.mjs';
import { BRIDGE_DIRS } from './manifest.mjs';
import { planAllMirrors } from './mirrors.mjs';

const BEGIN = '// generated from agent-workflow-kit/tools/velocity-profile.mjs and agent-workflow-memory/references/scripts/shared/locations.mjs by scripts/sync-mirrors.mjs; do not edit';
const END = '// end of the generated lists';
const regionStart = Object.freeze([BEGIN, `export const GATES_REL = ${JSON.stringify(GATES)};`, `export const LANES_REL = ${JSON.stringify(LANES)};`]);
const READ_LANE_CORE_EXPORT = /^export const READ_LANE_CORE = /mu;
const renderRegion = () => {
  const region = renderGateHookLists(UNIVERSAL_READONLY_ALLOWLIST, { GATES, LANES });
  assert.deepEqual(region.split(LINE_BREAK, regionStart.length), regionStart);
  return region;
};
const rewriteHook = (rewrite) => (path, text) => writeFileSync(path, rewrite(text));
const hookRefusals = freezeTable([
  ['absent file', (path) => rmSync(path)],
  ['directory at the hook path', (path) => { rmSync(path); mkdirSync(path); }],
  ...composeMarkerRefusals({ begin: BEGIN, end: END }).map(([cell, rewrite]) => [cell, rewriteHook(rewrite)]),
]);

describe('spec:init-project/S78 gate-hook-lists sync and refusals', () => {
  it('plans gate-hook-lists immediately after service-facts', (testContext) => {
    const renderedRegion = renderRegion();
    assert.match(renderedRegion, READ_LANE_CORE_EXPORT);
    const root = makeRoot(testContext);
    seedFamily(root);
    assert.ok(readFileSync(join(root, GATE_HOOK_PATH), TEXT_ENCODING).includes(renderedRegion));
    assert.deepEqual(planAllMirrors(root).slice(0, 2).map(({ family }) => family), [SERVICE_FACTS_FAMILY, GATE_HOOK_LISTS_FAMILY]);
  });
  it('checks drift without writes, restores only the region, then checks clean', (testContext) => {
    const renderedRegion = renderRegion();
    const root = makeRoot(testContext);
    seedFamily(root);
    const path = join(root, GATE_HOOK_PATH);
    const original = readFileSync(path, TEXT_ENCODING);
    assert.equal(original.slice(original.indexOf(BEGIN), original.indexOf(END) + END.length), renderedRegion);
    const expected = original.replace(BEGIN, `// preserved above the generated lists${LINE_BREAK}${BEGIN}`);
    const driftedRegion = renderedRegion.replace(/^([ \t]*".*")(,?)$/m, '$1$2 ');
    assert.notEqual(driftedRegion, renderedRegion);
    const drifted = expected.replace(renderedRegion, () => driftedRegion);
    writeFileSync(path, drifted);
    const check = run([CHECK_FLAG], root);
    assert.equal(check.code, 1, check.errorText);
    assert.ok(check.text.split(LINE_BREAK).includes(`${GATE_HOOK_LISTS_FAMILY}: would write ${GATE_HOOK_PATH}`), check.text);
    assert.deepEqual(readFileSync(path), Buffer.from(drifted));
    const apply = run([], root);
    assert.equal(apply.code, 0, apply.errorText);
    assert.deepEqual(readFileSync(path), Buffer.from(expected));
    const clean = run([CHECK_FLAG], root);
    assert.equal(clean.code, 0, describeRun(clean));
  });
  for (const [cell, rewrite] of hookRefusals) {
    it(`refuses ${cell} in both modes before any service-facts write`, (testContext) => {
      const renderedRegion = renderRegion();
      const root = makeRoot(testContext);
      seedFamily(root);
      const path = join(root, GATE_HOOK_PATH);
      const original = readFileSync(path, TEXT_ENCODING);
      assert.ok(original.includes(renderedRegion));
      rewrite(path, original);
      const factsPath = join(root, BRIDGE_DIRS[0], FACTS_FILE);
      const driftedFacts = Buffer.from(DRIFTED_FACTS);
      writeFileSync(factsPath, driftedFacts);
      assert.throws(() => planAllMirrors(root), (error) => error.message.includes(GATE_HOOK_PATH));
      for (const argumentList of [[CHECK_FLAG], []]) {
        const refusal = run(argumentList, root);
        assert.equal(refusal.code, 1, describeRun(refusal));
        assert.ok(refusal.errorText.includes(GATE_HOOK_PATH), describeRun(refusal));
        assert.deepEqual(readFileSync(factsPath), driftedFacts);
      }
    });
  }
});
