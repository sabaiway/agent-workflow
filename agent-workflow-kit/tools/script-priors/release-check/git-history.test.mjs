import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { FAMILY_FILE, FAMILY_ROLES } from '../../../references/scripts/family.mjs';
import { PACKAGE_JSON } from '../../../references/scripts/shared/index.mjs';
import { KIT_PACKAGE, MEMORY_PACKAGE } from './derive.mjs';
import { SCRIPT_DIRECTORY, readReleaseViews } from './git-history.mjs';

const HEAD_COMMIT = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const PARENT_COMMIT = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
const CHAIN = [HEAD_COMMIT, PARENT_COMMIT];
const CHAIN_QUERY = 'rev-list';
const FIRST_PARENT_FLAG = '--first-parent';
const HEAD_REFERENCE = 'HEAD';
const NO_TEXTCONV_FLAG = '--no-textconv';
const BLOB_COMMAND = 'cat-file';
const CONVERTING_FLAGS = Object.freeze(['--textconv', '--filters']);
const FIRST_ARGUMENT = 0;
const SINGLE_QUERY = 1;
const CHAIN_NAME = /first.parent chain/i;
const RUN_PATH = 'run.mjs';
const OTHER_PATH = 'shared/other.mjs';
const DEPLOYED_ROLE = 'deployed';
const HEAD_VERSION = '2.0.0';
const PARENT_VERSION = '1.0.0';
const MEMORY_VERSION = '3.0.0';
const WORKING_VERSION = '4.0.0';
const SCHEMA = 1;
const SUCCESS_STATUS = 0;
const ERROR_STATUS = 128;
const LAST_ARGUMENT = -1;
const EMPTY_LENGTH = 0;
const NON_STRING = 2;
const EMPTY_VERSION = '';
const LINE_SEPARATOR = '\n';
const MALFORMED_CHAINS = Object.freeze([
  { name: 'a line that is no commit id', text: `${HEAD_COMMIT}${LINE_SEPARATOR}${HEAD_REFERENCE}${LINE_SEPARATOR}` },
  { name: 'a commit listed twice', text: `${HEAD_COMMIT}${LINE_SEPARATOR}${HEAD_COMMIT}${LINE_SEPARATOR}` },
]);
const MALFORMED_LIST = /malformed commit list/;
const SIGNAL = 'SIGTERM';
const STDERR_MESSAGE = 'fatal: cannot read requested object';
const THROW_MESSAGE = 'runner threw synchronously';
const MISSING_ERROR = 'ENOENT';
const PERMISSION_ERROR = 'EACCES';
const FORBIDDEN_ERROR = 'EPERM';
const BUFFER_ERROR = 'ENOBUFS';
const BUFFER_MESSAGE = 'maxBuffer';
const INVALID_JSON = '{';
const JSON_FIELD = /JSON/;
const VERSION_FIELD = 'version';
const PATH_FIELD = 'path';
const ROLE_FIELD = 'role';
const ENTRIES_FIELD = 'entries';
const INVALID_ROLE = 'not-a-family-role';
const INVALID_VERSION = '2.0';
const SUFFIXED_VERSION = '2.0.0-rc.1';
const TEMPORARY_PREFIX = 'release-history-';
const SHARED_DIRECTORY = 'shared';
const SCRIPT_SUFFIX = '.mjs';
const UNDECODED_BYTES = [0x61, 0x80, 0x0d, 0x0a];
const REPLACEMENT_CHARACTER = '\uFFFD';
const parentBody = Buffer.from('parent body');
const memoryBody = Buffer.from('memory body');
const undecodedBody = Buffer.from(UNDECODED_BYTES);
const workingBody = Buffer.from('working tree body\r\n');

