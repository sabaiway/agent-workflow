import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';

describe('spec:lint-plugin/S6 names-case', () => {
  it('judges binding forms and the two narrow exceptions', async () => {
    const { namesCase } = await import('./names-case.mjs');
    new RuleTester().run('names-case', namesCase, {
      valid: [
        'const itemCount = 1; const read = (itemName) => itemName;',
        'class Widget {} function ReadValue() {}',
        'const Widget = memo(() => 1);',
        'const Widget = styled.div`color: red`;',
        'const MAX_COUNT = 1; const MIN_COUNT = -1; export const DEFAULT_NAME = "name";',
        'const IS_READY = true; const BIG_COUNT = 1n; const TEXT_VALUE = `text`;',
        'import { CONFIG } from "./config.mjs";',
        'const { created_at: createdAt } = item; try {} catch (readError) {}',
      ],
      invalid: [
        'const item_count = 1;', 'const APP_CONFIG = {};', 'const CONFIG = {};',
        'const read = () => { const MAX_COUNT = 1; };',
        'const Widget = 1;', 'const _value = 1;', 'const value_ = 1;',
        'const read = (item_name) => item_name;',
        'const { item_name } = item;', 'try {} catch (read_error) {}',
      ].map((code) => ({ code, errors: [{ message: /name|case|binding/i }] })),
    });
  });
});
