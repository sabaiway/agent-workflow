import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, readFileSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { settingsSnapshot, effectiveOf } from './bridge-settings-read.mjs';

const TEXT_ENCODING = 'utf8';
const canonJudgeManifestUrl = new URL('../../typesafe-jev-bridge/capability.json', import.meta.url);

// Real temp XDG_CONFIG_HOME → the read core resolves + reads the real host path against the real
// bundled-manifest registry (CODEX_*/AGY_* knobs).
let tmp;
let confPath;
beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'awf-bsr-'));
  confPath = join(tmp, 'agent-workflow', 'bridge-settings.conf');
});
afterEach(() => rmSync(tmp, { recursive: true, force: true }));

const ctx = (getenv = {}) => ({ getenv: { XDG_CONFIG_HOME: tmp, ...getenv }, home: tmp });
const seedConf = (body) => {
  mkdirSync(join(tmp, 'agent-workflow'), { recursive: true });
  writeFileSync(confPath, body);
};
const active = (snap) => snap.active.map((a) => `${a.key}=${a.value}[${a.source}]`).sort();

describe('settingsSnapshot — active = differs from the built-in default (review-bridge-settings-r01-major-01)', () => {
  it('no file, no env → nothing active (the surfaces stay as before any knob)', () => {
    assert.deepEqual(settingsSnapshot(ctx()).active, []);
  });

  it('a file value that EQUALS the built-in default is NOT active', () => {
    // CODEX_REVIEW_MAX_TOTAL_BYTES default "1500000"; CODEX_HARD_TIMEOUT has no built-in here.
    // A RETIRED key is the deliberate exception — it surfaces even at its default, because the line
    // is a dead knob the user is being asked to clear (its own case is asserted below).
    seedConf('CODEX_REVIEW_MAX_TOTAL_BYTES=1500000\n');
    assert.deepEqual(settingsSnapshot(ctx()).active, [], 'default-valued knobs are not "active"');
  });

  it('a value that DIFFERS from the default is active', () => {
    seedConf('AGY_REVIEW_ALLOW_ADDDIR=1\nCODEX_SERVICE_TIER=priority\n');
    assert.deepEqual(active(settingsSnapshot(ctx())), ['AGY_REVIEW_ALLOW_ADDDIR=1[file]', 'CODEX_SERVICE_TIER=priority[file]']);
  });
});

describe('settingsSnapshot / effectiveOf — a knob whose wrapper REFUSES an invalid env override', () => {
  it('an invalid env ceiling reports the pre-spend REFUSAL, never a live raw override', () => {
    const eff = effectiveOf(
      { key: 'AGY_REVIEW_MAX_TOTAL_BYTES', kind: 'integer', min: 1, max: 100000000, default: '240000' },
      { byKey: new Map() },
      { AGY_REVIEW_MAX_TOTAL_BYTES: 'lots' },
    );
    assert.equal(eff.source, 'default', 'a refused override is not an active value');
    assert.match(eff.note, /REFUSES the run pre-spend/, 'the advisor states what the wrapper really does');
  });

  it('a leading-zero env ceiling is canonicalized exactly as the wrapper canonicalizes it', () => {
    const eff = effectiveOf(
      { key: 'AGY_REVIEW_MAX_TOTAL_BYTES', kind: 'integer', min: 1, max: 100000000, default: '240000' },
      { byKey: new Map() },
      { AGY_REVIEW_MAX_TOTAL_BYTES: '008000' },
    );
    assert.equal(eff.value, '8000', 'the advisor agrees with the run it describes');
    assert.equal(eff.source, 'env');
  });

  it('an explicitly configured RETIRED key surfaces even at its default value', () => {
    seedConf('AGY_REVIEW_ALLOW_ADDDIR=0\n');
    const snap = settingsSnapshot(ctx());
    const row = snap.active.find((a) => a.key === 'AGY_REVIEW_ALLOW_ADDDIR');
    assert.ok(row, 'a dead line the retirement asks the user to clear must not vanish for equalling the default');
    assert.ok(row.retired, 'and it carries its stated retirement reason');
  });

  // Council fold: the surfacing gate keyed off `source`, which an invalid or empty env value resets to
  // `default` — so the two shapes MOST worth telling the user about disappeared from status/snapshot.
  for (const [name, value] of [['an INVALID env value', '2'], ['an EMPTY env value', '']]) {
    it(`a RETIRED key with ${name} still surfaces — it is an explicit line either way`, () => {
      seedConf('');
      const snap = settingsSnapshot(ctx({ AGY_REVIEW_ALLOW_ADDDIR: value }));
      const row = snap.active.find((a) => a.key === 'AGY_REVIEW_ALLOW_ADDDIR');
      assert.ok(row, `${name} must not hide a configured retired key`);
      assert.ok(row.retired, 'and it carries its stated retirement reason');
    });
  }

  it('a NON-retired key with an invalid env value stays absent — this fold changed nothing there', () => {
    seedConf('');
    const snap = settingsSnapshot(ctx({ CODEX_SERVICE_TIER: 'nope' }));
    assert.ok(!snap.active.some((a) => a.key === 'CODEX_SERVICE_TIER'), 'a dead non-retired override is still not "active"');
  });
});

