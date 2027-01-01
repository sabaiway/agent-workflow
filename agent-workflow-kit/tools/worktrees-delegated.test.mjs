import assert from 'node:assert/strict';
import {
  existsSync, fstatSync, mkdirSync, openSync, readFileSync, realpathSync, symlinkSync, writeFileSync, writeSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import {
  AGENTS_FILE, DOCS_TREE, GATES, GIT_EXCLUDE, VSCODE_DIR, VSCODE_SETTINGS, WORKTREES,
} from '../references/scripts/shared/index.mjs';
import { writeFixtureJson, writeFixtureText } from '../references/scripts/test-support/index.mjs';
import { makeFixtureGit } from '../../scripts/testing/fixture-git.mjs';
import { makeFixtureRepo } from '../../scripts/testing/fixture-repo.mjs';
import { hermeticAdvisorDeps } from '../../scripts/testing/foreign-fixture.mjs';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../../scripts/testing/process-text/index.mjs';
import {
  GIT_ADD_ARGUMENTS, GIT_COMMIT_ARGUMENTS, gitIdentityOptions, makeTemporaryDirectory, removeDirectory,
} from '../../scripts/testing/repository-builders/index.mjs';
import { factFingerprint } from './ack-store.mjs';
import { WORKTREES_HOME_STEP } from '../../scripts/testing/agent-steps.mjs';
import { ACCESS_DENIED, makeCodedError } from './ensure.test/harness.test.mjs';
import { withGitPath } from './git-env.mjs';
import { writeApprovedPlan } from './plan-approval/approved-plan-harness.test.mjs';
import { buildRecommendations } from './recommendations.mjs';
import { shellQuoteArg } from './repo-lex.mjs';
import { copyTreeIfMissing, runCli } from './worktrees.mjs';
import { applySlot } from './write-lanes.mjs';

const WORKTREES_ITEM = 'worktrees-dir';
const WORKTREES_TOOL = 'worktrees.mjs';
const STOP_CODE = 'WORKTREES_STOP';
const STOP_EXIT = 1;
const PLAN_PATH = 'docs/plans/SEED-PROMPT-x.md';
const PLAN_TEXT = '# body\n';
const README_FILE = 'README.md';
const README_TEXT = 'fixture\n';
const AGENTS_TEXT = '# agents\n';
const NO_GATES = { gates: [] };
const EXCLUDED_PATHS = ['/docs/ai/', '/docs/plans/', '/.claude/', '/AGENTS.md', '/CLAUDE.md', '/node_modules', '/.vscode/', ''];
const MAIN_BRANCH_ARGUMENTS = ['-q', '-b', 'main'];
const COPIED_FILE = 'f.txt';
const BLOCKED_FILE = 'blocked.txt';
const TRUSTED_TEXT = 'trusted\n';
const RACED_TEXT = 'raced\n';
const PARTIAL_TEXT = 'partial writes stay complete\n';
const SHORT_WRITE_LENGTH = 3;
const LENGTH_ARGUMENT = 3;
const WRITE_FAILURE = 'EIO';
const READ_ONLY = 'EROFS';
const LINKED_SLUG = 'linkres';
const DENIED_SLUG = 'denied';
const SYMLINK_SETTINGS_SLUG = 'vssym';
const DIRECTORY_SETTINGS_SLUG = 'vsdir';
const RESUME_OPTIONS = ['--resume'];
const RESUME_REPORT_LEAD = 'resuming provision at ';
const BASE_SETTINGS_FILE = 'base.json';
const BASE_SETTINGS_TEXT = '{"editor.tabSize":2}\n';
const SETTINGS_REPORT_LEAD = "  .vscode: main's";
const SETTINGS_SKIPPED_REPORT = "  .vscode: main's .vscode/settings.json is not a regular file — skipped";
const ABSENT_PARENT = 'x-farm/deep';
const ABSENT_STOP_PARENT = 'grant-stop-farm/deep';
const RELATIVE_PARENT = '../rel-farm';
const LINKED_PROJECT_PARENT = '../linked-project-farm';
const MALFORMED_CONFIG = '{ nope';
const PARENT_FILE_TEXT = 'a file\n';
const GRANT_DIRECTORY_HELPER = 'worktreesGrantDir';
const GRANT_HOME_HELPER = 'worktreesGrantHoldsHome';
const GRANT_READERS = ['velocity-profile.mjs', 'apply-danger-check.mjs', 'recommendations.mjs'];

const toolsDirectory = import.meta.dirname;
const temporaryDirectory = makeTemporaryDirectory({ after });
const { runGit, checkGit } = makeFixtureGit({ environment: withGitPath({}), home: temporaryDirectory });

const readWorktreesCheck = (root) => {
  const slot = applySlot(WORKTREES_ITEM, { toolsDir: toolsDirectory, root });
  if (slot === null) throw new Error('worktrees-dir check line is absent');
  return slot.check;
};
const loadWorktreesExport = async (name) => {
  const worktreesModule = await import('./worktrees.mjs');
  if (!(name in worktreesModule)) throw new Error(`${name} is absent`);
  return worktreesModule[name];
};
const composeParentRefusal = (probeDirectory) =>
  `[worktrees] [agent-workflow-kit] the worktrees parent dir is not writable from this session: ${probeDirectory}`;

const makeProjectDirectory = (name) => {
  const repository = join(temporaryDirectory, name);
  writeFixtureText(repository, { relativePath: README_FILE, text: README_TEXT });
  return repository;
};
const writeProjectFiles = (repository) => {
  writeFixtureText(repository, { relativePath: AGENTS_FILE, text: AGENTS_TEXT });
  writeFixtureJson(repository, { relativePath: GATES, document: NO_GATES });
};
const makeRepository = (name) => {
  const repository = makeProjectDirectory(name);
  writeProjectFiles(repository);
  writeFixtureText(repository, { relativePath: PLAN_PATH, text: PLAN_TEXT });
  return repository;
};
const makeApprovedRepository = (name) => {
  const repository = makeProjectDirectory(name);
  const runAtRepository = (gitArguments) => checkGit(gitArguments, repository);
  makeFixtureRepo(runAtRepository, repository, MAIN_BRANCH_ARGUMENTS);
  runAtRepository(GIT_ADD_ARGUMENTS);
  runAtRepository([...gitIdentityOptions, ...GIT_COMMIT_ARGUMENTS]);
  writeFixtureText(repository, { relativePath: GIT_EXCLUDE, text: EXCLUDED_PATHS.join(LINE_FEED) });
  writeProjectFiles(repository);
  writeApprovedPlan(repository, PLAN_PATH);
  return repository;
};
const writeParentSetting = (repository, parentDirectory) =>
  writeFixtureJson(repository, { relativePath: WORKTREES, document: { parentDir: parentDirectory } });

const runProvision = (repository, { slug, resumeOptions = [], directoryOptions = [], dependencies = {} }) => {
  const outputLines = [];
  const errorLines = [];
  const provisionArguments = [
    'provision', slug, ...resumeOptions, '--plan', PLAN_PATH, '--as', `feature-${slug}.md`, ...directoryOptions,
  ];
  const exitCode = runCli(provisionArguments, {
    cwd: repository,
    git: runGit,
    log: (line) => outputLines.push(line),
    logError: (line) => errorLines.push(line),
    ...dependencies,
  });
  return { exitCode, outputLines, errorText: errorLines.join(LINE_FEED) };
};
const locateWorktree = (repository, slug) => join(dirname(repository), `${basename(repository)}--${slug}`);
const findSettingsReport = (outputLines) => outputLines.find((line) => line.startsWith(SETTINGS_REPORT_LEAD));

const captureError = (operation) => {
  const caughtErrors = [];
  try {
    operation();
  } catch (error) {
    caughtErrors.push(error);
  }
  assert.equal(caughtErrors.length, 1, 'the operation must throw exactly once');
  return caughtErrors[0];
};
const refuseReadOnly = () => { throw makeCodedError(READ_ONLY, 'read-only sandbox'); };
const refuseUnlink = () => { throw makeCodedError(ACCESS_DENIED, 'denied'); };
const failWrite = () => { throw makeCodedError(WRITE_FAILURE, 'injected failure'); };
const failAfterWrite = (...writeArguments) => {
  writeSync(...writeArguments);
  throw makeCodedError(WRITE_FAILURE, 'I/O failure');
};

const makeCopyFixture = (name, sourceText = TRUSTED_TEXT) => {
  const source = join(temporaryDirectory, `${name}-source.txt`);
  const worktree = join(temporaryDirectory, `${name}-worktree`);
  mkdirSync(worktree);
  writeFileSync(source, sourceText);
  return { source, worktree, destination: join(worktree, COPIED_FILE) };
};
const copyIntoWorktree = ({ source, worktree }, { relativePath = COPIED_FILE, dependencies }) => copyTreeIfMissing({
  srcAbs: source, dstAbs: join(worktree, relativePath), wtRoot: worktree, rel: relativePath, deps: dependencies,
});

describe('delegated finding 1 — a failed copy leaves no untrusted destination', () => {
  it('cleans bytes written by a failing descriptor write and reports a cleanup refusal exactly', () => {
    const fixture = makeCopyFixture('copy-failure');
    const blockedDestination = join(fixture.worktree, BLOCKED_FILE);
    const error = captureError(() => copyIntoWorktree(fixture, { dependencies: { write: failAfterWrite } }));
    const cleanupError = captureError(() => copyIntoWorktree(fixture, {
      relativePath: BLOCKED_FILE, dependencies: { write: failAfterWrite, unlink: refuseUnlink },
    }));
    assert.deepEqual(
      {
        removed: { code: error.code, message: error.message, destinationExists: existsSync(fixture.destination) },
        refused: {
          code: cleanupError.code,
          message: cleanupError.message,
          destinationExists: existsSync(blockedDestination),
        },
      },
      {
        removed: {
          code: STOP_CODE,
          message: '[agent-workflow-kit] copy failed (EIO) at f.txt — partial destination removed; re-run provision',
          destinationExists: false,
        },
        refused: {
          code: STOP_CODE,
          message: `[agent-workflow-kit] copy failed (EIO) at blocked.txt; cleanup failed (EACCES) — untrusted destination remains; remove it by hand: ${blockedDestination}`,
          destinationExists: true,
        },
      },
    );
  });

  it('refuses the source before destination creation when descriptor identity changed after lstat', () => {
    const fixture = makeCopyFixture('copy-swap');
    const error = captureError(() => copyIntoWorktree(fixture, {
      dependencies: {
        fstat: (descriptor) => {
          const sourceStatus = fstatSync(descriptor);
          return { isFile: () => true, dev: sourceStatus.dev, ino: sourceStatus.ino + 1 };
        },
      },
    }));
    assert.deepEqual(
      { code: error.code, message: error.message, destinationExists: existsSync(fixture.destination) },
      {
        code: STOP_CODE,
        message: '[agent-workflow-kit] copy source changed between lstat and open: f.txt',
        destinationExists: false,
      },
    );
  });

  it('retries partial descriptor writes until every source byte is copied', () => {
    const fixture = makeCopyFixture('copy-partial', PARTIAL_TEXT);
    const writtenLengths = [];
    copyIntoWorktree(fixture, {
      dependencies: {
        write: (...writeArguments) => {
          const shortLength = Math.min(SHORT_WRITE_LENGTH, writeArguments[LENGTH_ARGUMENT]);
          writtenLengths.push(shortLength);
          return writeSync(...writeArguments.with(LENGTH_ARGUMENT, shortLength));
        },
      },
    });
    assert.ok(writtenLengths.length > 1);
    assert.equal(readFileSync(fixture.destination, TEXT_ENCODING), PARTIAL_TEXT);
  });

  it('does not unlink a destination raced into place before exclusive open', () => {
    const fixture = makeCopyFixture('copy-raced-destination');
    const error = captureError(() => copyIntoWorktree(fixture, {
      dependencies: {
        open: (path, ...openArguments) => {
          if (path === fixture.destination) writeFileSync(fixture.destination, RACED_TEXT);
          return openSync(path, ...openArguments);
        },
      },
    }));
    assert.equal(error.code, STOP_CODE);
    assert.match(error.message, /copy destination changed between lstat and open/);
    assert.equal(readFileSync(fixture.destination, TEXT_ENCODING), RACED_TEXT);
  });
});

describe('delegated finding 2 — symlink-parent provision resumes by canonical identity', () => {
  it('provisions, fails after add, then resumes the registered canonical worktree', () => {
    const repository = makeApprovedRepository('symlink-resume-main');
    const realParent = join(temporaryDirectory, 'symlink-resume-real');
    const linkedParent = join(temporaryDirectory, 'symlink-resume-linked');
    const lexicalTarget = join(linkedParent, 'feature');
    const directoryOptions = ['--dir', lexicalTarget];
    mkdirSync(realParent);
    symlinkSync(realParent, linkedParent);
    const failedRun = runProvision(repository, { slug: LINKED_SLUG, directoryOptions, dependencies: { write: failWrite } });
    const realTarget = realpathSync(lexicalTarget);
    const resumedRun = runProvision(repository, { slug: LINKED_SLUG, resumeOptions: RESUME_OPTIONS, directoryOptions });
    assert.deepEqual(
      {
        firstCode: failedRun.exitCode,
        resumeCode: resumedRun.exitCode,
        resumeError: resumedRun.errorText,
        resumeReport: resumedRun.outputLines.find((line) => line.startsWith(RESUME_REPORT_LEAD)),
      },
      {
        firstCode: STOP_EXIT,
        resumeCode: SUCCESS_EXIT,
        resumeError: EMPTY_TEXT,
        resumeReport: `resuming provision at ${realTarget} (branch aw/linkres)`,
      },
    );
  });
});

describe('delegated finding 3 — access-positive writability stays unverified', () => {
  it('names one lane for each place of an unconfirmed worktrees parent', async (context) => {
    const repository = makeApprovedRepository('advisor-unverified-main');
    const probeDirectory = realpathSync(dirname(repository));
    await context.test('offers the harness grant and ack fallback with a home outside the repo parent', (caseContext) => {
      const home = makeTemporaryDirectory(caseContext);
      const { items } = buildRecommendations({ cwd: repository, deps: hermeticAdvisorDeps(home) });
      const item = items.find(({ key }) => key === WORKTREES_ITEM);
      const check = readWorktreesCheck(repository);
      const probedFact = JSON.stringify({ hosts: [], dirs: [probeDirectory] });
      assert.deepEqual(
        item && {
          variant: item.variant, lane: item.lane, what: item.what, benefit: item.benefit,
          check: item.check, apply: item.apply, detail: item.detail,
        },
        {
          variant: 'worktrees-dir', lane: 'harness',
          what: `write access to the worktrees parent dir ${probeDirectory} is not confirmed — provision may still stop`,
          benefit: 'parallel features — the host-specific write allowance or terminal fallback is surfaced before provision',
          check, apply: `${check} --apply --expect <digest>`,
          detail: `ack fallback, only on your word that this host ignores the settings key, instead of the grant: node ${shellQuoteArg(join(toolsDirectory, 'ack-write.mjs'))} --lane worktrees-dir --fingerprint ${factFingerprint(probedFact)} --cwd ${shellQuoteArg(repository)}`,
        },
      );
    });
    await context.test("offers the agent's step in the chat lane, never the user's own step, when the worktrees parent holds the home", () => {
      const { items } = buildRecommendations({ cwd: repository, deps: hermeticAdvisorDeps(repository) });
      const item = items.find(({ key }) => key === WORKTREES_ITEM);
      assert.deepEqual(
        item && {
          variant: item.variant, lane: item.lane, what: item.what,
          check: item.check, detail: item.detail, apply: item.apply,
        },
        {
          variant: 'worktrees-dir.home', lane: 'chat',
          what: `the worktrees parent dir ${probeDirectory} is the home or holds it — the kit grants no write surface there`,
          check: null, detail: null,
          apply: WORKTREES_HOME_STEP,
        },
      );
    });
  });
});

const grantStopRows = [
  { parentState: 'existing', arrangeExistingParent: (repository) => dirname(repository) },
  {
    parentState: 'absent',
    arrangeExistingParent: (repository) => {
      writeParentSetting(repository, join(temporaryDirectory, ABSENT_STOP_PARENT));
      return temporaryDirectory;
    },
  },
];

describe('spec:init-project/S41 — the provision stop prints the grant route line', () => {
  for (const { parentState, arrangeExistingParent } of grantStopRows) {
    it(`prints the ordered grant route and full fallback with the parent ${parentState}`, () => {
      const repository = makeApprovedRepository(`grant-stop-${parentState}-main`);
      const probeDirectory = realpathSync(arrangeExistingParent(repository));
      const gitCalls = [];
      const { exitCode, errorText } = runProvision(repository, {
        slug: DENIED_SLUG,
        dependencies: {
          git: (gitArguments) => { gitCalls.push([...gitArguments]); return runGit(gitArguments, repository); },
          mkdirPlain: refuseReadOnly,
        },
      });
      assert.equal(exitCode, STOP_EXIT, errorText);
      assert.deepEqual(gitCalls.filter(([command, operation]) => command === 'worktree' && operation === 'add'), []);
      const check = readWorktreesCheck(repository);
      assert.deepEqual(errorText.split(LINE_FEED), [
        composeParentRefusal(probeDirectory),
        `the kit's worktrees-dir item grants the configured worktrees parent on your yes: the agent runs ${check} and, on your yes on its result, its apply line by the consent route, then runs this command again; when that check refuses, prints nothing to change, or grants a dir that does not hold this command's target, use the terminal fallback below`,
        'Or run the full command yourself in a plain terminal:',
        `  cd ${shellQuoteArg(repository)} && node '${join(toolsDirectory, WORKTREES_TOOL).replace(/'/g, `'\\''`)}' provision denied --plan docs/plans/SEED-PROMPT-x.md --as feature-denied.md`,
        '(from the target repo root, when that checkout carries the kit at agent-workflow-kit/: node agent-workflow-kit/tools/worktrees.mjs provision denied --plan docs/plans/SEED-PROMPT-x.md --as feature-denied.md)',
      ]);
    });
  }

  it('exports each grant helper once and never calls either from a stop', () => {
    const source = readFileSync(join(toolsDirectory, WORKTREES_TOOL), TEXT_ENCODING);
    for (const name of [GRANT_DIRECTORY_HELPER, GRANT_HOME_HELPER]) {
      assert.equal(source.split(`export const ${name} = (`).length - 1, 1, `${name} export definition`);
      assert.equal([...source.matchAll(new RegExp(`\\b${name}\\s*\\(`, 'g'))].length, 0, `${name} must not be called`);
    }
  });
});

const grantDirectoryRows = [
  {
    configuration: 'absolute',
    arrangeParent: (repository) => {
      const realParent = join(temporaryDirectory, 'grant-dir-absolute-real');
      const linkedParent = join(temporaryDirectory, 'grant-dir-absolute-linked');
      mkdirSync(realParent);
      symlinkSync(realParent, linkedParent);
      writeParentSetting(repository, linkedParent);
      return realpathSync(realParent);
    },
  },
  {
    configuration: 'relative',
    arrangeParent: (repository) => {
      writeParentSetting(repository, RELATIVE_PARENT);
      return resolve(realpathSync(repository), RELATIVE_PARENT);
    },
  },
  { configuration: 'default', arrangeParent: (repository) => dirname(realpathSync(repository)) },
];
const parentFile = join(temporaryDirectory, 'grant-dir-parent-file');
const grantRefusalRows = [
  {
    refusal: 'malformed JSON',
    arrangeRefusal: (repository) => writeFixtureText(repository, { relativePath: WORKTREES, text: MALFORMED_CONFIG }),
    expectedError: /malformed JSON/,
  },
  {
    refusal: 'not a regular file',
    arrangeRefusal: (repository) => mkdirSync(join(repository, WORKTREES)),
    expectedError: /not a regular file/,
  },
  {
    refusal: 'not a plain directory',
    arrangeRefusal: (repository) => {
      const realDocuments = join(temporaryDirectory, 'grant-dir-real-ai');
      const documents = join(repository, DOCS_TREE);
      mkdirSync(realDocuments);
      removeDirectory(documents);
      symlinkSync(realDocuments, documents);
    },
    expectedError: /not a plain directory/,
  },
  {
    refusal: 'parentDir',
    arrangeRefusal: (repository) => {
      writeFileSync(parentFile, PARENT_FILE_TEXT);
      writeParentSetting(repository, parentFile);
    },
    expectedError: {
      code: STOP_CODE,
      message: `[agent-workflow-kit] docs/ai/worktrees.json: parentDir names an existing non-directory: ${parentFile}`,
    },
  },
];

describe('spec:init-project/S42 — one grant-dir derivation', () => {
  for (const { configuration, arrangeParent } of grantDirectoryRows) {
    it(`derives the ${configuration} parent through the real path without walking to an ancestor`, async () => {
      const repository = makeRepository(`grant-dir-${configuration}-main`);
      const expectedParent = arrangeParent(repository);
      const deriveGrantDirectory = await loadWorktreesExport(GRANT_DIRECTORY_HELPER);
      assert.equal(deriveGrantDirectory(repository), expectedParent);
    });
  }

  it('keeps an absent configured parent while the advisor probes its nearest existing ancestor', async () => {
    const repository = makeRepository('grant-dir-absent-main');
    const parentDirectory = join(temporaryDirectory, ABSENT_PARENT);
    writeParentSetting(repository, parentDirectory);
    const probedDirectories = [];
    buildRecommendations({
      cwd: repository,
      deps: {
        ...hermeticAdvisorDeps(repository),
        canWriteDir: (directory) => { probedDirectories.push(directory); return true; },
      },
    });
    assert.deepEqual(probedDirectories, [realpathSync(temporaryDirectory)]);
    assert.equal(existsSync(parentDirectory), false);
    const deriveGrantDirectory = await loadWorktreesExport(GRANT_DIRECTORY_HELPER);
    assert.equal(deriveGrantDirectory(repository), join(realpathSync(temporaryDirectory), ABSENT_PARENT));
  });

  it('derives the same parent from a symlinked project dir and its real root', async () => {
    const repository = makeRepository('grant-dir-linked-main');
    const linksDirectory = join(temporaryDirectory, 'grant-dir-project-links');
    mkdirSync(linksDirectory);
    const linkedRepository = join(linksDirectory, 'project');
    symlinkSync(repository, linkedRepository);
    writeParentSetting(repository, LINKED_PROJECT_PARENT);
    const deriveGrantDirectory = await loadWorktreesExport(GRANT_DIRECTORY_HELPER);
    assert.equal(deriveGrantDirectory(repository), resolve(realpathSync(repository), LINKED_PROJECT_PARENT));
    assert.equal(deriveGrantDirectory(linkedRepository), deriveGrantDirectory(repository));
  });

  for (const { refusal, arrangeRefusal, expectedError } of grantRefusalRows) {
    it(`refuses ${refusal} in the grant derivation`, async () => {
      const repository = makeRepository(`grant-dir-refused-${refusal.replaceAll(' ', '-')}`);
      arrangeRefusal(repository);
      const deriveGrantDirectory = await loadWorktreesExport(GRANT_DIRECTORY_HELPER);
      assert.throws(() => deriveGrantDirectory(repository), expectedError);
    });
  }

  it('holds the home itself and its ancestors but never a directory under it', async () => {
    const home = join(temporaryDirectory, 'grant-home');
    mkdirSync(home);
    const holdsHome = await loadWorktreesExport(GRANT_HOME_HELPER);
    assert.equal(holdsHome(home, home), true);
    assert.equal(holdsHome(dirname(home), home), true);
    assert.equal(holdsHome(join(home, 'under'), home), false);
  });

  it('holds the real directory targeted by a symlinked home', async () => {
    const realHome = join(temporaryDirectory, 'grant-real-home');
    const linkedHome = join(temporaryDirectory, 'grant-linked-home');
    mkdirSync(realHome);
    symlinkSync(realHome, linkedHome);
    const holdsHome = await loadWorktreesExport(GRANT_HOME_HELPER);
    assert.equal(holdsHome(realpathSync(realHome), linkedHome), true);
  });

  for (const readerFile of GRANT_READERS) {
    it(`${readerFile} imports the grant derivation without spelling it again`, () => {
      const source = readFileSync(join(toolsDirectory, readerFile), TEXT_ENCODING);
      const imports = [...source.matchAll(/^\s*import\s*\{([^}]+)\}\s*from\s*['"]\.\/worktrees\.mjs['"]/gm)];
      assert.ok(imports.some(([, bindings]) => /\bworktreesGrantDir\b/.test(bindings)), `${readerFile} must import worktreesGrantDir from ./worktrees.mjs`);
      assert.doesNotMatch(source, /\.parentDir|\bloadWorktreesConfig\b|\bresolveProbeDir\b/);
    });
  }
});

describe('delegated finding 4 — unsafe main .vscode/settings.json is never synthesized', () => {
  it('skips a symlinked settings file with the exact report and no destination', () => {
    const repository = makeApprovedRepository('vscode-symlink-main');
    writeFixtureText(repository, { relativePath: join(VSCODE_DIR, BASE_SETTINGS_FILE), text: BASE_SETTINGS_TEXT });
    symlinkSync(BASE_SETTINGS_FILE, join(repository, VSCODE_SETTINGS));
    const { exitCode, outputLines } = runProvision(repository, { slug: SYMLINK_SETTINGS_SLUG });
    const worktree = locateWorktree(repository, SYMLINK_SETTINGS_SLUG);
    assert.deepEqual(
      {
        code: exitCode,
        destinationExists: existsSync(join(worktree, VSCODE_SETTINGS)),
        report: findSettingsReport(outputLines),
      },
      { code: SUCCESS_EXIT, destinationExists: false, report: SETTINGS_SKIPPED_REPORT },
    );
  });

  it('skips a non-regular settings entry with the same exact report and no destination', () => {
    const repository = makeApprovedRepository('vscode-directory-main');
    mkdirSync(join(repository, VSCODE_DIR));
    mkdirSync(join(repository, VSCODE_SETTINGS));
    const provisioned = runProvision(repository, { slug: DIRECTORY_SETTINGS_SLUG });
    assert.equal(provisioned.exitCode, SUCCESS_EXIT, provisioned.errorText);
    const worktree = locateWorktree(repository, DIRECTORY_SETTINGS_SLUG);
    const resumed = runProvision(repository, { slug: DIRECTORY_SETTINGS_SLUG, resumeOptions: RESUME_OPTIONS });
    assert.deepEqual(
      {
        destinationExists: existsSync(join(worktree, VSCODE_SETTINGS)),
        report: findSettingsReport(resumed.outputLines),
      },
      { destinationExists: false, report: SETTINGS_SKIPPED_REPORT },
    );
  });
});
