import { realpathSync } from 'node:fs';
import { fail } from '../../../references/scripts/shared/index.mjs';
import { GIT_LOCATION_STATES, resolveGitLocation, stripGitLocationEnv } from '../../git-env.mjs';
import { describeFailureCode, STOP } from '../failures.mjs';

const [workTreeState, noRepositoryState] = GIT_LOCATION_STATES;
export { workTreeState };

export const resolveWorkTree = ({ flag, workingDirectory, environment }, resolveRealPath = realpathSync) => {
  const location = resolveGitLocation(workingDirectory, { env: stripGitLocationEnv(environment) });
  if (location.state === noRepositoryState) return { state: location.state };
  if (location.state !== workTreeState) throw fail(STOP, `${flag} cannot resolve the project from ${workingDirectory}: ${location.cause} — STOP`);
  try {
    return { state: location.state, top: resolveRealPath(location.top), gitDirectory: location.gitDir, commonDirectory: location.commonDir };
  } catch (failure) {
    throw fail(STOP, `${flag} cannot resolve the project from ${workingDirectory}: ${location.top} cannot be resolved (${describeFailureCode(failure)}) — STOP`);
  }
};
