import { spawnSync } from 'node:child_process';
import { lstatSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { GIT_DIR, TSCONFIG } from '../shared/index.mjs';
import { kitPlugin } from '../lint-plugin/index.mjs';
import { readRunFiles, escapeFilePattern, matchesFilePattern } from './ignores.mjs';
import { readPins } from './pins.mjs';
import { EXTENSIONS, RULE_LAYERS, REPLACED_IDS, LINTER_OPTIONS } from './rules-table.mjs';
import { readKitLintSettings } from './settings.mjs';

const GIT_MAX_BUFFER = 256 * 1024 * 1024;
const GIT_ENV_PREFIX = /^GIT_/i;
const JS_LAYER = RULE_LAYERS.find((layer) => layer.name === 'js');
const TS_LAYER = RULE_LAYERS.find((layer) => layer.name === 'ts');
const TYPED_LAYER = RULE_LAYERS.find((layer) => layer.name === 'typed');
const COMMONJS_EXTENSIONS = ['.cjs', '.cts'];
const JSX_EXTENSIONS = ['.jsx', '.tsx'];
const RULE_OFF = 'off';
const RULE_ERROR = 'error';
const IMPORT_PLUGIN_NAME = 'eslint-plugin-import-x';
const TS_PLUGIN_NAME = 'typescript-eslint';
const TS_RESOLVER_NAME = 'eslint-import-resolver-typescript';
const ESLINT_CONFIG_PROBE = 'eslint.config.mjs';
const NO_INPUTS = 18003;

const runGit = (args, cwd) => spawnSync('git', args, {
  cwd,
  env: Object.fromEntries(Object.entries(process.env).filter(([name]) => !GIT_ENV_PREFIX.test(name))),
  encoding: 'utf8',
  maxBuffer: GIT_MAX_BUFFER,
});

const findGitEntry = (root) => {
  const entry = join(root, GIT_DIR);
  if (lstatSync(entry, { throwIfNoEntry: false })) return entry;
  const parent = dirname(root);
  return parent === root ? undefined : findGitEntry(parent);
};

const findTsconfig = (root, settings) => {
  const named = settings.options.tsconfig;
  const file = join(root, named ?? TSCONFIG);
  try {
    const entry = lstatSync(file, { throwIfNoEntry: false });
    if (!entry && named === undefined) return undefined;
    if (!entry || !statSync(file).isFile()) throw new Error('must exist as a file');
    return file;
  } catch (error) {
    throw new Error(`Cannot read tsconfig ${file}: ${error.message}`, { cause: error });
  }
};

const loadPackages = async (pins, { hasTs, importPackage }) => {
  const entries = await Promise.all(pins.filter((pin) => pin.scope === 'all' || hasTs).map(async (pin) => {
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
  const showDiagnostic = (diagnostic) => compiler.flattenDiagnosticMessageText(diagnostic.messageText, '\n');
  const parsed = compiler.readConfigFile(tsconfig, compiler.sys.readFile);
  if (parsed.error) throw new Error(`${tsconfig}: ${showDiagnostic(parsed.error)}`);
  const configuration = compiler.parseJsonConfigFileContent(parsed.config, compiler.sys, dirname(tsconfig), undefined, tsconfig);
  const errors = configuration.errors.filter((diagnostic) => diagnostic.code !== NO_INPUTS);
  if (errors.length) throw new Error(`${tsconfig}: ${errors.map(showDiagnostic).join('\n')}`);
  const included = new Set(configuration.fileNames.map((file) => resolve(file)));
  return files.filter((file) => TS_LAYER.extensions.includes(extname(file)) && included.has(resolve(root, file)));
};

const getLayerFiles = (layer, { files, typedFiles }) => {
  if (layer.name === TYPED_LAYER.name) return typedFiles;
  return files.filter((file) => layer.extensions.includes(extname(file)));
};

const getReplacementRules = (layer) => Object.fromEntries(Object.entries(REPLACED_IDS)
  .filter(([, replacement]) => Object.hasOwn(layer.rules, replacement))
  .map(([original]) => [original, RULE_OFF]));

const getLayerRules = (layer) => ({ ...layer.rules, ...getReplacementRules(layer) });

const getSourceType = (file) => COMMONJS_EXTENSIONS.includes(extname(file)) ? 'commonjs' : 'module';

const getParserOptions = (options) => ({
  ...options,
  sourceType: options.filePath ? getSourceType(options.filePath) : options.sourceType,
  ecmaFeatures: { ...options.ecmaFeatures, jsx: JSX_EXTENSIONS.includes(extname(options.filePath ?? '')) },
});

// import-x parses dependencies with the importing file's parser options.
const wrapParser = (parser) => ({
  ...parser,
  ...(parser.parse ? { parse: (source, options) => parser.parse(source, getParserOptions(options)) } : {}),
  ...(parser.parseForESLint ? { parseForESLint: (source, options) => parser.parseForESLint(source, getParserOptions(options)) } : {}),
});

const makeFilePatterns = (files) => files.map(escapeFilePattern);
const makeParsingEntries = (files) => {
  const common = files.filter((file) => COMMONJS_EXTENSIONS.includes(extname(file)));
  const jsx = files.filter((file) => JSX_EXTENSIONS.includes(extname(file)));
  const modules = files.filter((file) => !COMMONJS_EXTENSIONS.includes(extname(file)) && !JSX_EXTENSIONS.includes(extname(file)));
  return [
    { files: makeFilePatterns(common), languageOptions: { sourceType: 'commonjs' } },
    { files: makeFilePatterns(modules), languageOptions: { sourceType: 'module' } },
    { files: makeFilePatterns(jsx), languageOptions: { sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } } } },
  ].filter((entry) => entry.files.length);
};

const makeLayer = (layer, { files, plugins, tsconfig, root, jsParser }) => {
  if (!files.length) return [];
  const config = { name: `kit-lint/${layer.name}`, files: makeFilePatterns(files), rules: getLayerRules(layer), linterOptions: LINTER_OPTIONS };
  if (layer.name === 'all') return makeParsingEntries(files).map((entry) => ({
    ...config,
    ...entry,
    plugins: { 'agent-workflow': kitPlugin, 'import-x': plugins[IMPORT_PLUGIN_NAME].default },
  }));
  if (layer.name === JS_LAYER.name) return [{
    ...config,
    languageOptions: { parser: jsParser },
    settings: {
      'import-x/extensions': JS_LAYER.extensions,
      'import-x/resolver-next': [plugins[IMPORT_PLUGIN_NAME].createNodeResolver()],
    },
  }];
  if (layer.name === TS_LAYER.name) return [{
    ...config,
    plugins: { '@typescript-eslint': plugins[TS_PLUGIN_NAME].default.plugin },
    languageOptions: { parser: wrapParser(plugins[TS_PLUGIN_NAME].default.parser), parserOptions: { project: false } },
    settings: {
      'import-x/extensions': EXTENSIONS,
      'import-x/resolver-next': [plugins[TS_RESOLVER_NAME].createTypeScriptImportResolver({ project: tsconfig, alwaysTryTypes: true })],
    },
  }];
  return [{
    ...config,
    languageOptions: { parserOptions: { project: tsconfig, tsconfigRootDir: root } },
  }];
};

const makePluginOptions = (files, options) => ({
  files: makeFilePatterns(files),
  rules: {
    'agent-workflow/env-in-entry-files': [RULE_ERROR, { entryFiles: options.envEntryFiles }],
    'agent-workflow/no-class': [RULE_ERROR, { allowedBaseClasses: options.allowedBaseClasses }],
    'agent-workflow/no-default-export': [RULE_ERROR, { files: options.defaultExportFiles }],
  },
});

const getActiveFiles = (id, layerFiles) => {
  const active = new Set();
  for (const { layer, files } of layerFiles) {
    if (Object.hasOwn(layer.rules, id)) files.forEach((file) => active.add(file));
    if (Object.hasOwn(getReplacementRules(layer), id)) files.forEach((file) => active.delete(file));
  }
  return [...active];
};

const makeException = (exception, layerFiles) => {
  const active = getActiveFiles(exception.id, layerFiles);
  const patterns = exception.files;
  const files = active.filter((file) => !patterns || patterns.some((pattern) => matchesFilePattern(file, pattern)));
  if (!files.length) return undefined;
  return { files: makeFilePatterns(files), rules: { [exception.id]: exception.setting } };
};

export const buildKitConfig = ({ root, settings, files, ignores, typedFiles, packages, tsconfig, jsParser }) => {
  const layerFiles = RULE_LAYERS.map((layer) => ({ layer, files: getLayerFiles(layer, { files, typedFiles }) }));
  const layers = layerFiles.flatMap(({ layer, files: scoped }) => makeLayer(layer, {
    files: scoped, plugins: packages, tsconfig, root, jsParser,
  }));
  const options = files.length ? [makePluginOptions(files, settings.options)] : [];
  const exceptions = settings.exceptions.map((exception) => makeException(exception, layerFiles)).filter(Boolean);
  return [{ ignores }, ...layers, ...options, ...exceptions];
};

const readJsParser = async (root, eslintPackage) => {
  const eslint = new eslintPackage.ESLint({ cwd: root, overrideConfigFile: true });
  const config = await eslint.calculateConfigForFile(join(root, ESLINT_CONFIG_PROBE));
  return wrapParser(config.languageOptions.parser);
};

export const loadKitConfig = async ({ root, importPackage }) => {
  const absoluteRoot = resolve(root);
  const settings = readKitLintSettings(absoluteRoot);
  const pins = readPins();
  const { files, ignores } = readRunFiles({ root: absoluteRoot, settings, runGit, findGitEntry });
  const hasTs = files.some((file) => TS_LAYER.extensions.includes(extname(file)));
  const tsconfig = settings.options.tsconfig !== undefined || hasTs ? findTsconfig(absoluteRoot, settings) : undefined;
  const packages = await loadPackages(pins, { hasTs, importPackage });
  const typedFiles = hasTs ? readTypedFiles(tsconfig, { compiler: packages.typescript.default, root: absoluteRoot, files }) : [];
  const jsParser = files.some((file) => JS_LAYER.extensions.includes(extname(file))) ? await readJsParser(absoluteRoot, packages.eslint) : undefined;
  return buildKitConfig({ root: absoluteRoot, settings, files, ignores, typedFiles, packages, tsconfig, jsParser });
};
