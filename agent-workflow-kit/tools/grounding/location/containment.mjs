import { isAbsolute, relative, sep } from 'node:path';

const PARENT_SEGMENT = '..';
export const isWithin = (root, path) => {
  const difference = relative(root, path);
  return difference !== PARENT_SEGMENT && !difference.startsWith(PARENT_SEGMENT + sep) && !isAbsolute(difference);
};
