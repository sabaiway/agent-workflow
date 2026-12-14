import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { writeFixtureText } from '../../../agent-workflow-kit/references/scripts/test-support/index.mjs';
import { GIT_MAX_BUFFER, hermeticGitEnv, stripGitLocationEnv } from '../../../agent-workflow-kit/tools/git-env.mjs';
import { makeFixtureRepo } from '../fixture-repo.mjs';
import { SPACE, SUCCESS_EXIT, TEXT_ENCODING } from '../process-text/index.mjs';
import {
  copyRepositoryTemplate, makeRepositoryTemplate, removeDirectory, GIT_ADD_ARGUMENTS, GIT_COMMIT_ARGUMENTS,
  GIT_CONFIGURATION_OPTION, QUIET_INIT_ARGUMENTS,
} from '../repository-builders/index.mjs';
import { realGit } from './real-git.mjs';

export const DEFAULT_FILE_PATH = 'f.txt';
export const MAIN_BRANCH = 'main';
export const CREATE_PARENTS_OPTIONS = Object.freeze({ recursive: true });

const SCRATCH_PREFIX = 'hostile-git-';
const LABEL_SEPARATOR = '-';
const REPOSITORY_DIRECTORY = 'repo';
const TEMPLATE_LABEL = 'template';
const DEFAULT_FILE_TEXT = 'one\n';
const DEFAULT_FILES = Object.freeze([Object.freeze({ relativePath: DEFAULT_FILE_PATH, text: DEFAULT_FILE_TEXT })]);
const IDENTITY_ARGUMENTS = Object.freeze([
  GIT_CONFIGURATION_OPTION, 'user.name=hostile', GIT_CONFIGURATION_OPTION, 'user.email=hostile@test.invalid',
  GIT_CONFIGURATION_OPTION, 'commit.gpgsign=false', GIT_CONFIGURATION_OPTION, `init.defaultBranch=${MAIN_BRANCH}`,
]);
const EXIT_EVENT = 'exit';
const EXIT_STATUS_LABEL = 'exit status ';

const temporaryRoot = resolve(tmpdir());

const composeScratchPrefix = (label) => `${SCRATCH_PREFIX}${label}${LABEL_SEPARATOR}`;

export const makeHermeticHome = (label, parentDirectory = temporaryRoot) => {
  const home = mkdtempSync(join(parentDirectory, composeScratchPrefix(label)));
  return { home, environment: hermeticGitEnv(process.env, home) };
};

export const readStrippedEnvironment = () => stripGitLocationEnv(process.env);

const runRealGit = (argumentsList, { workingDirectory, environment, input }) =>
  spawnSync(realGit, [...IDENTITY_ARGUMENTS, ...argumentsList], {
    cwd: workingDirectory, env: environment, input, maxBuffer: GIT_MAX_BUFFER, windowsHide: true,
  });

export const describeGitFailure = (gitOutcome) => gitOutcome.stderr?.toString(TEXT_ENCODING)
  || gitOutcome.error?.message || gitOutcome.signal || `${EXIT_STATUS_LABEL}${gitOutcome.status}`;

export const readCheckedGitOutput = (gitOutcome, { argumentsList, workingDirectory }) => {
  if (gitOutcome.error !== undefined || gitOutcome.status !== SUCCESS_EXIT) {
    const commandText = argumentsList.join(SPACE);
    throw new Error(`fixture git ${commandText} failed in ${workingDirectory}: ${describeGitFailure(gitOutcome)}`, { cause: gitOutcome.error });
  }
  return gitOutcome.stdout.toString(TEXT_ENCODING).trim();
};

export const checkRealGit = (argumentsList, options) => readCheckedGitOutput(
  runRealGit(argumentsList, options),
  { argumentsList, workingDirectory: options.workingDirectory },
);

const bindRepositoryRun = (run, repositoryOptions) => (argumentsList, {
  workingDirectory = repositoryOptions.workingDirectory, environment = repositoryOptions.environment, input,
} = {}) => run(argumentsList, { workingDirectory, environment, input });

const makeRepositoryRecord = ({ home, environment }, directory) => {
  const repositoryOptions = { workingDirectory: directory, environment };
  return {
    home, directory, ...repositoryOptions,
    runGit: bindRepositoryRun(runRealGit, repositoryOptions),
    checkGit: bindRepositoryRun(checkRealGit, repositoryOptions),
    writeFile: (relativePath, text) => writeFixtureText(directory, { relativePath, text }),
    remove: () => removeDirectory(home),
  };
};

export const templateDirectory = join(temporaryRoot, `${composeScratchPrefix(TEMPLATE_LABEL)}${randomUUID()}`);
const installedTemplate = join(templateDirectory, REPOSITORY_DIRECTORY);

export const removeTemplateDirectory = () => removeDirectory(templateDirectory);

const buildDefaultTemplate = () => {
  const { home, environment } = makeHermeticHome(TEMPLATE_LABEL, templateDirectory);
  try {
    const buildDirectory = join(templateDirectory, randomUUID());
    const runTemplateGit = (argumentsList) => checkRealGit(argumentsList, { workingDirectory: home, environment });
    makeRepositoryTemplate({ directory: buildDirectory, runner: runTemplateGit, files: DEFAULT_FILES });
    renameSync(buildDirectory, installedTemplate);
  } finally {
    removeDirectory(home);
  }
};

const installDefaultTemplate = () => {
  if (existsSync(installedTemplate)) return;
  try {
    mkdirSync(templateDirectory, CREATE_PARENTS_OPTIONS);
    buildDefaultTemplate();
  } catch (error) {
    removeTemplateDirectory();
    throw error;
  }
  process.on(EXIT_EVENT, removeTemplateDirectory);
};

const populateRepository = ({ directory, checkGit, writeFile }, files) => {
  mkdirSync(directory);
  makeFixtureRepo(checkGit, directory, QUIET_INIT_ARGUMENTS);
  for (const [relativePath, text] of Object.entries(files)) writeFile(relativePath, text);
  checkGit(GIT_ADD_ARGUMENTS);
  checkGit(GIT_COMMIT_ARGUMENTS);
};

const makeRepositoryAtHome = (label) => {
  const hermeticHome = makeHermeticHome(label);
  return makeRepositoryRecord(hermeticHome, join(hermeticHome.home, REPOSITORY_DIRECTORY));
};

const copyDefaultRepository = ({ directory, checkGit }) => {
  installDefaultTemplate();
  copyRepositoryTemplate({ template: installedTemplate, directory, runner: checkGit });
};

export const makeRepository = (label, files) => {
  const repository = makeRepositoryAtHome(label);
  try {
    if (files === undefined) copyDefaultRepository(repository);
    else populateRepository(repository, files);
  } catch (error) {
    repository.remove();
    throw error;
  }
  return repository;
};
