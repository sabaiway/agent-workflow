import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, writeFileSync, symlinkSync, chmodSync, readFileSync, readdirSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateManifest, VALID } from './manifest/validate.mjs';
import { KEY_VARIABLE, keySet, connectLine } from './jev-facts.mjs';
import { loadServiceFragments } from './services/index.mjs';
import {
  expandTilde,
  resolveDir,
  findOnPath,
  probeCredential,
  detectBackend,
  detectBackends,
  formatReport,
  guideFor,
  KNOWN_BACKENDS,
  wrapperCmdFor,
  wrapperContractFor,
  backendCapability,
} from './detect-backends.mjs';

const REPO = fileURLToPath(new URL('../../', import.meta.url)); // …/agent-workflow-kit/tools/ → repo root
const KIT = join(REPO, 'agent-workflow-kit');
const FIX = join(KIT, 'tools', 'manifest', 'fixtures');
const HOME = '/home/u';
const JUDGE = 'typesafe-jev-bridge';
const JUDGE_WRAPPER = 'jev-ask';
const JUDGE_KEY = `judge-canary-${'Q7xZp3'.repeat(6)}`;
const MISSING_KEYS = [undefined, '', '   ', '\u00a0'];
const PRESENT_KEYS = [`  ${JUDGE_KEY}  `, JUDGE_KEY];
const keyEnv = (value) => value === undefined ? {} : { [KEY_VARIABLE]: value };

// An ENOENT-typed error, matching the shape Node's fs throws (used to drive the wrapped probes).
const enoent = () => Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
const eacces = () => Object.assign(new Error('EACCES'), { code: 'EACCES' });

// ── pure helpers ─────────────────────────────────────────────────────────────

describe('expandTilde', () => {
  it('"~" → home', () => assert.equal(expandTilde('~', HOME), HOME));
  it('"~/x" → home/x', () => assert.equal(expandTilde('~/x/y', HOME), join(HOME, 'x/y')));
  it('absolute path untouched', () => assert.equal(expandTilde('/abs/path', HOME), '/abs/path'));
  it('relative path untouched', () => assert.equal(expandTilde('rel/path', HOME), 'rel/path'));
});

describe('resolveDir', () => {
  it('non-empty env wins, as-is', () => {
    assert.equal(resolveDir({ env: 'D', default: '~/d' }, { D: '/from/env' }, HOME), '/from/env');
  });
  it('empty-string env → default', () => {
    assert.equal(resolveDir({ env: 'D', default: '/d' }, { D: '' }, HOME), '/d');
  });
  it('null env name → default', () => {
    assert.equal(resolveDir({ env: null, default: '/d' }, {}, HOME), '/d');
  });
  it('default is tilde-expanded', () => {
    assert.equal(resolveDir({ env: 'D', default: '~/skills/x' }, {}, HOME), join(HOME, 'skills/x'));
  });
});

describe('findOnPath', () => {
  const linux = { platform: 'linux', getenv: { PATH: '/a:/b' }, realpath: (p) => p };

  it('present via posix exec-bit', () => {
    const r = findOnPath('codex', { ...linux, access: (p) => { if (p !== '/a/codex') throw enoent(); } });
    assert.equal(r.state, 'present');
    assert.equal(r.path, '/a/codex');
  });

  it('missing when absent everywhere', () => {
    const r = findOnPath('codex', { ...linux, access: () => { throw enoent(); } });
    assert.equal(r.state, 'missing');
    assert.equal(r.path, null);
  });

  it('found in the 2nd PATH dir', () => {
    const r = findOnPath('agy', { ...linux, access: (p) => { if (p !== '/b/agy') throw enoent(); } });
    assert.equal(r.state, 'present');
    assert.equal(r.path, '/b/agy');
  });

  it('Windows: matches via PATHEXT', () => {
    const r = findOnPath('codex', {
      platform: 'win32',
      getenv: { PATH: 'C:\\bin', PATHEXT: '.COM;.EXE;.CMD' },
      realpath: (p) => p,
      access: (p) => { if (!p.endsWith('codex.EXE')) throw enoent(); },
    });
    assert.equal(r.state, 'present');
    assert.ok(r.path.endsWith('codex.EXE'));
  });

  it('resolves a symlinked binary to its realpath (real fs)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'awf-path-'));
    const target = join(dir, 'real-tool');
    const link = join(dir, 'linked-tool');
    writeFileSync(target, '#!/bin/sh\n');
    chmodSync(target, 0o755);
    symlinkSync(target, link);
    const r = findOnPath('linked-tool', { platform: 'linux', getenv: { PATH: dir } });
    assert.equal(r.state, 'present');
    assert.equal(r.path, target); // realpath followed the symlink
  });

  it('accessSync throwing EACCES → unknown (cannot confirm)', () => {
    const r = findOnPath('codex', { ...linux, access: () => { throw eacces(); } });
    assert.equal(r.state, 'unknown');
  });
});

