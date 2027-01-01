import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import * as recommendations from '../recommendations.mjs';
import * as lanes from '../write-lanes.mjs';
import { kebabIdOf } from '../gates-init.mjs';
import { shellQuoteArg } from '../review-state.mjs';
import { escapeForLine } from '../source-size-refusal.mjs';
import { CENSUS_VERDICT } from '../tracked-tree-census.mjs';
import { placeKitCommand } from '../../../scripts/testing/foreign-fixture.mjs';
import { deploy, npmEntry } from './project-harness.test.mjs';

const ITEM = 'script-gate';
const toolsPath = join(import.meta.dirname, '..');
const cliPath = join(import.meta.dirname, 'cli.mjs');
const emptyDeclaration = { gates: [] };
const OWN_BODY = 'eslint --flag unstable_native_nodejs_ts_config';
const SCREENED_BODY = 'tsc --noEmit -p tsconfig.app.json';
const newlineBody = ['tsc -b', 'echo done'].join('\n');
const DERIVATION_FAILURE = 'script entries refused';
const NO_PATH = '/nonexistent-path-for-tests';
const withinDomainCensus = Object.freeze({
  counts: { assessable: 1, unsupported: 0, 'out-of-domain': 0, 'excluded-test': 0 },
  unsupportedExtensions: [],
  verdict: CENSUS_VERDICT.WITHIN_DOMAIN,
  total: 1,
});
const sourceSizeGate = { id: 'source-size', title: 'Source size', cmd: `node "${join(toolsPath, 'source-size-check.mjs')}" --check` };
const coverageChecker = { id: 'coverage-check', title: 'Coverage checker', cmd: `node "${join(toolsPath, 'coverage-check.mjs')}" --check` };
const otherGate = { id: 'other', title: 'Other', cmd: 'true' };
const lintAndTypecheck = { lint: 'eslint .', typecheck: SCREENED_BODY };

const previewLine = (root, names) => [
  'node', shellQuoteArg(cliPath), '--cwd', shellQuoteArg(root), ...names.flatMap((name) => ['--declare', shellQuoteArg(name)]),
].join(' ');

const drive = ({ probeScriptGate, root, context }) => {
  const added = [];
  const skipped = [];
  const spawned = context.mock.fn();
  probeScriptGate({
    root,
    deps: { spawnSync: spawned, spawn: spawned },
    add: (...parts) => {
      const [key, what, apply, variant = key, detail = null] = parts;
      added.push({ key, what, apply, variant, detail });
      return true;
    },
    skip: (key, cause) => skipped.push({ key, message: String(cause?.message ?? cause) }),
    shared: {},
  });
  assert.equal(spawned.mock.callCount(), 0);
  return { added, skipped };
};

const silentProjects = [
  ['no package.json', { declaration: emptyDeclaration }],
  ['no declaration file', { manifest: { scripts: { lint: OWN_BODY } } }],
  ['no lint-class script', { manifest: { scripts: { test: 'node --test', build: 'tsc' } }, declaration: emptyDeclaration }],
  ['every lint-class script gated', {
    manifest: { scripts: { lint: OWN_BODY, types: SCREENED_BODY } },
    declaration: { gates: [npmEntry('lint'), { id: 'own-types', title: 'Types', cmd: npmEntry('types').cmd }] },
  }],
];

const hermeticDeps = (root, extra = {}) => Object.defineProperties({
  findWrapper: () => false,
  env: { PATH: NO_PATH },
  getenv: { PATH: NO_PATH },
  home: root,
  platform: 'linux',
  planGlobalRemoval: () => null,
  takeCensus: () => withinDomainCensus,
}, Object.getOwnPropertyDescriptors(extra));

const advise = (root, extra) => {
  const built = recommendations.buildRecommendations({ cwd: root, deps: hermeticDeps(root, extra) });
  return {
    items: built.items.filter(({ key }) => key === ITEM),
    skips: built.skips.filter(({ key }) => key === ITEM),
    fills: built.items.filter(({ key }) => key === 'gates-declaration' || key === 'gates-inert'),
  };
};

const failingDerivation = () => Object.defineProperty({}, 'packageManager', {
  enumerable: true,
  get: () => {
    if (new Error().stack.includes('deriveScriptEntries')) throw new Error(DERIVATION_FAILURE);
    return undefined;
  },
});