describe('settingsSnapshot — env validation mirrors the wrapper (review-bridge-settings-r01-major-02, narrowed per D3)', () => {
  it('an INVALID enum env value (the service tier) is NOT active — the wrapper drops it to standard', () => {
    // codex validates the tier env (accepts any -c service_tier string silently, so the wrapper guards).
    assert.deepEqual(settingsSnapshot(ctx({ CODEX_SERVICE_TIER: 'turbo' })).active, []);
    const eff = effectiveOf({ key: 'CODEX_SERVICE_TIER', kind: 'enum', values: ['priority'], default: null }, { byKey: new Map() }, { CODEX_SERVICE_TIER: 'turbo' });
    assert.equal(eff.source, 'default');
    assert.match(eff.note, /not a supported CODEX_SERVICE_TIER/);
  });

  it('a valid enum env value IS active', () => {
    assert.deepEqual(active(settingsSnapshot(ctx({ CODEX_SERVICE_TIER: 'priority' }))), ['CODEX_SERVICE_TIER=priority[env]']);
  });

  it('a TIMEOUT env value is validated like the wrapper resolver (AD-061 — the env bypass is closed)', () => {
    // The AD-061 effective-timeout resolver validates the EFFECTIVE value env included — `2h` is
    // NOT integer-seconds, so the wrapper warns and runs the built-in default; the advisor must
    // never display a dead override as active.
    const eff = effectiveOf({ key: 'CODEX_HARD_TIMEOUT', kind: 'integer', min: 1, max: 86400, default: null }, { byKey: new Map() }, { CODEX_HARD_TIMEOUT: '2h' });
    assert.equal(eff.source, 'default');
    assert.match(eff.note, /env value "2h" is invalid for CODEX_HARD_TIMEOUT/);
    assert.deepEqual(active(settingsSnapshot(ctx({ CODEX_HARD_TIMEOUT: '2h' }))), []);
    // A VALID timeout env value stays an active env override.
    assert.deepEqual(active(settingsSnapshot(ctx({ CODEX_HARD_TIMEOUT: '7200' }))), ['CODEX_HARD_TIMEOUT=7200[env]']);
    // The resolver's overflow bound rides along for timeout keys (8-digit integer part).
    const agy = effectiveOf({ key: 'AGY_HARD_TIMEOUT', kind: 'duration', default: '30m' }, { byKey: new Map() }, { AGY_HARD_TIMEOUT: '99999999m' });
    assert.equal(agy.source, 'default');
  });

  it('a NON-timeout non-enum env value stays the operator raw override (the wrappers do not resolver-validate it)', () => {
    // CODEX_REVIEW_MAX_TOTAL_BYTES has no effective-value resolver in the wrappers — the advisor
    // mirrors wrapper behavior, so a raw env override is shown as-is.
    const eff = effectiveOf({ key: 'CODEX_REVIEW_MAX_TOTAL_BYTES', kind: 'integer', min: 1, max: 100000000, default: '1500000' }, { byKey: new Map() }, { CODEX_REVIEW_MAX_TOTAL_BYTES: 'weird' });
    assert.deepEqual(eff, { value: 'weird', source: 'env', configuredIn: 'env' });
  });
});