describe('service-owned credentials — spec:services/S8', () => {
  const markers = { codex: 'auth.json', antigravity: 'antigravity-oauth-token' };
  const entries = Object.entries(markers).map(([service, file]) => [service, KNOWN_BACKENDS.find((entry) => entry.bin === (service === 'codex' ? 'codex' : 'agy')), file]);
  it('registry credentials name only their service and marker file', () => {
    for (const [service, entry, file] of entries) assert.deepEqual(entry.credential, { service, file });
  });
  for (const [service, entry, file] of entries) {
    it(`${service}: an injected fragment owns the credential directory and its env override`, (context) => {
      const directory = mkdtempSync(join(tmpdir(), 'awf-credential-'));
      context.after(() => rmSync(directory, { recursive: true, force: true }));
      const fragment = { writableDirs: [{ env: 'CREDENTIAL_DIR', default: '~/injected' }] };
      for (const [getenv, path] of [[{ CREDENTIAL_DIR: directory }, directory], [{}, join(directory, 'injected')]]) {
        mkdirSync(path, { recursive: true });
        writeFileSync(join(path, file), 'marker\n', { flag: 'wx' });
        const deps = { home: directory, getenv, loadServiceFragments: () => ({ [service]: fragment }) };
        assert.deepEqual(probeCredential(entry, deps), { state: 'present', path: join(path, file) });
        assert.deepEqual(detectBackend(entry, { ...deps, probeCli: () => ({ state: 'missing' }) }).credentials, { state: 'present', path: join(path, file) });
      }
    });
    for (const [label, load] of [['loader throw', () => { throw new Error('fragment unreadable'); }], ['missing fragment', () => ({})],
      ['no directory', () => ({ [service]: { writableDirs: [] } })], ['two directories', () => ({ [service]: { writableDirs: [{ env: null, default: '~/a' }, { env: null, default: '~/b' }] } })]]) {
      it(`${service}: ${label} reports unknown with a reason in detection, report and guide`, () => {
        const deps = { getenv: {}, home: HOME, exists: () => true, stat: () => ({ isFile: () => true }), loadServiceFragments: load,
          validate: () => ({ result: 'valid', available: true, kind: 'execution-backend', name: entry.name }),
          probeCli: () => ({ state: 'present', bin: entry.bin }), probeWrapper: (name) => ({ name, state: 'present' }) };
        const credential = probeCredential(entry, deps);
        assert.equal(credential.state, 'unknown');
        assert.ok(credential.reason?.includes(service), credential.reason);
        if (label === 'loader throw') assert.ok(credential.reason.includes('fragment unreadable'));
        const status = detectBackend(entry, deps);
        assert.deepEqual(status.credentials, credential);
        assert.doesNotThrow(() => detectBackends(deps));
        const report = formatReport([status]);
        const hint = report.split('\n').find((line) => line.includes('↳'));
        assert.ok(hint?.includes(credential.reason), report);
        assert.doesNotMatch(hint, /marker file|sign in/i);
        const step = guideFor(status).find(({ need }) => need === 'credentials');
        assert.ok(step?.hint.includes(credential.reason), JSON.stringify(step));
        assert.doesNotMatch(step.hint, /sign in/i);
      });
    }
  }
  it('characterize-first: the real loader retains CODEX_HOME, the codex home default and the antigravity default', () => {
    for (const [service, entry, file] of entries) for (const getenv of [{ CODEX_HOME: '/override' }, {}]) {
      const path = service === 'codex' ? join(getenv.CODEX_HOME ?? join(HOME, '.codex'), file) : join(HOME, '.gemini/antigravity-cli', file);
      assert.deepEqual(probeCredential(entry, { home: HOME, getenv, exists: () => true, stat: () => ({ isFile: () => true }) }), { state: 'present', path });
    }
  });
});

describe('probeCredential', () => {
  const entry = (over = {}) => ({ credential: { service: 'codex', env: 'CRED', default: '~/.codex', file: 'auth.json', ...over } });
  const probeWithFragment = (entry, deps) => probeCredential(entry, { ...deps, loadServiceFragments: () => ({ codex: { writableDirs: [{ env: entry.credential.env, default: entry.credential.default }] } }) });

  it('present when the marker file is a real file (env override honoured)', () => {
    const r = probeWithFragment(entry(), { getenv: { CRED: '/cdir' }, home: HOME, exists: () => true, stat: () => ({ isFile: () => true }) });
    assert.equal(r.state, 'present');
    assert.equal(r.path, '/cdir/auth.json');
  });

  it('absent → missing', () => {
    const r = probeWithFragment(entry(), { getenv: {}, home: HOME, exists: () => false });
    assert.equal(r.state, 'missing');
    assert.equal(r.path, join(HOME, '.codex/auth.json')); // env unset → tilde default
  });

  it('statSync throwing a non-ENOENT error → unknown', () => {
    const r = probeWithFragment(entry(), { getenv: {}, home: HOME, exists: () => true, stat: () => { throw eacces(); } });
    assert.equal(r.state, 'unknown');
  });

  it('credential.env:null uses the (tilde-expanded) default', () => {
    const r = probeWithFragment(entry({ env: null, default: '~/.gemini/antigravity-cli', file: 'tok' }), {
      getenv: {}, home: HOME, exists: () => true, stat: () => ({ isFile: () => true }),
    });
    assert.equal(r.state, 'present');
    assert.equal(r.path, join(HOME, '.gemini/antigravity-cli/tok'));
  });

  it('never counts a directory as a present credential', () => {
    const r = probeWithFragment(entry(), { getenv: { CRED: '/cdir' }, home: HOME, exists: () => true, stat: () => ({ isFile: () => false }) });
    assert.equal(r.state, 'missing');
  });
});

