import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { appendFileSync, lstatSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import {
  GIT_ADD_COMMAND, GIT_LIST_FILES_COMMAND, GIT_REVISION_COMMAND, makeEnvironment, runGit,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import * as checkpoint from '../checkpoint.mjs';
import { KNOWN_FOOTPRINT } from '../known-footprint.mjs';
import { alphaPlan, makePlanPath, writeCheckpointPlan } from '../dispatch.test/dispatch-files.test.mjs';
import {
  ALPHA_STEM, BASE_PATH, BETA_STEM, CHANGED_TEXT, COMMIT_REFUSAL, COMMITTED_BASE_SHAPE, DEPENDENCY_PATH,
  DOCS_DIRECTORY, EMPTY_LIST, HIDDEN_DELIVERABLES, INITIAL_BASE, LEDGER_REFUSAL, LOCAL_SETTINGS, MCP_SETTINGS,
  OPEN_THREAD, PATH_SEPARATOR, PLANS_PREFIX, PROJECT_SETTINGS, REFUSAL_EXIT, REFUSAL_SEPARATOR, SEQUENCE_REFUSAL,
  USAGE_EXIT, INCLUDED_PATHS, FUNCTION_TYPE, assertRefused, assertStateUnchanged, assertSuccess, freezeFixture,
  makeCheckpointFixture, makeLiteralPattern, makePlainDirectory, makeVerificationLine, basePathPattern,
  BRIEF_NAME_PREFIX, FIRST_BRIEF_SUFFIX,
} from '../dispatch.test/harness.test.mjs';
import { MALFORMED_LEDGER_LINE } from '../dispatch.test/ledger-records.test.mjs';
import {
  CAT_TYPE_ARGUMENTS, CHECKPOINT_REF_PREFIX, FIRST_CHECKPOINT, FORCE_ADD, INJECTED_GIT_FAILURE, LIST_REFS,
  LIST_TREE_ARGUMENTS, NEXT_CHECKPOINT, TREE_TYPE, UNREADABLE_PATH, UPDATE_REF, WRITE_TREE, MAKE_FIFO_COMMAND,
  assertSnapshotIndexesRemoved, denyFixtureStat, makeCheckpointRef, makeCheckpointRefPrefix, readCheckpointState,
  readCommittedTree, readGitText, readHeadCommit, readNode, readTreeFileBytes, runFixtureGit, watchCheckpointGit,
  writeCheckpointExclude, unknownObject, stagePath,
} from '../dispatch.test/repository-tree.test.mjs';
import {
  MINT_VERB, NEWEST_VERB, PLAN_FLAG, PRUNE_VERB, VERIFY_VERB, assertClean, closeThread, openThread, readCheckpoint, runCheckpoint,
} from '../dispatch.test/verb-drivers.test.mjs';

const SNAPSHOT_ONLY = 'snapshot-only.txt';
const CHILD_PATH = SNAPSHOT_ONLY + PATH_SEPARATOR + 'child.txt';
const STAGED_TEXT = 'staged\n';
const LEADING_SLASH_LENGTH = 1;
const FOOTPRINT_WILDCARD = '*';
const FOOTPRINT_SAMPLE = 'fixture.md';
const DIRECTORY_SAMPLE = 'x.md';
const excludedPaths = Object.freeze([PLANS_PREFIX + 'x.md', PROJECT_SETTINGS, LOCAL_SETTINGS, MCP_SETTINGS, DEPENDENCY_PATH,
  'src/' + DEPENDENCY_PATH, ...KNOWN_FOOTPRINT.map(({ pattern }) =>
    pattern.slice(LEADING_SLASH_LENGTH).replace(FOOTPRINT_WILDCARD, FOOTPRINT_SAMPLE)
    + (pattern.endsWith(PATH_SEPARATOR) ? DIRECTORY_SAMPLE : EMPTY_TEXT))]);
const UNSAFE_STEM = 'bad..name';
const invalidPlans = Object.freeze([DOCS_DIRECTORY + PATH_SEPARATOR + 'other/x.md', ...['nested/x.md', 'EXECUTE-x.md', BRIEF_NAME_PREFIX + 'x' + FIRST_BRIEF_SUFFIX,
  'FEEDBACK-x.md', 'x-PROMPT.md', 'x-prompt.md', 'x-handoff.md', 'queue.md'].map((name) => PLANS_PREFIX + name), makePlanPath(UNSAFE_STEM)]);
const UNKNOWN_VERB = 'unknown';
const EXTRA_OPERAND = 'extra';
const usageCells = freezeFixture([EMPTY_LIST, [UNKNOWN_VERB], [MINT_VERB], [MINT_VERB, PLAN_FLAG],
  [NEWEST_VERB, PLAN_FLAG], [PRUNE_VERB, PLAN_FLAG], [VERIFY_VERB], [VERIFY_VERB, unknownObject, EXTRA_OPERAND],
  [MINT_VERB, PLAN_FLAG, alphaPlan, EXTRA_OPERAND]]);
const EXPORT_NAMES = Object.freeze(['main', 'mintCheckpoint', 'newestCheckpoint', 'verifyCheckpoint', 'pruneCheckpoints']);
const LAST_CHECKPOINT = 10;
const PRUNE_SEQUENCES = Object.freeze([FIRST_CHECKPOINT, NEXT_CHECKPOINT, 2]);
const SECOND_DELETION = 2;
const HIGHER_NUMBERS = Object.freeze([2, 3, 4, 5, 6, 7, 8, 9, LAST_CHECKPOINT]);
const MINTED_SEQUENCES = Object.freeze([FIRST_CHECKPOINT, NEXT_CHECKPOINT, ...HIGHER_NUMBERS]);
const ELSEWHERE_REF = 'refs/agent-workflow/elsewhere';
const TREE_PATH_ARGUMENTS = Object.freeze([...LIST_TREE_ARGUMENTS, '--name-only']);
const LIST_REF_NAMES = '--format=%(refname)';
const SHOW_REFS = Object.freeze(['show-ref']);
const SYMBOLIC_REF = 'symbolic-ref';
const VERIFY_REF = '--verify';
const CHECK_REF_FORMAT = 'check-ref-format';
const DELETE_REF = '-d';
const NO_CHECKPOINT = /\bno-checkpoint\b/u;
const STEM_REFUSAL = /\bstem\b/u;
const DIRTY_WORD = 'DIRTY';
const OMIT_LAST = -1;
const ONE_CALL = 1;
const FIRST_ARRAY_INDEX = 0;
const NAMED_SUFFIX = 'named';

const writeScopeFile = (workspace, { relativePath = BASE_PATH, text = INITIAL_BASE } = {}) =>
  writeFixtureText(workspace.root, { relativePath, text });
const alphaFirstRef = makeCheckpointRef(ALPHA_STEM, FIRST_CHECKPOINT);
const readTreePaths = (workspace, treeOid) => readGitText(workspace, [...TREE_PATH_ARGUMENTS, treeOid]).split(LINE_FEED);
const readRefs = (workspace, stem) => runGit(workspace.root, [LIST_REFS, LIST_REF_NAMES, makeCheckpointRefPrefix(stem)])
  .split(LINE_FEED).filter(Boolean);
const assertIndexAndStatusUnchanged = (workspace, before) => {
  const { index, status } = readCheckpointState(workspace);
  assert.deepEqual({ index, status }, { index: before.index, status: before.status });
};
const mintCheckpoints = (workspace, sequences) => {
  for (const sequence of sequences) {
    writeScopeFile(workspace, { text: CHANGED_TEXT + sequence + LINE_FEED });
    readCheckpoint(workspace, { sequence });
  }
};
const readOtherRefs = (workspace) => runGit(workspace.root, SHOW_REFS).split(LINE_FEED)
  .filter((line) => !line.includes(CHECKPOINT_REF_PREFIX));

const runPrune = (workspace, injections) => runCheckpoint(workspace, {
  argumentsList: [PRUNE_VERB, PLAN_FLAG, alphaPlan], ...injections,
});
const checkRefusal = (workspace, { attempt, reason }) => assertStateUnchanged(
  () => readCheckpointState(workspace), () => assertRefused(attempt(), reason),
);
const refuseMint = (workspace, { path = alphaPlan, reason = STEM_REFUSAL, ...injections } = {}) =>
  checkRefusal(workspace, {
    attempt: () => runCheckpoint(workspace, { argumentsList: [MINT_VERB, PLAN_FLAG, path], ...injections }), reason,
  });
const refusePrune = (workspace, reason) => checkRefusal(workspace, { attempt: () => runPrune(workspace), reason });
const pruneAlpha = (workspace) => {
  assertSuccess(runPrune(workspace));
  assert.deepEqual(readRefs(workspace, ALPHA_STEM), EMPTY_LIST);
};
const checkRefMissing = ({ root }, argumentsList) => {
  const outcome = runFixtureGit({ root, argumentsList });
  assert.ifError(outcome.error);
  assert.ok(outcome.status > SUCCESS_EXIT);
};

const injectedFailure = makeLiteralPattern(INJECTED_GIT_FAILURE);
const unreadableScope = makeLiteralPattern(BASE_PATH, { suffixSource: REFUSAL_SEPARATOR + UNREADABLE_PATH });
const scopeRefusals = Object.freeze([
  Object.freeze({ name: 'a present FIFO at a base-tree path', reason: basePathPattern, prepare: ({ root }) => {
    const path = join(root, BASE_PATH);
    rmSync(path);
    const outcome = spawnSync(MAKE_FIFO_COMMAND, [path], { env: makeEnvironment(root) });
    assert.ifError(outcome.error);
    assert.equal(outcome.status, SUCCESS_EXIT, String(outcome.stderr));
    assert.ok(lstatSync(path).isFIFO());
    return watchCheckpointGit();
  }, check: ({ calls }) => assertSnapshotIndexesRemoved(calls) }),
  Object.freeze({ name: 'a thrown git runner', reason: injectedFailure, prepare: () => watchCheckpointGit({ observe: ([verb]) => {
    if (verb === WRITE_TREE) throw new Error(INJECTED_GIT_FAILURE);
  } }), check: ({ calls }) => {
    assert.ok(calls.some(({ argumentsList: [verb] }) => verb === WRITE_TREE));
    assertSnapshotIndexesRemoved(calls);
  } }),
  Object.freeze({ name: 'an unreadable scope path', reason: unreadableScope,
    prepare: ({ root }) => ({ lstat: denyFixtureStat(join(root, BASE_PATH)) }), check: () => undefined }),
]);

const remakeSnapshotOnlyAsDirectory = (workspace) => {
  rmSync(join(workspace.root, SNAPSHOT_ONLY));
  writeScopeFile(workspace, { relativePath: CHILD_PATH, text: CHANGED_TEXT });
};
const snapshotChanges = Object.freeze([
  Object.freeze({ name: 'keeps an ignored path held only by the newest checkpoint', paths: Object.freeze([SNAPSHOT_ONLY]),
    change: (workspace) => {
      writeCheckpointExclude(workspace, SNAPSHOT_ONLY + LINE_FEED);
      writeScopeFile(workspace, { relativePath: SNAPSHOT_ONLY, text: CHANGED_TEXT });
    } }),
  Object.freeze({ name: 'drops an absent leaf from the newest checkpoint tree', paths: EMPTY_LIST,
    change: ({ root }) => rmSync(join(root, SNAPSHOT_ONLY)) }),
  Object.freeze({ name: 'drops a former file leaf and includes its directory descendants', paths: Object.freeze([CHILD_PATH]),
    change: remakeSnapshotOnlyAsDirectory }),
]);
const planLeafStates = Object.freeze([
  Object.freeze({ name: 'absent', prepare: (path) => { rmSync(path); return {}; } }),
  Object.freeze({ name: 'directory', prepare: (path) => { rmSync(path); mkdirSync(path); return {}; } }),
  Object.freeze({ name: 'unreadable', prepare: (path) => ({ lstat: denyFixtureStat(path) }) }),
]);
const pruneBases = Object.freeze([
  Object.freeze({ name: 'disjoint', change: (workspace) => writeScopeFile(workspace, { text: CHANGED_TEXT }),
    compare: assert.notEqual, prune: pruneAlpha }),
  Object.freeze({ name: 'shared', change: () => undefined, compare: assert.equal,
    prune: (workspace) => refusePrune(workspace, OPEN_THREAD) }),
]);
const cleanChecks = Object.freeze([
  Object.freeze({ name: 'reports CLEAN immediately after mint with the target and recomputed oid — spec:checkpoint/S3',
    prepare: readCheckpoint }),
  Object.freeze({ name: 'uses the target tree to retain an ignored snapshot-only path during verify', prepare: (workspace) => {
    writeScopeFile(workspace, { relativePath: SNAPSHOT_ONLY });
    const target = readCheckpoint(workspace);
    writeCheckpointExclude(workspace, SNAPSHOT_ONLY + LINE_FEED);
    return target;
  } }),
]);

const dirtyChanges = Object.freeze([
  Object.freeze({ name: 'changing scope bytes', prepare: () => undefined,
    change: (workspace) => writeScopeFile(workspace, { text: CHANGED_TEXT }),
    check: (workspace, trees) => assert.notEqual(trees.recomputed, trees.target) }),
  Object.freeze({ name: 'deleting a snapshot-only path',
    prepare: (workspace) => writeScopeFile(workspace, { relativePath: SNAPSHOT_ONLY }),
    change: ({ root }) => rmSync(join(root, SNAPSHOT_ONLY)),
    check: (workspace, { recomputed }) => assert.equal(recomputed, readCommittedTree(workspace)) }),
]);

describe('checkpoint argument surface', () => {
  it('exports the five functions and checkpoint ref prefix', () => {
    for (const name of EXPORT_NAMES) assert.equal(typeof checkpoint[name], FUNCTION_TYPE, name);
    assert.equal(checkpoint.CHECKPOINT_REF_PREFIX, CHECKPOINT_REF_PREFIX);
  });
  for (const argumentsList of usageCells) it(`returns usage without writes for ${JSON.stringify(argumentsList)}`, (context) => {
    const workspace = makePlainDirectory(context);
    const before = readNode(workspace.root);
    assert.equal(runCheckpoint(workspace, { argumentsList }).code, USAGE_EXIT);
    assert.deepEqual(readNode(workspace.root), before);
  });
});

it('uses a committed checkpoint fixture for mint, sequence and verification cases', async (context) => {
  const { template, checkCopy: check } = await makeCheckpointFixture(context, COMMITTED_BASE_SHAPE);
  writeCheckpointPlan(template);

  await check('forces hidden deliverables into the scope tree and excludes plans, settings and every footprint category — spec:checkpoint/S1', (workspace) => {
    writeCheckpointExclude(workspace, HIDDEN_DELIVERABLES + BASE_PATH + LINE_FEED);
    for (const relativePath of [...INCLUDED_PATHS, ...excludedPaths]) writeScopeFile(workspace, { relativePath });
    const treeOid = readCheckpoint(workspace);
    assert.equal(readGitText(workspace, [...CAT_TYPE_ARGUMENTS, treeOid]), TREE_TYPE);
    const expectedPaths = [BASE_PATH, ...INCLUDED_PATHS].sort();
    assert.deepEqual(readTreePaths(workspace, treeOid), expectedPaths);
    for (const relativePath of expectedPaths) assert.deepEqual(readTreeFileBytes(workspace, { treeOid, relativePath }), Buffer.from(INITIAL_BASE));
  });
  await check('preserves staged bytes, work tree and other refs while using and removing temporary indexes', (workspace) => {
    writeScopeFile(workspace, { text: STAGED_TEXT });
    stagePath(workspace.root, BASE_PATH);
    writeScopeFile(workspace, { text: CHANGED_TEXT });
    const before = readCheckpointState(workspace);
    const refs = readOtherRefs(workspace);
    const plan = readFileSync(join(workspace.root, alphaPlan));
    const { calls, runGit: observeGit } = watchCheckpointGit();
    const treeOid = readCheckpoint(workspace, { runGit: observeGit });
    assert.deepEqual(readTreeFileBytes(workspace, { treeOid, relativePath: BASE_PATH }), Buffer.from(CHANGED_TEXT));
    assertIndexAndStatusUnchanged(workspace, before);
    assert.equal(readFileSync(join(workspace.root, BASE_PATH), TEXT_ENCODING), CHANGED_TEXT);
    assert.deepEqual(readFileSync(join(workspace.root, alphaPlan)), plan);
    assert.deepEqual(readOtherRefs(workspace), refs);
    for (const verb of [GIT_LIST_FILES_COMMAND, GIT_ADD_COMMAND, WRITE_TREE]) {
      const matchingCalls = calls.filter(({ argumentsList: [command] }) => command === verb);
      assert.ok(matchingCalls.length && matchingCalls.every((call) => call.index), verb);
    }
    assert.ok(calls.filter(({ argumentsList: [verb] }) => verb === GIT_ADD_COMMAND)
      .every(({ argumentsList }) => argumentsList.includes(FORCE_ADD)));
    assert.equal(calls.filter(({ argumentsList: [verb] }) => verb === WRITE_TREE).length, ONE_CALL);
    assert.ok(calls.some(({ argumentsList: [verb, ...operands] }) => verb === UPDATE_REF
      && operands.includes(alphaFirstRef) && operands.includes(treeOid)));
    assertSnapshotIndexesRemoved(calls);
  });
  for (const row of snapshotChanges) await check(row.name, (workspace) => {
    writeScopeFile(workspace, { relativePath: SNAPSHOT_ONLY });
    readCheckpoint(workspace);
    row.change(workspace);
    const treeOid = readCheckpoint(workspace, { sequence: NEXT_CHECKPOINT });
    assert.deepEqual(readTreePaths(workspace, treeOid), [BASE_PATH, ...row.paths].sort());
    for (const relativePath of row.paths) assert.deepEqual(readTreeFileBytes(workspace, { treeOid, relativePath }), Buffer.from(CHANGED_TEXT));
  });
  for (const row of scopeRefusals) await check(`refuses ${row.name} without writes`, (workspace) => {
    const { check: checkPrepared, prepare, reason } = row;
    const { calls, ...injections } = prepare(workspace);
    refuseMint(workspace, { reason, ...injections });
    checkPrepared({ calls });
  });
  await check('keeps a symbolic ref from redirecting mint or prune outside the namespace — spec:checkpoint/S2', (workspace) => {
    const refs = readOtherRefs(workspace);
    runGit(workspace.root, [SYMBOLIC_REF, alphaFirstRef, ELSEWHERE_REF]);
    readCheckpoint(workspace);
    checkRefMissing(workspace, [GIT_REVISION_COMMAND, VERIFY_REF, ELSEWHERE_REF]);
    checkRefMissing(workspace, [SYMBOLIC_REF, alphaFirstRef]);
    pruneAlpha(workspace);
    checkRefMissing(workspace, [GIT_REVISION_COMMAND, VERIFY_REF, alphaFirstRef]);
    assert.deepEqual(readOtherRefs(workspace), refs);
  });
  await check('keeps the sequence contiguous after an interrupted prune', (workspace) => {
    mintCheckpoints(workspace, PRUNE_SEQUENCES);
    const before = readCheckpointState(workspace);
    const deletions = [];
    const { runGit: observeGit } = watchCheckpointGit({ observe: ([verb, ...operands]) => {
      if (verb !== UPDATE_REF || !operands.includes(DELETE_REF)) return;
      if (deletions.push(operands) === SECOND_DELETION) throw new Error(INJECTED_GIT_FAILURE);
    } });
    const outcome = runPrune(workspace, { runGit: observeGit });
    assertRefused(outcome, injectedFailure);
    assert.equal(deletions.length, SECOND_DELETION);
    assert.deepEqual(readRefs(workspace, ALPHA_STEM), PRUNE_SEQUENCES.slice(FIRST_ARRAY_INDEX, OMIT_LAST)
      .map((sequence) => makeCheckpointRef(ALPHA_STEM, sequence)));
    assertIndexAndStatusUnchanged(workspace, before);
    pruneAlpha(workspace);
  });
  await check('starts at zero, advances contiguously, suppresses equal trees and reads the greatest number', (workspace) => {
    const firstTree = readCheckpoint(workspace);
    assert.deepEqual(readRefs(workspace, ALPHA_STEM), [alphaFirstRef]);
    writeScopeFile(workspace, { text: CHANGED_TEXT });
    const secondTree = readCheckpoint(workspace, { sequence: NEXT_CHECKPOINT });
    assert.notEqual(secondTree, firstTree);
    const before = readCheckpointState(workspace);
    for (const verb of [MINT_VERB, NEWEST_VERB]) {
      assert.equal(readCheckpoint(workspace, { verb, sequence: NEXT_CHECKPOINT }), secondTree);
      assert.deepEqual(readCheckpointState(workspace), before);
    }
    mintCheckpoints(workspace, HIGHER_NUMBERS);
    assert.equal(readRefs(workspace, ALPHA_STEM).length, MINTED_SEQUENCES.length);
    readCheckpoint(workspace, { verb: NEWEST_VERB, sequence: LAST_CHECKPOINT });
  });
  await check('refuses newest over an empty sequence without writes', (workspace) => checkRefusal(workspace, {
    attempt: () => runCheckpoint(workspace, { argumentsList: [NEWEST_VERB, PLAN_FLAG, alphaPlan] }), reason: NO_CHECKPOINT,
  }));
  await check('refuses newest when a ref has a non-numeric suffix', (workspace) => {
    const treeOid = readCheckpoint(workspace);
    runGit(workspace.root, [UPDATE_REF, makeCheckpointRef(ALPHA_STEM, NAMED_SUFFIX), treeOid]);
    checkRefusal(workspace, {
      attempt: () => runCheckpoint(workspace, { argumentsList: [NEWEST_VERB, PLAN_FLAG, alphaPlan] }),
      reason: SEQUENCE_REFUSAL,
    });
  });
  await check('keeps two sequences separate and prunes only the selected plan', (workspace) => {
    writeCheckpointPlan(workspace, BETA_STEM);
    readCheckpoint(workspace);
    writeScopeFile(workspace, { text: CHANGED_TEXT });
    readCheckpoint(workspace, { sequence: NEXT_CHECKPOINT });
    const betaTree = readCheckpoint(workspace, { stem: BETA_STEM });
    pruneAlpha(workspace);
    assert.equal(readCheckpoint(workspace, { verb: NEWEST_VERB, stem: BETA_STEM }), betaTree);
  });
  await check('prunes an empty sequence as a clean no-op', (workspace) => {
    const before = readCheckpointState(workspace);
    assertSuccess(runPrune(workspace));
    assert.deepEqual(readCheckpointState(workspace), before);
  });
  await check('refuses prune under an open thread on an older tree and proceeds after degrade', async (workspace) => {
    const firstTree = readCheckpoint(workspace);
    writeScopeFile(workspace, { text: CHANGED_TEXT });
    readCheckpoint(workspace, { sequence: NEXT_CHECKPOINT });
    await openThread(workspace, firstTree);
    refusePrune(workspace, OPEN_THREAD);
    await closeThread(workspace);
    pruneAlpha(workspace);
  });
  for (const row of pruneBases) await check(`judges another sequence's open thread by ${row.name} tree oid`, async (workspace) => {
    writeCheckpointPlan(workspace, BETA_STEM);
    const alphaTree = readCheckpoint(workspace);
    row.change(workspace);
    const betaTree = readCheckpoint(workspace, { stem: BETA_STEM });
    row.compare(alphaTree, betaTree);
    await openThread(workspace, betaTree);
    row.prune(workspace);
    assert.equal(readCheckpoint(workspace, { verb: NEWEST_VERB, stem: BETA_STEM }), betaTree);
  });
  await check('refuses prune over a malformed ledger without deleting refs', async (workspace) => {
    await openThread(workspace, readCheckpoint(workspace));
    await closeThread(workspace);
    appendFileSync(workspace.storePath, MALFORMED_LEDGER_LINE);
    refusePrune(workspace, LEDGER_REFUSAL);
  });
  await check('refuses invalid plan operands without writes', async (workspace, tableContext) => {
    const planText = readFileSync(join(workspace.root, alphaPlan), TEXT_ENCODING);
    for (const relativePath of invalidPlans) writeScopeFile(workspace, { relativePath, text: planText });
    const unsafeRef = makeCheckpointRef(UNSAFE_STEM, FIRST_CHECKPOINT);
    checkRefMissing(workspace, [CHECK_REF_FORMAT, unsafeRef]);
    for (const path of invalidPlans) await tableContext.test(path, () => refuseMint(workspace, { path }));
  });
  for (const row of planLeafStates) await check(`refuses a ${row.name} plan without writes`, (workspace) =>
    refuseMint(workspace, row.prepare(join(workspace.root, alphaPlan))));
  for (const row of cleanChecks) await check(row.name, (workspace) => {
    const target = row.prepare(workspace);
    assertStateUnchanged(() => readCheckpointState(workspace), () => assertClean(workspace, target));
  });
  for (const row of dirtyChanges) await check(`reports DIRTY with both oids after ${row.name}`, (workspace) => {
    row.prepare(workspace);
    const target = readCheckpoint(workspace);
    row.change(workspace);
    const before = readCheckpointState(workspace);
    const outcome = runCheckpoint(workspace, { argumentsList: [VERIFY_VERB, target] });
    assert.equal(outcome.code, REFUSAL_EXIT, outcome.stderr);
    assert.deepEqual(readCheckpointState(workspace), before);
    const recomputed = readCheckpoint(workspace, { sequence: NEXT_CHECKPOINT });
    row.check(workspace, { target, recomputed });
    assert.equal(outcome.stdout, makeVerificationLine({ word: DIRTY_WORD, target, recomputed }));
  });
  await check('refuses a commit id through the tree proof without writes', (workspace) => {
    const target = readHeadCommit(workspace);
    checkRefusal(workspace, {
      attempt: () => runCheckpoint(workspace, { argumentsList: [VERIFY_VERB, target] }), reason: COMMIT_REFUSAL,
    });
  });
});
