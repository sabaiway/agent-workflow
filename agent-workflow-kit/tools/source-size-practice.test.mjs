// source-size-practice.test.mjs — the standing echo (D-17 U4): what the checker itself says about
// the practice when it is not refusing anything, and the one sentence its RENDERED refusals close
// with. The gate is the LAST surface a reader meets, so it is the one that must never leave the caps
// or their reason to be looked up elsewhere.
//
// Three stop classes, only the first of which carries the WHY: the report-RENDERED refusals (absent /
// unminted / check-FAIL / reason-required), the thrown exit-1 scope refusals (an unverifiable
// in-scope source file, a non-UTF-8 path, an unmerged index, an empty declared scope) and the exit-2
// config, usage and enumeration errors.
//
// The canonical sentence is pinned here as a LITERAL: a test comparing the render against the
// module's own constant would follow any rewording of it, and this sentence is canon precisely
// because it never varies.

import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { stripGitLocationEnv } from './git-env.mjs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeFixtureRepo } from '../../scripts/testing/fixture-repo.mjs';
import { main } from './source-size-check.mjs';
import { SOURCE_SIZE_WHY, practiceFacts, validateSourceSizeConfig } from './source-size-core.mjs';
import { GROWTH_REASON_PLACEHOLDER, formatUnmintedRefusalLines } from './source-size-report.mjs';
import { CODE_RULE_QUESTION_LINES, HAND_RECORD_REMEDY_LINES, REVISION_13_README as CANONICAL_README } from './source-size/cli-harness.test.mjs';

const TMP = mkdtempSync(join(tmpdir(), 'aw-source-size-practice-'));
after(() => rmSync(TMP, { recursive: true, force: true }));
const { NODE_TEST_CONTEXT, ...TEST_ENV } = stripGitLocationEnv(process.env);

const CANONICAL_WHY = 'A module you can hold whole is the unit of review, test pairing and safe edit; a limit is a signal, not a goal, and a justified size is a recorded exception with its reason instead of invisible growth.';
const WHY_LINE = `source-size: WHY — ${CANONICAL_WHY}`;
const EXCEPTION_WITH_REASON = /\b(?:exceptions?\b[^.!?]*\breasons?\b|reasoned exceptions?\b)/i;
const DEBT_WORD = /\bdebt\b/i;

const git = (cwd, args) => {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', env: TEST_ENV });
  assert.equal(result.status, 0, `git ${args.join(' ')} failed: ${result.stderr}`);
};

const lines = (n) => 'x\n'.repeat(n);

const AUTHORED = {
  _README: 'fixture',
  schema: 2,
  roots: ['src'],
  exclude: [],
  extensions: ['.mjs'],
};

let seq = 0;
// A real git work tree with a deployed docs/ai; nothing is committed — the index alone is what the
// scope rule reads.
const project = ({ files = {}, config = AUTHORED } = {}) => {
  const cwd = join(TMP, `p${seq += 1}`);
  mkdirSync(join(cwd, 'src'), { recursive: true });
  mkdirSync(join(cwd, 'docs', 'ai'), { recursive: true });
  makeFixtureRepo((args) => git(cwd, args), cwd, ['-q', '-b', 'main']);
  for (const [rel, body] of Object.entries(files)) writeFileSync(join(cwd, rel), body);
  if (config !== null) writeFileSync(join(cwd, 'docs', 'ai', 'source-size.json'), JSON.stringify(config, null, 2));
  git(cwd, ['add', '-A']);
  return cwd;
};

