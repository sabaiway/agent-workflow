#!/usr/bin/env node

import { isDirectRun } from './direct-run.mjs';
import { settingValueValid } from './manifest/validate.mjs';
import { writeHostConfigFileAtomic } from './atomic-write.mjs';
import {
  AGY_BRIDGE, CATALOG_BOUNDS_MILLISECONDS, CATALOG_STATES, CODEX_BRIDGE, buildOfferedCatalog, buildUnreadableCatalog, readCatalogs,
} from './bridge-catalog.mjs';
import {
  SETTINGS_SUBDIR, SETTINGS_FILENAME, fail, loadRegistry, allowedLabel, settingsDir, settingsPath,
  joinLines, readFileState, parseSettings, duplicateKeys, effectiveOf, displayValue,
} from './bridge-settings-read.mjs';

const SUCCESS = 0;
const PRECONDITION_FAILURE = 1;
const USAGE_FAILURE = 2;
const EMPTY = '';
const LINE_ENDING = '\n';
const LIST_SEPARATOR = ', ';
const ARGUMENT_SEPARATOR = ' ';
const EQUALS = '=';
const OPTION_PREFIX = '-';
const FIRST_CHARACTER = 0;
const NEXT_CHARACTER = 1;
const FIRST_LINE_NUMBER = 1;
const REMOVED_LINE_COUNT = 1;
const MISSING_INDEX = -1;
const LAST_INDEX = -1;
const JSON_INDENTATION = 2;
const FIRST_USER_ARGUMENT = 2;
const APPLY_OPTION = '--apply';
const DRY_RUN_OPTION = '--dry-run';
const JSON_OPTION = '--json';
const RECONCILE_OPTION = '--reconcile';
const HELP_OPTIONS = Object.freeze(['--help', '-h']);
const SET_OPERATION = 'set';
const UNSET_OPERATION = 'unset';
const OPERATIONS_BY_OPTION = Object.freeze({ '--set': SET_OPERATION, '--unset': UNSET_OPERATION });
const OPERANDS = Object.freeze({ [SET_OPERATION]: 'KEY=VALUE', [UNSET_OPERATION]: 'KEY' });
const APPLY_WITH_DRY_RUN = '--apply does not combine with --dry-run (default is preview)';
const POSTURE_KIND = 'posture';
const SETTING_SOURCE = 'setting';
const MODEL_SLOT = 'model';
const EFFORT_SLOT = 'effort';
const EFFORT_SUFFIX = '_EFFORT';
const UNKNOWN_EFFORTS = 'efforts unknown';
const NO_OFFERED_LIST = 'the bundled manifest has no usable offered list';
const MISSING_CLI = 'not installed';
const UNREADABLE_CATALOG = 'the model catalog is unreadable';
const REFUSAL_SUFFIX = ' — refusing before any write. Offered: ';
const RUNTIME_CHECK = 'the wrapper checks it at run time';
const IGNORE_ENVIRONMENT = Object.freeze({});
const ABSENT_FILE = 'absent';
const UNUSABLE_FILE = 'unusable';
const NO_SETTINGS_FILE = '  (no settings file yet)';
const IGNORED_SETTINGS_FILE = '  ⚠ the settings file is a symlink / not a regular file / unreadable — the wrappers ignore it';
const KNOB_HEADING = '  effective knobs (env > file > built-in default):';
const POSTURE_HEADING = '  host posture (the model each bridge runs; offered models come from the installed CLI or the bundled manifest, none is run):';
const EDIT_HINT = '  edit with:  /agent-workflow-kit bridge-settings --set KEY=VALUE   (preview; add --apply to write)';
const NO_MODEL = '(none)';
const RETIRED_MARK = '  ⚠ RETIRED';
const FLAGGED_OUTCOME = 'flagged';
const DUPLICATES_OUTCOME = 'duplicates';
const CURRENT_OUTCOME = 'ok';
const UNSET_VALUE = '(unset)';
const RESTORE_DEFAULT = '(unset — built-in default applies)';
const PREVIEW_HEADING = 'bridge-settings — preview (nothing written; re-run with --apply to write)';
const UNCHANGED_LINE = '  no change — the file already reads this way.';
const SETTINGS_FILE_NOUN = 'the bridge settings file';
const SPEND_EFFECT = /credit rate|SPEND KNOB/i;
const SHADOW_EFFECTS = Object.freeze({
  [CODEX_BRIDGE]: 'an environment value off the host posture is a one-off, which codex-exec and codex-review refuse unless CODEX_PROBE=1; unset it.',
  [AGY_BRIDGE]: 'an environment value off the host posture (an empty one included) is a one-off, which agy-review refuses unless AGY_PROBE=1 (agy-run, the probe role, runs it); unset it.',
});
const SHADOW_SESSION = 'the env value overrides the file for this session (unset it, or it wins until you do).';
const SHADOW_DEFAULT = 'the empty value selects the default for that run; unset it.';
const SHADOW_VERSION = "runs for that run; the judge's wrapper turns it away unless the manifest's offered list includes it; a version other than the default marks the notes uncalibrated; unset it.";
const NO_OFFERED_LABEL = 'no offered list';
const UNKNOWN_OFFERED_LABEL = 'the offered list is unknown';
const UNKNOWN_FLAG = 'unknown flag';
const UNEXPECTED_ARGUMENT = 'unexpected argument';

