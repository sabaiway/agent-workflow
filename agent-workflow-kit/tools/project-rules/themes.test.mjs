import assert from 'node:assert/strict';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { isAbsolute, relative } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { KIT_LINT_SETTINGS, tokenizeMarkdown } from '../../references/scripts/shared/index.mjs';
import { parseFrontmatter } from '../../references/scripts/docs-size/index.mjs';
import { THEME_NAMES, KIT as layoutKit, LOCAL as layoutLocal, EFFECTIVE as layoutEffective, RECORD as recordPath, load, need, readKitUnits } from './rules-harness.test.mjs';

const HEAD_UNIT_COUNTS = Object.freeze({ CORE: 2, JAVASCRIPT_TYPESCRIPT: 9 });
const CORE_SECTION_COUNTS = Object.freeze([4, 5, 3, 4, 3, 3, 3, 4]);
const CODE_THEME_TAIL = -2;
const HEAD_UNIT_INDEXES = Object.freeze({ PRECEDENCE: 0, REACH: 1, IDENTIFIERS: 3, EXCEPTIONS: 4 });
const SECTION_INDEXES = Object.freeze({ JAVASCRIPT_TYPESCRIPT: 0, TYPESCRIPT: 1, MODULES: 5, LITERALS: 6 });
const RULE_INDEXES = Object.freeze({ CLASS: 1, NAMING: 8, TYPE_IMPORT: 2, MODULE_SIZE: 2, DUPLICATION: 1, COMMENTS: 2 });
const CODE_TEMPLATE_INDEXES = Object.freeze({ CORE: 0, JAVASCRIPT_TYPESCRIPT: 1 });
const PACKAGE_INDEXES = Object.freeze({ KIT: 0, MEMORY: 1 });
const MARKDOWN_LEVELS = Object.freeze({ TITLE: 1, SECTION: 2 });
const POSITIONS = Object.freeze({ FIRST: 0, LAST: -1, NEXT_OFFSET: 1, NOT_FOUND: -1, TEMPLATE_URL: 1, CAPTURE_GROUP: 1 });
const COUNTS = Object.freeze({ SINGLE: 1, EMPTY: 0, NESTED_SECTION_DEPTH: 2 });
const TEXT_TOKENS = Object.freeze({ LINE: '\n', WORD: ' ', SENTENCE: '. ', EMPTY_TEXT: '', PARENT_DIRECTORY: '..' });
const kitRoot = Object.freeze(new URL('../../', import.meta.url));
const PLACEHOLDER_TOKENS = Object.freeze(['{{', '}}', '${']);
const PLACEHOLDER_WORD = Object.freeze(/<[A-Za-z][\w-]*>/);
const PLACEHOLDER_MARKER_PATTERN = Object.freeze(/\b(TODO|TBD|XXX)\b/);
const KIT_PATH_PATTERN = Object.freeze(/<kit>|\$\{CLAUDE_SKILL_DIR\}|agent-workflow-kit\/|references\//);
const repositoryRoot = Object.freeze(new URL('../', kitRoot));
const engineRoot = Object.freeze(new URL('agent-workflow-engine/', repositoryRoot));
const specCanon = Object.freeze(new URL('references/specs.md', engineRoot));
const SLICED_BULLET = '- **Spec drives modular, feature-sliced architecture.**';
const QUESTION_LEAD = '- **A question is answered, not acted on.**';
const QUESTION_TOKENS = Object.freeze([
  'only asks for information or an opinion changes nothing',
  'A request phrased as a question',
  'work the user already approved run as before',
  'undo it yourself in the same turn when it is your own and safely reversible',
  'otherwise say plainly what was changed',
]);
const PROJECT_LAYOUT = 'project-layout';
const COMMUNICATION = 'communication';
const STORY_SESSIONS = 'story-sessions';
const LENS = 'lens';
const ENGINE_HOME = 'engine';
const KIT_HOME = 'kit';
const THEMES_EXPORT = 'THEMES';
const THEME_PATHS_EXPORT = 'themePaths';
const CLOSING_BULLET = '- **Two blocks for the user.**';
const PACKAGES = Object.freeze(['agent-workflow-kit', 'agent-workflow-memory']);
const CODE_HEADING = '### 2.2. Code rules';
const TEXT_ENCODING = 'utf8';
const THEMES_MODULE = './themes.mjs';
const PRECEDENCE_EXPORT = 'PRECEDENCE_LINE';
const architectureTemplates = Object.freeze([...PACKAGES].reverse().map((packageName) => `${packageName}/references/templates/architecture.md`));
const START_READ_WHEN = '**Start of every session**';
const BEFORE_READ_WHEN = '**Before any code change**';
const themeEntries = Object.freeze(THEME_NAMES.map((name) => Object.freeze({ name, home: name === LENS ? ENGINE_HOME : KIT_HOME, template: `references/rules/${name}.md`, readWhen: name === PROJECT_LAYOUT ? START_READ_WHEN : BEFORE_READ_WHEN })));
const codeThemeNames = Object.freeze(THEME_NAMES.slice(CODE_THEME_TAIL));
const themeTemplates = Object.freeze(themeEntries.map(({ name, home, template }) => Object.freeze([name, Object.freeze(new URL(template, home === ENGINE_HOME ? engineRoot : kitRoot))])));
const layoutTemplate = themeTemplates[POSITIONS.FIRST][POSITIONS.TEMPLATE_URL];
const codeTemplates = Object.freeze(themeTemplates.slice(CODE_THEME_TAIL));
const communicationTemplate = themeTemplates.find(([name]) => name === COMMUNICATION)[POSITIONS.TEMPLATE_URL];
const newKitThemes = Object.freeze([
  Object.freeze([COMMUNICATION, '# Communication', (body) => assert.ok(body.at(POSITIONS.LAST).startsWith(CLOSING_BULLET), body.at(POSITIONS.LAST))]),
  Object.freeze([STORY_SESSIONS, '# Story sessions', (body) => {
    assert.equal(body.length, COUNTS.SINGLE, 'one body line');
    assert.ok(body[POSITIONS.FIRST].slice(body[POSITIONS.FIRST].lastIndexOf(TEXT_TOKENS.SENTENCE) + TEXT_TOKENS.SENTENCE.length).includes('only when it writes new tests or code'), body[POSITIONS.FIRST]);
  }]),
]);
const PRESCRIPTIONS = Object.freeze([
  'A module is a directory', 'code', 'tests', 'mocks', 'fixtures', 'command-line entry',
  'Tests live inside the module',
  'index file', 'exports only what is used', 'Nothing outside reaches past the index',
  "No README repeats the module's spec",
  'Modules nest by meaning', 'slice', 'shared layer', 'never nest by technical layer',
  "A spec's path mirrors its module's path",
  'Old code keeps its place as a recorded exception', 'New and touched code follows',
]);
const readLayoutTemplate = () => readFileSync(layoutTemplate, TEXT_ENCODING);
const readBodyLines = (text) => tokenizeMarkdown(text).lines;
const readAfterTitle = (text) => {
  const lines = readBodyLines(text);
  return lines.slice(lines.findIndex((line) => line.startsWith('# ')) + POSITIONS.NEXT_OFFSET).filter((line) => line.trim() !== TEXT_TOKENS.EMPTY_TEXT);
};
const readTitle = (text) => readBodyLines(text).find((line) => line.startsWith('# '));
const readSectionProse = (text, heading) => text.split(`\n${heading}\n`)[POSITIONS.NEXT_OFFSET]?.split('\n## ')[POSITIONS.FIRST].split(TEXT_TOKENS.LINE).map((line) => line.trim()).filter(Boolean).join(TEXT_TOKENS.WORD);
const readSliceBullet = (text) => {
  const start = text.indexOf(SLICED_BULLET);
  const end = text.indexOf('\n- **', start + SLICED_BULLET.length);
  if (start === POSITIONS.NOT_FOUND) return TEXT_TOKENS.EMPTY_TEXT;
  return text.slice(start, end === POSITIONS.NOT_FOUND ? undefined : end);
};
const findLead = (text) => text.slice(text.indexOf('\n# Architecture\n')).split(TEXT_TOKENS.LINE).find((line) => line.startsWith('> '));
const loadEffective = async () => need(await load(THEMES_MODULE), THEME_PATHS_EXPORT)(PROJECT_LAYOUT).effective;
const loadPrecedenceLine = async () => need(await load(THEMES_MODULE), PRECEDENCE_EXPORT);
const CORE_HEADINGS = Object.freeze(['Names', 'Functions', 'Effects and state', 'Data and types', 'Errors and async', 'Modules', 'Literals and comments', 'Tests']);
const JAVASCRIPT_TYPESCRIPT_HEADINGS = Object.freeze(['JS and TS files', 'TS files only']);
const INLINE_CONFIG = 'linterOptions.noInlineConfig';
const IDENTIFIERS_UNIT = Object.freeze([
  'no-else-return', 'no-lonely-if', 'no-nested-ternary', 'max-depth', 'agent-workflow/env-in-entry-files',
  '@typescript-eslint/no-explicit-any', '@typescript-eslint/consistent-type-assertions', '@typescript-eslint/no-non-null-assertion',
  '@typescript-eslint/switch-exhaustiveness-check', '@typescript-eslint/no-floating-promises', 'import-x/no-cycle', 'import-x/no-self-import',
  '@typescript-eslint/ban-ts-comment', INLINE_CONFIG, 'agent-workflow/import-through-index',
]);
const SECTION_RULE_IDENTIFIERS = Object.freeze([
  Object.freeze([
    Object.freeze(['prefer-const', 'no-var', 'agent-workflow/no-let']), Object.freeze(['agent-workflow/no-class']), Object.freeze(['agent-workflow/arrow-functions']),
    Object.freeze(['max-params']), Object.freeze(['agent-workflow/no-default-export']), Object.freeze(['no-throw-literal', '@typescript-eslint/only-throw-error']),
    Object.freeze(['no-empty']), Object.freeze(['no-use-before-define', '@typescript-eslint/no-use-before-define']), Object.freeze(['agent-workflow/names-case', '@typescript-eslint/naming-convention']), Object.freeze([]),
  ]),
  Object.freeze([Object.freeze(['@typescript-eslint/consistent-type-definitions']), Object.freeze([]), Object.freeze(['@typescript-eslint/no-import-type-side-effects'])]),
]);
const checkerIdentifiers = Object.freeze([...IDENTIFIERS_UNIT.filter((identifier) => identifier !== INLINE_CONFIG), ...SECTION_RULE_IDENTIFIERS.flat(COUNTS.NESTED_SECTION_DEPTH)]);
const readBacktickedTokens = (text) => [...text.matchAll(/`([^`]+)`/g)].map((match) => match[POSITIONS.CAPTURE_GROUP]);
const assertRuleIdentifiers = (unit, expected) => {
  assert.deepEqual(readBacktickedTokens(unit.text).filter((token) => /[-/]/.test(token)), expected, unit.label);
  if (expected.length === COUNTS.EMPTY) return;
  const trailing = unit.text.trim().match(/`[^`]+`(?:,\s*`[^`]+`)*\.?$/)?.[POSITIONS.FIRST] ?? TEXT_TOKENS.EMPTY_TEXT;
  assert.deepEqual(readBacktickedTokens(trailing), expected, unit.label);
};
const readCodeTemplate = (index) => readFileSync(codeTemplates[index][POSITIONS.TEMPLATE_URL], TEXT_ENCODING);
const assertNoPlaceholders = (text) => {
  for (const token of PLACEHOLDER_TOKENS) assert.ok(!text.includes(token), `no ${token}`);
  assert.doesNotMatch(text.replaceAll('`<const>`', TEXT_TOKENS.EMPTY_TEXT), PLACEHOLDER_WORD, 'no <word> placeholder');
  assert.doesNotMatch(text, PLACEHOLDER_MARKER_PATTERN, 'no TODO, TBD or XXX');
};
const assertTemplateOpening = async (text, title) => {
  const fields = parseFrontmatter(text);
  assert.ok(fields !== null && tokenizeMarkdown(text).frontmatter.length > COUNTS.EMPTY, 'frontmatter');
  assert.deepEqual(Object.keys(fields).sort(), Object.keys(parseFrontmatter(readLayoutTemplate())).sort());
  assert.deepEqual([fields.type, fields.owner], ['rules', KIT_HOME]);
  assert.match(fields.maxLines, /^[1-9][0-9]*$/);
  assert.equal(readTitle(text), title);
  const precedence = await loadPrecedenceLine();
  assert.equal(readAfterTitle(text)[POSITIONS.FIRST], precedence);
  return precedence;
};
const inspectCodeTemplate = async (text, { title, headings, headCount }) => {
  const precedence = await assertTemplateOpening(text, title);
  const inspection = await readKitUnits(text);
  assert.equal(inspection.ok, true, inspection.reason);
  assert.deepEqual([inspection.units[HEAD_UNIT_INDEXES.PRECEDENCE].label, inspection.units[HEAD_UNIT_INDEXES.PRECEDENCE].text], ['K1', precedence]);
  assert.deepEqual(inspection.headings.filter(({ level }) => level === MARKDOWN_LEVELS.TITLE).map(({ text }) => text), [title]);
  const sections = inspection.headings.filter(({ level }) => level === MARKDOWN_LEVELS.SECTION);
  assert.deepEqual(sections.map(({ text }) => text), headings.map((heading) => `## ${heading}`));
  assert.equal(inspection.units.filter(({ line }) => line < sections[POSITIONS.FIRST].line).length, headCount);
  assertNoPlaceholders(text);
  assert.doesNotMatch(text, KIT_PATH_PATTERN, 'no kit path');
  return { units: inspection.units, sections: sections.map((section, index) => inspection.units.filter(({ line }) => line > section.line && line < (sections[index + POSITIONS.NEXT_OFFSET]?.line ?? Infinity))) };
};

describe("spec:project-rules/S1 THEMES holds exactly project-layout, communication, story-sessions, lens, code-rules and code-rules-js-ts in that order, each with its name, its home (engine for lens, kit for the other five), its template path references/rules/<name>.md and its read-when, Start of every session in bold for project-layout and Before any code change in bold for the other five, themePaths derives each theme's kit, local, effective and record paths, and CODE_THEMES holds exactly code-rules and code-rules-js-ts, frozen, each a THEMES name", () => {
  it('CODE_THEMES is the frozen list of the two code theme names', async () => {
    const themes = await load(THEMES_MODULE);
    const names = need(themes, 'CODE_THEMES');
    assert.deepEqual(names, ['code-rules', 'code-rules-js-ts']);
    assert.ok(Object.isFrozen(names));
    assert.ok(names.every((name) => themes.THEMES.some((theme) => theme.name === name)));
  });
  it('THEMES is a frozen array of exactly the six frozen entries with their home, template and read-when', async () => {
    const themes = need(await load(THEMES_MODULE), THEMES_EXPORT);
    assert.ok(Array.isArray(themes));
    assert.ok(Object.isFrozen(themes), 'THEMES is frozen');
    assert.ok(themes.every((entry) => Object.isFrozen(entry)), 'every entry is frozen');
    assert.deepEqual(themes.map((entry) => ({ ...entry })), themeEntries);
  });
  it("each kit-homed template resolves to a regular file under the kit root, the engine-homed one under the engine's", () => {
    for (const { template, home } of themeEntries) {
      const root = home === ENGINE_HOME ? engineRoot : kitRoot;
      assert.ok(!isAbsolute(template), 'the template path is relative to its home');
      const absolutePath = fileURLToPath(new URL(template, root));
      const relativePath = relative(fileURLToPath(root), absolutePath);
      assert.ok(relativePath !== TEXT_TOKENS.EMPTY_TEXT && !relativePath.startsWith(TEXT_TOKENS.PARENT_DIRECTORY) && !isAbsolute(relativePath), `${template} stays under its home`);
      assert.ok(lstatSync(absolutePath).isFile(), `${home}: ${template} is a regular file`);
    }
  });
  it("themePaths('project-layout') is a frozen record of its kit, local, effective and record paths", async () => {
    const deriveThemePaths = need(await load(THEMES_MODULE), THEME_PATHS_EXPORT);
    const paths = deriveThemePaths(PROJECT_LAYOUT);
    assert.ok(Object.isFrozen(paths), 'the paths are frozen');
    assert.deepEqual({ ...paths }, {
      kit: layoutKit,
      local: layoutLocal,
      effective: layoutEffective,
      record: recordPath,
    });
  });
  it('themePaths derives the same shape from any name, the record path shared', async () => {
    const deriveThemePaths = need(await load(THEMES_MODULE), THEME_PATHS_EXPORT);
    const paths = deriveThemePaths('another-theme');
    assert.ok(Object.isFrozen(paths), 'the paths are frozen');
    assert.deepEqual({ ...paths }, {
      kit: 'docs/ai/rules/another-theme.md',
      local: 'docs/ai/rules/local/another-theme.md',
      effective: 'docs/ai/rules/effective/another-theme.md',
      record: recordPath,
    });
  });
});

describe('spec:project-rules/S2 the bundled project-layout template opens with the precedence line, then keyless prose stating each prescription', () => {
  it('carries frontmatter and PRECEDENCE_LINE as the first non-blank line after the title', async () => {
    const text = readLayoutTemplate();
    assert.ok(tokenizeMarkdown(text).frontmatter.length > COUNTS.EMPTY);
    assert.notEqual(parseFrontmatter(text), null);
    assert.equal(readAfterTitle(text)[POSITIONS.FIRST], await loadPrecedenceLine());
  });
  it('holds at least two sections of plain prose: no fence, table or list line', () => {
    const lines = readBodyLines(readLayoutTemplate());
    assert.ok(lines.filter((line) => line.startsWith('## ')).length >= 2, 'at least two ## sections');
    const shaped = lines.filter((line) => /^\s*(```|~~~|\||[-*+]\s|\d+[.)]\s)/.test(line));
    assert.deepEqual(shaped, [], 'no fence, table or list line');
  });
  it('holds no key line', () => {
    const keys = readBodyLines(readLayoutTemplate()).filter((line) => /^\s*(?:[-*+]\s+)?[^\s:=]+[:=]/.test(line));
    assert.deepEqual(keys, [], 'no body line is a key');
  });
  it('holds no placeholder', () => {
    assertNoPlaceholders(readLayoutTemplate());
  });
  it('states every layout prescription of the themes part, the spec section exactly its sentence', () => {
    const body = readBodyLines(readLayoutTemplate()).join(TEXT_TOKENS.LINE);
    const missing = PRESCRIPTIONS.filter((phrase) => !body.includes(phrase));
    assert.deepEqual(missing, [], 'every prescription phrase is present');
    assert.equal(readSectionProse(readLayoutTemplate(), '## The spec mirrors the module'), "Specs live in docs/ai/specs. A spec's path mirrors its module's path, so the name of one gives the place of the other.");
  });
  it('the Old code section points to the code rules in its exact sentence', () => {
    assert.equal(readSectionProse(readLayoutTemplate(), '## Old code'), 'Old code keeps its place as a recorded exception. New and touched code follows these rules and the code rules.');
  });
});

describe('spec:project-rules/S26 the communication and story-sessions kit templates carry their outgoing section bodies under the precedence line', () => {
  for (const [name, title, bodyRule] of newKitThemes) {
    it(`references/rules/${name}.md: the frontmatter form, the title, PRECEDENCE_LINE, then the section body with no heading, number or kit path`, async () => {
      const text = readFileSync(new URL(`references/rules/${name}.md`, kitRoot), TEXT_ENCODING);
      await assertTemplateOpening(text, title);
      const [, ...body] = readAfterTitle(text);
      assert.ok(body.length > COUNTS.EMPTY, 'a body after the precedence line');
      assert.deepEqual(body.filter((line) => line.startsWith('#')), [], 'the section heading is dropped');
      assert.deepEqual(body.filter((line) => /§ ?[0-9]|\b[0-9]+\.[0-9]+\.\s/.test(line)), [], 'no number names a section of another file');
      assert.doesNotMatch(text, KIT_PATH_PATTERN, 'no kit path');
      bodyRule(body);
    });
  }
});

describe('spec:project-rules/S39 the communication question bullet occurs once after Lead with the result and before Two blocks for the user, carrying its bound tokens', () => {
  it('the communication body carries exactly one question bullet directly after Lead with the result, before Two blocks for the user, with all five tokens', () => {
    const lines = readAfterTitle(readFileSync(communicationTemplate, TEXT_ENCODING));
    const questions = lines.filter((line) => line.startsWith(QUESTION_LEAD));
    assert.equal(questions.length, COUNTS.SINGLE, 'exactly one question bullet');
    const questionIndex = lines.indexOf(questions[POSITIONS.FIRST]);
    const leadResultIndex = lines.findIndex((line) => line.startsWith('- **Lead with the result**'));
    const closeIndex = lines.findIndex((line) => line.startsWith(CLOSING_BULLET));
    assert.ok(leadResultIndex >= POSITIONS.FIRST, 'Lead with the result bullet is present');
    assert.equal(questionIndex, leadResultIndex + POSITIONS.NEXT_OFFSET, 'the question bullet directly follows Lead with the result');
    assert.ok(questionIndex < closeIndex, 'the question bullet comes before Two blocks for the user');
    for (const token of QUESTION_TOKENS) assert.ok(questions[POSITIONS.FIRST].includes(token), token);
  });
});

describe('spec:project-rules/S27 the precedence line opens every theme template and the kit block', () => {
  for (const [name, templateUrl] of themeTemplates) {
    it(`${name}: the first non-blank line after the title is PRECEDENCE_LINE`, async () => {
      assert.equal(readAfterTitle(readFileSync(templateUrl, TEXT_ENCODING))[POSITIONS.FIRST], await loadPrecedenceLine());
    });
  }
  it("the kit block's first body line is PRECEDENCE_LINE, which names no workflow:kit marker", async () => {
    const precedence = await loadPrecedenceLine();
    const themes = need(await load(THEMES_MODULE), THEMES_EXPORT);
    const block = await import('../inject-methodology.mjs');
    const composed = need(block, 'composeKitBlock')({ fragments: { methodology: 'The methodology.', orchestration: 'The recipes.', autonomy: 'The policy.' }, themes });
    const lines = composed.split(TEXT_TOKENS.LINE);
    const start = lines.findIndex((line) => line.trim() === need(block, 'BLOCK_START'));
    assert.ok(start >= POSITIONS.FIRST, composed);
    assert.equal(lines.slice(start + POSITIONS.NEXT_OFFSET).find((line) => line.trim() !== TEXT_TOKENS.EMPTY_TEXT), precedence);
    assert.equal(precedence.includes('workflow:kit'), false);
    assert.equal(precedence.includes(TEXT_TOKENS.LINE), false, 'one line');
  });
});

describe('spec:project-rules/S36 the lens template lives only in the engine', () => {
  it('the kit ships no references/rules/lens.md and the engine ships no lens fragment or prior store', () => {
    assert.equal(existsSync(new URL('references/rules/lens.md', kitRoot)), false, 'kit references/rules/lens.md');
    for (const relativePath of ['references/agent-rules-lens.md', 'references/agent-rules-lens-priors.md']) {
      assert.equal(existsSync(new URL(relativePath, engineRoot)), false, relativePath);
    }
  });

  it('engine-source.mjs exports LENS_THEME_REL and no LENS_FRAGMENT_REL or LENS_PRIORS_REL', async () => {
    const source = await import('../engine-source.mjs');
    assert.equal(need(source, 'LENS_THEME_REL'), themeEntries.find(({ name }) => name === LENS).template);
    assert.deepEqual(['LENS_FRAGMENT_REL', 'LENS_PRIORS_REL'].filter((name) => name in source), []);
  });
});

describe("spec:project-rules/S48 the core code rules template has its head and eight sections, the strengthened rules and the Modules section's third rule, without checker ids", () => {
  it("the core template has the frontmatter, title, precedence, head and eight sections with exact rule counts, the strengthened rules and the Modules section's third rule, without checker ids, placeholders or kit paths", async () => {
    const text = readCodeTemplate(CODE_TEMPLATE_INDEXES.CORE);
    const { sections } = await inspectCodeTemplate(text, { title: '# Code rules', headings: CORE_HEADINGS, headCount: HEAD_UNIT_COUNTS.CORE });
    assert.deepEqual(sections.map((units) => units.length), CORE_SECTION_COUNTS);
    const moduleRule = sections[SECTION_INDEXES.MODULES][RULE_INDEXES.MODULE_SIZE].text;
    const literalRules = sections[SECTION_INDEXES.LITERALS];
    const rulePatterns = [
      [moduleRule, [/one concern/, /own seams/, /its tests moving with it/, /size check/, /alarm/, /whether (?:these|the) rules were kept/, /never[^.;]*split by the number/, /recorded exception/, /reason/]],
      [literalRules[RULE_INDEXES.DUPLICATION].text, [/duplicated logic/, /one definition/, /every user/, /import/, /where the language has one/]],
      [literalRules[RULE_INDEXES.COMMENTS].text, [/cannot carry the fact/, /self-explaining/, /restates/, /spec/, /decision record/, /changelog/, /one-line pointer/]],
    ];
    for (const [rule, patterns] of rulePatterns) {
      for (const pattern of patterns) assert.match(rule, pattern);
    }
    assert.doesNotMatch(moduleRule, /\d/);
    assert.deepEqual(checkerIdentifiers.filter((identifier) => text.includes(identifier)), []);
  });
});

describe("spec:project-rules/S49 the JS and TS template references/rules/code-rules-js-ts.md carries frontmatter with the keys of project-layout.md, type rules and owner kit, the title Code rules: JS and TS, PRECEDENCE_LINE as the " +
  "first non-blank line after the title, the eight head units of part code-themes in its order, the second naming the check's reach as far as its checker sees, a green check as no proof and review judging every rule whole, " +
  "the ids unit naming exactly the ids the part lists for it, each against its rule, its cycle clause naming the import type statement and the import() in a type position as no edge, the cycles the check does not see as " +
  "review's and a type-only self-import as refused, and the option linterOptions.noInlineConfig, the fourth naming the least exception, off, error followed by all of the check's options, the options key, files and " +
  "docs/ai/kit-lint.json, that path in no backticks and equal to KIT_LINT_SETTINGS of the shared locations, the units (d) to (h) holding no checker id, no command and no spec, then exactly the sections JS and TS files and " +
  "TS files only, each rule in the part's order ending with exactly the ids the part names for it and the two rules the part gives no id ending with no checker id, the class rule naming pure functions, closures and modules, " +
  "the naming rule naming a constant's UPPER_CASE, Object.freeze, the TS value-less const, the component and one component per file, the third TS rule naming import type, no placeholder and no kit path", () => {
  it('the JS and TS template has the exact headings, head units and trailing ids per rule, without placeholders or kit paths', async () => {
    const text = readCodeTemplate(CODE_TEMPLATE_INDEXES.JAVASCRIPT_TYPESCRIPT);
    const { units, sections } = await inspectCodeTemplate(text, { title: '# Code rules: JS and TS', headings: JAVASCRIPT_TYPESCRIPT_HEADINGS, headCount: HEAD_UNIT_COUNTS.JAVASCRIPT_TYPESCRIPT });
    assert.deepEqual(readBacktickedTokens(units[HEAD_UNIT_INDEXES.IDENTIFIERS].text).filter((token) => /[-/]/.test(token) || token === INLINE_CONFIG), IDENTIFIERS_UNIT);
    assert.deepEqual(readBacktickedTokens(units[HEAD_UNIT_INDEXES.REACH].text), ['.js', '.mjs', '.cjs', '.jsx', '.ts', '.mts', '.cts', '.tsx']);
    const headPatterns = [
      [/\.js.*\.mjs.*\.cjs.*\.jsx.*\.ts.*\.mts.*\.cts.*\.tsx/, /core code rules/, /not restated/],
      [/checker ids/, /layer/, /tsconfig/, /as far as its checker sees/, /green check/, /no proof/, /review/, /every rule/, /whole/],
      [/core and layout rules/, /named against its rule/, /import type.*import\(\).*type position.*no edge|no edge.*import type.*import\(\).*type position/, /review/, /type-only.*self-import|self-import.*type-only/, /does not see one written as an `import\(\)` in a type position, one whose path is not a plain string and one it cannot resolve/, /cannot resolve|unresolved/, /a cycle through an import whose path is not a plain string or that it cannot resolve/, /every name.*type/, /two or more/, /require/, /import = require/, /type re-export/, /JS.*require.*TS/, /export type/, /mixed import/],
      [/replaces its ids/, /least exception/, /`exceptions`/, /`id`/, /`setting`/, /`reason`/, /local rule/, /`off`/, /`error`.*all.*options/, /`options`/, /`files`/, /where the settings file says `"schema": 2`, as one it creates does, `fileKind`/, /`js`/, /`ts`/, /same change/, /core/, /per theme/],
      [/commit guard/, /count/, /one check/, /suppress/, /diff review/, /offset/, /same file/, /not armed/, /refuses no commit/, /hidden deployment/, /not tracked/, /host without the kit/],
      [/inline directive comments/, /violation/, /count/],
      [/fix of old code/, /prune/, /same change/, /linked work tree/, /tracked/, /suppression/, /no longer/],
      [/project's own lint/, /conflict/, /user/, /never picks/],
    ];
    for (const [index, patterns] of headPatterns.entries()) {
      for (const pattern of patterns) assert.match(units[index + POSITIONS.NEXT_OFFSET].text, pattern);
    }
    const settingsPath = units[HEAD_UNIT_INDEXES.EXCEPTIONS].text.match(/docs\/ai\/[^\s`,)]+\.json/)?.[POSITIONS.FIRST];
    assert.equal(settingsPath, KIT_LINT_SETTINGS);
    assert.ok(!units[HEAD_UNIT_INDEXES.EXCEPTIONS].text.includes(`\`${KIT_LINT_SETTINGS}\``));
    for (const unit of units.slice(HEAD_UNIT_INDEXES.EXCEPTIONS, HEAD_UNIT_COUNTS.JAVASCRIPT_TYPESCRIPT)) {
      assert.deepEqual(readBacktickedTokens(unit.text).filter((token) => /[-/]/.test(token)), []);
      assert.deepEqual(checkerIdentifiers.filter((identifier) => unit.text.includes(identifier)), []);
      assert.doesNotMatch(unit.text, /\bnode\s|--prune|\.mjs\b|\bspec\b/);
    }
    assert.deepEqual(sections.map((section) => section.length), SECTION_RULE_IDENTIFIERS.map((identifiers) => identifiers.length));
    for (const pattern of [/No class/, /pure functions/, /closures/, /modules/]) assert.match(sections[SECTION_INDEXES.JAVASCRIPT_TYPESCRIPT][RULE_INDEXES.CLASS].text, pattern);
    for (const pattern of [/constant.*(?:always|must|takes).*UPPER_CASE/, /UPPER_CASE.*only.*constant/, /Object\.freeze/, /module-level/, /const/, /declared with no value|value-less|without a value/, /component/, /one component per file|(?:file|each file).*at most one component|at most one component.*file/, /camelCase/, /PascalCase name of a variable, a function or a class holding a lower-case letter/, /literals/, /spreads?/, /arithmetic/, /bitwise/, /comparison/, /logical/, /conditional/, /as const/, /satisfies/, /tagged template/, /member read/]) assert.match(sections[SECTION_INDEXES.JAVASCRIPT_TYPESCRIPT][RULE_INDEXES.NAMING].text, pattern);
    assert.match(sections[SECTION_INDEXES.TYPESCRIPT][RULE_INDEXES.TYPE_IMPORT].text, /import type/);
    sections.forEach((section, index) => section.forEach((unit, ruleIndex) => assertRuleIdentifiers(unit, SECTION_RULE_IDENTIFIERS[index][ruleIndex])));
  });
});

