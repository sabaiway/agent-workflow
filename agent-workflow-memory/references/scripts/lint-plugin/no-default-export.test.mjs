import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';

describe('spec:lint-plugin/S5 no-default-export', () => {
  it('reports all three default export forms except in exempt files', async () => {
    const { noDefaultExport } = await import('./no-default-export.mjs');
    const exports = ['export default 1;', 'const value = 1; export { value as default };', 'export * as default from "./value.mjs";'];
    const options = [{ files: ['loader.mjs', 'pages/*.mjs'] }];
    new RuleTester().run('no-default-export', noDefaultExport, {
      valid: [
        'export const value = 1;',
        ...['eslint.config.mjs', 'eslint.config.ts', 'loader.mjs', 'pages/home.mjs'].flatMap((file) =>
          exports.map((code) => ({ code, filename: resolve(file), options }))),
      ],
      invalid: exports.map((code) => ({ code, filename: resolve('service.mjs'), options, errors: [{ message: /default/i }] })),
    });
  });
});