// ── detectBackend: manifestState precedence ──────────────────────────────────

// Build an entry whose installed-marker is `capability.json` so a fixture without a SKILL.md still
// registers as "installed", letting the validator branch decide the state.
const entryAt = (dir, over = {}) => ({
  name: 'codex-cli-bridge',
  installed: { env: 'X_DIR', default: dir, file: 'capability.json' },
  wrapperCmds: ['codex-exec', 'codex-review'],
  bin: 'codex',
  credential: { env: null, default: '/no/such/dir', file: 'auth.json' },
  setupUrl: 'https://example.test/setup',
  setupPathLocal: 'setup/README.md',
  ...over,
});

// All readiness inputs present, so manifestState is the only variable under test.
const allPresentDeps = {
  getenv: {},
  probeCli: () => ({ bin: 'codex', state: 'present', path: '/usr/bin/codex' }),
  probeCredentials: () => ({ state: 'present', path: '/c/auth.json' }),
  probeWrapper: (cmd) => ({ name: cmd, state: 'present' }),
};

describe('detectBackend — manifestState precedence', () => {
  it('not-installed when the marker file is absent', () => {
    const empty = mkdtempSync(join(tmpdir(), 'awf-empty-'));
    const d = detectBackend(entryAt(empty), allPresentDeps);
    assert.equal(d.manifestState, 'not-installed');
    assert.equal(d.skillDir, null);
    assert.equal(d.readiness, 'needs-skill');
  });

  it('unsupported-schema (fixtures/unknown-schema)', () => {
    const d = detectBackend(entryAt(join(FIX, 'unknown-schema')), allPresentDeps);
    assert.equal(d.manifestState, 'unsupported-schema');
  });

  it('invalid-manifest (fixtures/malformed-json)', () => {
    const d = detectBackend(entryAt(join(FIX, 'malformed-json')), allPresentDeps);
    assert.equal(d.manifestState, 'invalid-manifest');
  });

  it('stub (fixtures/stub — available:false)', () => {
    const d = detectBackend(entryAt(join(FIX, 'stub')), allPresentDeps);
    assert.equal(d.manifestState, 'stub');
  });

  it('foreign (valid, but a memory-substrate, not this backend)', () => {
    const d = detectBackend(entryAt(join(REPO, 'agent-workflow-memory')), allPresentDeps);
    assert.equal(d.manifestState, 'foreign');
    assert.match(d.manifestReason, /memory-substrate/);
  });

  it('ok (the real codex-cli-bridge dir, marker = SKILL.md)', () => {
    const d = detectBackend(
      entryAt(join(REPO, 'codex-cli-bridge'), { installed: { env: 'X_DIR', default: join(REPO, 'codex-cli-bridge'), file: 'SKILL.md' } }),
      allPresentDeps,
    );
    assert.equal(d.manifestState, 'ok');
    assert.deepEqual(d.wrappers.map((w) => w.name).sort(), ['codex-exec', 'codex-review']);
    assert.equal(d.setupHint.local, 'setup/README.md'); // installed AND setup/README.md exists
  });
});

// ── detectBackend: readiness matrix (over an `ok` manifest) ───────────────────

const okEntry = entryAt(join(REPO, 'codex-cli-bridge'), {
  installed: { env: 'X_DIR', default: join(REPO, 'codex-cli-bridge'), file: 'SKILL.md' },
});

