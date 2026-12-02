import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, symlinkSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { GITIGNORE, GIT_DIR } from '../../../references/scripts/shared/index.mjs';
import {
  ABSENT, CONDITION_END, DIRECTORY_PATH, DOTDOT_PATH, EMPTY, ENVIRONMENT_FIELD, EXTRA_PATH, FACT_TEXT, FAILED_CODE, FIFO_PATH, FILE_PARENT_PATH,
  FRESH_KIND, IGNORED_PATH, LINKED_DIRECTORY, LINK_PATH, MISSING_CODE, MISSING_PARENT_PATH, MISSING_PATH, NOT_DIRECTORY_CODE,
  NO_REPOSITORY, OUTSIDE_PATH, PERMISSION_CODE, PRESENT, ROOT, SIGNAL, SUBDIRECTORY, SUCCESS, SYSTEM_TEMPORARY, TEMP_KIND,
  TEXT_ENCODING, TOP_PROBE, TRACKED_PATH, UNIGNORED_PATH, WORK_TREE, WRONG_TYPE_NUMBER, addEnvironment, addLinkedWorkTree, assertOutStop, assertReadStop, buildContext,
  buildParityProject, buildPathContext, buildProject, causes, commitRepository, composeArgumentLoop,
  composeFailingResolver, composeGitStub, gitSentinels, initializeRepository, installGitStub, installMarkingGit,
  linkAlias, makeSubdirectory, writeFixture,
} from '../harness.test.mjs';

const INSIDE = 'inside';
const TEMPORARY = 'outside under temp';
const OUTSIDE = 'outside both';
const TRACKED_CAUSE = 'refuses a TRACKED path';
const UNIGNORED_CAUSE = 'not gitignored';
const INTERNALS_CAUSE = 'repository internals';
const LINK_CAUSE = 'symlink destination';
const LOCK_PATH = 'index.lock';
const CONFIG_PATH = 'config';
const IGNORE_ALL_TEXT = '*\n';
const SEPARATE_DIRECTORY = 'store';
const EXISTING_CAUSE = 'refuses to OVERWRITE an existing in-repo file';
const INSPECT_CAUSE = 'cannot inspect the destination';
const DESTINATION_SUBJECT = 'destination';
const CASE_OPENING = '  case "$argument" in';
const CASE_END = '  esac';
const VANISH_ON_SECOND_PROBE = '    if [ -f "$0.probed" ]; then /bin/rm "$0"; else : > "$0.probed"; fi';
const keptExport = /export HOME=/u;
const gitExport = /export [Gg][Ii][Tt]_/u;
const TRACKED_COMMAND = 'ls-files';
const IGNORED_COMMAND = 'check-ignore';
const NO_MATCH = 1;
const FATAL_CODE = 128;
const gitCommands = [TRACKED_COMMAND, IGNORED_COMMAND];

const composeQueryAnswers = ({ tracked, ignored }) => composeArgumentLoop([
  CASE_OPENING,
  `    ${TRACKED_COMMAND}) exit ${tracked ? SUCCESS : NO_MATCH} ;;`,
  `    ${IGNORED_COMMAND}) exit ${ignored ? SUCCESS : NO_MATCH} ;;`,
  CASE_END,
]);

const chooseOutsidePath = (project, leaf) => {
  const path = leaf === PRESENT ? realpathSync(process.execPath) : OUTSIDE_PATH;
  const roots = [project.workingDirectory, project.temporaryDirectory, realpathSync(SYSTEM_TEMPORARY)];
  for (const root of roots) assert.ok(relative(root, path).startsWith(`..${sep}`), `${path} is not outside ${root}`);
  if (leaf === PRESENT) assert.ok(lstatSync(path).isFile(), path);
  if (leaf === ABSENT) assert.throws(() => lstatSync(path), { code: MISSING_CODE });
  return path;
};

