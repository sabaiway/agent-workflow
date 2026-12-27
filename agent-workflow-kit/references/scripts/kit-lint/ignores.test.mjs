import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { describe, it } from 'node:test';
import { ESLint } from 'eslint';
import { makeFixtureRepo } from '../../../../scripts/testing/fixture-repo.mjs';

const write = (root, path, text = 'export const value = 1;') => {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};
const findGit = (root, gitDir) => {
  if (existsSync(join(root, gitDir))) return join(root, gitDir);
  const parent = dirname(root);
  return parent === root ? undefined : findGit(parent, gitDir);
};
const makeRunner = (home) => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name)));
  return (args, cwd) => spawnSync('git', args, {
    cwd, encoding: 'utf8',
    env: { ...env, HOME: home, XDG_CONFIG_HOME: home, GIT_CONFIG_GLOBAL: join(home, 'gitconfig'),
      GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_SYSTEM: '/dev/null', GIT_ATTR_NOSYSTEM: '1', LC_ALL: 'C' },
  });
};
const checkGit = (run, root, args) => {
  const result = run(args, root);
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, 0, result.stderr);
};
const loadConfig = async (root) => {
  const { loadKitConfig } = await import('./kit-config.mjs');
  return loadKitConfig({ root, importPackage: (name) => import(name) });
};
const checkLinted = async (root, files, array) => {
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: array });
  const results = await eslint.lintFiles(['.']);
  assert.deepEqual(results.map(({ filePath }) => relative(root, filePath).split(sep).join('/')).sort(), files);
};
const withRoot = async (check) => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'lint-files-')));
  const root = join(home, 'project');
  mkdirSync(root);
  try {
    await check(root, home);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
};

