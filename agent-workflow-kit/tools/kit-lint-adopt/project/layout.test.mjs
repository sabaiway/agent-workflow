import assert from 'node:assert/strict';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { BUN_LOCK, BUN_LOCKB, PACKAGE_JSON, PNPM_LOCK, PNPM_WORKSPACE, YARN_LOCK, YARN_SETTINGS, PLUG_AND_PLAY_LOADER } from '../../../references/scripts/shared/index.mjs';
import { ABSENT_STATE as ABSENT, STOPPED_STATE as STOPPED, createCheckedManifest, createRoot, createModuleTest, write, NPM, NPM_FIELD, WORKSPACE_PATTERN, createReadyLayout, assertStop, PNPM, YARN,
  BUN_UNSUPPORTED_PATTERN, EMPTY_FILE_BODY
} from '../project-harness.test.mjs';

const testLayout = createModuleTest(() => import('./layout.mjs'));
const YARN_UNSUPPORTED_PATTERN = /yarn.*not supported/i;
const STOP = 'package.json: manifest refused';
const PNPM_FIELD = 'pnpm@9.0.0';
const YARN_CLASSIC_FIELD = 'yarn@1.22.0';
const REFUSED_MANIFEST_READ = 'detection read a refused manifest';
const managers = Object.freeze([[NPM, NPM_FIELD, undefined, PNPM_LOCK], [PNPM, PNPM_FIELD, PNPM_LOCK, YARN_LOCK], [YARN, YARN_CLASSIC_FIELD, YARN_LOCK, PNPM_LOCK]]);
const readyCases = [
  ...managers.flatMap(([packageManager, field, lock, otherLock]) => [
    [`${packageManager} by field before the lockfile`, { packageManager: field }, otherLock, packageManager, false],
    ...(lock === undefined ? [] : [[`${packageManager} by lockfile`, {}, lock, packageManager, false]]),
  ]),
  ['npm with no lock or packageManager', {}, undefined, NPM, false],
  ['a workspace root from pnpm-workspace.yaml', {}, PNPM_WORKSPACE, NPM, true],
  ['a workspace root from workspaces', { workspaces: [WORKSPACE_PATTERN] }, undefined, NPM, true],
];
const WORKSPACE_BODY = 'packages: []';
const REFUSAL_CASES = [
  [PACKAGE_JSON, { packageManager: 'yarn@2.0.0' }, YARN_UNSUPPORTED_PATTERN],
  [PACKAGE_JSON, { packageManager: 'yarn@4.0.0' }, YARN_UNSUPPORTED_PATTERN],
  [YARN_SETTINGS, EMPTY_FILE_BODY, YARN_UNSUPPORTED_PATTERN],
  [PLUG_AND_PLAY_LOADER, EMPTY_FILE_BODY, /plug.n.play.*not supported/i, PNPM_LOCK, PNPM],
  [BUN_LOCK, EMPTY_FILE_BODY, BUN_UNSUPPORTED_PATTERN],
  [BUN_LOCKB, EMPTY_FILE_BODY, BUN_UNSUPPORTED_PATTERN],
  [PACKAGE_JSON, { packageManager: 'bun@1.3.0' }, BUN_UNSUPPORTED_PATTERN],
];
const layoutCases = [
  ...readyCases.map(([label, body, file, packageManager, workspaceRoot]) => ({
    label: `detects ${label}`, body, file, expected: createReadyLayout(packageManager, workspaceRoot),
  })),
  ...REFUSAL_CASES.map(([location, body, cause, lockfile, packageManager]) => ({
    label: `stops unsupported layout ${location} ${JSON.stringify(body)}`, body: location === PACKAGE_JSON ? body : {},
    file: location === PACKAGE_JSON ? undefined : location, cause, lockfile, packageManager,
  })),
];
describe('spec:kit-lint-adopt/S4 readLayout detects the manager and workspace over a checked manifest and names unsupported layouts', () => {
  for (const { label, body, file, expected, cause, lockfile, packageManager } of layoutCases) {
    it(label, testLayout(({ readLayout }, context) => {
      const root = createRoot(context);
      const manifest = createCheckedManifest(root, body);
      if (file) write(root, { path: file, body: file === PNPM_WORKSPACE ? WORKSPACE_BODY : EMPTY_FILE_BODY });
      if (lockfile) write(root, { path: lockfile, body: EMPTY_FILE_BODY });
      const answer = readLayout({ root, manifest });
      if (packageManager !== undefined) assert.equal(answer.packageManager, packageManager);
      if (cause) return assertStop(answer, { file: join(root, file ?? PACKAGE_JSON), cause });
      assert.deepEqual(answer, expected);
    }));
  }

  it('stops on the refused manifest before any package manager detection', testLayout(({ readLayout }, context) => {
    const root = createRoot(context);
    const manifest = { state: STOPPED, stop: STOP };
    const calls = [];
    const refuseDetection = (path) => { calls.push(path); assert.fail(REFUSED_MANIFEST_READ); };
    const answer = readLayout({ root, manifest, seams: { readFile: refuseDetection, exists: refuseDetection } });
    assert.deepEqual(calls, []);
    assert.deepEqual(answer, { ...manifest, packageManager: NPM });
  }));

  it('detects an absent manifest by the lockfile alone', testLayout(({ readLayout }, context) => {
    const root = createRoot(context);
    write(root, { path: PNPM_LOCK, body: EMPTY_FILE_BODY });
    assert.deepEqual(readLayout({ root, manifest: { state: ABSENT } }), createReadyLayout(PNPM));
  }));
});