describe('detectBackend — readiness over an ok manifest', () => {
  it('ready when cli + credentials + every wrapper present', () => {
    assert.equal(detectBackend(okEntry, allPresentDeps).readiness, 'ready');
  });

  it('needs-cli when the CLI is missing', () => {
    const d = detectBackend(okEntry, { ...allPresentDeps, probeCli: () => ({ bin: 'codex', state: 'missing', path: null }) });
    assert.equal(d.readiness, 'needs-cli');
  });

  it('needs-cli when the CLI is unknown (unknown never counts as present)', () => {
    const d = detectBackend(okEntry, { ...allPresentDeps, probeCli: () => ({ bin: 'codex', state: 'unknown', path: null }) });
    assert.equal(d.readiness, 'needs-cli');
  });

  it('needs-credentials when the credential marker is missing', () => {
    const d = detectBackend(okEntry, { ...allPresentDeps, probeCredentials: () => ({ state: 'missing', path: '/c/auth.json' }) });
    assert.equal(d.readiness, 'needs-credentials');
  });

  it('degraded when a wrapper is missing from PATH', () => {
    const d = detectBackend(okEntry, {
      ...allPresentDeps,
      probeWrapper: (cmd) => ({ name: cmd, state: cmd === 'codex-review' ? 'missing' : 'present' }),
    });
    assert.equal(d.readiness, 'degraded');
  });

  it('needs-skill dominates even when cli + credentials are present', () => {
    const empty = mkdtempSync(join(tmpdir(), 'awf-empty2-'));
    const d = detectBackend(entryAt(empty), allPresentDeps);
    assert.equal(d.readiness, 'needs-skill');
  });

  it('stale v1.0.0 install (manifest knows only agy-run) → degraded, agy-review flagged missing', () => {
    // The bundled kit EXPECTS ['agy-review','agy-run']; an OLD v1.0.0 install only linked agy-run.
    // The detector probes the EXPECTED set (from FAMILY_MEMBERS), NOT the installed manifest's roles —
    // so the missing agy-review surfaces as DEGRADED instead of a false "ready 1/1". (`validate` is
    // injected to OK so we don't have to materialise a full valid v1.0.0 skill dir on disk.)
    const dir = mkdtempSync(join(tmpdir(), 'awf-stale-agy-'));
    writeFileSync(join(dir, 'SKILL.md'), '---\nname: antigravity-cli-bridge\nmetadata:\n  version: "1.0.0"\n---\n');
    const agyEntry = KNOWN_BACKENDS.find((b) => b.name === 'antigravity-cli-bridge');
    const entry = { ...agyEntry, installed: { ...agyEntry.installed, env: 'X_DIR', default: dir } };
    const d = detectBackend(entry, {
      getenv: {},
      validate: () => ({ result: 'valid', available: true, kind: 'execution-backend', name: 'antigravity-cli-bridge' }),
      probeCli: () => ({ bin: 'agy', state: 'present', path: '/u/agy' }),
      probeCredentials: () => ({ state: 'present', path: '/c/tok' }),
      probeWrapper: (cmd) => ({ name: cmd, state: cmd === 'agy-run' ? 'present' : 'missing' }),
    });
    assert.equal(d.readiness, 'degraded');
    assert.deepEqual(d.wrappers.map((w) => w.name), ['agy-review', 'agy-run']);
    assert.equal(d.wrappers.find((w) => w.name === 'agy-review').state, 'missing');
  });
});

// ── registry drift guard ─────────────────────────────────────────────────────

const readManifest = (dir) => JSON.parse(readFileSync(join(dir, 'capability.json'), 'utf8'));

it('spec:jev-judge/S1 the in-repo judge manifest has exactly the shipped fields, shared provenance and a valid verdict', () => {
  const expected = JSON.parse('{"family":"agent-workflow","schema":1,"name":"typesafe-jev-bridge","kind":"execution-backend","version":"1.2.0","available":true,"provides":["judge"],"roles":{"judge":{"cmd":"jev-ask","source":"bin/jev-ask.sh","output":"advisory"}},"services":["jev"],"detect":{"installed":{"env":"TYPESAFE_JEV_BRIDGE_DIR","default":"~/.claude/skills/typesafe-jev-bridge","file":"SKILL.md"}},"provenance":{"author":"sabaiway","source":"github:sabaiway/agent-workflow"},"posture":{"model":"jev-1.16.0"}}');
  const manifest = readManifest(join(REPO, JUDGE));
  expected.settings = [{ key: 'JEV_MODEL', kind: 'posture', default: expected.posture.model, appliesTo: ['jev-ask'], offered: [expected.posture.model, 'jev-1.14.0', 'jev-1.13.0'], effect: manifest.settings?.[0]?.effect }];
  assert.deepEqual(manifest, expected);
  assert.equal(typeof manifest.settings[0].effect, 'string');
  assert.ok(manifest.settings[0].effect.trim());
  assert.doesNotMatch(manifest.settings[0].effect, /jev-\d|latest|preview/i);
  for (const bridge of ['codex-cli-bridge', 'antigravity-cli-bridge']) assert.deepEqual(manifest.provenance, readManifest(join(REPO, bridge)).provenance);
  const result = validateManifest(join(REPO, JUDGE));
  assert.equal(result.result, VALID, result.errors.join('; '));
  assert.deepEqual(result.errors, []);
});

