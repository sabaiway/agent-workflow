import { KIT_LINT_STATE, KIT_LINT_SUPPRESSIONS } from '../../references/scripts/shared/index.mjs';
import { describeContradictions } from './contradictions.mjs';
import { KIT_LINT_GATE_ID } from './gate.mjs';
import { LOST_VARIANT } from './probe.mjs';
import { APPLY_FLAG, REFRESH_FLAG, EXIT_CODES, LIST_SEPARATOR, composeApplyLine } from './command-line.mjs';
import { describeFiles } from './project/index.mjs';
import { checkLinkedWorkTree, describeInstall, describeInstallCheck, describeMissingInstall, ESLINT_MODES, READINESS_STATES, readGateRed, RUN_STATES, runEslint, surveyReadiness } from './run/index.mjs';
import { describeRecordRestore, describeStepFailure, describeUnknownRecordState, describeUnknownSuppressionsState, fingerprintIds, KEEP_STEP, KEEP_STATES, keepFiles, readKitLintState, readSuppressionsStanding, RECORD_STATES, RECORD_STEP, restoreFile, selectChangedIds, selectRemovedIds, SUPPRESSIONS_STATES, STATE_SCHEMA, writeKitLintState } from './state/index.mjs';

export const REFRESH_OUTCOMES = Object.freeze({ notAdopted: 'not adopted', current: 'current', changed: 'changed', refreshed: 'refreshed', declined: 'declined', stopped: 'stopped' });
export const ADOPTION_STATES = Object.freeze({ absent: 'absent', recorded: 'recorded', stopped: 'stopped' });
const PREPARATION_STATES = Object.freeze({ absent: 'absent', stopped: 'stopped', prepared: 'prepared' });
const HEAD = `${KIT_LINT_GATE_ID} refresh:`;
const NO_RECORD_LINE = `no record stands: the advisor's ${KIT_LINT_GATE_ID} item offers the adopt; nothing done`;
const LOST_LINE = `${KIT_LINT_SUPPRESSIONS} does not stand as a regular file; the advisor's ${LOST_VARIANT} step restores it or adopts anew`;
const NOTHING_TO_WRITE = 'the record matches every check the kit runs here; nothing to write';
const GATE_HINT = 'an uncommitted violation of an unchanged check, or a file that does not parse, fails the gate until it is fixed or listed in the settings\' ignores';

export const composeOutcome = (head, { outcome, code, lines = [] }) => ({ outcome, code, lines: [`${head} ${outcome}`, ...lines] });
export const composeStopped = (head, cause) => composeOutcome(head, { outcome: REFRESH_OUTCOMES.stopped, code: EXIT_CODES.stop, lines: [cause] });

const stopAdoption = (head, cause) => ({ state: ADOPTION_STATES.stopped, answer: composeStopped(head, cause) });

const checkSuppressions = ({ root, seams, head, record }) => {
  const suppressions = readSuppressionsStanding(root, seams);
  switch (suppressions.state) {
    case SUPPRESSIONS_STATES.standing: return { state: ADOPTION_STATES.recorded, record };
    case SUPPRESSIONS_STATES.absent: return stopAdoption(head, LOST_LINE);
    case SUPPRESSIONS_STATES.stopped: return stopAdoption(head, suppressions.stop);
    default: return stopAdoption(head, describeUnknownSuppressionsState(suppressions.state));
  }
};

export const readAdoption = ({ root, seams = {}, head }) => {
  const recordRead = readKitLintState(root, seams);
  switch (recordRead.state) {
    case RECORD_STATES.absent: return { state: ADOPTION_STATES.absent, answer: composeOutcome(head, { outcome: REFRESH_OUTCOMES.notAdopted, code: EXIT_CODES.success, lines: [NO_RECORD_LINE] }) };
    case RECORD_STATES.stopped: return stopAdoption(head, recordRead.stop);
    case RECORD_STATES.recorded: return checkSuppressions({ root, seams, head, record: recordRead.record });
    default: return stopAdoption(head, describeUnknownRecordState(recordRead.state));
  }
};

const stopPreparation = (cause) => ({ state: PREPARATION_STATES.stopped, answer: composeStopped(HEAD, cause) });

const prepare = ({ root, seams }) => {
  const adoption = readAdoption({ root, seams, head: HEAD });
  if (adoption.state !== ADOPTION_STATES.recorded) return {
    state: adoption.state === ADOPTION_STATES.absent ? PREPARATION_STATES.absent : PREPARATION_STATES.stopped, answer: adoption.answer,
  };
  const linkedStop = checkLinkedWorkTree(root, seams);
  if (linkedStop) return stopPreparation(linkedStop);
  const survey = surveyReadiness({ root, seams });
  if (survey.state === READINESS_STATES.stopped) {
    const [firstStop] = survey.stops;
    return stopPreparation(firstStop);
  }
  try {
    const fingerprints = fingerprintIds({ versions: survey.pins, runFiles: survey.runFiles, seams });
    return { state: PREPARATION_STATES.prepared, survey, fingerprints, changed: selectChangedIds(adoption.record, fingerprints), removed: selectRemovedIds(adoption.record, fingerprints) };
  } catch (error) {
    return stopPreparation(error.message);
  }
};

