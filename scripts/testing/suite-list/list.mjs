import { spawnSync } from 'node:child_process';
import { lstatSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { GIT_MAX_BUFFER, resolveGitLocation, stripGitLocationEnv } from '../../../agent-workflow-kit/tools/git-env.mjs';
import { WORK_TREE, findIdenticalCanon } from '../../../agent-workflow-kit/tools/coverage-check/index.mjs';
import {
  checkExactKeys, decodeStrictText, isCleanRepositoryPath, parseStrictConfiguration, readConfigurationFileBytes, stripTreeSuffix,
} from '../../../agent-workflow-kit/tools/strict-configuration/index.mjs';

const SCHEMA = 1;
const LIST_KEYS = Object.freeze(['schema', 'suites', 'exclusions']);
const EXCLUSION_KEYS = Object.freeze(['path', 'reason']);
const SEPARATOR = '/';
const TEST_SUFFIX = '.test.mjs';
const FIRST_INDEX = 0;
const LAST_ITEM = -1;
const PARENT_SEGMENTS_END = -1;
const DELIMITER_WIDTH = 1;
const HEX_ENCODING = 'hex';
const PAIR_SEPARATOR = ' and ';
const STRING_TYPE = 'string';
const SUITES_NOT_ARRAY = '"suites" must be an array';
const EXCLUSIONS_NOT_ARRAY = '"exclusions" must be an array';
const EMPTY_SUITES_ARRAY = 'empty suites array';
const UNTERMINATED_LISTING = 'git ls-files returned an unterminated path';
const MISSING_PATH_CODES = Object.freeze(['ENOENT', 'ENOTDIR']);
const MISSING_SUITE = 'missing-suite';
const EMPTY_SUITE = 'empty-suite';
const UNMATCHED_EXCLUSION = 'unmatched-exclusion';
const NOT_REGULAR_TEST_FILE = 'not-regular-test-file';
const UNREACHED_TEST_FILE = 'unreached-test-file';
const GIT_LISTING_FAILED = 'git-listing-failed';
const GIT_LISTED = 'git-listed';
const GIT = 'git';
const LIST_ARGUMENTS = Object.freeze(['ls-files', '-z', '--cached', '--others', '--exclude-standard']);
const NUL_BYTE = 0;
const SUCCESS = 0;
const ABSENT = 'absent';
const DIRECTORY = 'directory';
const REGULAR = 'regular';
const SYMBOLIC_LINK = 'symbolic-link';
const NON_REGULAR = 'non-regular';
const ABSENT_LIST = 'unreadable (absent)';

const refuseList = (listPath, defect) => new Error(`${listPath}: ${defect}`);

const readListBytes = (listPath) => {
  const bytes = readConfigurationFileBytes(listPath, listPath);
  if (bytes === undefined) throw refuseList(listPath, ABSENT_LIST);
  return bytes;
};

const checkSuite = (suite, listPath) => {
  if (!isCleanRepositoryPath(suite) || !suite.endsWith(SEPARATOR)) {
    throw refuseList(listPath, `invalid suite path ${JSON.stringify(suite)}`);
  }
};

const checkExclusion = (exclusion, listPath) => {
  checkExactKeys(exclusion, { keys: EXCLUSION_KEYS, filePath: listPath });
  const { path, reason } = exclusion;
  if (!isCleanRepositoryPath(path) || !path.endsWith(TEST_SUFFIX)) {
    throw refuseList(listPath, `invalid exclusion path ${JSON.stringify(path)}`);
  }
  if (typeof reason !== STRING_TYPE || !reason.trim()) throw refuseList(listPath, `invalid reason for ${JSON.stringify(path)}`);
};

const isNested = (first, second) => first.startsWith(second) || second.startsWith(first);

const checkSuiteOverlap = (suites, listPath) => {
  const overlap = suites.flatMap((suite, index) => suites.slice(FIRST_INDEX, index)
    .filter((earlier) => isNested(suite, earlier)).map((earlier) => [earlier, suite])).at(FIRST_INDEX);
  if (overlap !== undefined) throw refuseList(listPath, `overlapping suites ${overlap.map((suite) => JSON.stringify(suite)).join(PAIR_SEPARATOR)}`);
};

const checkExclusionDuplicates = (exclusions, listPath) => {
  const paths = exclusions.map(({ path }) => path);
  const duplicate = paths.find((path, index) => paths.indexOf(path) !== index);
  if (duplicate !== undefined) throw refuseList(listPath, `duplicate exclusion ${JSON.stringify(duplicate)}`);
};

export const readSuiteList = (listPath) => {
  const list = parseStrictConfiguration(readListBytes(listPath), listPath);
  checkExactKeys(list, { keys: LIST_KEYS, filePath: listPath });
  if (list.schema !== SCHEMA) throw refuseList(listPath, `schema must be ${SCHEMA}`);
  if (!Array.isArray(list.suites)) throw refuseList(listPath, SUITES_NOT_ARRAY);
  if (!Array.isArray(list.exclusions)) throw refuseList(listPath, EXCLUSIONS_NOT_ARRAY);
  if (!list.suites.length) throw refuseList(listPath, EMPTY_SUITES_ARRAY);
  list.suites.forEach((suite) => checkSuite(suite, listPath));
  checkSuiteOverlap(list.suites, listPath);
  list.exclusions.forEach((exclusion) => checkExclusion(exclusion, listPath));
  checkExclusionDuplicates(list.exclusions, listPath);
  return list;
};

const composeGitFailure = (root, cause) => ({ kind: GIT_LISTING_FAILED, cause: `git ls-files at ${root}: ${cause}` });

const listRecords = (bytes) => {
  if (bytes.length && bytes.at(LAST_ITEM) !== NUL_BYTE) throw new Error(UNTERMINATED_LISTING);
  const ends = [...bytes.keys()].filter((index) => bytes[index] === NUL_BYTE);
  const starts = [FIRST_INDEX, ...ends.map((end) => end + DELIMITER_WIDTH)];
  return ends.map((end, index) => bytes.subarray(starts[index], end));
};

const decodeRecord = (record) => {
  try {
    return decodeStrictText(record);
  } catch (error) {
    throw new Error(`git listed a path that is not UTF-8 (hex ${record.toString(HEX_ENCODING)})`, { cause: error });
  }
};

const decodeTestPaths = (bytes) => {
  const suffix = Buffer.from(TEST_SUFFIX);
  const records = listRecords(bytes).filter((record) => record.subarray(-suffix.length).equals(suffix));
  return [...new Set(records.map(decodeRecord))].sort();
};

const readGitListing = (root, environment) => {
  try {
    const strippedEnvironment = stripGitLocationEnv(environment);
    const location = resolveGitLocation(root, { env: strippedEnvironment });
    if (location.state !== WORK_TREE) return composeGitFailure(root, `${location.state}: ${location.cause}`);
    if (realpathSync(location.top) !== realpathSync(root)) return composeGitFailure(root, `git work tree is ${location.top}`);
    const child = spawnSync(GIT, LIST_ARGUMENTS, { cwd: root, env: strippedEnvironment, maxBuffer: GIT_MAX_BUFFER });
    if (child.error) return composeGitFailure(root, child.error.message);
    if (child.signal) return composeGitFailure(root, `signal ${child.signal}`);
    if (child.status !== SUCCESS) return composeGitFailure(root, `exit ${child.status}: ${String(child.stderr).trim()}`);
    return { kind: GIT_LISTED, paths: decodeTestPaths(child.stdout) };
  } catch (error) {
    return composeGitFailure(root, error?.message ?? String(error));
  }
};

const readPathKind = (path) => {
  try {
    const status = lstatSync(path);
    if (status.isDirectory()) return DIRECTORY;
    if (status.isFile()) return REGULAR;
    if (status.isSymbolicLink()) return SYMBOLIC_LINK;
    return NON_REGULAR;
  } catch (error) {
    if (MISSING_PATH_CODES.includes(error.code)) return ABSENT;
    throw new Error(`${path}: unreadable (${error.code ?? error.message})`, { cause: error });
  }
};

// docs/ai/specs/testing/suite-list.md: a linked folder above makes the path not regular; any other non-folder leaves nothing standing.
const readTreePathKind = (root, relativePath) => {
  const folders = relativePath.split(SEPARATOR).slice(FIRST_INDEX, PARENT_SEGMENTS_END);
  const folderPaths = folders.map((folder, index) => join(root, ...folders.slice(FIRST_INDEX, index), folder));
  for (const folderPath of folderPaths) {
    const kind = readPathKind(folderPath);
    if (kind === SYMBOLIC_LINK) return NON_REGULAR;
    if (kind !== DIRECTORY) return ABSENT;
  }
  const kind = readPathKind(join(root, relativePath));
  return kind === SYMBOLIC_LINK ? NON_REGULAR : kind;
};

const reaches = (suites, path) => suites.some((suite) => path.startsWith(suite));

const composeInventory = (root, paths) => paths.map((path) => ({ path, kind: readTreePathKind(root, path) }))
  .filter(({ kind }) => kind !== ABSENT);

const selectFiles = (root, { inventory, list, pairs, exclusions }) => {
  const candidates = new Set(inventory.filter(({ path, kind }) => kind === REGULAR && reaches(list.suites, path) && !exclusions.has(path)).map(({ path }) => path));
  const omitted = new Set(inventory.filter(({ path }) => candidates.has(findIdenticalCanon(root, { pairs, relativePath: path }))).map(({ path }) => path));
  const files = [...candidates].filter((path) => !omitted.has(path)).sort();
  return { files, omitted };
};

const judgeSuite = (root, { suite, files }) => {
  if (readTreePathKind(root, stripTreeSuffix(suite)) !== DIRECTORY) return [{ kind: MISSING_SUITE, path: suite }];
  if (!files.some((path) => path.startsWith(suite))) return [{ kind: EMPTY_SUITE, path: suite }];
  return [];
};

const judgeFile = ({ path, kind }, { list, omitted, exclusions }) => {
  if (reaches(list.suites, path)) return kind === REGULAR ? [] : [{ kind: NOT_REGULAR_TEST_FILE, path }];
  if (exclusions.has(path) || omitted.has(path)) return [];
  return [{ kind: UNREACHED_TEST_FILE, path }];
};

export const inspectSuiteList = (root, { list, pairs, environment }) => {
  const listing = readGitListing(root, environment);
  if (listing.kind === GIT_LISTING_FAILED) return { files: [], findings: [listing] };
  const inventory = composeInventory(root, listing.paths);
  const listed = new Set(listing.paths);
  const exclusions = new Set(list.exclusions.map(({ path }) => path));
  const { files, omitted } = selectFiles(root, { inventory, list, pairs, exclusions });
  const findings = [
    ...list.suites.flatMap((suite) => judgeSuite(root, { suite, files })),
    ...[...exclusions].filter((path) => !listed.has(path)).map((path) => ({ kind: UNMATCHED_EXCLUSION, path })),
    ...inventory.flatMap((entry) => judgeFile(entry, { list, omitted, exclusions })),
  ];
  return { files, findings };
};

export const judgeSuiteList = (root, { list, pairs, environment }) => inspectSuiteList(root, { list, pairs, environment }).findings;
export const describeFinding = (finding) => `${finding.kind}: ${JSON.stringify(finding.path ?? finding.cause)}`;

export const expandSuiteList = (root, { list, pairs, environment }) => {
  const { files, findings } = inspectSuiteList(root, { list, pairs, environment });
  const listingFailure = findings.find((finding) => finding.kind === GIT_LISTING_FAILED);
  if (listingFailure !== undefined) throw new Error(describeFinding(listingFailure));
  return files;
};
