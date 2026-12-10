// bridge-settings-model.test.mjs — the model keys on the bridge-settings command (spec bridge-settings):
// the read-out of each bridge's host posture and the models its installed CLI offers, the set judged
// against that bridge's catalog before any write, and the shipped text naming only each default.
// Fake `codex` and `agy` CLIs sit on the injected PATH; each logs its argv and environment.

import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, openSync, closeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { main } from './bridge-settings.mjs';
import { surveyBridges } from './family-registry.mjs';
import { settingsSnapshot } from './bridge-settings-read.mjs';
import { composeConfiguredPosture, composeStatusLine, buildReport } from './recipes.mjs';
import * as syncMirrors from '../../scripts/sync-mirrors/index.mjs';
import { AGY_BRIDGE, AGY_MANIFEST_PATH, AGY_WRAPPERS, AGY_POSTURE_ROWS } from '../../scripts/sync-mirrors/index.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '..', '..');
const KIT = resolve(HERE, '..');
const CODEX_BRIDGE = 'codex-cli-bridge';
const bundledManifest = (name) => JSON.parse(readFileSync(join(KIT, 'bridges', name, 'capability.json'), 'utf8'));
const CODEX_DEFAULT = bundledManifest(CODEX_BRIDGE).posture.model;
const AGY_DEFAULT = bundledManifest(AGY_BRIDGE).posture.model;
const AGY_SAMPLE = 'Astra Two (Low)';
const AGY_UNOFFERED = `Unoffered ${AGY_DEFAULT}`;
const AGY_OFFERED = `${AGY_DEFAULT}, ${AGY_SAMPLE}`;
const FIXTURE_DEFAULTS = { [CODEX_BRIDGE]: 'fixture-codex', [AGY_BRIDGE]: 'Fixture Polaris (High)' };
// The catalog leaf ships with this story: a missing module fails each cell at its first use.
const catalogLeaf = await import('./bridge-catalog.mjs').catch(() => ({}));
const ABSENT = 'bridge-catalog.mjs is not present';
const leaf = (name) => catalogLeaf[name] ?? (() => { throw new Error(ABSENT); })();

const CODEX_CATALOG = JSON.stringify({ models: [
  { slug: CODEX_DEFAULT, visibility: 'list', priority: 1, supported_reasoning_levels: [{ effort: 'low' }, { effort: 'medium' }, { effort: 'high' }] },
  { slug: 'gpt-6-luna', visibility: 'list', priority: 2, supported_reasoning_levels: [{ effort: 'low' }, { effort: 'medium' }] },
  { slug: 'gpt-6-hidden', visibility: 'hide', priority: 3, supported_reasoning_levels: [{ effort: 'low' }] },
] });
const AGY_CATALOG = `Available models:\nm1\t${AGY_DEFAULT}\nm2\t${AGY_SAMPLE}\n`;
const OUTPUT = { codex: { ok: CODEX_CATALOG, notjson: 'not json', empty: '{"models":[]}' }, agy: { ok: AGY_CATALOG, notjson: 'no tab here\n', empty: '' } };

const fake = (cli) => [
  `#!${process.execPath}`,
  "const fs = require('node:fs');",
  `fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ cli: '${cli}', argv: process.argv.slice(2), env: process.env }) + '\\n');`,
  `const mode = process.env.FAKE_${cli.toUpperCase()}_MODE || 'ok';`,
  "if (mode === 'hang') { process.on('SIGTERM', () => {}); setTimeout(() => {}, 20000); }",
  "else if (mode === 'fail') process.exit(3);",
  `else process.stdout.write(${JSON.stringify(OUTPUT[cli])}[mode]);`,
  '',
].join('\n');

