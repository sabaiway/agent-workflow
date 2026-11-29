import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';

describe('spec:lint-plugin/S2 no-class', () => {
  it('allows only classes extending an allowed bare name', async () => {
    const { noClass } = await import('./no-class.mjs');
    new RuleTester().run('no-class', noClass, {
      valid: [
        'class Failure extends Error {}',
        'const Failure = class extends Error {};',
        { code: 'class Widget extends Component {}', options: [{ allowedBaseClasses: ['Component'] }] },
      ],
      invalid: [
        'class Widget {}', 'const Widget = class {};',
        'class Widget extends Component {}', 'class Widget extends library.Error {}',
        'class Widget extends getBase() {}',
      ].map((code) => ({ code, errors: [{ message: /class/i }] })),
    });
  });
});
