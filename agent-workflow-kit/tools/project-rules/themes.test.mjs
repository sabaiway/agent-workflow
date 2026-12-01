import assert from 'node:assert/strict';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { isAbsolute, relative } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseFrontmatter } from '../../references/scripts/docs-size/index.mjs';
import { THEME_NAMES, load, need, readKitUnits } from './rules-harness.test.mjs';

const KIT_ROOT = new URL('../../', import.meta.url);
const TEMPLATE = new URL('references/rules/project-layout.md', KIT_ROOT);
const FRONTMATTER_RE = /^---\n[\s\S]*?\n---\n?/;
const PLACEHOLDER_TOKENS = ['{{', '}}', '${'];
const PLACEHOLDER_WORD = /<[A-Za-z][\w-]*>/;
const PLACEHOLDER_MARKERS = /\b(TODO|TBD|XXX)\b/;
const KIT_PATH = /<kit>|\$\{CLAUDE_SKILL_DIR\}|agent-workflow-kit\/|references\//;
const REPO_ROOT = new URL('../', KIT_ROOT);
const ENGINE_ROOT = new URL('agent-workflow-engine/', REPO_ROOT);
const SPEC_CANON = new URL('agent-workflow-engine/references/specs.md', REPO_ROOT);
const SLICED_BULLET = '- **Spec drives modular, feature-sliced architecture.**';
const QUESTION_LEAD = '- **A question is answered, not acted on.**';
const QUESTION_TOKENS = [
  'only asks for information or an opinion changes nothing',
  'A request phrased as a question',
  'work the user already approved run as before',
  'undo it yourself in the same turn when it is your own and safely reversible',
  'otherwise say plainly what was changed',
];
const ARCHITECTURE_TEMPLATES = ['agent-workflow-memory', 'agent-workflow-kit'].map((pkg) => `${pkg}/references/templates/architecture.md`);
const START = '**Start of every session**';
const BEFORE = '**Before any code change**';
const ENTRIES = THEME_NAMES.map((name) => ({ name, home: name === 'lens' ? 'engine' : 'kit', template: `references/rules/${name}.md`, readWhen: name === 'project-layout' ? START : BEFORE }));
const CODE_THEME_NAMES = THEME_NAMES.slice(-2);
const CODE_TEMPLATES = CODE_THEME_NAMES.map((name) => [name, new URL(`references/rules/${name}.md`, KIT_ROOT)]);
const THEME_TEMPLATES = [
  ['project-layout', TEMPLATE],
  ['communication', new URL('references/rules/communication.md', KIT_ROOT)],
  ['story-sessions', new URL('references/rules/story-sessions.md', KIT_ROOT)],
  ['lens', new URL('references/rules/lens.md', ENGINE_ROOT)],
  ...CODE_TEMPLATES,
];
const NEW_KIT_THEMES = [
  ['communication', '# Communication', (body) => assert.ok(body.at(-1).startsWith('- **Two blocks for the user.**'), body.at(-1))],
  ['story-sessions', '# Story sessions', (body) => {
    assert.equal(body.length, 1, 'one body line');
    assert.ok(body[0].slice(body[0].lastIndexOf('. ') + 2).includes('only when it writes new tests or code'), body[0]);
  }],
];

const PRESCRIPTIONS = [
  'A module is a directory', 'code', 'tests', 'mocks', 'fixtures', 'command-line entry',
  'Tests live inside the module',
  'index file', 'exports only what is used', 'Nothing outside reaches past the index',
  "No README repeats the module's spec",
  'Modules nest by meaning', 'slice', 'shared layer', 'never nest by technical layer',
  "A spec's path mirrors its module's path",
  'Old code keeps its place as a recorded exception', 'New and touched code follows',
];

