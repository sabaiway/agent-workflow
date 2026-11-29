import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, it } from 'node:test';
import { ESLint } from 'eslint';
import { makeFixtureRepo } from '../../../../scripts/testing/fixture-repo.mjs';

const REPO = resolve(import.meta.dirname, '../../../..');
const FAMILY = dirname(import.meta.dirname);
const NODE_MODULES = join(REPO, 'node_modules');
const CLI = join(NODE_MODULES, 'eslint/bin/eslint.js');
const ENTRY = 'kit-lint/config.mjs';
const SETTINGS_SCHEMA = 1;
const write = (root, path, text) => {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof text === 'string' ? text : JSON.stringify(text));
};
const withProject = async (check) => {
  await import('./kit-config.mjs');
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'kit-run-')));
  const root = join(home, 'project');
  mkdirSync(root);
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name)));
  const runGit = (args) => {
    const git = spawnSync('git', args, {
      cwd: root, encoding: 'utf8',
      env: { ...env, HOME: home, XDG_CONFIG_HOME: home, GIT_CONFIG_GLOBAL: '/dev/null',
        GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_SYSTEM: '/dev/null', GIT_ATTR_NOSYSTEM: '1', LC_ALL: 'C' },
    });
    assert.ifError(git.error);
    assert.equal(git.signal, null);
    assert.equal(git.status, 0, git.stderr);
  };
  try {
    makeFixtureRepo(runGit, root);
    await check(root);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
};
const load = async (root, importPackage = (name) => import(name)) => {
  const { loadKitConfig } = await import('./kit-config.mjs');
  return loadKitConfig({ root, importPackage });
};
const lint = async (root, array, paths = ['.']) => {
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: array });
  return eslint.lintFiles(paths);
};
const checkId = (result, id, expected) => {
  assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages));
  const messages = result.messages.filter(({ ruleId }) => ruleId === id);
  assert.equal(messages.length > 0, expected, `${result.filePath}: ${id}: ${JSON.stringify(result.messages)}`);
  for (const message of messages) assert.equal(message.severity, 2, id);
};
const placeFamily = async (root) => {
  const { readFamily } = await import('../family.mjs');
  const { KIT_FOLDER } = await import('../shared/index.mjs');
  const target = join(root, KIT_FOLDER);
  for (const { path } of readFamily(FAMILY).filter((entry) => entry.role === 'deployed')) {
    const file = join(target, path);
    mkdirSync(dirname(file), { recursive: true });
    copyFileSync(join(FAMILY, path), file);
  }
  return target;
};
const writeSettings = async (root, patch) => {
  const { KIT_LINT_SETTINGS } = await import('../shared/index.mjs');
  write(root, KIT_LINT_SETTINGS, { schema: SETTINGS_SCHEMA, ...patch });
};
const writeTsconfig = async (root, value) => {
  const { TSCONFIG } = await import('../shared/index.mjs');
  write(root, TSCONFIG, value);
};
const makeTsconfig = (include) => ({ compilerOptions: { strict: true, target: 'ES2022', module: 'NodeNext' }, include });

