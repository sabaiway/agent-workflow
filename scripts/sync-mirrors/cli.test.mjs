import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHECK_FLAG, KIT_BRIDGES, SKILL_FILE, STRAY_TEXT, TEXT_ENCODING, describeRun, makeRoot, run, seedFamily } from './fixture.mjs';
import { BRIDGE_DIRECTORIES, repositoryRoot } from './manifest.mjs';

const HELP_FLAG = '--help';

describe('in-sync tree', () => {
  it('--check exits 0 with zero would-be changes despite the hard-excluded divergence', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const { code, text } = run([CHECK_FLAG], root);
    assert.equal(code, 0);
    assert.match(text, /all mirrors in sync — nothing to do/);
    assert.doesNotMatch(text, /would (copy|delete)/);
  });
  it('a real run on an in-sync tree is a stated no-op', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const { code, text } = run([], root);
    assert.equal(code, 0);
    assert.match(text, /all mirrors in sync — nothing to do/);
  });
});
describe('--check never writes', () => {
  it('with injected drift + an extraneous file, --check exits 1 and mutates nothing', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const mirrorBridge = join(root, KIT_BRIDGES, BRIDGE_DIRECTORIES[0]);
    writeFileSync(join(root, BRIDGE_DIRECTORIES[0], SKILL_FILE), '# drifted\n');
    const stray = join(mirrorBridge, 'stray.md');
    writeFileSync(stray, STRAY_TEXT);
    const mirrorSkill = join(mirrorBridge, SKILL_FILE);
    const before = readFileSync(mirrorSkill, TEXT_ENCODING);
    const { code, text } = run([CHECK_FLAG], root);
    assert.equal(code, 1);
    assert.match(text, /would copy/);
    assert.match(text, /would delete/);
    assert.equal(readFileSync(mirrorSkill, TEXT_ENCODING), before, 'no copy happened');
    assert.ok(existsSync(stray), 'no delete happened');
  });
});
describe(HELP_FLAG, () => {
  it('prints the usage line alone and exits 0', () => {
    const outcome = run([HELP_FLAG], repositoryRoot);
    assert.equal(outcome.code, 0, describeRun(outcome));
    assert.deepEqual(outcome.outputLines, ['usage: sync-mirrors.mjs [--check] [--root <dir>]']);
  });
});
describe('the real tree', () => {
  it('the current repo is fully in sync (release invariant): --check exits 0', () => {
    const outcome = run([CHECK_FLAG], repositoryRoot);
    assert.equal(outcome.code, 0, `real tree mirrors out of sync:\n${describeRun(outcome)}`);
  });
});