const templateText = () => readFileSync(TEMPLATE, 'utf8');
const bodyLines = (text) => text.replace(FRONTMATTER_RE, '').split('\n');
// afterTitle(text) → the non-blank lines after the title line, the frontmatter stripped.
const afterTitle = (text) => {
  const lines = bodyLines(text);
  return lines.slice(lines.findIndex((line) => line.startsWith('# ')) + 1).filter((line) => line.trim() !== '');
};
const titleOf = (text) => bodyLines(text).find((line) => line.startsWith('# '));
const sectionProse = (text, heading) => text.split(`\n${heading}\n`)[1]?.split('\n## ')[0].split('\n').map((line) => line.trim()).filter(Boolean).join(' ');
const sliceBullet = (text) => {
  const start = text.indexOf(SLICED_BULLET);
  const end = text.indexOf('\n- **', start + SLICED_BULLET.length);
  return start === -1 ? '' : text.slice(start, end === -1 ? undefined : end);
};
const findLead = (text) => text.slice(text.indexOf('\n# Architecture\n')).split('\n').find((line) => line.startsWith('> '));
const loadEffective = async () => need(await load('./themes.mjs'), 'themePaths')('project-layout').effective;
const precedenceLine = async () => need(await load('./themes.mjs'), 'PRECEDENCE_LINE');