describe('spec:kit-lint/S7 loadKitConfig inputs', () => {
  for (const hasTs of [false, true]) {
    it(`asks for just the needed pinned packages (TS files: ${hasTs})`, async () => {
      const { readPins } = await import('./pins.mjs');
      const { loadKitConfig, buildKitConfig } = await import('./kit-config.mjs');
      assert.equal(typeof buildKitConfig, 'function');
      await withProject(async (root) => {
        write(root, 'entry.js', 'export const value = 1;');
        write(root, hasTs ? 'entry.ts' : 'ignored.ts', 'export const value = 1;');
        if (!hasTs) {
          await writeTsconfig(root, '{');
          await writeSettings(root, { ignores: [{ pattern: 'ignored.ts', reason: 'Not in the run' }] });
        }
        const asked = [];
        await loadKitConfig({ root, importPackage: (name) => {
          asked.push(name);
          return import(name);
        } });
        assert.deepEqual(asked.sort(), readPins().filter(({ scope }) => scope === 'all' || hasTs).map(({ name }) => name).sort());
      });
    });
  }

  it('rejects a missing named tsconfig even on a JS-only run', async () => {
    await withProject(async (root) => {
      write(root, 'entry.js', 'const value = 1;');
      const path = 'config/missing.json';
      await writeSettings(root, { options: { tsconfig: path } });
      await assert.rejects(() => load(root), (error) => error.message.includes(path));
    });
  });

  for (const [label, config] of [['malformed', '{'], ['bad options', { compilerOptions: { target: 'not-a-target' } }]]) {
    it(`rejects a ${label} standing tsconfig on a TS run`, async () => {
      const { TSCONFIG } = await import('../shared/index.mjs');
      await withProject(async (root) => {
        write(root, 'entry.ts', 'const value = 1;');
        await writeTsconfig(root, config);
        await assert.rejects(() => load(root), (error) => error.message.includes(TSCONFIG));
      });
    });
  }

  for (const hasConfig of [false, true]) {
    it(`has no typed entry when no run file is in a tsconfig (config: ${hasConfig})`, async () => {
      await withProject(async (root) => {
        write(root, 'entry.ts', 'Promise.resolve(1);');
        if (hasConfig) {
          write(root, 'excluded.ts', 'export const value = 1;');
          await writeSettings(root, { ignores: [{ pattern: 'excluded.ts', reason: 'Not in the run' }] });
          await writeTsconfig(root, makeTsconfig(['excluded.ts']));
        }
        const array = await load(root);
        assert.ok(array.every((entry) => !entry.rules?.['@typescript-eslint/no-floating-promises']));
        const [result] = await lint(root, array);
        checkId(result, '@typescript-eslint/no-floating-promises', false);
      });
    });
  }

  it('rejects a broken deployed pins file', async () => {
    const { PINS_FILE } = await import('./pins.mjs');
    await withProject(async (root) => {
      const target = await placeFamily(root);
      write(target, join('kit-lint', PINS_FILE), '{');
      write(root, 'entry.js', 'const value = 1;');
      const { loadKitConfig } = await import(pathToFileURL(join(target, 'kit-lint/kit-config.mjs')).href);
      await assert.rejects(() => loadKitConfig({ root, importPackage: (name) => import(name) }), (error) => error.message.includes(PINS_FILE));
    });
  });

  it('rejects a failed package import by name', async () => {
    await withProject(async (root) => {
      write(root, 'entry.js', 'const value = 1;');
      const failed = 'eslint-plugin-import-x';
      await assert.rejects(() => load(root, (name) => name === failed ? Promise.reject(new Error('fixture import failure')) : import(name)),
        (error) => error.message.includes(failed) && /fixture import failure/.test(error.message));
    });
  });

  it('rejects malformed settings and unreadable root ignore files by name', async () => {
    const { KIT_LINT_SETTINGS, GITIGNORE } = await import('../shared/index.mjs');
    await withProject(async (root) => {
      write(root, 'entry.js', 'const value = 1;');
      write(root, KIT_LINT_SETTINGS, '{');
      await assert.rejects(() => load(root), (error) => error.message.includes(KIT_LINT_SETTINGS));
      rmSync(join(root, KIT_LINT_SETTINGS));
      mkdirSync(join(root, GITIGNORE));
      await assert.rejects(() => load(root), (error) => error.message.includes(GITIGNORE));
    });
  });

  it('rejects invalid exception options rather than ignoring them', async () => {
    await withProject(async (root) => {
      write(root, 'entry.js', 'const value = 1;');
      await writeSettings(root, { exceptions: [{ id: 'max-params', setting: ['error', { bogus: true }], reason: 'Local rule' }] });
      await assert.rejects(async () => lint(root, await load(root)), /max-params.*|bogus/is);
    });
  });

  it('rejects a refused git discovery instead of switching to no-git mode', async () => {
    const { GIT_DIR } = await import('../shared/index.mjs');
    await withProject(async (root) => {
      write(root, 'entry.js', 'const value = 1;');
      rmSync(join(root, GIT_DIR), { recursive: true });
      write(root, GIT_DIR, 'gitdir: missing');
      await assert.rejects(() => load(root), /\bgit [a-z-]+/);
    });
  });
});

