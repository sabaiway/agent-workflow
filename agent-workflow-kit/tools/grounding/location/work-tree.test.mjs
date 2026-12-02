import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { GIT_DIR, GITIGNORE } from '../../../references/scripts/shared/index.mjs';
import {
  AUTONOMY_FLAG, CONSTRAINTS_FLAG, CREATE_ONLY_FLAG, EMPTY, EXTRA_FLAG, EXTRA_PATH, FACT_TEXT, FAILED_CODE,
  IGNORED_PATH, LINE_END, MISSING_CODE, NO_REPOSITORY, OUT_FLAG, PERMISSION_CODE, PLAN_FLAG, PLAN_PATH, RULES_FLAG,
  SIGNAL, SUCCESS, TEXT_ENCODING, TOP_PROBE, WORK_TREE, addEnvironment, assertFactsStop, assertReadStop, buildPathContext,
  buildProject, causes, cleanupHeading, composeFailingResolver, composeGitStub, composePassThrough,
  constraintsSection, findGitDirectory, gitSentinels, initializeRepository, installGitStub, installMarkingGit,
  makeBareRepository, makeSubdirectory, makeTemporaryDirectory, planHeadings, rewriteOptions, ruleTexts, run,
} from '../harness.test.mjs';

const GIT_DIRECTORY_PROBE = '--absolute-git-dir';
const COMMON_DIRECTORY_PROBE = '--git-common-dir';
const DISCOVERY_COMMAND = 'rev-parse';
const FAILED_MESSAGE = 'fixture probe failure';
const SUBFOLDER = 'subfolder';
const BARE_REPOSITORY = 'no-work-tree (bare repository)';
const NO_GIT = 'missing git';
const FAILED_GIT = 'error (failed git)';
const SIGNALED_GIT = 'signaled git';
const EMPTY_GIT = 'empty git answer';
const STOP_MARKER = 'STOP';
const SHELL_VARIABLE_OPENING = '${';
const OTHER_TEXT = 'other fixture content';
const policyPattern = /plan-execution:sandbox/;
const probes = [GIT_DIRECTORY_PROBE, COMMON_DIRECTORY_PROBE, TOP_PROBE];
const flags = [AUTONOMY_FLAG, PLAN_FLAG, EXTRA_FLAG, RULES_FLAG, OUT_FLAG];

const prepareProject = (testContext, state) => {
  const project = buildProject(testContext);
  const top = project.workingDirectory;
  project.write(EXTRA_PATH, FACT_TEXT);
  project.write(GITIGNORE, `${dirname(IGNORED_PATH)}/\n`);
  mkdirSync(join(top, dirname(IGNORED_PATH)));
  if ([WORK_TREE, SUBFOLDER, ...probes].includes(state)) initializeRepository(top);
  if (state === BARE_REPOSITORY) makeBareRepository(top);
  const workingDirectory = state === SUBFOLDER ? makeSubdirectory(project) : top;
  return { ...project, top, workingDirectory };
};

const composeArguments = (flag, project) => {
  const operands = {
    [AUTONOMY_FLAG]: [AUTONOMY_FLAG],
    [PLAN_FLAG]: [PLAN_FLAG, join(project.top, PLAN_PATH)],
    [EXTRA_FLAG]: [EXTRA_FLAG, `@${join(project.top, EXTRA_PATH)}`],
    [RULES_FLAG]: [RULES_FLAG],
    [OUT_FLAG]: [EXTRA_FLAG, FACT_TEXT, OUT_FLAG, join(project.top, IGNORED_PATH)],
  };
  return operands[flag];
};

const assertSuccess = (answer, { flag, project }) => {
  assert.equal(answer.code, SUCCESS, answer.stderr);
  assert.equal(answer.stderr, EMPTY);
  const checks = {
    [AUTONOMY_FLAG]: () => assert.match(answer.stdout, policyPattern),
    [PLAN_FLAG]: () => {
      for (const heading of planHeadings) assert.ok(answer.stdout.includes(heading), answer.stdout);
      assert.ok(!answer.stdout.includes(cleanupHeading));
    },
    [EXTRA_FLAG]: () => assert.equal(answer.stdout, FACT_TEXT),
    [RULES_FLAG]: () => {
      for (const text of ruleTexts) assert.ok(answer.stdout.includes(text), answer.stdout);
    },
    [OUT_FLAG]: () => {
      const destination = join(project.top, IGNORED_PATH);
      assert.ok(answer.stdout.includes(destination), answer.stdout);
      assert.equal(readFileSync(destination, TEXT_ENCODING), FACT_TEXT);
    },
  };
  checks[flag]();
};

const assertLocationStop = (answer, { flag, workingDirectory, cause }) =>
  assertFactsStop(answer, [`${flag} ${causes.unresolvedProject} ${workingDirectory}`, cause, STOP_MARKER]);

const failProbe = (testContext, { probe = GIT_DIRECTORY_PROBE, ...outcome }) => installGitStub(testContext, composeGitStub(probe, outcome)).directory;

