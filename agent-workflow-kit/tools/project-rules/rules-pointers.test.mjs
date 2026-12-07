import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { MIRROR_TEMPLATE_FILES } from '../../../scripts/sync-mirrors/index.mjs';
import { AGENTS_FILE } from '../../references/scripts/shared/index.mjs';
import {
  CODE_THEME_NAMES, EMPTY_COUNT, EMPTY_TEXT, engineRoot, kitRoot, LINE_SEPARATOR, loadDeriveThemePaths, memoryRoot, MISSING_INDEX,
  NEXT_LINE_OFFSET, PROJECT_LAYOUT_THEME_NAME, readKitUnits, readLinesAfterTitle, readThemeTemplateText, readTitleLine, TEXT_ENCODING,
} from './rules-harness.test.mjs';

const LAYOUT_SCENARIO = "spec:project-rules/S33 the spec canon's feature-sliced bullet and the memory architecture template, its kit twin byte-equal under the mirror list of scripts/sync-mirrors.mjs, name the effective project-layout path, the path deriveThemePaths derives for the theme, as laid down in a kit deployment, and the template carries neither the Layers nor the Module Boundaries heading at any level nor the word Layers in its lead line";
const CODE_SCENARIO = "spec:project-rules/S50 one copy of each rule: the kit and memory agent_rules.md templates carry, equal in both, item 4 of 1.2 pointing at the code rules of 2.2, one 2.2 Code rules section whose pointer names the two effective code rules paths where the kit is installed, then 2.3 Quality Gates; the memory AGENTS.md template, its kit twin byte-equal under the mirror list of scripts/sync-mirrors.mjs, and deploy-tail.md's Hard Constraints template carry one row pointing at the same two files with the enforcement Linter (the kit's lint check) / review; none of these files carries one of the six old code-quality bullets, one of the retired code rows or a unit of either code theme, and neither memory template names a sibling package or command";
const LAYOUT_POINTER_CASE = 'the feature-sliced bullet and memory architecture template name the effective layout file as laid down in a kit deployment';
const ARCHITECTURE_SHAPE_CASE = 'the memory architecture template carries neither retired heading at any level nor the word Layers in its lead line';
const MIRROR_CASE = 'architecture.md stays in the mirror list';
const CODE_SECTION_CASE = 'both agent_rules templates point to the two effective code rules in identical item 4 of 1.2 and section 2.2';
const CODE_ROW_CASE = 'the memory AGENTS template and the deploy tail each have one code rules row with lint check and review enforcement';
const RETIRED_TEXT_CASE = 'none of the four templates contains old code-quality bullets or retired rows and neither memory template names a sibling package or command';
const RULE_UNIT_CASE = 'none of the four templates repeats a unit of either code theme except the precedence line';

