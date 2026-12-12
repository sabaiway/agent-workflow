import { lstatSync } from 'node:fs';
import { join, relative } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { GATES, KIT_LINT_SETTINGS, KIT_LINT_STATE, KIT_LINT_SUPPRESSIONS, TSCONFIG, WORKFLOW_STAMP } from '../../references/scripts/shared/index.mjs';
import { applyFill, execCmdFor, loadExistingDeclaration, placeEntries, readStampValue, TRUST_CHAIN_DISCLOSURE } from '../gates-init.mjs';
import { coverageDeclarationDefects, validateDeclaration } from '../gates-declaration.mjs';
import { EXPECTED_WORKFLOW_VERSION } from '../velocity-profile.mjs';
import { readPreCommitState } from '../git-hooks.mjs';
import { lstatNoFollow } from '../atomic-write.mjs';
import { describeContradictions } from './contradictions.mjs';
import { KIT_LINT_BODY, KIT_LINT_GATE_ID, KIT_LINT_TITLE } from './gate.mjs';
import { APPLY_FLAG, composeApplyLine, composeStop, EMPTY_TEXT, EXIT_CODES, ITEM_PREFIX, REFRESH_FLAG } from './command-line.mjs';
import { PREVIEW_NO_WRITES } from './probe.mjs';
import { describeCannotBeRead, describeFiles, hasTypeScript, selectNeeded, VERSION_STATES } from './project/index.mjs';
import { checkLinkedWorkTree, describeInstall, describeInstallCheck, describeMissingInstall, describeUnknownWorkTreeState, ESLINT_MODES, querySuppressionsIgnored, readCount, READINESS_STATES, readGateRed, readWorkTree, RUN_STATES, runEslint, surveyReadiness, WORK_TREE_STATES } from './run/index.mjs';
import { describeRestoreReport, describeStepFailure, fingerprintIds, KEEP_STEP, KEEP_STATES, keepFiles, RECORD_STEP, restoreFile, STATE_SCHEMA, writeKitLintState } from './state/index.mjs';

const DECLARE_STEP = 'declare';
const LOADED = 'loaded';
const DECLARATION_STATES = Object.freeze({ declared: 'declared', undeclared: 'undeclared', stopped: 'stopped' });
const HEAD = `${KIT_LINT_GATE_ID} adopt:`;
const NO_STAMP_READ = 'absent, empty or unreadable';
const KIT_PREFIX = /^\[agent-workflow-kit\] /u;
const NOT_APPLIED = "the kit's rules are not yet applied in this project, because:";
const UNPARSED_SENTENCE = `the kit's rules stay unapplied for each file that does not parse until it is listed in the settings' ignores (${KIT_LINT_SETTINGS})`;
const GUARANTEE = "guarantee: where the kit's commit guard is armed, the kit's lint gate never lets a commit raise a file's count of violations of one kit check; only a suppress step does, and the diff review reads the suppressions file's change; within one change a fix can offset a new violation of the same check in the same file, which the diff review reads for; where the guard is not armed, the gate runs whenever the gate matrix runs and refuses no commit";
const LIMITS_SENTENCE = 'its two limits: in a hidden deployment the suppressions file is excluded with the docs tree, so no review sees a grown count; a commit from a host without the kit can raise a count that turns the next kit-host commit red on code it did not write';
const INLINE = "inline disables: the project's inline disable comments do not hold in the kit's run, so each violation they hide becomes a count";
const ON_YES_SENTENCE = 'on the yes the apply counts the violations, records them once as old (--suppress-all), runs the gate, '
  + `writes the record and declares ${KIT_LINT_GATE_ID} last; after a failure midway it tries to restore what the run changed and names each restore that fails`;
