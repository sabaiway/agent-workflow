import { KIT_LINT_STATE, KIT_LINT_SUPPRESSIONS } from '../../references/scripts/shared/index.mjs';
import { describeContradictions, describeFiles, describeInstall, surveyProject } from './adopt.mjs';
import { KIT_LINT_GATE_ID } from './gate.mjs';
import { APPLY_FLAG, PRUNE_FLAG, REFRESH_FLAG, composeCommandLine, isSuppressionsStanding } from './probe.mjs';
import { isSuppressionsExcluded, readGateRed, readWorkTree, runEslint } from './run.mjs';
import { changedIds, checkLintDeployment, fingerprintIds, keepFile, readKitLintState, removedIds, restoreFile, STATE_SCHEMA, writeKitLintState } from './state.mjs';
import { readLayout } from './versions.mjs';

const NOT_ADOPTED = 'not adopted';
const CURRENT = 'current';
const CHANGED = 'changed';
const REFRESHED = 'refreshed';
const STOPPED = 'stopped';
const PRUNED = 'pruned';
const ABSENT = 'absent';
const PRUNE = 'prune';
const SUPPRESS_RULE = 'suppress-rule';
const GATE = 'gate';
const RECORD_STEP = 'record';
const KEEP_STEP = 'keep';
const SUCCESS = 0;
const STOP = 1;
const REFRESH_HEAD = 'kit-lint refresh:';
const PRUNE_HEAD = 'kit-lint prune:';
const lostStep = `${KIT_LINT_GATE_ID}.lost`;
const noRecordLine = `no record stands: the advisor's ${KIT_LINT_GATE_ID} item offers the adopt; nothing done`;
const lostLine = `${KIT_LINT_SUPPRESSIONS} does not stand as a regular file; the advisor's ${lostStep} step restores it or adopts anew`;
const NOTHING_TO_WRITE = 'the record matches every check the kit runs here; nothing to write';
const GATE_HINT = 'an uncommitted violation of an unchanged check, or a file that does not parse, fails the gate until it is fixed or listed in the settings\' ignores';
const RECORD_KEPT = 'the record stands as it did before this run';

const composeAnswer = (head, { outcome, code, lines = [] }) => ({ outcome, code, lines: [`${head} ${outcome}`, ...lines] });
const composeStopped = (head, cause) => composeAnswer(head, { outcome: STOPPED, code: STOP, lines: [cause] });

const readAdoption = ({ root, deps, head }) => {
  const read = readKitLintState(root, deps);
  if (read.state === ABSENT) return { answer: composeAnswer(head, { outcome: NOT_ADOPTED, code: SUCCESS, lines: [noRecordLine] }) };
  if (read.stop) return { answer: composeStopped(head, read.stop) };
  if (!isSuppressionsStanding(root, deps)) return { answer: composeStopped(head, lostLine) };
  return { record: read.record };
};

export const checkLinkedWorkTree = (root, deps = {}) => {
  const tree = readWorkTree(root, deps);
  if (tree.stop) return tree.stop;
  return tree.linked ? `${root} is a linked work tree: run this step in the main work tree ${tree.main}` : null;
};

const prepare = ({ root, deps }) => {
  const adoption = readAdoption({ root, deps, head: REFRESH_HEAD });
  if (adoption.answer) return adoption;
  const linked = checkLinkedWorkTree(root, deps);
  if (linked) return { answer: composeStopped(REFRESH_HEAD, linked) };
  const survey = surveyProject({ root, deps });
  if (survey.stops.length) return { answer: composeStopped(REFRESH_HEAD, survey.stops[0]) };
  const fingerprints = fingerprintIds({ versions: survey.pins, runFiles: survey.runFiles, deps });
  return { survey, fingerprints, changed: changedIds(adoption.record, fingerprints), removed: removedIds(adoption.record, fingerprints) };
};

const describeDiagnostics = ({ root, survey, deps }) => [
  ...describeFiles(survey.runFiles),
  ...describeContradictions({ root, layout: survey.layout, runFiles: survey.runFiles, pins: survey.pins, deps }),
];

const describeIds = (changed, removed) => [
  ...(changed.length ? [`changed checks, whose old violations the apply records: ${changed.join(', ')}`] : []),
  ...(removed.length ? [`removed checks, whose entries the prune removes: ${removed.join(', ')}`] : []),
];

export const previewRefresh = ({ root, deps = {} }) => {
  const prepared = prepare({ root, deps });
  if (prepared.answer) return prepared.answer;
  const { survey, changed, removed } = prepared;
  const diagnostics = describeDiagnostics({ root, survey, deps });
  if (!survey.install && !changed.length && !removed.length) return composeAnswer(REFRESH_HEAD, { outcome: CURRENT, code: SUCCESS, lines: [NOTHING_TO_WRITE, ...diagnostics] });
  return composeAnswer(REFRESH_HEAD, { outcome: CHANGED, code: SUCCESS, lines: [
    ...describeIds(changed, removed),
    ...(survey.install ? describeInstall({ line: survey.install, pins: survey.pins }) : []),
    `apply on the user's yes${survey.install ? ', after the install line' : ''}: ${composeCommandLine([REFRESH_FLAG, APPLY_FLAG], root)}`,
    ...diagnostics,
  ] });
};

