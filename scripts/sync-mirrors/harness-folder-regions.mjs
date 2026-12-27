import { basename } from 'node:path';
import { MEMORY_NOTE_HOOK } from '../../agent-workflow-memory/references/scripts/shared/index.mjs';
import { listConstantLines, planGeneratedRegion, renderDefinition } from './generated-region.mjs';
import {
  CONFIGURATION_FOLDER, EMPTY_TEXT, MEMORY_FOLDER, NO_ENTRY_CODE, PARENT_SEGMENT, PATH_BYTES, PATH_ENCODING, PROJECTS_FOLDER,
  decodePath, findConfigFolder, findNativePath, followSegment, listSegmentsUnder, resolveRealPath,
} from './harness-folders.mjs';
import { KIT_HOOKS } from './manifest.mjs';
import { LINE_BREAK } from './text.mjs';

const memoryNoteCheck = `${KIT_HOOKS}/${basename(MEMORY_NOTE_HOOK)}`;
const MEMORY_NOTE_FOLDERS_BEGIN = '// generated from scripts/sync-mirrors/harness-folders.mjs by scripts/sync-mirrors.mjs; do not edit';
const MEMORY_NOTE_FOLDERS_END = '// end of the generated folders';
const FOLDER_CONSTANTS = Object.freeze({
  EMPTY_TEXT, PARENT_SEGMENT, NO_ENTRY_CODE, PATH_BYTES, PATH_ENCODING, CONFIGURATION_FOLDER, PROJECTS_FOLDER, MEMORY_FOLDER,
});
const folderFunctions = Object.freeze({ decodePath, findNativePath, followSegment, resolveRealPath, findConfigFolder, listSegmentsUnder });

export const renderHarnessFolders = () => [
  ...listConstantLines(FOLDER_CONSTANTS),
  ...Object.entries(folderFunctions).map(([name, definedFunction]) => renderDefinition(name, definedFunction.toString())),
].join(LINE_BREAK);

// The memory note check's generated region (spec kit/memory-note-check).
export const planMemoryNoteFolders = (root) => planGeneratedRegion(root, {
  path: memoryNoteCheck,
  begin: MEMORY_NOTE_FOLDERS_BEGIN,
  end: MEMORY_NOTE_FOLDERS_END,
  rendered: [MEMORY_NOTE_FOLDERS_BEGIN, renderHarnessFolders(), MEMORY_NOTE_FOLDERS_END].join(LINE_BREAK),
});