describe('spec:kit-lint/S8 layer and settings scoping', () => {
  it('uses the right parser kind, JS and TS rules, and literal typed paths', async () => {
    await withProject(async (root) => {
      const paths = ['module.js', 'module.mjs', 'module.jsx', 'common.cjs', 'common.cts', 'module.ts', 'module.mts', 'module.tsx', 'app/[slug]/a.ts', 'app/s/a.ts'];
      for (const path of paths) {
        const common = /\.c[jt]s$/.test(path);
        const ts = /\.[cm]?tsx?$/.test(path);
        const content = common && !ts ? 'const bad_name = 1; return;' : 'export const bad_name = 1;';
        write(root, path, ts ? `${content}\nconst item: any = 1; Promise.resolve(item); throw "bad";` : content);
      }
      await writeTsconfig(root, { ...makeTsconfig(['app/[slug]/a.ts']), files: ['app/[slug]/a.ts'], include: [] });
      const array = await load(root);
      const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: array });
      const results = await eslint.lintFiles(['.']);
      assert.deepEqual(results.map((result) => relative(root, result.filePath).split(sep).join('/')).sort(), paths.sort());
      for (const result of results) {
        const path = relative(root, result.filePath).split(sep).join('/');
        const ts = /\.[cm]?tsx?$/.test(path);
        const config = await eslint.calculateConfigForFile(result.filePath);
        assert.equal(config.languageOptions.sourceType, /\.c[jt]s$/.test(path) ? 'commonjs' : 'module', path);
        checkId(result, 'agent-workflow/names-case', !ts);
        checkId(result, '@typescript-eslint/no-explicit-any', ts);
        checkId(result, '@typescript-eslint/no-floating-promises', path === 'app/[slug]/a.ts');
        checkId(result, '@typescript-eslint/only-throw-error', path === 'app/[slug]/a.ts');
        checkId(result, 'no-throw-literal', ts && path !== 'app/[slug]/a.ts');
      }
    });
  });

  it('applies active exceptions after the layers only on the scoped files and forwards plugin options', async () => {
    await withProject(async (root) => {
      const code = 'let value = process.env.PORT; class Widget extends Component {} export default value;';
      for (const path of ['entry.js', 'other.js']) write(root, path, code);
      await writeSettings(root, {
        options: { envEntryFiles: ['entry.js'], allowedBaseClasses: ['Component'], defaultExportFiles: ['entry.js'] },
        exceptions: [{ id: 'agent-workflow/no-let', setting: 'off', reason: 'Local rule', files: ['entry.js'] }],
      });
      const results = await lint(root, await load(root));
      assert.equal(results.length, 2);
      for (const result of results) {
        const other = result.filePath.endsWith('other.js');
        for (const id of ['agent-workflow/no-let', 'agent-workflow/env-in-entry-files', 'agent-workflow/no-default-export']) checkId(result, id, other);
        checkId(result, 'agent-workflow/no-class', false);
      }
    });
  });

  it('scopes exceptions to active JS, TS and typed rules and applies their replacement options', async () => {
    await withProject(async (root) => {
      const js = 'const bad_name = (a, b, c) => a + b + c;';
      const ts = 'const value: any = 1; Promise.resolve(value);';
      for (const path of ['allowed.js', 'other.js']) write(root, path, js);
      for (const path of ['allowed.ts', 'other.ts']) write(root, path, ts);
      await writeTsconfig(root, makeTsconfig(['allowed.ts', 'other.ts']));
      const settings = [
        ['agent-workflow/names-case', 'off'], ['max-params', ['error', { max: 3 }]],
        ['@typescript-eslint/no-explicit-any', 'off'], ['@typescript-eslint/no-floating-promises', 'off'],
      ];
      await writeSettings(root, { exceptions: settings.map(([id, setting]) => ({ id, setting, files: ['allowed.*'], reason: 'Local rule' })) });
      const results = await lint(root, await load(root));
      assert.equal(results.length, 4);
      for (const result of results) {
        const other = result.filePath.includes('other.');
        const applicable = result.filePath.endsWith('.js') ? settings.slice(0, 2) : settings.slice(2);
        for (const [id] of applicable) checkId(result, id, other);
      }
    });
  });

  const outside = [
    ['entry.js', 'const value = 1;', '@typescript-eslint/no-explicit-any', ['error', { fixToUnknown: true }]],
    ['entry.ts', 'Promise.resolve(1);', '@typescript-eslint/no-floating-promises', ['error', { ignoreVoid: false }]],
    ['entry.ts', 'read(); const read = () => 1;', 'no-use-before-define', ['error', { functions: false }]],
  ];
  for (const [path, code, id, setting] of outside) {
    it(`does not activate an exception for ${id} outside its layer`, async () => {
      await withProject(async (root) => {
        write(root, path, code);
        await writeSettings(root, { exceptions: [{ id, setting, reason: 'Local rule' }] });
        const [result] = await lint(root, await load(root));
        checkId(result, id, false);
        if (id === 'no-use-before-define') checkId(result, '@typescript-eslint/no-use-before-define', true);
      });
    });
  }
});

