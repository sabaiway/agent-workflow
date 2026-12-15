import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fork, spawnSync } from 'node:child_process';
import {
  CANONICAL_BINARY_DIRECTORY, ENCODING, GIT, MIRROR_BINARY_DIRECTORY, POSIX_TEMPORARY_DIRECTORY, RECURSIVE, REMOVE_TREE,
  TEST_REPOSITORIES_DIRECTORY, SYNC_SCRIPT, VERSION_MODULE, buildCLocaleEnvironment,
  hostPath, hostTemporaryDirectory, isInside, judgeTestRepositoriesRoot, makeFixtureRepo, openSuiteScopes,
  resolveTestRepositoriesRoot, EMPTY, NEWLINE, SUCCESS, requireSpawnOutcome, runFixtureGit, makeBareRepository,
} from './codex-fixtures-harness.test.mjs';
import {
  CAPTURE_TARGETS, CAPTURE_WRITE_DIAGNOSTIC, RUN_PHASE, GIT_DIRECTORY, SHELL_HEAD, buildPathFarm, escapeRegex, createWrapperSuite, joinPath, runExec, writeExecutable, writeFakeCommands,
} from './codex-wrapper-harness.test.mjs';
import {
  CODEX,
  INDEX_NAME, UTF8_LOCALE, STRING_TYPE, ERROR_LABEL,
  PATH_ENV, LOCALE_OVERRIDE_ENV, CODEX_FAKE_ENVIRONMENT_ENV, CODEX_FAKE_LOG_ENV, CODEX_FAKE_STANDARD_INPUT_ENV,
} from './codex-wrapper-vocabulary.test.mjs';

const harnessUrl = new URL('./codex-fixtures-harness.test.mjs', import.meta.url).href;
const hereDirectory = dirname(fileURLToPath(import.meta.url));
const MISSING_FAKE_CODEX_CAPTURE = /Cannot read required fake codex capture .*argv: ENOENT/;
const RELEASE = 'release';
const SCOPE_PREFIX = 'pair';
const CONCURRENT_CHILD_COUNT = 2;
const TEMPORARY_DIRECTORY_NAME = 'tmp';
const FAMILY_DIRECTORY = 'pkg-a';
const familyDirectoryLiteral = JSON.stringify(FAMILY_DIRECTORY);
const INNER_PACKAGE_DIRECTORY = FAMILY_DIRECTORY + '/inner';
const REFUSED_SCOPE_PREFIX = 'refused';
const GIT_DIRECTORY_ENV = 'GIT_DIR';
const GIT_WORK_TREE_ENV = 'GIT_WORK_TREE';
const GIT_COMMON_DIRECTORY_ENV = 'GIT_COMMON_DIR';
const GIT_INDEX_FILE_ENV = 'GIT_INDEX_FILE';
const GIT_PREFIX_ENV = 'GIT_PREFIX';
const GIT_CONFIGURATION_PARAMETERS_ENV = 'GIT_CONFIG_PARAMETERS';
const GIT_EXECUTABLE_PATH_ENV = 'GIT_EXEC_PATH';
const MIXED_CASE_GIT_DIRECTORY_ENV = 'gIt_dIr';
const GIT_FAILURE_MESSAGE = 'fatal: injected git failure';
const GIT_FAILURE_EXIT = 73;
const LOCALE_FAILURE_EXIT = 74;
const GIT_IGNORE_FILE = '.gitignore';
const DATA_EVENT = 'data';
const MESSAGE_EVENT = 'message';
const PIPED_STREAM = 'pipe';
const FIXTURE_SUITE_NAME = 'codex-fixtures';
const SNAPSHOT_ENCODING = 'base64';
const CLOSE_EVENT = 'close';
const CHILD_DIRECTORY_PREFIX = 'child-';
const CHILD_SUITE_FILE = 'suite.mjs';
const IGNORED_STREAM = 'ignore';
const IPC_STREAM = 'ipc';
const SPAWN_RECORD_FILE = 'calls';
const SPAWN_PRELOAD_FILE = 'preload.mjs';
const NODE_IMPORT_FLAG = '--import';
const NODE_LONG_EVAL_FLAG = '--eval';
const NODE_MODULE_INPUT_FLAG = '--input-type=module';
const UNDER_TEMPORARY_SCOPE = 'under-tmp';
const OUTSIDE_TEMPORARY_SCOPE = 'outside-tmp';
const DIRECTORY_LINK_TYPE = 'dir';

