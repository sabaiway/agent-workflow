#!/usr/bin/env node
// git-hooks.mjs — the thin writer of the three git-hook items (`enforcement`, `commit-guard`,
// `hook-checks`): it copies the deployed scripts create-only into the kit folder and spawns the project's
// own installer (INSTALLER_REL) as it stands, which decides the hook at the write. The leaf
// decides nothing about the hook: the danger check binds the deployed set this dry run
// answers, never git's hooks dir. It is also the home of the one pre-commit reader, which the
// commit-guard and hook-checks applies run after the installer to verify the arm.
import { lstatSync, readFileSync, readdirSync, rmdirSync, statSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeProjectFileCreateOnly } from './atomic-write.mjs';
import { bundledImportsOf, dependenciesFirst } from './ensure-ops.mjs';
import { readDeployedScripts, INSTALLER_REL, readNodeEvidenceScripts, SCRIPTS_DIR } from './node-evidence.mjs';
import { escapeRegExp, shellQuoteArg } from './repo-lex.mjs';
import { GIT_MAX_BUFFER } from './git-env.mjs';
import { KIT_COMMANDS } from '../references/scripts/run.mjs';
import { KIT_COMMAND, KIT_FOLDER } from '../references/scripts/shared/index.mjs';
import { isDirectRun } from './direct-run.mjs';
import { checkRules } from './project-rules/index.mjs';
import { readLayoutSetup } from './source-size-core.mjs';
import { jsonForLine } from './source-size-refusal.mjs';

const TOOLS = dirname(fileURLToPath(import.meta.url));
export const SCRIPTS_REL = SCRIPTS_DIR;
export { readDeployedScripts, INSTALLER_REL };

const EXIT_OK = 0;
const EXIT_INCOMPLETE = 1;
const EXIT_USAGE = 2;
const EXIT_REFUSED = 3;
const VARIANTS = ['enforcement', 'commit-guard', 'hook-checks'];
const USAGE = 'usage: git-hooks (--enforcement | --commit-guard | --hook-checks) [--cwd <root>] [--apply]';
const ABSENT_RUN_ENTRY = '-:';
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const usageError = (message) => Object.assign(new Error(message), { exitCode: EXIT_USAGE });
const refusal = (message) => Object.assign(new Error(message), { exitCode: EXIT_REFUSED });
// The one route the two re-read lines end with: an installer that left a passed line out is not the kit's current body.
export const UPGRADE_ROUTE = "/agent-workflow-kit upgrade writes the kit's current installer over any other installer body, with no question; if it stops on another cause, resolve the cause it names and run it again; then apply this item again";

const nodeAt = (path, lstat) => {
  try {
    return lstat(path);
  } catch (error) {
    if (error?.code === 'ENOENT') return null;
    throw error;
  }
};
// The rollback's read: a path it cannot lstat is never one it removes.
const nodeOrNull = (path, lstat) => {
  try {
    return nodeAt(path, lstat);
  } catch {
    return null;
  }
};
const isPlainDir = (node) => node !== null && node.isDirectory() && !node.isSymbolicLink();
const isFile = (node) => node !== null && node.isFile() && !node.isSymbolicLink();
// Each folder between the root and rel, shallowest first: scripts/, the kit folder, a module folder.
const foldersOf = (rel) => rel.split('/').slice(0, -1).map((_, at, parts) => parts.slice(0, at + 1).join('/'));

// The absolute hooks dir git itself reports (a linked worktree's own, core.hooksPath), or null outside a git tree.
export const resolveGitHooksPath = (projectDir, env = process.env) => {
  const result = spawnSync('git', ['rev-parse', '--git-path', 'hooks'], { cwd: projectDir, env, maxBuffer: GIT_MAX_BUFFER, windowsHide: true });
  if (result.error || result.status !== 0) return null;
  return resolve(projectDir, result.stdout.toString('utf8').replace(/\r?\n$/, ''));
};

