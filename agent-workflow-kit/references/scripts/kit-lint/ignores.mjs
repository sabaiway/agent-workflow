import { spawnSync } from 'node:child_process';
import { lstatSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { dirname, extname, isAbsolute, join, matchesGlob, relative, resolve, sep } from 'node:path';
import { AGENT_MODEL_HOOK, DOCS_TREE, GATE_HOOK, GIT_DIR, GITIGNORE, KIT_FOLDER, MEMORY_NOTE_HOOK, NODE_MODULES, PLANS, STAGE_GUARD_HOOK, STOP_HOOK } from '../shared/index.mjs';
import { EXTENSIONS } from './rules-table.mjs';

const KIT_DIRECTORIES = [KIT_FOLDER, DOCS_TREE, PLANS];
const KIT_FILES = [GATE_HOOK, STOP_HOOK, STAGE_GUARD_HOOK, AGENT_MODEL_HOOK, MEMORY_NOTE_HOOK];
const DEFAULT_DIRECTORIES = new Set([GIT_DIR, NODE_MODULES]);
const GITLINK_MODE = '160000';
const GIT_MAX_BUFFER = 256 * 1024 * 1024;
const GIT_ENV_PREFIX = /^[Gg][Ii][Tt]_/;
const GIT_COMMAND = 'git';
const NUL_FLAG = '-z';
const FILES_COMMAND = 'ls-files';
const MODIFIED_FLAG = '--modified';
const STAGED_PATHS = ['diff', '--cached', '--name-only', '--relative', '--no-renames', '--no-textconv', '--ignore-submodules=none', NUL_FLAG];
// Node's matcher reads [!] as a negated class and !( as a negated group; an empty group keeps the ! literal.
const LITERAL_BANG = '!@()';

export const escapeFilePattern = (file) => file.replace(/[\\*?\[\]{}()!+@#]/g, '\\$&');

const toPosix = (file) => file.split(sep).join('/');
const getAncestors = (file) => {
  const parts = file.split('/');
  return parts.slice(0, -1).map((_, index) => parts.slice(0, index + 1).join('/'));
};

export const matchesFilePattern = (file, pattern) => {
  const normalized = pattern.replace(/^\.\//, '');
  const nativePattern = normalized.replace(/\\([*?\[\]{}()!+@#])/g, (_, literal) => literal === '!' ? LITERAL_BANG : `[${literal}]`);
  if (matchesGlob(file, nativePattern)) return true;
  if (!file.split('/').some((segment) => segment.startsWith('.'))) return false;
  // ESLint's glob matcher includes dotfiles; Node's matcher does not.
  const prefix = 'x';
  const markedFile = file.split('/').map((segment) => prefix + segment).join('/');
  const markedPattern = nativePattern.split('/').map((segment) => segment === '**' ? segment : prefix + segment).join('/');
  return matchesGlob(markedFile, markedPattern);
};

const isKitPath = (file) => KIT_FILES.includes(file)
  || KIT_DIRECTORIES.some((directory) => file === directory || file.startsWith(`${directory}/`))
  || file.split('/').some((segment) => DEFAULT_DIRECTORIES.has(segment));

const isSettingsPath = (file, settings) => settings.ignores.some(({ pattern }) =>
  [file, ...getAncestors(file).flatMap((ancestor) => [ancestor, `${ancestor}/`])]
    .some((candidate) => matchesFilePattern(candidate, pattern)));

const isExistingFile = (file) => statSync(file, { throwIfNoEntry: false })?.isFile();

const isRunFile = (file, { root, settings }) => EXTENSIONS.includes(extname(file))
  && !isKitPath(file) && !isSettingsPath(file, settings) && isExistingFile(join(root, file));

const readRootIgnore = (root) => {
  const file = join(root, GITIGNORE);
  try {
    if (!lstatSync(file, { throwIfNoEntry: false })) return '';
    return readFileSync(file, 'utf8');
  } catch (error) {
    throw new Error(`Cannot read ${file}: ${error.message}`, { cause: error });
  }
};

const escapeRegExp = (text) => text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
const GIT_GLOB_TOKEN = /\\[\s\S]|\[(?:[!^]?\])?(?:\\[\s\S]|\[:[a-z]+:\]|[^\]])*\]|\*+|[\s\S]/g;
const CHARACTER_CLASSES = Object.freeze({
  alnum: 'A-Za-z0-9', alpha: 'A-Za-z', blank: ' \\t', cntrl: '\\x00-\\x1f\\x7f',
  digit: '0-9', graph: '\\x21-\\x7e', lower: 'a-z', print: '\\x20-\\x7e',
  punct: '\\x21-\\x2f\\x3a-\\x40\\x5b-\\x60\\x7b-\\x7e', space: '\\s', upper: 'A-Z', xdigit: 'A-Fa-f0-9',
});

const convertCharacterClass = (token) => {
  const body = token.slice(1, -1).replace(/^!/, '^').replace(/\[:([a-z]+):\]/g,
    (part, name) => CHARACTER_CLASSES[name] ?? escapeRegExp(part));
  return `(?!/)[${body}]`;
};

const convertGlobToken = (token, { previous, next }) => {
  if (token.startsWith('\\')) return escapeRegExp(token.slice(1));
  if (token === '?') return '[^/]';
  if (token.startsWith('[') && token.endsWith(']')) return convertCharacterClass(token);
  if (!token.startsWith('*')) return escapeRegExp(token);
  if (token.length < 2 || (previous && previous !== '/') || (next && next !== '/')) return '[^/]*';
  return next === '/' ? '(?:[^/]+/)*' : '.*';
};

const compileGitGlob = (pattern, anchored) => {
  const tokens = pattern.match(GIT_GLOB_TOKEN) ?? [];
  const expression = tokens.map((token, index) => {
    const previous = tokens[index - 1];
    if (token === '/' && previous?.length >= 2 && /^\*+$/.test(previous)
      && (index === 1 || tokens[index - 2] === '/')) return '';
    return convertGlobToken(token, { previous, next: tokens[index + 1] });
  }).join('');
  return new RegExp(`${anchored ? '^' : '(?:^|/)'}${expression}$`);
};

const trimIgnoreSpaces = (line) => {
  if (!line.endsWith(' ')) return line;
  const slashes = line.slice(0, -1).match(/\\+$/)?.[0].length ?? 0;
  if (slashes % 2) return line;
  return trimIgnoreSpaces(line.slice(0, -1));
};

const runCommand = (args, { root, runGit }) => {
  const command = `git ${args.join(' ')}`;
  const refuse = (cause) => {
    throw new Error(`${command}: ${cause}`);
  };
  const launch = () => {
    try {
      return runGit(args, root);
    } catch (error) {
      return { error };
    }
  };
  const outcome = launch();
  if (outcome?.error?.code === 'ENOENT') return undefined;
  if (outcome?.error) refuse(`${outcome.error.code ?? ''} ${outcome.error.message ?? outcome.error}`.trim());
  if (outcome?.signal) refuse(`terminated by signal ${outcome.signal}`);
  if (outcome?.status !== 0) refuse(`exit ${outcome?.status}: ${outcome?.stderr}`);
  if (typeof outcome.stdout !== 'string') refuse('invalid stdout');
  if (outcome.stderr?.trim()) refuse(outcome.stderr.trim());
  return outcome.stdout;
};

const readPaths = (args, options) => {
  const output = runCommand(args, options);
  if (output === undefined) return undefined;
  if (output && !output.endsWith('\0')) throw new Error(`git ${args.join(' ')}: incomplete path listing`);
  return output.split('\0').filter(Boolean);
};

const readTracked = (entries) => entries.map((entry) => {
  const separator = entry.indexOf('\t');
  if (separator < 0) throw new Error('git ls-files --stage: invalid index entry');
  const mode = entry.slice(0, separator).split(' ')[0];
  return { file: entry.slice(separator + 1), gitlink: mode === GITLINK_MODE };
});

const checkWorkTree = (workTree, root) => {
  const refuse = (cause) => {
    throw new Error(`git rev-parse --show-toplevel: ${cause}`);
  };
  if (!workTree || !isAbsolute(workTree)) refuse('no absolute work tree path');
  const getIdentity = (directory) => {
    try {
      if (!statSync(directory).isDirectory()) throw new Error(`not a directory: ${directory}`);
      return realpathSync(directory);
    } catch (error) {
      return refuse(error.message);
    }
  };
  const localRoot = relative(getIdentity(workTree), getIdentity(root));
  if (localRoot === '..' || localRoot.startsWith(`..${sep}`) || isAbsolute(localRoot)) refuse('no work tree holding the root');
};

const readGitFiles = (options) => {
  const top = runCommand(['rev-parse', '--show-toplevel'], options);
  if (top === undefined) return undefined;
  const workTree = top.replace(/\r?\n$/, '');
  checkWorkTree(workTree, options.root);
  const tracked = readPaths([FILES_COMMAND, '--cached', '--stage', NUL_FLAG], options);
  if (tracked === undefined) return undefined;
  const common = [FILES_COMMAND, '--others', `--exclude-per-directory=${GITIGNORE}`, NUL_FLAG];
  const untracked = readPaths(common, options);
  if (untracked === undefined) return undefined;
  const ignored = readPaths([...common, '--ignored', '--directory'], options);
  if (ignored === undefined) return undefined;
  const index = readTracked(tracked);
  const trackedFiles = new Set(index.filter((entry) => !entry.gitlink).map((entry) => entry.file));
  const otherRepositories = [...index.filter((entry) => entry.gitlink).map((entry) => `${entry.file}/`),
    ...untracked.filter((file) => file.endsWith('/'))];
  const ignoredPaths = ignored.filter((file) => !trackedFiles.has(file));
  return {
    candidates: [...trackedFiles, ...untracked.filter((file) => !file.endsWith('/'))],
    ignored: [...otherRepositories, ...ignoredPaths],
    tracked: [...trackedFiles],
    untracked,
  };
};

const convertIgnoreLine = (line) => {
  const trimmed = trimIgnoreSpaces(line);
  if (!trimmed || trimmed.startsWith('#')) return undefined;
  const negated = trimmed.startsWith('!');
  const source = negated ? trimmed.slice(1) : trimmed;
  const directoryOnly = source.endsWith('/');
  const body = source.replace(/\/$/, '');
  const anchored = body.startsWith('/') || body.includes('/');
  const pattern = body.replace(/^\//, '');
  if (!pattern) return undefined;
  return { pattern: compileGitGlob(pattern, anchored), negated, directoryOnly };
};

const isGitIgnored = (path, { directory, rules }) => rules.reduce((ignored, rule) => {
  if (rule.directoryOnly && !directory) return ignored;
  if (!rule.pattern.test(path)) return ignored;
  return !rule.negated;
}, false);

const walkDirectory = (directory, { root, rules, settings }) => {
  const entries = readdirSync(join(root, directory), { withFileTypes: true });
  return entries.flatMap((entry) => {
    const path = directory ? `${directory}/${entry.name}` : entry.name;
    if (isKitPath(path) || isSettingsPath(path, settings)) return [{ path, ignored: true, directory: entry.isDirectory() }];
    if (isGitIgnored(path, { directory: entry.isDirectory(), rules })) return [{ path, ignored: true, directory: entry.isDirectory() }];
    if (entry.isDirectory()) return walkDirectory(path, { root, rules, settings });
    return [{ path, ignored: false, directory: false }];
  });
};

const readWithoutGit = (content, { root, settings }) => {
  const rules = content.split(/\r?\n/).map(convertIgnoreLine).filter(Boolean);
  const entries = walkDirectory('', { root, settings, rules });
  return {
    candidates: entries.filter((entry) => !entry.ignored).map((entry) => entry.path),
    ignored: entries.filter((entry) => entry.ignored).map((entry) => entry.directory ? `${entry.path}/` : entry.path),
  };
};

const readRunInventory = ({ root, settings, runGit, findGitEntry }) => {
  const absoluteRoot = resolve(root);
  const options = { root: absoluteRoot, settings, runGit };
  const rootIgnore = readRootIgnore(absoluteRoot);
  const gitFiles = findGitEntry(absoluteRoot) ? readGitFiles(options) : undefined;
  const { candidates, ignored } = gitFiles ?? readWithoutGit(rootIgnore, options);
  const files = [...new Set(candidates.map(toPosix))].filter((file) => isRunFile(file, options)).sort();
  const settingsPaths = candidates.filter((file) => isSettingsPath(file, settings));
  const ignores = [
    ...KIT_DIRECTORIES.map((directory) => `${escapeFilePattern(directory)}/`),
    ...KIT_FILES.map(escapeFilePattern),
    ...ignored.map(escapeFilePattern),
    ...settingsPaths.map(escapeFilePattern),
    ...settings.ignores.map(({ pattern }) => pattern),
  ];
  return { files, ignores: [...new Set(ignores)], gitFiles, options };
};

export const readRunFiles = (options) => {
  const { files, ignores } = readRunInventory(options);
  return { files, ignores };
};

const runGit = (args, cwd) => spawnSync(GIT_COMMAND, args, {
  cwd,
  env: { ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !GIT_ENV_PREFIX.test(name))), LC_ALL: 'C' },
  encoding: 'utf8',
  maxBuffer: GIT_MAX_BUFFER,
});

const findGitEntry = (root) => {
  const entry = join(root, GIT_DIR);
  if (lstatSync(entry, { throwIfNoEntry: false })) return entry;
  const parent = dirname(root);
  return parent === root ? undefined : findGitEntry(parent);
};

const requirePaths = (args, options) => {
  const paths = readPaths(args, options);
  if (paths === undefined) throw new Error(`git ${args.join(' ')}: executable unavailable`);
  return paths;
};

export const readProjectRunFiles = ({ root, settings }) => {
  const { files, ignores, gitFiles, options } = readRunInventory({ root, settings, runGit, findGitEntry });
  if (!gitFiles) return { files, ignores, tracked: [], uncommitted: [] };
  const tracked = [...new Set(gitFiles.tracked.map(toPosix))].filter((file) => EXTENSIONS.includes(extname(file))).sort();
  const modified = requirePaths([FILES_COMMAND, MODIFIED_FLAG, NUL_FLAG], options);
  const staged = requirePaths(STAGED_PATHS, options);
  const changed = new Set([...modified, ...staged, ...gitFiles.untracked].map(toPosix));
  return { files, ignores, tracked, uncommitted: files.filter((file) => changed.has(file)) };
};
