import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AGENTS_DIR,
  CHEAP_AGENTS_SYMLINK,
  EXPECTED_WORKFLOW_VERSION,
  WORKFLOW_STAMP,
  preflightCheapAgents,
  readBundledAgents,
  writeCheapAgents,
  formatResult,
  main,
} from './cheap-agents.mjs';
import { LENS_VERDICTS } from './review-roster.mjs';

import { agentsAccepted, CHEAP_AGENTS_CONFIG, surveyExecutorVehicle } from './cheap-agents-read.mjs';
import * as distributionFiles from './distribution-files/index.mjs';
import { ORCHESTRATION } from '../references/scripts/shared/index.mjs';

const toolsDirectory = dirname(fileURLToPath(import.meta.url));
const { fileLine } = distributionFiles;
const NO_COPY_MESSAGE = 'no copy kept';
const DERIVED_STEM = 'review-lens-opus-xhigh';
const DERIVED_FILE = `${DERIVED_STEM}.md`;
const DERIVED_MEMBER = 'review-lens:opus:xhigh';
const REVIEW_CONFIGURATION = Object.freeze({ 'plan-execution': Object.freeze({ review: Object.freeze([DERIVED_MEMBER]) }) });
const OWN_CHANNEL = '.claude/agents/<name>.local.md with a name: of its own';
const pipeStatus = Object.freeze({ isSymbolicLink: () => false, isFile: () => false, isDirectory: () => false, isFIFO: () => true });

const AUTHOR_FILE = 'author.md';
const EXECUTOR_FILE = 'executor.md';
const LENS_FILE = 'review-lens.md';
const SWEEP_FILE = 'mechanical-sweep.md';
const TRIAGE_FILE = 'gate-triage.md';
const CHANGELOG_FILE = 'changelog-skeleton.md';
const RESEARCH_FILE = 'doc-research.md';
const ELSEWHERE_FILE = 'elsewhere.md';
const PROJECT_PREFIX = 'cheap-agents-derived-';
const ENCODING = 'utf8';
const LINE_SEPARATOR = '\n';
const EARLIER_BODY = 'an earlier body\n';
const ELSEWHERE_BODY = 'x\n';
const OWN_RESEARCH_BODY = 'own\n';
const OWN_AUTHOR_BODY = 'own author\n';
const CUSTOM_BODY = 'custom\n';
const MALFORMED_CONFIGURATION = '{"plan-execution": {"review": "council",}}';
const FIRST_INDEX = 0;
const SINGLE_ROW = 1;
const STOP_EXIT = 1;
const LAST_INDEX = -1;
const PLACE = 'place';
const CURRENT = 'already-current';
const REDERIVE = 're-derive';
const WRITTEN = 'written';
const WOULD_BE_WRITTEN = 'would be written';
const DRY_RUNS = Object.freeze([true, false]);
const AGED_FILES = Object.freeze([SWEEP_FILE, EXECUTOR_FILE, LENS_FILE, DERIVED_FILE]);
const STOP_FILES = Object.freeze([TRIAGE_FILE, EXECUTOR_FILE, LENS_FILE, DERIVED_FILE]);
const LINK_KIND = 'symlink';
const DIRECTORY_KIND = 'directory';
const PIPE_KIND = 'fifo';
const UNREADABLE_KIND = 'unreadable';
const ACCESS_ERROR = 'EACCES';
const STOP_KINDS = Object.freeze([LINK_KIND, DIRECTORY_KIND, PIPE_KIND, UNREADABLE_KIND]);
const WRITER_FILES = Object.freeze(['cheap-agents.mjs', 'recommendations.mjs', 'apply-danger-check.mjs']);
const READ_CORE_FILE = 'cheap-agents-read.mjs';
const MODULE_SUFFIX = '.mjs';
const TEST_SUFFIX = '.test.mjs';
const DERIVED_STATE = 'derived';
const AGENT_STATE = 'agent';
const WOULD_PLACE = 'would place';
const CURRENT_LINE = 'already current';
const TRIAGE_STEM = 'gate-triage';
const UNUSABLE_STATE = 'unusable';
const DISTRIBUTION_SCRIPTS = 'distribution-files/scripts.mjs';
const APPLY_FLAG = '--apply';
const DRY_RUN_FLAG = '--dry-run';
const WORKING_DIRECTORY_FLAG = '--cwd';
const EMPTY_COUNT = 0;
const VERDICT_SEPARATOR = ' | ';
const HIDDEN_NOTE_PATTERN = /^hidden-mode note:/mu;
const WALK_AROUND_LINE = '- **When the artifact is a plan, walk around every check.** For every check bullet of each governing spec, name the invariant it proves and one state that walks around it; a named state is a finding with the replacement invariant, never an added case.';
const RULE_REVIEW_DUTIES = Object.freeze([
  Object.freeze(['first-level file', 'project rule', 'major', 'never a style preference']),
  Object.freeze(['first-level file', 'whole', 'effective rules files']),
  Object.freeze(['dependent file', 'unavoidable edit']),
]);
const FRONTMATTER_PATTERN = /^---\n[\s\S]*?\n---\n/u;
const PARAGRAPH_BREAK_PATTERN = /\n\s*\n|\n(?=- )/u;
const WHITESPACE_PATTERN = /\s+/gu;
const EMPHASIS_PATTERN = /\*\*/gu;
const EMPTY_TEXT = '';
const WORD_SEPARATOR = ' ';
const LENS_VERDICT_NAMES = Object.freeze(['ship', 'ship with nits', 'revise', 'rethink']);

