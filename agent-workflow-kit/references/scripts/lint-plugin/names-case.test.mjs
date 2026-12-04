import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import typescriptEslint from 'typescript-eslint';

const RULE_NAME = 'names-case';
const JAVASCRIPT_FILENAME = 'fixture.js';
const TYPESCRIPT_FILENAME = 'fixture.ts';
const DECLARATION_FILENAME = 'fixture.d.ts';
const COMMONJS_TYPESCRIPT_FILENAME = 'fixture.cts';
const COMMONJS_DECLARATION_FILENAME = 'fixture.d.cts';
const TYPESCRIPT_COMPONENT_FILENAME = 'fixture.tsx';
const TYPESCRIPT_FILE_PATTERN = Object.freeze(/\.(?:[cm]?ts|tsx)$/);
const JSX_FILE_PATTERN = Object.freeze(/\.[jt]sx$/);
const JSX_OPTIONS = Object.freeze({ parserOptions: Object.freeze({ ecmaFeatures: Object.freeze({ jsx: true }) }) });
const typescriptOptions = Object.freeze({ parser: typescriptEslint.parser });
const NAMING_FINDINGS = Object.freeze([Object.freeze({ message: Object.freeze(/name|case|binding|constant|class|function|parameter/i) })]);
const SECOND_COMPONENT_LINE = 2;
const SECOND_COMPONENT_FINDINGS = Object.freeze([Object.freeze({ message: Object.freeze(/component|SecondWidget|names-case/i), line: SECOND_COMPONENT_LINE })]);
const DECLARED_FUNCTION_FINDINGS = Object.freeze([Object.freeze({ message: Object.freeze(/bad_name|function/i) }), Object.freeze({ message: Object.freeze(/bad_param|parameter/i) })]);
const FUNCTION_URL = 'function URL() {}';
const UPPERCASE_ARROW = 'const FAQ = () => 1;';
const UPPERCASE_LOOP = 'for (const ITEM of LIST) {}';
const UPPERCASE_IMPORT = 'import { CONFIG } from "./config.mjs";';
const LOWERCASE_CLASS = 'class widget {}';
const CAMELCASE_CONSTANT = 'const itemCount = 1;';
const PASCALCASE_FUNCTION = 'function Widget() {}';
const FIRST_COMPONENT = 'const FirstWidget = () => <div />;';
const JSX_NEIGHBOUR_SOURCE = 'function renderWidget() { return <div />; } export default function () { return <div />; }';
const SIGN_OPERATORS = Object.freeze(['-', '+']);
const UNARY_OPERATORS = Object.freeze([...SIGN_OPERATORS, '!', '~']);
const INFIX_OPERATORS = Object.freeze([
  ...SIGN_OPERATORS, '*', '/', '%', '**', '&', '|', '^', '<<', '>>', '>>>',
  '==', '!=', '===', '!==', '<', '<=', '>', '>=', '&&', '||', '??',
]);

const importNamesCase = async () => (await import('./names-case.mjs')).namesCase;

const createCases = (sources, filename = JAVASCRIPT_FILENAME) => {
  const languageOptions = {
    ...(TYPESCRIPT_FILE_PATTERN.test(filename) ? typescriptOptions : {}),
    ...(JSX_FILE_PATTERN.test(filename) ? JSX_OPTIONS : {}),
  };
  return sources.map((code) => ({ code, filename, languageOptions }));
};

const expectFindings = (cases, errors = NAMING_FINDINGS) => cases.map((testCase) => ({ ...testCase, errors }));

const createComponentCase = (source, filename) => createCases([`${source}\n${JSX_NEIGHBOUR_SOURCE}`], filename);

RuleTester.describe = describe;
RuleTester.it = it;

describe('spec:lint-plugin/S6 names-case preserves JS naming answers', async () => {
  const namesCase = await importNamesCase();
  new RuleTester().run(RULE_NAME, namesCase, {
    valid: [
      ...createCases([
        'let itemCount = 1; var itemName = "item"; const read = (itemName) => itemName;',
        'class Widget {}',
        'const Widget = memo(() => 1);',
        'const Widget = styled.div`color: red`;',
        'const itemCount = readCount();',
        'const { Provider } = context;',
        'export const DEFAULT_NAME = "name";',
        'const MAX_COUNT = 1;',
        'const MIN_COUNT = -1;',
        'const BIG_COUNT = 1n;',
        'const IS_READY = true;',
        'const TEXT_VALUE = `text`;',
        'const FIRST = 1, SECOND = 2;',
        UPPERCASE_IMPORT,
      ]),
      ...createComponentCase('function Widget() { return () => <div />; }', 'nested.jsx'),
      ...createComponentCase('const Widget = () => <div />;', 'arrow.jsx'),
      ...createComponentCase('const Widget = function Widget() { return <div />; };', 'named.jsx'),
      ...createComponentCase('function Widget() { return <></>; }', 'fragment.jsx'),
    ],
    invalid: expectFindings(createCases([
      'const item_count = 1;',
      'const _item = 1;',
      'const item_ = 1;',
      'const read = () => { const MAX_COUNT = 1; };',
      'const Widget = 1;',
      'const COLLECTION = new Set();',
      'const CONFIG = readConfig();',
      'const CONFIG = source.config;',
      'const CONFIG = undefined;',
      'const CONFIG = import.meta.url;',
      UPPERCASE_ARROW,
      'const Object = factory(); const FROZEN = Object.freeze([1]);',
      'const FROZEN = Object.freeze([1], 2);',
      'const FROZEN = Object.freeze(new Set());',
      'const HAS_KEY = KEY in OBJECT;',
      'const KIND = typeof SOURCE;',
      'const { ITEM } = source;',
      UPPERCASE_LOOP,
      'const read = (item_name) => item_name;',
      'try {} catch (read_error) {}',
      'const $ = 1;',
      'const caf\u00e9 = 1;',
      FUNCTION_URL,
      'class URL {}',
      'function read() { const Value = 1; }',
      'function read() { const Value = -1; }',
    ])),
  });
});