const makeOwnedFolder = (test, parent = hostTemporaryDirectory) => {
  const folder = realpathSync(mkdtempSync(join(parent, FIXTURE_SUITE_NAME + '-')));
  test.after(() => rmSync(folder, REMOVE_TREE));
  return folder;
};
const readSnapshotContent = (path, fileStatus) => {
  if (fileStatus.isFile()) return readFileSync(path, SNAPSHOT_ENCODING);
  if (fileStatus.isSymbolicLink()) return readlinkSync(path);
  return undefined;
};
const takeSnapshot = (folder) => [EMPTY, ...readdirSync(folder, RECURSIVE)].sort().map((name) => {
  const path = join(folder, name);
  const fileStatus = lstatSync(path);
  return { name, mode: fileStatus.mode, modificationTime: fileStatus.mtimeMs,
    content: readSnapshotContent(path, fileStatus) };
});

const describeCheckout = (path) => {
  const checkoutRoot = realpathSync(path);
  return { top: checkoutRoot, root: join(checkoutRoot, TEST_REPOSITORIES_DIRECTORY), here: join(checkoutRoot, CANONICAL_BINARY_DIRECTORY) };
};
const CHECKOUT_DIRECTORY = 'checkout';
const makeCheckout = (folder) => {
  const checkoutRoot = join(folder, CHECKOUT_DIRECTORY);
  for (const path of [CANONICAL_BINARY_DIRECTORY, MIRROR_BINARY_DIRECTORY, INNER_PACKAGE_DIRECTORY, dirname(VERSION_MODULE)]) mkdirSync(join(checkoutRoot, path), RECURSIVE);
  writeFileSync(join(checkoutRoot, VERSION_MODULE), `export const FAMILY_DIRS = Object.freeze([${familyDirectoryLiteral}, 'codex-cli-bridge', 'agent-workflow-kit']);\n`);
  writeFileSync(join(checkoutRoot, SYNC_SCRIPT), EMPTY);
  writeFileSync(join(checkoutRoot, GIT_IGNORE_FILE), TEST_REPOSITORIES_DIRECTORY + '/\n');
  const fixture = { repository: checkoutRoot, home: folder };
  makeFixtureRepo((argumentsList) => runFixtureGit(fixture, argumentsList), checkoutRoot);
  return describeCheckout(checkoutRoot);
};

