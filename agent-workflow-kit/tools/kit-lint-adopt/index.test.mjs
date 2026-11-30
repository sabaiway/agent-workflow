import assert from 'node:assert/strict';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { findReachable } from '../claim-relation.mjs';
import { GATES_INIT, readKitGraph } from './project-harness.test.mjs';

const DIRECTORY = import.meta.dirname;
const INDEX = join(DIRECTORY, 'index.mjs');

describe("spec:kit-lint-adopt/S2 the index re-exports exactly KIT_LINT_GATE_ID, KIT_LINT_TITLE, KIT_LINT_BODY, readKitLintState, probeKitLint, KIT_LINT_WHATS and KIT_LINT_BENEFITS, each the very export of its file, no kit module outside the directory imports a file of it but the index, and the index's import closure holds no module that imports gates-init.mjs", () => {
  it('exports exactly the seven names and preserves their leaf identities', async () => {
    const index = await import('./index.mjs');
    const gate = await import('./gate.mjs');
    const state = await import('./state.mjs');
    const probe = await import('./probe.mjs');
    const expected = {
      KIT_LINT_GATE_ID: gate.KIT_LINT_GATE_ID,
      KIT_LINT_TITLE: gate.KIT_LINT_TITLE,
      KIT_LINT_BODY: gate.KIT_LINT_BODY,
      readKitLintState: state.readKitLintState,
      probeKitLint: probe.probeKitLint,
      KIT_LINT_WHATS: probe.KIT_LINT_WHATS,
      KIT_LINT_BENEFITS: probe.KIT_LINT_BENEFITS,
    };
    assert.deepEqual(Object.keys(index).sort(), Object.keys(expected).sort());
    for (const [name, binding] of Object.entries(expected)) {
      assert.notEqual(binding, undefined, name);
      assert.equal(index[name], binding, name);
    }
  });

  it('the outside importers use only the index and the index reaches no gates-init importer', () => {
    const graph = readKitGraph();
    assert.ok(graph.has(INDEX), 'the index exists in the graph');
    const ownPrefix = `${DIRECTORY}/`;
    const outsideEdges = [...graph].filter(([path]) => !path.startsWith(ownPrefix)).flatMap(([path, imports]) =>
      imports.filter((dependency) => dependency.startsWith(ownPrefix)).map((dependency) => ({ path, dependency })));
    assert.ok(outsideEdges.length > 0, 'outside readers use the module');
    assert.deepEqual(outsideEdges.filter(({ dependency }) => dependency !== INDEX), []);
    const closure = findReachable(graph, [INDEX]);
    assert.ok(closure.size > 1, 'the index reaches its leaves');
    assert.deepEqual([...closure].filter((path) => (graph.get(path) ?? []).includes(GATES_INIT)), []);
    assert.ok(!closure.has(GATES_INIT));
  });
});