const describeDiagnostics = ({ root, survey, seams }) => [
  ...describeFiles(survey.runFiles),
  ...describeContradictions({ root, survey, seams }),
];

const describeIdentifierChanges = (changed, removed) => [
  ...(changed.length ? [`changed checks, whose old violations the apply records: ${changed.join(LIST_SEPARATOR)}`] : []),
  ...(removed.length ? [`removed checks, whose entries the prune removes: ${removed.join(LIST_SEPARATOR)}`] : []),
];

const hasChanges = ({ survey, changed, removed }) => Boolean(survey.installLine || changed.length || removed.length);

export const previewRefresh = ({ root, seams = {} }) => {
  const prepared = prepare({ root, seams });
  if (prepared.state !== PREPARATION_STATES.prepared) return prepared.answer;
  const { survey, changed, removed } = prepared;
  const diagnostics = describeDiagnostics({ root, survey, seams });
  if (!hasChanges(prepared)) return composeOutcome(HEAD, { outcome: REFRESH_OUTCOMES.current, code: EXIT_CODES.success, lines: [NOTHING_TO_WRITE, ...diagnostics] });
  const { installLine, layout, pins } = survey;
  const installCheck = installLine ? describeInstallCheck({ root, layout, seams }) : undefined;
  return composeOutcome(HEAD, { outcome: REFRESH_OUTCOMES.changed, code: EXIT_CODES.success, lines: [
    ...describeIdentifierChanges(changed, removed),
    ...(installLine ? describeInstall({ root, line: installLine, pins }) : []),
    ...(installCheck?.lines ?? []),
    composeApplyLine({ flags: [REFRESH_FLAG, APPLY_FLAG], root, installCheck: installCheck?.state }),
    ...diagnostics,
  ] });
};

const runRefreshSteps = ({ root, survey, fingerprints, changed, seams }) => {
  const kept = keepFiles({ root, relativePaths: [KIT_LINT_SUPPRESSIONS, KIT_LINT_STATE], seams });
  if (kept.state === KEEP_STATES.stopped) return composeStopped(HEAD, `${describeStepFailure(KEEP_STEP, kept.stop)}; nothing was run or written`);
  const failStep = ({ step, cause, details = [] }) => {
    const suppressions = restoreFile({ root, relativePath: KIT_LINT_SUPPRESSIONS, kept: kept.keptFiles[KIT_LINT_SUPPRESSIONS], seams });
    const record = restoreFile({ root, relativePath: KIT_LINT_STATE, kept: kept.keptFiles[KIT_LINT_STATE], seams });
    const lines = [describeStepFailure(step, cause), ...details, suppressions.line, describeRecordRestore(record)].filter(Boolean);
    return composeOutcome(HEAD, { outcome: REFRESH_OUTCOMES.stopped, code: EXIT_CODES.stop, lines });
  };
  const run = (mode, identifiers) => runEslint({ root, packageManager: survey.layout.packageManager, mode, ids: identifiers, seams });
  const pruned = run(ESLINT_MODES.prune.name);
  if (pruned.state !== RUN_STATES.ran) return failStep({ step: ESLINT_MODES.prune.name, cause: pruned.cause });
  if (changed.length) {
    const suppressed = run(ESLINT_MODES.suppressRule.name, changed);
    if (suppressed.state !== RUN_STATES.ran) return failStep({ step: ESLINT_MODES.suppressRule.name, cause: suppressed.cause });
  }
  const gated = run(ESLINT_MODES.gate.name);
  if (gated.state !== RUN_STATES.ran) return failStep({ step: ESLINT_MODES.gate.name, cause: `${gated.cause}; ${GATE_HINT}`, details: readGateRed(gated) });
  try {
    writeKitLintState({ root, record: { schema: STATE_SCHEMA, checked: fingerprints }, seams });
  } catch (error) {
    return failStep({ step: RECORD_STEP, cause: error.message });
  }
  return undefined;
};

export const applyRefresh = ({ root, seams = {} }) => {
  const prepared = prepare({ root, seams });
  if (prepared.state !== PREPARATION_STATES.prepared) return prepared.answer;
  const { survey, fingerprints, changed, removed } = prepared;
  if (survey.installLine) return composeStopped(HEAD, describeMissingInstall(survey.installLine));
  if (!hasChanges(prepared)) return composeOutcome(HEAD, { outcome: REFRESH_OUTCOMES.current, code: EXIT_CODES.success, lines: [NOTHING_TO_WRITE] });
  const failed = runRefreshSteps({ root, survey, fingerprints, changed, seams });
  if (failed) return failed;
  return composeOutcome(HEAD, { outcome: REFRESH_OUTCOMES.refreshed, code: EXIT_CODES.success, lines: [...describeIdentifierChanges(changed, removed), `the record and ${KIT_LINT_SUPPRESSIONS} are rewritten; the gate run passed`] });
};