const resolveContext = ({ getenv: environment, ...dependencies }) => ({ ...dependencies, getenv: environment ?? process.env });
const succeed = (stdout) => ({ code: SUCCESS, stdout, stderr: EMPTY });
const formatJson = (report) => JSON.stringify(report, null, JSON_INDENTATION);
const chooseSlot = (key) => (key.endsWith(EFFORT_SUFFIX) ? EFFORT_SLOT : MODEL_SLOT);
const isPosture = (entry) => entry.kind === POSTURE_KIND;
const listPostureBridges = (entries) => [...new Set(entries.filter(isPosture).map((entry) => entry.bridge))];
const usesManifestCatalog = (entry) => Object.hasOwn(entry, 'offered') || !Object.hasOwn(CATALOG_BOUNDS_MILLISECONDS, entry.bridge);
const readManifestCatalog = (entry) => {
  const models = entry.offered;
  if (!Array.isArray(models) || !models.length || !models.every((model) => typeof model === 'string' && settingValueValid(entry, model))) {
    return buildUnreadableCatalog(NO_OFFERED_LIST);
  }
  return buildOfferedCatalog(models.map((model) => ({ model })));
};

const readPostureCatalogs = async ({ bridges, registry, context }) => {
  const entries = [...registry.values()];
  const models = bridges.map((bridge) => entries.find((entry) =>
    entry.bridge === bridge && isPosture(entry) && chooseSlot(entry.key) === MODEL_SLOT));
  const catalogs = await readCatalogs(models.filter((entry) => !usesManifestCatalog(entry)).map((entry) => entry.bridge), context);
  return Object.fromEntries(models.map((entry) => [
    entry.bridge, usesManifestCatalog(entry) ? readManifestCatalog(entry) : catalogs[entry.bridge],
  ]));
};

const resolvePosture = (bridge, { registry, parsed, environment }) => Object.fromEntries([...registry.values()]
  .filter((entry) => isPosture(entry) && entry.bridge === bridge)
  .map((entry) => {
    const effective = effectiveOf(entry, parsed, environment);
    return [chooseSlot(entry.key), {
      key: entry.key, value: effective.value, source: effective.source, note: effective.note ?? null, retired: entry.retired ?? null,
    }];
  }));

const formatModel = (model) => model ?? NO_MODEL;
const formatNamedModel = ({ model, display }) => display === undefined ? model : `${model} (${display})`;
const formatCatalogEntry = (entry) => {
  if (entry.efforts === undefined) return formatNamedModel(entry);
  return `${entry.model} (${entry.efforts?.join(LIST_SEPARATOR) ?? UNKNOWN_EFFORTS})`;
};

const describeCatalogFailure = (catalog) => catalog.state === CATALOG_STATES.NOT_INSTALLED ? MISSING_CLI : UNREADABLE_CATALOG;
const formatCatalogLine = ({ bridge, catalog }) => {
  if (catalog.state === CATALOG_STATES.OFFERED) return `      offered: ${catalog.entries.map(formatCatalogEntry).join(LIST_SEPARATOR)}`;
  const ending = catalog.state === CATALOG_STATES.NOT_INSTALLED ? NO_OFFERED_LABEL : UNKNOWN_OFFERED_LABEL;
  return `      ⚠ ${bridge}: ${describeCatalogFailure(catalog)} (${catalog.cause}) — ${ending}`;
};