describe('spec:kit-lint/S9 every rule fires and stays quiet', () => {
  const cases = [
    ['prefer-const', 'js', 'let value = 1; console.log(value);', 'const value = 1; console.log(value);'],
    ['no-var', 'js', 'var value = 1;', 'const value = 1;'],
    ['agent-workflow/no-let', 'js', 'let value = 1;', 'const value = 1;'],
    ['agent-workflow/no-class', 'js', 'class Thing {}', 'class Failure extends Error {}'],
    ['agent-workflow/arrow-functions', 'jsx', 'function Widget() { return <div />; }', 'const Widget = () => <div />;'],
    ['max-params', 'js', 'const read = (a, b, c) => a + b + c;', 'const read = (a, b) => a + b;'],
    ['agent-workflow/no-default-export', 'js', 'export default 1;', 'export const value = 1;'],
    ['no-throw-literal', 'js', 'throw "bad";', 'throw new Error("bad");'],
    ['no-empty', 'js', 'try { read(); } catch {}', 'try { read(); } catch { report(); }'],
    ['no-use-before-define', 'js', 'read(); const read = () => 1;', 'const read = () => 1; read();'],
    ['no-else-return', 'js', 'const read = (a,b) => { if (a) { return 1; } else if (b) { return 2; } return 3; };', 'const read = (a,b) => { if (a) { return 1; } if (b) { return 2; } return 3; };'],
    ['no-lonely-if', 'js', 'if (a) { read(); } else { if (b) { write(); } }', 'if (a) { read(); } else if (b) { write(); }'],
    ['no-nested-ternary', 'js', 'const value = a ? b ? 1 : 2 : 3;', 'const value = a ? 1 : 2;'],
    ['max-depth', 'js', 'if (a) { if (b) { if (c) { read(); } } }', 'if (a) { if (b) { read(); } }'],
    ['agent-workflow/env-in-entry-files', 'js', 'const value = process.env.PORT;', 'const value = 1;'],
    ['import-x/no-cycle', 'cjs', 'require("./back.mjs");', 'require("./leaf.mjs");'],
    ['import-x/no-self-import', 'js', 'import "./bad.js";', 'import "./leaf.mjs";'],
    ['agent-workflow/import-through-index', 'js', 'import "./mod/value.mjs";', 'import "./mod/index.mjs";'],
    ['agent-workflow/names-case', 'js', 'const bad_name = 1;', 'const goodName = 1;'],
    ['@typescript-eslint/no-explicit-any', 'ts', 'const value: any = 1;', 'const value: number = 1;'],
    ['@typescript-eslint/consistent-type-assertions', 'ts', 'const value = 1 as number;', 'const value = [1] as const;'],
    ['@typescript-eslint/no-non-null-assertion', 'ts', 'const value = read()!;', 'const value = read();'],
    ['@typescript-eslint/ban-ts-comment', 'ts', '// @ts-expect-error: description\nconst value = 1;', 'const value = 1;'],
    ['@typescript-eslint/naming-convention', 'tsx', 'const wrong_name = 1;', "import React from 'react'; type Item = { created_at: string }; export const Widget = () => <div />;"],
    ['@typescript-eslint/naming-convention', 'ts', 'type item = string;', 'type Item = string; const UPPER_VALUE = {}; const Value = 1;'],
    ['@typescript-eslint/naming-convention', 'ts', 'const read = (BadValue: number) => BadValue;', 'const Read = (goodValue: number) => goodValue;'],
    ['@typescript-eslint/naming-convention', 'ts', 'const read = () => { const LOCAL_VALUE = 1; };', 'const read = () => { const CONFIG = 1; };'],
    ['@typescript-eslint/consistent-type-definitions', 'ts', 'interface Item { value: number }', 'type Item = { value: number };'],
    ['@typescript-eslint/no-use-before-define', 'ts', 'read(); const read = () => 1;', 'const read = () => 1; read();'],
    ['@typescript-eslint/no-floating-promises', 'ts', 'Promise.resolve(1);', 'void Promise.resolve(1);'],
    ['@typescript-eslint/switch-exhaustiveness-check', 'ts', 'const read = (value: "a" | "b") => { switch (value) { case "a": return 1; } };', 'const read = (value: "a" | "b") => { switch (value) { case "a": return 1; case "b": return 2; } };'],
    ['@typescript-eslint/only-throw-error', 'ts', 'throw "bad";', 'throw new Error("bad");'],
  ];
  it('holds a case pair for exactly the ids the table sets', async () => {
    const { RULE_LAYERS } = await import('./index.mjs');
    const tableIds = RULE_LAYERS.flatMap((layer) => Object.keys(layer.rules));
    assert.deepEqual([...new Set(cases.map(([id]) => id))].sort(), [...tableIds].sort());
  });
  for (const [id, extension, breaking, keeping] of cases) {
    it(`reports and stays quiet for ${id}`, async () => {
      await withProject(async (root) => {
        const bad = `bad.${extension}`;
        const good = `good.${extension}`;
        write(root, bad, breaking);
        write(root, good, keeping);
        write(root, 'back.mjs', 'import "./bad.cjs";');
        write(root, 'leaf.mjs', 'export const value = 1;');
        write(root, 'mod/index.mjs', 'export { value } from "./value.mjs";');
        write(root, 'mod/value.mjs', 'export const value = 1;');
        if (['no-floating-promises', 'switch-exhaustiveness-check', 'only-throw-error'].some((name) => id.endsWith(name))) {
          await writeTsconfig(root, makeTsconfig([bad, good]));
        }
        const results = await lint(root, await load(root), [bad, good]);
        assert.equal(results.length, 2);
        for (const result of results) checkId(result, id, result.filePath === join(root, bad));
      });
    });
  }

  it('ignores inline disables and keeps untyped TS syntax without typed diagnostics', async () => {
    await withProject(async (root) => {
      write(root, 'included.ts', 'export const value = 1;');
      write(root, 'outside.ts', '/* eslint-disable @typescript-eslint/no-explicit-any */\nconst value: any = 1; Promise.resolve(value);');
      await writeTsconfig(root, makeTsconfig(['included.ts']));
      const [result] = await lint(root, await load(root), ['outside.ts']);
      checkId(result, '@typescript-eslint/no-explicit-any', true);
      checkId(result, '@typescript-eslint/no-floating-promises', false);
    });
  });

  it('resolves TS path aliases for the import cycle rule', async () => {
    await withProject(async (root) => {
      write(root, 'a.ts', 'import "@fixture/b";');
      write(root, 'b.ts', 'import "./a.js";');
      const config = makeTsconfig(['a.ts', 'b.ts']);
      await writeTsconfig(root, { ...config, compilerOptions: { ...config.compilerOptions, paths: { '@fixture/*': ['./*'] } } });
      const results = await lint(root, await load(root));
      assert.equal(results.length, 2);
      for (const result of results) checkId(result, 'import-x/no-cycle', true);
    });
  });
});

