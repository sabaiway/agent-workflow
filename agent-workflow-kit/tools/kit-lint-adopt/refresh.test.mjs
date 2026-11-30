import assert from 'node:assert/strict';
import { appendFileSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, it } from 'node:test';
import { DOCS_TREE, KIT_FOLDER, NODE_MODULES, PACKAGE_JSON, WORKFLOW_STAMP } from '../../references/scripts/shared/index.mjs';
import {
  FULL_RESTORE, OTHER_FINGERPRINT, OUTSIDE_VERSION, RETIRED_ID, SIX_OUTCOMES, SPAWN_FAILURES, STATE_PATH, SUPPRESSIONS_PATH, allScopePins,
  brokenInstalledManifest, brokenRecord, brokenSettings, bunLockfile, commandLine, declaredNotInstalled, dependenciesWithoutModules, deploy,
  eslintModeOf, eslintModes, eslintSpawn, failing, fsError, installFixtures, isKitCall, linkedWorkTree, named, newRoot, npmInstallLine, printAnswer,
  runFiles, serialized, snapshotTree, spawnAnswer, withModule, withRetiredId, write, writeInstalled, writeRecord, writeSuppressions,
} from './project-harness.test.mjs';

const cell = withModule('refresh.mjs');
const REFRESH = '--refresh';
const APPLY = '--apply';
const PRUNE = '--prune';
const UNCOMMITTED = 'src/new.js';
const LEFT_OUT = 'vendor/lib.js';
const FILES = runFiles([UNCOMMITTED, 'src/one.js'], { tracked: ['src/one.js', LEFT_OUT], uncommitted: [UNCOMMITTED] });
const KEPT = { 'src/one.js': { 'no-var': { count: 2 } } };
const PRUNED = { 'src/one.js': { 'no-var': { count: 1 } } };
const CONTRADICTED = 'no-lonely-if';
const contradicting = (call) => printAnswer({ [CONTRADICTED]: [isKitCall(call) ? 2 : 1] });
const plainIds = (checked) => Object.keys(checked).filter((id) => /^[a-z][a-z-]*$/.test(id)).slice(0, 2);
const changeTwo = (checked) => ({ ...checked, ...Object.fromEntries(plainIds(checked).map((id) => [id, OTHER_FINGERPRINT])) });
const adopted = async (context, { root = deploy(newRoot(context)), edit = (checked) => checked } = {}) => {
  installFixtures(root);
  for (const path of [...FILES.files, LEFT_OUT]) write(root, { path, body: 'export const value = 1;\n' });
  write(root, { path: 'eslint.config.mjs', body: 'export default [];\n' });
  const record = await writeRecord(root, { files: FILES, edit, suppressions: KEPT });
  return { root, record, changed: plainIds(record.checked) };
};
const run = (flow, root, { files = FILES, answers = {}, deps = {} } = {}) => {
  const { calls, spawnSync } = eslintSpawn({ 'print-config': contradicting, prune: writeSuppressions(PRUNED), ...answers });
  const answer = flow({ root, deps: { spawnSync, readProjectRunFiles: () => files, ...deps } });
  assert.ok(calls.every(({ args }) => !String(args?.[1] ?? '').includes('--suppress-all')), 'no run carries --suppress-all');
  return { answer, calls, modes: eslintModes(calls).filter((mode) => mode !== 'print-config'), text: answer.lines.join('\n') };
};
const assertOutcome = (answer, outcome, code) => {
  assert.ok(SIX_OUTCOMES.includes(answer.outcome), answer.outcome);
  assert.equal(answer.outcome, outcome, answer.lines.join('\n'));
  assert.equal(answer.code, code);
};
const assertDiagnostics = ({ answer, text }) => {
  for (const named of [LEFT_OUT, UNCOMMITTED]) assert.ok(text.includes(named), named);
  assert.ok(answer.lines.some((line) => /your config sets/i.test(line) && line.includes(CONTRADICTED)), text);
};
const STOPS = [
  ['a record the reader stops on', brokenRecord],
  ['a settings file that stops', brokenSettings],
  ['a package.json that stops', named([/package\.json/], (root) => write(root, { path: PACKAGE_JSON, body: 'not json' }))],
  ['an installed package.json that stops', brokenInstalledManifest],
  ['a suppressions file that does not stand', named([/kit-lint\.lost/], (root) => rmSync(join(root, SUPPRESSIONS_PATH)))],
  ['a needed pin declared but not installed', declaredNotInstalled],
  ['dependencies declared with no node_modules standing', dependenciesWithoutModules],
  ['a needed pin outside', (root) => {
    writeInstalled(root, { name: allScopePins()[0].name, version: OUTSIDE_VERSION });
    return [new RegExp(allScopePins()[0].name), new RegExp(OUTSIDE_VERSION.replaceAll('.', '\\.'))];
  }],
  ['a layout readLayout stops on', bunLockfile],
  ['the kit lint files not placed', named([/config\.mjs/, /upgrade/i], (root) => appendFileSync(join(root, KIT_FOLDER, 'kit-lint/config.mjs'), '\n'))],
];
const FLOWS = ['previewRefresh', 'applyRefresh'];

