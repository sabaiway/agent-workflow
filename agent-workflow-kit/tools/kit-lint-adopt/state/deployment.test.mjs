import assert from 'node:assert/strict';

import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { FAMILY_FILE } from '../../../references/scripts/family.mjs';
import { KIT_FOLDER } from '../../../references/scripts/shared/index.mjs';
import { OWN_STEP_PATTERN, composeInstallerStep } from '../../../../scripts/testing/agent-steps.mjs';
import {
  createProjectCopies, mirrorDirectory, createModuleTest, DEPLOYED_FILE, assertStop, createFailingRead,
  RULES_TABLE_FILE, refuseAccess, changeDeployment, removeDeployment,
  MISSING_FILE, REGEXP_IGNORE_CASE, UPGRADE_PATTERN, accessErrorPattern, FIRST_INDEX
} from '../project-harness.test.mjs';

const testDeployment = createModuleTest(() => import('./deployment.mjs'));
const PLACED = 'placed';
const ABSENT_POSITION = -1;
const installerStep = composeInstallerStep(join(mirrorDirectory, '..', '..', 'tools'));
const ENFORCEMENT_PATTERN = /enforcement scripts/i;
const PLACING_LEAD_PATTERNS = Object.freeze([/\bupgrade places\b.*\bwhere\b.*\bscripts stand\b.*\bwhere this project has none of them\b/i, ENFORCEMENT_PATTERN]);
const PLACING_PATTERNS = Object.freeze([UPGRADE_PATTERN, ENFORCEMENT_PATTERN, /\bstep on your yes\b/i, OWN_STEP_PATTERN]);

describe('spec:kit-lint-adopt/S23 checks deployment bytes and distinguishes project placement from failed kit reads', () => {
  const copyProject = createProjectCopies({ after });

  it('answers placed for the byte-equal deployed lint family', testDeployment(({ checkLintDeployment }, context) => {
    assert.deepEqual(checkLintDeployment(copyProject(context)), { state: PLACED });
  }));

  for (const [label, relativePath, change, cause] of [
    ['a differing lint file', RULES_TABLE_FILE, changeDeployment, /differs/i],
    ['an absent plugin file', DEPLOYED_FILE, removeDeployment, new RegExp(`${MISSING_FILE}|absent|missing`, REGEXP_IGNORE_CASE)],
  ]) {
    it(`names ${label}, the upgrade, then the agent's installer step whole for a project that has none of the scripts`, testDeployment(({ checkLintDeployment }, context) => {
      const root = copyProject(context);
      const file = join(root, KIT_FOLDER, relativePath);
      change(root);
      const answer = checkLintDeployment(root);
      assertStop(answer, { file, cause });
      const stepPosition = answer.stop.indexOf(installerStep);
      assert.notEqual(stepPosition, ABSENT_POSITION, answer.stop);
      const lead = answer.stop.slice(FIRST_INDEX, stepPosition);
      for (const pattern of PLACING_LEAD_PATTERNS) assert.match(lead, pattern);
      assert.doesNotMatch(answer.stop, OWN_STEP_PATTERN);
    }));
  }

  for (const [relativePath, prepareSeams] of [[RULES_TABLE_FILE, (file) => ({ readFile: createFailingRead({ file }) })], [FAMILY_FILE, () => ({ readLintFamilyPaths: refuseAccess })]]) {
    it(`names the failed read of the kit's ${relativePath} with no placing step`, testDeployment(({ checkLintDeployment }, context) => {
      const root = copyProject(context);
      const file = join(mirrorDirectory, relativePath);
      const seams = prepareSeams(file);
      const answer = checkLintDeployment(root, seams);
      assertStop(answer, { file, cause: accessErrorPattern });
      for (const pattern of PLACING_PATTERNS) assert.doesNotMatch(answer.stop, pattern);
    }));
  }
});
