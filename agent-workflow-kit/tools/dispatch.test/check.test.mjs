import assert from 'node:assert/strict';
import { join } from 'node:path';
import { it } from 'node:test';
import { writeFixtureText } from '../../references/scripts/test-support/index.mjs';
import { LINE_FEED } from '../../../scripts/testing/process-text/index.mjs';
import { makeTemporaryDirectory } from '../../../scripts/testing/repository-builders/index.mjs';
import { DISPATCH_CONTRACT } from '../dispatch.mjs';
import {
  CONTRACT_FENCE, CONTRACT_FILENAME, CONTRACT_NONCE, CONTRACT_VEHICLE, FIRST_ATTEMPT, MISSING_CONTRACT_FILENAME,
  RETRY_CAP, makeDispatchContract, renderContractBody, renderDispatchContract,
} from './dispatch-files.test.mjs';
import {
  EMPTY_LIST, FORM_OK_PATTERN, REFUSAL_EXIT, STEP_CLASS, USAGE_EXIT, freezeFixture, loadDispatchWorkspace,
  makeFormViolationPattern, makeLiteralPattern, makePlainDirectory, makeReadRefusal, makeUnknownArgumentRefusal,
  assertExitReasons, assertSuccess,
} from './harness.test.mjs';
import { CHECK_VERB } from './verb-drivers.test.mjs';

const EXTRA_FILENAME = 'extra.md';
const fileAndArgumentRefusals = freezeFixture([
  {
    name: 'unreadable file', operands: [MISSING_CONTRACT_FILENAME], code: REFUSAL_EXIT,
    reason: makeReadRefusal(MISSING_CONTRACT_FILENAME),
  },
  { name: 'missing operand', operands: EMPTY_LIST, code: USAGE_EXIT, reason: /check needs a dispatch file/u },
  {
    name: 'extra operand', operands: [CONTRACT_FILENAME, EXTRA_FILENAME], code: USAGE_EXIT,
    reason: makeUnknownArgumentRefusal(EXTRA_FILENAME),
  },
]);
const invalidHeaders = freezeFixture([
  { field: 'deadlineS', fields: { deadlineS: 0 } },
  { field: 'retry', fields: { retry: { cap: 1, index: 2 } } },
  { field: 'vehicle', fields: { vehicle: { requested: CONTRACT_VEHICLE } } },
  { field: 'schema', fields: { schema: 2 } },
]);
const NO_CONTRACT = '# no contract here\n';
const NON_JSON = 'not json';
const nonceEcho = makeLiteralPattern(`nonce "${CONTRACT_NONCE}"`);
const stepClassEcho = makeLiteralPattern(`step class "${STEP_CLASS}"`);
const retryEcho = makeLiteralPattern(`retry ${FIRST_ATTEMPT}/${RETRY_CAP}`);
const FORM_LIMIT_MESSAGE = 'the form-only limit rides the success line';

const renderHeader = (fields) => renderDispatchContract(makeDispatchContract({ nonce: CONTRACT_NONCE, fields }));
const validHeader = renderHeader();
const malformedBlocks = freezeFixture([
  { filename: 'none.md', text: NO_CONTRACT, reason: makeLiteralPattern(`no top-level ${CONTRACT_FENCE} block`) },
  { filename: 'twice.md', text: validHeader + LINE_FEED + validHeader, reason: makeLiteralPattern(`2 ${CONTRACT_FENCE} blocks`) },
  { filename: 'junk.md', text: renderContractBody(NON_JSON), reason: /not valid JSON/u },
]);

const assertFormRefused = (outcome, reason) => {
  assert.equal(outcome.code, REFUSAL_EXIT, outcome.stderr);
  assert.match(outcome.stdout, reason);
};

it('a well-formed header exits 0 and echoes the identity it read', async (context) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  const workspace = makePlainDirectory(context);
  writeFixtureText(workspace.root, { relativePath: CONTRACT_FILENAME, text: validHeader });
  const outcome = assertSuccess(runDispatchVerb(workspace, [CHECK_VERB, CONTRACT_FILENAME]));
  assert.match(outcome.stdout, FORM_OK_PATTERN);
  assert.match(outcome.stdout, nonceEcho);
  assert.match(outcome.stdout, stepClassEcho);
  assert.match(outcome.stdout, retryEcho);
  assert.ok(outcome.stdout.includes(DISPATCH_CONTRACT), FORM_LIMIT_MESSAGE);
});

for (const { field, fields } of invalidHeaders) {
  const reason = makeFormViolationPattern(field);
  it(`a bad ${field} exits 1 naming the field`, async (context) => {
    const { runDispatchVerb } = await loadDispatchWorkspace();
    const workspace = makePlainDirectory(context);
    writeFixtureText(workspace.root, { relativePath: CONTRACT_FILENAME, text: renderHeader(fields) });
    assertFormRefused(runDispatchVerb(workspace, [CHECK_VERB, CONTRACT_FILENAME]), reason);
  });
}

it('an absent block, a duplicated block, and a non-JSON body each refuse by name', async (context) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  const workspace = makePlainDirectory(context);
  for (const { filename, text, reason } of malformedBlocks) {
    writeFixtureText(workspace.root, { relativePath: filename, text });
    assertFormRefused(runDispatchVerb(workspace, [CHECK_VERB, filename]), reason);
  }
});

for (const { name, operands, code, reason } of fileAndArgumentRefusals) {
  it(`check refuses a file or operand error by name: ${name}`, async (context) => {
    const { runDispatchVerb } = await loadDispatchWorkspace();
    const outcome = runDispatchVerb(makePlainDirectory(context), [CHECK_VERB, ...operands]);
    assertExitReasons(outcome, { code, reasons: [reason] });
  });
}

it('an absolute dispatch path is read as given', async (context) => {
  const { runDispatchVerb } = await loadDispatchWorkspace();
  const workspace = makePlainDirectory(context);
  const directory = makeTemporaryDirectory(context);
  const path = join(directory, CONTRACT_FILENAME);
  writeFixtureText(directory, { relativePath: CONTRACT_FILENAME, text: validHeader });
  assertSuccess(runDispatchVerb(workspace, [CHECK_VERB, path]));
});
