import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import * as recommendations from './recommendations.mjs';

const UTF8 = 'utf8';
const GATES = 'gates';
const SOURCE_SIZE_PROBE = 'probeSourceSize';
const RECOMMENDATIONS_FILE = 'recommendations.mjs';
const PROBE_NAME_SEPARATOR = ',';
const KIT_LINT_PROBE = 'probeKitLint';
const NEXT_PROBE_OFFSET = 1;
const EMPTY_ITEM_TEXT_LENGTH = 0;
const PROBE_LIST_CAPTURE = 1;
const KIT_LINT_ITEM = 'kit-lint';
const STALE_VARIANT = 'kit-lint.stale';
const VERSIONS_VARIANT = 'kit-lint.versions';
const LOST_VARIANT = 'kit-lint.lost';
const variantSeverities = Object.freeze({
  [KIT_LINT_ITEM]: recommendations.SEVERITY_OPTIONAL,
  [VERSIONS_VARIANT]: recommendations.SEVERITY_OPTIONAL,
  [STALE_VARIANT]: recommendations.SEVERITY_ATTENTION,
  [LOST_VARIANT]: recommendations.SEVERITY_ATTENTION,
});

const readProbeOrder = () => readFileSync(join(import.meta.dirname, RECOMMENDATIONS_FILE), UTF8)
  .match(/const PROBES = Object\.freeze\(\[([^\]]*)\]\)/)[PROBE_LIST_CAPTURE].split(PROBE_NAME_SEPARATOR).map((name) => name.trim()).filter(Boolean);

describe('spec:kit-lint-adopt/S17 registry severities, texts, capabilities and probe order', () => {
  it('carries each variant at its severity', () => {
    for (const [variant, severity] of Object.entries(variantSeverities)) assert.equal(recommendations.SEVERITIES[variant], severity, variant);
  });

  it('takes the module texts and checks variant benefit caps', async () => {
    const { KIT_LINT_WHATS: whats, KIT_LINT_BENEFITS: benefits } = await import('./kit-lint-adopt/index.mjs');
    const { WHATS: registryWhats, BENEFITS: registryBenefits, VARIANT_BENEFITS: variantBenefits, ITEM_LINE_CAP: lineCap } = recommendations;
    assert.deepEqual(Object.keys(whats).sort(), Object.keys(variantSeverities).sort());
    for (const [variant, what] of Object.entries(whats)) {
      assert.equal(registryWhats[variant], what, variant);
      assert.ok(what.length > EMPTY_ITEM_TEXT_LENGTH, variant);
    }
    assert.deepEqual(Object.keys(benefits).sort(), Object.keys(variantSeverities).sort());
    for (const [variant, benefit] of Object.entries(benefits)) {
      assert.equal(variant === KIT_LINT_ITEM ? registryBenefits[variant] : variantBenefits[variant], benefit, variant);
      assert.ok(benefit.length > EMPTY_ITEM_TEXT_LENGTH, variant);
      if (variant !== KIT_LINT_ITEM) assert.ok(benefit.length <= lineCap, variant);
    }
  });

  it('holds kit-lint among the risk-noted keys and the opt-in capabilities under mode gates', () => {
    assert.ok(recommendations.RISK_NOTED_KEYS.includes(KIT_LINT_ITEM));
    assert.deepEqual(recommendations.OPT_IN_CAPABILITIES.filter(({ id }) => id === KIT_LINT_ITEM), [{ id: KIT_LINT_ITEM, mode: GATES, advisorKey: KIT_LINT_ITEM }]);
  });

  it('runs probeKitLint right after probeSourceSize', () => {
    const order = readProbeOrder();
    assert.ok(order.includes(SOURCE_SIZE_PROBE));
    assert.equal(order.indexOf(KIT_LINT_PROBE), order.indexOf(SOURCE_SIZE_PROBE) + NEXT_PROBE_OFFSET);
  });
});
