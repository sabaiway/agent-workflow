import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixtures, skipWithoutGit } from '../../scripts/testing/hostile-git/index.mjs';
import { EMPTY_TEXT, LINE_FEED, SPACE, SUCCESS_EXIT, TEXT_ENCODING, TEXT_TYPE } from '../../scripts/testing/process-text/index.mjs';
import { GIT_DIRECTORY } from '../../scripts/testing/repository-builders/index.mjs';
import { snapshotTree } from '../../scripts/testing/tree-snapshot/index.mjs';
import { EPIC_KEYS, TASK_KEYS } from '../test/tier-walk-harness.test.mjs';
import { COMMANDS, READ_ONLY, commandFor } from './commands.mjs';
import { shellQuoteArg } from './repo-lex.mjs';
import { main } from './tier-guide.mjs';
import {
  CELL_NAMES, DIRECTORY_OPTION, FACT_KIND, FORMAT_ARGUMENTS, JSON_FORMAT, JSON_OPTION, PLAIN_FORMAT, RUN_KIND, WRITE_KIND,
  captureRender, captureRun, composeToolCommand, listActions, makeStageRepository,
} from './tier-guide-harness.test.mjs';

const ENTRY_FILE = 'tier-guide.mjs';
const UNKNOWN_OPTION = '--bogus';
const HELP_OPTION = '--help';
const SHORT_HELP_OPTION = '-h';
const REFUSED_EXIT = 1;
const USAGE_EXIT = 2;
const FIRST_CELL = 'E1-absent';
const STAGED_LEFTOVER_CELL = 'E3-leftover-staged';
const ACCESS_REFUSED = 'EACCES';
const UNREADABLE = 'unreadable';
const DIGEST_ALGORITHM = 'sha256';
const DIGEST_ENCODING = 'hex';
const FIRST_TIER_LINE = 1;
const ENVELOPE_KEYS = ['schema', 'command', 'dir', 'tier', 'states', 'entries', 'skipped'];
const STATE_KEYS = ['reader', 'file', 'cause', 'next'];
const ENTRY_KEYS = ['stage', 'id', 'path', 'cause', 'fact', 'residual', 'actions', 'stories'];
const STORY_KEYS = ['id', 'plan', 'stage', 'residual', 'actions'];
const ACTION_KEYS = ['kind', 'text', 'command'];
const KINDS = [RUN_KIND, WRITE_KIND, FACT_KIND];
const ROUTER_LINE = 'read-only — read `${CLAUDE_SKILL_DIR}/references/modes/tier.md` before acting.';
const RUN_LINE = 'node ${CLAUDE_SKILL_DIR}/tools/tier-guide.mjs --dir <project> --json';
const HELP_FLAGS = [HELP_OPTION, SHORT_HELP_OPTION];
const HELP_REFUSAL = '--help is answered only';
const USAGE_REFUSALS = [
  { argumentsList: [DIRECTORY_OPTION], refusalPart: DIRECTORY_OPTION },
  { argumentsList: [DIRECTORY_OPTION, JSON_OPTION], refusalPart: DIRECTORY_OPTION },
  { argumentsList: ['--format=json'], refusalPart: '--format=json' },
  { argumentsList: [JSON_OPTION, 'extra'], refusalPart: 'extra' },
  { argumentsList: [HELP_OPTION, JSON_OPTION], refusalPart: HELP_REFUSAL },
  { argumentsList: [SHORT_HELP_OPTION, DIRECTORY_OPTION, '.'], refusalPart: HELP_REFUSAL },
  { argumentsList: [HELP_OPTION, HELP_OPTION], refusalPart: HELP_REFUSAL },
];
const PROJECT_NAME = 'PROJECT';
const NOT_A_REPOSITORY_PATTERN = /^PROJECT is not a git work tree \(not-a-repository: [\s\S]+\)\n?$/;
const UNKNOWN_OPTION_PATTERN = /^unknown argument "--bogus"[^\n]*\n$/;
const TIER_SENTENCES = [/^An epic is /, /^A story is /, /^A task is /,
  /^A story runs in two sessions: spec and plan, then tests, code, diff review \+ release \+ record in one\.$/];
const TEMPLATE_NAMES = ['EPIC_TEMPLATE.md', 'TASK_TEMPLATE.md'];
const TASK_KEYS_HEADING = 'Task template keys:';
const POINTER_TOOL = 'recommendations.mjs';
const NUMBERED_LINE = /^\s+\d+\. /;
const HEADING_LINE = /^\s+(?:epic |story |placeholder |accepted: )/;
const TASK_LINE_START = 'A task is ';
const TASK_LINE = 'A task is one row of a story\'s plan, handed out in one prompt from the task template; the story commits once, after its diff review.';
const TASK_MEANINGS = {
  TASK_NAME: /the task in a few plain words/,
  PLAN_PATH: /the plan under docs\/plans that carries the row/,
  ROW_LINE: /the ledger row, copied verbatim/,
  FILE_PATH: /a path the carrier may write, one line per path, none ignored by git/,
  SCENARIO_LINE: /a scenario line of the governing spec, verbatim, or the acceptance bullet of a plan that governs none/,
  RUN_COMMAND: /a command line the carrier runs, the row's tests/,
  FORBIDDEN_COMMAND: /a command the carrier must not run, such as git commit before the diff review/,
};