const check = (cwd) => main(['--check', '--cwd', cwd]);
const lastLine = (result) => result.stdout.split('\n').at(-1);
const configPath = (cwd) => join(cwd, 'docs', 'ai', 'source-size.json');
const assertPracticeLine = (line, { maxLines, maxLineBytes, roots, recordedFiles }) => {
  assert.ok(line.startsWith(`source-size: practice — caps ${maxLines} lines · ${maxLineBytes} bytes per line over ${roots} declared root(s) · ${recordedFiles} file(s)`), line);
  assert.match(line, EXCEPTION_WITH_REASON, 'a recorded size is an exception with its reason');
  assert.doesNotMatch(line, DEBT_WORD);
  assert.match(line, /\bgrowth\b.*\bregenerat\w*\b.*\braise\b.*\bstops?\b.*\breason\b/i);
  assert.match(line, /\bask\w*\b.*\bagain\b.*\bcode rules\b.*\bkept\b/i);
  assert.match(line, /\babove the tree\b.*\bgone\b.*\bwarn\w*\b.*\buntil\b.*\bregenerat\w*\b.*\blower\w*\b.*\bremov\w*\b/i);
};

describe('source-size — the standing echo on a GREEN run (D-17 U4)', () => {
  it('gate-green-line-names-practice: a PASS states the caps, the record and the ratchet rule in one line', () => {
    const cwd = project({
      files: { 'src/big.mjs': lines(441), 'src/ok.mjs': lines(10) },
      config: {
        ...AUTHORED,
        baseline: { 'src/big.mjs': { lines: 441, reason: 'initial adoption' } },
      },
    });
    const result = check(cwd);
    assertPracticeLine(lastLine(result), { maxLines: 400, maxLineBytes: 1000, roots: 1, recordedFiles: 1 });
    assert.equal(result.code, 0, `${result.stdout}\n${result.stderr}`);
    assert.match(result.stdout, /source-size: PASS — 2 in-scope file\(s\) within the declared caps/, 'with no warning the pass line itself is unchanged');
  });

  it('a GREEN run stays terse — the WHY rides refusals, not the passing path', () => {
    const cwd = project({
      files: { 'src/ok.mjs': lines(10) },
      config: { ...AUTHORED, baseline: {}, aggregate: { src: { lines: 10, reason: 'initial adoption' } } },
    });
    const result = check(cwd);
    assert.equal(result.code, 0, `${result.stdout}\n${result.stderr}`);
    // The SENTENCE, not the line it usually rides: a prefix-bound check would stay green if the
    // canonical text reached a passing run under any other wording.
    assert.ok(!result.stdout.includes(CANONICAL_WHY), 'a green gate reports; it does not lecture');
  });
});

const mintedAt = (over = {}) => ({ ...AUTHORED, ...over, baseline: {} });
const TIGHT = { 'lines-per-file': { value: 50, tolerance: 10, reason: 'tight modules' }, 'bytes-per-line': { value: 120, tolerance: 0, reason: 'narrow lines' } };
const KIT_LINES = [
  'source-size: limit lines-per-file 400, tolerance 10% — from kit',
  'source-size: limit bytes-per-line 1000, tolerance 0% — from kit',
  'source-size: limit entries-per-directory 20, tolerance 10% — from kit',
  'source-size: limit depth 5, tolerance 0% — from kit',
  'source-size: limit files-per-root none recorded, tolerance 10% — from kit',
];
const RECORDED_ROOTS = "source-size: limit files-per-root each declared root's recorded count, tolerance 10% — from kit";
const KIT_FOLDER = "source-size: NOTE — scripts/agent-workflow is the kit's own folder, so nothing in it is judged here; the kit's own repository judges its files";
const NO_LAYOUT = (cwd) => `source-size: NOTE — ${configPath(cwd)} records no "layout", so entries per directory, depth and files per root are not judged; --write-baseline --layout --reason "<text>" starts it`;
// The five limits open the output in the table's order; no other line states a limit.
const assertLimitLines = (result, code, expected) => {
  const stated = result.stdout.split('\n');
  assert.deepEqual([stated.slice(0, 5), stated.filter((line) => line.startsWith('source-size: limit '))], [expected, expected], `${result.stdout}${result.stderr}`);
  assert.equal(result.code, code, `${result.stdout}${result.stderr}`);
};

