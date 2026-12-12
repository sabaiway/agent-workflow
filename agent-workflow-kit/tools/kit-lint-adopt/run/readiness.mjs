import { join } from 'node:path';
import { PACKAGE_JSON } from '../../../references/scripts/shared/index.mjs';
import { execCmdFor } from '../../gates-init.mjs';
import { KIT_LINT_BODY } from '../gate.mjs';
import { PROJECT_STATES, surveyProject } from '../project/index.mjs';
import { checkLintDeployment, DEPLOYMENT_STATES } from '../state/index.mjs';
import { composeInstallLine, INSTALL_STATES } from './install-line.mjs';

export const READINESS_STATES = Object.freeze({ ready: 'ready', stopped: 'stopped' });
const OUTSIDE_NOTICE = "the kit's rules are not yet applied in this project until it moves into that range; the kit changes no installed version";
const ABSENT_MANIFEST = `no regular ${PACKAGE_JSON} stands at the project root`;

const readReadyInstall = ({ root, survey, seams }) => {
  if (survey.layout.state !== PROJECT_STATES.ready || survey.versions.state !== PROJECT_STATES.read) return { state: INSTALL_STATES.none };
  return composeInstallLine({ root, manifest: survey.manifest, layout: survey.layout, pins: survey.versions.pins, seams });
};

const describeReadLayout = ({ root, survey, seams }) => {
  const { layout, versions, emptyRunNotice, outsideNotice, run } = survey;
  const execNote = layout.state === PROJECT_STATES.ready ? (seams.execCmdFor ?? execCmdFor)(layout.packageManager, KIT_LINT_BODY).note : undefined;
  const install = readReadyInstall({ root, survey, seams });
  return {
    stops: [emptyRunNotice, layout.stop, execNote, versions.stop, outsideNotice && `${outsideNotice} — ${OUTSIDE_NOTICE}`, install.stop].filter(Boolean),
    runFiles: run.runFiles, layout, pins: versions.pins, installLine: install.line,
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
