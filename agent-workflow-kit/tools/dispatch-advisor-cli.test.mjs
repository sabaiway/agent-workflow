import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { writeFixtureText } from '../references/scripts/test-support/index.mjs';
import { LINE_FEED } from '../../scripts/testing/process-text/index.mjs';
import { NO_PERMISSIONS, makeTemporaryDirectory } from '../../scripts/testing/repository-builders/index.mjs';
import { AGENTS_DIR } from './cheap-agents.mjs';
import { main } from './dispatch.mjs';
import { STEP_CLASSES } from './dispatch-record.mjs';
import { REPOSITORY_CONTRACT_DESTINATION, makeDispatchContract, writeDispatchContract } from './dispatch.test/dispatch-files.test.mjs';
import {
  EMPTY_LIST, FORM_OK_PATTERN, REFUSAL_EXIT, STEP_CLASS, TRIAGE_CLASS, UNBORN_SHAPE, USAGE_EXIT, assertSuccess,
  freezeFixture, loadDispatchWorkspace, makeCheckpointFixture, makeLiteralPattern, makeOutsideWorkspace,
  makeUnknownArgumentRefusal, runDispatchWithInjections, storeOverridePaths, assertExitReasons, copyTemplateWorkspace,
  overrideStore,
} from './dispatch.test/harness.test.mjs';
import { EXTRACTION_CLASS, MALFORMED_LEDGER_LINE } from './dispatch.test/ledger-records.test.mjs';
import { CHECK_VERB, STEP_CLASS_FLAG, UNKNOWN_FLAG, UNKNOWN_FLAG_OPERAND, HELP_ARGUMENTS } from './dispatch.test/verb-drivers.test.mjs';
import { RECURSIVE, makeCodedError } from './ensure.test/harness.test.mjs';

const ADVISE_VERB = 'advise';
const adviseHelp = makeLiteralPattern(`dispatch.mjs ${ADVISE_VERB} ${STEP_CLASS_FLAG}`);
const UNKNOWN_CLASS = 'not-a-class';
const MECHANICAL_SWEEP = 'mechanical-sweep';
const GATE_TRIAGE = 'gate-triage';
const REVIEW_LENS = 'review-lens';
const VEHICLE_EXTENSION = '.md';
const VEHICLE_TEXT = '# a vehicle\n';
const NESTED_DIRECTORY = 'nested';
const DEEP_DIRECTORY = 'deep';
const DIRECTORY_MODE = 0o755;
const NO_DEADLINE = 0;
const VERDICT_LINE = 0;
const ROOT_ERROR_MESSAGE = 'git exploded';
const ROOT_ERROR_CODE = 'EIO';