const getVersionFile = (packageFolder) => `${packageFolder}/${PACKAGE_JSON}`;
const getScriptFile = (packageFolder, path) => `${packageFolder}/${SCRIPT_DIRECTORY}/${path}`;
const getManifestFile = (packageFolder) => getScriptFile(packageFolder, FAMILY_FILE);
const getBlobKey = (commit, repositoryPath) => `${commit}:${repositoryPath}`;
const encodeJson = (document) => Buffer.from(JSON.stringify(document));
const makePackage = (version) => encodeJson({ version });
const makeManifest = (entries) => encodeJson({ schema: SCHEMA, entries });
const makeDeployedEntry = (path) => ({ path, role: DEPLOYED_ROLE, seed: false });
const nonDeployedRoles = FAMILY_ROLES.filter((role) => role !== DEPLOYED_ROLE);
const nonDeployedEntries = nonDeployedRoles.map((role) => ({ path: `${SHARED_DIRECTORY}/${role}${SCRIPT_SUFFIX}`, role }));
const kitManifest = makeManifest([makeDeployedEntry(RUN_PATH), ...nonDeployedEntries]);
const memoryManifest = makeManifest([makeDeployedEntry(OTHER_PATH)]);
const makeFiles = ({ packageFolder, version, manifest, path, body }) => [
  [getVersionFile(packageFolder), makePackage(version)],
  [getManifestFile(packageFolder), manifest],
  [getScriptFile(packageFolder, path), body],
];
const makeCommitFiles = (commit, files) => files.map(([path, body]) => [getBlobKey(commit, path), body]);
const headFiles = makeFiles({ packageFolder: KIT_PACKAGE, version: HEAD_VERSION, manifest: kitManifest, path: RUN_PATH, body: undecodedBody });
const parentFiles = makeFiles({ packageFolder: KIT_PACKAGE, version: PARENT_VERSION, manifest: kitManifest, path: RUN_PATH, body: parentBody });
const memoryFiles = makeFiles({ packageFolder: MEMORY_PACKAGE, version: MEMORY_VERSION, manifest: memoryManifest, path: OTHER_PATH, body: memoryBody });
const workingFiles = [
  ...makeFiles({ packageFolder: KIT_PACKAGE, version: WORKING_VERSION, manifest: kitManifest, path: RUN_PATH, body: workingBody }),
  ...memoryFiles,
];
const gitFiles = [
  [CHAIN_QUERY, Buffer.from(`${CHAIN.join(LINE_SEPARATOR)}${LINE_SEPARATOR}`)],
  ...makeCommitFiles(HEAD_COMMIT, [...headFiles, ...memoryFiles]),
  ...makeCommitFiles(PARENT_COMMIT, [...parentFiles, ...memoryFiles]),
];

const writeBody = (root, [path, body]) => {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, body);
};
const makeRoot = (context) => {
  const root = mkdtempSync(join(tmpdir(), TEMPORARY_PREFIX));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  workingFiles.forEach((file) => writeBody(root, file));
  return root;
};
const makeAnswer = (stdout, override = {}) => ({
  status: SUCCESS_STATUS, signal: null, error: undefined, stdout, stderr: Buffer.alloc(EMPTY_LENGTH), ...override,
});
const makeRunner = (overrides = new Map(), queries = []) => {
  const bodies = new Map(gitFiles);
  return (argumentsList) => {
    queries.push(argumentsList);
    const key = argumentsList.includes(CHAIN_QUERY) ? CHAIN_QUERY : argumentsList.at(LAST_ARGUMENT);
    assert.ok(bodies.has(key), `Unexpected git query: ${key}`);
    const body = bodies.get(key);
    return overrides.has(key) ? overrides.get(key)(body) : makeAnswer(body);
  };
};

