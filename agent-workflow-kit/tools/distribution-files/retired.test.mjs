import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeFixtureRepo } from '../../../scripts/testing/fixture-repo.mjs';
import { LAST_FLAT_VERSION, readLastFlatBody, readPriorBody } from '../../../scripts/testing/flat-release.mjs';
import { hermeticGitEnv, stripGitLocationEnv, withGitPath } from '../git-env.mjs';
import { readDeployedScripts } from '../node-evidence.mjs';
import { KIT_FOLDER, SCRIPTS, PACKAGE_JSON, GIT_DIR, GIT_EXCLUDE, GATES, DOCS_TREE, LOCAL_HOOK } from '../../references/scripts/shared/index.mjs';
import { PRIOR_FILES, SCRIPT_PRIORS, digestOf } from '../script-priors/index.mjs';
import { SPECS_MODULES, ensureScripts } from './scripts.mjs';
import { main } from '../ensure-configs.mjs';

const kitRoot = fileURLToPath(new URL('../../', import.meta.url));
const bundleRoot = join(kitRoot, 'references', 'scripts');
const COMMAND = 'run.mjs';
const INSTALLER = 'install-git-hooks.mjs';
const SUPPORT = '_expect-shim.mjs';
const ARCHIVER = 'archive-caps.mjs';
const ARCHIVER_PATH = 'archives/archive-caps.mjs';
const ARCHIVER_SUITE = 'archive-caps.test.mjs';
const LATER_SUITE = 'archive-changelog.test.mjs';
const CHECKER = 'check-docs-size.mjs';
const READER = 'spec-schema.mjs';
const OWN_SUITE = 'own.test.mjs';
const LINK_TARGET = 'link-target';
const CHECKER_MODULE = 'docs-size';
const IGNORED_NAMES = ['index.mjs', 'project-root.mjs'];
const FLAT_SEEDS = ['archive-decisions.mjs', 'markdown-blocks.mjs'];
const NESTED_SUITE = 'nested/own.test.mjs';
const LINK_MARKER = '<link>';
const FIXTURE_PREFIX = 'retired-';
const FIXTURE_PACKAGE = '{"name":"fixture"}\n';
const GIT_HOME = 'git-home';
const REPEATED_RUNS = [1, 2];
const SUITE_SUFFIX = '.test.mjs';
const SEEDED = 'seeded';
const REFRESHED = 'refreshed';
const ALREADY_PRESENT = 'already-present';
const FAILED = 'failed';
const SKIPPED = 'skipped-no-node-evidence';
const WOULD_SEED = 'would-seed';
const WOULD_REFRESH = 'would-refresh';
const STORE_CURRENT = 'already-current\n';
const PERMISSION_DENIED = 'EACCES';
const NOT_FOUND = 'ENOENT';
const UNREADABLE = 'unreadable';
const LINK = 'link';
const DIRECTORY = 'directory';
const NO_FAILURE = 'none';
const WRITE_FAILURE = 'write';
const STORE_FAILURE = 'store';
const INTERRUPTED = 'interrupted';
const FATAL_FAILURES = [WRITE_FAILURE, STORE_FAILURE];
const SPECS_MODE = 'specs';
const FAILED_SPECS_MODE = 'failed-specs';
const ONLY_SCRIPTS_MODE = 'only-scripts';
const PLACE = 'place';
const REMOVE = 'remove';
const BOTH = 'both';
const IDLE = 'idle';
const VISIBLE = 'visible';
const HIDDEN = 'hidden';
const ERROR = 'error';
const EDITED_INSTALLER = '// my installer\n';
const NOT_A_SEED = '// not a seed\n';
const OWN_SUITE_BODY = '// my suite\n';
const NESTED_SUITE_BODY = '// nested\n';
const EDITED_FAMILY_BODY = '// refresh me\n';
const EDITED_BODY_PREFIX = '// my ';
const LINE_ENDING = '\n';
const LINE_BREAK_PATTERN = /\r?\n/g;
const HEAD_REFERENCE = 'HEAD';
const EMPTY_TEXT = '';
const SPACE = ' ';
const COLON = ':';
const WINDOWS_LINE_ENDING = '\r\n';
const REMOVAL_PREVIEW = 'would be removed';
const KEPT_PREVIEW = 'would be kept';
const REMOVAL_LABEL = ': removed —';
const USER_SUITE_LABEL = 'a suite of your own';
const GIT_NAME = 'git';
const REPOSITORY_QUESTION = 'rev-parse';
const IGNORE_QUESTION = 'check-ignore';
const INSIDE_WORK_TREE = '--is-inside-work-tree';
const GIT_QUESTIONS = [REPOSITORY_QUESTION, IGNORE_QUESTION];
const QUIET = '-q';
const GIT_FAILURE_STATUS = 128;
const SUCCESS_STATUS = 0;
const FAILURE_STATUS = 1;
const TEST_CONTEXT = 'NODE_TEST_CONTEXT';
const GIT_INDEX = `${GIT_DIR}/index`;
const INDEX_HEADER_LENGTH = 12;
const INDEX_VERSION_OFFSET = 4;
const INDEX_VERSION = 2;
const INDEX_SIGNATURE = 'DIRC';
const INDEX_HASH = 'sha1';
const FIRST_ARGUMENT = 0;
const SECOND_ARGUMENT = 1;
const TEXT_ENCODING = 'utf8';
const DETAIL_INDENT = 6;
const detailPrefix = `${SPACE.repeat(DETAIL_INDENT)}${SCRIPTS}/`;
const INDEX_NOT_FOUND = -1;
const EMPTY_LENGTH = 0;
const SEPARATOR_LENGTH = 1;
const ONE_LINE = 1;
const ONE_READ = 1;
const PREVIEW_ARGUMENTS = ['--reconcile', '--cwd'];
const DRY_RUN_ARGUMENT = '--dry-run';
const ONLY_ARGUMENT = '--only';
const CURRENT_SEEDS_LABEL = 'current';
const ABSENT_SEEDS_LABEL = 'absent';
const DRY_RUN_LABEL = 'dry';
const PLAIN_RUN_LABEL = 'plain';
const UNLINK_EVENT = 'unlink';
const WOULD_STORE = `ADR store: ${KIT_FOLDER}/archives/archive-decisions.mjs --ensure-current would run after the writes, bringing the store current or writing nothing when it already is`;
const NOT_ACCEPTED_LINE = `${KIT_FOLDER}/: the enforcement scripts were not accepted in this project, so no other kit script is placed`;
const BOUNDARY_LINE = 'git grep lists tracked and untracked files git does not ignore; the hooks dir and ignored files are yours to check';
const grepLine = `other files naming an old path: git grep -n -F --untracked ${PRIOR_FILES.map((name) => `-e ${name}`).join(' ')} -- . ':!${KIT_FOLDER}'`;
const isFlatLine = (line) => line.startsWith(`${SCRIPTS}/`) && !line.startsWith(`${KIT_FOLDER}/`);
const OUTSIDE_TREE_LINE = /(?:not|outside|no) (?:a )?(?:git )?work tree/i;
const REMOVAL_COUNT_LINE = /\b\d+ (?:flat files|files removed|files kept)\b/;
const PLACEMENT_LINE = /: absent — (?:would be )?placed from the bundled scripts$/;
const AFTER_REMOVAL_LINE = /a suite of your own|git grep|(?:not|outside|no) (?:a )?(?:git )?work tree/i;
const COMMIT_FACTS = [/one change/, /every branch/, /merge/, /commit/, /install/];

