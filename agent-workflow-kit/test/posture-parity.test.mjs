// posture-parity.test.mjs — the D5 posture pins cannot drift (strip Phase 4): each bridge's
// capability.json `posture` block is the CHECKABLE source the kit renders from, and it must equal
// the wrapper's OWN shell defaults — in the root bridge dirs AND the kit's bundled mirrors alike
// (bridges-mirror pins byte-equality of the trees; this test pins the SEMANTIC pair inside them).

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { composeConfiguredPosture } from '../tools/recipes.mjs';
import * as syncMirrors from '../../scripts/sync-mirrors/index.mjs';
import { AGY_MANIFEST_PATH, AGY_POSTURE_ROWS, AGY_READER_BEGIN, AGY_MODEL_CONSTANT, LEGACY_AGY_MODEL_CONSTANT } from '../../scripts/sync-mirrors/index.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const AGY_ASSIGNMENT_RE = new RegExp(`${AGY_MODEL_CONSTANT}\\+?=`, 'g');
const AGY_POSTURE_READ = `aw_read_posture AGY_MODEL "$${AGY_MODEL_CONSTANT}" ""`;

const shellDefault = (src, name) => {
  const m = src.match(new RegExp(`^${name}="([^"]*)"`, 'm'));
  return m ? m[1] : null;
};

for (const base of [ROOT, join(ROOT, 'agent-workflow-kit', 'bridges')]) {
  const label = base === ROOT ? 'root' : 'kit bundle';

  describe(`posture pins ⟷ wrapper defaults (${label})`, () => {
    it('agy: each generated region equals the manifest render, above the shared reader, with one assignment', () => {
      const manifest = JSON.parse(readFileSync(join(base, AGY_MANIFEST_PATH), 'utf8'));
      assert.ok(manifest.posture, 'the agy manifest declares the posture block');
      assert.deepEqual(Object.keys(manifest.posture), ['model'], 'agy declares exactly {model}');
      assert.equal(typeof syncMirrors.renderPostureDefaults, 'function', 'renderPostureDefaults export is absent');
      for (const row of AGY_POSTURE_ROWS) {
        const src = readFileSync(join(base, row.wrapper), 'utf8');
        const lines = src.split('\n');
        const region = syncMirrors.renderPostureDefaults(row, manifest.posture).split('\n');
        const begin = region[0];
        const end = region.at(-1);
        assert.equal(lines.filter((line) => line === begin).length, 1, row.wrapper);
        assert.equal(lines.filter((line) => line === end).length, 1, row.wrapper);
        const start = lines.indexOf(begin);
        assert.deepEqual(lines.slice(start, start + region.length), region, row.wrapper);
        assert.ok(lines.indexOf(end) < lines.indexOf(AGY_READER_BEGIN), row.wrapper);
        assert.equal([...src.matchAll(AGY_ASSIGNMENT_RE)].length, 1, row.wrapper);
        assert.ok(region[1].startsWith(`${AGY_MODEL_CONSTANT}=`), row.wrapper);
        assert.ok(!src.includes(LEGACY_AGY_MODEL_CONSTANT), row.wrapper);
        assert.ok(lines.includes(AGY_POSTURE_READ), row.wrapper);
      }
    });

    it('codex: manifest posture {model, effort, tier:null} === the wrapper defaults (standard tier)', () => {
      const manifest = JSON.parse(readFileSync(join(base, 'codex-cli-bridge', 'capability.json'), 'utf8'));
      const src = readFileSync(join(base, 'codex-cli-bridge', 'bin', 'codex-review.sh'), 'utf8');
      assert.ok(manifest.posture, 'the codex manifest declares the posture block');
      assert.equal(manifest.posture.model, shellDefault(src, 'DEFAULT_CODEX_MODEL'));
      assert.equal(manifest.posture.effort, shellDefault(src, 'DEFAULT_CODEX_EFFORT'));
      assert.equal(manifest.posture.tier, null, 'the DEFAULT tier is standard — null, never a silent Fast pin');
      assert.match(src, /^CODEX_SERVICE_TIER="\$\{CODEX_SERVICE_TIER:-\}"$/m, 'the wrapper tier default is EMPTY (standard)');
      assert.deepEqual(Object.keys(manifest.posture), ['model', 'effort', 'tier'], 'codex declares exactly {model, effort, tier}');
    });

    it('the kit RENDER composes exactly the manifest pins (+ the bridge-settings tier overlay) — spec:bridge-model/S16', () => {
      const bundleRoot = base === ROOT ? join(ROOT, 'agent-workflow-kit', 'bridges') : base;
      const rendered = composeConfiguredPosture({ bundleRoot, settings: { active: [] } });
      const agyModel = JSON.parse(readFileSync(join(bundleRoot, AGY_MANIFEST_PATH), 'utf8')).posture.model;
      assert.equal(rendered, `codex model=gpt-6.2-sol effort=high tier=standard · agy model=${agyModel}`);
      const fast = composeConfiguredPosture({
        bundleRoot,
        settings: { active: [{ key: 'CODEX_SERVICE_TIER', value: 'priority', source: 'file', bridge: 'codex-cli-bridge' }] },
      });
      assert.match(fast, /codex model=gpt-6\.2-sol effort=high tier=priority \(bridge-settings\)/, 'an armed tier knob overlays the pin and names its source');
      const empty = composeConfiguredPosture({ bundleRoot: join(HERE, '__no_bundle__') });
      assert.equal(empty, null, 'no posture-declaring bundle → null (every surface stays byte-identical)');
      const hostile = composeConfiguredPosture({ bundleRoot, settings: { active: 42 } });
      assert.equal(hostile, null, 'a hostile settings shape degrades to null via the outer catch — a footer fact never crashes');
    });

    it('the receipt writer and the banner both ride the SAME resolved values (source-level pins)', () => {
      const agy = readFileSync(join(base, 'antigravity-cli-bridge', 'bin', 'agy-review.sh'), 'utf8');
      assert.match(agy, /^echo "review posture: model=\$\{AGY_MODEL:-<agy settings default>\} source=model:\$AGY_MODEL_SOURCE timeout=\$aw_timeout_banner" >&2$/m);
      assert.match(agy, /posture_json\(\)/, 'the agy receipt posture rides posture_json');
      const codex = readFileSync(join(base, 'codex-cli-bridge', 'bin', 'codex-review.sh'), 'utf8');
      // jev= (the posture's reach, spec jev-every-run S14) sits before source= so timeout= stays last.
      assert.match(codex, /^echo "review posture: model=\$CODEX_MODEL effort=\$CODEX_EFFORT tier=\$\{CODEX_SERVICE_TIER:-standard\} jev=\$\{?[A-Za-z_]\w*\}? source=model:\$CODEX_MODEL_SOURCE,effort:\$CODEX_EFFORT_SOURCE timeout=\$aw_timeout_banner" >&2$/m);
      assert.match(codex, /posture_json\(\)/, 'the codex receipt posture rides posture_json');
    });

    it('codex-exec emits the D5 exec banner from RESOLVED values (source-level pin, AD-061)', () => {
      const exec = readFileSync(join(base, 'codex-cli-bridge', 'bin', 'codex-exec.sh'), 'utf8');
      assert.match(exec,
        /^echo "exec posture: model=\$CODEX_MODEL effort=\$CODEX_EFFORT tier=\$\{CODEX_SERVICE_TIER:-standard\} sandbox=\$\{?[A-Za-z_]\w*\}? session=\$aw_session_label jev=\$\{?[A-Za-z_]\w*\}? source=model:\$CODEX_MODEL_SOURCE,effort:\$CODEX_EFFORT_SOURCE timeout=\$aw_timeout_banner" >&2$/m);
    });

    it('timeout is BANNER-ONLY (AD-061): posture blocks gain NO timeout key; both manifests state the clause', () => {
      const codexManifest = JSON.parse(readFileSync(join(base, 'codex-cli-bridge', 'capability.json'), 'utf8'));
      const agyManifest = JSON.parse(readFileSync(join(base, 'antigravity-cli-bridge', 'capability.json'), 'utf8'));
      assert.deepEqual(Object.keys(codexManifest.posture), ['model', 'effort', 'tier'], 'no timeout in the codex posture block');
      assert.deepEqual(Object.keys(agyManifest.posture), ['model'], 'no timeout in the agy posture block');
      for (const [name, manifest] of [['codex', codexManifest], ['agy', agyManifest]]) {
        assert.ok(JSON.stringify(manifest).includes('banner-only'),
          `${name} capability.json must state the banner-only timeout clause (outside D5 banner↔receipt parity)`);
      }
    });
  });
}

