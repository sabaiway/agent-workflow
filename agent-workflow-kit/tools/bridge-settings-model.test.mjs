// bridge-settings-model.test.mjs — the model keys on the bridge-settings command (spec bridge-settings):
// the read-out of each bridge's host posture and the models its installed CLI offers, the set judged
// against that bridge's catalog before any write, and the shipped text naming only each default.
// Fake `codex` and `agy` CLIs sit on the injected PATH; each logs its argv and environment.

import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, openSync, closeSync, symlinkSync, chmodSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { tmpdir } from 'node:os';
import { basename, join, dirname, resolve, delimiter } from 'node:path';
import { PassThrough } from 'node:stream';
import { setImmediate as waitForPendingPromises } from 'node:timers/promises';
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
const AGY_SAMPLE_ID = 'astra-two-low';
const AGY_DEFAULT_DISPLAY = 'Astra One (High)';
const AGY_UNOFFERED = `Unoffered ${AGY_DEFAULT}`;
const AGY_ENTRIES = [{ model: AGY_DEFAULT, display: AGY_DEFAULT_DISPLAY }, { model: AGY_SAMPLE_ID, display: AGY_SAMPLE }];
const renderAgyOffered = (entries) => entries.map(({ model, display }) => `${model} (${display})`).join(', ');
const agyOffered = renderAgyOffered(AGY_ENTRIES);
const AGY_HOME_ENTRY = { model: 'astra-home-low', display: 'Astra Home (Low)' };
const AGY_COMMAND = 'agy';
const CODEX_COMMAND = 'codex';
const JSON_OPTION = '--json';
const SET_OPTION = '--set';
const UNSET_OPTION = '--unset';
const APPLY_OPTION = '--apply';
const AGY_MODEL_KEY = 'AGY_MODEL';
const SUCCESS = 0;
const EXECUTABLE_MODE = 0o755;
const TEXT_ENCODING = 'utf8';
const CATALOG_ABSENT = 'absent';
const LOCAL_BIN = '.local/bin';
const FAKE_CATALOG_HANG_MILLISECONDS = 20000;
const AGY_OFFERED_LINE = /^[ \t]*antigravity-cli-bridge: model [^\n]+\n[ \t]+offered: (.+)$/mu;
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
const renderAgyCatalog = (entries) => `Available models:\n${entries.map(({ model, display }) => `${model}\t${display}\n`).join('')}`;
const agyCatalog = renderAgyCatalog(AGY_ENTRIES);
const catalogOutputs = { codex: { ok: CODEX_CATALOG, notjson: 'not json', empty: '{"models":[]}' }, agy: { ok: agyCatalog, notjson: 'no tab here\n', empty: '' } };

const renderFakeSource = (command, catalog = catalogOutputs[command].ok) => [
  `#!${process.execPath}`,
  "const { appendFileSync } = require('node:fs');",
  `appendFileSync(process.env.FAKE_LOG, JSON.stringify({ cli: '${command}', argv: process.argv.slice(2), env: process.env }) + '\\n');`,
  `const mode = process.env.FAKE_${command.toUpperCase()}_MODE || 'ok';`,
  "if (mode === 'hang') {",
  "  process.on('SIGTERM', () => undefined);",
  `  setTimeout(() => undefined, ${FAKE_CATALOG_HANG_MILLISECONDS});`,
  "} else if (mode === 'fail') {",
  '  process.exit(3);',
  '} else {',
  `  process.stdout.write(${JSON.stringify({ ...catalogOutputs[command], ok: catalog })}[mode]);`,
  '}',
  '',
].join('\n');

const writeFakeAgy = (directory, entries) => writeFileSync(join(directory, AGY_COMMAND),
  renderFakeSource(AGY_COMMAND, renderAgyCatalog(entries)), { mode: EXECUTABLE_MODE });

