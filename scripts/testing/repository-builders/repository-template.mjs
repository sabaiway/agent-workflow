import { chmodSync, cpSync, mkdirSync } from 'node:fs';
import { isAbsolute, join, normalize, sep } from 'node:path';
import { writeFixtureText } from '../../../agent-workflow-kit/references/scripts/test-support/index.mjs';
import { makeFixtureRepo } from '../fixture-repo.mjs';
import {
  GIT_ADD_COMMAND, GIT_COMMIT_ARGUMENTS, GIT_DIRECTORY, GIT_WORKING_DIRECTORY_OPTION, QUIET_INIT_ARGUMENTS,
} from './git-repositories.mjs';
import { removeDirectory } from './temporary-directory.mjs';

const PARENT_SEGMENT = '..';
const TEMPLATE_INIT_ARGUMENTS = Object.freeze([...QUIET_INIT_ARGUMENTS, '--template=']);
const TEMPLATE_ADD_ARGUMENTS = Object.freeze(['--literal-pathspecs', GIT_ADD_COMMAND, '--force', '--']);
const REFRESH_INDEX_ARGUMENTS = Object.freeze(['update-index', '--refresh']);
const COPY_OPTIONS = Object.freeze({ recursive: true, force: false });

const normalizeTemplatePath = (relativePath) => {
  const normalizedPath = normalize(relativePath);
  const [firstSegment] = normalizedPath.split(sep);
  if (isAbsolute(relativePath) || firstSegment === PARENT_SEGMENT || firstSegment === GIT_DIRECTORY) {
    throw new Error(`unsafe repository template path: ${relativePath}`);
  }
  return normalizedPath;
};

const createNewDirectory = (directory) => {
  try {
    mkdirSync(directory);
  } catch (error) {
    throw new Error(`could not create the new directory ${directory}`, { cause: error });
  }
};

const writeTemplateFile = (directory, file) => {
  writeFixtureText(directory, file);
  if (file.mode !== undefined) chmodSync(join(directory, file.relativePath), file.mode);
};

export const makeRepositoryTemplate = ({ directory, runner, files }) => {
  const templateFiles = files.map((file) => ({ ...file, relativePath: normalizeTemplatePath(file.relativePath) }));
  createNewDirectory(directory);
  try {
    makeFixtureRepo(runner, directory, TEMPLATE_INIT_ARGUMENTS);
    for (const file of templateFiles) writeTemplateFile(directory, file);
    const paths = templateFiles.map(({ relativePath }) => relativePath);
    runner([GIT_WORKING_DIRECTORY_OPTION, directory, ...TEMPLATE_ADD_ARGUMENTS, ...paths]);
    runner([GIT_WORKING_DIRECTORY_OPTION, directory, ...GIT_COMMIT_ARGUMENTS]);
  } catch (error) {
    removeDirectory(directory);
    throw error;
  }
  return directory;
};

export const copyRepositoryTemplate = ({ template, directory, runner }) => {
  createNewDirectory(directory);
  cpSync(template, directory, COPY_OPTIONS);
  runner([GIT_WORKING_DIRECTORY_OPTION, directory, ...REFRESH_INDEX_ARGUMENTS]);
  return directory;
};
