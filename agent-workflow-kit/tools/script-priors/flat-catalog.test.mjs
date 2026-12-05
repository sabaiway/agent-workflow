import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join, posix } from 'node:path';
import {
  LAST_FLAT_VERSION, fixtureRoot, getPriorFixturePath, readFixtureBody, readPriorBody,
} from '../../../scripts/testing/flat-release.mjs';
import { GIT_MAX_BUFFER, hermeticGitEnv, withGitPath } from '../git-env.mjs';
import { digestOf } from './classify.mjs';
import { KIT_PACKAGE, MEMORY_PACKAGE, SCRIPT_DIRECTORY } from './release-check/index.mjs';
import * as flatCatalog from './flat-catalog.mjs';

const {
  CHECKER_PAIR: checkerPair, INSTALLER_SET: installerSet, PRIOR_FILES: priorFiles,
  READER_PAIR: readerPair, SCRIPT_PRIORS: scriptPriors,
} = flatCatalog;
const PUBLIC_NAMES = Object.freeze(['CHECKER_PAIR', 'INSTALLER_SET', 'PRIOR_FILES', 'READER_PAIR', 'SCRIPT_PRIORS']);
const FLAT_NAMES = Object.freeze([
  '_expect-shim.mjs', 'archive-caps.mjs', 'archive-caps.test.mjs', 'archive-changelog.mjs', 'archive-changelog.test.mjs',
  'archive-conservation.test.mjs', 'archive-decisions.mjs', 'archive-decisions.test.mjs', 'archive-issues.mjs',
  'archive-issues.test.mjs', 'archiver-structure.test.mjs', 'check-docs-size-cli.test.mjs', 'check-docs-size-ensure.test.mjs',
  'check-docs-size.mjs', 'check-docs-size.test.mjs', 'install-git-hooks-repo-exec.test.mjs', 'install-git-hooks.mjs',
  'install-git-hooks.test.mjs', 'markdown-blocks.mjs', 'markdown-blocks.test.mjs', 'migrate-gates-branches.test.mjs',
  'migrate-gates.mjs', 'migrate-gates.test.mjs', 'spec-schema.mjs', 'spec-schema.test.mjs',
]);
const READER_NAMES = Object.freeze(['spec-schema.mjs', 'spec-schema.test.mjs']);
const CHECKER_NAMES = Object.freeze(['check-docs-size.mjs', 'check-docs-size.test.mjs']);
const INSTALLER_NAMES = Object.freeze(['install-git-hooks.mjs', 'install-git-hooks.test.mjs', 'install-git-hooks-repo-exec.test.mjs']);
const FROZEN_PRIORS = Object.freeze([
  ['check-docs-size.mjs', '4.0.0', '4.3.0', '84fb3673b034d4b2ba5bedf4a3e47899f98da3971c17902d1f2a548d07dc53bf'],
  ['check-docs-size.mjs', '4.4.0', '4.5.0', '7a5cd7f98571c3248d0378623172e9c60073b8d8761bce7a95c263f99bfb3a42'],
  ['check-docs-size.mjs', '4.5.1', '4.5.4', 'fef3555b14a5ade46071bac18bd6dfc87daec39dd63ce1f7965864c3e51558d9'],
  ['check-docs-size.test.mjs', '4.0.0', '4.5.4', '88fbb3d7f097d74771b7c5d9ad99fcd58b274ae33f391e1ff01f4b138b9236cd'],
  ['spec-schema.mjs', '4.6.0', '4.6.1', 'f8ee23d81e90fd4225ca4ece288cba41982c4430290bc6d033f5ca18d2d283f4'],
  ['spec-schema.test.mjs', '4.6.0', '4.6.1', 'a12d6d3f5d32c6dabdee7e15af7d2ab15a0ced37515d1844fe0951f60cddbc99'],
  ['spec-schema.mjs', '4.7.0', '4.7.0', '40b5b038d5ec5ed53c327c6d269d22fe5fa2bed99ae711fbf84306ad047be452'],
  ['spec-schema.test.mjs', '4.7.0', '4.7.0', 'fde896419924223e54cfcabfdb1ef5807df5386fac700ed7c1463b6e7f81501b'],
  ['check-docs-size.mjs', '4.6.0', '6.0.0', '22d020c3668cdbfb4cbc1f67a8a85b2baa2d0c4956808a50626d37409e81ab38'],
  ['spec-schema.mjs', '5.0.0', '7.2.1', '6a7d1e836c158baab5a412a1ad76d34891934dc28c88486c264a4b5d46f5892a'],
  ['spec-schema.test.mjs', '5.0.0', '7.2.1', '698564d7283281be1826019d214df475bb876687915de086818d8f5ece0e0336'],
  ['check-docs-size.mjs', '7.0.0', '8.1.5', '0cf90ae2cbfc809847574a8c71a6b1322c783359740b08e0ff179f0d9d04dffc'],
  ['install-git-hooks.mjs', '4.0.0', '8.2.1', '4c4010153cd3a9ca556f34d567d9985cff5c6e1b5ec3087ed7805e5c98f6f918'],
  ['install-git-hooks.test.mjs', '4.0.0', '7.1.2', '9603c4dec823d4de8b7b603563d98acb836c0f430565ef8b56c31db4aea4829b'],
  ['install-git-hooks.test.mjs', '7.2.0', '8.2.1', 'b57d6b2004ef1967034d9ad8d1f1db0a3b4972c6284bb8c79dea6900dcec0b69'],
  ['install-git-hooks-repo-exec.test.mjs', '4.0.0', '8.2.1', 'f12584b062cfa337f09f21b8d4d096549eaecc08242ee264e6f0b98226605464'],
  ['install-git-hooks.mjs', '8.3.0', '8.3.0', 'aa21b3dcbfc48ea1db7a33ed5a5c8cf30d911b266386b67159288cd12d28bc38'],
  ['install-git-hooks.test.mjs', '8.3.0', '8.3.0', '058ac6de4dd5f83c4f09c8afd72ef2bfda365a9aea55bddd0089ce89a4e941e2'],
  ['install-git-hooks-repo-exec.test.mjs', '8.3.0', '8.3.0', 'd5a3253fa0cd088733b927f2a7187c6484298f11dec48f6f63953e380b071c9a'],
  ['archive-decisions.mjs', '8.1.3', '8.4.0', '2e1c378fe8a395440dc17a712643a549487e87f958f9d6ec5922dced876421ad'],
  ['spec-schema.mjs', '8.0.0', '8.6.3', '238e9a0ab3839f56b9f488b8c3232e8289c90d9808c772864dd5a95405b8488c'],
  ['spec-schema.test.mjs', '8.0.0', '8.6.3', '192661dd459c130004b2639d506676ee023fb24e862aad09656adc8c1418af04'],
]);
const CATALOG_ROW_COUNT = 47;
const ROW_FIELDS = Object.freeze(['digest', 'file', 'firstShipped', 'lastShipped']);
const LAST_FLAT_RELEASE = '1af99af';
const LAST_FLAT_END_NAMES = Object.freeze(['markdown-blocks.mjs', 'spec-schema.mjs']);
const GIT_EXECUTABLE = 'git';
const SHOW_ARGUMENTS = Object.freeze(['show', '--no-ext-diff', '--no-textconv']);
const PATH_SEPARATOR = '/';
const SUCCESS = 0;
const SINGLE_MATCH = 1;
const FIRST_INDEX = 0;

