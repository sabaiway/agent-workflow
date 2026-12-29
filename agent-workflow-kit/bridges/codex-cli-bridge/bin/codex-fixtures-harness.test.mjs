import { after } from 'node:test';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PLAN_APPROVAL_HEADER, TEMPORARY_DIRECTORY_ENV, CONFIGURATION_DIRECTORY_ENV, HOME_ENV, PATH_ENV, LOCALE_OVERRIDE_ENV } from './codex-wrapper-vocabulary.test.mjs';

const hereDirectory = dirname(fileURLToPath(import.meta.url));
export const TEST_REPOSITORIES_DIRECTORY = '.test-repos';
export const ENCODING = 'utf8';
export const BASH = 'bash';
export const BASH_COMMAND_FLAG = '-c';
export const NODE_EVAL_FLAG = '-e';
export const CAPTURE_BUFFER_BYTES = 64 * 1024 * 1024;
export const GIT = 'git';
const GIT_VARIABLE = /^[Gg][Ii][Tt]_/;
const MAINTENANCE_KEY = 'maintenance.auto';
const configurationFalse = String(false);
const C_LOCALE = 'C';
const GIT_FATAL_EXIT = 128;
const NO_REPOSITORY = /^fatal: not a git repository(?: \(|\r?$)/m;
const NO_WORK_TREE = 'fatal: this operation must be run in a work tree';
export const POSIX_TEMPORARY_DIRECTORY = '/tmp';
export const SYNC_SCRIPT = 'scripts/sync-mirrors.mjs';
export const VERSION_MODULE = 'scripts/release/version-sync.mjs';
export const CANONICAL_BINARY_DIRECTORY = 'codex-cli-bridge/bin';
export const MIRROR_BINARY_DIRECTORY = 'agent-workflow-kit/bridges/codex-cli-bridge/bin';
export const REMOVE_TREE = { recursive: true, force: true };
export const NEWLINE = '\n';
export const NUL_BYTE = 0;
export const ESCAPE_BYTE = 27;
export const DELETE_BYTE = 127;
export const escapeByte = String.fromCharCode(ESCAPE_BYTE);
export const EMPTY = '';
export const hostPath = process.env[PATH_ENV] ?? EMPTY;
export const RECURSIVE = { recursive: true };
export const SUCCESS = 0;
export const CONTRACT_FENCE = '```';
export const MISSING_FILE = 'ENOENT';
export const APPROVAL_CHECK = 'tools/plan-approval/cli.mjs';
export const GIT_QUIET_FLAG = '-q';

export const CHECK_CALLS_FILE = 'check-calls.jsonl';
const CONFIGURATION_DIRECTORY = '.config';
export const hostTemporaryDirectory = tmpdir();
export const resolveFixtureConfiguration = (home) => join(home, CONFIGURATION_DIRECTORY);
export const buildFixtureEnvironment = ({ home, configurationDirectory = resolveFixtureConfiguration(home) }) => ({
  [PATH_ENV]: hostPath, [TEMPORARY_DIRECTORY_ENV]: hostTemporaryDirectory, [HOME_ENV]: home, [CONFIGURATION_DIRECTORY_ENV]: configurationDirectory,
});
export const buildCLocaleEnvironment = (home) => ({ ...buildFixtureEnvironment({ home }), [LOCALE_OVERRIDE_ENV]: C_LOCALE });

export const stripGitEnvironment = (environment) => Object.fromEntries(
  Object.entries(environment).filter(([key]) => !GIT_VARIABLE.test(key)),
);

export const isInside = (parent, path) => {
  const suffix = relative(parent, path);
  return suffix === EMPTY || (suffix !== '..' && !suffix.startsWith(`..${sep}`) && !isAbsolute(suffix));
};
const runGit = (argumentsList, { directory, environment }) =>
  spawnSync(GIT, argumentsList, { cwd: directory, env: stripGitEnvironment(environment), encoding: ENCODING });

export const requireSpawnOutcome = (program, execution) => {
  if (execution.error) throw new Error(`${program}: ${execution.error.code ?? execution.error.name}: ${execution.error.message}`, { cause: execution.error });
  if (execution.signal) throw new Error(`${program}: signal ${execution.signal}\n${execution.stderr}`);
  return execution;
};

export const runFixtureGit = (fixture, argumentsList) => {
  const program = `${GIT} ${argumentsList.join(' ')} (in ${fixture.repository})`;
  const execution = requireSpawnOutcome(program, spawnSync(GIT, argumentsList, {
    cwd: fixture.repository, encoding: ENCODING, env: buildFixtureEnvironment(fixture),
  }));
  if (execution.status !== SUCCESS) throw new Error(`${program}: exit ${execution.status}\n${execution.stderr}`);
  return execution.stdout;
};

export const writeStubCheckWithStatus = ({ directory, status }) => {
  const checkFile = join(directory, APPROVAL_CHECK);
  mkdirSync(dirname(checkFile), RECURSIVE);
  writeFileSync(checkFile, [
    "import { appendFileSync } from 'node:fs';",
    `appendFileSync(${JSON.stringify(join(directory, CHECK_CALLS_FILE))}, JSON.stringify(process.argv.slice(2)) + '\\n');`,
    `process.exit(${JSON.stringify(status)});`,
    EMPTY,
  ].join(NEWLINE));
  return checkFile;
};

export const writeStubCheck = (directory) => writeStubCheckWithStatus({ directory, status: SUCCESS });

export const formatFencedBlock = (header, body) => [CONTRACT_FENCE + header, body, CONTRACT_FENCE, EMPTY].join(NEWLINE);
export const composeApprovalBlock = ({ plan, approval, check: checkFile }) => formatFencedBlock(PLAN_APPROVAL_HEADER, JSON.stringify({ plan, approval, check: checkFile }));

const composeRepositoryMaker = (initializationArguments) => (execute, directory) => {
  execute(['init', ...initializationArguments, directory]);
  execute(['-C', directory, 'config', MAINTENANCE_KEY, configurationFalse]);
  return directory;
};
export const makeFixtureRepo = composeRepositoryMaker([]);
export const makeBareRepository = composeRepositoryMaker(['--bare']);

export const resolveTestRepositoriesRoot = ({ here = hereDirectory, environment = process.env } = {}) => {
  const program = `${GIT} rev-parse at ${here}`;
  const query = requireSpawnOutcome(program, runGit(['rev-parse', '--show-toplevel'], {
    directory: here, environment: { ...environment, [LOCALE_OVERRIDE_ENV]: C_LOCALE },
  }));
  if (query.status === GIT_FATAL_EXIT && NO_REPOSITORY.test(query.stderr)) return undefined;
  if (query.status === GIT_FATAL_EXIT && query.stderr.trim() === NO_WORK_TREE) return undefined;
  if (query.status !== SUCCESS) throw new Error(`${program}: exit ${query.status}\n${query.stderr}`);
  const checkoutRoot = realpathSync(query.stdout.replace(/\n$/, EMPTY));
  return { top: checkoutRoot, root: join(checkoutRoot, TEST_REPOSITORIES_DIRECTORY) };
};

export const judgeTestRepositoriesRoot = async ({ here = hereDirectory, environment = process.env, temporaryDirectory = hostTemporaryDirectory } = {}) => {
  const location = resolveTestRepositoriesRoot({ here, environment });
  if (!location) return { ok: false, fact: `No git work tree at ${here}` };
  const { top: checkoutRoot, root } = location;
  const resolvedHarnessDirectory = realpathSync(here);
  const allowedDirectories = [join(checkoutRoot, CANONICAL_BINARY_DIRECTORY), join(checkoutRoot, MIRROR_BINARY_DIRECTORY)];
  if (!allowedDirectories.includes(resolvedHarnessDirectory)) return { ok: false, fact: `Unexpected harness folder ${here}` };
  const versionModule = join(checkoutRoot, VERSION_MODULE);
  for (const required of [versionModule, join(checkoutRoot, SYNC_SCRIPT)]) {
    if (!existsSync(required)) return { ok: false, fact: `Missing checkout file ${required}` };
  }
  const { FAMILY_DIRS: familyDirectories } = await import(pathToFileURL(versionModule).href);
  if (!Array.isArray(familyDirectories)) return { ok: false, fact: `${versionModule} exports no FAMILY_DIRS list` };
  const realRoot = lstatSync(root, { throwIfNoEntry: false }) ? realpathSync(root) : root;
  for (const directory of familyDirectories) {
    const familyPath = join(checkoutRoot, directory);
    const familyRoot = existsSync(familyPath) ? realpathSync(familyPath) : familyPath;
    if (isInside(familyRoot, realRoot)) return { ok: false, fact: `Fixture root lies inside family directory ${familyRoot}` };
  }
  const ignoreQuery = runGit(['check-ignore', GIT_QUIET_FLAG, `${root}${sep}`], { directory: checkoutRoot, environment });
  const ignoreFailurePrefix = `Cannot check ignore for ${root}: `;
  if (ignoreQuery.error) return { ok: false, fact: ignoreFailurePrefix + (ignoreQuery.error.code ?? ignoreQuery.error.message) };
  if (ignoreQuery.signal) return { ok: false, fact: `${ignoreFailurePrefix}signal ${ignoreQuery.signal}` };
  if (ignoreQuery.status !== SUCCESS) return { ok: false, fact: `Fixture root ${root} is not confirmed ignored: status ${ignoreQuery.status}` };
  const realTemporaryDirectory = realpathSync(temporaryDirectory);
  if (isInside(checkoutRoot, realTemporaryDirectory)) return { ok: false, fact: `Temporary directory ${realTemporaryDirectory} lies inside checkout` };
  return { ok: true, top: checkoutRoot, root, underPosixTemporaryDirectory: isInside(realpathSync(POSIX_TEMPORARY_DIRECTORY), realRoot) };
};

export const NO_FILE_ACCESS = 0o000;
const ROOT_USER_ID = 0;
export const isRoot = process.getuid?.() === ROOT_USER_ID;

export const openSuiteScopes = async (name, options = {}) => {
  const judgment = await judgeTestRepositoriesRoot(options);
  if (!judgment.ok) throw new Error(judgment.fact);
  mkdirSync(judgment.root, RECURSIVE);
  const repositoryScope = mkdtempSync(join(judgment.root, `${name}-`));
  after(() => rmSync(repositoryScope, REMOVE_TREE));
  const temporaryDirectory = mkdtempSync(join(realpathSync(options.temporaryDirectory ?? hostTemporaryDirectory), `${name}-`));
  after(() => rmSync(temporaryDirectory, REMOVE_TREE));
  return { repositoryScope, temporaryDirectory, profileSkip: judgment.underPosixTemporaryDirectory ? `Checkout lies under ${POSIX_TEMPORARY_DIRECTORY}, where the exec wrapper takes its fallback` : false };
};