const toolsDirectory = dirname(fileURLToPath(import.meta.url));

const joinWords = (line) => line.trim().replace(/\s+/g, SPACE);
const pointerStart = joinWords(composeToolCommand(toolsDirectory, [POINTER_TOOL]));
const composePointer = (directory) => composeToolCommand(toolsDirectory, [POINTER_TOOL, '--cwd', shellQuoteArg(directory)]);
const readKey = (line) => line.trim().split(':')[0];
const numberActions = (actions) => actions.map(({ text, command }, index) => [`${index + 1}. ${text}`, ...(command === null ? [] : [command])]);
const listPrintedActions = ({ entries }) => entries.flatMap(({ stories, actions }) =>
  [...stories.flatMap((story) => numberActions(story.actions)), ...numberActions(actions)]);
const readActionBlocks = (lines) => {
  const starts = lines.flatMap((line, index) => ([NUMBERED_LINE, HEADING_LINE].some((pattern) => pattern.test(line)) ? [index] : []));
  return starts.map((start, index) => lines.slice(start, starts[index + 1]))
    .filter(([firstLine]) => NUMBERED_LINE.test(firstLine))
    .map(([firstLine, ...commandLines]) => [firstLine.trimStart(), ...commandLines]);
};
const hideDirectory = (text, directory) => text.replace(directory, () => PROJECT_NAME);

const readFileContent = (path) => {
  try {
    return readFileSync(path);
  } catch (error) {
    if (error.code === ACCESS_REFUSED) return UNREADABLE;
    throw error;
  }
};
const snapshotWorkTree = (root, directory = EMPTY_TEXT) => readdirSync(join(root, directory)).sort()
  .filter((name) => directory !== EMPTY_TEXT || name !== GIT_DIRECTORY)
  .flatMap((name) => {
    const relativePath = join(directory, name);
    const path = join(root, relativePath);
    const status = lstatSync(path);
    const signature = `${status.mode}:${status.size}:${status.mtimeMs}`;
    if (status.isDirectory()) return [[relativePath, signature], ...snapshotWorkTree(root, relativePath)];
    const content = status.isFile() ? readFileContent(path) : EMPTY_TEXT;
    return [[relativePath, signature, createHash(DIGEST_ALGORITHM).update(content).digest(DIGEST_ENCODING)]];
  });
const snapshotRepository = ({ directory }) => ({
  git: snapshotTree(join(directory, GIT_DIRECTORY)),
  workTree: snapshotWorkTree(directory),
});

const renderFormat = (repository, format) => {
  const run = captureRender(main, { repository, format });
  return { ...run, snapshotAfter: snapshotRepository(repository) };
};
const buildCell = (cell) => {
  const repository = makeStageRepository(cell);
  try {
    const snapshotBefore = snapshotRepository(repository);
    const plain = renderFormat(repository, PLAIN_FORMAT);
    const json = renderFormat(repository, JSON_FORMAT);
    return [cell, { repository, directory: repository.directory, snapshotBefore, plain, json }];
  } catch (error) {
    repository.remove();
    throw error;
  }
};
const removeCells = (cells) => {
  for (const [, { repository }] of cells) repository.remove();
};
const buildCells = (cellNames) => {
  const cells = [];
  try {
    for (const cell of cellNames) cells.push(buildCell(cell));
  } catch (error) {
    removeCells(cells);
    throw error;
  }
  return cells;
};

const builtCells = skipWithoutGit ? [] : buildCells(CELL_NAMES);
after(() => removeCells(builtCells));
const renderedCells = Object.freeze(Object.fromEntries(builtCells));

const readLines = (cell) => renderedCells[cell].plain.stdout.split(LINE_FEED);
const readEnvelope = (cell) => JSON.parse(renderedCells[cell].json.stdout);

