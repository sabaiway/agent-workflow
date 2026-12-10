import { join } from 'node:path';
import { COVERAGE_MIRRORS } from '../../references/scripts/shared/index.mjs';
import { readFileBytesNoFollowCapped } from '../fs-read-nofollow.mjs';
import { assertContainedRealPath } from '../fs-safe.mjs';
import { checkExactKeys, isCleanRepositoryPath, parseStrictConfiguration, readConfigurationFileBytes, stripTreeSuffix } from '../strict-configuration/index.mjs';

export const MIRROR_PAIRS_SCHEMA = 1;
// See docs/ai/specs/kit/coverage-check.md: a larger counterpart answers nothing, so its mirror is judged as itself.
export const COMPARED_FILE_CAP = 67_108_864;
const CONFIGURATION_KEYS = Object.freeze(['schema', 'pairs']);
const PAIR_KEYS = Object.freeze(['canon', 'mirror']);
const SEPARATOR = '/';
const OK_OUTCOME = 'ok';
const PAIRS_NOT_ARRAY = '"pairs" must be an array';

const refusePairs = (defect) => new Error(`${COVERAGE_MIRRORS}: ${defect}`);

const checkPath = (path) => {
  if (!isCleanRepositoryPath(path)) throw refusePairs(`invalid path ${JSON.stringify(path)}`);
};

const checkPair = (pair) => {
  checkExactKeys(pair, { keys: PAIR_KEYS, filePath: COVERAGE_MIRRORS });
  checkPath(pair.canon);
  checkPath(pair.mirror);
  if (pair.canon.endsWith(SEPARATOR) !== pair.mirror.endsWith(SEPARATOR)) {
    throw refusePairs(`mixed file and tree ends ${JSON.stringify(pair.canon)} and ${JSON.stringify(pair.mirror)}`);
  }
};

const overlaps = (first, second) => {
  const firstPath = stripTreeSuffix(first);
  const secondPath = stripTreeSuffix(second);
  return firstPath === secondPath || firstPath.startsWith(secondPath + SEPARATOR) || secondPath.startsWith(firstPath + SEPARATOR);
};

const checkOverlap = (pair, pairs) => {
  const otherEnds = pairs.flatMap((other) => other === pair ? [other.canon] : [other.canon, other.mirror]);
  const overlappingEnd = otherEnds.find((end) => overlaps(pair.mirror, end));
  if (overlappingEnd !== undefined) {
    throw refusePairs(`overlapping ends ${JSON.stringify(pair.mirror)} and ${JSON.stringify(overlappingEnd)}`);
  }
};

export const readMirrorPairs = (root) => {
  const bytes = readConfigurationFileBytes(join(root, COVERAGE_MIRRORS), COVERAGE_MIRRORS);
  if (bytes === undefined) return [];
  const configuration = parseStrictConfiguration(bytes, COVERAGE_MIRRORS);
  checkExactKeys(configuration, { keys: CONFIGURATION_KEYS, filePath: COVERAGE_MIRRORS });
  if (configuration.schema !== MIRROR_PAIRS_SCHEMA) throw refusePairs(`schema must be ${MIRROR_PAIRS_SCHEMA}`);
  if (!Array.isArray(configuration.pairs)) throw refusePairs(PAIRS_NOT_ARRAY);
  configuration.pairs.forEach(checkPair);
  configuration.pairs.forEach((pair) => checkOverlap(pair, configuration.pairs));
  return configuration.pairs;
};

const composeCanon = (pair, relativePath) => {
  if (pair.mirror === relativePath) return pair.canon;
  if (pair.mirror.endsWith(SEPARATOR) && relativePath.startsWith(pair.mirror)) {
    return pair.canon + relativePath.slice(pair.mirror.length);
  }
  return undefined;
};

const readRealFile = (root, relativePath) => {
  const target = join(root, relativePath);
  try {
    assertContainedRealPath(root, target);
  } catch {
    // See docs/ai/specs/kit/coverage-check.md: a linked folder, or a folder that cannot be checked, lends no coverage.
    return undefined;
  }
  const readOutcome = readFileBytesNoFollowCapped(target, COMPARED_FILE_CAP);
  return readOutcome.outcome === OK_OUTCOME ? readOutcome.bytes : undefined;
};

export const findIdenticalCanon = (root, { pairs, relativePath }) => {
  if (!isCleanRepositoryPath(relativePath)) return undefined;
  const canon = pairs.map((pair) => composeCanon(pair, relativePath)).find((path) => path !== undefined);
  if (canon === undefined) return undefined;
  const mirrorBytes = readRealFile(root, relativePath);
  const canonBytes = readRealFile(root, canon);
  return mirrorBytes && canonBytes && mirrorBytes.equals(canonBytes) ? canon : undefined;
};
