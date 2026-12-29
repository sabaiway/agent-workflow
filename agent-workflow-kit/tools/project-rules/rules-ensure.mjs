// The upgrade op `rules`: it lays every registry theme's kit file, keeps the effective file a copy of
// the kit file where no local file exists, and names the merge an agent does where one does. It never
// writes a local file and never merges two texts. Contract: docs/ai/specs/kit/project-rules/rules-ensure.md.

import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { writeDocsAiFileAtomic, writeProjectFileCreateOnly } from '../atomic-write.mjs';
import { detectEngine, readEngineFragment, resolveEngineDir } from '../engine-source.mjs';
import { composeFailure, composeOutcome, tmpNote } from '../ensure-ops.mjs';
import { digestOf, proveMerge, readRecord, readUnder } from './rules-check.mjs';
import { composePathFailureText, composeTemplateFailureText, composeThemeLines, composeUnsuppliedLine, composeWriteFailureText } from './rules-ensure-lines.mjs';
import { RULES_PRIORS, isKnownPrior } from './rules-priors.mjs';
import { writeRecord } from './rules-record.mjs';
import { RECORD_PATH, ruleThemes, deriveThemePaths } from './themes.mjs';

const OPERATION = 'rules';
const TEXT_ENCODING = 'utf8';
const WRITE_OPTIONS = Object.freeze({ noun: 'a project rules file' });
const CAUSES = Object.freeze({
  templateUnreadable: 'template-unreadable', wrongNodeKind: 'wrong-node-kind', unexpectedError: 'unexpected-error', writeRefused: 'write-refused', raceUnresolved: 'race-unresolved',
});
const READ_OUTCOMES = Object.freeze({ present: 'ok', absent: 'absent', foreign: 'foreign' });
const TEMPLATE_KINDS = Object.freeze({ read: 'read', unsupplied: 'unsupplied', unreadable: 'unreadable' });
const STAGE_KINDS = Object.freeze({ completed: 'completed', stopped: 'stopped' });
const THEME_KINDS = Object.freeze({ supplied: 'supplied', unsupplied: 'unsupplied' });
const KIT_STATES = Object.freeze({ absent: 'absent', current: 'current', prior: 'prior', other: 'other' });
const COPY_STATES = Object.freeze({ absent: 'absent', current: 'current', stale: 'stale', edited: 'edited' });
const MODES = Object.freeze({ pending: 'pending', merged: 'merged', copy: 'copy' });
const FATES = Object.freeze({ written: 'written', stood: 'stood', would: 'would' });
const FAILURE_KINDS = Object.freeze({ refused: 'refused', seedRace: 'seed-race', recordRefused: 'record-refused' });
const REFUSED_WRITE_CONDITION = 'write';
const NO_LOCAL_FILE = 'absent';
const PENDING_TOKEN = 'pending';
const CURRENT_TOKEN = 'already-current';
const TOKENS_BY_FATE = Object.freeze({
  written: Object.freeze({ seeded: 'seeded', refreshed: 'refreshed', regenerated: 'regenerated' }),
  would: Object.freeze({ seeded: 'would-seed', refreshed: 'would-refresh', regenerated: 'would-regenerate' }),
});

const composeStop = ({ cause, text, notes = [] }) => ({ kind: STAGE_KINDS.stopped, cause, text, notes });

// ── the survey: the template and every path read once, nothing written ───────────────────────────

const readTemplate = (readContent) => {
  try {
    return { kind: TEMPLATE_KINDS.read, bytes: Buffer.from(readContent()) };
  } catch (error) {
    return { kind: TEMPLATE_KINDS.unreadable, message: error.message };
  }
};

const templateReaders = Object.freeze({
  kit: ({ template, kitRoot, deps: { readFile = readFileSync } }) => readTemplate(() => readFile(join(kitRoot, template))),
  engine: ({ template, deps: { env, home = homedir() } }) => {
    const { dir: engineDirectory, source } = resolveEngineDir({ env, home });
    if (!detectEngine(engineDirectory, { source, rel: template }).ok) return { kind: TEMPLATE_KINDS.unsupplied };
    return readTemplate(() => readEngineFragment(engineDirectory, { source, rel: template }));
  },
});