const repositoryRoot = join(import.meta.dirname, '../../..');
const listFixturePaths = () => readdirSync(fixtureRoot).flatMap((version) =>
  readdirSync(new URL(`${version}${PATH_SEPARATOR}`, fixtureRoot)).map((name) => `${version}${PATH_SEPARATOR}${name}`));

// S3 reads one flat release's two bodies, which needs no versions or manifests, so it runs git show itself (spec index.md).
const readReleaseBody = ({ packageFolder, file }) => {
  const reference = `${LAST_FLAT_RELEASE}:${packageFolder}/${SCRIPT_DIRECTORY}/${file}`;
  const gitAnswer = spawnSync(GIT_EXECUTABLE, [...SHOW_ARGUMENTS, reference], {
    cwd: repositoryRoot, env: withGitPath(hermeticGitEnv({}, repositoryRoot)), encoding: null, maxBuffer: GIT_MAX_BUFFER,
  });
  assert.ok(!gitAnswer.error, `${reference}: ${gitAnswer.error?.message}`);
  assert.equal(gitAnswer.signal, null, reference);
  assert.equal(gitAnswer.status, SUCCESS, `${reference}: ${gitAnswer.stderr}`);
  return gitAnswer.stdout;
};

const readLastFlatRow = (file, fixturePaths) => {
  const canonicalBody = readReleaseBody({ packageFolder: MEMORY_PACKAGE, file });
  const mirrorBody = readReleaseBody({ packageFolder: KIT_PACKAGE, file });
  assert.ok(canonicalBody.equals(mirrorBody), `${file}: the kit mirror differs from the memory body`);
  const matches = fixturePaths.filter((path) => getPriorFixturePath({ file, firstShipped: posix.dirname(path) }) === path
    && readFixtureBody(path).equals(canonicalBody));
  assert.equal(matches.length, SINGLE_MATCH, `${file}: exactly one fixture must equal the release body`);
  const [match] = matches;
  return { file, firstShipped: posix.dirname(match), lastShipped: LAST_FLAT_VERSION, digest: digestOf(canonicalBody) };
};

