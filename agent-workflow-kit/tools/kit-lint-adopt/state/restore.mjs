import { lstatSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { assertDocsAiDeployment, lstatNoFollow, writeDocsAiFileAtomic } from '../../atomic-write.mjs';
import { describeCannotBeRead } from '../project/index.mjs';
import { readRegularLeaf } from './record.mjs';

export const KEEP_STEP = 'keep';
export const RECORD_STEP = 'record';
export const describeStepFailure = (step, cause) => `step ${step} failed: ${cause}`;
export const KEEP_STATES = Object.freeze({ kept: 'kept', stopped: 'stopped' });
const RESTORE_STATES = Object.freeze({ restored: 'restored', unchanged: 'unchanged', failed: 'failed' });
const ABSENCE = 'its absence';
const BYTES = 'its bytes';
const RESTORE_COMPLETE = 'what this run changed stands as it did before it; the next run starts from the preview';
const RESTORE_INCOMPLETE = 'one restore or more failed, each named above; those files may stand as the failed step left them';
const RECORD_KEPT = 'the record stands as it did before this run';

const readBytes = (file, seams) => Buffer.from((seams.readFile ?? readFileSync)(file));

export const keepFile = ({ root, relativePath, seams = {} }) => {
  const file = join(root, relativePath);
  try {
    return readRegularLeaf(file, seams) ? readBytes(file, seams) : undefined;
  } catch (error) {
    throw new Error(describeCannotBeRead(relativePath, error));
  }
};

export const keepFiles = ({ root, relativePaths, seams }) => {
  try {
    const keptFiles = Object.fromEntries(relativePaths.map((relativePath) => [relativePath, keepFile({ root, relativePath, seams })]));
    return { state: KEEP_STATES.kept, keptFiles };
  } catch (error) {
    return { state: KEEP_STATES.stopped, stop: error.message };
  }
};

const restoreAbsence = (file, { root, seams }) => {
  if (!lstatNoFollow(file, seams.lstat ?? lstatSync)) return false;
  assertDocsAiDeployment(root, seams);
  (seams.rm ?? rmSync)(file, { force: true });
  return true;
};

const restoreKept = ({ root, relativePath, kept, seams }) => {
  const file = join(root, relativePath);
  if (kept === undefined) return restoreAbsence(file, { root, seams });
  const leaf = lstatNoFollow(file, seams.lstat ?? lstatSync);
  if (leaf?.isFile() && readBytes(file, seams).equals(kept)) return false;
  writeDocsAiFileAtomic(root, relativePath, kept, seams);
  return true;
};

export const restoreFile = ({ root, relativePath, kept, seams = {} }) => {
  const before = kept === undefined ? ABSENCE : BYTES;
  try {
    if (!restoreKept({ root, relativePath, kept, seams })) return { state: RESTORE_STATES.unchanged };
    return { state: RESTORE_STATES.restored, line: `${relativePath}: restored to ${before} before this run` };
  } catch (error) {
    return { state: RESTORE_STATES.failed, line: `${relativePath}: restore to ${before} before this run failed (${error.code ?? error.message}); it may stand as the failed step left it` };
  }
};

const standsAsBefore = (report) => report.state === RESTORE_STATES.restored || report.state === RESTORE_STATES.unchanged;

export const describeRestoreReport = (fileReports) => [
  ...fileReports.map(({ line }) => line).filter(Boolean),
  fileReports.every(standsAsBefore) ? RESTORE_COMPLETE : RESTORE_INCOMPLETE,
];

export const describeRecordRestore = (report) => standsAsBefore(report) ? RECORD_KEPT : report.line;
