import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { EMPTY_TEXT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import {
  initializeRepository, makeTemporaryDirectory, GIT_COMMAND, GIT_DIRECTORY, GIT_DIRECTORY_VARIABLE,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { write } from '../plan-shape-harness.test.mjs';
import {
  composeCleanEnvironment, writeApprovedPlan, GIT_DIRECTORY_ARGUMENTS, RECEIPTS_VARIABLE,
} from './approved-plan-harness.test.mjs';
import { APPROVAL_RECORD_BASENAME, parseEntries } from './index.mjs';

const SUITE_NAME = 'approval recording environment';
const FOREIGN_DIRECTORY_CASE = 'ignores an ambient GIT_DIR pointing to a second repository';
const RELATIVE_OVERRIDE_CASE = 'resolves a relative AW_REVIEW_RECEIPTS from the plan root';
const FAILED_LOOKUP_CASE = 'throws and adds no paths when the git directory lookup fails';
const PLAN_PATH = 'docs/plans/guide.md';
const GIT_DIRECTORY_POINTER = 'gitdir: ';
const MISSING_GIT_DIRECTORY = 'missing-git-directory';
const ENVIRONMENT_PROPERTY = 'env';
const RECEIPTS_DIRECTORY = 'receipts';
const NESTED_RECEIPTS_DIRECTORY = 'receipts/nested';
const RELATIVE_OVERRIDE_ROWS = Object.freeze([
  Object.freeze({
    override: 'receipts/review-receipts.jsonl', expectedDirectory: RECEIPTS_DIRECTORY, otherDirectory: NESTED_RECEIPTS_DIRECTORY,
  }),
  Object.freeze({
    override: 'receipts/nested/..', expectedDirectory: NESTED_RECEIPTS_DIRECTORY, otherDirectory: RECEIPTS_DIRECTORY,
  }),
]);

const makeRepository = (context) => initializeRepository(makeTemporaryDirectory(context));

const mockEnvironment = (context, overrides = {}) => {
  context.mock.property(process, ENVIRONMENT_PROPERTY, { ...composeCleanEnvironment(process.env), ...overrides });
};

const listPaths = (root) => readdirSync(root, { recursive: true }).sort();

const checkForeignDirectory = (context) => {
  const root = makeRepository(context);
  const foreignDirectory = join(makeRepository(context), GIT_DIRECTORY);
  mockEnvironment(context, { [GIT_DIRECTORY_VARIABLE]: foreignDirectory });

  writeApprovedPlan(root, PLAN_PATH);

  const foreignRecord = join(foreignDirectory, APPROVAL_RECORD_BASENAME);
  assert.equal(existsSync(foreignRecord), false, foreignRecord);
  const targetRecord = join(root, GIT_DIRECTORY, APPROVAL_RECORD_BASENAME);
  const { entries } = parseEntries(readFileSync(targetRecord, TEXT_ENCODING));
  assert.deepEqual(entries.map(({ plan }) => plan), [PLAN_PATH]);
};

const checkRelativeOverride = ({ override, expectedDirectory, otherDirectory }) => (context) => {
  const root = makeRepository(context);
  mkdirSync(join(root, RECEIPTS_DIRECTORY));
  mkdirSync(join(root, NESTED_RECEIPTS_DIRECTORY));
  mockEnvironment(context, { [RECEIPTS_VARIABLE]: override });

  writeApprovedPlan(root, PLAN_PATH);

  const targetRecord = join(root, expectedDirectory, APPROVAL_RECORD_BASENAME);
  const otherRecord = join(root, otherDirectory, APPROVAL_RECORD_BASENAME);
  const workingDirectoryRecord = join(process.cwd(), expectedDirectory, APPROVAL_RECORD_BASENAME);
  assert.equal(existsSync(targetRecord), true, targetRecord);
  assert.equal(existsSync(otherRecord), false, otherRecord);
  assert.equal(existsSync(workingDirectoryRecord), false, workingDirectoryRecord);
};

const readGitDiagnostic = (root) =>
  spawnSync(GIT_COMMAND, GIT_DIRECTORY_ARGUMENTS, { cwd: root, env: process.env, encoding: TEXT_ENCODING }).stderr.trim();

const checkFailedLookup = (context) => {
  const root = makeTemporaryDirectory(context);
  write(root, GIT_DIRECTORY, GIT_DIRECTORY_POINTER + join(makeTemporaryDirectory(context), MISSING_GIT_DIRECTORY));
  const pathsBefore = listPaths(root);
  mockEnvironment(context);
  const gitDiagnostic = readGitDiagnostic(root);

  assert.notEqual(gitDiagnostic, EMPTY_TEXT);
  assert.throws(
    () => writeApprovedPlan(root, PLAN_PATH),
    (error) => error instanceof Error && error.message.includes(root) && error.message.includes(gitDiagnostic),
  );
  assert.deepEqual(listPaths(root), pathsBefore);
};

describe(SUITE_NAME, () => {
  const cases = [
    [FOREIGN_DIRECTORY_CASE, checkForeignDirectory],
    ...RELATIVE_OVERRIDE_ROWS.map((row) => [`${RELATIVE_OVERRIDE_CASE}: ${row.override}`, checkRelativeOverride(row)]),
    [FAILED_LOOKUP_CASE, checkFailedLookup],
  ];

  for (const [name, check] of cases) it(name, check);
});