describe("spec:kit-lint-adopt/S14 the refresh answers exactly not adopted, current, changed, refreshed, declined or stopped: no record is not adopted; each stop part refresh lists is stopped with its cause line at exit 1; a needed undeclared missing pin as the only unmet precondition is changed, its install line printed before the apply line, and its apply over the pin still missing stops; " +
  "empty changed and removed ids with nothing stopping is current, no writing run, its diagnostics still named; a removed id alone is changed and its apply runs the prune with no suppress run; a changed id's apply runs the prune, then --suppress-rule for the changed ids, then the gate run, and rewrites the record; a failure after the prune restores the suppressions file and the record; no run carries --suppress-all; the left-out tracked files, the uncommitted run files and the contradictions are named in every preview", () => {
  for (const flow of FLOWS) {
    it(`${flow} answers not adopted over no record, running and writing nothing`, cell(async (refreshing, context) => {
      const root = deploy(newRoot(context));
      installFixtures(root);
      write(root, { path: 'src/one.js', body: 'export const value = 1;\n' });
      const before = snapshotTree(root);
      const { answer, calls } = run(refreshing[flow], root);
      assertOutcome(answer, 'not adopted', 0);
      assert.deepEqual(eslintModes(calls), []);
      assert.deepEqual(snapshotTree(root), before);
    }));

    for (const [label, setUp] of STOPS) {
      it(`${flow} answers stopped on ${label} with its cause line at exit 1`, cell(async (refreshing, context) => {
        const { root } = await adopted(context);
        const patterns = setUp(root);
        const before = snapshotTree(root);
        const { answer, modes, text } = run(refreshing[flow], root);
        assertOutcome(answer, 'stopped', 1);
        for (const pattern of patterns) assert.match(text, pattern);
        assert.deepEqual(modes, []);
        assert.deepEqual(snapshotTree(root), before);
      }));
    }

    it(`${flow} answers stopped when the run files' reader stops`, cell(async (refreshing, context) => {
      const { root } = await adopted(context);
      const readProjectRunFiles = () => { throw new Error('git ls-files failed: fatal: bad index'); };
      const { answer, modes, text } = run(refreshing[flow], root, { deps: { readProjectRunFiles } });
      assertOutcome(answer, 'stopped', 1);
      assert.match(text, /git ls-files failed/);
      assert.deepEqual(modes, []);
    }));
  }

  it('answers changed over a missing undeclared needed pin with the install line before the apply line, and its apply stops', cell(async (refreshing, context) => {
    const { root } = await adopted(context);
    const pin = allScopePins()[1];
    rmSync(join(root, NODE_MODULES, pin.name), { recursive: true });
    const before = snapshotTree(root);
    const preview = run(refreshing.previewRefresh, root);
    assertOutcome(preview.answer, 'changed', 0);
    const install = preview.answer.lines.findIndex((line) => line.includes(npmInstallLine([pin])));
    const apply = preview.answer.lines.findIndex((line) => line.includes(commandLine([REFRESH, APPLY], root)));
    assert.ok(install >= 0 && apply > install, preview.text);
    const applied = run(refreshing.applyRefresh, root);
    assertOutcome(applied.answer, 'stopped', 1);
    assert.ok(applied.text.includes(npmInstallLine([pin])), applied.text);
    assert.deepEqual(applied.modes, []);
    assert.deepEqual(snapshotTree(root), before);
  }));

  for (const flow of FLOWS) {
    it(`${flow} answers current with no writing run`, cell(async (refreshing, context) => {
      const { root } = await adopted(context);
      const before = snapshotTree(root);
      const answered = run(refreshing[flow], root);
      assertOutcome(answered.answer, 'current', 0);
      assert.deepEqual(answered.modes, []);
      assert.deepEqual(snapshotTree(root), before);
      if (flow === 'previewRefresh') assertDiagnostics(answered);
    }));
  }

  for (const [label, edit, changedNamed, removedNamed] of [['a changed id', changeTwo, true, false], ['a removed id', withRetiredId, false, true], ['both', (checked) => withRetiredId(changeTwo(checked)), true, true]]) {
    it(`previews ${label} as changed, naming each in table order with the exact apply line, writing nothing`, cell(async (refreshing, context) => {
      const { root, changed } = await adopted(context, { edit });
      const before = snapshotTree(root);
      const answered = run(refreshing.previewRefresh, root);
      assertOutcome(answered.answer, 'changed', 0);
      const positions = (changedNamed ? changed : []).map((id) => answered.text.indexOf(id));
      assert.ok(positions.every((position) => position >= 0), answered.text);
      assert.deepEqual(positions, [...positions].sort((left, right) => left - right));
      assert.equal(answered.text.includes(RETIRED_ID), removedNamed, answered.text);
      assert.ok(answered.text.includes(commandLine([REFRESH, APPLY], root)), answered.text);
      assert.deepEqual(answered.modes, []);
      assert.deepEqual(snapshotTree(root), before);
      assertDiagnostics(answered);
    }));
  }

  it('applies a removed id alone as the prune and the gate run with no suppress run, rewriting the record', cell(async (refreshing, context) => {
    const { root, record } = await adopted(context, { edit: withRetiredId });
    const { answer, modes } = run(refreshing.applyRefresh, root);
    assertOutcome(answer, 'refreshed', 0);
    assert.deepEqual(modes, ['prune', 'gate']);
    assert.equal(readFileSync(join(root, STATE_PATH), 'utf8'), serialized(record));
  }));

  it('applies changed ids as the prune, one --suppress-rule run carrying every changed id, then the gate run, and rewrites the record', cell(async (refreshing, context) => {
    const { root, record, changed } = await adopted(context, { edit: (checked) => withRetiredId(changeTwo(checked)) });
    const { answer, calls, modes } = run(refreshing.applyRefresh, root);
    assertOutcome(answer, 'refreshed', 0);
    assert.deepEqual(modes, ['prune', 'suppress-rule', 'gate']);
    const suppress = calls.find((call) => eslintModeOf(call) === 'suppress-rule').args[1];
    assert.equal(suppress.split('--suppress-rule ').length - 1, changed.length);
    for (const id of changed) assert.ok(suppress.includes(`--suppress-rule ${id} `), suppress);
    assert.ok(!suppress.includes(RETIRED_ID), suppress);
    assert.equal(readFileSync(join(root, STATE_PATH), 'utf8'), serialized(record));
  }));

  const partial = (failure) => (call) => {
    writeSuppressions({})(call);
    return failure(call);
  };
  const failures = [
    ...SPAWN_FAILURES.map(([label, failure, cause]) => ['prune', label, partial(failure), cause]),
    ...SPAWN_FAILURES.map(([label, failure, cause]) => ['suppress-rule', label, partial(failure), cause]),
    ...[...SPAWN_FAILURES, ['exit 1', () => spawnAnswer({ status: 1 }), /1/], ['exit 2', () => spawnAnswer({ status: 2 }), /2/]]
      .map(([label, failure, cause]) => ['gate', label, failure, cause]),
  ];
  for (const [step, label, failure, cause] of failures) {
    it(`restores the suppressions file and keeps the record when the ${step} run fails on ${label}`, cell(async (refreshing, context) => {
      const { root } = await adopted(context, { edit: changeTwo });
      const before = snapshotTree(root);
      const { answer, modes, text } = run(refreshing.applyRefresh, root, { answers: { [step]: failure } });
      assertOutcome(answer, 'stopped', 1);
      assert.ok(modes.includes(step), text);
      assert.match(text, cause);
      assert.deepEqual(snapshotTree(root), before);
    }));
  }

  for (const [kept, keepRead] of [[SUPPRESSIONS_PATH, 1], [STATE_PATH, 2]]) {
    it(`answers stopped, running and writing nothing, when keeping ${kept} fails`, cell(async (refreshing, context) => {
      const { root } = await adopted(context, { edit: changeTwo });
      const before = snapshotTree(root);
      const reads = [];
      const readFile = (path, ...rest) => {
        if (path === join(root, kept) && reads.push(path) === keepRead) throw fsError('EIO');
        return readFileSync(path, ...rest);
      };
      const { answer, modes, text } = run(refreshing.applyRefresh, root, { deps: { readFile } });
      assertOutcome(answer, 'stopped', 1);
      assert.match(text, /step keep failed: EIO/);
      assert.deepEqual(modes, []);
      assert.deepEqual(snapshotTree(root), before);
    }));
  }

  it('prints the red gate run\'s violations when the gate run fails', cell(async (refreshing, context) => {
    const { root } = await adopted(context, { edit: changeTwo });
    const violation = 'src/one.js\n  1:1  error  Unexpected var  no-var';
    const { answer, text } = run(refreshing.applyRefresh, root, { answers: { gate: () => spawnAnswer({ status: 1, stdout: violation }) } });
    assertOutcome(answer, 'stopped', 1);
    assert.ok(answer.lines.some((line) => line.includes('Unexpected var')), text);
  }));

  it('restores the record and the suppressions file when the record\'s rename takes effect and then reports an error', cell(async (refreshing, context) => {
    const { root } = await adopted(context, { edit: changeTwo });
    const before = snapshotTree(root);
    const rename = (from, to) => {
      renameSync(from, to);
      if (to === join(root, STATE_PATH)) throw fsError('EIO');
    };
    const { answer, text } = run(refreshing.applyRefresh, root, { deps: { rename } });
    assertOutcome(answer, 'stopped', 1);
    assert.match(text, /EIO/);
    assert.deepEqual(snapshotTree(root), before);
  }));

  it('reports a failed restore of the suppressions file on its own line and claims no full restore', cell(async (refreshing, context) => {
    const { root } = await adopted(context, { edit: changeTwo });
    const record = readFileSync(join(root, STATE_PATH));
    const { hits, deps } = failing(root, { writeFile: [SUPPRESSIONS_PATH], rename: [SUPPRESSIONS_PATH] }, 'EACCES');
    const { answer, text } = run(refreshing.applyRefresh, root, { answers: { gate: () => spawnAnswer({ status: 1 }) }, deps });
    assertOutcome(answer, 'stopped', 1);
    assert.ok(hits.length > 0, text);
    assert.ok(answer.lines.some((line) => line.includes(SUPPRESSIONS_PATH) && /restor/i.test(line)), text);
    assert.ok(!answer.lines.some((line) => FULL_RESTORE.test(line)), text);
    assert.notDeepEqual(JSON.parse(readFileSync(join(root, SUPPRESSIONS_PATH), 'utf8')), KEPT);
    assert.deepEqual(readFileSync(join(root, STATE_PATH)), record);
  }));
});