describe('spec:tier-guide/S1 the tier text in every rendered state', { skip: skipWithoutGit }, () => {
  it('names the tier, the task line, the two sessions, both templates and every key spec:story-flow/S7', () => {
    const { tier } = readEnvelope(FIRST_CELL);
    for (const pattern of TIER_SENTENCES) assert.equal(tier.filter((line) => pattern.test(line)).length, 1, String(pattern));
    for (const name of TEMPLATE_NAMES) {
      const templatePath = resolve(toolsDirectory, '../references/authoring', name);
      assert.equal(tier.filter((line) => line.endsWith(` ${templatePath}`)).length, 1, name);
    }
    for (const key of new Set([...EPIC_KEYS, ...TASK_KEYS])) {
      const expectedCount = [EPIC_KEYS, TASK_KEYS].filter((keys) => keys.includes(key)).length;
      assert.equal(tier.filter((line) => new RegExp(`^\\s*${key}: \\S`).test(line)).length, expectedCount, key);
    }
    assert.match(tier.find((line) => readKey(line) === 'EPIC_ID'), /stem.*Queue|Queue.*stem/);
    assert.deepEqual(tier.filter((line) => line.startsWith(TASK_LINE_START)), [TASK_LINE]);
  });

  it('explains the seven task keys in the order of the template', () => {
    const { tier } = readEnvelope(FIRST_CELL);
    const start = tier.indexOf(TASK_KEYS_HEADING) + 1;
    const end = tier.findIndex((line, index) => index >= start && !line.startsWith(SPACE));
    const taskKeyLines = tier.slice(start, end);
    assert.deepEqual(taskKeyLines.map(readKey), TASK_KEYS, 'the seven keys, in the template\'s order');
    for (const line of taskKeyLines) assert.match(line, TASK_MEANINGS[readKey(line)], line);
  });

  it('prints the same fixed text first in every cell of the ladder and ends it with the one Recommendations pointer', () => {
    const fixedLines = readEnvelope(FIRST_CELL).tier.slice(0, -1);
    for (const cell of CELL_NAMES) {
      const { tier } = readEnvelope(cell);
      const { directory } = renderedCells[cell];
      assert.deepEqual(tier.slice(0, -1), fixedLines, cell);
      assert.equal(tier.at(-1), composePointer(directory), cell);
      assert.deepEqual(readLines(cell).filter((line) => joinWords(line).startsWith(pointerStart)), [composePointer(directory)], cell);
      assert.deepEqual(readLines(cell).slice(FIRST_TIER_LINE, tier.length + FIRST_TIER_LINE), tier, cell);
    }
  });
});

describe('spec:tier-guide/S7 read-only in every rendered state', { skip: skipWithoutGit }, () => {
  for (const format of Object.keys(FORMAT_ARGUMENTS)) it(`leaves .git and the work tree as before the first render after both ${format} renders, which print the same bytes`, () => {
    for (const cell of CELL_NAMES) {
      const { repository, snapshotBefore, [format]: keptRender } = renderedCells[cell];
      const laterRender = renderFormat(repository, format);
      assert.deepEqual(keptRender.snapshotAfter, snapshotBefore, `${cell}: after the kept render`);
      assert.deepEqual(laterRender.snapshotAfter, snapshotBefore, `${cell}: after the later render`);
      assert.equal(laterRender.stdout, keptRender.stdout, cell);
    }
  });
});

describe('spec:tier-guide/S8 the exit table and usage', { skip: skipWithoutGit }, () => {
  it('exits 0 in every cell, in both formats', () => {
    for (const cell of CELL_NAMES) {
      const { plain, json } = renderedCells[cell];
      assert.deepEqual([plain.code, json.code], [SUCCESS_EXIT, SUCCESS_EXIT], `${cell}: the exit codes`);
    }
  });

  it('exits 1 outside a work tree and renders nothing', (context) => {
    const { workingDirectory, environment, remove } = fixtures.notARepository();
    context.after(remove);
    const { code, stdout, stderr } = captureRun(main, { argumentsList: [DIRECTORY_OPTION, workingDirectory], environment });
    assert.deepEqual({ code, stdout }, { code: REFUSED_EXIT, stdout: EMPTY_TEXT });
    assert.match(hideDirectory(stderr, workingDirectory), NOT_A_REPOSITORY_PATTERN);
  });

  for (const { argumentsList, refusalPart } of USAGE_REFUSALS) it(`exits 2 on ${argumentsList.join(SPACE)} and says ${refusalPart}`, () => {
    const { code, stdout, stderr } = captureRun(main, { argumentsList, environment: {} });
    assert.deepEqual({ code, stdout }, { code: USAGE_EXIT, stdout: EMPTY_TEXT });
    assert.ok(stderr.includes(refusalPart), stderr);
  });

  for (const flag of HELP_FLAGS) it(`answers ${flag} alone with the usage text`, () => {
    const { code, stdout, stderr } = captureRun(main, { argumentsList: [flag], environment: {} });
    assert.deepEqual({ code, stderr }, { code: SUCCESS_EXIT, stderr: EMPTY_TEXT });
    assert.match(stdout, /^Usage:$/m);
  });

  it('answers as a command: 1 outside a work tree and 2 on an unknown argument, each on stderr alone', (context) => {
    const { workingDirectory, environment, remove } = fixtures.notARepository();
    context.after(remove);
    const rows = [
      { argumentsList: [DIRECTORY_OPTION, workingDirectory], status: REFUSED_EXIT, refusalPattern: NOT_A_REPOSITORY_PATTERN },
      { argumentsList: [UNKNOWN_OPTION], status: USAGE_EXIT, refusalPattern: UNKNOWN_OPTION_PATTERN },
    ];
    for (const { argumentsList, status, refusalPattern } of rows) {
      const child = spawnSync(process.execPath, [join(toolsDirectory, ENTRY_FILE), ...argumentsList],
        { env: environment, encoding: TEXT_ENCODING });
      assert.deepEqual({ error: child.error, status: child.status, stdout: child.stdout },
        { error: undefined, status, stdout: EMPTY_TEXT }, child.stderr);
      assert.match(hideDirectory(child.stderr, workingDirectory), refusalPattern);
    }
  });
});

