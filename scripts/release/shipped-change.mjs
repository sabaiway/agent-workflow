import {
  appendFileSync as appendFileSynchronously,
  readFileSync as readFileSynchronously,
  realpathSync as resolveRealPathSynchronously,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath as convertFileAddressToPath } from 'node:url';
import { fail, readTagTemplate } from './dispatch-publish.mjs';
import { runGitProcess } from '../../agent-workflow-kit/tools/git-process/index.mjs';
import { stripGitLocationEnv as removeGitVariables } from '../../agent-workflow-kit/tools/git-env.mjs';

const EXIT_SUCCESS = 0;
const EXIT_CHANGE = 1;
const EXIT_FAILURE = 2;
const TEXT_ENCODING = 'utf8';
const OBJECT_TYPE = 'object';
const STRING_TYPE = 'string';
const EMPTY_TEXT = '';
const LINE_FEED = '\n';
const TRAILING_LINE_FEED = /\n$/u;
const TAB = '\t';
const NULL_CHARACTER = '\0';
const SPACE = ' ';
const LIST_SEPARATOR = ', ';
const EMPTY_LIST_LABEL = 'none';

const WORKFLOW = '.github/workflows/_publish-one.yml';
const PACKAGE_MANIFEST_FILENAME = 'package.json';
const COVERED_ROOT_PATHS = Object.freeze(['.gitattributes', '.gitignore', '.npmignore', PACKAGE_MANIFEST_FILENAME]);
const PACK_SCRIPTS = Object.freeze(['prepack', 'prepare', 'postpack']);
const BUNDLED_DEPENDENCY_KEYS = Object.freeze(['bundleDependencies', 'bundledDependencies']);

const JUDGE_FLAGS = Object.freeze({
  root: '--root',
  directory: '--dir',
  targetRevision: '--to',
  packRecordFile: '--packed',
  packumentFile: '--packument',
  outputFile: '--github-output',
});
const FILENAME_FLAG = '--filename';
const FLAG_PREFIX = '--';
const FLAG_PAIR_SIZE = 2;
const FLAG_VALUE_OFFSET = 1;
const SCRIPT_PATH_POSITION = 1;
const SCRIPT_ARGUMENT_START = 2;
const SINGLE_PACK_ENTRY = 1;
const EMPTY_LENGTH = 0;
const CURRENT_DIRECTORY = '.';
const PARENT_DIRECTORY = '..';
const OPTION_PREFIX = '-';
const DIRECTORY_SEPARATOR = '/';

const GIT_LOCALE = 'C';
const ORIGIN = 'origin';
const REVISION_COMMAND = 'rev-parse';
const VERIFY_COMMIT_ARGUMENTS = Object.freeze([REVISION_COMMAND, '--verify', '--end-of-options']);
const TOP_LEVEL_ARGUMENTS = Object.freeze([REVISION_COMMAND, '--show-toplevel']);
const SHOW_COMMAND = 'show';
const LIST_REMOTE_COMMAND = 'ls-remote';
const FETCH_ARGUMENTS = Object.freeze(['fetch', '--no-tags', ORIGIN]);
const DIFF_ARGUMENTS = Object.freeze(['--literal-pathspecs', 'diff', '--name-only', '--no-renames', '-z']);
const PATHSPEC_SEPARATOR = '--';
const COMMIT_HASH = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/iu;
const COMMIT_SUFFIX = '^{commit}';
const TAG_REFERENCE_PREFIX = 'refs/tags/';
const PEELED_TAG_SUFFIX = '^{}';
const UNREADABLE_GIT_OUTCOME = 'unreadable result';
const ROOT_MISMATCH = 'git top level does not equal root';
const MISSING_VERSION_MESSAGE = 'expected a string version';

const TAG_ABSENT = 'absent';
const TAG_CURRENT_LIGHTWEIGHT = 'currentLightweight';
const TAG_CURRENT_ANNOTATED = 'currentAnnotated';
const TAG_ELSEWHERE = 'elsewhere';
const ABSENT_TAG_LABEL = 'absent';
const NO_OPERATION_OUTPUT_PREFIX = 'noop=';
const REFUSAL = 'refusal';
const NO_OPERATION = 'noOperation';
const YES = 'yes';
const NO = 'no';
const EQUAL_ELSEWHERE_LINE = 'equal integrities, tag at another commit';
const EQUAL_REPAIR_LINE = 'equal integrities, repair the absent or current tag';
const DIFFERING_REPAIR_LINE = 'differing integrities, repair the current lightweight tag';
const UNCHANGED_SOURCE_LINE = 'differing integrities, unchanged covered source and no pack declarations';