const isJudgeable = ({ read }) => read.outcome === READ_OUTCOMES.present || read.outcome === READ_OUTCOMES.absent;

const findPathStop = (files) => {
  const file = files.find((candidate) => !isJudgeable(candidate));
  if (file === undefined) return undefined;
  const cause = file.read.outcome === READ_OUTCOMES.foreign ? CAUSES.wrongNodeKind : CAUSES.unexpectedError;
  return composeStop({ cause, text: composePathFailureText(file) });
};

const surveyTheme = ({ name, home, template }, { cwd, kitRoot, deps }) => {
  const paths = deriveThemePaths(name);
  const templateRead = templateReaders[home]({ template, kitRoot, deps });
  if (templateRead.kind === TEMPLATE_KINDS.unreadable) {
    const text = composeTemplateFailureText({ kitPath: paths.kit, template, home, message: templateRead.message });
    return composeStop({ cause: CAUSES.templateUnreadable, text });
  }
  const readFile = (path) => ({ path, read: readUnder(cwd, path, deps) });
  const kitFile = readFile(paths.kit);
  if (templateRead.kind === TEMPLATE_KINDS.unsupplied) {
    return { kind: THEME_KINDS.unsupplied, themeName: name, kitPath: paths.kit, isKitAbsent: kitFile.read.outcome === READ_OUTCOMES.absent };
  }
  const localFile = readFile(paths.local);
  const effectiveFile = readFile(paths.effective);
  const reads = { kit: kitFile.read, local: localFile.read, effective: effectiveFile.read };
  return findPathStop([kitFile, localFile, effectiveFile]) ?? { kind: THEME_KINDS.supplied, name, paths, templateBytes: templateRead.bytes, reads };
};

const surveyProject = ({ themes, cwd, kitRoot, deps }) => {
  const surveyedThemes = [];
  for (const theme of themes) {
    const surveyed = surveyTheme(theme, { cwd, kitRoot, deps });
    if (surveyed.kind === STAGE_KINDS.stopped) return surveyed;
    surveyedThemes.push(surveyed);
  }
  const recordFile = { path: RECORD_PATH, read: readUnder(cwd, RECORD_PATH, deps) };
  return findPathStop([recordFile]) ?? { kind: STAGE_KINDS.completed, surveyedThemes, record: readRecord(recordFile.read, themes) };
};

// ── the decision per theme (pure over the survey) ────────────────────────────────────────────────

const classifyKit = ({ name, templateBytes, reads: { kit } }, priors) => {
  if (kit.outcome === READ_OUTCOMES.absent) return KIT_STATES.absent;
  if (kit.bytes.equals(templateBytes)) return KIT_STATES.current;
  return isKnownPrior({ theme: name, bytes: kit.bytes, catalog: priors }) ? KIT_STATES.prior : KIT_STATES.other;
};

const classifyCopy = ({ templateBytes, reads: { effective } }, entry) => {
  if (effective.outcome === READ_OUTCOMES.absent) return COPY_STATES.absent;
  if (effective.bytes.equals(templateBytes)) return COPY_STATES.current;
  return entry === undefined || entry.effective === digestOf(effective.bytes) ? COPY_STATES.stale : COPY_STATES.edited;
};

const isRecordedMerge = ({ templateBytes, reads: { local, effective } }, entry) => {
  if (entry?.fates === undefined || effective.outcome !== READ_OUTCOMES.present) return false;
  const isEntryMatching = entry.kit === digestOf(templateBytes) && entry.local === digestOf(local.bytes) && entry.effective === digestOf(effective.bytes);
  return isEntryMatching && proveMerge({
    kit: templateBytes.toString(TEXT_ENCODING), local: local.bytes.toString(TEXT_ENCODING), effective: effective.bytes.toString(TEXT_ENCODING), fates: entry.fates,
  }).ok;
};

const isRecordedCopy = (templateDigest, entry) =>
  entry !== undefined && entry.kit === templateDigest && entry.local === NO_LOCAL_FILE && entry.effective === templateDigest;

