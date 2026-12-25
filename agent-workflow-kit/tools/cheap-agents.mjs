#!/usr/bin/env node
// The agents writer behind `/agent-workflow-kit agents` (contract: kit/carriers, part agent-files).

import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fail } from '../references/scripts/shared/index.mjs';
import { isDirectRun } from './direct-run.mjs';
import { shellQuoteArg } from './repo-lex.mjs';
import { loadConfig } from './orchestration-config.mjs';
import { lensMembersOf } from './review-roster.mjs';
import { deriveLensTemplate, lensVehicleSpec } from './review-roster-resolve.mjs';
import { VEHICLES_REL, loadVehicles } from './vehicle-settings.mjs';
import { safeLine } from './carriers.mjs';
import { writeContainedFileAtomic } from './atomic-write.mjs';
import { fileLine } from './distribution-files/index.mjs';
import {
  AGENTS_DIR,
  WORKFLOW_STAMP,
  EXPECTED_WORKFLOW_VERSION,
  CHEAP_AGENTS_STAMP,
  CHEAP_AGENTS_SYMLINK,
  CHEAP_AGENTS_CONFIG,
  CHEAP_AGENTS_VEHICLES,
  AUTHOR_VEHICLE,
  EXECUTOR_VEHICLE,
  EXECUTOR_FALLBACK_VEHICLE,
  CURRENT_ACTION,
  EXIT_PRECONDITION,
  LINE_FEED,
  PLACE_ACTION,
  REDERIVE_ACTION,
  TEMPLATE_SUFFIX,
  agentsAccepted,
  assertAgentsDirectorySafe,
  deriveSettingsTemplates,
  describeFailure,
  findTemplate,
  isDerivedFromSettings,
  listBundledFiles,
  makeCheapAgentsError,
  planPlacement,
  readCheckedBundle,
  readFsDeps,
  readStamp,
  resolvePostures,
} from './cheap-agents-read.mjs';

export {
  AGENTS_DIR,
  WORKFLOW_STAMP,
  EXPECTED_WORKFLOW_VERSION,
  BUNDLED_AGENTS_DIR,
  CHEAP_AGENTS_BUNDLE,
  CHEAP_AGENTS_VEHICLES,
  readBundledAgents,
  agentsAccepted,
  surveyExecutorVehicle,
  EXECUTOR_VEHICLE,
} from './cheap-agents-read.mjs';

const EXIT_OK = 0;
const EXIT_USAGE = 2;
const ABSENT_ROOT_CODES = Object.freeze(['ENOENT', 'ENOTDIR']);

const DRY_RUN_FLAG = '--dry-run';
const APPLY_FLAG = '--apply';
const DIRECTORY_FLAG = '--cwd';
const FLAG_LEAD = '-';
const SWITCH_KEYS = Object.freeze({ '--help': 'help', '-h': 'help', [DRY_RUN_FLAG]: 'dryRun', [APPLY_FLAG]: 'apply' });
const SWITCH_DEFAULTS = Object.freeze({ help: false, dryRun: false, apply: false });

export const FALLBACK_LENS_ADDITIONAL_ONLY = 'review-lens is an ADDITIONAL read-only review opinion, not a replacement for your plan or diff review recipe.';

const USAGE = `usage: cheap-agents [--dry-run | --apply] [--cwd <dir>] [--help]

Places the kit's subagent definitions into the project's ${AGENTS_DIR}/. Four read-only vehicles grant NO
shell: three do mechanical work — extraction sweeps, changelog fact-skeletons, gate triage — and
review-lens is a read-only REVIEW vehicle. The author carries authoring slices with Read, Grep, Glob, Write, Edit and no shell.
The executor is the ONE full-tool vehicle: dispatched only for a bounded execution
or write-capable routine slice the orchestrator verifies, never for read-only work, and
it never commits. ${EXECUTOR_FALLBACK_VEHICLE} is the same executor on its fallback model, for the one
retry after a quota limit.
Default is --dry-run (a preview; writes nothing). --apply writes.
${VEHICLES_REL} sets the model and effort of the six bundled agents and the executor's fallback. The
kit's defaults are opus and high, and haiku and low for the three agents of mechanical work.
Configured derived review lenses are planned and placed beside the six, each taking its model and effort
from its roster member.
Every kit agent file is written current with no question: an absent one is placed, one whose bytes
differ is written on --apply with the body the kit writes for it, no copy kept. A link or an unreadable
file at a kit agent path stops the run naming it, nothing written. A vehicle of your own goes in
${AGENTS_DIR}/<name>.local.md with a name: of its own.`;

const findRootEntry = (root, deps) => {
  try {
    return readFsDeps(deps).lstat(root);
  } catch (error) {
    if (ABSENT_ROOT_CODES.includes(error?.code)) return undefined;
    throw makeCheapAgentsError(error?.code, `the project root ${root} cannot be read (${describeFailure(error)}) — nothing is placed`);
  }
};
const refuseSymlinkedRoot = (projectDir, deps) => {
  const root = resolve(projectDir);
  if (findRootEntry(root, deps)?.isSymbolicLink()) {
    throw makeCheapAgentsError(CHEAP_AGENTS_SYMLINK, `the project root ${root} is a symlink — refusing to write through it`);
  }
};

