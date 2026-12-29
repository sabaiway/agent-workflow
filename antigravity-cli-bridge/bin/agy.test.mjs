import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, chmodSync, rmSync, existsSync, readdirSync, symlinkSync, readFileSync, openSync, closeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, execFile } from 'node:child_process';
import { REMOVE_SANDBOX, SETTINGS_OPTION, extractSettingsArguments } from './agy-review-harness.test.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const WRAPPER = join(HERE, 'agy.sh');
const MANIFEST = JSON.parse(readFileSync(join(HERE, '..', 'capability.json'), 'utf8'));
const DIRECT_PROMPT = 'hello';

// Build a sandbox HOME whose ~/.local/bin holds a STUB `agy`. The wrapper prepends
// "$HOME/.local/bin" to PATH, so it resolves our stub instead of the real binary — no network,
// no real subscription CLI, fully hermetic.
const makeSandbox = (stubBody) => {
  const home = mkdtempSync(join(tmpdir(), 'agy-wrapper-test-'));
  const bin = join(home, '.local', 'bin');
  mkdirSync(bin, { recursive: true });
  const stub = join(bin, 'agy');
  writeFileSync(stub, stubBody, { mode: 0o755 });
  chmodSync(stub, 0o755);
  return home;
};

const runWrapper = (home, { env = {}, args = [DIRECT_PROMPT], wrapper = WRAPPER, stdio } = {}) =>
  spawnSync('bash', [wrapper, ...args], {
    // TMPDIR rides along so the wrapper's mktemp keeps working when the suite itself runs inside
    // an OS sandbox whose /tmp is read-only (only $TMPDIR is writable there).
    env: { HOME: home, PATH: `${join(home, '.local', 'bin')}:${process.env.PATH}`, TMPDIR: process.env.TMPDIR ?? '/tmp', ...env },
    encoding: 'utf8',
    timeout: 20000,
    stdio,
  });

// Async twin of runWrapper for the sleep-bound suites below: spawnSync BLOCKS the event loop
// and would serialize the deliberate timeout waits; the async form lets a concurrent describe
// overlap them (the waiting children are idle, not CPU-bound). Same spawn contract.
const runWrapperAsync = (home, env, prompt = 'hello') =>
  new Promise((done) => {
    execFile('bash', [WRAPPER, prompt], {
      env: { HOME: home, PATH: `${join(home, '.local', 'bin')}:${process.env.PATH}`, TMPDIR: process.env.TMPDIR ?? '/tmp', ...env },
      encoding: 'utf8',
      timeout: 20000,
    }, (error, stdout, stderr) => done({ status: error ? (error.code ?? 1) : 0, stdout, stderr }));
  });

const HARD_CAP_ERROR = `error: agy exceeded the hard cap AGY_HARD_TIMEOUT=2s and was terminated (exit 124).
       This usually means a heavy '--add-dir' agentic run, or a run looping.
       Retry with a narrower, self-contained prompt without --add-dir. Raise AGY_HARD_TIMEOUT
       only if the run is healthy.
`;
const HARD_CAP_EXIT = 124;
const FORCED_KILL_EXIT = 137;
const FORCED_KILL_ERROR = `error: agy was killed by force (exit 137): by the time cap, where the run had one, or by the system,
       for example for lack of memory. The exit code does not tell which.
`;
const SELF_KILLING_STUB = '#!/usr/bin/env bash\nkill -KILL $$\n';
const UNREACHED_CAP = '10s';
const UNREACHED_CAP_ENVIRONMENT = { AGY_HARD_TIMEOUT: UNREACHED_CAP, AGY_TIMEOUT: UNREACHED_CAP, AGY_MODEL: '' };
const WRAPPER_ERROR_PREFIX = 'error: ';

const wrapperErrorStart = new RegExp('^.*?' + WRAPPER_ERROR_PREFIX, 'm');
const getWrapperError = (stderr) => stderr.slice(stderr.search(wrapperErrorStart));

