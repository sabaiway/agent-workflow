import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { resolveGitLocation } from '../git-env.mjs';
import { computeChangedSurface } from '../changed-surface.mjs';
import { lcovCoveredMap, uncoveredChangedFromLcov } from '../lcov.mjs';
import { digestOf } from '../script-priors/index.mjs';
import { removeAttestationVariables } from './attestation.mjs';
import { findIdenticalCanon, readMirrorPairs } from './mirror-pairs.mjs';

export const LCOV_BASENAME = 'agent-workflow-lcov.info';
export const WORK_TREE = 'work-tree';
export const NOT_A_REPOSITORY = 'not-a-repository';
export const LCOV_UNUSABLE = 'lcov-unusable';
const LCOV_NOT_READ = 'lcov-not-read';
const LCOV_READ = 'lcov-read';
const NO_READ_NOTE = 'an lcov is read only where AW_LCOV_FILE names one, as under run-gates.mjs --final — no lcov was read';
const MISSING_FILE_CODE = 'ENOENT';
const MISSING_PATH_CODES = Object.freeze([MISSING_FILE_CODE, 'ENOTDIR']);
const TEXT_ENCODING = 'utf8';
const LIST_SEPARATOR = ', ';
const NO_WORK_TREE = 'no-work-tree';
const STATUS_READ = 'read';
const STATUS_FAILED = 'failed';

export const composeGitLocationError = (location) => new Error(`git location ${location.state}: ${location.cause}`);

export const resolveLcovPath = (root, environment) => {
  if (environment.AW_LCOV_FILE) return environment.AW_LCOV_FILE;
  const location = resolveGitLocation(root, { env: removeAttestationVariables(environment) });
  if (location.state === WORK_TREE) return join(location.gitDir, LCOV_BASENAME);
  if (location.state === NOT_A_REPOSITORY || location.state === NO_WORK_TREE) return null;
  throw composeGitLocationError(location);
};

// Match lcovCoveredMap's canonical paths; a vanished file keys as absent from coverage.
export const composeCoverageKey = (root, relativePath) => {
  const absolutePath = join(root, relativePath);
  try {
    return realpathSync(absolutePath);
  } catch (error) {
    if (MISSING_PATH_CODES.includes(error?.code)) return absolutePath;
    throw new Error(`cannot resolve the coverage key of ${relativePath} (${error?.code ?? error?.message})`, { cause: error });
  }
};

const readLcovStatus = (lcovPath) => {
  try {
    return { kind: STATUS_READ, lcovFileStatus: lstatSync(lcovPath) };
  } catch (error) {
    return { kind: STATUS_FAILED, error };
  }
};

const listUncovered = ({ coverageKeys, covered, assessable, declared }) =>
  [...assessable].flatMap(([relativePath, lines]) => {
    if (declared.notJudged.includes(relativePath)) return [];
    const uncovered = uncoveredChangedFromLcov(covered, coverageKeys.get(relativePath), lines);
    if (uncovered === null) return [{ path: relativePath }];
    return uncovered.map((line) => ({ path: relativePath, line }));
  });

const listSurfaceNotes = ({ outOfDomain, unsupported }) => [
  ...(outOfDomain.length ? [`out-of-domain changed files (no Node-line coverage claim; covered by their own suites): ${outOfDomain.join(LIST_SEPARATOR)}`] : []),
  ...(unsupported.length ? [`unsupported-source changed files (outside the narrowed Node domain): ${unsupported.join(LIST_SEPARATOR)}`] : []),
];

const composeNoCoverage = (judgeDeclared, note) => ({
  kind: LCOV_NOT_READ, failures: [], notes: [note], lcovSha256: null, declared: judgeDeclared(null),
});

export const checkCoverage = ({ root, environment, judgeDeclared }) => {
  const lcovPath = environment.AW_LCOV_FILE;
  if (!lcovPath) return composeNoCoverage(judgeDeclared, NO_READ_NOTE);
  const lcovStatus = readLcovStatus(lcovPath);
  if (lcovStatus.kind === STATUS_FAILED && lcovStatus.error.code === MISSING_FILE_CODE) {
    return composeNoCoverage(judgeDeclared, `skipped-no-lcov: no lcov file at ${lcovPath} — NO coverage check ran (produce it via the declared unit-tests gate cmd's lcov reporters)`);
  }
  if (lcovStatus.kind !== STATUS_READ || !lcovStatus.lcovFileStatus.isFile()) {
    return {
      kind: LCOV_UNUSABLE, failures: [], notes: [], lcovSha256: null, declared: judgeDeclared(null),
      lcovFailure: { path: resolve(lcovPath), error: lcovStatus.error },
    };
  }
  const surface = computeChangedSurface(root);
  // Bind the digest to the exact bytes the checker consumes, not a second read.
  const lcovBytes = readFileSync(lcovPath);
  const covered = lcovCoveredMap(lcovBytes.toString(TEXT_ENCODING), root);
  const pairs = readMirrorPairs(root);
  const coverageKeys = new Map([...surface.assessable.keys()].map((relativePath) => [
    relativePath, composeCoverageKey(root, findIdenticalCanon(root, { pairs, relativePath }) ?? relativePath),
  ]));
  const declared = judgeDeclared(new Map([...coverageKeys].map(([relativePath, key]) => [relativePath, covered.get(key)])));
  return {
    kind: LCOV_READ, failures: listUncovered({ coverageKeys, covered, assessable: surface.assessable, declared }),
    notes: listSurfaceNotes(surface), lcovSha256: digestOf(lcovBytes), declared,
  };
};
