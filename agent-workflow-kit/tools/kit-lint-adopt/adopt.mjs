import { lstatSync } from 'node:fs';
import { join, relative } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { GATES, KIT_LINT_SETTINGS, KIT_LINT_STATE, KIT_LINT_SUPPRESSIONS, PACKAGE_JSON, TSCONFIG, WORKFLOW_STAMP } from '../../references/scripts/shared/index.mjs';
import { applyFill, execCmdFor, loadExistingDeclaration, placeEntries, readStampValue, TRUST_CHAIN_DISCLOSURE } from '../gates-init.mjs';
import { coverageDeclarationDefects, validateDeclaration } from '../gates-declaration.mjs';
import { EXPECTED_WORKFLOW_VERSION } from '../velocity-profile.mjs';
import { readPreCommitState } from '../git-hooks.mjs';
import { lstatNoFollow } from '../atomic-write.mjs';
import { probeContradictions } from './contradictions.mjs';
import { KIT_LINT_BODY, KIT_LINT_GATE_ID, KIT_LINT_TITLE } from './gate.mjs';
import {
  APPLY_FLAG, composeCommandLine, describeEmptyRun, describeOutside, hasEveryNeededFit, isRegularFile, readRunFacts, selectNeeded,
} from './probe.mjs';
import { installLine, isSuppressionsExcluded, readCount, readGateRed, readWorkTree, runEslint } from './run.mjs';
import { checkLintDeployment, fingerprintIds, keepFile, restoreFile, STATE_SCHEMA, writeKitLintState } from './state.mjs';
import { hasTypeScript, readLayout, readVersions, VERSION_STATES } from './versions.mjs';

const [missingState] = VERSION_STATES;
const COUNT = 'count';
const SUPPRESS_ALL = 'suppress-all';
const GATE = 'gate';
const KEEP_STEP = 'keep';
const RECORD_STEP = 'record';
const DECLARE_STEP = 'declare';
const LOADED = 'loaded';
const LISTED = 'listed';
const NO_STAMP = 'absent';
const SUCCESS = 0;
const STOP = 1;
const HEAD = 'kit-lint adopt:';
const ITEM = '  - ';
const kitPrefix = /^\[agent-workflow-kit\] /u;
const NOT_APPLIED = "the kit's rules are not yet applied in this project, because:";
const OUTSIDE_NOTICE = "the kit's rules are not yet applied in this project until it moves into that range; the kit changes no installed version";
const unparsedSentence = `the kit's rules stay unapplied for each file that does not parse until it is listed in the settings' ignores (${KIT_LINT_SETTINGS})`;
const GUARANTEE = "guarantee: where the kit's commit guard is armed, the kit's lint gate never lets a commit raise a file's count of violations of one kit check; only a suppress step does, and the diff review reads the suppressions file's change; within one change a fix can offset a new violation of the same check in the same file, which the diff review reads for; where the guard is not armed, the gate runs whenever the gate matrix runs and refuses no commit";
const LIMITS = 'its two limits: in a hidden deployment the suppressions file is excluded with the docs tree, so no review sees a grown count; a commit from a host without the kit can raise a count that turns the next kit-host commit red on code it did not write';
const INLINE = "inline disables: the project's inline disable comments do not hold in the kit's run, so each violation they hide becomes a count";
const onYesSentence = 'on the yes the apply counts the violations again, records them once as old (--suppress-all), runs the gate, '
  + `writes the record and declares ${KIT_LINT_GATE_ID} last; a failure midway restores what the run changed`;
const DEFERRED = 'the counts: the apply prints the counts per check before the suppressions are recorded, once every needed pinned package is installed';
const NOT_COMPARED = "contradictions: the project's own ESLint settings were not compared, since a needed pinned package is not installed in the kit's range";
const NO_CONTRADICTION = "contradictions: no setting of the project's own ESLint config differs from a kit check on the files probed";
const GUARD_ARMED = "commit guard: armed here — a commit needs the green --final receipt of the whole matrix, the kit-lint gate included (the advisor's commit-guard item)";
const GUARD_UNARMED = "commit guard: not armed here — the gate refuses no commit until the advisor's commit-guard item arms it";
const placesLine = `places: the suppressions file ${KIT_LINT_SUPPRESSIONS}, the gate ${KIT_LINT_GATE_ID} in ${GATES}, the record ${KIT_LINT_STATE}`;