describe('agy.sh — hard wall-clock cap (timeout(1))', { concurrency: true }, () => {
  it('kills a hung agy at AGY_HARD_TIMEOUT, leaves 124 and prints exactly the cap lines (another non-zero status or message passed as the cap)', async () => {
    const home = makeSandbox('#!/usr/bin/env bash\nsleep 30\n');
    const started = Date.now();
    const r = await runWrapperAsync(home, { AGY_HARD_TIMEOUT: '2s', AGY_TIMEOUT: '2s', AGY_MODEL: '' });
    const elapsed = Date.now() - started;
    rmSync(home, { recursive: true, force: true });
    assert.ok(elapsed < 13000, `wrapper must return well under the kill-after window, took ${elapsed}ms`);
    assert.equal(r.status, HARD_CAP_EXIT, r.stderr);
    assert.ok(/exceeded the hard cap/.test(r.stderr) && !/faster model/i.test(r.stderr), `must explain the hard-cap kill and never send the run to a faster model: ${r.stderr}`);
    assert.equal(getWrapperError(r.stderr), HARD_CAP_ERROR);
  });

  it('keeps the status of an agy killed by force and never blames the cap for it (137 read as 124)', async (context) => {
    const home = makeSandbox(SELF_KILLING_STUB);
    context.after(() => rmSync(home, REMOVE_SANDBOX));
    const forcedKill = await runWrapperAsync(home, UNREACHED_CAP_ENVIRONMENT);
    assert.equal(forcedKill.status, FORCED_KILL_EXIT, forcedKill.stderr);
    assert.equal(getWrapperError(forcedKill.stderr), FORCED_KILL_ERROR);
  });

  it('passes a fast agy run through unchanged (exit 0, stdout preserved)', async () => {
    const home = makeSandbox('#!/usr/bin/env bash\necho "OK reply"\nexit 0\n');
    const r = await runWrapperAsync(home, UNREACHED_CAP_ENVIRONMENT);
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, `expected clean exit, got ${r.status}; stderr=${r.stderr}`);
    assert.match(r.stdout, /OK reply/);
  });

  it('propagates a non-timeout agy failure code verbatim (no false hard-cap message)', async () => {
    const home = makeSandbox('#!/usr/bin/env bash\necho "boom" >&2\nexit 3\n');
    const r = await runWrapperAsync(home, UNREACHED_CAP_ENVIRONMENT);
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 3, 'a genuine agy failure code must pass through');
    assert.doesNotMatch(r.stderr, /exceeded the hard cap/, 'must not mislabel a non-timeout failure');
  });

  // The review child seam (flow-orchestration Phase 4): agy-review fails CLOSED at ITS preflight,
  // but this child re-resolves the binary — the seam closes the delete-between window; the legacy
  // warn+uncapped lane stays for direct agy-run use.
  it('AGY_REQUIRE_TIMEOUT_BIN=1 fails CLOSED without a capping binary; the legacy lane stays without the seam', async () => {
    const home = makeSandbox('#!/usr/bin/env bash\necho "OK reply"\nexit 0\n');
    const farm = makePathWithout(FARM_ROOT, ['agy', 'timeout', 'gtimeout']);
    const path = `${join(home, '.local', 'bin')}:${farm}`;
    const sealed = await runWrapperAsync(home, { PATH: path, AGY_MODEL: '', AGY_REQUIRE_TIMEOUT_BIN: '1' });
    assert.equal(sealed.status, 127, 'the seam turns the uncapped lane into a refusal');
    assert.match(sealed.stderr, /fails CLOSED/);
    assert.doesNotMatch(sealed.stdout, /OK reply/, 'agy never runs under the sealed lane');
    const legacy = await runWrapperAsync(home, { PATH: path, AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.equal(legacy.status, 0, 'without the seam the legacy warn+uncapped lane is unchanged');
    assert.match(legacy.stderr, /WITHOUT a hard wall-clock cap/);
    assert.match(legacy.stdout, /OK reply/);
  });
});

// A stub that records (via a SENTINEL file) whether agy was actually invoked, so a
// "guard fires" test can prove the wrapper exited BEFORE spending a run. When the
// argv-byte guard trips, the sentinel must be absent.
const RECORDING_STUB = [
  '#!/usr/bin/env bash',
  'if [[ -n "${AGY_STUB_SENTINEL:-}" ]]; then printf invoked > "$AGY_STUB_SENTINEL"; fi',
  'echo "OK reply"',
  'exit 0',
  '',
].join('\n');

// Records the full argv it was invoked with, one token per line.
const ARGV_STUB = [
  '#!/usr/bin/env bash',
  'if [[ -n "${AGY_STUB_ARGV:-}" ]]; then { for a in "$@"; do printf "%s\\n" "$a"; done; } > "$AGY_STUB_ARGV"; fi',
  'echo "OK reply"',
  'exit 0',
  '',
].join('\n');

// Run the wrapper with an explicit argv (so a `@file` / `-` prompt form can be passed)
// and optional stdin. AGY_MODEL='' drops --model so the stub argv stays clean.
const runArgs = (home, { args, env = {}, input } = {}) =>
  spawnSync('bash', [WRAPPER, ...args], {
    env: { HOME: home, PATH: `${join(home, '.local', 'bin')}:${process.env.PATH}`, TMPDIR: process.env.TMPDIR ?? '/tmp', AGY_MODEL: '', ...env },
    encoding: 'utf8',
    timeout: 20000,
    input,
  });

const PADDED_FILE_CEILING = '0080';
const LARGE_FILE_PROMPT = 'big.md';
const BYTE_CEILING_REFUSAL = 2;
const LARGE_FILE_PROMPT_BYTES = 500;
const OVER_DEFAULT_PROMPT_BYTES = 121000;
const RAISED_CEILING = '125000';

