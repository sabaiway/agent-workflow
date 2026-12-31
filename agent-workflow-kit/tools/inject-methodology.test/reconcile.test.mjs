// The kit block command over engine fixtures. Contract: docs/ai/specs/kit/install/entry-pointers.md.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs, { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { basename, dirname, join, relative } from 'node:path';
import { EMPTY_TEXT, LINE_FEED, SPACE, SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { DENIED_ACCESS, OPEN_ACCESS, skipWhereRootReads } from '../../../scripts/testing/repository-builders/index.mjs';
import { AGENTS_FILE, CLAUDE_FILE } from '../../references/scripts/shared/index.mjs';
import * as kitBlockModule from '../inject-methodology.mjs';
import {
  BLOCK_ROUTE, BYTE_ORDER_MARK, END_MARKER, FALLBACK_LINE, FENCE, INSTALL, LENS_THEME, LINE_PREFIX, PARTS, PART_BREAK, START_MARKER,
  absentEngine, composeDocument, composeExpectedBlock, composeInsertedFile, composeNoteLine, foldMarkdown, kitRoot, makeEngine,
  makeTemporaryFolder, reconcile, repositoryEngine, repositoryMemory,
} from './engine-harness.test.mjs';

const REFUSED_EXIT = 1;
const STOP_LEAD = `${LINE_PREFIX} reconcile STOP — methodology engine not found/invalid`;
const INSERTED_LINE = `${LINE_PREFIX} kit block: added at the start of the file; ${BLOCK_ROUTE}.`;
const WRITTEN_LINE = `${LINE_PREFIX} kit block: written with the current kit text; ${BLOCK_ROUTE}.`;
const CURRENT_LINE = `${LINE_PREFIX} kit block: already current — nothing to do (zero-diff).`;
const FALLBACK_NOTE = `${LINE_PREFIX} note: ${FALLBACK_LINE}`;
const CLAUDE_LEAD = `${LINE_PREFIX} CLAUDE.md is not a symlink to AGENTS.md: automatic loading of the kit block in Claude Code is not guaranteed;`;
const ABSENT_LINE = `${CLAUDE_LEAD} make CLAUDE.md the link to AGENTS.md.`;
const MOVE_LINE = `${CLAUDE_LEAD} move its text into AGENTS.md outside the kit block, then make CLAUDE.md the link to AGENTS.md.`;
const FILE_SYSTEM_REFUSAL = 'EACCES';
const WRITE_OPERATION = 'writeFile';
const RENAME_OPERATION = 'rename';
const REMOVAL_OPERATIONS = Object.freeze(['rm', 'unlink']);
const PARTIAL_TEXT = 'A part of the text.';
const PROJECT_NAMES = Object.freeze([AGENTS_FILE, CLAUDE_FILE]);
const OTHER_FILE = 'OTHER.md';
const LINKED_FILE = 'X.md';
const NO_BREAK_SPACE = '\u00A0';
// AGENTS.md itself is one more: together the 40 links Linux follows in one path.
const MOST_FOLLOWED_LINKS = 39;
const MINE = '# Mine\n';
const PROJECT_TITLE = '# My project';
const OWN_TEXT = 'Text of mine.';
const KEPT_SUBJECT = /(^|[^a-z])blocks?([^a-z]|$)/iu;
const KEEPING_WORD = /(^|[^a-z])(preserved|verbatim|untouched|never overwritten|as you wrote|kept)([^a-z]|$)/iu;
const RETIRED_NAMING = /\bpointer slots?\b|\banchor sentence\b|\b100(-| )lines?\b|(≤|<=)\s*100\b|Memory Map rows?|lens-region|rules-insert/iu;
const CLAUSE_END = /;|[.?!](?=\s|$)|·/u;
const ALLOWED_COPY_PHRASE = /no copy kept/giu;
const MEMORY_KEEPING_PHRASE = /byte for byte/iu;
const HANDOFF_PARAGRAPH = /^\*\*[^\n]*kit block/iu;
const ROW_LEAD = '1. `entry-block`';
const BLOCK_WORDS = Object.freeze(['kit block', 'workflow:kit', 'no question', 'no copy kept', BLOCK_ROUTE]);
const IMPORT_WORDS = Object.freeze(['import line', 'fallback sentence']);
const LATER_ACTIVITIES = ', epic, task)';
const LIST_END = ')';
const PRIOR_LIST = /KNOWN_PRIOR_(METHODOLOGY|ORCH|AUTONOMY)_SLOT/u;
const MODULE_ENDING = '.mjs';
const TEST_ENDING = '.test.mjs';

const [methodologyPart, orchestrationPart, autonomyPart] = PARTS;
const olderBlock = composeExpectedBlock({ texts: { methodology: '> An older methodology text.' } });
const listLines = ({ stdout, stderr }) => `${stdout}${stderr}`.split(LINE_FEED).filter(Boolean);
const composeRefusalLine = (lineNumbers) => `${LINE_PREFIX} kit block refused — the workflow:kit comment lines must be exactly one start line before one end line (found on lines ${lineNumbers.join(', ')}); fix them, then re-run; ${BLOCK_ROUTE}.`;
const composeFenceNote = (lineNumber) => `${LINE_PREFIX} note: an unclosed code fence on line ${lineNumber} runs over the kit block's import lines, so Claude Code reads them as code; close it.`;
const makeFailure = (operation) => Object.assign(new Error(`${operation} refused`), { code: FILE_SYSTEM_REFUSAL });
const assertStopped = (outcome, text) => {
  assert.deepEqual([outcome.code, outcome.after, outcome.stdout], [REFUSED_EXIT, text, EMPTY_TEXT]);
  assert.equal(outcome.stderr.startsWith(STOP_LEAD), true, outcome.stderr);
  assert.equal(outcome.stderr.includes(INSTALL), true, outcome.stderr);
};

describe('spec:entry-pointers/S4 the command over an engine fixture', () => {
  it('BLOCK_ROUTE carries the contract words', () => assert.equal(kitBlockModule.BLOCK_ROUTE, BLOCK_ROUTE));

  it('a file with no marker line gains the block at its start, and a second run writes nothing', async () => {
    const text = composeDocument(PROJECT_TITLE, '', OWN_TEXT);
    const first = await reconcile(text);
    assert.deepEqual([first.code, first.after, listLines(first)], [SUCCESS_EXIT, composeInsertedFile(text), [INSERTED_LINE, FALLBACK_NOTE]]);
    const { ino: firstInode } = statSync(first.path);
    const second = await reconcile(first.after, { path: first.path });
    assert.deepEqual([second.code, listLines(second), second.after, statSync(first.path).ino], [SUCCESS_EXIT, [CURRENT_LINE], first.after, firstInode]);
  });

  it('a differing block after other text is written, the text above and below byte-identical', async () => {
    const above = composeDocument(PROJECT_TITLE, '', OWN_TEXT, '');
    const below = composeDocument('', '', '## More of mine');
    const outcome = await reconcile(`${above}${olderBlock}${below}`);
    assert.deepEqual([outcome.code, outcome.after, listLines(outcome)],
      [SUCCESS_EXIT, `${above}${composeExpectedBlock()}${below}`, [WRITTEN_LINE, FALLBACK_NOTE]]);
  });

  const foreignBytes = Buffer.from([0xff, 0x0a]);
  const byteRows = [
    { name: 'an older block behind a no-break space, a byte that is no UTF-8 on both sides', before: [foreignBytes, NO_BREAK_SPACE, olderBlock, LINE_FEED, foreignBytes], after: [foreignBytes, composeExpectedBlock(), LINE_FEED, foreignBytes], outcomeLine: WRITTEN_LINE },
    { name: 'an older block right after a byte-order mark, that byte below', before: [BYTE_ORDER_MARK, olderBlock, LINE_FEED, foreignBytes], after: [BYTE_ORDER_MARK, composeExpectedBlock(), LINE_FEED, foreignBytes], outcomeLine: WRITTEN_LINE },
    { name: 'no block after a byte-order mark, that byte below', before: [BYTE_ORDER_MARK, foreignBytes], after: [BYTE_ORDER_MARK, composeExpectedBlock(), PART_BREAK, foreignBytes], outcomeLine: INSERTED_LINE },
  ];
  const joinBytes = (parts) => Buffer.concat(parts.map((part) => Buffer.from(part)));
  for (const { name, before, after, outcomeLine } of byteRows) {
    it(`${name}: every byte outside the block stays, none decoded and written back`, async () => {
      const outcome = await reconcile(joinBytes(before));
      assert.deepEqual([outcome.code, listLines(outcome), readFileSync(outcome.path)], [SUCCESS_EXIT, [outcomeLine, FALLBACK_NOTE], joinBytes(after)]);
    });
  }

  it('a malformed file exits 1 naming every marker line and the route, the file byte-identical', async () => {
    const text = composeDocument(PROJECT_TITLE, START_MARKER, 'x', START_MARKER, END_MARKER);
    const outcome = await reconcile(text);
    assert.deepEqual([outcome.code, listLines(outcome), outcome.after], [REFUSED_EXIT, [composeRefusalLine([2, 4, 5])], text]);
  });
});

describe('spec:entry-pointers/S5 the skip lines', () => {
  const rows = [
    { name: 'the orchestration fragment', omit: [orchestrationPart.id], notes: [orchestrationPart.name] },
    { name: 'the autonomy fragment', omit: [autonomyPart.id], notes: [autonomyPart.name] },
    { name: 'the autonomy fragment and the lens theme, whose table row and import line go too', omit: [LENS_THEME, autonomyPart.id], notes: [autonomyPart.name, 'the lens rules theme'] },
  ];
  for (const { name, omit, notes } of rows) {
    it(`an engine without ${name} writes a skip line and a note line for each, and a complete engine fills them`, async () => {
      const lacking = await reconcile(MINE, { engine: makeEngine({ omit }) });
      assert.deepEqual([lacking.code, lacking.after, listLines(lacking)],
        [SUCCESS_EXIT, composeInsertedFile(MINE, { omit }), [INSERTED_LINE, ...notes.map(composeNoteLine), FALLBACK_NOTE]]);
      const complete = await reconcile(lacking.after, { path: lacking.path });
      assert.deepEqual([complete.code, complete.after, listLines(complete)], [SUCCESS_EXIT, composeInsertedFile(MINE), [WRITTEN_LINE, FALLBACK_NOTE]]);
    });
  }
});

describe('spec:entry-pointers/S6 an absent or invalid engine is a STOP', () => {
  const engineRows = [['an absent engine', absentEngine], ['an invalid engine', makeEngine({ kind: 'not-an-engine' })]];
  const fileRows = [['a markerless', MINE], ['a current', composeInsertedFile(MINE)], ['a differing', composeDocument(olderBlock)]];
  const stopRows = engineRows.flatMap(([engineName, engine]) => fileRows.map(([fileName, text]) => ({ name: `${engineName} over ${fileName} file`, engine, text })));
  for (const { name, engine, text } of stopRows) it(`${name} STOPs`, async () => assertStopped(await reconcile(text, { engine }), text));

  const fragmentRows = [
    { name: 'the methodology fragment blank after trim', options: { files: { [methodologyPart.file]: `  ${PART_BREAK}` } }, file: methodologyPart.file, access: OPEN_ACCESS },
    { name: 'the autonomy fragment blank after trim', options: { files: { [autonomyPart.file]: LINE_FEED } }, file: autonomyPart.file, access: OPEN_ACCESS },
    { name: 'the orchestration fragment present and unreadable', options: { unreadable: [orchestrationPart.file] }, file: orchestrationPart.file, access: DENIED_ACCESS },
  ];
  for (const row of fragmentRows) {
    it(`${row.name} STOPs naming its path`, async (testContext) => {
      if (skipWhereRootReads(testContext, row)) return;
      const outcome = await reconcile(MINE, { engine: makeEngine(row.options) });
      assertStopped(outcome, MINE);
      assert.equal(outcome.stderr.includes(row.file), true, outcome.stderr);
    });
  }
});

describe('spec:entry-pointers/S10 one atomic write', () => {
  // The promise and the synchronous form of one operation both take act for a temporary file beside the target, and run
  // as they are for every other path, the harness's own writes included.
  const refuseBeside = (mock, { folder, operation, act }) => {
    const synchronousName = `${operation}Sync`;
    const runOriginal = fs[synchronousName];
    const runDouble = (path, ...rest) => {
      const isTemporaryFile = dirname(String(path)) === folder && !PROJECT_NAMES.includes(basename(String(path)));
      return isTemporaryFile ? act(path) : runOriginal(path, ...rest);
    };
    mock.method(fs, synchronousName, runDouble);
    mock.method(fs.promises, operation, async (...callArguments) => runDouble(...callArguments));
  };
  const writePart = fs.writeFileSync;
  const removalFailure = makeFailure('removal');
  const refuseRemoval = () => { throw removalFailure; };
  const rows = [
    { name: 'the write failing once the file was made: its own error, never the file left', operation: WRITE_OPERATION, refusedRemovals: [], leftCount: 0, readWriteError: (error) => error },
    { name: 'the rename failing: its own error, never the file left', operation: RENAME_OPERATION, refusedRemovals: [], leftCount: 0, readWriteError: (error) => error },
    { name: 'the write failing and the removal too: both named with the file left, never the write alone', operation: WRITE_OPERATION, refusedRemovals: REMOVAL_OPERATIONS, leftCount: 1, readWriteError: (error) => error.cause },
    { name: 'the rename failing and the removal too: both named with the file left, never the rename alone', operation: RENAME_OPERATION, refusedRemovals: REMOVAL_OPERATIONS, leftCount: 1, readWriteError: (error) => error.cause },
  ];
  for (const { name, operation, refusedRemovals, leftCount, readWriteError } of rows) {
    it(name, async (testContext) => {
      const folder = makeTemporaryFolder('kit-block-refused-');
      const path = join(folder, AGENTS_FILE);
      const failure = makeFailure(operation);
      const failOperation = (temporaryPath) => {
        if (operation === WRITE_OPERATION) writePart(temporaryPath, PARTIAL_TEXT);
        throw failure;
      };
      testContext.after(() => { testContext.mock.restoreAll(); syncBuiltinESMExports(); });
      refuseBeside(testContext.mock, { folder, operation, act: failOperation });
      for (const removal of refusedRemovals) refuseBeside(testContext.mock, { folder, operation: removal, act: refuseRemoval });
      syncBuiltinESMExports();
      const error = await reconcile(MINE, { path }).then(() => assert.fail('the run rejects'), (reason) => reason);
      const names = readdirSync(folder).sort();
      const keptNames = names.filter((fileName) => PROJECT_NAMES.includes(fileName));
      const leftPaths = names.filter((fileName) => !PROJECT_NAMES.includes(fileName)).map((fileName) => join(folder, fileName));
      const namedParts = [failure.message, ...leftPaths.flatMap((leftPath) => [removalFailure.message, leftPath])];
      assert.equal(readWriteError(error), failure);
      assert.deepEqual({ target: readFileSync(path, TEXT_ENCODING), keptNames, leftCount: leftPaths.length, unnamed: namedParts.filter((part) => !error.message.includes(part)) },
        { target: MINE, keptNames: PROJECT_NAMES, leftCount, unnamed: [] });
    });
  }

  it('a run that writes leaves no temporary file beside the target', async () => {
    const outcome = await reconcile(MINE);
    assert.deepEqual([outcome.code, outcome.names], [SUCCESS_EXIT, PROJECT_NAMES]);
  });
});

describe('spec:entry-pointers/S11 the shipped text names the kit block written current and the route', () => {
  const readKitText = (path) => readFileSync(join(kitRoot, path), TEXT_ENCODING);
  const cutSlice = (text, { from, to, name }) => {
    const start = text.indexOf(from);
    const end = text.indexOf(to, start + from.length);
    assert.ok(text.includes(from) && end > start, `${name}: no slice from ${from} to ${to}`);
    return text.slice(start, end);
  };
  const readSlices = () => {
    const upgrade = readKitText('references/modes/upgrade.md');
    const handoffParagraphs = readKitText('references/shared/composition-handoff.md').split(PART_BREAK).filter((part) => HANDOFF_PARAGRAPH.test(part));
    assert.equal(handoffParagraphs.length, 1, 'composition-handoff.md: one paragraph led by the kit block');
    const [handoff] = handoffParagraphs;
    const memory = readFileSync(join(repositoryMemory, 'SKILL.md'), TEXT_ENCODING);
    const upgradeMode = memory.slice(memory.indexOf('### Mode: upgrade'));
    return {
      row: upgrade.split(LINE_FEED).find((line) => line.trimStart().startsWith(ROW_LEAD)) ?? EMPTY_TEXT,
      block: cutSlice(upgrade, { from: '**`entry-block` —', to: '**`footprint` —', name: 'upgrade.md entry-block block' }),
      handoff,
      contracts: cutSlice(`${readKitText('references/contracts.md')}\n## `, { from: '\n## Reserved names and channels\n', to: '\n## ', name: 'contracts.md' }),
      skill: cutSlice(upgradeMode, { from: '\n6. ', to: '\n7. ', name: 'memory SKILL.md step 6' }),
    };
  };
  const listMissing = (slices, wantedWords) => Object.entries(slices).flatMap(([name, text]) => wantedWords
    .filter((phrase) => !foldMarkdown(text).toLowerCase().includes(phrase.toLowerCase())).map((phrase) => `${name}: ${phrase}`));
  const listKeepingClauses = (name, text) => foldMarkdown(text).split(CLAUSE_END)
    .map((part) => part.replace(ALLOWED_COPY_PHRASE, SPACE).trim())
    .filter((part) => KEPT_SUBJECT.test(part) && KEEPING_WORD.test(part) && !(name === 'skill' && MEMORY_KEEPING_PHRASE.test(part)))
    .map((part) => `${name}: ${part}`);

  it('each slice names the block between its two workflow:kit comment lines, written with no question and no copy kept, and the route', () => {
    assert.deepEqual(listMissing(readSlices(), BLOCK_WORDS), []);
  });

  it('no slice names a pointer slot, an anchor sentence, a line cap, a theme row, lens-region or rules-insert', () => {
    assert.deepEqual(Object.entries(readSlices()).map(([name, text]) => [name, foldMarkdown(text).match(RETIRED_NAMING)?.[0]]).filter(([, naming]) => naming), []);
  });

  it('no clause pairs the block with a word that keeps it', () => {
    assert.deepEqual(Object.entries(readSlices()).flatMap(([name, text]) => listKeepingClauses(name, text)), []);
  });

  it('the three block descriptions name import lines and the fallback sentence, and no slice copies that sentence', () => {
    const slices = readSlices();
    const readme = cutSlice(`${readKitText('README.md')}\n- **`, { from: '- **Writes** one **kit block**', to: '\n- **', name: 'README.md kit-block bullet' });
    const missing = listMissing({ block: slices.block, handoff: slices.handoff, readme }, IMPORT_WORDS);
    const copies = Object.entries({ ...slices, readme }).filter(([, text]) => foldMarkdown(text).includes(foldMarkdown(FALLBACK_LINE))).map(([name]) => name);
    assert.deepEqual({ missing, copies }, { missing: [], copies: [] });
  });
});

describe('spec:entry-pointers/S14 the CLAUDE.md check', () => {
  const layClaudeLink = (folder, target) => symlinkSync(target, join(folder, CLAUDE_FILE));
  const readClaudeState = (path) => {
    const entry = lstatSync(path, { throwIfNoEntry: false });
    if (!entry) return ['absent'];
    return entry.isSymbolicLink() ? ['link', readlinkSync(path)] : ['file', readFileSync(path, TEXT_ENCODING)];
  };
  const layLinkedTarget = (folder) => {
    writeFileSync(join(folder, LINKED_FILE), MINE);
    symlinkSync(LINKED_FILE, join(folder, AGENTS_FILE));
  };
  // lay({ folder, path }) → lays CLAUDE.md, or answers the options by which the run's own harness lays the default link.
  const rows = [
    { name: 'the default relative link prints no line', lay: () => ({ hasClaudeLink: true }), lines: [] },
    { name: 'an absolute link prints no line', lay: ({ folder, path }) => layClaudeLink(folder, path), lines: [] },
    { name: 'a link through another link prints no line', lay: ({ folder }) => {
      symlinkSync(AGENTS_FILE, join(folder, OTHER_FILE));
      layClaudeLink(folder, OTHER_FILE);
    }, lines: [] },
    { name: 'a project reached through a symlinked directory prints no line', lay: ({ folder }) => {
      const alias = join(makeTemporaryFolder('kit-block-alias-'), 'project');
      symlinkSync(folder, alias, 'dir');
      return { path: join(alias, AGENTS_FILE), hasClaudeLink: true };
    }, lines: [] },
    { name: 'a target passed as a relative path prints no line', lay: ({ path }) => ({ targetArgument: relative(process.cwd(), path), hasClaudeLink: true }), lines: [] },
    { name: 'an absent CLAUDE.md prints the absent line', lay: () => undefined, lines: [ABSENT_LINE] },
    { name: 'a link to another file prints the move line', lay: ({ folder }) => {
      writeFileSync(join(folder, OTHER_FILE), 'Other text.');
      layClaudeLink(folder, OTHER_FILE);
    }, lines: [MOVE_LINE] },
    { name: 'a dangling link prints the move line', lay: ({ folder }) => layClaudeLink(folder, 'MISSING.md'), lines: [MOVE_LINE] },
    { name: 'a link to AGENTS.md as a folder prints the move line', lay: ({ folder }) => layClaudeLink(folder, `${AGENTS_FILE}/`), lines: [MOVE_LINE] },
    { name: 'a link to a step inside AGENTS.md prints the move line', lay: ({ folder }) => layClaudeLink(folder, `${AGENTS_FILE}/.`), lines: [MOVE_LINE] },
    { name: 'a link through another to an AGENTS.md behind the most links the system follows prints no line', lay: ({ folder }) => {
      const chainNames = [...Array(MOST_FOLLOWED_LINKS).keys()].map((index) => `chain-${index}`);
      const [firstName] = chainNames;
      for (const [index, chainName] of chainNames.entries()) symlinkSync(chainNames[index + 1] ?? LINKED_FILE, join(folder, chainName));
      writeFileSync(join(folder, LINKED_FILE), MINE);
      symlinkSync(firstName, join(folder, AGENTS_FILE));
      symlinkSync(AGENTS_FILE, join(folder, OTHER_FILE));
      layClaudeLink(folder, OTHER_FILE);
    }, lines: [] },
    { name: 'a link to itself prints the move line', lay: ({ folder }) => layClaudeLink(folder, CLAUDE_FILE), lines: [MOVE_LINE] },
    { name: 'two links pointing at each other print the move line', lay: ({ folder }) => {
      layClaudeLink(folder, OTHER_FILE);
      symlinkSync(CLAUDE_FILE, join(folder, OTHER_FILE));
    }, lines: [MOVE_LINE] },
    { name: 'a regular file prints the move line', lay: ({ folder }) => writeFileSync(join(folder, CLAUDE_FILE), OWN_TEXT), lines: [MOVE_LINE] },
    { name: 'a link bypassing a linked AGENTS.md prints the move line', lay: ({ folder }) => {
      layLinkedTarget(folder);
      layClaudeLink(folder, LINKED_FILE);
    }, lines: [MOVE_LINE] },
    { name: 'a link to a linked AGENTS.md prints no line and reads the file that replaced the link', lay: ({ folder }) => {
      layLinkedTarget(folder);
      layClaudeLink(folder, AGENTS_FILE);
    }, lines: [] },
    { name: 'a link whose `..` follows a directory link prints no line', lay: ({ folder }) => {
      mkdirSync(join(folder, 'nested', 'child'), { recursive: true });
      symlinkSync('nested/child', join(folder, 'alias'));
      layClaudeLink(folder, 'alias/../../AGENTS.md');
    }, lines: [] },
    { name: 'a link whose `..` follows a missing directory prints the move line', lay: ({ folder }) => layClaudeLink(folder, 'MISSING/../AGENTS.md'), lines: [MOVE_LINE] },
  ];
  for (const { name, lay, lines } of rows) {
    it(`${name}, CLAUDE.md unchanged`, async () => {
      const folder = makeTemporaryFolder('kit-block-claude-');
      const path = join(folder, AGENTS_FILE);
      const claudePath = join(folder, CLAUDE_FILE);
      const { hasClaudeLink = false, ...options } = lay({ folder, path }) ?? {};
      const claudeState = hasClaudeLink ? ['link', AGENTS_FILE] : readClaudeState(claudePath);
      const outcome = await reconcile(MINE, { path, hasClaudeLink, ...options });
      assert.deepEqual([outcome.code, listLines(outcome)], [SUCCESS_EXIT, [INSERTED_LINE, FALLBACK_NOTE, ...lines]]);
      assert.deepEqual([readClaudeState(claudePath), lstatSync(path).isFile()], [claudeState, true]);
      const isTargetRead = existsSync(claudePath) && readFileSync(claudePath, TEXT_ENCODING) === outcome.after;
      assert.equal(isTargetRead, lines.length === 0, 'Claude Code reads the written block exactly where no line is printed');
    });
  }

  for (const operation of ['lstat', 'readlink', 'realpath']) {
    it(`a synchronous ${operation} EACCES rejects before any write`, async () => {
      const failure = makeFailure(operation);
      const path = join(makeTemporaryFolder('kit-block-check-error-'), AGENTS_FILE);
      await assert.rejects(reconcile(MINE, { path, dependencies: { [operation]: () => { throw failure; } } }), (error) => error === failure);
      assert.deepEqual([readFileSync(path, TEXT_ENCODING), readdirSync(dirname(path)).sort()], [MINE, PROJECT_NAMES]);
    });
  }

  const throwingCheck = { lstat: () => { throw makeFailure('lstat'); } };
  it('a STOP keeps its own line under a throwing lstat', async () => {
    const outcome = await reconcile(MINE, { engine: absentEngine, dependencies: throwingCheck });
    assertStopped(outcome, MINE);
    assert.equal(listLines(outcome).length, 1);
  });

  it('a refusal keeps its own line under a throwing lstat', async () => {
    const text = composeDocument(START_MARKER, START_MARKER);
    const outcome = await reconcile(text, { dependencies: throwingCheck });
    assert.deepEqual([outcome.code, outcome.stdout, outcome.after, listLines(outcome)], [REFUSED_EXIT, EMPTY_TEXT, text, [composeRefusalLine([1, 2])]]);
  });
});

describe('spec:entry-pointers/S15 the open fence', () => {
  const rows = [
    { name: 'an unclosed fence above a differing block names line 2 before the CLAUDE.md line', above: composeDocument('# Mine', FENCE, 'text'), block: olderBlock, below: EMPTY_TEXT, hasClaudeLink: false, lines: [WRITTEN_LINE, FALLBACK_NOTE, composeFenceNote(2), ABSENT_LINE] },
    { name: 'a closed fence above the block prints no fence note', above: composeDocument(FENCE, 'text', FENCE), block: olderBlock, below: EMPTY_TEXT, lines: [WRITTEN_LINE, FALLBACK_NOTE] },
    { name: 'an unclosed opener below the block prints no fence note', above: EMPTY_TEXT, block: olderBlock, below: composeDocument('', FENCE), lines: [WRITTEN_LINE, FALLBACK_NOTE] },
    { name: 'a current block under an unclosed opener names line 1 without a fallback note', above: composeDocument(FENCE), block: composeExpectedBlock(), below: EMPTY_TEXT, lines: [CURRENT_LINE, composeFenceNote(1)] },
    { name: 'an unclosed opener in the replaced old body prints no fence note', above: EMPTY_TEXT, block: composeExpectedBlock({ texts: { methodology: FENCE } }), below: EMPTY_TEXT, lines: [WRITTEN_LINE, FALLBACK_NOTE] },
  ];
  for (const { name, above, block, below, hasClaudeLink = true, lines } of rows) {
    it(name, async () => {
      const outcome = await reconcile(`${above}${composeDocument(block)}${below}`, { hasClaudeLink });
      assert.deepEqual([outcome.code, outcome.after, listLines(outcome)], [SUCCESS_EXIT, `${above}${composeDocument(composeExpectedBlock())}${below}`, lines]);
    });
  }

  it('an unclosed opener in the engine methodology names its line in the written file', async () => {
    const methodology = `${FENCE}\n> A fenced methodology text.`;
    const expectedFile = composeInsertedFile(MINE, { texts: { methodology } });
    const outcome = await reconcile(MINE, { engine: makeEngine({ files: { [methodologyPart.file]: methodology } }) });
    assert.deepEqual([outcome.code, outcome.after, listLines(outcome)],
      [SUCCESS_EXIT, expectedFile, [INSERTED_LINE, FALLBACK_NOTE, composeFenceNote(expectedFile.split(LINE_FEED).indexOf(FENCE) + 1)]]);
  });
});

describe('spec:carriers/S18 the six-activity methodology text reaches a deployment through the kit block', () => {
  const sixActivityText = readFileSync(join(repositoryEngine, methodologyPart.file), TEXT_ENCODING).trim();
  const engine = makeEngine({ files: { [methodologyPart.file]: composeDocument(sixActivityText) } });
  const rows = [['the four-activity text', sixActivityText.replace(LATER_ACTIVITIES, LIST_END)], ['any other text', '> Some other methodology text.']];
  for (const [name, methodology] of rows) {
    it(`a block holding ${name} is written with the six-activity fragment`, async () => {
      const outcome = await reconcile(composeDocument(composeExpectedBlock({ texts: { methodology } })), { engine });
      assert.deepEqual([outcome.code, outcome.after, listLines(outcome)],
        [SUCCESS_EXIT, composeDocument(composeExpectedBlock({ texts: { methodology: sixActivityText } })), [WRITTEN_LINE, FALLBACK_NOTE]]);
    });
  }

  it('no slot prior list remains in the kit', () => {
    const toolsFolder = join(kitRoot, 'tools');
    const holders = readdirSync(toolsFolder).filter((name) => name.endsWith(MODULE_ENDING) && !name.endsWith(TEST_ENDING))
      .filter((name) => PRIOR_LIST.test(readFileSync(join(toolsFolder, name), TEXT_ENCODING)));
    assert.deepEqual(holders, []);
  });
});