const stripKitPrefix = (message) => String(message).replace(kitPrefix, '');
const composeStops = (stops) => [`${HEAD} stopped — ${NOT_APPLIED}`, ...stops.map((stop) => `${ITEM}${stop}`)];

const surveyRun = ({ root, deps }) => {
  const manifest = join(root, PACKAGE_JSON);
  if (!isRegularFile(manifest, deps)) return { stops: [`${manifest}: no regular package.json stands at the project root`] };
  const run = readRunFacts({ root, deps });
  if (run.stop) return { stops: [run.stop] };
  const { runFiles } = run;
  const layout = readLayout({ root, deps });
  const versions = readVersions({ root, runFiles, deps });
  const stops = [!runFiles.files.length && describeEmptyRun(runFiles), layout.stop, execCmdFor(layout.pm, KIT_LINT_BODY).note, versions.stop];
  if (versions.stop) return { stops: stops.filter(Boolean), runFiles, layout };
  const outside = describeOutside(versions.pins);
  const install = layout.stop ? { line: null, stop: null } : installLine({ layout, pins: versions.pins, root, deps });
  return { stops: [...stops, outside && `${outside} — ${OUTSIDE_NOTICE}`, install.stop].filter(Boolean), runFiles, layout, pins: versions.pins, install: install.line };
};

export const surveyProject = ({ root, deps = {} }) => {
  const survey = surveyRun({ root, deps });
  const lintStop = checkLintDeployment(root, deps);
  return { ...survey, stops: lintStop ? [...survey.stops, lintStop] : survey.stops };
};

const composeEntry = (pm) => ({ id: KIT_LINT_GATE_ID, title: KIT_LINT_TITLE, cmd: execCmdFor(pm, KIT_LINT_BODY).cmd });

const checkDeclaration = ({ root, layout, deps }) => {
  if (!layout || composeEntry(layout.pm).cmd === null) return { declared: false, stop: null };
  try {
    const existing = loadExistingDeclaration(root, deps);
    const gates = existing.outcome === LOADED ? existing.gates : [];
    const entry = composeEntry(layout.pm);
    const standing = gates.find(({ id }) => id === KIT_LINT_GATE_ID);
    if (standing && !isDeepStrictEqual({ ...standing }, entry)) {
      return { declared: false, stop: `${GATES}: a ${KIT_LINT_GATE_ID} entry stands that differs from the kit's gate (${entry.cmd}); it is never replaced` };
    }
    const merged = standing ? gates : placeEntries(gates, [entry], root);
    validateDeclaration({ gates: merged });
    const defects = coverageDeclarationDefects(merged, root);
    return { declared: Boolean(standing), stop: defects.length ? `with ${KIT_LINT_GATE_ID} placed, ${stripKitPrefix(defects[0].message)}` : null };
  } catch (error) {
    return { declared: false, stop: stripKitPrefix(error.message) };
  }
};

const checkStanding = ({ root, rel, why, deps }) => {
  try {
    return lstatNoFollow(join(root, rel), deps.lstat ?? lstatSync) ? `${rel}: ${why}` : null;
  } catch (error) {
    return `${rel}: cannot be read (${error.code ?? error.message})`;
  }
};

const checkPreconditions = ({ root, deps }) => {
  const survey = surveyProject({ root, deps });
  const declaration = checkDeclaration({ root, layout: survey.layout, deps });
  const stamp = readStampValue(root, deps);
  const stops = [
    ...survey.stops,
    declaration.stop,
    stamp !== EXPECTED_WORKFLOW_VERSION && `${WORKFLOW_STAMP}: the deployment's stamp is ${stamp ?? NO_STAMP}, but this kit expects ${EXPECTED_WORKFLOW_VERSION}; run the kit upgrade first`,
    checkStanding({ root, rel: KIT_LINT_STATE, why: 'a record stands: an adopted project is the refresh\'s (--refresh)', deps }),
    checkStanding({ root, rel: KIT_LINT_SUPPRESSIONS, why: 'a node stands at the suppressions path, which the kit never writes over', deps }),
  ].filter(Boolean);
  return { stops, survey, declaration };
};

