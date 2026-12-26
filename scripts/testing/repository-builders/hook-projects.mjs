import {
  lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import {
  SETTINGS, SETTINGS_LOCAL, WORKFLOW_STAMP,
} from '../../../agent-workflow-kit/references/scripts/shared/index.mjs';
import { writeFixtureText } from '../../../agent-workflow-kit/references/scripts/test-support/index.mjs';
import { EXPECTED_WORKFLOW_VERSION } from '../../../agent-workflow-kit/tools/velocity-profile.mjs';
import { LINE_FEED } from '../process-text/index.mjs';
import { makeTemporaryDirectory } from './temporary-directory.mjs';

const JSON_INDENT = 2;
const LINK_BACKING = 'backing';
const LINK_BACKING_TEXT = `untouched${LINE_FEED}`;
const PARENT_DIRECTORY_OPTIONS = Object.freeze({ recursive: true });

const composeSettingsText = (settings) => (settings === undefined
  ? undefined
  : `${JSON.stringify(settings, undefined, JSON_INDENT)}${LINE_FEED}`);

export const makeHookProject = (context, {
  hookLocation, settings, local, hook, stamp = EXPECTED_WORKFLOW_VERSION,
} = {}) => {
  const root = makeTemporaryDirectory(context);
  const files = [
    { relativePath: WORKFLOW_STAMP, text: `${stamp}${LINE_FEED}` },
    { relativePath: SETTINGS, text: composeSettingsText(settings) },
    { relativePath: SETTINGS_LOCAL, text: composeSettingsText(local) },
    { relativePath: hookLocation, text: hook },
  ];
  for (const file of files.filter(({ text }) => text !== undefined)) writeFixtureText(root, file);
  return root;
};

const plantLink = ({ root, path, backing }) => {
  const link = join(root, path);
  mkdirSync(dirname(link), PARENT_DIRECTORY_OPTIONS);
  symlinkSync(backing, link);
};

export const plantFileLink = (root, path) => {
  const backing = join(root, LINK_BACKING);
  writeFileSync(backing, LINK_BACKING_TEXT);
  plantLink({ root, path, backing });
};

export const plantDirectoryLink = (root, path) => {
  const backing = join(root, LINK_BACKING);
  mkdirSync(backing);
  plantLink({ root, path, backing });
};

export const readProjectTree = (root) => readdirSync(root).sort().map((name) => {
  const path = join(root, name);
  const status = lstatSync(path);
  const entry = { name, mode: status.mode, inode: status.ino };
  if (status.isSymbolicLink()) return { ...entry, link: readlinkSync(path) };
  if (status.isDirectory()) return { ...entry, children: readProjectTree(path) };
  return { ...entry, bytes: readFileSync(path) };
});
