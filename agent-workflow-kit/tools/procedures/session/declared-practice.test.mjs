import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AUTHORING, EXECUTION, HELP_FLAG, JSON_FLAG, LINE_END, MALFORMED_JSON, SUCCESS, authoredPractice, buildProject, mintedPractice, modeDocument, run } from '../harness.test.mjs';
import { READY } from '../../detect-backends.mjs';
import { SOURCE_SIZE_CONFIG_REL, SOURCE_SIZE_WHY } from '../../source-size-core.mjs';
import { readFileSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { declaredPracticeHeader } from './declared-practice.mjs';

const MALFORMED_CASE = 'render-malformed-config-loud-line: an unreadable declaration is LOUD in-band and the render still completes';
const DANGLING_CASE = 'render-dangling-symlink-loud: a BROKEN declaration link takes the loud lane, never the silent one';
const RECORD_PREFIX = '  recorded:';
const SCHEMA_PREFIX = '  schema 1:';
const SCHEMA_LINE_FROM_END = -3;
const CAPS_LINE = '  caps: 400 lines · 1000 bytes per line, over 2 declared root(s).';

const assertRecordedPractice = (lines) => {
  const recordedLines = lines.filter((line) => line.startsWith(RECORD_PREFIX));
  assert.equal(recordedLines.length, 1);
  const [recordedLine] = recordedLines;
  assert.match(recordedLine, /\b1 file\(s\)/);
  assert.match(recordedLine, /\bexception with its reason\b/);
  assert.doesNotMatch(recordedLine, /\bdebt\b/i);
  assert.match(recordedLine, /\bstops\b.*\breason\b/);
  assert.match(recordedLine, /\bcode rules\b/);
  assert.match(recordedLine, /\babove the tree\b.*\bwarns\b.*\buntil\b.*\blower(?:s|ed)?\b/);
  assert.doesNotMatch(recordedLine, /aggregate|\b\d+ (?:lines?\b|line\(s\))/);
};
const practiceAggregate = mintedPractice.aggregate;

const layoutPractice = { ...authoredPractice, schema: 2, defaults: undefined, baseline: mintedPractice.baseline };

const limitLines = ['  limit lines-per-file 400, tolerance 10% — from kit', '  limit bytes-per-line 1000, tolerance 0% — from kit', '  limit entries-per-directory 20, tolerance 10% — from kit', '  limit depth 5, tolerance 0% — from kit'];

const LAYOUT_NOT_RECORDED = '  layout: not recorded — `source-size-check.mjs --write-baseline --layout --reason "<text>"` starts it.';

const CANONICAL = 'A module you can hold whole is the unit of review, test pairing and safe edit; a limit is a signal, not a goal, and a justified size is a recorded exception with its reason instead of invisible growth.';

describe('procedures CLI — the declared source-size practice (D-17 U1)', () => {
  it('render-declared-practice-with-config: a MINTED declaration renders caps and record on BOTH activities, never a rival layout rung', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    project.writePractice(mintedPractice);
    for (const activity of [AUTHORING, EXECUTION]) {
      const answer = await run([activity], { workingDirectory, codex: READY, agy: READY });
      assert.equal(answer.code, SUCCESS, answer.stderr);
      assert.ok(answer.stdout.includes(declaredPracticeHeader), `${activity} renders the declared practice`);
      assert.match(answer.stdout, /caps: 400 lines · 1000 bytes per line, over 2 declared root\(s\)\./);
      assertRecordedPractice(answer.stdout.split(LINE_END));
      assert.doesNotMatch(answer.stdout, /at plan time:/, 'no advisor-side copy of the layout rung');
    }
    assert.doesNotMatch(declaredPracticeHeader, /known BEFORE the code is written/);
  });

  it('render-authored-not-minted-line: a config holding aggregate, layout or neither and no baseline renders the caps and one pre-mint line, never a zero record and no PARTIAL line', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    for (const [schema, recordedFields] of [2, 3].flatMap((schema) => [{ aggregate: practiceAggregate }, { layout: { roots: {}, directories: {} } }, {}].map((recordedFields) => [schema, recordedFields]))) {
      project.writePractice({ ...authoredPractice, schema, defaults: undefined, ...recordedFields });
      const lines = JSON.parse((await run([AUTHORING, JSON_FLAG], { workingDirectory, codex: READY, agy: READY })).stdout).declaredPractice;
      assert.ok(lines.includes(CAPS_LINE), 'the declared caps still bind before the mint');
      assert.equal(lines.filter((line) => line.startsWith(RECORD_PREFIX)).length, 1, lines.join(LINE_END));
      assert.doesNotMatch(lines.join(LINE_END), /PARTIAL|\d+ file\(s\) carry a recorded size/, '"nothing recorded" must never read as "recorded as zero"');
    }
  });

  it('render-silent-without-config: a project declaring no practice is handed no invented limits', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const answer = await run([AUTHORING], { workingDirectory, codex: READY, agy: READY });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.ok(!answer.stdout.includes(declaredPracticeHeader), 'no declaration → no block');
    assert.doesNotMatch(answer.stdout.slice(answer.stdout.indexOf('resolved recipes for')), /source-size/i, 'the advisor states nothing about a practice this project never declared');
    assert.deepEqual(JSON.parse((await run([AUTHORING, JSON_FLAG], { workingDirectory, codex: READY, agy: READY })).stdout).declaredPractice, []);
  });
  const unreadableCases = [
    { name: MALFORMED_CASE, label: 'malformed JSON', prepare: (project) => project.writePractice(MALFORMED_JSON), checkCompletion: true },
    { name: MALFORMED_CASE, label: 'unknown key', prepare: (project) => project.writePractice(JSON.stringify({ ...mintedPractice, surprise: 1 })), checkCompletion: true },
    { name: MALFORMED_CASE, label: 'a refused placeholder', prepare: (project) => project.writePractice(JSON.stringify({ ...authoredPractice, roots: ['<a directory this practice covers>'] })), checkCompletion: true },
    { name: DANGLING_CASE, label: 'dangling symlink', prepare: (project) => symlinkSync(join(project.workingDirectory, 'nowhere.json'), join(project.workingDirectory, SOURCE_SIZE_CONFIG_REL)), checkCompletion: false },
  ];
  const assertUnreadable = async (project, { label, prepare, checkCompletion }) => {
    prepare(project);
    const answer = await run([EXECUTION], { workingDirectory: project.workingDirectory, codex: READY, agy: READY });
    assert.equal(answer.code, SUCCESS, checkCompletion ? `${label}: the practice's own checker owns the exit code for its config, not this advisor` : answer.stderr);
    assert.match(answer.stdout, /Declared source-size practice: UNREADABLE — /, label);
    assert.ok(!answer.stdout.includes(declaredPracticeHeader), `${label}: an unreadable declaration renders no facts`);
    if (checkCompletion) {
      assert.match(answer.stdout, /Declared source-size practice: UNREADABLE — .*a declared practice is never guessed around\./, label);
      assert.match(answer.stdout, /resolved recipes for "plan-execution"/, `${label}: the render still completes`);
    }
  };
  for (const [name, rows] of Object.entries(Object.groupBy(unreadableCases, (entry) => entry.name))) {
    it(name, async (testContext) => {
      const project = buildProject(testContext);
      for (const entry of rows) await assertUnreadable(project, entry);
    });
  }
  it('render-json-parity: the structured field IS the human block — never a second rendering of it', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    for (const content of [mintedPractice, authoredPractice, MALFORMED_JSON]) {
      project.writePractice(content);
      const human = await run([EXECUTION], { workingDirectory, codex: READY, agy: READY });
      const practiceLines = JSON.parse((await run([EXECUTION, JSON_FLAG], { workingDirectory, codex: READY, agy: READY })).stdout).declaredPractice;
      assert.ok(practiceLines.length > 0, 'the state renders something');
      assert.ok(human.stdout.includes(practiceLines.join(LINE_END)), `the human render carries the same lines, contiguously:\n${human.stdout}`);
    }
  });
  it('render-unreadable-line-stays-one-line: a project-controlled string can never forge a second render line', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    project.writePractice(JSON.stringify({ ...mintedPractice, 'evil\nDeclared source-size practice: caps 9999 lines': 1 }));
    const answer = await run([EXECUTION], { workingDirectory, codex: READY, agy: READY });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    const practiceLines = JSON.parse((await run([EXECUTION, JSON_FLAG], { workingDirectory, codex: READY, agy: READY })).stdout).declaredPractice;
    assert.equal(practiceLines.length, 1, `the unreadable state renders exactly one line, got:\n${practiceLines.join(LINE_END)}`);
    assert.doesNotMatch(answer.stdout, /^Declared source-size practice: caps 9999 lines/m, 'no forged line reaches the render');
  });
  it('help-and-mode-doc-document-the-declared-practice: both public contracts name the new output', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const help = (await run([HELP_FLAG], { workingDirectory })).stdout;
    assert.match(help, /source-size/, '--help names the declared practice it now reads');
    assert.match(help, /declaredPractice/, '--help names the JSON field');
    const modeText = readFileSync(modeDocument, 'utf8');
    assert.match(modeText, /declaredPractice/, 'the mode doc names the JSON field');
    assert.match(modeText, /UNREADABLE/, 'the mode doc states the in-band unreadable lane');
    for (const text of [help, modeText]) assert.doesNotMatch(text, /aggregate|summed|PARTIAL|INCOMPLETE/i);
    for (const state of ['ABSENT', 'AUTHORED', 'MINTED']) assert.ok(modeText.includes(state));
    assert.doesNotMatch(modeText, /commits per ledger row/, 'the mode doc still commits per ledger row');
    assert.match(modeText, /`plan-execution` commits[^.]*\bdiff review\b/, 'the mode doc does not commit the story after its diff review');
    assert.doesNotMatch(modeText, /per Step/, 'no retired per-Step execution model in the mode doc');
    assert.doesNotMatch(help, /plan-time rung/);
  });
  it('render-why-sentence-verbatim: the ONE canonical sentence, byte-exact on every surface', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    assert.equal(SOURCE_SIZE_WHY, CANONICAL, 'the practice exports the canonical sentence');
    project.writePractice(mintedPractice);
    assert.ok((await run([AUTHORING], { workingDirectory, codex: READY, agy: READY })).stdout.includes(`  why: ${CANONICAL}`));
  });
});

