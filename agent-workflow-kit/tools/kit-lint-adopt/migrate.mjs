import { join } from 'node:path';
import { NODE_MODULES, PACKAGE_JSON } from '../../references/scripts/shared/index.mjs';
import { hasFlatConfig } from './contradictions.mjs';
import { KIT_LINT_GATE_ID } from './gate.mjs';
import {
  composeCommandLine, CURRENT, isRegularFile, judgeProject, lostVariant, REFRESH_FLAG, selectNeeded, staleVariant,
} from './probe.mjs';
import { installLine } from './run.mjs';
import { DEPENDENCIES_SECTION, isObject, readProjectManifest, VERSION_STATES } from './versions.mjs';

const SUCCESS = 0;
const STOP = 1;
const HEAD = 'kit-lint migration:';
const NOTHING_TO_MOVE = 'nothing is left to move';
const legacyFiles = Object.freeze([
  '.eslintrc', '.eslintrc.js', '.eslintrc.cjs', '.eslintrc.mjs', '.eslintrc.json', '.eslintrc.yaml', '.eslintrc.yml',
]);
const LEGACY_KEY = 'eslintConfig';
const LEGACY_STOP = "ESLint 10, which the kit's pins need, cannot read it, so the project's own lint stops working there. Move the config to a flat one first, only on the user's word.";
const MIGRATOR_LIMIT = "@eslint/migrate-config is one way to move it; a JS eslintrc's logic is lost and only its evaluated result is migrated.";
const LOST_STEP = "no move is offered while the suppressions file is lost; the user's own step is to restore it from git in a visible deployment, or remove the record and adopt anew on a new yes, recording every current violation as old";
const installEffects = `The kit installs nothing. The line needs the network (the package registry) and writes ${PACKAGE_JSON}, setting each moving pin's development-dependency declaration to its exact version or adding it at that version, the lockfile, ${NODE_MODULES} and the package manager's cache; those changes stay.`;
const INSTALL_RISK = "The move changes the project's own linter and TypeScript versions, so its own lint, type-check and tests may go red; the project's declared gates (/agent-workflow-kit gates) show it after the install.";
const PEER_RISK = 'An installed plugin whose peer range a moved version leaves can make the package manager stop the install; its error is relayed whole.';
const [, , outsideState] = VERSION_STATES;

const migrateStop = `${HEAD} stopped —`;
export { migrateStop as MIGRATE_STOP };
const composeStop = (cause) => ({ code: STOP, lines: [`${migrateStop} ${cause}`] });
const composeNothingToMove = (detail) => ({ code: SUCCESS, lines: [`${HEAD} ${NOTHING_TO_MOVE} — ${detail}`] });

const readLegacyConfigs = (root, deps) => {
  const files = legacyFiles.filter((file) => isRegularFile(join(root, file), deps));
  const manifest = readProjectManifest(root, deps);
  return isObject(manifest?.[LEGACY_KEY]) ? [...files, `${PACKAGE_JSON} key ${LEGACY_KEY}`] : files;
};

const describeFollowUp = (root, recorded) => {
  const command = composeCommandLine(recorded ? [REFRESH_FLAG] : [], root);
  return `After the move, the kit's ${recorded ? 'refresh' : 'adopt'} follows on its own yes, previewed by: ${command}`;
};

const previewMove = ({ root, deps, judgement }) => {
  const { pins, layout, recorded } = judgement;
  const moving = selectNeeded(pins, outsideState);
  const ownMoves = moving.filter(({ section }) => section === DEPENDENCIES_SECTION);
  if (ownMoves.length) {
    return composeStop(`${ownMoves.map(({ name }) => name).join(', ')} declared under ${DEPENDENCIES_SECTION}; the line would move them into development dependencies, so the move is the user's own step`);
  }
  const legacyConfigs = readLegacyConfigs(root, deps);
  if (legacyConfigs.length && !hasFlatConfig(root, deps)) {
    return composeStop(`${legacyConfigs.join(', ')}: ${LEGACY_STOP} ${MIGRATOR_LIMIT}`);
  }
  const leftovers = legacyConfigs.map((config) => `${config}: left over; ESLint 10 reads the flat config`);
  const install = installLine({ layout, pins, root, deps, state: outsideState });
  if (install.stop) return { code: STOP, lines: [...leftovers, ...composeStop(install.stop).lines] };
  return {
    code: SUCCESS,
    lines: [
      ...leftovers,
      ...moving.map(({ name, installed, version }) => `${name}: move installed version ${installed} to ${version}`),
      installEffects,
      INSTALL_RISK,
      PEER_RISK,
      describeFollowUp(root, recorded),
      `Run the install line in the project root: ${root}`,
      install.line,
    ],
  };
};

export const previewMigrate = ({ root, deps = {} }) => {
  try {
    const judgement = judgeProject({ root, deps });
    if (judgement.cause === CURRENT) return composeNothingToMove('the record is current');
    if (judgement.cause || judgement.skip) return composeStop(judgement.cause ?? judgement.skip);
    if (judgement.variant === lostVariant) return { code: SUCCESS, lines: [`${HEAD} ${lostVariant}: ${LOST_STEP}`] };
    if (judgement.variant === KIT_LINT_GATE_ID || judgement.variant === staleVariant) {
      return composeNothingToMove(`${judgement.variant}: ${judgement.apply}`);
    }
    return previewMove({ root, deps, judgement });
  } catch (error) {
    return composeStop(`${root}: ${error.message}`);
  }
};
