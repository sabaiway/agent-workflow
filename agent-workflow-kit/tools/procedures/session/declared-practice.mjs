import { SOURCE_SIZE_CONFIG_REL, SOURCE_SIZE_WHY, escapeForLine, limitLines, loadSourceSizeConfig, practiceFacts } from '../../source-size-core.mjs';
import { describeFailure } from '../failures.mjs';

const RECORDED_LAYOUT_LINE = '  layout: recorded — entries per directory, depth and files per root are judged by the size check.';
const UNRECORDED_LAYOUT_LINE = '  layout: not recorded — `source-size-check.mjs --write-baseline --layout --reason "<text>"` starts it.';
const LEGACY_SCHEMA_LINE = '  schema 1: the check stops on it — `source-size-check.mjs --write-baseline` moves it off schema 1.';

export const declaredPracticeHeader = `Declared source-size practice (${SOURCE_SIZE_CONFIG_REL}):`;

const UNMINTED_RECORD = '  recorded: NO FILE YET — the caps are declared but no file size is recorded, so the ratchet holds no file; run `source-size-check.mjs --check` for the mint step.';
const LEGACY_SCHEMA = 1;
const UNREADABLE = 'unreadable';
const ABSENT = 'absent';
const MINTED = 'minted';
export const readDeclaredPractice = ({ workingDirectory, readFile, lstat }) => {
  try {
    return loadSourceSizeConfig(workingDirectory, { readFile, lstat });
  } catch (error) {
    return { state: UNREADABLE, failure: describeFailure(error) };
  }
};
export const composeDeclaredPractice = (declaration) => {
  if (declaration.state === UNREADABLE) return [`Declared source-size practice: UNREADABLE — ${declaration.failure} — fix ${SOURCE_SIZE_CONFIG_REL} by hand; a declared practice is never guessed around.`];
  if (declaration.state === ABSENT) return [];
  const facts = practiceFacts(declaration.config);
  const { config } = declaration;
  return [
    declaredPracticeHeader,
    `  caps: ${facts.maxLines} lines · ${facts.maxLineBytes} bytes per line, over ${facts.roots} declared root(s).`,
    ...limitLines(config.limits, { escape: escapeForLine, recorded: config.layout !== null }).map((line) => `  ${line}`),
    config.layout !== null ? RECORDED_LAYOUT_LINE : UNRECORDED_LAYOUT_LINE,
    ...(config.schema === LEGACY_SCHEMA ? [LEGACY_SCHEMA_LINE] : []),
    declaration.state === MINTED
      ? `  recorded: ${facts.recordedFiles} file(s) carry a recorded size, each an exception with its reason — growth the regeneration would raise stops and takes a reason, asking again whether the code rules were kept, and a record above the tree warns until the regeneration lowers it.`
      : UNMINTED_RECORD,
    `  why: ${SOURCE_SIZE_WHY}`,
  ];
};
