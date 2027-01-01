// Contract: docs/ai/specs/kit/advisor-waits.md
import { constants } from 'node:fs';
import { posix } from 'node:path';
import { GIT_LOCATION_STATES, resolveGitLocation } from '../git-env.mjs';
import { KIT_OWN_PATHS, KNOWN_FOOTPRINT, matchesKnownGlob } from '../known-footprint.mjs';
import { enumerateIndex } from '../source-size-scope.mjs';

const DOCUMENT_AND_SETTINGS_EXTENSIONS = Object.freeze(['.md', '.txt', '.json', '.yaml', '.yml', '.toml', '.lock']);
const EXTENSION_DOT = '.';
const PROJECT_TOP = '/';
const OCTAL_RADIX = 8;
const [workTreeState, noRepositoryState] = GIT_LOCATION_STATES;

const footprintPlaces = Object.freeze(
  [...KIT_OWN_PATHS, ...KNOWN_FOOTPRINT.map(({ pattern }) => pattern)].map((pattern) => posix.resolve(pattern)),
);

const isRegularFile = (mode) => (Number.parseInt(mode, OCTAL_RADIX) & constants.S_IFMT) === constants.S_IFREG;

const hasProjectExtension = (path) => {
  const extension = posix.extname(path).toLowerCase();
  return extension.length > EXTENSION_DOT.length && !DOCUMENT_AND_SETTINGS_EXTENSIONS.includes(extension);
};

const isInFootprint = (place) => place !== PROJECT_TOP
  && (footprintPlaces.includes(place) || matchesKnownGlob(place) || isInFootprint(posix.dirname(place)));

const isProjectFile = ({ mode, path }) => {
  const place = `${PROJECT_TOP}${path.toString()}`;
  return isRegularFile(mode) && hasProjectExtension(place) && !isInFootprint(place);
};

export const hasTrackedProjectFile = (root, dependencies = {}) => {
  const { state, cause } = resolveGitLocation(root, dependencies);
  if (state === noRepositoryState) return false;
  if (state !== workTreeState) throw new Error(`the files git tracks in ${root} cannot be read (the git location is ${state}: ${cause})`);
  return enumerateIndex(root, dependencies).some(isProjectFile);
};
