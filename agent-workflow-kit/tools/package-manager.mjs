import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PACKAGE_JSON, PNPM_LOCK, YARN_LOCK } from '../references/scripts/shared/index.mjs';

// package manager: the package.json `packageManager` field wins, else the lockfile probe, else npm.
export const detectPackageManager = (cwd, deps = {}) => {
  const read = deps.readFile ?? readFileSync;
  const exists = deps.exists ?? existsSync;
  const fromField = (() => {
    try {
      const pkg = JSON.parse(String(read(join(cwd, PACKAGE_JSON), 'utf8')));
      const pm = typeof pkg.packageManager === 'string' ? pkg.packageManager.split('@')[0] : null;
      return pm === 'pnpm' || pm === 'yarn' || pm === 'npm' ? pm : null;
    } catch {
      return null;
    }
  })();
  if (fromField) return fromField;
  if (exists(join(cwd, PNPM_LOCK))) return 'pnpm';
  if (exists(join(cwd, YARN_LOCK))) return 'yarn';
  return 'npm';
};