const watchSuite = (child) => {
  const output = [];
  child.stdout.on(DATA_EVENT, (chunk) => output.push(String(chunk)));
  child.stderr.on(DATA_EVENT, (chunk) => output.push(String(chunk)));
  const childExit = new Promise((resolve) => {
    child.once(ERROR_LABEL, (error) => resolve({ error }));
    child.once(CLOSE_EVENT, (code, signal) => resolve({ code, signal }));
  });
  const message = new Promise((resolve) => child.once(MESSAGE_EVENT, resolve));
  const prematureClose = childExit.then(({ code, signal, error }) => {
    throw new Error('Fixture child closed before ready (' + (error?.code ?? signal ?? code) + ')\n' + output.join(EMPTY), { cause: error });
  });
  const readyMessage = Promise.race([message, prematureClose]);
  const finish = async () => {
    const { code, signal, error } = await childExit;
    requireSpawnOutcome('fixture child', { error, signal, stderr: output.join(EMPTY) });
    assert.equal(code, SUCCESS, output.join(EMPTY));
  };
  return { ready: readyMessage, done: childExit, finish };
};
const startSuite = (ownedChildren, { folder, here, temporaryDirectory, held = false }) => {
  const suiteFile = join(mkdtempSync(join(folder, CHILD_DIRECTORY_PREFIX)), CHILD_SUITE_FILE);
  writeFileSync(suiteFile, [
    "import assert from 'node:assert/strict'; import { after, describe, it } from 'node:test'; import { once } from 'node:events';",
    'import { openSuiteScopes } from ' + JSON.stringify(harnessUrl) + ';',
    'const { repositoryScope, temporaryDirectory } = await openSuiteScopes(' + JSON.stringify(SCOPE_PREFIX) + ', ' + JSON.stringify({ here, temporaryDirectory }) + ');',
    "it('holds its scopes', async () => {",
    '  const release = ' + (held ? `once(process, '${MESSAGE_EVENT}')` : 'undefined') + ';',
    '  process.send({ repositoryScope, temporaryDirectory });',
    '  if (release) assert.equal((await release)[0], ' + JSON.stringify(RELEASE) + ');',
    '  process.disconnect();',
    '});',
  ].join(NEWLINE));
  const child = fork(suiteFile, { cwd: folder, env: buildCLocaleEnvironment(folder), execArgv: [], stdio: [IGNORED_STREAM, PIPED_STREAM, PIPED_STREAM, IPC_STREAM] });
  const childEvents = watchSuite(child);
  ownedChildren.push(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await childEvents.done;
  });
  return { ready: childEvents.ready, finish: childEvents.finish, release: () => child.send(RELEASE) };
};
it('spec:fixture-isolation/S1', async (test) => {
  const ownedChildren = [];
  const folder = makeOwnedFolder({ after: (remove) => test.after(async () => {
    try { await Promise.all(ownedChildren.map((close) => close())); }
    finally { remove(); }
  }) });
  const fixture = makeCheckout(folder);
  mkdirSync(join(folder, TEMPORARY_DIRECTORY_NAME));
  const temporaryDirectory = realpathSync(join(folder, TEMPORARY_DIRECTORY_NAME));
  assert.equal(existsSync(fixture.root), false);
  const firstChild = startSuite(ownedChildren, { folder, here: fixture.here, temporaryDirectory });
  const scopes = await firstChild.ready;
  assert.equal(dirname(scopes.repositoryScope), fixture.root);
  assert.ok(relative(fixture.root, scopes.repositoryScope).startsWith(SCOPE_PREFIX + '-'));
  assert.equal(dirname(scopes.temporaryDirectory), temporaryDirectory);
  await firstChild.finish();
  for (const path of [scopes.repositoryScope, scopes.temporaryDirectory]) assert.equal(existsSync(path), false);
  assert.ok(existsSync(fixture.root));
  const children = Array.from({ length: CONCURRENT_CHILD_COUNT }, () => startSuite(ownedChildren, { folder, here: fixture.here, temporaryDirectory, held: true }));
  const scopeReports = await Promise.all(children.map((child) => child.ready));
  assert.notEqual(scopeReports[0].repositoryScope, scopeReports[1].repositoryScope);
  assert.notEqual(scopeReports[0].temporaryDirectory, scopeReports[1].temporaryDirectory);
  for (const reportedScopes of scopeReports) for (const path of [reportedScopes.repositoryScope, reportedScopes.temporaryDirectory]) assert.ok(existsSync(path));
  for (const child of children) child.release();
  await Promise.all(children.map((child) => child.finish()));
  for (const reportedScopes of scopeReports) for (const path of [reportedScopes.repositoryScope, reportedScopes.temporaryDirectory]) assert.equal(existsSync(path), false);
  const mirrorDirectory = join(fixture.top, MIRROR_BINARY_DIRECTORY);
  assert.deepEqual(resolveTestRepositoriesRoot({ here: mirrorDirectory, environment: buildCLocaleEnvironment(folder) }), { top: fixture.top, root: fixture.root });
  const mirrorChild = startSuite(ownedChildren, { folder, here: mirrorDirectory, temporaryDirectory });
  const mirrorScopes = await mirrorChild.ready;
  assert.equal(dirname(mirrorScopes.repositoryScope), fixture.root);
  await mirrorChild.finish();
  for (const path of [mirrorScopes.repositoryScope, mirrorScopes.temporaryDirectory]) assert.equal(existsSync(path), false);
  assert.ok(existsSync(fixture.root));
});