describe('agy.sh — argv byte-ceiling guard (AGY_MAX_PROMPT_BYTES)', () => {
  const withSentinel = (home) => join(home, 'sentinel');

  it('fires for an @file prompt over a lowered cap with leading zeros (exit 2; agy never invoked)', (context) => {
    const home = makeSandbox(RECORDING_STUB);
    context.after(() => rmSync(home, REMOVE_SANDBOX));
    const promptFile = join(home, LARGE_FILE_PROMPT);
    writeFileSync(promptFile, 'x'.repeat(LARGE_FILE_PROMPT_BYTES));
    const sentinel = withSentinel(home);
    const dispatch = runArgs(home, { args: [`@${promptFile}`], env: { AGY_MAX_PROMPT_BYTES: PADDED_FILE_CEILING, AGY_STUB_SENTINEL: sentinel } });
    assert.equal(dispatch.status, BYTE_CEILING_REFUSAL, dispatch.stderr);
    assert.match(dispatch.stderr, /over AGY_MAX_PROMPT_BYTES=0*80\b/);
    assert.equal(existsSync(sentinel), false);
  });

  it('fires for a stdin (-) prompt over a lowered cap (exit 2; agy never invoked)', () => {
    const home = makeSandbox(RECORDING_STUB);
    const sentinel = withSentinel(home);
    const r = runArgs(home, { args: ['-'], input: 'y'.repeat(500), env: { AGY_MAX_PROMPT_BYTES: '100', AGY_STUB_SENTINEL: sentinel } });
    const invoked = existsSync(sentinel);
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /over AGY_MAX_PROMPT_BYTES=100/);   // same headline as the @file case
    assert.match(r.stderr, /Argument list too long/);         // plus the guidance line
    assert.equal(invoked, false, 'agy must NOT be invoked when the size guard fires');
  });

  it('passes a normal prompt through unchanged under the default ceiling', () => {
    const home = makeSandbox(RECORDING_STUB);
    const sentinel = withSentinel(home);
    const r = runArgs(home, { args: ['a short prompt'], env: { AGY_STUB_SENTINEL: sentinel } });
    const invoked = existsSync(sentinel);
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /OK reply/);
    assert.equal(invoked, true, 'a within-ceiling prompt must reach agy');
  });

  it('an AGY_MAX_PROMPT_BYTES override above the default lets a prompt over the default pass', (context) => {
    const home = makeSandbox(RECORDING_STUB);
    context.after(() => rmSync(home, REMOVE_SANDBOX));
    const promptFile = join(home, LARGE_FILE_PROMPT);
    writeFileSync(promptFile, 'z'.repeat(OVER_DEFAULT_PROMPT_BYTES));
    const sentinel = withSentinel(home);
    const dispatch = runArgs(home, { args: [`@${promptFile}`], env: { AGY_MAX_PROMPT_BYTES: RAISED_CEILING, AGY_STUB_SENTINEL: sentinel } });
    assert.equal(dispatch.status, 0, dispatch.stderr);
    assert.equal(existsSync(sentinel), true);
  });

  it('rejects a non-integer AGY_MAX_PROMPT_BYTES (exit 2; agy never invoked)', () => {
    const home = makeSandbox(RECORDING_STUB);
    const sentinel = withSentinel(home);
    const r = runArgs(home, { args: ['hi'], env: { AGY_MAX_PROMPT_BYTES: 'abc', AGY_STUB_SENTINEL: sentinel } });
    const invoked = existsSync(sentinel);
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /not a non-negative integer/);
    assert.equal(invoked, false, 'a malformed ceiling must fail loud before invoking agy');
  });

  it('rejects an AGY_MAX_PROMPT_BYTES raised above the OS single-argv ceiling (exit 2; agy never invoked)', () => {
    const home = makeSandbox(RECORDING_STUB);
    const sentinel = withSentinel(home);
    const r = runArgs(home, { args: ['hi'], env: { AGY_MAX_PROMPT_BYTES: '200000', AGY_STUB_SENTINEL: sentinel } });
    const invoked = existsSync(sentinel);
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /AGY_MAX_PROMPT_BYTES=200000 is over the 131000 bytes this wrapper allows/);
    assert.equal(invoked, false, 'raising the ceiling past the OS limit must fail loud, not pass through to E2BIG');
  });
});

// ── --help (candidate C only — the probe role is not dispatched by any activity
// slot, so this help is authored in the wrapper, NOT manifest-pinned; the lighter
// guard pins pre-preflight reachability + the documented usage forms). ──────────

// A PATH farm mirroring the real one MINUS the named binaries — so the reachability claim
// ("--help needs no agy/git") holds even on a host that has the real CLIs installed.
// Ported from agy-review.test.mjs (inline: each bridge test file stays standalone).
const makePathWithout = (root, exclude = []) => {
  const skip = new Set(exclude);
  const dir = mkdtempSync(join(root, 'nobin-'));
  for (const d of (process.env.PATH || '').split(':').filter(Boolean)) {
    let names;
    try { names = readdirSync(d); } catch { continue; }
    for (const name of names) {
      if (skip.has(name)) continue;
      const link = join(dir, name);
      if (existsSync(link)) continue;
      try { symlinkSync(resolve(d, name), link); } catch { /* dup / race — ignore */ }
    }
  }
  return dir;
};

// The farm is READ-ONLY per invocation — built ONCE and shared (a per-call rebuild is thousands
// of symlinks).
const FARM_ROOT = mkdtempSync(join(tmpdir(), 'agy-farm-'));
after(() => rmSync(FARM_ROOT, { recursive: true, force: true }));
const FARM = makePathWithout(FARM_ROOT, ['agy', 'git']);