const SHARED = mkdtempSync(join(tmpdir(), 'awf-bsm-'));
after(() => rmSync(SHARED, { recursive: true, force: true }));
let seq = 0;
// { codex, agy }: 'absent' leaves the CLI off PATH; any other value is the fake's mode.
const sandbox = ({ codex = 'ok', agy = 'ok', settings } = {}) => {
  const home = join(SHARED, `sb-${++seq}`);
  const bin = join(home, 'bin');
  mkdirSync(join(home, 'agent-workflow'), { recursive: true });
  mkdirSync(bin);
  if (codex !== 'absent') writeFileSync(join(bin, 'codex'), fake('codex'), { mode: 0o755 });
  if (agy !== 'absent') writeFileSync(join(bin, 'agy'), fake('agy'), { mode: 0o755 });
  const conf = join(home, 'agent-workflow', 'bridge-settings.conf');
  if (settings !== undefined) writeFileSync(conf, settings);
  const log = join(home, 'calls.log');
  const env = { XDG_CONFIG_HOME: home, PATH: bin, FAKE_LOG: log, FAKE_CODEX_MODE: codex, FAKE_AGY_MODE: agy };
  return { home, conf, log, ctx: (extra = {}, more = {}) => ({ getenv: { ...env, ...extra }, home, ...more }) };
};
const calls = (sb) => (existsSync(sb.log) ? readFileSync(sb.log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);
const bridgeOf = (json, name) => json.bridges.find((b) => b.bridge === name);
const JUDGE = 'typesafe-jev-bridge'; const JUDGE_OFFERED = ['jev-1.14.0', 'jev-1.13.0'];
const makeJudgeBundle = (catalog = { offered: JUDGE_OFFERED }, defaults = {}) => {
  const bundleRoot = mkdtempSync(join(SHARED, 'bundle-'));
  for (const name of ['codex-cli-bridge', 'antigravity-cli-bridge', JUDGE]) {
    const manifest = JSON.parse(readFileSync(join(REPO, name, 'capability.json'), 'utf8'));
    if (name === JUDGE) manifest.settings = [{ key: 'JEV_MODEL', kind: 'posture', default: manifest.posture.model, appliesTo: ['jev-ask'], effect: 'Selects the judge model.', ...catalog }];
    if (name in defaults) {
      manifest.posture.model = defaults[name];
      manifest.settings.find((entry) => entry.kind === 'posture' && entry.key.endsWith('_MODEL')).default = defaults[name];
    }
    mkdirSync(join(bundleRoot, name)); writeFileSync(join(bundleRoot, name, 'capability.json'), JSON.stringify(manifest));
  }
  return bundleRoot;
};

// The wrappers' own host-posture reader, extracted verbatim (the reader-parity idiom).
const extractBashFn = (source, name) => {
  const lines = source.split('\n');
  const start = lines.findIndex((l) => l.startsWith(`${name}()`));
  assert.notEqual(start, -1, `wrapper carries ${name}()`);
  return lines.slice(start, lines.findIndex((l, i) => i > start && l === '}') + 1).join('\n');
};
const WRAPPERS = ['codex-cli-bridge/bin/codex-exec.sh', 'codex-cli-bridge/bin/codex-review.sh', ...AGY_WRAPPERS];
const wrapperSource = (rel) => readFileSync(join(REPO, rel), 'utf8');
const runShell = (rel, fns, body, home) => spawnSync('bash', ['-c', `${fns.map((n) => extractBashFn(wrapperSource(rel), n)).join('\n')}\n${body}`],
  { encoding: 'utf8', env: { PATH: process.env.PATH, HOME: home, XDG_CONFIG_HOME: home } });

describe('the read-out on a fresh host — spec:bridge-settings/S1', () => {
  it('names each bridge manifest default with source default and the models each CLI offers', async () => {
    const sb = sandbox();
    const r = await main([], sb.ctx());
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.stdout, /codex-cli-bridge: model gpt-6\.2-sol \[default\] · effort high \[default\]/);
    assert.ok(r.stdout.includes(`antigravity-cli-bridge: model ${AGY_DEFAULT} [default]`), r.stdout);
    assert.match(r.stdout, /offered: gpt-6\.2-sol \(low, medium, high\), gpt-6-luna \(low, medium\)\n/);
    assert.ok(r.stdout.includes(`offered: ${AGY_OFFERED}\n`), r.stdout);
    assert.doesNotMatch(r.stdout, /gpt-6-hidden/, 'only visibility list entries are offered');
  });
  it('reads other defaults from the supplied bundle manifests', async () => {
    const sb = sandbox();
    const bundleRoot = makeJudgeBundle(undefined, FIXTURE_DEFAULTS);
    const r = await main([], sb.ctx({}, { bundleRoot }));
    assert.equal(r.code, 0, r.stderr);
    for (const [name, model] of Object.entries(FIXTURE_DEFAULTS)) assert.ok(r.stdout.includes(`${name}: model ${model} [default]`), r.stdout);
  });
});

describe('a written model is the next run host posture — spec:bridge-settings/S2', () => {
  it('--set CODEX_MODEL --apply: the read-out says setting and the wrapper reader takes it as setting', async () => {
    const sb = sandbox();
    const w = await main(['--set', 'CODEX_MODEL=gpt-6-luna', '--set', 'CODEX_EFFORT=medium', '--apply'], sb.ctx());
    assert.equal(w.code, 0, w.stderr);
    assert.equal(readFileSync(sb.conf, 'utf8'), 'CODEX_MODEL=gpt-6-luna\nCODEX_EFFORT=medium\n');
    const r = await main([], sb.ctx());
    assert.match(r.stdout, /codex-cli-bridge: model gpt-6-luna \[setting\] · effort medium \[setting\]/);
    const sh = runShell(WRAPPERS[0], ['aw_settings_file', 'aw_read_posture'],
      'unset CODEX_MODEL; aw_read_posture CODEX_MODEL gpt-6.1-sol gpt-6.1-sol; printf "%s|%s" "$AW_RUN_VALUE" "$AW_RUN_SOURCE"', sb.home);
    assert.equal(sh.stdout, 'gpt-6-luna|setting', sh.stderr);
  });
});

