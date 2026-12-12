import { spawnSync } from 'node:child_process';
import { dirname } from 'node:path';
import { KIT_LINT_SUPPRESSIONS } from '../../../references/scripts/shared/index.mjs';
import { GIT_MAX_BUFFER, resolveGitLocation, stripGitLocationEnv, withGitPath } from '../../git-env.mjs';
import { COMMAND_SEPARATOR, EMPTY_TEXT } from '../command-line.mjs';
import { UTF8 } from '../project/index.mjs';
import { selectFirstCauseLine } from './eslint.mjs';

export const WORK_TREE_STATES = Object.freeze({ none: 'none', main: 'main', linked: 'linked', stopped: 'stopped' });
const GIT = 'git';
const WORK_TREE = 'work-tree';
const NOT_A_REPOSITORY = 'not-a-repository';
const CHECK_IGNORE = Object.freeze(['check-ignore', '-q', '--', KIT_LINT_SUPPRESSIONS]);
const checkIgnoreCommand = `${GIT} ${CHECK_IGNORE.join(COMMAND_SEPARATOR)}`;
const IGNORED = 0;
const NOT_IGNORED = 1;
const C_LOCALE = 'C';
export const describeUnknownWorkTreeState = (root, state) => `${root}: unknown work-tree state ${state}`;

export const readWorkTree = (root, seams = {}) => {
  const location = resolveGitLocation(root, { spawn: seams.gitSpawn, env: seams.env ?? {} });
  if (location.state === NOT_A_REPOSITORY) return { state: WORK_TREE_STATES.none };
  if (location.state !== WORK_TREE) return { state: WORK_TREE_STATES.stopped, stop: `${root}: git location ${location.state} (${location.cause})` };
  const state = location.gitDir === location.commonDir ? WORK_TREE_STATES.main : WORK_TREE_STATES.linked;
  return { state, main: dirname(location.commonDir) };
};

const describeLinkedPlace = ({ root, main }) => `${root} is a linked work tree: run this step in the main work tree ${main}`;

export const checkWorkTreePlace = ({ root, seams = {}, describeLinked = describeLinkedPlace }) => {
  const tree = (seams.readWorkTree ?? readWorkTree)(root, seams);
  switch (tree.state) {
    case WORK_TREE_STATES.none:
    case WORK_TREE_STATES.main: return undefined;
    case WORK_TREE_STATES.linked: return describeLinked({ root, main: tree.main, seams });
    case WORK_TREE_STATES.stopped: return tree.stop;
    default: return describeUnknownWorkTreeState(root, tree.state);
  }
};

export const checkLinkedWorkTree = (root, seams = {}) => checkWorkTreePlace({ root, seams });

export const querySuppressionsIgnored = (root, seams = {}) => {
  const answer = (() => {
    try {
      return (seams.gitSpawn ?? spawnSync)(GIT, CHECK_IGNORE, {
        cwd: root, env: { ...withGitPath(stripGitLocationEnv(seams.env ?? {})), LC_ALL: C_LOCALE }, encoding: UTF8, maxBuffer: GIT_MAX_BUFFER,
      });
    } catch (error) {
      return { error };
    }
  })();
  if (answer?.error) throw new Error(`${checkIgnoreCommand}: ${answer.error.code ?? answer.error.message}`);
  if (answer?.signal) throw new Error(`${checkIgnoreCommand}: stopped by signal ${answer.signal}`);
  if (answer?.status === IGNORED) return true;
  if (answer?.status === NOT_IGNORED) return false;
  const firstLine = selectFirstCauseLine(answer?.stderr);
  throw new Error(`${checkIgnoreCommand}: exit ${answer?.status}${firstLine ? `: ${firstLine}` : EMPTY_TEXT}`);
};
