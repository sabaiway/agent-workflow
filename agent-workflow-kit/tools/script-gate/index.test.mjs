import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';

const directoryPath = import.meta.dirname;
const ownPrefix = `${directoryPath}/`;
const indexPath = join(directoryPath, 'index.mjs');
const kitRoot = resolve(directoryPath, '../..');
const gatesInitPath = resolve(directoryPath, '../gates-init.mjs');
const indexNames = ['SCRIPT_GATE_ID', 'probeScriptGate', 'SCRIPT_GATE_WHATS', 'SCRIPT_GATE_BENEFITS'];
const sharedNames = ['passesNameScreens', 'LINT_CLASS_NAMES'];
const relativeImport = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"\n]+)['"]/g;
const gatesInitImport = /import\s*\{([^}]*)\}\s*from\s*['"]\.\.\/gates-init\.mjs['"]/g;
const fullLineComment = /^\s*\/\/.*$/gm;

const listModules = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const path = join(directory, entry.name);
  if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : listModules(path);
  return entry.isFile() && entry.name.endsWith('.mjs') ? [path] : [];
});

const readImports = (path) => [...readFileSync(path, 'utf8').matchAll(relativeImport)].map((match) => resolve(dirname(path), match[1]));

const readCode = (path) => readFileSync(path, 'utf8').replace(fullLineComment, '');

const declarationOf = (name) => new RegExp(`\\b(?:const|let|var|function)\\s+${name}\\b`);

describe('spec:script-gate/S10 the index re-exports exactly SCRIPT_GATE_ID, probeScriptGate, SCRIPT_GATE_WHATS and SCRIPT_GATE_BENEFITS, each the very export of its file; no kit module outside the directory imports a file of it but the index; read.mjs imports the name predicate and the lint class list from gates-init.mjs and defines neither, and gates-init\'s own offer uses the same predicate', () => {
  it('exports exactly the four names, each the very export of probe.mjs', async () => {
    const index = await import('./index.mjs');
    const probe = await import('./probe.mjs');
    assert.deepEqual(Object.keys(index).sort(), [...indexNames].sort());
    for (const name of indexNames) {
      assert.notEqual(probe[name], undefined, name);
      assert.equal(index[name], probe[name], name);
    }
    assert.equal(probe.SCRIPT_GATE_ID, 'script-gate');
  });

  it('is reached from outside the directory only through its index', () => {
    const edges = listModules(kitRoot).filter((path) => !path.startsWith(ownPrefix)).flatMap((path) =>
      readImports(path).filter((dependency) => dependency.startsWith(ownPrefix)).map((dependency) => ({ path, dependency })));
    assert.ok(edges.some(({ path }) => path === join(kitRoot, 'tools/recommendations.mjs')), 'the advisor imports the module');
    assert.deepEqual(edges.filter(({ dependency }) => dependency !== indexPath), []);
  });

  it('read.mjs imports the name predicate and the lint class list from gates-init.mjs and declares neither', async () => {
    const source = readCode(join(directoryPath, 'read.mjs'));
    const imported = [...source.matchAll(gatesInitImport)].flatMap((match) => match[1].split(',').map((name) => name.trim()));
    for (const name of sharedNames) {
      assert.ok(imported.includes(name), name);
      assert.doesNotMatch(source, declarationOf(name));
    }
    const { LINT_CLASS_NAMES: lintClassNames } = await import('../gates-init.mjs');
    assert.deepEqual(lintClassNames, ['lint', 'type-check', 'typecheck', 'types']);
    assert.ok(Object.isFrozen(lintClassNames));
  });

  it("gates-init.mjs exports the name predicate and its own script derivation calls it", async () => {
    const { passesNameScreens } = await import('../gates-init.mjs');
    assert.equal(typeof passesNameScreens, 'function');
    const source = readCode(gatesInitPath);
    assert.match(source, declarationOf('passesNameScreens'));
    const uses = source.replace(declarationOf('passesNameScreens'), '').replace(/export\s*\{[^}]*\}/g, '');
    assert.match(uses, /\bpassesNameScreens\b/);
  });
});
