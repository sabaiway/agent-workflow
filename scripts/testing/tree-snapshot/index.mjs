import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, readlinkSync } from 'node:fs';
import { join } from 'node:path';

const DIGEST_ALGORITHM = 'sha256';
const DIGEST_ENCODING = 'hex';
const ROOT_PATH = '';
const PATH_SEPARATOR = '/';
const FIELD_SEPARATOR = '\t';
const RAW_TARGET = 'buffer';
const LINK_KIND = 'link';
const DIRECTORY_KIND = 'directory';
const FILE_KIND = 'file';
const OTHER_KIND = 'other';

const composeLine = (fields) => fields.join(FIELD_SEPARATOR);
const digest = (content) => createHash(DIGEST_ALGORITHM).update(content).digest(DIGEST_ENCODING);
const snapshotDirectory = (root, directory) => readdirSync(join(root, directory)).sort().flatMap((name) => {
  const relativePath = directory === ROOT_PATH ? name : `${directory}${PATH_SEPARATOR}${name}`;
  const path = join(root, relativePath);
  const status = lstatSync(path);
  if (status.isSymbolicLink()) return [composeLine([relativePath, LINK_KIND, digest(readlinkSync(path, RAW_TARGET))])];
  if (status.isDirectory()) return [composeLine([relativePath, DIRECTORY_KIND]), ...snapshotDirectory(root, relativePath)];
  if (!status.isFile()) return [composeLine([relativePath, OTHER_KIND])];
  return [composeLine([relativePath, FILE_KIND, digest(readFileSync(path))])];
});

export const snapshotTree = (root) => snapshotDirectory(root, ROOT_PATH);