const formatPostureLine = ({ bridge, model, effort }) => {
  const effortLabel = effort ? ` · effort ${formatModel(effort.value)} [${effort.source}]` : EMPTY;
  const notes = [model.note, effort?.note].filter(Boolean).map((note) => `  — ${note}`).join(EMPTY);
  return `    ${bridge}: model ${formatModel(model.value)} [${model.source}]${effortLabel}${notes}`;
};

const checkPosture = ({ bridge, model, effort }, catalog) => {
  if (catalog.state !== CATALOG_STATES.OFFERED) {
    return `${bridge}: the value was not checked — ${describeCatalogFailure(catalog)} (${catalog.cause}); ${RUNTIME_CHECK}`;
  }
  const entry = catalog.entries.find((candidate) => candidate.model === model.value
    || (model.source === SETTING_SOURCE && candidate.display === model.value));
  if (!entry) {
    throw fail(USAGE_FAILURE, `${model.key}=${model.value} is not a model the ${bridge} catalog offers${REFUSAL_SUFFIX}${catalog.entries.map(formatNamedModel).join(LIST_SEPARATOR)}`);
  }
  if (!effort) return undefined;
  if (entry.efforts === null) return `${bridge}: the effort was not checked — the catalog entry for ${model.value} lists no efforts; ${RUNTIME_CHECK}`;
  if (!entry.efforts.includes(effort.value)) {
    throw fail(USAGE_FAILURE, `${effort.key}=${effort.value} is not an effort the installed ${bridge} catalog offers for ${model.value}${REFUSAL_SUFFIX}${entry.efforts.join(LIST_SEPARATOR)}`);
  }
  return undefined;
};

const checkEditedPostures = async ({ operations, registry, body, context }) => {
  const bridges = listPostureBridges(operations.map(({ key }) => registry.get(key)));
  if (!bridges.length) return [];
  const parsed = parseSettings(body);
  const catalogs = await readPostureCatalogs({ bridges, registry, context });
  return bridges.map((bridge) => checkPosture({
    bridge, ...resolvePosture(bridge, { registry, parsed, environment: IGNORE_ENVIRONMENT }),
  }, catalogs[bridge])).filter(Boolean);
};

const findUnknownKeys = (parsed, registry) => [...parsed.byKey.keys()].filter((key) => !registry.has(key));
const parseFile = (fileState) => parseSettings(fileState.text ?? EMPTY);
const buildKnob = (entry, { parsed, environment }) => {
  const effective = effectiveOf(entry, parsed, environment);
  return {
    key: entry.key, bridge: entry.bridge, kind: entry.kind, effective: effective.value, source: effective.source,
    note: effective.note ?? null, default: entry.default, retired: entry.retired ?? null,
  };
};

const renderReader = (report, registry) => {
  const lines = [`bridge settings — ${report.path}`];
  if (report.fileState === ABSENT_FILE) lines.push(NO_SETTINGS_FILE);
  if (report.fileState === UNUSABLE_FILE) lines.push(IGNORED_SETTINGS_FILE);
  lines.push(EMPTY, KNOB_HEADING);
  for (const knob of report.knobs) {
    const entry = registry.get(knob.key);
    const note = knob.note ? `  — ${knob.note}` : EMPTY;
    const retiredMark = knob.retired ? RETIRED_MARK : EMPTY;
    const shown = isPosture(entry) ? formatModel(knob.effective) : displayValue(knob.effective);
    lines.push(`    ${knob.key} = ${shown}  [${knob.source}]${retiredMark}${note}`);
    lines.push(`        ${knob.bridge} · ${allowedLabel(entry)} · ${entry.effect}`);
    if (knob.retired) lines.push(`        RETIRED — ${knob.retired}`);
  }
  lines.push(EMPTY, POSTURE_HEADING);
  for (const bridge of report.bridges) lines.push(formatPostureLine(bridge), formatCatalogLine(bridge));
  if (report.duplicateKeys.length) lines.push(EMPTY, `  ⚠ duplicate keys in the file (last wins at read time; the writer refuses to edit until you fix these): ${report.duplicateKeys.join(LIST_SEPARATOR)}`);
  if (report.unknownKeys.length) lines.push(EMPTY, `  ⚠ unknown keys (ignored by every wrapper): ${report.unknownKeys.join(LIST_SEPARATOR)}`);
  if (report.malformedLines.length) lines.push(EMPTY, `  ⚠ malformed lines (ignored): ${report.malformedLines.map((number) => `line ${number}`).join(LIST_SEPARATOR)}`);
  lines.push(EMPTY, EDIT_HINT);
  return lines.join(LINE_ENDING);
};

