import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { AUTONOMY_REL, resolveAutonomy } from '../../autonomy-config.mjs';
import {
  ABSENT, AUTONOMY_FLAG, AUTONOMY_HEADING, INVALID_POLICY_TEXT, MALFORMED_POLICY_TEXT, POLICY_TEXT, SEED_POLICY_TEXT,
  SUCCESS, WORD_GAP, assertReadStop, buildContext, buildProject, causes, initializeRepository, makeSubdirectory, run,
} from '../harness.test.mjs';

const sourceHeading = `${AUTONOMY_HEADING} — ${AUTONOMY_REL}`;
const DEFAULTS_LABEL = 'the computed defaults ARE the effective policy';
const declaredPolicy = JSON.stringify({
  ...JSON.parse(POLICY_TEXT), redlines: { commit: 'deny', push: 'deny', publish: 'deny', network: 'ask', credentials: 'ask', fs_outside_repo: 'ask' },
});
const policyCases = [
  ['absent', ABSENT, `${sourceHeading} absent; ${DEFAULTS_LABEL}`],
  ['sparse seed', SEED_POLICY_TEXT, `${sourceHeading} present but defaults-equivalent (the sparse seed); ${DEFAULTS_LABEL}`],
  ['declared', declaredPolicy, sourceHeading],
];

const refusalCases = [
  ['malformed', MALFORMED_POLICY_TEXT, causes.malformedPolicy],
  ['schema-invalid', INVALID_POLICY_TEXT, 'invalid value "maybe"'],
  ['unreadable', ABSENT, causes.directoryFile],
];

const composeExpected = (policy, heading) => {
  const resolved = resolveAutonomy(policy === ABSENT ? undefined : JSON.parse(policy));
  const redlinesText = Object.entries(resolved.redlines).map(([key, setting]) => `${key}:${setting}`).join(WORD_GAP);
  const activitiesText = Object.entries(resolved.activities).map(([activity, setting]) => `${activity}:${setting.autonomy}`).join(WORD_GAP);
  return `${heading}\n\nred-lines — ${redlinesText}\nactivities — ${activitiesText}\n`;
};

describe('spec:grounding/S10 autonomy renders the full resolved policy with its source and refuses broken policies', () => {
  for (const [name, policy, heading] of policyCases) {
    it(name, async (testContext) => {
      const project = buildProject(testContext, { policy });
      const { readAutonomyFacts } = await import('./autonomy-facts.mjs');
      assert.equal(readAutonomyFacts(project.workingDirectory), composeExpected(policy, heading));
    });
  }

  for (const [name, policy, cause] of refusalCases) {
    it(name, async (testContext) => {
      const project = buildProject(testContext, { policy });
      if (policy === ABSENT) mkdirSync(join(project.workingDirectory, AUTONOMY_REL));
      const { readAutonomyFacts } = await import('./autonomy-facts.mjs');
      assertReadStop(() => readAutonomyFacts(project.workingDirectory), [AUTONOMY_REL, cause]);
    });
  }

  it('from a subfolder reads the work tree policy', async (testContext) => {
    const project = buildProject(testContext);
    initializeRepository(project.workingDirectory);
    const workingDirectory = makeSubdirectory(project);
    const answer = await run([AUTONOMY_FLAG], buildContext({ ...project, workingDirectory }));
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.equal(answer.stdout, composeExpected(POLICY_TEXT, sourceHeading));
  });
});
