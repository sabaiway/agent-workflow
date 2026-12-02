import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, dirname, relative, join, isAbsolute } from 'node:path';
import typescript from 'typescript';
import { LINE_END, SUCCESS, buildProject, kitRoot, listModuleSources } from './harness.test.mjs';

const moduleRoot = import.meta.dirname;
const canonRoot = resolve(moduleRoot, '../procedures-canon');
const DOOR = 'index.mjs';
const CLI = 'cli.mjs';
const MAIN = 'main.mjs';
const IMPORT_COMPLETED = 'import completed';
const relativeSpecifier = /^\.{1,2}\//;
const START_FILE = 'start.mjs';
const LAST_FILE = 'last.mjs';
const TERMINAL_SOURCE = 'export const terminal = true;';
const projectRulesPattern = /^tools\/project-rules\//;
const canonForbidden = /^tools\/(?:recipes\.mjs$|orchestration-config\.mjs$|procedures\/)/;
const readerDefinition = /\b(?:const|let|var|function)\s+(?:extractSection|readProceduresCanon)\b/;

const isStaticEdge = (node) => (typescript.isImportDeclaration(node) || typescript.isExportDeclaration(node)) && node.moduleSpecifier !== undefined;
const isImportCall = (node) => typescript.isCallExpression(node) && node.expression.kind === typescript.SyntaxKind.ImportKeyword;
const listSyntaxNodes = (path) => {
  const syntaxTree = typescript.createSourceFile(path, readFileSync(path, 'utf8'), typescript.ScriptTarget.Latest);
  assert.deepEqual(syntaxTree.parseDiagnostics.map(({ messageText }) => messageText), [], `parse error in ${path}`);
  const nodes = [syntaxTree];
  for (const node of nodes) typescript.forEachChild(node, (child) => { nodes.push(child); });
  return nodes;
};
const readSpecifiers = (path, staticOnly) => {
  const nodes = listSyntaxNodes(path);
  const operands = [
    ...nodes.filter(isStaticEdge).map((node) => node.moduleSpecifier),
    ...(staticOnly ? [] : nodes.filter(isImportCall).map((node) => node.arguments[0])),
  ];
  return operands.map((operand) => {
    assert.ok(operand && typescript.isStringLiteralLike(operand), `non-literal import in ${path}`);
    return operand.text;
  });
};

const walkClosure = (entries, { root, staticOnly = false }) => {
  const closure = new Set(entries);
  for (const path of closure) {
    const dependencies = readSpecifiers(path, staticOnly).filter((specifier) => relativeSpecifier.test(specifier)).map((specifier) => resolve(dirname(path), specifier));
    const inPackageDependencies = dependencies.filter((dependency) => !relative(root, dependency).startsWith('..') && !isAbsolute(relative(root, dependency)));
    for (const dependency of inPackageDependencies) closure.add(dependency);
  }
  return closure;
};

it('spec:procedures/S1 — the door exports exactly the public names and importing it has no effect', async (testContext) => {
  const module = await import('./index.mjs');
  assert.deepEqual(Object.keys(module).sort(), ['FLOW_ARMED_HALVES_HEADER', 'kitToolPaths', 'runProcedures']);
  const { workingDirectory } = buildProject(testContext);
  const before = readdirSync(workingDirectory, { recursive: true }).sort();
  const command = `await import(${JSON.stringify(new URL('./index.mjs', import.meta.url).href)}); console.log(${JSON.stringify(IMPORT_COMPLETED)})`;
  const child = spawnSync(process.execPath, ['--input-type=module', '--eval', command], {
    cwd: workingDirectory, env: { HOME: workingDirectory, XDG_CONFIG_HOME: workingDirectory }, encoding: 'utf8',
  });
  assert.ifError(child.error);
  assert.equal(child.status, SUCCESS, child.stderr);
  assert.equal(child.stdout, `${IMPORT_COMPLETED}${LINE_END}`);
  assert.equal(child.stderr, '');
  assert.deepEqual(readdirSync(workingDirectory, { recursive: true }).sort(), before);
});

