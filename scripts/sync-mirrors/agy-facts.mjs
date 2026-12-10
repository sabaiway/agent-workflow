// The bridge layout and agy wrapper facts the suites expect, written apart from the code they check.
export const BRIDGE_MANIFEST_FILE = 'capability.json';
export const BIN_DIRECTORY = 'bin';
export const AGY_BRIDGE = 'antigravity-cli-bridge';
export const AGY_MANIFEST_PATH = `${AGY_BRIDGE}/${BRIDGE_MANIFEST_FILE}`;
const AGY_BIN_DIRECTORY = `${AGY_BRIDGE}/${BIN_DIRECTORY}`;
export const AGY_RUN_WRAPPER = `${AGY_BIN_DIRECTORY}/agy.sh`;
export const AGY_REVIEW_WRAPPER = `${AGY_BIN_DIRECTORY}/agy-review.sh`;
export const AGY_WRAPPERS = Object.freeze([AGY_RUN_WRAPPER, AGY_REVIEW_WRAPPER]);
export const AGY_MODEL_CONSTANT = 'DEFAULT_AGY_MODEL';
export const LEGACY_AGY_MODEL_CONSTANT = 'DEFAULT_AGY_REVIEW_MODEL';
const MODEL_SLOT = 'model';
export const AGY_POSTURE_ROWS = Object.freeze([
  Object.freeze({ bridge: AGY_BRIDGE, wrapper: AGY_RUN_WRAPPER, constant: AGY_MODEL_CONSTANT, slot: MODEL_SLOT }),
  Object.freeze({ bridge: AGY_BRIDGE, wrapper: AGY_REVIEW_WRAPPER, constant: AGY_MODEL_CONSTANT, slot: MODEL_SLOT }),
]);
export const AGY_READER_BEGIN = '# --- Bridge settings file (host-level, kit-independent) — byte-identical across the four wrappers ---';
