import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const FIXTURE_PREFIX = 'test-fixture-';
const REMOVE_DIRECTORY_OPTIONS = Object.freeze({ recursive: true, force: true });

export const removeDirectory = (directory) => rmSync(directory, REMOVE_DIRECTORY_OPTIONS);

export const makeTemporaryDirectory = (context) => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), FIXTURE_PREFIX)));
  context.after(() => removeDirectory(root));
  return root;
};

export const OPEN_ACCESS = 'open';
export const DENIED_ACCESS = 'denied';
export const NO_PERMISSIONS = 0o000;
const ROOT_USER = 0;
const ROOT_READS = 'root can read a mode-000 file';

export const skipWhereRootReads = (context, row) => {
  if (row.access !== DENIED_ACCESS || process.getuid?.() !== ROOT_USER) return false;
  context.skip(ROOT_READS);
  return true;
};