const CORE_HEADINGS = ['Names', 'Functions', 'Effects and state', 'Data and types', 'Errors and async', 'Modules', 'Literals and comments', 'Tests'];
const JS_TS_HEADINGS = ['JS and TS files', 'TS files only'];
const INLINE_CONFIG = 'linterOptions.noInlineConfig';
const IDS_UNIT = [
  'no-else-return', 'no-lonely-if', 'no-nested-ternary', 'max-depth', 'agent-workflow/env-in-entry-files',
  '@typescript-eslint/no-explicit-any', '@typescript-eslint/consistent-type-assertions', '@typescript-eslint/no-non-null-assertion',
  '@typescript-eslint/switch-exhaustiveness-check', '@typescript-eslint/no-floating-promises', 'import-x/no-cycle', 'import-x/no-self-import',
  '@typescript-eslint/ban-ts-comment', INLINE_CONFIG, 'agent-workflow/import-through-index',
];
const SECTION_IDS = [
  [
    ['prefer-const', 'no-var', 'agent-workflow/no-let'], ['agent-workflow/no-class'], ['agent-workflow/arrow-functions'],
    ['max-params'], ['agent-workflow/no-default-export'], ['no-throw-literal', '@typescript-eslint/only-throw-error'],
    ['no-empty'], ['no-use-before-define', '@typescript-eslint/no-use-before-define'], ['agent-workflow/names-case', '@typescript-eslint/naming-convention'], [],
  ],
  [['@typescript-eslint/consistent-type-definitions'], []],
];
const CHECKER_IDS = [...IDS_UNIT.filter((id) => id !== INLINE_CONFIG), ...SECTION_IDS.flat(2)];
const readBacktickedTokens = (text) => [...text.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
const readCodeTemplate = (index) => readFileSync(CODE_TEMPLATES[index][1], 'utf8');
const assertNoPlaceholders = (text) => {
  for (const token of PLACEHOLDER_TOKENS) assert.ok(!text.includes(token), `no ${token}`);
  assert.doesNotMatch(text, PLACEHOLDER_WORD, 'no <word> placeholder');
  assert.doesNotMatch(text, PLACEHOLDER_MARKERS, 'no TODO, TBD or XXX');
};
const inspectCodeTemplate = async (text, { title, headings, headCount }) => {
  const fields = parseFrontmatter(text);
  assert.ok(fields !== null && FRONTMATTER_RE.test(text), 'frontmatter');
  assert.deepEqual(Object.keys(fields).sort(), Object.keys(parseFrontmatter(templateText())).sort());
  assert.deepEqual([fields.type, fields.owner], ['rules', 'kit']);
  assert.match(fields.maxLines, /^[1-9][0-9]*$/);
  assert.equal(titleOf(text), title);
  const precedence = await precedenceLine();
  assert.equal(afterTitle(text)[0], precedence);
  const result = await readKitUnits(text);
  assert.equal(result.ok, true, result.reason);
  assert.deepEqual([result.units[0].label, result.units[0].text], ['K1', precedence]);
  assert.deepEqual(result.headings.filter(({ level }) => level === 1).map(({ text }) => text), [title]);
  const sections = result.headings.filter(({ level }) => level === 2);
  assert.deepEqual(sections.map(({ text }) => text), headings.map((heading) => `## ${heading}`));
  assert.equal(result.units.filter(({ line }) => line < sections[0].line).length, headCount);
  assertNoPlaceholders(text);
  assert.doesNotMatch(text, KIT_PATH, 'no kit path');
  return { units: result.units, sections: sections.map((section, index) => result.units.filter(({ line }) => line > section.line && line < (sections[index + 1]?.line ?? Infinity))) };
};

describe("spec:project-rules/S1 THEMES holds exactly project-layout, communication, story-sessions, lens, code-rules and code-rules-js-ts in that order, each with its name, its home (engine for lens, kit for the other five), its template path references/rules/<name>.md and its read-when, Start of every session in bold for project-layout and Before any code change in bold for the other five, themePaths derives each theme's kit, local, effective and record paths, and CODE_THEMES holds exactly code-rules and code-rules-js-ts, frozen, each a THEMES name", () => {
  it('CODE_THEMES is the frozen list of the two code theme names', async () => {
    const themes = await load('./themes.mjs');
    const names = need(themes, 'CODE_THEMES');
    assert.deepEqual(names, ['code-rules', 'code-rules-js-ts']);
    assert.ok(Object.isFrozen(names));
    assert.ok(names.every((name) => themes.THEMES.some((theme) => theme.name === name)));
  });

  it('THEMES is a frozen array of exactly the six frozen entries with their home, template and read-when', async () => {
    const THEMES = need(await load('./themes.mjs'), 'THEMES');
    assert.ok(Array.isArray(THEMES));
    assert.ok(Object.isFrozen(THEMES), 'THEMES is frozen');
    assert.ok(THEMES.every((entry) => Object.isFrozen(entry)), 'every entry is frozen');
    assert.deepEqual(THEMES.map((entry) => ({ ...entry })), ENTRIES);
  });

  it("each kit-homed template resolves to a regular file under the kit root, the engine-homed one under the engine's", () => {
    for (const { template, home } of ENTRIES) {
      const root = home === 'engine' ? ENGINE_ROOT : KIT_ROOT;
      assert.ok(!isAbsolute(template), 'the template path is relative to its home');
      const abs = fileURLToPath(new URL(template, root));
      const rel = relative(fileURLToPath(root), abs);
      assert.ok(rel !== '' && !rel.startsWith('..') && !isAbsolute(rel), `${template} stays under its home`);
      assert.ok(lstatSync(abs).isFile(), `${home}: ${template} is a regular file`);
    }
  });

  it("themePaths('project-layout') is a frozen record of its kit, local, effective and record paths", async () => {
    const themePaths = need(await load('./themes.mjs'), 'themePaths');
    const paths = themePaths('project-layout');
    assert.ok(Object.isFrozen(paths), 'the paths are frozen');
    assert.deepEqual({ ...paths }, {
      kit: 'docs/ai/rules/project-layout.md',
      local: 'docs/ai/rules/local/project-layout.md',
      effective: 'docs/ai/rules/effective/project-layout.md',
      record: 'docs/ai/rules/effective/sources.json',
    });
  });

  it('themePaths derives the same shape from any name, the record path shared', async () => {
    const themePaths = need(await load('./themes.mjs'), 'themePaths');
    const paths = themePaths('another-theme');
    assert.ok(Object.isFrozen(paths), 'the paths are frozen');
    assert.deepEqual({ ...paths }, {
      kit: 'docs/ai/rules/another-theme.md',
      local: 'docs/ai/rules/local/another-theme.md',
      effective: 'docs/ai/rules/effective/another-theme.md',
      record: 'docs/ai/rules/effective/sources.json',
    });
  });
});

describe('spec:project-rules/S2 the bundled project-layout template opens with the precedence line, then keyless prose stating each prescription', () => {
  it('carries frontmatter and PRECEDENCE_LINE as the first non-blank line after the title', async () => {
    const text = templateText();
    assert.match(text, FRONTMATTER_RE);
    assert.notEqual(parseFrontmatter(text), null);
    assert.equal(afterTitle(text)[0], await precedenceLine());
  });

  it('holds at least two sections of plain prose: no fence, table or list line', () => {
    const lines = bodyLines(templateText());
    assert.ok(lines.filter((line) => line.startsWith('## ')).length >= 2, 'at least two ## sections');
    const shaped = lines.filter((line) => /^\s*(```|~~~|\||[-*+]\s|\d+[.)]\s)/.test(line));
    assert.deepEqual(shaped, [], 'no fence, table or list line');
  });

  it('holds no key line', () => {
    const keys = bodyLines(templateText()).filter((line) => /^\s*(?:[-*+]\s+)?[^\s:=]+[:=]/.test(line));
    assert.deepEqual(keys, [], 'no body line is a key');
  });

  it('holds no placeholder', () => {
    assertNoPlaceholders(templateText());
  });

  it('states every layout prescription of the themes part, the spec section exactly its sentence', () => {
    const body = bodyLines(templateText()).join('\n');
    const missing = PRESCRIPTIONS.filter((phrase) => !body.includes(phrase));
    assert.deepEqual(missing, [], 'every prescription phrase is present');
    assert.equal(sectionProse(templateText(), '## The spec mirrors the module'), "Specs live in docs/ai/specs. A spec's path mirrors its module's path, so the name of one gives the place of the other.");
  });
  it('the Old code section points to the code rules in its exact sentence', () => {
    assert.equal(sectionProse(templateText(), '## Old code'), 'Old code keeps its place as a recorded exception. New and touched code follows these rules and the code rules.');
  });
});

describe('spec:project-rules/S26 the communication and story-sessions kit templates carry their outgoing section bodies under the precedence line', () => {
  for (const [name, title, bodyRule] of NEW_KIT_THEMES) {
    it(`references/rules/${name}.md: the frontmatter form, the title, PRECEDENCE_LINE, then the section body with no heading, number or kit path`, async () => {
      const text = readFileSync(new URL(`references/rules/${name}.md`, KIT_ROOT), 'utf8');
      const fields = parseFrontmatter(text);
      assert.ok(fields !== null && FRONTMATTER_RE.test(text), 'frontmatter');
      assert.deepEqual(Object.keys(fields).sort(), Object.keys(parseFrontmatter(templateText())).sort(), 'the keys of project-layout.md');
      assert.deepEqual([fields.type, fields.owner], ['rules', 'kit']);
      assert.match(fields.maxLines, /^[1-9][0-9]*$/);
      assert.equal(titleOf(text), title);
      const [first, ...body] = afterTitle(text);
      assert.equal(first, await precedenceLine());
      assert.ok(body.length > 0, 'a body after the precedence line');
      assert.deepEqual(body.filter((line) => line.startsWith('#')), [], 'the section heading is dropped');
      assert.deepEqual(body.filter((line) => /§ ?[0-9]|\b[0-9]+\.[0-9]+\.\s/.test(line)), [], 'no number names a section of another file');
      assert.deepEqual(body.filter((line) => KIT_PATH.test(line)), [], 'no kit path');
      bodyRule(body);
    });
  }
});

describe('spec:project-rules/S39 the communication question bullet occurs once after Lead with the result and before Two blocks for the user, carrying its bound tokens', () => {
  it('the communication body carries exactly one question bullet directly after Lead with the result, before Two blocks for the user, with all five tokens', () => {
    const lines = afterTitle(readFileSync(new URL('references/rules/communication.md', KIT_ROOT), 'utf8'));
    const questions = lines.filter((line) => line.startsWith(QUESTION_LEAD));
    assert.equal(questions.length, 1, 'exactly one question bullet');
    const questionIndex = lines.indexOf(questions[0]);
    const resultIndex = lines.findIndex((line) => line.startsWith('- **Lead with the result**'));
    const closeIndex = lines.findIndex((line) => line.startsWith('- **Two blocks for the user.**'));
    assert.ok(resultIndex >= 0, 'Lead with the result bullet is present');
    assert.equal(questionIndex, resultIndex + 1, 'the question bullet directly follows Lead with the result');
    assert.ok(questionIndex < closeIndex, 'the question bullet comes before Two blocks for the user');
    for (const token of QUESTION_TOKENS) assert.ok(questions[0].includes(token), token);
  });
});

describe('spec:project-rules/S27 the precedence line opens every theme template and the kit block', () => {
  for (const [name, url] of THEME_TEMPLATES) {
    it(`${name}: the first non-blank line after the title is PRECEDENCE_LINE`, async () => {
      assert.equal(afterTitle(readFileSync(url, 'utf8'))[0], await precedenceLine());
    });
  }

  it("the kit block's first body line is PRECEDENCE_LINE, which names no workflow:kit marker", async () => {
    const PRECEDENCE_LINE = await precedenceLine();
    const THEMES = need(await load('./themes.mjs'), 'THEMES');
    const block = await import('../inject-methodology.mjs');
    const composed = need(block, 'composeKitBlock')({ fragments: { methodology: 'The methodology.', orchestration: 'The recipes.', autonomy: 'The policy.' }, themes: THEMES });
    const lines = composed.split('\n');
    const start = lines.findIndex((line) => line.trim() === need(block, 'BLOCK_START'));
    assert.ok(start >= 0, composed);
    assert.equal(lines.slice(start + 1).find((line) => line.trim() !== ''), PRECEDENCE_LINE);
    assert.equal(PRECEDENCE_LINE.includes('workflow:kit'), false);
    assert.equal(PRECEDENCE_LINE.includes('\n'), false, 'one line');
  });
});

describe('spec:project-rules/S36 the lens template lives only in the engine', () => {
  it('the kit ships no references/rules/lens.md and the engine ships no lens fragment or prior store', () => {
    assert.equal(existsSync(new URL('references/rules/lens.md', KIT_ROOT)), false, 'kit references/rules/lens.md');
    for (const rel of ['references/agent-rules-lens.md', 'references/agent-rules-lens-priors.md']) {
      assert.equal(existsSync(new URL(rel, ENGINE_ROOT)), false, rel);
    }
  });

  it('engine-source.mjs exports LENS_THEME_REL and no LENS_FRAGMENT_REL or LENS_PRIORS_REL', async () => {
    const source = await import('../engine-source.mjs');
    assert.equal(need(source, 'LENS_THEME_REL'), ENTRIES.find(({ name }) => name === 'lens').template);
    assert.deepEqual(['LENS_FRAGMENT_REL', 'LENS_PRIORS_REL'].filter((name) => name in source), []);
  });
});

describe("spec:project-rules/S48 the core code rules template has its head and eight sections, the strengthened rules and the Modules section's third rule, without checker ids", () => {
  it("the core template has the frontmatter, title, precedence, head and eight sections with exact rule counts, the strengthened rules and the Modules section's third rule, without checker ids, placeholders or kit paths", async () => {
    const text = readCodeTemplate(0);
    const { sections } = await inspectCodeTemplate(text, { title: '# Code rules', headings: CORE_HEADINGS, headCount: 2 });
    assert.deepEqual(sections.map((units) => units.length), [4, 5, 3, 4, 3, 3, 3, 4]);
    const moduleRule = sections[5][2].text;
    const literalRules = sections[6];
    const rulePatterns = [
      [moduleRule, [/one concern/, /own seams/, /its tests moving with it/, /size check/, /alarm/, /whether (?:these|the) rules were kept/, /never[^.;]*split by the number/, /recorded exception/, /reason/]],
      [literalRules[1].text, [/duplicated logic/, /one definition/, /every user/, /import/, /where the language has one/]],
      [literalRules[2].text, [/cannot carry the fact/, /self-explaining/, /restates/, /spec/, /decision record/, /changelog/, /one-line pointer/]],
    ];
    for (const [rule, patterns] of rulePatterns) {
      for (const pattern of patterns) assert.match(rule, pattern);
    }
    assert.doesNotMatch(moduleRule, /\d/);
    assert.deepEqual(CHECKER_IDS.filter((id) => text.includes(id)), []);
  });
});

describe("spec:project-rules/S49 the JS and TS template references/rules/code-rules-js-ts.md carries frontmatter with the keys of project-layout.md, type rules and owner kit, the title Code rules: JS and TS, PRECEDENCE_LINE as the first non-blank line after the title, the eight head units of part code-themes in its order, the ids unit naming exactly the ids the part lists for it, each against its rule, and the option linterOptions.noInlineConfig, the units (d) to (h) holding no checker id and no command, then exactly the sections JS and TS files and TS files only, each rule in the part's order ending with exactly the ids the part names for it and the two rules the part gives no id ending with no checker id, the class rule naming pure functions, closures and modules, no placeholder and no kit path", () => {
  it('the JS and TS template has the exact headings, head units and trailing ids per rule, without placeholders or kit paths', async () => {
    const text = readCodeTemplate(1);
    const { units, sections } = await inspectCodeTemplate(text, { title: '# Code rules: JS and TS', headings: JS_TS_HEADINGS, headCount: 9 });
    assert.deepEqual(readBacktickedTokens(units[3].text).filter((token) => /[-/]/.test(token) || token === INLINE_CONFIG), IDS_UNIT);
    assert.deepEqual(readBacktickedTokens(units[1].text), ['.js', '.mjs', '.cjs', '.jsx', '.ts', '.mts', '.cts', '.tsx']);
    const headPatterns = [
      [/\.js.*\.mjs.*\.cjs.*\.jsx.*\.ts.*\.mts.*\.cts.*\.tsx/, /core code rules/, /not restated/],
      [/checker ids/, /layer/, /tsconfig/, /review/],
      [/core and layout rules/, /named against its rule/],
      [/replaces its ids/, /exception/, /reason/, /local rule/, /kit lint settings/, /core/, /per theme/],
      [/commit guard/, /count/, /one check/, /suppress/, /diff review/, /offset/, /same file/, /not armed/, /refuses no commit/, /hidden deployment/, /not tracked/, /host without the kit/],
      [/inline directive comments/, /violation/, /count/],
      [/fix of old code/, /prune/, /same change/, /linked work tree/, /tracked/, /suppression/, /no longer/],
      [/project's own lint/, /conflict/, /user/, /never picks/],
    ];
    for (const [index, patterns] of headPatterns.entries()) {
      for (const pattern of patterns) assert.match(units[index + 1].text, pattern);
    }
    for (const unit of units.slice(4, 9)) {
      assert.deepEqual(readBacktickedTokens(unit.text).filter((token) => /[-/]/.test(token)), []);
      assert.doesNotMatch(unit.text, /\bnode\s|--prune|\.mjs\b/);
    }
    assert.deepEqual(sections.map((section) => section.length), SECTION_IDS.map((ids) => ids.length));
    for (const pattern of [/No class/, /pure functions/, /closures/, /modules/]) assert.match(sections[0][1].text, pattern);
    for (const [index, section] of sections.entries()) {
      for (const [ruleIndex, unit] of section.entries()) {
        const expected = SECTION_IDS[index][ruleIndex];
        assert.deepEqual(readBacktickedTokens(unit.text).filter((token) => /[-/]/.test(token)), expected, unit.label);
        if (expected.length > 0) {
          const trailing = unit.text.trim().match(/`[^`]+`(?:,\s*`[^`]+`)*\.?$/)?.[0] ?? '';
          assert.deepEqual(readBacktickedTokens(trailing), expected, unit.label);
        }
      }
    }
  });
});

describe('spec:project-rules/S50 the code rules live once and the templates point to them', () => {
  const PACKAGES = ['agent-workflow-kit', 'agent-workflow-memory'];
  const RULES_TEMPLATES = PACKAGES.map((pkg) => `${pkg}/references/templates/agent_rules.md`);
  const ENTRY_TEMPLATES = PACKAGES.map((pkg) => `${pkg}/references/templates/AGENTS.md`);
  const ROW_TEMPLATES = [...ENTRY_TEMPLATES, `${PACKAGES[0]}/references/shared/deploy-tail.md`];
  const ALL_TEMPLATES = [...RULES_TEMPLATES, ...ROW_TEMPLATES];
  const EFFECTIVE_PATHS = CODE_THEME_NAMES.map((name) => `docs/ai/rules/effective/${name}.md`);
  const CODE_HEADING = '### 2.2. Code rules';
  const read = (path) => readFileSync(new URL(path, REPO_ROOT), 'utf8');
  const namesBoth = (line) => EFFECTIVE_PATHS.every((path) => line.includes(path));

  it('both agent_rules templates point to the two effective code rules in identical item 4 and section 2.2', () => {
    const pointers = RULES_TEMPLATES.map((path) => {
      const text = read(path);
      const lines = text.split('\n');
      const codeChange = lines.indexOf('**For every code change:**');
      assert.ok(codeChange >= 0, path);
      const item = lines.slice(codeChange + 1, lines.indexOf('', codeChange)).find((line) => line.startsWith('4. ')) ?? '';
      assert.match(item, /§2\.2/);
      assert.match(item, /code rules/i);
      assert.ok(!item.includes('functional style, named exports, full variable names'), item);
      assert.equal(lines.filter((line) => line === CODE_HEADING).length, 1, path);
      const start = lines.indexOf(CODE_HEADING);
      const next = lines.findIndex((line, index) => index > start && line.startsWith('### '));
      assert.equal(lines[next], '### 2.3. Quality Gates');
      const section = lines.slice(start, next).join('\n');
      assert.ok(namesBoth(section), section);
      assert.ok(section.includes('where the kit is installed'), section);
      assert.doesNotMatch(text, /^#+ .*\b(?:Clean Code|Strict Compliance)\b/m);
      return [item, text.slice(text.indexOf(CODE_HEADING)).split('\n---')[0]];
    });
    assert.deepEqual(pointers[0], pointers[1]);
  });

  it('each AGENTS template and the deploy tail has exactly one code rules row with the lint check and review enforcement', () => {
    for (const path of ROW_TEMPLATES) {
      const rows = read(path).split('\n').filter((line) => line.startsWith('|') && namesBoth(line));
      assert.equal(rows.length, 1, path);
      assert.ok(rows[0].endsWith("| Linter (the kit's lint check) / review |"), rows[0]);
    }
    for (const path of ENTRY_TEMPLATES) {
      const row = read(path).split('\n').find((line) => line.startsWith('|') && namesBoth(line)) ?? '';
      assert.ok(row.includes(', where the kit is installed |'), row);
    }
  });

  it('none of the five templates contains an old code-quality bullet or retired row, and neither memory template names a sibling package or command', () => {
    const retired = [
      '**No magic literals**', '**DRY**', '**Minimal comments', 'Only `const` (no `let`)', 'Components as arrow functions', 'Functions start with a verb',
      '| No `export default` (named exports only) |', '| No `any` / no unsafe casts |', '| Functional style (no mutation in app code) |', '| No single-letter variables |',
    ];
    for (const path of [RULES_TEMPLATES[1], ENTRY_TEMPLATES[1]]) assert.doesNotMatch(read(path), /agent-workflow-kit|@sabaiway\//, path);
    for (const path of ALL_TEMPLATES) {
      const text = read(path);
      assert.deepEqual(retired.filter((phrase) => text.includes(phrase)), [], path);
    }
  });

  it('none of the five templates repeats a rule unit of either code template except the precedence line', async () => {
    for (const [, url] of CODE_TEMPLATES) {
      const result = await readKitUnits(readFileSync(url, 'utf8'));
      assert.equal(result.ok, true, result.reason);
      for (const path of ALL_TEMPLATES) {
        const text = read(path);
        assert.deepEqual(result.units.slice(1).filter((unit) => text.includes(unit.text)), [], path);
      }
    }
  });
});

describe('spec:project-rules/S33 the spec canon and both architecture templates hand the layout to the project-layout rules', () => {
  it('the feature-sliced bullet names the effective file as laid down in a kit deployment', async () => {
    const effective = await loadEffective();
    const bullet = sliceBullet(readFileSync(SPEC_CANON, 'utf8'));
    assert.ok(bullet.includes(effective), `the feature-sliced bullet names ${effective}`);
    assert.match(bullet, /in a kit deployment/i);
  });

  for (const path of ARCHITECTURE_TEMPLATES) {
    it(`${path} names the effective file and carries no layer section`, async () => {
      const effective = await loadEffective();
      const text = readFileSync(new URL(path, REPO_ROOT), 'utf8');
      assert.ok(text.includes(effective), `the template names ${effective}`);
      assert.match(text, /in a kit deployment/i);
      assert.doesNotMatch(text, /^## (?:Layers|Module Boundaries)\s*$/m, 'no Layers or Module Boundaries heading');
      assert.match(findLead(text) ?? '', /^> (?!.*\bLayers\b)/, 'a lead line after # Architecture, without the word Layers');
    });
  }
});