describe('environment values read as environment — spec:bridge-settings/S3', () => {
  it('a set value, an empty codex key and an empty AGY_MODEL', async () => {
    const sb = sandbox({ settings: 'CODEX_MODEL=gpt-6-luna\n' });
    const set = JSON.parse((await main(['--json'], sb.ctx({ CODEX_MODEL: 'gpt-6.1-sol' }))).stdout);
    assert.deepEqual([bridgeOf(set, 'codex-cli-bridge').model.value, bridgeOf(set, 'codex-cli-bridge').model.source], ['gpt-6.1-sol', 'environment']);
    const empty = JSON.parse((await main(['--json'], sb.ctx({ CODEX_MODEL: '', CODEX_EFFORT: '', AGY_MODEL: '' }))).stdout);
    const codex = bridgeOf(empty, 'codex-cli-bridge');
    assert.deepEqual([codex.model.value, codex.model.source, codex.effort.value, codex.effort.source], ['gpt-6.2-sol', 'environment', 'high', 'environment']);
    const agy = bridgeOf(empty, 'antigravity-cli-bridge');
    assert.deepEqual([agy.model.value, agy.model.source], [null, 'environment'], 'an empty AGY_MODEL is no model');
    assert.match((await main([], sb.ctx({ AGY_MODEL: '' }))).stdout, /antigravity-cli-bridge: model \(none\) \[environment\]/);
    const ctl = (await main([], sb.ctx({ AGY_MODEL: 'x\x01y', CODEX_MODEL: 'x\x01y' }))).stdout;
    assert.match(ctl, /AGY_MODEL — agy-review refuses the run pre-spend; agy-run has no control-byte screen/);
    assert.match(ctl, /CODEX_MODEL — the codex wrappers refuse the run pre-spend/);
  });
});

describe('a model or effort the catalog does not offer is refused before any write — spec:bridge-settings/S4', () => {
  const refused = async (sb, args, offered) => {
    const before = readFileSync(sb.conf, 'utf8');
    for (const extra of [[], ['--apply']]) {
      const r = await main([...args, ...extra], sb.ctx());
      assert.equal(r.code, 2, `${args.join(' ')} ${extra.join(' ')}: ${r.stdout}`);
      assert.match(r.stderr, new RegExp(`Offered: ${offered.replace(/[()]/g, '\\$&')}$`));
      assert.equal(readFileSync(sb.conf, 'utf8'), before, 'the file bytes are unchanged');
    }
  };
  it('an unoffered codex model, and a hidden one', async () => {
    const sb = sandbox({ settings: '# mine\n' });
    await refused(sb, ['--set', 'CODEX_MODEL=gpt-9-nope'], 'gpt-6.2-sol, gpt-6-luna');
    await refused(sb, ['--set', 'CODEX_MODEL=gpt-6-hidden'], 'gpt-6.2-sol, gpt-6-luna');
  });
  it('an effort the resulting model does not offer, set alone against a stored model included', async () => {
    await refused(sandbox({ settings: '' }), ['--set', 'CODEX_EFFORT=xhigh'], 'low, medium, high');
    await refused(sandbox({ settings: 'CODEX_MODEL=gpt-6-luna\n' }), ['--set', 'CODEX_EFFORT=high'], 'low, medium');
    await refused(sandbox({ settings: 'CODEX_EFFORT=high\n' }), ['--set', 'CODEX_MODEL=gpt-6-luna'], 'low, medium');
  });
  it('an unoffered agy model', async () => {
    await refused(sandbox({ settings: '' }), ['--set', `AGY_MODEL=${AGY_UNOFFERED}`], AGY_OFFERED);
  });
  it('an offered posture proceeds; the environment does not decide the judgment', async () => {
    const sb = sandbox({ settings: '' });
    const r = await main(['--set', 'AGY_MODEL=Astra Two (Low)', '--apply'], sb.ctx({ AGY_MODEL: 'Unoffered' }));
    assert.equal(r.code, 0, r.stderr);
    assert.equal(readFileSync(sb.conf, 'utf8'), 'AGY_MODEL=Astra Two (Low)\n');
    assert.match(r.stdout, /AGY_MODEL is currently set in the environment — .*one-off, which agy-review refuses unless AGY_PROBE=1/);
    const codex = await main(['--set', 'CODEX_EFFORT=low'], sb.ctx({ CODEX_EFFORT: 'medium' }));
    assert.match(codex.stdout, /CODEX_EFFORT is currently set in the environment — .*one-off, which codex-exec and codex-review refuse unless CODEX_PROBE=1/);
  });
});