describe('spec:source-size/S23 — an override reaches every reader', () => {
  it('the standing line reads the CONFIG, not a constant: an overriding project states its own caps and is judged by them, band included', () => {
    const result = check(project({ files: { 'src/ok.mjs': lines(10) }, config: mintedAt({ limits: TIGHT }) }));
    assertPracticeLine(lastLine(result), { maxLines: 50, maxLineBytes: 120, roots: 1, recordedFiles: 0 });
    assert.equal(result.code, 0, `${result.stdout}\n${result.stderr}`);
    assert.deepEqual(practiceFacts(validateSourceSizeConfig(mintedAt({ limits: TIGHT }))), { maxLines: 50, maxLineBytes: 120, roots: 1, recordedFiles: 0 });
    const files = { 'src/big.mjs': lines(56), 'src/near.mjs': lines(55), 'src/wide.mjs': `${'x'.repeat(121)}\n` };
    const over = check(project({ files, config: mintedAt({ limits: TIGHT }) }));
    assert.equal(over.code, 1);
    assert.match(over.stdout, /^source-size: WARNING — src\/near\.mjs: lines 55 is over the limit 50 but within its band \(up to 55\)/m);
    assert.match(over.stdout, /src\/big\.mjs: lines 56 exceeds the declared default 50 beyond its band \(up to 55\)/);
    assert.match(over.stdout, /src\/wide\.mjs: maxLineBytes 121 exceeds the declared default 120 beyond its band \(up to 120\)/);
  });
});

