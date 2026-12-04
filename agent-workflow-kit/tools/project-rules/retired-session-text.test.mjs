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

const SCENARIO = 'spec:story-flow/S6 the section priors retire with the region: no kit or engine file ships the five-session body or the one-task-per-session sentence, and a deployed docs/ai/rules/story-sessions.md holding either is replaced by the four-session template through the rules op';
const SCAN_TITLE = 'no kit or engine file ships the five-session body or the one-task-per-session sentence';
const REPLACEMENT_SUFFIX = 'is replaced by the four-session template';
const FIVE_SESSIONS_LABEL = 'the five-session body';
const ONE_TASK_LABEL = 'the one-task-per-session sentence';
const FOUR_SESSIONS_PHRASE = 'runs as four sessions';
const FIVE_SESSIONS_PHRASE = 'runs as five sessions';
const ONE_TASK_CLAUSE = 'it is one task per session';
const ONE_TASK_SENTENCE = `Inside the tests and code sessions ${ONE_TASK_CLAUSE}.\n`;
const RETIRED_PHRASES = Object.freeze([FIVE_SESSIONS_PHRASE, ONE_TASK_CLAUSE]);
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
    rewrite: (templateText) => templateText.replace(FOUR_SESSIONS_PHRASE, FIVE_SESSIONS_PHRASE),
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
    it(`${storySessionsKitFile} holding ${label} ${REPLACEMENT_SUFFIX}`, async (testContext) => {
      const template = await readThemeTemplate(STORY_SESSIONS_THEME_NAME);
      const templateText = template.toString(TEXT_ENCODING);
      const deployedBody = rewrite(templateText);
      assert.notEqual(deployedBody, templateText);
      const { lines, root } = await runEnsure(testContext, { [storySessionsKitFile]: deployedBody });
      const replacedLine = await composeReplacedLine(STORY_SESSIONS_THEME_NAME);
      assert.ok(lines.includes(replacedLine), replacedLine);
      assert.deepEqual(readFileSync(join(root, storySessionsKitFile)), template);
    });
  }
});