describe('an unreadable catalog never fails the command — spec:bridge-settings/S5', () => {
  for (const mode of ['absent', 'fail', 'notjson', 'empty']) {
    it(`a ${mode} catalog is one line naming the bridge and cause; the read-out exits 0`, async () => {
      const sb = sandbox({ codex: mode, agy: mode });
      const r = await main([], sb.ctx());
      assert.equal(r.code, 0, r.stderr);
      for (const bridge of ['codex-cli-bridge', 'antigravity-cli-bridge']) {
        const lines = r.stdout.split('\n').filter((l) => l.includes(`⚠ ${bridge}:`));
        assert.equal(lines.length, 1, `${bridge}: ${r.stdout}`);
        assert.match(lines[0], mode === 'absent' ? /not installed \((codex|agy) is not on PATH\)/ : /unreadable \(.+\)/);
      }
    });
  }
  it('a hung catalog ignoring SIGTERM is killed within its bound plus the grace; the reads run concurrently', { timeout: 10000 }, async () => {
    const sb = sandbox({ codex: 'hang', agy: 'hang' });
    const started = Date.now();
    const r = await main([], sb.ctx({}, { catalogBoundsMs: { 'codex-cli-bridge': 800, 'antigravity-cli-bridge': 800 }, catalogKillGraceMs: 200 }));
    const elapsed = Date.now() - started;
    assert.equal(r.code, 0, r.stderr);
    assert.ok(elapsed < 1900, `two hung reads took ${elapsed} ms — not concurrent, or not killed`);
    assert.equal((r.stdout.match(/unreadable \(it exceeded 0\.8s\)/g) ?? []).length, 2, r.stdout);
  });
  it('a CLI whose start throws (ETXTBSY) is one unreadable line; the read-out exits 0', async (t) => {
    const sb = sandbox();
    const fds = ['codex', 'agy'].map((cli) => openSync(join(sb.home, 'bin', cli), 'r+'));
    try {
      if (spawnSync(join(sb.home, 'bin', 'agy'), [], { stdio: 'ignore' }).error?.code !== 'ETXTBSY') return t.skip('this host does not refuse exec of a file open for writing');
      const r = await main([], sb.ctx());
      assert.equal(r.code, 0, r.stderr);
      assert.equal((r.stdout.match(/unreadable \(.*could not start \(ETXTBSY\)\)/g) ?? []).length, 2, r.stdout);
    } finally { fds.forEach((fd) => closeSync(fd)); }
  });
  it('a set proceeds on an unreadable catalog, stating the value was not checked', async () => {
    const sb = sandbox({ codex: 'fail' });
    const r = await main(['--set', 'CODEX_MODEL=gpt-9-anything', '--apply'], sb.ctx());
    assert.equal(r.code, 0, r.stderr);
    assert.equal(readFileSync(sb.conf, 'utf8'), 'CODEX_MODEL=gpt-9-anything\n');
    assert.match(r.stdout, /codex-cli-bridge: the value was not checked/);
  });
  it('the leaf bounds equal the wrappers constants', () => {
    const bounds = leaf('CATALOG_BOUNDS_MS');
    for (const rel of WRAPPERS.slice(0, 2)) assert.equal(bounds['codex-cli-bridge'], 1000 * Number(wrapperSource(rel).match(/^CODEX_CATALOG_TIMEOUT_S=(\d+)$/m)[1]), rel);
    for (const rel of WRAPPERS.slice(2)) assert.equal(bounds['antigravity-cli-bridge'], 1000 * Number(wrapperSource(rel).match(/^AGY_CATALOG_TIMEOUT=(\d+)s$/m)[1]), rel);
    for (const rel of WRAPPERS) assert.match(wrapperSource(rel), new RegExp(`--kill-after=${leaf('CATALOG_KILL_GRACE_MS') / 1000}s "\\$(CODEX_CATALOG_TIMEOUT_S|AGY_CATALOG_TIMEOUT)"`), rel);
  });
});

describe('the manifests declare the model keys; no reader calls them unknown — spec:bridge-settings/S6', () => {
  it('each key is kind posture, its default the posture block value, applying to every wrapper', () => {
    for (const [dir, keys] of [['codex-cli-bridge', { CODEX_MODEL: 'model', CODEX_EFFORT: 'effort' }], ['antigravity-cli-bridge', { AGY_MODEL: 'model' }]]) {
      const manifest = JSON.parse(readFileSync(join(REPO, dir, 'capability.json'), 'utf8'));
      const cmds = Object.values(manifest.roles).map((r) => r.cmd);
      for (const [key, slot] of Object.entries(keys)) {
        const entry = (manifest.settings ?? []).find((s) => s.key === key);
        assert.ok(entry, `${dir} declares ${key}`);
        assert.deepEqual([entry.kind, entry.default, [...entry.appliesTo].sort()], ['posture', manifest.posture[slot], [...cmds].sort()]);
      }
    }
  });
  for (const dir of ['codex-cli-bridge', 'antigravity-cli-bridge', 'agent-workflow-kit/bridges/codex-cli-bridge', 'agent-workflow-kit/bridges/antigravity-cli-bridge']) {
    it(`manifest validate --strict passes on ${dir}`, () => {
      const r = spawnSync(process.execPath, [join(KIT, 'tools', 'manifest', 'validate.mjs'), '--strict', join(REPO, dir)], { encoding: 'utf8' });
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.ok(JSON.parse(readFileSync(join(REPO, dir, 'capability.json'), 'utf8')).settings.some((s) => s.kind === 'posture'), `${dir} carries the posture keys`);
    });
  }
  it('the kit reader and every wrapper recognise the three keys', async () => {
    const sb = sandbox({ settings: 'CODEX_MODEL=gpt-6-luna\nCODEX_EFFORT=low\nAGY_MODEL=Astra Two (Low)\n' });
    assert.doesNotMatch((await main([], sb.ctx())).stdout, /unknown keys/);
    const fns = ['aw_settings_file', 'aw_settings_known', 'aw_int_in_range', 'aw_settings_valid', 'aw_apply_settings'];
    for (const rel of WRAPPERS) {
      const sh = runShell(rel, fns, 'unset AW_SETTINGS_NOTIFIED; AW_SETTINGS_APPLIED=""; aw_apply_settings', sb.home);
      assert.equal(sh.status, 0, rel);
      assert.doesNotMatch(sh.stderr, /unknown key/, `${rel}: ${sh.stderr}`);
    }
  });
  it('an empty AGY_MODEL environment value drops the model in the wrapper reader too', () => {
    assert.match(wrapperSource(WRAPPERS[2]), /^aw_read_posture AGY_MODEL "\$DEFAULT_AGY_MODEL" ""$/m);
    assert.match(wrapperSource(WRAPPERS[0]), /^aw_read_posture CODEX_MODEL "\$DEFAULT_CODEX_MODEL" "\$DEFAULT_CODEX_MODEL"$/m);
  });
});