const ERROR_PREFIX = '::error::';
const PERCENT_SIGN_PATTERN = /%/gu;
const CARRIAGE_RETURN_PATTERN = /\r/gu;
const LINE_FEED_PATTERN = /\n/gu;
const ESCAPED_PERCENT_SIGN = '%25';
const ESCAPED_CARRIAGE_RETURN = '%0D';
const ESCAPED_LINE_FEED = '%0A';

const parseJson = (text, label) => {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw fail(EXIT_FAILURE, `${label}: invalid JSON (${error.message})`);
  }
};

export const readPackRecord = (text, label) => {
  const packRecord = parseJson(text, label);
  const packEntries = packRecord && typeof packRecord === OBJECT_TYPE ? Object.values(packRecord) : [];
  const [packEntry] = packEntries;
  if (packEntries.length !== SINGLE_PACK_ENTRY || !packEntry || typeof packEntry !== OBJECT_TYPE || Array.isArray(packEntry)
    || typeof packEntry.filename !== STRING_TYPE || typeof packEntry.integrity !== STRING_TYPE) {
    throw fail(EXIT_FAILURE, `${label}: expected one pack entry with string filename and integrity`);
  }
  return { filename: packEntry.filename, integrity: packEntry.integrity };
};

const readTextFile = (filePath) => {
  try {
    return readFileSynchronously(filePath, TEXT_ENCODING);
  } catch (error) {
    throw fail(EXIT_FAILURE, `${filePath}: cannot read (${error.message})`);
  }
};

const createGitReader = ({ root, environment, runGit }) => async (commandArguments) => {
  try {
    const processOutcome = await runGit(commandArguments, {
      cwd: root, env: { ...removeGitVariables(environment), LC_ALL: GIT_LOCALE },
    });
    if (processOutcome?.error || processOutcome?.signal || processOutcome?.killedByDeadline
      || processOutcome?.status !== EXIT_SUCCESS || typeof processOutcome.stdout !== STRING_TYPE) {
      throw new Error(processOutcome?.error?.message ?? processOutcome?.signal ?? processOutcome?.stderr ?? UNREADABLE_GIT_OUTCOME);
    }
    return processOutcome.stdout;
  } catch (error) {
    throw fail(EXIT_FAILURE, `${root}: git ${commandArguments.join(SPACE)} failed (${error.message})`);
  }
};

const removeTrailingLineFeed = (text) => text.replace(TRAILING_LINE_FEED, EMPTY_TEXT);

const readCommit = async (readGit, revision) => {
  const commitHash = removeTrailingLineFeed(await readGit([...VERIFY_COMMIT_ARGUMENTS, `${revision}${COMMIT_SUFFIX}`]));
  if (!COMMIT_HASH.test(commitHash)) {
    throw fail(EXIT_FAILURE, `git ${REVISION_COMMAND}: invalid commit for ${revision}: ${commitHash}`);
  }
  return commitHash;
};

const checkRoot = async (root, readGit) => {
  const reportedRoot = removeTrailingLineFeed(await readGit([...TOP_LEVEL_ARGUMENTS]));
  try {
    if (!reportedRoot || resolveRealPathSynchronously(resolve(root, reportedRoot)) !== resolveRealPathSynchronously(root)) {
      throw new Error(ROOT_MISMATCH);
    }
  } catch (error) {
    throw fail(EXIT_FAILURE, `${root}: invalid repository root (${error.message})`);
  }
};

const readReleaseTag = ({ root, directory, version }) => {
  const workflowText = readTextFile(join(root, WORKFLOW));
  try {
    return readTagTemplate(workflowText)(directory, version);
  } catch (error) {
    throw fail(EXIT_FAILURE, error.message);
  }
};

const readOriginTag = async ({ readGit, tag, targetCommit }) => {
  const tagReference = TAG_REFERENCE_PREFIX + tag;
  const peeledReference = tagReference + PEELED_TAG_SUFFIX;
  const remoteOutput = await readGit([LIST_REMOTE_COMMAND, ORIGIN, tagReference, peeledReference]);
  const tagCommits = new Map();
  for (const referenceLine of removeTrailingLineFeed(remoteOutput).split(LINE_FEED).filter(Boolean)) {
    const [commitHash, referenceName, extraField] = referenceLine.split(TAB);
    if (![tagReference, peeledReference].includes(referenceName) || !COMMIT_HASH.test(commitHash)
      || extraField !== undefined || tagCommits.has(referenceName)) {
      throw fail(EXIT_FAILURE, `git ${LIST_REMOTE_COMMAND}: invalid tag answer ${referenceLine}`);
    }
    tagCommits.set(referenceName, commitHash);
  }
  if (tagCommits.has(peeledReference) && !tagCommits.has(tagReference)) {
    throw fail(EXIT_FAILURE, `git ${LIST_REMOTE_COMMAND}: missing ${tagReference}`);
  }
  const commit = tagCommits.get(peeledReference) ?? tagCommits.get(tagReference);
  if (!commit) return { placement: TAG_ABSENT };
  if (commit !== targetCommit) return { placement: TAG_ELSEWHERE, commit };
  if (tagCommits.has(peeledReference)) return { placement: TAG_CURRENT_ANNOTATED, commit };
  return { placement: TAG_CURRENT_LIGHTWEIGHT };
};

