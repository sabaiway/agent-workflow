import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { writeFixtureText } from '../../../agent-workflow-kit/references/scripts/test-support/index.mjs';
import { addFixtureSubmodule, makeFixtureRepo } from '../fixture-repo.mjs';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../process-text/index.mjs';
import {
  removeDirectory, GIT_ADD_COMMAND, GIT_COMMIT_COMMAND, GIT_CONFIGURATION_COMMAND, GIT_CONFIGURATION_OPTION, GIT_DIRECTORY,
  GIT_DIRECTORY_VARIABLE, GIT_HIDE_UNTRACKED_SETTING, GIT_QUIET_MESSAGE_OPTION, GIT_QUIET_OPTION, GIT_REVISION_COMMAND,
  QUIET_INIT_ARGUMENTS,
} from '../repository-builders/index.mjs';
import {
  checkRealGit, CREATE_PARENTS_OPTIONS, DEFAULT_FILE_PATH, describeGitFailure, MAIN_BRANCH, makeHermeticHome,
  makeRepository, readStrippedEnvironment,
} from './repositories.mjs';
import { EXECUTABLE_OPTIONS, makeGitlessPath, makeKillingGitShim, SHELL_HEADER } from './shims.mjs';

const WORK_TREE_LABEL = 'work-tree';
const NOT_A_REPOSITORY_LABEL = 'not-a-repository';
const REDIRECT_LABELS = Object.freeze({ label: 'redirect-a', otherLabel: 'redirect-b' });
const SECOND_TREE_LABEL = 'second-tree';
const COMMON_LABELS = Object.freeze({ label: 'common-a', otherLabel: 'common-b' });
const ENVIRONMENT_ONLY_LABEL = 'env-only';
const BARE_LABEL = 'bare';
const INSIDE_GIT_DIRECTORY_LABEL = 'inside-git-dir';
const HOOK_LABEL = 'hook-env';
const KILLED_LABEL = 'killed';
const ABSENT_LABEL = 'absent';
const UNMERGED_LABEL = 'unmerged';
const HIDDEN_UNTRACKED_LABEL = 'show-untracked-no';
const CARRIAGE_RETURN_LABEL = 'autocrlf';
const INDEX_LOCK_LABEL = 'index-lock';
const PARTIAL_WRITE_LABEL = 'partial';
const STOPPED_AM_LABEL = 'stopped-am';
const STOPPED_REBASE_LABEL = 'stopped-rebase';
const TEXT_CONVERSION_LABEL = 'textconv';
const IGNORED_SUBMODULES_LABEL = 'ignore-submodules';
const SUBMODULE_TEXTS = Object.freeze({ label: 'submodule', commitMessage: 'submodule' });
const POISONED_LABEL = 'poisoned';