describe('spec:lint-plugin/S9 names-case adds JS constant and component answers', async () => {
  const namesCase = await importNamesCase();
  new RuleTester().run(RULE_NAME, namesCase, {
    valid: createCases([
      'const EMPTY = null;',
      'const PATTERN = /item/;',
      'const PATH = `${BASE}/${NAME}`;',
      'const ITEMS = [1, "item", true];',
      'const LAYER = { [KEY]: 1 };',
      "const LAYER = { name: 'all', max: 2 };",
      'const MERGED = { ...BASE, KEY: 1 };',
      'const ITEMS = [...BASE, 1];',
      'const BUFFER_SIZE = 1024 * 1024;',
      ...UNARY_OPERATORS.map((operator) => `const CONSTANT = ${operator}OPERAND;`),
      ...INFIX_OPERATORS.map((operator) => `const CONSTANT = LEFT ${operator} RIGHT;`),
      'const CONSTANT = CONDITION ? LEFT : RIGHT;',
      'const FROZEN = Object.freeze([FIRST, SECOND]);',
      'const FROZEN = Object.freeze({ outer: { inner: 1 } });',
    ]),
    invalid: [
      ...expectFindings(createCases([
        CAMELCASE_CONSTANT,
        'const Widget = { name: "widget" };',
        LOWERCASE_CLASS,
        PASCALCASE_FUNCTION,
      ])),
      ...expectFindings(createCases([
        `${FIRST_COMPONENT}\nconst SecondWidget = () => <div />;`,
      ], 'pair.jsx'), SECOND_COMPONENT_FINDINGS),
    ],
  });
});

describe('spec:lint-plugin/S10 names-case preserves TS naming answers', async () => {
  const namesCase = await importNamesCase();
  new RuleTester().run(RULE_NAME, namesCase, {
    valid: [
      ...createCases([
        'declare const MAX = 10;',
        'for (const Bad of LIST) {}',
        'function read(this: T) {}',
        UPPERCASE_IMPORT,
      ], TYPESCRIPT_FILENAME),
      ...createCases([
        'declare const apiUrl: string;',
        'export declare const Button: FC<P>;',
      ], DECLARATION_FILENAME),
      ...createCases(['declare namespace N { const Bad: T; }'], COMMONJS_DECLARATION_FILENAME),
      ...createCases(['function Widget() { return <div />; }'], TYPESCRIPT_COMPONENT_FILENAME),
    ],
    invalid: expectFindings([
      ...createCases([
        'declare const __DEV__: boolean;',
        'declare let MAX_SIZE: number;',
        'declare const $: number;',
        'declare class URL {}',
        'const Value = 1;',
        UPPERCASE_ARROW,
        FUNCTION_URL,
        UPPERCASE_LOOP,
        'function read({ item_name }: T) {}',
      ], TYPESCRIPT_FILENAME),
      ...createCases(['declare global { const MAX_SIZE: number; }'], DECLARATION_FILENAME),
      ...createCases(['namespace N { const MAX_SIZE = 1; }'], COMMONJS_TYPESCRIPT_FILENAME),
      ...createCases([
        "declare module 'x' { const MAX_SIZE: number; }",
        'declare namespace N { const MAX_SIZE: number; }',
        "declare module 'x' { export const VERSION: string; }",
      ], COMMONJS_DECLARATION_FILENAME),
    ]),
  });
});

describe('spec:lint-plugin/S11 names-case adds TS constant, declaration and component answers', async () => {
  const namesCase = await importNamesCase();
  new RuleTester().run(RULE_NAME, namesCase, {
    valid: [
      ...createCases([
        'declare const API_URL: string;',
        'declare const FETCH_USER: () => void;',
        'export declare const API_URL: string;',
        'const ITEMS = [1] as const;',
        'const ITEMS = <const>[1];',
        'const LAYER = { name: "all" } satisfies Layer;',
        'const GOOD = [{ KEY: 1 } as const];',
        'type Object = string; const FROZEN = Object.freeze([1]);',
        'interface Object { item: string } const FROZEN = Object.freeze([1]);',
      ], TYPESCRIPT_FILENAME),
      ...createCases(['export const API_URL: string;'], DECLARATION_FILENAME),
    ],
    invalid: [
      ...expectFindings(createCases([
        CAMELCASE_CONSTANT,
        'const bad = [{ a: 1 } as const];',
        'export const Role = { name: "admin" } as const;',
        'const Worker = (() => 1) satisfies Callable;',
        'function read(bad_param: T): void; function read(parameter: T): void {}',
        'class Widget { constructor(public bad_param: T) {} }',
        'declare class Widget { constructor(bad_param: T); }',
        'declare class Widget { read(bad_param: T): void; }',
        'declare class Widget { set name(bad_param: T); }',
        'const Object = factory(); const FROZEN = Object.freeze([1]);',
        LOWERCASE_CLASS,
        PASCALCASE_FUNCTION,
      ], TYPESCRIPT_FILENAME)),
      ...expectFindings(createCases([
        'declare function bad_name(bad_param: T): void;',
      ], TYPESCRIPT_FILENAME), DECLARED_FUNCTION_FINDINGS),
      ...expectFindings(createCases([
        `${FIRST_COMPONENT}\nconst SecondWidget = (() => <div />) satisfies Callable;`,
      ], TYPESCRIPT_COMPONENT_FILENAME), SECOND_COMPONENT_FINDINGS),
    ],
  });
});
