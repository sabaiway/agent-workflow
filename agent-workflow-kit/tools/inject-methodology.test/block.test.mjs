// The kit block's finder, composer, judgement and templates. Contract: docs/ai/specs/kit/install/entry-pointers.md.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { deriveThemePaths, ruleThemes } from '../project-rules/index.mjs';
import * as kitBlockModule from '../inject-methodology.mjs';
import {
  BYTE_ORDER_MARK, END_MARKER, FALLBACK_LINE, FENCE, KIT_COMMANDS_LINE, LENS_THEME, MEMORY_PATHS, PARTS, PRIVATE_MEMORY_LINE, READ_LINE, SKIP_PREFIX, START_MARKER,
  composeDocument, composeExpectedBlock, composeInsertedFile, foldMarkdown, kitRoot, listUnfollowableReferences, makeEngine, makeTemporaryFolder, padFragment,
  reconcile, repositoryEngine, repositoryMemory,
} from './engine-harness.test.mjs';

const CARRIAGE_RETURN_LINE_FEED = '\r\n';
const TITLE = '# Title';
const LONG_FILE_LINE_COUNT = 400;
const packageFolders = Object.freeze([kitRoot, repositoryMemory, repositoryEngine]);
const writerPath = join(kitRoot, 'tools/inject-methodology.mjs');
const readmePath = join(kitRoot, 'README.md');
const TEST_NAME_PART = '.test.';
const RULES_INDEX = './project-rules/index.mjs';
const PLACEHOLDER_COMMAND = '/agent-workflow-kit <command>';
const PROCEDURES_COMMAND = 'node <kit>/tools/procedures/cli.mjs';
const PROCEDURES_NAMING = /(?:\S+ )?\S*procedures\S*\.mjs|\/agent-workflow-kit procedures/gu;
const PLANNING_SKILL = /planning skill/iu;
const TABLE_ROW_PATH = /^\| \[`([^`]+)`\]/gmu;
const NOT_PLAIN_PATH = /[*?\[|>`]/u;
const TEST_PATH = /\/(?:node_modules|\.git|test|[^/]*\.test|[^/]*fixtures[^/]*)\//u;
const IMPORT_PATH = /@(?:\.\/)?docs\/ai\//u;
const RETIRED_EXPORT = /CAP|MARKER|DESCRIPTOR|ANCHOR|EMPTY_SLOT|KNOWN_PRIOR|POINTER_ROUTE|isFillCapRefusal|markerSlotEnsurable/u;
const IMPORT_SPECIFIER = /from\s+'([^']+)'|import\(\s*'([^']+)'\s*\)/gu;
const SLOT_COMMENT = /<!--\s*workflow:(methodology|orchestration|autonomy):/u;
const LINE_CAP = /(≤|<=)\s*\d+\s*lines/u;

const [, orchestrationPart] = PARTS;
const { composeKitBlock, findKitBlock, reconcileKitBlock } = kitBlockModule;
const readFixedFile = (path) => readFileSync(new URL(path, import.meta.url), TEXT_ENCODING);
const convertLineBreaks = (text) => text.replaceAll(LINE_FEED, CARRIAGE_RETURN_LINE_FEED);
const paddedFragments = Object.freeze(Object.fromEntries(PARTS.map(({ id, text }) => [id, padFragment(text)])));

describe('spec:entry-pointers/S1 the finder answers ok, absent or malformed by the marker lines alone', () => {
  const rows = [
    ['one block at the start', composeDocument(START_MARKER, 'body', END_MARKER, 'after'), { state: 'ok', start: 1, end: 3 }],
    ['one block in the middle', composeDocument(TITLE, '', START_MARKER, END_MARKER, '', 'tail'), { state: 'ok', start: 3, end: 4 }],
    ['one block at the end', composeDocument(TITLE, START_MARKER, 'body', END_MARKER), { state: 'ok', start: 2, end: 4 }],
    ['CRLF lines', convertLineBreaks(composeDocument(START_MARKER, 'body', END_MARKER)), { state: 'ok', start: 1, end: 3 }],
    ['trailing spaces and indentation', composeDocument(`   ${START_MARKER}  `, 'body', `\t${END_MARKER} `), { state: 'ok', start: 1, end: 3 }],
    ['no marker line', composeDocument(TITLE, 'text'), { state: 'absent' }],
    ['two starts', composeDocument(START_MARKER, START_MARKER, END_MARKER), { state: 'malformed', lines: [1, 2, 3] }],
    ['two ends', composeDocument(START_MARKER, END_MARKER, 'x', END_MARKER), { state: 'malformed', lines: [1, 2, 4] }],
    ['a lone start', composeDocument('a', START_MARKER, 'b'), { state: 'malformed', lines: [2] }],
    ['a lone end', composeDocument('a', END_MARKER), { state: 'malformed', lines: [2] }],
    ['an end before the start', composeDocument(END_MARKER, 'x', START_MARKER), { state: 'malformed', lines: [1, 3] }],
    ['markers inside a closed fence only', composeDocument(FENCE, START_MARKER, END_MARKER, FENCE), { state: 'absent' }],
    ['a fenced pair beside the block', composeDocument(FENCE, START_MARKER, START_MARKER, FENCE, START_MARKER, END_MARKER), { state: 'ok', start: 5, end: 6 }],
    ['a marker quoted in a line of other text', composeDocument(`Keep ${START_MARKER} here`, `and ${END_MARKER} too`), { state: 'absent' }],
    ['an unclosed fence before the block', composeDocument(FENCE, 'text', START_MARKER, END_MARKER), { state: 'ok', start: 3, end: 4 }],
    ['an unclosed fence inside the block', composeDocument(START_MARKER, FENCE, 'text', END_MARKER), { state: 'ok', start: 1, end: 4 }],
    ['an unclosed fence after the block', composeDocument(START_MARKER, END_MARKER, FENCE, 'text'), { state: 'ok', start: 1, end: 2 }],
  ];
  for (const [name, text, answer] of rows) it(name, () => assert.deepEqual(findKitBlock(text), answer));
});

const listMarkerLines = (lines) => lines.filter((line) => [START_MARKER, END_MARKER].includes(line.trim()));

describe('spec:entry-pointers/S2 the composed block over an engine fixture', () => {
  it('holds every part once, in the contract order, one blank line apart, each padded fragment trimmed', () => {
    assert.equal(composeKitBlock({ fragments: paddedFragments, themes: ruleThemes }), composeExpectedBlock());
  });

  it('holds no body line equal to a marker, whatever module the line comes from', () => {
    const bodyLines = composeKitBlock({ fragments: paddedFragments, themes: ruleThemes }).split(LINE_FEED).slice(1, -1);
    assert.deepEqual(listMarkerLines(bodyLines), []);
  });

  for (const [name, line] of Object.entries({ READ_LINE, PRIVATE_MEMORY_LINE, KIT_COMMANDS_LINE, FALLBACK_LINE })) {
    it(`exports ${name}, letter for letter the line the contract states`, () => assert.equal(kitBlockModule[name], line));
  }
});

describe('spec:entry-pointers/S16 the block the agent can follow, composed from the three engine fragments of this repository', () => {
  it('holds no marker line of a fragment, names the procedures command only by node, no planning skill, and no command or kit path that leads nowhere', () => {
    const fragments = Object.fromEntries(PARTS.map(({ id, file }) => [id, readFileSync(join(repositoryEngine, file), TEXT_ENCODING)]));
    const block = composeKitBlock({ fragments, themes: ruleThemes });
    assert.deepEqual(listMarkerLines(block.split(LINE_FEED).slice(1, -1)), []);
    const foldedBlock = foldMarkdown(block);
    // Only the placeholder of KIT_COMMANDS_LINE itself is excused, so the same text anywhere else is named.
    const judgedBlock = block.replace(KIT_COMMANDS_LINE, () => KIT_COMMANDS_LINE.replace(PLACEHOLDER_COMMAND, EMPTY_TEXT));
    assert.deepEqual({
      procedureNamings: [...new Set(foldedBlock.match(PROCEDURES_NAMING))],
      isPlanningSkillNamed: PLANNING_SKILL.test(foldedBlock),
      unfollowable: listUnfollowableReferences(judgedBlock),
    }, { procedureNamings: [PROCEDURES_COMMAND], isPlanningSkillNamed: false, unfollowable: [] });
  });

  const rows = [
    ['a routed command and a kit file', 'Run `/agent-workflow-kit set-recipe`, then `node <kit>/tools/commands.mjs --json`.', []],
    ['the package name and the skill folder, which are no commands', '`npx @sabaiway/agent-workflow-kit@latest init` fills `~/.claude/skills/agent-workflow-kit` whole', []],
    ['a word routed to another mode', 'see /agent-workflow-kit bootstrap.', ['/agent-workflow-kit bootstrap']],
    ['a command with no word, which starts the bootstrap', 'start with `/agent-workflow-kit`.', ['/agent-workflow-kit']],
    ['a placeholder for the word', `written \`${PLACEHOLDER_COMMAND}\``, [PLACEHOLDER_COMMAND]],
    ['a command split over a quoted line break', '> run `/agent-workflow-kit\n> planning`', ['/agent-workflow-kit planning']],
    ['a path the kit does not hold', 'node <kit>/tools/absent.mjs', ['<kit>/tools/absent.mjs']],
    ['a folder of the kit', 'in `<kit>/tools`', ['<kit>/tools']],
    ['a dot that a code span makes part of the path', '`node <kit>/tools/commands.mjs. --json`', ['<kit>/tools/commands.mjs.']],
    ['a comma that a code span makes part of the word', '`/agent-workflow-kit recipes,`', ['/agent-workflow-kit recipes,']],
    ['a comma that a code span makes part of the path', '`<kit>/SKILL.md,`', ['<kit>/SKILL.md,']],
    ['a step inside a file', '`<kit>/SKILL.md/.`', ['<kit>/SKILL.md/.']],
    ['a path stepping through an absent folder', '`<kit>/missing/../SKILL.md`', ['<kit>/missing/../SKILL.md']],
    ['a tab for the space, which the router does not take', '`/agent-workflow-kit\trecipes`', ['/agent-workflow-kit']],
    ['two spaces, which the router takes', '`/agent-workflow-kit  recipes`', []],
    ['a file outside the kit', '`<kit>/../agent-workflow-engine/SKILL.md`', ['<kit>/../agent-workflow-engine/SKILL.md']],
  ];
  for (const [name, text, unfollowable] of rows) {
    it(`the list of what cannot be followed over ${name}`, () => assert.deepEqual(listUnfollowableReferences(text), unfollowable));
  }

  it('the list names a routed command whose mode file the kit does not hold', () => {
    assert.deepEqual(listUnfollowableReferences('/agent-workflow-kit recipes', makeTemporaryFolder('kit-block-no-modes-')), ['/agent-workflow-kit recipes']);
  });
});

describe('spec:entry-pointers/S13 the one list, pure', () => {
  it('MEMORY_IMPORTS is frozen and holds handover then agent_rules', () => {
    assert.ok(Array.isArray(kitBlockModule.MEMORY_IMPORTS) && Object.isFrozen(kitBlockModule.MEMORY_IMPORTS), 'MEMORY_IMPORTS is a frozen array');
    assert.deepEqual(kitBlockModule.MEMORY_IMPORTS, MEMORY_PATHS);
  });

  it('every import line over the whole registry, the lens theme included, is a plain path', () => {
    const importLines = composeKitBlock({ fragments: paddedFragments, themes: ruleThemes }).split(LINE_FEED).filter((line) => line.startsWith('@'));
    assert.deepEqual(importLines.filter((line) => NOT_PLAIN_PATH.test(line)), []);
  });

  it('composeKitBlock lacking the lens theme imports the literal memory paths then each table row path, the lens path in neither', () => {
    const block = composeKitBlock({ fragments: paddedFragments, themes: ruleThemes, lacking: [LENS_THEME] });
    const tablePaths = [...block.matchAll(TABLE_ROW_PATH)].map(([, path]) => path);
    const importLines = block.split(LINE_FEED).filter((line) => line.startsWith('@'));
    assert.deepEqual(importLines, [...MEMORY_PATHS, ...tablePaths].map((path) => `@${path}`));
    assert.deepEqual(tablePaths, ruleThemes.filter(({ name }) => name !== LENS_THEME).map(({ name }) => deriveThemePaths(name).effective));
  });

  it('no shipped kit, memory or engine file other than inject-methodology.mjs holds an import path', () => {
    const listFiles = (folder) => readdirSync(folder, { withFileTypes: true, recursive: true })
      .filter((entry) => entry.isFile() && !entry.name.includes(TEST_NAME_PART))
      .map((entry) => join(entry.parentPath, entry.name))
      .filter((path) => !TEST_PATH.test(path));
    const files = packageFolders.flatMap(listFiles);
    for (const path of [writerPath, readmePath]) assert.ok(files.includes(path), `the walk reaches ${path}`);
    assert.deepEqual(files.filter((path) => path !== writerPath && IMPORT_PATH.test(readFileSync(path, TEXT_ENCODING))), []);
  });
});

describe('spec:entry-pointers/S3 the pure judgement', () => {
  const block = composeExpectedBlock();
  const olderBlock = block.replace('(fixture)', '(an older text)');
  const currentText = composeDocument('intro', '', block, '', 'outro');
  const above = composeDocument('# Mine', '');
  const below = `${LINE_FEED}${composeDocument('', '## Mine too')}`;
  const emptyBlock = `${START_MARKER}${LINE_FEED}${END_MARKER}`;
  const currentRows = [
    ['an equal block', currentText],
    ['an equal block in a CRLF file', convertLineBreaks(currentText)],
    ['an equal block with trailing whitespace', currentText.replace(END_MARKER, `${END_MARKER}   `)],
    ['an equal block after a leading byte-order mark', `${BYTE_ORDER_MARK}${composeDocument(block)}`],
  ].map(([name, text]) => ({ name, text, status: 'current', judgedText: text }));
  const rows = [
    ...currentRows,
    { name: 'another body, the bytes round it kept', text: `${above}${olderBlock}${below}`, status: 'written', judgedText: `${above}${block}${below}` },
    { name: 'an empty body, the bytes round it kept', text: `${above}${emptyBlock}${below}`, status: 'written', judgedText: `${above}${block}${below}` },
    { name: 'another body in a CRLF file, which stays CRLF', text: convertLineBreaks(`${above}${olderBlock}${below}`), status: 'written', judgedText: convertLineBreaks(`${above}${block}${below}`) },
    { name: 'another body after a byte-order mark, which stays first', text: `${BYTE_ORDER_MARK}${composeDocument(olderBlock)}`, status: 'written', judgedText: `${BYTE_ORDER_MARK}${composeDocument(block)}` },
    { name: 'no block after a byte-order mark, which stays first', text: `${BYTE_ORDER_MARK}${composeDocument('old')}`, status: 'inserted', judgedText: `${BYTE_ORDER_MARK}${composeDocument(block, '', 'old')}` },
    { name: 'no block, one blank line before the old bytes', text: composeDocument('old'), status: 'inserted', judgedText: composeDocument(block, '', 'old') },
    { name: 'no block in a CRLF file, which stays CRLF', text: convertLineBreaks(composeDocument('old')), status: 'inserted', judgedText: convertLineBreaks(composeDocument(block, '', 'old')) },
  ];
  for (const { name, text, status, judgedText } of rows) {
    it(`${name} is ${status}`, () => {
      const answer = reconcileKitBlock(text, block);
      assert.deepEqual([answer.status, answer.text], [status, judgedText]);
    });
  }

  it('a malformed state is refused with the text unchanged and the line numbers carried', () => {
    const text = composeDocument('a', START_MARKER, START_MARKER, END_MARKER);
    const answer = reconcileKitBlock(text, block);
    assert.deepEqual([answer.status, answer.text, answer.lines], ['refused', text, [2, 3, 4]]);
  });
});

describe('spec:entry-pointers/S7 no line cap and nothing retired left', () => {
  it(`a file of ${LONG_FILE_LINE_COUNT} lines takes the block`, async () => {
    const text = composeDocument(...[...Array(LONG_FILE_LINE_COUNT).keys()].map((index) => `line ${index + 1}`));
    const outcome = await reconcile(text);
    assert.deepEqual([outcome.code, outcome.after], [SUCCESS_EXIT, composeInsertedFile(text)]);
  });

  it('the module exports no cap, slot, descriptor, anchor, empty pair, prior list or retired route', () => {
    assert.deepEqual(Object.keys(kitBlockModule).filter((name) => RETIRED_EXPORT.test(name)), []);
  });

  it('imports nothing of project-rules but its index, and migration-blocks.mjs imports nothing from it', () => {
    const listImports = (path) => [...readFixedFile(path).matchAll(IMPORT_SPECIFIER)].map(([, fromSpecifier, callSpecifier]) => fromSpecifier ?? callSpecifier);
    assert.deepEqual(listImports('../inject-methodology.mjs').filter((specifier) => specifier.includes('project-rules/')), [RULES_INDEX]);
    assert.deepEqual(listImports('../migration-blocks.mjs').filter((specifier) => specifier.includes('inject-methodology')), []);
  });
});

describe('spec:entry-pointers/S8 the surface the lineage migration imports', () => {
  it('BLOCK_START, BLOCK_END and SKIP_PREFIX carry the contract values', () => {
    assert.deepEqual([kitBlockModule.BLOCK_START, kitBlockModule.BLOCK_END, kitBlockModule.SKIP_PREFIX], [START_MARKER, END_MARKER, SKIP_PREFIX]);
  });

  for (const omit of [[], [orchestrationPart.id, LENS_THEME]]) {
    it(`findKitBlock finds a block the module wrote over an engine lacking ${omit.join(', ') || 'nothing'}`, async () => {
      const outcome = await reconcile(composeDocument(TITLE, 'text'), omit.length ? { engine: makeEngine({ omit }) } : {});
      const lines = outcome.after.split(LINE_FEED);
      assert.deepEqual(findKitBlock(outcome.after), { state: 'ok', start: lines.indexOf(START_MARKER) + 1, end: lines.indexOf(END_MARKER) + 1 });
    });
  }
});

describe('spec:entry-pointers/S9 the templates', () => {
  for (const [owner, folder] of [['kit', kitRoot], ['memory', repositoryMemory]]) {
    it(`the ${owner} AGENTS.md template carries no slot pair and no line-cap footer, and takes the block once`, async () => {
      const text = readFileSync(join(folder, 'references/templates/AGENTS.md'), TEXT_ENCODING);
      assert.deepEqual(text.split(LINE_FEED).filter((line) => SLOT_COMMENT.test(line) || LINE_CAP.test(line)), []);
      const first = await reconcile(text);
      assert.deepEqual([first.code, first.after], [SUCCESS_EXIT, composeInsertedFile(text)]);
      const second = await reconcile(first.after, { path: first.path });
      assert.deepEqual([second.code, second.after], [SUCCESS_EXIT, first.after]);
    });
  }
});