const CHECKOUT_COMMAND = 'checkout';
const SIDE_BRANCH = 'side';
const SIDE_COMMIT_MESSAGE = 'side';
const MAIN_COMMIT_MESSAGE = 'main';
const SIDE_FILE_TEXT = 'side\n';
const MAIN_FILE_TEXT = 'main\n';
const COMMIT_TRACKED_OPTION = '-qam';
const NEW_BRANCH_OPTION = '-b';
const QUIET_CHECKOUT_ARGUMENTS = Object.freeze([CHECKOUT_COMMAND, GIT_QUIET_OPTION]);
const QUIET_SUBMODULE_ARGUMENTS = Object.freeze([GIT_QUIET_OPTION]);
const BARE_INIT_ARGUMENTS = Object.freeze([...QUIET_INIT_ARGUMENTS, '--bare']);
const MERGE_ARGUMENTS = Object.freeze(['merge', SIDE_BRANCH]);
const MERGE_STEP = 'the merge conflicts';
const AM_ARGUMENTS = Object.freeze(['am']);
const AM_STEP = 'the patch does not apply, so am stops';
const REBASE_ARGUMENTS = Object.freeze(['rebase', '--merge', MAIN_BRANCH]);
const REBASE_STEP = 'the merge-backend rebase stops on the conflict';
const DEFAULT_KILLED_VERBS = Object.freeze([GIT_REVISION_COMMAND]);
const FILE_PROTOCOL_ARGUMENTS = Object.freeze([GIT_CONFIGURATION_OPTION, 'protocol.file.allow=always']);
const SUBMODULE_BUMP_ARGUMENTS = Object.freeze([GIT_COMMIT_COMMAND, '--allow-empty', GIT_QUIET_MESSAGE_OPTION, 'bump']);
const HIDE_UNTRACKED_ARGUMENTS = Object.freeze([GIT_CONFIGURATION_COMMAND, ...GIT_HIDE_UNTRACKED_SETTING]);
const CARRIAGE_RETURN_ARGUMENTS = Object.freeze([GIT_CONFIGURATION_COMMAND, 'core.autocrlf', 'true']);
const CONVERT_TEXT_ARGUMENTS = Object.freeze([GIT_CONFIGURATION_COMMAND, 'diff.blank.textconv', 'true']);
const IGNORE_SUBMODULES_ARGUMENTS = Object.freeze([GIT_CONFIGURATION_COMMAND, 'diff.ignoreSubmodules', 'all']);

const EMPTY_DIRECTORY = 'empty';
const SECOND_TREE_DIRECTORY = 'second';
const OUTSIDE_DIRECTORY = 'outside';
const BARE_DIRECTORY = 'bare.git';
const HOOKS_DIRECTORY = 'hooks';
const PRE_COMMIT_HOOK = 'pre-commit';
const HOOK_ENVIRONMENT_DUMP = 'hook-env.txt';
const HOOK_INDEX_COPY = 'hook-index';
const HOOKED_PATH = 'hooked.txt';
const HOOKED_TEXT = 'hooked\n';
const HOOK_STEP = 'the dumping hook refuses the commit';
const INDEX_COPY_STEP = 'the dumping hook copies the index it saw';
const HOOK_COMMIT_ARGUMENTS = Object.freeze([GIT_COMMIT_COMMAND, GIT_QUIET_MESSAGE_OPTION, 'hooked']);
const ONLY_HOOK_ARGUMENTS = Object.freeze(['--only', HOOKED_PATH]);
const NO_EXTRA_ARGUMENTS = Object.freeze([]);
const HOOK_SCRIPT = `${SHELL_HEADER}\nenv > "$HOOK_ENV_OUT"\ncp "$GIT_INDEX_FILE" "$HOOK_INDEX_OUT"\nexit 1\n`;
const GIT_VARIABLE_PREFIX = 'GIT_';
const GIT_INDEX_VARIABLE = 'GIT_INDEX_FILE';
const ASSIGNMENT_SEPARATOR = '=';
const FIRST_CHARACTER = 0;
const NEXT_CHARACTER = 1;
const GIT_WORK_TREE_VARIABLE = 'GIT_WORK_TREE';
const GIT_COMMON_DIRECTORY_VARIABLE = 'GIT_COMMON_DIR';
const UNTRACKED_PATH = 'untracked.txt';
const UNTRACKED_TEXT = 'u\n';
const CARRIAGE_RETURN_PATH = 'crlf.txt';
const CARRIAGE_RETURN_TEXT = 'a\r\nb\r\n';
const CARRIAGE_RETURN_COMMIT_ARGUMENTS = Object.freeze([GIT_COMMIT_COMMAND, GIT_QUIET_MESSAGE_OPTION, 'crlf']);
const INDEX_LOCK_PATH = 'index.lock';
const INCOMPLETE_TEXT_BYTES = Object.freeze([0x6f, 0x6b, 0x0a, 0xe2, 0x82]);
const TEXT_CONVERSION_PATH = 's.secret';
const TEXT_CONVERSION_FILES = Object.freeze({
  [TEXT_CONVERSION_PATH]: 'v1\n',
  '.gitattributes': `${TEXT_CONVERSION_PATH} diff=blank\n`,
});
const EDITED_SECRET_TEXT = 'v2\n';
const SUBMODULE_DIRECTORY = 'sub';
const VISIBLE_FILE_TEXT = 'visible\n';
const EXCLUDED_PATH = 'note.txt';
const EXCLUDED_TEXT = 'n\n';
const POISON_DIRECTORY = 'poison';
const GLOBAL_GIT_DIRECTORY = 'git';
const GLOBAL_CONFIGURATION_PATH = '.gitconfig';
const GLOBAL_EXCLUDES_PATH = 'excludes';
const GLOBAL_ATTRIBUTES_PATH = 'attributes';
const GLOBAL_CONFIGURATION_HEADER = '[core]\n\texcludesFile = ';
const GLOBAL_EXCLUDES_TEXT = '*.txt\n';
const GLOBAL_ATTRIBUTES_TEXT = '* binary\n';
const FOREIGN_LOCALE = 'de_DE.UTF-8';
const THROWING_RUNNER_MESSAGE = 'the runner threw synchronously';
const CONFLICT_EXIT = 1;
const HOOK_REFUSAL_EXIT = 1;