const readSettings = async ({ registry, path, context, machineReadable }) => {
  const fileState = readFileState(path, context);
  const parsed = parseFile(fileState);
  const environment = context.getenv;
  const entries = [...registry.values()];
  const bridges = listPostureBridges(entries);
  const catalogs = await readPostureCatalogs({ bridges, registry, context });
  const report = {
    path, fileState: fileState.state,
    knobs: entries.map((entry) => buildKnob(entry, { parsed, environment })),
    bridges: bridges.map((bridge) => ({
      bridge, ...resolvePosture(bridge, { registry, parsed, environment }), catalog: catalogs[bridge],
    })),
    duplicateKeys: duplicateKeys(parsed),
    unknownKeys: findUnknownKeys(parsed, registry),
    malformedLines: parsed.malformed.map(({ index }) => index + FIRST_LINE_NUMBER),
  };
  return succeed(machineReadable ? formatJson(report) : renderReader(report, registry));
};

const inspectSettings = (context) => {
  const registry = loadRegistry(context);
  const path = settingsPath(context);
  const fileState = readFileState(path, context);
  if (fileState.state === ABSENT_FILE) return { outcome: ABSENT_FILE, lines: [`  bridge-settings: no settings file — skipped (${path})`] };
  if (fileState.state === UNUSABLE_FILE) return { outcome: UNUSABLE_FILE, lines: [`  bridge-settings: settings file is a symlink / not a regular file — skipped, never edited (${path})`] };
  const parsed = parseFile(fileState);
  const retiredKeys = [...parsed.byKey.keys()].filter((key) => registry.get(key)?.retired);
  const unknownKeys = findUnknownKeys(parsed, registry);
  const duplicates = duplicateKeys(parsed);
  const lines = [];
  if (unknownKeys.length) lines.push(`  bridge-settings: ${unknownKeys.length} unknown key(s) preserved verbatim (never edited) — compare with the current knobs when convenient: ${unknownKeys.join(LIST_SEPARATOR)}`);
  for (const key of retiredKeys) lines.push(`  bridge-settings: ${key} is RETIRED and arms nothing — preserved verbatim (never edited); clear it with --unset ${key} --apply. ${registry.get(key).retired}`);
  if (duplicates.length) lines.push(`  bridge-settings: duplicate key(s) — the reader takes the last; fix by hand before the writer will edit: ${duplicates.join(LIST_SEPARATOR)}`);
  if (unknownKeys.length || retiredKeys.length) return { outcome: FLAGGED_OUTCOME, lines };
  if (duplicates.length) return { outcome: DUPLICATES_OUTCOME, lines };
  lines.push(`  bridge-settings: ${parsed.byKey.size} key(s) recognized, all current`);
  return { outcome: CURRENT_OUTCOME, lines };
};

export const reconcileSettings = (context = {}) => inspectSettings(resolveContext(context));

const parseOperation = (kind, operand) => {
  if (operand === undefined || operand.startsWith(OPTION_PREFIX)) throw fail(USAGE_FAILURE, `--${kind} requires ${OPERANDS[kind]}`);
  if (kind === UNSET_OPERATION) return { kind, key: operand };
  const separator = operand.indexOf(EQUALS);
  if (separator <= FIRST_CHARACTER) throw fail(USAGE_FAILURE, `--set needs KEY=VALUE (got ${JSON.stringify(operand)})`);
  return { kind, key: operand.slice(FIRST_CHARACTER, separator), value: operand.slice(separator + NEXT_CHARACTER) };
};

const parseOperationArgument = (argument, remaining) => {
  const separator = argument.indexOf(EQUALS);
  const option = separator === MISSING_INDEX ? argument : argument.slice(FIRST_CHARACTER, separator);
  const problem = argument.startsWith(OPTION_PREFIX) ? UNKNOWN_FLAG : UNEXPECTED_ARGUMENT;
  if (!Object.hasOwn(OPERATIONS_BY_OPTION, option)) throw fail(USAGE_FAILURE, `${problem}: ${argument}`);
  const operand = separator === MISSING_INDEX ? remaining.next().value : argument.slice(separator + NEXT_CHARACTER);
  return parseOperation(OPERATIONS_BY_OPTION[option], operand);
};