describe('spec:project-rules/S50 the code rules live once and the templates point to them', () => {
  const rulesTemplates = PACKAGES.map((packageName) => `${packageName}/references/templates/agent_rules.md`);
  const entryTemplates = PACKAGES.map((packageName) => `${packageName}/references/templates/AGENTS.md`);
  const rowTemplates = [...entryTemplates, `${PACKAGES[PACKAGE_INDEXES.KIT]}/references/shared/deploy-tail.md`];
  const allTemplates = [...rulesTemplates, ...rowTemplates];
  const effectivePaths = codeThemeNames.map((name) => `docs/ai/rules/effective/${name}.md`);
  const read = (path) => readFileSync(new URL(path, repositoryRoot), TEXT_ENCODING);
  const includesBoth = (line) => effectivePaths.every((path) => line.includes(path));

  it('both agent_rules templates point to the two effective code rules in identical item 4 and section 2.2', () => {
    const pointers = rulesTemplates.map((path) => {
      const text = read(path);
      const lines = text.split(TEXT_TOKENS.LINE);
      const codeChangeIndex = lines.indexOf('**For every code change:**');
      assert.ok(codeChangeIndex >= POSITIONS.FIRST, path);
      const codeChangeItem = lines.slice(codeChangeIndex + POSITIONS.NEXT_OFFSET, lines.indexOf(TEXT_TOKENS.EMPTY_TEXT, codeChangeIndex)).find((line) => line.startsWith('4. ')) ?? TEXT_TOKENS.EMPTY_TEXT;
      assert.match(codeChangeItem, /§2\.2/);
      assert.match(codeChangeItem, /code rules/i);
      assert.ok(!codeChangeItem.includes('functional style, named exports, full variable names'), codeChangeItem);
      assert.equal(lines.filter((line) => line === CODE_HEADING).length, COUNTS.SINGLE, path);
      const start = lines.indexOf(CODE_HEADING);
      const next = lines.findIndex((line, index) => index > start && line.startsWith('### '));
      assert.equal(lines[next], '### 2.3. Quality Gates');
      const section = lines.slice(start, next).join(TEXT_TOKENS.LINE);
      assert.ok(includesBoth(section), section);
      assert.ok(section.includes('where the kit is installed'), section);
      assert.doesNotMatch(text, /^#+ .*\b(?:Clean Code|Strict Compliance)\b/m);
      return [codeChangeItem, text.slice(text.indexOf(CODE_HEADING)).split('\n---')[POSITIONS.FIRST]];
    });
    assert.deepEqual(pointers[PACKAGE_INDEXES.KIT], pointers[PACKAGE_INDEXES.MEMORY]);
  });

  it('each AGENTS template and the deploy tail has exactly one code rules row with the lint check and review enforcement', () => {
    for (const path of rowTemplates) {
      const rows = read(path).split(TEXT_TOKENS.LINE).filter((line) => line.startsWith('|') && includesBoth(line));
      assert.equal(rows.length, COUNTS.SINGLE, path);
      assert.ok(rows[POSITIONS.FIRST].endsWith("| Linter (the kit's lint check) / review |"), rows[POSITIONS.FIRST]);
    }
    for (const path of entryTemplates) {
      const row = read(path).split(TEXT_TOKENS.LINE).find((line) => line.startsWith('|') && includesBoth(line)) ?? TEXT_TOKENS.EMPTY_TEXT;
      assert.ok(row.includes(', where the kit is installed |'), row);
    }
  });

  it('none of the five templates contains an old code-quality bullet or retired row, and neither memory template names a sibling package or command', () => {
    const retiredPhrases = [
      '**No magic literals**', '**DRY**', '**Minimal comments', 'Only `const` (no `let`)', 'Components as arrow functions', 'Functions start with a verb',
      '| No `export default` (named exports only) |', '| No `any` / no unsafe casts |', '| Functional style (no mutation in app code) |', '| No single-letter variables |',
    ];
    for (const path of [rulesTemplates[PACKAGE_INDEXES.MEMORY], entryTemplates[PACKAGE_INDEXES.MEMORY]]) assert.doesNotMatch(read(path), /agent-workflow-kit|@sabaiway\//, path);
    for (const path of allTemplates) {
      const text = read(path);
      assert.deepEqual(retiredPhrases.filter((phrase) => text.includes(phrase)), [], path);
    }
  });

  it('none of the five templates repeats a rule unit of either code template except the precedence line', async () => {
    for (const [, templateUrl] of codeTemplates) {
      const inspection = await readKitUnits(readFileSync(templateUrl, TEXT_ENCODING));
      assert.equal(inspection.ok, true, inspection.reason);
      allTemplates.forEach((path) => assert.deepEqual(inspection.units.slice(POSITIONS.NEXT_OFFSET).filter((unit) => read(path).includes(unit.text)), [], path));
    }
  });
});

describe('spec:project-rules/S33 the spec canon and both architecture templates hand the layout to the project-layout rules', () => {
  it('the feature-sliced bullet names the effective file as laid down in a kit deployment', async () => {
    const effective = await loadEffective();
    const bullet = readSliceBullet(readFileSync(specCanon, TEXT_ENCODING));
    assert.ok(bullet.includes(effective), `the feature-sliced bullet names ${effective}`);
    assert.match(bullet, /in a kit deployment/i);
  });

  for (const path of architectureTemplates) {
    it(`${path} names the effective file and carries no layer section`, async () => {
      const effective = await loadEffective();
      const text = readFileSync(new URL(path, repositoryRoot), TEXT_ENCODING);
      assert.ok(text.includes(effective), `the template names ${effective}`);
      assert.match(text, /in a kit deployment/i);
      assert.doesNotMatch(text, /^## (?:Layers|Module Boundaries)\s*$/m, 'no Layers or Module Boundaries heading');
      assert.match(findLead(text) ?? TEXT_TOKENS.EMPTY_TEXT, /^> (?!.*\bLayers\b)/, 'a lead line after # Architecture, without the word Layers');
    });
  }
});