const planTemplates = (templates, { projectDir, deps }) => {
  refuseSymlinkedRoot(projectDir, deps); // again: the root may have become a link since the first check
  const filesystem = readFsDeps(deps);
  const stamp = readStamp(join(projectDir, WORKFLOW_STAMP), filesystem);
  assertAgentsDirectorySafe(projectDir, filesystem);
  return { projectDir, stamp, stampOk: stamp === EXPECTED_WORKFLOW_VERSION, plan: planPlacement(templates, { projectDir, deps }) };
};

export const preflightCheapAgents = ({ cwd: projectDir = process.cwd(), derived = [] }, deps = {}) => {
  refuseSymlinkedRoot(projectDir, deps);
  const templatesByName = new Map([...readCheckedBundle(deps), ...derived].map((template) => [template.name, template]));
  return planTemplates([...templatesByName.values()], { projectDir, deps });
};

const loadConfigOrStop = (projectDir, deps) => {
  try {
    return loadConfig(projectDir, deps.readFile, deps.lstat).config;
  } catch (error) {
    throw makeCheapAgentsError(CHEAP_AGENTS_CONFIG, `${describeFailure(error)} — the agents writer cannot read the configured review lenses — nothing is placed`);
  }
};

const loadPosturesOrStop = (projectDir, deps) => {
  try {
    return resolvePostures(loadVehicles(projectDir, deps));
  } catch (error) {
    throw makeCheapAgentsError(CHEAP_AGENTS_VEHICLES, `${describeFailure(error)} — the agents writer cannot derive the kit agent files — nothing is placed`);
  }
};

const listRosterSpecs = (projectDir, deps) => {
  const specs = lensMembersOf(loadConfigOrStop(projectDir, deps)).map(lensVehicleSpec).filter(({ derived }) => derived);
  return new Map(specs.map((spec) => [`${spec.stem}${TEMPLATE_SUFFIX}`, spec]));
};

const deriveRosterTemplates = (bundle, { projectDir, deps }) =>
  [...listRosterSpecs(projectDir, deps)].map(([name, spec]) => ({
    name, content: deriveLensTemplate(findTemplate(bundle, `${spec.template}${TEMPLATE_SUFFIX}`).content, spec),
  }));

export const kitAgentNames = (cwd, deps = {}) =>
  [...new Set([...listBundledFiles(deps), EXECUTOR_FALLBACK_VEHICLE, ...listRosterSpecs(cwd, deps).keys()])];

export const applyCheapAgentsCommand = (root) =>
  `node ${shellQuoteArg(fileURLToPath(import.meta.url))} ${APPLY_FLAG} ${DIRECTORY_FLAG} ${shellQuoteArg(root)}`;

const WRITE_ACTIONS = Object.freeze([PLACE_ACTION, REDERIVE_ACTION]);
const isPlannedWrite = ({ action }) => WRITE_ACTIONS.includes(action);

const writePlan = ({ projectDir, stamp, stampOk, plan }, deps) => {
  if (!stampOk) {
    throw makeCheapAgentsError(
      CHEAP_AGENTS_STAMP,
      `not a deployed agent-workflow project at lineage ${EXPECTED_WORKFLOW_VERSION} (found ${stamp ?? 'none'}) — run init/upgrade first`,
    );
  }
  const { mkdir = mkdirSync } = deps;
  const accepted = agentsAccepted(projectDir, { names: plan.map(({ name }) => name), deps });
  const plannedWrites = plan.filter(isPlannedWrite);
  if (plannedWrites.length > 0) mkdir(join(projectDir, AGENTS_DIR), { recursive: true });
  for (const { rel, abs, content } of plannedWrites) {
    writeContainedFileAtomic(projectDir, abs, content, deps, {
      label: rel, stop: (message) => makeCheapAgentsError(CHEAP_AGENTS_SYMLINK, message),
    });
  }
  return { wrote: plannedWrites.length > 0, dryRun: false, accepted };
};

export const writeCheapAgents = ({ cwd: projectDir = process.cwd(), dryRun = true } = {}, deps = {}) => {
  refuseSymlinkedRoot(projectDir, deps);
  const postures = loadPosturesOrStop(projectDir, deps);
  const bundle = readCheckedBundle(deps);
  const templates = [...deriveSettingsTemplates(bundle, postures), ...deriveRosterTemplates(bundle, { projectDir, deps })];
  const placement = planTemplates(templates, { projectDir, deps });
  const outcome = dryRun ? { wrote: false, dryRun: true } : writePlan(placement, deps);
  return { ...placement, ...outcome, postures };
};

