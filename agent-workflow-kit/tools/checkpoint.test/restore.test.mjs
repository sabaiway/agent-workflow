import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED, SPACE, SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import {
  GIT_ADD_COMMAND, GIT_HEAD, GIT_IGNORE_FILE, GIT_REVISION_COMMAND, makeEnvironment, runGit,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { HEAD_BASELINE } from '../dispatch-record.mjs';
import { FIRST_RETRY, alphaPlan, writeCheckpointPlan } from '../dispatch.test/dispatch-files.test.mjs';
import {
  AI_DIRECTORY, ALPHA_STEM, BASE_PATH, BETA_STEM, CHANGED_TEXT, COMMITTED_KIND, COMMIT_REFUSAL, DEPENDENCY_PATH,
  DOCS_DIRECTORY, EMPTY_LIST, FIRST_SESSION, HIDDEN_DELIVERABLES, HIDDEN_DELIVERABLE_PATH, LEDGER_REFUSAL,
  LOCAL_SETTINGS, MCP_SETTINGS, OPEN_THREAD, PATH_SEPARATOR, PLANS_DIRECTORY, PLANS_PREFIX, PROJECT_SETTINGS,
  REFUSAL_EXIT, RESTORE_PROOF, SEQUENCE_REFUSAL, THREAD_NONCE, USAGE_EXIT, assertRefused, assertStateUnchanged,
  assertSuccess, freezeFixture, makeCheckpointFixture, makeLiteralPattern, makeNamedRefusal, makePlainDirectory,
  BRIEF_PREFIX, FIRST_BRIEF_SUFFIX, assertExitReasons, normalizeSpawnOutcome,
} from '../dispatch.test/harness.test.mjs';
import {
  ACCEPTANCE_FAILURE, MALFORMED_LEDGER_LINE, SUCCESS_OUTCOME, WAVE_THRESHOLDS, assertLedgerPrefix, makeDispatchRecord, makeRegistrationRecord,
  makeReturnRecord,
} from '../dispatch.test/ledger-records.test.mjs';
import {
  CAT_TYPE_ARGUMENTS, FIRST_CHECKPOINT, FORCE_ADD, LIST_REFS, LIST_TREE_ARGUMENTS, LOCAL_EXCLUDE, NEXT_CHECKPOINT,
  PATH_OPERANDS, READ_TREE, TREE_TYPE, UPDATE_REF, WRITE_TREE, assertSnapshotIndexesRemoved, makeCheckpointRef,
  makeCleanCheckpointMatcher, makeGitObjectPath, readCheckpointState, readFixtureGitBytes, readGitText,
  readHeadCommit, readNode, readTreeFileBytes, readWorkTree, watchCheckpointGit, writeCheckpointExclude, stagePath,
} from '../dispatch.test/repository-tree.test.mjs';
import {
  CHECKPOINT_FLAG, NEWEST_VERB, PLAN_FLAG, RESTORE_OUTPUT, RESTORE_VERB, RETRY_OF_FLAG, assertClean, closeThread,
  foldDispatch, makeCheckpointBaseline, openDispatch, openThread, readCheckpoint, runCheckpoint, verifyReturn, writeLedgerRecords,
} from '../dispatch.test/verb-drivers.test.mjs';
import { RECURSIVE } from '../ensure.test/harness.test.mjs';

const INITIAL_TEXT = 'initial\n';
const NESTED_DIRECTORY = 'nested';
const EXCLUDED_DIRECTORY = 'keep';
const PATHS = Object.freeze({
  gone: 'gone.bin', extra: 'extra.txt', indexOnly: 'index-only.txt', hidden: HIDDEN_DELIVERABLE_PATH,
  link: 'link', parent: NESTED_DIRECTORY, child: NESTED_DIRECTORY + PATH_SEPARATOR + 'x.txt', emptyParent: 'empty-after', existingEmpty: 'existing-empty',
  keptParent: EXCLUDED_DIRECTORY, keptExcluded: EXCLUDED_DIRECTORY + PATH_SEPARATOR + DEPENDENCY_PATH, directoryExtra: PATH_SEPARATOR + 'x',
  docsExtra: DOCS_DIRECTORY + PATH_SEPARATOR + 'extra.txt',
  brief: BRIEF_PREFIX + ALPHA_STEM + FIRST_BRIEF_SUFFIX, settings: LOCAL_SETTINGS,
});
const BINARY_BYTES = Object.freeze([0, 255, 10]);
const keptDirectories = Object.freeze([PATHS.keptParent, PATHS.existingEmpty, DOCS_DIRECTORY, PLANS_DIRECTORY, '.']);
const BRIEF_TEXT = '# Synthetic brief\n';
const excludedPaths = Object.freeze([alphaPlan, PATHS.brief, PATHS.settings, PROJECT_SETTINGS, MCP_SETTINGS,
  '.claude/skills/x.md', DEPENDENCY_PATH]);
const restoreShape = freezeFixture({ kind: COMMITTED_KIND, files: [
  { relativePath: BASE_PATH, text: INITIAL_TEXT }, { relativePath: PATHS.gone, text: EMPTY_TEXT },
  { relativePath: GIT_IGNORE_FILE, text: LINE_FEED },
] });
const FILE_MODES = Object.freeze({ plain: 0o644, executable: 0o755, executeBits: 0o111 });
const ENTRY_MODES = Object.freeze({ executable: '100755', link: '120000', blob: '100644', tree: '040000', gitlink: '160000' });
const BLOB_TYPE = 'blob';
const COMMIT_TYPE = 'commit';
const TAB = '\t';
const GIT_PATTERNS = Object.freeze({ field: /\s+/u, forceCheckout: /^--force$|^-[^-]*f/u });
const CHECKOUT_INDEX = 'checkout-index';
const WRITE_STEPS = Object.freeze([READ_TREE, CHECKOUT_INDEX, WRITE_TREE]);
const TREE_INPUT_COMMAND = Object.freeze(['mktree']);
const MATERIALIZED = 'materialized targets with extras still present';
const INTERRUPTIONS = Object.freeze([CHECKOUT_INDEX, WRITE_TREE, MATERIALIZED]);
const INTERRUPTED = 'interrupted';
const INJECTED_LISTING_SUFFIX = ' extra';
const FIRST_OID_CHARACTER_LENGTH = 1;
const MISSING_STEP_INDEX = -1;
const NO_PROOF = /\bproof\b/u;
const PROOF_WORD_PREFIX = '\\bproof\\s+';
const USAGE_LINE = /\busage\b/u;
const TARGET_SCOPE_REFUSALS = Object.freeze({ generic: /\btarget-scope\b/u, unreferenced: /target-scope: no checkpoint sequence carries target/u });
const TYPE_CONFLICT = /\btype-conflict\b/u;
const FORBIDDEN_TARGETS = Object.freeze({ excluded: PLANS_PREFIX + 'x', gitSegment: 'sub/.git/x', gitlink: 'sub' });
const HIDDEN_PARENT = AI_DIRECTORY;
const RETRY_NONCE = 'thread-b';
const CHECKPOINT_ENTRY = '../checkpoint.mjs';
const checkpointCli = fileURLToPath(new URL(CHECKPOINT_ENTRY, import.meta.url));
const runCheckpointCli = ({ root, environment }, argumentsList) => spawnSync(process.execPath, [checkpointCli, ...argumentsList], {
  cwd: root, env: makeEnvironment(root, environment), encoding: TEXT_ENCODING,
});

const skipFixtureSetup = () => undefined;
const makeNoReturns = () => EMPTY_LIST;
const makeProofLine = (treeOid) => RESTORE_OUTPUT + treeOid + RESTORE_PROOF + treeOid + LINE_FEED;
const makeRestoreArguments = (treeOid) => [RESTORE_VERB, treeOid];
const newestArguments = Object.freeze([NEWEST_VERB, PLAN_FLAG, alphaPlan]);
const restoreTree = (workspace, { treeOid, ...injections }) =>
  runCheckpoint(workspace, { argumentsList: makeRestoreArguments(treeOid), ...injections });
const prove = (workspace, options) => {
  const { stdout } = assertSuccess(restoreTree(workspace, options));
  assert.equal(stdout, makeProofLine(options.treeOid));
  return stdout;
};
const plant = (workspace, { relativePath = BASE_PATH, text = INITIAL_TEXT } = {}) => {
  writeFixtureText(workspace.root, { relativePath, text });
  workspace.planted.add(join(workspace.root, relativePath));
};
const readState = (workspace) => ({
  ...readCheckpointState(workspace), files: readWorkTree(workspace), ledger: readNode(workspace.storePath),
  planted: [...workspace.planted].map((path) => [path, readNode(path)]),
});
const refuse = (workspace, { treeOid, reason }) => assertStateUnchanged(
  () => readState(workspace), () => assertRefused(restoreTree(workspace, { treeOid }), reason),
);
const refuseSequence = (workspace, command) => assertStateUnchanged(
  () => readState(workspace), () => assertRefused(runCheckpoint(workspace, command), SEQUENCE_REFUSAL),
);
const assertTarget = ({ root }, treeOid) => {
  for (const line of readGitText({ root }, [...LIST_TREE_ARGUMENTS, treeOid]).split(LINE_FEED)) {
    const [mode, , , relativePath] = line.split(GIT_PATTERNS.field);
    const { content, mode: fileMode } = readNode(join(root, relativePath));
    assert.equal(Buffer.isBuffer(content), mode !== ENTRY_MODES.link, relativePath);
    assert.deepEqual(Buffer.from(content), readTreeFileBytes({ root }, { treeOid, relativePath }));
    if (Buffer.isBuffer(content)) assert.equal(Boolean(fileMode & FILE_MODES.executeBits), mode === ENTRY_MODES.executable, relativePath);
  }
};
const assertExtraAbsent = ({ root }) => assert.equal(existsSync(join(root, PATHS.extra)), false);
const proveClean = (workspace, treeOid) => {
  const proof = prove(workspace, { treeOid });
  assertClean(workspace, treeOid);
  return proof;
};
const makeAcceptanceReturn = (workspace) => [makeReturnRecord({
  nonce: THREAD_NONCE, timestamp: workspace.now(), outcome: ACCEPTANCE_FAILURE, sessionId: FIRST_SESSION, exitStatus: SUCCESS_EXIT,
})];
const writeAuditedThread = (workspace, { baseline, baselineClean, makeReturns }) => {
  writeLedgerRecords(workspace, [
    makeRegistrationRecord({ ...WAVE_THRESHOLDS, timestamp: workspace.now() }),
    makeDispatchRecord({ nonce: THREAD_NONCE, timestamp: workspace.now(), baseline, baselineClean }),
    ...makeReturns(workspace),
  ]);
  assertLedgerPrefix(workspace);
};
const openThreadReason = makeNamedRefusal(OPEN_THREAD, THREAD_NONCE);
const assertOpenRefusal = (workspace, treeOid) => refuse(workspace, { treeOid, reason: openThreadReason });
const mintBetaCheckpoint = (workspace) => {
  writeCheckpointPlan(workspace, BETA_STEM);
  return readCheckpoint(workspace, { stem: BETA_STEM });
};
const makeTree = ({ root }, { path, mode = ENTRY_MODES.blob, type = BLOB_TYPE, objectOid }) =>
  path.split(PATH_SEPARATOR).reduceRight((entry, name) => {
    const input = [entry.mode, entry.type, entry.objectOid].join(SPACE) + TAB + name + LINE_FEED;
    const bytes = readFixtureGitBytes({ root, argumentsList: TREE_INPUT_COMMAND, input });
    return { mode: ENTRY_MODES.tree, type: TREE_TYPE, objectOid: bytes.toString(TEXT_ENCODING).trimEnd() };
  }, { mode, type, objectOid }).objectOid;

const readBlob = (workspace) => readGitText(workspace, [GIT_REVISION_COMMAND, makeGitObjectPath(GIT_HEAD, BASE_PATH)]);
const makeRejectedTarget = ({ path, readObject = readBlob, ...entry }) => Object.freeze({
  path, name: path, ...entry, readObject, reason: makeNamedRefusal(TARGET_SCOPE_REFUSALS.generic, path),
  link: (workspace, treeOid) => runGit(workspace.root, [UPDATE_REF, makeCheckpointRef(ALPHA_STEM, FIRST_CHECKPOINT), treeOid]),
});
const refusedTargets = Object.freeze([
  makeRejectedTarget({ path: FORBIDDEN_TARGETS.excluded }),
  makeRejectedTarget({ path: FORBIDDEN_TARGETS.gitSegment }),
  makeRejectedTarget({ path: FORBIDDEN_TARGETS.gitlink, mode: ENTRY_MODES.gitlink, type: COMMIT_TYPE, readObject: readHeadCommit }),
  Object.freeze({ path: BASE_PATH, name: 'an unreferenced tree', readObject: readBlob,
    link: skipFixtureSetup, reason: TARGET_SCOPE_REFUSALS.unreferenced }),
]);
const makeDirectory = (workspace, path) => mkdirSync(join(workspace.root, path));
const typeRows = Object.freeze([
  Object.freeze({ name: 'empty-directory', path: BASE_PATH, replace: makeDirectory }),
  Object.freeze({ name: 'nonempty-directory', path: BASE_PATH, replace: (workspace, path) =>
    plant(workspace, { relativePath: path + PATHS.directoryExtra }) }),
  Object.freeze({ name: 'symlink-directory', path: PATHS.link, replace: makeDirectory }),
  Object.freeze({ name: 'parent-file', path: PATHS.parent,
    replace: (workspace, relativePath) => plant(workspace, { relativePath }) }),
  Object.freeze({ name: 'parent-symlink', path: PATHS.parent,
    replace: ({ root }, path) => symlinkSync(HIDDEN_PARENT, join(root, path)) }),
]);
const makeBadListing = (objectText) => makeCheckpointRef(ALPHA_STEM, FIRST_CHECKPOINT) + SPACE + objectText + LINE_FEED;
const listingRows = Object.freeze([
  Object.freeze({ name: 'extra-token', render: (treeOid) => makeBadListing(treeOid + INJECTED_LISTING_SUFFIX) }),
  Object.freeze({ name: 'not-an-oid', render: (treeOid) => makeBadListing(treeOid.slice(FIRST_OID_CHARACTER_LENGTH)) }),
]);
const ledgerRows = Object.freeze([
  Object.freeze({ name: 'malformed', plant: ({ storePath }) => writeFileSync(storePath, MALFORMED_LEDGER_LINE) }),
  Object.freeze({ name: 'unreadable', plant: ({ storePath }) => mkdirSync(storePath) }),
]);
const successorSequences = Object.freeze([
  Object.freeze({ stem: ALPHA_STEM, seed: skipFixtureSetup }),
  Object.freeze({ stem: BETA_STEM, seed: (workspace, treeOid) => assert.equal(mintBetaCheckpoint(workspace), treeOid) }),
]);
const outsideBases = Object.freeze([
  Object.freeze({ name: 'disjoint', baselineClean: true, build: (workspace, treeOid) => {
    const otherTree = mintBetaCheckpoint(workspace);
    assert.notEqual(otherTree, treeOid);
    return makeCheckpointBaseline(otherTree);
  } }),
  Object.freeze({ name: 'head', baselineClean: false, build: () => HEAD_BASELINE }),
]);

it('maps checkpoint usage to exit 2 and stderr in the CLI', (context) => {
  const usage = runCheckpointCli(makePlainDirectory(context), EMPTY_LIST);
  assert.ifError(usage.error);
  assertExitReasons(normalizeSpawnOutcome(usage), { code: USAGE_EXIT, reasons: [USAGE_LINE] });
  assert.equal(usage.stdout, EMPTY_TEXT);
});

it('copies the restore fixture for each case', async (context) => {
  const { template, checkCopy } = await makeCheckpointFixture(context, restoreShape);
  writeCheckpointPlan(template);
  writeCheckpointExclude(template);
  writeFixtureText(template.root, { relativePath: PATHS.hidden, text: INITIAL_TEXT });
  const check = (name, exercise) => checkCopy(name, (copy) => {
    const workspace = { ...copy, planted: new Set([join(copy.root, alphaPlan), join(copy.root, PATHS.hidden), join(copy.gitDirectory, LOCAL_EXCLUDE)]) };
    plant(workspace, { relativePath: PATHS.gone, text: Buffer.from(BINARY_BYTES) });
    chmodSync(join(workspace.root, BASE_PATH), FILE_MODES.executable);
    return exercise(workspace);
  });
  const checkTree = (name, exercise) => check(name, (workspace) => exercise(workspace, readCheckpoint(workspace)));
  await checkTree('materializes bytes and modes before deleting extras and proving under temporary indexes — spec:checkpoint/S4', (workspace, treeOid) => {
    plant(workspace, { text: CHANGED_TEXT });
    chmodSync(join(workspace.root, BASE_PATH), FILE_MODES.plain);
    plant(workspace, { relativePath: PATHS.extra });
    plant(workspace, { relativePath: PATHS.hidden, text: CHANGED_TEXT });
    rmSync(join(workspace.root, PATHS.gone));
    const { runGit: observeGit, calls } = watchCheckpointGit({ observe: ([verb]) => {
      if (verb === CHECKOUT_INDEX) assert.equal(existsSync(join(workspace.root, PATHS.extra)), true);
      if (verb !== WRITE_TREE) return;
      assertTarget(workspace, treeOid);
      assertExtraAbsent(workspace);
    } });
    prove(workspace, { treeOid, runGit: observeGit });
    assertClean(workspace, treeOid);
    const steps = calls.filter(({ argumentsList: [verb] }) => WRITE_STEPS.includes(verb));
    const readStepIndex = steps.findIndex(({ argumentsList: [verb, ...operands] }) => verb === READ_TREE && operands.includes(treeOid));
    const checkoutStepIndex = steps.findIndex(({ argumentsList: [verb] }) => verb === CHECKOUT_INDEX);
    const proofStepIndex = steps.findIndex(({ argumentsList: [verb] }) => verb === WRITE_TREE);
    assert.ok(readStepIndex > MISSING_STEP_INDEX && checkoutStepIndex > readStepIndex && proofStepIndex > checkoutStepIndex);
    assert.ok(steps.every(({ index }) => index));
    assert.ok(steps.filter(({ argumentsList: [verb] }) => verb === CHECKOUT_INDEX)
      .every(({ argumentsList }) => argumentsList.some((argument) => GIT_PATTERNS.forceCheckout.test(argument))));
    assertSnapshotIndexesRemoved(calls);
  });
  await checkTree('is idempotent with identical bytes, status and proof', (workspace, treeOid) => {
    plant(workspace, { text: CHANGED_TEXT });
    prove(workspace, { treeOid });
    assertStateUnchanged(() => readState(workspace), () => prove(workspace, { treeOid }));
  });
  await checkTree('preserves the real index while restoring beneath staged bytes', (workspace, treeOid) => {
    plant(workspace, { text: CHANGED_TEXT });
    stagePath(workspace.root, BASE_PATH);
    writeCheckpointExclude(workspace, HIDDEN_DELIVERABLES + PATHS.indexOnly + LINE_FEED);
    plant(workspace, { relativePath: PATHS.indexOnly, text: CHANGED_TEXT });
    runGit(workspace.root, [GIT_ADD_COMMAND, FORCE_ADD, PATH_OPERANDS, PATHS.indexOnly]);
    const { index } = readCheckpointState(workspace);
    prove(workspace, { treeOid });
    assert.equal(readCheckpointState(workspace).index, index);
    assertTarget(workspace, treeOid);
    assert.equal(readFileSync(join(workspace.root, PATHS.indexOnly), TEXT_ENCODING), CHANGED_TEXT);
  });
  await check('preserves modified plans, briefs, settings, footprint and node_modules', (workspace) => {
    plant(workspace, { relativePath: PATHS.settings });
    const treeOid = readCheckpoint(workspace);
    for (const relativePath of excludedPaths) plant(workspace, { relativePath, text: CHANGED_TEXT });
    prove(workspace, { treeOid });
    for (const path of excludedPaths) assert.equal(readFileSync(join(workspace.root, path), TEXT_ENCODING), CHANGED_TEXT, path);
  });
  await check('preserves earlier checkpoints and briefs while allowing an older target', (workspace) => {
    const firstTree = readCheckpoint(workspace);
    plant(workspace, { text: CHANGED_TEXT });
    const secondTree = readCheckpoint(workspace, { sequence: NEXT_CHECKPOINT });
    plant(workspace, { relativePath: PATHS.brief, text: BRIEF_TEXT });
    const { refs } = readCheckpointState(workspace);
    plant(workspace);
    for (const treeOid of [secondTree, firstTree]) {
      prove(workspace, { treeOid });
      assertTarget(workspace, treeOid);
      assert.equal(readCheckpointState(workspace).refs, refs);
      for (const target of [firstTree, secondTree]) assert.equal(readGitText(workspace, [...CAT_TYPE_ARGUMENTS, target]), TREE_TYPE);
      assert.equal(readFileSync(join(workspace.root, PATHS.brief), TEXT_ENCODING), BRIEF_TEXT);
    }
  });
  await checkTree('removes only directories emptied by extras and preserves excluded descendants and repository top', (workspace, treeOid) => {
    mkdirSync(join(workspace.root, PATHS.existingEmpty));
    for (const relativePath of [PATHS.emptyParent + PATHS.directoryExtra, PATHS.keptParent + PATHS.directoryExtra, PATHS.keptExcluded, PATHS.docsExtra]) plant(workspace, { relativePath });
    prove(workspace, { treeOid });
    for (const path of [PATHS.emptyParent, PATHS.keptParent + PATHS.directoryExtra]) assert.equal(existsSync(join(workspace.root, path)), false);
    for (const path of keptDirectories) assert.ok(lstatSync(join(workspace.root, path)).isDirectory());
    assert.equal(readFileSync(join(workspace.root, PATHS.keptExcluded), TEXT_ENCODING), INITIAL_TEXT);
  });
  await check('restores a symlink entry over a regular file', (workspace) => {
    const link = join(workspace.root, PATHS.link);
    symlinkSync(BASE_PATH, link);
    const treeOid = readCheckpoint(workspace);
    rmSync(link);
    plant(workspace, { relativePath: PATHS.link, text: CHANGED_TEXT });
    prove(workspace, { treeOid });
    assertTarget(workspace, treeOid);
  });
  await checkTree('maps a successful restore proof to stdout and exit 0 in the CLI', (workspace, treeOid) => {
    plant(workspace, { text: CHANGED_TEXT });
    const outcome = runCheckpointCli(workspace, [RESTORE_VERB, treeOid]);
    assert.ifError(outcome.error);
    assert.deepEqual([outcome.status, outcome.stdout, outcome.stderr], [SUCCESS_EXIT, makeProofLine(treeOid), EMPTY_TEXT]);
    assertClean(workspace, treeOid);
  });
  for (const row of listingRows) await checkTree(`refuses a ${row.name} listing line for restore and newest`, (workspace, treeOid) => {
    plant(workspace, { text: CHANGED_TEXT });
    const listing = Object.freeze({ status: SUCCESS_EXIT, stdout: Buffer.from(row.render(treeOid)) });
    const { runGit: runListingGit } = watchCheckpointGit({ respond: ([verb]) => verb === LIST_REFS ? listing : undefined });
    for (const argumentsList of [makeRestoreArguments(treeOid), newestArguments])
      refuseSequence(workspace, { argumentsList, runGit: runListingGit });
  });
  const verifyInterrupted = (workspace, { treeOid, step }) => {
    plant(workspace, { text: CHANGED_TEXT });
    const { calls, runGit: observeGit } = watchCheckpointGit({ observe: ([verb]) => {
      if (verb === step) throw new Error(INTERRUPTED);
    } });
    const outcome = restoreTree(workspace, { treeOid, runGit: observeGit });
    assertRefused(outcome, makeLiteralPattern(INTERRUPTED));
    assert.doesNotMatch(outcome.stdout, NO_PROOF);
    assertSnapshotIndexesRemoved(calls);
  };
  const interruptRestore = Object.freeze({
    [CHECKOUT_INDEX]: verifyInterrupted, [WRITE_TREE]: verifyInterrupted, [MATERIALIZED]: (workspace, { treeOid }) => assertTarget(workspace, treeOid),
  });
  for (const step of INTERRUPTIONS) await checkTree(`converges from ${step}`, (workspace, treeOid) => {
    plant(workspace, { relativePath: PATHS.extra });
    interruptRestore[step](workspace, { treeOid, step });
    proveClean(workspace, treeOid);
    assertExtraAbsent(workspace);
  });
  await checkTree('names both oids on an ignore-domain mismatch and converges on the next restore — spec:checkpoint/S5', (workspace, treeOid) => {
    plant(workspace, { relativePath: GIT_IGNORE_FILE, text: PATHS.extra + LINE_FEED });
    plant(workspace, { relativePath: PATHS.extra });
    const { calls, runGit: observeGit } = watchCheckpointGit();
    const outcome = restoreTree(workspace, { treeOid, runGit: observeGit });
    assert.equal(existsSync(join(workspace.root, PATHS.extra)), true);
    assertTarget(workspace, treeOid);
    assertSnapshotIndexesRemoved(calls);
    const recomputed = readCheckpoint(workspace, { sequence: NEXT_CHECKPOINT });
    assert.notEqual(recomputed, treeOid);
    assertExitReasons(outcome, { code: REFUSAL_EXIT, reasons: [treeOid, recomputed].map((oid) => makeLiteralPattern(oid)) });
    assert.doesNotMatch(outcome.stdout, NO_PROOF);
    assert.doesNotMatch(outcome.stderr, makeLiteralPattern(treeOid, { prefixSource: PROOF_WORD_PREFIX }));
    proveClean(workspace, treeOid);
    assertExtraAbsent(workspace);
  });
  await checkTree('restores an ignored deliverable through the positive scope', (workspace, treeOid) => {
    plant(workspace, { relativePath: PATHS.hidden, text: CHANGED_TEXT });
    prove(workspace, { treeOid });
    assert.equal(readFileSync(join(workspace.root, PATHS.hidden), TEXT_ENCODING), INITIAL_TEXT);
  });
  await check('unlinks an extra symlink without traversing its target directory', (workspace) => {
    plant(workspace, { relativePath: PATHS.child });
    const treeOid = readCheckpoint(workspace);
    symlinkSync(PATHS.parent, join(workspace.root, PATHS.link));
    prove(workspace, { treeOid });
    assert.equal(readNode(join(workspace.root, PATHS.link)), undefined);
    assertTarget(workspace, treeOid);
  });
  const prepareHeldSuccessor = (workspace, { treeOid, seed, stem }) => {
    seed(workspace, treeOid);
    plant(workspace, { text: CHANGED_TEXT });
    const heldTree = readCheckpoint(workspace, { stem, sequence: NEXT_CHECKPOINT });
    writeAuditedThread(workspace, { baseline: makeCheckpointBaseline(heldTree), baselineClean: true, makeReturns: makeNoReturns });
  };
  const prepareSuccess = async (workspace, treeOid) => {
    await openThread(workspace, treeOid);
    plant(workspace, { text: CHANGED_TEXT });
    await verifyReturn(workspace, { nonce: THREAD_NONCE, outcome: SUCCESS_OUTCOME });
  };
  const prepareAcceptanceFailure = (workspace, treeOid) => {
    plant(workspace, { text: CHANGED_TEXT });
    writeAuditedThread(workspace, { baseline: makeCheckpointBaseline(treeOid), baselineClean: true, makeReturns: makeAcceptanceReturn });
  };
  const blockingThreads = Object.freeze([
    Object.freeze({ name: 'open thread on the target — spec:checkpoint/S6', prepare: openThread, close: closeThread }),
    ...successorSequences.map((row) => Object.freeze({
      name: `open thread on a held successor in ${row.stem}`, close: closeThread,
      prepare: (workspace, treeOid) => prepareHeldSuccessor(workspace, { ...row, treeOid }),
    })),
    Object.freeze({ name: SUCCESS_OUTCOME, prepare: prepareSuccess,
      close: async (workspace) => assertSuccess(await foldDispatch(workspace, THREAD_NONCE)) }),
    Object.freeze({ name: ACCEPTANCE_FAILURE, prepare: prepareAcceptanceFailure, close: closeThread }),
  ]);
  for (const row of blockingThreads) await checkTree(`refuses ${row.name} until closure`, async (workspace, treeOid) => {
    await row.prepare(workspace, treeOid);
    assertOpenRefusal(workspace, treeOid);
    await row.close(workspace);
    prove(workspace, { treeOid });
  });
  for (const row of outsideBases) await checkTree(`proceeds with an open thread on a ${row.name} base`, (workspace, treeOid) => {
    plant(workspace, { text: CHANGED_TEXT });
    writeAuditedThread(workspace, { baseline: row.build(workspace, treeOid), baselineClean: row.baselineClean, makeReturns: makeNoReturns });
    proveClean(workspace, treeOid);
  });
  for (const row of ledgerRows) await checkTree(`refuses a ${row.name} ledger before writes`, (workspace, treeOid) => {
    plant(workspace, { text: CHANGED_TEXT });
    row.plant(workspace);
    refuse(workspace, { treeOid, reason: LEDGER_REFUSAL });
  });
  await checkTree('proceeds over an absent ledger with exactly the retry proof line', (workspace, treeOid) => {
    assert.equal(existsSync(workspace.storePath), false);
    plant(workspace, { text: CHANGED_TEXT });
    proveClean(workspace, treeOid);
  });
  await check('refuses a commit target through the tree proof before writes', (workspace) => {
    plant(workspace, { text: CHANGED_TEXT });
    refuse(workspace, { treeOid: readHeadCommit(workspace), reason: COMMIT_REFUSAL });
  });
  for (const row of refusedTargets) await check(`refuses target-scope for ${row.name}`, (workspace) => {
    plant(workspace, { text: CHANGED_TEXT });
    const treeOid = makeTree(workspace, { ...row, objectOid: row.readObject(workspace) });
    row.link(workspace, treeOid);
    refuse(workspace, { treeOid, reason: row.reason });
  });
  for (const row of typeRows) await check(`refuses type-conflict for ${row.name}`, (workspace) => {
    plant(workspace, { relativePath: PATHS.child });
    symlinkSync(BASE_PATH, join(workspace.root, PATHS.link));
    const treeOid = readCheckpoint(workspace);
    rmSync(join(workspace.root, row.path), RECURSIVE);
    row.replace(workspace, row.path);
    refuse(workspace, { treeOid, reason: makeNamedRefusal(TYPE_CONFLICT, row.path) });
  });
  await checkTree('restores a degraded acceptance failure before opening its retry on the same clean checkpoint', async (workspace, treeOid) => {
    await openThread(workspace, treeOid);
    plant(workspace, { text: CHANGED_TEXT });
    await verifyReturn(workspace, { nonce: THREAD_NONCE, outcome: ACCEPTANCE_FAILURE });
    await closeThread(workspace);
    const rationale = proveClean(workspace, treeOid).trimEnd();
    const opened = assertSuccess(await openDispatch(workspace, { nonce: RETRY_NONCE, rationale, retryIndex: FIRST_RETRY,
      flags: [CHECKPOINT_FLAG, treeOid, RETRY_OF_FLAG, THREAD_NONCE] }));
    assert.match(opened.stdout, makeCleanCheckpointMatcher(treeOid));
  });
});