const makeProject = (testContext, review = {}) => {
  const root = mkdtempSync(join(tmpdir(), PROJECT_PREFIX));
  testContext.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(dirname(join(root, ORCHESTRATION)), { recursive: true });
  writeFileSync(join(root, WORKFLOW_STAMP), `${EXPECTED_WORKFLOW_VERSION}${LINE_SEPARATOR}`);
  writeFileSync(join(root, ORCHESTRATION), JSON.stringify(review));
  return root;
};
const composeAgentsDirectory = (root) => join(root, AGENTS_DIR);
const composeAgentPath = (root, name) => join(composeAgentsDirectory(root), name);
const composeAgentEntry = (name) => `${AGENTS_DIR}/${name}`;
const composeElsewherePath = (root) => join(root, ELSEWHERE_FILE);
const runWriter = (root, dryRun) => writeCheapAgents({ cwd: root, dryRun });
const readAgentNames = (root) => readdirSync(composeAgentsDirectory(root)).sort();
const readAgentBody = (root, name) => readFileSync(composeAgentPath(root, name), ENCODING);
const createAgentsDirectory = (root) => mkdirSync(composeAgentsDirectory(root), { recursive: true });
const readToolBody = (name) => readFileSync(join(toolsDirectory, name), ENCODING);
const readBundledBody = (name) => readBundledAgents().find((item) => item.name === name).content;
const readReport = (root, dryRun) => formatResult(runWriter(root, dryRun));
const ageComponent = (root) => {
  runWriter(root, false);
  for (const name of AGED_FILES) writeFileSync(composeAgentPath(root, name), EARLIER_BODY);
  rmSync(composeAgentPath(root, TRIAGE_FILE));
};

const stopCases = Object.freeze(STOP_FILES.flatMap((name) => STOP_KINDS.flatMap((kind) => DRY_RUNS.map((dryRun) => Object.freeze({ name, kind, dryRun })))));
const placeStopTarget = ({ root, target, kind }) => {
  if (kind === LINK_KIND) symlinkSync(composeElsewherePath(root), target);
  else if (kind === DIRECTORY_KIND) mkdirSync(target);
  else writeFileSync(target, EARLIER_BODY);
};
const makeStopDependencies = ({ target, kind }) => {
  if (kind === PIPE_KIND) return { lstat: (path) => (path === target ? pipeStatus : lstatSync(path)) };
  if (kind === UNREADABLE_KIND) return { readFile: (path, ...options) => {
    if (path === target) throw Object.assign(new Error(`${ACCESS_ERROR}: permission denied, open '${path}'`), { code: ACCESS_ERROR });
    return readFileSync(path, ...options);
  } };
  return {};
};

