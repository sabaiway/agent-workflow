import { realpathSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fail, GIT_DIR } from '../../../references/scripts/shared/index.mjs';
import { readRegularFileNoFollow } from '../../fs-read-nofollow.mjs';
import { EXTRA_FLAG, FILE_PREFIX } from '../arguments.mjs';
import { FOREIGN_READING, OK_READING, describeCloseFailure, describeFailureCode, describeUnreadable, describeUnreadableReading, STOP } from '../failures.mjs';
import { describeUnresolvedRoots, isWithin, workTreeState } from '../location/index.mjs';

const describeSubject = (reference) => `${EXTRA_FLAG} file '${reference}'`;

const resolveExtraPath = (reference, workingDirectory) => {
  try {
    const extraPath = resolve(workingDirectory, reference);
    return join(realpathSync(dirname(extraPath)), basename(extraPath));
  } catch (failure) {
    throw fail(STOP, describeUnreadable({ subject: describeSubject(reference), cause: describeFailureCode(failure) }));
  }
};

const assertExtraPath = ({ reference, path, location, temporaryRoots }) => {
  const inRepository = location.state === workTreeState;
  const inTree = inRepository && isWithin(location.top, path);
  if (!inTree && !temporaryRoots.roots.some((root) => isWithin(root, path))) throw fail(STOP, `${EXTRA_FLAG} '${FILE_PREFIX}${reference}' resolves outside the work tree and the system temp surface (${path}) — refusing to read it into the facts payload${describeUnresolvedRoots(temporaryRoots.unresolved)}`);
  const gitDirectories = inRepository ? [location.gitDirectory, location.commonDirectory, join(location.top, GIT_DIR)] : [];
  if (gitDirectories.some((root) => isWithin(root, path))) throw fail(STOP, `${EXTRA_FLAG} '${FILE_PREFIX}${reference}' resolves inside the git dir (${path}) — repository internals never enter a facts payload`);
};

const extractContent = (reading, reference) => {
  if (reading.outcome === FOREIGN_READING) throw fail(STOP, `${describeSubject(reference)} is not a regular file (${reading.className}) — refusing${describeCloseFailure(reading)}; STOP`);
  if (reading.outcome !== OK_READING) throw fail(STOP, describeUnreadableReading(describeSubject(reference), reading));
  if (reading.content.trim() === '') throw fail(STOP, `${describeSubject(reference)} is empty — nothing to append; STOP`);
  return reading.content;
};

export const readExtras = ({ extras, workingDirectory, location, temporaryRoots }, readNoFollow = readRegularFileNoFollow) =>
  extras.map((extra) => {
    if (!extra.startsWith(FILE_PREFIX)) return extra;
    const reference = extra.slice(FILE_PREFIX.length);
    const path = resolveExtraPath(reference, workingDirectory);
    assertExtraPath({ reference, path, location, temporaryRoots });
    return extractContent(readNoFollow(path), reference);
  });
