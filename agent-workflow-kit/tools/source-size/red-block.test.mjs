import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { composeRedBlock } from '../../references/scripts/shared/index.mjs';
import { escapeLineText, placeFinding } from '../checker-block/index.mjs';
import { judgeBlock, judgeVerdictLine } from '../checker-verdict/index.mjs';
import { guardedMain, main } from '../source-size-check.mjs';
import { runCheck } from '../source-size-runs.mjs';
import { SOURCE_SIZE_DEFAULTS, SOURCE_SIZE_SCHEMA, SOURCE_SIZE_WHY, escapeForLine, validateSourceSizeConfig } from '../source-size-core.mjs';
import { SOURCE_SIZE_TOOL_PATH } from '../source-size-gate-cmd.mjs';
import { GROWTH_REASON_PLACEHOLDER, checkStopBlock, formatNotJudgedLines, formatStatedLimitLines, schemaMovedLines } from '../source-size-report.mjs';
import { INITIAL_ADOPTION_REASON } from './index.mjs';
import {
  CODE_RULE_QUESTION_LINES as QUESTIONS, HAND_RECORD_REMEDY_LINES as HAND_REMEDIES, RECORDED_EXCEPTION_ENDING,
  configPath, createProject, makeLines, makeMany, readBlock, runCli, runGit,
} from './cli-harness.test.mjs';