const ADVISOR_HEADING = 'dispatch advisor';
const EXTRACTION_HEADING = `${ADVISOR_HEADING} — step class: ${EXTRACTION_CLASS}`;
const ADVICE_PREFIX = 'advice: ';
const READY = '(ready)';
const UNAVAILABLE = '(unavailable — not placed';
const UNANCHORED = '(unknown — the repository root was not resolved';
const PROBE_ERROR = '(unknown — the repository root resolved, but';
const sweepReady = makeLiteralPattern(`${ADVICE_PREFIX}${MECHANICAL_SWEEP} ${READY}`);
const sweepUnavailable = makeLiteralPattern(`${ADVICE_PREFIX}${MECHANICAL_SWEEP} ${UNAVAILABLE}`);
const sweepUnanchored = makeLiteralPattern(`${ADVICE_PREFIX}${MECHANICAL_SWEEP} ${UNANCHORED}`);
const sweepProbeError = makeLiteralPattern(`${ADVICE_PREFIX}${MECHANICAL_SWEEP} ${PROBE_ERROR}`);
const triageUnanchored = makeLiteralPattern(`${ADVICE_PREFIX}${GATE_TRIAGE} ${UNANCHORED}`);
const CODE_ADVICE = /advice: codex-exec \(/u;
const SOLO_FALLBACK = /fallback: solo \(this orchestrator\)/u;
const HISTORY_ABSENT = /history: no recorded history/u;
const HISTORY_UNAVAILABLE = /history: unavailable — /u;
const STORE_REFUSAL = /AW_DELEGATION_STORE must/u;
const NOTE_LINE = /note: /u;
const INVALID_FORM = /^dispatch check: FORM VIOLATION — /u;
const DEADLINE_FIELD = /deadlineS/u;
const DIVERGENCE = 'divergence:';
const vehicleDivergence = makeLiteralPattern(
  `${DIVERGENCE} the contract selected "${REVIEW_LENS}" (requested "${MECHANICAL_SWEEP}")`,
);
const CODE_RECOMMENDATION = /the advisor advises "codex-exec"/u;
const unknownOption = makeUnknownArgumentRefusal(UNKNOWN_FLAG);

const ADVISOR_NONCE = 'p3-advise';
const ADVISOR_VEHICLE = Object.freeze({ requested: MECHANICAL_SWEEP, selected: MECHANICAL_SWEEP });
const ADVISOR_DIVERGENCE = Object.freeze({ ...ADVISOR_VEHICLE, selected: REVIEW_LENS });
const ADVISOR_FIELDS = Object.freeze({
  stepClass: EXTRACTION_CLASS, vehicle: ADVISOR_VEHICLE, scope: 'inventory the record fields', inputs: 'the plan section',
  acceptance: 'the named tests are green', returnShape: 'a report', producerContract: 'the orchestrator records the observation',
});
const advisorContract = freezeFixture(makeDispatchContract({ nonce: ADVISOR_NONCE, fields: ADVISOR_FIELDS }));
const invalidContract = Object.freeze({ ...advisorContract, deadlineS: NO_DEADLINE });
const divergedContract = Object.freeze({ ...advisorContract, stepClass: STEP_CLASS, vehicle: ADVISOR_DIVERGENCE });

const placeAgent = (root, name) =>
  writeFixtureText(root, { relativePath: join(AGENTS_DIR, name + VEHICLE_EXTENSION), text: VEHICLE_TEXT });

const makeAdviceArguments = (stepClass) => [ADVISE_VERB, STEP_CLASS_FLAG, stepClass];
const advise = (workspace, { stepClass = EXTRACTION_CLASS, ...injections } = {}) =>
  runDispatchWithInjections(workspace, { argumentsList: makeAdviceArguments(stepClass), ...injections });

const makeCheckArguments = (workspace, contract) => {
  writeDispatchContract(workspace, { contract, destination: REPOSITORY_CONTRACT_DESTINATION });
  return [CHECK_VERB, REPOSITORY_CONTRACT_DESTINATION.relativePath];
};

const checkContract = async (workspace, contract = advisorContract) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  return runDispatchVerb(workspace, makeCheckArguments(workspace, contract));
};

const readFirstLine = (text) => text.split(LINE_FEED)[VERDICT_LINE];
const assertSameVerdict = (candidate, baseline) => {
  assert.equal(candidate.code, baseline.code, candidate.stderr);
  assert.equal(readFirstLine(candidate.stdout), readFirstLine(baseline.stdout));
};

const makeRefusedStoreWorkspace = (workspace, makeOverride) => overrideStore(workspace, makeOverride(workspace.root));

const assertMissingHistory = (stdout) => {
  assert.match(stdout, HISTORY_UNAVAILABLE);
  assert.match(stdout, CODE_ADVICE);
};

it('advise with no store to resolve still renders the recommendation', (context) => {
  const outcome = assertSuccess(advise(makeOutsideWorkspace(context), { stepClass: STEP_CLASS }));
  assertMissingHistory(outcome.stdout);
});

it('outside a work tree the agent lane is UNKNOWN, even with a vehicle file sitting right there', (context) => {
  const outside = makeOutsideWorkspace(context);
  placeAgent(outside.root, GATE_TRIAGE);
  const outcome = assertSuccess(advise(outside, { stepClass: TRIAGE_CLASS }));
  assert.match(outcome.stdout, triageUnanchored);
  assert.ok(!outcome.stdout.includes(READY));
  assert.match(outcome.stdout, SOLO_FALLBACK);
  assert.match(outcome.stdout, HISTORY_UNAVAILABLE);
});

it('the HELP surface lists advise', () => {
  const outcome = assertSuccess(main(HELP_ARGUMENTS));
  assert.match(outcome.stdout, adviseHelp);
});

const verifyAdviceBlock = (workspace) => {
  placeAgent(workspace.root, MECHANICAL_SWEEP);
  const outcome = assertSuccess(advise(workspace));
  assert.equal(readFirstLine(outcome.stdout), EXTRACTION_HEADING);
  assert.match(outcome.stdout, sweepReady);
  assert.match(outcome.stdout, SOLO_FALLBACK);
  assert.match(outcome.stdout, HISTORY_ABSENT);
  assert.match(outcome.stdout, NOTE_LINE);
};

