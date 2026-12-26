import { readFileSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { AGENT_MODEL_REPORT_SETTING } from '../references/hooks/agent-model-report.mjs';
import { VEHICLES, fail } from '../references/scripts/shared/index.mjs';
import { lstatNoFollowRead } from './fs-read-nofollow.mjs';

export const VEHICLES_REL = VEHICLES;
export const EXECUTOR_DEFAULTS = Object.freeze({ model: 'opus', effort: 'high', fallback: 'sonnet' });
export const REVIEW_LENS_DEFAULTS = Object.freeze({ model: 'opus', effort: 'high' });
export const AUTHOR_DEFAULTS = Object.freeze({ model: 'opus', effort: 'high' });
export const CHEAP_DEFAULTS = Object.freeze({ model: 'haiku', effort: 'low' });

const README_KEY = '_README';
const EXECUTOR_KEY = 'executor';
const LENS_KEY = 'review-lens';
const AUTHOR_KEY = 'author';
const CHEAP_KEY = 'cheap';
const SECTION_DEFAULTS = Object.freeze({
  [EXECUTOR_KEY]: EXECUTOR_DEFAULTS,
  [LENS_KEY]: REVIEW_LENS_DEFAULTS,
  [AUTHOR_KEY]: AUTHOR_DEFAULTS,
  [CHEAP_KEY]: CHEAP_DEFAULTS,
});
const sectionKeys = Object.freeze(Object.keys(SECTION_DEFAULTS));
const { key: reportSettingKey, values: reportSettingValues } = AGENT_MODEL_REPORT_SETTING;
const topLevelKeys = Object.freeze([README_KEY, ...sectionKeys, reportSettingKey]);
const OBJECT_TYPE = 'object';
const STRING_TYPE = 'string';
const EMPTY_STRING = '';
const TOKEN_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const ABSENT = 'absent';
const PRESENT = 'present';
const UNREADABLE = 'unreadable';
const FILE_SOURCE = 'file';
const DEFAULT_SOURCE = 'default';
const TEXT_ENCODING = 'utf8';
const CONFIG_EXIT_CODE = 1;
const BODY_NAME = 'body';
const UNKNOWN_KEY = 'unknown key';
const REQUIRED_KEY = 'required key is missing';
const OBJECT_REQUIRED = 'must be a plain object';
const STRING_REQUIRED = 'must be a string';
const NONEMPTY_REQUIRED = 'must not be empty';
const TOKEN_REQUIRED = 'must be a bare token';
const reportValueRequired = `must be ${reportSettingValues.join(' or ')}`;
const DIRECTORY_KIND = 'directory';
const SYMLINK_KIND = 'symlink';
const OTHER_KIND = 'not a regular file';
const UNKNOWN_STATE = 'unknown state';

const isPlainObject = (candidate) => {
  if (candidate === null || typeof candidate !== OBJECT_TYPE || Array.isArray(candidate)) return false;
  const prototype = Object.getPrototypeOf(candidate);
  return prototype === Object.prototype || prototype === null;
};
const refuseKey = (key, problem) => ({ ok: false, reason: `${VEHICLES_REL}: ${key} ${problem}` });

const findTokenProblem = (section, key) => {
  if (!Object.hasOwn(section, key)) return REQUIRED_KEY;
  const token = section[key];
  if (typeof token !== STRING_TYPE) return STRING_REQUIRED;
  if (token === EMPTY_STRING) return NONEMPTY_REQUIRED;
  return TOKEN_PATTERN.test(token) ? undefined : TOKEN_REQUIRED;
};

const findSectionRefusal = (document, sectionKey) => {
  const section = document[sectionKey];
  if (!isPlainObject(section)) return refuseKey(sectionKey, OBJECT_REQUIRED);
  const settingKeys = Object.keys(SECTION_DEFAULTS[sectionKey]);
  const unknownKey = Object.keys(section).find((key) => !settingKeys.includes(key));
  if (unknownKey !== undefined) return refuseKey(`${sectionKey}.${unknownKey}`, UNKNOWN_KEY);
  for (const key of settingKeys) {
    const problem = findTokenProblem(section, key);
    if (problem !== undefined) return refuseKey(`${sectionKey}.${key}`, problem);
  }
  return undefined;
};

export const validateVehicles = (document) => {
  if (!isPlainObject(document)) return refuseKey(BODY_NAME, OBJECT_REQUIRED);
  const unknownKey = Object.keys(document).find((key) => !topLevelKeys.includes(key));
  if (unknownKey !== undefined) return refuseKey(unknownKey, UNKNOWN_KEY);
  if (Object.hasOwn(document, README_KEY) && typeof document[README_KEY] !== STRING_TYPE) return refuseKey(README_KEY, STRING_REQUIRED);
  if (!Object.hasOwn(document, EXECUTOR_KEY)) return refuseKey(EXECUTOR_KEY, REQUIRED_KEY);
  const declaredKeys = sectionKeys.filter((key) => Object.hasOwn(document, key));
  for (const key of declaredKeys) {
    const refusal = findSectionRefusal(document, key);
    if (refusal !== undefined) return refusal;
  }
  const sections = Object.fromEntries(declaredKeys.map((key) => [key, { ...document[key] }]));
  if (!Object.hasOwn(document, reportSettingKey)) return { ok: true, settings: sections };
  const reportSetting = document[reportSettingKey];
  if (!reportSettingValues.includes(reportSetting)) return refuseKey(reportSettingKey, reportValueRequired);
  return { ok: true, settings: { ...sections, [reportSettingKey]: reportSetting } };
};

const composeUnreadable = (reason) => ({ state: UNREADABLE, reason });
const describeError = (error) => String(error?.code ?? error?.message ?? error);
const describeNodeKind = (entry) => {
  if (entry.isSymbolicLink()) return SYMLINK_KIND;
  return entry.isDirectory() ? DIRECTORY_KIND : OTHER_KIND;
};

export const readVehicles = (cwd, { readFile = readFileSync, lstat = lstatSync } = {}) => {
  try {
    const path = join(cwd, VEHICLES_REL);
    const entry = lstatNoFollowRead(path, lstat);
    if (entry === null) return { state: ABSENT };
    if (entry.isSymbolicLink() || !entry.isFile()) return composeUnreadable(`${VEHICLES_REL}: ${describeNodeKind(entry)}`);
    const validation = validateVehicles(JSON.parse(readFile(path, TEXT_ENCODING)));
    return validation.ok ? { state: PRESENT, settings: validation.settings } : composeUnreadable(validation.reason);
  } catch (error) {
    return composeUnreadable(`${VEHICLES_REL}: ${UNREADABLE} (${describeError(error)})`);
  }
};

export const loadVehicles = (cwd, dependencies) => {
  const answer = readVehicles(cwd, dependencies);
  if (answer.state === UNREADABLE) throw fail(CONFIG_EXIT_CODE, answer.reason);
  return answer;
};

const resolveSection = (sectionKey, answer) => {
  if (answer?.state === UNREADABLE) return { posture: null, reason: answer.reason };
  if (answer?.state === PRESENT && Object.hasOwn(answer.settings, sectionKey)) {
    return { posture: { ...answer.settings[sectionKey], source: FILE_SOURCE }, reason: null };
  }
  if (answer?.state === PRESENT || answer?.state === ABSENT) {
    return { posture: { ...SECTION_DEFAULTS[sectionKey], source: DEFAULT_SOURCE }, reason: null };
  }
  throw fail(CONFIG_EXIT_CODE, `${VEHICLES_REL}: ${UNKNOWN_STATE} ${String(answer?.state)}`);
};
export const resolveExecutor = (answer) => resolveSection(EXECUTOR_KEY, answer);
export const resolveReviewLens = (answer) => resolveSection(LENS_KEY, answer);
export const resolveAuthor = (answer) => resolveSection(AUTHOR_KEY, answer);
export const resolveCheap = (answer) => resolveSection(CHEAP_KEY, answer);
