import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTEXT_FIELD, EMPTY, ENVIRONMENT_FIELD, STOP, SUBDIRECTORY, TEMPORARY_DIRECTORY_FIELD, WRONG_TYPE_NUMBER, buildContext, makeTemporaryDirectory,
} from './harness.test.mjs';

const WORKING_DIRECTORY_FIELD = 'workingDirectory';
const IGNORE_CASE = 'i';
const WRONG_TEXT = 'invalid';
const directoryFields = [WORKING_DIRECTORY_FIELD, TEMPORARY_DIRECTORY_FIELD];
const omitField = (context, field) => Object.fromEntries(Object.entries(context).filter(([name]) => name !== field));

const refusedCases = [
  ['absent context', () => undefined, CONTEXT_FIELD],
  ['null context', () => null, CONTEXT_FIELD],
  ['string context', () => WRONG_TEXT, CONTEXT_FIELD],
  ['number context', () => WRONG_TYPE_NUMBER, CONTEXT_FIELD],
  ['array context', () => [], CONTEXT_FIELD],
  ...directoryFields.flatMap((field) => [
    [`missing ${field}`, (context) => omitField(context, field), field],
    [`empty ${field}`, (context) => ({ ...context, [field]: EMPTY }), field],
    [`number ${field}`, (context) => ({ ...context, [field]: WRONG_TYPE_NUMBER }), field],
    [`array ${field}`, (context) => ({ ...context, [field]: [] }), field],
    [`object ${field}`, (context) => ({ ...context, [field]: {} }), field],
    [`null ${field}`, (context) => ({ ...context, [field]: null }), field],
  ]),
  ['relative workingDirectory', (context) => ({ ...context, workingDirectory: SUBDIRECTORY }), WORKING_DIRECTORY_FIELD],
  ['missing environment', (context) => omitField(context, ENVIRONMENT_FIELD), ENVIRONMENT_FIELD],
  ['null environment', (context) => ({ ...context, environment: null }), ENVIRONMENT_FIELD],
  ['array environment', (context) => ({ ...context, environment: [] }), ENVIRONMENT_FIELD],
  ['string environment', (context) => ({ ...context, environment: WRONG_TEXT }), ENVIRONMENT_FIELD],
  ['number environment', (context) => ({ ...context, environment: WRONG_TYPE_NUMBER }), ENVIRONMENT_FIELD],
  ['non-string environment entry', (context) => ({ ...context, environment: { TMPDIR: WRONG_TYPE_NUMBER } }), ENVIRONMENT_FIELD],
];

const acceptedCases = [
  ['empty environment', { environment: {} }],
  ['empty string entry', { environment: { TMPDIR: EMPTY } }],
  ['relative temporaryDirectory', { temporaryDirectory: SUBDIRECTORY }],
];

describe('spec:grounding/S3 — context is checked once at the boundary', () => {
  for (const [name, prepare, field] of refusedCases) {
    it(name, async (testContext) => {
      const { assertContext } = await import('./context.mjs');
      const directory = makeTemporaryDirectory(testContext);
      const context = buildContext({ workingDirectory: directory, temporaryDirectory: directory });
      assert.throws(() => assertContext(prepare(context)), { exitCode: STOP, message: new RegExp(field, IGNORE_CASE) });
    });
  }
  for (const [name, overrides] of acceptedCases) {
    it(name, async (testContext) => {
      const { assertContext } = await import('./context.mjs');
      const directory = makeTemporaryDirectory(testContext);
      const context = buildContext({ workingDirectory: directory, temporaryDirectory: directory });
      assert.equal(assertContext({ ...context, ...overrides }), undefined);
    });
  }
});
