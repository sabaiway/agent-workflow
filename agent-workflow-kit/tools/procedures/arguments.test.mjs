import { it } from 'node:test';
import assert from 'node:assert/strict';
import { AUTHORING, EXECUTION, MALFORMED_JSON, OVERRIDE, SOLO_REVIEW, SUCCESS, UNKNOWN_FLAG, USAGE_ERROR, buildProject, buildThrowingReadSeams, councilOverride, delegatedOverride, run } from './harness.test.mjs';

const inheritedNames = ['constructor', 'toString'];

const usageCases = [
  ['unknown <activity> → exit 2', ['plan-foo'], /unknown activity "plan-foo"/],
  ['missing <activity> → exit 2', [], /missing <activity>/],
  ['a bare --override <recipe> (no slot) → exit 2', [AUTHORING, OVERRIDE, 'council'], /--override must be <slot>=<value>/],
  ['--override with an unknown slot for the activity → exit 2', [AUTHORING, ...delegatedOverride], /unknown slot "execute" for activity "plan-authoring"/],
  ['--override with a recipe invalid for the slot → exit 2', [AUTHORING, OVERRIDE, 'review=delegated'], /invalid value "delegated" for review slot/],
  ['a duplicate --override for the same slot → exit 2', [EXECUTION, ...councilOverride, OVERRIDE, SOLO_REVIEW], /duplicate override for slot "review"/],
  ['missing override operand', [AUTHORING, OVERRIDE], /--override requires/],
  ['empty override slot', [AUTHORING, OVERRIDE, '=solo'], /--override/],
  ['empty override recipe', [AUTHORING, OVERRIDE, 'review='], /review/],
  ['unknown flag', [AUTHORING, UNKNOWN_FLAG], /unknown flag/],
  ['second positional', [AUTHORING, EXECUTION], /unexpected argument/],
  ...inheritedNames.map((name) => [`inherited activity ${name}`, [name], /unknown activity/]),
  ...inheritedNames.map((name) => [`inherited slot ${name}`, [AUTHORING, OVERRIDE, `${name}=solo`], new RegExp(name)]),
];

for (const [name, commandArguments, message] of usageCases) {
  it(name, async (testContext) => {
    const project = buildProject(testContext);
    project.writeConfig(MALFORMED_JSON);
    const { calls, seams } = buildThrowingReadSeams();
    const answer = await run(commandArguments, { workingDirectory: project.workingDirectory, seams });
    assert.deepEqual(calls, []);
    assert.equal(answer.code, USAGE_ERROR, answer.stderr);
    assert.match(answer.stderr, message);
    assert.equal(answer.stdout, '');
    assert.doesNotMatch(answer.stderr, /unexpected read/);
    const { parseArguments } = await import('./arguments.mjs');
    assert.throws(() => parseArguments(commandArguments), (error) => error instanceof Error && error.exitCode === USAGE_ERROR);
  });
}

it('spec:procedures/S11 — both override forms resolve successfully', async (testContext) => {
  const project = buildProject(testContext);
  for (const commandArguments of [[AUTHORING, OVERRIDE, SOLO_REVIEW], [AUTHORING, `${OVERRIDE}=${SOLO_REVIEW}`]]) {
    const answer = await run(commandArguments, project);
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.match(answer.stdout, /review: solo — from --override/);
  }
});