describe('agents writer derived review lenses (spec:review-roster/S6)', () => {
  it('plans, previews and applies a configured derived lens through the ordinary placement path', (testContext) => {
    const root = makeProject(testContext, REVIEW_CONFIGURATION);
    const preview = runWriter(root, true);
    const derivedRows = preview.plan.filter((item) => item.name === DERIVED_FILE);
    assert.equal(derivedRows.length, SINGLE_ROW);
    assert.equal(derivedRows[FIRST_INDEX].action, PLACE);
    assert.match(formatResult(preview), /\.claude\/agents\/review-lens-opus-xhigh\.md: would place/u);
    assert.match(formatResult(preview), /^5 vehicles are Claude Code subagents with READ-ONLY tools/mu, 'the footer counts the listed plan, the derived lens included');
    assert.equal(existsSync(composeAgentPath(root, derivedRows[FIRST_INDEX].name)), false, 'preview writes nothing');

    const applied = runWriter(root, false);
    assert.equal(applied.wrote, true);
    assert.match(readAgentBody(root, derivedRows[FIRST_INDEX].name),
      /^---\nname: review-lens-opus-xhigh\ndescription:[\s\S]*\nmodel: opus\neffort: xhigh\ntools: Read, Grep, Glob\n---/u);
  });

  it('dedupes globally by stem, lets the derived form win, and writes a differing derived file with its derived body, no copy kept', (testContext) => {
    const root = makeProject(testContext, {
      'plan-authoring': { review: [DERIVED_STEM] },
      ...REVIEW_CONFIGURATION,
    });
    createAgentsDirectory(root);
    writeFileSync(composeAgentPath(root, DERIVED_FILE), CUSTOM_BODY);
    const applied = runWriter(root, false);
    const rows = applied.plan.filter((item) => item.name === DERIVED_FILE);
    assert.deepEqual(rows.map((row) => row.action), [REDERIVE]);
    assert.match(rows[FIRST_INDEX].content, /^---\nname: review-lens-opus-xhigh\n/u, 'the configured derived template wins the collision');
    assert.equal(readAgentBody(root, DERIVED_FILE), rows[FIRST_INDEX].content);
    assert.deepEqual(readAgentNames(root), applied.plan.map((item) => item.name).sort(), NO_COPY_MESSAGE);
  });

  it('an unreadable config is a STOP attributed to the agents writer, in a dry-run too', (testContext) => {
    const root = makeProject(testContext);
    writeFileSync(join(root, ORCHESTRATION), MALFORMED_CONFIGURATION);
    for (const dryRun of DRY_RUNS) {
      assert.throws(() => runWriter(root, dryRun), {
        code: CHEAP_AGENTS_CONFIG,
        message: /orchestration\.json.*malformed JSON.*the agents writer cannot read the configured review lenses — nothing is placed/u,
      });
    }
    assert.equal(existsSync(composeAgentsDirectory(root)), false, 'a config STOP places nothing');
  });

  it('keeps the config-free advisor preflight bundle-only when a derived file is absent', (testContext) => {
    const root = makeProject(testContext, REVIEW_CONFIGURATION);
    const advisor = preflightCheapAgents({ cwd: root });
    assert.equal(advisor.plan.length, readBundledAgents().length);
    assert.ok(!advisor.plan.some((item) => item.name === DERIVED_FILE));
  });
});

