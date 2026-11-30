import { statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { EXTENSIONS, OPPOSITE_PAIRS, RULE_LAYERS } from '../../references/scripts/kit-lint/index.mjs';
import { shellQuoteArg } from '../review-state.mjs';
import { ESLINT_COMMAND, ESLINT_CONFIG_BODY } from './gate.mjs';
import { describeExit, runEslintBody } from './run.mjs';
import { getRuleIds } from './state.mjs';
import { isObject } from './versions.mjs';

const FLAT_CONFIG_BASE = 'eslint.config';
const FLAT_CONFIG_EXTENSIONS = Object.freeze(EXTENSIONS.filter((extension) => !extension.endsWith('x')));
const PRINT_CONFIG = '--print-config';
const OFF = 0;
const WARN = 1;
const SUCCESS = 0;
const ERROR = 2;
const SEVERITIES = Object.freeze({ off: OFF, warn: WARN, error: ERROR });
const NONE = 'none';
const LISTED = 'listed';
const FAILED = 'failed';
const IDS = Object.freeze(getRuleIds(RULE_LAYERS));

const isRegular = (file, deps) => {
  try {
    return (deps.stat ?? statSync)(file).isFile();
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
};

export const hasFlatConfig = (root, deps) => FLAT_CONFIG_EXTENSIONS
  .map((extension) => `${FLAT_CONFIG_BASE}${extension}`)
  .some((file) => isRegular(join(root, file), deps));

const normalizeSetting = (setting) => {
  if (setting === undefined) return undefined;
  const [severity, ...options] = Array.isArray(setting) ? setting : [setting];
  return [SEVERITIES[severity] ?? severity, ...options];
};

const isActive = (setting) => setting !== undefined && setting[0] > OFF;

const compareSettings = ({ extension, own, kit }) => IDS.flatMap((id) => {
  const ownSetting = normalizeSetting(own[id]);
  const kitSetting = normalizeSetting(kit[id]);
  if (!isActive(kitSetting) || ownSetting === undefined || isDeepStrictEqual(ownSetting, kitSetting)) return [];
  return [`${extension}: ${id}: your config sets ${JSON.stringify(ownSetting)}, the kit's check sets ${JSON.stringify(kitSetting)}`];
});

const comparePairs = ({ extension, own, kit }) => OPPOSITE_PAIRS.flatMap((pair) => {
  const ownSetting = normalizeSetting(own[pair.id]);
  const kitSetting = normalizeSetting(kit[pair.kitId]);
  if (!isActive(ownSetting) || kitSetting?.[0] !== ERROR) return [];
  if (pair.option && ownSetting[1] !== pair.option) return [];
  return [`${extension}: ${pair.id} and ${pair.kitId} demand opposite forms of one construct`];
});

const readPrintedConfig = (answer) => {
  if (!answer.ok) throw new Error(answer.cause);
  if (answer.status !== SUCCESS) throw new Error(describeExit(answer));
  if (!answer.stdout.trim()) throw new Error('empty printed config (ignored file)');
  const config = JSON.parse(answer.stdout);
  if (!isObject(config) || !isObject(config.rules)) throw new Error('no printed config rules');
  return config.rules;
};

const probeFile = ({ root, pm, file, deps }) => {
  const extension = extname(file);
  const args = `${PRINT_CONFIG} ${shellQuoteArg(file)}`;
  try {
    const own = readPrintedConfig(runEslintBody({ root, pm, body: `${ESLINT_COMMAND} ${args}`, deps }));
    const kit = readPrintedConfig(runEslintBody({ root, pm, body: `${ESLINT_CONFIG_BODY} ${args}`, deps }));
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

export const probeContradictions = ({ root, pm, runFiles, deps = {} }) => {
  try {
    if (!hasFlatConfig(root, deps)) return { state: NONE, items: [], notes: [] };
    const probes = selectFirstFiles(runFiles).map((file) => probeFile({ root, pm, file, deps }));
    const notes = probes.flatMap((probe) => probe.notes);
    const items = probes.flatMap((probe) => probe.items);
    return { state: probes.length && notes.length === probes.length ? FAILED : LISTED, items, notes };
  } catch (error) {
    return { state: FAILED, items: [], notes: [`${root}: ${error.message}`] };
  }
};
