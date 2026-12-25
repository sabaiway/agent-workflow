import { readFileSync, lstatSync } from 'node:fs';
import { fail } from '../../references/scripts/shared/index.mjs';
import { detectBackends } from '../detect-backends.mjs';
import { surveyVehicle as surveyReviewVehicle } from '../cheap-agents-read.mjs';
import { composeReadiness } from '../recipes.mjs';
import { loadConfig } from '../orchestration-config.mjs';
import { AUTONOMY_REL } from '../autonomy-config.mjs';
import { readRegistration } from '../mcp-registration.mjs';
import { extractSection, readProceduresCanon } from '../procedures-canon/index.mjs';
import { PLAN_AUTHORING, PLAN_EXECUTION } from './activities.mjs';
import { parseArguments } from './arguments.mjs';
import { composeHelp } from './help.mjs';
import { describeFailure } from './failures.mjs';
import { kitToolPaths } from './tool-paths.mjs';
import { listPlansInFlight, composeListingWarnings } from './plans.mjs';
import { resolveSlots } from './dispatch/index.mjs';
import { autonomyStates, readAutonomyFacts, probeFlowStore, listStoreWarnings, readDeclaredPractice } from './session/index.mjs';
import { composeBlocks, renderHuman, renderJson } from './render.mjs';

const SUCCESS = 0;
const CONFIG_ERROR = 1;
const HELP_FLAG = '--help';
const SHORT_HELP_FLAG = '-h';
const INVALID_CONTEXT = 'missing or invalid context';
const OBJECT_TYPE = 'object';
const EMPTY_OUTPUT = '';
const REQUIRED_CONTEXT_FIELDS = Object.freeze(['workingDirectory', 'environment', 'home']);
const requireContext = (context) => {
  if (!context || typeof context !== OBJECT_TYPE || Array.isArray(context)) throw fail(CONFIG_ERROR, INVALID_CONTEXT);
  for (const field of REQUIRED_CONTEXT_FIELDS) {
    if (context[field] == null) throw fail(CONFIG_ERROR, `missing context.${field}`);
  }
};
const readDetection = (context) => {
  const warnings = [];
  const { workingDirectory, environment, home } = context;
  const detection = composeReadiness(workingDirectory, {
    detect: context.detectBackends ?? (() => detectBackends({ getenv: environment, home })),
    surveyVehicle: context.surveyExecutorVehicle,
    surveyAuthorVehicle: context.surveyAuthorVehicle,
    onDetectError: (error) => warnings.push(`backend detection failed (${describeFailure(error)}) — treating every bridge as not ready; recipes needing a bridge degrade to solo (the executor vehicle is unaffected).`),
  });
  return { detection, warnings };
};
const readFlowState = ({ activity, config }, context) => {
  if (config?.flow == null && activity !== PLAN_EXECUTION) return undefined;
  return (context.probeFlowStore ?? probeFlowStore)(context.workingDirectory, context.lstat);
};
const readRender = ({ activity, overrides, json }, context) => {
  const { workingDirectory, readFile, lstat, toolPaths } = context;
  const { config, source: configSource } = loadConfig(workingDirectory, readFile, lstat);
  const section = extractSection(readProceduresCanon(context), activity);
  const { detection, warnings: detectionWarnings } = readDetection(context);
  const surveyLens = context.surveyLens ?? ((specification) => surveyReviewVehicle(workingDirectory, { spec: specification, deps: context }));
  const { slots, warnings: registryWarnings } = resolveSlots({ activity, config, detection, overrides, surveyLens, loadBridgeSettingsRegistry: context.loadBridgeSettingsRegistry });
  const listing = listPlansInFlight(workingDirectory, context.readPlanEntries);
  const autonomy = readAutonomyFacts(context);
  const declaration = readDeclaredPractice(context);
  const flowState = readFlowState({ activity, config }, context);
  const registered = activity === PLAN_AUTHORING && (context.readRegistration ?? readRegistration)(workingDirectory).registered;
  const warnings = [...detectionWarnings, ...registryWarnings, ...composeListingWarnings(listing), ...listStoreWarnings(config?.flow, flowState)];
  const record = composeBlocks({ activity, section, configSource, slots, detection, config, autonomy, flowState, registered, listing, toolPaths, warnings, declaration });
  const stdout = json ? renderJson(record) : renderHuman(record);
  if (autonomy.state === autonomyStates.malformed) return { code: CONFIG_ERROR, stdout, stderr: `procedures: malformed ${AUTONOMY_REL} — ${autonomy.failure}` };
  return { code: SUCCESS, stdout, stderr: EMPTY_OUTPUT };
};
export const runProcedures = (commandArguments, context) => {
  try {
    if (commandArguments.includes(HELP_FLAG) || commandArguments.includes(SHORT_HELP_FLAG)) return { code: SUCCESS, stdout: composeHelp(context?.toolPaths ?? kitToolPaths), stderr: EMPTY_OUTPUT };
    requireContext(context);
    const argumentsParsed = parseArguments(commandArguments);
    return readRender(argumentsParsed, { ...context, readFile: context.readFile ?? readFileSync, lstat: context.lstat ?? lstatSync, toolPaths: context.toolPaths ?? kitToolPaths });
  } catch (error) {
    return { code: error.exitCode ?? CONFIG_ERROR, stdout: EMPTY_OUTPUT, stderr: `procedures: ${error.message}` };
  }
};
