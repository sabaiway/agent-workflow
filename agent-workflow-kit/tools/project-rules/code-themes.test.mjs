import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EXTENSIONS } from '../../references/scripts/kit-lint/index.mjs';
import { KIT_LINT_SETTINGS } from '../../references/scripts/shared/index.mjs';
import { normalizeWhitespace } from '../../test/mode-doc-harness.test.mjs';
import {
  assertKitFrontmatter, assertNoPlaceholders, readLayoutFrontmatterKeys, CORE_RULES_THEME_NAME, DERIVED_PATHS, EMPTY_COUNT, EMPTY_TEXT, JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME,
  KIT_PATH_PATTERN, LINE_SEPARATOR, readKitUnits, readThemeTemplateText, readTitleLine,
} from './rules-harness.test.mjs';

const layoutFrontmatterKeys = readLayoutFrontmatterKeys();

const CORE_SCENARIO = "spec:project-rules/S48 the core template references/rules/code-rules.md carries frontmatter with the keys of project-layout.md, type rules and owner kit, the title Code rules, then, after the precedence line S27 pins, its head unit stating that every rule holds in every language, a language's own rules live in its kit theme, and a language with no kit theme has a headed section in docs/ai/rules/local/code-rules.md, then exactly the sections part code-themes names, in its order, each holding the number of rules the part states, each changed rule in its own section and position with each of its clauses and conditions: the Modules section's third rule naming one concern, its own seams, its tests moving with it, a size check's alarm asking whether the " +
  "rules were kept and never a split by the number, and a file kept past a limit a recorded exception with its reason; the Literals and comments section's second rule naming one definition every user takes, through an import where the language has one; its third naming the spec, the decision record, the changelog and a one-line pointer; the Tests section's eleven rules in the part's order, each with its meaning: cases of one kind as one table; no network beyond loopback, no clock and no real wait where an injected outcome serves; a fixture several cases share built once and copied where the copy is equivalent; only this project's code tested, never a tool, a library, the runtime or a configuration file's text, the words of a doc or help text pinned only " +
  "where a contract or a consumer of the text depends on them; a case asserting an outcome, running a line being no check and a check another case already makes a duplicate; one case per break no other case catches, a pure function by a direct call and a child process only for an entry file's wiring, one run per exit class and stream the entry maps, one of them passing an argument whose loss changes its outcome; the order, an existing case that already catches the break unchanged, else a tightened case or a new row of the table that owns the behaviour, a new case only where none does; " +
  "a case starting from the wrong code it must catch, with the nearest wrong code, an input on which right and wrong code differ and the whole expected value compared by equality for each new or changed assertion, a pattern or a membership check only for a part the scenario leaves free, and a row or case name saying which wrong code it catches; in one sentence, an expected value that does not change when that fault is introduced, what the checked module's contract states written out in the tests once for that module's tests, never imported from or returned by that module, while a value independent of the fault is taken from its one definition, as an input is; " +
  "each kind of test showing its own proof, new behaviour failing for its scenario's, acceptance bullet's or finding's reason, a red on an absent name the plan adds, imported inside the test, accepted before the code exists only beside the separating input and the assertion that rejects the wrong outcome, a characterization pin passing and naming the unintended change it catches, a contract-keeping rewrite passing and showing the old-assertion account, and a marker-only binding, its marker in that case's own file, naming the passing case and the assertion that catch its break; " +
  "and, before a test is changed or deleted, every old assertion it touches, counted from the base of the change, those in called helpers and every table row included, standing in the session record with its input beside the quoted assertion that now catches the same break and that this input reaches, or the approved contract change that retires it, covered by being no answer; " +
  "the last section, Before the work is handed on, compared whole, blank lines included, with the text the part states, its seven rules in the part's order; none of the checker ids the part states for the JS and TS theme, no placeholder and no kit path";