const readChangedPaths = async (readGit, { tagCommit, targetCommit, directory }) => {
  await readGit([...FETCH_ARGUMENTS, tagCommit]);
  const changedPathOutput = await readGit([
    ...DIFF_ARGUMENTS, tagCommit, targetCommit, PATHSPEC_SEPARATOR, directory, ...COVERED_ROOT_PATHS,
  ]);
  return changedPathOutput.split(NULL_CHARACTER).filter(Boolean);
};

const createRefusal = (exitCode, judgmentLine) => ({ kind: REFUSAL, exitCode, judgmentLine });
const createNoOperation = (noOperation, judgmentLine) => ({ kind: NO_OPERATION, noOperation, judgmentLine });
const formatList = (items) => items.join(LIST_SEPARATOR) || EMPTY_LIST_LABEL;

const refuseShippedChange = ({ directory, version, freshIntegrity, publishedIntegrity, tag, declaredKeys }, { tagLocation, changedPaths }) =>
  createRefusal(EXIT_CHANGE, `${directory} ${version}: fresh ${freshIntegrity}, published ${publishedIntegrity}; tag ${tag} `
    + `${tagLocation}; changed paths: ${formatList(changedPaths)}; `
    + `declared keys: ${formatList(declaredKeys)}; bump the version and ship a new release`);

const judgeTagAtAnotherCommit = async (readGit, { packageFacts, tagCommit }) => {
  const { targetCommit, directory, declaredKeys } = packageFacts;
  const changedPaths = await readChangedPaths(readGit, { tagCommit, targetCommit, directory });
  if (changedPaths.length === EMPTY_LENGTH && declaredKeys.length === EMPTY_LENGTH) {
    return createNoOperation(YES, UNCHANGED_SOURCE_LINE);
  }
  return refuseShippedChange(packageFacts, { tagLocation: tagCommit, changedPaths });
};

const judgeFacts = (readGit, packageFacts) => {
  const { freshIntegrity, publishedIntegrity, tag, originTag } = packageFacts;
  const integritiesMatch = freshIntegrity === publishedIntegrity;
  switch (originTag.placement) {
    case TAG_ABSENT:
      if (integritiesMatch) return createNoOperation(NO, EQUAL_REPAIR_LINE);
      return refuseShippedChange(packageFacts, { tagLocation: ABSENT_TAG_LABEL, changedPaths: [] });
    case TAG_CURRENT_ANNOTATED:
      return createRefusal(EXIT_FAILURE, `annotated tag ${tag} at ${originTag.commit}`);
    case TAG_CURRENT_LIGHTWEIGHT:
      return createNoOperation(NO, integritiesMatch ? EQUAL_REPAIR_LINE : DIFFERING_REPAIR_LINE);
    case TAG_ELSEWHERE:
      if (integritiesMatch) return createNoOperation(YES, EQUAL_ELSEWHERE_LINE);
      return judgeTagAtAnotherCommit(readGit, { packageFacts, tagCommit: originTag.commit });
  }
};

const readManifest = async (readGit, { directory, targetRevision, targetCommit }) => {
  const manifestPath = `${directory}${DIRECTORY_SEPARATOR}${PACKAGE_MANIFEST_FILENAME}`;
  const manifestLabel = `${manifestPath} at ${targetRevision}`;
  const manifest = parseJson(await readGit([SHOW_COMMAND, `${targetCommit}:${manifestPath}`]), manifestLabel);
  if (!manifest || typeof manifest !== OBJECT_TYPE || typeof manifest.version !== STRING_TYPE) {
    throw fail(EXIT_FAILURE, `${manifestLabel}: ${MISSING_VERSION_MESSAGE}`);
  }
  return manifest;
};

const readPublishedIntegrity = (packumentFile, version) => {
  const packument = parseJson(readTextFile(packumentFile), packumentFile);
  const publishedIntegrity = packument?.versions?.[version]?.dist?.integrity;
  if (typeof publishedIntegrity !== STRING_TYPE) {
    throw fail(EXIT_FAILURE, `${packumentFile}: missing integrity for version ${version}`);
  }
  return publishedIntegrity;
};

