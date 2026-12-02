import { lstatSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { inspect } from 'node:util';
import { fail, GIT_DIR } from '../../../references/scripts/shared/index.mjs';
import { GIT_MAX_BUFFER, stripGitLocationEnv, withGitPath } from '../../git-env.mjs';
import { OUT_FLAG } from '../arguments.mjs';
import { assertContext, isNonemptyString } from '../context.mjs';
import { ABSENT_CODE, describeFailureCode, STOP } from '../failures.mjs';
import { describeUnresolvedRoots, isWithin, resolveTemporaryRoots, resolveWorkTree, ROOT_SEPARATOR, SYSTEM_TEMPORARY, workTreeState } from '../location/index.mjs';

export const FRESH_KIND = 'repo-fresh';
const TEMPORARY_KIND = 'temp';
const GIT_COMMAND = 'git';
const TRACKED_COMMAND = 'ls-files';
const IGNORED_COMMAND = 'check-ignore';
const MATCH = 0;
const NO_MATCH = 1;
const LITERAL_PATH_OPTION = '--literal-pathspecs';
const ERROR_UNMATCH = '--error-unmatch';
const QUIET = '-q';
const NO_INDEX = '--no-index';
const OPTION_END = '--';

const inspectLeaf = (path, shown) => {
  try {
    return lstatSync(path);
  } catch (failure) {
    if (failure.code === ABSENT_CODE) return undefined;
    throw fail(STOP, `${OUT_FLAG} cannot inspect the destination (${shown}: ${describeFailureCode(failure)}) — refusing to write an unverifiable leaf`);
  }
};

const assertLeaf = (leaf, shown) => {
  if (leaf?.isSymbolicLink()) throw fail(STOP, `${OUT_FLAG} refuses a symlink destination (${shown}) — the write would follow it onto another file; name the real scratch path`);
  if (leaf !== undefined && !leaf.isFile()) throw fail(STOP, `${OUT_FLAG} refuses an existing non-regular destination (${shown}) — a FIFO/device/directory write would hang or land on a non-file; name a fresh or regular scratch path`);
};

export const resolveDestinationParent = (destinationPath, resolveRealPath = realpathSync) => {
  const parent = dirname(destinationPath);
  try {
    return resolveRealPath(parent);
  } catch (failure) {
    if (failure.code === ABSENT_CODE) throw fail(STOP, `${OUT_FLAG} parent directory does not exist (${parent}) — create the scratch dir first`);
    throw fail(STOP, `${OUT_FLAG} cannot resolve parent directory (${parent}: ${describeFailureCode(failure)}) — STOP`);
  }
};

const assertOutsideInternals = (path, location) => {
  const gitDirectories = location.state === workTreeState ? [location.gitDirectory, location.commonDirectory] : [];
  const hasInternalSegment = path.split(sep).some((segment) => segment.toLowerCase() === GIT_DIR);
  if (hasInternalSegment || gitDirectories.some((directory) => isWithin(directory, path))) throw fail(STOP, `${OUT_FLAG} refuses a path inside a ${GIT_DIR} directory or the repository's git dir (${path}) — repository internals are never scratch`);
};

const assertTemporaryScratch = (path, context) => {
  const { roots, unresolved } = resolveTemporaryRoots(context);
  if (!roots.some((root) => isWithin(root, path))) throw fail(STOP, `${OUT_FLAG} refuses an outside-repo destination that is not under a system temp root (${path}) — grounding output is scratch: use $TMPDIR/${SYSTEM_TEMPORARY}, or a fresh gitignored in-repo path (temp roots checked: ${roots.join(ROOT_SEPARATOR)})${describeUnresolvedRoots(unresolved)}`);
  return { path, kind: TEMPORARY_KIND };
};

const queryGit = ({ command, argumentsList, top, environment }) => {
  const prefix = `${OUT_FLAG} ${GIT_COMMAND} ${command} (${argumentsList.at(-1)})`;
  const query = spawnSync(GIT_COMMAND, argumentsList, {
    cwd: top,
    env: withGitPath(stripGitLocationEnv(environment)),
    windowsHide: true,
    maxBuffer: GIT_MAX_BUFFER,
  });
  if (query.error) throw fail(STOP, `${prefix} could not run (${describeFailureCode(query.error)}) — STOP`);
  if (query.signal) throw fail(STOP, `${prefix} was killed by ${query.signal} — STOP`);
  if (query.status === MATCH) return true;
  if (query.status === NO_MATCH) return false;
  throw fail(STOP, `${prefix} exited ${query.status} — STOP`);
};

// The plain query keeps git's refusal of a path inside a submodule; --no-index keeps a name holding pathspec characters from matching tracked paths.
const isIgnored = ({ path, top, environment }) => {
  const query = (options) => queryGit({ command: IGNORED_COMMAND, argumentsList: [IGNORED_COMMAND, QUIET, ...options, OPTION_END, path], top, environment });
  return query([]) || query([NO_INDEX]);
};

const assertRepositoryScratch = ({ path, top, leaf, environment }) => {
  const localPath = relative(top, path);
  const tracked = queryGit({ command: TRACKED_COMMAND, argumentsList: [LITERAL_PATH_OPTION, TRACKED_COMMAND, ERROR_UNMATCH, OPTION_END, path], top, environment });
  if (tracked) throw fail(STOP, `${OUT_FLAG} refuses a TRACKED path (${localPath}) — grounding output is scratch; write it to a gitignored path or outside the repo`);
  if (!isIgnored({ path, top, environment })) throw fail(STOP, `${OUT_FLAG} refuses an in-repo path that is not gitignored (${localPath}) — a new untracked file would move the review fingerprint; use a gitignored path or a location outside the repo`);
  if (leaf !== undefined) throw fail(STOP, `${OUT_FLAG} refuses to OVERWRITE an existing in-repo file (${localPath}) — even gitignored, it is a project file (the .env class); write rewritable scratch under $TMPDIR/${SYSTEM_TEMPORARY}, or remove the file first`);
  return { path, kind: FRESH_KIND };
};

export const judgeScratchDestination = (destination, context) => {
  const { workingDirectory, environment } = context;
  const destinationPath = isAbsolute(destination) ? destination : resolve(workingDirectory, destination);
  assertLeaf(inspectLeaf(destinationPath, destination), destination);
  const path = join(resolveDestinationParent(destinationPath), basename(destinationPath));
  // A trailing separator makes the given spelling follow a link the answered path names.
  const leaf = inspectLeaf(path, destination);
  assertLeaf(leaf, destination);
  const location = resolveWorkTree({ flag: OUT_FLAG, workingDirectory, environment });
  assertOutsideInternals(path, location);
  if (location.state !== workTreeState || !isWithin(location.top, path)) return assertTemporaryScratch(path, context);
  return assertRepositoryScratch({ path, top: location.top, leaf, environment });
};

export const assertScratchDestination = (destination, context) => {
  assertContext(context);
  if (!isNonemptyString(destination)) throw fail(STOP, `${OUT_FLAG} destination must be a non-empty string, got ${inspect(destination)}`);
  return judgeScratchDestination(destination, context);
};
