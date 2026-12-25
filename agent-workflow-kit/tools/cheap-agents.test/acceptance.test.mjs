import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { BUNDLED_AGENTS_DIR, kitAgentNames } from '../cheap-agents.mjs';
import { agentsAccepted } from '../cheap-agents-read.mjs';
import {
  AUTHOR_FILE, BUNDLED_FILES, DERIVED_REVIEW, DIRECTORY_KIND, EXECUTOR_FILE, FALLBACK_FILE, FILE_KIND, KIT_FILES, LINK_KIND, OWN_FILE, PIPE_KIND, PLANNED_FILES,
  TRIAGE_FILE, UNREADABLE_FOLDER_KIND,
  composeAgentPath, makeProject, makeStopDependencies, placeEntry,
} from './harness.test.mjs';

const toolsDirectory = join(import.meta.dirname, '..');
const READ_CORE_FILE = 'cheap-agents-read.mjs';
const IMPORTER_ROWS = Object.freeze([
  Object.freeze({ caller: 'the writer', file: 'cheap-agents.mjs' }),
  Object.freeze({ caller: 'the advisor', file: 'recommendations.mjs' }),
  Object.freeze({ caller: 'the danger check', file: 'apply-danger-check.mjs' }),
]);
const MODULE_SUFFIX = '.mjs';
const TEST_SUFFIX = '.test.mjs';
const IMPORT_PATTERN = /import\s*\{[^}]*\bagentsAccepted\b[^}]*\}\s*from\s*'\.\/cheap-agents(?:-read)?\.mjs'/u;
const DECLARATION_PATTERN = /\b(?:const|function)\s+agentsAccepted\b/u;
const TRIAGE_STEM = 'gate-triage';

const ACCEPTANCE_ROWS = Object.freeze([
  Object.freeze({ state: 'an absent path accepts nothing', names: BUNDLED_FILES, accepted: false }),
  Object.freeze({ state: 'a regular kit file accepts', entry: Object.freeze({ file: TRIAGE_FILE, kind: FILE_KIND }), names: BUNDLED_FILES, accepted: true }),
  Object.freeze({ state: 'a regular author.md alone accepts nothing', entry: Object.freeze({ file: AUTHOR_FILE, kind: FILE_KIND }), names: BUNDLED_FILES, accepted: false }),
  Object.freeze({ state: 'a regular executor-fallback.md alone accepts nothing, though its name is given', entry: Object.freeze({ file: FALLBACK_FILE, kind: FILE_KIND }), names: KIT_FILES, accepted: false }),
  Object.freeze({ state: 'a symlink is not followed to its regular file', entry: Object.freeze({ file: EXECUTOR_FILE, kind: LINK_KIND }), names: BUNDLED_FILES, accepted: false }),
  Object.freeze({ state: 'a directory is not taken for a file', entry: Object.freeze({ file: TRIAGE_FILE, kind: DIRECTORY_KIND }), names: BUNDLED_FILES, accepted: false }),
  Object.freeze({ state: 'a fifo is not taken for a file', entry: Object.freeze({ file: TRIAGE_FILE, kind: PIPE_KIND }), names: BUNDLED_FILES, accepted: false }),
  Object.freeze({ state: 'a file outside the given names is not counted', entry: Object.freeze({ file: OWN_FILE, kind: FILE_KIND }), names: BUNDLED_FILES, accepted: false }),
  Object.freeze({ state: 'a given name is judged with no list of its own', entry: Object.freeze({ file: OWN_FILE, kind: FILE_KIND }), names: Object.freeze([OWN_FILE]), accepted: true }),
  Object.freeze({ state: 'no given name accepts nothing, no default list standing in', entry: Object.freeze({ file: TRIAGE_FILE, kind: FILE_KIND }), names: Object.freeze([]), accepted: false }),
  Object.freeze({ state: 'a name is a file name, never a stem', entry: Object.freeze({ file: TRIAGE_FILE, kind: FILE_KIND }), names: Object.freeze([TRIAGE_STEM]), accepted: false }),
]);

const readToolSource = (file) => readFileSync(join(toolsDirectory, file), TEXT_ENCODING);
const listToolModules = () => readdirSync(toolsDirectory, { recursive: true }).filter((file) => file.endsWith(MODULE_SUFFIX) && !file.endsWith(TEST_SUFFIX));
const placeRowEntry = (root, entry) => {
  if (entry === undefined) return {};
  placeEntry(root, entry);
  return makeStopDependencies({ target: composeAgentPath(root, entry.file), kind: entry.kind });
};

describe('agentsAccepted, the component and its acceptance (spec:carriers/S22)', () => {
  for (const { state, entry, names, accepted } of ACCEPTANCE_ROWS) {
    it(state, (context) => {
      const root = makeProject(context);
      const dependencies = placeRowEntry(root, entry);
      assert.equal(agentsAccepted(root, { names, deps: dependencies }), accepted);
    });
  }

  it('the names it is given are every kit agent file, no template body read for them', (context) => {
    const root = makeProject(context, { review: DERIVED_REVIEW });
    assert.deepEqual(kitAgentNames(root, makeStopDependencies({ target: BUNDLED_AGENTS_DIR, kind: UNREADABLE_FOLDER_KIND })), PLANNED_FILES);
  });

  for (const { caller, file } of IMPORTER_ROWS) {
    it(`${caller} imports the one export, never a copy of its own under that name`, () => assert.match(readToolSource(file), IMPORT_PATTERN));
  }

  it('no second module declares it', () => {
    assert.deepEqual(listToolModules().filter((file) => DECLARATION_PATTERN.test(readToolSource(file))), [READ_CORE_FILE]);
  });
});