const readBundledBody = (path) => readFileSync(join(bundleRoot, path));
const formatFlatPath = (name) => `${SCRIPTS}/${name}`;
const formatRemovedLine = (name) => `${formatFlatPath(name)}: removed — the kit's scripts live in ${KIT_FOLDER}/`;
const formatKeptLine = (name, path) => `${formatFlatPath(name)}: kept — ${KIT_FOLDER}/${path} is not placed yet`;
const formatRefusedLine = (name, code) => `${formatFlatPath(name)}: not removed (${code}) — left for the next run`;
const formatForeignLine = (name) => `${formatFlatPath(name)}: differs from every body this kit knows it shipped — not the kit's, left as it stands; the kit's checks now run from ${KIT_FOLDER}/`;
const formatSuiteLine = (name) => `${formatFlatPath(name)}: ${USER_SUITE_LABEL} — the kit's hook runs no suite; add node --test ${formatFlatPath(name)} to ${LOCAL_HOOK} to keep it on every commit`;
const formatPlacedLine = (path) => `${KIT_FOLDER}/${path}: absent — placed from the bundled scripts`;
const readLayout = () => {
  const deployed = readDeployedScripts();
  const family = deployed.filter((entry) => !SPECS_MODULES.includes(entry.module) && entry.path !== COMMAND);
  return {
    deployed, byName: new Map(deployed.map((entry) => [basename(entry.path), entry.path])),
    family: family.map((entry) => entry.path), seeds: family.filter((entry) => entry.seed).map((entry) => entry.path),
  };
};
const writeBodies = (directory, { bodies, base = SCRIPTS }) => {
  for (const [name, body] of Object.entries(bodies)) {
    const path = join(directory, base, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, body);
  }
};
const writeFlatBodies = (directory, names) => writeBodies(directory, { bodies: Object.fromEntries(names.map((name) => [name, readLastFlatBody(name)])) });
const readBundledBodies = (paths) => Object.fromEntries(paths.map((path) => [path, readBundledBody(path)]));
const readSnapshot = (directory, { current = directory, entries = {} } = {}) => {
  for (const entry of readdirSync(current, { withFileTypes: true })) {
    const path = join(current, entry.name);
    if (entry.isDirectory()) readSnapshot(directory, { current: path, entries });
    else entries[relative(directory, path)] = entry.isFile() ? digestOf(readFileSync(path)) : LINK_MARKER;
  }
  return entries;
};
const exerciseTree = ({ layout, family = false, command = true, node = true }, exercise) => {
  const directory = mkdtempSync(join(tmpdir(), FIXTURE_PREFIX));
  try {
    mkdirSync(join(directory, DOCS_TREE), { recursive: true });
    if (node) writeFileSync(join(directory, PACKAGE_JSON), FIXTURE_PACKAGE);
    if (family) writeBodies(directory, { base: KIT_FOLDER, bodies: readBundledBodies(layout.deployed.map((entry) => entry.path).filter((path) => path !== COMMAND)) });
    if (command) writeBodies(directory, { base: KIT_FOLDER, bodies: readBundledBodies([COMMAND]) });
    return exercise(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
};
const runOutsideGit = () => ({ status: GIT_FAILURE_STATUS, stdout: EMPTY_TEXT, stderr: EMPTY_TEXT });
const runCurrentStore = () => ({ status: SUCCESS_STATUS, stdout: STORE_CURRENT, stderr: EMPTY_TEXT });
const readIndexDigest = (directory) => {
  const path = join(directory, GIT_INDEX);
  return existsSync(path) ? digestOf(readFileSync(path)) : undefined;
};
const guardWrite = (directory, { write, targetIndex }) => (...argumentsList) => {
  const target = argumentsList[targetIndex];
  assert.ok(relative(directory, String(target)).startsWith(`${KIT_FOLDER}/`), `no flat write: ${target}`);
  return write(...argumentsList);
};
const runScripts = (directory, { deps: dependencies = {}, ...options } = {}) => {
  const before = readIndexDigest(directory);
  const outcome = ensureScripts({ cwd: directory, kitRoot, ...options, deps: {
    git: runOutsideGit, spawnSync: runCurrentStore, ...dependencies,
    rename: guardWrite(directory, { write: dependencies.rename ?? renameSync, targetIndex: SECOND_ARGUMENT }),
    link: guardWrite(directory, { write: dependencies.link ?? linkSync, targetIndex: SECOND_ARGUMENT }),
    writeFile: guardWrite(directory, { write: dependencies.writeFile ?? writeFileSync, targetIndex: FIRST_ARGUMENT }),
  } });
  assert.equal(readIndexDigest(directory), before, 'the index is byte-identical');
  assert.equal(outcome.failed, outcome.token === FAILED);
  assert.deepEqual(outcome.lines.filter((line) => REMOVAL_COUNT_LINE.test(line)), [], 'no removal count line');
  return outcome;
};
const assertLine = (outcome, line) => assert.ok(outcome.lines.includes(line), `missing line: ${line}\n${outcome.lines.join(LINE_ENDING)}`);
const assertWouldRemove = (outcome, name) => assert.ok(outcome.lines.some((line) => line.startsWith(`${formatFlatPath(name)}:`) && line.includes(REMOVAL_PREVIEW)), formatFlatPath(name));
const assertWouldKeep = (outcome, { name, path }) => assert.ok(outcome.lines.some((line) => line.startsWith(`${formatFlatPath(name)}:`) && line.includes(KEPT_PREVIEW) && line.includes(`${KIT_FOLDER}/${path}`)));
const assertStoreBeforeFlatLines = (outcome) => {
  const storeIndex = outcome.lines.indexOf(WOULD_STORE);
  const flatIndexes = outcome.lines.flatMap((line, index) => isFlatLine(line) || [grepLine, BOUNDARY_LINE].includes(line) ? [index] : []);
  assert.ok(storeIndex !== INDEX_NOT_FOUND && flatIndexes.length > EMPTY_LENGTH && flatIndexes.every((index) => index > storeIndex), `the would line before every flat line:\n${outcome.lines.join(LINE_ENDING)}`);
};
const assertNoRemovalFollowup = (outcome) => assert.deepEqual(outcome.lines.filter((line) => AFTER_REMOVAL_LINE.test(line)), []);
const assertBundledBodies = (directory, paths) => {
  for (const path of paths) assert.equal(digestOf(readFileSync(join(directory, KIT_FOLDER, path))), digestOf(readBundledBody(path)));
};
const assertSeedLines = (outcome, paths) => {
  assertLine(outcome, NOT_ACCEPTED_LINE);
  for (const path of paths) assertLine(outcome, formatPlacedLine(path));
};
const assertSeedListing = (directory, layout) => assert.deepEqual(Object.keys(readSnapshot(join(directory, KIT_FOLDER))).sort(), [...layout.seeds, COMMAND].sort());
const recordReads = (reads, stringify = false) => (path, ...options) => {
  reads.push(stringify ? String(path) : path);
  return readFileSync(path, ...options);
};
const createError = (code, message = code) => Object.assign(new Error(message), { code });
const assertGitQuestions = (calls) => assert.ok(calls.every(({ args: argumentsList }) => GIT_QUESTIONS.includes(argumentsList[FIRST_ARGUMENT]) && !argumentsList.some((argument) => argument.includes(HEAD_REFERENCE))));
const initializeGit = (directory) => {
  const home = join(directory, GIT_HOME);
  mkdirSync(home);
  const environment = withGitPath(hermeticGitEnv({}, home));
  makeFixtureRepo((argumentsList) => {
    const gitAnswer = spawnSync(GIT_NAME, argumentsList, { cwd: directory, env: environment, encoding: TEXT_ENCODING });
    assert.equal(gitAnswer.status, SUCCESS_STATUS, gitAnswer.stderr);
  }, directory, [QUIET]);
  const header = Buffer.alloc(INDEX_HEADER_LENGTH);
  header.write(INDEX_SIGNATURE);
  header.writeUInt32BE(INDEX_VERSION, INDEX_VERSION_OFFSET);
  writeFileSync(join(directory, GIT_INDEX), Buffer.concat([header, createHash(INDEX_HASH).update(header).digest()]));
  const calls = [];
  const runGit = (...invocation) => {
    const [command, argumentsList, options] = invocation;
    calls.push({ command, args: argumentsList, placed: existsSync(join(directory, KIT_FOLDER, ARCHIVER_PATH)) });
    assert.equal(options.cwd, directory);
    assert.equal(command, GIT_NAME);
    assert.deepEqual(options.env, stripGitLocationEnv(options.env));
    assert.ok(!Object.hasOwn(options.env, TEST_CONTEXT), TEST_CONTEXT);
    return spawnSync(command, argumentsList, { ...options, env: environment });
  };
  return { calls, git: runGit };
};
const assertReplacement = (directory, { outcome, name, path }) => {
  assertLine(outcome, path ? formatKeptLine(name, path) : formatRemovedLine(name));
  assert.equal(existsSync(join(directory, formatFlatPath(name))), Boolean(path), name);
};
const assertCommandKept = (outcome, name) => assertLine(outcome, formatKeptLine(name, COMMAND));
const assertNoUnexpectedFlatLines = (outcome, names) => assert.ok(!outcome.lines.some((line) => isFlatLine(line) && !names.some((name) => line.startsWith(`${formatFlatPath(name)}:`))), 'no flat line for a file the tree does not hold');

describe('spec:distribution-files/S29 the flat component and the command prerequisite', () => {
  it('the flat installer, shipped or edited, accepts the family and removes only replaceable kit files', () => {
    const layout = readLayout();
    for (const edited of [false, true]) exerciseTree({ layout }, (directory) => {
      writeFlatBodies(directory, PRIOR_FILES);
      if (edited) writeBodies(directory, { bodies: { [INSTALLER]: EDITED_INSTALLER } });
      const links = [];
      const outcome = runScripts(directory, { deps: { link: (source, target) => {
        links.push(relative(join(directory, KIT_FOLDER), target));
        return linkSync(source, target);
      } } });
      assert.equal(outcome.token, SEEDED);
      assert.deepEqual(links.sort(), [...layout.family].sort(), 'every absent family file placed create-only');
      assertBundledBodies(directory, layout.family);
      for (const name of PRIOR_FILES) {
        const path = layout.byName.get(name);
        if (edited && name === INSTALLER) {
          assertLine(outcome, formatForeignLine(name));
          continue;
        }
        assertReplacement(directory, { outcome, name, path: path && !layout.family.includes(path) ? path : undefined });
      }
    });
  });
  it('a flat seed alone accepts nothing: every seed entry placed with the not-accepted line, that flat file removed; index and project-root are never read or named', () => {
    const layout = readLayout();
    for (const name of FLAT_SEEDS) exerciseTree({ layout }, (directory) => {
      writeFlatBodies(directory, [name]);
      writeBodies(directory, { bodies: Object.fromEntries(IGNORED_NAMES.map((ignored) => [ignored, NOT_A_SEED])) });
      const reads = [];
      const outcome = runScripts(directory, { deps: { readFile: recordReads(reads, true) } });
      assert.equal(outcome.token, SEEDED);
      assertSeedLines(outcome, layout.seeds);
      assertLine(outcome, formatRemovedLine(name));
      assertSeedListing(directory, layout);
      assertBundledBodies(directory, layout.seeds);
      for (const ignored of IGNORED_NAMES) {
        assert.ok(!reads.includes(join(directory, formatFlatPath(ignored))));
        assert.ok(!outcome.lines.some((line) => line.includes(formatFlatPath(ignored))));
      }
      assert.equal(existsSync(join(directory, formatFlatPath(name))), false);
    });
  });
  it('flat pairs supply Node evidence but no acceptance, every seed entry placed; suites alone skip, an archiver waits, and no cell answers not-placed', () => {
    const layout = readLayout();
    const suites = PRIOR_FILES.filter((name) => name.endsWith(SUITE_SUFFIX));
    const rows = [
      { names: [CHECKER, READER, ...suites, SUPPORT], token: SEEDED, command: true },
      { names: [...suites, SUPPORT], token: SKIPPED, command: false },
      { names: [ARCHIVER], token: SEEDED, command: true },
      { names: [], token: SEEDED, command: true },
    ];
    for (const row of rows) exerciseTree({ layout, command: row.command, node: row.names.length === EMPTY_LENGTH }, (directory) => {
      writeFlatBodies(directory, row.names);
      const before = readSnapshot(directory);
      const reads = [];
      const outcome = runScripts(directory, { deps: { readFile: recordReads(reads) } });
      assert.equal(outcome.token, row.token);
      if (!row.command) {
        assert.deepEqual([reads, readSnapshot(directory)], [[], before]);
        assertNoRemovalFollowup(outcome);
        return;
      }
      assertSeedLines(outcome, layout.seeds);
      for (const name of row.names) assertReplacement(directory, { outcome, name, path: layout.byName.get(name) });
      assertSeedListing(directory, layout);
      if (!row.names.every((name) => layout.byName.get(name))) return;
      for (const name of row.names) assert.equal(readSnapshot(directory)[formatFlatPath(name)], before[formatFlatPath(name)], `${name} left as it stood`);
      assertNoRemovalFollowup(outcome);
      assertNoUnexpectedFlatLines(outcome, row.names);
    });
  });
  it('without run.mjs the installer witness places the family but keeps every kit flat file naming run.mjs', () => {
    const layout = readLayout();
    exerciseTree({ layout, command: false }, (directory) => {
      writeFlatBodies(directory, PRIOR_FILES);
      const outcome = runScripts(directory);
      assert.equal(outcome.token, SEEDED);
      assert.equal(existsSync(join(directory, KIT_FOLDER, COMMAND)), false);
      for (const name of PRIOR_FILES) {
        assertCommandKept(outcome, name);
        assert.equal(digestOf(readFileSync(join(directory, formatFlatPath(name)))), digestOf(readLastFlatBody(name)));
      }
      assertNoRemovalFollowup(outcome);
    });
  });
});

const readCatalogBodies = (name, layout) => {
  const path = layout.byName.get(name);
  const earlierBodies = SCRIPT_PRIORS.filter(({ file, lastShipped }) => file === name && lastShipped !== LAST_FLAT_VERSION)
    .map(readPriorBody);
  return [...earlierBodies, readLastFlatBody(name), ...(path ? [readBundledBody(path)] : [])];
};
const checkRemoval = (directory, { name, body }) => {
  writeBodies(directory, { bodies: { [name]: body } });
  const outcome = runScripts(directory);
  assertLine(outcome, formatRemovedLine(name));
  assert.equal(outcome.token, REFRESHED);
  assert.equal(existsSync(join(directory, formatFlatPath(name))), false);
};
const createNonregularTarget = (directory, { target, kind }) => {
  if (kind === LINK) {
    const linkTarget = join(directory, LINK_TARGET);
    renameSync(target, linkTarget);
    symlinkSync(linkTarget, target);
  }
  if (kind === DIRECTORY) {
    unlinkSync(target);
    mkdirSync(target);
  }
};
const assertLeftLine = (outcome, { name, kind }) => {
  if (kind === PERMISSION_DENIED) return assertLine(outcome, formatRefusedLine(name, kind));
  if (kind === NOT_FOUND) return assert.ok(!outcome.lines.some((line) => line.startsWith(`${formatFlatPath(name)}:`)));
  assert.ok(outcome.lines.some((line) => line.includes(formatFlatPath(name)) && (kind === UNREADABLE ? line.includes(PERMISSION_DENIED) : line.includes(LINK) || line.includes(DIRECTORY))));
};

describe('spec:distribution-files/S30 body classification and files left in place', () => {
  it('catalog bodies by flat name and bundled deployed bodies, LF and CRLF, are removed', () => {
    const layout = readLayout();
    const rows = PRIOR_FILES.flatMap((name) => readCatalogBodies(name, layout).flatMap((body) => [
      { name, body }, { name, body: Buffer.from(body.toString().replace(LINE_BREAK_PATTERN, WINDOWS_LINE_ENDING)) },
    ]));
    for (const row of rows) exerciseTree({ layout, family: true }, (directory) => checkRemoval(directory, row));
  });
  it('other bytes, including a catalog body under the wrong flat name, are named on every plain and dry run and never touched', () => {
    const layout = readLayout();
    for (const dryRun of [false, true]) exerciseTree({ layout, family: true }, (directory) => {
      writeBodies(directory, { bodies: Object.fromEntries(PRIOR_FILES.map((name) => [name, name === ARCHIVER ? readLastFlatBody(INSTALLER) : `${EDITED_BODY_PREFIX}${name}${LINE_ENDING}`])) });
      const before = readSnapshot(directory);
      for (const repeat of REPEATED_RUNS) {
        const outcome = runScripts(directory, { dryRun });
        for (const name of PRIOR_FILES) assertLine(outcome, formatForeignLine(name));
        assert.deepEqual(readSnapshot(directory), before, `run ${repeat}`);
        assert.equal(outcome.token, ALREADY_PRESENT);
        assertNoRemovalFollowup(outcome);
      }
    });
  });
  it("unreadable files, failed unlinks, ENOENT, links and directories are left without failing or reporting a kit suite as the user's", () => {
    const layout = readLayout();
    for (const kind of [UNREADABLE, PERMISSION_DENIED, NOT_FOUND, LINK, DIRECTORY]) exerciseTree({ layout, family: true }, (directory) => {
      writeFlatBodies(directory, [SUPPORT, ARCHIVER_SUITE, LATER_SUITE]);
      const target = join(directory, formatFlatPath(ARCHIVER_SUITE));
      createNonregularTarget(directory, { target, kind });
      const reads = [];
      const before = readSnapshot(directory);
      const outcome = runScripts(directory, { deps: {
        readFile: (path, ...options) => {
          reads.push(path);
          if (path === target && kind === UNREADABLE) throw createError(PERMISSION_DENIED, `${PERMISSION_DENIED}: fixture`);
          return readFileSync(path, ...options);
        },
        unlink: (path) => {
          if (path === target && [PERMISSION_DENIED, NOT_FOUND].includes(kind)) throw createError(kind, `${kind}: fixture`);
          return unlinkSync(path);
        },
      } });
      assert.equal(outcome.token, REFRESHED);
      assertLine(outcome, formatRemovedLine(SUPPORT));
      assertLine(outcome, formatRemovedLine(LATER_SUITE));
      assert.ok(lstatSync(target));
      assert.equal(readSnapshot(directory)[formatFlatPath(ARCHIVER_SUITE)], before[formatFlatPath(ARCHIVER_SUITE)]);
      assert.ok(!outcome.lines.includes(formatSuiteLine(ARCHIVER_SUITE)));
      assert.ok(reads.filter((path) => path === target).length <= ONE_READ, 'reuse classification without a second read');
      assertLeftLine(outcome, { name: ARCHIVER_SUITE, kind });
      if (kind === LINK) assert.equal(digestOf(readFileSync(join(directory, LINK_TARGET))), before[LINK_TARGET]);
    });
  });
});

const assertRemovalOrder = (outcome, { events, removed }) => {
  assert.equal(outcome.token, REFRESHED);
  assert.ok(events.indexOf(UNLINK_EVENT) > events.lastIndexOf(WRITE_FAILURE));
  assert.ok(events.indexOf(UNLINK_EVENT) > events.indexOf(STORE_FAILURE));
  for (const name of removed) assertLine(outcome, formatRemovedLine(name));
};
const assertInterruptedRemoval = (directory, outcome) => {
  assertLine(outcome, formatRefusedLine(ARCHIVER_SUITE, PERMISSION_DENIED));
  const next = runScripts(directory);
  assertLine(next, formatRemovedLine(ARCHIVER_SUITE));
  assert.ok(!next.lines.includes(formatRemovedLine(SUPPORT)));
};
const assertRemovalAttempt = (directory, { failure, outcome, events, removed }) => {
  if (FATAL_FAILURES.includes(failure)) {
    assert.equal(outcome.token, FAILED);
    assert.deepEqual(removed, []);
    assertNoRemovalFollowup(outcome);
    return;
  }
  assertRemovalOrder(outcome, { events, removed });
  if (failure === INTERRUPTED) assertInterruptedRemoval(directory, outcome);
};
const assertRemovalPreviews = (directory, { outcome, dryRun, before }) => {
  for (const name of [SUPPORT, READER]) {
    if (dryRun) assertWouldRemove(outcome, name);
    else assertLine(outcome, formatRemovedLine(name));
  }
  if (dryRun) {
    assert.deepEqual(readSnapshot(directory), before);
    assertWouldKeep(outcome, { name: ARCHIVER, path: ARCHIVER_PATH });
    assertStoreBeforeFlatLines(outcome);
    return;
  }
  assertLine(outcome, formatKeptLine(ARCHIVER, ARCHIVER_PATH));
  const next = runScripts(directory);
  assert.equal(next.token, ALREADY_PRESENT);
  assertNoRemovalFollowup(next);
};
const assertSuiteFollowup = (outcome, { recorded, realGit }) => {
  if (!realGit) {
    assert.ok(!outcome.lines.includes(grepLine));
    assert.equal(outcome.lines.filter((line) => OUTSIDE_TREE_LINE.test(line)).length, ONE_LINE);
    return;
  }
  assertLine(outcome, grepLine);
  assertLine(outcome, BOUNDARY_LINE);
  assert.ok(outcome.lines.indexOf(grepLine) > outcome.lines.findLastIndex((line) => line.includes(USER_SUITE_LABEL)));
  assert.ok(outcome.lines.indexOf(BOUNDARY_LINE) > outcome.lines.indexOf(grepLine));
  assert.ok(recorded.calls.some(({ args: argumentsList }) => argumentsList[FIRST_ARGUMENT] === REPOSITORY_QUESTION && argumentsList.includes(INSIDE_WORK_TREE)));
  assertGitQuestions(recorded.calls);
};

describe('spec:distribution-files/S34 removal order, tokens, previews and follow-up lines', () => {
  it('removal follows the last write and successful store run; a stopped removal converges and a failed run never removes', () => {
    const layout = readLayout();
    for (const failure of [NO_FAILURE, WRITE_FAILURE, STORE_FAILURE, INTERRUPTED]) exerciseTree({ layout, family: true }, (directory) => {
      writeFlatBodies(directory, [SUPPORT, ARCHIVER_SUITE]);
      const [editedFamilyPath] = layout.family;
      writeBodies(directory, { base: KIT_FOLDER, bodies: { [editedFamilyPath]: EDITED_FAMILY_BODY } });
      const events = [];
      const removed = [];
      const outcome = runScripts(directory, { deps: {
        rename: (source, target) => {
          events.push(WRITE_FAILURE);
          if (failure === WRITE_FAILURE) throw createError(PERMISSION_DENIED);
          return renameSync(source, target);
        },
        spawnSync: () => {
          events.push(STORE_FAILURE);
          return { status: failure === STORE_FAILURE ? FAILURE_STATUS : SUCCESS_STATUS, stdout: STORE_CURRENT, stderr: EMPTY_TEXT };
        },
        unlink: (path) => {
          if (failure === INTERRUPTED && removed.length) throw createError(PERMISSION_DENIED);
          events.push(UNLINK_EVENT);
          unlinkSync(path);
          removed.push(basename(path));
        },
      } });
      assertRemovalAttempt(directory, { failure, outcome, events, removed });
      const final = runScripts(directory);
      assert.equal(final.token, FATAL_FAILURES.includes(failure) ? REFRESHED : ALREADY_PRESENT);
      if (!FATAL_FAILURES.includes(failure)) assertNoRemovalFollowup(final);
    });
  });
  it('a declined removal beside absent seeds seeds them; beside current seeds it refreshes with no placement line; a dry run previews standing replacements and keeps only absent ones, after the would line', () => {
    const layout = readLayout();
    const rows = [
      { seedsStand: false, dryRun: false, token: SEEDED }, { seedsStand: false, dryRun: true, token: WOULD_SEED },
      { seedsStand: true, dryRun: false, token: REFRESHED }, { seedsStand: true, dryRun: true, token: WOULD_REFRESH },
    ];
    for (const { seedsStand, dryRun, token } of rows) exerciseTree({ layout }, (directory) => {
      writeFlatBodies(directory, [SUPPORT, READER, ARCHIVER]);
      const paths = [layout.byName.get(READER), ...(seedsStand ? layout.seeds : [])];
      writeBodies(directory, { base: KIT_FOLDER, bodies: readBundledBodies(paths) });
      const description = `seeds ${seedsStand ? CURRENT_SEEDS_LABEL : ABSENT_SEEDS_LABEL}, ${dryRun ? DRY_RUN_LABEL : PLAIN_RUN_LABEL}`;
      const before = readSnapshot(directory);
      const outcome = runScripts(directory, { dryRun });
      assert.equal(outcome.token, token, description);
      assertLine(outcome, NOT_ACCEPTED_LINE);
      const placed = outcome.lines.filter((line) => line.startsWith(`${KIT_FOLDER}/`) && PLACEMENT_LINE.test(line)).map((line) => line.slice(KIT_FOLDER.length + SEPARATOR_LENGTH, line.indexOf(COLON)));
      assert.deepEqual(placed.sort(), seedsStand ? [] : [...layout.seeds].sort(), description);
      assertRemovalPreviews(directory, { outcome, dryRun, before });
    });
  });
  it('a dry run counts its own due family placements without writing', () => {
    const layout = readLayout();
    exerciseTree({ layout }, (directory) => {
      writeFlatBodies(directory, [INSTALLER, ARCHIVER]);
      const before = readSnapshot(directory);
      const outcome = runScripts(directory, { dryRun: true });
      assert.equal(outcome.token, WOULD_SEED);
      for (const name of [INSTALLER, ARCHIVER]) assertWouldRemove(outcome, name);
      assert.deepEqual(readSnapshot(directory), before);
    });
  });
  it('the CLI hands in the specs preview, but a failed specs op or --only scripts hands in none', () => {
    const layout = readLayout();
    for (const mode of [SPECS_MODE, FAILED_SPECS_MODE, ONLY_SCRIPTS_MODE]) exerciseTree({ layout, command: mode === FAILED_SPECS_MODE }, (directory) => {
      writeFlatBodies(directory, [CHECKER, READER]);
      const before = readSnapshot(directory);
      const outcome = main([...PREVIEW_ARGUMENTS, directory, DRY_RUN_ARGUMENT, ...(mode === ONLY_SCRIPTS_MODE ? [ONLY_ARGUMENT, SCRIPTS] : [])], { kitRoot, deps: {
        git: runOutsideGit, readFile: (path, ...options) => {
          if (mode === FAILED_SPECS_MODE && path === join(bundleRoot, CHECKER_MODULE, CHECKER)) throw createError(PERMISSION_DENIED);
          return readFileSync(path, ...options);
        },
      } });
      const details = { lines: outcome.stdout.split(LINE_ENDING).filter((line) => line.startsWith(detailPrefix)).map((line) => line.slice(DETAIL_INDENT)) };
      assert.equal(outcome.code, mode === FAILED_SPECS_MODE ? FAILURE_STATUS : SUCCESS_STATUS, outcome.stderr);
      for (const name of [CHECKER, READER]) {
        if (mode === SPECS_MODE) assertWouldRemove(details, name);
        else assertWouldKeep(details, { name, path: mode === FAILED_SPECS_MODE ? layout.byName.get(name) : COMMAND });
      }
      assert.deepEqual(readSnapshot(directory), before);
    });
  });
  it('without the command a plain or dry run keeps flat files, including ones with no replacement', () => {
    const layout = readLayout();
    for (const dryRun of [false, true]) exerciseTree({ layout, family: true, command: false }, (directory) => {
      writeFlatBodies(directory, PRIOR_FILES);
      const before = readSnapshot(directory);
      const outcome = runScripts(directory, { dryRun });
      assert.equal(outcome.token, ALREADY_PRESENT);
      for (const name of PRIOR_FILES) {
        if (dryRun) assertWouldKeep(outcome, { name, path: COMMAND });
        else assertCommandKept(outcome, name);
      }
      if (dryRun) assertStoreBeforeFlatLines(outcome);
      assert.deepEqual(readSnapshot(directory), before);
      assertNoRemovalFollowup(outcome);
    });
  });
  it('only removal runs print user suite lines, then git grep and its boundary, or one outside-work-tree line', () => {
    const layout = readLayout();
    const rows = [false, true].flatMap((realGit) => [false, true].map((dryRun) => ({ realGit, dryRun })));
    for (const { realGit, dryRun } of rows) exerciseTree({ layout, family: true }, (directory) => {
      const recorded = realGit ? initializeGit(directory) : { git: runOutsideGit, calls: [] };
      writeFlatBodies(directory, [SUPPORT]);
      writeBodies(directory, { bodies: { [ARCHIVER_SUITE]: OWN_SUITE_BODY, [OWN_SUITE]: OWN_SUITE_BODY, [NESTED_SUITE]: NESTED_SUITE_BODY } });
      const outcome = runScripts(directory, { dryRun, deps: { git: recorded.git } });
      assert.equal(outcome.token, dryRun ? WOULD_REFRESH : REFRESHED);
      assert.deepEqual(outcome.lines.filter((line) => line.includes(USER_SUITE_LABEL)).sort(), [ARCHIVER_SUITE, OWN_SUITE].map(formatSuiteLine).sort());
      const lastRemoval = outcome.lines.findLastIndex((line) => line.includes(dryRun ? REMOVAL_PREVIEW : REMOVAL_LABEL));
      assert.ok(outcome.lines.indexOf(formatSuiteLine(OWN_SUITE)) > lastRemoval);
      assertSuiteFollowup(outcome, { recorded, realGit });
      if (dryRun) return;
      const next = runScripts(directory, { deps: { git: recorded.git } });
      assert.equal(next.token, ALREADY_PRESENT);
      assertNoRemovalFollowup(next);
    });
  });
});

const assertCommitLine = (lines, action) => {
  if (!lines.length) return;
  const [line] = lines;
  assert.ok(line.includes(`${KIT_FOLDER}/`) && COMMIT_FACTS.every((fact) => fact.test(line)));
  if ([REMOVE, BOTH].includes(action)) assert.ok(line.includes(formatFlatPath(SUPPORT)));
};

describe('spec:distribution-files/S35 commit the move together in visible deployments', () => {
  it('placements or removals print one commit line after check-ignore; hidden, error and idle runs print none and never read HEAD', () => {
    const layout = readLayout();
    const rows = [PLACE, REMOVE, BOTH, IDLE].flatMap((action) => [VISIBLE, HIDDEN, ERROR].map((visibility) => ({ action, visibility })));
    for (const { action, visibility } of rows) exerciseTree({ layout, family: [REMOVE, IDLE].includes(action) }, (directory) => {
      const recorded = initializeGit(directory);
      if (visibility === HIDDEN) writeFileSync(join(directory, GIT_EXCLUDE), `${KIT_FOLDER}/${LINE_ENDING}`);
      if ([PLACE, BOTH].includes(action)) writeBodies(directory, { bodies: { [INSTALLER]: EDITED_INSTALLER } });
      if ([REMOVE, BOTH].includes(action)) writeFlatBodies(directory, [SUPPORT]);
      const outcome = runScripts(directory, { deps: { git: (...invocation) => {
        const gitAnswer = recorded.git(...invocation);
        const [, argumentsList] = invocation;
        return visibility === ERROR && argumentsList[FIRST_ARGUMENT] === IGNORE_QUESTION ? runOutsideGit() : gitAnswer;
      } } });
      const lines = outcome.lines.filter((line) => line.includes(GATES) && line.includes(PACKAGE_JSON));
      assert.equal(lines.length, visibility === VISIBLE && action !== IDLE ? ONE_LINE : EMPTY_LENGTH, outcome.lines.join(LINE_ENDING));
      assertCommitLine(lines, action);
      if (action !== IDLE) assert.ok(recorded.calls.some(({ args: argumentsList, placed }) => argumentsList.join(SPACE) === `${IGNORE_QUESTION} ${QUIET} ${KIT_FOLDER}` && placed), 'check-ignore after placement');
      assertGitQuestions(recorded.calls);
    });
  });
});
