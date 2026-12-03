import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, rmSync, writeFileSync, readFileSync, readdirSync, existsSync, chmodSync, statSync, lstatSync, renameSync, symlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import * as syncMirrors from './sync-mirrors.mjs';
import { makeRoot, seedFamily as seedExistingFamily, run, SERVICES_REL, FACTS_FILE, AGY_BRIDGE, AGY_MANIFEST_REL, AGY_WRAPPERS, AGY_POSTURE_ROWS, AGY_MODEL_CONSTANT, LEGACY_AGY_MODEL_CONSTANT, FIXTURE_MODEL, POSTURE_BEGIN, POSTURE_END, postureRegionLines } from './sync-mirrors-fixture.mjs';
import { UNIVERSAL_READONLY_ALLOWLIST, RUNTIME_RESIDUAL_FORMS } from '../agent-workflow-kit/tools/velocity-profile.mjs';
import { GATES, LANES } from '../agent-workflow-memory/references/scripts/shared/index.mjs';
const { REPO_ROOT, BRIDGE_DIRS, TEMPLATE_HARD_EXCLUDES, planAllMirrors, renderGateHookLists, syncBridgeMirror } = syncMirrors;
const STAGE_GUARD_REL = 'agent-workflow-kit/references/hooks/stage-write-guard.mjs';
const STAGE_TABLE_REL = 'agent-workflow-kit/tools/stage-render/stages.json';
const seedFamily = (root) => {
  seedExistingFamily(root);
  const source = join(REPO_ROOT, STAGE_GUARD_REL);
  if (existsSync(source)) writeFileSync(join(root, STAGE_GUARD_REL), readFileSync(source));
  mkdirSync(join(root, STAGE_TABLE_REL, '..'), { recursive: true });
  writeFileSync(join(root, STAGE_TABLE_REL), readFileSync(join(REPO_ROOT, STAGE_TABLE_REL)));
};
describe('in-sync tree', () => {
  it('--check exits 0 with zero would-be changes despite the hard-excluded divergence', () => {
    const root = makeRoot();
    seedFamily(root);
    const { code, text } = run(['--check'], root);
    assert.equal(code, 0);
    assert.match(text, /all mirrors in sync — nothing to do/);
    assert.doesNotMatch(text, /would (copy|delete)/);
  });
  it('a real run on an in-sync tree is a stated no-op', () => {
    const root = makeRoot();
    seedFamily(root);
    const excludedBefore = readFileSync(join(root, 'agent-workflow-kit', 'references', 'templates', TEMPLATE_HARD_EXCLUDES[0]), 'utf8');
    const { code, text } = run([], root);
    assert.equal(code, 0);
    assert.match(text, /all mirrors in sync — nothing to do/);
    assert.equal(readFileSync(join(root, 'agent-workflow-kit', 'references', 'templates', TEMPLATE_HARD_EXCLUDES[0]), 'utf8'), excludedBefore, 'the excluded file is untouched');
  });
});
describe('canon drift → sync restores byte-identity (all three families)', () => {
  it('bridge canon edit is copied to the mirror', () => {
    const root = makeRoot();
    seedFamily(root);
    writeFileSync(join(root, BRIDGE_DIRS[0], 'SKILL.md'), '# edited canon\n');
    const { code, text } = run([], root);
    assert.equal(code, 0);
    assert.match(text, new RegExp(`bridge:${BRIDGE_DIRS[0]}: copied .*SKILL\\.md`));
    assert.equal(readFileSync(join(root, 'agent-workflow-kit', 'bridges', BRIDGE_DIRS[0], 'SKILL.md'), 'utf8'), '# edited canon\n');
  });
  it('reference-scripts canon edit is copied to the kit fallback', () => {
    const root = makeRoot();
    seedFamily(root);
    writeFileSync(join(root, 'agent-workflow-memory', 'references', 'scripts', 'tool.mjs'), 'export const tool = 2;\n');
    const { code } = run([], root);
    assert.equal(code, 0);
    assert.equal(readFileSync(join(root, 'agent-workflow-kit', 'references', 'scripts', 'tool.mjs'), 'utf8'), 'export const tool = 2;\n');
  });
  it('a manifest template edit is copied; --check reports it with exit 1 first', () => {
    const root = makeRoot();
    seedFamily(root);
    writeFileSync(join(root, 'agent-workflow-memory', 'references', 'templates', 'gates.json'), '{"edited":true}\n');
    const check = run(['--check'], root);
    assert.equal(check.code, 1, '--check exits 1 on a would-be change');
    assert.match(check.text, /templates: would copy .*gates\.json/);
    const apply = run([], root);
    assert.equal(apply.code, 0);
    assert.equal(readFileSync(join(root, 'agent-workflow-kit', 'references', 'templates', 'gates.json'), 'utf8'), '{"edited":true}\n');
  });
});
describe('set-equality (full-tree families)', () => {
  it('an extraneous bridge-mirror file is DELETED', () => {
    const root = makeRoot();
    seedFamily(root);
    const stray = join(root, 'agent-workflow-kit', 'bridges', BRIDGE_DIRS[1], 'leftover.md');
    writeFileSync(stray, 'stale mirror-only file\n');
    const { code, text } = run([], root);
    assert.equal(code, 0);
    assert.match(text, /deleted .*leftover\.md/);
    assert.ok(!existsSync(stray), 'the extraneous mirror file is gone');
  });
  it('node_modules/.git on the canon side never enter the mirror (walk exclusions)', () => {
    const root = makeRoot();
    seedFamily(root);
    mkdirSync(join(root, BRIDGE_DIRS[0], 'node_modules', 'dep'), { recursive: true });
    writeFileSync(join(root, BRIDGE_DIRS[0], 'node_modules', 'dep', 'index.js'), 'stray\n');
    mkdirSync(join(root, BRIDGE_DIRS[0], '.git'), { recursive: true });
    writeFileSync(join(root, BRIDGE_DIRS[0], '.git', 'HEAD'), 'ref\n');
    const { code } = run([], root);
    assert.equal(code, 0);
    assert.ok(!existsSync(join(root, 'agent-workflow-kit', 'bridges', BRIDGE_DIRS[0], 'node_modules')), 'node_modules never copied');
    assert.ok(!existsSync(join(root, 'agent-workflow-kit', 'bridges', BRIDGE_DIRS[0], '.git')), '.git never copied');
  });
});
describe('template exclusions (D1)', () => {
  it('hard-excluded divergence is NEVER copied — a run leaves both sides as they were', () => {
    const root = makeRoot();
    seedFamily(root);
    const kitSide = join(root, 'agent-workflow-kit', 'references', 'templates');
    const before = TEMPLATE_HARD_EXCLUDES.map((rel) => readFileSync(join(kitSide, rel), 'utf8'));
    const { code } = run([], root);
    assert.equal(code, 0);
    TEMPLATE_HARD_EXCLUDES.forEach((rel, i) => {
      assert.equal(readFileSync(join(kitSide, rel), 'utf8'), before[i], `${rel} stays divergent (deliberate)`);
    });
  });
  it('a template file OUTSIDE the manifest is untouched even when divergent', () => {
    const root = makeRoot();
    seedFamily(root);
    const kitExtra = join(root, 'agent-workflow-kit', 'references', 'templates', 'local-extra.md');
    const before = readFileSync(kitExtra, 'utf8');
    const { code } = run([], root);
    assert.equal(code, 0);
    assert.equal(readFileSync(kitExtra, 'utf8'), before);
  });
  it('a manifest template missing on the canon side fails LOUD naming the file', () => {
    const root = makeRoot();
    seedFamily(root);
    rmSync(join(root, 'agent-workflow-memory', 'references', 'templates', 'gates.json'));
    const { code, errText } = run(['--check'], root);
    assert.equal(code, 1);
    assert.match(errText, /missing on the canon side: agent-workflow-memory\/references\/templates\/gates\.json/);
  });
  it('an unparsable canon bridge manifest fails LOUD naming the file and writes no facts file', () => {
    const root = makeRoot();
    seedFamily(root);
    const manifest = join(root, BRIDGE_DIRS[0], 'capability.json');
    writeFileSync(manifest, '{ not json');
    rmSync(join(root, BRIDGE_DIRS[1], FACTS_FILE));
    const { code, errText } = run([], root);
    assert.equal(code, 1);
    assert.ok(errText.includes(`${manifest}: cannot read or parse canon manifest`), errText);
    assert.equal(existsSync(join(root, BRIDGE_DIRS[1], FACTS_FILE)), false);
  });
});
describe('--check never writes', () => {
  it('with injected drift + an extraneous file, --check exits 1 and mutates nothing', () => {
    const root = makeRoot();
    seedFamily(root);
    writeFileSync(join(root, BRIDGE_DIRS[0], 'SKILL.md'), '# drifted\n');
    const stray = join(root, 'agent-workflow-kit', 'bridges', BRIDGE_DIRS[0], 'stray.md');
    writeFileSync(stray, 'stray\n');
    const mirrorSkill = join(root, 'agent-workflow-kit', 'bridges', BRIDGE_DIRS[0], 'SKILL.md');
    const before = readFileSync(mirrorSkill, 'utf8');
    const { code, text } = run(['--check'], root);
    assert.equal(code, 1);
    assert.match(text, /would copy/);
    assert.match(text, /would delete/);
    assert.equal(readFileSync(mirrorSkill, 'utf8'), before, 'no copy happened');
    assert.ok(existsSync(stray), 'no delete happened');
  });
});
describe('mode preservation (D2)', () => {
  it('a canon-executable file synced into a NEW mirror path keeps the executable bit', () => {
    const root = makeRoot();
    seedFamily(root);
    const newTool = join(root, BRIDGE_DIRS[0], 'bin', 'new-tool.sh');
    writeFileSync(newTool, '#!/bin/sh\necho new\n');
    chmodSync(newTool, 0o755);
    const { code } = run([], root);
    assert.equal(code, 0);
    const mirrored = join(root, 'agent-workflow-kit', 'bridges', BRIDGE_DIRS[0], 'bin', 'new-tool.sh');
    assert.ok(existsSync(mirrored));
    assert.notEqual(statSync(mirrored).mode & 0o111, 0, 'the executable bit survives the copy');
  });
  it('an exec-bit drift alone (same bytes) is detected and repaired', () => {
    const root = makeRoot();
    seedFamily(root);
    const mirrorTool = join(root, 'agent-workflow-kit', 'bridges', BRIDGE_DIRS[0], 'bin', 'run.sh');
    chmodSync(mirrorTool, 0o644);
    const check = run(['--check'], root);
    assert.equal(check.code, 1, 'mode drift is a would-be change');
    const apply = run([], root);
    assert.equal(apply.code, 0);
    assert.notEqual(statSync(mirrorTool).mode & 0o111, 0, 'the executable bit is restored');
  });
});
describe('syncBridgeMirror — the root-parameterized --bump hook (D5)', () => {
  it('re-syncs exactly the named bridge and returns the applied changes', () => {
    const root = makeRoot();
    seedFamily(root);
    writeFileSync(join(root, BRIDGE_DIRS[0], 'capability.json'), '{"version":"9.9.9"}\n');
    writeFileSync(join(root, BRIDGE_DIRS[1], 'capability.json'), '{"version":"8.8.8"}\n');
    const changes = syncBridgeMirror(root, BRIDGE_DIRS[0]);
    assert.equal(changes.length, 1);
    assert.equal(readFileSync(join(root, 'agent-workflow-kit', 'bridges', BRIDGE_DIRS[0], 'capability.json'), 'utf8'), '{"version":"9.9.9"}\n', 'the named bridge mirror is byte-identical again');
    assert.notEqual(readFileSync(join(root, 'agent-workflow-kit', 'bridges', BRIDGE_DIRS[1], 'capability.json'), 'utf8'), '{"version":"8.8.8"}\n', 'the OTHER bridge mirror is untouched');
  });
  it('rejects a non-bridge dir loudly', () => {
    assert.throws(() => syncBridgeMirror(makeRoot(), 'agent-workflow-kit'), /not a bridge dir/);
  });
});
describe('planAllMirrors covers every family', () => {
  it('reports the bridge and existing shared families in order, with no retired root-scripts family', () => {
    const root = makeRoot();
    seedFamily(root);
    const families = planAllMirrors(root).map((plan) => plan.family);
    const existing = [`bridge:${BRIDGE_DIRS[0]}`, `bridge:${BRIDGE_DIRS[1]}`, 'reference-scripts', 'templates', 'payload-prune'];
    assert.deepEqual(families.filter((family) => existing.includes(family)), existing);
    assert.equal(families.includes('root-scripts'), false);
  });
});
describe('spec:script-family/S6 the reference-scripts tree syncs whole and leaves the flat scripts/ alone', () => {
  const MODULE_FILE = 'shared/markdown-blocks.mjs';
  const seedTree = (root) => {
    const canon = join(root, 'agent-workflow-memory', 'references', 'scripts');
    const mirror = join(root, 'agent-workflow-kit', 'references', 'scripts');
    for (const dir of [join(canon, 'shared'), join(canon, 'archives'), join(mirror, 'stale')]) mkdirSync(dir, { recursive: true });
    writeFileSync(join(canon, 'family.json'), '{"schema":1,"entries":[]}\n');
    writeFileSync(join(mirror, 'family.json'), '{"schema":1,"entries":[]}\n');
    writeFileSync(join(canon, 'family.mjs'), 'export const FAMILY_FILE = "family.json";\n');
    writeFileSync(join(mirror, 'family.mjs'), 'export const FAMILY_FILE = "stale";\n');
    writeFileSync(join(canon, MODULE_FILE), 'export const blocks = 1;\n');
    writeFileSync(join(canon, 'archives', 'archive-decisions.mjs'), '#!/usr/bin/env node\n');
    chmodSync(join(canon, 'archives', 'archive-decisions.mjs'), 0o755);
    writeFileSync(join(mirror, 'archive-decisions.mjs'), '// the old flat copy\n');
    writeFileSync(join(mirror, 'stale', 'old.mjs'), '// a module the canon dropped\n');
    const flat = join(root, 'scripts');
    mkdirSync(flat, { recursive: true });
    const standIns = { 'family.mjs': '// flat stand-in, drifted\n', 'tool.mjs': '// flat stand-in, drifted\n', 'sync-mirrors.mjs': '// root-only tool\n' };
    for (const [name, body] of Object.entries(standIns)) writeFileSync(join(flat, name), body);
    return { canon, mirror, flat, standIns };
  };

  it('copies a changed or absent canon file, deletes an extraneous mirror file, and reads and writes no file of the flat scripts/', () => {
    const root = makeRoot();
    seedFamily(root);
    const { canon, mirror, flat, standIns } = seedTree(root);
    const sealed = Object.keys(standIns).map((name) => join(flat, name));
    for (const path of sealed) chmodSync(path, 0o000);
    const { check, apply } = (() => {
      try { return { check: run(['--check'], root), apply: run([], root) }; }
      finally { for (const path of sealed) chmodSync(path, 0o644); }
    })();
    assert.equal(check.errText, '', 'the check read nothing it could not');
    for (const rel of ['family.mjs', MODULE_FILE, 'archives/archive-decisions.mjs']) {
      assert.match(check.text, new RegExp(`^reference-scripts: would copy agent-workflow-kit/references/scripts/${rel}$`, 'm'));
    }
    for (const rel of ['archive-decisions.mjs', 'stale/old.mjs']) {
      assert.match(check.text, new RegExp(`^reference-scripts: would delete agent-workflow-kit/references/scripts/${rel}$`, 'm'));
    }
    assert.doesNotMatch(`${check.text}\n${apply.text}`, /root-scripts|(?:copy|copied|delete|deleted) scripts\//, 'no flat scripts/ path is planned');
    assert.equal(apply.code, 0, `the sync failed:\n${apply.text}\n${apply.errText}`);
    for (const rel of ['family.json', 'family.mjs', MODULE_FILE, 'archives/archive-decisions.mjs']) {
      assert.ok(readFileSync(join(mirror, rel)).equals(readFileSync(join(canon, rel))), `${rel} is the canon's bytes`);
    }
    assert.notEqual(statSync(join(mirror, 'archives', 'archive-decisions.mjs')).mode & 0o111, 0, 'the nested copy keeps the exec bit');
    assert.ok(!existsSync(join(mirror, 'archive-decisions.mjs')) && !existsSync(join(mirror, 'stale', 'old.mjs')), 'the extraneous mirror files are gone');
    for (const [name, body] of Object.entries(standIns)) assert.equal(readFileSync(join(flat, name), 'utf8'), body, `scripts/${name} is untouched`);
    assert.ok(!existsSync(join(flat, 'shared')) && !existsSync(join(flat, 'markdown-blocks.mjs')), 'no canon file is added to the flat scripts/');
  });

  it('a missing memory canon scripts dir fails loud (never treats a missing canon as empty)', () => {
    const root = makeRoot();
    seedFamily(root);
    rmSync(join(root, 'agent-workflow-memory', 'references', 'scripts'), { recursive: true });
    assert.throws(() => planAllMirrors(root), /canon dir is missing: agent-workflow-memory\/references\/scripts/);
  });
});
describe('spec:upgrade-delivery/S20 payload-prune mirror', () => {
  const CANON = 'agent-workflow-memory/bin/payload-prune.mjs';
  const COPY = 'agent-workflow-kit/tools/payload-prune.mjs';
  for (const absent of [false, true]) {
    it(`${absent ? 'an absent copy' : 'an edited canon'} is reported without writes and restored by a run`, () => {
      const root = makeRoot();
      seedFamily(root);
      const before = readFileSync(join(root, COPY));
      if (absent) rmSync(join(root, COPY));
      else writeFileSync(join(root, CANON), 'export const prunePayload = () => ({ ok: true });\n');
      const check = run(['--check'], root);
      assert.equal(check.code, 1);
      assert.ok(check.out.includes(`payload-prune: would copy ${COPY}`), check.text);
      if (absent) assert.equal(existsSync(join(root, COPY)), false);
      else assert.deepEqual(readFileSync(join(root, COPY)), before);
      const apply = run([], root);
      assert.equal(apply.code, 0, apply.errText);
      assert.ok(apply.out.includes(`payload-prune: copied ${COPY}`), apply.text);
      assert.deepEqual(readFileSync(join(root, COPY)), readFileSync(join(root, CANON)));
    });
  }
  it('detects and restores exec-bit drift with identical bytes', () => {
    const root = makeRoot();
    seedFamily(root);
    chmodSync(join(root, CANON), 0o755);
    const check = run(['--check'], root);
    assert.equal(check.code, 1);
    assert.equal(statSync(join(root, COPY)).mode & 0o111, 0);
    assert.equal(run([], root).code, 0);
    assert.equal(statSync(join(root, COPY)).mode & 0o111, 0o111);
  });
  it('fails loud when the canon is missing and writes nothing', () => {
    const root = makeRoot();
    seedFamily(root);
    const before = readFileSync(join(root, COPY));
    rmSync(join(root, CANON));
    const result = run(['--check'], root);
    assert.equal(result.code, 1);
    assert.match(result.errText, /canon file is missing: agent-workflow-memory\/bin\/payload-prune\.mjs/);
    assert.deepEqual(readFileSync(join(root, COPY)), before);
    assert.equal(existsSync(join(root, CANON)), false);
  });
});

it('spec:services/S5 facts drift and absence are read-only checks, then canon and mirrors render from the root tree', async () => {
  const root = makeRoot();
  seedFamily(root);
  const servicesDir = join(root, SERVICES_REL);
  const fragmentPath = join(servicesDir, 'jev.json');
  const fragment = JSON.parse(readFileSync(fragmentPath, 'utf8'));
  writeFileSync(fragmentPath, JSON.stringify({ ...fragment, hosts: [...fragment.hosts, 'extra.example'] }));
  const snapshot = () => Object.fromEntries(readdirSync(root, { recursive: true })
    .filter((path) => statSync(join(root, path)).isFile()).map((path) => [path, readFileSync(join(root, path))]));
  const before = snapshot();
  const check = run(['--check'], root);
  assert.equal(check.code, 1, `${check.text}\n${check.errText}`);
  for (const bridge of BRIDGE_DIRS) assert.ok(check.text.split(/\s+/).includes(`${bridge}/${FACTS_FILE}`), check.text);
  assert.deepEqual(snapshot(), before);
  const absent = join(root, BRIDGE_DIRS[0], FACTS_FILE);
  rmSync(absent);
  const afterDelete = snapshot();
  const missing = run(['--check'], root);
  assert.equal(missing.code, 1, missing.errText);
  assert.ok(missing.text.split(/\s+/).includes(`${BRIDGE_DIRS[0]}/${FACTS_FILE}`), missing.text);
  assert.deepEqual(snapshot(), afterDelete);
  for (const base of [join(root, BRIDGE_DIRS[0]), join(root, 'agent-workflow-kit', 'bridges', BRIDGE_DIRS[0])]) {
    const path = join(base, 'capability.json');
    const manifest = JSON.parse(readFileSync(path, 'utf8'));
    writeFileSync(path, JSON.stringify({ ...manifest, services: [...manifest.services].reverse() }));
  }
  const apply = run([], root);
  assert.equal(apply.code, 0, apply.errText);
  const { loadServiceFragments, mergeServices, renderServiceFacts } = await import('../agent-workflow-kit/tools/services/index.mjs');
  for (const bridge of BRIDGE_DIRS) {
    const manifest = JSON.parse(readFileSync(join(root, bridge, 'capability.json'), 'utf8'));
    const expected = renderServiceFacts(mergeServices(manifest.services, loadServiceFragments({ servicesDir })));
    const canon = readFileSync(join(root, bridge, FACTS_FILE));
    assert.equal(canon.toString('utf8'), expected);
    assert.deepEqual(readFileSync(join(root, 'agent-workflow-kit', 'bridges', bridge, FACTS_FILE)), canon);
  }
});
describe('spec:init-project/S78 gate-hook-lists sync and refusals', () => {
  const HOOK_REL = 'agent-workflow-kit/references/hooks/gate-approve.mjs';
  const BEGIN = '// generated from agent-workflow-kit/tools/velocity-profile.mjs and agent-workflow-memory/references/scripts/shared/locations.mjs by scripts/sync-mirrors.mjs; do not edit';
  const END = '// end of the generated lists';
  const REGION_START = [BEGIN, `export const GATES_REL = ${JSON.stringify(GATES)};`, `export const LANES_REL = ${JSON.stringify(LANES)};`];
  const readLaneCoreExport = /^export const READ_LANE_CORE = /mu;
  it('plans gate-hook-lists immediately after service-facts', () => {
    const render = renderGateHookLists(UNIVERSAL_READONLY_ALLOWLIST, RUNTIME_RESIDUAL_FORMS, { GATES, LANES });
    assert.deepEqual(render.split('\n', REGION_START.length), REGION_START);
    assert.match(render, readLaneCoreExport);
    const root = makeRoot();
    seedFamily(root);
    assert.ok(readFileSync(join(root, HOOK_REL), 'utf8').includes(render));
    assert.deepEqual(planAllMirrors(root).slice(0, 2).map(({ family }) => family), ['service-facts', 'gate-hook-lists']);
  });
  it('checks drift without writes, restores only the region, then checks clean', () => {
    const render = renderGateHookLists(UNIVERSAL_READONLY_ALLOWLIST, RUNTIME_RESIDUAL_FORMS, { GATES, LANES });
    assert.deepEqual(render.split('\n', REGION_START.length), REGION_START);
    const root = makeRoot();
    seedFamily(root);
    const path = join(root, HOOK_REL);
    const original = readFileSync(path, 'utf8');
    assert.equal(original.slice(original.indexOf(BEGIN), original.indexOf(END) + END.length), render);
    const expected = original.replace(BEGIN, `// preserved above the generated lists\n${BEGIN}`);
    const driftedRegion = render.replace(/^([ \t]*".*")(,?)$/m, '$1$2 ');
    assert.notEqual(driftedRegion, render);
    const drifted = expected.replace(render, () => driftedRegion);
    writeFileSync(path, drifted);
    const check = run(['--check'], root);
    assert.equal(check.code, 1, check.errText);
    assert.ok(check.text.split('\n').includes(`gate-hook-lists: would write ${HOOK_REL}`), check.text);
    assert.deepEqual(readFileSync(path), Buffer.from(drifted));
    const apply = run([], root);
    assert.equal(apply.code, 0, apply.errText);
    assert.deepEqual(readFileSync(path), Buffer.from(expected));
    const clean = run(['--check'], root);
    assert.equal(clean.code, 0, `${clean.text}\n${clean.errText}`);
  });
  for (const [cell, rewrite] of [
    ['absent file', (path) => rmSync(path)],
    ['directory at the hook path', (path) => { rmSync(path); mkdirSync(path); }],
    ['zero begin lines', (path, text) => writeFileSync(path, text.replace(`${BEGIN}\n`, ''))],
    ['two begin lines', (path, text) => writeFileSync(path, text.replace(BEGIN, `${BEGIN}\n${BEGIN}`))],
    ['zero end lines', (path, text) => writeFileSync(path, text.replace(`${END}\n`, ''))],
    ['two end lines', (path, text) => writeFileSync(path, text.replace(END, `${END}\n${END}`))],
    ['end before begin', (path, text) => writeFileSync(path, text.split('\n').map((line) => line === BEGIN ? END : line === END ? BEGIN : line).join('\n'))],
  ]) {
    it(`refuses ${cell} in both modes before any service-facts write`, () => {
      const render = renderGateHookLists(UNIVERSAL_READONLY_ALLOWLIST, RUNTIME_RESIDUAL_FORMS, { GATES, LANES });
      assert.deepEqual(render.split('\n', REGION_START.length), REGION_START);
      const root = makeRoot();
      seedFamily(root);
      const path = join(root, HOOK_REL);
      const original = readFileSync(path, 'utf8');
      assert.ok(original.includes(render));
      rewrite(path, original);
      const factsPath = join(root, BRIDGE_DIRS[0], FACTS_FILE);
      const driftedFacts = Buffer.from('drifted service facts\n');
      writeFileSync(factsPath, driftedFacts);
      assert.throws(() => planAllMirrors(root), (error) => error.message.includes(HOOK_REL));
      for (const argv of [['--check'], []]) {
        const result = run(argv, root);
        assert.equal(result.code, 1, `${result.text}\n${result.errText}`);
        assert.ok(result.errText.includes(HOOK_REL), `${result.text}\n${result.errText}`);
        assert.deepEqual(readFileSync(factsPath), driftedFacts);
      }
    });
  }
});
describe('stage-guard-locations sync', () => {
  const FAMILY = 'stage-guard-locations';
  it('plans stage-guard-locations immediately after gate-hook-lists', () => {
    const root = makeRoot();
    seedFamily(root);
    assert.deepEqual(planAllMirrors(root).slice(0, 3).map(({ family }) => family), ['service-facts', 'gate-hook-lists', FAMILY]);
  });
  it('checks stage guard drift without writes, restores only the generated region, then checks clean', () => {
    const root = makeRoot();
    seedFamily(root);
    const path = join(root, STAGE_GUARD_REL);
    const original = readFileSync(path, 'utf8');
    const begin = original.match(/^\/\/[^\n]*generated[^\n]*sync-mirrors\.mjs[^\n]*$/m)?.[0];
    const end = original.match(/^\/\/[^\n]*end[^\n]*generated[^\n]*$/m)?.[0];
    assert.ok(begin && end && original.indexOf(begin) < original.indexOf(end), 'generated region begin and end lines');
    const region = original.slice(original.indexOf(begin), original.indexOf(end) + end.length);
    const expected = original.replace(begin, `// preserved above the generated region\n${begin}`).replace(end, `${end}\n// preserved below the generated region`);
    const drifted = expected.replace(region, `${begin}\n// drifted generated region\n${end}`);
    assert.notEqual(drifted, expected);
    writeFileSync(path, drifted);
    const check = run(['--check'], root);
    assert.equal(check.code, 1, check.errText);
    assert.ok(check.text.split('\n').includes(`${FAMILY}: would write ${STAGE_GUARD_REL}`), check.text);
    assert.deepEqual(readFileSync(path), Buffer.from(drifted));
    const apply = run([], root);
    assert.equal(apply.code, 0, apply.errText);
    assert.deepEqual(readFileSync(path), Buffer.from(expected));
    const clean = run(['--check'], root);
    assert.equal(clean.code, 0, `${clean.text}\n${clean.errText}`);
  });
  it('writes the stage ids of the root\'s own table, and refuses by name a table it cannot read or load', () => {
    const root = makeRoot();
    seedFamily(root);
    const table = JSON.parse(readFileSync(join(root, STAGE_TABLE_REL), 'utf8'));
    assert.ok(readFileSync(join(root, STAGE_GUARD_REL), 'utf8').includes(`const STAGE_IDS = ${JSON.stringify(Object.keys(table.stages))};`));
    rmSync(join(root, STAGE_TABLE_REL));
    const absent = run(['--check'], root);
    assert.equal(absent.code, 1, absent.text);
    assert.ok(`${absent.text}\n${absent.errText}`.includes(STAGE_TABLE_REL), `${absent.text}\n${absent.errText}`);
    writeFileSync(join(root, STAGE_TABLE_REL), '{}\n');
    const refused = run(['--check'], root);
    assert.equal(refused.code, 1, refused.text);
    assert.ok(`${refused.text}\n${refused.errText}`.includes(STAGE_TABLE_REL), `${refused.text}\n${refused.errText}`);
  });
});
const [RUN_WRAPPER, REVIEW_WRAPPER] = AGY_WRAPPERS;
const POSTURE_FAMILY = 'posture-defaults';
const DRIFTED_FACTS = 'drifted service facts\n';
const NEXT_MODEL = 'Fixture Borealis (Low)';
const HOSTILE_MODEL = 'Fixture $ " \\ $( : > "$MARKER" ) `: > "$MARKER"`';
const NO_PERMISSIONS = 0o000;
const ROOT_UID = 0;
const snapshotFiles = (root) => {
  const walk = (rel) => readdirSync(join(root, rel)).flatMap((name) => {
    const child = join(rel, name);
    const stat = lstatSync(join(root, child));
    return stat.isDirectory() ? walk(child) : stat.isFile() ? [[child, readFileSync(join(root, child))]] : [];
  });
  return Object.fromEntries(walk(''));
};
const editManifest = (root, edit) => {
  const path = join(root, AGY_MANIFEST_REL);
  const manifest = JSON.parse(readFileSync(path, 'utf8'));
  edit(manifest);
  writeFileSync(path, JSON.stringify(manifest));
};
const getRender = () => {
  assert.equal(typeof syncMirrors.renderPostureDefaults, 'function', 'renderPostureDefaults export is absent');
  return syncMirrors.renderPostureDefaults;
};

describe('spec:bridge-model/S19 posture defaults render as literal shell values', () => {
  for (const row of AGY_POSTURE_ROWS) {
    it(`renders the three contract lines for ${row.wrapper}`, () => {
      assert.equal(getRender()(row, { model: FIXTURE_MODEL }), postureRegionLines(FIXTURE_MODEL).join('\n'));
    });
  }
  it('bash reads the hostile model byte-for-byte without running substitutions', () => {
    const render = getRender();
    const root = makeRoot();
    const marker = join(root, 'marker');
    const path = join(root, 'region.sh');
    for (const row of AGY_POSTURE_ROWS) {
      writeFileSync(path, render(row, { model: HOSTILE_MODEL }));
      const result = spawnSync('bash', ['--noprofile', '--norc', '-c', 'source "$1"; printf %s "$DEFAULT_AGY_MODEL"', 'bash', path], { env: { PATH: process.env.PATH, MARKER: marker } });
      assert.equal(result.error, undefined);
      assert.equal(result.status, 0, result.stderr.toString());
      assert.deepEqual(result.stdout, Buffer.from(HOSTILE_MODEL));
      assert.equal(existsSync(marker), false, 'no command substitution ran');
    }
  });
});

const manifestRefusals = [
  ['single quote', "Fixture's model"], ['control byte', 'Fixture\x01model'], ['newline', 'Fixture\nmodel'],
  ['leading space', ' Fixture'], ['trailing space', 'Fixture '], ['empty string', ''],
  ['lone surrogate', '\ud800'], ['number', 42],
].map(([name, model]) => [name, AGY_MANIFEST_REL, (root) => editManifest(root, (manifest) => { manifest.posture.model = model; })]);
const ASSIGNMENT = postureRegionLines(FIXTURE_MODEL)[1];
const rewriteWrapper = (rewrite) => (root) => {
  const path = join(root, RUN_WRAPPER);
  writeFileSync(path, rewrite(readFileSync(path, 'utf8')));
};
const wrapperRefusals = [
  ['absent wrapper', (root) => rmSync(join(root, RUN_WRAPPER))],
  ['directory at wrapper path', (root) => { const path = join(root, RUN_WRAPPER); rmSync(path); mkdirSync(path); }],
  ['symlink at wrapper path', (root) => {
    const path = join(root, RUN_WRAPPER);
    const target = join(root, 'valid-wrapper.sh');
    renameSync(path, target); symlinkSync(target, path);
  }],
  ['symlink at bin directory', (root) => {
    const bin = dirname(join(root, RUN_WRAPPER));
    const target = join(root, 'valid-bin');
    renameSync(bin, target); symlinkSync(target, bin, 'dir');
  }],
  ['zero begin lines', rewriteWrapper((text) => text.replace(`${POSTURE_BEGIN}\n`, ''))],
  ['two begin lines', rewriteWrapper((text) => text.replace(POSTURE_BEGIN, `${POSTURE_BEGIN}\n${POSTURE_BEGIN}`))],
  ['zero end lines', rewriteWrapper((text) => text.replace(`${POSTURE_END}\n`, ''))],
  ['two end lines', rewriteWrapper((text) => text.replace(POSTURE_END, `${POSTURE_END}\n${POSTURE_END}`))],
  ['end before begin', rewriteWrapper((text) => text.split('\n').map((line) => line === POSTURE_BEGIN ? POSTURE_END : line === POSTURE_END ? POSTURE_BEGIN : line).join('\n'))],
  ['marker with trailing whitespace', rewriteWrapper((text) => text.replace(POSTURE_BEGIN, `${POSTURE_BEGIN} `))],
  ['zero lines between markers', rewriteWrapper((text) => text.replace(`${ASSIGNMENT}\n`, ''))],
  ['two lines between markers', rewriteWrapper((text) => text.replace(ASSIGNMENT, `${ASSIGNMENT}\n${ASSIGNMENT}`))],
  ['double-quoted assignment', rewriteWrapper((text) => text.replace(ASSIGNMENT, ASSIGNMENT.replaceAll("'", '"')))],
  ['wrong constant assignment', rewriteWrapper((text) => text.replace(ASSIGNMENT, ASSIGNMENT.replace(AGY_MODEL_CONSTANT, LEGACY_AGY_MODEL_CONSTANT)))],
  ['text after closing quote', rewriteWrapper((text) => text.replace(ASSIGNMENT, `${ASSIGNMENT} extra`))],
].map(([name, edit]) => [name, RUN_WRAPPER, edit]);
const UNREADABLE = 'unreadable wrapper';
const refusalCells = [
  ...manifestRefusals,
  ['absent posture block', AGY_MANIFEST_REL, (root) => editManifest(root, (manifest) => { delete manifest.posture; })],
  ['absent posture.model', AGY_MANIFEST_REL, (root) => editManifest(root, (manifest) => { delete manifest.posture.model; })],
  ['invalid UTF-8 in the manifest', AGY_MANIFEST_REL, (root) => {
    const path = join(root, AGY_MANIFEST_REL);
    const [head, tail] = readFileSync(path, 'utf8').split(FIXTURE_MODEL);
    writeFileSync(path, Buffer.concat([Buffer.from(head), Buffer.from([0xff]), Buffer.from(tail)]));
  }],
  ...wrapperRefusals,
  [UNREADABLE, RUN_WRAPPER, () => {}],
  ['absent review wrapper', REVIEW_WRAPPER, (root) => rmSync(join(root, REVIEW_WRAPPER))],
];

describe('spec:bridge-model/S20 posture defaults refuse every inadmissible state before any write', () => {
  for (const [name, rel, edit] of refusalCells) {
    it(`refuses ${name} naming ${rel} in both modes`, (t) => {
      if (name === UNREADABLE && process.getuid?.() === ROOT_UID) return t.skip('root can read a mode-000 file');
      const root = makeRoot();
      seedFamily(root);
      writeFileSync(join(root, 'codex-cli-bridge', FACTS_FILE), DRIFTED_FACTS);
      edit(root);
      const before = snapshotFiles(root);
      const invoke = (operation) => {
        if (name !== UNREADABLE) return operation();
        const path = join(root, rel);
        const mode = lstatSync(path).mode;
        chmodSync(path, NO_PERMISSIONS);
        try { return operation(); } finally { chmodSync(path, mode); }
      };
      assert.throws(() => invoke(() => planAllMirrors(root)), (error) => error.message.includes(rel));
      assert.deepEqual(snapshotFiles(root), before);
      for (const argv of [['--check'], []]) {
        const result = invoke(() => run(argv, root));
        assert.equal(result.code, 1, `${result.text}\n${result.errText}`);
        assert.ok(result.errText.includes(rel), `${result.text}\n${result.errText}`);
        assert.deepEqual(snapshotFiles(root), before);
      }
    });
  }
});

describe('spec:bridge-model/S21 posture defaults converge with service facts and nested mirror writes', () => {
  it('plans posture-defaults immediately after stage-guard-locations', () => {
    const root = makeRoot();
    seedFamily(root);
    assert.deepEqual(planAllMirrors(root).slice(0, 4).map(({ family }) => family), ['service-facts', 'gate-hook-lists', 'stage-guard-locations', POSTURE_FAMILY]);
  });
  it('checks both wrapper changes without writes, then one run converges canon and mirror', () => {
    const root = makeRoot();
    seedFamily(root);
    const originals = AGY_WRAPPERS.map((rel) => readFileSync(join(root, rel), 'utf8'));
    const facts = join(AGY_BRIDGE, FACTS_FILE);
    const renderedFacts = readFileSync(join(root, facts));
    editManifest(root, (manifest) => { manifest.posture.model = NEXT_MODEL; });
    writeFileSync(join(root, facts), DRIFTED_FACTS);
    const before = snapshotFiles(root);
    const check = run(['--check'], root);
    assert.equal(check.code, 1, check.errText);
    for (const rel of AGY_WRAPPERS) {
      const expected = `${POSTURE_FAMILY}: would write ${rel}`;
      assert.ok(check.out.includes(expected), `missing ${expected}\n${check.text}`);
    }
    assert.deepEqual(snapshotFiles(root), before);
    const apply = run([], root);
    assert.equal(apply.code, 0, apply.errText);
    for (const [index, rel] of AGY_WRAPPERS.entries()) {
      const expected = originals[index].replace(postureRegionLines(FIXTURE_MODEL).join('\n'), () => postureRegionLines(NEXT_MODEL).join('\n'));
      assert.deepEqual(readFileSync(join(root, rel)), Buffer.from(expected), rel);
    }
    assert.deepEqual(readFileSync(join(root, facts)), renderedFacts);
    for (const rel of [...AGY_WRAPPERS, AGY_MANIFEST_REL, facts]) assert.deepEqual(readFileSync(join(root, 'agent-workflow-kit', 'bridges', rel)), readFileSync(join(root, rel)), rel);
    const clean = run(['--check'], root);
    assert.equal(clean.code, 0, `${clean.text}\n${clean.errText}`);
  });
});

describe('the real tree', () => {
  it('the current repo is fully in sync (release invariant): --check exits 0', () => {
    const { code, errText, text } = run(['--check'], REPO_ROOT);
    assert.equal(code, 0, `real tree mirrors out of sync:\n${text}\n${errText}`);
  });
});
