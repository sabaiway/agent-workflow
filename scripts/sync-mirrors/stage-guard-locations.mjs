import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { DOCS, DOCS_TREE, ORCHESTRATION, PLANS, STAGE_GUARD_HOOK } from '../../agent-workflow-memory/references/scripts/shared/index.mjs';
import { SLOT_FILE_NAME, STAGES_REL, STAGE_RECORD_BASENAME, composeRenderLine, loadStages } from '../../agent-workflow-kit/tools/stage-render/index.mjs';
import { listConstantLines, planGeneratedRegion } from './generated-region.mjs';
import { EXIT_FAILURE, REFUSAL, fail } from './failure.mjs';
import { renderHarnessFolders } from './harness-folder-regions.mjs';
import { KIT_DIRECTORY, KIT_HOOKS } from './manifest.mjs';
import { LINE_BREAK, TEXT_ENCODING } from './text.mjs';

const stageGuard = `${KIT_HOOKS}/${basename(STAGE_GUARD_HOOK)}`;
const STAGE_TABLE = `${KIT_DIRECTORY}/${STAGES_REL}`;
const STAGE_GUARD_LOCATIONS_BEGIN = '// generated from agent-workflow-memory/references/scripts/shared/locations.mjs, agent-workflow-kit/tools/stage-render/ (index.mjs, stages.json) and scripts/sync-mirrors/harness-folders.mjs by scripts/sync-mirrors.mjs; do not edit';
const STAGE_GUARD_LOCATIONS_END = '// end of the generated locations';

const renderStageGuardLocations = (locations, stage) => [
  STAGE_GUARD_LOCATIONS_BEGIN,
  ...listConstantLines({ ...locations, ...stage }),
  renderHarnessFolders(),
  STAGE_GUARD_LOCATIONS_END,
].join(LINE_BREAK);

const readStageIds = (root) => {
  try {
    return Object.keys(loadStages(readFileSync(join(root, STAGE_TABLE), TEXT_ENCODING)).stages);
  } catch (error) {
    throw fail(EXIT_FAILURE, `${stageGuard}: ${REFUSAL}: the stage table ${STAGE_TABLE} (${error.code ?? error.message})`);
  }
};

// The bundled stage write guard's generated region (spec kit/stage-write-guard).
export const planStageGuardLocations = (root) => planGeneratedRegion(root, {
  path: stageGuard,
  begin: STAGE_GUARD_LOCATIONS_BEGIN,
  end: STAGE_GUARD_LOCATIONS_END,
  rendered: renderStageGuardLocations({ DOCS, DOCS_TREE, PLANS, ORCHESTRATION, STAGE_GUARD_HOOK }, {
    STAGE_RECORD_BASENAME, SLOT_FILE_NAME, RENDER_LINE: composeRenderLine(`${PLANS}/${SLOT_FILE_NAME}`), STAGE_IDS: readStageIds(root),
  }),
});