const JAVASCRIPT_TYPESCRIPT_SCENARIO = 'spec:project-rules/S49 the JS and TS template references/rules/code-rules-js-ts.md carries frontmatter with the keys of project-layout.md, type rules and owner kit, the title Code rules: JS and TS, then, after the precedence line S27 pins, the eight head units of part code-themes in its order, the second naming the check\'s reach as far as its checker sees, a green check as no proof and review judging every rule whole, ' +
  'the ids unit naming exactly the ids the part lists for it, each against its rule, its cycle clause naming the import type statement and the import() in a type position as no edge, the cycles the check does not see as review\'s and a type-only self-import as refused, and the option linterOptions.noInlineConfig, the fourth naming the least exception, off, error followed by all of the check\'s options, the options key, files and docs/ai/kit-lint.json, that path in no backticks and equal to KIT_LINT_SETTINGS of the shared locations, the units (d) to (h) holding no checker id, no command and no spec, ' +
  'then exactly the sections JS and TS files and TS files only, each rule in the part\'s order ending with exactly the ids the part names for it and the two rules the part gives no id ending with no checker id, the class rule naming pure functions, closures and modules, the naming rule naming a constant\'s UPPER_CASE, Object.freeze, the TS value-less const, the component and one component per file, the third TS rule naming import type, no placeholder and no kit path';
const CORE_CASE = "catches a core template with its frontmatter, title, head or one of its nine sections lost, moved or of another rule count, a clause of a strengthened rule, the Modules section's third rule or one of the Tests section's eleven rules lost, a word, a blank line or the order of the last section changed, or a second line in the precedence paragraph, a checker id, a placeholder or a kit path added";
const JAVASCRIPT_TYPESCRIPT_CASE = 'catches a JS and TS template with its frontmatter or title broken, a heading, a head unit or a rule lost, added or moved, a clause of a head unit or of the class, naming or type-import rule lost, an id lost, added or set against another rule, the settings path changed, or a second line in the precedence paragraph, a command, a spec, a placeholder or a kit path added';