const usageRows = freezeFixture([
  { name: 'advise on an unknown step class names the closed class set', operands: [STEP_CLASS_FLAG, UNKNOWN_CLASS],
    reasons: STEP_CLASSES.map((stepClass) => makeLiteralPattern(stepClass)) },
  { name: 'advise with no --step-class is usage', operands: EMPTY_LIST, reasons: EMPTY_LIST },
  { name: 'advise names an unknown flag', operands: [STEP_CLASS_FLAG, STEP_CLASS, UNKNOWN_FLAG, UNKNOWN_FLAG_OPERAND],
    reasons: [unknownOption] },
]);

const verifyAdviceUsage = async (workspace, { operands, reasons }) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  const outcome = runDispatchVerb(workspace, [ADVISE_VERB, ...operands]);
  assertExitReasons(outcome, { code: USAGE_EXIT, reasons });
};

const verifyAbsentLedger = (workspace) => {
  const outcome = assertSuccess(advise(workspace, { stepClass: STEP_CLASS }));
  assert.match(outcome.stdout, HISTORY_ABSENT);
};

const verifyRefusedAdviceStore = (workspace, makeOverride) => {
  const outcome = assertSuccess(advise(makeRefusedStoreWorkspace(workspace, makeOverride), { stepClass: STEP_CLASS }));
  assertMissingHistory(outcome.stdout);
  assert.match(outcome.stdout, STORE_REFUSAL);
};

const verifyAnchoredVehicle = (workspace) => {
  placeAgent(workspace.root, MECHANICAL_SWEEP);
  const nested = join(workspace.root, NESTED_DIRECTORY, DEEP_DIRECTORY);
  mkdirSync(nested, RECURSIVE);
  const outcome = assertSuccess(advise(workspace, { cwd: nested }));
  assert.match(outcome.stdout, sweepReady);
};

const verifyShadowVehicle = (workspace) => {
  const nested = join(workspace.root, NESTED_DIRECTORY);
  placeAgent(nested, MECHANICAL_SWEEP);
  const outcome = assertSuccess(advise(workspace, { cwd: nested }));
  assert.match(outcome.stdout, sweepUnavailable);
};

const verifyUnresolvedAnchor = (workspace, context) => {
  placeAgent(workspace.root, MECHANICAL_SWEEP);
  const anchored = assertSuccess(advise(workspace));
  const blind = advise(workspace, { cwd: makeTemporaryDirectory(context) });
  assert.equal(blind.code, anchored.code, blind.stderr);
  assert.match(anchored.stdout, sweepReady);
  assert.match(blind.stdout, sweepUnanchored);
};

const throwRootProbeError = () => { throw makeCodedError(ROOT_ERROR_CODE, ROOT_ERROR_MESSAGE); };

const verifyThrowingAnchor = async (workspace) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  placeAgent(workspace.root, MECHANICAL_SWEEP);
  const anchoredAdvice = assertSuccess(advise(workspace));
  const raised = advise(workspace, { repoRoot: throwRootProbeError });
  assertSameVerdict(raised, anchoredAdvice);
  assert.match(raised.stdout, sweepUnanchored);

  const argumentsList = makeCheckArguments(workspace, advisorContract);
  const anchoredCheck = assertSuccess(runDispatchVerb(workspace, argumentsList));
  const checkRaised = runDispatchWithInjections(workspace, { argumentsList, repoRoot: throwRootProbeError });
  assertSameVerdict(checkRaised, anchoredCheck);
};

const verifyUnreadableVehicleDirectory = (workspace) => {
  const directory = join(workspace.root, AGENTS_DIR);
  mkdirSync(directory, RECURSIVE);
  chmodSync(directory, NO_PERMISSIONS);
  try {
    const outcome = assertSuccess(advise(workspace));
    assert.match(outcome.stdout, sweepProbeError);
  } finally {
    chmodSync(directory, DIRECTORY_MODE);
  }
};

const verifyValidForm = async (workspace) => {
  placeAgent(workspace.root, MECHANICAL_SWEEP);
  const outcome = assertSuccess(await checkContract(workspace));
  assert.match(readFirstLine(outcome.stdout), FORM_OK_PATTERN);
  assert.ok(outcome.stdout.includes(EXTRACTION_HEADING));
  assert.match(outcome.stdout, sweepReady);
};

const verifyInvalidForm = async (workspace) => {
  const outcome = await checkContract(workspace, invalidContract);
  assert.equal(outcome.code, REFUSAL_EXIT);
  assert.match(readFirstLine(outcome.stdout), INVALID_FORM);
  assert.match(outcome.stdout, DEADLINE_FIELD);
  assert.ok(!outcome.stdout.includes(ADVISOR_HEADING));
};