const makeBareCheckout = (folder) => {
  makeBareRepository((argumentsList) => runFixtureGit({ repository: folder, home: folder }, argumentsList), folder);
  return { here: folder };
};
const SCOPE_REFUSAL_KIND = {
  changedCheckout: 'changed-checkout',
  movedHarness: 'moved-harness',
  noWorkTree: 'no-work-tree',
  innerTemporaryDirectory: 'inner-temporary-directory',
};
const scopeRefusals = [
  {
    title: 'refuses a symlinked fixture root inside a family directory',
    kind: SCOPE_REFUSAL_KIND.changedCheckout,
    arrange: ({ fixture }) => symlinkSync(join(fixture.top, INNER_PACKAGE_DIRECTORY), fixture.root, DIRECTORY_LINK_TYPE),
    expected: ({ fixture }) => join(fixture.top, FAMILY_DIRECTORY),
  },
  {
    title: 'refuses an unexpected harness folder',
    kind: SCOPE_REFUSAL_KIND.movedHarness,
    locate: ({ fixture }) => join(fixture.top, INNER_PACKAGE_DIRECTORY),
    expected: ({ here }) => `Unexpected harness folder ${here}`,
  },
  {
    title: 'reports no Git work tree for a directory without a repository',
    kind: SCOPE_REFUSAL_KIND.noWorkTree,
    makeFixture: (folder) => ({ here: folder }),
    expected: ({ here }) => `No git work tree at ${here}`,
  },
  {
    title: 'reports no Git work tree for a bare repository',
    kind: SCOPE_REFUSAL_KIND.noWorkTree,
    makeFixture: makeBareCheckout,
    expected: ({ here }) => `No git work tree at ${here}`,
  },
  {
    title: 'refuses a fixture root Git has not confirmed ignored',
    kind: SCOPE_REFUSAL_KIND.changedCheckout,
    arrange: ({ fixture }) => writeFileSync(join(fixture.top, GIT_IGNORE_FILE), EMPTY),
    expected: ({ fixture }) => `Fixture root ${fixture.root} is not confirmed ignored`,
  },
  {
    title: 'refuses a temporary directory inside the checkout',
    kind: SCOPE_REFUSAL_KIND.innerTemporaryDirectory,
    locateTemporary: ({ fixture }) => join(fixture.top, TEMPORARY_DIRECTORY_NAME),
    expected: ({ temporaryDirectory }) => `Temporary directory ${temporaryDirectory} lies inside checkout`,
  },
  {
    title: 'refuses a checkout missing its sync script',
    kind: SCOPE_REFUSAL_KIND.changedCheckout,
    arrange: ({ fixture }) => rmSync(join(fixture.top, SYNC_SCRIPT)),
    expected: ({ fixture }) => `Missing checkout file ${join(fixture.top, SYNC_SCRIPT)}`,
  },
  {
    title: 'refuses a checkout whose version module exports no family list',
    kind: SCOPE_REFUSAL_KIND.changedCheckout,
    arrange: ({ fixture }) => writeFileSync(join(fixture.top, VERSION_MODULE), `export const FAMILY_DIRS = ${familyDirectoryLiteral};\n`),
    expected: ({ fixture }) => `${join(fixture.top, VERSION_MODULE)} exports no FAMILY_DIRS list`,
  },
];

