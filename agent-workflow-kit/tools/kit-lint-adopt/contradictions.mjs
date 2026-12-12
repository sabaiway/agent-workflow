import { statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { EXTENSIONS, OPPOSITE_PAIRS } from '../../references/scripts/kit-lint/index.mjs';
import { shellQuoteArg } from '../repo-lex.mjs';
import { ESLINT_COMMAND, ESLINT_CONFIG_BODY } from './gate.mjs';
import { hasEveryNeededFit, isPlainObject, MISSING_ENTRY, STRING_TYPE } from './project/index.mjs';
import { describeExit, ESLINT_SUCCESS, RUN_STATES, runEslintBody } from './run/index.mjs';
import { tableIds } from './state/index.mjs';

export const PROBE_STATES = Object.freeze({ none: 'none', listed: 'listed', failed: 'failed' });
const FLAT_CONFIG_BASE = 'eslint.config';
const JSX_SUFFIX = 'x';
const PRINT_CONFIG = '--print-config';
const OFF = 0;
const WARN = 1;
const ERROR = 2;
const SEVERITIES = Object.freeze({ off: OFF, warn: WARN, error: ERROR });
const OWN_SIDE = 'own';
const KIT_SIDE = 'kit';
const NOT_COMPARED = "contradictions: the project's own ESLint settings were not compared, since a needed pinned package is not installed at a version the kit's lint runs on";
const NO_CONTRADICTION = "contradictions: no setting of the project's own ESLint config differs from a kit check on the files probed";
const EMPTY_PRINTED_CONFIG = 'empty printed config (ignored file)';
const NO_PRINTED_RULES = 'no printed config rules';
const flatConfigExtensions = Object.freeze(EXTENSIONS.filter((extension) => !extension.endsWith(JSX_SUFFIX)));

const isRegularConfig = (file, seams) => {
  try {
    return (seams.stat ?? statSync)(file).isFile();
  } catch (error) {
    if (error.code === MISSING_ENTRY) return false;
    throw error;
  }
};

export const hasFlatConfig = (root, seams = {}) => flatConfigExtensions
  .map((extension) => `${FLAT_CONFIG_BASE}${extension}`)
  .some((file) => isRegularConfig(join(root, file), seams));

const normalizeSeverity = (severity) => {
  if (typeof severity === STRING_TYPE && Object.hasOwn(SEVERITIES, severity)) return SEVERITIES[severity];
  if (Object.values(SEVERITIES).includes(severity)) return severity;
  return undefined;
};

const normalizeSetting = ({ identifier, setting, side }) => {
  const [severity, ...options] = Array.isArray(setting) ? setting : [setting];
  const normalized = normalizeSeverity(severity);
  if (normalized === undefined) throw new Error(`${side} config ${identifier}: expected a severity or a list headed by one`);
  return [normalized, ...options];
};

const isActive = ([severity] = [OFF]) => severity > OFF;

const compareSettings = ({ extension, own, kit }) => tableIds.flatMap((identifier) => {
  const ownSetting = own[identifier];
  const kitSetting = kit[identifier];
  if (!isActive(kitSetting) || ownSetting === undefined || isDeepStrictEqual(ownSetting, kitSetting)) return [];
  return [`${extension}: ${identifier}: your config sets ${JSON.stringify(ownSetting)}, the kit's check sets ${JSON.stringify(kitSetting)}`];
});

const comparePairs = ({ extension, own, kit }) => OPPOSITE_PAIRS.flatMap((pair) => {
  const ownSetting = own[pair.id];
  const [kitSeverity] = kit[pair.kitId] ?? [];
  if (!isActive(ownSetting) || kitSeverity !== ERROR) return [];
  const [, ownOption] = ownSetting;
  if (pair.option && ownOption !== pair.option) return [];
  return [`${extension}: ${pair.id} and ${pair.kitId} demand opposite forms of one construct`];
});

const readPrintedConfig = (answer, side) => {
  if ([RUN_STATES.failed, RUN_STATES.refused].includes(answer.state)) throw new Error(answer.cause);
  if (answer.state !== RUN_STATES.ran) throw new Error(`${side} config: unknown run state ${answer.state}`);
  if (answer.status !== ESLINT_SUCCESS) throw new Error(describeExit(answer));
  if (!answer.stdout.trim()) throw new Error(EMPTY_PRINTED_CONFIG);
  const config = JSON.parse(answer.stdout);
  if (!isPlainObject(config) || !isPlainObject(config.rules)) throw new Error(NO_PRINTED_RULES);
  return Object.fromEntries(Object.entries(config.rules).map(([identifier, setting]) => [identifier, normalizeSetting({ identifier, setting, side })]));
};

const probeFile = ({ root, packageManager, file, seams }) => {
  const extension = extname(file);
  const argumentsText = `${PRINT_CONFIG} ${shellQuoteArg(file)}`;
  try {
    const own = readPrintedConfig(runEslintBody({ root, packageManager, body: `${ESLINT_COMMAND} ${argumentsText}`, seams }), OWN_SIDE);
    const kit = readPrintedConfig(runEslintBody({ root, packageManager, body: `${ESLINT_CONFIG_BODY} ${argumentsText}`, seams }), KIT_SIDE);
    const comparison = { extension, own, kit };
    return { items: [...compareSettings(comparison), ...comparePairs(comparison)], notes: [] };
  } catch (error) {
    return { items: [], notes: [`${extension}: ${file}: ${error.message}`] };
  }
};

const selectFirstFiles = (runFiles) => {
  const sorted = [...runFiles.files].sort();
  return EXTENSIONS.map((extension) => sorted.find((file) => extname(file) === extension)).filter(Boolean);
};

export const probeContradictions = ({ root, packageManager, runFiles, seams = {} }) => {
  try {
    if (!hasFlatConfig(root, seams)) return { state: PROBE_STATES.none, items: [], notes: [] };
    const probes = selectFirstFiles(runFiles).map((file) => probeFile({ root, packageManager, file, seams }));
    const notes = probes.flatMap((probe) => probe.notes);
    const items = probes.flatMap((probe) => probe.items);
    return { state: probes.length && notes.length === probes.length ? PROBE_STATES.failed : PROBE_STATES.listed, items, notes };
  } catch (error) {
    return { state: PROBE_STATES.failed, items: [], notes: [`${root}: ${error.message}`] };
  }
};

export const describeContradictions = ({ root, survey, seams }) => {
  if (!hasEveryNeededFit(survey.pins)) return [NOT_COMPARED];
  const probe = probeContradictions({ root, packageManager: survey.layout.packageManager, runFiles: survey.runFiles, seams });
  const lines = [...probe.items.map((item) => `contradiction: ${item}`), ...probe.notes.map((note) => `contradiction probe: ${note}`)];
  return lines.length || probe.state !== PROBE_STATES.listed ? lines : [NO_CONTRADICTION];
};
