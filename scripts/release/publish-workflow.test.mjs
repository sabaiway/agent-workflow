import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EMPTY_TEXT, LINE_FEED, SPACE, TEXT_ENCODING } from '../testing/process-text/index.mjs';

const WORKFLOW_FOLDER = '.github/workflows';
const KIT_WORKFLOW_FOLDER = 'agent-workflow-kit/.github/workflows';
const CI_WORKFLOW = '.github/workflows/ci.yml';
const PUBLISH_WORKFLOW = '.github/workflows/_publish-one.yml';
const KIT_PUBLISH_WORKFLOW = 'agent-workflow-kit/.github/workflows/publish.yml';
const WORKFLOW_FILE = /\.ya?ml$/u;
const CI_JOB = 'test';
const SUITE_JOBS = Object.freeze([
  Object.freeze({ workflow: CI_WORKFLOW, jobName: CI_JOB }),
  Object.freeze({ workflow: PUBLISH_WORKFLOW, jobName: 'publish' }),
]);
const WORKSPACE_DIRECTORY = '${{ github.workspace }}';
const DEFAULT_ROOT = '.';
const CHECKOUT_ROOTS = Object.freeze([DEFAULT_ROOT, './', WORKSPACE_DIRECTORY]);

const CI_TEST_STEP = 'Unit tests (tracked content)';
const SEAL_STEP = 'Seal package directories';
const PUBLISH_TEST_STEP = 'Test the package before publish';
const KIT_SCRIPTS_STEP = 'Test shipped enforcement scripts';
const TARGET_STEP = 'Show publish target';
const PACK_STEP = 'Pack the tarball once';
const JUDGE_STEP = 'Judge an already-published package by what it ships';
const DRY_RUN_STEP = 'Publish (dry run \u2014 pack-only, no OIDC exchange)';
const PUBLISH_STEP = 'Publish (OIDC trusted publishing)';
const RELEASE_STEP = 'Create or repair the GitHub Release (draft-first, immutable-safe)';