describe('spec:source-size/S20 — every run that resolves a config states the limits it judges', () => {
  it('--check and --write-baseline under the kit limits open with the five kit lines, files-per-root none recorded or each root recorded', () => {
    const cwd = project({ files: { 'src/ok.mjs': lines(10) } });
    const stopped = check(cwd);
    const previous = formatUnmintedRefusalLines(cwd, { state: 'authored' });
    assert.deepEqual(stopped.stdout.split('\n'), [
      `source-size: FAIL — ${previous[0].slice('source-size: REFUSED — '.length, -1)}`,
      `docs/ai/source-size.json: ${previous[1].slice(0, -1)}`,
      `source-size: REMEDY — ${previous[2].trim()}`, ...KIT_LINES, WHY_LINE,
    ]);
    assert.deepEqual([stopped.code, stopped.stderr], [1, '']);
    assertLimitLines(main(['--write-baseline', '--cwd', cwd, '--reason', 'initial adoption']), 0, KIT_LINES);
    assertLimitLines(check(cwd), 0, KIT_LINES);
    assert.equal(main(['--write-baseline', '--layout', '--cwd', cwd, '--reason', 'layout starts']).code, 0);
    const recorded = check(cwd);
    assertLimitLines(recorded, 0, [...KIT_LINES.slice(0, 4), RECORDED_ROOTS]);
    assert.deepEqual(recorded.stdout.split('\n').filter((line) => line.includes('NOTE')), [KIT_FOLDER], 'a config that records layout is judged on every dimension');
  });

  it('a stop leads with its verdict, findings and remedy before limits, notes and warnings; warnings alone end in a green line that counts them', () => {
    const near = project({ files: { 'src/near.mjs': lines(420) }, config: mintedAt() });
    const warned = check(near);
    assert.deepEqual(warned.stdout.split('\n').slice(5, -1), [
      NO_LAYOUT(near),
      KIT_FOLDER,
      'source-size: WARNING — src/near.mjs: lines 420 is over the limit 400 but within its band (up to 440) — no record is kept; past 440 it stops',
      'source-size: PASS with 1 warning(s) — 1 in-scope file(s) judged and nothing beyond a band or a record; each warning above repeats on every run until it is settled',
    ], warned.stdout);
    assert.equal(warned.code, 0);
    assert.doesNotMatch(warned.stdout, /within the declared caps/, 'a run with warnings never says every file is within its limits');

    const bare = project({ files: { 'src/a.txt': lines(1) }, config: { _README: 'fixture', schema: 2, roots: ['src'], exclude: [], baseline: {} } });
    const notes = check(bare).stdout.split('\n');
    assert.deepEqual(notes.slice(5, 7), [`source-size: NOTE — ${configPath(bare)} declares no extension, so no file is judged on lines or bytes`, NO_LAYOUT(bare)]);

    const stopped = project({ files: { 'src/near.mjs': lines(420), 'src/big.mjs': lines(441) }, config: mintedAt() });
    const failed = check(stopped);
    const said = failed.stdout.split('\n');
    const remedies = [
      ...CODE_RULE_QUESTION_LINES,
      ...HAND_RECORD_REMEDY_LINES,
      `node "${fileURLToPath(new URL('./source-size-check.mjs', import.meta.url))}" --write-baseline --cwd "${stopped}" --reason "${GROWTH_REASON_PLACEHOLDER}"`,
    ].map((remedy) => `source-size: REMEDY — ${remedy}`);
    assert.deepEqual(said.slice(0, 17), [
      `source-size: FAIL — 1 finding(s) against ${configPath(stopped)}`,
      'src/big.mjs: lines 441 exceeds the declared default 400 beyond its band (up to 440)',
      ...remedies,
      ...KIT_LINES,
      NO_LAYOUT(stopped),
      KIT_FOLDER,
      'source-size: WARNING — src/near.mjs: lines 420 is over the limit 400 but within its band (up to 440) — no record is kept; past 440 it stops',
    ], failed.stdout);
    assert.deepEqual([failed.code, failed.stderr], [1, '']);
    assertPracticeLine(lastLine(warned), { maxLines: 400, maxLineBytes: 1000, roots: 1, recordedFiles: 0 });
  });

  it('--override and the check after it state the override with its reason; a usage, config, enumeration or scope error prints no limit line', () => {
    const cwd = project({ files: { 'src/ok.mjs': lines(10) }, config: mintedAt() });
    const expected = ['source-size: limit lines-per-file 50, tolerance 10% — from override: tight modules', ...KIT_LINES.slice(1)];
    assertLimitLines(main(['--override', 'lines-per-file', '--value', '50', '--reason', 'tight modules', '--cwd', cwd]), 0, expected);
    assertLimitLines(check(cwd), 0, expected);
    const nogit = join(TMP, `nogit${seq += 1}`);
    mkdirSync(join(nogit, 'docs', 'ai'), { recursive: true });
    writeFileSync(join(nogit, 'docs', 'ai', 'source-size.json'), JSON.stringify(mintedAt(), null, 2));
    const errors = [
      ['usage', 2, main(['--override', 'lines-per-file', '--reason', 'r', '--cwd', cwd])],
      ['config', 2, check(project({ config: mintedAt({ limits: { depth: { value: 0, tolerance: 0, reason: 'r' } } }) }))],
      ['enumeration', 2, check(nogit)],
      ['scope', 1, check(project({ files: { 'src/bin.mjs': Buffer.from([0x61, 0xff, 0x0a]) }, config: mintedAt() }))],
    ];
    for (const [label, code, result] of errors) {
      assert.equal(result.code, code, `${label}: ${result.stdout}${result.stderr}`);
      assert.doesNotMatch(result.stdout, /^source-size: limit /m, `${label}: no limit line`);
    }
  });
});

