import { basename, join } from 'node:path';
import { KIT_COMMAND, TEST_BOUNDS } from '../../agent-workflow-memory/references/scripts/shared/index.mjs';
import { planGeneratedRegion, readRegularFile, renderLiteral } from './generated-region.mjs';
import { SCRIPTS_CANON } from './manifest.mjs';
import { requireTreeCanon } from './mirror-trees.mjs';
import { LINE_BREAK } from './text.mjs';

const KIT_COMMAND_LOCATIONS_BEGIN = '// generated from agent-workflow-memory/references/scripts/shared/locations.mjs by scripts/sync-mirrors.mjs; do not edit';
const KIT_COMMAND_LOCATIONS_END = '// end of the generated locations';
const commandPath = join(SCRIPTS_CANON, basename(KIT_COMMAND));

const renderKitCommandLocations = () => [
  KIT_COMMAND_LOCATIONS_BEGIN,
  `const TEST_BOUNDS = ${renderLiteral(TEST_BOUNDS)};`,
  KIT_COMMAND_LOCATIONS_END,
].join(LINE_BREAK);

export const planKitCommandLocations = (root) => {
  requireTreeCanon(root, SCRIPTS_CANON);
  return planGeneratedRegion(root, {
    path: commandPath,
    begin: KIT_COMMAND_LOCATIONS_BEGIN,
    end: KIT_COMMAND_LOCATIONS_END,
    rendered: renderKitCommandLocations(),
    read: () => readRegularFile(root, commandPath),
  });
};
