import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const MODULE_EXTENSION = '.mjs';
const TEST_EXTENSION = '.test.mjs';
export const listModuleSources = (directory) => readdirSync(directory, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith(MODULE_EXTENSION) && !entry.name.endsWith(TEST_EXTENSION))
  .map((entry) => join(entry.parentPath, entry.name));