describe('source-size — every rendered refusal states WHY (D-17 U4)', () => {
  // spec:source-size/S8
  it('refusal-states-why: the absent (at --override and --adopt), unminted, violating and reason-required renders all close with the ONE sentence', () => {
    const absent = project({ files: { 'src/ok.mjs': lines(10) }, config: null });
    const judged = check(absent);
    assert.equal(judged.code, 0, `--check judges an absent config instead of refusing it:\n${judged.stdout}`);
    assert.ok(!judged.stdout.includes(CANONICAL_WHY), 'a green judgement is no refusal');
    assert.equal(SOURCE_SIZE_WHY, CANONICAL_WHY, 'the practice exports the canonical sentence');
    const violating = project({
      files: { 'src/big.mjs': lines(441) },
      config: { ...AUTHORED, baseline: {}, aggregate: { src: { lines: 441, reason: 'initial adoption' } } },
    });
    const refusals = [
      ['config absent, at --override', main(['--override', 'depth', '--value', '7', '--reason', 'r', '--cwd', absent])],
      ['config absent, at --adopt', main(['--adopt', '--cwd', absent])],
      ['config authored, not yet minted', check(project({ files: { 'src/ok.mjs': lines(10) } }))],
      ['a file over the declared cap', check(violating)],
      ['a regeneration that raises without a reason', main(['--write-baseline', '--cwd', violating])],
    ];
    for (const [label, result] of refusals) {
      assert.equal(result.code, 1, `${label}: a refusal exits 1 — ${result.stdout}${result.stderr}`);
      assert.equal(lastLine(result), WHY_LINE, `${label}: the refusal closes with the canonical WHY`);
    }
  });

  it('an input the practice could not judge at all is NOT dressed as a size lesson', () => {
    // A tree with no git index cannot be enumerated: the reason a module should stay small explains
    // nothing about it, so the WHY stays off the input-error lane (exit 2, a different class).
    const cwd = join(TMP, `nogit${seq += 1}`);
    mkdirSync(join(cwd, 'docs', 'ai'), { recursive: true });
    writeFileSync(join(cwd, 'docs', 'ai', 'source-size.json'), JSON.stringify({ ...AUTHORED, baseline: {}, aggregate: {} }, null, 2));
    const result = check(cwd);
    assert.equal(result.code, 2);
    assert.ok(!`${result.stdout}${result.stderr}`.includes(CANONICAL_WHY));
  });
});

describe('spec:source-size/S75 — every source-size surface names a recorded exception', () => {
  it('names the exception and its reason across the checker, template and advisor, and keeps debt for piles', async () => {
    const { TEMPLATE_README } = await import('./source-size-report.mjs');
    const { BENEFITS, VARIANT_BENEFITS } = await import('./recommendations.mjs');

    const files = { 'src/big.mjs': lines(442) };
    const configWithRecord = (count) => ({
      ...AUTHORED,
      baseline: { 'src/big.mjs': { lines: count, reason: 'initial adoption' } },
    });
    const green = check(project({ files, config: configWithRecord(442) }));
    const stopped = check(project({ files, config: configWithRecord(441) }));
    const help = main(['--help']);
    const absent = project({ files: { 'src/ok.mjs': lines(10) }, config: null });
    const written = main(['--write-baseline', '--cwd', absent, '--reason', 'initial adoption']);
    assert.equal(green.code, 0, green.stdout);
    assert.equal(stopped.code, 1, stopped.stdout);
    assert.equal(help.code, 0, help.stdout);
    assert.equal(written.code, 0, written.stdout);

    const [, finding] = stopped.stdout.split('\n');
    assert.match(finding, /^src\/big\.mjs: /);
    const { schema, _README } = JSON.parse(readFileSync(configPath(absent), 'utf8'));
    const restatements = {
      'green practice line': lastLine(green),
      '--help': help.stdout,
      'source-size benefit': BENEFITS['source-size'],
      'source-size.layout benefit': VARIANT_BENEFITS['source-size.layout'],
    };
    assert.deepEqual({
      exportedWhy: SOURCE_SIZE_WHY,
      closingWhy: lastLine(stopped),
      schema,
      writtenReadme: _README,
      templateReadme: TEMPLATE_README,
      restatementsMissingAnExceptionWithItsReason: Object.keys(restatements).filter((name) => !EXCEPTION_WITH_REASON.test(restatements[name])),
      restatementsSayingDebt: Object.keys(restatements).filter((name) => DEBT_WORD.test(restatements[name])),
      findingsSayingDebt: [finding].filter((line) => DEBT_WORD.test(line)),
      pilesBenefitSaysDebt: DEBT_WORD.test(VARIANT_BENEFITS['source-size.piles']),
    }, {
      exportedWhy: CANONICAL_WHY,
      closingWhy: WHY_LINE,
      schema: 3,
      writtenReadme: CANONICAL_README,
      templateReadme: CANONICAL_README,
      restatementsMissingAnExceptionWithItsReason: [],
      restatementsSayingDebt: [],
      findingsSayingDebt: [],
      pilesBenefitSaysDebt: true,
    });
  });
});