describe('spec:jev-judge/S4 the judge reads its readiness by proof, one cell per row over injected probes', () => {
  const cells = [
    ['skill absent', JUDGE_KEY, 'needs-skill', false],
    ...['missing', 'unknown'].map((state) => [`node ${state}`, JUDGE_KEY, 'needs-cli', true, state]),
    ...MISSING_KEYS.map((value) => [`key ${JSON.stringify(value)}`, value, 'needs-credentials']),
    ...PRESENT_KEYS.map((value, index) => [`key ${index === 0 ? 'padded' : 'plain'}`, value, 'ready']),
    ['wrapper missing', JUDGE_KEY, 'degraded', true, 'present', 'missing'],
  ];
  for (const [label, value, readiness, skill = true, cli = 'present', wrapper = 'present'] of cells) it(label, (context) => {
    const entry = KNOWN_BACKENDS.find((b) => b.name === JUDGE);
    assert.ok(entry, `${JUDGE} is absent from KNOWN_BACKENDS`);
    const home = mkdtempSync(join(tmpdir(), 'awf-judge-'));
    context.after(() => rmSync(home, { recursive: true, force: true }));
    if (skill) writeFileSync(join(home, 'SKILL.md'), '# judge\n');
    const status = detectBackend(entry, { getenv: { TYPESAFE_JEV_BRIDGE_DIR: home, ...keyEnv(value) }, home,
      validate: () => ({ result: VALID, available: true, kind: 'execution-backend', name: JUDGE }),
      probeCli: (bin) => ({ bin, state: cli, path: null }), probeWrapper: (name) => ({ name, state: wrapper }) });
    const report = formatReport([status]);
    const guide = guideFor(status);
    for (const text of [JSON.stringify(status), report, JSON.stringify(guide)]) assert.equal(text.includes(JUDGE_KEY), false, 'judge key leaked');
    assert.equal(status.readiness, readiness);
    if (readiness === 'needs-cli' || readiness === 'needs-credentials') {
      const need = readiness === 'needs-cli' ? 'cli' : 'credentials';
      const hint = guide.find((step) => step.need === need)?.hint;
      const line = report.split('\n').find((text) => text.includes('↳'));
      assert.equal(typeof hint, 'string', JSON.stringify(guide));
      assert.equal(typeof line, 'string', report);
      if (need === 'cli') {
        assert.equal(status.cli.bin, 'node');
        for (const text of [line, hint]) assert.ok(text.includes('Node.js 22.21 or newer on PATH'), text);
        assert.equal(hint.includes('§1'), false, hint);
      } else {
        assert.deepEqual(status.credentials, { state: 'missing', path: null });
        for (const text of [line, hint]) {
          assert.ok(text.includes(connectLine(join(KIT, 'tools'), process.platform)), text);
          assert.match(text, /restart/i);
          assert.doesNotMatch(text, /marker file|sign in/i);
        }
      }
    }
    if (readiness === 'ready') {
      assert.deepEqual(status.credentials, { state: 'present', path: null });
      assert.deepEqual(status.wrappers.map((w) => w.name), [JUDGE_WRAPPER]);
    }
  });
});

it('spec:jev-judge/S5 the judge entry agrees with the client, the facts leaf and the jev fragment', async () => {
  const { keyIsSet, JUDGE_TIMEOUT_MS } = await import(pathToFileURL(join(KIT, 'bridges/typesafe-jev-bridge/bin/jev-client.mjs')).href);
  for (const value of [...MISSING_KEYS, ...PRESENT_KEYS]) assert.equal(keyIsSet(keyEnv(value), KEY_VARIABLE), keySet(keyEnv(value)));
  assert.deepEqual(loadServiceFragments().jev.passedVariables, [KEY_VARIABLE]);
  const entry = KNOWN_BACKENDS.find((b) => b.name === JUDGE);
  assert.ok(entry, `${JUDGE} is absent from KNOWN_BACKENDS`);
  const deadlineDefaultS = JUDGE_TIMEOUT_MS / 1000;
  assert.deepEqual(entry.roleCmds, { judge: JUDGE_WRAPPER });
  assert.equal(entry.roleContracts, undefined);
  assert.equal(entry.bin, 'node');
  assert.equal(entry.deadlineDefaultS, deadlineDefaultS);
  assert.deepEqual(entry.guide, { setupRef: `${JUDGE}/setup/README.md`, loginCmd: connectLine(join(KIT, 'tools'), process.platform), verifyCmd: '/agent-workflow-kit backends' });
  assert.deepEqual(backendCapability(JUDGE), { roles: ['judge'], reviewContract: false, deadlineDefaultS });
});

// Every top-level in-repo dir with a kind:execution-backend manifest, discovered fresh from disk.
const inRepoBackends = () =>
  readdirSync(REPO, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(REPO, e.name, 'capability.json')))
    .filter((e) => readManifest(join(REPO, e.name)).kind === 'execution-backend')
    .map((e) => e.name);

