import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { line as formatMountLine } from '../../agent-workflow-kit/tools/sandbox-masks-harness.test.mjs';
import { FAMILY_DIRS as packageDirectories } from '../release/version-sync.mjs';
import { judgeSealProbes, main as runSeal, planRestore, planSeal } from './package-seal.mjs';
import { EMPTY_TEXT, LINE_FEED, SPACE, SUCCESS_EXIT, TEXT_ENCODING } from './process-text/index.mjs';
import { makeTemporaryDirectory } from './repository-builders/index.mjs';

const FAILURE_EXIT = 1;
const USAGE_EXIT = 2;
const SEAL = 'seal';
const CHECK = 'check';
const RESTORE = 'restore';
const ERROR_METHOD = 'error';
const checkoutRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

const CHECKOUT_WITH_SPACE = '/checkout with space';
const ESCAPED_SPACE = '\\040';
const MOUNT_DEVICE = '8:1';
const MOUNT_ROOT = '/';
const UNRELATED_MOUNT = '/unrelated';
const LONGER_NAME = 'agent-workflow-kit-old';
const [memoryPoint, enginePoint, kitPoint, ...bridgePoints] = packageDirectories
  .map((directory) => join(CHECKOUT_WITH_SPACE, directory));

const USER_PROBE = 'user';
const ROOT_PROBE = 'root';
const COPY_PROBE = 'copy';
const PROBES = Object.freeze([USER_PROBE, ROOT_PROBE, COPY_PROBE]);
const PASSING_OUTCOMES = Object.freeze(['EROFS', 'EROFS', 'ok']);
const REPORTED_OUTCOMES = Object.freeze(['ok', 'EROFS', 'EACCES', 'ENOENT', 'signal SIGKILL', 'spawn ENOENT']);
const probeOutcomes = [...REPORTED_OUTCOMES, undefined];
const OUTCOME_TRIPLES = 343;
const FIRST_PACKAGE = '/checkout/package-one';
const SECOND_PACKAGE = '/checkout/package-two';

const SUPERUSER_COMMAND = 'sudo';
const BIND_COMMAND = Object.freeze([SUPERUSER_COMMAND, 'mount', '--bind']);
const READ_ONLY_COMMAND = Object.freeze([SUPERUSER_COMMAND, 'mount', '-o', 'remount,bind,ro']);
const UNMOUNT_COMMAND = Object.freeze([SUPERUSER_COMMAND, 'umount']);

const PACKAGE_FILE = 'file.txt';
const PACKAGE_FILE_TEXT = 'original';
const READ_ONLY_ANSWER = Object.freeze({ status: SUCCESS_EXIT, stdout: 'EROFS\n' });
const KILLED_ANSWER = Object.freeze({ status: null, signal: 'SIGKILL', stdout: 'EROFS\n' });
const RUNNER_ERROR = 'runner broke';
const BAD_ARGUMENT_LISTS = Object.freeze([Object.freeze([]), Object.freeze([SEAL, CHECK])]);

const ENTRY_FILE = 'package-seal.mjs';
const EXECUTABLE_OPTIONS = Object.freeze({ mode: 0o755 });
const SUCCEEDING_PROGRAM = '#!/bin/sh\nexit 0\n';
const FAILING_PROGRAM = '#!/bin/sh\necho "refused: $*" >&2\nexit 1\n';