describe('spec:script-priors/S3 — the unchanged flat catalog', () => {
  it('exports exactly the flat name sets and SCRIPT_PRIORS', () => {
    assert.deepEqual(Object.keys(flatCatalog).sort(), PUBLIC_NAMES);
  });

  const nameSets = [
    ['PRIOR_FILES', priorFiles, FLAT_NAMES],
    ['READER_PAIR', readerPair, READER_NAMES],
    ['CHECKER_PAIR', checkerPair, CHECKER_NAMES],
    ['INSTALLER_SET', installerSet, INSTALLER_NAMES],
  ];
  for (const [name, exportedNames, expectedNames] of nameSets) {
    it(`${name} is its frozen flat-name literal`, () => {
      assert.ok(Object.isFrozen(exportedNames), name);
      assert.deepEqual(exportedNames, expectedNames);
    });
  }

  it('holds exactly 47 frozen rows with only the four fields and a flat name', () => {
    assert.ok(Array.isArray(scriptPriors) && Object.isFrozen(scriptPriors));
    assert.equal(scriptPriors.length, CATALOG_ROW_COUNT);
    for (const row of scriptPriors) {
      assert.ok(Object.isFrozen(row), row.file);
      assert.deepEqual(Object.keys(row).sort(), ROW_FIELDS);
      assert.ok(priorFiles.includes(row.file), row.file);
    }
  });

  it('keeps the 22 earlier rows in their literal prefix order', () => {
    const prefix = scriptPriors.slice(FIRST_INDEX, FROZEN_PRIORS.length)
      .map(({ file, firstShipped, lastShipped, digest }) => [file, firstShipped, lastShipped, digest]);
    assert.deepEqual(prefix, FROZEN_PRIORS);
  });

  it('every catalog digest is the sha256 of its fixture raw bytes', () => {
    for (const row of scriptPriors) assert.equal(digestOf(readPriorBody(row)), row.digest, getPriorFixturePath(row));
  });

  it('every fixture on disk belongs to exactly one catalog row', () => {
    assert.deepEqual(listFixturePaths().sort(), scriptPriors.map(getPriorFixturePath).sort());
  });

  it('keeps the last-flat rows in order, one per name, from the memory release and its kit mirror', () => {
    const fixturePaths = listFixturePaths();
    const lastFlatNames = [...FLAT_NAMES.filter((name) => !LAST_FLAT_END_NAMES.includes(name)), ...LAST_FLAT_END_NAMES];
    const expectedRows = lastFlatNames.map((file) => readLastFlatRow(file, fixturePaths));
    assert.deepEqual(scriptPriors.slice(FROZEN_PRIORS.length), expectedRows);
  });
});