describe('agy.sh — --help (pre-preflight, candidate C)', () => {
  it('--help and -h exit 0 with NO agy on PATH and name the documented usage', () => {
    for (const arg of ['--help', '-h']) {
      // A bare HOME with no ~/.local/bin/agy stub AND a PATH farm stripped of agy/git —
      // the help must not need the CLI even when the host has a real agy installed.
      const home = mkdtempSync(join(tmpdir(), 'agy-help-'));
      const r = spawnSync('bash', [WRAPPER, arg], {
        env: { HOME: home, PATH: FARM },
        encoding: 'utf8',
        timeout: 15000,
      });
      rmSync(home, { recursive: true, force: true });
      assert.equal(r.status, 0, `${arg}: ${r.stderr}`);
      assert.equal(r.stderr, '', `${arg} prints nothing to stderr`);
      assert.match(r.stdout, /Usage:/);
      assert.match(r.stdout, /agy-run "your prompt"/);
      assert.match(r.stdout, /agy-run @path\/to\/prompt\.md/);
      assert.match(r.stdout, /agy-run <prompt\|-\|@file> -- <extra agy flags\.\.\.>/);
    }
  });

  // D3b: what Phase 4 retires is the AUTOMATICALLY-CONSTRUCTED --add-dir inside `agy-review code`.
  // The PUBLIC passthrough contract is deliberately preserved: agy-run is a thin, flow-agnostic
  // wrapper and an operator who asks for --add-dir explicitly still gets it.
  it('agy-run keeps the direct --add-dir passthrough (the retirement is scoped to the review offload)', () => {
    const home = makeSandbox(ARGV_STUB);
    const argvFile = join(home, 'argv');
    const r = runArgs(home, { args: ['prompt', '--', '--add-dir', '.'], env: { AGY_STUB_ARGV: argvFile } });
    const argv = existsSync(argvFile) ? readFileSync(argvFile, 'utf8') : '';
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    assert.match(argv, /(^|\n)--add-dir(\n|$)/, 'an operator-supplied --add-dir still reaches agy');
    assert.match(argv, /(^|\n)\.(\n|$)/, 'with its argument intact');
  });

  it('--help after the -- separator is passthrough payload, never intercepted', () => {
    const home = makeSandbox(RECORDING_STUB);
    const sentinel = join(home, 'sentinel');
    const r = runArgs(home, { args: ['prompt', '--', '--help'], env: { AGY_STUB_SENTINEL: sentinel } });
    const invoked = existsSync(sentinel);
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stdout, /Usage:/, 'help is keyed on the FIRST argument only');
    assert.equal(invoked, true, 'the run must proceed to agy with the payload');
  });
});

// ── bridge settings file (bridges 2.3.0) ─────────────────────────────────────────
// ${XDG_CONFIG_HOME:-$HOME/.config}/agent-workflow/bridge-settings.conf holds KEY=VALUE
// lines, PARSED (never sourced). Precedence: explicit env (even empty: KEY= disables the
// knob) > file > built-in default. agy-run APPLIES only AGY_HARD_TIMEOUT and RECOGNIZES
// the whole registry. HOME is the sandbox home, so the default path is hermetic per test.

const writeSettings = (home, text) => {
  const dir = join(home, '.config', 'agent-workflow');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'bridge-settings.conf');
  writeFileSync(file, text);
  return file;
};
const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;