describe('the writer refuses an empty, padded or control-byte model value — spec:bridge-settings/S7', () => {
  for (const value of ['', ' gpt-6-luna', 'gpt-6-luna\t', `gpt${String.fromCharCode(1)}x`, `gpt${String.fromCharCode(127)}x`]) {
    it(`CODEX_MODEL=${JSON.stringify(value)} exits 2 before the file or a catalog is read`, async () => {
      const sb = sandbox({ settings: '# mine\n' });
      const reads = [];
      const r = await main(['--set', `CODEX_MODEL=${value}`, '--apply'], sb.ctx({}, { readFile: (p, enc) => { reads.push(String(p)); return readFileSync(p, enc); } }));
      assert.equal(r.code, 2, r.stdout);
      assert.match(r.stderr, /invalid value/);
      assert.ok(!reads.includes(sb.conf), 'nothing read of the settings file');
      assert.deepEqual(calls(sb), [], 'no catalog read');
    });
  }
});

describe('the catalog read carries no API key or base URL and runs no model — spec:bridge-settings/S8', () => {
  it('each CLI is called once with its catalog argv and a cleared environment', async () => {
    const sb = sandbox();
    const secrets = { OPENAI_API_KEY: 's1', CODEX_API_KEY: 's2', GEMINI_API_KEY: 's3', FOO_API_KEY: 's4', OPENAI_BASE_URL: 'http://evil' };
    assert.equal((await main([], sb.ctx(secrets))).code, 0);
    const log = calls(sb);
    assert.deepEqual(log.map((c) => [c.cli, c.argv]).sort(), [['agy', ['models']], ['codex', ['debug', 'models', '-c', 'model_provider=openai']]]);
    for (const c of log) assert.deepEqual(Object.keys(c.env).filter((k) => /_API_KEY$/.test(k) || (c.cli === 'codex' && k === 'OPENAI_BASE_URL')), [], c.cli);
  });
  it('catalogEnv drops every *_API_KEY, and OPENAI_BASE_URL for codex only', () => {
    const env = { PATH: '/b', X_API_KEY: '1', OPENAI_BASE_URL: 'u', KEEP: 'k' };
    assert.deepEqual(leaf('catalogEnv')('codex-cli-bridge', env), { PATH: '/b', KEEP: 'k' });
    assert.deepEqual(leaf('catalogEnv')('antigravity-cli-bridge', env), { PATH: '/b', OPENAI_BASE_URL: 'u', KEEP: 'k' });
  });
});

