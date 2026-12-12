import { lstatSync } from 'node:fs';
import { readKitLintSettings, readProjectRunFiles } from '../../../references/scripts/kit-lint/index.mjs';
import { lstatNoFollow } from '../../atomic-write.mjs';
import { LIST_SEPARATOR } from '../command-line.mjs';
import { PROJECT_STATES, readProjectManifest } from './manifest.mjs';
import { readLayout } from './layout.mjs';
import { describeMovable, describeUnsupported, readVersions } from './versions.mjs';

const EMPTY_TRACKED_RUN = "the run file set is empty, so nothing is linted: the settings' ignores or the kit's own folders take every tracked JS or TS file out of the kit's lint run";
const EMPTY_RUN = "the project holds nothing the kit's rules lint";

export const isRegularFile = (file, seams = {}) => lstatNoFollow(file, seams.lstat ?? lstatSync)?.isFile() ?? false;

export const readRunFacts = ({ root, seams = {} }) => {
  try {
    const settings = readKitLintSettings(root);
    const runFiles = (seams.readProjectRunFiles ?? readProjectRunFiles)({ root, settings });
    return { state: PROJECT_STATES.read, runFiles };
  } catch (error) {
    return { state: PROJECT_STATES.stopped, stop: error.message };
  }
};

export const describeEmptyRun = (runFiles) => runFiles.tracked.length ? EMPTY_TRACKED_RUN : EMPTY_RUN;

export const describeFiles = (runFiles) => {
  const leftOut = runFiles.tracked.filter((file) => !runFiles.files.includes(file));
  return [
    ...(runFiles.uncommitted.length ? [`uncommitted run files (a step that records old violations would record theirs too): ${runFiles.uncommitted.join(LIST_SEPARATOR)}`] : []),
    ...(leftOut.length ? [`tracked JS or TS files the run leaves out (an inventory of tracked files, never an ESLint result): ${leftOut.join(LIST_SEPARATOR)}`] : []),
  ];
};

export const surveyProject = ({ root, seams = {} }) => {
  const manifest = readProjectManifest({ root, seams });
  if (manifest.state === PROJECT_STATES.absent) return { manifest };
  const run = readRunFacts({ root, seams });
  if (run.state === PROJECT_STATES.stopped) return { manifest, run };
  const { runFiles } = run;
  const emptyRunNotice = runFiles.files.length ? undefined : describeEmptyRun(runFiles);
  const layout = readLayout({ root, manifest, seams });
  if (manifest.state === PROJECT_STATES.stopped) return { manifest, run, emptyRunNotice, layout };
  const versions = readVersions({ root, manifest, runFiles, seams });
  const pins = versions.state === PROJECT_STATES.read ? versions.pins : [];
  return { manifest, run, emptyRunNotice, layout, versions, unsupportedNotice: describeUnsupported(pins) || undefined, movableNotice: describeMovable(pins) || undefined };
};