const prepareTablePath = (project, { place, leaf }) => {
  if (place === OUTSIDE) return chooseOutsidePath(project, leaf);
  const parent = place === INSIDE ? project.workingDirectory : project.temporaryDirectory;
  const path = join(parent, MISSING_PATH);
  if (leaf === PRESENT) writeFixture(path, FACT_TEXT);
  return path;
};

const expectDestination = ({ repository, place, leaf, tracked, ignored }) => {
  if (place === OUTSIDE) return { cause: causes.outsideTemporary };
  if (repository === NO_REPOSITORY || place === TEMPORARY) return { kind: TEMP_KIND };
  if (tracked) return { cause: TRACKED_CAUSE };
  if (!ignored) return { cause: UNIGNORED_CAUSE };
  if (leaf === PRESENT) return { cause: EXISTING_CAUSE };
  return { kind: FRESH_KIND };
};

const tableCases = [WORK_TREE, NO_REPOSITORY].flatMap((repository) =>
  [ABSENT, PRESENT].flatMap((leaf) =>
    [INSIDE, TEMPORARY, OUTSIDE].flatMap((place) =>
      [true, false].flatMap((tracked) =>
        [true, false].map((ignored) => ({ repository, leaf, place, tracked, ignored }))))));

const ignoreEverything = (project) => project.write(GITIGNORE, IGNORE_ALL_TEXT);

const separateGitDirectory = (project) => {
  const gitPath = join(project.workingDirectory, GIT_DIR);
  const separate = join(project.temporaryDirectory, SEPARATE_DIRECTORY);
  renameSync(gitPath, separate);
  writeFixture(gitPath, `gitdir: ${separate}\n`);
  return separate;
};

const linkWorkTree = (project) => addLinkedWorkTree(project.workingDirectory, join(project.temporaryDirectory, LINKED_DIRECTORY));

const leafCases = [
  [LINK_PATH, [LINK_CAUSE]],
  [DIRECTORY_PATH, [causes.nonRegularDestination]],
  [FIFO_PATH, [causes.nonRegularDestination]],
  [FILE_PARENT_PATH, [INSPECT_CAUSE, NOT_DIRECTORY_CODE]],
];

const internalCases = [
  ['an ignored absent lock inside .git', (project) => {
    ignoreEverything(project);
    return { workingDirectory: project.workingDirectory, path: join(project.workingDirectory, GIT_DIR, LOCK_PATH) };
  }],
  ['.git spelled in another letter case', (project) => {
    ignoreEverything(project);
    const directory = join(project.workingDirectory, SUBDIRECTORY, GIT_DIR.toUpperCase());
    mkdirSync(directory, { recursive: true });
    return { workingDirectory: project.workingDirectory, path: join(directory, LOCK_PATH) };
  }],
  ['the common dir from a linked work tree', (project) => ({
    workingDirectory: linkWorkTree(project), path: join(project.workingDirectory, GIT_DIR, CONFIG_PATH),
  })],
  ['the .git file of the linked work tree itself', (project) => {
    const workTree = linkWorkTree(project);
    return { workingDirectory: workTree, path: join(workTree, GIT_DIR) };
  }],
  ['the .git file of a sibling work tree', (project) => ({
    workingDirectory: project.workingDirectory, path: join(linkWorkTree(project), GIT_DIR),
  })],
  ['an ignored embedded repository', (project) => {
    ignoreEverything(project);
    const embedded = makeSubdirectory(project);
    initializeRepository(embedded);
    return { workingDirectory: project.workingDirectory, path: join(embedded, GIT_DIR, LOCK_PATH) };
  }],
  ['another repository seen from no repository', (project) => ({
    workingDirectory: project.temporaryDirectory, path: join(project.workingDirectory, GIT_DIR, CONFIG_PATH),
  })],
  ['a git dir of another name', (project) => ({
    path: join(separateGitDirectory(project), LOCK_PATH), workingDirectory: project.workingDirectory,
  })],
  ['a common dir of another name from a linked work tree', (project) => {
    const separate = separateGitDirectory(project);
    return { workingDirectory: linkWorkTree(project), path: join(separate, LOCK_PATH) };
  }],
];

