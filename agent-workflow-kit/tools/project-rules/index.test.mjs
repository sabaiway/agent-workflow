import assert from 'node:assert/strict';
import { lstatSync, readFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { EXTENSIONS } from '../../references/scripts/kit-lint/index.mjs';
import { NODE_MODULES } from '../../references/scripts/shared/index.mjs';
import {
  ENSURE_MODULE, kitRoot, listFilesUnder, loadModule, requireExport, TEXT_ENCODING, THEMES_MODULE,
} from './rules-harness.test.mjs';

const SCENARIO = 'spec:project-rules/S15 the index exports exactly ruleThemes, deriveThemePaths, PRECEDENCE_LINE, checkRules, ensureRules and TOUCHED_FILE_THEMES, each the very export of its file, no kit module imports past the index, and no file named memory-map-row.mjs remains in the directory';
const EXACT_EXPORTS_TITLE = 're-exports exactly the six public names, each the very export of its file';
const RETIRED_FILE_TITLE = 'the memory-map-row.mjs leaf is gone';
const ONE_DOOR_TITLE = 'no kit module imports past the index';
const SPECIFIER_READER_TITLE = 'reads static imports, re-exports, literal dynamic imports and require calls, distinguishing the index';

const INDEX_MODULE = './index.mjs';
const EXPORT_FILES = Object.freeze({
  ruleThemes: THEMES_MODULE,
  deriveThemePaths: THEMES_MODULE,
  PRECEDENCE_LINE: THEMES_MODULE,
  checkRules: './rules-check.mjs',
  ensureRules: ENSURE_MODULE,
  TOUCHED_FILE_THEMES: THEMES_MODULE,
});
const RETIRED_FILE = 'memory-map-row.mjs';
const EMPTY_WALK_MESSAGE = 'the walk found no kit module';
const SPECIFIER_PATTERN = Object.freeze(/\b(?:from|import)\s*(?<staticQuote>['"])(?<staticSpecifier>[^'"\r\n]+)\k<staticQuote>|\b(?:import|require)\s*\(\s*(?<callQuote>['"`])(?<callSpecifier>[^'"`\r\n]+)\k<callQuote>(?=\s*[,)])/g);
const PAST_INDEX_PATTERN = Object.freeze(/(?:^|\/)project-rules\/(?!index\.mjs$).+/);
const TEMPLATE_QUOTE = '`';
const INTERPOLATION_START = '${';

const THEMES_SPECIFIER = '../project-rules/themes.mjs';
const INDEX_SPECIFIER = '../project-rules/index.mjs';
const INTERPOLATED_SOURCE = 'import(`../project-rules/${themeFile}`);';
const SPECIFIER_CASES = Object.freeze([
  Object.freeze({ sourceText: `import { ruleThemes } from '${THEMES_SPECIFIER}';`, specifiers: Object.freeze([THEMES_SPECIFIER]), pastIndexSpecifiers: Object.freeze([THEMES_SPECIFIER]) }),
  Object.freeze({ sourceText: `export * from "${THEMES_SPECIFIER}";`, specifiers: Object.freeze([THEMES_SPECIFIER]), pastIndexSpecifiers: Object.freeze([THEMES_SPECIFIER]) }),
  Object.freeze({ sourceText: `import('${THEMES_SPECIFIER}');`, specifiers: Object.freeze([THEMES_SPECIFIER]), pastIndexSpecifiers: Object.freeze([THEMES_SPECIFIER]) }),
  Object.freeze({ sourceText: `import(\`${THEMES_SPECIFIER}\`);`, specifiers: Object.freeze([THEMES_SPECIFIER]), pastIndexSpecifiers: Object.freeze([THEMES_SPECIFIER]) }),
  Object.freeze({ sourceText: `require("${THEMES_SPECIFIER}");`, specifiers: Object.freeze([THEMES_SPECIFIER]), pastIndexSpecifiers: Object.freeze([THEMES_SPECIFIER]) }),
  Object.freeze({ sourceText: `export * from '${INDEX_SPECIFIER}';`, specifiers: Object.freeze([INDEX_SPECIFIER]), pastIndexSpecifiers: Object.freeze([]) }),
  Object.freeze({ sourceText: INTERPOLATED_SOURCE, specifiers: Object.freeze([]), pastIndexSpecifiers: Object.freeze([]) }),
]);

const projectRulesDirectory = dirname(fileURLToPath(import.meta.url));

const readSpecifiers = (sourceText) => [...sourceText.matchAll(SPECIFIER_PATTERN)].flatMap(({ groups }) => {
  const { staticSpecifier, callQuote, callSpecifier } = groups;
  if (staticSpecifier !== undefined) return [staticSpecifier];
  if (callQuote === TEMPLATE_QUOTE && callSpecifier.includes(INTERPOLATION_START)) return [];
  return [callSpecifier];
});

const readPastIndexSpecifiers = (sourceText) => readSpecifiers(sourceText)
  .filter((specifier) => PAST_INDEX_PATTERN.test(specifier));

const isPrunedDirectory = (directoryPath) => basename(directoryPath) === NODE_MODULES || directoryPath === projectRulesDirectory;

const isModuleFile = (filePath) => EXTENSIONS.includes(extname(filePath));

const readIndexViolations = (filePath) => readPastIndexSpecifiers(readFileSync(filePath, TEXT_ENCODING))
  .map((specifier) => `${relative(kitRoot, filePath)}: ${specifier}`);

describe(SCENARIO, () => {
  it(EXACT_EXPORTS_TITLE, async () => {
    const indexModule = await loadModule(INDEX_MODULE);
    for (const [exportName, moduleFile] of Object.entries(EXPORT_FILES)) {
      const fileExport = await requireExport(moduleFile, exportName);
      assert.equal(indexModule[exportName], fileExport, exportName);
    }
    assert.deepEqual(Object.keys(indexModule).sort(), Object.keys(EXPORT_FILES).sort());
  });

  it(RETIRED_FILE_TITLE, () => {
    const filePath = join(projectRulesDirectory, RETIRED_FILE);
    assert.equal(lstatSync(filePath, { throwIfNoEntry: false }), undefined, filePath);
  });

  it(ONE_DOOR_TITLE, () => {
    const moduleFiles = listFilesUnder(kitRoot, isPrunedDirectory).filter(isModuleFile);
    assert.ok(moduleFiles.length, EMPTY_WALK_MESSAGE);
    assert.deepEqual(moduleFiles.flatMap(readIndexViolations), []);
  });

  it(SPECIFIER_READER_TITLE, () => {
    for (const { sourceText, specifiers, pastIndexSpecifiers } of SPECIFIER_CASES) {
      assert.deepEqual(readSpecifiers(sourceText), specifiers, sourceText);
      assert.deepEqual(readPastIndexSpecifiers(sourceText), pastIndexSpecifiers, sourceText);
    }
  });
});