describe('spec:fixture-isolation/S2', () => {
  const scopeFixture = { checkout: undefined };
  const cleanupCallbacks = [];
  after(() => {
    for (const remove of cleanupCallbacks) remove();
  });
  const prepareCheckout = (folder) => {
    scopeFixture.checkout ??= makeCheckout(makeOwnedFolder({ after: (remove) => cleanupCallbacks.push(remove) }));
    const copy = join(folder, CHECKOUT_DIRECTORY);
    cpSync(scopeFixture.checkout.top, copy, RECURSIVE);
    return describeCheckout(copy);
  };
  const prepareScopeRefusal = (folder, row) => {
    const fixture = row.kind === SCOPE_REFUSAL_KIND.noWorkTree ? row.makeFixture(folder) : prepareCheckout(folder);
    const placement = { fixture, here: fixture.here, temporaryDirectory: join(folder, TEMPORARY_DIRECTORY_NAME) };
    switch (row.kind) {
      case SCOPE_REFUSAL_KIND.changedCheckout:
        row.arrange({ fixture });
        return placement;
      case SCOPE_REFUSAL_KIND.movedHarness:
        return { ...placement, here: row.locate({ fixture }) };
      case SCOPE_REFUSAL_KIND.noWorkTree:
        return placement;
      case SCOPE_REFUSAL_KIND.innerTemporaryDirectory:
        return { ...placement, temporaryDirectory: row.locateTemporary({ fixture }) };
      default:
        return assert.fail(`unknown scope refusal kind: ${row.kind}`);
    }
  };
  for (const row of scopeRefusals) {
    it(row.title, async (test) => {
      const folder = makeOwnedFolder(test);
      const { fixture, here, temporaryDirectory } = prepareScopeRefusal(folder, row);
      mkdirSync(temporaryDirectory);
      const beforeSnapshot = takeSnapshot(folder);
      const environment = buildCLocaleEnvironment(folder);
      const expectedFact = row.expected({ fixture, here, temporaryDirectory });
      await assert.rejects(() => openSuiteScopes(REFUSED_SCOPE_PREFIX, { here, temporaryDirectory, environment }), {
        message: new RegExp(escapeRegex(expectedFact)),
      });
      assert.deepEqual(readdirSync(temporaryDirectory), []);
      assert.deepEqual(takeSnapshot(folder), beforeSnapshot);
    });
  }

  it('accepts a temporary directory above the checkout', async (test) => {
    const folder = makeOwnedFolder(test);
    const fixture = prepareCheckout(folder);
    const checkoutJudgment = await judgeTestRepositoriesRoot({ here: fixture.here, temporaryDirectory: folder, environment: buildCLocaleEnvironment(folder) });
    assert.deepEqual({ ok: checkoutJudgment.ok, top: checkoutJudgment.top, root: checkoutJudgment.root }, { ok: true, top: fixture.top, root: fixture.root });
  });
});

it('reports the directory, status and stderr when the Git work-tree query fails', (test) => {
  const directory = makeOwnedFolder(test);
  const script = [
    SHELL_HEAD,
    `[[ "$${LOCALE_OVERRIDE_ENV}" == C ]] || exit ${LOCALE_FAILURE_EXIT}`,
    `printf '%s\\n' '${GIT_FAILURE_MESSAGE}' >&2`,
    `exit ${GIT_FAILURE_EXIT}`,
  ].join(NEWLINE);
  writeExecutable(join(directory, GIT), script);
  const environment = { ...buildCLocaleEnvironment(directory), [PATH_ENV]: joinPath(directory, hostPath), [LOCALE_OVERRIDE_ENV]: UTF8_LOCALE };
  assert.throws(() => resolveTestRepositoriesRoot({ here: directory, environment }), {
    message: `${GIT} rev-parse at ${directory}: exit ${GIT_FAILURE_EXIT}${NEWLINE}${GIT_FAILURE_MESSAGE}${NEWLINE}`,
  });
});