const keepBoth = (root, deps) => {
  try {
    return { kept: keepFile(root, KIT_LINT_SUPPRESSIONS, deps), keptRecord: keepFile(root, KIT_LINT_STATE, deps), cause: null };
  } catch (error) {
    return { cause: `step ${KEEP_STEP} failed: ${error.code ?? error.message}; nothing was run or written` };
  }
};

const runRefreshSteps = ({ root, survey, fingerprints, changed, deps }) => {
  const { kept, keptRecord, cause: keepCause } = keepBoth(root, deps);
  if (keepCause) return composeStopped(REFRESH_HEAD, keepCause);
  const failStep = (step, cause, details = []) => {
    const restored = restoreFile({ root, rel: KIT_LINT_SUPPRESSIONS, kept, deps });
    const record = restoreFile({ root, rel: KIT_LINT_STATE, kept: keptRecord, deps });
    const lines = [`step ${step} failed: ${cause}`, ...details, restored.line, record.ok ? RECORD_KEPT : record.line].filter(Boolean);
    return composeAnswer(REFRESH_HEAD, { outcome: STOPPED, code: STOP, lines });
  };
  const run = (mode, ids) => runEslint({ root, pm: survey.layout.pm, mode, ids, deps });
  const pruned = run(PRUNE);
  if (!pruned.ok) return failStep(PRUNE, pruned.cause);
  if (changed.length) {
    const suppressed = run(SUPPRESS_RULE, changed);
    if (!suppressed.ok) return failStep(SUPPRESS_RULE, suppressed.cause);
  }
  const gated = run(GATE);
  if (!gated.ok) return failStep(GATE, `${gated.cause}; ${GATE_HINT}`, readGateRed(gated));
  try {
    writeKitLintState(root, { schema: STATE_SCHEMA, checked: fingerprints }, deps);
  } catch (error) {
    return failStep(RECORD_STEP, error.message);
  }
  return null;
};

export const applyRefresh = ({ root, deps = {} }) => {
  const prepared = prepare({ root, deps });
  if (prepared.answer) return prepared.answer;
  const { survey, fingerprints, changed, removed } = prepared;
  if (survey.install) return composeStopped(REFRESH_HEAD, `a needed pinned package is not installed; run its install line once first: ${survey.install}`);
  if (!changed.length && !removed.length) return composeAnswer(REFRESH_HEAD, { outcome: CURRENT, code: SUCCESS, lines: [NOTHING_TO_WRITE] });
  const failed = runRefreshSteps({ root, survey, fingerprints, changed, deps });
  if (failed) return failed;
  return composeAnswer(REFRESH_HEAD, { outcome: REFRESHED, code: SUCCESS, lines: [...describeIds(changed, removed), `the record and ${KIT_LINT_SUPPRESSIONS} are rewritten; the gate run passed`] });
};

const checkPrunePlace = (root, deps) => {
  const tree = readWorkTree(root, deps);
  if (tree.stop || !tree.linked) return tree.stop;
  try {
    if (isSuppressionsExcluded(root, deps)) return null;
  } catch (error) {
    return error.message;
  }
  return `${root} is a linked work tree of a visible deployment, whose ${KIT_LINT_SUPPRESSIONS} is tracked, so it is never pruned here; `
    + `the main work tree runs the prune at landing: ${composeCommandLine([PRUNE_FLAG], tree.main)}`;
};

export const applyPrune = ({ root, deps = {} }) => {
  const adoption = readAdoption({ root, deps, head: PRUNE_HEAD });
  if (adoption.answer) return adoption.answer;
  const layout = readLayout({ root, deps });
  const stop = checkPrunePlace(root, deps) ?? layout.stop ?? checkLintDeployment(root, deps);
  if (stop) return composeStopped(PRUNE_HEAD, stop);
  const pruned = runEslint({ root, pm: layout.pm, mode: PRUNE, deps });
  if (!pruned.ok) return composeStopped(PRUNE_HEAD, `step ${PRUNE} failed: ${pruned.cause}`);
  const gated = runEslint({ root, pm: layout.pm, mode: GATE, deps });
  if (!gated.ok) return composeAnswer(PRUNE_HEAD, { outcome: STOPPED, code: STOP, lines: [`step ${GATE} failed, the pruned file kept:`, gated.cause, ...readGateRed(gated)] });
  return composeAnswer(PRUNE_HEAD, { outcome: PRUNED, code: SUCCESS, lines: [`${KIT_LINT_SUPPRESSIONS} pruned; the gate run passed`] });
};

