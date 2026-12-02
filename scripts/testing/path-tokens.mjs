import { realpathSync } from 'node:fs';

export const replacePathsWithTokens = (text, replacements) => replacements.reduce(
  (render, [path, token]) => [realpathSync(path), path].reduce(
    (current, spelling) => current.replaceAll(spelling, token), render,
  ), text,
);