const readChain = (options) => readReleaseViews(options).chain;
const readVersion = (snapshot) => snapshot.readVersion(KIT_PACKAGE);
const readManifest = (snapshot) => snapshot.readDeployedPaths(KIT_PACKAGE);
const readBody = (snapshot) => snapshot.readBody({ packageFolder: KIT_PACKAGE, path: RUN_PATH });
const prepareHistoricalRead = (options, read) => () => read(readReleaseViews(options).readCommit(HEAD_COMMIT));
const prepareWorkingRead = (options, read) => () => read(readReleaseViews(options).workingTree);
const isChainQuery = (argumentsList) => argumentsList.includes(CHAIN_QUERY);
const isPlainBlobRead = (argumentsList) => !argumentsList.some((argument) => CONVERTING_FLAGS.includes(argument))
  && (argumentsList.includes(NO_TEXTCONV_FLAG) || argumentsList[FIRST_ARGUMENT] === BLOB_COMMAND);
const versionRead = { name: 'version', path: getVersionFile(KIT_PACKAGE), read: readVersion };
const manifestRead = { name: 'manifest', path: getManifestFile(KIT_PACKAGE), read: readManifest };
const bodyRead = { name: 'body', path: getScriptFile(KIT_PACKAGE, RUN_PATH), read: readBody };
const historicalReads = [versionRead, manifestRead, bodyRead];
const gitReads = [
  { name: 'first-parent chain', key: CHAIN_QUERY, prepare: (options) => () => readChain(options), location: [CHAIN_NAME] },
  ...historicalReads.map(({ name, path, read }) => ({
    name, key: getBlobKey(HEAD_COMMIT, path), prepare: (options) => prepareHistoricalRead(options, read), location: [HEAD_COMMIT, path],
  })),
];

const assertRefusal = (read, fragments) => {
  assert.throws(read, (error) => {
    assert.ok(error instanceof Error);
    fragments.forEach((fragment) => {
      if (fragment instanceof RegExp) assert.match(error.message, fragment);
      else assert.ok(error.message.includes(fragment), `Missing ${fragment} in ${error.message}`);
    });
    return true;
  });
};
const makeSpawnError = (code, message = code) => (stdout) => makeAnswer(stdout, {
  status: null, error: Object.assign(new Error(message), { code }),
});

