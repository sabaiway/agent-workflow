import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { execCmdFor } from '../gates-init.mjs';
import { shellQuoteArg } from '../review-state.mjs';
import { NODE_MODULES, PACKAGE_JSON, TSCONFIG } from '../../references/scripts/shared/index.mjs';
import * as lint from '../../references/scripts/kit-lint/index.mjs';
import {
  CONFIG_PATH, DIRECTIVE, INSTALL_COMMANDS, NETWORK_OFF, OUTSIDE_VERSION, PARSE_ERROR, SUPPRESSIONS_PATH, allScopePins, assertNoDeclaration, deploy, eslintMessage,
  eslintResult, failedSpawn, linkModules, newRoot, recordSpawn, runFiles, signalled, spawnAnswer, throwingSpawn, write,
} from './project-harness.test.mjs';

const EMPTY = join(import.meta.dirname, 'empty-suppressions.json');
const IDS = ['no-var', 'agent-workflow/no-let'];
const PREFIXES = {
  npm: `${NETWORK_OFF} npm exec --offline --script-shell /bin/sh --`,
  pnpm: `${NETWORK_OFF} pnpm exec --`,
  yarn: `${NETWORK_OFF} yarn exec --`,
};
const MODES = {
  count: '--format json --stats',
  'suppress-all': '--suppress-all',
  'suppress-rule': IDS.map((id) => `--suppress-rule ${id}`).join(' '),
  prune: '--prune-suppressions',
  gate: '',
};
const WRITING = ['suppress-all', 'suppress-rule', 'prune'];
const JSON_ANSWER = '[]';
const command = (pm, mode) => [
  PREFIXES[pm], 'eslint', '--config', CONFIG_PATH, '--suppressions-location',
  mode === 'count' ? shellQuoteArg(EMPTY) : SUPPRESSIONS_PATH, MODES[mode], '.',
].filter(Boolean).join(' ');
const invoke = (runEslint, { root, mode, pm = 'npm', answer = () => spawnAnswer({ stdout: JSON_ANSWER }) }) => {
  const { calls, spawnSync } = recordSpawn(answer);
  return { result: runEslint({ root, pm, mode, ids: IDS, deps: { spawnSync } }), calls };
};
const FIRST_STDERR = 'ESLint failed';
const NO_JSON = 'not json';
const TYPED_ID = '@typescript-eslint/no-floating-promises';
const countFixture = (root) => {
  const common = { root };
  const typed = lint.RULE_LAYERS.find(({ name }) => name === 'typed');
  const ts = lint.RULE_LAYERS.find(({ name }) => name === 'ts');
  const [noVar, noLet] = IDS;
  return [
    eslintResult({ ...common, path: 'src/bad.js', messages: [eslintMessage(null, { fatal: true, message: PARSE_ERROR })] }),
    eslintResult({ ...common, path: 'src/one.js', messages: [
      eslintMessage(noVar), eslintMessage(noLet), eslintMessage(null, { severity: 1, message: DIRECTIVE }),
      eslintMessage(noVar), eslintMessage('agent-workflow/no-default-export'),
    ], ids: [...IDS, 'agent-workflow/no-default-export'] }),
    eslintResult({ ...common, path: 'src/two.mjs', ids: IDS }),
    eslintResult({ ...common, path: 'src/in/three.ts', messages: [eslintMessage(TYPED_ID)], ids: Object.keys(typed.rules) }),
    eslintResult({ ...common, path: 'src/four.ts', ids: Object.keys(ts.rules) }),
  ];
};
const expectedCounts = (root) => ({
  perId: { 'no-var': 2, 'agent-workflow/no-let': 1, 'agent-workflow/no-default-export': 1, [TYPED_ID]: 1 },
  unparsed: [{ file: join(root, 'src/bad.js'), message: PARSE_ERROR }],
  directives: 1, typedFiles: [join(root, 'src/in/three.ts')],
});
const missingPins = () => allScopePins().map((pin) => ({
  ...pin, needed: true, declared: null, installed: null, state: 'missing',
}));
const layoutFor = (pm, workspaceRoot = false) => ({ pm, workspaceRoot, stop: null });
const workspaceSwitch = { npm: '', pnpm: ' -w', yarn: ' -W' };