const SHARED = mkdtempSync(join(tmpdir(), 'awf-bsm-'));
after(() => rmSync(SHARED, { recursive: true, force: true }));
let seq = 0;
// { codex, agy }: 'absent' leaves the CLI off PATH; any other value is the fake's mode.
const sandbox = ({ codex = 'ok', agy = 'ok', settings } = {}) => {
  const home = join(SHARED, `sb-${++seq}`);
  const bin = join(home, 'bin');
  mkdirSync(join(home, 'agent-workflow'), { recursive: true });
  mkdirSync(bin);
  if (codex !== CATALOG_ABSENT) writeFileSync(join(bin, CODEX_COMMAND), renderFakeSource(CODEX_COMMAND), { mode: EXECUTABLE_MODE });
  if (agy !== CATALOG_ABSENT) writeFileSync(join(bin, AGY_COMMAND), renderFakeSource(AGY_COMMAND), { mode: EXECUTABLE_MODE });
  const conf = join(home, 'agent-workflow', 'bridge-settings.conf');
  if (settings !== undefined) writeFileSync(conf, settings);
  const log = join(home, 'calls.log');
  const env = { XDG_CONFIG_HOME: home, PATH: bin, FAKE_LOG: log, FAKE_CODEX_MODE: codex, FAKE_AGY_MODE: agy };
  return { home, conf, log, ctx: (extra = {}, more = {}) => ({ getenv: { ...env, ...extra }, home, ...more }) };
};
const calls = (sb) => (existsSync(sb.log) ? readFileSync(sb.log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);
const bridgeOf = (json, name) => json.bridges.find((b) => b.bridge === name);
const JUDGE = 'typesafe-jev-bridge'; const JUDGE_OFFERED = ['jev-1.14.0', 'jev-1.13.0'];
const JUDGE_FIXTURE_DEFAULT = 'jev-1.13.0';
const makeJudgeBundle = (catalog = { offered: JUDGE_OFFERED }, defaults = {}) => {
  const modelDefaults = { [JUDGE]: JUDGE_FIXTURE_DEFAULT, ...defaults };
  const bundleRoot = mkdtempSync(join(SHARED, 'bundle-'));
  for (const name of ['codex-cli-bridge', 'antigravity-cli-bridge', JUDGE]) {
    const manifest = JSON.parse(readFileSync(join(REPO, name, 'capability.json'), 'utf8'));
    if (name === JUDGE) manifest.settings = [{ key: 'JEV_MODEL', kind: 'posture', appliesTo: ['jev-ask'], effect: 'Selects the judge model.', ...catalog }];
    if (name in modelDefaults) {
      manifest.posture.model = modelDefaults[name];
      manifest.settings.find((entry) => entry.kind === 'posture' && entry.key.endsWith('_MODEL')).default = modelDefaults[name];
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
const CODEX_WRAPPERS = ['codex-cli-bridge/bin/codex-exec.sh', 'codex-cli-bridge/bin/codex-review.sh'];
const WRAPPERS = [...CODEX_WRAPPERS, ...AGY_WRAPPERS];
const wrapperSource = (rel) => readFileSync(join(REPO, rel), 'utf8');
const runShell = (rel, fns, body, home) => spawnSync('bash', ['-c', `${fns.map((n) => extractBashFn(wrapperSource(rel), n)).join('\n')}\n${body}`],
  { encoding: 'utf8', env: { PATH: process.env.PATH, HOME: home, XDG_CONFIG_HOME: home } });

describe('the read-out on a fresh host — spec:bridge-settings/S1', () => {
  it('names each bridge manifest default with source default and the models each CLI offers — spec:bridge-settings/S19', async () => {
    const sb = sandbox();
    const r = await main([], sb.ctx());
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.stdout, /codex-cli-bridge: model gpt-6\.2-sol \[default\] · effort high \[default\]/);
    assert.ok(r.stdout.includes(`antigravity-cli-bridge: model ${AGY_DEFAULT} [default]`), r.stdout);
    assert.match(r.stdout, /offered: gpt-6\.2-sol \(low, medium, high\), gpt-6-luna \(low, medium\)\n/);
    assert.doesNotMatch(r.stdout, /gpt-6-hidden/, 'only visibility list entries are offered');
    assert.equal(r.stdout.match(AGY_OFFERED_LINE)?.[1], agyOffered);
  });
  it('reads other defaults from the supplied bundle manifests', async () => {
    const sb = sandbox();
    const bundleRoot = makeJudgeBundle(undefined, FIXTURE_DEFAULTS);
    const r = await main([], sb.ctx({}, { bundleRoot }));
    assert.equal(r.code, 0, r.stderr);
    for (const [name, model] of Object.entries(FIXTURE_DEFAULTS)) assert.ok(r.stdout.includes(`${name}: model ${model} [default]`), r.stdout);
  });
});

it('uses the agy in the supplied HOME and starts it with that directory first on PATH — spec:bridge-settings/S21', async () => {
  const testSandbox = sandbox();
  const suppliedHome = join(testSandbox.home, 'supplied-home');
  const homeBin = join(suppliedHome, LOCAL_BIN);
  mkdirSync(homeBin, { recursive: true });
  writeFakeAgy(homeBin, [AGY_HOME_ENTRY]);
  const readout = await main([], testSandbox.ctx({ HOME: suppliedHome, FIXTURE_API_KEY: 'unused-fixture-key' }));
  const offered = readout.stdout.match(AGY_OFFERED_LINE)?.[1];
  assert.equal(offered, renderAgyOffered([AGY_HOME_ENTRY]));
  const agyCalls = calls(testSandbox).filter(({ cli }) => cli === AGY_COMMAND);
  assert.deepEqual(agyCalls.map(({ env }) => env.PATH.split(delimiter)[0]), [homeBin]);
  const [agyCall] = agyCalls;
  assert.deepEqual(Object.keys(agyCall.env).filter((key) => /_API_KEY$/u.test(key)), []);
});

// A shell fake: Node resolves its own script path by the text, so a Node fake cannot start from such a path.
const shellAgy = `#!/bin/sh\nprintf '%s\\t%s\\n' '${AGY_HOME_ENTRY.model}' '${AGY_HOME_ENTRY.display}'\n`;
it('a symlink followed by .. in an absolute PATH entry is read as the system reads it', async () => {
  const testSandbox = sandbox();
  const physicalFolder = join(testSandbox.home, 'physical');
  const linkTarget = join(physicalFolder, 'linked');
  mkdirSync(linkTarget, { recursive: true });
  writeFileSync(join(physicalFolder, AGY_COMMAND), shellAgy, { mode: EXECUTABLE_MODE });
  symlinkSync(linkTarget, join(testSandbox.home, 'link'));
  const readout = await main([JSON_OPTION], testSandbox.ctx({ HOME: '', PATH: `${testSandbox.home}/link/..` }));
  assert.deepEqual(bridgeOf(JSON.parse(readout.stdout), AGY_BRIDGE).catalog.entries, [AGY_HOME_ENTRY]);
});

const OVERLONG_NAME_LENGTH = 300;
const NO_ACCESS_MODE = 0o000;
const pathEntryCases = [
  { label: 'too long to inspect does not hide a CLI after it', agy: 'ok', state: 'offered', cause: /^null$/u,
    makeEntry: () => `/${'x'.repeat(OVERLONG_NAME_LENGTH)}` },
  { label: 'that is a symlink loop is the stated cause when no CLI follows', agy: CATALOG_ABSENT, state: 'unreadable', cause: /cannot inspect .*ELOOP/u,
    makeEntry: ({ home }) => {
      const loop = join(home, 'loop');
      symlinkSync(loop, loop);
      return loop;
    } },
  { label: 'the user may not search is the stated cause when no CLI follows', agy: CATALOG_ABSENT, state: 'unreadable', cause: /cannot inspect .*EACCES/u,
    skip: process.getuid?.() === 0,
    makeEntry: ({ home }, context) => {
      const lockedFolder = join(home, 'locked');
      mkdirSync(lockedFolder);
      chmodSync(lockedFolder, NO_ACCESS_MODE);
      context.after(() => chmodSync(lockedFolder, EXECUTABLE_MODE));
      return lockedFolder;
    } },
  { label: 'holding an agy with no execute right holds no CLI', agy: CATALOG_ABSENT, state: 'not-installed', cause: /agy is not on PATH/u,
    makeEntry: ({ home }) => {
      writeFileSync(join(home, AGY_COMMAND), shellAgy);
      return home;
    } },
];
for (const { label, agy, state, cause, skip = false, makeEntry } of pathEntryCases) {
  it(`a PATH entry ${label}`, { skip }, async (context) => {
    const testSandbox = sandbox({ agy });
    const workingPath = testSandbox.ctx().getenv.PATH;
    const searchPath = [makeEntry(testSandbox, context), workingPath].join(delimiter);
    const readout = await main([JSON_OPTION], testSandbox.ctx({ PATH: searchPath }));
    const { catalog } = bridgeOf(JSON.parse(readout.stdout), AGY_BRIDGE);
    assert.equal(catalog.state, state);
    assert.match(String(catalog.cause), cause);
  });
}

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
  it('an offered codex posture warns when the environment shadows it', async () => {
    const testSandbox = sandbox();
    const codex = await main([SET_OPTION, 'CODEX_EFFORT=low'], testSandbox.ctx({ CODEX_EFFORT: 'medium' }));
    assert.match(codex.stdout, /CODEX_EFFORT is currently set in the environment — .*one-off, which codex-exec and codex-review refuse unless CODEX_PROBE=1/);
  });
  describe('the agy writer judges both spellings and checks the default by id — spec:bridge-settings/S20', () => {
    for (const spelling of [AGY_SAMPLE, AGY_SAMPLE_ID]) {
      it(`writes ${spelling} exactly as given despite an unoffered environment value`, async () => {
        const testSandbox = sandbox();
        const setting = `${AGY_MODEL_KEY}=${spelling}`;
        const write = await main([SET_OPTION, setting, APPLY_OPTION], testSandbox.ctx({ AGY_MODEL: AGY_UNOFFERED }));
        assert.equal(write.code, SUCCESS, write.stderr);
        assert.equal(readFileSync(testSandbox.conf, TEXT_ENCODING), `${setting}\n`);
        assert.match(write.stdout, /AGY_MODEL is currently set in the environment — .*one-off, which agy-review refuses unless AGY_PROBE=1/);
      });
    }
    it('refuses an agy model in neither column and lists both spellings', async () => {
      const testSandbox = sandbox({ settings: `${AGY_MODEL_KEY}=${AGY_SAMPLE}\n` });
      await refused(testSandbox, [SET_OPTION, `${AGY_MODEL_KEY}=${AGY_UNOFFERED}`], agyOffered);
    });
    it('unsets the model when the default equals an offered id', async () => {
      const testSandbox = sandbox({ settings: `${AGY_MODEL_KEY}=${AGY_SAMPLE_ID}\n` });
      const write = await main([UNSET_OPTION, AGY_MODEL_KEY, APPLY_OPTION], testSandbox.ctx());
      assert.equal(write.code, SUCCESS, write.stderr);
      assert.doesNotMatch(readFileSync(testSandbox.conf, TEXT_ENCODING), /AGY_MODEL/);
    });
    it('refuses an unset when the default matches only another entry’s display string', async () => {
      const testSandbox = sandbox({ settings: `${AGY_MODEL_KEY}=${AGY_SAMPLE_ID}\n` });
      const catalog = [{ model: AGY_SAMPLE_ID, display: AGY_SAMPLE }, { model: AGY_HOME_ENTRY.model, display: AGY_DEFAULT }];
      writeFakeAgy(testSandbox.ctx().getenv.PATH, catalog);
      await refused(testSandbox, [UNSET_OPTION, AGY_MODEL_KEY], renderAgyOffered(catalog));
    });
  });
});

const MOCKED_BOUND_MILLISECONDS = 800;
const MOCKED_GRACE_MILLISECONDS = 50;
const MISSING_PROCESS = 'ESRCH';
const AGY_CATALOG_SOURCE = `${AGY_BRIDGE}/bin/agy-catalog.sh`;
const MILLISECONDS_PER_SECOND = 1000;
const AGY_CATALOG_BOUND = /^AGY_CATALOG_TIMEOUT=(\d+)s$/mu;
const AGY_CATALOG_GRACE_OPTION = /--kill-after(?:=|[ \t]+)(?<grace>"[^"]+"|\S+)\s+"?\$(?:AGY_CATALOG_TIMEOUT|\{AGY_CATALOG_TIMEOUT\})"?/u;
const SHELL_DURATION_REFERENCE = /^\$(?:\{(?<braced>[A-Z_]+)\}|(?<bare>[A-Z_]+))(?<unit>s?)$/u;
const SECONDS_DURATION = /^(\d+)s$/u;

const readAgyCatalogGrace = (source) => {
  const option = source.match(AGY_CATALOG_GRACE_OPTION)?.groups.grace;
  assert.ok(option, 'agy catalog timeout passes --kill-after');
  const duration = option.replaceAll('"', '');
  const reference = duration.match(SHELL_DURATION_REFERENCE)?.groups;
  if (!reference) return duration;
  const name = reference.braced ?? reference.bare;
  const assignment = source.match(new RegExp(`^${name}=(\\d+s?)$`, 'mu'))?.[1];
  assert.ok(assignment, `${name} has a fixed catalog grace`);
  return `${assignment}${reference.unit}`;
};

const STOP_SIGNAL = 'SIGTERM';
const KILL_SIGNAL = 'SIGKILL';
const HIGHEST_LINUX_PROCESS_ID = 4194304;
const STOP_FAILURES = Object.freeze({ [CODEX_COMMAND]: 'EPERM', [AGY_COMMAND]: MISSING_PROCESS });
const FAKE_PROCESS_IDS = Object.freeze({ [CODEX_COMMAND]: HIGHEST_LINUX_PROCESS_ID + 1, [AGY_COMMAND]: HIGHEST_LINUX_PROCESS_ID + 2 });
// Its pid is above any real one, and the case replaces process.kill, so no real signal is sent.
const createOpenOutputChild = ({ executable, unref }) => {
  const command = basename(executable);
  const output = catalogOutputs[command].ok;
  const child = new EventEmitter();
  child.spawnfile = executable;
  child.pid = FAKE_PROCESS_IDS[command];
  child.stdout = new PassThrough();
  child.unref = unref;
  child.stdout.write(output);
  return child;
};

const createSpawnRecorder = (context) => {
  const spawnCatalog = context.mock.fn((executable) => createOpenOutputChild({ executable, unref: context.mock.fn() }));
  const listStarts = () => spawnCatalog.mock.calls.map(({ arguments: [, , options], result }) => ({ child: result, detached: options.detached }));
  return { spawnCatalog, listStarts };
};

const recordSignals = (context) => {
  const signals = [];
  context.mock.method(process, 'kill', (processId, signal) => {
    signals.push([processId, signal]);
    const command = Object.keys(FAKE_PROCESS_IDS).find((name) => FAKE_PROCESS_IDS[name] === Math.abs(processId));
    throw Object.assign(new Error('the signal was not sent'), { code: STOP_FAILURES[command] });
  });
  return signals;
};

const findCatalogLine = (stdout, bridge) => stdout.split('\n').find((line) => line.includes(`${bridge}: the model catalog is unreadable`));

const assertNamesFailedStops = (codexLine, { children, expectedSignals }) => {
  const { spawnfile } = children.find((child) => basename(child.spawnfile) === CODEX_COMMAND);
  for (const signal of expectedSignals) assert.ok(codexLine?.includes(`${signal} for ${spawnfile} (${STOP_FAILURES[CODEX_COMMAND]})`), codexLine);
};

const closeAfterBrokenByte = async (child) => {
  child.stdout.write(Buffer.from([0xff]));
  await waitForPendingPromises();
  child.emit('close', SUCCESS, null);
};

const brokenOutputCases = [
  { label: 'is not valid UTF-8', disturb: closeAfterBrokenByte, cause: 'its output is not valid UTF-8', signals: [] },
  { label: 'cannot be read', disturb: (child) => child.stdout.emit('error', Object.assign(new Error('read failed'), { code: 'EIO' })), cause: 'could not be read (EIO)', signals: [KILL_SIGNAL] },
];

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
    const r = await main([], sb.ctx({}, { catalogBoundsMilliseconds: { 'codex-cli-bridge': 800, 'antigravity-cli-bridge': 800 }, catalogKillGraceMilliseconds: 200 }));
    const elapsed = Date.now() - started;
    assert.equal(r.code, 0, r.stderr);
    assert.ok(elapsed < 1900, `two hung reads took ${elapsed} ms — not concurrent, or not killed`);
    assert.equal((r.stdout.match(/unreadable \(it exceeded 0\.8s\)/g) ?? []).length, 2, r.stdout);
  });
  it('reports both catalogs unreadable when a descendant of each holds its output open — spec:bridge-settings/S22', async (context) => {
    context.mock.timers.enable({ apis: ['setTimeout'] });
    const signals = recordSignals(context);
    const { spawnCatalog, listStarts } = createSpawnRecorder(context);
    const settle = context.mock.fn((outcome) => outcome);
    const reading = main([], sandbox().ctx({}, {
      spawnCatalog,
      catalogBoundsMilliseconds: { [CODEX_BRIDGE]: MOCKED_BOUND_MILLISECONDS, [AGY_BRIDGE]: MOCKED_BOUND_MILLISECONDS },
      catalogKillGraceMilliseconds: MOCKED_GRACE_MILLISECONDS,
    })).then(settle);
    await waitForPendingPromises();
    const starts = listStarts();
    assert.deepEqual(starts.map(({ detached }) => detached), [true, true], 'both commands start, each in its own process group');
    const children = starts.map(({ child }) => child);
    for (const child of children) child.emit('exit', SUCCESS, null);
    context.mock.timers.tick(MOCKED_BOUND_MILLISECONDS);
    await waitForPendingPromises();
    assert.equal(settle.mock.callCount(), 0, 'the grace still runs');
    const processGroups = children.map((child) => -child.pid);
    assert.deepEqual(signals, processGroups.map((group) => [group, STOP_SIGNAL]));
    context.mock.timers.tick(MOCKED_GRACE_MILLISECONDS);
    const readout = await reading;
    assert.deepEqual(signals, [STOP_SIGNAL, KILL_SIGNAL].flatMap((signal) => processGroups.map((group) => [group, signal])));
    assert.equal(readout.code, SUCCESS, readout.stderr);
    const [codexLine, agyLine] = [CODEX_BRIDGE, AGY_BRIDGE].map((bridge) => findCatalogLine(readout.stdout, bridge));
    assertNamesFailedStops(codexLine, { children, expectedSignals: [STOP_SIGNAL, KILL_SIGNAL] });
    assert.ok(agyLine, readout.stdout);
    assert.doesNotMatch(agyLine, /SIGTERM|SIGKILL/u, 'a process already gone is no failed stop');
    for (const child of children) {
      assert.equal(child.stdout.destroyed, true, 'the held output is closed on this side');
      assert.equal(child.unref.mock.callCount(), 1, 'the child no longer keeps the command alive');
    }
  });
  for (const { label, disturb, cause, signals: expectedSignals } of brokenOutputCases) {
    it(`output that ${label} is one unreadable line for each catalog`, async (context) => {
      const signals = recordSignals(context);
      const { spawnCatalog, listStarts } = createSpawnRecorder(context);
      const reading = main([], sandbox().ctx({}, { spawnCatalog }));
      await waitForPendingPromises();
      const starts = listStarts();
      await Promise.all(starts.map(({ child }) => disturb(child)));
      const readout = await reading;
      assert.equal(readout.code, SUCCESS, readout.stderr);
      for (const bridge of [CODEX_BRIDGE, AGY_BRIDGE]) assert.ok(findCatalogLine(readout.stdout, bridge)?.includes(cause), readout.stdout);
      assertNamesFailedStops(findCatalogLine(readout.stdout, CODEX_BRIDGE), { children: starts.map(({ child }) => child), expectedSignals });
      assert.deepEqual(signals, starts.flatMap(({ child }) => expectedSignals.map((signal) => [-child.pid, signal])));
    });
  }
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
  it('the leaf bounds equal the Codex wrapper and agy catalog constants', () => {
    const bounds = leaf('CATALOG_BOUNDS_MILLISECONDS');
    const grace = leaf('CATALOG_KILL_GRACE_MILLISECONDS') / MILLISECONDS_PER_SECOND;
    for (const wrapper of CODEX_WRAPPERS) {
      const source = wrapperSource(wrapper);
      assert.equal(bounds[CODEX_BRIDGE], MILLISECONDS_PER_SECOND * Number(source.match(/^CODEX_CATALOG_TIMEOUT_S=(\d+)$/mu)[1]), wrapper);
      assert.match(source, new RegExp(`--kill-after=${grace}s "\\$CODEX_CATALOG_TIMEOUT_S"`, 'u'), wrapper);
    }
    assert.ok(existsSync(join(REPO, AGY_CATALOG_SOURCE)), `${AGY_CATALOG_SOURCE} must carry the agy catalog bound and kill grace`);
    const agySource = wrapperSource(AGY_CATALOG_SOURCE);
    const bound = agySource.match(AGY_CATALOG_BOUND)?.[1];
    assert.equal(bounds[AGY_BRIDGE], MILLISECONDS_PER_SECOND * Number(bound), AGY_CATALOG_SOURCE);
    assert.equal(Number(readAgyCatalogGrace(agySource).match(SECONDS_DURATION)?.[1]), grace, AGY_CATALOG_SOURCE);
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
  it('buildCatalogEnvironment drops every *_API_KEY, and OPENAI_BASE_URL for codex only', () => {
    const env = { PATH: '/b', X_API_KEY: '1', OPENAI_BASE_URL: 'u', KEEP: 'k' };
    assert.deepEqual(leaf('buildCatalogEnvironment')('codex-cli-bridge', env), { PATH: '/b', KEEP: 'k' });
    assert.deepEqual(leaf('buildCatalogEnvironment')('antigravity-cli-bridge', env), { PATH: '/b', OPENAI_BASE_URL: 'u', KEEP: 'k' });
    assert.equal(leaf('buildCatalogEnvironment')(AGY_BRIDGE, { HOME: '/h/link/..' }).PATH, '/h/link/../.local/bin', 'the system resolves the symlink, not the text');
    assert.equal(leaf('buildCatalogEnvironment')(AGY_BRIDGE, { HOME: '', PATH: '/b' }).PATH, '/b');
    for (const pathless of [{ HOME: '/h' }, { HOME: '/h', PATH: '' }]) {
      assert.deepEqual(leaf('buildCatalogEnvironment')(AGY_BRIDGE, pathless), { HOME: '/h', PATH: '/h/.local/bin' }, 'no empty PATH entry is added');
    }
  });
});

