import { join } from 'node:path';
import { COVERAGE_MIRRORS, DOCS, DOCS_TREE } from '../../agent-workflow-memory/references/scripts/shared/index.mjs';
import { MIRROR_PAIRS_SCHEMA } from '../../agent-workflow-kit/tools/coverage-check/index.mjs';
import { SINGLE_TARGET, composeWriteChange, summarizePlan } from './changes.mjs';
import { refuseGeneratedFile } from './generated-region.mjs';
import { MIRROR_PAIRS } from './manifest.mjs';
import { readTargetBytes, readTargetStatus } from './mirror-trees.mjs';
import { LINE_BREAK } from './text.mjs';

const INDENTATION = 2;
const NO_TARGET = 0;
const NOT_REAL_FOLDER = 'expected a real folder';
const NOT_REGULAR_FILE = 'expected a regular file';

export const renderCoverageMirrors = (pairs) => JSON.stringify({ schema: MIRROR_PAIRS_SCHEMA, pairs }, null, INDENTATION) + LINE_BREAK;

// docs/ai/specs/kit/coverage-check.md: only a proven-absent docs or docs/ai plans nothing; a link or a non-folder is refused.
const isRealFolder = (root, path) => {
  const status = readTargetStatus(join(root, path));
  if (status === undefined) return false;
  if (!status.isDirectory()) throw refuseGeneratedFile(path, NOT_REAL_FOLDER);
  return true;
};

const refuseNotRegularTarget = () => refuseGeneratedFile(COVERAGE_MIRRORS, NOT_REGULAR_FILE);

export const planCoverageMirrors = (root) => {
  if (!isRealFolder(root, DOCS) || !isRealFolder(root, DOCS_TREE)) return summarizePlan([], NO_TARGET);
  const content = renderCoverageMirrors(MIRROR_PAIRS);
  const target = join(root, COVERAGE_MIRRORS);
  if (readTargetBytes(target, refuseNotRegularTarget)?.equals(Buffer.from(content))) return summarizePlan([], SINGLE_TARGET);
  return summarizePlan([composeWriteChange({ relativePath: COVERAGE_MIRRORS, target, content })], SINGLE_TARGET);
};