const SPEC_CANON_FILE = 'references/specs.md';
const TEMPLATE_DIRECTORY = 'references/templates';
const DEPLOY_TAIL_FILE = 'references/shared/deploy-tail.md';
const ARCHITECTURE_FILE = 'architecture.md';
const RULES_FILE = 'agent_rules.md';
const SINGLE_COUNT = 1;
const ARCHITECTURE_TITLE = '# Architecture';
const SLICED_BULLET = '- **Spec drives modular, feature-sliced architecture.**';
const NEXT_BULLET_PREFIX = '\n- **';
const KIT_DEPLOYMENT_PATTERN = Object.freeze(/in a kit deployment/i);
const RETIRED_LAYOUT_HEADING_PATTERN = Object.freeze(/^ {0,3}#{1,6}\s+.*\b(?:Layers|Module Boundaries)\b/m);
const ARCHITECTURE_LEAD_PATTERN = Object.freeze(/^> (?!.*\bLayers\b)/);
const DURING_WORK_HEADING = '### 1.2. During Work';
const CODE_CHANGE_LEAD = '**For every code change:**';
const FOURTH_ITEM_PREFIX = '4. ';
const CODE_SECTION_REFERENCE_PATTERN = Object.freeze(/§2\.2/);
const CODE_RULES_REFERENCE_PATTERN = Object.freeze(/code rules/i);
const CODE_HEADING = '### 2.2. Code rules';
const QUALITY_HEADING = '### 2.3. Quality Gates';
const SECTION_BOUNDARY_PATTERN = Object.freeze(/^#{1,3} /);
const KIT_INSTALLATION = 'where the kit is installed';
const ENTRY_INSTALLATION = `, ${KIT_INSTALLATION} |`;
const RETIRED_CODE_HEADING_PATTERN = Object.freeze(/^ {0,3}#{1,6}\s+.*\b(?:Clean Code|Strict Compliance)\b/m);
const TABLE_ROW_PREFIX = '|';
const ENFORCEMENT_SUFFIX = "| Linter (the kit's lint check) / review |";
const SIBLING_PACKAGE_PATTERN = Object.freeze(/agent-workflow-kit|@sabaiway\//);
const RETIRED_PHRASES = Object.freeze([
  '**No magic literals**', '**DRY**', '**Minimal comments', 'Only `const` (no `let`)', 'Components as arrow functions', 'Functions start with a verb',
  '| No `export default` (named exports only) |', '| No `any` / no unsafe casts |', '| Functional style (no mutation in app code) |', '| No single-letter variables |',
  'functional style, named exports, full variable names',
]);

const specCanonPath = join(engineRoot, SPEC_CANON_FILE);
const architectureTemplate = join(memoryRoot, TEMPLATE_DIRECTORY, ARCHITECTURE_FILE);
const kitRulesTemplate = join(kitRoot, TEMPLATE_DIRECTORY, RULES_FILE);
const memoryRulesTemplate = join(memoryRoot, TEMPLATE_DIRECTORY, RULES_FILE);
const memoryEntryTemplate = join(memoryRoot, TEMPLATE_DIRECTORY, AGENTS_FILE);
const deployTail = join(kitRoot, DEPLOY_TAIL_FILE);
const rulesTemplates = Object.freeze([kitRulesTemplate, memoryRulesTemplate]);
const rowTemplates = Object.freeze([memoryEntryTemplate, deployTail]);
const memoryTemplates = Object.freeze([memoryRulesTemplate, memoryEntryTemplate]);
const pointerTemplates = Object.freeze([...rulesTemplates, ...rowTemplates]);

const readTextFile = (path) => readFileSync(path, TEXT_ENCODING);
const readSliceBullet = (text) => {
  const bulletStart = text.indexOf(SLICED_BULLET);
  assert.notEqual(bulletStart, MISSING_INDEX, SLICED_BULLET);
  const bulletEnd = text.indexOf(NEXT_BULLET_PREFIX, bulletStart + SLICED_BULLET.length);
  return text.slice(bulletStart, bulletEnd === MISSING_INDEX ? undefined : bulletEnd);
};
const loadEffectivePaths = async (themes) => {
  const deriveThemePaths = await loadDeriveThemePaths();
  return themes.map((theme) => deriveThemePaths(theme).effective);
};
const findMissingPaths = (text, paths) => paths.filter((path) => !text.includes(path));
const assertContainsPaths = (text, paths) => assert.deepEqual(findMissingPaths(text, paths), [], text);
const readSection = (lines, heading) => {
  const headingIndex = lines.indexOf(heading);
  assert.notEqual(headingIndex, MISSING_INDEX, heading);
  const nextHeadingIndex = lines.findIndex((line, index) => index > headingIndex && SECTION_BOUNDARY_PATTERN.test(line));
  return { lines: lines.slice(headingIndex, nextHeadingIndex === MISSING_INDEX ? undefined : nextHeadingIndex), nextHeading: lines[nextHeadingIndex] };
};
const readCodeChangeItem = (lines) => {
  const workSection = readSection(lines, DURING_WORK_HEADING);
  const leadIndex = workSection.lines.indexOf(CODE_CHANGE_LEAD);
  assert.notEqual(leadIndex, MISSING_INDEX, CODE_CHANGE_LEAD);
  const listEnd = workSection.lines.indexOf(EMPTY_TEXT, leadIndex + NEXT_LINE_OFFSET);
  const fourthItems = workSection.lines.slice(leadIndex + NEXT_LINE_OFFSET, listEnd === MISSING_INDEX ? undefined : listEnd).filter((line) => line.startsWith(FOURTH_ITEM_PREFIX));
  assert.equal(fourthItems.length, SINGLE_COUNT, CODE_CHANGE_LEAD);
  const [fourthItem] = fourthItems;
  assert.match(fourthItem, CODE_SECTION_REFERENCE_PATTERN);
  assert.match(fourthItem, CODE_RULES_REFERENCE_PATTERN);
  return fourthItem;
};
const inspectCodeSection = (text, paths) => {
  const lines = text.split(LINE_SEPARATOR);
  assert.equal(lines.filter((line) => line === CODE_HEADING).length, SINGLE_COUNT, CODE_HEADING);
  const section = readSection(lines, CODE_HEADING);
  assert.equal(section.nextHeading, QUALITY_HEADING);
  const sectionText = section.lines.join(LINE_SEPARATOR);
  assertContainsPaths(sectionText, paths);
  assert.ok(sectionText.includes(KIT_INSTALLATION), sectionText);
  assert.doesNotMatch(text, RETIRED_CODE_HEADING_PATTERN);
  return [readCodeChangeItem(lines), sectionText];
};
const findCodeRows = (text, paths) => text.split(LINE_SEPARATOR).filter((line) => line.startsWith(TABLE_ROW_PREFIX) && findMissingPaths(line, paths).length === EMPTY_COUNT);
const assertCodeRow = (template, paths) => {
  const rows = findCodeRows(template.text, paths);
  assert.equal(rows.length, SINGLE_COUNT, template.path);
  const [row] = rows;
  assert.ok(row.endsWith(ENFORCEMENT_SUFFIX), row);
  if (template.path === memoryEntryTemplate) assert.ok(row.includes(ENTRY_INSTALLATION), row);
};
const readCodeUnits = async (theme) => {
  const inspection = readKitUnits(await readThemeTemplateText(theme));
  assert.equal(inspection.ok, true, inspection.reason);
  const [, ...ruleUnits] = inspection.units;
  return ruleUnits;
};

describe(LAYOUT_SCENARIO, () => {
  const architectureText = readTextFile(architectureTemplate);

  it(LAYOUT_POINTER_CASE, async () => {
    const paths = await loadEffectivePaths([PROJECT_LAYOUT_THEME_NAME]);
    const pointerTexts = [readSliceBullet(readTextFile(specCanonPath)), architectureText];
    for (const pointerText of pointerTexts) {
      assertContainsPaths(pointerText, paths);
      assert.match(pointerText, KIT_DEPLOYMENT_PATTERN);
    }
  });

  it(ARCHITECTURE_SHAPE_CASE, () => {
    assert.equal(readTitleLine(architectureText), ARCHITECTURE_TITLE);
    assert.doesNotMatch(architectureText, RETIRED_LAYOUT_HEADING_PATTERN);
    const [architectureLead] = readLinesAfterTitle(architectureText);
    assert.match(architectureLead ?? EMPTY_TEXT, ARCHITECTURE_LEAD_PATTERN);
  });

  it(MIRROR_CASE, () => assert.ok(MIRROR_TEMPLATE_FILES.includes(ARCHITECTURE_FILE), ARCHITECTURE_FILE));
});

describe(CODE_SCENARIO, () => {
  const templates = pointerTemplates.map((path) => ({ path, text: readTextFile(path) }));

  it(CODE_SECTION_CASE, async () => {
    const paths = await loadEffectivePaths(CODE_THEME_NAMES);
    const pointers = templates.filter(({ path }) => rulesTemplates.includes(path)).map(({ text }) => inspectCodeSection(text, paths));
    const [kitPointer, memoryPointer] = pointers;
    assert.deepEqual(kitPointer, memoryPointer);
  });

  it(CODE_ROW_CASE, async () => {
    const paths = await loadEffectivePaths(CODE_THEME_NAMES);
    for (const template of templates.filter(({ path }) => rowTemplates.includes(path))) assertCodeRow(template, paths);
  });

  it(RETIRED_TEXT_CASE, () => {
    for (const { path, text } of templates) {
      assert.deepEqual(RETIRED_PHRASES.filter((phrase) => text.includes(phrase)), [], path);
      if (memoryTemplates.includes(path)) assert.doesNotMatch(text, SIBLING_PACKAGE_PATTERN, path);
    }
  });

  it(RULE_UNIT_CASE, async () => {
    const ruleUnits = (await Promise.all(CODE_THEME_NAMES.map(readCodeUnits))).flat();
    for (const { path, text } of templates) assert.deepEqual(ruleUnits.filter((unit) => text.includes(unit.text)), [], path);
  });
});