it('spec:procedures/S9 — both modules have a read-only closure and the canon is a leaf', () => {
  const proceduresFiles = listModuleSources(moduleRoot);
  const canonFiles = listModuleSources(canonRoot);
  const entries = [...proceduresFiles, ...canonFiles];
  for (const path of [join(moduleRoot, DOOR), join(moduleRoot, CLI), join(canonRoot, DOOR)]) {
    assert.ok(entries.includes(path), `missing entry: ${path}`);
  }
  const closure = walkClosure(entries, { root: kitRoot });
  assert.ok(closure.size > entries.length);
  for (const path of closure) assert.doesNotMatch(relative(kitRoot, path), projectRulesPattern);
  for (const path of walkClosure([join(canonRoot, DOOR)], { root: kitRoot })) {
    assert.doesNotMatch(relative(kitRoot, path), canonForbidden);
  }
  const staticClosure = walkClosure([join(moduleRoot, MAIN)], { root: kitRoot, staticOnly: true });
  assert.ok(staticClosure.has(join(canonRoot, DOOR)));
  for (const path of proceduresFiles) assert.doesNotMatch(readFileSync(path, 'utf8'), readerDefinition, path);
});

const edges = [
  ['tools/start.mjs', "import('../outside/bridge.mjs');"],
  ['outside/bridge.mjs', "export { edge } from './middle.mjs';"],
  ['outside/middle.mjs', 'export const edge = () => import(`./end.mjs`);'],
  ['outside/end.mjs', 'import { terminal } from "./last.mjs";'],
  ['outside/last.mjs', TERMINAL_SOURCE],
];

const followedEdges = [
  ['a comment between import and its call', "import/* edge */('./last.mjs');"],
  ['a comment before the specifier', "import(/* edge */ './last.mjs');"],
  ['a comment after the specifier', "import('./last.mjs' /* edge */);"],
  ['comments in a static import', "import { terminal } /* edge */ from /* edge */ './last.mjs';"],
  ['a comment in a re-export', "export { terminal } from // edge\n './last.mjs';"],
  ['a call in a template expression', "const text = `${await import('./last.mjs')}`;"],
  ['a call after a regular expression holding a quote', "const quote = /['\"]/; import('./last.mjs');"],
  ['a static import after a regular expression holding a quote', "const quote = /['\"]/; import './last.mjs';"],
  ['a static import between strings that look like its parts', "const marker = \"from \"; import './last.mjs'; const end = \"\";"],
  ['an escaped specifier', "import '\\x2e/last.mjs';"],
];
for (const [name, source] of followedEdges) {
  it(`the closure walk follows ${name}`, (testContext) => {
    const { workingDirectory } = buildProject(testContext);
    const start = join(workingDirectory, START_FILE);
    const last = join(workingDirectory, LAST_FILE);
    writeFileSync(start, source);
    writeFileSync(last, TERMINAL_SOURCE);
    assert.deepEqual(walkClosure([start], { root: workingDirectory }), new Set([start, last]));
  });
}

const nonLiteralMessage = /non-literal import in .*start\.mjs/;
const refusedSources = [
  ['a variable specifier', 'import(variable);', nonLiteralMessage],
  ['an interpolated specifier', 'import(`./${variable}.mjs`);', nonLiteralMessage],
  ['a concatenated specifier', 'import("./" + variable);', nonLiteralMessage],
  ['a variable specifier on a template line that starts like a comment', 'const text = `\n// ${await import(variable)}`;', nonLiteralMessage],
  ['a source that does not parse', 'import { from;', /parse error in .*start\.mjs/],
];
for (const [name, source, message] of refusedSources) {
  it(`the closure walk refuses ${name}`, (testContext) => {
    const { workingDirectory } = buildProject(testContext);
    const start = join(workingDirectory, START_FILE);
    writeFileSync(start, source);
    assert.throws(() => walkClosure([start], { root: workingDirectory }), { message });
  });
}

it('the closure walk follows a transitive dynamic edge outside tools', (testContext) => {
  const { workingDirectory } = buildProject(testContext);
  for (const [name, source] of edges) {
    const path = join(workingDirectory, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, source);
  }
  const [[start]] = edges;
  const closure = walkClosure([join(workingDirectory, start)], { root: workingDirectory });
  assert.deepEqual(closure, new Set(edges.map(([name]) => join(workingDirectory, name))));
});
