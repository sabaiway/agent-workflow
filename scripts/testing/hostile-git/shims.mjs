import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { shellQuoteArg } from '../../../agent-workflow-kit/tools/repo-lex.mjs';
import { LINE_FEED, SPACE } from '../process-text/index.mjs';
import { GIT_COMMAND } from '../repository-builders/index.mjs';
import { realGit } from './real-git.mjs';
import { makeHermeticHome } from './repositories.mjs';

export const SHELL_HEADER = '#!/bin/sh';
export const EXECUTABLE_OPTIONS = Object.freeze({ mode: 0o755 });
export const GIT_STARTED_MARKER = 'git-started';

const SHIM_SUFFIX = '-shim';
const SHIM_DIRECTORY = 'bin';
const VERB_SCAN_LINES = Object.freeze([
  'verb=',
  'for a in "$@"; do case "$a" in -*) ;; *) verb="$a"; break ;; esac; done',
]);
const KILL_CASE_START = 'case ';
const KILL_CASE_END = ' in *" $verb "*) kill -KILL $$ ;; esac';
const EXECUTE_REAL_GIT_START = 'exec ';
const EXECUTE_REAL_GIT_END = ' "$@"';
const CREATE_MARKER_COMMAND = ': > ';

const makeShimDirectory = (label) => {
  const { home } = makeHermeticHome(`${label}${SHIM_SUFFIX}`);
  const directory = join(home, SHIM_DIRECTORY);
  mkdirSync(directory);
  return directory;
};

const writeGitShim = (directory, scriptLines) => {
  const gitPath = join(directory, GIT_COMMAND);
  writeFileSync(gitPath, `${[SHELL_HEADER, ...scriptLines].join(LINE_FEED)}${LINE_FEED}`, EXECUTABLE_OPTIONS);
  return gitPath;
};

const composeKillingScript = (verbs) => [
  ...VERB_SCAN_LINES,
  `${KILL_CASE_START}${shellQuoteArg(`${SPACE}${verbs.join(SPACE)}${SPACE}`)}${KILL_CASE_END}`,
  `${EXECUTE_REAL_GIT_START}${shellQuoteArg(realGit)}${EXECUTE_REAL_GIT_END}`,
];

export const makeKillingGitShim = (label, verbs) => {
  const directory = makeShimDirectory(label);
  writeGitShim(directory, composeKillingScript(verbs));
  return directory;
};

export const makeGitlessPath = (label) => makeShimDirectory(label);

export const writeMarkerGit = (directory, markerPath) =>
  writeGitShim(directory, [`${CREATE_MARKER_COMMAND}${shellQuoteArg(markerPath)}`]);