describe('spec:grounding/S13 only temporary scratch and fresh ignored untracked repository paths are admitted', () => {
  for (const cell of tableCases) {
    it(`${cell.repository}, ${cell.leaf}, ${cell.place}, tracked=${cell.tracked}, ignored=${cell.ignored}`, async (testContext) => {
      const project = buildParityProject({ repository: cell.repository === WORK_TREE }, testContext);
      const path = prepareTablePath(project, cell);
      const { directory } = installGitStub(testContext, composeQueryAnswers(cell));
      const context = buildPathContext(project, directory);
      const { assertScratchDestination } = await import('./scratch-destination.mjs');
      const expected = expectDestination(cell);
      if (expected.cause !== undefined) {
        const subject = cell.place === INSIDE ? MISSING_PATH : path;
        return assertOutStop(() => assertScratchDestination(path, context), [subject, expected.cause]);
      }
      assert.deepEqual(assertScratchDestination(path, context), { path, kind: expected.kind });
    });
  }

  for (const [surface, subjects] of leafCases) {
    it(`${surface} refuses before location discovery`, async (testContext) => {
      const project = buildParityProject({ surface }, testContext);
      const { directory, markPath } = installMarkingGit(testContext, { project });
      const { assertScratchDestination } = await import('./scratch-destination.mjs');
      const path = join(project.workingDirectory, surface);
      assertOutStop(() => assertScratchDestination(path, buildPathContext(project, directory)), [path, ...subjects]);
      assert.equal(existsSync(markPath), false);
    });
  }

  it('without a repository the working directory alone admits no destination', async (testContext) => {
    const project = buildProject(testContext);
    const { assertScratchDestination } = await import('./scratch-destination.mjs');
    const context = buildContext({ ...project, workingDirectory: ROOT });
    assertOutStop(() => assertScratchDestination(chooseOutsidePath(project, ABSENT), context), [OUTSIDE_PATH, causes.outsideTemporary]);
  });

  it('a temporary root that is a regular file admits not even itself', async (testContext) => {
    const project = buildProject(testContext);
    const path = chooseOutsidePath(project, PRESENT);
    const { assertScratchDestination } = await import('./scratch-destination.mjs');
    const context = addEnvironment(buildContext(project), { TMPDIR: path });
    assertOutStop(() => assertScratchDestination(path, context), [path, causes.outsideTemporary, NOT_DIRECTORY_CODE]);
  });

  for (const destination of [EMPTY, WRONG_TYPE_NUMBER]) {
    it(`refuses a ${typeof destination} destination ${JSON.stringify(destination)}`, async (testContext) => {
      const project = buildProject(testContext);
      const { assertScratchDestination } = await import('./scratch-destination.mjs');
      assertOutStop(() => assertScratchDestination(destination, buildContext(project)), [DESTINATION_SUBJECT]);
    });
  }

  it('an invalid context names the field before inspecting the destination', async (testContext) => {
    const project = buildProject(testContext);
    const { assertScratchDestination } = await import('./scratch-destination.mjs');
    assertReadStop(() => assertScratchDestination(EMPTY, { ...buildContext(project), environment: undefined }), [ENVIRONMENT_FIELD]);
  });

  it('a two-dot-opening name is inside the work tree whether ignored or not', async (testContext) => {
    const project = buildParityProject({ repository: true }, testContext);
    const { assertScratchDestination } = await import('./scratch-destination.mjs');
    const context = buildContext(project);
    const path = join(project.workingDirectory, DOTDOT_PATH);
    assert.deepEqual(assertScratchDestination(DOTDOT_PATH, context), { path, kind: FRESH_KIND });
    project.write(GITIGNORE, EMPTY);
    assertOutStop(() => assertScratchDestination(DOTDOT_PATH, context), [DOTDOT_PATH, UNIGNORED_CAUSE]);
  });

  it('a parent alias outside the work tree is judged inside at its real path', async (testContext) => {
    const project = buildParityProject({ repository: true }, testContext);
    const alias = linkAlias(project);
    const { assertScratchDestination } = await import('./scratch-destination.mjs');
    const context = buildContext(project);
    assert.deepEqual(assertScratchDestination(join(alias, IGNORED_PATH), context), {
      path: join(project.workingDirectory, IGNORED_PATH), kind: FRESH_KIND,
    });
    assertOutStop(() => assertScratchDestination(join(alias, UNIGNORED_PATH), context), [UNIGNORED_PATH, UNIGNORED_CAUSE]);
  });

  it('a dangling link named with a trailing separator is the symlink refusal and its target stays absent', async (testContext) => {
    const project = buildProject(testContext);
    const link = join(project.temporaryDirectory, LINK_PATH);
    const target = join(project.workingDirectory, MISSING_PATH);
    symlinkSync(target, link);
    const { assertScratchDestination } = await import('./scratch-destination.mjs');
    assertOutStop(() => assertScratchDestination(`${link}${sep}`, buildContext(project)), [link, LINK_CAUSE]);
    assert.equal(existsSync(target), false);
  });

  for (const [name, prepare] of internalCases) {
    it(`repository internals refuse: ${name}`, async (testContext) => {
      const project = buildParityProject({ repository: true }, testContext);
      const { workingDirectory, path } = prepare(project);
      const { assertScratchDestination } = await import('./scratch-destination.mjs');
      const context = buildContext({ ...project, workingDirectory });
      assertOutStop(() => assertScratchDestination(path, context), [path, INTERNALS_CAUSE]);
    });
  }
});

