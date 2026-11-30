import { lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { DOCS_TREE, GATES, PACKAGE_JSON, WORKFLOW_STAMP } from '../../references/scripts/shared/index.mjs';
import { kebabIdOf } from '../gates-init.mjs';
import { EXPECTED_WORKFLOW_VERSION } from '../velocity-profile.mjs';

export const NPM_RUN = 'COREPACK_ENABLE_NETWORK=0 npm run --if-present=false';

export const newRoot = (context) => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'script-gate project-')));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
};

export const write = (root, { path, body }) => {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof body === 'string' ? body : JSON.stringify(body));
  return file;
};

export const deploy = (context, { manifest, declaration } = {}) => {
  const root = newRoot(context);
  mkdirSync(join(root, DOCS_TREE), { recursive: true });
  write(root, { path: WORKFLOW_STAMP, body: `${EXPECTED_WORKFLOW_VERSION}\n` });
  if (manifest !== undefined) write(root, { path: PACKAGE_JSON, body: manifest });
  if (declaration !== undefined) write(root, { path: GATES, body: declaration });
  return root;
};

const describeFile = (file) => {
  const stat = lstatSync(file);
  if (stat.isSymbolicLink()) return ['link', readlinkSync(file)];
  if (stat.isDirectory()) return ['directory'];
  return ['file', readFileSync(file).toString('base64')];
};

export const snapshotTree = (root) => Object.fromEntries(
  readdirSync(root, { recursive: true, withFileTypes: true }).map((entry) => join(entry.parentPath, entry.name))
    .sort().map((file) => [relative(root, file), describeFile(file)]),
);

export const npmEntry = (name) => ({
  id: kebabIdOf(name), title: `Project script ${name}`, cmd: `${NPM_RUN} ${name}`,
});
