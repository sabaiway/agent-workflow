import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { describe, it } from 'node:test';
import { CLAUDE_DIR, DOCS, GIT_DIR, NODE_MODULES, PACKAGE_JSON, SCRIPTS } from '../../agent-workflow-kit/references/scripts/shared/index.mjs';
import { stripGitLocationEnv } from '../../agent-workflow-kit/tools/git-env.mjs';
import { listGitNamedPaths } from '../../agent-workflow-kit/tools/tracked-tree-census.mjs';
import { LINE_FEED, TEXT_ENCODING, TEXT_TYPE } from './process-text/index.mjs';

const REPOSITORY_PARENT = '../..';
const MEMORY_DIRECTORY = 'agent-workflow-memory';
const KIT_DIRECTORY = 'agent-workflow-kit';
const ENGINE_DIRECTORY = 'agent-workflow-engine';
const REFERENCE_SCRIPTS = 'references/scripts';
const MEMORY_TREE = `${MEMORY_DIRECTORY}/${REFERENCE_SCRIPTS}`;
const KIT_TREE = `${KIT_DIRECTORY}/${REFERENCE_SCRIPTS}`;
const SCAN_ROOTS = Object.freeze([KIT_DIRECTORY, MEMORY_DIRECTORY, ENGINE_DIRECTORY, SCRIPTS]);
const SKIPPED_DIRECTORIES = Object.freeze([NODE_MODULES, GIT_DIR, CLAUDE_DIR, DOCS]);
const MODULE_EXTENSION = '.mjs';
const PACKED_EXTENSIONS = Object.freeze([MODULE_EXTENSION, '.js', '.cjs']);
const SPECIFIER_PATTERNS = Object.freeze([
  /\b(?:import|export)\s[^'"`;]*?\bfrom\s*(['"])([^'"\n]+)\1/g,
  /\bimport\s*(['"])([^'"\n]+)\1/g,
  /\bimport\s*\(\s*(['"])([^'"\n]+)\1\s*[,)]/g,
  /\brequire\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g,
]);
const SPECIFIER_CAPTURE = 2;
const CURRENT_DIRECTORY = '.';
const CURRENT_DIRECTORY_PREFIX = `${CURRENT_DIRECTORY}/`;
const PARENT_DIRECTORY_PREFIX = `${CURRENT_DIRECTORY}${CURRENT_DIRECTORY_PREFIX}`;
const INDEX_FILE = 'index.mjs';
const SUPPORT_DIRECTORY = 'test-support';
const TOP_LEVEL_DEPTH = 1;
const MODULE_FILE_DEPTH = 2;
const NO_ENTRIES = 0;
const INDEX_REASON = 'not a module index';
const SUPPORT_REASON = 'imports test-support/';
const WORKSPACES_VALUE_REFUSAL = 'workspaces must be a non-empty array';
const WORKSPACE_ENTRY_LABEL = 'workspaces entry';
const WORKSPACE_ENTRY_TYPE_REFUSAL = 'must be a string';
const ROOT_WORKSPACE_REFUSAL = 'names the repository root';
const DUPLICATE_WORKSPACE_REFUSAL = 'names a duplicate workspace directory';
const LINKED_WORKSPACE_REFUSAL = 'names a link, not the workspace directory itself';
const MISSING_MANIFEST_REFUSAL = `has no directory with ${PACKAGE_JSON}`;
const SCAN_VACUITY = 'no scanned file outside the trees imports into either tree';
const PACK_VACUITY = 'no packed file outside a tree imports into it';
const MISSING_FILE_TEXT = 'no file text for';
const ARCHIVE_SOURCE = 'archives/archive-decisions.mjs';
const ARCHIVE_PAIR = Object.freeze([ARCHIVE_SOURCE, 'archives/archive-decisions.test.mjs']);

const repositoryRoot = resolve(import.meta.dirname, REPOSITORY_PARENT);
const locateTrees = (root) => [join(root, MEMORY_TREE), join(root, KIT_TREE)];
const isInsideDirectory = (filePath, directory) => filePath.startsWith(directory + sep);

const selectScannedPaths = (listedPaths, { root, trees, isRegularFile }) =>
  listedPaths.map((listedPath) => join(root, listedPath)).filter((path) => {
    const segments = relative(root, path).split(sep);
    const [scanRoot] = segments;
    return SCAN_ROOTS.includes(scanRoot)
      && !segments.some((segment) => SKIPPED_DIRECTORIES.includes(segment))
      && !trees.some((tree) => isInsideDirectory(path, tree))
      && path.endsWith(MODULE_EXTENSION)
      && isRegularFile(path);
  });

const spawnWithoutGitLocation = (...spawnArguments) => {
  const [command, commandArguments, options] = spawnArguments;
  return spawnSync(command, commandArguments, { ...options, env: stripGitLocationEnv(process.env) });
};
const isRegularFile = (path) => lstatSync(path, { throwIfNoEntry: false })?.isFile() === true;
const listCheckoutModules = (root, trees) => {
  const listedPaths = listGitNamedPaths(root, { untracked: true, spawn: spawnWithoutGitLocation })
    .map((listedPath) => listedPath.toString(TEXT_ENCODING));
  return selectScannedPaths(listedPaths, { root, trees, isRegularFile });
};

const resolveWorkspaceDirectories = (root, { workspaces, holdsPackageManifest, readRealPath }) => {
  if (!Array.isArray(workspaces) || workspaces.length === NO_ENTRIES) {
    throw new Error(`${WORKSPACES_VALUE_REFUSAL}: ${JSON.stringify(workspaces)}`);
  }
  const realRoot = readRealPath(root);
  const seenRealDirectories = new Set();
  return Array.from(workspaces, (entry) => {
    const label = `${WORKSPACE_ENTRY_LABEL} ${JSON.stringify(entry)}`;
    if (typeof entry !== TEXT_TYPE) throw new Error(`${label} ${WORKSPACE_ENTRY_TYPE_REFUSAL}`);
    const directory = resolve(root, entry);
    if (!holdsPackageManifest(directory)) throw new Error(`${label} ${MISSING_MANIFEST_REFUSAL}: ${directory}`);
    const realDirectory = readRealPath(directory);
    if (relative(realRoot, realDirectory) !== relative(root, directory)) throw new Error(`${label} ${LINKED_WORKSPACE_REFUSAL}`);
    if (realDirectory === realRoot) throw new Error(`${label} ${ROOT_WORKSPACE_REFUSAL}`);
    if (seenRealDirectories.has(realDirectory)) throw new Error(`${label} ${DUPLICATE_WORKSPACE_REFUSAL} ${realDirectory}`);
    seenRealDirectories.add(realDirectory);
    return directory;
  });
};

const selectPackedPaths = (listings) => new Set(listings.flatMap(([directory, paths]) =>
  paths.filter((path) => PACKED_EXTENSIONS.includes(extname(path))).map((path) => resolve(directory, path))));

const collectJudgmentPaths = (scannedPaths, packedPaths) => [...new Set([...scannedPaths, ...packedPaths])];

const isRelativeSpecifier = (specifier) =>
  specifier.startsWith(CURRENT_DIRECTORY_PREFIX) || specifier.startsWith(PARENT_DIRECTORY_PREFIX);

const readTreeImports = (filePath, { trees, fileTexts }) => {
  const sourceText = fileTexts[filePath];
  if (sourceText === undefined) throw new Error(`${MISSING_FILE_TEXT} ${filePath}`);
  const specifiers = new Set(SPECIFIER_PATTERNS.flatMap((pattern) =>
    Array.from(sourceText.matchAll(pattern), (match) => match[SPECIFIER_CAPTURE])));
  return [...specifiers].flatMap((specifier) => {
    if (!isRelativeSpecifier(specifier)) return [];
    const target = resolve(dirname(filePath), specifier);
    const tree = trees.find((treePath) => isInsideDirectory(target, treePath));
    if (!tree) return [];
    return [{ filePath, specifier, target, tree, fromOutsideTree: !isInsideDirectory(filePath, tree) }];
  });
};

const namesTreeDoor = ({ tree, target }) => {
  const segments = relative(tree, target).split(sep);
  const [, moduleFile] = segments;
  return segments.length === TOP_LEVEL_DEPTH || (segments.length === MODULE_FILE_DEPTH && moduleFile === INDEX_FILE);
};

const reachesTestSupportFromOutside = ({ filePath, target, tree }) => {
  const supportDirectory = join(tree, SUPPORT_DIRECTORY);
  return isInsideDirectory(target, supportDirectory) && !isInsideDirectory(filePath, supportDirectory);
};

const formatOffender = (root, { filePath, specifier, reason }) => `${relative(root, filePath)} -> ${specifier} (${reason})`;

const findOffenders = ({ root, scannedPaths, packedPaths, fileTexts }) => {
  const trees = locateTrees(root);
  const treeImports = collectJudgmentPaths(scannedPaths, packedPaths)
    .flatMap((filePath) => readTreeImports(filePath, { trees, fileTexts }));
  const crossings = treeImports.filter(({ fromOutsideTree }) => fromOutsideTree);
  const scannedPathSet = new Set(scannedPaths);
  if (!crossings.some(({ filePath }) => scannedPathSet.has(filePath))) throw new Error(SCAN_VACUITY);
  if (!crossings.some(({ filePath }) => packedPaths.has(filePath))) throw new Error(PACK_VACUITY);
  return treeImports.flatMap((treeImport) => {
    const { filePath, specifier, fromOutsideTree } = treeImport;
    const offenses = [];
    if (fromOutsideTree && !namesTreeDoor(treeImport)) offenses.push(INDEX_REASON);
    if (packedPaths.has(filePath) && reachesTestSupportFromOutside(treeImport)) offenses.push(SUPPORT_REASON);
    return offenses.map((reason) => formatOffender(root, { filePath, specifier, reason }));
  });
};

const FIXTURE_ROOT = '/fixture/script-family';
const WORKSPACES = Object.freeze([KIT_DIRECTORY, MEMORY_DIRECTORY]);
const EMPTY_WORKSPACES = Object.freeze([]);
const MISSING_WORKSPACE = 'missing-package';
const NON_STRING_WORKSPACE = 42;
const KIT_ALIAS = `${CURRENT_DIRECTORY_PREFIX}${KIT_DIRECTORY}`;
const DOOR_IMPORTER = 'tools/check.mjs';
const PACKED_INNER_IMPORTER = 'tools/inner.cjs';
const ROOT_TOOL_IMPORTER = 'root-tool.mjs';
const PACKED_TOOL = 'tools/runtime.mjs';
const PACKED_BRIDGE_TEST = 'bridges/example-bridge/bin/bridge.test.mjs';
const PACKED_JAVASCRIPT = 'tools/listing.js';
const SECOND_WORKSPACE_IMPORTER = 'scripts/consumer.cjs';
const PACKED_REQUIRE_IMPORTER = 'tools/legacy.cjs';
const SPACED_IMPORT_IMPORTER = `${SCRIPTS}/testing/spaced.mjs`;
const LINKED_WORKSPACE = 'kit-link';
const IN_TREE_IMPORTER = `${REFERENCE_SCRIPTS}/archives/helper.mjs`;
const IN_TREE_LOCAL_IMPORTER = `${REFERENCE_SCRIPTS}/archives/local.mjs`;
const SUPPORT_SIBLING_IMPORTER = `${REFERENCE_SCRIPTS}/${SUPPORT_DIRECTORY}/local.mjs`;
const UNPACKED_INNER_IMPORTER = `${SCRIPTS}/testing/direct.mjs`;
const UNPACKED_SUPPORT_IMPORTER = `${SCRIPTS}/testing/helper.mjs`;
const TOP_LEVEL_IMPORTER = `${SCRIPTS}/testing/command.mjs`;
const PACKED_TEXT = 'tools/example.txt';
const NON_CROSSING_IMPORTER = `${SCRIPTS}/testing/local.mjs`;
const MODULE_DOOR = `${KIT_TREE}/shared/${INDEX_FILE}`;
const SUPPORT_DOOR = `${KIT_TREE}/${SUPPORT_DIRECTORY}/${INDEX_FILE}`;
const MEMORY_SUPPORT_DOOR = `${MEMORY_TREE}/${SUPPORT_DIRECTORY}/${INDEX_FILE}`;
const INNER_FILE = `${MEMORY_TREE}/${ARCHIVE_SOURCE}`;
const KIT_INNER_FILE = `${KIT_TREE}/${ARCHIVE_SOURCE}`;
const SUPPORT_SIBLING = `${KIT_TREE}/${SUPPORT_DIRECTORY}/fixture-files.mjs`;
const TOP_LEVEL_FILE = `${MEMORY_TREE}/run.mjs`;
const STANDALONE_IMPORT = "import 'node:path';";
const LISTED_MODULE = `${SCRIPTS}/testing/listed.mjs`;
const GONE_MODULE = `${SCRIPTS}/testing/gone.mjs`;
const LINKED_MODULE = `${SCRIPTS}/testing/linked.mjs`;
const SKIPPED_DIRECTORY_MODULE = `${KIT_DIRECTORY}/${DOCS}/example.mjs`;
const OUTSIDE_ROOT_MODULE = '.github/example.mjs';
const LISTED_TEXT = `${SCRIPTS}/testing/listed.txt`;

const renderSideEffectImport = (specifier) => `import ${JSON.stringify(specifier)};`;
const renderReexport = (specifier) => `export * from ${JSON.stringify(specifier)};`;
const renderDynamicImport = (specifier) => `import(${JSON.stringify(specifier)});`;
const renderSpacedDynamicImport = (specifier) => `import (${JSON.stringify(specifier)});`;
const renderRequire = (specifier) => `require(${JSON.stringify(specifier)});`;

const makeImportFixture = ({ importer, target, renderSource = renderSideEffectImport }) => {
  const filePath = join(FIXTURE_ROOT, importer);
  const targetPath = relative(dirname(filePath), join(FIXTURE_ROOT, target));
  const specifier = targetPath.startsWith(PARENT_DIRECTORY_PREFIX) ? targetPath : CURRENT_DIRECTORY_PREFIX + targetPath;
  return Object.freeze({ filePath, specifier, sourceText: renderSource(specifier) });
};

const doorImport = makeImportFixture({ importer: join(KIT_DIRECTORY, DOOR_IMPORTER), target: MODULE_DOOR });
const packedInnerImport = makeImportFixture({ importer: join(KIT_DIRECTORY, PACKED_INNER_IMPORTER), target: INNER_FILE, renderSource: renderDynamicImport });
const rootToolImport = makeImportFixture({ importer: join(KIT_DIRECTORY, ROOT_TOOL_IMPORTER), target: KIT_INNER_FILE });
const unpackedInnerImport = makeImportFixture({ importer: UNPACKED_INNER_IMPORTER, target: INNER_FILE, renderSource: renderReexport });
const packedToolImport = makeImportFixture({ importer: join(KIT_DIRECTORY, PACKED_TOOL), target: SUPPORT_DOOR });
const bridgeImport = makeImportFixture({ importer: join(KIT_DIRECTORY, PACKED_BRIDGE_TEST), target: SUPPORT_DOOR });
const javascriptImport = makeImportFixture({ importer: join(KIT_DIRECTORY, PACKED_JAVASCRIPT), target: SUPPORT_DOOR });
const secondWorkspaceImport = makeImportFixture({ importer: join(MEMORY_DIRECTORY, SECOND_WORKSPACE_IMPORTER), target: MEMORY_SUPPORT_DOOR });
const inTreeImport = makeImportFixture({ importer: join(KIT_DIRECTORY, IN_TREE_IMPORTER), target: SUPPORT_DOOR });
const inTreeLocalImport = makeImportFixture({ importer: join(KIT_DIRECTORY, IN_TREE_LOCAL_IMPORTER), target: KIT_INNER_FILE });
const supportSiblingImport = makeImportFixture({ importer: join(KIT_DIRECTORY, SUPPORT_SIBLING_IMPORTER), target: SUPPORT_SIBLING });
const unpackedSupportImport = makeImportFixture({ importer: UNPACKED_SUPPORT_IMPORTER, target: SUPPORT_DOOR });
const topLevelImport = makeImportFixture({ importer: TOP_LEVEL_IMPORTER, target: TOP_LEVEL_FILE });
const textImport = makeImportFixture({ importer: join(KIT_DIRECTORY, PACKED_TEXT), target: SUPPORT_DOOR });
const requireImport = makeImportFixture({ importer: join(KIT_DIRECTORY, PACKED_REQUIRE_IMPORTER), target: SUPPORT_DOOR, renderSource: renderRequire });
const spacedImport = makeImportFixture({ importer: SPACED_IMPORT_IMPORTER, target: INNER_FILE, renderSource: renderSpacedDynamicImport });
const nonCrossingPath = join(FIXTURE_ROOT, NON_CROSSING_IMPORTER);
const fixtureTexts = Object.freeze(Object.fromEntries([
  ...[doorImport, packedInnerImport, rootToolImport, unpackedInnerImport, packedToolImport, bridgeImport, javascriptImport,
    secondWorkspaceImport, inTreeImport, inTreeLocalImport, supportSiblingImport, unpackedSupportImport, topLevelImport,
    textImport, requireImport, spacedImport].map(({ filePath, sourceText }) => [filePath, sourceText]),
  [nonCrossingPath, STANDALONE_IMPORT],
]));

const fixtureKitDirectory = join(FIXTURE_ROOT, KIT_DIRECTORY);
const fixtureMemoryDirectory = join(FIXTURE_ROOT, MEMORY_DIRECTORY);
const fixtureLinkedDirectory = join(FIXTURE_ROOT, LINKED_WORKSPACE);
const fixtureManifestDirectories = Object.freeze([FIXTURE_ROOT, fixtureKitDirectory, fixtureMemoryDirectory, fixtureLinkedDirectory]);
const holdsFixtureManifest = (directory) => fixtureManifestDirectories.includes(directory);
const readFixtureRealPath = (directory) => (directory === fixtureLinkedDirectory ? fixtureKitDirectory : directory);

const judgeFixture = ({ scanned = [doorImport.filePath], workspaces = WORKSPACES, kitPaths = [DOOR_IMPORTER], memoryPaths = [] }) => {
  const directories = resolveWorkspaceDirectories(FIXTURE_ROOT, {
    workspaces, holdsPackageManifest: holdsFixtureManifest, readRealPath: readFixtureRealPath,
  });
  const listings = { [fixtureKitDirectory]: kitPaths, [fixtureMemoryDirectory]: memoryPaths };
  const packedPaths = selectPackedPaths(directories.map((directory) => [directory, listings[directory]]));
  return findOffenders({ root: FIXTURE_ROOT, scannedPaths: scanned, packedPaths, fileTexts: fixtureTexts });
};

const OFFENDER_LIST_KIND = 'offenders';
const REFUSAL = 'refusal';
const expectOffender = (fixture, reason) => ({
  kind: OFFENDER_LIST_KIND,
  offenders: [formatOffender(FIXTURE_ROOT, { ...fixture, reason })],
});
const expectRefusal = (...fragments) => ({ kind: REFUSAL, fragments });
const NO_OFFENDER_EXPECTATION = Object.freeze({ kind: OFFENDER_LIST_KIND, offenders: Object.freeze([]) });

const judgmentCases = [
  {
    name: 'a packed file reaching past a module index is an offender',
    input: { kitPaths: [DOOR_IMPORTER, PACKED_INNER_IMPORTER] },
    expected: expectOffender(packedInnerImport, INDEX_REASON),
  },
  {
    name: 'a packed workspace-root file reaching past a module index with ./ is an offender',
    input: { kitPaths: [DOOR_IMPORTER, ROOT_TOOL_IMPORTER] },
    expected: expectOffender(rootToolImport, INDEX_REASON),
  },
  {
    name: 'an unpacked file reaching past a module index is an offender',
    input: { scanned: [doorImport.filePath, unpackedInnerImport.filePath] },
    expected: expectOffender(unpackedInnerImport, INDEX_REASON),
  },
  {
    name: 'an import through the module index is allowed',
    input: {},
    expected: NO_OFFENDER_EXPECTATION,
  },
  {
    name: 'an import of a top-level tree file is allowed',
    input: { scanned: [doorImport.filePath, topLevelImport.filePath] },
    expected: NO_OFFENDER_EXPECTATION,
  },
  {
    name: 'a packed kit tool importing test-support is an offender',
    input: { scanned: [doorImport.filePath, packedToolImport.filePath], kitPaths: [DOOR_IMPORTER, PACKED_TOOL] },
    expected: expectOffender(packedToolImport, SUPPORT_REASON),
  },
  {
    name: "a packed file inside a tree importing that tree's test-support is an offender",
    input: { kitPaths: [DOOR_IMPORTER, IN_TREE_IMPORTER] },
    expected: expectOffender(inTreeImport, SUPPORT_REASON),
  },
  {
    name: 'a packed test-support file may import a sibling in its own module',
    input: { kitPaths: [DOOR_IMPORTER, SUPPORT_SIBLING_IMPORTER] },
    expected: NO_OFFENDER_EXPECTATION,
  },
  {
    name: 'a packed bridge test file importing test-support is an offender',
    input: { scanned: [doorImport.filePath, bridgeImport.filePath], kitPaths: [DOOR_IMPORTER, PACKED_BRIDGE_TEST] },
    expected: expectOffender(bridgeImport, SUPPORT_REASON),
  },
  {
    name: 'a packed .js file importing test-support is an offender',
    input: { kitPaths: [DOOR_IMPORTER, PACKED_JAVASCRIPT] },
    expected: expectOffender(javascriptImport, SUPPORT_REASON),
  },
  {
    name: 'a packed .cjs file requiring test-support is an offender',
    input: { kitPaths: [DOOR_IMPORTER, PACKED_REQUIRE_IMPORTER] },
    expected: expectOffender(requireImport, SUPPORT_REASON),
  },
  {
    name: 'a spaced dynamic import past a module index is an offender',
    input: { scanned: [doorImport.filePath, spacedImport.filePath] },
    expected: expectOffender(spacedImport, INDEX_REASON),
  },
  {
    name: 'an unpacked scripts/testing module may import test-support',
    input: { scanned: [doorImport.filePath, unpackedSupportImport.filePath] },
    expected: NO_OFFENDER_EXPECTATION,
  },
  {
    name: 'workspace paths resolve from the repository root and pack paths from the workspace',
    input: { workspaces: [KIT_ALIAS, MEMORY_DIRECTORY], kitPaths: [DOOR_IMPORTER, PACKED_TOOL] },
    expected: expectOffender(packedToolImport, SUPPORT_REASON),
  },
  {
    name: 'an offender present only in the second workspace is found',
    input: { memoryPaths: [SECOND_WORKSPACE_IMPORTER] },
    expected: expectOffender(secondWorkspaceImport, SUPPORT_REASON),
  },
  {
    name: 'a workspaces value that is not an array is refused',
    input: { workspaces: KIT_DIRECTORY },
    expected: expectRefusal(WORKSPACES_VALUE_REFUSAL, JSON.stringify(KIT_DIRECTORY)),
  },
  {
    name: 'an empty workspaces array is refused',
    input: { workspaces: EMPTY_WORKSPACES },
    expected: expectRefusal(WORKSPACES_VALUE_REFUSAL, JSON.stringify(EMPTY_WORKSPACES)),
  },
  {
    name: 'a non-string workspace entry is refused by value',
    input: { workspaces: [KIT_DIRECTORY, NON_STRING_WORKSPACE] },
    expected: expectRefusal(WORKSPACE_ENTRY_LABEL, JSON.stringify(NON_STRING_WORKSPACE), WORKSPACE_ENTRY_TYPE_REFUSAL),
  },
  {
    name: 'a workspace entry without package.json is refused by name',
    input: { workspaces: [KIT_DIRECTORY, MISSING_WORKSPACE] },
    expected: expectRefusal(WORKSPACE_ENTRY_LABEL, JSON.stringify(MISSING_WORKSPACE), MISSING_MANIFEST_REFUSAL),
  },
  {
    name: 'two spellings of the same workspace directory are refused',
    input: { workspaces: [KIT_DIRECTORY, KIT_ALIAS] },
    expected: expectRefusal(WORKSPACE_ENTRY_LABEL, JSON.stringify(KIT_ALIAS), DUPLICATE_WORKSPACE_REFUSAL),
  },
  {
    name: 'a workspace named only through a link is refused by name',
    input: { workspaces: [LINKED_WORKSPACE, MEMORY_DIRECTORY] },
    expected: expectRefusal(WORKSPACE_ENTRY_LABEL, JSON.stringify(LINKED_WORKSPACE), LINKED_WORKSPACE_REFUSAL),
  },
  {
    name: 'a workspace entry naming the repository root is refused',
    input: { workspaces: [KIT_DIRECTORY, CURRENT_DIRECTORY] },
    expected: expectRefusal(WORKSPACE_ENTRY_LABEL, JSON.stringify(CURRENT_DIRECTORY), ROOT_WORKSPACE_REFUSAL),
  },
  {
    name: 'a scan with no outside crossing is refused even when a packed path crosses',
    input: { scanned: [nonCrossingPath] },
    expected: expectRefusal(SCAN_VACUITY),
  },
  {
    name: 'combined listings with only an in-tree import and an unselected text file are refused',
    input: { kitPaths: [IN_TREE_LOCAL_IMPORTER, PACKED_TEXT] },
    expected: expectRefusal(PACK_VACUITY),
  },
  {
    name: 'a crossing from only one workspace into only one tree is enough for the combined listings',
    input: { kitPaths: [DOOR_IMPORTER, IN_TREE_LOCAL_IMPORTER, PACKED_TEXT], memoryPaths: [] },
    expected: NO_OFFENDER_EXPECTATION,
  },
];

const holdsRealManifest = (directory) =>
  statSync(directory, { throwIfNoEntry: false })?.isDirectory() === true
  && statSync(join(directory, PACKAGE_JSON), { throwIfNoEntry: false })?.isFile() === true;

it('the memory canon keeps both files of the archive-decisions enforcement pair', () => {
  for (const path of ARCHIVE_PAIR) {
    assert.ok(statSync(join(repositoryRoot, MEMORY_TREE, path), { throwIfNoEntry: false })?.isFile(), `${MEMORY_TREE}/${path}`);
  }
});

describe('spec:script-family/S11 index imports and packed dependencies of the reference script trees', () => {
  for (const { name, input, expected } of judgmentCases) {
    it(name, () => {
      if (expected.kind === REFUSAL) {
        assert.throws(() => judgeFixture(input), (error) => {
          assert.ok(error instanceof Error);
          for (const fragment of expected.fragments) assert.ok(error.message.includes(fragment), error.message);
          return true;
        });
        return;
      }
      assert.deepEqual(judgeFixture(input), expected.offenders);
    });
  }

  it('the scan keeps a listed regular module under a scan root and outside the trees and skipped directories', () => {
    const listedPaths = [LISTED_MODULE, GONE_MODULE, LINKED_MODULE, MODULE_DOOR, SKIPPED_DIRECTORY_MODULE, OUTSIDE_ROOT_MODULE, LISTED_TEXT];
    const regularFiles = listedPaths.filter((path) => path !== GONE_MODULE && path !== LINKED_MODULE).map((path) => join(FIXTURE_ROOT, path));
    const isRegularFile = (path) => regularFiles.includes(path);
    const scannedPaths = selectScannedPaths(listedPaths, { root: FIXTURE_ROOT, trees: locateTrees(FIXTURE_ROOT), isRegularFile });
    assert.deepEqual(scannedPaths, [join(FIXTURE_ROOT, LISTED_MODULE)]);
  });

  it('the real tree has no outside import bypassing an index and no packed dependency on test-support', async () => {
    const { listPackedFiles } = await import('./packed-files/index.mjs');
    const workspaces = JSON.parse(readFileSync(join(repositoryRoot, PACKAGE_JSON), TEXT_ENCODING))?.workspaces;
    const directories = resolveWorkspaceDirectories(repositoryRoot, {
      workspaces, holdsPackageManifest: holdsRealManifest, readRealPath: realpathSync,
    });
    const packedPaths = selectPackedPaths(listPackedFiles(directories));
    const trees = locateTrees(repositoryRoot);
    const scannedPaths = listCheckoutModules(repositoryRoot, trees);
    const fileTexts = Object.fromEntries(collectJudgmentPaths(scannedPaths, packedPaths)
      .map((path) => [path, readFileSync(path, TEXT_ENCODING)]));
    const offenders = findOffenders({ root: repositoryRoot, scannedPaths, packedPaths, fileTexts });
    assert.deepEqual(offenders, [], offenders.join(LINE_FEED));
  });
});