const AGY_MODEL_RE = /\bGemini \d+(?:\.\d+)* \w+(?: \(\w+\))?|\bClaude (?:Sonnet|Opus|Haiku) \d+(?:\.\d+)*(?: \(\w+\))?|\bGPT-OSS \d+B(?: \(\w+\))?|\b(?:gemini-|claude-(?:opus|sonnet|haiku)-|gpt-oss-)\d[\w.-]*/g;
const EARLIER_DISPLAY = 'Gemini 3.8 Flash (High)';
const EARLIER_CATALOG_ID = 'gemini-3.8-flash-high';
const AGY_DEFAULT_SLOT = 'posture.model';
const RENDER_PROBE = 'x';
const KIT_README = 'agent-workflow-kit/README.md';
const SETTINGS_MODE = 'agent-workflow-kit/references/modes/bridge-settings.md';
const shippedAgyText = (rel) => {
  const src = readFileSync(join(REPO, rel), 'utf8');
  if (rel === AGY_MANIFEST_PATH) {
    const manifest = JSON.parse(src);
    manifest.posture.model = '';
    manifest.settings.find((entry) => entry.key === 'AGY_MODEL').default = '';
    return JSON.stringify(manifest);
  }
  const row = AGY_POSTURE_ROWS.find(({ wrapper }) => wrapper === rel);
  if (!row) return src;
  assert.equal(typeof syncMirrors.renderPostureDefaults, 'function', 'renderPostureDefaults export is absent');
  const region = syncMirrors.renderPostureDefaults(row, { model: RENDER_PROBE }).split('\n');
  const lines = src.split('\n');
  const start = lines.indexOf(region[0]);
  const end = lines.indexOf(region.at(-1));
  assert.ok(start >= 0 && end > start, `${rel}: generated posture defaults region`);
  return [...lines.slice(0, start), ...lines.slice(end + 1)].join('\n');
};
describe('the shipped text names each default and the command — spec:bridge-settings/S10', () => {
  const MODEL_RE = /\bgpt-\d[\w.-]*|\bcodex-mini[\w.-]*|\bGemini \d+(?:\.\d+)? (?:Flash|Pro)(?: \((?:Low|Medium|High)\))?|\bClaude (?:Sonnet|Opus|Haiku) \d+(?:\.\d+)?(?: \(Thinking\))?|\bGPT-OSS \d+B(?: \(\w+\))?/g;
  const NAMING = ['codex-cli-bridge/SKILL.md', 'codex-cli-bridge/references/driving-codex.md', 'codex-cli-bridge/references/sandbox-and-flags.md',
    'antigravity-cli-bridge/SKILL.md', 'antigravity-cli-bridge/references/driving-agy.md', 'antigravity-cli-bridge/references/models-and-flags.md',
    ...WRAPPERS, KIT_README, SETTINGS_MODE];
  for (const rel of [...NAMING.filter((name) => name.startsWith(`${CODEX_BRIDGE}/`)), `${CODEX_BRIDGE}/capability.json`]) {
    it(`${rel} lists no vendor model beyond the defaults`, () => {
      const extra = [...readFileSync(join(REPO, rel), 'utf8').matchAll(MODEL_RE)].map((m) => m[0]).filter((m) => m !== CODEX_DEFAULT);
      assert.deepEqual([...new Set(extra)], []);
    });
  }
  it('the agy model detector matches earlier display and catalog-id shapes and the manifest default whole', () => {
    for (const model of [EARLIER_DISPLAY, EARLIER_CATALOG_ID, AGY_DEFAULT]) assert.deepEqual([...model.matchAll(AGY_MODEL_RE)].map((match) => match[0]), [model]);
  });
  const agyFiles = syncMirrors.walkFiles(join(REPO, AGY_BRIDGE)).filter((rel) => !rel.endsWith('.test.mjs') && rel !== 'CHANGELOG.md').map((rel) => join(AGY_BRIDGE, rel));
  for (const rel of [...agyFiles, KIT_README, SETTINGS_MODE]) {
    it(`${rel} names no agy model outside the manifest values and generated regions`, () => {
      const matches = [...shippedAgyText(rel).matchAll(AGY_MODEL_RE)].map((match) => match[0]);
      assert.deepEqual([...new Set(matches)], []);
    });
  }
  for (const rel of [KIT_README, SETTINGS_MODE]) {
    it(`${rel} lists no codex model beyond its default`, () => {
      const extra = [...readFileSync(join(REPO, rel), 'utf8').matchAll(MODEL_RE)].map((m) => m[0]).filter((m) => /^(?:gpt-|codex-mini)/.test(m) && m !== CODEX_DEFAULT);
      assert.deepEqual([...new Set(extra)], []);
    });
  }
  for (const rel of [...NAMING.filter((name) => name.startsWith(`${AGY_BRIDGE}/`)), AGY_MANIFEST_PATH, KIT_README]) {
    it(`${rel} names posture.model`, () => {
      const src = readFileSync(join(REPO, rel), 'utf8');
      const prose = rel === AGY_MANIFEST_PATH
        ? JSON.parse(src).modeCatalog.find((mode) => mode.key === 'run')?.guardrails?.find(({ value }) => value.includes('AGY_MODEL'))?.value
        : rel === KIT_README ? src.split('`AGY_MODEL` (')[1]?.split(')')[0] : src;
      assert.ok(prose?.includes(AGY_DEFAULT_SLOT), `${rel} does not name ${AGY_DEFAULT_SLOT}`);
    });
  }
  it(`${SETTINGS_MODE} names posture.model in the AGY_MODEL row`, () => {
    const row = readFileSync(join(REPO, SETTINGS_MODE), 'utf8').split('\n').find((line) => line.startsWith('|') && line.includes('`AGY_MODEL`'));
    assert.ok(row?.includes(AGY_DEFAULT_SLOT), `AGY_MODEL row does not name ${AGY_DEFAULT_SLOT}`);
  });
  for (const rel of NAMING) {
    it(`${rel} names /agent-workflow-kit bridge-settings`, () => {
      assert.ok(readFileSync(join(REPO, rel), 'utf8').includes('/agent-workflow-kit bridge-settings'));
    });
    it(`${rel} never calls a model key unsettable`, () => {
      assert.doesNotMatch(readFileSync(join(REPO, rel), 'utf8'), /\bnot\b\** (?:file-)?settable|never settable/i);
    });
  }
});

describe('the recipes quota note gives no per-call cheapest-model advice — spec:bridge-settings/S11', () => {
  for (const rel of ['agent-workflow-kit/tools/recipes.mjs', 'agent-workflow-kit/references/modes/recipes.md']) {
    it(rel, () => assert.doesNotMatch(readFileSync(join(REPO, rel), 'utf8'), /cheapest[ -]model|top-tier model/i));
  }
});

