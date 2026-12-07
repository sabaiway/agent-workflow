import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { AGY_BRIDGE, AGY_MODEL_CONSTANT, AGY_READER_BEGIN, AGY_WRAPPERS, BIN_DIRECTORY, MANIFEST_FILE } from './agy-facts.mjs';
import { runCli } from './cli.mjs';
import { MIRROR_TEMPLATE_FILES, TEMPLATE_HARD_EXCLUDES, repositoryRoot } from './manifest.mjs';

export const KIT_DIRECTORY = 'agent-workflow-kit';
export const MEMORY_DIRECTORY = 'agent-workflow-memory';
export { BIN_DIRECTORY, MANIFEST_FILE } from './agy-facts.mjs';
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
export const STAGE_TABLE_PATH = `${KIT_TOOLS}/stage-render/stages.json`;
const PRUNE_FILE = 'payload-prune.mjs';
export const PRUNE_CANON = `${MEMORY_DIRECTORY}/${BIN_DIRECTORY}/${PRUNE_FILE}`;
export const PRUNE_COPY = `${KIT_TOOLS}/${PRUNE_FILE}`;
export const EXECUTABLE_MODE = 0o755;
export const PLAIN_MODE = 0o644;
export const EXECUTABLE_BITS = 0o111;
export const NO_PERMISSIONS = 0o000;
export const CHECK_FLAG = '--check';
export const FIXTURE_MODEL = 'Fixture Aurora (High)';
export const POSTURE_BEGIN = '# generated from capability.json posture by scripts/sync-mirrors.mjs; do not edit';
export const POSTURE_END = '# end of the generated posture defaults';
export const SKILL_FILE = 'SKILL.md';
export const TOOL_FILE = 'tool.mjs';
export const RUN_SCRIPT = `${BIN_DIRECTORY}/run.sh`;
export const EXTRA_TEMPLATE = 'local-extra.md';
export const DRIFTED_FACTS = 'drifted service facts\n';
export const STRAY_TEXT = 'stray\n';
export const JEV_SERVICE = 'jev';
export const SERVICE_FACTS_FAMILY = 'service-facts';
export const GATE_HOOK_LISTS_FAMILY = 'gate-hook-lists';
export const STAGE_GUARD_LOCATIONS_FAMILY = 'stage-guard-locations';
export const POSTURE_DEFAULTS_FAMILY = 'posture-defaults';
export const REFERENCE_SCRIPTS_FAMILY = 'reference-scripts';
export const TEMPLATES_FAMILY = 'templates';
export const PAYLOAD_PRUNE_FAMILY = 'payload-prune';
export const BRIDGE_FAMILY_PREFIX = 'bridge:';
export const composeFragmentFile = (service) => `${service}.json`;
export const composePostureRegionLines = (model) => [POSTURE_BEGIN, `${AGY_MODEL_CONSTANT}='${model}'`, POSTURE_END];
export const freezeTable = (rows) => Object.freeze(rows.map((row) => Object.freeze(row)));

// The suites' own copies, independent of the module's: an expected text never follows the code's constant.
export const LINE_BREAK = '\n';
export const TEXT_ENCODING = 'utf8';

const TEMP_PREFIX = 'sync-mirrors-';
const PASSED_VARIABLE = 'TYPESAFE_API_KEY';
const CODEX_SERVICE = 'codex';
const ANTIGRAVITY_SERVICE = 'antigravity';
const SERVICE_IDS = Object.freeze([CODEX_SERVICE, ANTIGRAVITY_SERVICE, JEV_SERVICE]);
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

// Each test's temporary root is removed when that test ends.
export const makeRoot = (testContext) => {
  const directory = mkdtempSync(join(tmpdir(), TEMP_PREFIX));
  testContext.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
};

const makeParentDirectory = (path) => mkdirSync(dirname(path), { recursive: true });
const composeHost = (service) => `${service}.example`;

const composeFacts = (services) => [
  "# generated from the kit's service fragments (agent-workflow-kit/tools/services/); do not edit",
  ...services.map((service) => `HOST=${composeHost(service)}`), `RUN_HOST=${composeHost(JEV_SERVICE)}`,
  ...services.filter((service) => service !== JEV_SERVICE)
    .map((service) => `WRITABLE_DIR=${WRITABLE_DIRECTORIES[service].env ?? ''}:${WRITABLE_DIRECTORIES[service].default}`),
  `PASSED_VARIABLE=${PASSED_VARIABLE}`, '',
].join(LINE_BREAK);

const seedServices = (root) => {
  const servicesDirectory = join(root, SERVICES_PATH);
  mkdirSync(servicesDirectory, { recursive: true });
  for (const service of SERVICE_IDS) {
    const isJev = service === JEV_SERVICE;
    writeFileSync(join(servicesDirectory, composeFragmentFile(service)), JSON.stringify({
      hosts: [composeHost(service)], writableDirs: isJev ? [] : [WRITABLE_DIRECTORIES[service]],
      excludedCommands: [], passedVariables: isJev ? [PASSED_VARIABLE] : [], billingVariables: [], runReachesHosts: isJev,
    }));
  }
};

