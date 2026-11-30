import assert from 'node:assert/strict';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { GATES, PACKAGE_JSON } from '../../references/scripts/shared/index.mjs';
import { STATE_PATH, SUPPRESSIONS_PATH, deploy, linkedWorkTree, newRoot, recordSpawn, runFiles, write } from './project-harness.test.mjs';

const SOURCE = 'src/one.js';
const DEFAULT_FLAGS = [];
const APPLY = '--apply';
const REFRESH = '--refresh';
const PRUNE = '--prune';
const MIGRATE = '--migrate';
const CWD = '--cwd';
const HELP = '--help';
const logDeps = () => {
  const lines = [];
  const log = (line) => lines.push(String(line));
  return { lines, log, error: log };
};
const recordReads = () => {
  const reads = [];
  const readFile = (path, options) => {
    reads.push(path);
    return readFileSync(path, options);
  };
  const lstat = (path, options) => {
    reads.push(path);
    return lstatSync(path, options);
  };
  return { reads, readFile, lstat };
};
const modes = [
  { name: 'adopt preview', flags: DEFAULT_FLAGS, expected: 0, match: /--apply/ },
  { name: 'adopt apply', flags: [APPLY], expected: 1, match: /install/ },
  { name: 'refresh preview', flags: [REFRESH], expected: 0, match: /not adopted/ },
  { name: 'refresh apply', flags: [REFRESH, APPLY], expected: 0, match: /not adopted/ },
  { name: 'prune', flags: [PRUNE], expected: 0, match: /not adopted/ },
  { name: 'migrate preview', flags: [MIGRATE], expected: 0, match: /move/i },
];
const argvFor = (flags, { root, placement }) => {
  const cwdArgs = [CWD, root];
  if (placement === 'none') return flags;
  if (placement === 'first') return [...cwdArgs, ...flags];
  if (placement === 'middle') return [flags[0], ...cwdArgs, ...flags.slice(1)];
  return [...flags, ...cwdArgs];
};
const withCwd = (root, check) => {
  const previous = process.cwd();
  process.chdir(root);
  try { return check(); } finally { process.chdir(previous); }
};
const placementsFor = (flags) => {
  if (!flags.length) return ['none', 'first'];
  if (flags.length === 1) return ['none', 'first', 'last'];
  return ['none', 'first', 'middle', 'last'];
};
const dispatchCases = modes.flatMap((mode) => {
  const orders = mode.flags.length > 1 ? [mode.flags, [...mode.flags].reverse()] : [mode.flags];
  return orders.flatMap((flags) => placementsFor(flags).map((placement) => ({ mode, flags, placement })));
});

