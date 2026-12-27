import { chmodSync, copyFileSync, cpSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';
import assert from 'node:assert/strict';
import { AGY_BRIDGE, AGY_MODEL_CONSTANT, AGY_READER_BEGIN, AGY_WRAPPERS, BIN_DIRECTORY, BRIDGE_MANIFEST_FILE } from './agy-facts.mjs';
import { runCli } from './cli.mjs';
import { MIRROR_TEMPLATE_FILES, TEMPLATE_HARD_EXCLUDES, repositoryRoot } from './manifest.mjs';

export const KIT_DIRECTORY = 'agent-workflow-kit';
export const MEMORY_DIRECTORY = 'agent-workflow-memory';
export { BIN_DIRECTORY, BRIDGE_MANIFEST_FILE } from './agy-facts.mjs';
// The suites' own copies, independent of the module's: an expected text never follows the code's constant.
export const LINE_BREAK = '\n';
export const TEXT_ENCODING = 'utf8';
const REFERENCES_DIRECTORY = 'references';
const REFERENCE_SCRIPTS = `${REFERENCES_DIRECTORY}/scripts`;
const REFERENCE_TEMPLATES = `${REFERENCES_DIRECTORY}/templates`;
const KIT_HOOKS = `${KIT_DIRECTORY}/${REFERENCES_DIRECTORY}/hooks`;
const KIT_TOOLS = `${KIT_DIRECTORY}/tools`;
export const KIT_BRIDGES = `${KIT_DIRECTORY}/bridges`;
export const MEMORY_SCRIPTS = `${MEMORY_DIRECTORY}/${REFERENCE_SCRIPTS}`;
export const KIT_SCRIPTS = `${KIT_DIRECTORY}/${REFERENCE_SCRIPTS}`;
export const MEMORY_TEMPLATES = `${MEMORY_DIRECTORY}/${REFERENCE_TEMPLATES}`;
export const KIT_TEMPLATES = `${KIT_DIRECTORY}/${REFERENCE_TEMPLATES}`;
export const SERVICES_PATH = `${KIT_TOOLS}/services`;
export const FACTS_FILE = 'service-facts.txt';
export const GATE_HOOK_PATH = `${KIT_HOOKS}/gate-approve.mjs`;
export const STAGE_GUARD_PATH = `${KIT_HOOKS}/stage-write-guard.mjs`;
export const MEMORY_NOTE_PATH = `${KIT_HOOKS}/memory-note-check.mjs`;
export const STAGE_TABLE_PATH = `${KIT_TOOLS}/stage-render/stages.json`;
const PRUNE_FILE = 'payload-prune.mjs';
export const PRUNE_CANON = `${MEMORY_DIRECTORY}/${BIN_DIRECTORY}/${PRUNE_FILE}`;
export const PRUNE_COPY = `${KIT_TOOLS}/${PRUNE_FILE}`;
const COMMAND_FILE = 'run.mjs';
export const COMMAND_CANON = `${MEMORY_SCRIPTS}/${COMMAND_FILE}`;
export const COMMAND_COPY = `${KIT_SCRIPTS}/${COMMAND_FILE}`;
export const EXECUTABLE_MODE = 0o755;
export const PLAIN_MODE = 0o644;
export const EXECUTABLE_BITS = 0o111;
export const NO_PERMISSIONS = 0o000;
export const ROOT_USER_ID = 0;
export const ROOT_READS_TEXT = 'root can read a mode-000 file';
export const LINK_LOOP_CODE = 'ELOOP';
export const NOT_REGULAR_TEXT = 'is not a regular file';
export const CHECK_FLAG = '--check';
export const FIXTURE_MODEL = 'Fixture Aurora (High)';
export const POSTURE_BEGIN = '# generated from capability.json posture by scripts/sync-mirrors.mjs; do not edit';
export const POSTURE_END = '# end of the generated posture defaults';
export const SKILL_FILE = 'SKILL.md';
export const TOOL_FILE = 'tool.mjs';
export const RUN_SCRIPT = `${BIN_DIRECTORY}/run.sh`;
export const EXTRA_TEMPLATE = 'local-extra.md';
export const DRIFTED_FACTS = `drifted service facts${LINE_BREAK}`;
export const STRAY_TEXT = `stray${LINE_BREAK}`;
export const JEV_SERVICE = 'jev';
export const SERVICE_FACTS_FAMILY = 'service-facts';
export const GATE_HOOK_LISTS_FAMILY = 'gate-hook-lists';
export const STAGE_GUARD_LOCATIONS_FAMILY = 'stage-guard-locations';
export const POSTURE_DEFAULTS_FAMILY = 'posture-defaults';
export const MEMORY_NOTE_FOLDERS_FAMILY = 'memory-note-folders';
export const REFERENCE_SCRIPTS_FAMILY = 'reference-scripts';
export const TEMPLATES_FAMILY = 'templates';
export const PAYLOAD_PRUNE_FAMILY = 'payload-prune';
export const BRIDGE_FAMILY_PREFIX = 'bridge:';
const FRAGMENT_EXTENSION = '.json';
export const composeFragmentFile = (service) => `${service}${FRAGMENT_EXTENSION}`;
export const composePostureRegionLines = (model) => [POSTURE_BEGIN, `${AGY_MODEL_CONSTANT}='${model}'`, POSTURE_END];
export const freezeTable = (rows) => Object.freeze(rows.map((row) => Object.freeze(row)));

const TEMPORARY_PREFIX = 'sync-mirrors-';
const PASSED_VARIABLE = 'TYPESAFE_API_KEY';
const CODEX_SERVICE = 'codex';
const ANTIGRAVITY_SERVICE = 'antigravity';
const SERVICE_NAMES = Object.freeze([CODEX_SERVICE, ANTIGRAVITY_SERVICE, JEV_SERVICE]);
const WRITABLE_DIRECTORIES = Object.freeze({
  [CODEX_SERVICE]: Object.freeze({ env: 'CODEX_HOME', default: '~/.codex' }),
  [ANTIGRAVITY_SERVICE]: Object.freeze({ env: null, default: '~/.gemini/antigravity-cli' }),
});
const BRIDGE_SERVICES = Object.freeze({
  'codex-cli-bridge': Object.freeze([CODEX_SERVICE, JEV_SERVICE]),
  [AGY_BRIDGE]: Object.freeze([ANTIGRAVITY_SERVICE, JEV_SERVICE]),
  'typesafe-jev-bridge': Object.freeze([JEV_SERVICE]),
});
const TEMPLATE_FOLDERS = Object.freeze(['pages', 'adr', 'specs']);
const ROOT_FLAG = '--root';
const EMPTY_TEXT = '';
const FACTS_HEADER = "# generated from the kit's service fragments (agent-workflow-kit/tools/services/); do not edit";
const HOST_PREFIX = 'HOST=';
const RUN_HOST_PREFIX = 'RUN_HOST=';
const WRITABLE_DIRECTORY_PREFIX = 'WRITABLE_DIR=';
const WRITABLE_DIRECTORY_SEPARATOR = ':';
const PASSED_VARIABLE_PREFIX = 'PASSED_VARIABLE=';
const HEADING_PREFIX = '# ';
const BASH_HEADER = '#!/bin/bash';
const SHELL_HEADER = '#!/bin/sh';
const RUN_LINE = 'echo run';
const SHELL_SCRIPT = `${SHELL_HEADER}${LINE_BREAK}${RUN_LINE}${LINE_BREAK}`;
const BRIDGE_VERSION = '1.0.0';
const TOOL_SOURCE = `export const tool = 1;${LINE_BREAK}`;
const PRUNE_SOURCE = `export const prunePayload = () => ({});${LINE_BREAK}`;
const TEMPLATE_PREFIX = 'template ';
const DIVERGENT_TEMPLATE = ' divergent ';
const EXTRA_TEMPLATE_SUFFIX = ' extra outside the manifest';
const HOST_SUFFIX = '.example';
const MISSING_BEGIN = 'zero begin lines';
const REPEATED_BEGIN = 'two begin lines';
const MISSING_END = 'zero end lines';
const REPEATED_END = 'two end lines';
const REVERSED_MARKERS = 'end before begin';
const RECURSIVE_COPY = Object.freeze({ recursive: true });
const REFUSAL_MODES = Object.freeze([Object.freeze([CHECK_FLAG]), Object.freeze([])]);
export const EXIT_SUCCESS = 0;
export const EXIT_FAILURE = 1;
export const REFUSAL = 'refusing to sync';

export const makeRoot = (testContext) => {
  const directory = mkdtempSync(join(tmpdir(), TEMPORARY_PREFIX));
  testContext.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
};

const makeParentDirectory = (path) => mkdirSync(dirname(path), { recursive: true });
const composeHost = (service) => `${service}${HOST_SUFFIX}`;

const composeFacts = (services) => [
  FACTS_HEADER,
  ...services.map((service) => `${HOST_PREFIX}${composeHost(service)}`), `${RUN_HOST_PREFIX}${composeHost(JEV_SERVICE)}`,
  ...services.filter((service) => service !== JEV_SERVICE)
    .map((service) => `${WRITABLE_DIRECTORY_PREFIX}${WRITABLE_DIRECTORIES[service].env ?? EMPTY_TEXT}${WRITABLE_DIRECTORY_SEPARATOR}${WRITABLE_DIRECTORIES[service].default}`),
  `${PASSED_VARIABLE_PREFIX}${PASSED_VARIABLE}`, EMPTY_TEXT,
].join(LINE_BREAK);

const seedServices = (root) => {
  const servicesDirectory = join(root, SERVICES_PATH);
  mkdirSync(servicesDirectory, { recursive: true });
  for (const service of SERVICE_NAMES) {
    const isJev = service === JEV_SERVICE;
    writeFileSync(join(servicesDirectory, composeFragmentFile(service)), JSON.stringify({
      hosts: [composeHost(service)], writableDirs: isJev ? [] : [WRITABLE_DIRECTORIES[service]],
      excludedCommands: [], passedVariables: isJev ? [PASSED_VARIABLE] : [], billingVariables: [], runReachesHosts: isJev,
    }));
  }
};

const seedAgyWrappers = (bridgeDirectory) => {
  const lines = [BASH_HEADER, ...composePostureRegionLines(FIXTURE_MODEL), AGY_READER_BEGIN, RUN_LINE, EMPTY_TEXT];
  const wrapperText = lines.join(LINE_BREAK);
  for (const wrapper of AGY_WRAPPERS) {
    writeFileSync(join(bridgeDirectory, relative(AGY_BRIDGE, wrapper)), wrapperText, { mode: EXECUTABLE_MODE });
  }
};

const seedBridgeSide = (bridgeDirectory, { bridge, services }) => {
  makeParentDirectory(join(bridgeDirectory, RUN_SCRIPT));
  writeFileSync(join(bridgeDirectory, SKILL_FILE), `${HEADING_PREFIX}${bridge}${LINE_BREAK}`);
  const postureField = bridge === AGY_BRIDGE ? { posture: { model: FIXTURE_MODEL } } : {};
  writeFileSync(join(bridgeDirectory, BRIDGE_MANIFEST_FILE), `${JSON.stringify({ name: bridge, version: BRIDGE_VERSION, services, ...postureField })}${LINE_BREAK}`);
  writeFileSync(join(bridgeDirectory, FACTS_FILE), composeFacts(services));
  writeFileSync(join(bridgeDirectory, RUN_SCRIPT), SHELL_SCRIPT);
  chmodSync(join(bridgeDirectory, RUN_SCRIPT), EXECUTABLE_MODE);
  if (bridge === AGY_BRIDGE) seedAgyWrappers(bridgeDirectory);
};

const seedPackageSide = (root, { side, scripts, templates }) => {
  mkdirSync(join(root, scripts), { recursive: true });
  writeFileSync(join(root, scripts, TOOL_FILE), TOOL_SOURCE);
  for (const folder of TEMPLATE_FOLDERS) mkdirSync(join(root, templates, folder), { recursive: true });
  for (const template of MIRROR_TEMPLATE_FILES) writeFileSync(join(root, templates, template), `${TEMPLATE_PREFIX}${template}${LINE_BREAK}`);
  for (const template of TEMPLATE_HARD_EXCLUDES) writeFileSync(join(root, templates, template), `${side}${DIVERGENT_TEMPLATE}${template}${LINE_BREAK}`);
  writeFileSync(join(root, templates, EXTRA_TEMPLATE), `${side}${EXTRA_TEMPLATE_SUFFIX}${LINE_BREAK}`);
};

const copyFromRepository = (root, { source, target = source }) => {
  makeParentDirectory(join(root, target));
  copyFileSync(join(repositoryRoot, source), join(root, target));
};

const seedCommand = (root) => {
  for (const target of [COMMAND_CANON, COMMAND_COPY]) copyFromRepository(root, { source: COMMAND_CANON, target });
};

export const seedFamily = (root) => {
  copyFromRepository(root, { source: GATE_HOOK_PATH });
  seedServices(root);
  const bridgeSides = Object.entries(BRIDGE_SERVICES).flatMap(([bridge, services]) =>
    [join(root, bridge), join(root, KIT_BRIDGES, bridge)].map((bridgeDirectory) => ({ bridgeDirectory, bridge, services })));
  for (const { bridgeDirectory, bridge, services } of bridgeSides) seedBridgeSide(bridgeDirectory, { bridge, services });
  seedPackageSide(root, { side: MEMORY_DIRECTORY, scripts: MEMORY_SCRIPTS, templates: MEMORY_TEMPLATES });
  seedPackageSide(root, { side: KIT_DIRECTORY, scripts: KIT_SCRIPTS, templates: KIT_TEMPLATES });
  for (const prunePath of [PRUNE_CANON, PRUNE_COPY]) {
    makeParentDirectory(join(root, prunePath));
    writeFileSync(join(root, prunePath), PRUNE_SOURCE);
    chmodSync(join(root, prunePath), PLAIN_MODE);
  }
  seedCommand(root);
  copyFromRepository(root, { source: STAGE_GUARD_PATH });
  copyFromRepository(root, { source: MEMORY_NOTE_PATH });
  copyFromRepository(root, { source: STAGE_TABLE_PATH });
};

export const makeSeededTreeCopier = (suiteContext) => {
  const template = makeRoot(suiteContext);
  seedFamily(template);
  return (testContext) => {
    const root = makeRoot(testContext);
    cpSync(template, root, RECURSIVE_COPY);
    return root;
  };
};

export const run = (argumentList, root) => {
  const outputLines = [];
  const errorLines = [];
  const code = runCli([...argumentList, ROOT_FLAG, root], { log: (line) => outputLines.push(line), logError: (line) => errorLines.push(line) });
  return { code, outputLines, errorLines, text: outputLines.join(LINE_BREAK), errorText: errorLines.join(LINE_BREAK) };
};

// A link to itself: following it fails (ELOOP).
export const replaceWithLinkLoop = (path) => {
  rmSync(path, { recursive: true });
  symlinkSync(basename(path), path);
};

export const describeRun = (outcome) => `${outcome.text}${LINE_BREAK}${outcome.errorText}`;

export const snapshotFiles = (root) => {
  const collectEntries = (directory) => readdirSync(join(root, directory)).flatMap((name) => {
    const child = join(directory, name);
    const status = lstatSync(join(root, child));
    if (status.isDirectory()) return collectEntries(child);
    return status.isFile() ? [[child, readFileSync(join(root, child))]] : [];
  });
  return Object.fromEntries(collectEntries(EMPTY_TEXT));
};

export const assertUnchanged = (root, previousFiles) => {
  const currentFiles = snapshotFiles(root);
  const filePaths = [...new Set([...Object.keys(previousFiles), ...Object.keys(currentFiles)])].sort();
  for (const filePath of filePaths) assert.ok(previousFiles[filePath] && currentFiles[filePath]?.equals(previousFiles[filePath]), filePath);
};

export const assertRefused = (root, { path, wording }) => {
  const previousFiles = snapshotFiles(root);
  for (const argumentList of REFUSAL_MODES) {
    const refusal = run(argumentList, root);
    assertUnchanged(root, previousFiles);
    assert.equal(refusal.code, EXIT_FAILURE, describeRun(refusal));
    assert.ok(refusal.errorText.includes(path), describeRun(refusal));
    assert.ok(refusal.errorText.includes(wording), describeRun(refusal));
  }
};

const swapMarker = (line, { begin, end }) => {
  if (line === begin) return end;
  return line === end ? begin : line;
};

export const repeatLine = (text, line) => text.replace(line, `${line}${LINE_BREAK}${line}`);

export const composeMarkerRefusals = ({ begin, end }) => [
  [MISSING_BEGIN, (text) => text.replace(`${begin}${LINE_BREAK}`, EMPTY_TEXT)],
  [REPEATED_BEGIN, (text) => repeatLine(text, begin)],
  [MISSING_END, (text) => text.replace(`${end}${LINE_BREAK}`, EMPTY_TEXT)],
  [REPEATED_END, (text) => repeatLine(text, end)],
  [REVERSED_MARKERS, (text) => text.split(LINE_BREAK).map((line) => swapMarker(line, { begin, end })).join(LINE_BREAK)],
];
