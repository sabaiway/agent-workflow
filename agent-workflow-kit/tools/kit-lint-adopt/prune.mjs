import { KIT_LINT_SUPPRESSIONS } from '../../references/scripts/shared/index.mjs';
import { composeCommandLine, EXIT_CODES, PRUNE_FLAG } from './command-line.mjs';
import { PROJECT_STATES, readLayout, readProjectManifest } from './project/index.mjs';
import { checkWorkTreePlace, ESLINT_MODES, querySuppressionsIgnored, readGateRed, RUN_STATES, runEslint } from './run/index.mjs';
import { checkLintDeployment, DEPLOYMENT_STATES, describeStepFailure } from './state/index.mjs';
import { ADOPTION_STATES, composeOutcome, composeStopped, readAdoption, REFRESH_OUTCOMES } from './refresh.mjs';

const HEAD = 'kit-lint prune:';
const PRUNED = 'pruned';

const checkLinkedPlace = ({ root, main, seams }) => {
  try {
    if ((seams.querySuppressionsIgnored ?? querySuppressionsIgnored)(root, seams)) return undefined;
  } catch (error) {
    return error.message;
  }
  return `${root} is a linked work tree of a visible deployment, whose ${KIT_LINT_SUPPRESSIONS} is tracked, so it is never pruned here; `
    + `the main work tree runs the prune at landing: ${composeCommandLine([PRUNE_FLAG], main)}`;
};

const checkPrunePlace = (root, seams) => checkWorkTreePlace({ root, seams, describeLinked: checkLinkedPlace });

const runPrune = ({ root, layout, seams }) => {
  const run = (mode) => runEslint({ root, packageManager: layout.packageManager, mode, seams });
  const pruned = run(ESLINT_MODES.prune.name);
  if (pruned.state !== RUN_STATES.ran) return composeStopped(HEAD, describeStepFailure(ESLINT_MODES.prune.name, pruned.cause));
  const gated = run(ESLINT_MODES.gate.name);
  if (gated.state !== RUN_STATES.ran) return composeOutcome(HEAD, { outcome: REFRESH_OUTCOMES.stopped, code: EXIT_CODES.stop, lines: [`step ${ESLINT_MODES.gate.name} failed, the pruned file kept:`, gated.cause, ...readGateRed(gated)] });
  return composeOutcome(HEAD, { outcome: PRUNED, code: EXIT_CODES.success, lines: [`${KIT_LINT_SUPPRESSIONS} pruned; the gate run passed`] });
};

export const applyPrune = ({ root, seams = {} }) => {
  const adoption = readAdoption({ root, seams, head: HEAD });
  if (adoption.state !== ADOPTION_STATES.recorded) return adoption.answer;
  const placeStop = checkPrunePlace(root, seams);
  if (placeStop) return composeStopped(HEAD, placeStop);
  const manifest = readProjectManifest({ root, seams });
  if (manifest.state === PROJECT_STATES.stopped) return composeStopped(HEAD, manifest.stop);
  const layout = readLayout({ root, manifest, seams });
  if (layout.state === PROJECT_STATES.stopped) return composeStopped(HEAD, layout.stop);
  const deployment = checkLintDeployment(root, seams);
  if (deployment.state === DEPLOYMENT_STATES.stopped) return composeStopped(HEAD, deployment.stop);
  return runPrune({ root, layout, seams });
};