const parseArguments = (argumentsList) => {
  const operations = new Map();
  const flags = new Set();
  const remaining = argumentsList[Symbol.iterator]();
  for (const argument of remaining) {
    if (argument === APPLY_OPTION || argument === DRY_RUN_OPTION || argument === JSON_OPTION) {
      flags.add(argument);
      continue;
    }
    const operation = parseOperationArgument(argument, remaining);
    if (operations.has(operation.key)) throw fail(USAGE_FAILURE, `duplicate op for "${operation.key}" — name each key at most once`);
    operations.set(operation.key, operation);
  }
  const apply = flags.has(APPLY_OPTION);
  if (apply && flags.has(DRY_RUN_OPTION)) throw fail(USAGE_FAILURE, APPLY_WITH_DRY_RUN);
  return { operations: [...operations.values()], apply, machineReadable: flags.has(JSON_OPTION) };
};

const validateOperations = (operations, registry) => {
  for (const { key, kind, value } of operations) {
    const entry = registry.get(key);
    if (!entry) throw fail(USAGE_FAILURE, `unknown key "${key}" — not a settings knob of any bundled bridge. Known keys: ${[...registry.keys()].join(LIST_SEPARATOR)}`);
    if (kind !== SET_OPERATION) continue;
    if (entry.retired) throw fail(USAGE_FAILURE, `${key} is RETIRED — ${entry.retired} Setting it would arm nothing; use --unset ${key} to clear an existing line.`);
    if (!settingValueValid(entry, value)) throw fail(USAGE_FAILURE, `invalid value "${value}" for ${key} — allowed: ${allowedLabel(entry)}`);
  }
};

const applyOperation = (lines, operation) => {
  const prefix = `${operation.key}${EQUALS}`;
  const index = lines.findIndex((line) => line.startsWith(prefix));
  if (operation.kind === UNSET_OPERATION) return index === MISSING_INDEX ? lines : lines.toSpliced(index, REMOVED_LINE_COUNT);
  const replacement = `${prefix}${operation.value}`;
  return index === MISSING_INDEX ? [...lines, replacement] : lines.with(index, replacement);
};

const describeShadow = (entry, environment) => {
  if (!isPosture(entry)) return SHADOW_SESSION;
  if (!usesManifestCatalog(entry)) return SHADOW_EFFECTS[entry.bridge];
  const setting = environment[entry.key];
  return setting === EMPTY ? SHADOW_DEFAULT : `the value ${JSON.stringify(setting)} ${SHADOW_VERSION}`;
};

const renderWriter = (report, { registry, environment }) => {
  const { changes, wrote, path, noop: unchanged, envShadows, caveats, unchecked } = report;
  const lines = [wrote ? `wrote ${path}` : PREVIEW_HEADING];
  for (const { key, kind, before, after } of changes) {
    const shown = kind === SET_OPERATION ? after : RESTORE_DEFAULT;
    lines.push(`  ${key}: ${before ?? UNSET_VALUE} → ${shown}`);
  }
  for (const caveat of caveats) lines.push(`      ↳ ${caveat}`);
  for (const warning of unchecked) lines.push(`  ⚠ ${warning}`);
  for (const key of envShadows) lines.push(`  ⚠ ${key} is currently set in the environment — ${describeShadow(registry.get(key), environment)}`);
  if (!wrote && !unchanged) lines.push(EMPTY, `re-run with --apply to write ${path}.`);
  if (!wrote && unchanged) lines.push(UNCHANGED_LINE);
  return lines.join(LINE_ENDING);
};

const readEditableSettings = (path, context) => {
  const fileState = readFileState(path, context);
  if (fileState.state === UNUSABLE_FILE) throw fail(PRECONDITION_FAILURE, `the settings file is a symlink / not a regular file / unreadable — refusing to write through it: ${path}`);
  const parsed = parseFile(fileState);
  const duplicates = duplicateKeys(parsed);
  if (duplicates.length) {
    throw fail(PRECONDITION_FAILURE, `the settings file already carries duplicate keys (${duplicates.join(LIST_SEPARATOR)}) — refusing to edit it. Fix the duplicates by hand first: ${path}`);
  }
  return parsed;
};

