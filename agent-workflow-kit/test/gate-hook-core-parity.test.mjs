import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { GATES, LANES } from '../../agent-workflow-memory/references/scripts/shared/index.mjs';
import { isRefusedControlByte } from '../tools/repo-lex.mjs';
import { UNIVERSAL_READONLY_ALLOWLIST } from '../tools/velocity-profile.mjs';

describe('spec:init-project/S77 generated hook lists preserve values and frozen structure', () => {
  it('the bundled hook holds the render exactly once, the canonical paths and the frozen read-lane core alone', async () => {
    const { renderGateHookLists } = await import('../../scripts/sync-mirrors/index.mjs');
    const render = renderGateHookLists(UNIVERSAL_READONLY_ALLOWLIST, { GATES, LANES });
    const hookUrl = new URL('../references/hooks/gate-approve.mjs', import.meta.url);
    const text = readFileSync(hookUrl, 'utf8');
    assert.equal(text.split(render).length - 1, 1);
    const hook = await import(hookUrl.href);
    assert.equal(hook.GATES_REL, GATES);
    assert.equal(hook.LANES_REL, LANES);
    assert.deepEqual(hook.READ_LANE_CORE, UNIVERSAL_READONLY_ALLOWLIST);
    assert.equal(Object.isFrozen(hook.READ_LANE_CORE), true);
    const declarations = [...render.matchAll(/^export const (\w+) = /gmu)].map(([, name]) => name);
    assert.deepEqual(declarations, ['GATES_REL', 'LANES_REL', 'READ_LANE_CORE']);
    assert.deepEqual(Object.keys(hook).filter((name) => name.startsWith('RESIDUAL')), []);
  });

  it('injected paths and characters round-trip through a safe render with the list frozen', async () => {
    const { renderGateHookLists } = await import('../../scripts/sync-mirrors/index.mjs');
    const core = ['double"quote', 'back\\slash', 'line\nfeed', 'carriage\rreturn', 'back`tick', '${', String.fromCodePoint(0x01), String.fromCodePoint(0x7f)];
    const locations = { GATES: 'custom/gates"override.json', LANES: 'custom/lanes.json' };
    const before = structuredClone({ core, locations });
    const render = renderGateHookLists(core, locations);
    assert.equal(render, renderGateHookLists(core, locations));
    assert.deepEqual({ core, locations }, before);
    for (const byte of Buffer.from(render, 'utf8')) assert.equal(isRefusedControlByte(byte), false);
    assert.ok(render.includes('\\u007f'));
    const dir = mkdtempSync(join(tmpdir(), 'gate-hook-lists-'));
    try {
      const file = join(dir, 'lists.mjs');
      writeFileSync(file, render);
      const { GATES_REL, LANES_REL, READ_LANE_CORE } = await import(pathToFileURL(file).href);
      assert.deepEqual(READ_LANE_CORE, core);
      assert.equal(Object.isFrozen(READ_LANE_CORE), true);
      assert.deepEqual({ GATES: GATES_REL, LANES: LANES_REL }, locations);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