const WORKFLOW_FOLDER = '.github/workflows';
const CI_WORKFLOW = 'ci.yml';
const PUBLISH_WORKFLOW = '_publish-one.yml';
const CI_TEST_JOB = 'test';
const PUBLISH_JOB = 'publish';
const WORKFLOW_DEPTH = 0;
const JOB_DEPTH = 2;
const JOB_KEY_DEPTH = 4;
const STEP_DEPTH = 6;
const STEP_KEY_DEPTH = 8;
const STEP_BODY_DEPTH = 10;
const EVENT_DEPTH = 2;
const EVENT_KEY_DEPTH = 4;
const BLOCK_TEXT = '|';
const LIST_ITEM = '- ';
const LIST_OPENING = '[';
const EVERY_LINE_FLAGS = 'gmu';
const LINE_FLAGS = 'mu';
const TRAILING_COMMENT = /(?:^|\s)#.*$/u;
const WHOLE_QUOTES = /^(['"])(.*)\1$/u;
const QUOTED_TEXT = '$2';
const FLOW_LIST_BRACKETS = /^\[|\]$/gu;
const FLOW_LIST_SEPARATOR = ',';

const SEALED_RUN = /package-seal\.mjs|suite-list|\bunit-tests\b|\bnode --test\b/u;
const NODE_TEST_COMMAND = 'node --test';
const SEAL_COMMAND = 'node scripts/testing/package-seal.mjs seal';
const CHECK_COMMAND = 'node scripts/testing/package-seal.mjs check';
const RESTORE_COMMAND = 'node scripts/testing/package-seal.mjs restore';
const CI_TEST_COMMAND = 'AW_LCOV_FILE="$RUNNER_TEMP/suite.lcov" node scripts/testing/suite-list/cli.mjs -- node agent-workflow-memory/references/scripts/run.mjs unit-tests';
const PUBLISHED_DIRECTORY = '${{ inputs.dir }}';
const WORKSPACE_DIRECTORY = '${{ github.workspace }}';
const KIT_TOOL_FOLDERS = Object.freeze([
  'manifest', 'services', 'project-rules', 'source-size', 'checker-verdict', 'coverage-declared', 'checker-block',
  'coverage-check', 'strict-configuration', 'git-process', 'ci-suite-row', 'ci-suite', 'release-scan', 'doc-parity',
  'advisor-skip', 'advisor-waits', 'agent-step', 'plan-structure', 'plan-approval', 'stage-render', 'stage-write-guard',
  'hook-writer', 'agent-model-report', 'memory-note-check', 'kit-lint-adopt', 'kit-lint-adopt/project', 'kit-lint-adopt/state',
  'kit-lint-adopt/run', 'script-gate', 'procedures', 'procedures/dispatch', 'procedures/review', 'procedures/execution',
  'procedures/session', 'procedures-canon', 'grounding', 'grounding/payload', 'grounding/facts', 'grounding/location',
  'grounding/destination', 'core-seeds', 'script-priors', 'script-priors/release-check', '*.test',
]);
const kitTestPaths = [
  'tools/*.test.mjs', ...KIT_TOOL_FOLDERS.map((folder) => `tools/${folder}/*.test.mjs`),
  "'references/scripts/**/*.test.mjs'", 'bin/*.test.mjs', 'test/*.test.mjs', 'bridges/*/bin/*.test.mjs',
];
const ENGINE_TEST_PATHS = Object.freeze(['test/*.test.mjs', "'references/**/*.test.mjs'", 'bin/*.test.mjs']);
const MEMORY_TEST_PATHS = Object.freeze([
  'scripts/*.test.mjs',
  'bin/*.test.mjs',
  "'references/scripts/**/*.test.mjs'",
  '../agent-workflow-kit/tools/script-priors/*.test.mjs',
  '../agent-workflow-kit/tools/script-priors/release-check/*.test.mjs',
]);

const WORKING_DIRECTORY_SETTING = 'working-directory';
const NODE_VERSION_SETTING = 'node-version';
const WORKFLOW_SETTINGS = Object.freeze(['defaults', 'env']);
const JOB_SETTINGS = Object.freeze(['if', 'continue-on-error', 'defaults', 'env']);
const EXPECTED_TRIGGERS = Object.freeze({
  events: Object.freeze(['pull_request', 'push']),
  pushSettings: Object.freeze(['branches']),
  branches: Object.freeze(['aw-ci/**', 'main']),
  pullRequestSettings: Object.freeze([]),
});

const UPLOAD_ACTION = 'actions/upload-artifact';
const ACTION_VERSION_SIGN = '@';

const buildSealPlan = (root) => packageDirectories.flatMap((directory) => {
  const point = join(root, directory);
  return [[...BIND_COMMAND, point, point], [...READ_ONLY_COMMAND, point]];
});
const buildUnmountPlan = (points) => points.map((point) => [...UNMOUNT_COMMAND, point]);
const buildMountTable = (points) => points.map((point, index) =>
  formatMountLine(index + 1, 0, MOUNT_DEVICE, MOUNT_ROOT, point.replaceAll(SPACE, ESCAPED_SPACE))).join(LINE_FEED);
const buildProbeResults = (directory, outcomes) => PROBES.flatMap((probe, index) =>
  outcomes[index] === undefined ? [] : [{ dir: directory, probe, outcome: outcomes[index] }]);
const findFailedProbes = (directory, outcomes) => PROBES
  .flatMap((probe, index) => outcomes[index] === PASSING_OUTCOMES[index] ? [] : [[directory, probe]]);
const assertFailures = (verdict, expectedProbes) => {
  assert.equal(verdict.ok, expectedProbes.length === 0);
  assert.equal(verdict.failures.length, expectedProbes.length);
  for (const [directory, probe] of expectedProbes) {
    const named = verdict.failures.filter((failure) => failure.includes(directory) && failure.includes(probe));
    assert.equal(named.length, 1, `one failure must name ${directory} and ${probe}`);
  }
};

const silenceErrors = (context) => context.mock.method(console, ERROR_METHOD, () => undefined);
const [firstPoint] = packageDirectories.map((directory) => join(checkoutRoot, directory));
const entryCases = [
  {
    title: 'hands its argument on and exits 0 without a word once every mount succeeds, where a lost argument answers usage',
    argumentsList: [SEAL], program: SUCCEEDING_PROGRAM, exitCode: SUCCESS_EXIT, isSilent: true, reported: EMPTY_TEXT,
  },
  {
    title: 'exits 1 on a refused mount and reports it on standard error, where a dropped exit code passes',
    argumentsList: [SEAL], program: FAILING_PROGRAM, exitCode: FAILURE_EXIT, isSilent: false,
    reported: `refused: mount --bind ${firstPoint} ${firstPoint}`,
  },
  {
    title: 'exits 2 on an unknown argument and starts no command, where one read as another starts the failing one or passes',
    argumentsList: ['unseal'], program: FAILING_PROGRAM, exitCode: USAGE_EXIT, isSilent: false, reported: 'usage: ',
  },
];

const restoreCases = [
  {
    title: 'undoes only the package mounts, last mounted first, not a mount whose name only starts like one',
    mounted: [CHECKOUT_WITH_SPACE, kitPoint, UNRELATED_MOUNT, memoryPoint, enginePoint,
      join(CHECKOUT_WITH_SPACE, LONGER_NAME), ...bridgePoints],
    unmounted: [...bridgePoints.toReversed(), enginePoint, memoryPoint, kitPoint],
  },
  {
    title: 'undoes a partial seal alone, not every package directory',
    mounted: [enginePoint, memoryPoint],
    unmounted: [memoryPoint, enginePoint],
  },
  {
    title: 'undoes a directory mounted twice both times, not once',
    mounted: [memoryPoint, memoryPoint],
    unmounted: [memoryPoint, memoryPoint],
  },
  {
    title: 'undoes nothing a second time, not the directories it knows',
    mounted: [CHECKOUT_WITH_SPACE, UNRELATED_MOUNT, join(CHECKOUT_WITH_SPACE, LONGER_NAME)],
    unmounted: [],
  },
];

const passingProbes = buildProbeResults(FIRST_PACKAGE, PASSING_OUTCOMES);
const twoPackageCases = [
  {
    title: 'names the package whose probe failed, not the one that passed',
    probes: [...passingProbes, ...buildProbeResults(SECOND_PACKAGE, ['EROFS', 'ENOENT', 'ok'])],
    failed: [[SECOND_PACKAGE, ROOT_PROBE]],
  },
  {
    title: 'refuses a probe answered twice instead of taking the first answer',
    probes: [...passingProbes, passingProbes[0], ...buildProbeResults(SECOND_PACKAGE, PASSING_OUTCOMES)],
    failed: [[FIRST_PACKAGE, USER_PROBE]],
  },
  {
    title: 'refuses a package no probe answered for instead of leaving it out',
    probes: passingProbes,
    failed: PROBES.map((probe) => [SECOND_PACKAGE, probe]),
  },
];

const readScalar = (text) => text.replace(TRAILING_COMMENT, EMPTY_TEXT).trim().replace(WHOLE_QUOTES, QUOTED_TEXT);
const readEntries = (text, depth) => {
  const keys = [...text.matchAll(new RegExp(`^ {${depth}}(?<quote>["']?)(?<name>[\\w-]+)\\k<quote>:(?<value>.*)$`, EVERY_LINE_FLAGS))];
  return Object.fromEntries(keys.map((key, index) => [key.groups.name, {
    value: readScalar(key.groups.value),
    body: text.slice(key.index + key[0].length + LINE_FEED.length, keys[index + 1]?.index),
  }]));
};
const readWorkflow = (file) =>
  readEntries(readFileSync(join(checkoutRoot, WORKFLOW_FOLDER, file), TEXT_ENCODING), WORKFLOW_DEPTH);
const readJobs = (workflow) => Object.fromEntries(Object.entries(readEntries(workflow.jobs.body, JOB_DEPTH))
  .map(([name, job]) => [name, readEntries(job.body, JOB_KEY_DEPTH)]));
const readSteps = (job) => job.steps.body.split(new RegExp(`^ {${STEP_DEPTH}}- `, LINE_FLAGS)).slice(1)
  .map((step) => readEntries(SPACE.repeat(STEP_KEY_DEPTH) + step, STEP_KEY_DEPTH));
const readList = ({ value, body }) => {
  if (value.startsWith(LIST_OPENING)) {
    return value.replace(FLOW_LIST_BRACKETS, EMPTY_TEXT).split(FLOW_LIST_SEPARATOR).map(readScalar);
  }
  return body.split(LINE_FEED).map((text) => text.trim()).filter((text) => text.startsWith(LIST_ITEM))
    .map((text) => readScalar(text.slice(LIST_ITEM.length)));
};
const readBlockText = (body) => {
  const margin = SPACE.repeat(STEP_BODY_DEPTH);
  const lines = body.split(LINE_FEED);
  const end = lines.findIndex((text) => text.trim() !== EMPTY_TEXT && !text.startsWith(margin));
  return lines.slice(0, end === -1 ? undefined : end).map((text) => text.slice(margin.length)).join(LINE_FEED).trimEnd();
};
const readRun = (step) => {
  if (step.run === undefined) return EMPTY_TEXT;
  return step.run.value === BLOCK_TEXT ? readBlockText(step.run.body) : step.run.value;
};
const listTestWords = (words) => [...NODE_TEST_COMMAND.split(SPACE), ...words].sort();
const readCommands = (step) => readRun(step).split(LINE_FEED).map((command) => {
  const words = command.trim().split(SPACE);
  return command.trim().startsWith(`${NODE_TEST_COMMAND} `) ? words.sort() : command;
});
const readSettings = (entries, names) => Object.fromEntries(names.map((name) => [name, entries[name]?.value]));
const readValues = (entries) => readSettings(entries, Object.keys(entries));

const unconditionalAtRoot = { if: undefined, 'continue-on-error': undefined, 'working-directory': WORKSPACE_DIRECTORY };
const ALWAYS_AT_ROOT = Object.freeze({ if: 'always()', 'working-directory': WORKSPACE_DIRECTORY });
const sealedWorkflowCases = [
  {
    title: 'ci.yml runs the listed suites through the kit command with the lcov, not by a bare node --test',
    file: CI_WORKFLOW,
    jobName: CI_TEST_JOB,
    testStep: {
      commands: [CI_TEST_COMMAND],
      settings: { if: undefined, 'continue-on-error': undefined, env: undefined, 'working-directory': undefined },
    },
  },
  {
    title: 'the publish job runs its own package lists, the kit list with the three folders of the CI suite',
    file: PUBLISH_WORKFLOW,
    jobName: PUBLISH_JOB,
    testStep: {
      commands: [
        'set -euo pipefail',
        `if [ "${PUBLISHED_DIRECTORY}" = "agent-workflow-kit" ]; then`,
        listTestWords(kitTestPaths),
        `elif [ "${PUBLISHED_DIRECTORY}" = "agent-workflow-engine" ]; then`,
        listTestWords(ENGINE_TEST_PATHS),
        'else',
        listTestWords(MEMORY_TEST_PATHS),
        'fi',
      ],
      settings: { 'working-directory': undefined },
    },
  },
];

const expectedUpload = {
  action: UPLOAD_ACTION,
  cells: ['24'],
  continueOnError: undefined,
  settings: {
    name: 'suite-lcov',
    path: '${{ runner.temp }}/suite.lcov',
    overwrite: 'true',
    'if-no-files-found': 'error',
  },
};
const readAction = (step) => step.uses?.value.split(ACTION_VERSION_SIGN)[0];
const readExpression = (setting) => setting?.value.replace(/^\$\{\{\s*|\s*\}\}$/gu, EMPTY_TEXT);
const readMatrixAxes = (job) => readEntries(readEntries(job.strategy.body, STEP_DEPTH).matrix.body, STEP_KEY_DEPTH);
const readUpload = (job, step) => ({
  action: readAction(step),
  cells: readList(readMatrixAxes(job)[NODE_VERSION_SETTING])
    .filter((version) => readExpression(step.if) === `matrix.node-version == '${version}'`),
  continueOnError: step['continue-on-error']?.value,
  settings: step.with === undefined ? undefined : readValues(readEntries(step.with.body, STEP_BODY_DEPTH)),
});

// spec:fixture-isolation/S7
describe('the seal and the restore cover exactly the package mounts', () => {
  it('plans one read-only bind mount over itself for each package directory, not a writable one', () => {
    assert.deepEqual(planSeal(CHECKOUT_WITH_SPACE), buildSealPlan(CHECKOUT_WITH_SPACE));
  });

  for (const { title, mounted, unmounted } of restoreCases) {
    it(`the restore ${title}`, () => {
      assert.deepEqual(planRestore(CHECKOUT_WITH_SPACE, buildMountTable(mounted)), buildUnmountPlan(unmounted));
    });
  }

  it('the seal command runs the plan over the checkout root, not over the caller\'s folder', () => {
    const calls = [];
    const runCommand = (command) => {
      calls.push(command);
      return { status: SUCCESS_EXIT };
    };
    assert.equal(runSeal([SEAL], runCommand), SUCCESS_EXIT);
    assert.deepEqual(calls, buildSealPlan(checkoutRoot));
  });

  it('the seal command stops at the first failed mount instead of going on', (context) => {
    silenceErrors(context);
    const [bindMount, readOnlyMount] = buildSealPlan(checkoutRoot);
    const calls = [];
    const failSecondCommand = (command) => {
      calls.push(command);
      return { status: calls.length === 1 ? SUCCESS_EXIT : FAILURE_EXIT };
    };
    assert.equal(runSeal([SEAL], failSecondCommand), FAILURE_EXIT);
    assert.deepEqual(calls, [bindMount, readOnlyMount]);
  });
});

// spec:fixture-isolation/S8
describe('the self-check accepts only proven read-only mounts and writable copies', () => {
  it('refuses every other triple of outcomes, a probe that did not run included, naming each failed probe', () => {
    const triples = probeOutcomes.flatMap((user) =>
      probeOutcomes.flatMap((root) => probeOutcomes.map((copy) => [user, root, copy])));
    assert.equal(triples.length, OUTCOME_TRIPLES);
    for (const outcomes of triples) {
      assertFailures(judgeSealProbes([FIRST_PACKAGE], buildProbeResults(FIRST_PACKAGE, outcomes)),
        findFailedProbes(FIRST_PACKAGE, outcomes));
    }
  });

  for (const { title, probes, failed } of twoPackageCases) {
    it(title, () => assertFailures(judgeSealProbes([FIRST_PACKAGE, SECOND_PACKAGE], probes), failed));
  }
});

describe('the seal command', () => {
  it('check probes each package directory under its root, names every failed probe, one killed after it answered among them, and leaves no file', (context) => {
    const root = makeTemporaryDirectory(context);
    const [missing, ...present] = packageDirectories;
    const [killed] = present;
    for (const directory of present) {
      mkdirSync(join(root, directory));
      writeFileSync(join(root, directory, PACKAGE_FILE), PACKAGE_FILE_TEXT);
    }
    const errors = silenceErrors(context);
    const calls = [];
    const answerProbe = (command) => {
      calls.push(command);
      return dirname(command.at(-1)) === join(root, killed) ? KILLED_ANSWER : READ_ONLY_ANSWER;
    };
    assert.equal(runSeal([CHECK], answerProbe, root), FAILURE_EXIT);
    assert.deepEqual(calls.map((command) => dirname(command.at(-1))),
      packageDirectories.map((directory) => join(root, directory)));
    const messages = errors.mock.calls.map((call) => call.arguments[0]);
    const failed = [
      [missing, USER_PROBE], [missing, COPY_PROBE], [killed, ROOT_PROBE],
      ...present.map((directory) => [directory, USER_PROBE]),
    ];
    assert.equal(messages.length, failed.length, messages.join(LINE_FEED));
    for (const [directory, probe] of failed) {
      const named = messages.filter((message) => message.includes(join(root, directory)) && message.includes(`${probe} expected`));
      assert.equal(named.length, 1, `${directory} ${probe}`);
    }
    for (const directory of present) assert.deepEqual(readdirSync(join(root, directory)), [PACKAGE_FILE]);
  });

  for (const { title, argumentsList, program, exitCode, isSilent, reported } of entryCases) {
    it(`the entry ${title}`, (context) => {
      const programDirectory = makeTemporaryDirectory(context);
      writeFileSync(join(programDirectory, SUPERUSER_COMMAND), program, EXECUTABLE_OPTIONS);
      // The stand-in is the only program in reach: a real sudo here would mount over the package directories.
      const { status, stdout, stderr } = spawnSync(process.execPath, [join(import.meta.dirname, ENTRY_FILE), ...argumentsList],
        { encoding: TEXT_ENCODING, env: { PATH: programDirectory } });
      assert.deepEqual({ status, stdout, isSilent: stderr === EMPTY_TEXT }, { status: exitCode, stdout: EMPTY_TEXT, isSilent });
      assert.ok(stderr.includes(reported), stderr);
    });
  }

  it('refuses a missing and a second argument and runs nothing', (context) => {
    silenceErrors(context);
    for (const argumentsList of BAD_ARGUMENT_LISTS) {
      assert.equal(runSeal(argumentsList, () => assert.fail('no run')), USAGE_EXIT, JSON.stringify(argumentsList));
    }
  });

  it('reports a runner that throws and exits 1 instead of ending in a stack trace', (context) => {
    const errors = silenceErrors(context);
    const throwError = () => { throw new Error(RUNNER_ERROR); };
    assert.equal(runSeal([SEAL], throwError), FAILURE_EXIT);
    assert.ok(errors.mock.calls.at(-1).arguments[0].includes(RUNNER_ERROR));
  });

  it('restore runs nothing over a root with no mount', (context) => {
    const root = makeTemporaryDirectory(context);
    assert.equal(runSeal([RESTORE], () => assert.fail('no mount to restore'), root), SUCCESS_EXIT);
  });
});

// spec:fixture-isolation/S9
describe('the test step stands between the seal, its self-check and the restore', () => {
  for (const { title, file, jobName, testStep } of sealedWorkflowCases) {
    it(title, () => {
      const steps = readSteps(readJobs(readWorkflow(file))[jobName]);
      const expectedSteps = [
        { commands: [SEAL_COMMAND], settings: unconditionalAtRoot },
        { commands: [CHECK_COMMAND], settings: unconditionalAtRoot },
        testStep,
        { commands: [RESTORE_COMMAND], settings: ALWAYS_AT_ROOT },
      ];
      const positions = steps.flatMap((step, position) => SEALED_RUN.test(readRun(step)) ? [position] : []);
      const foundSteps = positions.map((position, index) => ({
        distance: position - positions[0],
        commands: readCommands(steps[position]),
        settings: readSettings(steps[position], Object.keys(expectedSteps[index]?.settings ?? {})),
      }));
      assert.deepEqual(foundSteps, expectedSteps.map((step, distance) => ({ distance, ...step })));
    });
  }

  it('nothing above the test step of ci.yml skips it, softens it, moves it or sets its environment', () => {
    const workflow = readWorkflow(CI_WORKFLOW);
    assert.deepEqual(readSettings(workflow, WORKFLOW_SETTINGS), { defaults: undefined, env: undefined });
    assert.deepEqual(readSettings(readJobs(workflow)[CI_TEST_JOB], JOB_SETTINGS),
      { if: undefined, 'continue-on-error': undefined, defaults: undefined, env: undefined });
  });

  it('the publish job runs its steps in the package it publishes, not at the checkout root', () => {
    const { defaults } = readJobs(readWorkflow(PUBLISH_WORKFLOW))[PUBLISH_JOB];
    const { run } = readEntries(defaults.body, STEP_DEPTH);
    assert.equal(readEntries(run.body, STEP_KEY_DEPTH)[WORKING_DIRECTORY_SETTING].value, PUBLISHED_DIRECTORY);
  });
});

// spec:fixture-isolation/S10
describe('ci.yml answers for a candidate branch with one lcov', () => {
  it('runs on a push to main and to aw-ci/** alone and on every pull request, not on main alone', () => {
    const events = readEntries(readWorkflow(CI_WORKFLOW).on.body, EVENT_DEPTH);
    const push = readEntries(events.push.body, EVENT_KEY_DEPTH);
    assert.deepEqual({
      events: Object.keys(events).sort(),
      pushSettings: Object.keys(push),
      branches: readList(push.branches).sort(),
      pullRequestSettings: Object.keys(readEntries(events.pull_request.body, EVENT_KEY_DEPTH)),
    }, EXPECTED_TRIGGERS);
  });

  it('uploads the lcov once, from the Node 24 cell and after the restore, not from both cells, from the cells of a second axis or before it', () => {
    const jobs = readJobs(readWorkflow(CI_WORKFLOW));
    const steps = readSteps(jobs[CI_TEST_JOB]);
    assert.deepEqual(Object.keys(readMatrixAxes(jobs[CI_TEST_JOB])), [NODE_VERSION_SETTING]);
    const restorePosition = steps.findIndex((step) => readRun(step) === RESTORE_COMMAND);
    assert.deepEqual(steps.slice(restorePosition + 1).map((step) => readUpload(jobs[CI_TEST_JOB], step)), [expectedUpload]);
    const uploadingJobs = Object.entries(jobs).flatMap(([name, job]) =>
      readSteps(job).filter((step) => readAction(step)?.startsWith(UPLOAD_ACTION)).map(() => name));
    assert.deepEqual(uploadingJobs, [CI_TEST_JOB]);
  });
});
