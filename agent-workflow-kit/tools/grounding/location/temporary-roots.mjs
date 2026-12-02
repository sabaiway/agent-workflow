import { realpathSync, statSync } from 'node:fs';
import { parse, resolve } from 'node:path';
import { describeFailureCode, NOT_DIRECTORY_CODE } from '../failures.mjs';

export const SYSTEM_TEMPORARY = '/tmp';
export const ROOT_SEPARATOR = ', ';

export const describeUnresolvedRoots = (unresolved) => unresolved.length === 0 ? '' : `; unresolved temp roots: ${unresolved.map(({ directory, code }) => `${directory} (${code})`).join(ROOT_SEPARATOR)}`;

export const resolveTemporaryRoots = ({ workingDirectory, environment, temporaryDirectory }) => {
  const named = [temporaryDirectory, environment.TMPDIR, SYSTEM_TEMPORARY].filter(Boolean);
  const directories = new Set(named.map((directory) => resolve(workingDirectory, directory)));
  return [...directories].reduce((surface, directory) => {
    try {
      const root = realpathSync(directory);
      if (root === parse(root).root || surface.roots.includes(root)) return surface;
      if (!statSync(root).isDirectory()) return { ...surface, unresolved: [...surface.unresolved, { directory, code: NOT_DIRECTORY_CODE }] };
      return { ...surface, roots: [...surface.roots, root] };
    } catch (failure) {
      return { ...surface, unresolved: [...surface.unresolved, { directory, code: describeFailureCode(failure) }] };
    }
  }, { roots: [], unresolved: [] });
};
