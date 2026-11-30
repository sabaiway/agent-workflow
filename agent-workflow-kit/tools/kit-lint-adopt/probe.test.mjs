import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import * as recommendations from '../recommendations.mjs';
import * as lanes from '../write-lanes.mjs';
import { KIT_FOLDER, NODE_MODULES, PACKAGE_JSON } from '../../references/scripts/shared/index.mjs';
import {
  OTHER_FINGERPRINT, OUTSIDE_VERSION, SUPPRESSIONS_PATH, allScopePins, brokenInstalledManifest, brokenRecord, brokenSettings, bunLockfile,
  commandLine, deploy, gatesInitImportersFrom, installFixtures, named, newRoot, recordSpawn, runFiles, withModule, withRetiredId, write,
  writeInstalled, writeRecord,
} from './project-harness.test.mjs';

const cell = withModule('probe.mjs');
const SOURCE = 'src/one.js';
const FILES = runFiles([SOURCE], { tracked: [SOURCE] });
const ITEM = 'kit-lint';
const VARIANTS = Object.freeze({ offer: 'kit-lint', stale: 'kit-lint.stale', versions: 'kit-lint.versions', lost: 'kit-lint.lost' });
const project = (context) => {
  const root = deploy(newRoot(context));
  installFixtures(root);
  write(root, { path: SOURCE, body: 'export const value = 1;\n' });
  return root;
};
const record = (root, edit) => writeRecord(root, { files: FILES, edit });
const drive = ({ probeKitLint }, root, files = FILES) => {
  const added = [];
  const skipped = [];
  const { calls, spawnSync } = recordSpawn();
  probeKitLint({
    root,
    deps: { spawnSync, readProjectRunFiles: () => files },
    add: (key, what, apply, variant = key, detail = null) => {
      added.push({ key, what, apply, variant, detail });
      return true;
    },
    skip: (key, cause) => skipped.push({ key, message: String(cause?.message ?? cause) }),
  });
  assert.deepEqual(calls, []);
  assert.ok(added.every(({ key }) => key === ITEM), JSON.stringify(added));
  return { added, skipped, variants: added.map(({ variant }) => variant) };
};
const outsidePin = (root) => writeInstalled(root, { name: allScopePins()[0].name, version: OUTSIDE_VERSION });
const changeFirst = (checked) => ({ ...checked, [Object.keys(checked)[0]]: OTHER_FINGERPRINT });
const SKIPS = [
  ['a settings file that stops', brokenSettings],
  ['a record that stops', brokenRecord],
  ['a version read that stops', brokenInstalledManifest],
  ['a layout readLayout stops on', bunLockfile],
  ['tracked files with an empty run file set', named([/ignores|kit.s (own )?folders/i]), runFiles([], { tracked: [SOURCE] })],
  ['the kit lint files not placed', named([/no-let\.mjs/, /enforcement scripts/, /your own step/], (root) => rmSync(join(root, KIT_FOLDER, 'lint-plugin/no-let.mjs')))],
];

