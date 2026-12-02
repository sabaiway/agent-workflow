import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { AGENTS_FILE, GIT_DIR } from '../../../references/scripts/shared/index.mjs';
import {
  ABSENT, CONSTRAINTS_FLAG, CONSTRAINTS_HEADING, DIRECTORY_PATH, INSIDE_PLAN_LINK, LINE_END,
  MISSING_CONSTRAINTS_TEXT, MISSING_PATH, NO_REPOSITORY, OUTSIDE_PLAN_LINK, PLAN_FLAG, PLAN_PATH, ROOT, SUBDIRECTORY,
  SUCCESS, WORK_TREE, agentsText, assertFactsStop, assertReadStop, buildContext, buildProject, causes,
  constraintsSection, dropPlanSection, duplicateAgentsText, duplicatePlanSection, initializeRepository, linkAlias,
  makeTemporaryDirectory, planHeadings, planSections, planText, replaceConstraintRule, run, writeFixture,
} from '../harness.test.mjs';

const OUTSIDE_CAUSE = 'resolves outside the git work tree';
const CONSTRAINTS_SUBJECT = 'Hard Constraints';
const PREFIXED_HEADING = '## Project Hard Constraints';
const RETIRED_SECTION = '## Approach\n\nfree prose the canon deleted\n';
const expectedPlan = planSections.join(LINE_END);

const fileCases = [
  ['absent', () => undefined, causes.absentFile],
  ['unreadable', (path) => mkdirSync(path), causes.directoryFile],
];
const constraintsCases = [
  ['missing', MISSING_CONSTRAINTS_TEXT, causes.notFound],
  ['duplicate', duplicateAgentsText, causes.duplicated],
];

describe('spec:grounding/S9 constraints slice the working directory entry point and refuse missing or unreadable files', () => {
  it('the entry point section is returned verbatim', async (testContext) => {
    const project = buildProject(testContext, { agents: agentsText.replace(CONSTRAINTS_HEADING, PREFIXED_HEADING) });
    const answer = await run([CONSTRAINTS_FLAG], buildContext(project));
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.equal(answer.stdout, constraintsSection.replace(CONSTRAINTS_HEADING, PREFIXED_HEADING));
  });

  it('a work tree subfolder uses its own entry point not the top', async (testContext) => {
    const project = buildProject(testContext);
    initializeRepository(project.workingDirectory);
    const workingDirectory = join(project.workingDirectory, SUBDIRECTORY);
    writeFixture(join(workingDirectory, AGENTS_FILE), replaceConstraintRule(agentsText));
    const answer = await run([CONSTRAINTS_FLAG], buildContext({ ...project, workingDirectory }));
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.equal(answer.stdout, replaceConstraintRule(constraintsSection));
  });

  for (const [name, prepare, cause] of fileCases) {
    it(name, async (testContext) => {
      const project = buildProject(testContext, { agents: ABSENT });
      prepare(join(project.workingDirectory, AGENTS_FILE));
      const { readConstraints } = await import('./sources.mjs');
      assertReadStop(() => readConstraints(project.workingDirectory), [AGENTS_FILE, cause]);
    });
  }

  for (const [name, agents, cause] of constraintsCases) {
    it(`${name} section`, async (testContext) => {
      const project = buildProject(testContext, { agents });
      const answer = await run([CONSTRAINTS_FLAG], buildContext(project));
      assertFactsStop(answer, [AGENTS_FILE, CONSTRAINTS_SUBJECT, cause]);
    });
  }
});

const reachThroughAlias = (project) => ({ project: { ...project, workingDirectory: linkAlias(project) }, operand: PLAN_PATH });
const readCases = [
  ['ordinary plan', WORK_TREE, (project) => ({ project, operand: PLAN_PATH })],
  ['plan symlink inside the tree', WORK_TREE, (project) => {
    symlinkSync(join(project.workingDirectory, PLAN_PATH), join(project.workingDirectory, INSIDE_PLAN_LINK));
    return { project, operand: INSIDE_PLAN_LINK };
  }],
  ['project reached through symlink', WORK_TREE, reachThroughAlias],
  ['project reached through symlink', NO_REPOSITORY, reachThroughAlias],
];
const writeOutsidePlan = (testContext) => {
  const outside = join(makeTemporaryDirectory(testContext), PLAN_PATH);
  writeFixture(outside, planText);
  return outside;
};
const pathCases = [
  ['outside project', (testContext) => writeOutsidePlan(testContext), OUTSIDE_CAUSE],
  ['symlink outside', (testContext, project) => {
    symlinkSync(writeOutsidePlan(testContext), join(project.workingDirectory, OUTSIDE_PLAN_LINK));
    return OUTSIDE_PLAN_LINK;
  }, OUTSIDE_CAUSE],
  ['absent', () => MISSING_PATH, causes.absentFile],
  ['directory', (testContext, project) => {
    mkdirSync(join(project.workingDirectory, DIRECTORY_PATH));
    return DIRECTORY_PATH;
  }, causes.directoryFile],
];
const planSectionCases = [
  ...planHeadings.map((heading) => [heading, dropPlanSection(heading), causes.notFound]),
  [planHeadings[1], duplicatePlanSection(planHeadings[1]), causes.duplicated],
];

describe('spec:grounding/S11 plan sections are exact and the plan is confined to the resolved project', () => {
  for (const [name, state, prepare] of readCases) {
    it(`${name}: ${state}`, async (testContext) => {
      const project = buildProject(testContext, { plan: [planText, RETIRED_SECTION].join(LINE_END) });
      if (state === WORK_TREE) initializeRepository(project.workingDirectory);
      const prepared = prepare(project);
      const answer = await run([PLAN_FLAG, prepared.operand], buildContext(prepared.project));
      assert.equal(answer.code, SUCCESS, answer.stderr);
      assert.equal(answer.stdout, expectedPlan);
    });
  }

  for (const [name, prepare, cause] of pathCases) {
    it(name, async (testContext) => {
      const project = buildProject(testContext);
      initializeRepository(project.workingDirectory);
      const operand = prepare(testContext, project);
      const answer = await run([PLAN_FLAG, operand], buildContext(project));
      assertFactsStop(answer, [operand, cause]);
    });
  }

  for (const [heading, plan, cause] of planSectionCases) {
    it(`${heading}: ${cause}`, async (testContext) => {
      const project = buildProject(testContext, { plan });
      const answer = await run([PLAN_FLAG, PLAN_PATH], buildContext(project));
      assertFactsStop(answer, [PLAN_PATH, heading, cause]);
    });
  }

  it('no repository at the filesystem root does not admit a plan', async (testContext) => {
    const project = buildProject(testContext);
    const operand = join(project.workingDirectory, PLAN_PATH);
    const { readPlan } = await import('./sources.mjs');
    assertReadStop(() => readPlan(operand, { workingDirectory: ROOT, location: { state: NO_REPOSITORY } }), [PLAN_FLAG, operand, OUTSIDE_CAUSE]);
  });

  it('a resolved work tree at the filesystem root admits its plan', async (testContext) => {
    const project = buildProject(testContext);
    const operand = join(project.workingDirectory, PLAN_PATH);
    const { readPlan } = await import('./sources.mjs');
    const gitDirectory = join(ROOT, GIT_DIR);
    const location = { state: WORK_TREE, top: ROOT, gitDirectory, commonDirectory: gitDirectory };
    assert.equal(readPlan(operand, { workingDirectory: ROOT, location }), planText);
  });
});