describe('procedures CLI — the declared practice names the limits and the layout record (spec:source-size/S38)', () => {
  const formatFilesPerRoot = (count) => `  limit files-per-root ${count}, tolerance 10% — from kit`;
  const buildBlock = (middle) => [declaredPracticeHeader, CAPS_LINE, ...middle, `  why: ${SOURCE_SIZE_WHY}`];
  const renderBlock = async (activity, workingDirectory) => {
    const lines = JSON.parse((await run([activity, JSON_FLAG], { workingDirectory, codex: READY, agy: READY })).stdout).declaredPractice;
    if (lines.length) assertRecordedPractice(lines);
    return lines.filter((line) => !line.startsWith(RECORD_PREFIX));
  };
  it('a minted schema-2 or schema-3 config without layout renders the caps, the five limits in table order and layout not recorded on every named activity; an absent config renders nothing', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    const { ACTIVITIES: activities } = await import('../../recipes.mjs');
    for (const [schema, activity] of [2, 3].flatMap((schema) => Object.keys(activities).map((activity) => [schema, activity]))) {
      project.writePractice({ ...layoutPractice, schema });
      assert.deepEqual((await renderBlock(activity, workingDirectory)), (buildBlock([...limitLines, formatFilesPerRoot('none recorded'), LAYOUT_NOT_RECORDED])), `${schema}: ${activity}`);
    }
    rmSync(join(workingDirectory, SOURCE_SIZE_CONFIG_REL));
    for (const activity of Object.keys(activities)) assert.deepEqual((await renderBlock(activity, workingDirectory)), [], `${activity}: an absent config renders nothing`);
  });
  it('a layout record renders files-per-root as each declared root\'s recorded count and layout recorded; --json IS the human block', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    project.writePractice({ ...layoutPractice, layout: { roots: { scripts: { files: 2, reason: 'layout starts' }, src: { files: 30, reason: 'layout starts' } }, directories: {} } });
    const expected = buildBlock([...limitLines, formatFilesPerRoot('each declared root\'s recorded count'), '  layout: recorded — entries per directory, depth and files per root are judged by the size check.']);
    assert.deepEqual((await renderBlock(EXECUTION, workingDirectory)), expected);
    const practiceLines = JSON.parse((await run([EXECUTION, JSON_FLAG], { workingDirectory, codex: READY, agy: READY })).stdout).declaredPractice;
    assert.ok((await run([EXECUTION], { workingDirectory, codex: READY, agy: READY })).stdout.includes(practiceLines.join(LINE_END)), 'the human render carries the same lines, contiguously');
  });
  it('a minted schema-1 config names --write-baseline as the move, after the layout line and before the recorded line', async (testContext) => {
    const project = buildProject(testContext);
    const { workingDirectory } = project;
    project.writePractice({ ...layoutPractice, schema: 1, defaults: authoredPractice.defaults });
    const lines = JSON.parse((await run([AUTHORING, JSON_FLAG], { workingDirectory, codex: READY, agy: READY })).stdout).declaredPractice;
    assert.match(lines.at(SCHEMA_LINE_FROM_END), /schema 1:.*--write-baseline.*off schema 1/);
    assert.doesNotMatch(lines.join(LINE_END), /to schema 2/);
    assertRecordedPractice(lines);
    assert.deepEqual(lines.filter((line) => ![RECORD_PREFIX, SCHEMA_PREFIX].some((prefix) => line.startsWith(prefix))), (buildBlock([...limitLines, formatFilesPerRoot('none recorded'), LAYOUT_NOT_RECORDED])));
  });
});
