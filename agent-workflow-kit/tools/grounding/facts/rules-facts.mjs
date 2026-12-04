import { realpathSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fail } from '../../../references/scripts/shared/index.mjs';
import { CODE_THEMES, deriveThemePaths } from '../../project-rules/index.mjs';
import { readRegularFileNoFollow } from '../../fs-read-nofollow.mjs';
import { RULES_FLAG } from '../arguments.mjs';
import { ABSENT_CODE, ABSENT_READING, FOREIGN_READING, OK_READING, describeCloseFailure, describeFailureCode, describeUnreadable, describeUnreadableReading, STOP } from '../failures.mjs';

const REDIRECTED_PARENT = 'non-local or redirected parent directory';

const describeSubject = (path) => `${RULES_FLAG} '${path}'`;

const resolveRulesRoot = (root) => {
  try {
    return realpathSync(root);
  } catch (failure) {
    throw fail(STOP, describeUnreadable({ subject: describeSubject(root), cause: describeFailureCode(failure) }));
  }
};

const assertRulesParent = ({ root, canonicalRoot, path, fullPath }) => {
  const parent = dirname(fullPath);
  try {
    if (realpathSync(parent) !== resolve(canonicalRoot, relative(root, parent))) throw new Error(REDIRECTED_PARENT);
  } catch (failure) {
    if (failure.code !== ABSENT_CODE) throw fail(STOP, describeUnreadable({ subject: describeSubject(path), cause: failure.message }));
  }
};

const describeRule = ({ theme, path }, reading) => {
  if (reading.outcome === ABSENT_READING && reading.closeFailure === undefined) return { path, text: `${path}: ${theme} rules are not laid in this project — run /agent-workflow-kit upgrade` };
  if (reading.outcome === FOREIGN_READING) throw fail(STOP, `${describeSubject(path)} is not a regular file (${reading.className})${describeCloseFailure(reading)} — STOP`);
  if (reading.outcome !== OK_READING) throw fail(STOP, describeUnreadableReading(describeSubject(path), reading));
  return { path, text: `${path}\n${reading.content}` };
};

export const readRulesFacts = (root, readNoFollow = readRegularFileNoFollow) => {
  const canonicalRoot = resolveRulesRoot(root);
  return CODE_THEMES.map((theme) => {
    const path = deriveThemePaths(theme).effective;
    const fullPath = join(root, path);
    assertRulesParent({ root, canonicalRoot, path, fullPath });
    return describeRule({ theme, path }, readNoFollow(fullPath));
  });
};