export const describeFiles = (runFiles) => {
  const leftOut = runFiles.tracked.filter((file) => !runFiles.files.includes(file));
  return [
    ...(runFiles.uncommitted.length ? [`uncommitted run files, whose violations the suppress records as old: ${runFiles.uncommitted.join(', ')}`] : []),
    ...(leftOut.length ? [`tracked JS or TS files the run leaves out (an inventory of tracked files, never an ESLint result): ${leftOut.join(', ')}`] : []),
  ];
};

export const describeInstall = ({ line, pins }) => {
  const packages = selectNeeded(pins, missingState).filter(({ declared }) => declared === null).map(({ name, version }) => `${name}@${version}`);
  return [
    `install first (the kit installs nothing; run this line once): ${line}`,
    `${ITEM}it adds ${packages.join(', ')} as development dependencies, changes package.json and the lockfile (tracked), `
      + 'needs the network (the package registry), and those changes stay whatever a later step does',
  ];
};

const describeCount = (root, count) => [
  ...Object.entries(count.perId).map(([id, total]) => `count ${id}: ${total}`),
  ...count.unparsed.map(({ file, message }) => `does not parse: ${relative(root, file)}: ${message}`),
  `inline directives without effect: ${count.directives}`,
];

export const describeContradictions = ({ root, layout, runFiles, pins, deps }) => {
  if (!hasEveryNeededFit(pins)) return [NOT_COMPARED];
  const probe = probeContradictions({ root, pm: layout.pm, runFiles, deps });
  const lines = [...probe.items.map((item) => `contradiction: ${item}`), ...probe.notes.map((note) => `contradiction probe: ${note}`)];
  return lines.length || probe.state !== LISTED ? lines : [NO_CONTRADICTION];
};

const describeGuard = (root, deps) => {
  try {
    return readPreCommitState(root, { lstat: deps.lstat, readFile: deps.readFile, gitHooksPath: deps.gitHooksPath }).armed ? GUARD_ARMED : GUARD_UNARMED;
  } catch (error) {
    return `commit guard: whether it is armed here could not be read (${error.message}); the advisor's commit-guard item names it`;
  }
};

const describePreview = ({ root, survey, deps }) => {
  const { runFiles, layout, pins, install } = survey;
  const installed = selectNeeded(pins, missingState).length === 0;
  const counted = installed ? runEslint({ root, pm: layout.pm, mode: COUNT, deps }) : null;
  if (counted && !counted.ok) return { code: STOP, lines: composeStops([`${COUNT}: ${counted.cause}`]) };
  return {
    code: SUCCESS,
    lines: [
      `${HEAD} preview — nothing is written`,
      onYesSentence,
      GUARANTEE,
      LIMITS,
      describeGuard(root, deps),
      INLINE,
      ...describeFiles(runFiles),
      placesLine,
      ...(counted ? describeCount(root, readCount(counted.results)) : [DEFERRED]),
      ...describeContradictions({ root, layout, runFiles, pins, deps }),
      ...(install ? describeInstall({ line: install, pins }) : []),
      TRUST_CHAIN_DISCLOSURE,
      `apply on the user's yes${install ? ', after the install line' : ''}: ${composeCommandLine([APPLY_FLAG], root)}`,
    ],
  };
};

export const previewAdopt = ({ root, deps = {} }) => {
  const { stops, survey } = checkPreconditions({ root, deps });
  if (stops.length) return { code: STOP, lines: composeStops(stops) };
  return describePreview({ root, survey, deps });
};

const restoreAll = ({ root, restores, deps }) => {
  const results = restores.map(({ rel, kept }) => restoreFile({ root, rel, kept, deps }));
  const closing = results.every(({ ok }) => ok)
    ? 'what this run changed stands as it did before it; the next run starts from the preview'
    : 'one restore or more failed, each named above; those files stand as the failed step left them';
  return [...results.map(({ line }) => line).filter(Boolean), closing];
};

