const JAVASCRIPT_EXTENSIONS = Object.freeze(['.js', '.mjs', '.cjs', '.jsx']);
export const TYPESCRIPT_EXTENSIONS = Object.freeze(['.ts', '.mts', '.cts', '.tsx']);
export const EXTENSIONS = Object.freeze([...JAVASCRIPT_EXTENSIONS, ...TYPESCRIPT_EXTENSIONS]);

const ERROR = 'error';
const OFF = 'off';
const ALL = 'all';
const JAVASCRIPT = 'js';
const TYPESCRIPT = 'ts';
const TYPED = 'typed';
export const RULE_LEVELS = Object.freeze({ ERROR, OFF });
export const LAYER_NAMES = Object.freeze({ ALL, JAVASCRIPT, TYPESCRIPT, TYPED });

const MAXIMUM_PARAMETER_COUNT = 2;
const MAXIMUM_BLOCK_DEPTH = 2;
const NO_THROW_LITERAL = 'no-throw-literal';
const NO_USE_BEFORE_DEFINE = 'no-use-before-define';
const ONLY_THROW_ERROR = '@typescript-eslint/only-throw-error';
const TYPESCRIPT_NO_USE_BEFORE_DEFINE = '@typescript-eslint/no-use-before-define';

export const ARROW_FUNCTIONS_RULE = 'agent-workflow/arrow-functions';
export const NO_CLASS_RULE = 'agent-workflow/no-class';
export const NO_DEFAULT_EXPORT_RULE = 'agent-workflow/no-default-export';
export const ENVIRONMENT_IN_ENTRY_FILES_RULE = 'agent-workflow/env-in-entry-files';
export const NO_IMPORT_TYPE_SIDE_EFFECTS_RULE = '@typescript-eslint/no-import-type-side-effects';

export const RULE_LAYERS = Object.freeze([
  Object.freeze({
    name: ALL,
    extensions: EXTENSIONS,
    rules: Object.freeze({
      'prefer-const': ERROR,
      'no-var': ERROR,
      'agent-workflow/no-let': ERROR,
      [NO_CLASS_RULE]: ERROR,
      [ARROW_FUNCTIONS_RULE]: ERROR,
      'max-params': Object.freeze([ERROR, Object.freeze({ max: MAXIMUM_PARAMETER_COUNT })]),
      [NO_DEFAULT_EXPORT_RULE]: ERROR,
      [NO_THROW_LITERAL]: ERROR,
      'no-empty': ERROR,
      [NO_USE_BEFORE_DEFINE]: ERROR,
      'no-else-return': Object.freeze([ERROR, Object.freeze({ allowElseIf: false })]),
      'no-lonely-if': ERROR,
      'no-nested-ternary': ERROR,
      'max-depth': Object.freeze([ERROR, Object.freeze({ max: MAXIMUM_BLOCK_DEPTH })]),
      [ENVIRONMENT_IN_ENTRY_FILES_RULE]: ERROR,
      'import-x/no-cycle': Object.freeze([ERROR, Object.freeze({ commonjs: true })]),
      'import-x/no-self-import': ERROR,
      'agent-workflow/import-through-index': ERROR,
      'agent-workflow/names-case': ERROR,
    }),
  }),
  Object.freeze({
    name: JAVASCRIPT,
    extensions: JAVASCRIPT_EXTENSIONS,
    rules: Object.freeze({}),
  }),
  Object.freeze({
    name: TYPESCRIPT,
    extensions: TYPESCRIPT_EXTENSIONS,
    rules: Object.freeze({
      '@typescript-eslint/no-explicit-any': ERROR,
      '@typescript-eslint/consistent-type-assertions': Object.freeze([ERROR, Object.freeze({ assertionStyle: 'never' })]),
      '@typescript-eslint/no-non-null-assertion': ERROR,
      '@typescript-eslint/ban-ts-comment': Object.freeze([ERROR, Object.freeze({ 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true })]),
      '@typescript-eslint/naming-convention': Object.freeze([
        ERROR,
        Object.freeze({ selector: 'default', format: null }),
        Object.freeze({
          selector: Object.freeze(['interface', 'typeAlias', 'enum', 'typeParameter']),
          format: Object.freeze(['PascalCase']),
        }),
      ]),
      [NO_IMPORT_TYPE_SIDE_EFFECTS_RULE]: ERROR,
      '@typescript-eslint/consistent-type-definitions': Object.freeze([ERROR, 'type']),
      [TYPESCRIPT_NO_USE_BEFORE_DEFINE]: ERROR,
    }),
  }),
  Object.freeze({
    name: TYPED,
    extensions: TYPESCRIPT_EXTENSIONS,
    rules: Object.freeze({
      '@typescript-eslint/no-floating-promises': ERROR,
      '@typescript-eslint/switch-exhaustiveness-check': ERROR,
      [ONLY_THROW_ERROR]: ERROR,
    }),
  }),
]);

export const REPLACED_IDS = Object.freeze({
  [NO_THROW_LITERAL]: ONLY_THROW_ERROR,
  [NO_USE_BEFORE_DEFINE]: TYPESCRIPT_NO_USE_BEFORE_DEFINE,
});
export const LINTER_OPTIONS = Object.freeze({ noInlineConfig: true });