const composeVanishingStub = (command) => {
  if (command === IGNORED_COMMAND) return composeArgumentLoop([
    `  if [ "$argument" = "${TRACKED_COMMAND}" ]; then /bin/rm "$0"; exit ${NO_MATCH}; fi`,
  ]);
  return composeArgumentLoop([
    `  if [ "$argument" = "${TOP_PROBE}" ]; then`,
    VANISH_ON_SECOND_PROBE,
    CONDITION_END,
  ]);
};

const queryOutcomes = [
  ['zero', { code: SUCCESS }, undefined],
  ['one', { code: NO_MATCH }, undefined],
  ['nonzero failure', { code: FAILED_CODE }, String(FAILED_CODE)],
  ['signal', { signal: SIGNAL }, SIGNAL],
  ['failed spawn', undefined, MISSING_CODE],
];

const chooseQueryCause = (command, outcome) => {
  if (command === TRACKED_COMMAND && outcome.code === SUCCESS) return TRACKED_CAUSE;
  if (command === IGNORED_COMMAND && outcome.code === NO_MATCH) return UNIGNORED_CAUSE;
  return undefined;
};

const queryCases = gitCommands.flatMap((command) =>
  queryOutcomes.map(([name, outcome, failure]) => ({ command, name, outcome, failure })));

const literalCases = [
  ['wild*.md', 'wildcard.md', 'wild\\*.md'],
  ['bracket[ab].md', 'bracketa.md', 'bracket\\[ab].md'],
  [`:(literal)${TRACKED_PATH}`, TRACKED_PATH, `:(literal)${TRACKED_PATH}`],
];

const composeEnvironmentStub = () => composeArgumentLoop([
  CASE_OPENING,
  `    ${TRACKED_COMMAND}|${IGNORED_COMMAND}) export -p > "$0.$argument" ;;`,
  CASE_END,
]);

