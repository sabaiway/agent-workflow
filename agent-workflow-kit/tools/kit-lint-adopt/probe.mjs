import { KIT_LINT_GATE_ID } from './gate.mjs';
import { composeCommandLine, MIGRATE_FLAG, REFRESH_FLAG } from './command-line.mjs';
import { PROJECT_STATES, selectNeeded, surveyProject, VERSION_STATES } from './project/index.mjs';
import { checkLintDeployment, DEPLOYMENT_STATES, describeUnknownRecordState, describeUnknownSuppressionsState, fingerprintIds, readKitLintState, readSuppressionsStanding, RECORD_STATES, selectChangedIds, selectRemovedIds, SUPPRESSIONS_STATES } from './state/index.mjs';

export const STALE_VARIANT = `${KIT_LINT_GATE_ID}.stale`;
export const VERSIONS_VARIANT = `${KIT_LINT_GATE_ID}.versions`;
export const LOST_VARIANT = `${KIT_LINT_GATE_ID}.lost`;
export const JUDGEMENT_STATES = Object.freeze({ noManifest: 'no-manifest', noFiles: 'no-files', current: 'current', skip: 'skip', variant: 'variant' });
const NO_USER_COMMAND = '';

export const KIT_LINT_WHATS = Object.freeze({
  [KIT_LINT_GATE_ID]: "no kit lint gate is declared — the kit's JS and TS checks run nowhere here; the apply PREVIEWS the adopt and writes nothing",
  [STALE_VARIANT]: "the kit's lint checks moved since old violations were recorded — the refresh records them for the changed checks; the apply PREVIEWS",
  [VERSIONS_VARIANT]: 'a pinned lint package is installed outside the range the kit needs — the apply PREVIEWS its move and installs nothing',
  [LOST_VARIANT]: 'the kit lint record stands but its suppressions file does not — the gate cannot run until it is restored or adopted anew',
});

export const KIT_LINT_BENEFITS = Object.freeze({
  [KIT_LINT_GATE_ID]: 'code rules — JS/TS lint gate; old violations recorded once; with the commit guard armed, counts grow only on a suppress step',
  [STALE_VARIANT]: 'currency — only the checks the kit added or changed record their old violations, so the gate stays green on code nobody touched',
  [VERSIONS_VARIANT]: "code rules — with each pinned package in the kit's range, the adopt or refresh runs and the kit's lint gate stays current",
  [LOST_VARIANT]: 'code rules — the lint gate runs again over its recorded old violations instead of stopping on a missing file',
});

const composeSkip = (stop) => ({ state: JUDGEMENT_STATES.skip, stop });

const judgeSuppressionEntry = (root, seams) => {
  const suppressions = readSuppressionsStanding(root, seams);
  switch (suppressions.state) {
    case SUPPRESSIONS_STATES.standing: return undefined;
    case SUPPRESSIONS_STATES.absent: return { state: JUDGEMENT_STATES.variant, variant: LOST_VARIANT };
    case SUPPRESSIONS_STATES.stopped: return composeSkip(suppressions.stop);
    default: return composeSkip(describeUnknownSuppressionsState(suppressions.state));
  }
};

const isRecordStale = ({ record, pins, runFiles, seams }) => {
  if (selectNeeded(pins, VERSION_STATES.missing).length) return true;
  const fingerprints = fingerprintIds({ versions: pins, runFiles, seams });
  return Boolean(selectChangedIds(record, fingerprints).length || selectRemovedIds(record, fingerprints).length);
};

const judgeVariant = ({ root, survey, record, seams }) => {
  const recorded = record.state === RECORD_STATES.recorded;
  if (recorded) {
    const suppressionJudgement = judgeSuppressionEntry(root, seams);
    if (suppressionJudgement !== undefined) return suppressionJudgement;
  }
  if (survey.outsideNotice) return {
    state: JUDGEMENT_STATES.variant, variant: VERSIONS_VARIANT, detail: survey.outsideNotice, apply: composeCommandLine([MIGRATE_FLAG], root), survey, recorded,
  };
  if (!recorded) return { state: JUDGEMENT_STATES.variant, variant: KIT_LINT_GATE_ID, apply: composeCommandLine([], root) };
  if (isRecordStale({ record: record.record, pins: survey.versions.pins, runFiles: survey.run.runFiles, seams })) {
    return { state: JUDGEMENT_STATES.variant, variant: STALE_VARIANT, apply: composeCommandLine([REFRESH_FLAG], root) };
  }
  return { state: JUDGEMENT_STATES.current };
};

const judgeReadSurvey = ({ root, survey, seams }) => {
  const deployment = checkLintDeployment(root, seams);
  if (deployment.state === DEPLOYMENT_STATES.stopped) return composeSkip(deployment.stop);
  if (deployment.state !== DEPLOYMENT_STATES.placed) return composeSkip(`${root}: unknown lint deployment state ${deployment.state}`);
  const record = readKitLintState(root, seams);
  if (record.state === RECORD_STATES.stopped) return composeSkip(record.stop);
  if (![RECORD_STATES.absent, RECORD_STATES.recorded].includes(record.state)) return composeSkip(describeUnknownRecordState(record.state));
  if (survey.manifest.state === PROJECT_STATES.stopped) return composeSkip(survey.manifest.stop);
  if (survey.versions.state === PROJECT_STATES.stopped) return composeSkip(survey.versions.stop);
  if (survey.layout.state === PROJECT_STATES.stopped) return composeSkip(survey.layout.stop);
  if (survey.emptyRunNotice) return composeSkip(survey.emptyRunNotice);
  return judgeVariant({ root, survey, record, seams });
};

export const judgeProject = ({ root, seams = {} }) => {
  const survey = surveyProject({ root, seams });
  if (survey.manifest.state === PROJECT_STATES.absent) return { state: JUDGEMENT_STATES.noManifest };
  if (survey.run.state === PROJECT_STATES.stopped) return composeSkip(survey.run.stop);
  const { runFiles } = survey.run;
  if (!runFiles.files.length && !runFiles.tracked.length) return { state: JUDGEMENT_STATES.noFiles };
  return judgeReadSurvey({ root, survey, seams });
};

export const probeKitLint = ({ root, deps = {}, add, skip }) => {
  try {
    const answer = judgeProject({ root, seams: deps });
    switch (answer.state) {
      case JUDGEMENT_STATES.noManifest:
      case JUDGEMENT_STATES.noFiles:
      case JUDGEMENT_STATES.current: return;
      case JUDGEMENT_STATES.skip: skip(KIT_LINT_GATE_ID, new Error(answer.stop)); return;
      case JUDGEMENT_STATES.variant:
        add(KIT_LINT_GATE_ID, KIT_LINT_WHATS[answer.variant], answer.apply ?? NO_USER_COMMAND, answer.variant, answer.detail);
        return;
      default: skip(KIT_LINT_GATE_ID, new Error(`${root}: unknown lint judgement state ${answer.state}`));
    }
  } catch (error) {
    skip(KIT_LINT_GATE_ID, error);
  }
};
