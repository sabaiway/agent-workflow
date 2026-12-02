import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { KIT_GROUNDING_TOOL } from '../bridge-sandbox-recipe.mjs';
import {
  AUTONOMY_FLAG, BUDGET_SETTING, CONSTRAINTS_FLAG, EXTRA_FLAG, HELP_ALIAS, HELP_FLAG, LINE_END, OUT_FLAG, PLAN_FLAG,
  RELATIVE_COMMAND, RESERVE_FLAG, RULES_FLAG, USAGE_ERROR, TEXT_ENCODING, assertThrownRefusal, ceilingWording, includesFlag,
  kitRoot, workingDirectoryWording,
} from './harness.test.mjs';

const COMMAND_PREFIX = 'node ';
const MODE_DOCUMENT = 'references/modes/grounding.md';
const flags = [CONSTRAINTS_FLAG, AUTONOMY_FLAG, RULES_FLAG, PLAN_FLAG, EXTRA_FLAG, RESERVE_FLAG, OUT_FLAG, HELP_FLAG, HELP_ALIAS];
const obsoleteWording = /only\s+tighten/iu;

it('spec:grounding/S22 — help and mode document name the command, flags, constraints location and budget ceiling', async () => {
  const { composeHelp } = await import('./help.mjs');
  const { resolveBudget } = await import('./payload/index.mjs');
  assert.equal(KIT_GROUNDING_TOOL, RELATIVE_COMMAND);
  const documents = [composeHelp(), readFileSync(join(kitRoot, MODE_DOCUMENT), TEXT_ENCODING)];
  for (const document of documents) {
    const commandLine = document.split(LINE_END).find((line) => line.includes(COMMAND_PREFIX) && line.includes(KIT_GROUNDING_TOOL));
    assert.ok(commandLine, document);
    for (const flag of flags) assert.ok(includesFlag(document, flag), flag);
    assert.match(document, workingDirectoryWording);
    assert.ok(document.includes(BUDGET_SETTING));
    assert.match(document, ceilingWording);
    assert.doesNotMatch(document, obsoleteWording);
  }
  const resolveCeiling = () => resolveBudget({ [BUDGET_SETTING]: String(Number.MAX_SAFE_INTEGER) }, 0);
  assertThrownRefusal(resolveCeiling, { exitCode: USAGE_ERROR, subjects: [BUDGET_SETTING, ceilingWording] });
  assert.throws(resolveCeiling, (error) => !obsoleteWording.test(error.message));
});