describe('spec:grounding/S15 git queries distinguish outcomes, strip git variables and judge literal names', () => {
  for (const { command, name, outcome, failure } of queryCases) {
    it(`${command}: ${name}`, async (testContext) => {
      const project = buildParityProject({ repository: true }, testContext);
      const script = outcome === undefined ? composeVanishingStub(command) : composeGitStub(command, outcome);
      const { directory } = installGitStub(testContext, script);
      const context = buildPathContext(project, directory);
      const path = join(project.workingDirectory, IGNORED_PATH);
      const { assertScratchDestination } = await import('./scratch-destination.mjs');
      const read = () => assertScratchDestination(path, context);
      if (failure !== undefined) return assertOutStop(read, [command, failure]);
      const cause = chooseQueryCause(command, outcome);
      if (cause !== undefined) return assertOutStop(read, [IGNORED_PATH, cause]);
      assert.deepEqual(read(), { path, kind: FRESH_KIND });
    });
  }

  it('both queries run without any GIT_-named variable from the context', async (testContext) => {
    const project = buildParityProject({ repository: true }, testContext);
    const { directory, gitPath } = installGitStub(testContext, composeEnvironmentStub());
    const context = addEnvironment(buildPathContext(project, directory), {
      GIT_DIR: OUTSIDE_PATH, GIT_WORK_TREE: OUTSIDE_PATH, ...gitSentinels,
    });
    const path = join(project.workingDirectory, IGNORED_PATH);
    const { assertScratchDestination } = await import('./scratch-destination.mjs');
    assert.deepEqual(assertScratchDestination(path, context), { path, kind: FRESH_KIND });
    for (const command of gitCommands) {
      const exportText = readFileSync(`${gitPath}.${command}`, TEXT_ENCODING);
      assert.match(exportText, keptExport);
      assert.doesNotMatch(exportText, gitExport);
    }
  });

  for (const [name, matched, ignored] of literalCases) {
    it(`pathspec characters in ${name} denote the exact destination`, async (testContext) => {
      const project = buildProject(testContext);
      initializeRepository(project.workingDirectory);
      project.write(matched, FACT_TEXT);
      project.write(GITIGNORE, `/${ignored}\n`);
      commitRepository(project.workingDirectory);
      const { assertScratchDestination } = await import('./scratch-destination.mjs');
      assert.deepEqual(assertScratchDestination(name, buildContext(project)), {
        path: join(project.workingDirectory, name), kind: FRESH_KIND,
      });
    });
  }

  it('an ignored path inside a submodule is a STOP, never a fresh destination', async (testContext) => {
    const project = buildProject(testContext);
    initializeRepository(project.workingDirectory);
    const submodule = makeSubdirectory(project);
    initializeRepository(submodule);
    writeFixture(join(submodule, TRACKED_PATH), FACT_TEXT);
    commitRepository(submodule);
    commitRepository(project.workingDirectory);
    project.write(GITIGNORE, `/${relative(project.workingDirectory, submodule)}/\n`);
    const { assertScratchDestination } = await import('./scratch-destination.mjs');
    const path = join(submodule, MISSING_PATH);
    assertOutStop(() => assertScratchDestination(path, buildContext(project)), [IGNORED_COMMAND, path, String(FATAL_CODE)]);
  });
});

describe('spec:grounding/S16 parent resolution distinguishes absence from other failures', () => {
  it('an absent parent is named as absent', async (testContext) => {
    const project = buildProject(testContext);
    const path = join(project.workingDirectory, MISSING_PARENT_PATH);
    const { assertScratchDestination } = await import('./scratch-destination.mjs');
    assertOutStop(() => assertScratchDestination(path, buildContext(project)), [dirname(path), causes.missingParent]);
  });

  it('other parent resolution failures name their code and the parent', async (testContext) => {
    const project = buildProject(testContext);
    const path = join(project.workingDirectory, EXTRA_PATH);
    const { resolveDestinationParent } = await import('./scratch-destination.mjs');
    assertOutStop(() => resolveDestinationParent(path, composeFailingResolver(dirname(path))), [dirname(path), PERMISSION_CODE]);
  });
});