const CHECKER_NAME = 'source-size';
const FAIL = 'source-size: FAIL — ';
const REMEDY = 'source-size: REMEDY — ';
const KIT_MESSAGE_PREFIX = '[agent-workflow-kit] ';
const WHY = `source-size: WHY — ${SOURCE_SIZE_WHY}`;
const SCOPE_REMEDY = 'fix the tree condition the verdict line names, then re-run';
const CONFIGURATION_REMEDY = 'fix the size config or the git index error the verdict line names, then re-run';
const ERROR_REMEDY = 'fix the cause the stack below names, then re-run';
const RAISE = 'This regeneration RAISES a recorded value, so the reason is REQUIRED — it is recorded in the entry it raises, and it is what the commit message and the CHANGELOG restate.';
const HAND_RECORD_LEAD = "Each placeholder below is replaced by that file's own reason; the validator accepts the rest of these bytes as they are:";
const WITHHELD = 'Run the regenerator yourself with the working directory set to this project (source-size-check.mjs --write-baseline, plus --reason "<text>" for any raise).';
const WITHHELD_SHELL = "source-size: no paste-ready command is printed — this project's path does not survive double-quoting, so a rendered command could run somewhere other than the project it names.";
const WITHHELD_LINE = "source-size: no paste-ready command is printed — this project's path carries a character that cannot appear in a rendered line, and escaping it would change the path the shell receives.";
const FOCUS = 'source-size: REVIEW FOCUS — a recorded size went DOWN or disappeared: check that this is real decomposition and not the same coupling spread across more files (paste this line into the review dispatch focus).';
const HAND_FOCUS = "source-size: REVIEW FOCUS — the entries above RAISE a recorded size once recorded by hand: give the review each one's recorded and new value and its reason, read each reason and judge whether the project's code rules were kept for that entry; a raise holds only a size the rules justify, or a broken rule whose fix a named fact blocks, its reason naming the fact and its debt row (paste this line into the review dispatch focus).";
const UTF8 = 'utf8';
const LINE_FEED = '\n';
const ESCAPED_SPACE = '\\u0020';
const CHECK_MODE = '--check';
const WRITE_MODE = '--write-baseline';
const ADOPT_MODE = '--adopt';
const OVERRIDE_MODE = '--override';
const HELP_FLAG = '--help';
const SHELL_UNSAFE_SUFFIX = '$';
const CURRENT_DIRECTORY = '.';
const SOURCE_ROOT = 'src';
const WIDE_DIRECTORY = 'wide';
const NESTED_DIRECTORY = 'src/wide';
const BIG_FILE = 'src/big.mjs';
const NEAR_FILE = 'src/near.mjs';
const SMALL_FILE = 'src/a.mjs';
const OTHER_FILE = 'src/other.mjs';
const FILE_TEXT = 'x';
const FIXTURE_REASON = 'fixture';
const FILE_FIELD = 'rel';
const ROOT_FIELD = 'root';
const DIRECTORY_FIELD = 'dir';
const OVERRIDE_DIMENSION = 'depth';
const USAGE_HEADING = 'Usage:';
const USAGE_LINE_COUNT = 6;
const WIDE_ENTRY_COUNT = 23;
const INVALID_WORKING_DIRECTORY = 42;
const MODES = [CHECK_MODE, WRITE_MODE, ADOPT_MODE, OVERRIDE_MODE];
const ONE_LINE_AGGREGATE = { lines: 1, reason: FIXTURE_REASON };
const SCHEMA_ONE = 1;
const SCHEMA_TWO = 2;
const ABSENT_CONFIGURATION = { schema: SCHEMA_TWO };
const OBSOLETE_NEAR_BASELINE = { [NEAR_FILE]: { lines: 450, reason: FIXTURE_REASON } };
const AUTHORED = { schema: SCHEMA_TWO, roots: [SOURCE_ROOT], extensions: ['.mjs'] };
const composeMintedConfiguration = (overrides = {}) => ({ ...AUTHORED, baseline: {}, aggregate: { [SOURCE_ROOT]: { lines: 861, reason: FIXTURE_REASON } }, ...overrides });
const composeSchema1Configuration = () => ({ ...composeMintedConfiguration({ aggregate: { [SOURCE_ROOT]: ONE_LINE_AGGREGATE } }), schema: SCHEMA_ONE, defaults: { ...SOURCE_SIZE_DEFAULTS } });
const MINTED = { ...AUTHORED, schema: SOURCE_SIZE_SCHEMA, baseline: {} };
const UNRECORDED_ROOT_CONFIGURATION = { ...MINTED, layout: { roots: {}, directories: {} } };
const ROOT_GROWTH_CONFIGURATION = {
  ...MINTED,
  layout: { roots: { [SOURCE_ROOT]: { files: 1, reason: FIXTURE_REASON } }, directories: {} },
};
const ROOT_GROWTH_FILES = { [SMALL_FILE]: FILE_TEXT, 'src/b.mjs': FILE_TEXT, 'src/c.mjs': FILE_TEXT };
const fixtureFiles = { [BIG_FILE]: makeLines(441), [NEAR_FILE]: makeLines(420) };
const nearFiles = { [NEAR_FILE]: fixtureFiles[NEAR_FILE] };
const wideFiles = makeMany(WIDE_DIRECTORY, WIDE_ENTRY_COUNT);
const pastBandText = makeLines(442);
const BIG_FILE_FINDING = 'src/big.mjs: lines 441 exceeds the declared default 400 beyond its band (up to 440)';
const WIDE_DIRECTORY_FINDING = 'wide: entries 23 exceeds the limit 20 beyond its band (up to 22)';
const ROOT_GROWTH = 'src: files 3 exceeds its recorded 1 beyond its band (up to 2)';
const UNRECORDED_ROOT = 'src: declared root carries NO recorded files count (1 files measured) — the layout record must mirror the declared roots exactly';
const WARNING = 'source-size: WARNING — src/near.mjs: lines 420 is over the limit 400 but within its band (up to 440) — no record is kept; past 440 it stops';
const OBSOLETE = 'source-size: WARNING — src/near.mjs: lines 420 is within its band (up to 440), so its record is obsolete — the regeneration removes it';
const BIG_FILE_ENTRY = `  "src/big.mjs": { "lines": 441, "reason": "${GROWTH_REASON_PLACEHOLDER}" }`;
const formatRegenerateCommand = (projectDirectory) => `node "${SOURCE_SIZE_TOOL_PATH}" --write-baseline --cwd "${projectDirectory}"`;
const formatRegenerateLine = (projectDirectory, reason = GROWTH_REASON_PLACEHOLDER) => `${formatRegenerateCommand(projectDirectory)} --reason "${reason}"`;
const composeCheckLead = (projectDirectory, { configuration, absent = false }) => [...formatStatedLimitLines(validateSourceSizeConfig(configuration)), ...formatNotJudgedLines(projectDirectory, { configuration: validateSourceSizeConfig(configuration), absent, layout: absent || Object.hasOwn(configuration, 'layout') })];
const assertExit = (commandAnswer, code) => assert.deepEqual([commandAnswer.code, commandAnswer.stderr], [code, ''], commandAnswer.stdout);
const assertBlock = (commandAnswer, { places, expected, code = 1 }) => {
  assertExit(commandAnswer, code);
  assert.deepEqual(judgeBlock(commandAnswer.stdout, { name: CHECKER_NAME, places }), [], commandAnswer.stdout);
  assert.deepEqual(readBlock(commandAnswer.stdout), expected);
  assert.equal(commandAnswer.stdout, [FAIL + expected.verdict, ...expected.findings, ...expected.remedies.map((text) => REMEDY + text), ...expected.after].join(LINE_FEED));
};
const assertThrownBlock = (commandAnswer, { verdict, remedy, after = [], code = 1 }) => assertBlock(commandAnswer, {
  places: [], expected: { verdict, findings: [], remedies: [remedy], after }, code,
});
const captureError = (run) => {
  const errors = [];
  assert.throws(run, (error) => { errors.push(error); return true; });
  return errors[0];
};
const readThrown = (run) => {
  const { message } = captureError(run);
  assert.ok(message.startsWith(KIT_MESSAGE_PREFIX));
  return escapeLineText(message.slice(KIT_MESSAGE_PREFIX.length));
};
const readCheckStop = (projectDirectory) => readThrown(() => runCheck({ cwd: projectDirectory }));
const readSchema = (projectDirectory) => JSON.parse(readFileSync(configPath(projectDirectory), UTF8)).schema;
const createSchema1Project = () => createProject({ files: { [SMALL_FILE]: makeLines(1) }, config: composeSchema1Configuration() });
const assertSchemaMoved = (projectDirectory) => {
  const moved = [`source-size: ${configPath(projectDirectory)} moved from schema 1 to schema 2 in this write; a kit that predates schema 2 stops by name until that copy is upgraded.`];
  assert.deepEqual(schemaMovedLines({ projectDirectory, from: SCHEMA_ONE, to: SCHEMA_TWO }), moved);
  return moved;
};
const assertQuestions = (projectDirectory, finding) => {
  const commandAnswer = runCli(projectDirectory, CHECK_MODE);
  assertExit(commandAnswer, 1);
  const block = readBlock(commandAnswer.stdout);
  assert.deepEqual(block.remedies.slice(0, QUESTIONS.length), QUESTIONS, commandAnswer.stdout);
  assert.deepEqual(block.findings, [finding], commandAnswer.stdout);
};
const assertNoHandRecord = (stdout) => {
  assert.doesNotMatch(stdout, /^  "/m);
  for (const line of [...HAND_REMEDIES, HAND_RECORD_LEAD, HAND_FOCUS]) {
    assert.ok(!stdout.includes(line), stdout);
  }
};

describe('spec:source-size/S57 check stops put verdict, findings and remedy before limits, notes and warnings', () => {
  it('a minted file stop keeps the empty root, warning and whole hand record in order', () => {
    const { aggregate, ...configuration } = composeMintedConfiguration({ roots: [SOURCE_ROOT, 'empty'] });
    const files = { ...fixtureFiles, [BIG_FILE]: `${FILE_TEXT.repeat(1001)}\n${makeLines(440)}` };
    const projectDirectory = createProject({ files, config: configuration });
    assertBlock(runCli(projectDirectory, CHECK_MODE), { places: [BIG_FILE, BIG_FILE], expected: {
      verdict: `2 finding(s) against ${escapeForLine(configPath(projectDirectory))}`,
      findings: [BIG_FILE_FINDING, 'src/big.mjs: maxLineBytes 1001 exceeds the declared default 1000 beyond its band (up to 1000)'],
      remedies: [...QUESTIONS, ...HAND_REMEDIES, formatRegenerateLine(projectDirectory)],
      after: [
        ...composeCheckLead(projectDirectory, { configuration }),
        'source-size: NOTE — the declared root "empty" matches no tracked file with a declared extension',
        WARNING, RAISE, HAND_RECORD_LEAD,
        `  "src/big.mjs": { "lines": 441, "maxLineBytes": 1001, "reason": "${GROWTH_REASON_PLACEHOLDER}" }`,
        HAND_FOCUS, WHY,
      ],
    } });
  });

  it('an absent config stops only on its directory beyond the band', () => {
    const projectDirectory = createProject({ files: wideFiles });
    assertBlock(runCli(projectDirectory, CHECK_MODE), { places: [WIDE_DIRECTORY], expected: {
      verdict: `1 finding(s) under the kit's values (${escapeForLine(configPath(projectDirectory))} is absent)`,
      findings: [WIDE_DIRECTORY_FINDING],
      remedies: [...QUESTIONS, formatRegenerateLine(projectDirectory)],
      after: [...composeCheckLead(projectDirectory, { configuration: ABSENT_CONFIGURATION, absent: true }), RAISE, WHY],
    } });
  });

  it('the withheld lane ends the remedies and its diagnosis follows the warning', () => {
    for (const [suffix, diagnosis] of [
      [SHELL_UNSAFE_SUFFIX, WITHHELD_SHELL],
      ['\u2028', WITHHELD_LINE],
    ]) {
      const { aggregate, ...configuration } = composeMintedConfiguration();
      const projectDirectory = createProject({ files: fixtureFiles, config: configuration }, suffix);
      assertBlock(runCli(projectDirectory, CHECK_MODE), { places: [BIG_FILE], expected: {
        verdict: `1 finding(s) against ${escapeForLine(configPath(projectDirectory))}`,
        findings: [BIG_FILE_FINDING],
        remedies: [...QUESTIONS, ...HAND_REMEDIES, WITHHELD],
        after: [...composeCheckLead(projectDirectory, { configuration }), WARNING, diagnosis, HAND_RECORD_LEAD, BIG_FILE_ENTRY, HAND_FOCUS, WHY],
      } });
    }
  });

  it('a lowered record beside a stop puts its REVIEW FOCUS before the hand-record focus and WHY', () => {
    const { aggregate, ...configuration } = composeMintedConfiguration({ baseline: OBSOLETE_NEAR_BASELINE });
    const projectDirectory = createProject({ files: fixtureFiles, config: configuration });
    assertBlock(runCli(projectDirectory, CHECK_MODE), { places: [BIG_FILE], expected: {
      verdict: `1 finding(s) against ${escapeForLine(configPath(projectDirectory))}`,
      findings: [BIG_FILE_FINDING],
      remedies: [...QUESTIONS, ...HAND_REMEDIES, formatRegenerateLine(projectDirectory)],
      after: [...composeCheckLead(projectDirectory, { configuration }), OBSOLETE, RAISE, HAND_RECORD_LEAD, BIG_FILE_ENTRY, FOCUS, HAND_FOCUS, WHY],
    } });
  });
});

const PLACE_FINDINGS = {
  [FILE_FIELD]: { kind: 'over-default', dimension: 'lines', actual: 441, allowed: 400, ceiling: 440, recorded: 400, text: 'lines 441 exceeds the declared default 400 beyond its band (up to 440)' },
  [ROOT_FIELD]: { kind: 'root-grew', dimension: 'files', actual: 441, allowed: 400, ceiling: 440, recorded: 400, text: 'files 441 exceeds its recorded 400 beyond its band (up to 440)' },
  [DIRECTORY_FIELD]: { kind: 'dir-over', dimension: 'entries', actual: 23, allowed: 20, ceiling: 22, recorded: 400, text: 'entries 23 exceeds the limit 20 beyond its band (up to 22)' },
};

describe('spec:source-size/S58 finding places preserve safe paths and put every other target in the text at .', () => {
  it('file, root and directory places compose, and hostile targets keep their escaped text', () => {
    const projectDirectory = resolve('source-size-fixture');
    const cases = [
      [BIG_FILE, FILE_FIELD, BIG_FILE], [SOURCE_ROOT, ROOT_FIELD, SOURCE_ROOT], [NESTED_DIRECTORY, DIRECTORY_FIELD, NESTED_DIRECTORY], [CURRENT_DIRECTORY, ROOT_FIELD, CURRENT_DIRECTORY],
      ...['src/a\tb.mjs', 'src/a\nb.mjs', 'src/a\\b.mjs', 'src/a:b.mjs', ' leading.mjs'].map((target) => [target, FILE_FIELD, CURRENT_DIRECTORY]),
      [CHECKER_NAME, ROOT_FIELD, CURRENT_DIRECTORY],
    ];
    for (const [target, field, place] of cases) {
      const { text, ...fields } = PLACE_FINDINGS[field];
      const finding = { ...fields, severity: 'stop', [field]: target };
      const verdict = { findings: [finding], scope: { files: [], emptyRoots: [], kitFolderRoots: [] }, projected: new Map([[target, { lines: 441 }]]) };
      const parts = checkStopBlock({ projectDirectory, verdict, absent: false });
      const escaped = escapeForLine(target);
      const { place: doorPlace, lead } = placeFinding({ root: projectDirectory, name: CHECKER_NAME, path: escaped, laterLines: parts.after });
      assert.deepEqual(parts.findings, [{ place: doorPlace, text: lead + text }]);
      const escapedText = escapeLineText(escaped);
      const fallback = place === CURRENT_DIRECTORY && target !== CURRENT_DIRECTORY;
      assert.deepEqual(parts.findings, [{ place, text: fallback ? `${escapedText}: ${text}` : text }]);
      const stdout = composeRedBlock({ name: CHECKER_NAME, ...parts, after: [...composeCheckLead(projectDirectory, { configuration: composeMintedConfiguration() }), ...parts.after] }).join(LINE_FEED);
      assert.deepEqual(judgeBlock(stdout, { name: CHECKER_NAME, places: [place] }), [], stdout);
      assert.equal(readBlock(stdout).findings[0], `${place}: ${fallback ? `${escapedText}: ` : ''}${text}`);
      assert.ok(stdout.includes(escapedText));
      if (target.startsWith(' ')) assert.equal(parts.findings[0].text.slice(0, ESCAPED_SPACE.length), ESCAPED_SPACE);
      if (target === CHECKER_NAME) assert.ok(parts.after.some((line) => line.startsWith(`${target}: `)));
    }
  });
});

describe('spec:source-size/S59 thrown stops retain their message and exit class and carry the move after the remedy', () => {
  it('scope stops in all four modes escape a tracked path opening with a space', () => {
    const configuration = composeMintedConfiguration({ roots: [CURRENT_DIRECTORY], aggregate: { [CURRENT_DIRECTORY]: ONE_LINE_AGGREGATE } });
    const projectDirectory = createProject({ files: { ' broken.mjs': Buffer.from([0x61, 0xff, 0x0a]) }, config: configuration });
    const verdict = readCheckStop(projectDirectory);
    assert.equal(verdict.slice(0, ESCAPED_SPACE.length), ESCAPED_SPACE);
    for (const mode of MODES) {
      const commandArguments = mode === OVERRIDE_MODE ? [mode, OVERRIDE_DIMENSION, '--value', '6', '--reason', FIXTURE_REASON] : [mode];
      assertThrownBlock(runCli(projectDirectory, ...commandArguments), { verdict, remedy: SCOPE_REMEDY });
    }
  });

  it('a config error keeps its message and exits 2 without findings or WHY', () => {
    const projectDirectory = createProject({ config: { schema: SCHEMA_TWO, roots: [] } });
    assertThrownBlock(runCli(projectDirectory, CHECK_MODE), { verdict: readCheckStop(projectDirectory), remedy: CONFIGURATION_REMEDY, code: 2 });
  });

  it('a project with no git index keeps its enumeration message and exits 2', (context) => {
    const projectDirectory = mkdtempSync(join(tmpdir(), 'aw-source-size-no-index-'));
    context.after(() => rmSync(projectDirectory, { recursive: true, force: true }));
    mkdirSync(join(projectDirectory, 'docs', 'ai'), { recursive: true });
    writeFileSync(configPath(projectDirectory), JSON.stringify(composeMintedConfiguration()));
    const verdict = readCheckStop(projectDirectory);
    assert.match(verdict, /the git index could not be enumerated/);
    assertThrownBlock(runCli(projectDirectory, CHECK_MODE), { verdict, remedy: CONFIGURATION_REMEDY, code: 2 });
  });

  it('a scope stop after --adopt moved schema 1 prints the move after its remedy', () => {
    const projectDirectory = createSchema1Project();
    runGit(projectDirectory, ['rm', '-q', '--cached', SMALL_FILE]);
    const commandAnswer = runCli(projectDirectory, ADOPT_MODE);
    assert.equal(readSchema(projectDirectory), SCHEMA_TWO);
    assertThrownBlock(commandAnswer, { verdict: readCheckStop(projectDirectory), remedy: SCOPE_REMEDY, after: assertSchemaMoved(projectDirectory) });
  });
});

describe('spec:source-size/S60 usage refusals lead with an escaped verdict and only the six help usage lines', () => {
  it('every mode and no mode refuse with the exact usage lines, including an argument with a line break', () => {
    const help = main([HELP_FLAG]).stdout.split(LINE_FEED);
    const usageStart = help.indexOf(USAGE_HEADING);
    const usage = help.slice(usageStart, usageStart + USAGE_LINE_COUNT);
    for (const [commandArguments, message] of [
      [[], 'nothing to do — pass one of --check, --write-baseline, --adopt, --override (see --help)'],
      ...MODES.map((mode) => [[mode, ...(mode === OVERRIDE_MODE ? [OVERRIDE_DIMENSION] : []), 'bad\nargument'], 'unknown argument: bad\nargument']),
    ]) {
      const commandAnswer = main(commandArguments);
      assertExit(commandAnswer, 2);
      assert.equal(judgeVerdictLine(commandAnswer.stdout.split(LINE_FEED)[0], CHECKER_NAME), true);
      assert.deepEqual(commandAnswer.stdout.split(LINE_FEED), [FAIL + escapeForLine(message), ...usage]);
      assert.doesNotMatch(commandAnswer.stdout, /^source-size: (?:REMEDY|limit) /m);
    }
  });

  it('--help states the stopped check order and the unexpected-error exit code', () => {
    const help = main([HELP_FLAG]);
    assert.deepEqual([help.code, help.stderr], [0, '']);
    const text = help.stdout.replace(/\s+/g, ' ');
    assert.ok(text.includes('a --check that stops opens instead with its verdict line, its findings and its remedy, its limits, notes and warnings after them'));
    assert.ok(text.includes('2 usage, config or enumeration error, or an unexpected error'));
  });
});

describe('spec:source-size/S61 the guarded entry renders unexpected errors and appends carried move lines after the stack', () => {
  it('a numeric ctx.cwd reaches the guard in all four modes', () => {
    const resolveError = captureError(() => resolve(INVALID_WORKING_DIRECTORY));
    for (const mode of MODES) {
      const commandAnswer = guardedMain([mode], { cwd: INVALID_WORKING_DIRECTORY });
      const block = readBlock(commandAnswer.stdout);
      assertThrownBlock(commandAnswer, { verdict: `unexpected error: ${resolveError.message.split(LINE_FEED)[0]}`, remedy: ERROR_REMEDY, after: block.after, code: 2 });
      assert.equal(block.after[0], resolveError.stack.split(LINE_FEED)[0]);
      assert.ok(block.after.length > 1 && block.after.slice(1).every((line) => /^\s+at /.test(line)), commandAnswer.stdout);
      assert.doesNotMatch(commandAnswer.stdout, /source-size: WHY/);
    }
  });

  it('an unexpected error after the on-disk schema-1 move keeps the stack and puts the move last', () => {
    const projectDirectory = createSchema1Project();
    const error = new Error('after the schema-1 move\nsecond line');
    const dependencies = { get readFile() {
      if (readSchema(projectDirectory) === SCHEMA_TWO) throw error;
      return readFileSync;
    } };
    const commandAnswer = guardedMain([ADOPT_MODE, '--cwd', projectDirectory], { deps: dependencies });
    assert.equal(readSchema(projectDirectory), SCHEMA_TWO);
    const after = [...error.stack.split(LINE_FEED), ...assertSchemaMoved(projectDirectory)];
    assertThrownBlock(commandAnswer, { verdict: 'unexpected error: after the schema-1 move', remedy: ERROR_REMEDY, after, code: 2 });
  });
});

describe('spec:source-size/S71 four questions open the remedy where a limit fired', () => {
  it('asks on a minted file stop and skips the questions on schema-1, unminted and thrown stops', () => {
    for (const [configuration, code, verdictPattern, remedy] of [
      [composeSchema1Configuration(), 1, /is schema 1, which the check no longer judges$/, formatRegenerateCommand],
      [AUTHORED, 1, /is AUTHORED but not yet MINTED/, (projectDirectory) => formatRegenerateLine(projectDirectory, INITIAL_ADOPTION_REASON)],
      [{ ...AUTHORED, roots: [] }, 2, /roots/, () => CONFIGURATION_REMEDY],
    ]) {
      const projectDirectory = createProject({ files: fixtureFiles, config: configuration });
      const commandAnswer = runCli(projectDirectory, CHECK_MODE);
      assertExit(commandAnswer, code);
      const block = readBlock(commandAnswer.stdout);
      assert.match(block.verdict, verdictPattern);
      assert.deepEqual(block.remedies, [remedy(projectDirectory)], commandAnswer.stdout);
      for (const question of QUESTIONS) assert.ok(!commandAnswer.stdout.includes(question), commandAnswer.stdout);
    }

    assertQuestions(createProject({ files: fixtureFiles, config: MINTED }), BIG_FILE_FINDING);
  });

  it('asks on a directory beyond its band under the kit values', () => {
    assertQuestions(createProject({ files: wideFiles }), WIDE_DIRECTORY_FINDING);
  });

  it('asks when a layout root grows past its files band and skips the questions for an unrecorded root alone', () => {
    const projectDirectory = createProject({ files: { [SMALL_FILE]: FILE_TEXT }, config: UNRECORDED_ROOT_CONFIGURATION });
    assertBlock(runCli(projectDirectory, CHECK_MODE), { places: [SOURCE_ROOT], expected: {
      verdict: `1 finding(s) against ${escapeForLine(configPath(projectDirectory))}`,
      findings: [UNRECORDED_ROOT],
      remedies: [formatRegenerateLine(projectDirectory)],
      after: [...composeCheckLead(projectDirectory, { configuration: UNRECORDED_ROOT_CONFIGURATION }), RAISE, WHY],
    } });

    assertQuestions(createProject({ files: ROOT_GROWTH_FILES, config: ROOT_GROWTH_CONFIGURATION }), ROOT_GROWTH);
  });

  it('asks when a recorded file grows beyond the size its exception holds', () => {
    const configuration = { ...MINTED, baseline: { [BIG_FILE]: { lines: 441, reason: FIXTURE_REASON } } };
    const projectDirectory = createProject({ files: { [BIG_FILE]: pastBandText }, config: configuration });
    assertQuestions(projectDirectory, `src/big.mjs: lines 442 exceeds its recorded baseline 441 — ${RECORDED_EXCEPTION_ENDING}`);
  });
});

describe('spec:source-size/S72 each raised file has its own hand record before the regeneration lane', () => {
  for (const [name, suffix] of [
    ['a two-file stop offers hand recording first and prints one entry per file', ''],
    ['a two-file stop keeps the lead, entries and hand focus after the withheld diagnosis', SHELL_UNSAFE_SUFFIX],
  ]) {
    it(name, () => {
      const files = { [BIG_FILE]: fixtureFiles[BIG_FILE], [OTHER_FILE]: pastBandText };
      const projectDirectory = createProject({ files, config: MINTED }, suffix);
      assertBlock(runCli(projectDirectory, CHECK_MODE), { places: [BIG_FILE, OTHER_FILE], expected: {
        verdict: `2 finding(s) against ${escapeForLine(configPath(projectDirectory))}`,
        findings: [BIG_FILE_FINDING, 'src/other.mjs: lines 442 exceeds the declared default 400 beyond its band (up to 440)'],
        remedies: [...QUESTIONS, ...HAND_REMEDIES, suffix === '' ? formatRegenerateLine(projectDirectory) : WITHHELD],
        after: [
          ...composeCheckLead(projectDirectory, { configuration: MINTED }), suffix === '' ? RAISE : WITHHELD_SHELL, HAND_RECORD_LEAD, BIG_FILE_ENTRY,
          `  "src/other.mjs": { "lines": 442, "reason": "${GROWTH_REASON_PLACEHOLDER}" }`,
          HAND_FOCUS, WHY,
        ],
      } });
    });
  }

  it('a withheld directory stop follows the questions with only the regeneration lane', () => {
    const projectDirectory = createProject({ files: wideFiles }, SHELL_UNSAFE_SUFFIX);
    assertBlock(runCli(projectDirectory, CHECK_MODE), { places: [WIDE_DIRECTORY], expected: {
      verdict: `1 finding(s) under the kit's values (${escapeForLine(configPath(projectDirectory))} is absent)`,
      findings: [WIDE_DIRECTORY_FINDING],
      remedies: [...QUESTIONS, WITHHELD],
      after: [...composeCheckLead(projectDirectory, { configuration: ABSENT_CONFIGURATION, absent: true }), WITHHELD_SHELL, WHY],
    } });
  });

  it('a withheld root growth stop follows the questions with only the regeneration lane', () => {
    const projectDirectory = createProject({ files: ROOT_GROWTH_FILES, config: ROOT_GROWTH_CONFIGURATION }, SHELL_UNSAFE_SUFFIX);
    assertBlock(runCli(projectDirectory, CHECK_MODE), { places: [SOURCE_ROOT], expected: {
      verdict: `1 finding(s) against ${escapeForLine(configPath(projectDirectory))}`,
      findings: [ROOT_GROWTH],
      remedies: [...QUESTIONS, WITHHELD],
      after: [...composeCheckLead(projectDirectory, { configuration: ROOT_GROWTH_CONFIGURATION }), WITHHELD_SHELL, WHY],
    } });
  });

  it('an unrecorded root with a warning keeps only the withheld regeneration lane', () => {
    const projectDirectory = createProject({ files: nearFiles, config: UNRECORDED_ROOT_CONFIGURATION }, SHELL_UNSAFE_SUFFIX);
    assertBlock(runCli(projectDirectory, CHECK_MODE), { places: [SOURCE_ROOT], expected: {
      verdict: `1 finding(s) against ${escapeForLine(configPath(projectDirectory))}`,
      findings: [UNRECORDED_ROOT],
      remedies: [WITHHELD],
      after: [...composeCheckLead(projectDirectory, { configuration: UNRECORDED_ROOT_CONFIGURATION }), WARNING, WITHHELD_SHELL, WHY],
    } });
  });

  it('a withheld tighten warning gives only the regeneration lane', () => {
    const configuration = { ...MINTED, baseline: OBSOLETE_NEAR_BASELINE };
    const projectDirectory = createProject({ files: nearFiles, config: configuration }, SHELL_UNSAFE_SUFFIX);
    const commandAnswer = runCli(projectDirectory, CHECK_MODE);
    assertExit(commandAnswer, 0);
    const lines = commandAnswer.stdout.split(LINE_FEED);
    assert.ok(lines.includes(OBSOLETE), commandAnswer.stdout);
    assert.ok(lines.includes(FOCUS), commandAnswer.stdout);
    assertNoHandRecord(commandAnswer.stdout);
    const tighten = lines.find((line) => line.startsWith('source-size: WARNING —') && line.includes(WITHHELD_SHELL));
    assert.equal(tighten?.slice(tighten.indexOf(WITHHELD_SHELL)), `${WITHHELD_SHELL} ${WITHHELD}`, commandAnswer.stdout);
  });

  it('a withheld writer refusal for a missing reason gives only the regeneration lane', () => {
    const files = { [BIG_FILE]: fixtureFiles[BIG_FILE] };
    const projectDirectory = createProject({ files, config: MINTED }, SHELL_UNSAFE_SUFFIX);
    const commandAnswer = runCli(projectDirectory, WRITE_MODE);
    assertExit(commandAnswer, 1);
    const lines = commandAnswer.stdout.split(LINE_FEED);
    assert.match(lines.find((line) => line.startsWith('source-size: REFUSED — ')) ?? '', /^source-size: REFUSED — this regeneration RAISES 1 recorded value\(s\), and a raise takes a reason/);
    assert.ok(lines.includes('  src/big.mjs: lines none → 441 (raise)'), commandAnswer.stdout);
    assertNoHandRecord(commandAnswer.stdout);
    assert.deepEqual(lines.slice(-2), [`${WITHHELD_SHELL} ${WITHHELD}`, WHY]);
  });
});
