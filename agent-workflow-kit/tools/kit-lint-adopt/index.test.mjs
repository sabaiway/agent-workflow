import { MODULE_EXTENSION, UTF8, createModuleTest, MODULE_PATHS } from './project-harness.test.mjs';
import { NODE_MODULES } from '../../references/scripts/shared/index.mjs';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { describe, it } from 'node:test';
import { findReachable } from '../claim-relation.mjs';

const moduleDirectory = import.meta.dirname;
const TEST_EXTENSION = '.test.mjs';
const INDEX_MODULE = './index.mjs';
const indexPath = join(moduleDirectory, INDEX_MODULE);
const REQUIRED_MODULES = Object.freeze(['gate.mjs', 'probe.mjs', 'project/index.mjs', 'state/index.mjs', 'command-line.mjs']);
const requiredPaths = REQUIRED_MODULES.map((path) => join(moduleDirectory, path));
const RUN_DIRECTORY = 'run';
const runDirectory = join(moduleDirectory, RUN_DIRECTORY);
const adoptPath = join(moduleDirectory, MODULE_PATHS.adopt);

const IMPORT_PATTERN = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"\n]+)['"]/g;
const KIT_ROOT_PATH = '../..';
const GATES_INIT_MODULE = '../gates-init.mjs';
const kitRoot = resolve(moduleDirectory, KIT_ROOT_PATH);
const gatesInitPath = resolve(moduleDirectory, GATES_INIT_MODULE);
const listModules = (folder) => readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
  const path = join(folder, entry.name);
  if (entry.isDirectory() && entry.name !== NODE_MODULES) return listModules(path);
  return entry.isFile() && entry.name.endsWith(MODULE_EXTENSION) && !entry.name.endsWith(TEST_EXTENSION) ? [path] : [];
});
const readImports = (path) => [...readFileSync(path, UTF8).matchAll(IMPORT_PATTERN)].map(([, specifier]) => resolve(dirname(path), specifier));

const OUTSIDE_IMPORT_REQUIRED = 'outside readers use the module';
const LEAF_IMPORT_REQUIRED = 'the index reaches its leaves';
const ENTRY_ONLY_CLOSURE_SIZE = 1;
const readKitGraph = () => new Map(listModules(kitRoot).map((path) => [path, readImports(path)]));

const findClosure = (graph, entry) => {
  assert.ok(graph.has(entry), `${entry} is a kit module`);
  return findReachable(graph, [entry]);
};

describe('spec:kit-lint-adopt/S2 index door and closure', () => {
  it('exports exactly the seven names and preserves their leaf identities', createModuleTest(() => import('./index.mjs'))(async (index) => {
    const gate = await import('./gate.mjs');
    const state = await import('./state/index.mjs');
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
  }));

  it('the outside importers use only the index and the index reaches no gates-init importer', () => {
    const graph = readKitGraph();
    const ownPrefix = `${moduleDirectory}${sep}`;
    const outsideEdges = [...graph].filter(([path]) => !path.startsWith(ownPrefix)).flatMap(([path, imports]) =>
      imports.filter((dependency) => dependency.startsWith(ownPrefix)).map((dependency) => ({ path, dependency })));
    assert.ok(outsideEdges.length, OUTSIDE_IMPORT_REQUIRED);
    assert.deepEqual(outsideEdges.filter(({ dependency }) => dependency !== indexPath), []);
    const closure = findClosure(graph, indexPath);
    assert.ok(closure.size > ENTRY_ONLY_CLOSURE_SIZE, LEAF_IMPORT_REQUIRED);
    assert.ok(!closure.has(gatesInitPath), `index closure reaches ${gatesInitPath}`);
    assert.ok(!closure.has(adoptPath));
    assert.deepEqual([...closure].filter((path) => path.startsWith(`${runDirectory}${sep}`)), []);
    for (const path of requiredPaths) assert.ok(closure.has(path), `index closure lacks ${path}`);
  });
});
