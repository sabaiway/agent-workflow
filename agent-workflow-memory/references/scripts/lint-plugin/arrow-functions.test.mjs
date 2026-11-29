import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';

describe('spec:lint-plugin/S3 arrow-functions', () => {
  it('reports replaceable functions and methods, not the stated exemptions', async () => {
    const { arrowFunctions } = await import('./arrow-functions.mjs');
    new RuleTester().run('arrow-functions', arrowFunctions, {
      valid: [
        'const read = () => 1;',
        'function* read() { yield 1; }',
        'function read() { return this.value; }',
        'function read() { return () => this.value; }',
        'const obj = { read() { return this.value; } };',
        'class Widget { constructor() {} read() {} get value() { return 1; } set value(input) {} }',
        'const obj = { get value() { return 1; }, set value(input) {} };',
        {
          code: 'function read(value: string): string; function read(value: number): number; function read(value: string | number) { return value; }',
          languageOptions: { parser: tseslint.parser },
        },
      ],
      invalid: [
        'function read() { return 1; }',
        'const read = function () { return 1; };',
        'const obj = { read() { return 1; } };',
        'function read() { return function* () { yield this.value; }; }',
      ].map((code) => ({ code, errors: [{ message: /function|arrow|method/i }] })),
    });
  });
});
