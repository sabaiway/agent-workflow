import { it } from 'node:test';
import assert from 'node:assert/strict';
import { realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  GIT_DIRECTORY, GIT_DIRECTORY_VARIABLE, LCOV_VARIABLE, makeTemporaryDirectory, makeEnvironment, initializeRepository,
} from '../coverage-check-harness.test.mjs';
import { resolveLcovPath, composeCoverageKey } from './coverage.mjs';
import * as coverageCheckIndex from './index.mjs';

const EXPECTED_BASENAME = 'agent-workflow-lcov.info';
const OVERRIDE_PATH = '/tmp/l.info';
const EXTRA_ENVIRONMENT = { [LCOV_VARIABLE]: OVERRIDE_PATH };
const SOURCE_FILE = 'lib.mjs';
const MISSING_FILE = 'vanished-under-us.mjs';
const LOOP_FILE = 'loop.mjs';
const NESTED_MISSING_FILE = 'lib.mjs/below.mjs';
// A missing file (ENOENT) and a path under a file (ENOTDIR) both key by their lexical absolute path.
const MISSING_PATHS = [MISSING_FILE, NESTED_MISSING_FILE];
const FALLBACK_KEY_MESSAGE = 'the fallback key reads as absent-from-map → file-level red';
const LOOP_ERROR_PATTERN = /loop\.mjs.*ELOOP/;
const SOURCE = 'export const first = 1;\n';
const REDIRECTED_LOCATION_PATTERN = /git location redirected: /;

it('LCOV_BASENAME is the git-dir lcov name; AW_LCOV_FILE overrides; null outside a git tree', (context) => {
  assert.equal(coverageCheckIndex.LCOV_BASENAME, EXPECTED_BASENAME);
  const root = makeTemporaryDirectory(context);
  assert.equal(resolveLcovPath(root, makeEnvironment(root, EXTRA_ENVIRONMENT)), OVERRIDE_PATH);
  initializeRepository(root);
  assert.equal(resolveLcovPath(root, makeEnvironment(root)), join(root, GIT_DIRECTORY, coverageCheckIndex.LCOV_BASENAME));
  const outside = makeTemporaryDirectory(context);
  assert.equal(resolveLcovPath(outside, makeEnvironment(outside)), null);
});

it('resolveLcovPath throws a git location it cannot trust, naming its state', (context) => {
  const root = makeTemporaryDirectory(context);
  initializeRepository(root);
  const elsewhere = makeTemporaryDirectory(context);
  const environment = makeEnvironment(root, { [GIT_DIRECTORY_VARIABLE]: elsewhere });
  assert.throws(() => resolveLcovPath(root, environment), REDIRECTED_LOCATION_PATTERN);
});

it('composeCoverageKey resolves through realpath; an unresolvable path keys by its lexical abs (TOCTOU arm)', (context) => {
  const root = makeTemporaryDirectory(context);
  writeFileSync(join(root, SOURCE_FILE), SOURCE);
  const canonicalPath = composeCoverageKey(root, SOURCE_FILE);
  assert.equal(canonicalPath, realpathSync(join(root, SOURCE_FILE)));
  for (const missingFile of MISSING_PATHS) assert.equal(composeCoverageKey(root, missingFile), join(root, missingFile), FALLBACK_KEY_MESSAGE);
});

it('composeCoverageKey throws a realpath failure other than a missing path, naming the path and the code', (context) => {
  const root = makeTemporaryDirectory(context);
  symlinkSync(LOOP_FILE, join(root, LOOP_FILE));
  assert.throws(() => composeCoverageKey(root, LOOP_FILE), LOOP_ERROR_PATTERN);
});
