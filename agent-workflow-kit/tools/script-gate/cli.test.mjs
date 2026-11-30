import assert from 'node:assert/strict';
import { existsSync, lstatSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { GATES, PACKAGE_JSON, WORKFLOW_STAMP } from '../../references/scripts/shared/index.mjs';
import { TRUST_CHAIN_DISCLOSURE } from '../gates-init.mjs';
import { shellQuoteArg } from '../review-state.mjs';
import { escapeForLine } from '../source-size-refusal.mjs';
import { deploy, newRoot, npmEntry, snapshotTree, write } from './project-harness.test.mjs';

const cliPath = join(import.meta.dirname, 'cli.mjs');
const CWD = '--cwd';
const DECLARE = '--declare';
const APPLY = '--apply';
const HELP = '--help';
const emptyDeclaration = { gates: [] };
const lintManifest = { scripts: { lint: 'eslint .' } };
const coverageChecker = {
  id: 'coverage-check', title: 'Coverage checker',
  cmd: `node "${join(import.meta.dirname, '../coverage-check.mjs')}" --check`,
};
const coverageProducer = { id: 'suite', title: 'Project tests', cmd: 'npm run test', lcovProducer: true };
const existingGate = { id: 'build', title: 'Build', cmd: 'npm run build' };

const declarationsFor = (names) => names.flatMap((name) => [DECLARE, name]);
const argvFor = (root, names) => [CWD, root, ...declarationsFor(names)];
const commandLine = (root, names) => [
  'node', shellQuoteArg(cliPath), ...argvFor(shellQuoteArg(root), names.map(shellQuoteArg)), APPLY,
].join(' ');

const runMain = (main, { argv, deps = {} }) => {
  const lines = [];
  const errors = [];
  const previousExitCode = process.exitCode;
  const code = main(argv, { ...deps, log: (line) => lines.push(String(line)), error: (line) => errors.push(String(line)) });
  assert.equal(process.exitCode, previousExitCode);
  return { code, lines, errors };
};

const recordReads = () => {
  const reads = [];
  const methods = { readFile: readFileSync, lstat: lstatSync, stat: statSync, exists: existsSync, readdir: readdirSync };
  const deps = Object.fromEntries(Object.entries(methods).map(([name, read]) => [name, (path, options) => {
    reads.push([name, path]);
    return read(path, options);
  }]));
  return { reads, deps };
};

const lintProject = (context) => deploy(context, { manifest: lintManifest, declaration: emptyDeclaration });

const assertEntryPrinted = (lines, name) => {
  const entryLine = JSON.stringify(npmEntry(name));
  assert.equal(lines.filter((line) => line === entryLine).length, 1, lines.join('\n'));
};

describe('spec:script-gate/S5 the command line: --help alone exits 0 reading nothing; an unknown argument, a flag with no value, a missing or repeated --cwd, no --declare, --apply twice, --help beside another argument and a --cwd naming no directory each exit 2 before the project is read; a name given twice is selected once; main returns without exiting; a project that is not a deployment and each of no-manifest, no-declaration and stopped stop at exit 1', () => {
  it('returns help with no reads and no process exit or exitCode change', async (context) => {
    const { main } = await import('./cli.mjs');
    const { reads, deps } = recordReads();
    const exit = context.mock.method(process, 'exit', () => assert.fail('main must return'));
    const previousExitCode = process.exitCode;
    const run = runMain(main, { argv: [HELP], deps });
    assert.equal(run.code, 0);
    assert.match(run.lines.join('\n'), /usage/i);
    for (const flag of [CWD, DECLARE, APPLY]) assert.ok(run.lines.join('\n').includes(flag), flag);
    assert.deepEqual(reads, []);
    assert.equal(exit.mock.callCount(), 0);
    assert.equal(process.exitCode, previousExitCode);
  });

  it('rejects every usage error before reading project inputs', async (context) => {
    const { main } = await import('./cli.mjs');
    const root = lintProject(context);
    const missing = join(root, 'absent');
    const manifest = join(root, PACKAGE_JSON);
    const valid = argvFor(root, ['lint']);
    const cases = [
      ['unknown argument', [...valid, '--unknown']],
      ['cwd without value', [DECLARE, 'lint', CWD]],
      ['declare without value', [CWD, root, DECLARE]],
      ['flag in place of cwd value', [CWD, DECLARE, 'lint']],
      ['flag in place of declare value', [CWD, root, DECLARE, APPLY]],
      ['missing cwd', [DECLARE, 'lint']],
      ['repeated cwd', [...valid, CWD, root]],
      ['missing declare', [CWD, root]],
      ['no arguments', []],
      ['repeated apply', [...valid, APPLY, APPLY]],
      ['help with another argument', [...valid, HELP]],
      ['repeated help', [HELP, HELP]],
      ['missing directory', argvFor(missing, ['lint']), missing],
      ['regular file instead of directory', argvFor(manifest, ['lint']), manifest],
    ];
    for (const [label, argv, cwdTarget = root] of cases) {
      const { reads, deps } = recordReads();
      const run = runMain(main, { argv, deps });
      assert.equal(run.code, 2, label);
      assert.ok(reads.every(([method, path]) => ['lstat', 'stat', 'exists'].includes(method) && path === cwdTarget), JSON.stringify([label, reads]));
      assert.match(run.errors.join('\n'), /usage/i);
    }
  });

  it('selects the same declared name once and returns rather than exiting', async (context) => {
    const { main } = await import('./cli.mjs');
    const root = lintProject(context);
    const exit = context.mock.method(process, 'exit', () => assert.fail('main must return'));
    const previousExitCode = process.exitCode;
    const run = runMain(main, { argv: argvFor(root, ['lint', 'lint']) });
    assert.equal(run.code, 0);
    assertEntryPrinted(run.lines, 'lint');
    assert.equal(exit.mock.callCount(), 0);
    assert.equal(process.exitCode, previousExitCode);
  });

  it('stops on a non-deployment and each unsuccessful read outcome naming the cause', async (context) => {
    const { main } = await import('./cli.mjs');
    const bare = newRoot(context);
    write(bare, { path: PACKAGE_JSON, body: lintManifest });
    const cases = [
      [bare, /docs\/ai|deployment/i, /no|absent|missing|not/i],
      [deploy(context, { declaration: emptyDeclaration }), /package\.json/i, /no|absent|missing|not/i],
      [deploy(context, { manifest: lintManifest }), /docs\/ai\/gates\.json/i, /no|absent|missing|not/i],
      [deploy(context, { manifest: lintManifest, declaration: '{' }), /docs\/ai\/gates\.json/i, /malformed|JSON|parse/i],
    ];
    for (const [root, file, cause] of cases) {
      const { reads, deps } = recordReads();
      const before = snapshotTree(root);
      const run = runMain(main, { argv: argvFor(root, ['lint']), deps });
      assert.equal(run.code, 1);
      assert.match(run.errors.join('\n'), file);
      assert.match(run.errors.join('\n'), cause);
      assert.deepEqual(snapshotTree(root), before);
      if (root === bare) assert.ok(!reads.some(([, path]) => [join(root, PACKAGE_JSON), join(root, GATES)].includes(path)));
    }
  });
});

const escapeByte = String.fromCharCode(27);
const newlineBody = ['eslint .', 'eslint src'].join('\n');
const escapeBody = `tsc --noEmit ${escapeByte}example`;
const previewScripts = {
  lint: newlineBody, prelint: `prepare ${escapeByte}lint`, postlint: 'finish lint',
  types: escapeBody, pretypes: 'prepare types', posttypes: ['finish types', 'report'].join('\n'),
  'type-check:ci': 'tsc -p tsconfig.json --noEmit',
};

const assertDisclosures = (lines) => {
  const runByName = lines.find((line) => /by (?:its )?name/i.test(line));
  assert.ok(runByName, 'names the run-by-name contract');
  for (const fact of [/current body/i, /\bpre\b/i, /\bpost\b/i, /later|edit|chang/i, /gate/i]) assert.match(runByName, fact);
  assert.match(runByName, /(?:later|edit).*chang|chang.*(?:later|edit)/i);
  const commitGuard = lines.find((line) => /commit guard/i.test(line));
  assert.ok(commitGuard, 'names the commit guard');
  assert.match(commitGuard, /armed/i);
  assert.match(commitGuard, /fail.*commit|commit.*fail/i);
  assert.match(commitGuard, /gate matrix/i);
  assert.ok(lines.includes(TRUST_CHAIN_DISCLOSURE));
};

describe('spec:script-gate/S6 the preview writes nothing and prints each named entry\'s JSON line, its body and its pre and post bodies through escapeForLine (a body holding a newline or an escape byte printed escaped), the run-by-name sentence, the commit-guard sentence, the disclosure and the exact --apply line with every argument through shellQuoteArg; a preview naming a subset of the offered scripts prints an --apply line naming that subset alone; a --declare naming a gated or a non-qualifying script is usage at exit 2, nothing written, naming every offered script', () => {
  it('prints paste-ready entries, escaped bodies and disclosures and the exact apply line in argument order', async (context) => {
    const { main } = await import('./cli.mjs');
    const root = deploy(context, { manifest: { scripts: previewScripts }, declaration: emptyDeclaration });
    const before = snapshotTree(root);
    const names = ['types', 'lint', 'type-check:ci'];
    const argv = argvFor(root, names);
    const forbidden = context.mock.fn(() => assert.fail('preview must not write or spawn'));
    const deps = Object.fromEntries(['writeFile', 'rename', 'link', 'rm', 'mkdir', 'spawnSync'].map((name) => [name, forbidden]));
    const run = runMain(main, { argv, deps });
    assert.equal(run.code, 0, run.errors.join('\n'));
    for (const name of names) assertEntryPrinted(run.lines, name);
    for (const body of Object.values(previewScripts)) {
      assert.ok(run.lines.some((line) => line.includes(escapeForLine(body))), body);
    }
    assert.ok(run.lines.every((line) => !line.includes(escapeByte) && !line.includes('\n')));
    assertDisclosures(run.lines);
    assert.equal(run.lines.at(-1), commandLine(root, names));
    assert.equal(forbidden.mock.callCount(), 0);
    assert.deepEqual(snapshotTree(root), before);
  });

  it('previews only the selected subset and offers an exact apply line for that subset', async (context) => {
    const { main } = await import('./cli.mjs');
    const root = deploy(context, { manifest: { scripts: previewScripts }, declaration: emptyDeclaration });
    const before = snapshotTree(root);
    const argv = argvFor(root, ['types']);
    const run = runMain(main, { argv });
    assert.equal(run.code, 0);
    assertEntryPrinted(run.lines, 'types');
    for (const name of ['lint', 'type-check:ci']) {
      assert.ok(!run.lines.includes(JSON.stringify(npmEntry(name))));
      assert.ok(!run.lines.some((line) => line.includes(escapeForLine(previewScripts[name]))));
    }
    assert.equal(run.lines.at(-1), commandLine(root, ['types']));
    assert.deepEqual(snapshotTree(root), before);
  });

  it('refuses gated and non-qualifying names and names all offered scripts without writing', async (context) => {
    const { main } = await import('./cli.mjs');
    const root = deploy(context, {
      manifest: { scripts: { ...previewScripts, test: 'node --test' } },
      declaration: { gates: [npmEntry('lint')] },
    });
    const before = snapshotTree(root);
    for (const name of ['lint', 'test']) {
      const run = runMain(main, { argv: argvFor(root, [name]) });
      assert.equal(run.code, 2);
      const refusal = run.errors.find((line) => line.includes(name) && /offered/i.test(line));
      assert.ok(refusal, run.errors.join('\n'));
      for (const offered of ['types', 'type-check:ci']) assert.ok(refusal.includes(offered), refusal);
      assert.deepEqual(snapshotTree(root), before);
    }
  });
});

const mergeManifest = { scripts: { lint: 'eslint .', types: 'tsc --noEmit' } };
const mergeDeclaration = { _README: 'Keep this project declaration.', gates: [existingGate, coverageProducer, coverageChecker] };

describe('spec:script-gate/S7 the apply over a temp deployment: the named entries placed before a trailing canonical coverage checker, every existing entry kept in value and order, the loaded _README kept, the two-space body with a trailing newline written through writeDocsAiFileAtomic, each declared entry\'s JSON line and the disclosure printed, a stamp behind the head still written; a merge the validators stop on and a failed write each stop naming the cause with nothing written; a second apply of the same name is usage', () => {
  it('adds entries before the trailing checker, keeping existing values and order, with a current or older stamp', async (context) => {
    const { main } = await import('./cli.mjs');
    for (const older of [false, true]) {
      const root = deploy(context, { manifest: mergeManifest, declaration: mergeDeclaration });
      if (older) write(root, { path: WORKFLOW_STAMP, body: '1.0.0\n' });
      const before = snapshotTree(root);
      const names = ['lint', 'types'];
      const writeFile = context.mock.fn(writeFileSync);
      const rename = context.mock.fn(renameSync);
      const run = runMain(main, { argv: [...argvFor(root, names), APPLY], deps: { writeFile, rename } });
      assert.equal(run.code, 0, run.errors.join('\n'));
      const expected = {
        _README: mergeDeclaration._README,
        gates: [existingGate, coverageProducer, ...names.map(npmEntry), coverageChecker],
      };
      const body = readFileSync(join(root, GATES), 'utf8');
      assert.deepEqual(JSON.parse(body), expected);
      assert.equal(body, `${JSON.stringify(expected, null, 2)}\n`);
      assert.equal(writeFile.mock.callCount(), 1);
      assert.equal(rename.mock.callCount(), 1);
      const [temporaryFile, writtenBody, options] = writeFile.mock.calls[0].arguments;
      const target = join(root, GATES);
      assert.notEqual(temporaryFile, target);
      assert.equal(dirname(temporaryFile), dirname(target));
      assert.equal(writtenBody, body);
      assert.equal(options.flag, 'wx');
      assert.deepEqual(rename.mock.calls[0].arguments, [temporaryFile, target]);
      for (const name of names) assertEntryPrinted(run.lines, name);
      assert.ok(run.lines.includes(TRUST_CHAIN_DISCLOSURE));
      assert.deepEqual(snapshotTree(root), { ...before, [GATES]: ['file', Buffer.from(body).toString('base64')] });
    }
  });

  it('refuses a merged declaration whose coverage checker has no producer', async (context) => {
    const { main } = await import('./cli.mjs');
    const root = deploy(context, { manifest: lintManifest, declaration: { gates: [coverageChecker] } });
    const before = snapshotTree(root);
    const run = runMain(main, { argv: [...argvFor(root, ['lint']), APPLY] });
    assert.equal(run.code, 1);
    assert.match(run.errors.join('\n'), /coverage-check/i);
    assert.match(run.errors.join('\n'), /producer/i);
    assert.deepEqual(snapshotTree(root), before);
  });

  it('names a failed atomic write and keeps the original file byte for byte', async (context) => {
    const { main } = await import('./cli.mjs');
    const root = lintProject(context);
    const before = snapshotTree(root);
    const writeFile = context.mock.fn(() => { throw new Error('injected write failure'); });
    const run = runMain(main, { argv: [...argvFor(root, ['lint']), APPLY], deps: { writeFile } });
    assert.equal(run.code, 1);
    assert.match(run.errors.join('\n'), /injected write failure/i);
    assert.equal(writeFile.mock.callCount(), 1);
    assert.deepEqual(snapshotTree(root), before);
  });

  it('refuses a second apply of the same name without changing the declaration', async (context) => {
    const { main } = await import('./cli.mjs');
    const root = lintProject(context);
    const argv = [...argvFor(root, ['lint']), APPLY];
    assert.equal(runMain(main, { argv }).code, 0);
    const before = snapshotTree(root);
    const run = runMain(main, { argv });
    assert.equal(run.code, 2);
    assert.match(run.errors.join('\n'), /lint/i);
    assert.deepEqual(snapshotTree(root), before);
  });
});