const renderedFill = (fills, { variant, pattern }) => {
  const fill = fills.find((item) => item.variant === variant);
  assert.ok(fill, `${variant} rendered`);
  if (pattern) assert.match(fill.apply, pattern);
};

const expectNoFill = (fills) => assert.deepEqual(fills, []);

const advisorRuns = [
  {
    label: 'a seeded-empty declaration leaves out the script its fill preview offers and names the screened one',
    setUp: (context) => deploy(context, { manifest: { scripts: lintAndTypecheck }, declaration: emptyDeclaration }),
    fill: (fills) => renderedFill(fills, { variant: 'gates-declaration' }),
    named: ['typecheck'],
  },
  {
    label: 'a checker-only declaration of kit checkers leaves out the script its no-verification preview offers',
    setUp: (context) => deploy(context, { manifest: { scripts: lintAndTypecheck }, declaration: { gates: [sourceSizeGate] } }),
    fill: (fills) => renderedFill(fills, { variant: 'gates-inert.no-verification', pattern: / --only lint(?: |$)/ }),
    named: ['typecheck'],
  },
  {
    label: 'a checker-only declaration of the coverage checker leaves out the producer its fill preview offers',
    setUp: (context) => {
      const root = deploy(context, { manifest: { scripts: { lint: 'node --test', typecheck: SCREENED_BODY } }, declaration: { gates: [coverageChecker] } });
      placeKitCommand(root);
      return root;
    },
    fill: (fills) => renderedFill(fills, { variant: 'gates-inert', pattern: / --only lint$/ }),
    named: ['typecheck'],
  },
  {
    label: 'a node --test script the fill withholds with its kit command absent is named, where a fill item with nothing to offer would stand beside it',
    setUp: (context) => deploy(context, { manifest: { scripts: { lint: 'node --test' } }, declaration: emptyDeclaration }),
    fill: expectNoFill,
    named: ['lint'],
  },
  {
    label: 'a declaration under which no fill preview renders excludes nothing',
    setUp: (context) => deploy(context, { manifest: { scripts: { lint: 'eslint .' } }, declaration: { gates: [otherGate] } }),
    fill: expectNoFill,
    named: ['lint'],
  },
];

describe("spec:script-gate/S8 the probe by its table: no package.json, no declaration and a read with nothing offered render nothing; a stopped read is one stated skip naming its cause; offered scripts render one script-gate item whose apply is the preview line with one --declare each and whose recipe line names each with its derived id and its escaped body; run through buildRecommendations over a seeded-empty declaration and over a checker-only one, a script the rendered fill preview offers is not named by script-gate, a node --test-bodied script the fill withholds (its kit command absent) is, a fill-preview item that did not render excludes nothing, and a throw of the script-entry derivation is script-gate's one stated skip", () => {
  for (const [label, project] of silentProjects) {
    it(`renders nothing and skips nothing with ${label}`, async (context) => {
      const { probeScriptGate } = await import('./probe.mjs');
      assert.deepEqual(drive({ probeScriptGate, root: deploy(context, project), context }), { added: [], skipped: [] });
    });
  }

  it('states one skip naming the cause of a stopped read', async (context) => {
    const { probeScriptGate } = await import('./probe.mjs');
    const root = deploy(context, { manifest: '{', declaration: emptyDeclaration });
    const { added, skipped } = drive({ probeScriptGate, root, context });
    assert.deepEqual(added, []);
    assert.equal(skipped.length, 1);
    assert.equal(skipped[0].key, ITEM);
    assert.match(skipped[0].message, /package\.json/);
    assert.match(skipped[0].message, /JSON|parse|malformed/i);
  });

  it('renders one item whose apply declares each offered script in package.json order and whose text names its id and escaped body', async (context) => {
    const { probeScriptGate } = await import('./probe.mjs');
    const scripts = { lint: OWN_BODY, build: 'tsc', 'type-check:ci': newlineBody, types: SCREENED_BODY };
    const root = deploy(context, { manifest: { scripts }, declaration: { gates: [npmEntry('types')] } });
    const { added, skipped } = drive({ probeScriptGate, root, context });
    assert.deepEqual(skipped, []);
    assert.equal(added.length, 1);
    const [item] = added;
    assert.equal(item.key, ITEM);
    assert.equal(item.variant, ITEM);
    assert.equal(item.apply, previewLine(root, ['lint', 'type-check:ci']));
    const text = [item.what, item.detail].join('\n');
    for (const name of ['lint', 'type-check:ci']) {
      for (const fact of [name, kebabIdOf(name), escapeForLine(scripts[name])]) assert.ok(text.includes(fact), fact);
    }
    assert.ok(!text.includes(newlineBody));
  });

  for (const { label, setUp, fill, named } of advisorRuns) {
    it(`through buildRecommendations, ${label}`, async (context) => {
      const { probeScriptGate } = await import('./probe.mjs');
      assert.equal(typeof probeScriptGate, 'function');
      const root = setUp(context);
      const { items, skips, fills } = advise(root);
      fill(fills);
      assert.deepEqual(skips, []);
      assert.deepEqual(items.map(({ variant, apply }) => ({ variant, apply })), [{ variant: ITEM, apply: previewLine(root, named) }]);
    });
  }

  it('through buildRecommendations, a throw of the script-entry derivation is one stated skip and no item', async (context) => {
    const { probeScriptGate } = await import('./probe.mjs');
    assert.equal(typeof probeScriptGate, 'function');
    const root = deploy(context, { manifest: { scripts: lintAndTypecheck }, declaration: emptyDeclaration });
    const { items, skips, fills } = advise(root, failingDerivation());
    renderedFill(fills, { variant: 'gates-declaration' });
    assert.deepEqual(items, []);
    assert.equal(skips.length, 1);
    assert.match(JSON.stringify(skips[0]), new RegExp(DERIVATION_FAILURE));
  });
});

