import { lstatSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';
import { DELETE_ACTION, SINGLE_TARGET, WRITE_ACTION, composeCopyChange, summarizePlan } from './changes.mjs';
import { EXIT_FAILURE, REFUSAL, fail } from './failure.mjs';
import { MIRROR_TEMPLATE_FILES, PARENT_DIRECTORY, TEMPLATES_CANON, TEMPLATES_MIRROR } from './manifest.mjs';

// The same exclusions as bridges-mirror.test.mjs, so a stray local folder never enters the shipped kit.
const WALK_EXCLUDES = Object.freeze(['node_modules', '.git']);
const EXECUTABLE_BITS = 0o111;
const EMPTY_CANON_WARNING = ' (a missing canon is never an empty canon)';
const TARGET_ABSENT_CODES = Object.freeze(['ENOENT']);
const MISSING_PATH_CODES = Object.freeze([...TARGET_ABSENT_CODES, 'ENOTDIR']);
const EMPTY_TEXT = '';
const TREE_ROOT = EMPTY_TEXT;
const FIRST_SEGMENT_INDEX = 0;

const composeNotRegularRefusal = (path) => fail(EXIT_FAILURE, `${path} is not a regular file — ${REFUSAL}`);

// A tree holds only folders and regular files: any other entry, a link included, is refused by name, never skipped,
// since a skipped canon entry would read its mirror copy as extraneous and delete it.
export const walkFiles = (root) => {
  const collectFiles = (directory) => readdirSync(join(root, directory), { withFileTypes: true })
    .filter((entry) => !WALK_EXCLUDES.includes(entry.name))
    .flatMap((entry) => {
      const childPath = directory ? join(directory, entry.name) : entry.name;
      if (entry.isDirectory()) return collectFiles(childPath);
      if (entry.isFile()) return [childPath];
      throw composeNotRegularRefusal(join(root, childPath));
    });
  return collectFiles(TREE_ROOT).sort();
};

// Only the executable bits are compared (the axis git tracks): a whole-mode compare would churn on umask.
const readExecutableBits = (path) => statSync(path).mode & EXECUTABLE_BITS;

const composeReadRefusal = (subject, error) => `cannot read ${subject} (${error.code ?? error.message}) — ${REFUSAL}`;

// Only a path nothing stands at is absent: any other failure to read it is refused by name, never read as absence.
const makeStatusReader = ({ readState, absentCodes }) => (path) => {
  try {
    return readState(path);
  } catch (error) {
    if (absentCodes.includes(error.code)) return undefined;
    throw fail(EXIT_FAILURE, composeReadRefusal(`the state of ${path}`, error));
  }
};

const readStatus = makeStatusReader({ readState: statSync, absentCodes: MISSING_PATH_CODES });

// A parent that is no directory makes a target refused, never read as absent.
export const readTargetStatus = makeStatusReader({ readState: lstatSync, absentCodes: TARGET_ABSENT_CODES });

const isPresent = (path) => readStatus(path) !== undefined;

// A target is absent or a regular file whose bytes read; every other state, a link included, is refused by name at
// plan time, for every file, a generated one included, so no change is applied before it.
export const readTargetBytes = (path, refuseNotRegular = composeNotRegularRefusal) => {
  const status = readTargetStatus(path);
  if (status === undefined) return undefined;
  if (!status.isFile()) throw refuseNotRegular(path);
  try {
    return readFileSync(path);
  } catch (error) {
    throw fail(EXIT_FAILURE, composeReadRefusal(path, error));
  }
};

const needsCopy = ({ canonPath, mirrorPath, isGenerated }) => {
  const targetBytes = readTargetBytes(mirrorPath);
  if (targetBytes === undefined || isGenerated) return true;
  return readExecutableBits(canonPath) !== readExecutableBits(mirrorPath) || !readFileSync(canonPath).equals(targetBytes);
};

// A missing canon is never an empty canon: read as empty, it would delete the whole mirror.
const requireCanon = (canonPath, refusal) => {
  if (!isPresent(canonPath)) throw fail(EXIT_FAILURE, refusal);
};

const composeCanonDirectoryRefusal = (canon) => `canon dir is missing: ${canon} — ${REFUSAL}`;
const composeCanonFileRefusal = (canon) => `canon file is missing: ${canon} — ${REFUSAL}`;
const composeCanonTemplateRefusal = (template) => `manifest template is missing on the canon side: ${TEMPLATES_CANON}/${template} — fix the manifest or the tree`;

export const requireTreeCanon = (root, canon) => requireCanon(join(root, canon), composeCanonDirectoryRefusal(canon) + EMPTY_CANON_WARNING);

const requireListedCanon = (root, canon) => requireCanon(join(root, canon), composeCanonDirectoryRefusal(canon));

const isInside = (relativePath) => relativePath !== EMPTY_TEXT && !isAbsolute(relativePath)
  && relativePath.split(sep)[FIRST_SEGMENT_INDEX] !== PARENT_DIRECTORY;

// A full-tree family is set-equal: an extraneous mirror file is deleted; a file another family plans to
// write inside the canon is copied too, so the mirror carries the fresh bytes.
export const planTreeSync = (root, { canon, mirror, pendingChanges = [] }) => {
  const canonRoot = join(root, canon);
  requireTreeCanon(root, canon);
  const mirrorRoot = join(root, mirror);
  const generatedFiles = pendingChanges.filter((change) => change.action === WRITE_ACTION)
    .map((change) => relative(canonRoot, change.target))
    .filter(isInside);
  const canonFiles = [...new Set([...walkFiles(canonRoot), ...generatedFiles])].sort();
  const canonFileSet = new Set(canonFiles);
  const copies = canonFiles
    .filter((file) => needsCopy({ canonPath: join(canonRoot, file), mirrorPath: join(mirrorRoot, file), isGenerated: generatedFiles.includes(file) }))
    .map((file) => composeCopyChange({ relativePath: join(mirror, file), source: join(canonRoot, file), target: join(mirrorRoot, file) }));
  const deletions = (isPresent(mirrorRoot) ? walkFiles(mirrorRoot) : [])
    .filter((file) => !canonFileSet.has(file))
    .map((file) => ({ action: DELETE_ACTION, relativePath: join(mirror, file), target: join(mirrorRoot, file) }));
  return { changes: [...copies, ...deletions], identical: canonFiles.length - copies.length };
};

// The templates family syncs only the manifest list; a file outside it is never read, written or deleted.
export const planTemplatesSync = (root) => {
  const canonRoot = join(root, TEMPLATES_CANON);
  requireListedCanon(root, TEMPLATES_CANON);
  const mirrorRoot = join(root, TEMPLATES_MIRROR);
  const changes = MIRROR_TEMPLATE_FILES.filter((template) => {
    const canonPath = join(canonRoot, template);
    requireCanon(canonPath, composeCanonTemplateRefusal(template));
    return needsCopy({ canonPath, mirrorPath: join(mirrorRoot, template) });
  }).map((template) => composeCopyChange({ relativePath: join(TEMPLATES_MIRROR, template), source: join(canonRoot, template), target: join(mirrorRoot, template) }));
  return summarizePlan(changes, MIRROR_TEMPLATE_FILES.length);
};

export const planFileSync = (root, { canon, mirror }) => {
  const source = join(root, canon);
  requireCanon(source, composeCanonFileRefusal(canon));
  const target = join(root, mirror);
  const changes = needsCopy({ canonPath: source, mirrorPath: target }) ? [composeCopyChange({ relativePath: mirror, source, target })] : [];
  return summarizePlan(changes, SINGLE_TARGET);
};