const CORE_TITLE = '# Code rules';
const JAVASCRIPT_TYPESCRIPT_TITLE = '# Code rules: JS and TS';
const MODULES_HEADING = '## Modules';
const LITERALS_HEADING = '## Literals and comments';
const TESTS_HEADING = '## Tests';
const CLOSING_CHECK_HEADING = '## Before the work is handed on';
const JAVASCRIPT_TYPESCRIPT_HEADING = '## JS and TS files';
const TYPESCRIPT_HEADING = '## TS files only';
const EMPTY_IDENTIFIERS = Object.freeze([]);
const CORE_SECTION_COUNTS = Object.freeze([
  Object.freeze(['## Names', 4]), Object.freeze(['## Functions', 5]), Object.freeze(['## Effects and state', 3]),
  Object.freeze(['## Data and types', 4]), Object.freeze(['## Errors and async', 3]), Object.freeze([MODULES_HEADING, 3]),
  Object.freeze([LITERALS_HEADING, 3]), Object.freeze([TESTS_HEADING, 11]), Object.freeze([CLOSING_CHECK_HEADING, 7]),
]);
const CLOSING_CHECK_LINES = Object.freeze([
  CLOSING_CHECK_HEADING,
  EMPTY_TEXT,
  'Whoever changes a source, test or shipped text file, by laying down a given text too, goes through its finished change once, as a step of its own, within the files given to it and against their state when the work started, new, deleted and restored files included, to find what breaks it, and fixes that before handing it on:',
  EMPTY_TEXT,
  "- Each new function, constant, literal, fixture and case: search, in the change itself first and then in the project, by its literal, its call and the words of its purpose, each that it has; only a case's name, an empty value, 0 and 1 need no search. A literal the rules want named gets its name; a second place that keeps the same contract takes the one definition, except a value the Tests section has a test write out.",
  '- Each new or changed assertion: take away what it guards (the value absent, null or empty, the line or the field gone, the error of another kind, a search that answers "not found") and name the assertion that then fails. Where none does, follow the Tests section.',
  '- Each contract sentence, scenario or acceptance line the work covers, each promise that something stays as it was and, in a fix of a review finding, the whole rule or promise it restores with the settled findings on that text: name an input or a state that breaks it, each kind of input the sentence names in turn, and follow it through the code or the text to the outcome; in a test, to the assertion that fails.',
  '- Each name, path or text removed or reworded: search by the old wording; every reader the change makes wrong is fixed.',
  "- Each first-level file: read it whole against the project's rules; a dependent file, or in a fix of a review finding a file already read whole, only where it changed.",
  EMPTY_TEXT,
  'A break counts only with the rule or contract sentence it breaks, or with the input and the wrong outcome; a wish for something better is none, and finding none is a normal end. A fix touches only the break and leaves what is right as it is; the suites named for the work run again after it, and the work is handed on. A break whose fix lies outside the files or the role given, or in an exact text someone else gave, is named with its place, the rule or sentence it breaks or the input and the wrong outcome, and why it was left. No list of what was checked is written.',
  EMPTY_TEXT,
]);
const SECTION_RULE_IDENTIFIERS = Object.freeze([
  Object.freeze([JAVASCRIPT_TYPESCRIPT_HEADING, Object.freeze([
    Object.freeze(['prefer-const', 'no-var', 'agent-workflow/no-let']), Object.freeze(['agent-workflow/no-class']),
    Object.freeze(['agent-workflow/arrow-functions']), Object.freeze(['max-params']), Object.freeze(['agent-workflow/no-default-export']),
    Object.freeze(['no-throw-literal', '@typescript-eslint/only-throw-error']), Object.freeze(['no-empty']),
    Object.freeze(['no-use-before-define', '@typescript-eslint/no-use-before-define']),
    Object.freeze(['agent-workflow/names-case', '@typescript-eslint/naming-convention']), EMPTY_IDENTIFIERS,
  ])]),
  Object.freeze([TYPESCRIPT_HEADING, Object.freeze([
    Object.freeze(['@typescript-eslint/consistent-type-definitions']), EMPTY_IDENTIFIERS,
    Object.freeze(['@typescript-eslint/no-import-type-side-effects']),
  ])]),
]);
const INLINE_CONFIG = 'linterOptions.noInlineConfig';
const IDENTIFIERS_UNIT_RULES = Object.freeze([
  Object.freeze(['no `else` after a `return`', Object.freeze(['no-else-return'])]),
  Object.freeze(['an `else` holding only an `if`', Object.freeze(['no-lonely-if'])]),
  Object.freeze(['no nested conditional', Object.freeze(['no-nested-ternary'])]),
  Object.freeze(['blocks at most two deep', Object.freeze(['max-depth'])]),
  Object.freeze(['only entry files read the environment', Object.freeze(['agent-workflow/env-in-entry-files'])]),
  Object.freeze(['nothing goes round the type checker', Object.freeze(['@typescript-eslint/no-explicit-any', '@typescript-eslint/consistent-type-assertions', '@typescript-eslint/no-non-null-assertion'])]),
  Object.freeze(['every variant handled', Object.freeze(['@typescript-eslint/switch-exhaustiveness-check'])]),
  Object.freeze(['no unhandled asynchronous result', Object.freeze(['@typescript-eslint/no-floating-promises'])]),
  Object.freeze(['no import cycle and no self-import', Object.freeze(['import-x/no-cycle', 'import-x/no-self-import'])]),
  Object.freeze(['no inline silencing', Object.freeze(['@typescript-eslint/ban-ts-comment', INLINE_CONFIG])]),
  Object.freeze(['imports go through the index', Object.freeze(['agent-workflow/import-through-index'])]),
]);
const SECTION_LEVEL = 2;
const CORE_HEAD_COUNT = 1;
const JAVASCRIPT_TYPESCRIPT_HEAD_COUNT = 8;
const CLAUSE_SEPARATOR = ';';
const TOKEN_PATTERN = Object.freeze(/`([^`]+)`/g);
const CHECKER_IDENTIFIER_PATTERN = Object.freeze(/[-/]/);
const TRAILING_IDENTIFIERS_PATTERN = Object.freeze(/`[^`]+`(?:,\s*`[^`]+`)*\.?$/);
const SETTINGS_PATH_PATTERN = Object.freeze(/docs\/ai\/[^\s`,)]+\.json/);
const COMMAND_OR_SPEC_PATTERN = Object.freeze(/\bnode\s|--prune|\.mjs\b|\bspec\b/);
const NUMBER_PATTERN = Object.freeze(/\d/);
const KIT_PATH_MESSAGE = 'no kit path';
const MISSING_CLAUSE_MESSAGE = 'no clause for';