describe("spec:kit-lint-adopt/S7 every run's argument list per mode through execCmdFor for npm, pnpm and yarn, the entry from the definition, the kit's suppressions file on every mode but the count, which names the module's shipped empty-suppressions.json by its absolute path; a writing run's exits 0, 1 and 2 taken and any other exit, signal or failed spawn failing the step; an unverified package-manager family stops with its note; installLine's exact text per manager, with the network-off prefix, the scripts-off switch and the workspace-root switch, and no line for a stopped layout; installLine stops naming the project's own install where dependencies are declared and no node_modules " +
  "stands; readCount over recorded ESLint JSON answers the violations per id, the files that do not parse, the inline directives without effect and the files a typed id ran on, and a count over a project holding its own eslint-suppressions.json, valid or corrupt, gives the same counts as without it; an empty run file set runs no ESLint", () => {
  for (const pm of Object.keys(PREFIXES)) {
    for (const mode of Object.keys(MODES)) {
      it(`spawns exactly the ${pm} ${mode} command`, async (context) => {
        const { runEslint } = await import('./run.mjs');
        const root = newRoot(context);
        const { result, calls } = invoke(runEslint, { root, pm, mode });
        assert.equal(result.ok, true, result.cause);
        assert.equal(result.status, 0);
        assert.equal(result.cause, null);
        assert.equal(result.stdout, JSON_ANSWER);
        assert.equal(result.stderr, '');
        assert.equal(calls.length, 1);
        assert.equal(calls[0].file, 'bash');
        assert.deepEqual(calls[0].args, ['-c', command(pm, mode)]);
        assert.equal(calls[0].options.cwd, root);
        assert.equal(calls[0].options.encoding, 'utf8');
        if (mode === 'count') {
          assert.deepEqual(result.results, []);
          assert.equal(readFileSync(EMPTY, 'utf8').trim(), '{}');
        }
      });
    }
  }

  for (const mode of WRITING) {
    for (const status of [0, 1, 2]) {
      it(`takes exit ${status} from ${mode}, leaving judgment to the gate`, async (context) => {
        const { runEslint } = await import('./run.mjs');
        const { result } = invoke(runEslint, { root: newRoot(context), mode, answer: () => spawnAnswer({ status }) });
        assert.equal(result.ok, true, result.cause);
        assert.equal(result.status, status);
      });
    }

    for (const [label, reply, cause] of [
      ['exit 3', () => spawnAnswer({ status: 3 }), /3/],
      ['exit 128', () => spawnAnswer({ status: 128 }), /128/],
      ['signal', signalled('SIGTERM'), /SIGTERM|signal/i],
      ...['ENOENT', 'EACCES', 'EPERM', 'ENOBUFS'].map((code) => [code, failedSpawn(code), new RegExp(code)]),
      ['synchronous throw', throwingSpawn, /runner threw/i],
    ]) {
      it(`fails ${mode} on ${label}`, async (context) => {
        const { runEslint } = await import('./run.mjs');
        const { result } = invoke(runEslint, { root: newRoot(context), mode, answer: reply });
        assert.equal(result.ok, false);
        assert.match(result.cause, cause);
      });
    }
  }

  it('withholds an unverified exec form with its note and spawns nothing', async (context) => {
    const { runEslint } = await import('./run.mjs');
    const pm = 'unverified';
    const { result, calls } = invoke(runEslint, { root: newRoot(context), mode: 'count', pm });
    assert.equal(result.ok, false);
    assert.equal(result.cause, execCmdFor(pm, '').note);
    assert.deepEqual(calls, []);
  });

  for (const [status, stdout] of [[0, NO_JSON], [0, ''], [0, '{}'], [1, NO_JSON], [2, JSON_ANSWER]]) {
    it(`rejects count stdout ${JSON.stringify(stdout)} at exit ${status}`, async (context) => {
      const { runEslint } = await import('./run.mjs');
      const stderr = `${FIRST_STDERR}\nsecond line`;
      const { result } = invoke(runEslint, { root: newRoot(context), mode: 'count', answer: () => spawnAnswer({ status, stdout, stderr }) });
      assert.equal(result.ok, false);
      assert.equal(result.status, status);
      assert.ok(result.cause.includes(String(status)));
      assert.ok(result.cause.includes(FIRST_STDERR));
      assert.ok(!result.cause.includes('second line'));
    });
  }

  it('names the error below ESLint\'s crash banner as the cause of a failed run', async (context) => {
    const { runEslint } = await import('./run.mjs');
    const cause = "Error: The 'jiti' library is required for loading TypeScript configuration files.";
    const stderr = `\nOops! Something went wrong! :(\n\nESLint: 10.16.0\n\n${cause}\n    at loadConfigFile (config-loader.js:265:11)\n`;
    const { result } = invoke(runEslint, { root: newRoot(context), mode: 'gate', answer: () => spawnAnswer({ status: 2, stderr }) });
    assert.equal(result.ok, false);
    assert.ok(result.cause.includes(cause), result.cause);
  });

  it('accepts count exit 1 and returns the parsed array', async (context) => {
    const { runEslint } = await import('./run.mjs');
    const root = newRoot(context);
    const results = countFixture(root);
    const { result } = invoke(runEslint, { root, mode: 'count', answer: () => spawnAnswer({ status: 1, stdout: JSON.stringify(results) }) });
    assert.equal(result.ok, true);
    assert.deepEqual(result.results, results);
  });

  for (const status of [0, 1, 2]) {
    it(`judges the plain gate by exit ${status}`, async (context) => {
      const { runEslint } = await import('./run.mjs');
      const { result } = invoke(runEslint, { root: newRoot(context), mode: 'gate', answer: () => spawnAnswer({ status }) });
      assert.equal(result.ok, status === 0);
    });
  }

  for (const pm of Object.keys(INSTALL_COMMANDS)) {
    for (const workspaceRoot of [false, true]) {
      it(`prints the exact ${pm} install line (workspace: ${workspaceRoot})`, async (context) => {
        const { installLine } = await import('./run.mjs');
        const root = newRoot(context);
        write(root, { path: PACKAGE_JSON, body: {} });
        const pins = missingPins();
        const packages = pins.map(({ name, version }) => `${name}@${version}`).join(' ');
        const line = `${NETWORK_OFF} ${INSTALL_COMMANDS[pm]}${workspaceRoot ? workspaceSwitch[pm] : ''} ${packages}`;
        const { calls, spawnSync } = recordSpawn();
        assert.deepEqual(installLine({ root, layout: layoutFor(pm, workspaceRoot), pins, deps: { spawnSync } }), { line, stop: null });
        assert.deepEqual(calls, []);
      });
    }
  }

  it('prints no install line on a stopped layout', async (context) => {
    const { installLine } = await import('./run.mjs');
    const root = newRoot(context);
    write(root, { path: PACKAGE_JSON, body: {} });
    const stop = 'Yarn 2 layout';
    const result = installLine({ root, layout: { ...layoutFor('yarn'), stop }, pins: missingPins() });
    assert.equal(result.line, null);
    assert.ok(result.stop.includes(stop));
  });

  for (const key of ['dependencies', 'devDependencies']) {
    it(`names the project's own install when ${key} stand without node_modules`, async (context) => {
      const { installLine } = await import('./run.mjs');
      const root = newRoot(context);
      write(root, { path: PACKAGE_JSON, body: { [key]: { fixture: '^1.0.0' } } });
      const result = installLine({ root, layout: layoutFor('npm'), pins: missingPins() });
      assert.equal(result.line, null);
      assert.match(result.stop, /project.*install|install.*project/i);
    });
  }

  it('stops naming the cause when node_modules cannot be read', async (context) => {
    const { installLine } = await import('./run.mjs');
    const root = newRoot(context);
    write(root, { path: PACKAGE_JSON, body: { dependencies: { fixture: '^1.0.0' } } });
    const stat = () => { throw Object.assign(new Error('EACCES: refused'), { code: 'EACCES' }); };
    const result = installLine({ root, layout: layoutFor('npm'), pins: missingPins(), deps: { stat } });
    assert.equal(result.line, null);
    assert.match(result.stop, /EACCES/);
  });

  it('reads each recorded violation, fatal message, directive and typed file', async (context) => {
    const { readCount } = await import('./run.mjs');
    const root = newRoot(context);
    assert.deepEqual(readCount(countFixture(root)), expectedCounts(root));
  });

  it('includes a clean file where typed rule statistics show the typed layer ran', async (context) => {
    const { readCount } = await import('./run.mjs');
    const root = newRoot(context);
    const path = 'src/in/three.ts';
    const results = [eslintResult({ root, path, ids: [TYPED_ID] })];
    assert.deepEqual(readCount(results), { perId: {}, unparsed: [], directives: 0, typedFiles: [join(root, path)] });
  });

  it('counts every violation with real ESLint despite a valid or corrupt project suppressions file', async (context) => {
    const { runEslint, readCount } = await import('./run.mjs');
    const root = deploy(newRoot(context));
    linkModules(root);
    const fixtures = {
      'src/one.js': 'var a = 1; let b = 2; b = 3;\n// eslint-disable-next-line no-var\nvar c = a + b;\nexport default c;',
      'src/two.mjs': 'export const value = 1;',
      'src/bad.js': 'const = ;',
      'src/in/three.ts': 'Promise.resolve(1);',
      'src/four.ts': 'export const value = 1;',
      [TSCONFIG]: { compilerOptions: { strict: true, target: 'ES2022', module: 'NodeNext' }, include: ['src/in/**/*'] },
    };
    for (const [path, body] of Object.entries(fixtures)) write(root, { path, body });
    const count = () => {
      const answer = runEslint({ root, pm: 'npm', mode: 'count' });
      assert.equal(answer.ok, true, answer.cause);
      assert.equal(answer.status, 1);
      return readCount(answer.results);
    };
    const baseline = count();
    assert.deepEqual(baseline, expectedCounts(root));
    const path = 'eslint-suppressions.json';
    for (const body of [JSON.stringify({ 'src/one.js': { 'no-var': { count: 2 } } }), NO_JSON]) {
      const file = write(root, { path, body });
      assert.deepEqual(count(), baseline);
      assert.equal(readFileSync(file, 'utf8'), body);
    }
    assert.equal(existsSync(join(root, SUPPRESSIONS_PATH)), false);
  });

  it('an empty run file set names the empty run and runs no ESLint', async (context) => {
    const { previewAdopt } = await import('./adopt.mjs');
    const root = deploy(newRoot(context));
    const tracked = ['src/one.js'];
    const { calls, spawnSync } = recordSpawn();
    const answer = previewAdopt({ root, deps: { spawnSync, readProjectRunFiles: () => runFiles([], { tracked }) } });
    assertNoDeclaration(answer);
    assert.match(answer.lines.join('\n'), /nothing.*lint|no.*(run files|files.*lint)|empty.*(run|files)/i);
    assert.match(answer.lines.join('\n'), /ignores|kit.*folders/i);
    assert.deepEqual(calls, []);
  });
});