describe('spec:kit-lint/S10 the entry wires', () => {
  it('uses three command-line wires for root and packages, project config isolation and a refused settings file', async () => {
    const { KIT_LINT_SETTINGS } = await import('../shared/index.mjs');
    await withProject(async (root) => {
      const target = await placeFamily(root);
      symlinkSync(NODE_MODULES, join(root, 'node_modules'), 'dir');
      write(root, 'entry.js', 'let value = 1;');
      const projectConfig = 'eslint.config.mjs';
      const run = () => {
        const child = spawnSync(process.execPath, [CLI, '--config', relative(root, join(target, ENTRY)), '--format', 'json', '.'], { cwd: root, encoding: 'utf8' });
        assert.ifError(child.error);
        assert.equal(child.signal, null);
        return child;
      };
      const baseline = run();
      assert.equal(baseline.status, 1, baseline.stderr);
      const results = JSON.parse(baseline.stdout);
      assert.deepEqual(results.map(({ filePath }) => filePath), [join(root, 'entry.js')]);
      checkId(results[0], 'agent-workflow/no-let', true);
      write(root, projectConfig, 'export default [{ ignores: ["**/*.js"] }, { plugins: { "agent-workflow": { rules: {} } } }];');
      const isolated = run();
      assert.equal(isolated.status, baseline.status, isolated.stderr);
      assert.deepEqual(JSON.parse(isolated.stdout).filter(({ filePath }) => filePath !== join(root, projectConfig)), results);
      write(root, KIT_LINT_SETTINGS, '{');
      const refused = run();
      assert.notEqual(refused.status, 0);
      assert.ok((refused.stderr + refused.stdout).includes(KIT_LINT_SETTINGS));
    });
  });

  it('loads its own sibling config via ESLint and reports an untracked new file', async () => {
    await withProject(async (root) => {
      write(root, 'new.js', 'let value = 1;');
      const before = process.cwd();
      try {
        process.chdir(root);
        const eslint = new ESLint({ cwd: root, overrideConfigFile: fileURLToPath(new URL('./config.mjs', import.meta.url)) });
        const [result] = await eslint.lintFiles(['.']);
        assert.equal(result.filePath, join(root, 'new.js'));
        checkId(result, 'agent-workflow/no-let', true);
      } finally {
        process.chdir(before);
      }
    });
  });
});
