import { lstatSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { TSCONFIG } from '../shared/index.mjs';
import { kitPlugin } from '../lint-plugin/index.mjs';
import { readProjectRunFiles, escapeFilePattern, matchesFilePattern } from './ignores.mjs';
import { PACKAGE_NAMES, readPins } from './pins.mjs';
import { EXTENSIONS, RULE_LAYERS, REPLACED_IDS, LINTER_OPTIONS, RULE_LEVELS, LAYER_NAMES, ENVIRONMENT_IN_ENTRY_FILES_RULE, NO_CLASS_RULE, NO_DEFAULT_EXPORT_RULE } from './rules-table.mjs';
import { readKitLintSettings, ENVIRONMENT_ENTRY_FILES_KEY, ALLOWED_BASE_CLASSES_KEY, DEFAULT_EXPORT_FILES_KEY } from './settings.mjs';

const findLayer = (name) => RULE_LAYERS.find((layer) => layer.name === name);
const javascriptLayer = findLayer(LAYER_NAMES.JAVASCRIPT);
const typescriptLayer = findLayer(LAYER_NAMES.TYPESCRIPT);
const COMMONJS_EXTENSIONS = Object.freeze(['.cjs', '.cts']);
const EMPTY_FILE_PATH = '';
const JSX_EXTENSIONS = Object.freeze(['.jsx', '.tsx']);
const COMMONJS = 'commonjs';
const MODULE = 'module';
const IMPORT_EXTENSIONS = 'import-x/extensions';
const IMPORT_RESOLVER = 'import-x/resolver-next';
const ESLINT_CONFIG_PROBE = 'eslint.config.mjs';
const NO_INPUTS_DIAGNOSTIC_CODE = 18003;
const DIAGNOSTIC_SEPARATOR = '\n';

const PLUGIN_OPTIONS = Object.freeze([
  Object.freeze({ setting: ENVIRONMENT_ENTRY_FILES_KEY, rule: ENVIRONMENT_IN_ENTRY_FILES_RULE, option: 'entryFiles' }),
  Object.freeze({ setting: ALLOWED_BASE_CLASSES_KEY, rule: NO_CLASS_RULE, option: 'allowedBaseClasses' }),
  Object.freeze({ setting: DEFAULT_EXPORT_FILES_KEY, rule: NO_DEFAULT_EXPORT_RULE, option: 'files' }),
]);

const isCommonjsFile = (file) => COMMONJS_EXTENSIONS.includes(extname(file));
const isJsxFile = (file) => JSX_EXTENSIONS.includes(extname(file));
const isLayerFile = (file, layer) => layer.extensions.includes(extname(file));

const findTsconfig = (root, settings) => {
  const namedTsconfig = settings.options.tsconfig;
  const file = join(root, namedTsconfig ?? TSCONFIG);
  try {
    const entry = lstatSync(file, { throwIfNoEntry: false });
    if (!entry && namedTsconfig === undefined) return undefined;
    if (!entry || !statSync(file).isFile()) throw new Error('must exist as a file');
    return file;
  } catch (error) {
    throw new Error(`Cannot read tsconfig ${file}: ${error.message}`, { cause: error });
  }
};

const loadPackages = async (pins, { hasTypescript, importPackage }) => {
  const entries = await Promise.all(pins.filter((pin) => pin.scope === LAYER_NAMES.ALL || hasTypescript).map(async (pin) => {
    try {
      return [pin.name, await importPackage(pin.name)];
    } catch (error) {
      throw new Error(`Cannot load package ${pin.name}: ${error.message}`, { cause: error });
    }
  }));
  return Object.fromEntries(entries);
};

const readTypedFiles = (tsconfig, { compiler, root, files }) => {
  if (!tsconfig) return [];
  const showDiagnostic = (diagnostic) => compiler.flattenDiagnosticMessageText(diagnostic.messageText, DIAGNOSTIC_SEPARATOR);
  const parsedConfig = compiler.readConfigFile(tsconfig, compiler.sys.readFile);
  if (parsedConfig.error) throw new Error(`${tsconfig}: ${showDiagnostic(parsedConfig.error)}`);
  const configuration = compiler.parseJsonConfigFileContent(parsedConfig.config, compiler.sys, dirname(tsconfig), undefined, tsconfig);
  const errors = configuration.errors.filter((diagnostic) => diagnostic.code !== NO_INPUTS_DIAGNOSTIC_CODE);
  if (errors.length) throw new Error(`${tsconfig}: ${errors.map(showDiagnostic).join(DIAGNOSTIC_SEPARATOR)}`);
  const includedPaths = new Set(configuration.fileNames.map((file) => resolve(file)));
  return files.filter((file) => isLayerFile(file, typescriptLayer) && includedPaths.has(resolve(root, file)));
};

const getLayerFiles = (layer, { files, typedFiles }) => {
  if (layer.name === LAYER_NAMES.TYPED) return typedFiles;
  return files.filter((file) => isLayerFile(file, layer));
};

const getReplacementRules = (layer) => Object.fromEntries(Object.entries(REPLACED_IDS)
  .filter(([, replacement]) => Object.hasOwn(layer.rules, replacement))
  .map(([original]) => [original, RULE_LEVELS.OFF]));

const getLayerRules = (layer) => ({ ...layer.rules, ...getReplacementRules(layer) });

const getSourceType = (file) => isCommonjsFile(file) ? COMMONJS : MODULE;

const getParserOptions = (options) => ({
  ...options,
  sourceType: options.filePath ? getSourceType(options.filePath) : options.sourceType,
  ecmaFeatures: { ...options.ecmaFeatures, jsx: isJsxFile(options.filePath ?? EMPTY_FILE_PATH) },
});

// import-x parses dependencies with the importing file's parser options.
const wrapParser = (parser) => ({
  ...parser,
  ...(parser.parse ? { parse: (source, options) => parser.parse(source, getParserOptions(options)) } : {}),
  ...(parser.parseForESLint ? { parseForESLint: (source, options) => parser.parseForESLint(source, getParserOptions(options)) } : {}),
});

const makeFilePatterns = (files) => files.map(escapeFilePattern);
const makeParsingEntries = (files) => {
  const commonFiles = files.filter(isCommonjsFile);
  const jsxFiles = files.filter(isJsxFile);
  const moduleFiles = files.filter((file) => !isCommonjsFile(file) && !isJsxFile(file));
  return [
    { files: makeFilePatterns(commonFiles), languageOptions: { sourceType: COMMONJS } },
    { files: makeFilePatterns(moduleFiles), languageOptions: { sourceType: MODULE } },
    { files: makeFilePatterns(jsxFiles), languageOptions: { sourceType: MODULE, parserOptions: { ecmaFeatures: { jsx: true } } } },
  ].filter((entry) => entry.files.length);
};

const makeLayer = (layer, { files, plugins, tsconfig, root, javascriptParser }) => {
  if (!files.length) return [];
  const config = { name: `kit-lint/${layer.name}`, files: makeFilePatterns(files), rules: getLayerRules(layer), linterOptions: LINTER_OPTIONS };
  if (layer.name === LAYER_NAMES.ALL) return makeParsingEntries(files).map((entry) => ({
    ...config,
    ...entry,
    plugins: { [kitPlugin.meta.name]: kitPlugin, 'import-x': plugins[PACKAGE_NAMES.IMPORT_PLUGIN].default },
  }));
  if (layer.name === LAYER_NAMES.JAVASCRIPT) return [{
    ...config,
    languageOptions: { parser: javascriptParser },
    settings: {
      [IMPORT_EXTENSIONS]: javascriptLayer.extensions,
      [IMPORT_RESOLVER]: [plugins[PACKAGE_NAMES.IMPORT_PLUGIN].createNodeResolver()],
    },
  }];
  if (layer.name === LAYER_NAMES.TYPESCRIPT) return [{
    ...config,
    plugins: { '@typescript-eslint': plugins[PACKAGE_NAMES.TYPESCRIPT_ESLINT].default.plugin },
    languageOptions: { parser: wrapParser(plugins[PACKAGE_NAMES.TYPESCRIPT_ESLINT].default.parser), parserOptions: { project: false } },
    settings: {
      [IMPORT_EXTENSIONS]: EXTENSIONS,
      [IMPORT_RESOLVER]: [plugins[PACKAGE_NAMES.TYPESCRIPT_RESOLVER].createTypeScriptImportResolver({ project: tsconfig, alwaysTryTypes: true })],
    },
  }];
  return [{
    ...config,
    languageOptions: { parserOptions: { project: tsconfig, tsconfigRootDir: root } },
  }];
};

const makePluginOptions = (files, options) => ({
  files: makeFilePatterns(files),
  rules: Object.fromEntries(PLUGIN_OPTIONS.map(({ setting, rule, option }) => [
    rule,
    [RULE_LEVELS.ERROR, { [option]: options[setting] }],
  ])),
});

const getActiveFiles = (ruleIdentifier, layerFiles) => {
  const activeFiles = new Set();
  for (const { layer, files } of layerFiles) {
    if (Object.hasOwn(layer.rules, ruleIdentifier)) files.forEach((file) => activeFiles.add(file));
    if (Object.hasOwn(getReplacementRules(layer), ruleIdentifier)) files.forEach((file) => activeFiles.delete(file));
  }
  return [...activeFiles];
};

const makeException = (exception, layerFiles) => {
  const activeFiles = getActiveFiles(exception.id, layerFiles);
  const patterns = exception.files;
  const kindFiles = layerFiles.find(({ layer }) => layer.name === exception.fileKind)?.files;
  const files = activeFiles.filter((file) =>
    (exception.fileKind === undefined || kindFiles?.includes(file))
    && (!patterns || patterns.some((pattern) => matchesFilePattern(file, pattern))));
  if (!files.length) return undefined;
  return { files: makeFilePatterns(files), rules: { [exception.id]: exception.setting } };
};

export const buildKitConfig = ({ root, settings, files, ignores, typedFiles, packages, tsconfig, javascriptParser }) => {
  const layerFiles = RULE_LAYERS.map((layer) => ({ layer, files: getLayerFiles(layer, { files, typedFiles }) }));
  const layers = layerFiles.flatMap(({ layer, files: scopedFiles }) => makeLayer(layer, {
    files: scopedFiles, plugins: packages, tsconfig, root, javascriptParser,
  }));
  const options = files.length ? [makePluginOptions(files, settings.options)] : [];
  const exceptions = settings.exceptions.map((exception) => makeException(exception, layerFiles)).filter(Boolean);
  return [{ ignores }, ...layers, ...options, ...exceptions];
};

const readJavascriptParser = async (root, eslintPackage) => {
  const eslint = new eslintPackage.ESLint({ cwd: root, overrideConfigFile: true });
  const config = await eslint.calculateConfigForFile(join(root, ESLINT_CONFIG_PROBE));
  return wrapParser(config.languageOptions.parser);
};

export const loadKitConfig = async ({ root, importPackage }) => {
  const absoluteRoot = resolve(root);
  const settings = readKitLintSettings(absoluteRoot);
  const pins = readPins();
  const { files, ignores } = readProjectRunFiles({ root: absoluteRoot, settings });
  const hasTypescript = files.some((file) => isLayerFile(file, typescriptLayer));
  const tsconfig = settings.options.tsconfig !== undefined || hasTypescript ? findTsconfig(absoluteRoot, settings) : undefined;
  const packages = await loadPackages(pins, { hasTypescript, importPackage });
  const typedFiles = hasTypescript ? readTypedFiles(tsconfig, { compiler: packages[PACKAGE_NAMES.TYPESCRIPT].default, root: absoluteRoot, files }) : [];
  const javascriptParser = files.some((file) => isLayerFile(file, javascriptLayer)) ? await readJavascriptParser(absoluteRoot, packages[PACKAGE_NAMES.ESLINT]) : undefined;
  return buildKitConfig({ root: absoluteRoot, settings, files, ignores, typedFiles, packages, tsconfig, javascriptParser });
};