const FARM_COMMAND = 'farm-command';
const FARM_PATH_ENTRIES = ['unusable', 'first', 'later'];
const unusablePathRows = [
  ['a non-executable file', (path) => writeFileSync(path, EMPTY)],
  ['a directory', mkdirSync],
];
for (const [entry, prepare] of unusablePathRows) {
  it(`links the first executable file for a command on PATH after ${entry}`, (test) => {
    const root = makeOwnedFolder(test);
    const directories = FARM_PATH_ENTRIES.map((name) => join(root, name));
    for (const directory of directories) mkdirSync(directory);
    const [unusable, first, later] = directories.map((directory) => join(directory, FARM_COMMAND));
    prepare(unusable);
    writeExecutable(first, SHELL_HEAD);
    writeExecutable(later, SHELL_HEAD);
    const farm = buildPathFarm(root, { excludedNames: [], searchPath: joinPath(...directories) });
    assert.equal(readlinkSync(join(farm, FARM_COMMAND)), first, `${PATH_ENV} must skip the unusable entry and keep the first executable file`);
  });
}

const { makeBareSandbox } = createWrapperSuite();
const FAILED_CAPTURE_PATH = 'capture-directory';
const captureVariables = Object.keys(CAPTURE_TARGETS);
for (const variable of captureVariables) {
  it(`fails the run when fake codex cannot write ${variable}`, () => {
    const fixture = makeBareSandbox();
    writeFakeCommands(fixture);
    const target = join(fixture.root, FAILED_CAPTURE_PATH);
    mkdirSync(target);
    const wrapper = join(fixture.binaryDirectory, CODEX);
    assert.throws(() => runExec(fixture, { wrapper, environment: { [variable]: target } }), {
      message: `${CAPTURE_WRITE_DIAGNOSTIC} ${variable}: ${target}`,
    });
  });
}

const delegationWithoutCaptureScript = [
  SHELL_HEAD,
  `printf "${RUN_PHASE}\\n" > "$${CODEX_FAKE_LOG_ENV}"`,
  `: > "$${CODEX_FAKE_ENVIRONMENT_ENV}"`,
  `: > "$${CODEX_FAKE_STANDARD_INPUT_ENV}"`,
].join(NEWLINE);
it('fails the run when a delegated fake codex leaves no capture file', () => {
  const fixture = makeBareSandbox();
  const wrapper = join(fixture.binaryDirectory, CODEX);
  writeExecutable(wrapper, delegationWithoutCaptureScript);
  assert.throws(() => runExec(fixture, { wrapper, input: EMPTY }), MISSING_FAKE_CODEX_CAPTURE);
});

it('importing the fixture harness spawns nothing and leaves files unchanged', (test) => {
  const folder = makeOwnedFolder(test);
  const spawnRecord = join(folder, SPAWN_RECORD_FILE);
  const preloadFile = join(folder, SPAWN_PRELOAD_FILE);
  writeFileSync(spawnRecord, EMPTY);
  writeFileSync(preloadFile, [
    "import childProcess from 'node:child_process'; import { syncBuiltinESMExports } from 'node:module'; import { appendFileSync } from 'node:fs';",
    `for (const name of ["spawn", "spawnSync", "execFile", "execFileSync", "exec", "execSync", "fork"]) {`,
    `const original = childProcess[name]; childProcess[name] = (...argumentsList) => { appendFileSync(${JSON.stringify(spawnRecord)}, name + '\\n'); return original(...argumentsList); }; }`,
    'syncBuiltinESMExports();',
  ].join(NEWLINE));
  const beforeSnapshot = takeSnapshot(folder);
  const importExecution = requireSpawnOutcome('fixture harness import', spawnSync(process.execPath, [NODE_IMPORT_FLAG, pathToFileURL(preloadFile).href, NODE_MODULE_INPUT_FLAG, NODE_LONG_EVAL_FLAG, `await import(${JSON.stringify(harnessUrl)});`], {
    cwd: folder, env: buildCLocaleEnvironment(folder), encoding: ENCODING,
  }));
  assert.equal(importExecution.status, SUCCESS, importExecution.stderr);
  assert.equal(readFileSync(spawnRecord, ENCODING), EMPTY);
  assert.deepEqual(takeSnapshot(folder), beforeSnapshot);
});