describe('KNOWN_BACKENDS — drift guard against the in-repo manifests', () => {
  it('spec:jev-judge/S3 set equality: registry names == every in-repo execution-backend directory', () => {
    const onDisk = inRepoBackends().sort();
    assert.ok(onDisk.includes(JUDGE));
    const registry = KNOWN_BACKENDS.map((b) => b.name).sort();
    assert.deepEqual(registry, onDisk);
  });

  it('the methodology-engine is NOT counted as a backend', () => {
    assert.ok(!KNOWN_BACKENDS.some((b) => b.name === 'agent-workflow-engine'));
    assert.equal(readManifest(join(REPO, 'agent-workflow-engine')).kind, 'methodology-engine');
  });

  it('registry names are unique', () => {
    const names = KNOWN_BACKENDS.map((b) => b.name);
    assert.equal(new Set(names).size, names.length);
  });

  it('each entry.installed matches the real manifest detect.installed', () => {
    for (const entry of KNOWN_BACKENDS) {
      const real = readManifest(join(REPO, entry.name)).detect.installed;
      assert.equal(entry.installed.env, real.env, `${entry.name} env`);
      assert.equal(entry.installed.default, real.default, `${entry.name} default`);
      assert.equal(entry.installed.file, real.file, `${entry.name} file`);
    }
  });

  it('each entry.wrapperCmds matches the manifest roles[].cmd deduped in first-seen order', () => {
    const dedupedCmds = (manifest) => {
      const seen = new Set();
      const out = [];
      for (const role of Object.values(manifest.roles ?? {})) {
        if (role && typeof role.cmd === 'string' && !seen.has(role.cmd)) { seen.add(role.cmd); out.push(role.cmd); }
      }
      return out;
    };
    for (const entry of KNOWN_BACKENDS) {
      assert.deepEqual(entry.wrapperCmds, dedupedCmds(readManifest(join(REPO, entry.name))), `${entry.name} wrapperCmds`);
    }
  });

  // The role-keyed source of truth the backend-set aid consumes: entry.roleCmds must equal the manifest
  // role→cmd map exactly, so a manifest cmd rename (codex-review → something) fails a test here.
  it('each entry.roleCmds matches the manifest roles[role].cmd (role-keyed, drift-guarded)', () => {
    for (const entry of KNOWN_BACKENDS) {
      const manifest = readManifest(join(REPO, entry.name));
      const manifestRoleCmds = Object.fromEntries(
        Object.entries(manifest.roles ?? {}).map(([role, r]) => [role, r.cmd]),
      );
      assert.deepEqual(entry.roleCmds, manifestRoleCmds, `${entry.name} roleCmds`);
    }
  });

  it('each entry.setupPathLocal exists in the repo', () => {
    for (const entry of KNOWN_BACKENDS) {
      assert.ok(existsSync(join(REPO, entry.name, entry.setupPathLocal)), `${entry.name}/${entry.setupPathLocal}`);
    }
  });
});

describe('wrapperCmdFor — role-keyed wrapper resolution (drift-guarded via KNOWN_BACKENDS.roleCmds)', () => {
  it('resolves each dispatched (backend, role) to the manifest wrapper cmd', () => {
    assert.equal(wrapperCmdFor('codex-cli-bridge', 'review'), 'codex-review');
    assert.equal(wrapperCmdFor('codex-cli-bridge', 'execute'), 'codex-exec');
    assert.equal(wrapperCmdFor('antigravity-cli-bridge', 'review'), 'agy-review');
  });

  it('the resolved cmd matches the on-disk manifest roles[role].cmd (a rename fails this)', () => {
    for (const entry of KNOWN_BACKENDS) {
      const manifest = readManifest(join(REPO, entry.name));
      for (const [role, r] of Object.entries(manifest.roles ?? {})) {
        assert.equal(wrapperCmdFor(entry.name, role), r.cmd, `${entry.name} ${role}`);
      }
    }
  });

  it('an unknown backend or role → null (never invents a wrapper name)', () => {
    assert.equal(wrapperCmdFor('antigravity-cli-bridge', 'execute'), null); // agy has no execute role
    assert.equal(wrapperCmdFor('nope-bridge', 'review'), null);
  });
});

describe('wrapperContractFor — per-role driving contract (drift-guarded vs the manifests)', () => {
  it('every dispatchable manifest role declares a contract and the registry mirror deep-equals it', () => {
    const checked = [];
    for (const entry of KNOWN_BACKENDS) {
      const manifest = readManifest(join(REPO, entry.name));
      for (const [role, r] of Object.entries(manifest.roles ?? {})) {
        if (role === 'probe' || role === 'judge') continue;
        assert.ok(r.contract, `${entry.name} manifest roles.${role} must declare a contract`);
        assert.ok(Array.isArray(r.contract.invocations) && r.contract.invocations.length > 0,
          `${entry.name} ${role} contract.invocations must be non-empty (never a vacuous equality)`);
        assert.deepEqual(wrapperContractFor(entry.name, role), r.contract, `${entry.name} ${role} contract`);
        checked.push([entry.name, role]);
      }
    }
    assert.ok(checked.length >= 3, `expected ≥3 dispatchable role contracts across the registry, saw ${checked.length}`);
  });

  it('the registry carries ONLY manifest-declared contracts (a stale extra role fails here)', () => {
    for (const entry of KNOWN_BACKENDS) {
      const manifest = readManifest(join(REPO, entry.name));
      for (const role of Object.keys(entry.roleContracts ?? {})) {
        assert.ok(manifest.roles?.[role]?.contract, `${entry.name} registry contract "${role}" has no manifest counterpart`);
      }
    }
  });

  it('the EXECUTE contract declares its receipt, and the registry mirror carries the same bytes', () => {
    // The exec lane's receipt is the delegation ledger's arrival identity: `dispatch return` reads
    // the artifact this contract describes, so a registry copy that lost the field would let the kit
    // advertise an execute backend whose accounting it cannot absorb. Pinned per FIELD (deepEqual
    // above already compares the whole object, but a contract that never carried the key would pass
    // it vacuously).
    const contract = wrapperContractFor('codex-cli-bridge', 'execute');
    assert.equal(typeof contract.receipt, 'string');
    assert.match(contract.receipt, /agent-workflow-exec-receipt-<backendLength>-<backend>-<nonce>\.json/, 'the artifact name lives in the contract, not in a comment');
    assert.match(contract.receipt, /NO-CLOBBER/, 'the pre-spend reservation is part of the declared contract');
    assert.equal(contract.receipt, readManifest(join(REPO, 'codex-cli-bridge')).roles.execute.contract.receipt);
  });

  it('the nonce seam is declared on EVERY execute invocation the contract offers', () => {
    // A dispatch identity that only some invocation forms accept is a trap: the orchestrator picks a
    // form from this list, and a form silently without the seam would spend a run with no receipt.
    const contract = wrapperContractFor('codex-cli-bridge', 'execute');
    for (const form of [...contract.invocations, ...contract.continue]) {
      assert.match(form, /\[--nonce <n>\]/, `${form} must offer the dispatch nonce seam`);
    }
  });

  it('probe resolves to null and the probe manifest role stays contract-free', () => {
    assert.equal(wrapperContractFor('antigravity-cli-bridge', 'probe'), null);
    const agy = readManifest(join(REPO, 'antigravity-cli-bridge'));
    assert.equal(agy.roles.probe.contract, undefined, 'the probe role must not grow contract fields (candidate C only)');
    assert.equal(wrapperContractFor('nope-bridge', 'review'), null, 'an unknown backend never invents a contract');
  });
});