describe("spec:kit-lint-adopt/S16 the advisor's probe by its table: no package.json or no file of the eight extensions renders nothing; the kit's lint files not placed, a stopped read, a stopped layout and an empty run file set over tracked files are each a stated skip; a lost suppressions file renders kit-lint.lost; a needed pin outside renders kit-lint.versions; no record renders kit-lint; a record with a changed or removed id or a missing needed pin renders kit-lint.stale; a current record renders nothing; the probe's import closure holds no module that imports gates-init.mjs", () => {
  it('renders nothing without a package.json', cell(async (probe, context) => {
    const root = project(context);
    rmSync(join(root, PACKAGE_JSON));
    assert.deepEqual(drive(probe, root), { added: [], skipped: [], variants: [] });
  }));

  it('renders nothing with no tracked or untracked file of the eight extensions', cell(async (probe, context) => {
    const root = project(context);
    assert.deepEqual(drive(probe, root, runFiles([], { tracked: [] })), { added: [], skipped: [], variants: [] });
  }));

  for (const [label, setUp, files = FILES] of SKIPS) {
    it(`states one skip for ${label}`, cell(async (probe, context) => {
      const root = project(context);
      const patterns = setUp(root);
      const { added, skipped } = drive(probe, root, files);
      assert.deepEqual(added, []);
      assert.equal(skipped.length, 1);
      assert.equal(skipped[0].key, ITEM);
      for (const pattern of patterns) assert.match(skipped[0].message, pattern);
    }));
  }

  it('states one skip with the cause when a read throws', cell(async (probe, context) => {
    const root = project(context);
    const skipped = [];
    const lstat = () => { throw Object.assign(new Error('EACCES: refused'), { code: 'EACCES' }); };
    probe.probeKitLint({ root, deps: { lstat, readProjectRunFiles: () => FILES }, add: () => assert.fail('no item'), skip: (key, cause) => skipped.push({ key, cause }) });
    assert.equal(skipped.length, 1);
    assert.equal(skipped[0].key, ITEM);
    assert.match(String(skipped[0].cause?.message), /EACCES/);
  }));

  it('states the settings stop ahead of a lost suppressions file', cell(async (probe, context) => {
    const root = project(context);
    await record(root);
    rmSync(join(root, SUPPRESSIONS_PATH));
    brokenSettings(root);
    const { added, skipped } = drive(probe, root);
    assert.deepEqual(added, []);
    assert.equal(skipped.length, 1);
  }));

  it('renders kit-lint.lost over a record whose suppressions file does not stand, ahead of an outside pin', cell(async (probe, context) => {
    const root = project(context);
    await record(root);
    rmSync(join(root, SUPPRESSIONS_PATH));
    outsidePin(root);
    assert.deepEqual(drive(probe, root).variants, [VARIANTS.lost]);
  }));

  it('renders kit-lint.versions over a needed pin outside, naming the package, its version and the range', cell(async (probe, context) => {
    const root = project(context);
    outsidePin(root);
    const { added, skipped, variants } = drive(probe, root);
    assert.deepEqual(variants, [VARIANTS.versions]);
    assert.deepEqual(skipped, []);
    const text = [added[0].what, added[0].apply, added[0].detail].join('\n');
    for (const value of [allScopePins()[0].name, OUTSIDE_VERSION, allScopePins()[0].range]) assert.ok(text.includes(value), value);
  }));

  it('renders kit-lint.versions ahead of a changed record', cell(async (probe, context) => {
    const root = project(context);
    await record(root, changeFirst);
    outsidePin(root);
    assert.deepEqual(drive(probe, root).variants, [VARIANTS.versions]);
  }));

  for (const missing of [false, true]) {
    it(`renders kit-lint with the adopt's preview line over no record (a needed pin missing: ${missing})`, cell(async (probe, context) => {
      const root = project(context);
      if (missing) rmSync(join(root, NODE_MODULES, allScopePins()[1].name), { recursive: true });
      const { added, skipped, variants } = drive(probe, root);
      assert.deepEqual(variants, [VARIANTS.offer]);
      assert.deepEqual(skipped, []);
      assert.equal(added[0].apply, commandLine([], root));
    }));
  }

  for (const [label, edit, setUp] of [
    ['a changed id', changeFirst, () => {}],
    ['a removed id', withRetiredId, () => {}],
    ['a missing needed pin', (checked) => checked, (root) => rmSync(join(root, NODE_MODULES, allScopePins()[1].name), { recursive: true })],
  ]) {
    it(`renders kit-lint.stale with the refresh preview line over a record with ${label}`, cell(async (probe, context) => {
      const root = project(context);
      await record(root, edit);
      setUp(root);
      const { added, skipped, variants } = drive(probe, root);
      assert.deepEqual(variants, [VARIANTS.stale]);
      assert.deepEqual(skipped, []);
      assert.equal(added[0].apply, commandLine(['--refresh'], root));
    }));
  }

  it('renders nothing over a current record', cell(async (probe, context) => {
    const root = project(context);
    await record(root);
    assert.deepEqual(drive(probe, root), { added: [], skipped: [], variants: [] });
  }));

  it('reaches no module that imports gates-init.mjs', cell(async () => {
    assert.deepEqual(gatesInitImportersFrom(join(import.meta.dirname, 'probe.mjs')), []);
  }));
});