const DEFERRED = 'the counts: the apply prints the counts per check before the suppressions are recorded, once every needed pinned package is installed';
const GUARD_ARMED = "commit guard: armed here — a commit needs the green --final receipt of the whole matrix, the kit-lint gate included (the advisor's commit-guard item)";
const GUARD_UNARMED = "commit guard: not armed here — the gate refuses no commit until the advisor's commit-guard item arms it";
const HOOK_UNREADABLE = 'unreadable';
const EMPTY_TYPED_LAYER = 'typed layer: empty — no file ran a typed check while TS files stand; typed checks run only on the TS files included by '
  + `the tsconfig that options.tsconfig in ${KIT_LINT_SETTINGS} names, else by the root ${TSCONFIG} where one stands (project references are not followed)`;
const SUPPRESSIONS_STAND = 'a node stands at the suppressions path, which the kit never writes over';
const DECLARED_NOTE = ' (the equal entry already declared was left as it stands)';
const PLACES_LINE = `places: the suppressions file ${KIT_LINT_SUPPRESSIONS}, the gate ${KIT_LINT_GATE_ID} in ${GATES}, the record ${KIT_LINT_STATE}`;

const stripKitPrefix = (message) => String(message).replace(KIT_PREFIX, EMPTY_TEXT);
const composeStops = (stops) => ({ code: EXIT_CODES.stop, lines: [...composeStop(HEAD, NOT_APPLIED).lines, ...stops.map((stop) => `${ITEM_PREFIX}${stop}`)] });

const composeEntry = (packageManager) => ({ id: KIT_LINT_GATE_ID, title: KIT_LINT_TITLE, cmd: execCmdFor(packageManager, KIT_LINT_BODY).cmd });
const stopDeclaration = (stop) => ({ state: DECLARATION_STATES.stopped, stop });

const readDeclaredGates = (root, seams) => {
  const existing = loadExistingDeclaration(root, seams);
  return existing.outcome === LOADED ? existing.gates : [];
};

const checkDeclaration = ({ root, layout, seams }) => {
  if (layout === undefined) return { state: DECLARATION_STATES.undeclared };
  const entry = composeEntry(layout.packageManager);
  try {
    const gates = readDeclaredGates(root, seams);
    const standing = gates.find(({ id: identifier }) => identifier === KIT_LINT_GATE_ID);
    if (standing && !isDeepStrictEqual({ ...standing }, entry)) return stopDeclaration(`${GATES}: a ${KIT_LINT_GATE_ID} entry stands that differs from the kit's gate (${entry.cmd}); it is never replaced`);
    const merged = standing ? gates : placeEntries(gates, [entry], root);
    validateDeclaration({ gates: merged });
    const [firstDefect] = coverageDeclarationDefects(merged, root);
    if (firstDefect) return stopDeclaration(`with ${KIT_LINT_GATE_ID} placed, ${stripKitPrefix(firstDefect.message)}`);
    return { state: standing ? DECLARATION_STATES.declared : DECLARATION_STATES.undeclared };
  } catch (error) {
    return stopDeclaration(stripKitPrefix(error.message));
  }
};

const checkStanding = ({ root, relativePath, why, seams }) => {
  try {
    return lstatNoFollow(join(root, relativePath), seams.lstat ?? lstatSync) ? `${relativePath}: ${why}` : undefined;
  } catch (error) {
    return describeCannotBeRead(relativePath, error);
  }
};

const checkPreconditions = ({ root, seams }) => {
  const survey = surveyReadiness({ root, seams });
  const declaration = checkDeclaration({ root, layout: survey.layout, seams });
  const stamp = readStampValue(root, seams);
  const stops = [
    ...(survey.state === READINESS_STATES.stopped ? survey.stops : []),
    declaration.stop,
    stamp !== EXPECTED_WORKFLOW_VERSION && `${WORKFLOW_STAMP}: the deployment's stamp is ${stamp ?? NO_STAMP_READ}, but this kit expects ${EXPECTED_WORKFLOW_VERSION}; run the kit upgrade first`,
    checkStanding({ root, relativePath: KIT_LINT_STATE, why: `a record stands: an adopted project is the refresh's (${REFRESH_FLAG})`, seams }),
    checkStanding({ root, relativePath: KIT_LINT_SUPPRESSIONS, why: SUPPRESSIONS_STAND, seams }),
  ].filter(Boolean);
  return { stops, survey, declaration };
};