it('spec:fixture-isolation/S3', (test) => {
  const folder = makeOwnedFolder(test);
  const fixture = makeCheckout(folder);
  const competingFolder = makeOwnedFolder(test);
  const competingCheckout = makeCheckout(competingFolder);
  const environment = buildCLocaleEnvironment(folder);
  const pollutedEnvironment = { ...environment, [GIT_DIRECTORY_ENV]: join(competingCheckout.top, GIT_DIRECTORY), [GIT_WORK_TREE_ENV]: competingCheckout.top, [GIT_COMMON_DIRECTORY_ENV]: join(competingCheckout.top, GIT_DIRECTORY),
    [GIT_INDEX_FILE_ENV]: join(competingCheckout.top, GIT_DIRECTORY, INDEX_NAME), [GIT_PREFIX_ENV]: 'wrong/', [GIT_CONFIGURATION_PARAMETERS_ENV]: 'invalid', [GIT_EXECUTABLE_PATH_ENV]: competingCheckout.top,
    [MIXED_CASE_GIT_DIRECTORY_ENV]: join(competingCheckout.top, GIT_DIRECTORY) };
  const expected = { top: fixture.top, root: fixture.root };
  assert.deepEqual(resolveTestRepositoriesRoot({ here: fixture.here, environment }), expected);
  assert.deepEqual(resolveTestRepositoriesRoot({ here: fixture.here, environment: pollutedEnvironment }), expected);
  const activeCheckout = resolveTestRepositoriesRoot({ environment });
  assert.ok(activeCheckout);
  assert.deepEqual(resolveTestRepositoriesRoot({ environment: pollutedEnvironment }), activeCheckout);
  assert.deepEqual(resolveTestRepositoriesRoot({ here: hereDirectory, environment }), activeCheckout);
});

it('spec:fixture-isolation/S4', async (test) => {
  const realSystemTemporaryDirectory = realpathSync(POSIX_TEMPORARY_DIRECTORY);
  await test.test('checkout under /tmp', async (subtest) => {
    if (!isInside(realSystemTemporaryDirectory, realpathSync(hostTemporaryDirectory))) return subtest.skip(`os.tmpdir() is outside realpath ${POSIX_TEMPORARY_DIRECTORY}`);
    const folder = makeOwnedFolder(subtest);
    const fixture = makeCheckout(folder);
    const scopes = await openSuiteScopes(UNDER_TEMPORARY_SCOPE, { here: fixture.here, temporaryDirectory: folder, environment: buildCLocaleEnvironment(folder) });
    assert.equal(typeof scopes.profileSkip, STRING_TYPE);
    assert.ok(scopes.profileSkip.includes(POSIX_TEMPORARY_DIRECTORY));
    assert.equal(isInside(fixture.top, scopes.temporaryDirectory), false);
  });
  await test.test('checkout under host TMPDIR outside /tmp', async (subtest) => {
    const hostScopes = await openSuiteScopes(FIXTURE_SUITE_NAME);
    if (isInside(realSystemTemporaryDirectory, realpathSync(hostScopes.repositoryScope))) return subtest.skip(`real checkout ${TEST_REPOSITORIES_DIRECTORY} subroot lies under ${POSIX_TEMPORARY_DIRECTORY}`);
    const folder = makeOwnedFolder(subtest, hostScopes.repositoryScope);
    const fixture = makeCheckout(folder);
    const scopes = await openSuiteScopes(OUTSIDE_TEMPORARY_SCOPE, { here: fixture.here, temporaryDirectory: folder, environment: buildCLocaleEnvironment(folder) });
    assert.equal(scopes.profileSkip, false);
    assert.equal(isInside(fixture.top, scopes.temporaryDirectory), false);
  });
});