const AGY_MODEL_RE = /\bGemini (?:\d+(?:\.\d+)* \w+(?: \(\w+\))?|[A-Z][a-z]+ \(\w+\))|\bClaude (?:Sonnet|Opus|Haiku) \d+(?:\.\d+)*(?: \(\w+\))?|\bGPT-OSS \d+B(?: \(\w+\))?|\b(?:gemini-|claude-(?:opus|sonnet|haiku)-|gpt-oss-)\d[\w.-]*|\bgemini-[a-z]+-(?:low|medium|high)\b/g;
const EARLIER_DISPLAY = 'Gemini 3.8 Flash (High)';
const EARLIER_CATALOG_ID = 'gemini-3.8-flash-high';
const CURRENT_DISPLAY = 'Gemini Helium (Medium)';
const CURRENT_CATALOG_ID = 'gemini-helium-medium';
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
  it('the agy model detector matches earlier and current display and catalog-id shapes and the manifest default whole', () => {
    for (const model of [EARLIER_DISPLAY, EARLIER_CATALOG_ID, CURRENT_DISPLAY, CURRENT_CATALOG_ID, AGY_DEFAULT]) {
      assert.deepEqual([...model.matchAll(AGY_MODEL_RE)].map(([match]) => match), [model], model);
    }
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

const AGY_REVIEW_MODES = ['review.code', 'review.plan', 'review.diff', 'review.continue', 'review.conversation'];
const ENFORCED = 'enforced';
const ADVISORY = 'advisory';
const FILE_AND_COMMAND_SCOPE = [
  /\b(?:den(?:y|ies|ied)|refus(?:es?|ed)|prevents?|prevented|blocks?|blocked|forbids?|forbidden|cannot)\b/iu,
  /\bfiles?\b/iu,
  /\b(?:edits?|writes?)\b/iu,
  /\breads?\b/iu,
  /\bcommands?\b/iu,
  /\b(?:model(?:['’]s)? tools?|tools? (?:used|called|invoked) by the model)\b/iu,
];
const MEASURED_CONDITION = [
  /\bagy 1\.6\.2\b(?!\.\d)/iu,
  /\b(?:no|without|absence of)\b[^.!?]*\ballow rules?\b/iu,
  /\b(?:user['’]s (?:own )?agy settings|agy settings (?:of|for) the user)\b/iu,
];
const PROMPT_TOOL_BAN = [/\bprompt\b/iu, /\btools?\b/iu];
const EVERY_TOOL = /\b(?:every|all) tools?\b/iu;

describe('each agy review mode states the enforced scope and measured condition — spec:agy-review-boundary/S12', () => {
  const { modeCatalog } = JSON.parse(wrapperSource(AGY_MANIFEST_PATH));
  for (const key of AGY_REVIEW_MODES) {
    it(`${key} also keeps the wider prompt ban advisory`, () => {
      const mode = modeCatalog.find((entry) => entry.key === key);
      assert.ok(mode, `${key} must exist`);
      const enforcedGuardrails = mode.guardrails.filter(({ enforcement }) => enforcement === ENFORCED);
      for (const { value } of enforcedGuardrails) assert.doesNotMatch(value, EVERY_TOOL, `${key}: only files and commands are denied`);
      const enforced = enforcedGuardrails.filter(({ value }) => FILE_AND_COMMAND_SCOPE.every((fact) => fact.test(value)));
      assert.equal(enforced.length, 1, `${key}: exactly one enforced guardrail covers file edits, file reads and commands by the model's tools`);
      const [guardrail] = enforced;
      assert.ok(MEASURED_CONDITION.every((fact) => fact.test(guardrail.condition)), `${key}: missing measured condition in ${guardrail.condition}`);
      const promptBans = mode.guardrails.filter(({ value, enforcement }) =>
        enforcement === ADVISORY && PROMPT_TOOL_BAN.every((fact) => fact.test(value)));
      assert.ok(promptBans.length > 0,
        `${key}: the prompt's wider tool ban must be advisory`);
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
    assert.deepEqual(bridgeOf(none, AGY_BRIDGE).catalog, { state: 'offered', cause: null, entries: AGY_ENTRIES });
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