const readProbeOrder = () => readFileSync(join(import.meta.dirname, '../recommendations.mjs'), 'utf8')
  .match(/const PROBES = Object\.freeze\(\[([^\]]*)\]\)/)[1].split(',').map((name) => name.trim()).filter(Boolean);

describe("spec:kit-lint-adopt/S17 the registries: SEVERITIES carries kit-lint and kit-lint.versions optional and kit-lint.stale and kit-lint.lost attention, WHATS and the benefits take the module's texts within ITEM_LINE_CAP, VARIANT_LANES maps kit-lint and kit-lint.stale to chat and kit-lint.versions and kit-lint.lost to user, RISK_NOTED_KEYS holds kit-lint, OPT_IN_CAPABILITIES carries kit-lint under mode gates, and PROBES runs probeKitLint right after probeSourceSize", () => {
  it('carries each variant at its severity', () => {
    const { SEVERITIES, SEVERITY_ATTENTION, SEVERITY_OPTIONAL } = recommendations;
    assert.equal(SEVERITIES[VARIANTS.offer], SEVERITY_OPTIONAL);
    assert.equal(SEVERITIES[VARIANTS.versions], SEVERITY_OPTIONAL);
    assert.equal(SEVERITIES[VARIANTS.stale], SEVERITY_ATTENTION);
    assert.equal(SEVERITIES[VARIANTS.lost], SEVERITY_ATTENTION);
  });

  it('takes every WHAT and benefit from the module, each within the item line cap', withModule('index.mjs')(async ({ KIT_LINT_WHATS, KIT_LINT_BENEFITS }) => {
    const { WHATS, BENEFITS, VARIANT_BENEFITS, ITEM_LINE_CAP } = recommendations;
    assert.deepEqual(Object.keys(KIT_LINT_WHATS).sort(), Object.values(VARIANTS).sort());
    for (const [variant, what] of Object.entries(KIT_LINT_WHATS)) {
      assert.equal(WHATS[variant], what, variant);
      assert.ok(what.length > 0 && what.length <= ITEM_LINE_CAP, variant);
    }
    assert.equal(BENEFITS[ITEM], KIT_LINT_BENEFITS[ITEM]);
    for (const [variant, benefit] of Object.entries(KIT_LINT_BENEFITS)) {
      assert.ok(Object.values(VARIANTS).includes(variant), variant);
      assert.equal(variant === ITEM ? BENEFITS[variant] : VARIANT_BENEFITS[variant], benefit, variant);
      assert.ok(benefit.length > 0 && benefit.length <= ITEM_LINE_CAP, variant);
    }
  }));

  it('maps the two chat variants and the two user variants to their lanes', () => {
    const { VARIANT_LANES, LANE_CHAT, LANE_USER } = lanes;
    for (const variant of [VARIANTS.offer, VARIANTS.stale]) assert.equal(VARIANT_LANES[variant], LANE_CHAT, variant);
    for (const variant of [VARIANTS.versions, VARIANTS.lost]) assert.equal(VARIANT_LANES[variant], LANE_USER, variant);
  });

  it('holds kit-lint among the risk-noted keys and the opt-in capabilities under mode gates', () => {
    assert.ok(recommendations.RISK_NOTED_KEYS.includes(ITEM));
    assert.deepEqual(recommendations.OPT_IN_CAPABILITIES.filter(({ id }) => id === ITEM), [{ id: ITEM, mode: 'gates', advisorKey: ITEM }]);
  });

  it('runs probeKitLint right after probeSourceSize', () => {
    const order = readProbeOrder();
    assert.ok(order.includes('probeSourceSize'));
    assert.equal(order.indexOf('probeKitLint'), order.indexOf('probeSourceSize') + 1);
  });
});