const COMMENT_SIGN = '#';
const WORD_GAP = /\s+/u;
const STEP_OPENING = /^ {6}- /u;
const STEP_BOUNDARY = /^(?= {6}- )/mu;
const TEXT_AFTER_STEP = /\n {0,6}\S[\s\S]*$/u;
const LINE_FLAGS = 'mu';
const EVERY_LINE_FLAGS = 'gmu';
const INDENT_LENGTH = 2;
const STEP_KEY_MARGIN = '        ';
const stepInputMargin = STEP_KEY_MARGIN + SPACE.repeat(INDENT_LENGTH);
const stepSettingPattern = new RegExp(String.raw`^${STEP_KEY_MARGIN}(?<quote>["']?)(?<name>[\w-]+)\k<quote>:[ ]*(?<value>.*)$`, EVERY_LINE_FLAGS);
const stepInputsPattern = new RegExp(String.raw`^${STEP_KEY_MARGIN}with:$(?:\n(?:${stepInputMargin}.*| *$))*`, LINE_FLAGS);
const stepRunPattern = new RegExp(String.raw`^${STEP_KEY_MARGIN}run:[ ]*(.*(?:\n(?: {9}.*)?)*)`, LINE_FLAGS);
const BLOCK_SIGN = /^[|>][-+]?/u;
const JOB_BOUNDARY = /^(?= {2}[\w-]+:\s*$)/mu;
const JOB_STEPS = /^ {4}steps:/mu;
const DEFAULT_DIRECTORY = /^ {8}working-directory:\s*(.+)$/mu;
const INSTALL_COMMAND = 'npm ci';
const CHECKOUT_ACTION = 'actions/checkout@';
const SETUP_NODE_ACTION = 'actions/setup-node@';
const nodeVersionPattern = new RegExp(`^${stepInputMargin}node-version:[ ]*(.*)$`, LINE_FLAGS);
const CELL_NODE_VERSION = '${{ matrix.node-version }}';
const wholeHistoryPattern = new RegExp(String.raw`^${stepInputMargin}fetch-depth: 0(?:\s+#.*)?$`, LINE_FLAGS);
const NODE_RELEASES = Object.freeze(['22', '24']);
const NODE_VERSIONS = /^ +node-version: \[([^\]]*)\]/mu;
const QUOTE = /['"]/gu;
const VERSION_SEPARATOR = '.';

const QUOTED_WORD = /^(['"])(?<text>.*)\1$/u;
const BRACE_CHOICES = /\{([^{}]*,[^{}]*)\}/u;
const CHOICE_SEPARATOR = ',';
const SCRIPT_TREE = 'references/scripts/';
const QUOTED_SCRIPT_SUITES = "'references/scripts/**/*.test.mjs'";
const FLAT_SCRIPT_SUITES = 'references/scripts/*.test.mjs';
const DEEP_SCRIPT_SUITES = Object.freeze(['references/scripts/*/*.test.mjs', 'references/scripts/**/*.test.mjs']);
const KIT_SCRIPT_SUITES = 'references/scripts/{,*/}*.test.mjs';
const TEST_PATH = /\.test\.mjs|\*/u;
const NODE_TEST = 'node --test';
const PACKAGE_CONDITION = /^(?:if|elif) \[ .* = "agent-workflow-(\w+)" \]; then$/u;
const OTHER_PACKAGE = 'else';
const OTHER_PACKAGE_NAME = 'memory';
const PUBLISHED_SCRIPT_SUITES = Object.freeze({
  kit: Object.freeze([QUOTED_SCRIPT_SUITES]),
  engine: Object.freeze([]),
  memory: Object.freeze([QUOTED_SCRIPT_SUITES]),
});

const GATES_FILE = 'docs/ai/gates.json';
const GATES_ABSENT = 'docs/ai/gates.json is machine-local and absent from this checkout';
const CI_GATE = 'unit-tests';
const LOCAL_GATE = 'local-suites';
const CI_GATE_COMMAND = 'node agent-workflow-kit/tools/ci-suite/cli.mjs --workflow ci.yml --artifact suite-lcov';
const COVERAGE_GATE_COMMAND = /^node (?:"[^"]*\/coverage-check\.mjs"|\S*\/coverage-check\.mjs) --check$/u;
const CONCURRENCY_OPTION = /^--test-concurrency=\d+$/u;
const LOCAL_GATE_WORDS = Object.freeze([
  'node',
  '--test',
  'agent-workflow-kit/tools/plan-approval/cli.test.mjs',
  'agent-workflow-kit/tools/robustness-literals.test.mjs',
  'scripts/check-ascii-letters.test.mjs',
  'scripts/release/publish-workflow.test.mjs',
]);

const DRAFT_EDIT_COMMAND = 'gh release edit';
const DRAFT_EDIT_OPTION = '--draft=false';
const UNDRAFT_CALL = 'undraft "$tag"';
const UNDRAFT_CALLS = Object.freeze([UNDRAFT_CALL, UNDRAFT_CALL]);
const LOOKUP_FUNCTION = 'draft_id';
const SETTLED_LOOKUP_FUNCTION = 'draft_id_settled';
const FUNCTION_END = '\n          }';
const JUDGE_ID = 'judge';
const JUDGE_CONDITION = "steps.target.outputs.already_published == 'yes'";
const JUDGE_SCRIPT_WORDS = Object.freeze(['node', 'scripts/release/shipped-change.mjs']);
const JUDGE_FLAGS = Object.freeze({
  '--root': '"$GITHUB_WORKSPACE"',
  '--dir': '"${{ inputs.dir }}"',
  '--to': '"$GITHUB_SHA"',
  '--packed': '"$RUNNER_TEMP/pack.json"',
  '--packument': '"$RUNNER_TEMP/packument.json"',
  '--github-output': '"$GITHUB_OUTPUT"',
});
const FLAG_PAIR_LENGTH = 2;
const CONTINUED_LINE = /\\\n\s*/gu;
const SHELL_WORD = /"[^"]*"|'[^']*'|\S+/gu;
const EXPRESSION_MARKS = /^\$\{\{\s*|\s*\}\}$/gu;
const PRINT_OPENING = 'echo ';
const STEP_END = 'exit 0';
const CONDITION_OPENING = 'if [';
const NO_OPERATION_MARKER = 'nothing to publish, nothing to repair';
const TARBALL_LOOKUP = 'dist.tarball';
const TAG_GUARD = 'refusing to move it';
const GIT_CALL_CASES = Object.freeze([
  Object.freeze({ title: 'compares nothing by git itself, the judge having answered', call: /\bgit\b[^\n]*\bdiff\b/u }),
  Object.freeze({ title: 'fetches no tag', call: /\bgit\b[^\n]*\bfetch\b|fetch --depth/u }),
]);

const READ_WORKFLOWS = Object.freeze([CI_WORKFLOW, PUBLISH_WORKFLOW, KIT_PUBLISH_WORKFLOW]);
const runBlockPattern = new RegExp(String.raw`^(${STEP_KEY_MARGIN}run:) \|$(?:\n(?: {10}.*| *$))*`, EVERY_LINE_FLAGS);
const RUN_KEY = '$1';
const COMMENT_LINE = /^ *#/u;
const TEXT_START = /\S/u;
const KEY_LINE = /^(?: {6}- |(?: {2})*)(?!uses: ["'])[\w-]+:(?: (?<value>.*))?$/u;
const PLAIN_ITEM_LINE = /^ *- (?!.*:(?:\s|$))(?<value>.*)$/u;
const FORM_VALUE = /^(?:(?:\[[^{:#]*\]|"[^"\\]*"|'[^']*')(?: +#.*)?|[^\s#[{&*!|>?"'].*)$/u;
const KEY_START = /[^ -]/u;
const KEY_END = ':';
const STEPS_LINE = '    steps:';
const SETUP_LINE = '      - uses: actions/setup-node@v5';
const SETUP_VERSION_LINE = '          node-version: ${{ matrix.node-version }}';
const LINE_AFTER_A_BLOCK = '      - name: Release scan (no AI attribution)';
const REFUSED_FORMS = Object.freeze([
  { passes: 'a quoted key', replaced: STEPS_LINE, refused: '    "steps":' },
  { passes: 'a list that holds a map with no colon', replaced: STEPS_LINE, refused: '    steps: [{}]' },
  { passes: 'a list that holds a map with no braces', replaced: STEPS_LINE, refused: '    steps: [uses: actions/upload-artifact@v7]' },
  { passes: 'a list only its comment closes, its map on the next line', replaced: STEPS_LINE, refused: '    steps: [ # ]', after: ['      uses: actions/upload-artifact@v7]'] },
  { passes: 'a value two spaces after its colon', replaced: SETUP_LINE, refused: '      - uses:  actions/setup-node@v5' },
  { passes: 'a value with no space after its colon', replaced: SETUP_VERSION_LINE, refused: '          node-version:${{ matrix.node-version }}' },
  { passes: 'a space before the colon', replaced: SETUP_LINE, before: [SETUP_LINE], refused: '        if : false' },
  { passes: 'two spaces after the dash of a step', replaced: SETUP_LINE, refused: '      -  uses: actions/setup-node@v5' },
  { passes: 'a step that opens with a comment', replaced: STEPS_LINE, before: [STEPS_LINE], refused: '      - # setup', after: ['        uses: actions/setup-node@v5'] },
  { passes: 'a step at another indent, its first key with no value', replaced: STEPS_LINE, before: [STEPS_LINE], refused: '    - env:', after: ['        NODE_ENV: test'] },
  { passes: 'an odd indent', replaced: SETUP_VERSION_LINE, refused: '         node-version: ${{ matrix.node-version }}' },
  { passes: 'a line that is no key and no item', replaced: SETUP_LINE, before: [SETUP_LINE], refused: '        ? os' },
  { passes: 'an item that opens an explicit key', replaced: STEPS_LINE, before: [STEPS_LINE], refused: '      - ? uses' },
  { passes: 'a comment that stands outside the step it is in', replaced: SETUP_LINE, before: [SETUP_LINE], refused: '      # setup', after: ['        if: false'] },
  { passes: 'a map in braces', replaced: SETUP_LINE, before: [SETUP_LINE], refused: '        env: { NODE_ENV: test }' },
  { passes: 'an anchor', replaced: SETUP_LINE, before: [SETUP_LINE], refused: '        env: &shared' },
  { passes: 'an alias', replaced: SETUP_LINE, before: [SETUP_LINE], refused: '        env: *shared' },
  { passes: 'a tag, or whatever follows a block', replaced: LINE_AFTER_A_BLOCK, refused: '        if: !!bool false', after: [LINE_AFTER_A_BLOCK] },
  { passes: 'a block under a key other than run', replaced: SETUP_LINE, before: [SETUP_LINE], refused: '        if: |' },
  { passes: 'a run block at another indent', replaced: SETUP_VERSION_LINE, refused: '          run: |' },
  { passes: 'a run block with a sign after its bar', replaced: SETUP_LINE, before: [SETUP_LINE], refused: '        run: |-' },
  { passes: 'a folded run', replaced: '        run: npm ci', refused: '        run: >' },
  { passes: 'a quoted action', replaced: SETUP_LINE, before: [SETUP_LINE], refused: '      - uses: "actions/setup-node@v5"' },
  { passes: 'an action in single quotes', replaced: SETUP_LINE, before: [SETUP_LINE], refused: "      - uses: 'actions/setup-node@v5'" },
  { passes: 'a tab after the colon of a step', replaced: STEPS_LINE, before: [STEPS_LINE], refused: '      - uses:\tactions/setup-node@v5' },
  { passes: 'a key two levels under its parent, or one under a comment that hides it', replaced: '  pull_request:', before: ['  pull_request:', '      # labels'], refused: '      types: [labeled]' },
  { passes: 'a quote closed on a later line', replaced: SETUP_LINE, before: [SETUP_LINE], refused: '        name: "setup', after: ['        if: false"'] },
  { passes: 'an escaped quote for the closing one', replaced: SETUP_LINE, before: [SETUP_LINE], refused: '        name: "setup\\"', after: ['        if: false"'] },
  { passes: 'a single quote closed on a later line', replaced: SETUP_LINE, before: [SETUP_LINE], refused: "        name: 'setup", after: ["        if: false'"] },
  { passes: 'text after a closed quote', replaced: SETUP_LINE, before: [SETUP_LINE], refused: "        name: 'setup ''one", after: ["        if: false'"] },
  { passes: 'an item under a key that has a value', replaced: SETUP_VERSION_LINE, before: [SETUP_VERSION_LINE], refused: '            - 26' },
]);

const checkoutRoot = fileURLToPath(new URL('../..', import.meta.url));
const readText = (path) => readFileSync(join(checkoutRoot, path), TEXT_ENCODING);
const publishWorkflow = readText(PUBLISH_WORKFLOW);
const gatesSkipReason = !existsSync(join(checkoutRoot, GATES_FILE)) && GATES_ABSENT;
const readGates = () => JSON.parse(readText(GATES_FILE)).gates;

const readSteps = (text) => text.split(STEP_BOUNDARY).slice(1).map((part) => {
  const step = part.replace(TEXT_AFTER_STEP, EMPTY_TEXT).replace(STEP_OPENING, STEP_KEY_MARGIN);
  const run = stepRunPattern.exec(step)?.[1] ?? EMPTY_TEXT;
  return {
    text: step,
    settings: Object.fromEntries([...step.matchAll(stepSettingPattern)].map(({ groups: { name, value } }) => [name, value])),
    commands: run.replace(BLOCK_SIGN, EMPTY_TEXT).split(LINE_FEED).map((line) => line.trim())
      .filter((line) => line !== EMPTY_TEXT && !line.startsWith(COMMENT_SIGN)),
  };
});
const readStepInputs = (text) => stepInputsPattern.exec(text)?.[0] ?? EMPTY_TEXT;
const findStep = (text, name) => {
  const named = readSteps(text).filter((step) => step.settings.name === name);
  assert.equal(named.length, 1, `exactly one step "${name}"`);
  return named[0];
};
const readJob = (text, jobName) => {
  const job = text.split(JOB_BOUNDARY).find((part) => part.startsWith(`  ${jobName}:`));
  assert.notEqual(job, undefined, `the job ${jobName} is missing`);
  return job;
};
const readFunction = (name) => {
  const start = publishWorkflow.indexOf(`${name}() {`);
  assert.notEqual(start, -1, `${name}() is missing from the workflow`);
  const end = publishWorkflow.indexOf(FUNCTION_END, start);
  assert.notEqual(end, -1, `${name}() has no closing brace at the expected indent`);
  return publishWorkflow.slice(start, end);
};

const expandBraces = (word) => {
  const group = BRACE_CHOICES.exec(word);
  if (!group) return [word];
  const before = word.slice(0, group.index);
  const after = word.slice(group.index + group[0].length);
  return group[1].split(CHOICE_SEPARATOR).flatMap((choice) => expandBraces(before + choice + after));
};
const expandWord = (word) => {
  const quoted = QUOTED_WORD.exec(word);
  return quoted ? [quoted.groups.text] : expandBraces(word);
};
const readWords = (lines) => lines.filter((line) => !line.trim().startsWith(COMMENT_SIGN))
  .join(SPACE).split(WORD_GAP).filter(Boolean);
const findScriptTreeWords = (commands) =>
  readWords(commands).filter((word) => expandWord(word).some((glob) => glob.startsWith(SCRIPT_TREE)));
const leavesModuleFoldersOut = (word) => {
  const globs = expandWord(word);
  return globs.some((glob) => glob.endsWith(FLAT_SCRIPT_SUITES)
    && !DEEP_SCRIPT_SUITES.some((deep) => globs.includes(glob.slice(0, -FLAT_SCRIPT_SUITES.length) + deep)));
};
const readTestedPackage = (condition) => {
  if (condition === OTHER_PACKAGE) return OTHER_PACKAGE_NAME;
  return PACKAGE_CONDITION.exec(condition)?.[1] ?? condition;
};

const isKeyOrItem = (line) => {
  const { groups } = KEY_LINE.exec(line) ?? PLAIN_ITEM_LINE.exec(line) ?? {};
  return groups !== undefined && (groups.value === undefined || FORM_VALUE.test(groups.value));
};
const isInPlace = (line, lineBefore) => line.search(TEXT_START) <= lineBefore.search(KEY_START) + INDENT_LENGTH
  && (!PLAIN_ITEM_LINE.test(line) || lineBefore.endsWith(KEY_END) || PLAIN_ITEM_LINE.test(lineBefore));
const listLinesOutsideForm = (text) => {
  const lines = text.replace(runBlockPattern, RUN_KEY).split(LINE_FEED).filter((line) => line.trim() !== EMPTY_TEXT);
  return lines.filter((line, position) => {
    if (!COMMENT_LINE.test(line)) return !isKeyOrItem(line) || !isInPlace(line, lines.slice(0, position).findLast((candidate) => !COMMENT_LINE.test(candidate)) ?? EMPTY_TEXT);
    const nextLine = lines.slice(position).find((candidate) => !COMMENT_LINE.test(candidate));
    return line.search(TEXT_START) !== nextLine?.search(TEXT_START);
  });
};

describe('every workflow the readers of the suites read is written in the one form they read', () => {
  for (const workflow of READ_WORKFLOWS) {
    it(`${workflow} holds no line outside the form, which a reader would pass over in silence`, () => {
      assert.deepEqual({ workflow, refusedLines: listLinesOutsideForm(readText(workflow)) }, { workflow, refusedLines: [] });
    });
  }

  for (const { passes, replaced, refused, before = [], after = [] } of REFUSED_FORMS) {
    it(`the form refuses "${refused.trim()}", against a form that passes ${passes}`, () => {
      const written = readText(CI_WORKFLOW);
      const rewritten = written.replace(replaced, [...before, refused, ...after].join(LINE_FEED));
      assert.notEqual(rewritten, written);
      assert.deepEqual(listLinesOutsideForm(rewritten), [refused]);
    });
  }
});

describe('a draft release is published by its id, never by its tag, by which gh does not find it', () => {
  it('no gh release edit of a tag takes the draft mark away', () => {
    assert.deepEqual(publishWorkflow.split(LINE_FEED)
      .filter((line) => line.includes(DRAFT_EDIT_COMMAND) && line.includes(DRAFT_EDIT_OPTION)), []);
  });

  it('the helper finds the draft by its tag name and patches the release it found', () => {
    assert.match(publishWorkflow, /undraft\(\)\s*\{/u);
    assert.match(publishWorkflow, /draft_id\(\)\s*\{/u);
    assert.match(publishWorkflow, /select\(\.tag_name == \\"\$1\\" and \.draft\)/u);
    assert.match(publishWorkflow, /-X PATCH -F draft=false/u);
  });

  it('the path that creates a draft and the path that completes a stranded one both call the helper', () => {
    const calls = publishWorkflow.split(LINE_FEED).map((line) => line.trim().slice(0, UNDRAFT_CALL.length))
      .filter((line) => line === UNDRAFT_CALL);
    assert.deepEqual(calls, UNDRAFT_CALLS);
  });

  it('the helper names a draft it does not find instead of ending in silence', () => {
    assert.match(publishWorkflow, /::error::no DRAFT release found for tag/u);
  });

  it('the lookup after a creation retries, since the list of releases answers late, and waits only between attempts', () => {
    const settledLookup = readFunction(SETTLED_LOOKUP_FUNCTION);
    assert.match(settledLookup, /for _attempt in 1 2 3 4 5; do/u);
    assert.match(settledLookup, /\[ "\$_attempt" = 5 \] \|\| sleep 3/u);
    assert.match(publishWorkflow, /id="\$\(draft_id_settled "\$1"\)"/u);
  });

  it('the probe for a stranded draft reads once, since finding none is its normal answer', () => {
    assert.match(publishWorkflow, /existing_draft="\$\(draft_id "\$tag"\)"/u);
    assert.doesNotMatch(readFunction(LOOKUP_FUNCTION), /\bfor\b|\bsleep\b|\bwhile\b/u);
  });
});

// spec:script-family/S10
describe('CI, the gates of this repository and the publish job run every suite of the script family', () => {
  for (const { workflow, jobName } of SUITE_JOBS) {
    it(`${workflow} installs the root dependencies before the seal, with no condition and at the checkout root`, () => {
      const job = readJob(readText(workflow), jobName);
      const steps = readSteps(job);
      const sealPosition = steps.findIndex((step) => step.settings.name === SEAL_STEP);
      const installations = steps.slice(0, Math.max(sealPosition, 0))
        .filter(({ commands }) => commands.join(LINE_FEED).replace(QUOTE, EMPTY_TEXT) === INSTALL_COMMAND);
      assert.equal(installations.length, 1, `one step runs ${INSTALL_COMMAND} before ${SEAL_STEP}`);
      const [{ settings }] = installations;
      assert.equal(settings.if, undefined);
      const [jobDefaults] = job.split(JOB_STEPS);
      const directory = settings['working-directory'] ?? DEFAULT_DIRECTORY.exec(jobDefaults)?.[1] ?? DEFAULT_ROOT;
      assert.ok(CHECKOUT_ROOTS.includes(directory), directory);
    });

    it(`${workflow} checks out the whole history, which the suites read by git show, not the last commit alone`, () => {
      const checkouts = readSteps(readText(workflow)).filter((step) => step.settings.uses?.startsWith(CHECKOUT_ACTION));
      assert.notEqual(checkouts.length, 0);
      assert.deepEqual(checkouts.filter((step) => !wholeHistoryPattern.test(readStepInputs(step.text))), []);
    });
  }

  it('the CI test step runs on Node 22 and on Node 24, not on one of them or on a version its one setup step fixes, and names no test path', () => {
    const job = readJob(readText(CI_WORKFLOW), CI_JOB);
    const versions = NODE_VERSIONS.exec(job)?.[1].replace(QUOTE, EMPTY_TEXT).split(CHOICE_SEPARATOR) ?? [];
    assert.deepEqual(versions.map((version) => version.trim().split(VERSION_SEPARATOR)[0]), NODE_RELEASES);
    const steps = readSteps(job);
    const testPosition = steps.findIndex((step) => step.settings.name === CI_TEST_STEP);
    const setups = steps.flatMap(({ text, settings }, position) => (settings.uses?.startsWith(SETUP_NODE_ACTION)
      ? [{ condition: settings.if, version: nodeVersionPattern.exec(readStepInputs(text))?.[1], isBeforeTests: position < testPosition }] : []));
    assert.deepEqual(setups, [{ condition: undefined, version: CELL_NODE_VERSION, isBeforeTests: true }]);
    const { commands } = findStep(job, CI_TEST_STEP);
    assert.notEqual(commands.length, 0);
    assert.deepEqual(readWords(commands).filter((word) => TEST_PATH.test(word)), []);
  });

  it('the unit-tests gate asks CI for its answer directly before the coverage checker, running no suite here', { skip: gatesSkipReason }, () => {
    const gates = readGates();
    const position = gates.findIndex((gate) => gate.id === CI_GATE);
    const { cmd: command, lcovProducer } = gates[position] ?? {};
    assert.deepEqual({ command, lcovProducer }, { command: CI_GATE_COMMAND, lcovProducer: true });
    assert.match(gates[position + 1]?.cmd ?? EMPTY_TEXT, COVERAGE_GATE_COMMAND);
  });

  it('the gate local-suites runs exactly the four suites that judge less in CI, before CI is asked', { skip: gatesSkipReason }, () => {
    const gates = readGates();
    const gatesBeforeCi = gates.slice(0, Math.max(gates.findIndex((gate) => gate.id === CI_GATE), 0));
    const localGates = gatesBeforeCi.filter((gate) => gate.id === LOCAL_GATE).map(({ cmd: command, lcovProducer }) => {
      const [program, option, ...suites] = command.split(WORD_GAP).filter((word) => !CONCURRENCY_OPTION.test(word));
      return { words: [program, option, ...suites.sort()], lcovProducer };
    });
    assert.deepEqual(localGates, [{ words: LOCAL_GATE_WORDS, lcovProducer: undefined }]);
  });

  it('the publish test step runs the script tree of the kit and of memory by one quoted recursive glob, not a flat one', () => {
    const { commands } = findStep(publishWorkflow, PUBLISH_TEST_STEP);
    const testCommands = Object.fromEntries(commands.flatMap((command, index) =>
      command.startsWith(NODE_TEST) ? [[readTestedPackage(commands[index - 1]), findScriptTreeWords([command])]] : []));
    assert.deepEqual(testCommands, PUBLISHED_SCRIPT_SUITES);
  });

  it('no workflow runs only the top level of a script tree', () => {
    const workflows = [WORKFLOW_FOLDER, KIT_WORKFLOW_FOLDER].flatMap((folder) =>
      readdirSync(join(checkoutRoot, folder)).filter((name) => WORKFLOW_FILE.test(name)).map((name) => join(folder, name)));
    assert.deepEqual(workflows.flatMap((workflow) => readWords(readText(workflow).split(LINE_FEED))
      .filter(leavesModuleFoldersOut).map((word) => `${workflow}: ${word}`)), []);
    const { commands } = findStep(readText(KIT_PUBLISH_WORKFLOW), KIT_SCRIPTS_STEP);
    assert.deepEqual(findScriptTreeWords(commands), [KIT_SCRIPT_SUITES]);
  });
});

// spec:shipped-change/S5
describe('the workflow judges what an already-published package ships before publishing', () => {
  it('the judge runs at the checkout root for a published version alone, and its failure stops the job', () => {
    const { settings } = findStep(publishWorkflow, JUDGE_STEP);
    assert.equal(settings.id, JUDGE_ID);
    assert.equal(settings['working-directory'], WORKSPACE_DIRECTORY);
    assert.equal(settings.if.replace(EXPRESSION_MARKS, EMPTY_TEXT), JUDGE_CONDITION);
    assert.equal(settings['continue-on-error'], undefined);
  });

  for (const publishStep of [DRY_RUN_STEP, PUBLISH_STEP]) {
    it(`the judge stands after the pack and before "${publishStep}"`, () => {
      const expectedOrder = [PACK_STEP, JUDGE_STEP, publishStep];
      const names = readSteps(publishWorkflow).map((step) => step.settings.name);
      assert.deepEqual(names.filter((name) => expectedOrder.includes(name)), expectedOrder);
    });
  }

  it('the judge is one call of the script with its six flags, each value quoted', () => {
    const { commands } = findStep(publishWorkflow, JUDGE_STEP);
    const calls = commands.join(LINE_FEED).replace(CONTINUED_LINE, SPACE).split(LINE_FEED);
    assert.equal(calls.length, 1);
    const [program, script, ...flagWords] = calls[0].match(SHELL_WORD);
    assert.deepEqual([program, script], JUDGE_SCRIPT_WORDS);
    assert.equal(flagWords.length, Object.entries(JUDGE_FLAGS).flat().length);
    assert.deepEqual(Object.fromEntries(flagWords.flatMap((word, index) =>
      index % FLAG_PAIR_LENGTH === 0 ? [[word, flagWords[index + 1]]] : [])), JUDGE_FLAGS);
  });

  it('the pack keeps its JSON record and takes the file name from the script alone', () => {
    const script = findStep(publishWorkflow, PACK_STEP).commands.join(LINE_FEED);
    assert.match(script, />\s*"\$RUNNER_TEMP\/pack\.json"/u);
    assert.match(script, /node\s+"?(?:\$GITHUB_WORKSPACE\/)?scripts\/release\/shipped-change\.mjs"?\s+--filename\s+"\$RUNNER_TEMP\/pack\.json"/u);
    assert.doesNotMatch(script, /JSON\.parse|d\[0\]\.filename/u);
  });

  it('the target step writes the packument file the judge reads', () => {
    assert.match(findStep(publishWorkflow, TARGET_STEP).commands.join(LINE_FEED),
      /(?:-o|>)\s*"\$RUNNER_TEMP\/packument\.json"/u);
  });
});

// spec:shipped-change/S6
describe('the Release step takes the judge\'s no-op before the repair and the tag guard', () => {
  const { commands } = findStep(publishWorkflow, RELEASE_STEP);
  const script = commands.join(LINE_FEED);
  const markerPosition = commands.findIndex((command) => command.startsWith(PRINT_OPENING) && command.includes(NO_OPERATION_MARKER));

  it('the no-op is printed and ends the step at once, not left in a comment', () => {
    assert.notEqual(markerPosition, -1);
    assert.equal(commands[markerPosition + 1], STEP_END);
  });

  it('the nearest condition above the no-op reads the judge\'s answer', () => {
    const condition = commands.slice(0, Math.max(markerPosition, 0)).findLast((command) => command.startsWith(CONDITION_OPENING));
    assert.match(condition ?? EMPTY_TEXT, /^if \[\s*"\$\{\{\s*steps\.judge\.outputs\.noop\s*\}\}"\s*=\s*"yes"\s*\];\s*then$/u);
  });

  it('the no-op stands before the tarball lookup, and that before the tag guard', () => {
    const expectedOrder = [NO_OPERATION_MARKER, TARBALL_LOOKUP, TAG_GUARD];
    const positions = expectedOrder.map((text) => script.indexOf(text));
    assert.equal(positions.includes(-1), false);
    assert.deepEqual(positions, positions.toSorted((left, right) => left - right));
  });

  for (const { title, call } of GIT_CALL_CASES) {
    it(`the Release step ${title}`, () => assert.doesNotMatch(script, call));
  }
});