export const INSTALLER_MARKER_RE = /:install-git-hooks\.mjs\r?$/m;
const COMMAND_LINE_RE = new RegExp(`^node ${escapeRegExp(KIT_COMMAND)} docs-size\\r?$`, 'm');
const composeCheckLine = (path) => `node "${path}" --check`;
const matchWholeLine = (line) => new RegExp(`^${escapeRegExp(line)}$`, 'm');
// The installer, a deployed file that imports no kit module, holds its own template of each hook line; a test holds them equal.
const resolveGuardPath = (toolsDirectory) => join(toolsDirectory, 'commit-guard.mjs');
export const composeGuardLine = (toolsDirectory) => composeCheckLine(resolveGuardPath(toolsDirectory));
// Armed means the exact line the installer writes on the kit's own guard path; a commented or lookalike line is not.
export const canonicalGuardLineRe = (toolsDir = TOOLS) => matchWholeLine(composeGuardLine(toolsDir));

// The one safe shell representation of an armed path, the installer's rule: on win32 its separators
// made `/`; null when a byte would not name the file inside the hook's double quotes.
export const safeHookPath = (path, platform = process.platform) => {
  const shown = platform === 'win32' ? path.replaceAll('\\', '/') : path;
  return /["$`\\\r\n]/.test(shown) ? null : shown;
};

// The two role-tagged lines, in hook order: the flag that arms each and the kit tool it runs.
const ROLES = Object.freeze([
  { key: 'rules', role: 'rules-check', flag: '--rules-check', tool: (toolsDir) => join(toolsDir, 'project-rules', 'rules-cli.mjs') },
  { key: 'layout', role: 'layout-check', flag: '--layout-check', tool: (toolsDir) => join(toolsDir, 'source-size-check.mjs') },
]);
const composeRoleLine = ({ role, tool }, { toolsDirectory, platform }) => {
  const path = safeHookPath(tool(toolsDirectory), platform);
  return path === null ? null : `${composeCheckLine(path)} # ${role}`;
};
export const composeRulesLine = (toolsDirectory, platform = process.platform) => composeRoleLine(ROLES[0], { toolsDirectory, platform });
export const composeLayoutLine = (toolsDirectory, platform = process.platform) => composeRoleLine(ROLES[1], { toolsDirectory, platform });
const matchRoleLine = (line) => (line === null ? /(?!)/ : matchWholeLine(line));
export const canonicalRulesLineRe = (toolsDir = TOOLS, platform = process.platform) => matchRoleLine(composeRulesLine(toolsDir, platform));
export const canonicalLayoutLineRe = (toolsDir = TOOLS, platform = process.platform) => matchRoleLine(composeLayoutLine(toolsDir, platform));
const CANONICAL = { rules: canonicalRulesLineRe, layout: canonicalLayoutLineRe };

const composeRoleMatchers = ({ toolsDir: toolsDirectory, platform }) => ROLES.map(({ key, role }) => ({ key, role, canonical: CANONICAL[key](toolsDirectory, platform) }));
// Foreign: an uncommented line ending in a role comment that is not the kit's own line.
const isForeignRoleLine = (line, { role, canonical }) => !line.trimStart().startsWith('#') && line.endsWith(`# ${role}`) && !canonical.test(line);

// Each role's arm, and whether a foreign line of that role stands.
const readRoleStates = (hook, location = {}) => Object.fromEntries(composeRoleMatchers(location).flatMap(({ key, ...matcher }) => [
  [`${key}Armed`, hook !== undefined && matcher.canonical.test(hook)],
  [`${key}Foreign`, hook !== undefined && hook.split('\n').some((line) => isForeignRoleLine(line, matcher))],
]));

const HOOK_READ = 'read';
// git's pre-commit as it stands: its text, or the state that leaves none.
const readPreCommit = (root, dependencies) => {
  const hooksPath = (dependencies.gitHooksPath ?? resolveGitHooksPath)(root, dependencies.env);
  if (hooksPath === null) return { state: 'no-hooks-dir' };
  const path = join(hooksPath, 'pre-commit');
  try {
    (dependencies.lstat ?? lstatSync)(path);
    return { state: HOOK_READ, hook: String((dependencies.readFile ?? readFileSync)(path, 'utf8')) };
  } catch (error) {
    if (error?.code === 'ENOENT') return { state: 'absent' };
    return { state: 'unreadable', code: error?.code ?? String(error?.message ?? error), path };
  }
};

const judgePreCommit = (reading, dependencies) => {
  if (reading.state !== HOOK_READ) return { ...reading, armed: false, command: false, ...readRoleStates() };
  const { hook } = reading;
  return { state: INSTALLER_MARKER_RE.test(hook) ? 'managed' : 'unmanaged', armed: canonicalGuardLineRe(dependencies.toolsDir).test(hook),
    command: COMMAND_LINE_RE.test(hook), ...readRoleStates(hook, dependencies) };
};

// The one reader of git's pre-commit: whose hook it is, and which canonical lines arm it.
export const readPreCommitState = (root, dependencies = {}) => judgePreCommit(readPreCommit(root, dependencies), dependencies);

const listForeignLineNumbers = (reading, dependencies) => {
  if (reading.state !== HOOK_READ) return [];
  const matchers = composeRoleMatchers(dependencies);
  return reading.hook.split('\n').flatMap((line, index) => (matchers.some((matcher) => isForeignRoleLine(line, matcher)) ? [index + 1] : []));
};

// The same answer with the 1-based numbers of the lines it counts as foreign, in hook order, off one read of the hook.
export const readPreCommitLines = (root, dependencies = {}) => {
  const reading = readPreCommit(root, dependencies);
  return { ...judgePreCommit(reading, dependencies), foreignLineNumbers: listForeignLineNumbers(reading, dependencies) };
};

const findMissingHookCommandFile = (root, isPresent) => {
  const missing = [INSTALLER_REL, KIT_COMMAND, ...Object.values(KIT_COMMANDS).map((target) => posix.join(KIT_FOLDER, target))]
    .find((rel) => !isPresent(rel));
  return missing === undefined ? undefined : join(root, missing);
};
export const missingHookCommandFile = (root, deps = {}) => findMissingHookCommandFile(root,
  (rel) => isFile(nodeAt(join(root, rel), deps.lstat ?? lstatSync)));

// The two read-only answers the hook-checks dry run and the advisor's probe ask, on the tree on disk.
export const hookCheckAnswers = (root, deps = {}) => {
  const verdicts = (deps.checkRules ?? checkRules)(root, deps);
  const setup = (deps.readLayoutSetup ?? readLayoutSetup)(root, deps);
  return {
    rules: { armable: verdicts.every(({ verdict }) => verdict === 'current'),
      why: verdicts.filter(({ verdict }) => verdict !== 'current').map(({ theme, verdict }) => `${theme}: ${verdict}`).join(', ') },
    layout: { armable: setup.answer === 'armable', why: `the layout setup answers ${setup.answer}${setup.reason ? ` (${setup.reason})` : ''}`, setup },
  };
};

const isLineToArm = ({ key }, { answers, hook }) => answers[key].armable && !hook[`${key}Armed`];

// The roles a hook-checks apply passes: each armable and unarmed, or standing on another path.
export const plannedRoles = (answers, hook) => ROLES.filter((entry) => isLineToArm(entry, { answers, hook }) || hook[`${entry.key}Foreign`]);

// The line of each armable and unarmed role, in hook order.
export const composeLinesToArm = (answers, { hook, toolsDirectory, platform }) =>
  ROLES.filter((entry) => isLineToArm(entry, { answers, hook })).map((entry) => composeRoleLine(entry, { toolsDirectory, platform }));

// The kit's tools path in the one safe representation, or the refusal naming it.
export const unsafeToolsPath = (toolsDir, platform) => (ROLES.some(({ tool }) => safeHookPath(tool(toolsDir), platform) === null)
  ? `the kit's tools path ${jsonForLine(toolsDir)} carries ", $, a backtick, a backslash, CR or LF — a hook line would not run the file it names` : null);

// hook-checks: the lines it arms, from the two answers and the hook; the installer runs as it stands.
const planHookChecks = ({ root, toolsDir, isPresent, deps }) => {
  const unsafe = unsafeToolsPath(toolsDir, deps.platform);
  if (unsafe !== null) throw refusal(unsafe);
  const hook = readPreCommitState(root, { toolsDir, platform: deps.platform, gitHooksPath: deps.gitHooksPath });
  if (hook.state === 'unreadable') throw refusal(`${hook.path} is unreadable (${hook.code}) — the pre-commit hook cannot be judged`);
  if (hook.state === 'no-hooks-dir') throw refusal('nothing to plan — git reports no hooks dir here (not a git checkout), so there is no hook to arm');
  const switchCommand = hook.state === 'managed' && !hook.command;
  const missing = switchCommand ? findMissingHookCommandFile(root, isPresent) : undefined;
  if (missing) throw refusal(`${missing} is not a regular file — re-run /agent-workflow-kit upgrade, then apply this item again`);
  const answers = hookCheckAnswers(root, deps);
  const roles = plannedRoles(answers, hook);
  if (roles.length === 0 && !switchCommand) {
    throw refusal(`nothing to plan — ${ROLES.map(({ key, role }) => `the ${role} line: ${hook[`${key}Armed`] ? 'armed' : `not armable (${answers[key].why})`}`).join('; ')}`);
  }
  const flags = roles.flatMap(({ flag, tool }) => [flag, tool(toolsDir)]);
  return { switchCommand, roles: roles.map(({ key }) => key), flags };
};

const probePath = (path, lstat, isKind, kind, read = () => true) => {
  try {
    const node = nodeAt(path, lstat);
    if (node === null) return null;
    if (isKind(node)) return read(path);
  } catch (error) {
    throw refusal(`${path} is unreadable (${error?.code ?? String(error)})`);
  }
  throw refusal(`${path} is not ${kind}`);
};

// The dry run: what the apply copies and the installer it runs, with the bytes of each.
export const planGitHooks = ({ root, variant, toolsDir = TOOLS, lstat = lstatSync, readFile = readFileSync, ...deps }) => {
  const enforcing = variant === 'enforcement';
  const entries = readDeployedScripts();
  const folders = new Map();
  const deployedBytes = new Map();
  const beneathAbsent = (rel) => foldersOf(rel).some((folder) => folders.get(folder) === null);
  for (const { deployed: rel } of entries) {
    for (const folder of foldersOf(rel)) {
      if (!folders.has(folder)) folders.set(folder, beneathAbsent(folder) ? null : probePath(join(root, folder), lstat, isPlainDir, 'a plain directory'));
    }
    deployedBytes.set(rel, beneathAbsent(rel) ? null : probePath(join(root, rel), lstat, isFile, 'a regular file', readFile));
  }
  const installer = join(root, INSTALLER_REL);
  const isPresent = (rel) => deployedBytes.has(rel) && deployedBytes.get(rel) !== null;
  // A flat evidence name is no copy path: another node kind there is not evidence, never a refusal.
  const evidence = (rel) => (deployedBytes.has(rel) ? isPresent(rel) : folders.get(SCRIPTS_REL) !== null && isFile(nodeAt(join(root, rel), lstat)));
  const willCopy = enforcing && !readNodeEvidenceScripts().some((name) => evidence(`${SCRIPTS_REL}/${name}`));
  if (!willCopy && !isPresent(INSTALLER_REL)) throw refusal(`${installer} is absent — nothing here places the hook installer`);
  const guard = variant === 'commit-guard' ? ['--commit-guard', resolveGuardPath(toolsDir)] : [];
  const { flags = guard, ...hookChecks } = variant === 'hook-checks' ? planHookChecks({ root, toolsDir, isPresent, deps }) : {};
  const runEntries = entries.map(({ path, deployed: rel, bundled }) => ({ path, rel,
    bytes: willCopy ? readFile(join(toolsDir, '..', bundled)) : deployedBytes.get(rel) }));
  const copies = willCopy ? dependenciesFirst(runEntries.map((entry) => ({ ...entry, imports: bundledImportsOf(entry.path, entry.bytes) })))
    .map(({ rel, bytes }) => ({ rel, path: join(root, rel), action: 'created', bytes })) : [];
  return {
    root,
    variant,
    ...hookChecks,
    folders: willCopy ? [...folders].filter(([, node]) => node === null).map(([folder]) => folder) : [],
    copies,
    runs: { argv: ['node', installer, ...flags], shown: ['node', INSTALLER_REL, ...flags], entries: runEntries },
  };
};

const hashRunEntries = (entries) => {
  const hash = createHash('sha256');
  for (const { rel, bytes } of entries) {
    hash.update(`${Buffer.byteLength(rel)}:${rel}`);
    if (bytes === null) hash.update(ABSENT_RUN_ENTRY);
    else hash.update(`${Buffer.byteLength(bytes)}:`).update(bytes);
  }
  return hash.digest('hex');
};

export const formatPlan = (plan) => [
  ...plan.copies.map(({ rel, action, bytes }) => `copy: ${rel} ${action}${action === 'created' ? ` sha256:${sha(bytes)}` : ''}`),
  `runs: ${plan.runs.shown.map(shellQuoteArg).join(' ')} sha256:${hashRunEntries(plan.runs.entries)}`,
];

// Removes exactly the files this run created, then each folder this run created, deepest first, when it is
// empty; a path is removed only while every folder above it is the plain directory this apply observed,
// and every path it cannot remove is answered for the caller to name.
const rollBack = (plan, created, io) => {
  const left = [];
  const observed = (folder) => {
    const node = nodeOrNull(join(plan.root, folder), io.lstat);
    return isPlainDir(node) && node.ino === created.inos.get(folder);
  };
  const intact = (rel) => foldersOf(rel).every(observed);
  const remove = (path, act) => {
    try {
      act(path);
    } catch {
      left.push(path);
    }
  };
  for (const { rel, path } of created.files.toReversed()) {
    if (intact(rel) && isFile(nodeOrNull(path, io.lstat))) remove(path, io.unlink);
    else left.push(path);
  }
  for (const folder of created.folders.filter((rel) => created.inos.has(rel)).reverse()) {
    const path = join(plan.root, folder);
    if (!intact(folder) || !observed(folder)) {
      left.push(path);
      continue;
    }
    let empty = false;
    try {
      empty = io.readdir(path).length === 0;
    } catch {
      empty = false;
    }
    if (empty) remove(path, io.rmdir);
  }
  return left;
};

// hook-checks at the write: the spawn, then the re-read of every passed line; it writes and restores nothing.
const applyHookChecks = (plan, resolved) => {
  const hooksDir = resolveGitHooksPath(plan.root, resolved.env);
  const preCommit = hooksDir === null ? null : join(hooksDir, 'pre-commit');
  const child = resolved.spawn(plan.runs.argv, { cwd: plan.root, env: resolved.env, stdio: 'inherit' });
  const hook = readPreCommitState(plan.root, { env: resolved.env, toolsDir: resolved.toolsDir, platform: resolved.platform, gitHooksPath: () => hooksDir });
  const failure = child.status !== 0 ? `installer exited ${child.status ?? child.signal ?? child.error?.code}`
    : hook.state === 'no-hooks-dir' ? null
      : hook.state === 'unreadable' ? `${preCommit} is unreadable (${hook.code}) after the installer exited 0`
        : plan.switchCommand && !hook.command ? `${preCommit} carries no kit-command line after the installer exited 0 — ${UPGRADE_ROUTE}`
        : ROLES.filter(({ key }) => plan.roles.includes(key)).map(({ key, role }) => (!hook[`${key}Armed`]
          ? `${preCommit} carries no ${role} line after the installer exited 0 — ${UPGRADE_ROUTE}`
          : hook[`${key}Foreign`] ? `${preCommit} still carries a ${role} line on a path other than this kit's after the installer exited 0` : null)).find(Boolean) ?? null;
  if (failure === null) return EXIT_OK;
  resolved.error(failure);
  return EXIT_INCOMPLETE;
};

export const applyGitHooks = (plan, io = {}) => {
  const resolved = { lstat: lstatSync, unlink: unlinkSync, rmdir: rmdirSync, readdir: readdirSync, env: process.env,
    log: console.log, error: console.error, writeFile: writeProjectFileCreateOnly, toolsDir: TOOLS, platform: process.platform,
    spawn: (argv, options) => spawnSync(argv[0], argv.slice(1), options), ...io };
  if (plan.variant === 'hook-checks') return applyHookChecks(plan, resolved);
  // A folder the dry run found absent and that still is absent here is one this run creates; a plan with no copies names none.
  const created = { files: [], inos: new Map(), folders: (plan.folders ?? []).filter((rel) => nodeOrNull(join(plan.root, rel), resolved.lstat) === null) };
  const leftovers = [];
  const fail = (lines) => {
    for (const line of lines) resolved.error(line);
    for (const path of [...rollBack(plan, created, resolved), ...leftovers]) resolved.error(`not removed: ${path}`);
    return EXIT_INCOMPLETE;
  };
  const noteFolders = (rel) => {
    for (const folder of foldersOf(rel).filter((at) => !created.inos.has(at))) {
      const node = nodeOrNull(join(plan.root, folder), resolved.lstat);
      if (isPlainDir(node)) created.inos.set(folder, node.ino);
    }
  };
  for (const copy of plan.copies.filter(({ action }) => action === 'created')) {
    let result;
    try {
      result = resolved.writeFile(plan.root, copy.rel, copy.bytes);
    } catch (error) {
      noteFolders(copy.rel);
      return fail([`${copy.path}: ${error?.message ?? String(error)}`]);
    }
    noteFolders(copy.rel);
    if (result.tmpLeftBehind) leftovers.push(result.tmpLeftBehind);
    if (!result.created) return fail([`${copy.path} appeared after the check — the file found there stands`]);
    created.files.push(copy);
  }
  const child = resolved.spawn(plan.runs.argv, { cwd: plan.root, env: resolved.env, stdio: 'inherit' });
  if (child.status !== 0) return fail([`installer exited ${child.status ?? child.signal ?? child.error?.code}`]);
  for (const path of leftovers) resolved.error(`not removed: ${path}`);
  if (plan.variant !== 'commit-guard') return EXIT_OK;
  // An installer older than the arm ignores --commit-guard and still exits 0, so the arm is read back under its env.
  const hooksDir = resolveGitHooksPath(plan.root, resolved.env);
  const hook = readPreCommitState(plan.root, { env: resolved.env, toolsDir: resolved.toolsDir, gitHooksPath: () => hooksDir });
  if (hook.state === 'no-hooks-dir' || hook.armed) return EXIT_OK;
  const path = join(hooksDir, 'pre-commit');
  resolved.error(hook.state === 'unreadable' ? `${path} is unreadable (${hook.code}) after the installer exited 0`
    : `${path} carries no commit-guard line after the installer exited 0 — ${UPGRADE_ROUTE}`);
  return EXIT_INCOMPLETE;
};

export const parseArgs = (argv) => {
  if (argv.length === 1 && ['--help', '-h'].includes(argv[0])) return { help: true };
  const args = { apply: false, cwd: undefined, variants: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === '--apply') args.apply = true;
    else if (flag.startsWith('--') && VARIANTS.includes(flag.slice(2))) args.variants.push(flag.slice(2));
    else if (flag === '--cwd') {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith('-')) throw usageError('--cwd takes a value');
      args.cwd = value;
      index += 1;
    } else throw usageError(`unknown argument: ${flag}`);
  }
  if (args.variants.length !== 1) throw usageError('pass exactly one of --enforcement, --commit-guard and --hook-checks');
  return { help: false, apply: args.apply, cwd: args.cwd, variant: args.variants[0] };
};

export const main = (argv, io = {}) => {
  const resolved = { log: console.log, error: console.error, cwd: process.cwd(), toolsDir: TOOLS, ...io };
  let args;
  try {
    args = parseArgs(argv);
    if (args.help) {
      resolved.log(USAGE);
      return EXIT_OK;
    }
    args.root = resolve(resolved.cwd, args.cwd ?? '.');
    if (!statSync(args.root, { throwIfNoEntry: false })?.isDirectory()) throw usageError(`--cwd is not a directory: ${args.root}`);
  } catch (error) {
    resolved.error(error.message);
    resolved.error(USAGE);
    return EXIT_USAGE;
  }
  let plan;
  try {
    plan = planGitHooks({ root: args.root, variant: args.variant, toolsDir: resolved.toolsDir });
  } catch (error) {
    resolved.error(error.message);
    return EXIT_REFUSED;
  }
  if (!args.apply) {
    for (const line of formatPlan(plan)) resolved.log(line);
    return EXIT_OK;
  }
  return applyGitHooks(plan, resolved);
};

if (isDirectRun(import.meta.url)) process.exitCode = main(process.argv.slice(2));
