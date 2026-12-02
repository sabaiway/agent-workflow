import { isAbsolute } from 'node:path';
import { fail } from '../../references/scripts/shared/index.mjs';
import { STOP } from './failures.mjs';

const OBJECT_KIND = 'object';
const STRING_KIND = 'string';
const CONTEXT_CAUSE = 'missing or invalid context';
const WORKING_DIRECTORY_CAUSE = 'invalid context.workingDirectory: expected an absolute path';
const TEMPORARY_DIRECTORY_CAUSE = 'invalid context.temporaryDirectory: expected a non-empty string';
const ENVIRONMENT_CAUSE = 'invalid context.environment: expected a record of string entries';
const isRecord = (candidate) => candidate != null && typeof candidate === OBJECT_KIND && !Array.isArray(candidate);
export const isNonemptyString = (candidate) => typeof candidate === STRING_KIND && candidate.length > 0;

export const assertContext = (context) => {
  if (!isRecord(context)) throw fail(STOP, CONTEXT_CAUSE);
  const { workingDirectory, temporaryDirectory, environment } = context;
  if (!isNonemptyString(workingDirectory) || !isAbsolute(workingDirectory)) throw fail(STOP, WORKING_DIRECTORY_CAUSE);
  if (!isNonemptyString(temporaryDirectory)) throw fail(STOP, TEMPORARY_DIRECTORY_CAUSE);
  if (!isRecord(environment)) throw fail(STOP, ENVIRONMENT_CAUSE);
  const offendingName = Object.keys(environment).find((name) => typeof environment[name] !== STRING_KIND);
  if (offendingName !== undefined) throw fail(STOP, `invalid context.environment entry '${offendingName}': expected a string`);
};
