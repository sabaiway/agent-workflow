import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AUTHORING, EXECUTION, JSON_FLAG, LINE_END, SUCCESS, buildProject, run } from '../harness.test.mjs';
import { READY } from '../../detect-backends.mjs';

describe('procedures CLI — robustness brief render', () => {
  it('S9 keeps human/JSON parity for zero, one and several plans in flight (spec:robustness-literals/S9)', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const readBrief = async () => {
      const human = await run([EXECUTION], { workingDirectory, codex: READY, agy: READY });
      assert.equal(human.code, SUCCESS, human.stderr);
      const lines = JSON.parse((await run([EXECUTION, JSON_FLAG], { workingDirectory, codex: READY, agy: READY })).stdout).robustnessBrief;
      assert.ok(human.stdout.includes(lines.join(LINE_END)));
      return lines;
    };
    assert.match((await readBrief()).join(LINE_END), /--plan <plan-file>.*no plan in flight/s);
    project.addPlan('one.md');
    const { kitToolPaths } = await import('../index.mjs');
    assert.ok((await readBrief()).includes(`  • node ${kitToolPaths.robustnessBrief} --plan docs/plans/one.md`));
    project.addPlan('two.md');
    assert.match((await readBrief()).join(LINE_END), /--plan <plan-file>.*2 plans in flight/s);
    assert.deepEqual(JSON.parse((await run([AUTHORING, JSON_FLAG], { workingDirectory, codex: READY, agy: READY })).stdout).robustnessBrief, []);
  });
});