const failingStates = [
  [BARE_REPOSITORY, () => findGitDirectory(), 'names no work tree'],
  [NO_GIT, (testContext) => makeTemporaryDirectory(testContext), MISSING_CODE],
  [FAILED_GIT, (testContext) => failProbe(testContext, { probe: DISCOVERY_COMMAND, code: FAILED_CODE, stderr: FAILED_MESSAGE }), FAILED_MESSAGE],
  [SIGNALED_GIT, (testContext) => failProbe(testContext, { signal: SIGNAL }), SIGNAL],
  [EMPTY_GIT, (testContext) => failProbe(testContext, {}), 'answered nothing'],
  ...probes.map((probe) => [probe, (testContext) => failProbe(testContext, { probe, code: FAILED_CODE }), `${probe} exited ${FAILED_CODE}`]),
];

const states = [
  ...[WORK_TREE, SUBFOLDER, NO_REPOSITORY].map((state) => [state, () => findGitDirectory(), undefined]),
  ...failingStates,
];
const cells = flags.flatMap((flag) => states.map(([state, selectPath, cause]) => ({ flag, state, selectPath, cause })));

describe('spec:grounding/S14 all location-dependent flags share discovery and STOP ordering', () => {
  for (const { flag, state, selectPath, cause } of cells) {
    it(`${flag}: ${state}`, async (testContext) => {
      const project = prepareProject(testContext, state);
      const context = buildPathContext(project, selectPath(testContext));
      if (state === NO_REPOSITORY && flag === OUT_FLAG) project.write(IGNORED_PATH, OTHER_TEXT);
      const writeOptions = [];
      const writeFile = (path, ...operands) => {
        writeOptions.push(operands[1]);
        writeFileSync(path, ...operands);
      };
      const answer = await run(composeArguments(flag, project), { ...context, writeFile });
      if (cause !== undefined) return assertLocationStop(answer, { flag, workingDirectory: project.workingDirectory, cause });
      assertSuccess(answer, { flag, project });
      if (flag === OUT_FLAG) assert.deepEqual(writeOptions, [state === NO_REPOSITORY ? rewriteOptions : { flag: CREATE_ONLY_FLAG }]);
    });
  }

  for (const [index, flag] of flags.entries()) {
    it(`first failing location belongs to ${flag}`, async (testContext) => {
      const project = prepareProject(testContext, NO_REPOSITORY);
      const path = failProbe(testContext, { code: FAILED_CODE, stderr: FAILED_MESSAGE });
      const commandArguments = flags.slice(index).flatMap((remaining) => composeArguments(remaining, project));
      const answer = await run(commandArguments, buildPathContext(project, path));
      assertLocationStop(answer, { flag, workingDirectory: project.workingDirectory, cause: FAILED_MESSAGE });
    });
  }

  for (const flag of flags) {
    it(`${flag}: ambient GIT_ variables do not redirect discovery`, async (testContext) => {
      const project = prepareProject(testContext, WORK_TREE);
      const foreign = prepareProject(testContext, WORK_TREE);
      const ambientVariables = {
        GIT_DIR: join(foreign.top, GIT_DIR),
        GIT_WORK_TREE: foreign.top,
        GIT_COMMON_DIR: join(foreign.top, GIT_DIR),
        ...gitSentinels,
      };
      const guard = Object.keys(ambientVariables).map((name) => `if [ "${SHELL_VARIABLE_OPENING}${name}+set}" = set ]; then exit ${FAILED_CODE}; fi`);
      const { directory } = installGitStub(testContext, [...guard, composePassThrough()].join(LINE_END));
      const context = buildPathContext(project, directory);
      const commandArguments = composeArguments(flag, project);
      const baseline = await run(commandArguments, context);
      assertSuccess(baseline, { flag, project });
      if (flag === OUT_FLAG) rmSync(join(project.top, IGNORED_PATH));
      const answer = await run(commandArguments, addEnvironment(context, ambientVariables));
      assert.deepEqual(answer, baseline);
      assertSuccess(answer, { flag, project });
    });
  }

  it('constraints and a literal extra do not spawn git', async (testContext) => {
    const project = prepareProject(testContext, NO_REPOSITORY);
    const { directory, markPath } = installMarkingGit(testContext, { project });
    const answer = await run([CONSTRAINTS_FLAG, EXTRA_FLAG, FACT_TEXT], buildPathContext(project, directory));
    assert.deepEqual(answer, { code: SUCCESS, stdout: [constraintsSection, FACT_TEXT].join(LINE_END), stderr: EMPTY });
    assert.equal(existsSync(markPath), false);
  });

  for (const state of [WORK_TREE, NO_REPOSITORY]) {
    it(`direct resolver: ${state}`, async (testContext) => {
      const project = prepareProject(testContext, state);
      const { resolveWorkTree } = await import('./work-tree.mjs');
      const context = buildPathContext(project);
      const expected = state === WORK_TREE
        ? { state, top: realpathSync(project.top), gitDirectory: realpathSync(join(project.top, GIT_DIR)), commonDirectory: realpathSync(join(project.top, GIT_DIR)) }
        : { state };
      assert.deepEqual(resolveWorkTree({ flag: PLAN_FLAG, ...context }), expected);
    });
  }

  for (const flag of flags) {
    it(`${flag}: proven top fails real-path resolution`, async (testContext) => {
      const project = prepareProject(testContext, WORK_TREE);
      const { resolveWorkTree } = await import('./work-tree.mjs');
      const context = buildPathContext(project);
      assertReadStop(() => resolveWorkTree({ flag, ...context }, composeFailingResolver(project.top)), [flag, project.top, PERMISSION_CODE]);
    });
  }
});
