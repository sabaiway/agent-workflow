import { noLet } from './no-let.mjs';
import { noClass } from './no-class.mjs';
import { arrowFunctions } from './arrow-functions.mjs';
import { envInEntryFiles } from './env-in-entry-files.mjs';
import { noDefaultExport } from './no-default-export.mjs';
import { namesCase } from './names-case.mjs';
import { importThroughIndex } from './import-through-index.mjs';

export const kitPlugin = {
  meta: { name: 'agent-workflow' },
  rules: {
    'no-let': noLet,
    'no-class': noClass,
    'arrow-functions': arrowFunctions,
    'env-in-entry-files': envInEntryFiles,
    'no-default-export': noDefaultExport,
    'names-case': namesCase,
    'import-through-index': importThroughIndex,
  },
};
