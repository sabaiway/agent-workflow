// Contract: docs/ai/specs/kit/advisor-waits.md
// Scenarios S1, S2, S4 and S5.
import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import {
  GATE_HOOK, GATES, KIT_COMMAND, KIT_FOLDER, ORCHESTRATION, PACKAGE_JSON, SETTINGS,
} from '../../references/scripts/shared/index.mjs';
import { writeFixtureDocument } from '../../references/scripts/test-support/index.mjs';
import { hermeticAdvisorDeps } from '../../../scripts/testing/foreign-fixture.mjs';
import { LINE_FEED } from '../../../scripts/testing/process-text/index.mjs';
import {
  GIT_ADD_ARGUMENTS, initializeRepository, makeEnvironment, makeHookProject, runGit,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { UNDECLARED_CHECK_STEP } from '../../../scripts/testing/agent-steps.mjs';
import { COVERAGE_PRODUCER_BODY, guardRemedy } from '../coverage-producer.mjs';
import { mergeHookEntry } from '../gate-hook.mjs';
import { resolveGitLocation } from '../git-env.mjs';
import {
  BENEFITS, buildRecommendations, formatRecommendations, ITEM_LINE_CAP, main, RECOMMENDATIONS_SECTION_HEADER,
  SEVERITY_ATTENTION, SEVERITY_OPTIONAL, VARIANT_BENEFITS, WHATS,
} from '../recommendations.mjs';
import { shellQuoteArg } from '../review-state.mjs';
import { SCRIPT_GATE_BENEFITS, SCRIPT_GATE_ID, SCRIPT_GATE_WHATS } from '../script-gate/index.mjs';
import { isLineUnsafe } from '../source-size-refusal.mjs';
import { applySlot, LANE_CHAT, LANE_HARNESS, LANE_KIT } from '../write-lanes.mjs';

const GATES_DECLARATION = 'gates-declaration';
const GATES_INERT = 'gates-inert';
const NO_VERIFICATION = 'gates-inert.no-verification';
const UNDECLARED_CHECK = 'gates-inert.undeclared-check';
const GATE_HOOK_KEY = 'gate-hook';
const HOOK_NOT_CURRENT = 'gate-hook.not-current';
const ENFORCEMENT_UNTIL = 'the enforcement item is applied, which places the hook installer; that item is offered only while no package.json stands';
const WAIT_TEXTS = {
  [GATES_DECLARATION]: 'gates-init has a gate to offer, as from a package.json script it can declare, or you declare one in docs/ai/gates.json',
  [NO_VERIFICATION]: 'git tracks a file like src/main.py, gates-init finds a project check or you declare one. The gates run no project test, lint or build yet',
  'source-size': "git tracks a project file with an extension outside the kit's list of document and settings types, or you add docs/ai/source-size.json",
  'commit-guard': ENFORCEMENT_UNTIL,
  'hook-checks': ENFORCEMENT_UNTIL,
};
const UNKNOWN_KEYS = [
  [GATES_INERT, 'the key of an item whose arm alone waits'],
  ['constructor', 'a name every plain object inherits'],
];
const NO_VERIFICATION_WHAT = "all 1 declared gate(s) are the kit's own checkers — the matrix runs no project-verification command";
const NO_VERIFICATION_BENEFIT = 'honest gates — the declared matrix verifies your project instead of reporting green over a check that ran nothing';
const GATES_INIT_TOOL = 'gates-init.mjs';
const CONTROL_BYTES_TOOL = 'control-bytes.mjs';
const COVERAGE_CHECK_ID = 'coverage-check';
const FOREIGN_PARTS = [GATES_INIT_TOOL, COVERAGE_CHECK_ID];
const UPGRADE = '/agent-workflow-kit upgrade';
const VARIANT_SEPARATOR = '.';
const ALLOWED_LINT_BODY = 'eslint .';
const SCREENED_LINT_BODY = 'eslint src';
const RUNNER_TEST_BODY = 'node --test';
const TEST_ID = 'test';
const LINT_ID = 'lint';
const BUILD_ID = 'build';
const MALFORMED_MANIFEST = '{';
const SOURCE_FILE = 'src/main.py';
const SOURCE_TEXT = 'print(1)\n';
const EARLIER_COMMAND_TEXT = '// an earlier kit command\n';
const ABSENT = 'absent';
const EARLIER = 'earlier';
const WRONG_KIND = 'wrong-kind';
const OFFER_FAILURE = 'the offer could not be computed';
const EMPTY_DECLARATION = { gates: [] };
const COUNCIL = { 'plan-execution': { review: 'council' } };
const STUB_WHAT = 'stub offer';
const STUB_APPLY = 'stub apply';
const STUB_RECIPE = 'stub recipe';
const STUB_SKIP_KEY = 'stub-check';
const STUB_REASON = 'stub reason';
const STUB_ITEM_KEY = 'velocity-core';
const toolsDirectory = resolve(import.meta.dirname, '..');

const makeWait = (key) => ({ key, until: WAIT_TEXTS[key] });
const composeWaitLine = (key) => `  … waiting item ${key} — until ${WAIT_TEXTS[key]}`;

describe('spec:advisor-waits/S1 the record and its line', () => {
  for (const key of Object.keys(WAIT_TEXTS)) {
    it(`${key} answers its own text as one safe line within the cap, never an extra field, and renders as one waiting line`, async () => {
      const { composeWait, renderWait } = await import('./index.mjs');
      const wait = composeWait(key);
      assert.deepEqual(wait, makeWait(key));
      assert.ok(wait.until.length <= ITEM_LINE_CAP, `${wait.until.length} characters`);
      assert.equal(isLineUnsafe(wait.until), false);
      assert.equal(renderWait(wait), composeWaitLine(key));
    });
  }

  for (const [key, label] of UNKNOWN_KEYS) {
    it(`throws naming ${key}, ${label}, instead of answering a wait with no text`, async () => {
      const { composeWait } = await import('./index.mjs');
      assert.throws(() => composeWait(key), (error) => error.message.includes(key));
    });
  }
});

const addStubWait = ({ wait }) => { wait(GATES_DECLARATION); };
const addStubInertWait = ({ wait }) => { wait(NO_VERIFICATION); };
const addStubSkip = ({ skip }) => { skip(STUB_SKIP_KEY, new Error(STUB_REASON)); };
const addStubItem = ({ add }) => { add(STUB_ITEM_KEY, STUB_WHAT, STUB_APPLY, STUB_ITEM_KEY, STUB_RECIPE); };
const stubSlot = applySlot(STUB_ITEM_KEY, { toolsDir: toolsDirectory, root: toolsDirectory });
const stubItem = {
  key: STUB_ITEM_KEY, variant: STUB_ITEM_KEY, severity: SEVERITY_OPTIONAL, lane: LANE_HARNESS,
  what: STUB_WHAT, benefit: BENEFITS[STUB_ITEM_KEY], ...stubSlot, detail: STUB_RECIPE,
};
const STUB_SKIP = { key: STUB_SKIP_KEY, reason: STUB_REASON };
const stubItemLines = [
  `1. optional: ${STUB_WHAT}`,
  `   benefit: ${stubItem.benefit}`,
  '   lane: harness',
  `   recipe: ${STUB_RECIPE}`,
  `   check: ${stubSlot.check}`,
  `   apply: ${stubSlot.apply}`,
];
const STUB_SKIP_LINE = `  ⚠ skipped item ${STUB_SKIP_KEY} — probe failed: ${STUB_REASON}`;
const composeReport = (verdict, entryLines) => [RECOMMENDATIONS_SECTION_HEADER, '', verdict, '', ...entryLines].join(LINE_FEED);
const runAdvisor = (probes, extraArguments = []) => main(['--cwd', toolsDirectory, ...extraArguments], { deps: { probes } });
const textRuns = [
  ['prints the item, then the waiting line, then the skip line, whatever order the probes ran in', [addStubWait, addStubSkip, addStubItem], composeReport(
    '1 optional recommendation(s), apply any you want; 1 offer(s) wait until they can run; optimality NOT attested — 1 probe check(s) skipped',
    [...stubItemLines, composeWaitLine(GATES_DECLARATION), STUB_SKIP_LINE],
  )],
  ['prints every waiting line under the verdict, in the order recorded, with no item, never the first alone or none', [addStubInertWait, addStubWait], [
    RECOMMENDATIONS_SECTION_HEADER, '', 'nothing is broken; 2 offer(s) wait until they can run',
    composeWaitLine(NO_VERIFICATION), composeWaitLine(GATES_DECLARATION),
  ].join(LINE_FEED)],
];
const jsonRuns = [
  ['the wait as a record of exactly key and until', [addStubWait, addStubSkip, addStubItem], [makeWait(GATES_DECLARATION)]],
  ['an empty waits array, never a missing key, with no wait', [addStubSkip, addStubItem], []],
];

describe('spec:advisor-waits/S2 the report and the JSON', () => {
  for (const [label, probes, stdout] of textRuns) {
    it(label, () => assert.deepEqual(runAdvisor(probes), { code: 0, stdout, stderr: '' }));
  }

  for (const [label, probes, waits] of jsonRuns) {
    it(`--json carries root, items, waits and skips: ${label}`, () => {
      const { code, stdout, stderr } = runAdvisor(probes, ['--json']);
      assert.equal(code, 0, stderr);
      assert.deepEqual(JSON.parse(stdout), { root: toolsDirectory, items: [stubItem], waits, skips: [STUB_SKIP] });
    });
  }

  it('renders a payload with no waits key as one with none, never a crash', () => {
    assert.equal(formatRecommendations({ items: [stubItem], skips: [STUB_SKIP] }), composeReport(
      '1 optional recommendation(s), apply any you want; optimality NOT attested — 1 probe check(s) skipped',
      [...stubItemLines, STUB_SKIP_LINE],
    ));
  });
});

const makeChecker = (id, tool) => ({ id, title: id, cmd: `node "${join(toolsDirectory, tool)}" --check` });
const makeManifest = (scripts) => ({ name: 'fixture', scripts });
const composeFillPreview = (root, selection = '') => `node ${shellQuoteArg(join(toolsDirectory, GATES_INIT_TOOL))} --cwd ${shellQuoteArg(root)}${selection}`;
const describeGuard = (id, { path, kind }) => (
  `script gate ${id} withheld: its ${RUNNER_TEST_BODY} body runs as ${COVERAGE_PRODUCER_BODY}, and ${path} ${guardRemedy(kind, UPGRADE)}`
);

const makeDeclarationItem = (root) => ({
  key: GATES_DECLARATION, variant: GATES_DECLARATION, severity: SEVERITY_OPTIONAL, lane: LANE_CHAT,
  what: WHATS[GATES_DECLARATION], benefit: BENEFITS[GATES_DECLARATION], check: null, apply: composeFillPreview(root), detail: null,
});
const makeHookItem = (root) => ({
  key: GATE_HOOK_KEY, variant: HOOK_NOT_CURRENT, severity: SEVERITY_OPTIONAL, lane: LANE_KIT,
  what: WHATS[HOOK_NOT_CURRENT], benefit: VARIANT_BENEFITS[HOOK_NOT_CURRENT],
  ...applySlot(HOOK_NOT_CURRENT, { toolsDir: toolsDirectory, root }), detail: `writes: ${GATE_HOOK}`,
});
const makeScriptGateItem = (body) => (root) => ({
  key: SCRIPT_GATE_ID, variant: SCRIPT_GATE_ID, severity: SEVERITY_OPTIONAL, lane: LANE_CHAT,
  what: SCRIPT_GATE_WHATS[SCRIPT_GATE_ID], benefit: SCRIPT_GATE_BENEFITS[SCRIPT_GATE_ID], check: null,
  apply: `node ${shellQuoteArg(join(toolsDirectory, 'script-gate', 'cli.mjs'))} --cwd ${shellQuoteArg(root)} --declare lint`,
  detail: `lint (id: lint): ${body}`,
});
const INERT_ITEM_TEXT = {
  key: GATES_INERT, severity: SEVERITY_ATTENTION, what: NO_VERIFICATION_WHAT, benefit: NO_VERIFICATION_BENEFIT, check: null,
};
const makeNoVerificationItem = (root) => ({
  ...INERT_ITEM_TEXT, variant: NO_VERIFICATION, lane: LANE_CHAT, apply: composeFillPreview(root, ' --only lint'), detail: null,
});
const makeUndeclaredCheckItem = (detail = null) => () => ({
  ...INERT_ITEM_TEXT, variant: UNDECLARED_CHECK, lane: LANE_CHAT, apply: UNDECLARED_CHECK_STEP, detail,
});

const makeProject = (context, { settings, files = {} }) => {
  const root = makeHookProject(context, { settings });
  for (const [relativePath, document] of Object.entries(files)) writeFixtureDocument(root, { relativePath, document });
  return root;
};
const trackEveryFile = (root) => {
  initializeRepository(root);
  runGit(root, GIT_ADD_ARGUMENTS);
};
const makeDependencies = (root, overrides = {}) => Object.defineProperties({
  ...hermeticAdvisorDeps(root),
  env: makeEnvironment(root),
  detect: () => [],
  surveyFamily: () => [],
  planGlobalRemoval: () => null,
}, Object.getOwnPropertyDescriptors(overrides));

// The contract fixes what a skip's reason and the undeclared-check item's recipe line name, not their whole wording:
// a text holding every named part and no foreign one reads as the list of parts, any other stays itself and fails.
const readNamedParts = (text, named) => (
  named?.every((part) => text?.includes(part)) && !FOREIGN_PARTS.some((part) => text.includes(part)) ? named : text
);
const judgeProject = (root, { keys, named, overrides }) => {
  const answer = buildRecommendations({ cwd: root, deps: makeDependencies(root, overrides) });
  const selectEntries = (entries) => entries?.filter(({ key }) => keys.includes(key.split(VARIANT_SEPARATOR)[0]));
  return {
    items: selectEntries(answer.items).map((item) => ({ ...item, detail: readNamedParts(item.detail, named) })),
    waits: selectEntries(answer.waits),
    skips: selectEntries(answer.skips).map(({ key, reason, whole = [reason] }) => ({ key, reason: readNamedParts(whole.join(LINE_FEED), named) })),
  };
};
const readParseFailure = (text) => {
  try {
    return `${text} parsed as ${JSON.parse(text)}`;
  } catch (error) {
    return error.message;
  }
};

// Not enumerable, so a spread of the dependencies never meets it: only the offer's own read throws.
const failingOffer = Object.defineProperty({}, 'packageManager', { get: () => { throw new Error(OFFER_FAILURE); } });
const wiredHook = mergeHookEntry({});
const ABSENT_COMMAND = { path: KIT_COMMAND, kind: ABSENT };
const withheldNote = [describeGuard(TEST_ID, ABSENT_COMMAND)];
const withheldLintNote = [describeGuard(LINT_ID, ABSENT_COMMAND)];
const withheldTest = { [PACKAGE_JSON]: makeManifest({ test: RUNNER_TEST_BODY }) };
const malformedSettings = [SETTINGS, readParseFailure(MALFORMED_MANIFEST)];
const malformedSettingsSkip = { key: GATE_HOOK_KEY, reason: malformedSettings };
const malformedSkip = { key: SCRIPT_GATE_ID, reason: `${PACKAGE_JSON}: ${readParseFailure(MALFORMED_MANIFEST)}` };
const declarationWait = { waits: [makeWait(GATES_DECLARATION)] };
const expectDeclarationSkip = (named) => ({ named, skips: [{ key: GATES_DECLARATION, reason: named }] });
const declarationRows = [
  { label: 'no package.json waits, never an offer with nothing to declare', ...declarationWait },
  { label: 'a package.json with no script waits, never an offer because the file stands', files: { [PACKAGE_JSON]: { name: 'fixture' } }, ...declarationWait },
  {
    label: 'a screened-out lint script with no declaration file waits, never an offer because a script stands',
    files: { [PACKAGE_JSON]: makeManifest({ lint: SCREENED_LINT_BODY }) }, ...declarationWait,
  },
  {
    label: 'the same script over a seeded empty declaration waits beside the script-gate item, never silent over the seeded file',
    files: { [PACKAGE_JSON]: makeManifest({ lint: SCREENED_LINT_BODY }), [GATES]: EMPTY_DECLARATION },
    items: [makeScriptGateItem(SCREENED_LINT_BODY)], ...declarationWait,
  },
  {
    label: 'a malformed package.json waits beside the script-gate skip, never a second skip of its own',
    files: { [PACKAGE_JSON]: MALFORMED_MANIFEST }, skips: [malformedSkip], ...declarationWait,
  },
  {
    label: 'a malformed package.json with the review-state checker in the offer renders the item, never a wait for the broken file',
    files: { [PACKAGE_JSON]: MALFORMED_MANIFEST, [ORCHESTRATION]: COUNCIL }, items: [makeDeclarationItem], skips: [malformedSkip],
  },
  {
    label: 'a script the allowlist takes renders the item, never the skip of the withheld script beside it',
    files: { [PACKAGE_JSON]: makeManifest({ lint: ALLOWED_LINT_BODY, test: RUNNER_TEST_BODY }) }, items: [makeDeclarationItem],
  },
  {
    label: 'a kit checker alone in the offer renders the item, never a wait for a project check',
    files: { [ORCHESTRATION]: COUNCIL }, items: [makeDeclarationItem],
  },
  {
    label: 'a test script withheld over an absent kit command is the stated skip, never a wait',
    files: withheldTest, ...expectDeclarationSkip(withheldNote),
  },
  {
    label: 'a test script withheld over an earlier kit command is the stated skip, never the remedy of an absent one',
    files: { ...withheldTest, [KIT_COMMAND]: EARLIER_COMMAND_TEXT }, ...expectDeclarationSkip([describeGuard(TEST_ID, { path: KIT_COMMAND, kind: EARLIER })]),
  },
  {
    label: 'a test script withheld over a file where the kit folder belongs is the stated skip naming that folder, never the command under it',
    files: { ...withheldTest, [KIT_FOLDER]: EARLIER_COMMAND_TEXT }, ...expectDeclarationSkip([describeGuard(TEST_ID, { path: KIT_FOLDER, kind: WRONG_KIND })]),
  },
  {
    label: 'two scripts withheld over an absent kit command are one skip with both notes, never the first note alone',
    files: { [PACKAGE_JSON]: makeManifest({ [TEST_ID]: RUNNER_TEST_BODY, [BUILD_ID]: RUNNER_TEST_BODY }) },
    ...expectDeclarationSkip([TEST_ID, BUILD_ID].map((id) => describeGuard(id, ABSENT_COMMAND))),
  },
  {
    label: 'a settings file that is no JSON beside an allowed script over a seeded empty declaration renders the item beside the gate-hook skip, never a hook failure that hides the offer',
    files: { [SETTINGS]: MALFORMED_MANIFEST, [GATES]: EMPTY_DECLARATION, [PACKAGE_JSON]: makeManifest({ lint: ALLOWED_LINT_BODY }) },
    named: malformedSettings, items: [makeDeclarationItem], skips: [malformedSettingsSkip],
  },
  {
    label: 'a broken settings file never turns an existing gate into an undeclared matrix',
    files: {
      [SETTINGS]: MALFORMED_MANIFEST, [GATES]: { gates: [makeChecker(LINT_ID, CONTROL_BYTES_TOOL)] },
      [PACKAGE_JSON]: makeManifest({ lint: ALLOWED_LINT_BODY }),
    },
    named: malformedSettings, skips: [malformedSettingsSkip],
  },
  {
    label: 'a settings file and a declaration that are each no JSON are two skips, each under its own key, never both under gate-hook',
    files: { [SETTINGS]: MALFORMED_MANIFEST, [GATES]: MALFORMED_MANIFEST }, named: malformedSettings,
    skips: [
      malformedSettingsSkip,
      { key: GATES_DECLARATION, reason: `${GATES}: malformed JSON (${readParseFailure(MALFORMED_MANIFEST)})` },
    ],
  },
  // spec:init-project/S72
  {
    label: 'a wired hook whose file is absent renders its item beside the wait, never lost with an early return',
    settings: wiredHook, items: [makeHookItem], ...declarationWait,
  },
  {
    label: "a wired hook whose file is absent renders its item beside the guard's skip, never lost with an early return",
    settings: wiredHook, files: withheldTest, items: [makeHookItem], ...expectDeclarationSkip(withheldNote),
  },
  {
    label: 'an offer that cannot be computed is the stated skip beside the hook item, never a skip of the gate hook',
    settings: wiredHook, files: withheldTest, items: [makeHookItem], ...expectDeclarationSkip([OFFER_FAILURE]),
    overrides: failingOffer,
  },
];

describe('spec:advisor-waits/S4 gates-declaration and its gate-hook neighbour', () => {
  for (const { label, settings, files, named, overrides, items = [], waits = [], skips = [] } of declarationRows) {
    it(label, (context) => {
      const root = makeProject(context, { settings, files });
      assert.deepEqual(
        judgeProject(root, { keys: [GATES_DECLARATION, GATE_HOOK_KEY, SCRIPT_GATE_ID], named, overrides }),
        { items: items.map((makeItem) => makeItem(root)), waits, skips },
      );
    });
  }
});

const TAKEN_ID = 'lint-ci';
const TAKEN_SCRIPT = { 'lint:ci': ALLOWED_LINT_BODY };
const takenDeclaration = { gates: [makeChecker(TAKEN_ID, CONTROL_BYTES_TOOL)] };
const takenAndWithheld = [TAKEN_ID, ...withheldNote];
const checkerDeclaration = { gates: [makeChecker('control-bytes', CONTROL_BYTES_TOOL)] };
const { env: gitlessEnvironment } = hermeticAdvisorDeps();
const { cause: gitAbsentCause } = resolveGitLocation(toolsDirectory, { env: gitlessEnvironment });
const inertWait = { waits: [makeWait(NO_VERIFICATION)] };
const inertRows = [
  { label: 'no project file tracked and no script waits, never an item whose preview offers nothing', ...inertWait },
  {
    label: 'no project file tracked and another kit checker alone in the offer waits, never counting that checker as a project check',
    files: { [ORCHESTRATION]: COUNCIL }, ...inertWait,
  },
  {
    label: "a tracked source file and no script renders the agent's step, never a wait for a project that stands",
    files: { [SOURCE_FILE]: SOURCE_TEXT }, items: [makeUndeclaredCheckItem()],
  },
  {
    label: "a tracked source file and another kit checker alone in the offer renders the agent's step, never a preview of that checker",
    files: { [SOURCE_FILE]: SOURCE_TEXT, [ORCHESTRATION]: COUNCIL }, items: [makeUndeclaredCheckItem()],
  },
  {
    label: "a script whose id a gate carries renders the agent's step naming that id, never a wait because nothing is selectable",
    declaration: takenDeclaration,
    files: { [PACKAGE_JSON]: makeManifest(TAKEN_SCRIPT) },
    named: [TAKEN_ID], items: [makeUndeclaredCheckItem([TAKEN_ID])],
  },
  {
    label: "a script whose id a gate carries beside a withheld one renders the agent's step with both facts, never the taken id alone",
    declaration: takenDeclaration,
    files: { [PACKAGE_JSON]: makeManifest({ ...TAKEN_SCRIPT, [TEST_ID]: RUNNER_TEST_BODY }) },
    named: takenAndWithheld, items: [makeUndeclaredCheckItem(takenAndWithheld)],
  },
  {
    label: "a script withheld on the unit-tests guard renders the agent's step naming the guarded path, never a wait, and stays with script-gate",
    files: { [PACKAGE_JSON]: makeManifest({ lint: RUNNER_TEST_BODY }) },
    named: withheldLintNote, items: [makeUndeclaredCheckItem(withheldLintNote), makeScriptGateItem(RUNNER_TEST_BODY)],
  },
  {
    label: "a script withheld beside the withheld coverage checker renders the agent's step with the script's note alone, never the checker's note that names the same path",
    files: { ...withheldTest, [ORCHESTRATION]: COUNCIL }, named: withheldNote, items: [makeUndeclaredCheckItem(withheldNote)],
  },
  {
    label: 'a selectable script keeps the preview, never a wait for a tracked file',
    files: { [PACKAGE_JSON]: makeManifest({ lint: ALLOWED_LINT_BODY }) }, items: [makeNoVerificationItem],
  },
  {
    label: "a selectable script beside a withheld one and a tracked source file keeps the preview, never the agent's step judged first",
    files: { [PACKAGE_JSON]: makeManifest({ lint: ALLOWED_LINT_BODY, test: RUNNER_TEST_BODY }), [SOURCE_FILE]: SOURCE_TEXT },
    items: [makeNoVerificationItem],
  },
  {
    label: 'a git that cannot be started is the stated skip naming the cause, never a wait as if no file were tracked',
    overrides: { env: gitlessEnvironment }, named: [gitAbsentCause], skips: [{ key: GATES_INERT, reason: [gitAbsentCause] }],
  },
];

describe('spec:advisor-waits/S5 gates-inert over kit checkers alone', () => {
  for (const { label, declaration = checkerDeclaration, files, named, overrides, items = [], waits = [], skips = [] } of inertRows) {
    it(label, (context) => {
      const root = makeProject(context, { files: { ...files, [GATES]: declaration } });
      trackEveryFile(root);
      assert.deepEqual(
        judgeProject(root, { keys: [GATES_INERT, SCRIPT_GATE_ID], named, overrides }),
        { items: items.map((makeItem) => makeItem(root)), waits, skips },
      );
    });
  }
});
