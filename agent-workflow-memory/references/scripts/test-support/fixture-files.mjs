import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const STRING_TYPE = 'string';

export const writeFixtureText = (rootDirectory, { relativePath, text }) => {
  const file = join(rootDirectory, relativePath);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};
export const writeFixtureJson = (rootDirectory, { relativePath, document }) => writeFixtureText(rootDirectory, { relativePath, text: JSON.stringify(document) });
export const writeFixtureDocument = (rootDirectory, { relativePath, document }) => {
  if (typeof document === STRING_TYPE) return writeFixtureText(rootDirectory, { relativePath, text: document });
  return writeFixtureJson(rootDirectory, { relativePath, document });
};
