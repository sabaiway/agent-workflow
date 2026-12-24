import assert from 'node:assert/strict';
import { existsSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { snapshotTree } from '../../../scripts/testing/tree-snapshot/index.mjs';
import { ORCHESTRATION } from '../../references/scripts/shared/index.mjs';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { main, writeCheapAgents } from '../cheap-agents.mjs';
import { surveyExecutorVehicle } from '../cheap-agents-read.mjs';
import {
  ACCESS_DENIED, CHANGELOG_FILE, DERIVED_ENTRY, DERIVED_FILE, DERIVED_REVIEW, DIRECTORY_KIND, ELSEWHERE_BODY, ELSEWHERE_FILE, EXECUTOR_FILE,
  LENS_FILE, LINK_KIND, PIPE_KIND, TRIAGE_ENTRY, TRIAGE_FILE, UNREADABLE_KIND,
  composeAgentPath, makeProject, makeStopDependencies, placeEntry, readAgentBody, readBundledBody,
} from './harness.test.mjs';

const LINK_CODE = 'CHEAP_AGENTS_SYMLINK';
const CONFIGURATION_CODE = 'CHEAP_AGENTS_CONFIG';
const MALFORMED_CONFIGURATION = '{"plan-execution": {"review": "council",}}';
const LENS_ENTRY = '.claude/agents/review-lens.md';
const EXECUTOR_ENTRY = '.claude/agents/executor.md';
const REFUSED_EXIT = 1;
const UNUSABLE = 'unusable';
const WORKING_DIRECTORY_FLAG = '--cwd';
const RUN_MODES = Object.freeze([
  Object.freeze({ mode: 'a dry run', dryRun: true, flag: '--dry-run' }),
  Object.freeze({ mode: 'an apply', dryRun: false, flag: '--apply' }),
]);

const makeAgentFileRow = ({ refusal, file = DERIVED_FILE, named = DERIVED_ENTRY, kind, code }) => ({
  refusal, code, named,
  prepare: (root) => placeEntry(root, { file, kind }),
  makeDependencies: (root) => makeStopDependencies({ target: composeAgentPath(root, file), kind }),
});
const refusalRows = Object.freeze([
  makeAgentFileRow({ refusal: 'a symlink at the bundled review lens path is never followed', file: LENS_FILE, named: LENS_ENTRY, kind: LINK_KIND, code: LINK_CODE }),
  makeAgentFileRow({ refusal: 'a symlink at a derived lens path is never followed', kind: LINK_KIND, code: LINK_CODE }),
  makeAgentFileRow({ refusal: 'a directory at a derived lens path is never skipped', kind: DIRECTORY_KIND, code: LINK_CODE }),
  makeAgentFileRow({ refusal: 'a fifo at a derived lens path is never read', kind: PIPE_KIND, code: LINK_CODE }),
  makeAgentFileRow({ refusal: 'an unreadable derived lens is never taken for a differing one', kind: UNREADABLE_KIND, code: ACCESS_DENIED }),
  {
    refusal: 'a malformed orchestration config is never taken for no derived lens', code: CONFIGURATION_CODE, named: ORCHESTRATION,
    prepare: (root) => writeFixtureText(root, { relativePath: ORCHESTRATION, text: MALFORMED_CONFIGURATION }),
    makeDependencies: () => ({}),
  },
].map(Object.freeze));

const runMain = (argumentsList, dependencies) => {
  const output = [];
  const errors = [];
  const exit = main(argumentsList, { ...dependencies, log: (line) => output.push(line), errlog: (line) => errors.push(line) });
  return { exit, output, errors };
};
const makeRefusalCheck = ({ code, named }) => (error) => {
  assert.deepEqual([error.code, error.message.includes(named)], [code, true], error.message);
  return true;
};

describe('the STOPs of the agents writer (spec:carriers/S25)', () => {
  for (const { mode, dryRun, flag } of RUN_MODES) {
    for (const { refusal, code, named, prepare, makeDependencies } of refusalRows) {
      it(`${mode}: ${refusal}`, (context) => {
        const root = makeProject(context, { review: DERIVED_REVIEW });
        prepare(root);
        const tree = snapshotTree(root);
        const dependencies = makeDependencies(root);
        assert.throws(() => writeCheapAgents({ cwd: root, dryRun }, dependencies), makeRefusalCheck({ code, named }));
        const { exit, output, errors } = runMain([flag, WORKING_DIRECTORY_FLAG, root], dependencies);
        assert.deepEqual([exit, output, errors.map((line) => line.includes(named))], [REFUSED_EXIT, [], [true]]);
        assert.deepEqual(snapshotTree(root), tree);
      });
    }
  }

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
      makeRefusalCheck({ code: LINK_CODE, named: TRIAGE_ENTRY }),
    );
    assert.deepEqual([readFileSync(elsewhere, TEXT_ENCODING), readAgentBody(root, CHANGELOG_FILE)], [ELSEWHERE_BODY, readBundledBody(CHANGELOG_FILE)]);
  });

  it('the executor survey answers a directory as unusable with its reason, never by a throw', (context) => {
    const root = makeProject(context);
    placeEntry(root, { file: EXECUTOR_FILE, kind: DIRECTORY_KIND });
    const { state, reason, rel: relativePath } = surveyExecutorVehicle(root);
    assert.deepEqual([state, reason.includes(EXECUTOR_ENTRY), relativePath], [UNUSABLE, true, EXECUTOR_ENTRY]);
  });
});
