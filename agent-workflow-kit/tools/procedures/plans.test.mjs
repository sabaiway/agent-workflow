import { it } from 'node:test';
import assert from 'node:assert/strict';
import { escapeForDisplay, shellQuoteArg } from '../repo-lex.mjs';
import { PLANS_REL, readPlanEntries } from '../plan-files.mjs';
import { DISCOVERY_PREFIX, NO_PLAN_ACTION, PLAN_FLAG, PLAN_PLACEHOLDER, buildProject, composeExpectedCaveats, makePlanEntry, refusedPlanNames } from './harness.test.mjs';

const PLAIN = 'plain.md';
const SPACE = 'with space.md';
const APOSTROPHE = "owner's.md";
const ignoredEntries = [makePlanEntry('queue.md'), makePlanEntry('EXECUTE-example.md'), makePlanEntry('notes.txt'), { name: 'directory.md', isFile: () => false }];
const LISTED = 'listed';
const UNLISTED = 'unlisted';
const cases = [
  ['zero', [], PLAN_PLACEHOLDER, composeExpectedCaveats([], NO_PLAN_ACTION)],
  ...[PLAIN, SPACE, APOSTROPHE].map((name) => [name, [name], shellQuoteArg(`${PLANS_REL}/${name}`), []]),
  ['several (sorted, escaped)', [refusedPlanNames[0], PLAIN, SPACE], PLAN_PLACEHOLDER, composeExpectedCaveats([refusedPlanNames[0], PLAIN, SPACE], NO_PLAN_ACTION)],
];

for (const [name, plans, operand, caveat] of cases) {
  it(`listing and operand: ${name}`, async (testContext) => {
    const { listPlansInFlight, composePlanOperand, composeDiscoveryCaveat, composeRefusedPlanCaveat } = await import('./plans.mjs');
    const project = buildProject(testContext);
    const listing = listPlansInFlight(project.workingDirectory, () => [...plans.map(makePlanEntry), ...ignoredEntries]);
    assert.deepEqual(listing, { state: LISTED, plans: [...plans].sort() });
    assert.equal(composePlanOperand(listing, PLAN_PLACEHOLDER), operand);
    assert.deepEqual(composeDiscoveryCaveat(listing, NO_PLAN_ACTION), caveat);
    assert.deepEqual(composeRefusedPlanCaveat(listing), []);
  });
}

for (const name of refusedPlanNames) {
  it(`refused operand: ${escapeForDisplay(name)}`, async (testContext) => {
    const { listPlansInFlight, composePlanOperand, composeDiscoveryCaveat, composeRefusedPlanCaveat } = await import('./plans.mjs');
    const project = buildProject(testContext);
    const listing = listPlansInFlight(project.workingDirectory, () => [makePlanEntry(name)]);
    assert.deepEqual(listing, { state: LISTED, plans: [name] });
    assert.equal(composePlanOperand(listing, PLAN_PLACEHOLDER), PLAN_PLACEHOLDER);
    const caveat = composeDiscoveryCaveat(listing, NO_PLAN_ACTION);
    assert.deepEqual(composeRefusedPlanCaveat(listing), caveat);
    assert.equal(caveat.length, 1);
    assert.ok(caveat[0].startsWith(DISCOVERY_PREFIX));
    assert.ok(caveat[0].includes(escapeForDisplay(name)));
    assert.ok(caveat[0].includes(PLAN_FLAG));
    assert.ok(!caveat[0].includes(name));
  });
}

it('an absent plans directory is a listed empty set', async (testContext) => {
  const { listPlansInFlight } = await import('./plans.mjs');
  const project = buildProject(testContext);
  assert.deepEqual(listPlansInFlight(project.workingDirectory, readPlanEntries), { state: LISTED, plans: [] });
});

const FAILURE = 'listing refused (EACCES)';
it('an unlisted directory retains the failure, a placeholder and no discovery caveat', async (testContext) => {
  const { listPlansInFlight, composePlanOperand, composeDiscoveryCaveat, composeRefusedPlanCaveat } = await import('./plans.mjs');
  const project = buildProject(testContext);
  const listing = listPlansInFlight(project.workingDirectory, () => { throw new Error(FAILURE); });
  assert.deepEqual(listing, { state: UNLISTED, failure: FAILURE });
  assert.equal(composePlanOperand(listing, PLAN_PLACEHOLDER), PLAN_PLACEHOLDER);
  assert.deepEqual(composeDiscoveryCaveat(listing, NO_PLAN_ACTION), []);
  assert.deepEqual(composeRefusedPlanCaveat(listing), []);
});
