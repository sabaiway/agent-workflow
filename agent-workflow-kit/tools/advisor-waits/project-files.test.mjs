// Contract: docs/ai/specs/kit/advisor-waits.md
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fixtures, makeRepository, skipWithoutGit } from '../../../scripts/testing/hostile-git/index.mjs';
import { LINE_FEED, SPACE } from '../../../scripts/testing/process-text/index.mjs';
import {
  GIT_HEAD, GIT_LIST_FILES_COMMAND, GIT_REVISION_COMMAND,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { resolveGitLocation } from '../git-env.mjs';
import { enumerateIndex } from '../source-size-scope.mjs';

const PROJECT_LABEL = 'project-files';
const PROJECT_ROOT = '.';
const FILE_TEXT = 'content\n';
const INDEX_PATH_SEPARATOR = '\t';

const REGULAR_MODE = '100644';
const EXECUTABLE_MODE = '100755';
const LINK_MODE = '120000';
const SUBMODULE_MODE = '160000';
const MERGED_STAGE = 0;
const CONFLICT_STAGES = Object.freeze([1, 2, 3]);

const EMPTY_INDEX_ARGUMENTS = Object.freeze(['read-tree', '--empty']);
const STORE_TEXT_ARGUMENTS = Object.freeze(['hash-object', '-w', '--stdin']);
const FILL_INDEX_ARGUMENTS = Object.freeze(['update-index', '--index-info']);

const SOURCE_PATH = 'src/a.py';
const NESTED_PROJECT = 'app';

const LOCATION_FAILURE = 'the location query was refused';
const INDEX_FAILURE = 'the index read was refused';

const makeEntries = (paths, mode = REGULAR_MODE) => paths.map((path) => ({ path, mode, stage: MERGED_STAGE }));

const fillIndex = (repository, entries) => {
  const commit = repository.checkGit([GIT_REVISION_COMMAND, GIT_HEAD]);
  const storedText = repository.checkGit(STORE_TEXT_ARGUMENTS, { input: FILE_TEXT });
  const records = entries.map(({ path, mode, stage }) => {
    const objectName = mode === SUBMODULE_MODE ? commit : storedText;
    return [mode, objectName, stage].join(SPACE) + INDEX_PATH_SEPARATOR + path;
  });
  repository.checkGit(EMPTY_INDEX_ARGUMENTS);
  repository.checkGit(FILL_INDEX_ARGUMENTS, { input: records.join(LINE_FEED) });
};

const makeProject = ({ entries = [], untrackedPaths = [], projectFolder = PROJECT_ROOT }) => {
  const repository = makeRepository(PROJECT_LABEL);
  fillIndex(repository, entries);
  for (const path of untrackedPaths) repository.writeFile(path, FILE_TEXT);
  return { ...repository, workingDirectory: join(repository.directory, projectFolder) };
};

const makeTrackedProject = (paths) => () => makeProject({ entries: makeEntries(paths) });

const makeFailFirstSpawn = () => {
  const failures = [{ error: new Error(LOCATION_FAILURE) }];
  return (...spawnArguments) => failures.pop() ?? spawnSync(...spawnArguments);
};

const makeFailIndexSpawn = () => (...spawnArguments) => {
  const [, [verb]] = spawnArguments;
  return verb === GIT_LIST_FILES_COMMAND ? { error: new Error(INDEX_FAILURE) } : spawnSync(...spawnArguments);
};

const makeRealSpawn = () => spawnSync;

const startCase = (context, makeFixture) => {
  const fixture = makeFixture();
  context.after(fixture.remove);
  return fixture;
};

const answerCases = [
  {
    title: 'is false outside a repository, where every state but a work tree throws',
    makeFixture: fixtures.notARepository, expected: false,
  },
  {
    title: 'is false over an empty index, where asking that every entry counts passes over none',
    makeFixture: makeTrackedProject([]), expected: false,
  },
  {
    title: 'is false over the kit\'s own files alone, where the registry of the kit\'s paths is not asked',
    makeFixture: makeTrackedProject([
      'docs/ai/probe.py', 'scripts/agent-workflow/run.mjs', 'AGENTS.md', '.claude/settings.json', '.github/copilot-instructions.md',
    ]),
    expected: false,
  },
  {
    title: 'is false over .claude/hooks/check.mjs alone, where only the kit\'s own paths are asked, not the other tools\' ones',
    makeFixture: makeTrackedProject(['.claude/hooks/check.mjs']), expected: false,
  },
  {
    title: 'is false over .github/copilot-tool.js alone, where the wildcard pattern is compared as plain text',
    makeFixture: makeTrackedProject(['.github/copilot-tool.js']), expected: false,
  },
  {
    title: 'is false over .aider.input.history alone, where only the folder patterns are asked',
    makeFixture: makeTrackedProject(['.aider.input.history']), expected: false,
  },
  {
    title: 'is false over README.md, NOTES.MD, package.json and .github/workflows/ci.yml alone, where the case of an extension counts',
    makeFixture: makeTrackedProject(['README.md', 'NOTES.MD', 'package.json', '.github/workflows/ci.yml']), expected: false,
  },
  {
    title: 'is false over the other listed types alone, where the list stops at .md, .json and .yml or the extension opens at the first dot',
    makeFixture: makeTrackedProject(['notes.txt', 'settings.local.yaml', 'pyproject.toml', 'yarn.lock']), expected: false,
  },
  {
    title: 'is false over Makefile, one in a folder with a dot, and .gitignore alone, where a leading dot or a folder\'s dot opens an extension',
    makeFixture: makeTrackedProject(['Makefile', 'build.d/Makefile', '.gitignore']), expected: false,
  },
  {
    title: 'is false over a name that ends in its dot, where the bare dot is an unlisted extension',
    makeFixture: makeTrackedProject(['draft.']), expected: false,
  },
  {
    title: 'is false over a link and a submodule alone, where the name decides without the mode',
    makeFixture: () => makeProject({
      entries: [...makeEntries(['link.py'], LINK_MODE), ...makeEntries(['module.py'], SUBMODULE_MODE)],
    }),
    expected: false,
  },
  {
    title: 'is false over an untracked source file, where the folder is read in place of the index',
    makeFixture: () => makeProject({ untrackedPaths: [SOURCE_PATH] }), expected: false,
  },
  {
    title: 'is false in a project folder whose repository tracks a source file outside it alone, where the top of the work tree is read',
    makeFixture: () => makeProject({
      entries: makeEntries([SOURCE_PATH]), untrackedPaths: [`${NESTED_PROJECT}/main.py`], projectFolder: NESTED_PROJECT,
    }),
    expected: false,
  },
  {
    title: 'is true over src/a.py between two documents, where every entry, the first or the last decides',
    makeFixture: makeTrackedProject(['AGENTS.md', SOURCE_PATH, 'yarn.lock']), expected: true,
  },
  {
    title: 'is true over src/a.py in conflict, where a conflict is refused or its stages are left out',
    makeFixture: () => makeProject({
      entries: CONFLICT_STAGES.map((stage) => ({ path: SOURCE_PATH, mode: REGULAR_MODE, stage })),
    }),
    expected: true,
  },
  {
    title: 'is true over .github/other.js alone, where the whole .github folder is left out',
    makeFixture: makeTrackedProject(['.github/other.js']), expected: true,
  },
  {
    title: 'is true over scripts/agent-workflow-tools/main.py alone, where a pattern is compared as a bare prefix',
    makeFixture: makeTrackedProject(['scripts/agent-workflow-tools/main.py']), expected: true,
  },
  {
    title: 'is true over packages/app/.claude/hooks/check.mjs alone, where a pattern is matched at any depth, not from the project root',
    makeFixture: makeTrackedProject(['packages/app/.claude/hooks/check.mjs']), expected: true,
  },
  {
    title: 'is true over an extension nobody listed, where a list of known source types decides',
    makeFixture: makeTrackedProject(['src/main.unheard']), expected: true,
  },
  {
    title: 'is true over an executable file alone, where only mode 100644 is a regular file',
    makeFixture: () => makeProject({ entries: makeEntries(['tool.py'], EXECUTABLE_MODE) }), expected: true,
  },
];

const locationCases = [
  {
    title: 'throws the cause of a location query that fails once, where the index read that asks again answers',
    makeFixture: fixtures.workTree, makeSpawn: makeFailFirstSpawn,
  },
  {
    title: 'throws the cause over a bare repository, where no work tree reads as no project file',
    makeFixture: fixtures.bare, makeSpawn: makeRealSpawn,
  },
  {
    title: 'throws the cause under a GIT_DIR of another repository, where the given environment is dropped or stripped',
    makeFixture: fixtures.redirectedGitDir, makeSpawn: makeRealSpawn,
  },
];

describe('spec:advisor-waits/S6 hasTrackedProjectFile', { skip: skipWithoutGit }, () => {
  for (const { title, makeFixture, expected } of answerCases) {
    it(title, async (context) => {
      const { workingDirectory, environment } = startCase(context, makeFixture);
      const { hasTrackedProjectFile } = await import('./index.mjs');
      assert.equal(hasTrackedProjectFile(workingDirectory, { spawn: spawnSync, env: environment }), expected);
    });
  }

  for (const { title, makeFixture, makeSpawn } of locationCases) {
    it(title, async (context) => {
      const { workingDirectory, environment } = startCase(context, makeFixture);
      const { cause } = resolveGitLocation(workingDirectory, { spawn: makeSpawn(), env: environment });
      const { hasTrackedProjectFile } = await import('./index.mjs');
      assert.throws(() => hasTrackedProjectFile(workingDirectory, { spawn: makeSpawn(), env: environment }), (error) => {
        assert.ok(error.message.includes(cause), `${error.message} does not name ${cause}`);
        return true;
      });
    });
  }

  it('throws the index read\'s own error unchanged over a work tree, where it is wrapped or reads as no project file', async (context) => {
    const { workingDirectory, environment } = startCase(context, fixtures.workTree);
    const dependencies = { spawn: makeFailIndexSpawn(), env: environment };
    const readThrownError = () => {
      try {
        return enumerateIndex(workingDirectory, dependencies);
      } catch (error) {
        return error;
      }
    };
    const indexError = readThrownError();
    assert.ok(indexError.message.includes(INDEX_FAILURE), indexError.message);
    const { hasTrackedProjectFile } = await import('./index.mjs');
    assert.throws(() => hasTrackedProjectFile(workingDirectory, dependencies), indexError);
  });
});