const seedAgyWrappers = (base) => {
  for (const wrapper of AGY_WRAPPERS) {
    const lines = ['#!/bin/bash', ...composePostureRegionLines(FIXTURE_MODEL), AGY_READER_BEGIN, 'echo run', ''];
    writeFileSync(join(base, relative(AGY_BRIDGE, wrapper)), lines.join(LINE_BREAK), { mode: EXECUTABLE_MODE });
  }
};

const seedBridgeSide = (base, { bridge, services }) => {
  makeParentDirectory(join(base, RUN_SCRIPT));
  writeFileSync(join(base, SKILL_FILE), `# ${bridge}\n`);
  const posture = bridge === AGY_BRIDGE ? { posture: { model: FIXTURE_MODEL } } : {};
  writeFileSync(join(base, MANIFEST_FILE), `${JSON.stringify({ name: bridge, version: '1.0.0', services, ...posture })}\n`);
  writeFileSync(join(base, FACTS_FILE), composeFacts(services));
  writeFileSync(join(base, RUN_SCRIPT), '#!/bin/sh\necho run\n');
  chmodSync(join(base, RUN_SCRIPT), EXECUTABLE_MODE);
  if (bridge === AGY_BRIDGE) seedAgyWrappers(base);
};

const seedPackageSide = (root, { side, scripts, templates }) => {
  mkdirSync(join(root, scripts), { recursive: true });
  writeFileSync(join(root, scripts, TOOL_FILE), 'export const tool = 1;\n');
  for (const folder of TEMPLATE_FOLDERS) mkdirSync(join(root, templates, folder), { recursive: true });
  for (const template of MIRROR_TEMPLATE_FILES) writeFileSync(join(root, templates, template), `template ${template}\n`);
  for (const template of TEMPLATE_HARD_EXCLUDES) writeFileSync(join(root, templates, template), `${side} divergent ${template}\n`);
  writeFileSync(join(root, templates, EXTRA_TEMPLATE), `${side} extra outside the manifest\n`);
};

const copyFromRepository = (root, path) => {
  makeParentDirectory(join(root, path));
  copyFileSync(join(repositoryRoot, path), join(root, path));
};

// A tree every family plans as identical: the bridges, both package sides, the prune pair, and the gate
// hook, stage guard and stage table taken from this repository.
export const seedFamily = (root) => {
  copyFromRepository(root, GATE_HOOK_PATH);
  seedServices(root);
  for (const [bridge, services] of Object.entries(BRIDGE_SERVICES)) {
    for (const base of [join(root, bridge), join(root, KIT_BRIDGES, bridge)]) seedBridgeSide(base, { bridge, services });
  }
  seedPackageSide(root, { side: MEMORY_DIRECTORY, scripts: MEMORY_SCRIPTS, templates: MEMORY_TEMPLATES });
  seedPackageSide(root, { side: KIT_DIRECTORY, scripts: KIT_SCRIPTS, templates: KIT_TEMPLATES });
  for (const prune of [PRUNE_CANON, PRUNE_COPY]) {
    makeParentDirectory(join(root, prune));
    writeFileSync(join(root, prune), 'export const prunePayload = () => ({});\n');
    chmodSync(join(root, prune), PLAIN_MODE);
  }
  if (existsSync(join(repositoryRoot, STAGE_GUARD_PATH))) copyFromRepository(root, STAGE_GUARD_PATH);
  copyFromRepository(root, STAGE_TABLE_PATH);
};

export const run = (argumentList, root) => {
  const outputLines = [];
  const errorLines = [];
  const code = runCli([...argumentList, '--root', root], { log: (line) => outputLines.push(line), logError: (line) => errorLines.push(line) });
  return { code, outputLines, errorLines, text: outputLines.join(LINE_BREAK), errorText: errorLines.join(LINE_BREAK) };
};

export const describeRun = (outcome) => `${outcome.text}${LINE_BREAK}${outcome.errorText}`;

export const snapshotFiles = (root) => {
  const collectEntries = (directory) => readdirSync(join(root, directory)).flatMap((name) => {
    const child = join(directory, name);
    const status = lstatSync(join(root, child));
    if (status.isDirectory()) return collectEntries(child);
    return status.isFile() ? [[child, readFileSync(join(root, child))]] : [];
  });
  return Object.fromEntries(collectEntries(''));
};

const swapMarker = (line, { begin, end }) => {
  if (line === begin) return end;
  return line === end ? begin : line;
};

// The marker states a generated region refuses, as rewrites of the file's text.
export const composeMarkerRefusals = ({ begin, end }) => [
  ['zero begin lines', (text) => text.replace(`${begin}${LINE_BREAK}`, '')],
  ['two begin lines', (text) => text.replace(begin, `${begin}${LINE_BREAK}${begin}`)],
  ['zero end lines', (text) => text.replace(`${end}${LINE_BREAK}`, '')],
  ['two end lines', (text) => text.replace(end, `${end}${LINE_BREAK}${end}`)],
  ['end before begin', (text) => text.split(LINE_BREAK).map((line) => swapMarker(line, { begin, end })).join(LINE_BREAK)],
];