describe('spec:script-priors/S9 — git reader over injected answers and a temporary working tree', () => {
  it('asks git for the first-parent chain of HEAD and reads every blob with no conversion', (context) => {
    const queries = [];
    const views = readReleaseViews({ root: makeRoot(context), runGit: makeRunner(new Map(), queries) });
    const head = views.readCommit(HEAD_COMMIT);
    head.readVersion(KIT_PACKAGE);
    head.readDeployedPaths(KIT_PACKAGE);
    head.readBody({ packageFolder: KIT_PACKAGE, path: RUN_PATH });
    const chainQueries = queries.filter(isChainQuery);
    assert.equal(chainQueries.length, SINGLE_QUERY, JSON.stringify(queries));
    const [chainQuery] = chainQueries;
    assert.ok(chainQuery.includes(FIRST_PARENT_FLAG) && chainQuery.includes(HEAD_REFERENCE), JSON.stringify(chainQuery));
    const blobQueries = queries.filter((argumentsList) => !isChainQuery(argumentsList));
    assert.ok(blobQueries.length > EMPTY_LENGTH, JSON.stringify(queries));
    assert.ok(blobQueries.every(isPlainBlobRead), JSON.stringify(blobQueries));
  });

  it('builds the first-parent chain and reads both package trees without decoding body bytes', (context) => {
    const views = readReleaseViews({ root: makeRoot(context), runGit: makeRunner() });
    assert.deepEqual(views.chain, CHAIN);
    const head = views.readCommit(HEAD_COMMIT);
    assert.equal(head.readVersion(KIT_PACKAGE), HEAD_VERSION);
    assert.deepEqual(head.readDeployedPaths(KIT_PACKAGE), [RUN_PATH]);
    const body = head.readBody({ packageFolder: KIT_PACKAGE, path: RUN_PATH });
    assert.ok(Buffer.isBuffer(body));
    assert.deepEqual(body, Buffer.from(UNDECODED_BYTES));
    assert.ok(!body.includes(Buffer.from(REPLACEMENT_CHARACTER)));
    const parent = views.readCommit(PARENT_COMMIT);
    assert.equal(parent.readVersion(KIT_PACKAGE), PARENT_VERSION);
    assert.deepEqual(parent.readBody({ packageFolder: KIT_PACKAGE, path: RUN_PATH }), parentBody);
    assert.equal(head.readVersion(MEMORY_PACKAGE), MEMORY_VERSION);
    assert.deepEqual(head.readDeployedPaths(MEMORY_PACKAGE), [OTHER_PATH]);
    assert.deepEqual(head.readBody({ packageFolder: MEMORY_PACKAGE, path: OTHER_PATH }), memoryBody);
    assert.equal(views.workingTree.readVersion(KIT_PACKAGE), WORKING_VERSION);
    assert.deepEqual(views.workingTree.readDeployedPaths(KIT_PACKAGE), [RUN_PATH]);
    assert.deepEqual(views.workingTree.readBody({ packageFolder: KIT_PACKAGE, path: RUN_PATH }), workingBody);
    assert.equal(views.workingTree.readVersion(MEMORY_PACKAGE), MEMORY_VERSION);
    assert.deepEqual(views.workingTree.readDeployedPaths(MEMORY_PACKAGE), [OTHER_PATH]);
    assert.deepEqual(views.workingTree.readBody({ packageFolder: MEMORY_PACKAGE, path: OTHER_PATH }), memoryBody);
  });

  const spawnFailures = [
    { name: MISSING_ERROR, answer: makeSpawnError(MISSING_ERROR), fragments: [MISSING_ERROR] },
    { name: PERMISSION_ERROR, answer: makeSpawnError(PERMISSION_ERROR), fragments: [PERMISSION_ERROR] },
    { name: FORBIDDEN_ERROR, answer: makeSpawnError(FORBIDDEN_ERROR), fragments: [FORBIDDEN_ERROR] },
    { name: BUFFER_MESSAGE, answer: makeSpawnError(BUFFER_ERROR, `${BUFFER_ERROR}: ${BUFFER_MESSAGE}`), fragments: [BUFFER_ERROR] },
    { name: 'signal', answer: (stdout) => makeAnswer(stdout, { status: null, signal: SIGNAL }), fragments: [SIGNAL] },
    {
      name: `exit ${ERROR_STATUS}`, answer: (stdout) => makeAnswer(stdout, { status: ERROR_STATUS, stderr: Buffer.from(STDERR_MESSAGE) }),
      fragments: [String(ERROR_STATUS), STDERR_MESSAGE],
    },
    { name: 'synchronous throw', answer: () => { throw new Error(THROW_MESSAGE); }, fragments: [THROW_MESSAGE] },
  ];
  const readFailures = gitReads.flatMap((read) => spawnFailures.map((failure) => ({ ...failure, target: read })));
  for (const { name, answer, fragments, target } of readFailures) {
    it(`refuses ${target.name} on ${name} and names the read and error`, (context) => {
      const options = { root: makeRoot(context), runGit: makeRunner(new Map([[target.key, answer]])) };
      assertRefusal(target.prepare(options), [...target.location, ...fragments]);
    });
  }

  it('runs git under the environment it is given: a PATH holding no git refuses the chain read with ENOENT', (context) => {
    const root = makeRoot(context);
    assertRefusal(() => readChain({ root, environment: { PATH: root } }), [CHAIN_NAME, MISSING_ERROR]);
  });

  it('refuses an empty first-parent chain answer', (context) => {
    const runGit = makeRunner(new Map([[CHAIN_QUERY, () => makeAnswer(Buffer.alloc(EMPTY_LENGTH))]]));
    assertRefusal(() => readChain({ root: makeRoot(context), runGit }), [CHAIN_NAME, /empty/i]);
  });

  for (const { name, text } of MALFORMED_CHAINS) {
    it(`refuses a first-parent chain answer holding ${name}`, (context) => {
      const runGit = makeRunner(new Map([[CHAIN_QUERY, () => makeAnswer(Buffer.from(text))]]));
      assertRefusal(() => readChain({ root: makeRoot(context), runGit }), [CHAIN_NAME, MALFORMED_LIST]);
    });
  }

  for (const { name, path, read } of historicalReads) {
    it(`refuses an unreadable working-tree ${name} and names its file`, (context) => {
      const root = makeRoot(context);
      rmSync(join(root, path));
      assertRefusal(prepareWorkingRead({ root, runGit: makeRunner() }, read), [path, MISSING_ERROR]);
    });
  }

  const malformed = [
    { name: 'a version without three components', target: versionRead, bytes: makePackage(INVALID_VERSION), field: VERSION_FIELD },
    { name: 'a version with a prerelease suffix', target: versionRead, bytes: makePackage(SUFFIXED_VERSION), field: VERSION_FIELD },
    { name: 'an empty version', target: versionRead, bytes: makePackage(EMPTY_VERSION), field: VERSION_FIELD },
    { name: 'a missing version', target: versionRead, bytes: encodeJson({}), field: VERSION_FIELD },
    { name: 'a non-string version', target: versionRead, bytes: makePackage(NON_STRING), field: VERSION_FIELD },
    { name: 'a non-JSON package', target: versionRead, bytes: Buffer.from(INVALID_JSON), field: JSON_FIELD },
    { name: 'a non-JSON manifest', target: manifestRead, bytes: Buffer.from(INVALID_JSON), field: JSON_FIELD },
    { name: 'missing entries', target: manifestRead, bytes: encodeJson({ schema: SCHEMA }), field: ENTRIES_FIELD },
    { name: 'non-list entries', target: manifestRead, bytes: makeManifest({}), field: ENTRIES_FIELD },
    { name: 'a non-object entry', target: manifestRead, bytes: makeManifest([null]), field: ENTRIES_FIELD },
    { name: 'a missing entry path', target: manifestRead, bytes: makeManifest([{ role: DEPLOYED_ROLE }]), field: PATH_FIELD },
    { name: 'a non-string entry path', target: manifestRead, bytes: makeManifest([makeDeployedEntry(NON_STRING)]), field: PATH_FIELD },
    { name: 'an unknown entry role', target: manifestRead, bytes: makeManifest([{ path: RUN_PATH, role: INVALID_ROLE }]), field: ROLE_FIELD },
    { name: 'a missing entry role', target: manifestRead, bytes: makeManifest([{ path: RUN_PATH }]), field: ROLE_FIELD },
    { name: 'a repeated path', target: manifestRead, bytes: makeManifest([makeDeployedEntry(RUN_PATH), makeDeployedEntry(RUN_PATH)]), field: PATH_FIELD },
    { name: 'no deployed entry', target: manifestRead, bytes: makeManifest(nonDeployedEntries), field: DEPLOYED_ROLE },
    { name: 'an empty entries list', target: manifestRead, bytes: makeManifest([]), field: DEPLOYED_ROLE },
  ];
  const sources = [
    {
      name: 'commit', location: [HEAD_COMMIT],
      prepare: (root, { target, bytes }) => prepareHistoricalRead({ root, runGit: makeRunner(new Map([[getBlobKey(HEAD_COMMIT, target.path), () => makeAnswer(bytes)]])) }, target.read),
    },
    {
      name: 'working tree', location: [],
      prepare: (root, { target, bytes }) => {
        writeBody(root, [target.path, bytes]);
        return prepareWorkingRead({ root, runGit: makeRunner() }, target.read);
      },
    },
  ];
  const malformedReads = sources.flatMap((source) => malformed.map((testCase) => ({ ...testCase, source })));
  for (const { name, target, bytes, field, source } of malformedReads) {
    it(`refuses ${source.name} ${target.name} with ${name} and names the read and field`, (context) => {
      const root = makeRoot(context);
      assertRefusal(source.prepare(root, { target, bytes }), [...source.location, target.path, field]);
    });
  }
});
