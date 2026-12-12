import { join } from 'node:path';
import { compareVersionToBounds, PACKAGE_NAMES, VERSION_ANSWERS } from '../../../references/scripts/kit-lint/index.mjs';
import { PACKAGE_JSON } from '../../../references/scripts/shared/index.mjs';
import { execCmdFor } from '../../gates-init.mjs';
import { composeCommandLine, MIGRATE_FLAG } from '../command-line.mjs';
import { KIT_LINT_BODY } from '../gate.mjs';
import { VERSIONS_VARIANT } from '../probe.mjs';
import { PROJECT_STATES, surveyProject } from '../project/index.mjs';
import { checkLintDeployment, DEPLOYMENT_STATES } from '../state/index.mjs';
import { composeInstallLine, INSTALL_STATES } from './install-line.mjs';

export const READINESS_STATES = Object.freeze({ ready: 'ready', stopped: 'stopped' });
const VERSION_STOP_TAIL = 'This step stops here. Nothing is promised about a gate already declared, whose run compares no version.';
const ABSENT_MANIFEST = `no regular ${PACKAGE_JSON} stands at the project root`;
const FLAT_CONFIG_VARIABLE = 'ESLINT_USE_FLAT_CONFIG';
const FLAT_CONFIG_DISABLED = 'false';
const ESLINT_WITHOUT_FLAT_CONFIG_SWITCH = '10.0.0';

const readReadyInstall = ({ root, survey, seams }) => {
  if (survey.layout.state !== PROJECT_STATES.ready || survey.versions.state !== PROJECT_STATES.read) return { state: INSTALL_STATES.none };
  return composeInstallLine({ root, manifest: survey.manifest, layout: survey.layout, pins: survey.versions.pins, seams });
};

const describeFlatConfigStop = (pins, environment) => {
  if (environment?.[FLAT_CONFIG_VARIABLE] !== FLAT_CONFIG_DISABLED) return undefined;
  const installed = pins?.find(({ name }) => name === PACKAGE_NAMES.ESLINT)?.installed;
  if (compareVersionToBounds(installed, { lowest: ESLINT_WITHOUT_FLAT_CONFIG_SWITCH }) !== VERSION_ANSWERS.below) return undefined;
  return `${FLAT_CONFIG_VARIABLE}=${FLAT_CONFIG_DISABLED}: ESLint ${installed} cannot read the kit's flat config in this shell. The user must unset ${FLAT_CONFIG_VARIABLE}.`;
};

const describeReadLayout = ({ root, survey, seams }) => {
  const { layout, versions, emptyRunNotice, unsupportedNotice, movableNotice, run } = survey;
  const execNote = layout.state === PROJECT_STATES.ready ? (seams.execCmdFor ?? execCmdFor)(layout.packageManager, KIT_LINT_BODY).note : undefined;
  const install = readReadyInstall({ root, survey, seams });
  const unsupportedStop = unsupportedNotice && `${unsupportedNotice}. ${VERSION_STOP_TAIL}`;
  const movableStop = movableNotice && `${movableNotice}. ${VERSION_STOP_TAIL} A needed package with an unsupported version blocks the move. When the advisor offers ${VERSIONS_VARIANT}, preview it with ${composeCommandLine([MIGRATE_FLAG], root)}`;
  const flatConfigStop = describeFlatConfigStop(versions.pins, seams.env);
  return {
    stops: [emptyRunNotice, layout.stop, execNote, versions.stop, unsupportedStop, movableStop, flatConfigStop, install.stop].filter(Boolean),
    runFiles: run.runFiles,
    layout,
    pins: versions.pins,
    installLine: install.line,
  };
};

const describeSurvey = ({ root, survey, seams }) => {
  const { manifest, run, emptyRunNotice, layout } = survey;
  if (manifest.state === PROJECT_STATES.absent) return { stops: [`${join(root, PACKAGE_JSON)}: ${ABSENT_MANIFEST}`] };
  if (run.state === PROJECT_STATES.stopped) return { stops: [run.stop] };
  if (manifest.state === PROJECT_STATES.stopped) return { stops: [emptyRunNotice, manifest.stop].filter(Boolean), runFiles: run.runFiles, layout };
  return describeReadLayout({ root, survey, seams });
};

export const surveyReadiness = ({ root, seams = {} }) => {
  const survey = surveyProject({ root, seams });
  const { stops, ...facts } = describeSurvey({ root, survey, seams });
  const deployment = checkLintDeployment(root, seams);
  const allStops = deployment.state === DEPLOYMENT_STATES.stopped ? [...stops, deployment.stop] : stops;
  if (allStops.length) return { state: READINESS_STATES.stopped, stops: allStops, ...facts };
  return { state: READINESS_STATES.ready, ...facts };
};
