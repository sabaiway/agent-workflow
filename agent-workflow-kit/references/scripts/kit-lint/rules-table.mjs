export const EXTENSIONS = Object.freeze(['.js', '.mjs', '.cjs', '.jsx', '.ts', '.mts', '.cts', '.tsx']);
const JS_EXTENSION_COUNT = 4;
const ERROR = 'error';
const MAX_PARAMETERS = 2;
const MAX_BLOCK_DEPTH = 2;

const freezeSetting = (item) => {
  if (item === null || typeof item !== 'object') return item;
  Object.values(item).forEach(freezeSetting);
  return Object.freeze(item);
};

const createLayer = (name, { extensions, rules }) => freezeSetting({ name, extensions, rules });
const ALL_RULES = {
  'prefer-const': ERROR,
  'no-var': ERROR,
  'agent-workflow/no-let': ERROR,
  'agent-workflow/no-class': ERROR,
  'agent-workflow/arrow-functions': ERROR,
  'max-params': [ERROR, { max: MAX_PARAMETERS }],
  'agent-workflow/no-default-export': ERROR,
  'no-throw-literal': ERROR,
  'no-empty': ERROR,
  'no-use-before-define': ERROR,
  'no-else-return': [ERROR, { allowElseIf: false }],
  'no-lonely-if': ERROR,
  'no-nested-ternary': ERROR,
  'max-depth': [ERROR, { max: MAX_BLOCK_DEPTH }],
  'agent-workflow/env-in-entry-files': ERROR,
  'import-x/no-cycle': [ERROR, { commonjs: true }],
  'import-x/no-self-import': ERROR,
  'agent-workflow/import-through-index': ERROR,
};

const NAMING = [
  ERROR,
  { selector: 'default', format: null },
  { selector: ['variable', 'function', 'parameter'], format: ['camelCase'] },
  { selector: 'function', format: ['camelCase', 'PascalCase'] },
  { selector: 'variable', modifiers: ['const'], format: ['camelCase', 'PascalCase'] },
  { selector: 'variable', modifiers: ['const', 'global'], format: ['camelCase', 'PascalCase', 'UPPER_CASE'] },
  { selector: 'typeLike', format: ['PascalCase'] },
];

const TS_RULES = {
  '@typescript-eslint/no-explicit-any': ERROR,
  '@typescript-eslint/consistent-type-assertions': [ERROR, { assertionStyle: 'never' }],
  '@typescript-eslint/no-non-null-assertion': ERROR,
  '@typescript-eslint/ban-ts-comment': [ERROR, { 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true }],
  '@typescript-eslint/naming-convention': NAMING,
  '@typescript-eslint/consistent-type-definitions': [ERROR, 'type'],
  '@typescript-eslint/no-use-before-define': ERROR,
};

const TYPED_RULES = {
  '@typescript-eslint/no-floating-promises': ERROR,
  '@typescript-eslint/switch-exhaustiveness-check': ERROR,
  '@typescript-eslint/only-throw-error': ERROR,
};

const JS_EXTENSIONS = EXTENSIONS.slice(0, JS_EXTENSION_COUNT);
const TS_EXTENSIONS = EXTENSIONS.slice(JS_EXTENSION_COUNT);

export const RULE_LAYERS = Object.freeze([
  createLayer('all', { extensions: EXTENSIONS, rules: ALL_RULES }),
  createLayer('js', { extensions: JS_EXTENSIONS, rules: { 'agent-workflow/names-case': ERROR } }),
  createLayer('ts', { extensions: TS_EXTENSIONS, rules: TS_RULES }),
  createLayer('typed', { extensions: TS_EXTENSIONS, rules: TYPED_RULES }),
]);

export const REPLACED_IDS = Object.freeze({
  'no-throw-literal': '@typescript-eslint/only-throw-error',
  'no-use-before-define': '@typescript-eslint/no-use-before-define',
});
export const LINTER_OPTIONS = Object.freeze({ noInlineConfig: true });
