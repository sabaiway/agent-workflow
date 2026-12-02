import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { GIT_DIR } from '../../../references/scripts/shared/index.mjs';
import {
  BLANK_PATH, CONSTRAINTS_FLAG, DIRECTORY_PATH, EXTRA_FLAG, EXTRA_PATH, FACT_TEXT, FIFO_PATH, INVALID_UTF8_PATH,
  LINE_END, LINKED_DIRECTORY, LINK_PATH, MISSING_PARENT_PATH, MISSING_PATH, NO_REPOSITORY, OUTSIDE_PATH, SUCCESS,
  UNREADABLE_PATH, WORK_TREE, addLinkedWorkTree, assertFactsStop, assertReadStop, buildContext, buildParityProject,
  buildProject, causes, closeFailureCases, commitRepository, constraintsSection, initializeRepository,
  makeTemporaryDirectory, run, skipAsRoot, writeFixture,
} from '../harness.test.mjs';

const INLINE = 'inline orchestrator fact';
const BARE_TEXT = 'bare tail no newline';
const RUN_TEXT = 'kept tail\n\n\n';
const RUN_PATH = 'runs.md';
const METADATA_CAUSE = 'resolves inside the git dir';
const composeExtraArguments = (path) => [EXTRA_FLAG, `@${path}`];

const prepareMetadata = (testContext, { linked, gitFile } = {}) => {
  const project = buildProject(testContext);
  initializeRepository(project.workingDirectory);
  const path = join(project.workingDirectory, GIT_DIR, EXTRA_PATH);
  writeFixture(path, FACT_TEXT);
  if (!linked) return { project, path };
  commitRepository(project.workingDirectory);
  const workingDirectory = addLinkedWorkTree(project.workingDirectory, join(project.temporaryDirectory, LINKED_DIRECTORY));
  return { project: { ...project, workingDirectory }, path: gitFile ? join(workingDirectory, GIT_DIR) : path };
};

const prepareAdmission = async (testContext, describeLocation) => {
  const project = buildProject(testContext);
  project.write(EXTRA_PATH, BARE_TEXT);
  const root = makeTemporaryDirectory(testContext);
  const admittedPath = join(root, EXTRA_PATH);
  writeFixture(admittedPath, RUN_TEXT);
  const { readExtras } = await import('./extras.mjs');
  const extrasRequest = {
    workingDirectory: project.workingDirectory, location: describeLocation(project.workingDirectory),
    temporaryRoots: { roots: [root], unresolved: [] },
  };
  return { admittedPath, read: (path) => readExtras({ ...extrasRequest, extras: [`@${path}`] }) };
};

const prepareSurface = (testContext, surface) => {
  const project = buildParityProject({ surface }, testContext);
  return { project, path: join(project.workingDirectory, surface) };
};

const refusalCases = [
  ['outside both', (testContext) => ({ project: buildProject(testContext), path: OUTSIDE_PATH }), causes.outsideExtra],
  ['inside git dir', (testContext) => prepareMetadata(testContext), METADATA_CAUSE],
  ['inside linked common dir', (testContext) => prepareMetadata(testContext, { linked: true }), METADATA_CAUSE],
  ['linked git file', (testContext) => prepareMetadata(testContext, { linked: true, gitFile: true }), METADATA_CAUSE],
  ['symlink leaf', (testContext) => prepareSurface(testContext, LINK_PATH), 'not a regular file (symlink)'],
  ['FIFO', (testContext) => prepareSurface(testContext, FIFO_PATH), 'not a regular file (FIFO)'],
  ['directory', (testContext) => prepareSurface(testContext, DIRECTORY_PATH), causes.notRegular],
  ['missing parent', (testContext) => prepareSurface(testContext, MISSING_PARENT_PATH), causes.absentFile],
  ['missing file', (testContext) => prepareSurface(testContext, MISSING_PATH), causes.absentFile],
  ['unreadable', (testContext) => prepareSurface(testContext, UNREADABLE_PATH), causes.deniedFile],
  ['invalid UTF-8', (testContext) => prepareSurface(testContext, INVALID_UTF8_PATH), 'invalid UTF-8'],
  ['blank', (testContext) => prepareSurface(testContext, BLANK_PATH), 'empty'],
];

describe('spec:grounding/S12 extras preserve argument order and bytes, confined to the work tree and temporary roots', () => {
  it('literal and file extras preserve all bytes, with the mechanical sections first', async (testContext) => {
    const project = buildProject(testContext);
    initializeRepository(project.workingDirectory);
    project.write(EXTRA_PATH, BARE_TEXT);
    const temporaryFile = join(project.temporaryDirectory, RUN_PATH);
    writeFixture(temporaryFile, RUN_TEXT);
    const answer = await run([
      CONSTRAINTS_FLAG, EXTRA_FLAG, INLINE, ...composeExtraArguments(EXTRA_PATH), ...composeExtraArguments(temporaryFile),
    ], buildContext(project));
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.equal(answer.stdout, [constraintsSection, INLINE, BARE_TEXT, RUN_TEXT].join(LINE_END));
  });

  it('a file missing its final newline stays that way; extras alone assemble', async (testContext) => {
    const project = buildProject(testContext);
    project.write(EXTRA_PATH, BARE_TEXT);
    const answer = await run(composeExtraArguments(EXTRA_PATH), buildContext(project));
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.equal(answer.stdout, BARE_TEXT);
  });

  for (const [name, prepare, cause] of refusalCases) {
    it(name, skipAsRoot(cause === causes.deniedFile), async (testContext) => {
      const { project, path } = prepare(testContext);
      const answer = await run([CONSTRAINTS_FLAG, ...composeExtraArguments(path)], buildContext(project));
      assertFactsStop(answer, [EXTRA_FLAG, path, cause]);
    });
  }

  for (const [name, reading, subjects] of closeFailureCases) {
    it(`close failure: ${name}`, async (testContext) => {
      const project = buildProject(testContext);
      project.write(EXTRA_PATH, FACT_TEXT);
      const { readExtras } = await import('./extras.mjs');
      const extrasRequest = {
        extras: [`@${EXTRA_PATH}`], workingDirectory: project.workingDirectory,
        location: { state: NO_REPOSITORY }, temporaryRoots: { roots: [project.temporaryDirectory], unresolved: [] },
      };
      assertReadStop(() => readExtras(extrasRequest, () => reading), [EXTRA_FLAG, EXTRA_PATH, ...subjects]);
    });
  }

  it('without a repository only the resolved temporary roots are read', async (testContext) => {
    const { admittedPath, read } = await prepareAdmission(testContext, () => ({ state: NO_REPOSITORY }));
    assert.deepEqual(read(admittedPath), [RUN_TEXT]);
    assertReadStop(() => read(EXTRA_PATH), [EXTRA_FLAG, EXTRA_PATH, causes.outsideExtra]);
  });

  it('a file inside a work tree that stands under no temporary root is read', async (testContext) => {
    const { admittedPath, read } = await prepareAdmission(testContext, (top) => {
      const gitDirectory = join(top, GIT_DIR);
      return { state: WORK_TREE, top, gitDirectory, commonDirectory: gitDirectory };
    });
    assert.deepEqual(read(EXTRA_PATH), [BARE_TEXT]);
    assert.deepEqual(read(admittedPath), [RUN_TEXT]);
  });
});
