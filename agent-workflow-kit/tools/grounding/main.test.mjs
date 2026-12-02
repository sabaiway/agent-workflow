import { it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { AGENTS_FILE } from '../../references/scripts/shared/index.mjs';
import { AUTONOMY_REL } from '../autonomy-config.mjs';
import {
  ABSENT, AUTONOMY_FLAG, BUDGET_SETTING, CONSTRAINTS_FLAG, CONTEXT_FIELD, CREATE_ONLY_FLAG, EMPTY, EXTRA_FLAG, EXTRA_PATH,
  FACT_TEXT, HELP_ALIAS, HELP_FLAG, IGNORED_PATH, MALFORMED_POLICY_TEXT, MISSING_CONSTRAINTS_TEXT, MISSING_PATH,
  OUT_FLAG, PLAN_FLAG, PLAN_PATH, RULES_FLAG, STOP, SUCCESS, TEMPORARY_DIRECTORY_FIELD, UNKNOWN_FLAG, UNREADABLE,
  USAGE_ERROR, WORD_GAP, assertFactsStop,
  assertRefusal, buildContext, buildParityProject, buildPathContext, buildProject, causes, extraReference,
  installMarkingGit, linkAlias, rulePaths, run, setBudget, unknownArgumentCause,
} from './harness.test.mjs';

const MISSING_PARENT = 'missing-parent';
const DESTINATION_LEAF = 'output.md';
const GIT_FAILURE = 'fixture git failure';
const GIT_FAILURE_CODE = 3;
const TINY_BUDGET = 1;
const INVALID_BUDGET = 'invalid';
const allArguments = [RULES_FLAG, EXTRA_FLAG, extraReference, PLAN_FLAG, PLAN_PATH, AUTONOMY_FLAG, CONSTRAINTS_FLAG, OUT_FLAG, MISSING_PATH];
const failingLocation = Object.freeze({ code: GIT_FAILURE_CODE, stderr: GIT_FAILURE });

const buildMarkingContext = (testContext, { project, outcome }) => {
  const { markPath, directory } = installMarkingGit(testContext, { project, outcome });
  const writes = [];
  const writeFile = (...operands) => writes.push(operands);
  return { markPath, writes, context: { ...buildPathContext(project, directory), writeFile } };
};

const helpCases = [HELP_FLAG, HELP_ALIAS].flatMap((flag) => [[flag, UNKNOWN_FLAG], [UNKNOWN_FLAG, flag]]);
for (const commandArguments of helpCases) {
  it(`help bypasses all checks: ${commandArguments.join(WORD_GAP)}`, async () => {
    const { composeHelp } = await import('./help.mjs');
    assert.deepEqual(await run(commandArguments), { code: SUCCESS, stdout: composeHelp(), stderr: EMPTY });
  });
}

const earlyFailureCases = [
  ['absent context', () => undefined, [], STOP, CONTEXT_FIELD],
  ['context before usage', (context) => ({ ...context, temporaryDirectory: undefined }), [UNKNOWN_FLAG], STOP, TEMPORARY_DIRECTORY_FIELD],
  ['parser before reads', (context) => context, [UNKNOWN_FLAG], USAGE_ERROR, unknownArgumentCause],
  ['budget before reads', (context) => context, [], USAGE_ERROR, `${BUDGET_SETTING}='${INVALID_BUDGET}' ${causes.notInteger}`],
];
for (const [name, prepareContext, trailingArguments, code, subject] of earlyFailureCases) {
  it(name, async (testContext) => {
    const project = buildProject(testContext, { agents: ABSENT, plan: ABSENT, policy: ABSENT, rules: [] });
    const { markPath, writes, context } = buildMarkingContext(testContext, { project });
    const answer = await run([...allArguments, ...trailingArguments], prepareContext(setBudget(context, INVALID_BUDGET)));
    assertRefusal(answer, { code, subjects: [subject] });
    assert.equal(existsSync(markPath), false);
    assert.equal(existsSync(join(project.workingDirectory, MISSING_PATH)), false);
    assert.deepEqual(writes, []);
  });
}

const sourceFailureCases = [
  ['constraints before autonomy', { agents: ABSENT, policy: MALFORMED_POLICY_TEXT, plan: ABSENT, rules: [] }, false, AGENTS_FILE, UNREADABLE],
  ['autonomy before plan', { policy: MALFORMED_POLICY_TEXT, plan: ABSENT, rules: [] }, false, AUTONOMY_REL, causes.malformedPolicy],
  ['plan before extra', { plan: ABSENT, rules: [] }, false, PLAN_PATH, UNREADABLE],
  ['extra before rules', { rules: [] }, false, EXTRA_FLAG, EXTRA_PATH],
  ['rules before slices', { agents: MISSING_CONSTRAINTS_TEXT, rules: [] }, true, rulePaths[0], causes.notRegular],
  ['slices before rules budget', { agents: MISSING_CONSTRAINTS_TEXT }, true, AGENTS_FILE, causes.notFound],
  ['rules budget before out', {}, true, rulePaths[0], causes.rulesOverBudget],
];
for (const [name, overrides, extraPresent, subject, cause] of sourceFailureCases) {
  it(name, async (testContext) => {
    const project = buildProject(testContext, overrides);
    if (extraPresent) project.write(EXTRA_PATH, FACT_TEXT);
    if (overrides.rules?.length === 0) mkdirSync(join(project.workingDirectory, rulePaths[0]), { recursive: true });
    const outputPath = join(MISSING_PARENT, DESTINATION_LEAF);
    const commandArguments = [...allArguments.slice(0, -1), outputPath];
    const answer = await run(commandArguments, setBudget(buildContext(project), TINY_BUDGET));
    assertFactsStop(answer, [subject, cause]);
  });
}

it('when every location-using source is requested the location STOP names autonomy first', async (testContext) => {
  const project = buildProject(testContext);
  const { context, markPath, writes } = buildMarkingContext(testContext, { project, outcome: failingLocation });
  const answer = await run(allArguments, context);
  assertFactsStop(answer, [`${AUTONOMY_FLAG} ${causes.unresolvedProject}`, GIT_FAILURE]);
  assert.equal(existsSync(markPath), true);
  assert.deepEqual(writes, []);
});

const outputFailureCases = [
  ['leaf before location', DESTINATION_LEAF, (project) => mkdirSync(join(project.workingDirectory, DESTINATION_LEAF)), causes.nonRegularDestination, false],
  ['parent before location', join(MISSING_PARENT, DESTINATION_LEAF), () => undefined, causes.missingParent, false],
  ['location after leaf and parent', DESTINATION_LEAF, () => undefined, causes.unresolvedProject, true],
];
for (const [name, destination, prepare, cause, locationProbed] of outputFailureCases) {
  it(name, async (testContext) => {
    const project = buildProject(testContext);
    prepare(project);
    const { context, markPath, writes } = buildMarkingContext(testContext, { project, outcome: failingLocation });
    const answer = await run([EXTRA_FLAG, FACT_TEXT, OUT_FLAG, destination], context);
    assertFactsStop(answer, [OUT_FLAG, cause]);
    assert.equal(existsSync(markPath), locationProbed);
    assert.deepEqual(writes, []);
  });
}

it('the write seam receives the proven canonical destination, facts and exclusive flag', async (testContext) => {
  const project = buildParityProject({ repository: true }, testContext);
  const provenPath = join(project.workingDirectory, IGNORED_PATH);
  const alias = linkAlias(project, dirname(provenPath));
  const destination = join(alias, basename(provenPath));
  const writes = [];
  const answer = await run([EXTRA_FLAG, FACT_TEXT, OUT_FLAG, destination], {
    ...buildContext(project), writeFile: (...operands) => writes.push(operands),
  });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  assert.deepEqual(writes, [[provenPath, FACT_TEXT, { flag: CREATE_ONLY_FLAG }]]);
  assert.equal(existsSync(provenPath), false);
  assert.ok(answer.stdout.includes(destination), answer.stdout);
});