// A hermetic fixture bundle: two bridge dirs with caller-supplied capability.json bodies.
const mkBundle = (codexManifest, agyManifest) => {
  const root = mkdtempSync(join(tmpdir(), 'posture-bundle-'));
  for (const [name, body] of [['codex-cli-bridge', codexManifest], ['antigravity-cli-bridge', agyManifest]]) {
    mkdirSync(join(root, name), { recursive: true });
    if (body !== null) writeFileSync(join(root, name, 'capability.json'), body);
  }
  return root;
};
const GOOD_CODEX = JSON.stringify({ posture: { model: 'm1', effort: 'e1', tier: null } });
const GOOD_AGY = JSON.stringify({ posture: { model: 'm2' } });

describe('composeConfiguredPosture — corruption fails CLOSED to silence, never a partial line (M5)', () => {
  it('an UNREADABLE/corrupt manifest nulls the WHOLE render — never a partial posture', () => {
    const missing = mkBundle(null, GOOD_AGY); // codex manifest file absent-but-expected
    assert.equal(composeConfiguredPosture({ bundleRoot: missing }), null, 'a vanished manifest is corruption, not absence');
    rmSync(missing, { recursive: true, force: true });
    const corrupt = mkBundle('{not json', GOOD_AGY);
    assert.equal(composeConfiguredPosture({ bundleRoot: corrupt }), null);
    rmSync(corrupt, { recursive: true, force: true });
  });

  it('a present-but-INVALID posture block (bad effort/tier, unknown key) nulls the WHOLE render', () => {
    for (const bad of [
      JSON.stringify({ posture: { model: 'm', effort: 42 } }),
      JSON.stringify({ posture: { model: 'm', tier: 0 } }),
      JSON.stringify({ posture: { model: '' } }),
      JSON.stringify({ posture: { model: 'm', extra: 'key' } }),
      JSON.stringify({ posture: 'gpt' }),
    ]) {
      const root = mkBundle(bad, GOOD_AGY);
      assert.equal(composeConfiguredPosture({ bundleRoot: root }), null, `must null on: ${bad}`);
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('an ABSENT posture key in a READABLE manifest is a legitimate pre-D5 skip — the declaring bridge renders alone', () => {
    const root = mkBundle(JSON.stringify({ name: 'codex-cli-bridge' }), GOOD_AGY);
    assert.equal(composeConfiguredPosture({ bundleRoot: root }), 'agy model=m2');
    rmSync(root, { recursive: true, force: true });
  });
});
