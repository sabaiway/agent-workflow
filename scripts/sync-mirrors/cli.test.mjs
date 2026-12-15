import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CHECK_FLAG, EXIT_FAILURE, EXIT_SUCCESS, KIT_BRIDGES, LINE_BREAK, SKILL_FILE, STRAY_TEXT, TEXT_ENCODING, describeRun,
  freezeTable, makeRoot, run, seedFamily,
} from './fixture.mjs';
import { BRIDGE_DIRECTORIES, repositoryRoot } from './manifest.mjs';

const HELP_FLAG = '--help';
const HELP_LINE_COUNT = 1;
const USAGE_PREFIX = 'usage: sync-mirrors.mjs ';
const IN_SYNC_MESSAGE = /all mirrors in sync — nothing to do/;
const DRIFT_TEXT = '# drifted\n';
const STRAY_FILE = 'stray.md';
const NO_COPY_MESSAGE = 'no copy happened';
const NO_DELETE_MESSAGE = 'no delete happened';
const REAL_TREE_DRIFT = 'real tree mirrors out of sync:';
const RECURSIVE_COPY = Object.freeze({ recursive: true });
const inSyncCases = freezeTable([
  { name: '--check exits 0 with zero would-be changes despite the hard-excluded divergence', argumentsList: Object.freeze([CHECK_FLAG]) },
  { name: 'a real run on an in-sync tree is a stated no-op', argumentsList: Object.freeze([]) },
]);

describe('seeded tree', () => {
  const template = makeRoot({ after });
  seedFamily(template);
  const copySeededTree = (testContext) => {
    const root = makeRoot(testContext);
    cpSync(template, root, RECURSIVE_COPY);
    return root;
  };

  for (const { name, argumentsList } of inSyncCases) {
    it(name, (testContext) => {
      const { code, text } = run(argumentsList, copySeededTree(testContext));
      assert.equal(code, EXIT_SUCCESS);
      assert.match(text, IN_SYNC_MESSAGE);
    });
  }

  it('with injected drift + an extraneous file, --check exits 1 and mutates nothing', (testContext) => {
    const root = copySeededTree(testContext);
    const [bridgeDirectory] = BRIDGE_DIRECTORIES;
    const mirrorBridge = join(root, KIT_BRIDGES, bridgeDirectory);
    writeFileSync(join(root, bridgeDirectory, SKILL_FILE), DRIFT_TEXT);
    const stray = join(mirrorBridge, STRAY_FILE);
    writeFileSync(stray, STRAY_TEXT);
    const mirrorSkill = join(mirrorBridge, SKILL_FILE);
    const mirrorSkillTextBeforeRun = readFileSync(mirrorSkill, TEXT_ENCODING);
    const { code } = run([CHECK_FLAG], root);
    assert.equal(code, EXIT_FAILURE);
    assert.equal(readFileSync(mirrorSkill, TEXT_ENCODING), mirrorSkillTextBeforeRun, NO_COPY_MESSAGE);
    assert.ok(existsSync(stray), NO_DELETE_MESSAGE);
  });
});

describe(HELP_FLAG, () => {
  it('prints the usage line alone and exits 0 before any sync', (testContext) => {
    const outcome = run([HELP_FLAG], makeRoot(testContext));
    assert.equal(outcome.code, EXIT_SUCCESS, describeRun(outcome));
    assert.equal(outcome.outputLines.length, HELP_LINE_COUNT, describeRun(outcome));
    assert.ok(outcome.outputLines[0].startsWith(USAGE_PREFIX), describeRun(outcome));
    assert.deepEqual(outcome.errorLines, [], describeRun(outcome));
  });
});

describe('the real tree', () => {
  it('spec:script-family/S5 the current repo is fully in sync (release invariant): --check exits 0', () => {
    const outcome = run([CHECK_FLAG], repositoryRoot);
    assert.equal(outcome.code, EXIT_SUCCESS, `${REAL_TREE_DRIFT}${LINE_BREAK}${describeRun(outcome)}`);
  });
});
