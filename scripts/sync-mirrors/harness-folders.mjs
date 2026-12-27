import { lstatSync, readlinkSync, realpathSync } from 'node:fs';
import { isAbsolute, join, parse, relative, resolve, sep } from 'node:path';

// The text of each function is placed as it stands into the hooks that need it (docs/ai/specs/kit/memory-note-check/index.md),
// so it reads only its parameters, these constants, the other functions and the names imported here.
export const EMPTY_TEXT = '';
export const PARENT_SEGMENT = '..';
export const NO_ENTRY_CODE = 'ENOENT';
export const PATH_BYTES = 'buffer';
export const PATH_ENCODING = 'utf-8';
export const CONFIGURATION_FOLDER = '.claude';
export const PROJECTS_FOLDER = 'projects';
export const MEMORY_FOLDER = 'memory';

// A name that is no UTF-8 is refused: read with other characters in place of its bytes it would name another file.
export const decodePath = (pathBytes) => new TextDecoder(PATH_ENCODING, { fatal: true, ignoreBOM: true }).decode(pathBytes);
export const findNativePath = (path) => decodePath(realpathSync.native(path, PATH_BYTES));

export const followSegment = (folder, segment) => {
  if (segment === PARENT_SEGMENT) return { reachedFolder: findNativePath(`${folder}${sep}${segment}`), linkSegments: [] };
  const entryPath = join(folder, segment);
  const entry = lstatSync(entryPath, { throwIfNoEntry: false });
  if (entry === undefined) return { reachedFolder: entryPath, linkSegments: [] };
  if (!entry.isSymbolicLink()) return { reachedFolder: findNativePath(entryPath), linkSegments: [] };
  const linkTarget = decodePath(readlinkSync(entryPath, PATH_BYTES));
  const { root } = parse(linkTarget);
  return { reachedFolder: root === EMPTY_TEXT ? folder : root, linkSegments: linkTarget.slice(root.length).split(sep) };
};

// The native call alone reads a ".." in a link's text after the link before it: realpathSync of Node 22 and 24 takes it out as text.
// It refuses a loop and too many links, so the walk of a path that is not there follows no more links than the system does.
export const resolveRealPath = (path) => {
  const wholePath = resolve(path);
  try {
    return findNativePath(wholePath);
  } catch (error) {
    if (error.code !== NO_ENTRY_CODE) throw error;
  }
  const { root } = parse(wholePath);
  const walk = { folder: findNativePath(root), pendingSegments: wholePath.slice(root.length).split(sep).reverse() };
  while (walk.pendingSegments.length) {
    const { reachedFolder, linkSegments } = followSegment(walk.folder, walk.pendingSegments.pop());
    walk.folder = reachedFolder;
    walk.pendingSegments.push(...linkSegments.reverse());
  }
  return walk.folder;
};

export const findConfigFolder = (environment, findHomeFolder) => {
  const { CLAUDE_CONFIG_DIR: configuredFolder = EMPTY_TEXT, HOME: homeFolder = EMPTY_TEXT } = environment;
  if (isAbsolute(configuredFolder)) return resolve(configuredFolder);
  return join(isAbsolute(homeFolder) ? homeFolder : findHomeFolder(), CONFIGURATION_FOLDER);
};

export const listSegmentsUnder = (folder, path) => {
  const relativePath = relative(folder, path);
  const segments = relativePath.split(sep);
  const [firstSegment] = segments;
  if (relativePath === EMPTY_TEXT || firstSegment === PARENT_SEGMENT || isAbsolute(relativePath)) return undefined;
  return segments;
};
