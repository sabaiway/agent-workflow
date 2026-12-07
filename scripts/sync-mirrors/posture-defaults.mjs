import { join } from 'node:path';
import { planGeneratedRegion, readRegularFile } from './generated-region.mjs';
import { EXIT_FAILURE, REFUSAL, fail } from './failure.mjs';
import { AGY_BRIDGE, BIN_DIRECTORY, composeManifestPath } from './manifest.mjs';
import { LINE_BREAK } from './text.mjs';

const POSTURE_DEFAULTS_BEGIN = '# generated from capability.json posture by scripts/sync-mirrors.mjs; do not edit';
const POSTURE_DEFAULTS_END = '# end of the generated posture defaults';
const AGY_MODEL_CONSTANT = 'DEFAULT_AGY_MODEL';
const MODEL_SLOT = 'model';
const ASSIGNMENT_LINE_COUNT = 1;
const STRING_TYPE = 'string';
const EMPTY_LENGTH = 0;
const FIRST_LINE_INDEX = 0;
const NO_IDENTICAL = 0;
const INVALID_MODEL_CHARACTER = /['\p{Cc}]/u;
const POSTURE_DEFAULT_SOURCE = Object.freeze({ bridge: AGY_BRIDGE, constant: AGY_MODEL_CONSTANT, slot: MODEL_SLOT });
const WRAPPER_FILE_NAMES = Object.freeze(['agy.sh', 'agy-review.sh']);
const agyWrapperDirectory = join(AGY_BRIDGE, BIN_DIRECTORY);
const postureDefaultWrappers = Object.freeze(WRAPPER_FILE_NAMES.map((fileName) => join(agyWrapperDirectory, fileName)));
const assignmentPattern = new RegExp(`^${POSTURE_DEFAULT_SOURCE.constant}='[^']*'$`);

// The agy wrappers' posture-defaults regions (spec bridges/bridge-model): one single-quoted shell literal.
export const renderPostureDefaults = (source, posture) => [
  POSTURE_DEFAULTS_BEGIN,
  `${source.constant}='${posture[source.slot]}'`,
  POSTURE_DEFAULTS_END,
].join(LINE_BREAK);

const isAdmissibleModel = (model) => typeof model === STRING_TYPE && model.length > EMPTY_LENGTH && model.isWellFormed()
  && !INVALID_MODEL_CHARACTER.test(model) && model.trim() === model;

// canon-read calls this for every bridge right after the parse; only the posture source's model is an input.
export const validatePostureModel = (bridge, posture) => {
  if (bridge !== POSTURE_DEFAULT_SOURCE.bridge) return;
  const { slot } = POSTURE_DEFAULT_SOURCE;
  if (!isAdmissibleModel(posture?.[slot])) throw fail(EXIT_FAILURE, `${composeManifestPath(bridge)}: ${REFUSAL}: invalid posture.${slot}`);
};

const planPostureWrapper = (root, { wrapper, posture }) => {
  return planGeneratedRegion(root, {
    path: wrapper,
    begin: POSTURE_DEFAULTS_BEGIN,
    end: POSTURE_DEFAULTS_END,
    rendered: renderPostureDefaults(POSTURE_DEFAULT_SOURCE, posture),
    read: () => readRegularFile(root, wrapper),
    admit: (lines) => lines.length === ASSIGNMENT_LINE_COUNT && assignmentPattern.test(lines[FIRST_LINE_INDEX]),
  });
};

export const planPostureDefaults = (root, manifests) => {
  const { posture } = manifests.get(POSTURE_DEFAULT_SOURCE.bridge);
  const plans = postureDefaultWrappers.map((wrapper) => planPostureWrapper(root, { wrapper, posture }));
  return { changes: plans.flatMap((plan) => plan.changes), identical: plans.reduce((sum, plan) => sum + plan.identical, NO_IDENTICAL) };
};