const NON_APPLYING_PATCH = `From 0 Mon Sep 17 00:00:00 2001
From: hostile <hostile@test.invalid>
Subject: [PATCH] does not apply

---
 ${DEFAULT_FILE_PATH} | 2 +-

diff --git a/${DEFAULT_FILE_PATH} b/${DEFAULT_FILE_PATH}
--- a/${DEFAULT_FILE_PATH}
+++ b/${DEFAULT_FILE_PATH}
@@ -1 +1 @@
-not the committed line
+x
`;

const removeTogether = (removeFirst, removeSecond) => () => {
  try {
    removeFirst();
  } finally {
    removeSecond();
  }
};

const locateGitDirectory = (repository) => join(repository.directory, GIT_DIRECTORY);

const makeFixtureRecord = (repository, overrides = {}) => ({
  repository,
  workingDirectory: repository.workingDirectory,
  environment: repository.environment,
  remove: repository.remove,
  ...overrides,
});

const makeScratchFixture = (label, directoryName) => {
  const { home, environment } = makeHermeticHome(label);
  return { home, workingDirectory: join(home, directoryName), environment, remove: () => removeDirectory(home) };
};

const makeRedirectedFixture = (variable, { label, otherLabel }) => {
  const repository = makeRepository(label);
  const otherRepository = makeRepository(otherLabel);
  return makeFixtureRecord(repository, {
    otherRepository,
    environment: { ...repository.environment, [variable]: locateGitDirectory(otherRepository) },
    remove: removeTogether(repository.remove, otherRepository.remove),
  });
};

const makePathFixture = (repository, { searchPath, shimDirectory }) => makeFixtureRecord(repository, {
  environment: { ...repository.environment, PATH: searchPath },
  remove: removeTogether(repository.remove, () => removeDirectory(dirname(shimDirectory))),
});

const describeSetup = (gitOutcome, { step, directory }) => `${step} in ${directory}: ${describeGitFailure(gitOutcome)}`;

const assertStoppedOperation = (gitOutcome, setup) => {
  const setupDescription = describeSetup(gitOutcome, setup);
  assert.equal(gitOutcome.error, undefined, setupDescription);
  assert.equal(gitOutcome.signal, null, setupDescription);
  assert.notEqual(gitOutcome.status, SUCCESS_EXIT, setupDescription);
};

const parseHookAssignment = (line) => {
  const separator = line.indexOf(ASSIGNMENT_SEPARATOR);
  return [line.slice(FIRST_CHARACTER, separator), line.slice(separator + NEXT_CHARACTER)];
};

const readHookVariables = (dumpPath) => Object.fromEntries(readFileSync(dumpPath, TEXT_ENCODING)
  .split(LINE_FEED)
  .filter((line) => line.startsWith(GIT_VARIABLE_PREFIX))
  .map(parseHookAssignment));