const coreHeadPhrases = Object.freeze([
  'A rule of this theme holds in every language',
  "A language's own rules live in its kit theme",
  `a language with no kit theme gets a headed section of its own in the project's ${DERIVED_PATHS[CORE_RULES_THEME_NAME].local}`,
]);
const MODULE_SIZE_PATTERNS = Object.freeze([
  Object.freeze(/one concern/), Object.freeze(/own seams/), Object.freeze(/its tests moving with it/), Object.freeze(/size check/),
  Object.freeze(/alarm/), Object.freeze(/whether (?:these|the) rules were kept/), Object.freeze(/never[^.;]*split by the number/),
  Object.freeze(/recorded exception/), Object.freeze(/reason/),
]);
const DUPLICATION_PATTERNS = Object.freeze([
  Object.freeze(/duplicated logic/), Object.freeze(/one definition/), Object.freeze(/every user/), Object.freeze(/import/),
  Object.freeze(/where the language has one/),
]);
const COMMENT_PATTERNS = Object.freeze([
  Object.freeze(/cannot carry the fact/), Object.freeze(/self-explaining/), Object.freeze(/restates/), Object.freeze(/spec/),
  Object.freeze(/decision record/), Object.freeze(/changelog/), Object.freeze(/one-line pointer/),
]);
const SCOPE_PATTERNS = Object.freeze([Object.freeze(/core code rules/), Object.freeze(/not restated/)]);
const CHECK_REACH_PATTERNS = Object.freeze([
  Object.freeze(/checker ids/), Object.freeze(/layer/), Object.freeze(/tsconfig/), Object.freeze(/as far as its checker sees/),
  Object.freeze(/green check/), Object.freeze(/no proof/), Object.freeze(/review/), Object.freeze(/every rule/), Object.freeze(/whole/),
]);
const CYCLE_PATTERNS = Object.freeze([
  Object.freeze(/core and layout rules/), Object.freeze(/named against its rule/),
  Object.freeze(/import type.*import\(\).*type position.*no edge|no edge.*import type.*import\(\).*type position/),
  Object.freeze(/review/), Object.freeze(/type-only.*self-import|self-import.*type-only/),
  Object.freeze(/does not see one written as an `import\(\)` in a type position, one whose path is not a plain string and one it cannot resolve/),
  Object.freeze(/cannot resolve|unresolved/), Object.freeze(/a cycle through an import whose path is not a plain string or that it cannot resolve/),
  Object.freeze(/every name.*type/), Object.freeze(/two or more/), Object.freeze(/require/), Object.freeze(/import = require/),
  Object.freeze(/type re-export/), Object.freeze(/JS.*require.*TS/), Object.freeze(/export type/), Object.freeze(/mixed import/),
]);
const EXCEPTION_PATTERNS = Object.freeze([
  Object.freeze(/replaces its ids/), Object.freeze(/least exception/), Object.freeze(/`exceptions`/), Object.freeze(/`id`/),
  Object.freeze(/`setting`/), Object.freeze(/`reason`/), Object.freeze(/local rule/), Object.freeze(/`off`/), Object.freeze(/`error`.*all.*options/),
  Object.freeze(/`options`/), Object.freeze(/`files`/), Object.freeze(/where the settings file says `"schema": 2`, as one it creates does, `fileKind`/),
  Object.freeze(/`js`/), Object.freeze(/`ts`/), Object.freeze(/same change/), Object.freeze(/core/), Object.freeze(/per theme/),
]);
const GUARANTEE_PATTERNS = Object.freeze([
  Object.freeze(/commit guard/), Object.freeze(/count/), Object.freeze(/one check/), Object.freeze(/suppress/), Object.freeze(/diff review/),
  Object.freeze(/offset/), Object.freeze(/same file/), Object.freeze(/not armed/), Object.freeze(/refuses no commit/),
  Object.freeze(/hidden deployment/), Object.freeze(/not tracked/), Object.freeze(/host without the kit/),
]);
const DIRECTIVE_PATTERNS = Object.freeze([Object.freeze(/inline directive comments/), Object.freeze(/violation/), Object.freeze(/count/)]);
const PRUNE_PATTERNS = Object.freeze([
  Object.freeze(/fix of old code/), Object.freeze(/prune/), Object.freeze(/same change/), Object.freeze(/linked work tree/),
  Object.freeze(/tracked/), Object.freeze(/suppression/), Object.freeze(/no longer/),
]);
const CONFLICT_PATTERNS = Object.freeze([Object.freeze(/project's own lint/), Object.freeze(/conflict/), Object.freeze(/user/), Object.freeze(/never picks/)]);
const CLASS_PATTERNS = Object.freeze([Object.freeze(/No class/), Object.freeze(/pure functions/), Object.freeze(/closures/), Object.freeze(/modules/)]);
const NAMING_PATTERNS = Object.freeze([
  Object.freeze(/constant.*(?:always|must|takes).*UPPER_CASE/), Object.freeze(/UPPER_CASE.*only.*constant/), Object.freeze(/Object\.freeze/),
  Object.freeze(/module-level/), Object.freeze(/const/), Object.freeze(/declared with no value|value-less|without a value/), Object.freeze(/component/),
  Object.freeze(/one component per file|(?:file|each file).*at most one component|at most one component.*file/), Object.freeze(/camelCase/),
  Object.freeze(/PascalCase name of a variable, a function or a class holding a lower-case letter/), Object.freeze(/literals/), Object.freeze(/spreads?/),
  Object.freeze(/arithmetic/), Object.freeze(/bitwise/), Object.freeze(/comparison/), Object.freeze(/logical/), Object.freeze(/conditional/),
  Object.freeze(/as const/), Object.freeze(/satisfies/), Object.freeze(/tagged template/), Object.freeze(/member read/),
]);
const TYPE_IMPORT_PATTERNS = Object.freeze([Object.freeze(/import type/)]);
const TEST_RULE_PATTERNS = Object.freeze([
  Object.freeze([Object.freeze(/cases of one kind/i), Object.freeze(/one table/i)]),
  Object.freeze([Object.freeze(/no network beyond loopback/i), Object.freeze(/no clock/i), Object.freeze(/no case waits real time where an injected outcome serves/)]),
  Object.freeze([Object.freeze(/fixture.*(?:several cases share|shared)/i), Object.freeze(/built once/i), Object.freeze(/cop(?:y|ies).*equivalent/i)]),
  Object.freeze([Object.freeze(/only this project's code/i), Object.freeze(/tool.*library.*runtime.*configuration file.*never tested|never test.*tool.*library.*runtime.*configuration file/i),
    Object.freeze(/(?:doc|document).*help text/i), Object.freeze(/only where.*contract.*consumer.*depends/i)]),
  Object.freeze([Object.freeze(/asserts an outcome/i), Object.freeze(/running a line.*no check/i), Object.freeze(/another case.*duplicate/i)]),
  Object.freeze([Object.freeze(/one case per break.*no other case catches/i), Object.freeze(/pure function.*direct call/i), Object.freeze(/child process.*only.*entry file.*wiring/i),
    Object.freeze(/one run per exit class.*stream.*entry maps/i), Object.freeze(/argument.*loss.*changes.*outcome/i)]),
  Object.freeze([Object.freeze(/caught in this order/), Object.freeze(/existing case.*already catches.*unchanged/i), Object.freeze(/else.*tightened case.*new row.*table.*owns/i),
    Object.freeze(/new case only where none/i)]),
  Object.freeze([Object.freeze(/case (?:starts|begins) (?:from|with) the wrong code it must catch/i), Object.freeze(/each new or changed assertion[^;.]*nearest wrong code/i),
    Object.freeze(/each new or changed assertion[^;.]*input on which (?:the )?right and (?:the )?wrong(?: code)? differ/i),
    Object.freeze(/each new or changed assertion[^;.]*whole expected value,? compared by equality/i),
    Object.freeze(/pattern or (?:a )?membership check (?:stands|serves|is used) only for a part (?:that )?the scenario leaves free/i),
    Object.freeze(/(?:row or case|case or row) name says which wrong code it catches/i)]),
  Object.freeze([Object.freeze(/^[^.!?]+\.$/), Object.freeze(/expected value (?:does not change|never changes) when (?:that|the) fault is introduced/i),
    Object.freeze(/what the checked module's contract states is written out in the tests/i), Object.freeze(/written out in the tests,? once for that module's tests/i),
    Object.freeze(/never (?:imported from or returned by that module|imported from that module or returned by it)/i),
    Object.freeze(/value independent of (?:that|the) fault is taken from its one definition/i), Object.freeze(/one definition,? as an input is/i)]),
  Object.freeze([Object.freeze(/each kind of test shows its own proof/i),
    Object.freeze(/test of new behaviour fails for the reason its scenario, (?:its )?acceptance bullet or (?:its )?finding states/i),
    Object.freeze(/red on (?:the absence of a|an absent) name the plan adds, imported inside the test[^;.]*accepted/i),
    Object.freeze(/before the code exists[^;.]*accepted|accepted before the code exists/i), Object.freeze(/the code is not there yet/i),
    Object.freeze(/accepted[^;.]*beside the separating input and the assertion that rejects the wrong outcome,? (?:and )?never in their place/i),
    Object.freeze(/characterization pin passes and names the unintended change it catches/i),
    Object.freeze(/rewrite that keeps the checked contract passes and shows the account/i),
    Object.freeze(/scenario (?:that )?an existing case already catches adds only its marker to that case's file/i),
    Object.freeze(/naming the passing case and the assertion that catch(?:es)? its break/i)]),
  Object.freeze([Object.freeze(/before a test is changed or deleted, every old assertion it touches/i), Object.freeze(/counted from the base of the change/i),
    Object.freeze(/in called helpers and (?:in )?every table row included/i), Object.freeze(/stands in the session record with its input/i),
    Object.freeze(/beside the quoted assertion that now catches the same break and that (?:this|the|its) input reaches/i),
    Object.freeze(/or (?:beside )?the approved contract change that retires it/i), Object.freeze(/covered by\W* is no answer/i)]),
]);

const referencedIdentifiers = Object.freeze(IDENTIFIERS_UNIT_RULES.flatMap(([, identifiers]) => identifiers));
const checkerIdentifiers = Object.freeze([
  ...referencedIdentifiers.filter((identifier) => identifier !== INLINE_CONFIG),
  ...SECTION_RULE_IDENTIFIERS.flatMap(([, rules]) => rules.flat()),
]);
const quoteToken = (token) => `\`${token}\``;
const readBacktickedTokens = (text) => [...text.matchAll(TOKEN_PATTERN)].map(([, token]) => token);
const isCheckerIdentifier = (token) => CHECKER_IDENTIFIER_PATTERN.test(token);
const readCheckerIdentifiers = (text) => readBacktickedTokens(text).filter(isCheckerIdentifier);
const assertNoKnownIdentifiers = (text) => assert.deepEqual(checkerIdentifiers.filter((identifier) => text.includes(identifier)), EMPTY_IDENTIFIERS);

const readSectionHeadings = (inspection) => inspection.headings.filter(({ level }) => level === SECTION_LEVEL);
const assertHeadingOrder = (inspection, { title, headings }) => {
  assert.deepEqual(inspection.headings.map(({ text }) => text), [title, ...headings]);
};
const readUnitsBeforeSections = (inspection) => {
  const [firstSection] = readSectionHeadings(inspection);
  return inspection.units.filter(({ line }) => line < firstSection.line);
};
const readSections = (inspection) => {
  const headings = readSectionHeadings(inspection);
  return new Map(headings.map((section) => {
    const nextSection = headings.find(({ line }) => line > section.line);
    return [section.text, inspection.units.filter(({ line }) => line > section.line && line < (nextSection?.line ?? Infinity))];
  }));
};

const assertUnitPatterns = (rows) => {
  for (const [unit, patterns] of rows) {
    for (const pattern of patterns) assert.match(normalizeWhitespace(unit.text), pattern, `${unit.label}: ${pattern}`);
  }
};
const assertCoreHead = (headUnits) => {
  const [headUnit] = headUnits;
  for (const phrase of coreHeadPhrases) assert.ok(headUnit.text.includes(phrase), phrase);
};
const assertCoreSections = (sections) => {
  for (const [heading, count] of CORE_SECTION_COUNTS) assert.equal(sections.get(heading).length, count, heading);
  const [, , moduleSizeRule] = sections.get(MODULES_HEADING);
  const [, duplicationRule, commentRule] = sections.get(LITERALS_HEADING);
  assertUnitPatterns([[moduleSizeRule, MODULE_SIZE_PATTERNS], [duplicationRule, DUPLICATION_PATTERNS], [commentRule, COMMENT_PATTERNS]]);
  assert.doesNotMatch(moduleSizeRule.text, NUMBER_PATTERN);
  assertUnitPatterns(sections.get(TESTS_HEADING).map((unit, index) => [unit, TEST_RULE_PATTERNS[index]]));
};

const assertIdentifierClause = (clauses, [ruleWords, identifiers]) => {
  const [firstIdentifier] = identifiers;
  const clause = clauses.find((candidateClause) => candidateClause.includes(quoteToken(firstIdentifier)));
  assert.ok(clause, `${MISSING_CLAUSE_MESSAGE} ${firstIdentifier}`);
  const ruleStart = clause.indexOf(ruleWords);
  assert.ok(ruleStart >= EMPTY_COUNT, ruleWords);
  for (const identifier of identifiers) assert.ok(clause.indexOf(quoteToken(identifier)) >= ruleStart + ruleWords.length, `${ruleWords}: ${identifier}`);
};
const assertIdentifiersUnit = (unit) => {
  const identifiers = readBacktickedTokens(unit.text).filter((token) => isCheckerIdentifier(token) || token === INLINE_CONFIG);
  assert.deepEqual(identifiers, referencedIdentifiers);
  const clauses = unit.text.split(CLAUSE_SEPARATOR);
  for (const row of IDENTIFIERS_UNIT_RULES) assertIdentifierClause(clauses, row);
};
const assertSettingsPath = (unit) => {
  const [settingsPath] = unit.text.match(SETTINGS_PATH_PATTERN) ?? [];
  assert.equal(settingsPath, KIT_LINT_SETTINGS);
  assert.ok(!unit.text.includes(quoteToken(KIT_LINT_SETTINGS)));
};
const assertLintHeadUnits = (units) => {
  for (const unit of units) {
    assert.deepEqual(readCheckerIdentifiers(unit.text), EMPTY_IDENTIFIERS);
    assertNoKnownIdentifiers(unit.text);
    assert.doesNotMatch(unit.text, COMMAND_OR_SPEC_PATTERN);
  }
};
const assertJavaScriptTypescriptHead = (headUnits) => {
  const [scopeUnit, reachUnit, identifiersUnit, exceptionUnit, guaranteeUnit, directiveUnit, pruneUnit, conflictUnit] = headUnits;
  assert.deepEqual(readBacktickedTokens(scopeUnit.text), EXTENSIONS);
  assertUnitPatterns([
    [scopeUnit, SCOPE_PATTERNS], [reachUnit, CHECK_REACH_PATTERNS], [identifiersUnit, CYCLE_PATTERNS], [exceptionUnit, EXCEPTION_PATTERNS],
    [guaranteeUnit, GUARANTEE_PATTERNS], [directiveUnit, DIRECTIVE_PATTERNS], [pruneUnit, PRUNE_PATTERNS], [conflictUnit, CONFLICT_PATTERNS],
  ]);
  assertIdentifiersUnit(identifiersUnit);
  assertSettingsPath(exceptionUnit);
  assertLintHeadUnits([exceptionUnit, guaranteeUnit, directiveUnit, pruneUnit, conflictUnit]);
};
const assertRuleIdentifiers = (unit, expectedIdentifiers) => {
  assert.deepEqual(readCheckerIdentifiers(unit.text), expectedIdentifiers, unit.label);
  if (expectedIdentifiers.length === EMPTY_COUNT) return;
  const [trailingTokens = EMPTY_TEXT] = unit.text.trim().match(TRAILING_IDENTIFIERS_PATTERN) ?? [];
  assert.deepEqual(readBacktickedTokens(trailingTokens), expectedIdentifiers, unit.label);
};
const assertSectionRuleIdentifiers = (sections) => {
  for (const [heading, identifiers] of SECTION_RULE_IDENTIFIERS) {
    const units = sections.get(heading);
    assert.equal(units.length, identifiers.length, heading);
    units.forEach((unit, ruleIndex) => assertRuleIdentifiers(unit, identifiers[ruleIndex]));
  }
};
const assertJavaScriptTypescriptSections = (sections) => {
  assertSectionRuleIdentifiers(sections);
  const [, classRule, , , , , , , namingRule] = sections.get(JAVASCRIPT_TYPESCRIPT_HEADING);
  const [, , typeImportRule] = sections.get(TYPESCRIPT_HEADING);
  assertUnitPatterns([[classRule, CLASS_PATTERNS], [namingRule, NAMING_PATTERNS], [typeImportRule, TYPE_IMPORT_PATTERNS]]);
};
const assertCoreTheme = ({ templateText, headUnits, sections }) => {
  assertCoreHead(headUnits);
  assertCoreSections(sections);
  assert.deepEqual(templateText.slice(templateText.indexOf(CLOSING_CHECK_HEADING)).split(LINE_SEPARATOR), CLOSING_CHECK_LINES);
  assertNoKnownIdentifiers(templateText);
};
const assertJavaScriptTypescriptTheme = ({ headUnits, sections }) => {
  assertJavaScriptTypescriptHead(headUnits);
  assertJavaScriptTypescriptSections(sections);
};
const codeThemeCases = Object.freeze([
  Object.freeze({
    name: CORE_RULES_THEME_NAME, scenario: CORE_SCENARIO, caseTitle: CORE_CASE, title: CORE_TITLE,
    headings: Object.freeze(CORE_SECTION_COUNTS.map(([heading]) => heading)), headCount: CORE_HEAD_COUNT, assertTheme: assertCoreTheme,
  }),
  Object.freeze({
    name: JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME, scenario: JAVASCRIPT_TYPESCRIPT_SCENARIO, caseTitle: JAVASCRIPT_TYPESCRIPT_CASE, title: JAVASCRIPT_TYPESCRIPT_TITLE,
    headings: Object.freeze(SECTION_RULE_IDENTIFIERS.map(([heading]) => heading)), headCount: JAVASCRIPT_TYPESCRIPT_HEAD_COUNT, assertTheme: assertJavaScriptTypescriptTheme,
  }),
]);

for (const themeCase of codeThemeCases) {
  describe(themeCase.scenario, () => {
    it(themeCase.caseTitle, async () => {
      const templateText = await readThemeTemplateText(themeCase.name);
      assertKitFrontmatter(templateText, layoutFrontmatterKeys);
      assert.equal(readTitleLine(templateText), themeCase.title);
      const inspection = readKitUnits(templateText);
      assert.equal(inspection.ok, true, inspection.reason);
      assertHeadingOrder(inspection, themeCase);
      const [precedenceUnit, ...headUnits] = readUnitsBeforeSections(inspection);
      assert.equal(precedenceUnit.text.includes(LINE_SEPARATOR), false);
      assert.equal(headUnits.length, themeCase.headCount);
      assertNoPlaceholders(templateText);
      assert.doesNotMatch(templateText, KIT_PATH_PATTERN, KIT_PATH_MESSAGE);
      themeCase.assertTheme({ templateText, headUnits, sections: readSections(inspection) });
    });
  });
}