describe('agentsAccepted, the component and its acceptance (spec:carriers/S22)', () => {
  it('is true exactly when a kit agent path of the given file names holds a regular file, judged by lstat and never followed', (testContext) => {
    const root = makeProject(testContext);
    const names = [...new Set([...readBundledAgents().map(({ name }) => name), AUTHOR_FILE])];
    const answers = [agentsAccepted(root, names)];
    createAgentsDirectory(root);
    writeFileSync(composeAgentPath(root, AUTHOR_FILE), OWN_AUTHOR_BODY);
    answers.push(agentsAccepted(root, names), agentsAccepted(root, [AUTHOR_FILE]));
    mkdirSync(composeAgentPath(root, TRIAGE_FILE), { recursive: true });
    writeFileSync(composeElsewherePath(root), ELSEWHERE_BODY);
    symlinkSync(composeElsewherePath(root), composeAgentPath(root, EXECUTOR_FILE));
    writeFileSync(composeAgentPath(root, RESEARCH_FILE), OWN_RESEARCH_BODY);
    answers.push(agentsAccepted(root, names), agentsAccepted(root, [RESEARCH_FILE]), agentsAccepted(root, []));
    rmSync(composeAgentPath(root, TRIAGE_FILE), { recursive: true });
    writeFileSync(composeAgentPath(root, TRIAGE_FILE), ELSEWHERE_BODY);
    const { lstat: readPipeStatus } = makeStopDependencies({ target: composeAgentPath(root, TRIAGE_FILE), kind: PIPE_KIND });
    answers.push(agentsAccepted(root, names), agentsAccepted(root, [TRIAGE_STEM]), agentsAccepted(root, names, { lstat: readPipeStatus }));
    assert.deepEqual(answers, [false, false, false, false, true, false, true, false, false]);
  });

  it('is one export of the read core that the writer, the advisor and the danger check import, none restating it', () => {
    const missingImports = WRITER_FILES.filter((name) =>
      !/import\s*\{[^}]*\bagentsAccepted\b[^}]*\}\s*from\s*'\.\/cheap-agents(?:-read)?\.mjs'/u.test(readToolBody(name)));
    const declarations = readdirSync(toolsDirectory).filter((name) => name.endsWith(MODULE_SUFFIX) && !name.endsWith(TEST_SUFFIX))
      .filter((name) => /\b(?:const|function)\s+agentsAccepted\b/u.test(readToolBody(name)));
    assert.deepEqual([missingImports, declarations], [[], [READ_CORE_FILE]]);
  });
});

describe('the writer by cells over every kit template kind (spec:carriers/S23)', () => {
  it('places the absent, writes every differing kit file with its body, leaves the current, keeps no copy, and a second run writes nothing', (testContext) => {
    const root = makeProject(testContext, REVIEW_CONFIGURATION);
    const bodies = Object.fromEntries(runWriter(root, true).plan.map((item) => [item.name, item.content]));
    ageComponent(root);
    const actions = Object.fromEntries(runWriter(root, true).plan.map((item) => [item.name, item.action]));
    assert.deepEqual(actions, { [AUTHOR_FILE]: CURRENT, [CHANGELOG_FILE]: CURRENT, [EXECUTOR_FILE]: REDERIVE, [TRIAGE_FILE]: PLACE, [SWEEP_FILE]: REDERIVE, [LENS_FILE]: REDERIVE, [DERIVED_FILE]: REDERIVE });
    assert.equal(runWriter(root, false).wrote, true);
    assert.deepEqual(readAgentNames(root), Object.keys(bodies).sort(), NO_COPY_MESSAGE);
    for (const [name, body] of Object.entries(bodies)) assert.equal(readAgentBody(root, name), body, name);
    const writes = [];
    const repeatedWrite = writeCheapAgents({ cwd: root, dryRun: false }, { writeFile: (...argumentsList) => writes.push(argumentsList) });
    assert.deepEqual([repeatedWrite.wrote, writes, repeatedWrite.plan.every((item) => item.action === CURRENT)], [false, [], true]);
  });

  it('prints the hidden-mode note exactly on an apply that wrote over a component not accepted before it', (testContext) => {
    const root = makeProject(testContext);
    createAgentsDirectory(root);
    writeFileSync(composeAgentPath(root, RESEARCH_FILE), OWN_RESEARCH_BODY);
    const reports = [readReport(root, true), readReport(root, false)];
    rmSync(composeAgentPath(root, TRIAGE_FILE));
    reports.push(readReport(root, false), readReport(root, false));
    assert.deepEqual(reports.map((report) => HIDDEN_NOTE_PATTERN.test(report)), [false, true, false, false]);
  });
});