const DERIVED_STATE = 'derived';
const AGENT_STATE = 'agent';
const WRITTEN_FATE = 'written';
const DRY_RUN_HEADING = 'agent-workflow subagent vehicles — DRY RUN (no changes)';
const APPLY_HEADING = 'agent-workflow subagent vehicles — APPLY';
const CHEAP_LINE = `three of those ride one shared model for mechanical work, haiku at low effort by default; ${FALLBACK_LENS_ADDITIONAL_ONLY}`;
const AUTHOR_LINE = 'author writes files with no shell and carries authoring slices.';
const EXECUTOR_LINE = 'executor is the one FULL-TOOL vehicle: dispatched only for a bounded execution or write-capable routine slice the orchestrator verifies, never for read-only work, and it never commits.';
const HIDDEN_MODE_LINE = 'hidden-mode note: if this deployment is hidden, run the hide-footprint reconcile so the placed files stay out of `git status`.';
const WRITING_FILES = Object.freeze([AUTHOR_VEHICLE, EXECUTOR_VEHICLE, EXECUTOR_FALLBACK_VEHICLE]);

const composeItemLine = ({ rel, name, action }, dryRun) => {
  if (action === CURRENT_ACTION) return `${rel}: already current`;
  if (action !== REDERIVE_ACTION) return `${rel}: ${dryRun ? 'would place' : 'place'}`;
  return fileLine({ rel, name, state: isDerivedFromSettings(name) ? DERIVED_STATE : AGENT_STATE }, dryRun ? undefined : WRITTEN_FATE, dryRun);
};

const NO_FALLBACK_TEXT = '';
const composePostureLine = ([section, { model, effort, fallback, source }]) => {
  const fallbackText = fallback === undefined ? NO_FALLBACK_TEXT : ` fallback=${safeLine(fallback)}`;
  return `${section} posture: model=${safeLine(model)} effort=${safeLine(effort)}${fallbackText} (source: ${safeLine(source)}) — set in ${VEHICLES_REL}`;
};

export const formatResult = ({ plan, dryRun, stamp, stampOk, postures, projectDir, wrote, accepted }) => {
  const readOnlyCount = plan.filter(({ name }) => !WRITING_FILES.includes(name)).length;
  return [
    dryRun ? DRY_RUN_HEADING : APPLY_HEADING,
    ...plan.map((item) => `  - ${composeItemLine(item, dryRun)}`),
    ...(stampOk ? [] : [`note: no current deployment stamp found (${stamp ?? 'none'}) — --apply will refuse until init/upgrade runs.`]),
    `${readOnlyCount} vehicles are Claude Code subagents with READ-ONLY tools and NO shell as the kit writes them — so a fan-out on the shipped templates can never turn into a wave of approval prompts.`,
    CHEAP_LINE,
    AUTHOR_LINE,
    EXECUTOR_LINE,
    ...Object.entries(postures).map(composePostureLine),
    ...(dryRun && plan.some(isPlannedWrite) ? [`to apply, run exactly: ${applyCheapAgentsCommand(projectDir)}`] : []),
    ...(wrote && !accepted ? [HIDDEN_MODE_LINE] : []),
  ].join(LINE_FEED);
};

const readDirectory = (directoryArgument) => {
  if (directoryArgument === undefined || directoryArgument.startsWith(FLAG_LEAD)) throw fail(EXIT_USAGE, `${DIRECTORY_FLAG} needs a directory argument`);
  return { cwd: directoryArgument };
};
const readSwitch = (argument) => {
  if (Object.hasOwn(SWITCH_KEYS, argument)) return { [SWITCH_KEYS[argument]]: true };
  throw fail(EXIT_USAGE, `unknown argument: ${argument}`);
};
const readSwitches = (argumentsList) => {
  const switches = { ...SWITCH_DEFAULTS };
  const remainingArguments = argumentsList.values();
  for (const argument of remainingArguments) {
    Object.assign(switches, argument === DIRECTORY_FLAG ? readDirectory(remainingArguments.next().value) : readSwitch(argument));
  }
  return switches;
};

export const parseArgs = (argumentsList) => {
  const { help, dryRun, apply, cwd } = readSwitches(argumentsList);
  if (dryRun && apply) throw fail(EXIT_USAGE, `${DRY_RUN_FLAG} and ${APPLY_FLAG} cannot be used together`);
  return { help, dryRun: !apply, cwd };
};

export const main = (argumentsList = process.argv.slice(2), deps = {}) => {
  const { log = console.log, errlog = console.error } = deps;
  try {
    const { help, dryRun, cwd } = parseArgs(argumentsList);
    log(help ? USAGE : formatResult(writeCheapAgents({ cwd, dryRun }, deps)));
    return EXIT_OK;
  } catch (error) {
    errlog(describeFailure(error));
    if (error?.exitCode === EXIT_USAGE) errlog(USAGE);
    return error?.exitCode ?? EXIT_PRECONDITION;
  }
};

if (isDirectRun(import.meta.url)) process.exit(main());