const PRUNE_FAILURES = SPAWN_FAILURES.map(([label, failure, cause]) => [label, (call) => {
  writeSuppressions(PRUNED)(call);
  return failure(call);
}, cause]);
const linkedProject = async (context, hidden) => {
  const { main, linked } = await linkedWorkTree(context, async (root) => {
    deploy(root);
    if (hidden) write(root, { path: '.git/info/exclude', body: `${DOCS_TREE}/\n` });
    await adopted(context, { root });
  });
  if (hidden) {
    for (const path of [WORKFLOW_STAMP, STATE_PATH, SUPPRESSIONS_PATH]) write(linked, { path, body: readFileSync(join(main, path), 'utf8') });
  }
  return linked;
};

describe("spec:kit-lint-adopt/S15 the prune runs --prune-suppressions then the gate run, answering pruned at a green gate and stopped with the red otherwise, the pruned file kept; over no record it answers not adopted and over a lost suppressions file the kit-lint.lost stop, running nothing; in a linked work tree it runs only where the suppressions file is excluded there and otherwise stops naming the main work tree's prune at landing", () => {
  it('runs the prune then the gate and answers pruned at a green gate', cell(async (refreshing, context) => {
    const { root } = await adopted(context);
    const record = readFileSync(join(root, STATE_PATH));
    const { answer, calls } = run(refreshing.applyPrune, root);
    assert.equal(answer.outcome, 'pruned');
    assert.equal(answer.code, 0);
    assert.deepEqual(eslintModes(calls), ['prune', 'gate']);
    assert.deepEqual(JSON.parse(readFileSync(join(root, SUPPRESSIONS_PATH), 'utf8')), PRUNED);
    assert.deepEqual(readFileSync(join(root, STATE_PATH)), record);
  }));

  for (const status of [1, 2]) {
    it(`answers stopped with the red gate at exit ${status} and keeps the pruned file`, cell(async (refreshing, context) => {
      const { root } = await adopted(context);
      const red = `src/one.js: red gate at exit ${status}`;
      const { answer, calls, text } = run(refreshing.applyPrune, root, { answers: { gate: () => spawnAnswer({ status, stdout: red, stderr: red }) } });
      assert.equal(answer.outcome, 'stopped');
      assert.equal(answer.code, 1);
      assert.ok(text.includes(red), text);
      assert.deepEqual(eslintModes(calls), ['prune', 'gate']);
      assert.deepEqual(JSON.parse(readFileSync(join(root, SUPPRESSIONS_PATH), 'utf8')), PRUNED);
    }));
  }

  for (const [label, failure, cause] of PRUNE_FAILURES) {
    it(`answers stopped when the prune run fails on ${label}, running no gate`, cell(async (refreshing, context) => {
      const { root } = await adopted(context);
      const { answer, calls, text } = run(refreshing.applyPrune, root, { answers: { prune: failure } });
      assert.equal(answer.outcome, 'stopped');
      assert.equal(answer.code, 1);
      assert.match(text, cause);
      assert.deepEqual(eslintModes(calls), ['prune']);
    }));
  }

  it('answers not adopted over no record, running nothing', cell(async (refreshing, context) => {
    const { root } = await adopted(context);
    rmSync(join(root, STATE_PATH));
    const before = snapshotTree(root);
    const { answer, calls } = run(refreshing.applyPrune, root);
    assert.equal(answer.outcome, 'not adopted');
    assert.equal(answer.code, 0);
    assert.deepEqual(eslintModes(calls), []);
    assert.deepEqual(snapshotTree(root), before);
  }));

  it('stops with kit-lint.lost over a lost suppressions file, running nothing', cell(async (refreshing, context) => {
    const { root } = await adopted(context);
    rmSync(join(root, SUPPRESSIONS_PATH));
    const before = snapshotTree(root);
    const { answer, calls, text } = run(refreshing.applyPrune, root);
    assert.equal(answer.outcome, 'stopped');
    assert.equal(answer.code, 1);
    assert.match(text, /kit-lint\.lost/);
    assert.deepEqual(eslintModes(calls), []);
    assert.deepEqual(snapshotTree(root), before);
  }));

  it('linked work tree fixture: a visible deployment stops naming the main work tree\'s prune at landing, running nothing', cell(async (refreshing, context) => {
    const linked = await linkedProject(context, false);
    const suppressions = readFileSync(join(linked, SUPPRESSIONS_PATH));
    const { answer, calls, text } = run(refreshing.applyPrune, linked);
    assert.equal(answer.outcome, 'stopped');
    assert.equal(answer.code, 1);
    assert.match(text, /main work tree/i);
    assert.match(text, /land/i);
    assert.ok(text.includes(PRUNE), text);
    assert.deepEqual(eslintModes(calls), []);
    assert.deepEqual(readFileSync(join(linked, SUPPRESSIONS_PATH)), suppressions);
  }));

  it('linked work tree fixture: a failed check of whether the suppressions file is excluded stops naming it, running nothing', cell(async (refreshing, context) => {
    const linked = await linkedProject(context, true);
    const gitSpawn = (file, args, options) => {
      if (args[0] === 'check-ignore') throw Object.assign(new Error('spawn git EAGAIN'), { code: 'EAGAIN' });
      return spawnSync(file, args, options);
    };
    const before = snapshotTree(linked);
    const { answer, calls, text } = run(refreshing.applyPrune, linked, { deps: { gitSpawn } });
    assert.equal(answer.outcome, 'stopped');
    assert.equal(answer.code, 1);
    assert.match(text, /check-ignore.*EAGAIN/);
    assert.deepEqual(eslintModes(calls), []);
    assert.deepEqual(snapshotTree(linked), before);
  }));

  it('linked work tree fixture: a hidden deployment prunes its own excluded copy', cell(async (refreshing, context) => {
    const linked = await linkedProject(context, true);
    const { answer, calls } = run(refreshing.applyPrune, linked);
    assert.equal(answer.outcome, 'pruned');
    assert.equal(answer.code, 0);
    assert.deepEqual(eslintModes(calls), ['prune', 'gate']);
    assert.deepEqual(JSON.parse(readFileSync(join(linked, SUPPRESSIONS_PATH), 'utf8')), PRUNED);
  }));
});