const describeCount = (root, count) => [
  ...Object.entries(count.countByIdentifier).map(([identifier, total]) => `count ${identifier}: ${total}`),
  ...count.unparsed.map(({ file, message }) => `does not parse: ${relative(root, file)}: ${message}`),
  `inline directives without effect: ${count.directiveCount}`,
];

const describeGuardReadFailure = (cause) => `commit guard: whether it is armed here could not be read (${cause}); the advisor's commit-guard item names it`;

const describeGuard = (root, seams) => {
  try {
    const hook = readPreCommitState(root, { lstat: seams.lstat, readFile: seams.readFile, gitHooksPath: seams.gitHooksPath, env: seams.env });
    if (hook.state === HOOK_UNREADABLE) return describeGuardReadFailure(`${hook.path}: ${hook.code}`);
    return hook.armed ? GUARD_ARMED : GUARD_UNARMED;
  } catch (error) {
    return describeGuardReadFailure(error.message);
  }
};

const describePreview = ({ root, survey, seams }) => {
  const { runFiles, layout, pins, installLine } = survey;
  const installed = !selectNeeded(pins, VERSION_STATES.missing).length;
  const counted = installed ? runEslint({ root, packageManager: layout.packageManager, mode: ESLINT_MODES.count.name, seams }) : undefined;
  if (counted && counted.state !== RUN_STATES.ran) return composeStops([`${ESLINT_MODES.count.name}: ${counted.cause}`]);
  const installCheck = installLine ? describeInstallCheck({ root, layout, seams }) : undefined;
  return {
    code: EXIT_CODES.success,
    lines: [
      `${HEAD} preview — ${PREVIEW_NO_WRITES}`,
      ON_YES_SENTENCE,
      GUARANTEE,
      LIMITS_SENTENCE,
      describeGuard(root, seams),
      INLINE,
      ...describeFiles(runFiles),
      PLACES_LINE,
      ...(counted ? describeCount(root, readCount(counted.fileReports)) : [DEFERRED]),
      ...describeContradictions({ root, survey, seams }),
      ...(installLine ? describeInstall({ root, line: installLine, pins }) : []),
      ...(installCheck?.lines ?? []),
      TRUST_CHAIN_DISCLOSURE,
      composeApplyLine({ flags: [APPLY_FLAG], root, installCheck: installCheck?.state }),
    ],
  };
};

const checkAdoptLocation = ({ root, seams }) => {
  const stop = checkLinkedWorkTree(root, seams);
  return stop ? composeStop(HEAD, stop) : undefined;
};

export const previewAdopt = ({ root, seams = {} }) => {
  const linkedStop = checkAdoptLocation({ root, seams });
  if (linkedStop) return linkedStop;
  const { stops, survey } = checkPreconditions({ root, seams });
  if (stops.length) return composeStops(stops);
  return describePreview({ root, survey, seams });
};

const describeTyped = (runFiles, count) => hasTypeScript(runFiles) && !count.typedFiles.length ? [EMPTY_TYPED_LAYER] : [];

const describeVisibilityFailure = (cause) => [`optional CI step: whether this deployment is visible could not be read (${cause})`];

const describeContinuousIntegrationStep = ({ root, command, seams }) => {
  try {
    const tree = (seams.readWorkTree ?? readWorkTree)(root, seams);
    switch (tree.state) {
      case WORK_TREE_STATES.none: return [];
      case WORK_TREE_STATES.main:
      case WORK_TREE_STATES.linked:
        return (seams.querySuppressionsIgnored ?? querySuppressionsIgnored)(root, seams) ? []
          : [`optional CI step of a visible deployment, for a host the pinned packages are installed on: ${command}`];
      case WORK_TREE_STATES.stopped: return describeVisibilityFailure(tree.stop);
      default: return describeVisibilityFailure(describeUnknownWorkTreeState(root, tree.state));
    }
  } catch (error) {
    return describeVisibilityFailure(error.message);
  }
};