// ── formatReport ─────────────────────────────────────────────────────────────

const readyStatus = {
  name: 'codex-cli-bridge',
  manifestState: 'ok',
  manifestReason: 'ok',
  skillDir: '/skills/codex-cli-bridge',
  cli: { bin: 'codex', state: 'present', path: '/usr/bin/codex' },
  credentials: { state: 'present', path: '/home/u/.codex/auth.json' },
  wrappers: [{ name: 'codex-exec', state: 'present' }, { name: 'codex-review', state: 'present' }],
  readiness: 'ready',
  setupHint: { local: 'setup/README.md', url: 'https://example.test/codex' },
};
const needsSkillStatus = {
  name: 'antigravity-cli-bridge',
  manifestState: 'not-installed',
  manifestReason: 'not installed',
  skillDir: null,
  cli: { bin: 'agy', state: 'present', path: '/home/u/.local/bin/agy' },
  credentials: { state: 'present', path: '/home/u/.gemini/antigravity-cli/antigravity-oauth-token' },
  wrappers: [],
  readiness: 'needs-skill',
  setupHint: { url: 'https://example.test/agy' },
};

// The declared capability block (flow-orchestration #15, Plan-3 Phase 4.3): roles, review-contract
// presence, and the deadline default — sourced OFFLINE from KNOWN_BACKENDS alone; no live CLI run.
describe('backendCapability — the offline per-backend capability block (#15)', () => {
  it('the capability block shape: roles, review-contract presence, deadline default (registry-sourced)', () => {
    const codex = backendCapability('codex-cli-bridge');
    assert.deepEqual(codex, { roles: ['execute', 'review'], reviewContract: true, deadlineDefaultS: 1800 });
    const agy = backendCapability('antigravity-cli-bridge');
    assert.deepEqual(agy, { roles: ['review', 'probe'], reviewContract: true, deadlineDefaultS: 1800 });
    assert.equal(backendCapability('unknown-bridge'), null, 'an unknown backend has no capability block');
  });

  it('detectBackend carries the capability block even when EVERY probe reports missing (offline, readiness-independent)', () => {
    const deps = {
      exists: () => false,
      stat: () => { throw enoent(); },
      validate: () => { throw new Error('never reached — the marker is absent'); },
      probeCli: (bin) => ({ bin, state: 'missing', path: null }),
      probeWrapper: (cmd) => ({ name: cmd, state: 'missing' }),
      probeCredentials: () => ({ state: 'missing', path: '/nowhere' }),
      getenv: {}, home: HOME,
    };
    for (const entry of KNOWN_BACKENDS) {
      const status = detectBackend(entry, deps);
      assert.deepEqual(status.capability, backendCapability(entry.name), `${entry.name}: the block is the pure registry derivation, whatever the probes said`);
    }
  });

  it('the spawn seam is asserted at source: the detector module imports NO process-spawning API (no live CLI run, ever)', () => {
    const source = readFileSync(join(KIT, 'tools', 'detect-backends.mjs'), 'utf8');
    assert.doesNotMatch(source, /child_process|spawnSync|execFile|execSync/, 'detection is fs-only — a live subscription CLI run can never hide in it');
  });
});

describe('formatReport', () => {
  const out = formatReport([readyStatus, needsSkillStatus]);

  it('never says "authenticated" or "authed" (credentials = file presence, not a live login)', () => {
    const low = out.toLowerCase();
    assert.ok(!low.includes('authenticated'));
    assert.ok(!low.includes('authed'));
  });

  it('uses the word "credentials"', () => assert.ok(out.toLowerCase().includes('credentials')));

  it('shows the ready backend as ready', () => {
    assert.match(out, /codex-cli-bridge.*ready/s);
  });

  it('a needs-skill backend (CLI + creds present) says install the bridge + points at the setup URL', () => {
    assert.match(out, /needs-skill/);
    assert.match(out, /install the bridge/);
    assert.match(out, /https:\/\/example\.test\/agy/);
  });
});