const decideDestination = (surveyed, entry) => {
  const { templateBytes, reads: { local } } = surveyed;
  if (local.outcome === READ_OUTCOMES.present) {
    return isRecordedMerge(surveyed, entry) ? { mode: MODES.merged } : { mode: MODES.pending, localDigest: digestOf(local.bytes) };
  }
  const effectiveState = classifyCopy(surveyed, entry);
  return { mode: MODES.copy, effectiveState, recordWrite: effectiveState !== COPY_STATES.current || !isRecordedCopy(digestOf(templateBytes), entry) };
};

const planTheme = (surveyed, { record, priors }) => {
  if (surveyed.kind === THEME_KINDS.unsupplied) return surveyed;
  const { kind, name, paths, templateBytes } = surveyed;
  const entry = record.ok ? record.themes[name] : undefined;
  const plan = { name, paths, kitState: classifyKit(surveyed, priors), templateDigest: digestOf(templateBytes), destination: decideDestination(surveyed, entry) };
  return { kind, plan, templateBytes };
};

// ── the writes, in order; the first that fails stops the run ─────────────────────────────────────

const failWrite = (failure, notes = []) => ({ kind: STAGE_KINDS.stopped, failure, notes });

const attemptWrite = ({ path, isSeed, bytes, cwd, deps }) => {
  const writeFile = isSeed ? writeProjectFileCreateOnly : writeDocsAiFileAtomic;
  try {
    const { created, tmpLeftBehind } = writeFile(cwd, path, bytes, deps, WRITE_OPTIONS);
    return { kind: STAGE_KINDS.completed, fate: created ? FATES.written : FATES.stood, notes: tmpNote(path, tmpLeftBehind) };
  } catch (error) {
    return failWrite({ kind: FAILURE_KINDS.refused, message: error.message });
  }
};

const writeRulesFile = ({ path, isSeed, bytes }, { cwd, deps }) => {
  const attempt = attemptWrite({ path, isSeed, bytes, cwd, deps });
  if (attempt.fate !== FATES.stood) return attempt;
  const standing = readUnder(cwd, path, deps);
  if (standing.outcome === READ_OUTCOMES.present && standing.bytes.equals(bytes)) return attempt;
  return failWrite({ kind: FAILURE_KINDS.seedRace }, attempt.notes);
};

const writeCopyRecord = ({ themeName, templateDigest }, { cwd, deps }) => {
  const recorded = writeRecord(cwd, themeName, { kit: templateDigest, local: NO_LOCAL_FILE, effective: templateDigest, fates: [] }, deps);
  if (recorded.ok) return { kind: STAGE_KINDS.completed, fate: FATES.written, notes: [] };
  const { condition, message } = recorded;
  if (condition === REFUSED_WRITE_CONDITION) return failWrite({ kind: FAILURE_KINDS.refused, message });
  return failWrite({ kind: FAILURE_KINDS.recordRefused, condition, message });
};

const composeSteps = ({ plan, templateBytes }) => {
  const { name: themeName, paths, kitState, templateDigest, destination } = plan;
  const composeFileStep = (path, isSeed) => ({ themeName, path, write: (target) => writeRulesFile({ path, isSeed, bytes: templateBytes }, target) });
  const kitSteps = kitState === KIT_STATES.current ? [] : [composeFileStep(paths.kit, kitState === KIT_STATES.absent)];
  if (destination.mode !== MODES.copy) return kitSteps;
  const { effectiveState, recordWrite } = destination;
  const copySteps = effectiveState === COPY_STATES.current ? [] : [composeFileStep(paths.effective, effectiveState === COPY_STATES.absent)];
  const recordSteps = recordWrite ? [{ themeName, path: RECORD_PATH, write: (target) => writeCopyRecord({ themeName, templateDigest }, target) }] : [];
  return [...kitSteps, ...copySteps, ...recordSteps];
};

const decideWriteCause = ({ kind }) => (kind === FAILURE_KINDS.refused ? CAUSES.writeRefused : CAUSES.raceUnresolved);

