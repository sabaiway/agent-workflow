// Contract: docs/ai/specs/kit/install/init-project/apply-route.md, the route of an agent's step.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AGENT_STEP_OPENING, LOST_RECORD_STEP, OWN_STEP_OPENING } from '../../../scripts/testing/agent-steps.mjs';

const INSTALLER_CASES = Object.freeze([
  ["copies the kit's own installer, its path quoted for the shell, never an unquoted path or the project's copy as the source",
    "/home/o'brien kit/agent-workflow-kit/tools",
    "the agent's step on your yes — copy '/home/o'\\''brien kit/agent-workflow-kit/references/scripts/git-hooks/install-git-hooks.mjs'"
      + ' to scripts/agent-workflow/git-hooks/install-git-hooks.mjs, then run /agent-workflow-kit upgrade,'
      + " which places every other kit script in scripts/agent-workflow/; your yes accepts the kit's enforcement scripts in this project"],
  ['names a tools path that holds a tab and gives no copy command, whose source a report would print escaped, naming another file',
    '/home/kit\tfolder/agent-workflow-kit/tools',
    'the kit\'s tools path "/home/kit\\tfolder/agent-workflow-kit/tools" carries a character a report prints escaped'
      + ' — a command or a hook line copied from it would not name the file'],
  ['names a tools path holding a line feed on one line, never a message broken into lines, one of which reads as a command',
    '/home/kit\nnode --version\nfolder/agent-workflow-kit/tools',
    'the kit\'s tools path "/home/kit\\nnode --version\\nfolder/agent-workflow-kit/tools" carries a character a report prints escaped'
      + ' — a command or a hook line copied from it would not name the file'],
]);

const loadDoor = () => import('./index.mjs');

describe("spec:init-project/S83 the module agent-step: the two openings, the installer step over a tools path with a space and an apostrophe and the lost record's step, each written out whole", () => {
  it('opens a user step and an agent step each with its own words, never one with the words of the other', async () => {
    const door = await loadDoor();
    assert.deepEqual({ OWN_STEP: door.OWN_STEP, AGENT_STEP: door.AGENT_STEP }, { OWN_STEP: OWN_STEP_OPENING, AGENT_STEP: AGENT_STEP_OPENING });
  });

  for (const [label, directory, expected] of INSTALLER_CASES) {
    it(label, async () => {
      const { composeInstallerStep } = await loadDoor();
      assert.equal(composeInstallerStep(directory), expected);
    });
  }

  it('restores the suppressions file or removes the record, never the two files the other way round', async () => {
    const door = await loadDoor();
    assert.equal(door.LOST_RECORD_STEP, LOST_RECORD_STEP);
  });
});