describe('detectBackends — live shape on this machine', () => {
  it('returns one status per registry entry with all data-model keys', () => {
    const statuses = detectBackends();
    assert.equal(statuses.length, KNOWN_BACKENDS.length);
    for (const s of statuses) {
      for (const key of ['name', 'manifestState', 'manifestReason', 'cli', 'credentials', 'wrappers', 'readiness', 'setupHint']) {
        assert.ok(key in s, `${s.name} missing ${key}`);
      }
      assert.ok(['present', 'missing', 'unknown'].includes(s.cli.state));
      assert.ok(['present', 'missing', 'unknown'].includes(s.credentials.state));
    }
  });
});

// ── guideFor (axis-aware manual steps) ────────────────────────────────────────

// A status with all axes satisfied; override per-case to drive each axis independently.
const okStatus = (over = {}) => ({
  name: 'codex-cli-bridge',
  manifestState: 'ok',
  manifestReason: 'ok',
  skillDir: '/skills/codex-cli-bridge',
  cli: { bin: 'codex', state: 'present', path: '/usr/bin/codex' },
  credentials: { state: 'present', path: '/home/u/.codex/auth.json' },
  wrappers: [{ name: 'codex-exec', state: 'present' }, { name: 'codex-review', state: 'present' }],
  readiness: 'ready',
  setupHint: { local: 'setup/README.md', url: 'https://example.test/codex' },
  ...over,
});

describe('guideFor — axis-aware manual steps', () => {
  it('returns [] when the backend is ready', () => {
    assert.deepEqual(guideFor(okStatus()), []);
  });

  it('returns [] for a degraded backend (wrappers are the linker\'s job, not a manual step)', () => {
    const s = okStatus({ readiness: 'degraded', wrappers: [{ name: 'codex-exec', state: 'missing' }] });
    assert.deepEqual(guideFor(s), []);
  });

  it('returns BOTH cli and credentials steps when both are missing (multiple simultaneous)', () => {
    const s = okStatus({
      cli: { bin: 'codex', state: 'missing', path: null },
      credentials: { state: 'missing', path: '/c/auth.json' },
    });
    const needs = guideFor(s).map((g) => g.need);
    assert.deepEqual(needs, ['cli', 'credentials']);
  });

  it('credentials step carries the canonical loginCmd + verifyCmd from the registry', () => {
    const s = okStatus({ credentials: { state: 'missing', path: '/c/auth.json' } });
    const step = guideFor(s).find((g) => g.need === 'credentials');
    assert.match(step.hint, /codex login/);
    assert.match(step.hint, /codex login status/);
  });

  it('cli step references the setup README (no duplicated install channels)', () => {
    const s = okStatus({ cli: { bin: 'codex', state: 'missing', path: null } });
    const step = guideFor(s).find((g) => g.need === 'cli');
    assert.match(step.hint, /codex-cli-bridge\/setup\/README\.md/);
  });

  it('manifestState not-installed → a placeable bundled-skill hint (+ any cli/creds owed)', () => {
    const s = okStatus({ manifestState: 'not-installed', skillDir: null });
    const skill = guideFor(s).find((g) => g.need === 'skill');
    assert.ok(skill, 'expected a skill step');
    assert.match(skill.hint, /bundled bridge skill/);
    assert.match(skill.hint, /setup codex-cli-bridge/);
  });

  it('manifestState foreign/stub → a STOP hint (never auto-overwritten)', () => {
    for (const state of ['foreign', 'stub', 'invalid-manifest', 'unsupported-schema', 'unknown']) {
      const skill = guideFor(okStatus({ manifestState: state })).find((g) => g.need === 'skill');
      assert.ok(skill, `expected a skill step for ${state}`);
      assert.match(skill.hint, /STOP/);
      assert.match(skill.hint, new RegExp(state.replace(/[-]/g, '\\$&')));
    }
  });

  it('every step is {need, hint} with a non-empty hint', () => {
    const s = okStatus({
      manifestState: 'not-installed',
      skillDir: null,
      cli: { bin: 'codex', state: 'missing', path: null },
      credentials: { state: 'missing', path: '/c/auth.json' },
    });
    const steps = guideFor(s);
    assert.equal(steps.length, 3);
    for (const step of steps) {
      assert.ok(typeof step.need === 'string' && step.need.length > 0);
      assert.ok(typeof step.hint === 'string' && step.hint.length > 0);
    }
  });
});

describe('KNOWN_BACKENDS — each entry exposes a guide', () => {
  it('guide carries setupRef + loginCmd + verifyCmd (non-empty strings)', () => {
    for (const entry of KNOWN_BACKENDS) {
      assert.ok(entry.guide, `${entry.name} missing guide`);
      for (const key of ['setupRef', 'loginCmd', 'verifyCmd']) {
        assert.ok(
          typeof entry.guide[key] === 'string' && entry.guide[key].length > 0,
          `${entry.name}.guide.${key} must be a non-empty string`,
        );
      }
    }
  });

  it('guide.setupRef points at a real file in the repo', () => {
    for (const entry of KNOWN_BACKENDS) {
      assert.ok(existsSync(join(REPO, entry.guide.setupRef)), `${entry.guide.setupRef} (${entry.name})`);
    }
  });
});