describe('spec:kit-lint/S5 run files with git', () => {
  it('uses only tree ignore files, keeps tracked paths, and excludes kit paths and other repositories', async () => {
    const { readRunFiles } = await import('./ignores.mjs');
    const { SETTINGS_DEFAULTS } = await import('./settings.mjs');
    const locations = await import('../shared/index.mjs');
    const { KIT_FOLDER, DOCS_TREE, PLANS, GATE_HOOK, STOP_HOOK, STAGE_GUARD_HOOK, GIT_DIR, GIT_EXCLUDE, GITIGNORE, KIT_LINT_SETTINGS } = locations;
    await withRoot(async (root, home) => {
      const runGit = makeRunner(home);
      makeFixtureRepo((args) => checkGit(runGit, root, args), root);
      const excludeFile = join(home, 'excludes');
      writeFileSync(excludeFile, 'global.js\n');
      checkGit(runGit, root, ['config', '--global', 'core.excludesFile', excludeFile]);
      write(root, GIT_EXCLUDE, 'local.js\n');
      write(root, GITIGNORE, 'tracked.js\nignored/\napp/\\[slug\\]/gen.ts\n\\!x.js\nbuild/\nout\\[1\\]/\n');
      write(root, join('nested', GITIGNORE), 'generated.js\n');
      const expected = ['tracked.js', 'new.js', 'local.js', 'global.js', 'ignored/keep.js', 'app/s/gen.ts', 'x.js', 'nested/keep.js', 'src/other.js', join(dirname(GATE_HOOK), 'local.mjs')].sort();
      const ignored = [
        'ignored/drop.js', 'nested/generated.js', 'app/[slug]/gen.ts', '!x.js',
        join(KIT_FOLDER, 'entry.mjs'), join(DOCS_TREE, 'entry.js'), join(PLANS, 'entry.js'),
        GATE_HOOK, STOP_HOOK, STAGE_GUARD_HOOK, locations.AGENT_MODEL_HOOK, locations.MEMORY_NOTE_HOOK, 'settings-only.ts',
        'other-repo/entry.js', 'gitlink-repo/entry.js',
        'build/out.js', 'build/sub/deep.js', 'out[1]/a.js', 'src/!lit.js', 'src/!(lit).js',
      ];
      for (const path of [...expected, ...ignored]) write(root, path);
      checkGit(runGit, root, ['add', '-f', 'tracked.js', 'ignored/keep.js', 'settings-only.ts', 'src/!lit.js', 'src/!(lit).js', GATE_HOOK]);
      makeFixtureRepo((args) => checkGit(runGit, root, args), join(root, 'other-repo'));
      makeFixtureRepo((args) => checkGit(runGit, root, args), join(root, 'gitlink-repo'));
      checkGit(runGit, join(root, 'gitlink-repo'), ['add', 'entry.js']);
      checkGit(runGit, join(root, 'gitlink-repo'), ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', 'commit', '-m', 'Fixture']);
      checkGit(runGit, root, ['add', 'gitlink-repo']);
      const ignores = ['settings-only.ts', 'src/\\!lit.js', 'src/\\!(lit).js'].map((pattern) => ({ pattern, reason: 'Generated file' }));
      write(root, KIT_LINT_SETTINGS, JSON.stringify({ schema: 1, ignores }));
      const settings = { ...SETTINGS_DEFAULTS, ignores };
      const result = readRunFiles({ root, settings, runGit, findGitEntry: (directory) => findGit(directory, GIT_DIR) });
      assert.deepEqual(result.files, expected);
      for (const folder of ['build/', 'out\\[1\\]/']) assert.ok(result.ignores.includes(folder), folder);
      for (const file of ['build/out.js', 'build/sub/deep.js', 'out\\[1\\]/a.js']) assert.ok(!result.ignores.includes(file), file);
      await checkLinted(root, result.files, await loadConfig(root));
    });
  });
});

describe('spec:kit-lint/S6 run files without git and read failures', () => {
  for (const absent of ['entry', 'binary']) {
    it(`uses only the root ignore file when the git ${absent} is absent`, async () => {
      const { readRunFiles } = await import('./ignores.mjs');
      const { SETTINGS_DEFAULTS } = await import('./settings.mjs');
      const { GIT_DIR, GITIGNORE } = await import('../shared/index.mjs');
      await withRoot(async (root, home) => {
        write(root, GITIGNORE, '/ignored.js  \n[ab]-class.js\n[[:digit:]]-class.js\n');
        write(root, join('nested', GITIGNORE), 'kept.js\n');
        for (const path of ['ignored.js', 'kept.js', 'nested/kept.js', 'a-class.js', '1-class.js', 'c-class.js']) write(root, path);
        if (absent === 'binary') mkdirSync(join(root, GIT_DIR));
        else assert.equal(findGit(root, GIT_DIR), undefined, 'no ancestor may have a git entry');
        const result = readRunFiles({
          root, settings: SETTINGS_DEFAULTS,
          runGit: () => {
            assert.equal(absent, 'binary', 'git must not run when no entry stands');
            return { error: Object.assign(new Error('git ENOENT'), { code: 'ENOENT' }), status: null, signal: null, stdout: '', stderr: '' };
          },
          findGitEntry: (directory) => findGit(directory, GIT_DIR),
        });
        assert.deepEqual(result.files, ['c-class.js', 'kept.js', 'nested/kept.js']);
        const loadWithoutGit = async () => {
          const oldPath = process.env.PATH;
          const emptyPath = join(home, 'empty-path');
          mkdirSync(emptyPath);
          try {
            process.env.PATH = emptyPath;
            return await loadConfig(root);
          } finally {
            if (oldPath === undefined) delete process.env.PATH;
            else process.env.PATH = oldPath;
          }
        };
        const array = absent === 'binary' ? await loadWithoutGit() : await loadConfig(root);
        await checkLinted(root, result.files, array);
      });
    });
  }

  const refusals = [
    ['spawn failure', { error: Object.assign(new Error('EACCES'), { code: 'EACCES' }), status: null, signal: null, stdout: '', stderr: '' }, /EACCES/i],
    ['signal', { status: null, signal: 'SIGTERM', stdout: '', stderr: '' }, /SIGTERM|signal/i],
    ['refused repository', { status: 128, signal: null, stdout: '', stderr: 'fatal: detected dubious ownership' }, /dubious ownership|128/i],
    ['not a work tree', { status: 128, signal: null, stdout: '', stderr: 'fatal: not a git repository' }, /not a git repository|128/i],
    ['empty answer', { status: 0, signal: null, stdout: '', stderr: '' }, /empty|work.tree|no path/i],
    ['missing work tree', { status: 0, signal: null, stdout: '/nonexistent-work-tree\n', stderr: '' }, /ENOENT/],
    ['thrown spawn failure', () => { throw Object.assign(new Error('EACCES'), { code: 'EACCES' }); }, /EACCES/],
  ];
  for (const [label, outcome, cause] of refusals) {
    it(`fails closed on ${label} when a git entry stands`, async () => {
      const { readRunFiles } = await import('./ignores.mjs');
      const { SETTINGS_DEFAULTS } = await import('./settings.mjs');
      const { GIT_DIR } = await import('../shared/index.mjs');
      await withRoot((root) => {
        mkdirSync(join(root, GIT_DIR));
        assert.throws(() => readRunFiles({
          root, settings: SETTINGS_DEFAULTS, runGit: typeof outcome === 'function' ? outcome : () => outcome, findGitEntry: (directory) => findGit(directory, GIT_DIR),
        }), (error) => {
          assert.match(error.message, /\bgit [a-z-]+/);
          assert.match(error.message, cause);
          return true;
        });
      });
    });
  }

  it('refuses an unreadable root ignore file by name', async () => {
    const { readRunFiles } = await import('./ignores.mjs');
    const { SETTINGS_DEFAULTS } = await import('./settings.mjs');
    const { GIT_DIR, GITIGNORE } = await import('../shared/index.mjs');
    await withRoot((root) => {
      assert.equal(findGit(root, GIT_DIR), undefined);
      mkdirSync(join(root, GITIGNORE));
      assert.throws(() => readRunFiles({
        root, settings: SETTINGS_DEFAULTS, runGit: () => assert.fail('git must not run'),
        findGitEntry: (directory) => findGit(directory, GIT_DIR),
      }), (error) => error.message.includes(join(root, GITIGNORE)));
    });
  });
});