describe('the writer lines (spec:carriers/S24)', () => {
  for (const dryRun of DRY_RUNS) {
    it(`dry run ${dryRun}: fileLine lines for a differing file of each kind, place and already current unchanged, the fleet line as the kit writes them`, (testContext) => {
      const root = makeProject(testContext, REVIEW_CONFIGURATION);
      ageComponent(root);
      const readState = (name) => ([EXECUTOR_FILE, LENS_FILE].includes(name) ? DERIVED_STATE : AGENT_STATE);
      const report = readReport(root, dryRun);
      const readRow = (name) => report.split(LINE_SEPARATOR).find((line) => line.startsWith(`  - ${composeAgentEntry(name)}:`));
      for (const name of AGED_FILES) {
        assert.equal(readRow(name), `  - ${fileLine({ rel: composeAgentEntry(name), name, state: readState(name) }, dryRun ? undefined : WRITTEN, dryRun)}`, name);
      }
      assert.deepEqual([readRow(TRIAGE_FILE), readRow(CHANGELOG_FILE)], [`  - ${composeAgentEntry(TRIAGE_FILE)}: ${dryRun ? WOULD_PLACE : PLACE}`, `  - ${composeAgentEntry(CHANGELOG_FILE)}: ${CURRENT_LINE}`]);
      assert.match(report, /^5 vehicles\b[^\n]*\bREAD-ONLY tools\b[^\n]*\bNO shell\b[^\n]*\bas the kit writes them\b/mu);
      assert.match(report, /^author\b[^\n]*\bwrites? files\b[^\n]*\b(?:no shell|without (?:a )?shell)\b/imu);
      assert.match(report, /^executor\b[^\n]*\bone FULL-TOOL\b[^\n]*\bexecution\b[^\n]*\bwrite-capable routine slice\b/mu);
      assert.doesNotMatch(report.split(LINE_SEPARATOR).find((line) => /^executor\b/u.test(line)), /\bauthoring\b/u);
      assert.doesNotMatch(report, /\bcustomized\b|\bpreserved\b|delete the file|earlier body|\b(?:you|user) edited\b|hand edit/iu);
    });
  }

  it('the agent line ends with AGENT_CHANNEL of scripts.mjs, which the index does not re-export', () => {
    const relativePath = composeAgentEntry(TRIAGE_FILE);
    const composeLine = (tail) => `${relativePath}: differs from the body the kit writes for it — ${tail} with that body; a vehicle of your own goes in ${OWN_CHANNEL}`;
    const file = { rel: relativePath, name: TRIAGE_FILE, state: AGENT_STATE };
    const declared = readToolBody(DISTRIBUTION_SCRIPTS).includes(`export const AGENT_CHANNEL = '${OWN_CHANNEL}';`);
    assert.deepEqual([declared, 'AGENT_CHANNEL' in distributionFiles], [true, false]);
    assert.deepEqual([fileLine(file, WRITTEN, false), fileLine(file, undefined, true)], [composeLine(WRITTEN), composeLine(WOULD_BE_WRITTEN)]);
  });
});

