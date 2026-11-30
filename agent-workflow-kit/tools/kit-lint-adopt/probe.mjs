import { lstatSync } from 'node:fs';
import { join } from 'node:path';
import { KIT_LINT_SUPPRESSIONS, PACKAGE_JSON } from '../../references/scripts/shared/index.mjs';
import { readKitLintSettings, readProjectRunFiles } from '../../references/scripts/kit-lint/index.mjs';
import { shellQuoteArg } from '../review-state.mjs';
import { lstatNoFollow } from '../atomic-write.mjs';
import { KIT_LINT_GATE_ID } from './gate.mjs';
import { changedIds, checkLintDeployment, fingerprintIds, readKitLintState, removedIds } from './state.mjs';
import { readLayout, readVersions, VERSION_STATES } from './versions.mjs';

const [missingState, fitsState, outsideState] = VERSION_STATES;
export const staleVariant = `${KIT_LINT_GATE_ID}.stale`;
export const versionsVariant = `${KIT_LINT_GATE_ID}.versions`;
export const lostVariant = `${KIT_LINT_GATE_ID}.lost`;
const RECORDED = 'recorded';
const ABSENT = 'absent';
const NO_MANIFEST = 'no-manifest';
const NO_FILES = 'no-files';
export const CURRENT = 'current';
const NO_USER_COMMAND = '';
const cliPath = join(import.meta.dirname, 'cli.mjs');
export const REFRESH_FLAG = '--refresh';
export const MIGRATE_FLAG = '--migrate';
export const APPLY_FLAG = '--apply';
export const PRUNE_FLAG = '--prune';
const CWD_FLAG = '--cwd';

export const KIT_LINT_WHATS = Object.freeze({
  [KIT_LINT_GATE_ID]: "no kit lint gate is declared — the kit's JS and TS checks run nowhere here; the apply PREVIEWS the adopt and writes nothing",
  [staleVariant]: "the kit's lint checks moved since old violations were recorded — the refresh records them for the changed checks; the apply PREVIEWS",
  [versionsVariant]: 'a pinned lint package is installed outside the range the kit needs — the apply PREVIEWS its move and installs nothing',
  [lostVariant]: 'the kit lint record stands but its suppressions file does not — the gate cannot run until it is restored or adopted anew',
});

export const KIT_LINT_BENEFITS = Object.freeze({
  [KIT_LINT_GATE_ID]: 'code rules — JS/TS lint gate; old violations recorded once; with the commit guard armed, counts grow only on a suppress step',
  [staleVariant]: 'currency — only the checks the kit added or changed record their old violations, so the gate stays green on code nobody touched',
  [versionsVariant]: "code rules — with each pinned package in the kit's range, the adopt or refresh runs and the kit's lint gate stays current",
  [lostVariant]: 'code rules — the lint gate runs again over its recorded old violations instead of stopping on a missing file',
});

const EMPTY_RUN = "the settings' ignores or the kit's own folders take every tracked JS or TS file out of the kit's lint run";

export const composeCommandLine = (flags, root) => ['node', shellQuoteArg(cliPath), ...flags, CWD_FLAG, shellQuoteArg(root)].join(' ');

export const isRegularFile = (file, deps = {}) => lstatNoFollow(file, deps.lstat ?? lstatSync)?.isFile() ?? false;

export const isSuppressionsStanding = (root, deps = {}) => isRegularFile(join(root, KIT_LINT_SUPPRESSIONS), deps);

export const describeEmptyRun = (runFiles) => (runFiles.tracked.length
  ? `the run file set is empty, so nothing is linted: ${EMPTY_RUN}`
  : "the project holds nothing the kit's rules lint");

export const readRunFacts = ({ root, deps = {} }) => {
  try {
    const settings = readKitLintSettings(root);
    const runFiles = (deps.readProjectRunFiles ?? readProjectRunFiles)({ root, settings });
    return { runFiles, stop: null };
  } catch (error) {
    return { runFiles: null, stop: error.message };
  }
};

export const selectNeeded = (pins, state) => pins.filter((pin) => pin.needed && pin.state === state);

export const describeOutside = (pins) => selectNeeded(pins, outsideState)
  .map(({ name, installed, range }) => `${name} ${installed} is installed where the kit needs ${range}`).join('; ');

export const hasEveryNeededFit = (pins) => pins.filter(({ needed }) => needed).every(({ state }) => state === fitsState);

export const isRecordStale = ({ record, pins, runFiles, deps }) => {
  if (selectNeeded(pins, missingState).length) return true;
  const fingerprints = fingerprintIds({ versions: pins, runFiles, deps });
  return changedIds(record, fingerprints).length > 0 || removedIds(record, fingerprints).length > 0;
};

export const judgeProject = ({ root, deps }) => {
  if (!isRegularFile(join(root, PACKAGE_JSON), deps)) return { cause: NO_MANIFEST };
  const run = readRunFacts({ root, deps });
  if (run.stop) return { skip: run.stop };
  const { runFiles } = run;
  if (!runFiles.files.length && !runFiles.tracked.length) return { cause: NO_FILES };
  const notPlaced = checkLintDeployment(root, deps);
  if (notPlaced) return { skip: notPlaced };
  const record = readKitLintState(root, deps);
  if (record.stop) return { skip: record.stop };
  const versions = readVersions({ root, runFiles, deps });
  if (versions.stop) return { skip: versions.stop };
  const layout = readLayout({ root, deps });
  if (layout.stop) return { skip: layout.stop };
  if (!runFiles.files.length) return { skip: describeEmptyRun(runFiles) };
  if (record.state === RECORDED && !isSuppressionsStanding(root, deps)) return { variant: lostVariant };
  const outside = describeOutside(versions.pins);
  if (outside) return {
    variant: versionsVariant, detail: outside, apply: composeCommandLine([MIGRATE_FLAG], root),
    pins: versions.pins, layout, recorded: record.state === RECORDED,
  };
  if (record.state === ABSENT) return { variant: KIT_LINT_GATE_ID, apply: composeCommandLine([], root) };
  if (isRecordStale({ record: record.record, pins: versions.pins, runFiles, deps })) {
    return { variant: staleVariant, apply: composeCommandLine([REFRESH_FLAG], root) };
  }
  return { cause: CURRENT };
};

export const probeKitLint = ({ root, deps = {}, add, skip }) => {
  try {
    const answer = judgeProject({ root, deps });
    if (answer.cause) return;
    if (answer.skip) {
      skip(KIT_LINT_GATE_ID, new Error(answer.skip));
      return;
    }
    add(KIT_LINT_GATE_ID, KIT_LINT_WHATS[answer.variant], answer.apply ?? NO_USER_COMMAND, answer.variant, answer.detail ?? null);
  } catch (error) {
    skip(KIT_LINT_GATE_ID, error);
  }
};