const prepareConflictingBranches = (repository) => {
  repository.checkGit([...QUIET_CHECKOUT_ARGUMENTS, NEW_BRANCH_OPTION, SIDE_BRANCH]);
  repository.writeFile(DEFAULT_FILE_PATH, SIDE_FILE_TEXT);
  repository.checkGit([GIT_COMMIT_COMMAND, COMMIT_TRACKED_OPTION, SIDE_COMMIT_MESSAGE]);
  repository.checkGit([...QUIET_CHECKOUT_ARGUMENTS, MAIN_BRANCH]);
  repository.writeFile(DEFAULT_FILE_PATH, MAIN_FILE_TEXT);
  repository.checkGit([GIT_COMMIT_COMMAND, COMMIT_TRACKED_OPTION, MAIN_COMMIT_MESSAGE]);
};

const throwFromRunner = () => { throw new Error(THROWING_RUNNER_MESSAGE); };

export const fixtures = Object.freeze({
  workTree: () => makeRepository(WORK_TREE_LABEL),
  notARepository: () => {
    const fixture = makeScratchFixture(NOT_A_REPOSITORY_LABEL, EMPTY_DIRECTORY);
    mkdirSync(fixture.workingDirectory);
    return fixture;
  },
  redirectedGitDir: () => makeRedirectedFixture(GIT_DIRECTORY_VARIABLE, REDIRECT_LABELS),
  workTreeAtSecondTree: () => {
    const repository = makeRepository(SECOND_TREE_LABEL);
    const secondTree = join(repository.home, SECOND_TREE_DIRECTORY);
    mkdirSync(secondTree);
    return makeFixtureRecord(repository, {
      secondTree,
      environment: {
        ...repository.environment, [GIT_DIRECTORY_VARIABLE]: locateGitDirectory(repository), [GIT_WORK_TREE_VARIABLE]: secondTree,
      },
    });
  },
  commonDirAtSecondRepo: () => makeRedirectedFixture(GIT_COMMON_DIRECTORY_VARIABLE, COMMON_LABELS),
  envOnly: () => {
    const repository = makeRepository(ENVIRONMENT_ONLY_LABEL);
    const workingDirectory = join(repository.home, OUTSIDE_DIRECTORY);
    mkdirSync(workingDirectory);
    return makeFixtureRecord(repository, {
      workingDirectory,
      environment: { ...repository.environment, [GIT_DIRECTORY_VARIABLE]: locateGitDirectory(repository) },
    });
  },
  bare: () => {
    const fixture = makeScratchFixture(BARE_LABEL, BARE_DIRECTORY);
    const runBareSetupGit = (argumentsList) => checkRealGit(argumentsList, { workingDirectory: fixture.home, environment: fixture.environment });
    makeFixtureRepo(runBareSetupGit, fixture.workingDirectory, BARE_INIT_ARGUMENTS);
    return fixture;
  },
  insideGitDir: () => {
    const repository = makeRepository(INSIDE_GIT_DIRECTORY_LABEL);
    return makeFixtureRecord(repository, { workingDirectory: locateGitDirectory(repository) });
  },
  hookShapedEnv: ({ only = false } = {}) => {
    const repository = makeRepository(HOOK_LABEL);
    const dumpPath = join(repository.home, HOOK_ENVIRONMENT_DUMP);
    const indexCopy = join(repository.home, HOOK_INDEX_COPY);
    const hooksDirectory = join(locateGitDirectory(repository), HOOKS_DIRECTORY);
    mkdirSync(hooksDirectory, CREATE_PARENTS_OPTIONS);
    writeFileSync(join(hooksDirectory, PRE_COMMIT_HOOK), HOOK_SCRIPT, EXECUTABLE_OPTIONS);
    repository.writeFile(HOOKED_PATH, HOOKED_TEXT);
    repository.checkGit([GIT_ADD_COMMAND, HOOKED_PATH]);
    const extraArguments = only ? ONLY_HOOK_ARGUMENTS : NO_EXTRA_ARGUMENTS;
    const gitOutcome = repository.runGit([...HOOK_COMMIT_ARGUMENTS, ...extraArguments], {
      environment: { ...repository.environment, HOOK_ENV_OUT: dumpPath, HOOK_INDEX_OUT: indexCopy },
    });
    assert.equal(gitOutcome.status, HOOK_REFUSAL_EXIT, describeSetup(gitOutcome, { step: HOOK_STEP, directory: repository.directory }));
    if (only) assert.equal(existsSync(indexCopy), true, `${INDEX_COPY_STEP} to ${indexCopy}`);
    const capturedVariables = readHookVariables(dumpPath);
    const hookVariables = only ? { ...capturedVariables, [GIT_INDEX_VARIABLE]: indexCopy } : capturedVariables;
    return makeFixtureRecord(repository, { hookVariables, environment: { ...repository.environment, ...hookVariables } });
  },
  killedGit: (verbs = DEFAULT_KILLED_VERBS) => {
    const repository = makeRepository(KILLED_LABEL);
    const shimDirectory = makeKillingGitShim(KILLED_LABEL, verbs);
    return makePathFixture(repository, { searchPath: `${shimDirectory}${delimiter}${repository.environment.PATH}`, shimDirectory });
  },
  absentGit: () => {
    const repository = makeRepository(ABSENT_LABEL);
    const shimDirectory = makeGitlessPath(ABSENT_LABEL);
    return makePathFixture(repository, { searchPath: shimDirectory, shimDirectory });
  },
  throwingRunner: () => ({ spawn: throwFromRunner, runGit: throwFromRunner }),
  unmerged: () => {
    const repository = makeRepository(UNMERGED_LABEL);
    prepareConflictingBranches(repository);
    const gitOutcome = repository.runGit(MERGE_ARGUMENTS);
    assert.equal(gitOutcome.status, CONFLICT_EXIT, describeSetup(gitOutcome, { step: MERGE_STEP, directory: repository.directory }));
    return makeFixtureRecord(repository, { path: DEFAULT_FILE_PATH });
  },
  showUntrackedNo: () => {
    const repository = makeRepository(HIDDEN_UNTRACKED_LABEL);
    repository.checkGit(HIDE_UNTRACKED_ARGUMENTS);
    repository.writeFile(UNTRACKED_PATH, UNTRACKED_TEXT);
    return makeFixtureRecord(repository, { path: UNTRACKED_PATH });
  },
  autocrlf: () => {
    const repository = makeRepository(CARRIAGE_RETURN_LABEL);
    repository.checkGit(CARRIAGE_RETURN_ARGUMENTS);
    repository.writeFile(CARRIAGE_RETURN_PATH, CARRIAGE_RETURN_TEXT);
    repository.checkGit([GIT_ADD_COMMAND, CARRIAGE_RETURN_PATH]);
    repository.checkGit(CARRIAGE_RETURN_COMMIT_ARGUMENTS);
    return makeFixtureRecord(repository, { path: CARRIAGE_RETURN_PATH });
  },
  heldIndexLock: () => {
    const repository = makeRepository(INDEX_LOCK_LABEL);
    writeFileSync(join(locateGitDirectory(repository), INDEX_LOCK_PATH), EMPTY_TEXT);
    return makeFixtureRecord(repository);
  },
  partialWrite: () => {
    const repository = makeRepository(PARTIAL_WRITE_LABEL);
    repository.writeFile(DEFAULT_FILE_PATH, Buffer.from(INCOMPLETE_TEXT_BYTES));
    return makeFixtureRecord(repository, { path: DEFAULT_FILE_PATH });
  },
  stoppedAm: () => {
    const repository = makeRepository(STOPPED_AM_LABEL);
    const gitOutcome = repository.runGit(AM_ARGUMENTS, { input: NON_APPLYING_PATCH });
    assertStoppedOperation(gitOutcome, { step: AM_STEP, directory: repository.directory });
    return makeFixtureRecord(repository);
  },
  stoppedRebase: () => {
    const repository = makeRepository(STOPPED_REBASE_LABEL);
    prepareConflictingBranches(repository);
    repository.checkGit([...QUIET_CHECKOUT_ARGUMENTS, SIDE_BRANCH]);
    const gitOutcome = repository.runGit(REBASE_ARGUMENTS);
    assertStoppedOperation(gitOutcome, { step: REBASE_STEP, directory: repository.directory });
    return makeFixtureRecord(repository, { path: DEFAULT_FILE_PATH });
  },
  textconv: () => {
    const repository = makeRepository(TEXT_CONVERSION_LABEL, TEXT_CONVERSION_FILES);
    repository.checkGit(CONVERT_TEXT_ARGUMENTS);
    repository.writeFile(TEXT_CONVERSION_PATH, EDITED_SECRET_TEXT);
    repository.checkGit([GIT_ADD_COMMAND, TEXT_CONVERSION_PATH]);
    return makeFixtureRecord(repository, { path: TEXT_CONVERSION_PATH });
  },
  ignoreSubmodulesAll: () => {
    const repository = makeRepository(IGNORED_SUBMODULES_LABEL);
    const submodule = makeRepository(SUBMODULE_TEXTS.label);
    const runSubmoduleGit = (argumentsList) => repository.checkGit([...FILE_PROTOCOL_ARGUMENTS, ...argumentsList]);
    const submoduleDirectory = addFixtureSubmodule(runSubmoduleGit, repository.directory, submodule.directory, SUBMODULE_DIRECTORY, QUIET_SUBMODULE_ARGUMENTS);
    repository.checkGit([GIT_COMMIT_COMMAND, GIT_QUIET_MESSAGE_OPTION, SUBMODULE_TEXTS.commitMessage]);
    repository.checkGit(SUBMODULE_BUMP_ARGUMENTS, { workingDirectory: submoduleDirectory });
    repository.checkGit(IGNORE_SUBMODULES_ARGUMENTS);
    repository.checkGit([GIT_ADD_COMMAND, SUBMODULE_DIRECTORY]);
    repository.writeFile(DEFAULT_FILE_PATH, VISIBLE_FILE_TEXT);
    repository.checkGit([GIT_ADD_COMMAND, DEFAULT_FILE_PATH]);
    return makeFixtureRecord(repository, { remove: removeTogether(repository.remove, submodule.remove) });
  },
  poisonedHost: () => {
    const repository = makeRepository(POISONED_LABEL);
    repository.writeFile(EXCLUDED_PATH, EXCLUDED_TEXT);
    const poison = join(repository.home, POISON_DIRECTORY);
    const globalGitDirectory = join(poison, GLOBAL_GIT_DIRECTORY);
    mkdirSync(globalGitDirectory, CREATE_PARENTS_OPTIONS);
    writeFileSync(join(poison, GLOBAL_CONFIGURATION_PATH), `${GLOBAL_CONFIGURATION_HEADER}${join(poison, GLOBAL_EXCLUDES_PATH)}${LINE_FEED}`);
    writeFixtureText(poison, { relativePath: GLOBAL_EXCLUDES_PATH, text: GLOBAL_EXCLUDES_TEXT });
    writeFileSync(join(globalGitDirectory, GLOBAL_ATTRIBUTES_PATH), GLOBAL_ATTRIBUTES_TEXT);
    const poisonedEnvironment = {
      ...readStrippedEnvironment(), HOME: poison, XDG_CONFIG_HOME: poison, LANG: FOREIGN_LOCALE, LC_ALL: FOREIGN_LOCALE,
    };
    return makeFixtureRecord(repository, { poisonedEnvironment, path: EXCLUDED_PATH });
  },
});
