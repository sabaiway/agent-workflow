import { join } from 'node:path';
import { NODE_MODULES, PACKAGE_JSON } from '../../references/scripts/shared/index.mjs';
import { hasFlatConfig } from './contradictions.mjs';
import { KIT_LINT_GATE_ID } from './gate.mjs';
import { composeCommandLine, composeStop, EXIT_CODES, LIST_SEPARATOR, REFRESH_FLAG } from './command-line.mjs';
import { DEPENDENCY_SECTIONS, isPlainObject, isRegularFile, selectNeeded, VERSION_STATES } from './project/index.mjs';
import { checkLinkedWorkTree, composeInstallLine, INSTALL_STATES } from './run/index.mjs';
import { judgeProject, JUDGEMENT_STATES, LOST_VARIANT, STALE_VARIANT, VERSIONS_VARIANT } from './probe.mjs';

const HEAD = 'kit-lint migration:';
const NOTHING_TO_MOVE = 'nothing is left to move';
const LEGACY_FILES = Object.freeze([
  '.eslintrc', '.eslintrc.js', '.eslintrc.cjs', '.eslintrc.mjs', '.eslintrc.json', '.eslintrc.yaml', '.eslintrc.yml',
]);
const LEGACY_KEY = 'eslintConfig';
const LEGACY_STOP = "ESLint 10, which the kit's pins need, cannot read it, so the project's own lint stops working there. Move the config to a flat one first, only on the user's word.";
const MIGRATOR_LIMIT = "@eslint/migrate-config is one way to move it; a JS eslintrc's logic is lost and only its evaluated result is migrated.";
const LOST_STEP = "no move is offered while the suppressions file is lost; the user's own step is to restore it from git in a visible deployment, or remove the record and adopt anew on a new yes, recording every current violation as old";
const INSTALL_EFFECTS = `The kit installs nothing. The line needs the network (the package registry) and writes ${PACKAGE_JSON}, setting each moving pin's development-dependency declaration to its exact version or adding it at that version, the lockfile, ${NODE_MODULES} and the package manager's cache; those changes stay.`;
const INSTALL_RISK = "The move changes the project's own linter and TypeScript versions, so its own lint, type-check and tests may go red; the project's declared gates (/agent-workflow-kit gates) show it after the install.";
const PEER_RISK = 'An installed plugin whose peer range a moved version leaves can make the package manager stop the install; its error is relayed whole.';

const REFRESH_MODE = 'refresh';
const ADOPT_MODE = 'adopt';
const RECORD_CURRENT = 'the record is current';
const composeNothingToMove = (detail) => ({ code: EXIT_CODES.success, lines: [`${HEAD} ${NOTHING_TO_MOVE} — ${detail}`] });

const readLegacyConfigs = ({ root, manifest, seams }) => {
  const files = LEGACY_FILES.filter((file) => isRegularFile(join(root, file), seams));
  return isPlainObject(manifest.manifest?.[LEGACY_KEY]) ? [...files, `${PACKAGE_JSON} key ${LEGACY_KEY}`] : files;
};

const describeFollowUp = (root, recorded) => {
  const command = composeCommandLine(recorded ? [REFRESH_FLAG] : [], root);
  return `After the move, the kit's ${recorded ? REFRESH_MODE : ADOPT_MODE} follows on its own yes, previewed by: ${command}`;
};

const previewMove = ({ root, seams, judgement }) => {
  const { survey, recorded } = judgement;
  const { layout, manifest, versions } = survey;
  const moving = selectNeeded(versions.pins, VERSION_STATES.outside);
  const ownMoves = moving.filter(({ section }) => section === DEPENDENCY_SECTIONS.dependencies);
  if (ownMoves.length) {
    return composeStop(HEAD, `${ownMoves.map(({ name }) => name).join(LIST_SEPARATOR)} declared under ${DEPENDENCY_SECTIONS.dependencies}; the line would move them into development dependencies, so the move is the user's own step`);
  }
  const legacyConfigs = readLegacyConfigs({ root, manifest, seams });
  if (legacyConfigs.length && !hasFlatConfig(root, seams)) return composeStop(HEAD, `${legacyConfigs.join(LIST_SEPARATOR)}: ${LEGACY_STOP} ${MIGRATOR_LIMIT}`);
  const leftovers = legacyConfigs.map((config) => `${config}: left over; ESLint 10 reads the flat config`);
  const install = composeInstallLine({ layout, pins: versions.pins, root, manifest, seams, state: VERSION_STATES.outside });
  if (install.state === INSTALL_STATES.stopped) return { code: EXIT_CODES.stop, lines: [...leftovers, ...composeStop(HEAD, install.stop).lines] };
  if (install.state !== INSTALL_STATES.line) return composeStop(HEAD, `${root}: no migration install line (${install.state})`);
  return {
    code: EXIT_CODES.success,
    lines: [
      ...leftovers,
      ...moving.map(({ name, installed, version }) => `${name}: move installed version ${installed} to ${version}`),
      INSTALL_EFFECTS,
      INSTALL_RISK,
      PEER_RISK,
      describeFollowUp(root, recorded),
      `Run the install line in the project root: ${root}`,
      install.line,
    ],
  };
};

const previewVariant = ({ root, seams, judgement }) => {
  switch (judgement.variant) {
    case LOST_VARIANT: return { code: EXIT_CODES.success, lines: [`${HEAD} ${LOST_VARIANT}: ${LOST_STEP}`] };
    case KIT_LINT_GATE_ID:
    case STALE_VARIANT: return composeNothingToMove(`${judgement.variant}: ${judgement.apply}`);
    case VERSIONS_VARIANT: return previewMove({ root, seams, judgement });
    default: return composeStop(HEAD, `${root}: unknown lint variant ${judgement.variant}`);
  }
};

export const previewMigrate = ({ root, seams = {} }) => {
  try {
    const linkedStop = checkLinkedWorkTree(root, seams);
    if (linkedStop) return composeStop(HEAD, linkedStop);
    const judgement = (seams.judgeProject ?? judgeProject)({ root, seams });
    switch (judgement.state) {
      case JUDGEMENT_STATES.current: return composeNothingToMove(RECORD_CURRENT);
      case JUDGEMENT_STATES.noManifest:
      case JUDGEMENT_STATES.noFiles: return composeStop(HEAD, judgement.state);
      case JUDGEMENT_STATES.skip: return composeStop(HEAD, judgement.stop);
      case JUDGEMENT_STATES.variant: return previewVariant({ root, seams, judgement });
      default: return composeStop(HEAD, `${root}: unknown lint judgement state ${judgement.state}`);
    }
  } catch (error) {
    return composeStop(HEAD, `${root}: ${error.message}`);
  }
};