export const judgeShippedChange = async ({
  root, directory, targetRevision, packRecordFile, packumentFile, environment,
}, { runGit = runGitProcess } = {}) => {
  if (typeof directory !== STRING_TYPE || !directory || directory === CURRENT_DIRECTORY || directory === PARENT_DIRECTORY
    || directory.startsWith(OPTION_PREFIX) || directory.includes(DIRECTORY_SEPARATOR)) {
    throw fail(EXIT_FAILURE, `invalid ${JUDGE_FLAGS.directory} ${directory}: expected one folder segment`);
  }
  const { integrity: freshIntegrity } = readPackRecord(readTextFile(packRecordFile), packRecordFile);
  const readGit = createGitReader({ root, environment, runGit });
  await checkRoot(root, readGit);
  const targetCommit = await readCommit(readGit, targetRevision);
  const manifest = await readManifest(readGit, { directory, targetRevision, targetCommit });
  const { version } = manifest;
  const publishedIntegrity = readPublishedIntegrity(packumentFile, version);
  const tag = readReleaseTag({ root, directory, version });
  const originTag = await readOriginTag({ readGit, tag, targetCommit });
  const declaredKeys = [
    ...PACK_SCRIPTS.filter((scriptName) => Object.hasOwn(manifest.scripts ?? {}, scriptName)),
    ...BUNDLED_DEPENDENCY_KEYS.filter((dependencyKey) => Object.hasOwn(manifest, dependencyKey)),
  ];
  const judgment = await judgeFacts(readGit, {
    directory, version, freshIntegrity, publishedIntegrity, tag, originTag, declaredKeys, targetCommit,
  });
  switch (judgment.kind) {
    case REFUSAL:
      throw fail(judgment.exitCode, judgment.judgmentLine);
    case NO_OPERATION:
      return { noOperation: judgment.noOperation, judgmentLine: judgment.judgmentLine };
  }
};

const parseFlags = (commandArguments) => {
  const requiredFlags = commandArguments.includes(FILENAME_FLAG) ? [FILENAME_FLAG] : Object.values(JUDGE_FLAGS);
  const flags = new Map();
  for (const argumentPosition of commandArguments.keys()) {
    if (argumentPosition % FLAG_PAIR_SIZE) continue;
    const flag = commandArguments[argumentPosition];
    if (!requiredFlags.includes(flag)) throw fail(EXIT_FAILURE, `unexpected argument ${flag}`);
    if (flags.has(flag)) throw fail(EXIT_FAILURE, `repeated flag ${flag}`);
    const flagValue = commandArguments[argumentPosition + FLAG_VALUE_OFFSET];
    if (!flagValue || flagValue.startsWith(FLAG_PREFIX)) throw fail(EXIT_FAILURE, `missing value for ${flag}`);
    flags.set(flag, flagValue);
  }
  for (const flag of requiredFlags) {
    if (!flags.has(flag)) throw fail(EXIT_FAILURE, `missing flag ${flag}`);
  }
  return flags;
};

const escapeWorkflowMessage = (message) => String(message)
  .replace(PERCENT_SIGN_PATTERN, ESCAPED_PERCENT_SIGN)
  .replace(CARRIAGE_RETURN_PATTERN, ESCAPED_CARRIAGE_RETURN)
  .replace(LINE_FEED_PATTERN, ESCAPED_LINE_FEED);

export const runCli = async ({ commandArguments, environment, standardOutput, standardError, runGit }) => {
  try {
    const flags = parseFlags(commandArguments);
    if (flags.has(FILENAME_FLAG)) {
      const packRecordFile = flags.get(FILENAME_FLAG);
      const { filename } = readPackRecord(readTextFile(packRecordFile), packRecordFile);
      standardOutput.write(filename + LINE_FEED);
      return EXIT_SUCCESS;
    }
    const { outputFile, ...judgeInputs } = Object.fromEntries(
      Object.entries(JUDGE_FLAGS).map(([inputName, flag]) => [inputName, flags.get(flag)]),
    );
    const { noOperation, judgmentLine } = await judgeShippedChange({ ...judgeInputs, environment }, { runGit });
    appendFileSynchronously(outputFile, NO_OPERATION_OUTPUT_PREFIX + noOperation + LINE_FEED);
    standardOutput.write(escapeWorkflowMessage(judgmentLine) + LINE_FEED);
    return EXIT_SUCCESS;
  } catch (error) {
    standardError.write(ERROR_PREFIX + escapeWorkflowMessage(error.message) + LINE_FEED);
    return error.exitCode === EXIT_CHANGE ? EXIT_CHANGE : EXIT_FAILURE;
  }
};

const checkDirectRun = () => {
  const scriptArgument = process.argv[SCRIPT_PATH_POSITION];
  return Boolean(scriptArgument)
    && resolveRealPathSynchronously(scriptArgument) === resolveRealPathSynchronously(convertFileAddressToPath(import.meta.url));
};

if (checkDirectRun()) {
  process.exitCode = await runCli({
    commandArguments: process.argv.slice(SCRIPT_ARGUMENT_START),
    environment: process.env,
    standardOutput: process.stdout,
    standardError: process.stderr,
  });
}