// `source` says where the EFFECTIVE value came from; `configuredIn` says where the operator PUT the
// key. They diverge exactly when an explicit setting is invalid or empty — and for a RETIRED knob
// that divergence used to make the dead line the retirement asks about VANISH from every surface.
describe('effectiveOf — configuredIn records the explicit line even when it does not win', () => {
  const retiredEntry = { key: 'AGY_REVIEW_ALLOW_ADDDIR', kind: 'enum', values: ['0', '1'], default: '0', bridge: 'agy', retired: 'the lane it armed is retired — clear this line' };
  const noFile = { byKey: new Map() };

  it('an INVALID enum env value: source falls back, configuredIn still names env', () => {
    const eff = effectiveOf(retiredEntry, noFile, { AGY_REVIEW_ALLOW_ADDDIR: '2' });
    assert.equal(eff.source, 'default', 'the wrapper runs the built-in default');
    assert.equal(eff.configuredIn, 'env', 'but the operator DID write the line');
  });

  it('an EMPTY env value: same divergence', () => {
    const eff = effectiveOf(retiredEntry, noFile, { AGY_REVIEW_ALLOW_ADDDIR: '' });
    assert.equal(eff.source, 'default');
    assert.equal(eff.configuredIn, 'env');
  });

  it('an invalid FILE value keeps configuredIn=file', () => {
    const eff = effectiveOf(retiredEntry, { byKey: new Map([['AGY_REVIEW_ALLOW_ADDDIR', [{ value: 'nope' }]]]) }, {});
    assert.equal(eff.source, 'default');
    assert.equal(eff.configuredIn, 'file');
  });

  it('genuinely unset: configuredIn is null', () => {
    assert.equal(effectiveOf(retiredEntry, noFile, {}).configuredIn, null);
  });
});

describe('effectiveOf — control bytes render a REFUSAL, never a raw byte (AD-061, review r05)', () => {
  it('a control byte in a resolver-validated timeout key reports a pre-spend REFUSAL (the wrapper exits 2)', () => {
    for (const c of ['\x01', '\x7f']) {
      const eff = effectiveOf({ key: 'CODEX_HARD_TIMEOUT', kind: 'integer', min: 1, max: 86400, default: null }, { byKey: new Map() }, { CODEX_HARD_TIMEOUT: `1800${c}` });
      assert.equal(eff.source, 'default');
      assert.match(eff.note, /REFUSES the run pre-spend/, 'a control byte is a refusal, never a benign fallback');
      assert.doesNotMatch(eff.note, /[\x01-\x1f\x7f]/, 'the note carries NO raw control byte');
    }
  });

  it('a control byte in the enum tier key ALSO reports a pre-spend REFUSAL (the wrapper screens it)', () => {
    const eff = effectiveOf({ key: 'CODEX_SERVICE_TIER', kind: 'enum', values: ['priority'], default: null }, { byKey: new Map() }, { CODEX_SERVICE_TIER: `priority\x01` });
    assert.equal(eff.source, 'default');
    assert.match(eff.note, /REFUSES the run pre-spend/);
    assert.doesNotMatch(eff.note, /[\x01-\x1f\x7f]/);
  });

  it('a plain (non-control) invalid tier stays a standard-tier fallback, value shown safely', () => {
    const eff = effectiveOf({ key: 'CODEX_SERVICE_TIER', kind: 'enum', values: ['priority'], default: null }, { byKey: new Map() }, { CODEX_SERVICE_TIER: 'turbo' });
    assert.equal(eff.source, 'default');
    assert.match(eff.note, /not a supported/);
  });

  it('an invalid FILE value carrying a control byte is escaped in the note (no raw byte from a file line)', () => {
    const parsed = { byKey: new Map([['AGY_HARD_TIMEOUT', [{ value: 'x\x01' }]]]) };
    const eff = effectiveOf({ key: 'AGY_HARD_TIMEOUT', kind: 'duration', default: '30m' }, parsed, {});
    assert.equal(eff.source, 'default');
    assert.doesNotMatch(eff.note, /[\x01-\x1f\x7f]/, 'the file-invalid note carries NO raw control byte');
  });
});

