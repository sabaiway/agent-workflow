import { lstatSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { planGeneratedRegion } from './generated-region.mjs';
import { EXIT_FAILURE, REFUSAL, fail } from './failure.mjs';
import { AGY_BRIDGE, BIN_DIRECTORY, composeManifestPath } from './manifest.mjs';
import { LINE_BREAK } from './text.mjs';

const POSTURE_DEFAULTS_BEGIN = '# generated from capability.json posture by scripts/sync-mirrors.mjs; do not edit';
const POSTURE_DEFAULTS_END = '# end of the generated posture defaults';
const AGY_MODEL_CONSTANT = 'DEFAULT_AGY_MODEL';
const MODEL_SLOT = 'model';
const ASSIGNMENT_LINE_COUNT = 1;
const INVALID_POSTURE_VALUE = /['\p{Cc}]/u;
const POSTURE_DEFAULT_SOURCE = Object.freeze({ bridge: AGY_BRIDGE, constant: AGY_MODEL_CONSTANT, slot: MODEL_SLOT });
const agyBinDirectory = join(AGY_BRIDGE, BIN_DIRECTORY);
const postureDefaultWrappers = Object.freeze([join(agyBinDirectory, 'agy.sh'), join(agyBinDirectory, 'agy-review.sh')]);

// The agy wrappers' posture-defaults regions (spec bridges/bridge-model): one single-quoted shell literal.
export const renderPostureDefaults = (row, posture) => [
  POSTURE_DEFAULTS_BEGIN,
  `${row.constant}='${posture[row.slot]}'`,
  POSTURE_DEFAULTS_END,
].join(LINE_BREAK);

const readRegularWrapper = (root, wrapper) => {
  const directories = wrapper.split(sep).slice(0, -1);
  const target = join(root, wrapper);
  const isRealPath = directories.every((directory, index) => lstatSync(join(root, ...directories.slice(0, index), directory)).isDirectory())
    && lstatSync(target).isFile();
  if (isRealPath) return readFileSync(target);
  throw new Error('expected a regular wrapper without symbolic links in its path');
};

const isAdmissiblePosture = (model) => typeof model === 'string' && model.length > 0 && model.isWellFormed()
  && !INVALID_POSTURE_VALUE.test(model) && model.trim() === model;

// canon-read calls this for every bridge right after the parse; only the posture source's model is an input.
export const validatePostureModel = (bridge, posture) => {
  if (bridge !== POSTURE_DEFAULT_SOURCE.bridge) return;
  const { slot } = POSTURE_DEFAULT_SOURCE;
  if (!isAdmissiblePosture(posture?.[slot])) throw fail(EXIT_FAILURE, `${composeManifestPath(bridge)}: ${REFUSAL}: invalid posture.${slot}`);
};

const planPostureWrapper = (root, { wrapper, posture }) => {
  const assignment = new RegExp(`^${POSTURE_DEFAULT_SOURCE.constant}='[^']*'$`);
  return planGeneratedRegion(root, {
    path: wrapper,
    begin: POSTURE_DEFAULTS_BEGIN,
    end: POSTURE_DEFAULTS_END,
    rendered: renderPostureDefaults(POSTURE_DEFAULT_SOURCE, posture),
    read: () => readRegularWrapper(root, wrapper),
    admit: (lines) => lines.length === ASSIGNMENT_LINE_COUNT && assignment.test(lines[0]),
  });
};

export const planPostureDefaults = (root, manifests) => {
  const { posture } = manifests.get(POSTURE_DEFAULT_SOURCE.bridge);
  const plans = postureDefaultWrappers.map((wrapper) => planPostureWrapper(root, { wrapper, posture }));
  return { changes: plans.flatMap((plan) => plan.changes), identical: plans.reduce((sum, plan) => sum + plan.identical, 0) };
};