const readProbeOrder = () => readFileSync(join(toolsPath, 'recommendations.mjs'), 'utf8')
  .match(/const PROBES = Object\.freeze\(\[([^\]]*)\]\)/)[1].split(',').map((name) => name.trim()).filter(Boolean);

describe('spec:script-gate/S9 the registries: SEVERITIES carries script-gate as optional, WHATS and BENEFITS take the module\'s texts within ITEM_LINE_CAP, VARIANT_LANES maps script-gate to chat, OPT_IN_CAPABILITIES carries script-gate under mode gates, RISK_NOTED_KEYS does not hold it, and PROBES runs probeScriptGate right after probeKitLint', () => {
  it('carries script-gate as optional', () => {
    assert.equal(recommendations.SEVERITIES[ITEM], recommendations.SEVERITY_OPTIONAL);
  });

  it('takes the WHAT and the benefit from the module, each within the item line cap', async () => {
    const { SCRIPT_GATE_WHATS: scriptGateWhats, SCRIPT_GATE_BENEFITS: scriptGateBenefits } = await import('./probe.mjs');
    const { WHATS: whats, BENEFITS: benefits, ITEM_LINE_CAP: itemLineCap } = recommendations;
    for (const [registry, texts] of [[whats, scriptGateWhats], [benefits, scriptGateBenefits]]) {
      assert.ok(Object.isFrozen(texts));
      assert.deepEqual(Object.keys(texts), [ITEM]);
      assert.equal(registry[ITEM], texts[ITEM]);
      assert.ok(texts[ITEM].length > 0 && texts[ITEM].length <= itemLineCap, texts[ITEM]);
    }
  });

  it('maps script-gate to the chat lane', () => {
    assert.equal(lanes.VARIANT_LANES[ITEM], lanes.LANE_CHAT);
  });

  it('holds script-gate among the opt-in capabilities under mode gates and not among the risk-noted keys', () => {
    assert.deepEqual(recommendations.OPT_IN_CAPABILITIES.filter(({ id }) => id === ITEM), [{ id: ITEM, mode: 'gates', advisorKey: ITEM }]);
    assert.ok(!recommendations.RISK_NOTED_KEYS.includes(ITEM));
  });

  it('runs probeScriptGate right after probeKitLint', () => {
    const order = readProbeOrder();
    assert.ok(order.includes('probeKitLint'));
    assert.equal(order.indexOf('probeScriptGate'), order.indexOf('probeKitLint') + 1);
  });
});