describe("spec:kit-lint-adopt/S1 the command line: each of the six argument sets with and without --cwd and in either flag order runs its mode, --help alone exits 0 reading nothing, and every other argument set (an unknown argument, a flag given twice, --prune --apply, --migrate --apply, --migrate beside --refresh or --prune, a --cwd with no value or naming no directory, --help beside another argument) exits 2 before the project is read; main returns without exiting; a project that is not a deployment stops at exit 1; the adopt, the refresh and the migration stop in a linked work tree naming the main work tree", () => {
  for (const { mode, flags, placement } of dispatchCases) {
    it(`dispatches ${mode.name} (${flags.join(' ') || 'no flags'}, cwd ${placement})`, async (context) => {
      const { main } = await import('./cli.mjs');
      const root = deploy(newRoot(context));
      write(root, { path: SOURCE, body: 'export const value = 1;' });
      const { lines, log, error } = logDeps();
      const { calls, spawnSync } = recordSpawn();
      const deps = { log, error, spawnSync, readProjectRunFiles: () => runFiles([SOURCE]) };
      const argv = argvFor(flags, { root, placement });
      const code = placement === 'none' ? withCwd(root, () => main(argv, deps)) : main(argv, deps);
      assert.equal(code, mode.expected, lines.join('\n'));
      assert.match(lines.join('\n'), mode.match);
      assert.deepEqual(calls, []);
      for (const path of [STATE_PATH, SUPPRESSIONS_PATH, GATES]) assert.equal(existsSync(join(root, path)), false);
    });
  }

  for (const flags of [[REFRESH], [REFRESH, APPLY]]) {
    it(`distinguishes ${flags.join(' ')} on a recorded project needing installation`, async (context) => {
      const { main } = await import('./cli.mjs');
      const root = deploy(newRoot(context));
      write(root, { path: STATE_PATH, body: { schema: 1, checked: {} } });
      write(root, { path: SUPPRESSIONS_PATH, body: {} });
      write(root, { path: SOURCE, body: 'export const value = 1;' });
      const { lines, log, error } = logDeps();
      const { calls, spawnSync } = recordSpawn();
      const code = main([...flags, CWD, root], { log, error, spawnSync, readProjectRunFiles: () => runFiles([SOURCE]) });
      const apply = flags.includes(APPLY);
      assert.equal(code, apply ? 1 : 0, lines.join('\n'));
      assert.match(lines.join('\n'), apply ? /stopped/ : /changed/);
      assert.match(lines.join('\n'), /install/);
      if (!apply) assert.match(lines.join('\n'), /--refresh --apply/);
      assert.deepEqual(calls, []);
    });
  }

  it('returns 0 for help without reading or spawning', async () => {
    const { main } = await import('./cli.mjs');
    const { lines, log, error } = logDeps();
    const { reads, readFile, lstat } = recordReads();
    const { calls, spawnSync } = recordSpawn();
    assert.equal(main([HELP], { log, error, readFile, lstat, spawnSync }), 0);
    assert.match(lines.join('\n'), /usage/i);
    assert.deepEqual(reads, []);
    assert.deepEqual(calls, []);
  });

  for (const argv of [
    ['--unknown'], [MIGRATE, APPLY], [MIGRATE, REFRESH], [MIGRATE, PRUNE], [MIGRATE, MIGRATE], [APPLY, APPLY], [REFRESH, REFRESH], [PRUNE, PRUNE], [HELP, HELP],
    [PRUNE, APPLY], [PRUNE, REFRESH], [REFRESH, PRUNE, APPLY], [CWD],
    [HELP, APPLY], [REFRESH, HELP], ['positional'],
  ]) {
    it(`rejects ${argv.join(' ')} before reading the project`, async () => {
      const { main } = await import('./cli.mjs');
      const { log, error } = logDeps();
      const { reads, readFile, lstat } = recordReads();
      const { calls, spawnSync } = recordSpawn();
      assert.equal(main(argv, { log, error, readFile, lstat, spawnSync }), 2);
      assert.deepEqual(reads, []);
      assert.deepEqual(calls, []);
    });
  }

  for (const shape of ['missing directory', 'regular file', 'duplicate cwd', 'help with cwd']) {
    it(`rejects ${shape} before reading the project`, async (context) => {
      const { main } = await import('./cli.mjs');
      const root = deploy(newRoot(context));
      const manifest = join(root, PACKAGE_JSON);
      const never = join(root, 'absent');
      const args = {
        'missing directory': [CWD, never],
        'regular file': [CWD, manifest],
        'duplicate cwd': [CWD, root, CWD, root],
        'help with cwd': [HELP, CWD, root],
      }[shape];
      const { log, error } = logDeps();
      const { reads, readFile, lstat } = recordReads();
      const { calls, spawnSync } = recordSpawn();
      assert.equal(main(args, { log, error, readFile, lstat, spawnSync }), 2);
      assert.ok(reads.every((path) => [root, manifest, never].includes(path)));
      assert.deepEqual(calls, []);
    });
  }

  for (const mode of modes) {
    it(`stops ${mode.name} in a non-deployment before reading project inputs`, async (context) => {
      const { main } = await import('./cli.mjs');
      const root = newRoot(context);
      const { lines, log, error } = logDeps();
      const { reads, readFile, lstat } = recordReads();
      const { calls, spawnSync } = recordSpawn();
      const answer = main([...mode.flags, CWD, root], { log, error, readFile, lstat, spawnSync });
      assert.equal(answer, 1);
      assert.match(lines.join('\n'), /deployment|docs\/ai/i);
      assert.ok(!reads.includes(join(root, PACKAGE_JSON)));
      assert.deepEqual(calls, []);
    });
  }

  for (const flags of [DEFAULT_FLAGS, [APPLY], [REFRESH], [REFRESH, APPLY], [MIGRATE]]) {
    it(`linked work tree fixture: stops ${flags.join(' ') || 'adopt preview'} naming the main work tree`, async (context) => {
      const { main } = await import('./cli.mjs');
      const { linked } = await linkedWorkTree(context, (root) => {
        deploy(root);
        write(root, { path: SOURCE, body: 'export const value = 1;' });
        if (flags.includes(REFRESH)) {
          write(root, { path: STATE_PATH, body: { schema: 1, checked: {} } });
          write(root, { path: SUPPRESSIONS_PATH, body: {} });
        }
      });
      const { lines, log, error } = logDeps();
      const answer = main([...flags, CWD, linked], { log, error, readProjectRunFiles: () => runFiles([SOURCE]) });
      assert.equal(answer, 1);
      assert.match(lines.join('\n'), /main work tree/i);
    });
  }
});