describe('agy.sh — bridge settings file (bridges 2.3.0)', { concurrency: true }, () => {
  it('a file-set AGY_HARD_TIMEOUT is effective (killed at the file cap)', async () => {
    const home = makeSandbox('#!/usr/bin/env bash\nsleep 5\n');
    writeSettings(home, 'AGY_HARD_TIMEOUT=2s\n');
    const r = await runWrapperAsync(home, { AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.notEqual(r.status, 0, 'the file cap must apply when the env is unset');
    assert.match(r.stderr, /exceeded the hard cap AGY_HARD_TIMEOUT=2s/);
  });

  it('env overrides file: env=2s file=10m → killed at the env cap', async () => {
    const home = makeSandbox('#!/usr/bin/env bash\nsleep 5\n');
    writeSettings(home, 'AGY_HARD_TIMEOUT=10m\n');
    const r = await runWrapperAsync(home, { AGY_HARD_TIMEOUT: '2s', AGY_TIMEOUT: '2s', AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.notEqual(r.status, 0, 'the env cap (2s) must win over the file cap (10m)');
    assert.match(r.stderr, /exceeded the hard cap AGY_HARD_TIMEOUT=2s/);
  });

  it('an EXPLICITLY EMPTY env (AGY_HARD_TIMEOUT=) disables the file knob for one run', async () => {
    const home = makeSandbox('#!/usr/bin/env bash\nsleep 3\necho "OK reply"\n');
    writeSettings(home, 'AGY_HARD_TIMEOUT=2s\n');
    const r = await runWrapperAsync(home, { AGY_HARD_TIMEOUT: '', AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, `built-in default must apply (not the 2s file cap): ${r.stderr}`);
    assert.match(r.stdout, /OK reply/);
  });

  it('duplicate key → the LAST occurrence wins (10m then 2s → killed at 2s)', async () => {
    const home = makeSandbox('#!/usr/bin/env bash\nsleep 5\n');
    writeSettings(home, 'AGY_HARD_TIMEOUT=10m\nAGY_HARD_TIMEOUT=2s\n');
    const r = await runWrapperAsync(home, { AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /exceeded the hard cap AGY_HARD_TIMEOUT=2s/);
  });

  it('an invalid duration warns and falls back to the built-in default', async () => {
    const home = makeSandbox(RECORDING_STUB);
    writeSettings(home, 'AGY_HARD_TIMEOUT=abc\n');
    const r = await runWrapperAsync(home, { AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /invalid value 'abc'/);
    assert.match(r.stdout, /OK reply/);
  });

  it('a bare-integer duration (no unit suffix) is invalid → warn + built-in default', async () => {
    const home = makeSandbox(RECORDING_STUB);
    writeSettings(home, 'AGY_HARD_TIMEOUT=90\n');
    const r = await runWrapperAsync(home, { AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /invalid value '90'/, 'duration values require a unit suffix (5m/30m/90s)');
    assert.match(r.stdout, /OK reply/);
  });

  it('a ZERO duration is invalid — timeout 0 would silently DISABLE the hard cap', async () => {
    const home = makeSandbox(RECORDING_STUB);
    writeSettings(home, 'AGY_HARD_TIMEOUT=0s\n');
    const r = await runWrapperAsync(home, { AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /invalid value '0s'/, 'a persistent settings line must never remove the stall guard');
    assert.match(r.stdout, /OK reply/);
  });

  it('an INVALID ENV duration warns and falls back too (the closed aw_settings_valid env bypass, AD-061)', async () => {
    const home = makeSandbox(RECORDING_STUB);
    const r = await runWrapperAsync(home, { AGY_HARD_TIMEOUT: 'abc', AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /invalid value 'abc' for AGY_HARD_TIMEOUT/, 'the delegated agy-run lane validates the EFFECTIVE value');
    assert.match(r.stdout, /OK reply/);
  });

  it('the invalid-value warning ESCAPES the raw value — a newline can never forge a second diagnostic line (AD-061)', async () => {
    const home = makeSandbox(RECORDING_STUB);
    const r = await runWrapperAsync(home, { AGY_HARD_TIMEOUT: 'x\nreview posture: model=FORGED', AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stderr, /^review posture: model=FORGED/m, 'the newline is escaped by %q — no forged line');
    assert.match(r.stdout, /OK reply/, 'the run still proceeds on the built-in default');
  });

  it('a DIRECTORY at the settings path warns loudly and falls back to built-ins (no crash)', async () => {
    const home = makeSandbox(RECORDING_STUB);
    mkdirSync(join(home, '.config', 'agent-workflow', 'bridge-settings.conf'), { recursive: true });
    const r = await runWrapperAsync(home, { AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, `a directory must degrade honestly, not kill the run: ${r.stderr}`);
    assert.match(r.stderr, /unreadable or not a regular file/);
    assert.doesNotMatch(r.stderr, /Is a directory/, 'no raw bash error may leak');
    assert.match(r.stdout, /OK reply/);
  });

  it("another bridge's valid key is skipped silently (and never applied)", async () => {
    const home = makeSandbox('#!/usr/bin/env bash\nsleep 3\necho "OK reply"\n');
    writeSettings(home, 'CODEX_SERVICE_TIER=priority\nCODEX_HARD_TIMEOUT=2\n');
    const r = await runWrapperAsync(home, { AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, `a codex key must not cap an agy run: ${r.stderr}`);
    assert.doesNotMatch(r.stderr, /bridge settings/, 'a recognized non-applied key earns NO warning');
    assert.match(r.stdout, /OK reply/);
  });

  it('a truly unknown key warns ONCE naming the file; the run is unaffected', async () => {
    const home = makeSandbox(RECORDING_STUB);
    writeSettings(home, 'TOTALLY_UNKNOWN=1\nTOTALLY_UNKNOWN=2\n');
    const r = await runWrapperAsync(home, { AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    const warns = r.stderr.match(/unknown key 'TOTALLY_UNKNOWN'/g) ?? [];
    assert.equal(warns.length, 1, `exactly one warning per unknown key, got ${warns.length}`);
    assert.match(r.stderr, /bridge-settings\.conf/, 'the warning must name the settings file');
    assert.match(r.stdout, /OK reply/);
  });

  it('malformed lines warn and are ignored; comments and blank lines are silent', async () => {
    const home = makeSandbox(RECORDING_STUB);
    writeSettings(home, '# a comment\n\nNOT A KEY VALUE LINE\n');
    const r = await runWrapperAsync(home, { AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    const malformed = r.stderr.match(/malformed line/g) ?? [];
    assert.equal(malformed.length, 1, 'comments/blank lines must NOT count as malformed');
    assert.match(r.stdout, /OK reply/);
  });

  it('an existing-but-unreadable file warns loudly and falls back to built-ins', { skip: isRoot }, async () => {
    const home = makeSandbox(RECORDING_STUB);
    const file = writeSettings(home, 'AGY_HARD_TIMEOUT=2s\n');
    chmodSync(file, 0o000);
    const r = await runWrapperAsync(home, { AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /unreadable/);
    assert.match(r.stdout, /OK reply/);
  });

  it('a settings line can NEVER execute code (command-substitution payload inert)', async () => {
    const home = makeSandbox(RECORDING_STUB);
    const pwned = join(home, 'pwned');
    writeSettings(home, `AGY_HARD_TIMEOUT=$(touch ${pwned})\nEVIL_KEY=\`touch ${pwned}2\`\n`);
    const r = await runWrapperAsync(home, { AGY_MODEL: '' });
    const executed = existsSync(pwned) || existsSync(`${pwned}2`);
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(executed, false, 'file content must be parsed, never evaluated');
    assert.match(r.stdout, /OK reply/);
  });

  it('no file → byte-identical behaviour to today (no settings chatter)', async () => {
    const home = makeSandbox(RECORDING_STUB);
    const r = await runWrapperAsync(home, { AGY_MODEL: '' });
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stderr, /bridge settings/);
    assert.match(r.stdout, /OK reply/);
  });
});

// ── the wrapper's OWN default model (fork (a), round-1 council F3) ────────────────
const CALLER_SETTINGS = ' { "label": "two  spaces",\t"toolPermission": "strict" } ';
const CAPTURED_ARGUMENTS = 'argv.txt';
const SETTINGS_FORMS = [
  { label: 'no settings option', settings: [] },
  { label: 'a separate caller settings value', settings: [SETTINGS_OPTION, CALLER_SETTINGS] },
  { label: 'a joined caller settings value', settings: [`${SETTINGS_OPTION}=${CALLER_SETTINGS}`] },
];

const CALLER_DESCRIPTORS = [7, 8];
const UNUSED_DESCRIPTORS = ['ignore', 'ignore', 'ignore', 'ignore'];
const CALLER_TEXT = 'held by the caller';
const CATALOG_READ_MARK = 'catalog-read';
const descriptorStub = [
  '#!/usr/bin/env bash',
  `if [[ "$1" == models ]]; then : >"$HOME/${CATALOG_READ_MARK}"; printf '%s\\t%s\\n' '${MANIFEST.posture.model}' offered; exit 0; fi`,
  'printf "7:%s\\n8:%s\\n" "$(cat <&7)" "$(cat <&8)"',
  '',
].join('\n');

describe('agy.sh — default model id and direct settings passthrough — spec:agy-review-boundary/S2', () => {
  for (const { label, settings } of SETTINGS_FORMS) {
    it(`a direct run uses the default id and carries ${label}`, (context) => {
      const home = makeSandbox(ARGV_STUB);
      context.after(() => rmSync(home, REMOVE_SANDBOX));
      const argvFile = join(home, CAPTURED_ARGUMENTS);
      const args = settings.length === 0 ? [DIRECT_PROMPT] : [DIRECT_PROMPT, '--', ...settings];
      const dispatch = runWrapper(home, { args, env: { AGY_STUB_ARGV: argvFile } });
      assert.equal(dispatch.status, 0, dispatch.stderr);
      const argumentsPassed = readFileSync(argvFile, 'utf8').split('\n');
      const modelIndex = argumentsPassed.indexOf('--model');
      assert.notEqual(modelIndex, -1);
      assert.equal(argumentsPassed[modelIndex + 1], MANIFEST.posture.model);
      assert.deepEqual(extractSettingsArguments(argumentsPassed), settings);
    });
  }

  it('a direct run through its managed symlink finds its sibling, reads the catalog and leaves the caller\'s descriptors to agy', (context) => {
    const home = makeSandbox(descriptorStub);
    context.after(() => rmSync(home, REMOVE_SANDBOX));
    const callerFile = join(home, 'caller.txt');
    writeFileSync(callerFile, CALLER_TEXT);
    const descriptors = CALLER_DESCRIPTORS.map(() => openSync(callerFile, 'r'));
    context.after(() => descriptors.forEach((descriptor) => closeSync(descriptor)));
    const link = join(home, '.local', 'bin', 'agy-run');
    symlinkSync(WRAPPER, link);
    const dispatch = runWrapper(home, { wrapper: link, stdio: ['ignore', 'pipe', 'pipe', ...UNUSED_DESCRIPTORS, ...descriptors] });
    assert.equal(dispatch.status, 0, dispatch.stderr);
    assert.equal(existsSync(join(home, CATALOG_READ_MARK)), true);
    assert.equal(dispatch.stdout.trim(), CALLER_DESCRIPTORS.map((number) => `${number}:${CALLER_TEXT}`).join('\n'));
  });

  it("explicit AGY_MODEL='' drops --model entirely (settings.json takes over)", () => {
    const home = makeSandbox(ARGV_STUB);
    const argvFile = join(home, 'argv.txt');
    const r = runWrapper(home, { env: { AGY_MODEL: '', AGY_STUB_ARGV: argvFile } });
    const argv = readFileSync(argvFile, 'utf8');
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(argv, /^--model$/m, 'an explicit empty model never emits --model');
  });
});

// ── settings surface ⟷ manifest (drift guard, D6) ────────────────────────────────
// agy-run's --help stays candidate-C (not contract-pinned), but its SETTINGS surface
// is manifest-pinned like the other three wrappers: the Settings help section and the
// shell constants (registry / applied subset / typed validation arms) stay set-equal
// to the bridges' capability.json `settings` blocks. The sibling manifest path
// resolves identically in the repo layout and in the kit's bridges/ mirror layout.
const SETTINGS_HEADER = 'Settings file (KEY=VALUE, parsed never sourced; env wins over file, file wins over built-in default):';
const ALL_SETTINGS = [MANIFEST, ...['codex-cli-bridge', 'typesafe-jev-bridge'].map((bridge) =>
  JSON.parse(readFileSync(join(HERE, '..', '..', bridge, 'capability.json'), 'utf8')))].flatMap((manifest) => manifest.settings ?? []);
const SETTINGS_CMD = 'agy-run';
const setEq = (got, want, msg) => assert.deepEqual([...got].sort(), [...want].sort(), msg);
const helpSection = (text, header) => {
  const lines = text.split('\n');
  const i = lines.findIndex((l) => l.trim() === header);
  assert.notEqual(i, -1, `--help must carry a "${header}" section`);
  const out = [];
  for (let j = i + 1; j < lines.length; j += 1) {
    if (lines[j].trim() === '') break;
    out.push(lines[j].trim());
  }
  return out;
};

describe('agy.sh — settings surface ⟷ manifest (D6, manifest-pinned)', () => {
  const runHelpText = () => {
    const home = mkdtempSync(join(tmpdir(), 'agy-settings-help-'));
    const r = spawnSync('bash', [WRAPPER, '--help'], {
      env: { HOME: home, PATH: FARM },
      encoding: 'utf8',
      timeout: 15000,
    });
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };

  it('--help Settings section keys set-EQUAL the manifest appliesTo subset', () => {
    const section = helpSection(runHelpText(), SETTINGS_HEADER);
    const got = section.filter((l) => /^[A-Z][A-Z0-9_]+ —/.test(l)).map((l) => l.split(' ')[0]);
    const want = (MANIFEST.settings ?? []).filter((s) => s.kind !== 'posture' && s.appliesTo.includes(SETTINGS_CMD)).map((s) => s.key);
    assert.ok(want.length > 0, 'the manifest must declare settings for this wrapper');
    setEq(got, want, 'help Settings keys ⟷ manifest settings.appliesTo');
    assert.ok(section.some((l) => l.includes('agent-workflow/bridge-settings.conf')), 'the section names the settings file');
  });

  const source = readFileSync(WRAPPER, 'utf8');

  it('aw_settings_known carries exactly the UNION of three bridges settings keys', () => {
    const m = source.match(/aw_settings_known\(\) \{\n  case " ([^"]+) " in/);
    assert.ok(m, 'aw_settings_known registry case not found');
    assert.ok(ALL_SETTINGS.some((s) => s.key === 'JEV_MODEL'), 'the three-manifest union must include JEV_MODEL');
    setEq(m[1].trim().split(/\s+/), ALL_SETTINGS.map((s) => s.key), 'shell registry ⟷ three-manifest union');
  });

  it('AW_SETTINGS_APPLIED equals the manifest appliesTo subset for this wrapper', () => {
    const m = source.match(/^AW_SETTINGS_APPLIED="([^"]*)"$/m);
    assert.ok(m, 'AW_SETTINGS_APPLIED not found');
    const want = ALL_SETTINGS.filter((s) => s.kind !== 'posture' && s.appliesTo.includes(SETTINGS_CMD)).map((s) => s.key);
    assert.ok(want.length > 0);
    setEq(m[1].trim().split(/\s+/), want, 'applied subset ⟷ manifest appliesTo');
  });

  it('aw_settings_valid arms carry the manifest typed constants per key', () => {
    const body = source.match(/aw_settings_valid\(\) \{[\s\S]*?\n\}/);
    assert.ok(body, 'aw_settings_valid not found');
    const armKeys = [...body[0].matchAll(/^    ([A-Z][A-Z0-9_]*)\)/gm)].map((x) => x[1]);
    setEq(armKeys, ALL_SETTINGS.filter((s) => s.kind !== 'posture').map((s) => s.key), 'validation arms ⟷ manifest keys (a posture key is read by aw_read_posture, never validated here)');
    for (const s of ALL_SETTINGS.filter((x) => x.kind !== 'posture')) {
      const arm = body[0].match(new RegExp(`^    ${s.key}\\) (.*) ;;$`, 'm'));
      assert.ok(arm, `no validation arm for ${s.key}`);
      if (s.kind === 'enum') for (const v of s.values) assert.ok(arm[1].includes(`"${v}"`), `${s.key}: enum value '${v}' not pinned`);
      if (s.kind === 'integer') {
        // Issue-012 refactor: min/max are pinned as the aw_int_in_range helper's positional bounds
        // (`aw_int_in_range "$v" <min> <max>`) — the overflow-safe range check replaced raw arithmetic.
        assert.match(arm[1], new RegExp(`aw_int_in_range "\\$v" ${s.min} ${s.max}\\b`), `${s.key}: min/max ${s.min}/${s.max} not pinned as the aw_int_in_range bounds`);
      }
      if (s.kind === 'boolean') assert.ok(arm[1].includes('"0"') && arm[1].includes('"1"'), `${s.key}: boolean 0/1 not pinned`);
      if (s.kind === 'duration') {
        assert.ok(arm[1].includes('$dur_re'), `${s.key}: duration grammar not pinned`);
        assert.ok(arm[1].includes('$zero_re'), `${s.key}: zero-duration rejection not pinned (timeout 0 disables the cap)`);
      }
    }
  });
});

// ── mode catalog: the contract-free raw mode ⟷ this wrapper (BRIDGE-MODES-CATALOG) ─────
// agy-run is the probe role: it is dispatched by no activity slot and so carries NO manifest
// driving contract (`wrapperContractFor(_, 'probe')` stays null). Its catalog entry therefore
// carries a LITERAL descriptor — the stated exception to no-duplication, because for a
// contract-free mode the catalog IS canonical. That makes the catalog the only thing that can
// drift from this wrapper, so these arms pin it in BOTH directions and then really drive it.
const USAGE_HEADER = 'Usage:';
const PROBE_CMD = 'agy-run';
// The operand slots a rendered invocation form really carries: <angle> and [bracket] placeholders.
// The optional `@` prefix rides WITH the slot — the catalog declares the whole token a user types.
const SLOT_RE = /@?<[^<>]+>|\[[^[\]]*\]/g;

describe('agy.sh — mode catalog ⟷ wrapper reality (the contract-free raw mode)', () => {
  const catalog = MANIFEST.modeCatalog ?? [];
  const probeEntries = catalog.filter((e) => e.role === 'probe');

  const helpText = () => {
    const home = mkdtempSync(join(tmpdir(), 'agy-catalog-help-'));
    const r = spawnSync('bash', [WRAPPER, '--help'], {
      env: { HOME: home, PATH: FARM },
      encoding: 'utf8',
      timeout: 15000,
    });
    rmSync(home, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };

  it('the probe role is cataloged as exactly ONE contract-free primary carrying a literal descriptor', () => {
    assert.equal(probeEntries.length, 1, 'agy-run is one mode — a raw prompt');
    const [entry] = probeEntries;
    assert.equal(entry.kind, 'primary');
    assert.equal(MANIFEST.roles.probe.contract, undefined, 'the probe role carries no driving contract — the catalog must not invent one');
    assert.ok(!Object.hasOwn(entry, 'invocationRefs'), 'a contract-free entry has nothing to reference');
    assert.equal(typeof entry.descriptor, 'string', 'a contract-free entry is canonical for its own form');
  });

  it('the catalog descriptor IS a real --help Usage line (catalog → wrapper: no invented form)', () => {
    const usage = helpSection(helpText(), USAGE_HEADER);
    assert.ok(usage.includes(probeEntries[0].descriptor), `the cataloged form is in no Usage line: ${probeEntries[0].descriptor}`);
  });

  it('every --help Usage line belongs to the cataloged mode (wrapper → catalog: no uncataloged form)', () => {
    const usage = helpSection(helpText(), USAGE_HEADER);
    assert.ok(usage.length > 0, 'the wrapper must document its usage');
    for (const line of usage) {
      assert.ok(line.includes(PROBE_CMD), `Usage line "${line}" invokes something other than the one cataloged mode`);
    }
  });

  it('the catalog operand slots set-EQUAL the slots the cataloged form really carries (both directions)', () => {
    const [entry] = probeEntries;
    const realSlots = new Set(entry.descriptor.match(SLOT_RE) ?? []);
    setEq(new Set((entry.operands ?? []).map((o) => o.slot)), realSlots, 'catalog operands ⟷ the slots the descriptor really carries');
  });

  it('the required operand really accepts every form the catalog says it takes (forward drive)', () => {
    // <prompt|-|@file> is ONE slot with three real spellings — drive all three against the stub.
    const home = makeSandbox('#!/usr/bin/env bash\nprintf "%s" "$*" >"$HOME/argv"\necho FAKE_REPLY\n');
    const promptFile = join(home, 'p.md');
    writeFileSync(promptFile, 'from a file\n');
    const env = { HOME: home, PATH: `${join(home, '.local', 'bin')}:${process.env.PATH}`, TMPDIR: process.env.TMPDIR ?? '/tmp' };
    const drives = [
      { label: 'literal prompt', args: ['inline prompt'], stdin: undefined },
      { label: 'stdin (-)', args: ['-'], stdin: 'from stdin\n' },
      { label: '@file', args: [`@${promptFile}`], stdin: undefined },
    ];
    for (const drive of drives) {
      const r = spawnSync('bash', [WRAPPER, ...drive.args], { env, encoding: 'utf8', timeout: 20000, input: drive.stdin });
      assert.equal(r.status, 0, `${drive.label}: ${r.stderr}`);
      assert.match(r.stdout, /FAKE_REPLY/, `${drive.label} never reached agy`);
    }
    rmSync(home, { recursive: true, force: true });
  });
});