const editSettings = async ({ operations, apply, machineReadable }, { registry, path, context }) => {
  validateOperations(operations, registry);
  const parsed = readEditableSettings(path, context);
  const changes = operations.map(({ key, kind, value }) => ({
    key, kind, before: parsed.byKey.get(key)?.at(LAST_INDEX)?.value ?? null, after: kind === SET_OPERATION ? value : null,
  }));
  const unchanged = changes.every(({ before, after }) => before === after);
  const caveats = changes.filter(({ kind, key }) => kind === SET_OPERATION && SPEND_EFFECT.test(registry.get(key).effect))
    .map(({ key }) => `${key}: ${registry.get(key).effect}`);
  const environment = context.getenv;
  const shadowedKeys = changes.map(({ key }) => key).filter((key) => Object.hasOwn(environment, key));
  const body = joinLines(operations.reduce(applyOperation, parsed.lines));
  const unchecked = await checkEditedPostures({ operations, registry, body, context });
  const wrote = apply && !unchanged;
  if (wrote) writeHostConfigFileAtomic(settingsDir(context), SETTINGS_FILENAME, body, context, { noun: SETTINGS_FILE_NOUN });
  const report = { path, wrote, noop: unchanged, changes, envShadows: shadowedKeys, caveats, unchecked };
  return succeed(machineReadable ? formatJson(report) : renderWriter(report, { registry, environment }));
};

const CONFIG_ROOT_LABEL = '${XDG_CONFIG_HOME:-~/.config}';
const HELP = `bridge-settings — read / write the host-level bridge settings file.

  ${CONFIG_ROOT_LABEL}/${SETTINGS_SUBDIR}/${SETTINGS_FILENAME}   (KEY=VALUE lines; parsed, never sourced)

Usage:
  node bridge-settings.mjs                          show every knob's effective value + source, each
                                                    bridge's model (codex: and effort) and the models
                                                    its installed CLI or bundled manifest offers
  node bridge-settings.mjs --set KEY=VALUE          preview a change (writes nothing)
  node bridge-settings.mjs --set KEY=VALUE --apply  write the change (atomic; creates the file on first use)
  node bridge-settings.mjs --unset KEY [--apply]    return a knob to its built-in default
  node bridge-settings.mjs --json                   machine-readable read-out
  node bridge-settings.mjs --reconcile              init/upgrade survival check: flag unknown/retired
                                                    keys (preserved verbatim), never writes

Precedence at run time: explicit env (even empty: KEY= disables) > this file > the wrapper's built-in
default. Allowed keys + value rules come from the bundled bridge manifests. Model keys (codex: and
effort) set each bridge's host posture; a set is checked against that bridge's catalog before any
write. The judge's model uses its bundled manifest's offered list, with no CLI or time bound.
An unreadable catalog leaves the value unchecked, and says so. The
command runs only the catalog commands, never a model. This host file survives every kit upgrade —
a kit refresh never writes or clobbers it.

Exit codes: 0 success (read / preview / write); 2 usage (bad args, unknown key, invalid value, a model
            or effort the catalog does not offer); 1 precondition STOP (duplicate-carrying / symlinked /
            unreadable file, or a corrupt bundle).`;

const runReconcile = (argumentsList, context) => {
  const extra = argumentsList.filter((argument) => argument !== RECONCILE_OPTION);
  if (extra.length) throw fail(USAGE_FAILURE, `--reconcile takes no other arguments (got ${extra.join(ARGUMENT_SEPARATOR)}) — it only classifies keys, never writes`);
  return succeed(inspectSettings(context).lines.join(LINE_ENDING));
};

export const main = async (argumentsList = [], dependencies = {}) => {
  try {
    const context = resolveContext(dependencies);
    if (HELP_OPTIONS.some((option) => argumentsList.includes(option))) return succeed(HELP);
    if (argumentsList.includes(RECONCILE_OPTION)) return runReconcile(argumentsList, context);
    const argumentsParsed = parseArguments(argumentsList);
    const registry = loadRegistry(context);
    const path = settingsPath(context);
    if (!argumentsParsed.operations.length) return await readSettings({ registry, path, context, machineReadable: argumentsParsed.machineReadable });
    return await editSettings(argumentsParsed, { registry, path, context });
  } catch (error) {
    return { code: error.exitCode ?? PRECONDITION_FAILURE, stdout: EMPTY, stderr: `bridge-settings: ${error.message}` };
  }
};

if (isDirectRun(import.meta.url)) {
  const { code, stdout, stderr } = await main(process.argv.slice(FIRST_USER_ARGUMENT));
  if (stdout) console.log(stdout);
  if (stderr) console.error(stderr);
  process.exit(code);
}
