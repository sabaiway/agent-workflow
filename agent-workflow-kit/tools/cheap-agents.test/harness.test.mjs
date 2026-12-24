import { lstatSync, mkdirSync, readFileSync, readdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { makeTemporaryDirectory } from '../../../scripts/testing/repository-builders/index.mjs';
import { ORCHESTRATION, VEHICLES } from '../../references/scripts/shared/index.mjs';
import { writeFixtureJson, writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { AGENTS_DIR, EXPECTED_WORKFLOW_VERSION, WORKFLOW_STAMP, writeCheapAgents } from '../cheap-agents.mjs';

const bundleDirectory = join(import.meta.dirname, '../../references/agents');

export const AUTHOR_FILE = 'author.md';
export const CHANGELOG_FILE = 'changelog-skeleton.md';
export const EXECUTOR_FILE = 'executor.md';
export const TRIAGE_FILE = 'gate-triage.md';
export const SWEEP_FILE = 'mechanical-sweep.md';
export const LENS_FILE = 'review-lens.md';
export const BUNDLED_FILES = Object.freeze([AUTHOR_FILE, CHANGELOG_FILE, EXECUTOR_FILE, TRIAGE_FILE, SWEEP_FILE, LENS_FILE]);
export const DERIVED_STEM = 'review-lens-sonnet-low';
export const DERIVED_FILE = `${DERIVED_STEM}.md`;
export const PLANNED_FILES = Object.freeze([...BUNDLED_FILES, DERIVED_FILE]);
export const DERIVED_ENTRY = '.claude/agents/review-lens-sonnet-low.md';
export const TRIAGE_ENTRY = '.claude/agents/gate-triage.md';
export const DERIVED_REVIEW = Object.freeze({ 'plan-execution': Object.freeze({ review: Object.freeze(['review-lens:sonnet:low']) }) });
export const OWN_FILE = 'doc-research.md';
export const OWN_BODY = 'a vehicle of the user\n';
export const EARLIER_BODY = 'an earlier body\n';
export const PLACE = 'place';
export const CURRENT = 'already-current';
export const REDERIVE = 're-derive';

export const mapActions = (plan) => plan.map(({ name, action }) => [name, action]);

const composeAgentEntry = (file) => `${AGENTS_DIR}/${file}`;
export const composeAgentPath = (root, file) => join(root, AGENTS_DIR, file);
export const readAgentBody = (root, file) => readFileSync(composeAgentPath(root, file), TEXT_ENCODING);
export const readAgentFiles = (root) => readdirSync(join(root, AGENTS_DIR)).sort();
export const readBundledBody = (file) => readFileSync(join(bundleDirectory, file), TEXT_ENCODING);
const BUNDLED_POSTURE = '\nmodel: opus\neffort: high\n';
const BUNDLED_NAME_LINE = '\nname: review-lens\n';
const DERIVED_POSTURE = Object.freeze({ model: 'sonnet', effort: 'low' });
export const composeDerivedBody = (file, { model, effort }) => readBundledBody(file).replace(BUNDLED_POSTURE, `\nmodel: ${model}\neffort: ${effort}\n`);
export const composeDerivedLensBody = () => composeDerivedBody(LENS_FILE, DERIVED_POSTURE)
  .replace(BUNDLED_NAME_LINE, `\nname: ${DERIVED_STEM}\n`);

export const makeProject = (context, { review = {}, vehicles } = {}) => {
  const root = makeTemporaryDirectory(context);
  writeFixtureText(root, { relativePath: WORKFLOW_STAMP, text: EXPECTED_WORKFLOW_VERSION });
  writeFixtureJson(root, { relativePath: ORCHESTRATION, document: review });
  if (vehicles !== undefined) writeFixtureJson(root, { relativePath: VEHICLES, document: vehicles });
  return root;
};
export const writeAgentFile = (root, { file, body }) => writeFixtureText(root, { relativePath: composeAgentEntry(file), text: body });
export const runWriter = (root, dryRun) => writeCheapAgents({ cwd: root, dryRun });

const CURRENT_FILES = Object.freeze([AUTHOR_FILE, CHANGELOG_FILE]);
const AGED_FILES = Object.freeze([EXECUTOR_FILE, SWEEP_FILE, LENS_FILE, DERIVED_FILE]);
export const ageComponent = (root) => {
  for (const file of CURRENT_FILES) writeAgentFile(root, { file, body: readBundledBody(file) });
  for (const file of AGED_FILES) writeAgentFile(root, { file, body: EARLIER_BODY });
};

export const FILE_KIND = 'a regular file';
export const LINK_KIND = 'a symlink';
export const DIRECTORY_KIND = 'a directory';
export const PIPE_KIND = 'a fifo';
export const UNREADABLE_KIND = 'an unreadable file';
export const ACCESS_DENIED = 'EACCES';
export const ELSEWHERE_FILE = 'elsewhere.md';
export const ELSEWHERE_BODY = 'a file the link points at\n';
export const placeEntry = (root, { file, kind }) => {
  const target = composeAgentPath(root, file);
  if (kind === DIRECTORY_KIND) return mkdirSync(target, { recursive: true });
  if (kind !== LINK_KIND) return writeAgentFile(root, { file, body: EARLIER_BODY });
  mkdirSync(join(root, AGENTS_DIR), { recursive: true });
  writeFixtureText(root, { relativePath: ELSEWHERE_FILE, text: ELSEWHERE_BODY });
  return symlinkSync(join(root, ELSEWHERE_FILE), target);
};

const pipeStatus = Object.freeze({ isSymbolicLink: () => false, isFile: () => false, isDirectory: () => false, isFIFO: () => true });
export const makeStopDependencies = ({ target, kind }) => {
  if (kind === PIPE_KIND) return { lstat: (path) => (path === target ? pipeStatus : lstatSync(path)) };
  if (kind !== UNREADABLE_KIND) return {};
  const readFile = (path, ...options) => {
    if (path === target) throw Object.assign(new Error(`${ACCESS_DENIED}: permission denied, open '${path}'`), { code: ACCESS_DENIED });
    return readFileSync(path, ...options);
  };
  return { readFile };
};