describe('spec:tier-guide/S9 the three surfaces of the mode', () => {
  it('carries the catalog entry, the SKILL header and the mode doc run line', () => {
    const command = commandFor('tier');
    assert.ok(command, 'the tier catalog entry exists');
    assert.deepEqual([command.group, command.kind], ['Inspect', READ_ONLY]);
    assert.match(command.oneLine, /epic.*story.*task/i);
    assert.match(command.oneLine, /guide/i);
    const keys = COMMANDS.map(({ key }) => key);
    assert.equal(keys.indexOf('tier'), keys.indexOf('now') + 1);
    const skill = readFileSync(join(toolsDirectory, '../SKILL.md'), TEXT_ENCODING);
    assert.ok(skill.includes(`### Mode: tier${LINE_FEED}${LINE_FEED}${ROUTER_LINE}${LINE_FEED}`));
    assert.ok(skill.indexOf('### Mode: tier') > skill.indexOf('### Mode: now'));
    assert.ok(readFileSync(join(toolsDirectory, '../references/modes/tier.md'), TEXT_ENCODING).includes(RUN_LINE));
  });
});

describe('spec:tier-guide/S11 the JSON envelope carries the facts of the render', { skip: skipWithoutGit }, () => {
  it('keeps the key order of the envelope, its states, entries and stories, and prints every cause', () => {
    for (const cell of CELL_NAMES) {
      const envelope = readEnvelope(cell);
      const lines = readLines(cell);
      const { states, entries } = envelope;
      assert.deepEqual(Object.keys(envelope), ENVELOPE_KEYS, cell);
      assert.deepEqual([envelope.schema, envelope.command, envelope.dir], [1, 'tier', renderedCells[cell].directory], cell);
      assert.equal(typeof envelope.skipped, 'number', cell);
      for (const state of states) {
        assert.deepEqual(Object.keys(state), STATE_KEYS, cell);
        assert.ok(lines.some((line) => line.includes(state.cause)), `${cell}: ${state.cause}`);
      }
      for (const entry of entries) assert.deepEqual(Object.keys(entry), ENTRY_KEYS, cell);
      for (const entry of entries.filter(({ fact }) => fact !== null)) assert.equal(entry.fact.kind, FACT_KIND, cell);
      for (const story of entries.flatMap(({ stories }) => stories)) assert.deepEqual(Object.keys(story), STORY_KEYS, cell);
    }
  });

  it('gives every action three fields and prints every run or fact command as a whole line', () => {
    for (const cell of CELL_NAMES) {
      const lines = readLines(cell);
      for (const action of listActions(readEnvelope(cell))) {
        assert.deepEqual(Object.keys(action), ACTION_KEYS, cell);
        assert.ok(KINDS.includes(action.kind), `${cell}: ${action.kind}`);
        assert.ok(action.command === null || typeof action.command === TEXT_TYPE, cell);
        assert.ok(lines.some((line) => line.includes(action.text)), `${cell}: ${action.text}`);
        assert.ok(action.command === null || lines.includes(action.command), `${cell}: ${action.command}`);
      }
    }
  });

  it('numbers the actions of every list from one in the order of the envelope, each with its command, the stories\' before the epic\'s own', () => {
    for (const cell of CELL_NAMES) {
      assert.deepEqual(readActionBlocks(readLines(cell)), listPrintedActions(readEnvelope(cell)), cell);
    }
  });

  it('prints an E3 epic\'s leftover in its order and no story line beside it', () => {
    const lines = readLines(STAGED_LEFTOVER_CELL);
    assert.ok(!lines.some((line) => line.startsWith('  story ')), 'no story is in hand while the leftover stands');
    const [diffIndex, commitIndex] = ['git diff --cached', "git commit -m 'Greet the reader'"].map((line) => lines.indexOf(line));
    assert.ok(diffIndex > 0 && commitIndex > diffIndex, `diff ${diffIndex}, commit ${commitIndex}`);
  });
});
