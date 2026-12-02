import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AUTHORING, EXECUTION, JSON_FLAG, MALFORMED_JSON, SUCCESS, buildProject, run } from '../harness.test.mjs';
import { READY } from '../../detect-backends.mjs';

describe('procedures CLI — the per-activity autonomy block (AD-044 Plan 4)', () => {
  const policyCases = [
    {
      name: 'renders the computed-defaults origin honestly when no policy file exists',
      prepare: () => undefined,
      patterns: [
        /Autonomy for "plan-execution" \(computed defaults — no docs\/ai\/autonomy\.json\): prompt — every non-allowlisted command prompts/,
        /red-lines \(always\): commit=ask, push=ask, publish=ask, network=deny, credentials=deny, fs_outside_repo=deny/,
        /commit\/push\/publish keep their maintainer asks regardless of level/,
      ],
    },
    {
      name: 'renders the DECLARED level for THIS activity from the policy file (never a retyped constant)',
      prepare: (project) => project.writeAutonomy(JSON.stringify({ [EXECUTION]: { autonomy: 'sandbox' } })),
      patterns: [/Autonomy for "plan-execution" \(from docs\/ai\/autonomy\.json\): sandbox — the OS sandbox confines and auto-allows/],
      authoringPattern: /Autonomy for "plan-authoring" \(from docs\/ai\/autonomy\.json\): prompt/,
    },
    {
      name: 'the SPARSE defaults-equivalent seed reads as computed defaults — never as a declared policy',
      prepare: (project) => project.writeAutonomy('{ "_README": "note" }'),
      patterns: [/Autonomy for "plan-execution" \(computed defaults — docs\/ai\/autonomy\.json is the sparse defaults-equivalent seed\): prompt/],
    },
  ];
  for (const { name, prepare, patterns, authoringPattern } of policyCases) {
    it(name, async (testContext) => {
      const project = buildProject(testContext);
      const { workingDirectory } = project;
      prepare(project);
      const answer = await run([EXECUTION], { workingDirectory, codex: READY, agy: READY });
      assert.equal(answer.code, SUCCESS, answer.stderr);
      for (const pattern of patterns) assert.match(answer.stdout, pattern);
      if (authoringPattern) {
        const authoring = await run([AUTHORING], { workingDirectory, codex: READY, agy: READY });
        assert.equal(authoring.code, SUCCESS, authoring.stderr);
        assert.match(authoring.stdout, authoringPattern, 'an undeclared activity floors at prompt');
      }
    });
  }

  it('a MALFORMED policy answers the malformed state with its failure', async (testContext) => {
    const { autonomyStates, readAutonomyFacts } = await import('./index.mjs');
    const project = buildProject(testContext);
    project.writeAutonomy(MALFORMED_JSON);
    const facts = readAutonomyFacts({ workingDirectory: project.workingDirectory });
    assert.equal(facts.state, autonomyStates.malformed);
    assert.match(facts.failure, /docs\/ai\/autonomy\.json: malformed JSON/);
  });

  it('--json carries the ADDITIVE structured autonomy counterpart', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const answer = await run([EXECUTION, JSON_FLAG], { workingDirectory, codex: READY, agy: READY });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    const jsonRender = JSON.parse(answer.stdout);
    assert.ok(Array.isArray(jsonRender.autonomy) && jsonRender.autonomy.length > 0, 'autonomy block present + non-empty');
    assert.ok(jsonRender.autonomy.some((line) => /Autonomy for "plan-execution"/.test(line)));
  });
});
