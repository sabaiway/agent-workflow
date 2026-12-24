import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { hermeticAdvisorDeps } from '../../../scripts/testing/foreign-fixture.mjs';
import { AGENTS_DIR } from '../cheap-agents.mjs';
import { buildRecommendations } from '../recommendations.mjs';
import {
  DERIVED_FILE, DERIVED_REVIEW, DERIVED_STEM, EARLIER_BODY, PLACE, PLANNED_FILES, REDERIVE,
  composeDerivedLensBody, makeProject, mapActions, readAgentBody, readAgentFiles, runWriter, writeAgentFile,
} from './harness.test.mjs';

const AGENTS_KEY = 'agents';
const BUNDLED_OFFER = '6 bundled subagent vehicle(s) not current (Claude Code) — 4 read-only, 1 author, 1 full-tool executor; the apply PREVIEWS first';

describe('the agents writer and the configured derived lenses (spec:review-roster/S6)', () => {
  it('a dry run plans the derived lens once, beside every bundled file, and writes nothing', (context) => {
    const root = makeProject(context, { review: DERIVED_REVIEW });
    const { wrote, plan } = runWriter(root, true);
    assert.deepEqual(mapActions(plan), PLANNED_FILES.map((file) => [file, PLACE]));
    assert.deepEqual([wrote, existsSync(join(root, AGENTS_DIR))], [false, false]);
  });

  it('an apply places the derived lens with its own name, model and effort, not the bundled ones', (context) => {
    const root = makeProject(context, { review: DERIVED_REVIEW });
    assert.equal(runWriter(root, false).wrote, true);
    assert.equal(readAgentBody(root, DERIVED_FILE), composeDerivedLensBody());
  });

  it('a bare stem and its derived form in two slots are one plan item, written from the derived form with no copy kept', (context) => {
    const root = makeProject(context, { review: { 'plan-authoring': { review: [DERIVED_STEM] }, ...DERIVED_REVIEW } });
    writeAgentFile(root, { file: DERIVED_FILE, body: EARLIER_BODY });
    const { plan } = runWriter(root, false);
    assert.deepEqual(plan.filter(({ name }) => name === DERIVED_FILE).map(({ action }) => action), [REDERIVE]);
    assert.equal(readAgentBody(root, DERIVED_FILE), composeDerivedLensBody());
    assert.deepEqual(readAgentFiles(root), [...PLANNED_FILES].sort());
  });

  it('the offer counts the bundled files alone, never the planned derived lens', (context) => {
    const root = makeProject(context, { review: DERIVED_REVIEW });
    const { items } = buildRecommendations({ cwd: root, deps: hermeticAdvisorDeps(root) });
    assert.deepEqual(items.filter(({ key }) => key === AGENTS_KEY).map(({ what }) => what), [BUNDLED_OFFER]);
  });
});
