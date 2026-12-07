import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';
import { DELETE_ACTION, SINGLE_TARGET, WRITE_ACTION, composeCopyChange, summarizePlan } from './changes.mjs';
import { EXIT_FAILURE, REFUSAL, fail } from './failure.mjs';
import { MIRROR_TEMPLATE_FILES, PARENT_DIRECTORY, TEMPLATES_CANON, TEMPLATES_MIRROR } from './manifest.mjs';

// The same exclusions as bridges-mirror.test.mjs, so a stray local folder never enters the shipped kit.
const WALK_EXCLUDES = Object.freeze(['node_modules', '.git']);
const EXECUTABLE_BITS = 0o111;

export const walkFiles = (root) => {
  const collectFiles = (directory) => readdirSync(join(root, directory), { withFileTypes: true })
    .filter((entry) => !WALK_EXCLUDES.includes(entry.name))
    .flatMap((entry) => {
      const childPath = directory ? join(directory, entry.name) : entry.name;
      if (entry.isDirectory()) return collectFiles(childPath);
      return entry.isFile() ? [childPath] : [];
    });
  return collectFiles('').sort();
};

// Only the executable bits are compared (the axis git tracks): a whole-mode compare would churn on umask.
const readExecutableBits = (path) => statSync(path).mode & EXECUTABLE_BITS;

const needsCopy = (canonPath, mirrorPath) => !existsSync(mirrorPath)
  || readExecutableBits(canonPath) !== readExecutableBits(mirrorPath)
  || !readFileSync(canonPath).equals(readFileSync(mirrorPath));

// A missing canon is never an empty canon: read as empty, it would delete the whole mirror.
const requireCanon = (canonPath, refusal) => {
  if (!existsSync(canonPath)) throw fail(EXIT_FAILURE, refusal);
};

const isInside = (relativePath) => relativePath !== '' && !isAbsolute(relativePath)
  && relativePath.split(sep)[0] !== PARENT_DIRECTORY;

// A full-tree family is set-equal: an extraneous mirror file is deleted; a file another family plans to
// write inside the canon is copied too, so the mirror carries the fresh bytes.
export const planTreeSync = (root, { canon, mirror, pending = [] }) => {
  const canonRoot = join(root, canon);
  requireCanon(canonRoot, `canon dir is missing: ${canon} — ${REFUSAL} (a missing canon is never an empty canon)`);
  const mirrorRoot = join(root, mirror);
  const generatedFiles = pending.filter((change) => change.action === WRITE_ACTION)
    .map((change) => relative(canonRoot, change.target))
    .filter(isInside);
  const canonFiles = [...new Set([...walkFiles(canonRoot), ...generatedFiles])].sort();
  const canonFileSet = new Set(canonFiles);
  const copies = canonFiles
    .filter((file) => generatedFiles.includes(file) || needsCopy(join(canonRoot, file), join(mirrorRoot, file)))
    .map((file) => composeCopyChange({ relativePath: join(mirror, file), source: join(canonRoot, file), target: join(mirrorRoot, file) }));
  const deletions = (existsSync(mirrorRoot) ? walkFiles(mirrorRoot) : [])
    .filter((file) => !canonFileSet.has(file))
    .map((file) => ({ action: DELETE_ACTION, relativePath: join(mirror, file), target: join(mirrorRoot, file) }));
  return { changes: [...copies, ...deletions], identical: canonFiles.length - copies.length };
};

// The templates family syncs only the manifest list; a file outside it is never read, written or deleted.
export const planTemplatesSync = (root) => {
  const canonRoot = join(root, TEMPLATES_CANON);
  requireCanon(canonRoot, `canon dir is missing: ${TEMPLATES_CANON} — ${REFUSAL}`);
  const mirrorRoot = join(root, TEMPLATES_MIRROR);
  const changes = MIRROR_TEMPLATE_FILES.filter((template) => {
    const canonPath = join(canonRoot, template);
    requireCanon(canonPath, `manifest template is missing on the canon side: ${TEMPLATES_CANON}/${template} — fix the manifest or the tree`);
    return needsCopy(canonPath, join(mirrorRoot, template));
  }).map((template) => composeCopyChange({ relativePath: join(TEMPLATES_MIRROR, template), source: join(canonRoot, template), target: join(mirrorRoot, template) }));
  return summarizePlan(changes, MIRROR_TEMPLATE_FILES.length);
};

export const planFileSync = (root, { canon, mirror }) => {
  const source = join(root, canon);
  requireCanon(source, `canon file is missing: ${canon} — ${REFUSAL}`);
  const target = join(root, mirror);
  const changes = needsCopy(source, target) ? [composeCopyChange({ relativePath: mirror, source, target })] : [];
  return summarizePlan(changes, SINGLE_TARGET);
};