describe('the upgrade survival check reports the model keys current — spec:bridge-settings/S12', () => {
  it('--reconcile over the three keys', async () => {
    const sb = sandbox({ settings: 'CODEX_MODEL=gpt-6-luna\nCODEX_EFFORT=low\nAGY_MODEL=Astra Two (Low)\n' });
    const r = await main(['--reconcile'], sb.ctx());
    assert.equal(r.stdout, '  bridge-settings: 3 key(s) recognized, all current');
    assert.deepEqual(calls(sb), [], 'reconcile reads no catalog');
  });
  it('the host survey still emits no model field with a model key set', () => {
    const sb = sandbox({ settings: 'CODEX_MODEL=gpt-6-luna\n' });
    const bridges = surveyBridges({ ...sb.ctx(), detect: () => [], findOnPath: (cmd) => ({ bin: cmd, state: 'missing', path: null }) });
    assert.ok(!/"model"/i.test(JSON.stringify(bridges)));
  });
});

describe('--json is one document for each catalog state — spec:bridge-settings/S13', () => {
  it('offered, unreadable and not-installed', async () => {
    const out = JSON.parse((await main(['--json'], sandbox({ agy: 'fail' }).ctx())).stdout);
    const codex = bridgeOf(out, 'codex-cli-bridge');
    assert.deepEqual([codex.model.value, codex.model.source, codex.effort.value, codex.effort.source], ['gpt-6.2-sol', 'default', 'high', 'default']);
    assert.deepEqual(codex.catalog, { state: 'offered', cause: null, entries: [{ model: 'gpt-6.2-sol', efforts: ['low', 'medium', 'high'] }, { model: 'gpt-6-luna', efforts: ['low', 'medium'] }] });
    assert.deepEqual(bridgeOf(out, 'antigravity-cli-bridge').catalog, { state: 'unreadable', cause: 'agy models exited 3', entries: [] });
    const none = JSON.parse((await main(['--json'], sandbox({ codex: 'absent' }).ctx())).stdout);
    assert.deepEqual(bridgeOf(none, 'codex-cli-bridge').catalog, { state: 'not-installed', cause: 'codex is not on PATH', entries: [] });
    assert.deepEqual(bridgeOf(none, 'antigravity-cli-bridge').catalog.entries, [{ model: AGY_DEFAULT }, { model: AGY_SAMPLE }]);
  });
});