const restoreAll = ({ root, restores, seams }) => describeRestoreReport(restores.map(({ relativePath, kept }) => restoreFile({ root, relativePath, kept, seams })));

const runSteps = ({ root, survey, declaration, seams }) => {
  const { runFiles, layout, pins } = survey;
  const lines = [];
  const restores = [];
  const failStep = ({ step, cause, details = [] }) => ({
    code: EXIT_CODES.stop,
    lines: [...lines, `${HEAD} ${describeStepFailure(step, cause)}`, ...details, ...restoreAll({ root, restores, seams })],
  });
  const run = (mode) => runEslint({ root, packageManager: layout.packageManager, mode, seams });
  const keptDeclaration = keepFiles({ root, relativePaths: [GATES], seams });
  if (keptDeclaration.state === KEEP_STATES.stopped) return failStep({ step: KEEP_STEP, cause: keptDeclaration.stop });
  const counted = run(ESLINT_MODES.count.name);
  if (counted.state !== RUN_STATES.ran) return failStep({ step: ESLINT_MODES.count.name, cause: counted.cause });
  const count = readCount(counted.fileReports);
  lines.push(...describeCount(root, count));
  if (count.unparsed.length) return failStep({ step: ESLINT_MODES.count.name, cause: `${count.unparsed.length} file(s) do not parse; ${UNPARSED_SENTENCE}` });
  restores.push({ relativePath: KIT_LINT_SUPPRESSIONS, kept: undefined });
  const suppressed = run(ESLINT_MODES.suppressAll.name);
  if (suppressed.state !== RUN_STATES.ran) return failStep({ step: ESLINT_MODES.suppressAll.name, cause: suppressed.cause });
  const gated = run(ESLINT_MODES.gate.name);
  if (gated.state !== RUN_STATES.ran) return failStep({ step: ESLINT_MODES.gate.name, cause: gated.cause, details: readGateRed(gated) });
  lines.push(...describeContradictions({ root, survey, seams }));
  restores.push({ relativePath: KIT_LINT_STATE, kept: undefined });
  try {
    writeKitLintState({ root, record: { schema: STATE_SCHEMA, checked: fingerprintIds({ versions: pins, runFiles, seams }) }, seams });
  } catch (error) {
    return failStep({ step: RECORD_STEP, cause: stripKitPrefix(error.message) });
  }
  restores.push({ relativePath: GATES, kept: keptDeclaration.keptFiles[GATES] });
  try {
    if (declaration.state !== DECLARATION_STATES.declared) applyFill({ cwd: root, onlyIds: [KIT_LINT_GATE_ID] }, seams);
  } catch (error) {
    return failStep({ step: DECLARE_STEP, cause: stripKitPrefix(error.message) });
  }
  return { code: EXIT_CODES.success, lines: [...lines, ...describeTyped(runFiles, count)] };
};

export const applyAdopt = ({ root, seams = {} }) => {
  const linkedStop = checkAdoptLocation({ root, seams });
  if (linkedStop) return linkedStop;
  const { stops, survey, declaration } = checkPreconditions({ root, seams });
  if (stops.length) return composeStops(stops);
  if (survey.installLine) return composeStops([describeMissingInstall(survey.installLine)]);
  const applied = runSteps({ root, survey, declaration, seams });
  if (applied.code !== EXIT_CODES.success) return applied;
  const { cmd: command } = composeEntry(survey.layout.packageManager);
  const declaredNote = declaration.state === DECLARATION_STATES.declared ? DECLARED_NOTE : EMPTY_TEXT;
  return {
    code: EXIT_CODES.success,
    lines: [
      ...applied.lines,
      TRUST_CHAIN_DISCLOSURE,
      describeGuard(root, seams),
      ...describeContinuousIntegrationStep({ root, command, seams }),
      `${HEAD} applied — ${KIT_LINT_SUPPRESSIONS} and ${KIT_LINT_STATE} written, the gate ${KIT_LINT_GATE_ID} declared in ${GATES}${declaredNote}`,
    ],
  };
};
