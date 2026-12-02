import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { constants, readFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import {
  CREATE_ONLY_FLAG, EMPTY, EXTRA_FLAG, EXTRA_PATH, FACT_TEXT, FRESH_KIND, IGNORED_PATH, OUT_FLAG, PERMISSION_CODE, SUCCESS, TEMP_KIND,
  TEXT_ENCODING, assertOutStop, buildContext, buildParityProject, composeCodedError, makeTemporaryDirectory, rewriteOptions, run, writeFixture,
} from '../harness.test.mjs';

const COLLISION_CODE = 'EEXIST';
const WRITE_CAUSE = 'cannot write the destination';
const NO_FOLLOW_CAUSE = 'no-follow';
const TARGET_SUFFIX = '.target';
const RACE_CAUSE = 'lost the create-only race';
const racePattern = /race/iu;
const MULTIBYTE_TEXT = 'caf\u00e9\n';
const writeCases = [
  [FRESH_KIND, { flag: CREATE_ONLY_FLAG }],
  [TEMP_KIND, rewriteOptions],
];

const failureCases = [
  [FRESH_KIND, COLLISION_CODE, RACE_CAUSE],
  [FRESH_KIND, PERMISSION_CODE, PERMISSION_CODE],
  [TEMP_KIND, COLLISION_CODE, COLLISION_CODE],
  [TEMP_KIND, PERMISSION_CODE, PERMISSION_CODE],
];

const composeReport = (shown) =>
  `[grounding] wrote ${Buffer.byteLength(MULTIBYTE_TEXT, TEXT_ENCODING)} bytes to ${shown} — pass it as: agy-review code --facts @${shown}`;

const composeWriteRequest = (testContext, kind) => ({
  destination: { path: join(makeTemporaryDirectory(testContext), EXTRA_PATH), kind },
  shown: EXTRA_PATH,
  text: MULTIBYTE_TEXT,
});

const prepareRun = (testContext, kind) => {
  const project = buildParityProject({ repository: kind === FRESH_KIND }, testContext);
  if (kind === TEMP_KIND) {
    const path = join(project.temporaryDirectory, EXTRA_PATH);
    writeFixture(path, FACT_TEXT);
    return { project, path };
  }
  return { project, path: join(project.workingDirectory, IGNORED_PATH) };
};

describe('spec:grounding/S19 writes are create-only in the work tree and report failures and byte counts', () => {
  for (const [kind, options] of writeCases) {
    it(`${kind} passes the destination, bytes and write options, then reports the typed path`, async (testContext) => {
      const writeRequest = composeWriteRequest(testContext, kind);
      const { writeFacts } = await import('./output.mjs');
      const writes = [];
      const report = writeFacts(writeRequest, (...operands) => writes.push(operands));
      assert.deepEqual(writes, [[writeRequest.destination.path, MULTIBYTE_TEXT, options]]);
      assert.equal(report, composeReport(writeRequest.shown));
    });
    it(`${kind}: a real run writes the payload`, async (testContext) => {
      const { project, path } = prepareRun(testContext, kind);
      const answer = await run([EXTRA_FLAG, MULTIBYTE_TEXT, OUT_FLAG, path], buildContext(project));
      assert.deepEqual(answer, { code: SUCCESS, stdout: composeReport(path), stderr: EMPTY });
      assert.equal(readFileSync(path, TEXT_ENCODING), MULTIBYTE_TEXT);
    });
  }

  for (const [kind, code, cause] of failureCases) {
    it(`${kind}: ${code} reports ${cause}`, async (testContext) => {
      const writeRequest = composeWriteRequest(testContext, kind);
      const { writeFacts } = await import('./output.mjs');
      const write = () => writeFacts(writeRequest, () => { throw composeCodedError(code); });
      assertOutStop(write, [writeRequest.shown, cause]);
      if (cause !== RACE_CAUSE) assert.throws(write, (error) => !racePattern.test(error.message));
    });
  }

  it('temp: a link in the leaf\'s place is a named write failure with its target unchanged', async (testContext) => {
    const writeRequest = composeWriteRequest(testContext, TEMP_KIND);
    const target = `${writeRequest.destination.path}${TARGET_SUFFIX}`;
    writeFixture(target, FACT_TEXT);
    symlinkSync(target, writeRequest.destination.path);
    const { writeFacts } = await import('./output.mjs');
    assertOutStop(() => writeFacts(writeRequest), [writeRequest.shown, WRITE_CAUSE]);
    assert.equal(readFileSync(target, TEXT_ENCODING), FACT_TEXT);
  });

  it('a platform with no no-follow open refuses to rewrite, naming the destination', async () => {
    const { composeRewriteFlag } = await import('./output.mjs');
    assertOutStop(() => composeRewriteFlag(EXTRA_PATH, { ...constants, O_NOFOLLOW: undefined }), [EXTRA_PATH, NO_FOLLOW_CAUSE]);
  });
});
