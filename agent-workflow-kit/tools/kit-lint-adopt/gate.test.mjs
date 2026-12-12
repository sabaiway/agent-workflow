import assert from 'node:assert/strict';
import { it } from 'node:test';
import { createModuleTest, quoteShellArgument } from './project-harness.test.mjs';
import { modeCases, gateBody, composeExpectedBody } from './spawn-harness.test.mjs';

const testGate = createModuleTest(() => import('./gate.mjs'));
it('exports the gate body', testGate(({ KIT_LINT_BODY: kitLintBody }) => {
  assert.equal(kitLintBody, gateBody);
}));
for (const { mode, arguments: modeArguments, suppressionsPath } of modeCases) {
  it(`composes the exact ${mode} lint body`, testGate(({ composeLintBody }) => {
    const body = composeLintBody({ mode, suppressionsPath: quoteShellArgument(suppressionsPath), arguments: modeArguments });
    assert.equal(body, composeExpectedBody({ suppressionsPath, arguments: modeArguments }));
  }));
}
