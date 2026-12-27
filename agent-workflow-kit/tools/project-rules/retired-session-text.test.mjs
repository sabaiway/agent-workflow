import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { NODE_MODULES } from '../../references/scripts/shared/index.mjs';
import {
  composeReplacedLine, DERIVED_PATHS, FIXTURES_DIRECTORY, engineRoot, kitRoot, listFilesUnder,
  readThemeTemplate, runEnsure, STORY_SESSIONS_THEME_NAME, TEXT_ENCODING,
} from './rules-harness.test.mjs';

const SCENARIO = 'spec:story-flow/S6 the section priors retire with the region: no kit or engine file but a changelog and a fixture ships the five-session body, the four-session body or the one-task-per-session sentence, and a deployed docs/ai/rules/story-sessions.md holding the five-session body or that sentence is replaced by the current template through the rules op';
const SCAN_TITLE = 'catches a kit or engine file, neither a changelog nor a fixture, that still states the five-session, the four-session or the one-task-per-session text';
const REPLACEMENT_TITLE = 'catches a deployed theme file kept in place, or replaced with no report of it, while it holds';
const FIVE_SESSIONS_LABEL = 'the five-session body';
const ONE_TASK_LABEL = 'the one-task-per-session sentence';
const SESSION_COUNT_PATTERN = Object.freeze(/runs (?:as|in) \w+ sessions/);
const FIVE_SESSIONS_PHRASE = 'runs as five sessions';
const ONE_TASK_CLAUSE = 'it is one task per session';
const ONE_TASK_SENTENCE = `Inside the tests and code sessions ${ONE_TASK_CLAUSE}.\n`;
const FOUR_SESSIONS_PHRASES = Object.freeze(['as four sessions', 'four story sessions', 'tests-only session', 'never share a session']);
const RETIRED_PHRASES = Object.freeze([FIVE_SESSIONS_PHRASE, ...FOUR_SESSIONS_PHRASES, ONE_TASK_CLAUSE]);
const PRUNED_DIRECTORY_NAMES = Object.freeze([NODE_MODULES, FIXTURES_DIRECTORY]);
const DOT_PREFIX = '.';
const CHANGELOG_NAME = 'CHANGELOG.md';
const PRIORS_FILE = 'tools/project-rules/rules-priors.mjs';
const KIT_WALK_MESSAGE = 'the walk reaches the kit rules-priors module';
const ENGINE_WALK_MESSAGE = 'the walk reaches an engine file';

const suitePath = fileURLToPath(import.meta.url);
const { kit: storySessionsKitFile } = DERIVED_PATHS[STORY_SESSIONS_THEME_NAME];
const retiredBodies = Object.freeze([
  Object.freeze({
    label: FIVE_SESSIONS_LABEL,
    rewrite: (templateText) => templateText.replace(SESSION_COUNT_PATTERN, FIVE_SESSIONS_PHRASE),
  }),
  Object.freeze({
    label: ONE_TASK_LABEL,
    rewrite: (templateText) => `${templateText.trimEnd()} ${ONE_TASK_SENTENCE}`,
  }),
]);

const isPrunedDirectory = (directoryPath) => {
  const directoryName = basename(directoryPath);
  return PRUNED_DIRECTORY_NAMES.includes(directoryName) || directoryName.startsWith(DOT_PREFIX);
};

const isScannedFile = (filePath) => filePath !== suitePath && basename(filePath) !== CHANGELOG_NAME;

const listShippedFiles = (packageRoot) => listFilesUnder(packageRoot, isPrunedDirectory).filter(isScannedFile);

const containsRetiredPhrase = (filePath) => {
  const fileText = readFileSync(filePath, TEXT_ENCODING);
  return RETIRED_PHRASES.some((phrase) => fileText.includes(phrase));
};

describe(SCENARIO, () => {
  it(SCAN_TITLE, () => {
    const kitFiles = listShippedFiles(kitRoot);
    const engineFiles = listShippedFiles(engineRoot);
    assert.ok(kitFiles.includes(join(kitRoot, PRIORS_FILE)), KIT_WALK_MESSAGE);
    assert.ok(engineFiles.length, ENGINE_WALK_MESSAGE);
    assert.deepEqual([...kitFiles, ...engineFiles].filter(containsRetiredPhrase), []);
  });

  for (const { label, rewrite } of retiredBodies) {
    it(`${REPLACEMENT_TITLE} ${label}`, async (testContext) => {
      const template = await readThemeTemplate(STORY_SESSIONS_THEME_NAME);
      const templateText = template.toString(TEXT_ENCODING);
      const deployedBody = rewrite(templateText);
      assert.notEqual(deployedBody, templateText);
      const { lines, root } = await runEnsure(testContext, { [storySessionsKitFile]: deployedBody });
      assert.deepEqual(lines.filter((line) => line.startsWith(storySessionsKitFile)), [composeReplacedLine(STORY_SESSIONS_THEME_NAME)]);
      assert.deepEqual(readFileSync(join(root, storySessionsKitFile)), template);
    });
  }
});