const describeTyped = ({ runFiles, count, root, deps }) => {
  if (!hasTypeScript(runFiles) || count.typedFiles.length) return [];
  const tsconfig = isRegularFile(join(root, TSCONFIG), deps)
    ? `${TSCONFIG} includes none of the run's TS files (a solution-style one among them)`
    : `no ${TSCONFIG} stands at the root`;
  return [`typed layer: empty — no file ran a typed check while TS files stand, since ${tsconfig}`];
};

const describeCiStep = ({ root, cmd, deps }) => {
  try {
    const tree = readWorkTree(root, deps);
    if (tree.stop || !tree.main || isSuppressionsExcluded(root, deps)) return [];
    return [`optional CI step of a visible deployment, for a host the pinned packages are installed on: ${cmd}`];
  } catch (error) {
    return [`optional CI step: whether this deployment is visible could not be read (${error.message})`];
  }
};

const keepDeclaration = (root, deps) => {
  try {
    return { kept: keepFile(root, GATES, deps), cause: null };
  } catch (error) {
    return { kept: null, cause: `${GATES}: cannot be read (${error.code ?? error.message})` };
  }
};

const runSteps = ({ root, survey, declaration, deps }) => {
  const { runFiles, layout, pins } = survey;
  const lines = [];
  const restores = [];
  const failStep = (step, cause, details = []) => ({
    code: STOP,
    lines: [...lines, `${HEAD} step ${step} failed: ${cause}; nothing was declared`, ...details, ...restoreAll({ root, restores, deps })],
  });
  const declarationBytes = keepDeclaration(root, deps);
  if (declarationBytes.cause) return failStep(KEEP_STEP, declarationBytes.cause);
  const counted = runEslint({ root, pm: layout.pm, mode: COUNT, deps });
  if (!counted.ok) return failStep(COUNT, counted.cause);
  const count = readCount(counted.results);
  lines.push(...describeCount(root, count));
  if (count.unparsed.length) return failStep(COUNT, `${count.unparsed.length} file(s) do not parse; ${unparsedSentence}`);
  restores.push({ rel: KIT_LINT_SUPPRESSIONS, kept: null });
  const suppressed = runEslint({ root, pm: layout.pm, mode: SUPPRESS_ALL, deps });
  if (!suppressed.ok) return failStep(SUPPRESS_ALL, suppressed.cause);
  const gated = runEslint({ root, pm: layout.pm, mode: GATE, deps });
  if (!gated.ok) return failStep(GATE, gated.cause, readGateRed(gated));
  lines.push(...describeContradictions({ root, layout, runFiles, pins, deps }));
  restores.push({ rel: KIT_LINT_STATE, kept: null });
  try {
    writeKitLintState(root, { schema: STATE_SCHEMA, checked: fingerprintIds({ versions: pins, runFiles, deps }) }, deps);
  } catch (error) {
    return failStep(RECORD_STEP, stripKitPrefix(error.message));
  }
  restores.push({ rel: GATES, kept: declarationBytes.kept });
  try {
    if (!declaration.declared) applyFill({ cwd: root, onlyIds: [KIT_LINT_GATE_ID] }, deps);
  } catch (error) {
    return failStep(DECLARE_STEP, stripKitPrefix(error.message));
  }
  return { code: SUCCESS, lines: [...lines, ...describeTyped({ runFiles, count, root, deps })] };
};

export const applyAdopt = ({ root, deps = {} }) => {
  const { stops, survey, declaration } = checkPreconditions({ root, deps });
  const missing = survey.install ? [`a needed pinned package is not installed; run its install line once first: ${survey.install}`] : [];
  if (stops.length || missing.length) return { code: STOP, lines: composeStops([...stops, ...missing]) };
  const result = runSteps({ root, survey, declaration, deps });
  if (result.code !== SUCCESS) return result;
  const { cmd } = composeEntry(survey.layout.pm);
  const declared = declaration.declared ? ' (the equal entry already declared was left as it stands)' : '';
  return {
    code: SUCCESS,
    lines: [
      ...result.lines,
      TRUST_CHAIN_DISCLOSURE,
      describeGuard(root, deps),
      ...describeCiStep({ root, cmd, deps }),
      `${HEAD} applied — ${KIT_LINT_SUPPRESSIONS} and ${KIT_LINT_STATE} written, the gate ${KIT_LINT_GATE_ID} declared in ${GATES}${declared}`,
    ],
  };
};
