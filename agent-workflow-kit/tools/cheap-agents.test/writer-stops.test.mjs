import assert from 'node:assert/strict';
import { existsSync, lstatSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { snapshotTree } from '../../../scripts/testing/tree-snapshot/index.mjs';
import { ORCHESTRATION } from '../../references/scripts/shared/index.mjs';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { preflightCheapAgents, writeCheapAgents } from '../cheap-agents.mjs';
import {
  ACCESS_DENIED, AUTHOR_FILE, BUNDLED_FILES, BUNDLE_CODE, CHANGELOG_FILE, DERIVED_ENTRY, DERIVED_FILE, DERIVED_REVIEW, DIRECTORY_KIND, EARLIER_BODY, ELSEWHERE_BODY, ELSEWHERE_FILE,
  EXECUTOR_AND_LENS_SETTINGS, EXECUTOR_FILE, FALLBACK_FILE, KIT_FILES, LENS_FILE, LINK_CODE, LINK_KIND, OWN_BODY, PIPE_KIND, REFUSED_EXIT, RUN_MODES,
  TRIAGE_ENTRY, TRIAGE_FILE, UNPROBED_KIND, UNREADABLE_FOLDER_KIND, UNREADABLE_KIND, WORKING_DIRECTORY_FLAG,
  composeAgentPath, composeBundlePath, composePlannedBody, copyBundle, makeProject, makeStopDependencies, placeEntry, readAgentBody, readAgentFiles,
  readBundledBody, runMain, writeAgentFile,
} from './harness.test.mjs';

const CONFIGURATION_CODE = 'CHEAP_AGENTS_CONFIG';
const STRAY_FILE = 'stray-agent.md';
const MALFORMED_CONFIGURATION = '{"plan-execution": {"review": "council",}}';
const LENS_ENTRY = '.claude/agents/review-lens.md';
const makeAgentFileRow = ({ refusal, file = DERIVED_FILE, namedPath = DERIVED_ENTRY, kind, code }) => ({
  refusal, code,
  composeNamedPath: () => namedPath,
  prepare: (root) => {
    writeAgentFile(root, { file: EXECUTOR_FILE, body: EARLIER_BODY });
    placeEntry(root, { file, kind });
  },
  makeDependencies: (root) => makeStopDependencies({ target: composeAgentPath(root, file), kind }),
});
const addBundledFile = (root, file) => {
  copyBundle(root);
  return writeFileSync(join(composeBundlePath(root), file), OWN_BODY);
};
const removeBundledFile = (root, file) => {
  copyBundle(root);
  return rmSync(join(composeBundlePath(root), file));
};
const makeUnreadBundleDependencies = (root) => {
  const bundleDir = composeBundlePath(root);
  return { bundleDir, ...makeStopDependencies({ target: bundleDir, kind: UNREADABLE_FOLDER_KIND }) };
};
const linkStatus = Object.freeze({ isSymbolicLink: () => true, isFile: () => false, isDirectory: () => false });
const makeSwappedRootDependencies = (root) => {
  const rootProbes = [];
  return {
    lstat: (path) => {
      if (path !== root) return lstatSync(path);
      rootProbes.push(path);
      return rootProbes.length > 1 ? linkStatus : lstatSync(path);
    },
  };
};
const makeBundleRow = ({ refusal, file, changeBundle }) => ({
  refusal, code: BUNDLE_CODE,
  composeNamedPath: () => file,
  prepare: (root) => changeBundle(root, file),
  makeDependencies: makeUnreadBundleDependencies,
});
const refusalRows = Object.freeze([
  makeAgentFileRow({ refusal: 'a symlink at the bundled review lens path is never followed', file: LENS_FILE, namedPath: LENS_ENTRY, kind: LINK_KIND, code: LINK_CODE }),
  makeAgentFileRow({ refusal: 'a symlink at a derived lens path is never followed', kind: LINK_KIND, code: LINK_CODE }),
  makeAgentFileRow({ refusal: 'a directory at a derived lens path is never skipped', kind: DIRECTORY_KIND, code: LINK_CODE }),
  makeAgentFileRow({ refusal: 'a fifo at a derived lens path is never read', kind: PIPE_KIND, code: LINK_CODE }),
  makeAgentFileRow({ refusal: 'an unreadable derived lens is never taken for a differing one', kind: UNREADABLE_KIND, code: ACCESS_DENIED }),
  {
    refusal: 'a malformed orchestration config is never taken for no derived lens', code: CONFIGURATION_CODE,
    composeNamedPath: () => ORCHESTRATION,
    prepare: (root) => writeFixtureText(root, { relativePath: ORCHESTRATION, text: MALFORMED_CONFIGURATION }),
    makeDependencies: () => ({}),
  },
  {
    refusal: 'a project root whose probe is refused is never taken for an absent one', code: ACCESS_DENIED,
    composeNamedPath: (root) => root,
    prepare: () => undefined,
    makeDependencies: (root) => makeStopDependencies({ target: root, kind: UNPROBED_KIND }),
  },
  {
    refusal: 'a project root swapped for a link while the settings and the bundle are read is never planned through', code: LINK_CODE,
    composeNamedPath: (root) => root,
    prepare: () => undefined,
    makeDependencies: (root) => makeSwappedRootDependencies(root),
  },
  {
    refusal: 'a missing bundle folder is never refused by the raw error of its listing', code: BUNDLE_CODE,
    composeNamedPath: composeBundlePath,
    prepare: () => undefined,
    makeDependencies: (root) => ({ bundleDir: composeBundlePath(root) }),
  },
  makeBundleRow({ refusal: 'a bundled file with no settings section is never placed, no template body read', file: STRAY_FILE, changeBundle: addBundledFile }),
  makeBundleRow({ refusal: 'a bundled file under the fallback name is never taken for the composed one, no template body read', file: FALLBACK_FILE, changeBundle: addBundledFile }),
  makeBundleRow({ refusal: 'a file the bundle lacks is never left out in silence, no template body read', file: AUTHOR_FILE, changeBundle: removeBundledFile }),
].map(Object.freeze));

const preflightRows = Object.freeze([
  Object.freeze({ mismatch: 'a bundled file with no settings section', file: STRAY_FILE, changeBundle: addBundledFile }),
  Object.freeze({ mismatch: 'a bundle without author', file: AUTHOR_FILE, changeBundle: removeBundledFile }),
]);

const makeRefusalCheck = ({ code, namedPath }) => (error) => {
  assert.deepEqual([error.code, error.message.includes(namedPath)], [code, true], error.message);
  return true;
};

describe('the STOPs of the agents writer (spec:carriers/S25)', () => {
  for (const { mode, dryRun, flag } of RUN_MODES) {
    for (const { refusal, code, composeNamedPath, prepare, makeDependencies } of refusalRows) {
      it(`${mode}: ${refusal}`, (context) => {
        const root = makeProject(context, { review: DERIVED_REVIEW });
        prepare(root);
        const namedPath = composeNamedPath(root);
        const tree = snapshotTree(root);
        assert.throws(() => writeCheapAgents({ cwd: root, dryRun }, makeDependencies(root)), makeRefusalCheck({ code, namedPath }));
        const { exit, output, errors } = runMain([flag, WORKING_DIRECTORY_FLAG, root], makeDependencies(root));
        assert.deepEqual([exit, output, errors.map((line) => line.includes(namedPath))], [REFUSED_EXIT, [], [true]]);
        assert.deepEqual(snapshotTree(root), tree);
      });
    }
  }

  for (const { mismatch, file, changeBundle } of preflightRows) {
    it(`a direct preflight refuses ${mismatch} too, no template body read`, (context) => {
      const root = makeProject(context);
      changeBundle(root, file);
      const tree = snapshotTree(root);
      assert.throws(
        () => preflightCheapAgents({ cwd: root }, makeUnreadBundleDependencies(root)),
        makeRefusalCheck({ code: BUNDLE_CODE, namedPath: file }),
      );
      assert.deepEqual(snapshotTree(root), tree);
    });
  }

  it('a file that joins the bundle after its checked listing is neither refused nor placed', (context) => {
    const root = makeProject(context, { vehicles: EXECUTOR_AND_LENS_SETTINGS });
    addBundledFile(root, STRAY_FILE);
    const checkedListings = [[...BUNDLED_FILES]];
    const readdir = (path) => checkedListings.pop() ?? readdirSync(path);
    assert.equal(writeCheapAgents({ cwd: root, dryRun: false }, { bundleDir: composeBundlePath(root), readdir }).wrote, true);
    assert.deepEqual(
      readAgentFiles(root).map((file) => [file, readAgentBody(root, file)]),
      KIT_FILES.toSorted().map((file) => [file, composePlannedBody(file, EXECUTOR_AND_LENS_SETTINGS)]),
    );
  });

  it('a place target swapped for a link after the plan stops the apply, nothing written through it, the earlier writes kept', (context) => {
    const root = makeProject(context);
    const elsewhere = join(root, ELSEWHERE_FILE);
    writeFixtureText(root, { relativePath: ELSEWHERE_FILE, text: ELSEWHERE_BODY });
    const target = composeAgentPath(root, TRIAGE_FILE);
    const writeFile = (path, ...options) => {
      if (!existsSync(target)) symlinkSync(elsewhere, target);
      return writeFileSync(path, ...options);
    };
    assert.throws(
      () => writeCheapAgents({ cwd: root, dryRun: false }, { writeFile }),
      makeRefusalCheck({ code: LINK_CODE, namedPath: TRIAGE_ENTRY }),
    );
    assert.deepEqual([readFileSync(elsewhere, TEXT_ENCODING), readAgentBody(root, CHANGELOG_FILE)], [ELSEWHERE_BODY, readBundledBody(CHANGELOG_FILE)]);
  });
});
