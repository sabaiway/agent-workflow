import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';

const FOREIGN_FILE = '"../other/value.js"';

describe('spec:lint-plugin/S7 import-through-index', () => {
  it('requires the outermost foreign module door, even for extensionless imports', async () => {
    const { importThroughIndex } = await import('./import-through-index.mjs');
    const root = mkdtempSync(join(tmpdir(), 'lint-door-'));
    try {
      const paths = [
        'own/index.mjs', 'own/entry.mjs', 'own/helper.mjs',
        'other/index.ts', 'other/value.ts', 'other/nested/index.mjs',
        'other/nested/value.mjs', 'plain/value.mjs',
      ];
      for (const path of paths) {
        const file = join(root, path);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, '');
      }
      const filename = join(root, 'own/entry.mjs');
      new RuleTester().run('import-through-index', importThroughIndex, {
        valid: [
          'import "../other/index.js";', 'import "../other/index";', 'import "../other";',
          'import "./helper.mjs";', 'import "../plain/value.mjs";',
          'import "eslint";', 'import "node:path";',
        ].map((code) => ({ code, filename })),
        invalid: [
          `import ${FOREIGN_FILE};`, `require(${FOREIGN_FILE});`,
          `import(${FOREIGN_FILE});`, `export * from ${FOREIGN_FILE};`,
          'import "../other/nested/index.mjs";', 'import "../other/value";',
          'import "../other/missing.js";',
        ].map((code) => ({ code, filename, errors: [{ message: /index|import/i }] })),
      });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