const verifyVehicleDoesNotGate = async (present, absent) => {
  placeAgent(present.root, MECHANICAL_SWEEP);
  const ready = assertSuccess(await checkContract(present));
  const missing = await checkContract(absent);
  assertSameVerdict(missing, ready);
  assert.match(ready.stdout, sweepReady);
  assert.match(missing.stdout, sweepUnavailable);
};

const verifyDivergence = async (workspace) => {
  placeAgent(workspace.root, MECHANICAL_SWEEP);
  const diverged = assertSuccess(await checkContract(workspace, divergedContract));
  assert.match(diverged.stdout, vehicleDivergence);
  assert.match(diverged.stdout, CODE_RECOMMENDATION);
  const agreed = assertSuccess(await checkContract(workspace));
  assert.ok(!agreed.stdout.includes(DIVERGENCE));
};

const verifyRefusedCheckStore = async (workspace, makeOverride) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  placeAgent(workspace.root, MECHANICAL_SWEEP);
  const argumentsList = makeCheckArguments(workspace, advisorContract);
  const checkWithUsableStore = assertSuccess(runDispatchVerb(workspace, argumentsList));
  const refused = runDispatchVerb(makeRefusedStoreWorkspace(workspace, makeOverride), argumentsList);
  assertSameVerdict(refused, checkWithUsableStore);
  assert.match(refused.stdout, HISTORY_UNAVAILABLE);
};

const verifyUnreadableLedger = async (workspace) => {
  placeAgent(workspace.root, MECHANICAL_SWEEP);
  writeFileSync(workspace.storePath, MALFORMED_LEDGER_LINE);
  const outcome = assertSuccess(await checkContract(workspace));
  assert.match(readFirstLine(outcome.stdout), FORM_OK_PATTERN);
  assert.match(outcome.stdout, HISTORY_UNAVAILABLE);
};

const refusedOverrides = freezeFixture([
  { description: 'a relative store override', makeOverride: storeOverridePaths.makeRelativePath },
  { description: 'a store override ending with a separator', makeOverride: storeOverridePaths.makePathWithTrailingSeparator },
]);
const adviceRows = freezeFixture([
  { name: 'advise on a legal step class prints the block', verify: verifyAdviceBlock },
  ...usageRows.map((row) => ({ name: row.name, verify: (workspace) => verifyAdviceUsage(workspace, row) })),
  { name: 'advise with an absent ledger file still exits successfully', verify: verifyAbsentLedger },
  ...refusedOverrides.map(({ description, makeOverride }) => ({
    name: `advise relays the refusal for ${description}`,
    verify: (workspace) => verifyRefusedAdviceStore(workspace, makeOverride),
  })),
  { name: 'a nested caller finds the vehicle at the repository root', verify: verifyAnchoredVehicle },
  { name: 'a nested shadow vehicle is unavailable', verify: verifyShadowVehicle },
  { name: 'a git probe without an answer renders unknown without affecting exit', verify: verifyUnresolvedAnchor },
  { name: 'a throwing root probe preserves advice and check verdicts', verify: verifyThrowingAnchor },
  { name: 'an unreadable anchored vehicle directory reports a probe error', verify: verifyUnreadableVehicleDirectory },
]);

const checkRows = freezeFixture([
  { name: 'a valid form prints the advisory footer after its verdict', verify: verifyValidForm },
  { name: 'an invalid form names the violated field and omits the footer', verify: verifyInvalidForm },
  { name: 'the footer names requested and selected vehicles when they diverge', verify: verifyDivergence },
  ...refusedOverrides.map(({ description, makeOverride }) => ({
    name: `${description} does not alter the check verdict`,
    verify: (workspace) => verifyRefusedCheckStore(workspace, makeOverride),
  })),
  { name: 'an unreadable ledger degrades only the check footer', verify: verifyUnreadableLedger },
]);

it('advise and check in an unborn work tree', async (context) => {
  const { template, checkCopy } = await makeCheckpointFixture(context, UNBORN_SHAPE);
  for (const { name, verify } of [...adviceRows, ...checkRows]) await checkCopy(name, verify);
  await checkCopy('vehicle availability leaves the check verdict identical', async (present, caseContext) => {
    await verifyVehicleDoesNotGate(present, await copyTemplateWorkspace(caseContext, template));
  });
});