describe('the STOPs (spec:carriers/S25)', () => {
  for (const { name, kind, dryRun } of stopCases) {
    it(`${name}, ${kind}, dry run ${dryRun}: stops naming the target, exit 1, nothing written`, (testContext) => {
      const root = makeProject(testContext, REVIEW_CONFIGURATION);
      const target = composeAgentPath(root, name);
      createAgentsDirectory(root);
      writeFileSync(composeElsewherePath(root), ELSEWHERE_BODY);
      placeStopTarget({ root, target, kind });
      const dependencies = makeStopDependencies({ target, kind });
      const errorCode = kind === UNREADABLE_KIND ? ACCESS_ERROR : CHEAP_AGENTS_SYMLINK;
      assert.throws(() => writeCheapAgents({ cwd: root, dryRun }, dependencies), { code: errorCode });
      const errors = [];
      const exit = main([dryRun ? DRY_RUN_FLAG : APPLY_FLAG, WORKING_DIRECTORY_FLAG, root], { ...dependencies, log: () => undefined, errlog: (line) => errors.push(line) });
      assert.deepEqual([exit, errors.some((line) => line.includes(composeAgentEntry(name)) || line.includes(target)), readAgentNames(root)], [STOP_EXIT, true, [name]]);
      assert.equal(readFileSync(composeElsewherePath(root), ENCODING), ELSEWHERE_BODY);
    });
  }

  it('a place target swapped for a link after the plan stops the apply by CHEAP_AGENTS_SYMLINK, nothing written through it, the earlier writes kept', (testContext) => {
    const root = makeProject(testContext);
    const [elsewhere, target] = [composeElsewherePath(root), composeAgentPath(root, TRIAGE_FILE)];
    writeFileSync(elsewhere, ELSEWHERE_BODY);
    const writtenPaths = [];
    const writeFile = (path, ...options) => {
      if (writtenPaths.length === EMPTY_COUNT) symlinkSync(elsewhere, target);
      writtenPaths.push(path);
      return writeFileSync(path, ...options);
    };
    assert.throws(() => writeCheapAgents({ cwd: root, dryRun: false }, { writeFile }), (error) => error.code === CHEAP_AGENTS_SYMLINK && error.message.includes(composeAgentEntry(TRIAGE_FILE)));
    assert.deepEqual([readFileSync(elsewhere, ENCODING), readAgentBody(root, CHANGELOG_FILE)], [ELSEWHERE_BODY, readBundledBody(CHANGELOG_FILE)]);
  });

  it('the read core keeps its answer: the executor survey reads a non-regular executor as unusable with the reason', (testContext) => {
    const root = makeProject(testContext);
    mkdirSync(composeAgentPath(root, EXECUTOR_FILE), { recursive: true });
    const survey = surveyExecutorVehicle(root);
    assert.deepEqual([survey.state, survey.reason.includes(composeAgentEntry(EXECUTOR_FILE))], [UNUSABLE_STATE, true]);
  });
});

describe('bundled review lens contract (spec:review-roster/S12)', () => {
  it('carries the walk-around line, additional wording and whole-file major-finding duties, stays read-only and ends with the closed verdict line', () => {
    const template = readBundledBody(LENS_FILE);
    assert.equal(template.split(WALK_AROUND_LINE).length - SINGLE_ROW, SINGLE_ROW);
    assert.match(template, /additional to the orchestrator's own review and to whatever configured backends ran; never a substitute for either/u);
    assert.match(template, /^tools: Read, Grep, Glob$/mu);
    assert.equal(template.trimEnd().split(LINE_SEPARATOR).at(LAST_INDEX), `Verdict: ${LENS_VERDICTS.join(VERDICT_SEPARATOR)}`);
    assert.deepEqual(LENS_VERDICTS, LENS_VERDICT_NAMES);
    const paragraphs = template.replace(FRONTMATTER_PATTERN, EMPTY_TEXT).split(PARAGRAPH_BREAK_PATTERN)
      .map((paragraph) => paragraph.replace(EMPHASIS_PATTERN, EMPTY_TEXT).replace(WHITESPACE_PATTERN, WORD_SEPARATOR).toLowerCase());
    const missingDuties = RULE_REVIEW_DUTIES.filter((duty) => !paragraphs.some((paragraph) => duty.every((phrase) => paragraph.includes(phrase))));
    assert.deepEqual(missingDuties, [], 'the review lens body carries the whole-file major-finding duties');
  });
});
