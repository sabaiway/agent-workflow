import { spawnSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { KIT_LINT_SUPPRESSIONS, NODE_MODULES } from '../../references/scripts/shared/index.mjs';
import { RULE_LAYERS } from '../../references/scripts/kit-lint/index.mjs';
import { COREPACK_NO_NETWORK, execCmdFor } from '../gates-init.mjs';
import { shellQuoteArg } from '../review-state.mjs';
import { GIT_MAX_BUFFER, resolveGitLocation, stripGitLocationEnv, withGitPath } from '../git-env.mjs';
import { ESLINT_CONFIG_BODY, KIT_LINT_BODY, SUPPRESSIONS_FLAG } from './gate.mjs';
import { selectNeeded } from './probe.mjs';
import { getRuleIds } from './state.mjs';
import { isObject, readDeclarations, readProjectManifest, VERSION_STATES } from './versions.mjs';

const EMPTY_SUPPRESSIONS = join(import.meta.dirname, 'empty-suppressions.json');
const COUNT = 'count';
const GATE = 'gate';
const SUPPRESS_RULE = 'suppress-rule';
const SUPPRESS_RULE_FLAG = '--suppress-rule';
const MODE_ARGS = Object.freeze({
  [COUNT]: '--format json --stats',
  'suppress-all': '--suppress-all',
  prune: '--prune-suppressions',
  [GATE]: '',
});
const SUCCESS = 0;
const VIOLATIONS = 1;
const CONFIG_FAILURE = 2;
const WRITING_EXITS = Object.freeze([SUCCESS, VIOLATIONS, CONFIG_FAILURE]);
const COUNT_EXITS = Object.freeze([SUCCESS, VIOLATIONS]);
const UTF8 = 'utf8';
const TYPED_LAYER = 'typed';
const DIRECTIVE_MARKER = 'noInlineConfig';
const DIRECTIVE_EFFECT = 'has no effect';
const INSTALL_COMMANDS = Object.freeze({
  npm: 'npm install --save-dev --save-exact --ignore-scripts',
  pnpm: 'pnpm add --save-dev --save-exact --ignore-scripts',
  yarn: 'yarn add --dev --exact --ignore-scripts',
});
const WORKSPACE_SWITCHES = Object.freeze({ npm: '', pnpm: '-w', yarn: '-W' });
const [MISSING] = VERSION_STATES;

const failRun = (answer, cause) => ({ ...answer, ok: false, cause });
const emptyAnswer = () => ({ status: null, stdout: '', stderr: '' });
const NPM_NOTICE = 'npm notice ';
const CRASH_BANNER = 'Oops! Something went wrong!';
const VERSION_BANNER = /^ESLint: \d/u;
const isCauseLine = (line) => line && !line.startsWith(NPM_NOTICE) && !line.startsWith(CRASH_BANNER) && !VERSION_BANNER.test(line);
const getFirstLine = (text) => text.split(/\r?\n/u).map((line) => line.trim()).find(isCauseLine);

export const describeExit = (answer) => {
  const firstLine = getFirstLine(answer.stderr);
  return `ESLint exit ${answer.status}${firstLine ? `: ${firstLine}` : ''}`;
};

export const runEslintBody = ({ root, pm, body, deps = {} }) => {
  const { cmd, note } = execCmdFor(pm, body);
  if (cmd === null) return failRun(emptyAnswer(), note);
  try {
    const launch = deps.spawnSync ?? spawnSync;
    const spawned = launch('bash', ['-c', cmd], { cwd: root, encoding: UTF8, maxBuffer: GIT_MAX_BUFFER });
    const answer = { status: spawned.status ?? null, stdout: spawned.stdout ?? '', stderr: spawned.stderr ?? '' };
    if (spawned.error) return failRun(answer, `ESLint spawn failed: ${spawned.error.code ?? spawned.error.message}`);
    if (spawned.signal) return failRun(answer, `ESLint stopped by signal ${spawned.signal}`);
    if (!Number.isInteger(spawned.status)) return failRun(answer, 'ESLint returned no exit status');
    return { ...answer, ok: true, cause: null };
  } catch (error) {
    return failRun(emptyAnswer(), `ESLint runner threw: ${error.code ?? error.message}`);
  }
};

const buildBody = (mode, ids) => {
  if (mode === GATE) return KIT_LINT_BODY;
  const location = mode === COUNT ? EMPTY_SUPPRESSIONS : KIT_LINT_SUPPRESSIONS;
  const args = mode === SUPPRESS_RULE
    ? ids.map((id) => `${SUPPRESS_RULE_FLAG} ${shellQuoteArg(id)}`).join(' ')
    : MODE_ARGS[mode];
  return [ESLINT_CONFIG_BODY, SUPPRESSIONS_FLAG, shellQuoteArg(location), args, '.'].filter(Boolean).join(' ');
};

const isMessage = (message) => isObject(message) && typeof message.message === 'string' &&
  (message.ruleId === null || typeof message.ruleId === 'string');

const isCountEntry = (entry) => isObject(entry) && typeof entry.filePath === 'string' &&
  Array.isArray(entry.messages) && entry.messages.every(isMessage);

const readCountAnswer = (answer) => {
  if (!COUNT_EXITS.includes(answer.status)) return failRun(answer, describeExit(answer));
  try {
    const results = JSON.parse(answer.stdout);
    if (!Array.isArray(results) || !results.every(isCountEntry)) return failRun(answer, `${describeExit(answer)}: expected an ESLint JSON array`);
    return { ...answer, results };
  } catch (error) {
    return failRun(answer, `${describeExit(answer)}: invalid ESLint JSON (${error.message})`);
  }
};

export const runEslint = ({ root, pm, mode, ids = [], deps = {} }) => {
  if (mode !== SUPPRESS_RULE && !Object.hasOwn(MODE_ARGS, mode)) return failRun(emptyAnswer(), `Unknown ESLint mode: ${mode}`);
  const answer = runEslintBody({ root, pm, body: buildBody(mode, ids), deps });
  if (!answer.ok) return answer;
  if (mode === COUNT) return readCountAnswer(answer);
  const acceptedExits = mode === GATE ? [SUCCESS] : WRITING_EXITS;
  return acceptedExits.includes(answer.status) ? answer : failRun(answer, describeExit(answer));
};

export const readGateRed = (gated) => String(gated.stdout ?? '').split('\n').map((line) => line.trimEnd()).filter(Boolean);

const getMessages = (results) => results.flatMap(({ filePath, messages }) => messages.map((message) => ({ file: filePath, ...message })));
const TABLE_IDS = Object.freeze(getRuleIds(RULE_LAYERS));
const TYPED_IDS = Object.freeze(Object.keys(RULE_LAYERS.find(({ name }) => name === TYPED_LAYER).rules));

const countMessages = (messages) => Object.fromEntries(TABLE_IDS
  .map((id) => [id, messages.filter(({ ruleId }) => ruleId === id).length])
  .filter(([, count]) => count > 0));

const ranTypedLayer = (entry) => (entry.stats?.times?.passes ?? []).some(({ rules }) =>
  TYPED_IDS.some((id) => Object.hasOwn(rules ?? {}, id)));

export const readCount = (results) => {
  const messages = getMessages(results);
  return {
    perId: countMessages(messages),
    unparsed: messages.filter(({ fatal }) => fatal).map(({ file, message }) => ({ file, message })),
    directives: messages.filter(({ ruleId, message }) => ruleId === null && message.includes(DIRECTIVE_MARKER) && message.includes(DIRECTIVE_EFFECT)).length,
    typedFiles: results.filter(ranTypedLayer).map(({ filePath }) => filePath),
  };
};

const stopInstall = (stop) => ({ line: null, stop });
const isDirectoryMissing = (root, deps) => {
  try {
    return !(deps.stat ?? statSync)(join(root, NODE_MODULES)).isDirectory();
  } catch (error) {
    if (error.code === 'ENOENT') return true;
    throw error;
  }
};

export const installLine = ({ layout, pins, root, deps = {}, state = MISSING }) => {
  if (layout.stop) return stopInstall(layout.stop);
  if (!Object.hasOwn(INSTALL_COMMANDS, layout.pm)) return stopInstall(`Unsupported package manager: ${layout.pm}`);
  try {
    const declared = readDeclarations(readProjectManifest(root, deps));
    if (Object.keys(declared).length && isDirectoryMissing(root, deps)) return stopInstall(`${root}: run the project's own install first`);
    const missing = selectNeeded(pins, MISSING);
    const declaredMissing = missing.find(({ declared }) => declared !== null);
    if (declaredMissing) return stopInstall(`${declaredMissing.name}: run the project's own install first`);
    const packages = selectNeeded(pins, state).map(({ name, version }) => `${name}@${version}`);
    if (!packages.length) return stopInstall(null);
    const workspace = layout.workspaceRoot ? WORKSPACE_SWITCHES[layout.pm] : '';
    const line = [COREPACK_NO_NETWORK, INSTALL_COMMANDS[layout.pm], workspace, ...packages].filter(Boolean).join(' ');
    return { line, stop: null };
  } catch (error) {
    return stopInstall(error.message);
  }
};

const GIT = 'git';
const WORK_TREE = 'work-tree';
const NOT_A_REPOSITORY = 'not-a-repository';
const CHECK_IGNORE = Object.freeze(['check-ignore', '-q', '--', KIT_LINT_SUPPRESSIONS]);
const IGNORED = 0;
const NOT_IGNORED = 1;

export const readWorkTree = (root, deps = {}) => {
  const location = resolveGitLocation(root, { spawn: deps.gitSpawn, env: deps.env });
  if (location.state === NOT_A_REPOSITORY) return { linked: false, main: null, stop: null };
  if (location.state !== WORK_TREE) return { linked: false, main: null, stop: `${root}: git location ${location.state} (${location.cause})` };
  return { linked: location.gitDir !== location.commonDir, main: dirname(location.commonDir), stop: null };
};

export const isSuppressionsExcluded = (root, deps = {}) => {
  const command = `${GIT} ${CHECK_IGNORE.join(' ')}`;
  const answer = (() => {
    try {
      return (deps.gitSpawn ?? spawnSync)(GIT, CHECK_IGNORE, {
        cwd: root, env: { ...withGitPath(stripGitLocationEnv(deps.env ?? {})), LC_ALL: 'C' }, encoding: UTF8, maxBuffer: GIT_MAX_BUFFER,
      });
    } catch (error) {
      return { error };
    }
  })();
  if (answer?.error) throw new Error(`${command}: ${answer.error.code ?? answer.error.message}`);
  if (answer?.signal) throw new Error(`${command}: stopped by signal ${answer.signal}`);
  if (answer?.status === IGNORED) return true;
  if (answer?.status === NOT_IGNORED) return false;
  const firstLine = getFirstLine(String(answer?.stderr ?? ''));
  throw new Error(`${command}: exit ${answer?.status}${firstLine ? `: ${firstLine}` : ''}`);
};
