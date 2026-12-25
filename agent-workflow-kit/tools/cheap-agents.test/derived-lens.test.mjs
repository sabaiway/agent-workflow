import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { hermeticAdvisorDeps } from '../../../scripts/testing/foreign-fixture.mjs';
import { AGENTS_DIR } from '../cheap-agents.mjs';
import { buildRecommendations } from '../recommendations.mjs';
import {
  BUNDLED_OFFER, DERIVED_FILE, DERIVED_LENS, DERIVED_REVIEW, EARLIER_BODY, KIT_FILES, PLACE, PLANNED_FILES, REDERIVE,
  composeDerivedLensBody, makeProject, mapActions, readAgentBody, readAgentFiles, runWriter, writeAgentFile,
} from './harness.test.mjs';

const EXACT_STEM = 'review-lens-claude-opus-5-6-high';
const EXACT_LENS = Object.freeze({ stem: EXACT_STEM, model: 'claude-opus-5-6', effort: 'high' });
const EXACT_LENS_FILE = `${EXACT_STEM}.md`;
const TWO_SLOT_REVIEW = Object.freeze({
  'plan-authoring': Object.freeze({ review: Object.freeze([EXACT_STEM]) }),
  'plan-execution': Object.freeze({ review: Object.freeze(['review-lens:claude-opus-5-6:high']) }),
});
const TWO_SLOT_FILES = Object.freeze([...KIT_FILES, EXACT_LENS_FILE]);
const AGENTS_KEY = 'agents';

describe('the agents writer and the configured derived lenses (spec:review-roster/S6)', () => {
  it('a dry run plans the derived lens once, after every bundled file and the fallback, and writes nothing', (context) => {
    const root = makeProject(context, { review: DERIVED_REVIEW });
    const { wrote, plan } = runWriter(root, true);
    assert.deepEqual(mapActions(plan), PLANNED_FILES.map((file) => [file, PLACE]));
    assert.deepEqual([wrote, existsSync(join(root, AGENTS_DIR))], [false, false]);
  });

  it('an apply places the derived lens with its own name, model and effort, not the bundled ones', (context) => {
    const root = makeProject(context, { review: DERIVED_REVIEW });
    assert.equal(runWriter(root, false).wrote, true);
    assert.equal(readAgentBody(root, DERIVED_FILE), composeDerivedLensBody(DERIVED_LENS));
  });

  it('a bare stem and its derived form with an exact id in two slots are one plan item and one file of the whole name, with no copy kept', (context) => {
    const root = makeProject(context, { review: TWO_SLOT_REVIEW });
    writeAgentFile(root, { file: EXACT_LENS_FILE, body: EARLIER_BODY });
    const { plan } = runWriter(root, false);
    assert.deepEqual(mapActions(plan), TWO_SLOT_FILES.map((file) => [file, file === EXACT_LENS_FILE ? REDERIVE : PLACE]));
    assert.equal(readAgentBody(root, EXACT_LENS_FILE), composeDerivedLensBody(EXACT_LENS));
    assert.deepEqual(readAgentFiles(root), TWO_SLOT_FILES.toSorted());
  });

  it('the offer counts the bundled files alone, never the planned derived lens', (context) => {
    const root = makeProject(context, { review: DERIVED_REVIEW });
    const { items } = buildRecommendations({ cwd: root, deps: hermeticAdvisorDeps(root) });
    assert.deepEqual(items.filter(({ key }) => key === AGENTS_KEY).map(({ what }) => what), [BUNDLED_OFFER]);
  });
});
