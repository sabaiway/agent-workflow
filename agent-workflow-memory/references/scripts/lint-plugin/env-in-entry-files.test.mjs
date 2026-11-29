import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';

describe('spec:lint-plugin/S4 env-in-entry-files', () => {
  it('reports the specified reads only outside named entry files', async () => {
    const { envInEntryFiles } = await import('./env-in-entry-files.mjs');
    const entry = 'entry.mjs';
    const options = [{ entryFiles: [entry] }];
    const reads = [
      'const value = process.env.PORT;',
      'const value = process["env"];',
      'const { env } = process;',
      'const read = ({ env } = process) => env.PORT;',
      'import { env } from "node:process";',
      'import { env as settings } from "process";',
      'const value = import.meta.env;',
    ];
    new RuleTester().run('env-in-entry-files', envInEntryFiles, {
      valid: reads.map((code) => ({ code, filename: resolve(entry), options })),
      invalid: reads.map((code) => ({
        code, filename: resolve('service.mjs'), options, errors: [{ message: /env/i }],
      })),
    });
  });
});
