// The op rules through the ensure command: its binding and words there, the two spawned commands and bootstrap.md's run.
// Its place in ENSURE_OPS, the first clause of S16, is held by tools/ensure-configs.test.mjs (ENSURE_OPS.slice(5)).
// Contract: docs/ai/specs/kit/project-rules/rules-ensure.md.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  EMPTY_TEXT, LINE_FEED, SPACE, SUCCESS_EXIT, TEXT_ENCODING,
} from '../../../../scripts/testing/process-text/index.mjs';
import { ENSURE_IMPLEMENTATIONS, main } from '../../ensure-configs.mjs';
import { ensureRules } from '../index.mjs';
import { MISSING_INDEX, THEME_NAMES, kitRoot, makeEngine, makeProject } from '../rules-harness.test.mjs';
import { RULES_COMMAND_FILE } from './harness.test.mjs';

const COMMAND_SCENARIO = 'spec:project-rules/S16 the ensure command runs rules through the project-rules index, and its header row and its --help clause say any other body is replaced with no question and no copy kept, never that an edited one is kept';
const BINDING_CASE = 'the op table holds the very ensureRules of the index, never a second one';
const SPAWN_SCENARIO = 'spec:project-rules/S23 the ensure command spawned on a fixture deployment with an engine fixture lays every theme, and --check spawned after it answers current for every theme with exit 0';
const SPAWN_CASE = 'the engine named by the environment alone supplies lens, never left out because the command kept its environment to itself';
const BOOTSTRAP_SCENARIO = 'spec:project-rules/S25 bootstrap.md step 10 carries the --only rules run, stated for both paths, before its navigator re-run, and step 7 does not';
const BOOTSTRAP_CASE = 'step 10 runs the rules op in both paths before the navigator re-run, never after it, and step 7 has no rules run';

const SPACES_PATTERN = Object.freeze(/\s+/);
const HEADER_ROW_LEAD = '//   rules ';
const HEADER_ROW_PATTERN = Object.freeze(/^\/\/ {3}\S/);
const HEADER_TEXT_PATTERN = Object.freeze(/(?<=<theme>\.md +)\S/);
const HELP_CLAUSE_PATTERN = Object.freeze(/project rules kit file[^;]*/);
const REPLACED_PATTERN = Object.freeze(/any other (?:kit-file )?body (?:is )?replaced(?: by the template)?, with no question and no copy kept/);
const EDIT_KEPT_PATTERN = Object.freeze(/edited one is kept|carries your edit|preserved/);

const ensureCommand = join(kitRoot, 'tools', 'ensure-configs.mjs');
const rulesCommand = join(kitRoot, RULES_COMMAND_FILE);
const foldSpaces = (text) => text.trim().split(SPACES_PATTERN).join(SPACE);
const readHeaderRow = () => {
  const lines = readFileSync(ensureCommand, TEXT_ENCODING).split(LINE_FEED);
  const start = lines.findIndex((line) => line.startsWith(HEADER_ROW_LEAD));
  const end = lines.findIndex((line, index) => index > start && HEADER_ROW_PATTERN.test(line));
  const textColumn = lines[start].search(HEADER_TEXT_PATTERN);
  return foldSpaces(lines.slice(start, end).map((line) => line.slice(textColumn)).join(SPACE));
};
const readHelpClause = () => foldSpaces(main(['--help']).stdout).match(HELP_CLAUSE_PATTERN)?.[0] ?? EMPTY_TEXT;
const commandTextRows = [
  { label: 'the header row of the op', readText: readHeaderRow },
  { label: 'the --help clause naming the project rules kit file', readText: readHelpClause },
];

describe(COMMAND_SCENARIO, () => {
  it(BINDING_CASE, () => {
    assert.equal(ENSURE_IMPLEMENTATIONS.rules, ensureRules);
  });

  for (const { label, readText } of commandTextRows) {
    it(`${label} says any other body is replaced, never that an edited one is kept`, () => {
      const text = readText();
      assert.match(text, REPLACED_PATTERN);
      assert.doesNotMatch(text, EDIT_KEPT_PATTERN);
    });
  }
});

describe(SPAWN_SCENARIO, () => {
  it(SPAWN_CASE, () => {
    const root = makeProject();
    const { env: engineEnvironment, home } = makeEngine();
    const options = { encoding: TEXT_ENCODING, env: { ...engineEnvironment, HOME: home } };
    const laid = spawnSync(process.execPath, [ensureCommand, '--reconcile', '--only', 'rules', '--cwd', root], options);
    assert.equal(laid.status, SUCCESS_EXIT, `${laid.stdout}${laid.stderr}`);
    assert.ok(laid.stdout.split(LINE_FEED).includes('  rules: seeded'), laid.stdout);
    const checked = spawnSync(process.execPath, [rulesCommand, '--check', '--cwd', root], options);
    assert.equal(checked.status, SUCCESS_EXIT, `${checked.stdout}${checked.stderr}`);
    assert.deepEqual(checked.stdout.split(LINE_FEED).filter(Boolean), THEME_NAMES.map((name) => `${name}: current`));
  });
});

const RULES_RUN = 'node ${CLAUDE_SKILL_DIR}/tools/ensure-configs.mjs --reconcile --only rules --cwd <project>';
const NAVIGATOR_RERUN = 're-run the step-7 navigator finalizer';
const BOTH_PATHS = 'In both paths, delegated and fallback';
const STAMP_STEP_LEAD = '10. **Stamp the deployment lineage.**';
const TEMPLATES_STEP_LEAD = '7. **Fill templates**';
const STEP_PATTERN = Object.freeze(/^[0-9]+[.] [*][*]/);
const readStep = (lines, lead) => {
  const start = lines.findIndex((line) => line.startsWith(lead));
  assert.notEqual(start, MISSING_INDEX, lead);
  const end = lines.findIndex((line, index) => index > start && STEP_PATTERN.test(line));
  return lines.slice(start, end === MISSING_INDEX ? undefined : end).join(LINE_FEED);
};

describe(BOOTSTRAP_SCENARIO, () => {
  it(BOOTSTRAP_CASE, () => {
    const lines = readFileSync(join(kitRoot, 'references', 'modes', 'bootstrap.md'), TEXT_ENCODING).split(LINE_FEED);
    const stampStep = readStep(lines, STAMP_STEP_LEAD);
    const rulesRunIndex = stampStep.indexOf(RULES_RUN);
    assert.ok(stampStep.includes(BOTH_PATHS), stampStep);
    assert.ok(rulesRunIndex !== MISSING_INDEX && rulesRunIndex < stampStep.indexOf(NAVIGATOR_RERUN), stampStep);
    assert.equal(readStep(lines, TEMPLATES_STEP_LEAD).includes('--only rules'), false);
  });
});