const takeStep = ({ landings, notes: earlierNotes }, { step: { themeName, path, write }, target }) => {
  const attempt = write(target);
  const notes = [...earlierNotes, ...attempt.notes];
  if (attempt.kind === STAGE_KINDS.completed) return { kind: STAGE_KINDS.completed, landings: [...landings, { themeName, path, fate: attempt.fate }], notes };
  const written = landings.filter(({ fate }) => fate === FATES.written).map((landing) => landing.path);
  return composeStop({ cause: decideWriteCause(attempt.failure), text: composeWriteFailureText({ path, failure: attempt.failure, written }), notes });
};

const runSteps = (steps, target) => steps.reduce(
  (progress, step) => (progress.kind === STAGE_KINDS.stopped ? progress : takeStep(progress, { step, target })),
  { kind: STAGE_KINDS.completed, landings: [], notes: [] },
);

const foreseeSteps = (steps) => ({
  kind: STAGE_KINDS.completed, landings: steps.map(({ themeName, path }) => ({ themeName, path, fate: FATES.would })), notes: [],
});

// ── the outcome: one token per run, the first that holds, and the lines ──────────────────────────

const isSupplied = ({ kind }) => kind === THEME_KINDS.supplied;

const attachFates = (decision, landings) => {
  if (decision.kind === THEME_KINDS.unsupplied) return decision;
  const { name, paths } = decision.plan;
  const findFate = (path) => landings.find((landing) => landing.themeName === name && landing.path === path)?.fate;
  return { ...decision, fates: { kit: findFate(paths.kit), effective: findFate(paths.effective), record: findFate(RECORD_PATH) } };
};

const decideToken = (suppliedThemes, landedFate) => {
  if (suppliedThemes.some(({ plan }) => plan.destination.mode === MODES.pending)) return PENDING_TOKEN;
  const tokens = TOKENS_BY_FATE[landedFate];
  const landedKits = suppliedThemes.filter(({ fates }) => fates.kit === landedFate);
  if (landedKits.some(({ plan }) => plan.kitState === KIT_STATES.absent)) return tokens.seeded;
  if (landedKits.length > 0) return tokens.refreshed;
  return suppliedThemes.some(({ fates }) => fates.effective === landedFate || fates.record === landedFate) ? tokens.regenerated : CURRENT_TOKEN;
};

const composeRunLines = (reportedThemes, { record, kitRoot, cwd }) => {
  const firstRecordingTheme = reportedThemes.find(({ fates }) => fates?.record !== undefined);
  return reportedThemes.flatMap((reported) => {
    if (reported.kind === THEME_KINDS.unsupplied) return [composeUnsuppliedLine(reported)];
    const unreadableReason = reported === firstRecordingTheme ? record.reason : undefined;
    return composeThemeLines({ plan: reported.plan, fates: reported.fates, kitRoot, cwd, unreadableReason });
  });
};

const composeStoppedOutcome = ({ cause, text, notes }) => composeFailure(OPERATION, cause, text, ...notes);

// ensureRules({ cwd, kitRoot, dryRun?, deps? }) → one outcome of the closed vocabulary for every theme.
export const ensureRules = ({ cwd, kitRoot, dryRun = false, deps = {} }) => {
  const { themes = ruleThemes, priors = RULES_PRIORS } = deps;
  const survey = surveyProject({ themes, cwd, kitRoot, deps });
  if (survey.kind === STAGE_KINDS.stopped) return composeStoppedOutcome(survey);
  const { surveyedThemes, record } = survey;
  const decisions = surveyedThemes.map((surveyed) => planTheme(surveyed, { record, priors }));
  const steps = decisions.filter(isSupplied).flatMap(composeSteps);
  const run = dryRun ? foreseeSteps(steps) : runSteps(steps, { cwd, deps });
  if (run.kind === STAGE_KINDS.stopped) return composeStoppedOutcome(run);
  const reportedThemes = decisions.map((decision) => attachFates(decision, run.landings));
  const token = decideToken(reportedThemes.filter(isSupplied), dryRun ? FATES.would : FATES.written);
  return composeOutcome(OPERATION, token, [...composeRunLines(reportedThemes, { record, kitRoot, cwd }), ...run.notes]);
};