const pinStates = [
  { needed: true, installed: OUTSIDE_VERSION, state: 'outside' },
  { needed: true, installed: null, state: 'missing' },
  { needed: false, installed: OUTSIDE_VERSION, state: 'outside' },
  { needed: true, installed: OUTSIDE_VERSION, state: 'outside' },
  { needed: true, state: 'fits' },
];
const mixedPins = () => lint.readPins().map((pin, position) => ({ ...pin, declared: null, installed: pin.version, ...pinStates[position] }));
const movingPins = (pins) => [pins[0], pins[3]];
const missingDeclared = (root, pins) => {
  const declared = pins[1];
  write(root, { path: PACKAGE_JSON, body: { devDependencies: { [declared.name]: declared.version } } });
  mkdirSync(join(root, NODE_MODULES));
  return { pins: pins.map((pin) => (pin === declared ? { ...pin, declared: pin.version } : pin)), patterns: [new RegExp(declared.name), /own install/i] };
};
const dependenciesWithoutInstall = (root, pins) => {
  write(root, { path: PACKAGE_JSON, body: { dependencies: { 'left-pad': '1.3.0' } } });
  return { pins, patterns: [/own install/i] };
};

describe("spec:kit-lint-adopt/S22 installLine with the state outside composes the needed outside pins at their exact versions for npm, pnpm and yarn, with the network-off prefix, the scripts-off switch and the workspace-root switch, a missing or unneeded pin left out; under either state it stops naming the project's own install where a needed pin is missing but declared and where dependencies are declared with no node_modules; with no state it answers byte for byte as S7 states", () => {
  for (const pm of Object.keys(INSTALL_COMMANDS)) {
    for (const workspaceRoot of [false, true]) {
      it(`prints the exact ${pm} line moving the needed outside pins (workspace: ${workspaceRoot})`, async (context) => {
        const { installLine } = await import('./run.mjs');
        const root = newRoot(context);
        write(root, { path: PACKAGE_JSON, body: {} });
        const pins = mixedPins();
        const packages = movingPins(pins).map(({ name, version }) => `${name}@${version}`).join(' ');
        const line = `${NETWORK_OFF} ${INSTALL_COMMANDS[pm]}${workspaceRoot ? workspaceSwitch[pm] : ''} ${packages}`;
        const { calls, spawnSync } = recordSpawn();
        assert.deepEqual(installLine({ root, layout: layoutFor(pm, workspaceRoot), pins, state: 'outside', deps: { spawnSync } }), { line, stop: null });
        assert.deepEqual(calls, []);
      });
    }
  }

  for (const [label, setUp] of [['a needed pin missing but declared', missingDeclared], ['dependencies declared with no node_modules', dependenciesWithoutInstall]]) {
    for (const state of ['outside', undefined]) {
      it(`stops naming the project's own install for ${label} (state: ${state ?? 'none given'})`, async (context) => {
        const { installLine } = await import('./run.mjs');
        const root = newRoot(context);
        const { pins, patterns } = setUp(root, mixedPins());
        const result = installLine({ root, layout: layoutFor('npm'), pins, ...(state === undefined ? {} : { state }) });
        assert.equal(result.line, null);
        for (const pattern of patterns) assert.match(result.stop, pattern);
      });
    }
  }

  it('answers with no state exactly as with the state missing', async (context) => {
    const { installLine } = await import('./run.mjs');
    const root = newRoot(context);
    write(root, { path: PACKAGE_JSON, body: {} });
    const layoutCases = Object.keys(INSTALL_COMMANDS).flatMap((pm) => [false, true].map((workspaceRoot) => [pm, workspaceRoot]));
    for (const [pm, workspaceRoot] of layoutCases) {
      for (const pins of [missingPins(), mixedPins()]) {
        const layout = layoutFor(pm, workspaceRoot);
        assert.deepEqual(installLine({ root, layout, pins }), installLine({ root, layout, pins, state: 'missing' }));
      }
    }
  });
});