describe('a set reads only that bridge catalog — spec:bridge-settings/S14', () => {
  it('AGY_MODEL spawns no codex; a codex key spawns no agy', async () => {
    const a = sandbox();
    assert.equal((await main(['--set', 'AGY_MODEL=Astra Two (Low)'], a.ctx())).code, 0);
    assert.deepEqual(calls(a).map((c) => c.cli), ['agy']);
    const c = sandbox();
    assert.equal((await main(['--set', 'CODEX_EFFORT=low'], c.ctx())).code, 0);
    assert.deepEqual(calls(c).map((x) => x.cli), ['codex']);
  });
});
describe('the judge catalog comes from its manifest — spec:bridge-settings/S15', () => {
  it('shows the default and the unsorted offered list without another CLI call', async () => {
    const sb = sandbox(); const bundleRoot = makeJudgeBundle(); const read = await main([], sb.ctx({}, { bundleRoot }));
    const json = await main(['--json'], sb.ctx({}, { bundleRoot }));
    assert.equal(read.code, 0, read.stderr); assert.equal(json.code, 0, json.stderr);
    const judge = bridgeOf(JSON.parse(json.stdout), JUDGE); assert.deepEqual([judge?.model.value, judge?.model.source], ['jev-1.13.0', 'default']);
    assert.match(read.stdout, /typesafe-jev-bridge: model jev-1\.13\.0 \[default\]/);
    assert.deepEqual(calls(sb).map((call) => call.cli).sort(), ['agy', 'agy', 'codex', 'codex']);
    assert.deepEqual(judge.catalog.entries, JUDGE_OFFERED.map((model) => ({ model }))); assert.equal(judge.catalog.state, 'offered');
    assert.match(read.stdout, /offered: jev-1\.14\.0, jev-1\.13\.0/);
  });
  for (const [name, catalog] of [['absent', {}], ['empty', { offered: [] }], ['non-array', { offered: 'jev-1.13.0' }], ['non-string', { offered: [42] }]]) {
    it(`the ${name} offered list is unreadable and a set is unchecked without a CLI call`, async () => {
      const sb = sandbox(); const bundleRoot = makeJudgeBundle(catalog);
      const read = await main([], sb.ctx({}, { bundleRoot })); const json = await main(['--json'], sb.ctx({}, { bundleRoot })); const before = calls(sb); const set = await main(['--set', 'JEV_MODEL=jev-1.14.0', '--apply'], sb.ctx({}, { bundleRoot }));
      assert.equal(read.code, 0, read.stderr); assert.equal(json.code, 0, json.stderr); assert.equal(set.code, 0, set.stderr);
      assert.equal(before.length, 4); assert.deepEqual(calls(sb), before); assert.equal(readFileSync(sb.conf, 'utf8'), 'JEV_MODEL=jev-1.14.0\n'); assert.match(set.stdout, /the value was not checked/);
      const { state, cause, entries } = bridgeOf(JSON.parse(json.stdout), JUDGE).catalog;
      assert.equal(state, 'unreadable'); assert.deepEqual(entries, []); assert.match(cause, /offered/i); assert.ok(read.stdout.split('\n').some((line) => line.includes(JUDGE) && line.includes('unreadable') && line.includes(cause)), read.stdout);
    });
  }
});
describe('the judge set checks offered versions before writing — spec:bridge-settings/S16', () => {
  it('writes an offered version without a CLI call and refuses unoffered versions before writing', async () => {
    const accepted = sandbox(); const sb = sandbox(); const bundleRoot = makeJudgeBundle();
    const result = await main(['--set', 'JEV_MODEL=jev-1.14.0', '--apply'], accepted.ctx({}, { bundleRoot }));
    assert.equal(result.code, 0, result.stderr); assert.equal(readFileSync(accepted.conf, 'utf8'), 'JEV_MODEL=jev-1.14.0\n'); assert.deepEqual(calls(accepted), []);
    for (const model of ['jev-9.99.0', 'jev-latest']) for (const extra of [[], ['--apply']]) {
      const result = await main(['--set', `JEV_MODEL=${model}`, ...extra], sb.ctx({}, { bundleRoot }));
      assert.equal(existsSync(sb.conf), false); assert.deepEqual(calls(sb), []); assert.equal(result.code, 2, result.stderr);
      for (const offered of JUDGE_OFFERED) assert.ok(result.stderr.includes(offered), result.stderr);
    }
  });
});
describe('the judge environment notes describe its own run — spec:bridge-settings/S17', () => {
  it('the shadow line names the run value, offered check and uncalibrated mark', async () => {
    const sb = sandbox(); const result = await main(['--set', 'JEV_MODEL=jev-1.13.0'], sb.ctx({ JEV_MODEL: 'jev-1.14.0' }, { bundleRoot: makeJudgeBundle() }));
    assert.equal(result.code, 0, result.stderr); const shadow = result.stdout.split('\n').find((line) => /JEV_MODEL.*environment/.test(line));
    assert.ok(shadow, result.stdout); for (const word of ['jev-1.14.0', 'offered', 'uncalibrated']) assert.ok(shadow.includes(word), shadow);
  });
  it('an empty environment value names the default, not a turned-away value', async () => {
    const sb = sandbox(); const result = await main(['--set', 'JEV_MODEL=jev-1.14.0'], sb.ctx({ JEV_MODEL: '' }, { bundleRoot: makeJudgeBundle() }));
    assert.equal(result.code, 0, result.stderr); const shadow = result.stdout.split('\n').find((line) => /JEV_MODEL.*environment/.test(line));
    assert.ok(shadow, result.stdout); assert.match(shadow, /empty value selects the default/); assert.doesNotMatch(shadow, /runs for that run|turns it away/);
  });
  it('a control-byte note names jev-ask and no codex wrapper', async () => {
    const result = await main(['--json'], sandbox().ctx({ JEV_MODEL: 'x\x01y' }, { bundleRoot: makeJudgeBundle() })); assert.equal(result.code, 0, result.stderr);
    const note = bridgeOf(JSON.parse(result.stdout), JUDGE).model.note; assert.match(note, /jev-ask/); assert.doesNotMatch(note, /codex/);
  });
});
describe('the judge stays out of renders and is a known setting — spec:bridge-settings/S18', () => {
  it('file and environment values add no judge model; every wrapper accepts the key', async () => {
    const sb = sandbox({ settings: 'JEV_MODEL=jev-1.14.0\n' }); const ctx = sb.ctx({ JEV_MODEL: 'jev-1.13.0' });
    const settings = settingsSnapshot(ctx); const posture = composeConfiguredPosture({ settings }); const report = buildReport([], settings, null, posture);
    const survey = surveyBridges({ ...ctx, detect: () => [], findOnPath: (cmd) => ({ bin: cmd, state: 'missing', path: null }) });
    for (const rendered of [posture, composeStatusLine([], report.recommendation, settings, null, posture), JSON.stringify(report), JSON.stringify(survey)]) assert.doesNotMatch(rendered, /JEV_MODEL|jev-\d|(?:judge|jev|typesafe-jev-bridge)\s+model=/);
    assert.doesNotMatch(JSON.stringify(survey), /"model"/i); assert.deepEqual(calls(sb), []);
    const warnings = [...WRAPPERS, `${JUDGE}/bin/jev-ask.sh`].map((rel) => {
      const shell = runShell(rel, ['aw_settings_file', 'aw_settings_known', 'aw_int_in_range', 'aw_settings_valid', 'aw_apply_settings'], 'unset AW_SETTINGS_NOTIFIED; AW_SETTINGS_APPLIED=""; aw_apply_settings', sb.home);
      assert.equal(shell.status, 0, `${rel}: ${shell.stderr}`); return { wrapper: rel, stderr: shell.stderr };
    }).filter(({ stderr }) => /unknown key/.test(stderr));
    const reader = await main(['--json'], ctx); assert.equal(reader.code, 0, reader.stderr); assert.deepEqual({ unknown: JSON.parse(reader.stdout).unknownKeys, warnings }, { unknown: [], warnings: [] });
  });
});
