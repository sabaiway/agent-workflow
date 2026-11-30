import assert from 'node:assert/strict';
import { spawnSync as runProcess } from 'node:child_process';
import { appendFileSync, existsSync, lstatSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { execCmdFor, TRUST_CHAIN_DISCLOSURE } from '../gates-init.mjs';
import { hermeticGitEnv } from '../git-env.mjs';
import { makeFixtureRepo } from '../../../scripts/testing/fixture-repo.mjs';
import { DOCS_TREE, GATES, KIT_FOLDER, PACKAGE_JSON, WORKFLOW_STAMP } from '../../references/scripts/shared/index.mjs';
import {
  DIRECTIVE, FULL_RESTORE, GATE_BODY, PARSE_ERROR, SPAWN_FAILURES, STATE_PATH, SUPPRESSIONS_PATH, allScopePins, assertNoDeclaration, bunLockfile,
  commandLine, declaredNotInstalled, dependenciesWithoutModules, deploy, eslintMessage, eslintModeOf, eslintModes, eslintResult, eslintSpawn,
  failing, fsError, gitRunner, installFixtures, linkModules, named, newRoot, npmInstallLine, realEslintSpawn, recordOf, runFiles, snapshotTree, spawnAnswer,
  withModule, write, writeInstalled, writeSuppressions,
} from './project-harness.test.mjs';

const cell = withModule('adopt.mjs');
const APPLY = '--apply';
const SOURCE = 'src/one.js';
const BAD = 'src/bad.js';
const FILES = runFiles([SOURCE]);
const VIOLATIONS = 'var a = 1;\nvar b = a;\nexport const c = b;\n';
const PRODUCER = { id: 'suite', title: 'Suite', cmd: 'node scripts/agent-workflow/run.mjs unit-tests' };
const COVERAGE = { id: 'coverage-check', title: 'Coverage', cmd: `node "${resolve(import.meta.dirname, '../coverage-check.mjs')}" --check` };
const countAnswer = (call) => spawnAnswer({ status: 1, stdout: JSON.stringify([
  eslintResult({ root: call.options.cwd, path: SOURCE, messages: [eslintMessage('no-var'), eslintMessage('no-var'), eslintMessage(null, { severity: 1, message: DIRECTIVE })], ids: ['no-var'] }),
  eslintResult({ root: call.options.cwd, path: BAD, messages: [eslintMessage(null, { fatal: true, message: PARSE_ERROR })] }),
]) });
const parsedAnswer = (call) => spawnAnswer({ status: 1, stdout: JSON.stringify([
  eslintResult({ root: call.options.cwd, path: SOURCE, messages: [eslintMessage('no-var'), eslintMessage('no-var')], ids: ['no-var'] }),
]) });
const ready = (context, { gates, installed = true } = {}) => {
  const root = deploy(newRoot(context));
  if (installed) installFixtures(root);
  write(root, { path: SOURCE, body: VIOLATIONS });
  if (gates) write(root, { path: GATES, body: { gates } });
  return root;
};
const runFlow = (flow, root, { files = FILES, answers = { count: parsedAnswer }, deps = {} } = {}) => {
  const { calls, spawnSync } = eslintSpawn(answers);
  const answer = flow({ root, deps: { spawnSync, readProjectRunFiles: () => files, ...deps } });
  return { answer, calls, text: answer.lines.join('\n') };
};
const nextMajor = ({ version }) => `${Number(version.split('.')[0]) + 1}.0.0`;

describe("spec:kit-lint-adopt/S10 the adopt's preview writes nothing; where a needed pin is missing and not declared it prints the install line before the apply line with the packages, the tracked changes, the network and that those changes stay; it names the guarantee, its commit-guard condition with whether the guard is armed here, its two limits, the inline-disables note, the uncommitted run files and the left-out tracked files; it prints the count per id only when every needed pin stands installed and otherwise the sentence that the apply prints it before the suppressions are recorded; it names each unmet precondition with the rules not yet applied here and why and exits 1; and it ends with the exact --apply line and exit 0", () => {
  for (const installed of [false, true]) {
    it(`writes nothing and runs no writing step (every needed pin installed: ${installed})`, cell(async (adoption, context) => {
      const root = ready(context, { installed });
      const before = snapshotTree(root);
      const { answer, calls, text } = runFlow(adoption.previewAdopt, root);
      assert.equal(answer.code, 0, text);
      assert.deepEqual(snapshotTree(root), before);
      assert.deepEqual(eslintModes(calls), installed ? ['count'] : []);
    }));
  }

  it('prints the install line before the apply line with its tracked changes, its network and that they stay', cell(async (adoption, context) => {
    const root = ready(context, { installed: false });
    const { answer, text } = runFlow(adoption.previewAdopt, root);
    const install = answer.lines.findIndex((line) => line.includes(npmInstallLine(allScopePins())));
    const apply = answer.lines.findIndex((line) => line.includes(commandLine([APPLY], root)));
    assert.ok(install >= 0, text);
    assert.ok(apply > install, text);
    for (const pattern of [/package\.json/, /lockfile/i, /network|registry/i, /stay/i]) assert.match(text, pattern);
  }));

  it('names the guarantee, the guard, both limits, the inline-disables note, the three places and both file lists', cell(async (adoption, context) => {
    const root = ready(context, { installed: false });
    const files = runFiles([SOURCE, 'src/new.js'], { tracked: [SOURCE, 'vendor/lib.js'], uncommitted: ['src/new.js'] });
    for (const path of ['src/new.js', 'vendor/lib.js']) write(root, { path, body: VIOLATIONS });
    const { text } = runFlow(adoption.previewAdopt, root, { files });
    for (const pattern of [/commit guard/i, /commit-guard/, /armed/i, /suppress/i, /diff review/i, /hidden deployment/i, /host without the kit/i, /inline/i, /disable/i]) {
      assert.match(text, pattern);
    }
    for (const named of ['src/new.js', 'vendor/lib.js', SUPPRESSIONS_PATH, STATE_PATH, GATES]) assert.ok(text.includes(named), named);
  }));

  it('prints the count per id, the files that do not parse and the directives without effect when every needed pin is installed', cell(async (adoption, context) => {
    const root = ready(context);
    write(root, { path: BAD, body: 'const = ;' });
    const { answer, text } = runFlow(adoption.previewAdopt, root, { files: runFiles([BAD, SOURCE]), answers: { count: countAnswer } });
    assert.equal(answer.code, 0, text);
    assert.ok(answer.lines.some((line) => line.includes('no-var') && /\b2\b/.test(line)), text);
    assert.ok(answer.lines.some((line) => line.includes('bad.js')), text);
    assert.ok(answer.lines.some((line) => /directive/i.test(line) && /\b1\b/.test(line)), text);
  }));

  it('defers the counts to the apply while a needed pin is not installed', cell(async (adoption, context) => {
    const root = ready(context, { installed: false });
    const { answer, calls, text } = runFlow(adoption.previewAdopt, root);
    assert.deepEqual(eslintModes(calls), []);
    assert.ok(answer.lines.some((line) => /apply/i.test(line) && /count/i.test(line) && /before/i.test(line)), text);
  }));

  it('names each unmet precondition, the rules not yet applied here and why, and exits 1 with no apply line', cell(async (adoption, context) => {
    const root = ready(context);
    write(root, { path: WORKFLOW_STAMP, body: '0.0.0\n' });
    write(root, { path: STATE_PATH, body: { schema: 1, checked: {} } });
    const { answer, calls, text } = runFlow(adoption.previewAdopt, root);
    assertNoDeclaration(answer);
    assert.match(text, /workflow-version|stamp/i);
    assert.ok(text.includes(STATE_PATH), text);
    assert.ok(!text.includes(commandLine([APPLY], root)), text);
    assert.deepEqual(eslintModes(calls), []);
  }));

  it('ends with the exact --apply line at exit 0', cell(async (adoption, context) => {
    const root = ready(context);
    const { answer, text } = runFlow(adoption.previewAdopt, root);
    assert.equal(answer.code, 0, text);
    assert.ok(answer.lines.at(-1).includes(commandLine([APPLY], root)), text);
  }));

  it('prints the trust-chain disclosure of the gate declaration before the apply line', cell(async (adoption, context) => {
    const root = ready(context);
    const { answer, text } = runFlow(adoption.previewAdopt, root);
    const disclosureAt = answer.lines.indexOf(TRUST_CHAIN_DISCLOSURE);
    assert.ok(disclosureAt >= 0 && disclosureAt < answer.lines.length - 1, text);
  }));
});

const OWN_CONFIG = "export default [{ rules: { 'no-var': 'warn' } }];\n";
const REAL_FILES = { 'eslint.config.mjs': OWN_CONFIG, [SOURCE]: VIOLATIONS, 'src/three.ts': 'export const typed: number = 1;\n', 'src/two.mjs': 'export const value = 1;\n' };
const REAL_RUN = runFiles(Object.keys(REAL_FILES).sort());
const realProject = (context, gates) => {
  const root = deploy(newRoot(context));
  linkModules(root);
  for (const [path, body] of Object.entries(REAL_FILES)) write(root, { path, body });
  write(root, { path: GATES, body: { gates } });
  return root;
};
const realAdopt = ({ applyAdopt }, root) => {
  const { calls, spawnSync } = realEslintSpawn();
  const answer = applyAdopt({ root, deps: { spawnSync, readProjectRunFiles: () => REAL_RUN } });
  return { answer, calls, text: answer.lines.join('\n') };
};
const composedEntry = async () => {
  const { KIT_LINT_TITLE } = await import('./gate.mjs');
  return { id: 'kit-lint', title: KIT_LINT_TITLE, cmd: execCmdFor('npm', GATE_BODY).cmd };
};

describe("spec:kit-lint-adopt/S11 the adopt's yes over a temp project with this repository's node_modules linked: the count printed, --suppress-all once, the plain gate run at exit 0, the contradiction list, the record written with checked, kit-lint declared last before a trailing coverage checker, an equal entry already declared left as it stands, and an empty typed layer and the commit guard's state each named; a needed pin missing stops naming the line, nothing written", () => {
  it('counts, suppresses once, passes the gate, lists the contradiction, records and declares kit-lint before the trailing checker', cell(async (adoption, context) => {
    const root = realProject(context, [PRODUCER, COVERAGE]);
    const { answer, calls, text } = realAdopt(adoption, root);
    assert.equal(answer.code, 0, text);
    assert.deepEqual(eslintModes(calls).filter((mode) => mode !== 'print-config'), ['count', 'suppress-all', 'gate']);
    assert.equal(calls.find((call) => eslintModeOf(call) === 'gate').result.status, 0);
    assert.ok(answer.lines.some((line) => line.includes('no-var') && /\b2\b/.test(line) && !/your config sets/i.test(line)), text);
    assert.ok(answer.lines.some((line) => /your config sets/i.test(line) && line.includes('no-var')), text);
    assert.deepEqual(JSON.parse(readFileSync(join(root, STATE_PATH), 'utf8')), await recordOf({ root, files: REAL_RUN }));
    assert.ok(existsSync(join(root, SUPPRESSIONS_PATH)));
    const declared = JSON.parse(readFileSync(join(root, GATES), 'utf8')).gates;
    assert.deepEqual(declared.map(({ id }) => id), ['suite', 'kit-lint', 'coverage-check']);
    assert.deepEqual(declared[1], await composedEntry());
    assert.ok(text.includes(TRUST_CHAIN_DISCLOSURE), text);
    assert.ok(answer.lines.some((line) => /typed/i.test(line) && /tsconfig/i.test(line)), text);
    assert.match(text, /commit-guard/);
  }));

  it('leaves an equal kit-lint entry already declared as it stands', cell(async (adoption, context) => {
    const root = realProject(context, [await composedEntry()]);
    const declaration = readFileSync(join(root, GATES));
    const { answer, text } = realAdopt(adoption, root);
    assert.equal(answer.code, 0, text);
    assert.deepEqual(readFileSync(join(root, GATES)), declaration);
    assert.ok(existsSync(join(root, STATE_PATH)));
  }));

  it('names the declared gate command as an optional CI step in a visible deployment only, and says so where its check fails', cell(async (adoption, context) => {
    const root = ready(context, { gates: [PRODUCER] });
    makeFixtureRepo(gitRunner(root), root, ['-q']);
    const env = hermeticGitEnv(process.env, root);
    const ciLines = (text) => text.split('\n').filter((line) => line.startsWith('optional CI step'));
    const unadopt = () => {
      rmSync(join(root, STATE_PATH));
      rmSync(join(root, SUPPRESSIONS_PATH));
      write(root, { path: GATES, body: { gates: [PRODUCER] } });
    };
    const visible = runFlow(adoption.applyAdopt, root, { deps: { env } });
    assert.equal(visible.answer.code, 0, visible.text);
    const declared = JSON.parse(readFileSync(join(root, GATES), 'utf8')).gates.find(({ id }) => id === 'kit-lint').cmd;
    assert.equal(ciLines(visible.text).length, 1, visible.text);
    assert.match(ciLines(visible.text)[0], /visible deployment/);
    assert.ok(ciLines(visible.text)[0].endsWith(`: ${declared}`), visible.text);
    unadopt();
    write(root, { path: '.git/info/exclude', body: `/${DOCS_TREE}/\n` });
    const hidden = runFlow(adoption.applyAdopt, root, { deps: { env } });
    assert.equal(hidden.answer.code, 0, hidden.text);
    assert.deepEqual(ciLines(hidden.text), []);
    unadopt();
    const gitSpawn = (file, args, options) => {
      if (args[0] === 'check-ignore') throw Object.assign(new Error('spawn git EAGAIN'), { code: 'EAGAIN' });
      return runProcess(file, args, options);
    };
    const failed = runFlow(adoption.applyAdopt, root, { deps: { env, gitSpawn } });
    assert.equal(failed.answer.code, 0, failed.text);
    assert.match(failed.text, /optional CI step: whether this deployment is visible could not be read.*EAGAIN/);
  }));

  it('names the commit guard state as unreadable where its hooks path cannot be read', cell(async (adoption, context) => {
    const root = ready(context);
    const gitHooksPath = () => { throw new Error('hooks path unreadable'); };
    const { answer, text } = runFlow(adoption.previewAdopt, root, { deps: { gitHooksPath } });
    assert.equal(answer.code, 0, text);
    assert.match(text, /commit guard: whether it is armed here could not be read \(hooks path unreadable\)/);
  }));

  it('stops naming the install line while a needed pin is missing, nothing written', cell(async (adoption, context) => {
    const root = ready(context, { installed: false });
    const before = snapshotTree(root);
    const { answer, calls, text } = runFlow(adoption.applyAdopt, root);
    assert.equal(answer.code, 1, text);
    assert.ok(text.includes(npmInstallLine(allScopePins())), text);
    assert.deepEqual(eslintModes(calls), []);
    assert.deepEqual(snapshotTree(root), before);
  }));
});

const outsidePin = (root) => {
  const pin = allScopePins()[0];
  writeInstalled(root, { name: pin.name, version: nextMajor(pin) });
  return [new RegExp(pin.name), new RegExp(nextMajor(pin).replaceAll('.', '\\.'))];
};
const PRECONDITIONS = [
  ['no package.json', named([/package\.json/], (root) => rmSync(join(root, PACKAGE_JSON)))],
  ['an empty run file set over tracked JS files', named([/ignores/i]), runFiles([], { tracked: [SOURCE] })],
  ['a stopped layout (a bun lockfile)', bunLockfile],
  ['a stopped layout (a root .pnp.cjs)', named([/pnp|plug/i], (root) => write(root, { path: '.pnp.cjs', body: '' }))],
  ['an outside needed pin', outsidePin],
  ['a declared pin not installed', declaredNotInstalled],
  ['dependencies declared with no node_modules standing', dependenciesWithoutModules],
  ['an unreadable gate declaration', named([/gates\.json/], (root) => write(root, { path: GATES, body: '{' }))],
  ['a differing kit-lint entry', named([/kit-lint/], (root) => write(root, { path: GATES, body: { gates: [{ id: 'kit-lint', title: 'Lint', cmd: 'npm run lint' }] } }))],
  ['a merged declaration the validators refuse', named([/coverage-check|producer/i], (root) => write(root, { path: GATES, body: { gates: [COVERAGE] } }))],
  ['an equal kit-lint entry in a declaration the validators refuse', named([/coverage-check|producer/i], (root) => write(root, { path: GATES, body: {
    gates: [{ id: 'kit-lint', title: 'Kit lint', cmd: execCmdFor('npm', GATE_BODY).cmd }, COVERAGE] } }))],
  ['a stamp behind the head', named([/workflow-version|stamp/i], (root) => write(root, { path: WORKFLOW_STAMP, body: '0.0.0\n' }))],
  ['a kit lint file that differs from the mirror', named([/rules-table\.mjs/, /upgrade/i], (root) => appendFileSync(join(root, KIT_FOLDER, 'kit-lint/rules-table.mjs'), '\n'))],
  ['a kit lint file that is absent', named([/no-let\.mjs/], (root) => rmSync(join(root, KIT_FOLDER, 'lint-plugin/no-let.mjs')))],
  ['a suppressions file standing', named([/kit-lint-suppressions\.json/], (root) => write(root, { path: SUPPRESSIONS_PATH, body: {} }))],
  ['a link standing at the suppressions path (O_NOFOLLOW)', named([/kit-lint-suppressions\.json/], (root) => symlinkSync('absent-target', join(root, SUPPRESSIONS_PATH)))],
  ['a FIFO standing at the suppressions path (O_NONBLOCK)', named([/kit-lint-suppressions\.json/], (root) => {
    assert.equal(runProcess('mkfifo', [join(root, SUPPRESSIONS_PATH)]).status, 0);
  })],
  ['a record standing', named([/kit-lint-state\.json/], (root) => write(root, { path: STATE_PATH, body: { schema: 1, checked: {} } }))],
];

describe("spec:kit-lint-adopt/S12 each precondition of part adopt stops the apply before any write, each named: no package.json, an empty run file set over tracked JS files, an unverified package-manager family or a stopped layout, an outside needed pin, a declared pin not installed, dependencies declared with no node_modules standing, an unreadable gate declaration, a differing kit-lint entry, a merged declaration the validators refuse, a stamp behind the head, the kit's lint files not placed as the kit's mirror holds them, a suppressions file or a record already standing", () => {
  it('stops before any write naming a record path that cannot be read', cell(async (adoption, context) => {
    const root = ready(context);
    const before = snapshotTree(root);
    const lstat = (path, ...rest) => {
      if (path === join(root, STATE_PATH)) throw fsError('EACCES');
      return lstatSync(path, ...rest);
    };
    const { answer, calls, text } = runFlow(adoption.applyAdopt, root, { deps: { lstat } });
    assertNoDeclaration(answer);
    assert.ok(text.includes(STATE_PATH) && text.includes('cannot be read (EACCES)'), text);
    assert.deepEqual(eslintModes(calls), []);
    assert.deepEqual(snapshotTree(root), before);
  }));

  for (const [label, setUp, files = FILES] of PRECONDITIONS) {
    it(`stops on ${label} before any write`, { timeout: 20000 }, cell(async (adoption, context) => {
      const root = ready(context);
      const patterns = setUp(root);
      const before = snapshotTree(root);
      const { answer, calls, text } = runFlow(adoption.applyAdopt, root, { files });
      assertNoDeclaration(answer);
      for (const pattern of patterns) assert.match(text, pattern);
      assert.deepEqual(eslintModes(calls), []);
      assert.deepEqual(snapshotTree(root), before);
    }));
  }
});

const partial = (failure) => (call) => {
  writeSuppressions({ [SOURCE]: { 'no-var': { count: 1 } } })(call);
  return failure(call);
};
const STEP_FAILURES = [
  ...SPAWN_FAILURES.map(([label, failure, cause]) => ['count', label, failure, cause]),
  ['count', 'empty stdout at exit 0', () => spawnAnswer({ stdout: '' }), /JSON|output/i],
  ['count', 'exit 2', () => spawnAnswer({ status: 2, stdout: '[]' }), /2/],
  ...SPAWN_FAILURES.map(([label, failure, cause]) => ['suppress-all', label, partial(failure), cause]),
  ...[...SPAWN_FAILURES, ['exit 1', () => spawnAnswer({ status: 1 }), /1/], ['exit 2', () => spawnAnswer({ status: 2 }), /2/]]
    .map(([label, failure, cause]) => ['gate', label, failure, cause]),
];
const WRITE_FAILURES = [
  ['the record\'s exclusive temporary file is refused (wx, EEXIST)', { writeFile: [STATE_PATH] }, 'EEXIST'],
  ['the record\'s rename is refused', { rename: [STATE_PATH] }, 'EACCES'],
  ['the fill\'s rename of the declaration is refused', { rename: [GATES] }, 'EPERM'],
];

describe("spec:kit-lint-adopt/S13 a failure at each step after the first write restores the original bytes or absence of the suppressions file, the record and the gate declaration, each failed restore reported on its own line and no full-restore claim after one; a file that does not parse stops the apply, listed, naming the settings' ignores, nothing declared", () => {
  for (const [step, label, failure, cause] of STEP_FAILURES) {
    it(`restores every artifact when the ${step} run fails on ${label}`, cell(async (adoption, context) => {
      const root = ready(context, { gates: [PRODUCER] });
      const before = snapshotTree(root);
      const { answer, calls, text } = runFlow(adoption.applyAdopt, root, { answers: { count: parsedAnswer, [step]: failure } });
      assert.equal(answer.code, 1, text);
      assert.ok(eslintModes(calls).includes(step), text);
      assert.ok(text.includes(step), text);
      assert.match(text, cause);
      assert.equal(eslintModes(calls).includes('suppress-all'), step !== 'count');
      assert.deepEqual(snapshotTree(root), before);
    }));
  }

  for (const [label, targets, code] of WRITE_FAILURES) {
    it(`restores every artifact when ${label}`, cell(async (adoption, context) => {
      const root = ready(context, { gates: [PRODUCER] });
      const before = snapshotTree(root);
      const { hits, deps } = failing(root, targets, code);
      const { answer, calls, text } = runFlow(adoption.applyAdopt, root, { deps });
      assert.equal(answer.code, 1, text);
      assert.ok(hits.length > 0, text);
      assert.match(text, new RegExp(code));
      assert.deepEqual(eslintModes(calls), ['count', 'suppress-all', 'gate']);
      assert.deepEqual(snapshotTree(root), before);
    }));
  }

  it('prints the red gate run\'s violations when the gate run fails', cell(async (adoption, context) => {
    const root = ready(context, { gates: [PRODUCER] });
    const violation = `${SOURCE}\n  1:1  error  Unexpected var  no-var`;
    const { answer, text } = runFlow(adoption.applyAdopt, root, { answers: { count: parsedAnswer, gate: () => spawnAnswer({ status: 1, stdout: violation }) } });
    assert.equal(answer.code, 1, text);
    assert.ok(answer.lines.some((line) => line.includes('Unexpected var')), text);
  }));

  it('stops at the keep step, running and writing nothing, when the declaration cannot be read after the preconditions', cell(async (adoption, context) => {
    const root = ready(context, { gates: [PRODUCER] });
    const before = snapshotTree(root);
    const reads = [];
    const readFile = (path, ...rest) => {
      if (path === join(root, GATES) && reads.push(path) === 2) throw fsError('EIO');
      return readFileSync(path, ...rest);
    };
    const { answer, calls, text } = runFlow(adoption.applyAdopt, root, { deps: { readFile } });
    assert.equal(answer.code, 1, text);
    assert.match(text, /step keep failed: .*EIO/);
    assert.deepEqual(eslintModes(calls), []);
    assert.deepEqual(snapshotTree(root), before);
  }));

  it('restores every artifact when a read of the declaration fails once --suppress-all has run', cell(async (adoption, context) => {
    const root = ready(context, { gates: [PRODUCER] });
    const before = snapshotTree(root);
    const { calls, spawnSync } = eslintSpawn({ count: parsedAnswer });
    const readFile = (path, ...rest) => {
      if (path === join(root, GATES) && eslintModes(calls).includes('suppress-all')) throw fsError('EIO');
      return readFileSync(path, ...rest);
    };
    const answer = adoption.applyAdopt({ root, deps: { spawnSync, readProjectRunFiles: () => FILES, readFile } });
    const text = answer.lines.join('\n');
    assert.equal(answer.code, 1, text);
    assert.match(text, /EIO/);
    assert.deepEqual(snapshotTree(root), before);
  }));

  it('reports a failed restore of the suppressions file on its own line and claims no full restore', cell(async (adoption, context) => {
    const root = ready(context, { gates: [PRODUCER] });
    const { hits, deps } = failing(root, { rm: [SUPPRESSIONS_PATH] }, 'EPERM');
    const { answer, text } = runFlow(adoption.applyAdopt, root, { answers: { count: parsedAnswer, gate: () => spawnAnswer({ status: 1 }) }, deps });
    assert.equal(answer.code, 1, text);
    assert.ok(hits.length > 0, text);
    assert.ok(answer.lines.some((line) => line.includes(SUPPRESSIONS_PATH) && /restor/i.test(line)), text);
    assert.ok(!answer.lines.some((line) => FULL_RESTORE.test(line)), text);
    assert.ok(existsSync(join(root, SUPPRESSIONS_PATH)));
    assert.equal(existsSync(join(root, STATE_PATH)), false);
  }));

  it('reports each of two failed restores on its own line after the fill is refused', cell(async (adoption, context) => {
    const root = ready(context, { gates: [PRODUCER] });
    const declaration = readFileSync(join(root, GATES));
    const { deps } = failing(root, { rename: [GATES], rm: [SUPPRESSIONS_PATH, STATE_PATH] }, 'EPERM');
    const { answer, text } = runFlow(adoption.applyAdopt, root, { deps });
    assert.equal(answer.code, 1, text);
    const lineOf = (path) => answer.lines.findIndex((line) => line.includes(path) && /restor/i.test(line));
    assert.ok(lineOf(SUPPRESSIONS_PATH) >= 0 && lineOf(STATE_PATH) >= 0, text);
    assert.notEqual(lineOf(SUPPRESSIONS_PATH), lineOf(STATE_PATH));
    assert.ok(!answer.lines.some((line) => FULL_RESTORE.test(line)), text);
    assert.deepEqual(readFileSync(join(root, GATES)), declaration);
  }));

  it('stops on a file that does not parse, lists it, names the settings ignores and declares nothing', cell(async (adoption, context) => {
    const root = ready(context, { gates: [PRODUCER] });
    write(root, { path: BAD, body: 'const = ;' });
    const before = snapshotTree(root);
    const { answer, calls, text } = runFlow(adoption.applyAdopt, root, { files: runFiles([BAD, SOURCE]), answers: { count: countAnswer } });
    assert.equal(answer.code, 1, text);
    assert.ok(answer.lines.some((line) => line.includes('bad.js')), text);
    assert.match(text, /ignores/i);
    assert.deepEqual(eslintModes(calls), ['count']);
    assert.deepEqual(snapshotTree(root), before);
  }));
});
