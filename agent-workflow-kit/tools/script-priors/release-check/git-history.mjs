import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { FAMILY_FILE, FAMILY_ROLES } from '../../../references/scripts/family.mjs';
import { PACKAGE_JSON } from '../../../references/scripts/shared/index.mjs';
import { GIT_MAX_BUFFER, stripGitLocationEnv, withGitPath } from '../../git-env.mjs';

const GIT_EXECUTABLE = 'git';
const CHAIN_ARGUMENTS = Object.freeze(['rev-list', '--first-parent', 'HEAD']);
const BLOB_ARGUMENTS = Object.freeze(['cat-file', 'blob']);
const CHAIN_LOCATION = 'the first-parent chain of HEAD';
const SUCCESS_STATUS = 0;
const TEXT_ENCODING = 'utf8';
const LINE_SEPARATOR = '\n';
const FINAL_LINE_SEPARATOR = /\n$/u;
const EMPTY = '';
const COMMIT_PATTERN = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u;
const VERSION_PATTERN = /^[0-9]+\.[0-9]+\.[0-9]+$/u;
export const SCRIPT_DIRECTORY = 'references/scripts';
const DEPLOYED_ROLE = 'deployed';
const OBJECT_TYPE = 'object';
const STRING_TYPE = 'string';

const describeError = (error) => error?.code ? `${error.code}: ${error.message ?? error}` : error?.message ?? String(error);
const isObject = (document) => document !== null && typeof document === OBJECT_TYPE && !Array.isArray(document);

const invokeGit = (runGit, { argumentsList, location }) => {
  try {
    return runGit(argumentsList);
  } catch (error) {
    throw new Error(`${location}: git threw synchronously: ${describeError(error)}`, { cause: error });
  }
};

const readGitBytes = (runGit, { argumentsList, location }) => {
  const gitAnswer = invokeGit(runGit, { argumentsList, location });
  if (!isObject(gitAnswer)) throw new Error(`${location}: git returned no answer`);
  if (gitAnswer.error) throw new Error(`${location}: git failed: ${describeError(gitAnswer.error)}`, { cause: gitAnswer.error });
  if (gitAnswer.signal) throw new Error(`${location}: git killed by signal ${gitAnswer.signal}`);
  if (gitAnswer.status !== SUCCESS_STATUS) throw new Error(`${location}: git exited with status ${gitAnswer.status}: ${gitAnswer.stderr}`);
  if (!Buffer.isBuffer(gitAnswer.stdout)) throw new Error(`${location}: git stdout is not a Buffer`);
  return gitAnswer.stdout;
};

const readChain = (runGit) => {
  const chainText = readGitBytes(runGit, { argumentsList: CHAIN_ARGUMENTS, location: CHAIN_LOCATION })
    .toString(TEXT_ENCODING).replace(FINAL_LINE_SEPARATOR, EMPTY);
  if (!chainText.length) throw new Error(`${CHAIN_LOCATION}: empty answer`);
  const chain = chainText.split(LINE_SEPARATOR);
  if (chain.some((commit) => COMMIT_PATTERN.exec(commit)?.[0] !== commit) || new Set(chain).size !== chain.length) {
    throw new Error(`${CHAIN_LOCATION}: malformed commit list`);
  }
  return chain;
};

const readWorkingBytes = (file) => {
  try {
    return readFileSync(file);
  } catch (error) {
    throw new Error(`${file}: cannot read working-tree file: ${describeError(error)}`, { cause: error });
  }
};

const readJson = (bytes, location) => {
  try {
    return JSON.parse(bytes.toString(TEXT_ENCODING));
  } catch (error) {
    throw new Error(`${location}: invalid JSON: ${describeError(error)}`, { cause: error });
  }
};

const validateVersion = (document, location) => {
  const version = document?.version;
  if (typeof version !== STRING_TYPE || VERSION_PATTERN.exec(version)?.[0] !== version) {
    throw new Error(`${location}: version must be a major.minor.patch string`);
  }
  return version;
};

const validateEntry = (entry, location) => {
  if (!isObject(entry)) throw new Error(`${location}: entries must contain objects`);
  if (typeof entry.path !== STRING_TYPE) throw new Error(`${location}: entry path must be a string`);
  if (!FAMILY_ROLES.includes(entry.role)) throw new Error(`${location}: entry role must be one of ${FAMILY_ROLES.join(', ')}`);
};

const findRepeatedPath = (paths) => paths.find((path, index) => paths.indexOf(path) !== index);

const selectDeployedPaths = (document, location) => {
  if (!Array.isArray(document?.entries)) throw new Error(`${location}: entries must be a list`);
  for (const entry of document.entries) validateEntry(entry, location);
  const repeatedPath = findRepeatedPath(document.entries.map((entry) => entry.path));
  if (repeatedPath !== undefined) throw new Error(`${location}: duplicate path ${repeatedPath}`);
  const paths = document.entries.filter((entry) => entry.role === DEPLOYED_ROLE).map((entry) => entry.path);
  if (!paths.length) throw new Error(`${location}: no deployed entry`);
  return paths;
};

const getScriptPath = (packageFolder, path) => posix.join(packageFolder, SCRIPT_DIRECTORY, path);

const makeSnapshot = ({ readBytes, describeFile }) => {
  const readDocument = (repositoryPath, validate) => {
    const location = describeFile(repositoryPath);
    return validate(readJson(readBytes(location), location), location);
  };
  return {
    readVersion: (packageFolder) => readDocument(posix.join(packageFolder, PACKAGE_JSON), validateVersion),
    readDeployedPaths: (packageFolder) => readDocument(getScriptPath(packageFolder, FAMILY_FILE), selectDeployedPaths),
    readBody: ({ packageFolder, path }) => readBytes(describeFile(getScriptPath(packageFolder, path))),
  };
};

const makeGitRunner = ({ root, environment }) => (gitArguments) => spawnSync(GIT_EXECUTABLE, gitArguments, {
  cwd: root, env: withGitPath(stripGitLocationEnv(environment)), encoding: null, maxBuffer: GIT_MAX_BUFFER, windowsHide: true,
});

export const readReleaseViews = ({ root, environment = {}, runGit = makeGitRunner({ root, environment }) }) => {
  const chain = readChain(runGit);
  return {
    chain,
    readCommit: (commit) => makeSnapshot({
      describeFile: (repositoryPath) => `${commit}:${repositoryPath}`,
      readBytes: (location) => readGitBytes(runGit, { argumentsList: [...BLOB_ARGUMENTS, location], location }),
    }),
    workingTree: makeSnapshot({
      describeFile: (repositoryPath) => join(root, repositoryPath),
      readBytes: readWorkingBytes,
    }),
  };
};