// A model key (kind posture) follows the wrappers' aw_read_posture, not the applied-settings lane:
// an env key set at all wins, a usable file value is the setting, the sources are the banner's words.
describe('effectiveOf — kind posture mirrors the wrappers host-posture reader (spec bridge-settings)', () => {
  const CODEX_MODEL = { key: 'CODEX_MODEL', kind: 'posture', default: 'gpt-6.1-sol' };
  const AGY_MODEL = { key: 'AGY_MODEL', kind: 'posture', default: 'Gemini 3.8 Flash (High)' };
  const file = (value) => ({ byKey: new Map([[CODEX_MODEL.key, [{ value }]]]) });
  const C1 = String.fromCharCode(1);

  it('an env value set at all wins over the file, source environment', () => {
    assert.deepEqual(effectiveOf(CODEX_MODEL, file('gpt-6-luna'), { CODEX_MODEL: 'gpt-6-astra' }), { value: 'gpt-6-astra', source: 'environment', configuredIn: 'env' });
  });

  it('an explicitly empty codex key selects its default; an empty AGY_MODEL is no model', () => {
    const codex = effectiveOf(CODEX_MODEL, file('gpt-6-luna'), { CODEX_MODEL: '' });
    assert.deepEqual([codex.value, codex.source, codex.configuredIn], ['gpt-6.1-sol', 'environment', 'env']);
    const agy = effectiveOf(AGY_MODEL, { byKey: new Map() }, { AGY_MODEL: '' });
    assert.deepEqual([agy.value, agy.source, agy.configuredIn], [null, 'environment', 'env']);
  });

  it('a control byte in the env value is never shown raw', () => {
    const eff = effectiveOf(CODEX_MODEL, file('gpt-6-luna'), { CODEX_MODEL: `gpt${C1}\nmodel=FORGED` });
    assert.deepEqual([eff.value, eff.source], [null, 'environment']);
    assert.doesNotMatch(eff.note, /[\x01-\x1f\x7f]/);
  });

  it('a usable file value is the setting, padded included, as the wrapper reads it', () => {
    assert.deepEqual(effectiveOf(CODEX_MODEL, file('gpt-6-luna'), {}), { value: 'gpt-6-luna', source: 'setting', configuredIn: 'file' });
    assert.equal(effectiveOf(CODEX_MODEL, file(' gpt-6-luna'), {}).value, ' gpt-6-luna');
  });

  for (const [name, value] of [['an empty', ''], ['a control-byte', `gpt${C1}x`], ['a DEL-carrying', `gpt${String.fromCharCode(127)}x`]]) {
    it(`${name} file value falls back to the default with a note carrying no raw byte`, () => {
      const eff = effectiveOf(CODEX_MODEL, file(value), {});
      assert.deepEqual([eff.value, eff.source, eff.configuredIn], ['gpt-6.1-sol', 'default', 'file']);
      assert.doesNotMatch(eff.note, /[\x01-\x1f\x7f]/);
    });
  }

  it('the snapshot carries one posture row per model key and never lists one as active', () => {
    seedConf('CODEX_MODEL=gpt-6-luna\n');
    const snap = settingsSnapshot(ctx({ AGY_MODEL: '' }));
    const canonJudgeManifest = JSON.parse(readFileSync(canonJudgeManifestUrl, TEXT_ENCODING));
    const rows = Object.fromEntries(snap.posture.map((r) => [r.key, [r.bridge, r.value, r.source]]));
    assert.deepEqual(rows, {
      CODEX_MODEL: ['codex-cli-bridge', 'gpt-6-luna', 'setting'],
      CODEX_EFFORT: ['codex-cli-bridge', 'high', 'default'],
      AGY_MODEL: ['antigravity-cli-bridge', null, 'environment'],
      JEV_MODEL: ['typesafe-jev-bridge', canonJudgeManifest.posture.model, 'default'],
    });
    assert.deepEqual(snap.active, []);
  });
});

describe('settingsSnapshot — file state matches the wrappers exactly (review-bridge-settings-r02-blocker-01: no follow mismatch)', () => {
  it('a symlink → regular file is FOLLOWED and read, exactly as the wrappers do (never falsely "ignored")', () => {
    // The wrappers use -e/-f/-r (follow) — a symlinked config IS honored, so the reader must reflect it.
    mkdirSync(join(tmp, 'agent-workflow'), { recursive: true });
    const real = join(tmp, 'real.conf');
    writeFileSync(real, 'CODEX_SERVICE_TIER=priority\n');
    symlinkSync(real, confPath);
    const snap = settingsSnapshot(ctx());
    assert.equal(snap.error, undefined, 'a symlink-to-regular is not an error — the wrappers read it');
    assert.deepEqual(active(snap), ['CODEX_SERVICE_TIER=priority[file]']);
  });

  it('a directory / non-regular node at the settings path → a localized error (the wrapper -f is false)', () => {
    mkdirSync(confPath, { recursive: true }); // a directory where the file should be
    const snap = settingsSnapshot(ctx());
    assert.match(snap.error, /symlink|not a regular file/);
    assert.deepEqual(snap.active, []);
  });
});
