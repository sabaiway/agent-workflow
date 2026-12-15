import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RECURSIVE, EMPTY, NEWLINE, openSuiteScopes } from './codex-fixtures-harness.test.mjs';
import {
  COMPLETED_ITEM, FAILED_ITEM, FLAG_ENABLED, NON_LINUX_SYSTEM, PAYLOAD_LIMIT_SETTING, REVIEW_ROLE,
  SHIP_VERDICT, formatUnreachableJev, TEMPORARY_DIRECTORY_ENV, FAKE_UNAME_ENV, FAKE_VERSION_LINE_ENV, FAKE_PRE_TURN_EVENTS_ENV, FAKE_POST_TURN_EVENTS_ENV,
  FAKE_FINAL_MESSAGE_ENV, FAKE_SCHEMA_FAILURE_ENV, FAKE_SCHEMA_PRE_TURN_EVENTS_ENV, FAKE_PLAIN_PRE_TURN_EVENTS_ENV,
} from './codex-wrapper-vocabulary.test.mjs';
import {
  REVIEW_DEFAULT_ARGUMENTS, REVIEW_PLAN_ARGUMENTS, assertReviewReceiptKeys,
  SUCCESS, TRACE_ITEM_IDENTIFIER, createWrapperSuite, formatItem, formatPostureBanner, readPostureBanner, readReviewReceipts,
  reviewWrapperPath, REVIEW_SCHEMA_ENV, SKILLS_DIRECTORY, SKILL_LINK_PREFIX, ABSENT_MARKER, BAR_API_KEY, TYPESAFE_API_KEY,
  FIXTURE_REPOSITORY_DIRECTORY,
} from './codex-wrapper-harness.test.mjs';
import {
  bwrapFailure, JEV_HOST_LIST, JEV_KEYS, jevRefusalRecord, JEV_SPAWN_PHASES, JEV_STATE_FILE, PROFILE_REFUSED_EXIT, FAILED_PROFILE_COMMAND_EXIT,
  assertFallback, assertInjectedJevFacts, assertJevKeyInputs, assertJevProfile, copyLinkedWrapper, formatUnrecognizedFilesystemPath, formatJevCommand, formatReviewHostFence, injectJevFacts, readJevState,
  readRunKeys, runJev,
  FALLBACK_VERSION_LINE, fallbackVersionReason, INJECTED_JEV_HOST_LIST,
  NON_LINUX_REASON, jevApiKeyInputs, jevKeyReport, PROFILE_ERROR_ITEM, UPDATE_CODEX_DIAGNOSTIC, TEMPORARY_ROOT_DIRECTORY,
  ROOT_PERMISSION, READ_PERMISSION, profileRefusalBannerPrefix, alternateProfileRefusal,
  PROFILE_REFUSAL_STATE_DIAGNOSTIC, SHIPPED_HOST_DIAGNOSTIC,
} from './codex-jev-harness.test.mjs';

const { makeReviewSandbox } = createWrapperSuite();
const SCOPE_NAME = 'codex-review-jev';
const { temporaryDirectory } = await openSuiteScopes(SCOPE_NAME);
const REVIEW_DIRECTIVES = [
  { argumentsList: REVIEW_PLAN_ARGUMENTS, environment: {} },
  { argumentsList: REVIEW_DEFAULT_ARGUMENTS, environment: {} },
  { argumentsList: REVIEW_DEFAULT_ARGUMENTS, environment: { [PAYLOAD_LIMIT_SETTING]: FLAG_ENABLED } },
];
const REVIEW_FILESYSTEM = { [ROOT_PERMISSION]: READ_PERMISSION };
const VENDOR_SKILL_DIRECTORY = 'typesafe-ai';
const SKILL_FILE = 'SKILL.md';
const VENDOR_SKILL_TEXT = '# the vendor skill' + NEWLINE;
const SINGLE_ENTRY = 1;
const NO_RETRY_ATTEMPT_COUNT = 1;
const RETRY_ATTEMPT_COUNT = 2;
const NO_RETRY_DIAGNOSTIC = 'no retry is spent';
const FALLBACK_SKILL_DIAGNOSTIC = 'the link is made on a fallback run too';
const WRITE_PROHIBITION = 'do NOT edit, create, or delete any file';
const formatSkillLink = (fixture) => SKILL_LINK_PREFIX + realpathSync(join(fixture.home, SKILLS_DIRECTORY));
const makeReviewFixture = ({ includeSkill = true } = {}) => {
  const fixture = makeReviewSandbox({ isolatedHome: true });
  if (includeSkill) {
    const skill = join(fixture.home, SKILLS_DIRECTORY, VENDOR_SKILL_DIRECTORY);
    mkdirSync(skill, RECURSIVE);
    writeFileSync(join(skill, SKILL_FILE), VENDOR_SKILL_TEXT);
  }
  return { ...fixture, state: join(fixture.home, JEV_STATE_FILE) };
};
const runReviewJev = (fixture, { environment: environmentOverrides, ...options }) => runJev(fixture, { ...options, environment: { [TEMPORARY_DIRECTORY_ENV]: temporaryDirectory, ...environmentOverrides }, role: REVIEW_ROLE });
const assertProfile = (execution) => assertJevProfile(execution, REVIEW_FILESYSTEM);
const formatReviewBanner = (jev) => formatPostureBanner({ role: REVIEW_ROLE, jev });
const unrecognizedPathMessage = formatUnrecognizedFilesystemPath(ROOT_PERMISSION);
const profileError = formatItem({ id: TRACE_ITEM_IDENTIFIER, type: PROFILE_ERROR_ITEM, message: unrecognizedPathMessage });

describe('the key rule on codex-review — spec:jev-every-run/S3', () => {
  it('passes TYPESAFE_API_KEY and unsets every other key on the login, version, catalog and run spawns', () => {
    const execution = runReviewJev(makeReviewFixture(), { argumentsList: REVIEW_PLAN_ARGUMENTS, environment: JEV_KEYS });
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.deepEqual([...new Set(execution.spawns.map(([kind]) => kind))].sort(), JEV_SPAWN_PHASES);
    for (const [kind, keyReport] of execution.spawns) assert.equal(keyReport, jevKeyReport, `${kind} spawn`);
  });
  it('the review half of S5: an empty key reaches codex empty, an unset one stays unset, the argv the same as with the key set', () => {
    const executions = jevApiKeyInputs.map((apiKey) => runReviewJev(makeReviewFixture(), { argumentsList: REVIEW_PLAN_ARGUMENTS, environment: { [TYPESAFE_API_KEY]: apiKey } }));
    assertJevKeyInputs(executions);
    const [keySetExecution] = executions;
    assertProfile(keySetExecution);
  });
});

describe('the review half of S9 and S10: the fallback, and the temp-root rule that is codex-exec\'s alone', () => {
  for (const [label, environmentOverrides, reason] of [['a uname other than Linux', { [FAKE_UNAME_ENV]: NON_LINUX_SYSTEM }, NON_LINUX_REASON],
    [FALLBACK_VERSION_LINE, { [FAKE_VERSION_LINE_ENV]: FALLBACK_VERSION_LINE }, fallbackVersionReason]]) {
    it(`${label}: --sandbox read-only with the key passed, the reason named`, () => {
      const execution = runReviewJev(makeReviewFixture(), { argumentsList: REVIEW_PLAN_ARGUMENTS, environment: { ...JEV_KEYS, ...environmentOverrides } });
      assertFallback(execution, { role: REVIEW_ROLE });
      assert.equal(readRunKeys(execution), jevKeyReport);
      assert.equal(readPostureBanner(execution, { role: REVIEW_ROLE }), formatReviewBanner(formatUnreachableJev(reason)));
    });
  }
  it('a review from a repository under TMPDIR still runs the profile', () => {
    const fixture = makeReviewFixture();
    const root = join(fixture.root, TEMPORARY_ROOT_DIRECTORY);
    cpSync(fixture.repository, join(root, FIXTURE_REPOSITORY_DIRECTORY), RECURSIVE);
    assertProfile(runReviewJev(fixture, { argumentsList: REVIEW_PLAN_ARGUMENTS, environment: { [TEMPORARY_DIRECTORY_ENV]: root }, workingDirectory: join(root, FIXTURE_REPOSITORY_DIRECTORY) }));
  });
  it('its own refused entry falls back naming the file; another digest of the same version runs the profile', () => {
    const fixture = makeReviewFixture();
    assert.equal(runReviewJev(fixture, { argumentsList: REVIEW_PLAN_ARGUMENTS, environment: { [FAKE_PRE_TURN_EVENTS_ENV]: profileError } }).status, PROFILE_REFUSED_EXIT);
    const refused = runReviewJev(fixture, { argumentsList: REVIEW_PLAN_ARGUMENTS });
    assertFallback(refused, { role: REVIEW_ROLE });
    const banner = readPostureBanner(refused, { role: REVIEW_ROLE });
    assert.ok(banner.includes(profileRefusalBannerPrefix), banner);
    assert.ok(banner.includes(fixture.state), PROFILE_REFUSAL_STATE_DIAGNOSTIC);
    writeFileSync(fixture.state, alternateProfileRefusal + NEWLINE);
    assertProfile(runReviewJev(fixture, { argumentsList: REVIEW_PLAN_ARGUMENTS }));
  });
});

describe('the review half of S11-S13: the loud failure on each attempt\'s own trace', () => {
  it('a P13 item before turn.started exits 72 with no receipt and appends one entry', () => {
    const fixture = makeReviewFixture();
    const execution = runReviewJev(fixture, { argumentsList: REVIEW_PLAN_ARGUMENTS, environment: { [FAKE_PRE_TURN_EVENTS_ENV]: profileError + NEWLINE + profileError } });
    assert.equal(execution.status, PROFILE_REFUSED_EXIT, execution.stderr);
    assert.ok(execution.stderr.includes(unrecognizedPathMessage));
    assert.doesNotMatch(execution.stderr, UPDATE_CODEX_DIAGNOSTIC);
    assert.deepEqual(readReviewReceipts(fixture), []);
    const state = readJevState(fixture);
    const [refusal] = state;
    assert.equal(state.length, SINGLE_ENTRY);
    assert.match(refusal, jevRefusalRecord);
  });
  it('bwrap: execvp in a failed command exits 72 with no receipt and no state file', () => {
    const fixture = makeReviewFixture();
    const execution = runReviewJev(fixture, { argumentsList: REVIEW_PLAN_ARGUMENTS, environment: { [FAKE_POST_TURN_EVENTS_ENV]: formatJevCommand(bwrapFailure, { exitCode: FAILED_PROFILE_COMMAND_EXIT, status: FAILED_ITEM }) } });
    assert.equal(execution.status, PROFILE_REFUSED_EXIT, execution.stderr);
    assert.deepEqual(readReviewReceipts(fixture), []);
    assert.equal(existsSync(fixture.state), false);
  });
  it('the same strings in a successful command and in the final message leave the review and its receipt as today', () => {
    const fixture = makeReviewFixture();
    const execution = runReviewJev(fixture, { argumentsList: REVIEW_PLAN_ARGUMENTS, environment: {
      [FAKE_POST_TURN_EVENTS_ENV]: formatJevCommand(unrecognizedPathMessage + NEWLINE + bwrapFailure, { exitCode: SUCCESS, status: COMPLETED_ITEM }),
      [FAKE_FINAL_MESSAGE_ENV]: `${unrecognizedPathMessage} ${bwrapFailure}${NEWLINE}${SHIP_VERDICT}`,
    } });
    assertProfile(execution);
    assert.equal(readReviewReceipts(fixture).length, SINGLE_ENTRY);
    assert.equal(existsSync(fixture.state), false);
  });
  it('a schema attempt that carries the item exits 72 before the retry', () => {
    const execution = runReviewJev(makeReviewFixture(), { argumentsList: REVIEW_PLAN_ARGUMENTS, environment: { ...REVIEW_SCHEMA_ENV, [FAKE_SCHEMA_FAILURE_ENV]: FLAG_ENABLED, [FAKE_SCHEMA_PRE_TURN_EVENTS_ENV]: profileError } });
    assert.equal(execution.status, PROFILE_REFUSED_EXIT, execution.stderr);
    assert.equal(execution.runCount, NO_RETRY_ATTEMPT_COUNT, NO_RETRY_DIAGNOSTIC);
  });
  it('a retry that carries the item is scanned on its own trace and exits 72', () => {
    const execution = runReviewJev(makeReviewFixture(), { argumentsList: REVIEW_PLAN_ARGUMENTS, environment: { ...REVIEW_SCHEMA_ENV, [FAKE_SCHEMA_FAILURE_ENV]: FLAG_ENABLED, [FAKE_PLAIN_PRE_TURN_EVENTS_ENV]: profileError } });
    assert.equal(execution.status, PROFILE_REFUSED_EXIT, execution.stderr);
    assert.equal(execution.runCount, RETRY_ATTEMPT_COUNT);
  });
});

describe('the review half of S14: the banner and the receipt — spec:jev-every-run/S8', () => {
  it('a profile run names the two hosts before source=, timeout= last; the receipt keys unchanged', () => {
    const fixture = makeReviewFixture();
    const execution = runReviewJev(fixture, { argumentsList: REVIEW_PLAN_ARGUMENTS });
    assertProfile(execution);
    assert.equal(readPostureBanner(execution, { role: REVIEW_ROLE }), formatReviewBanner(JEV_HOST_LIST));
    const [receipt] = readReviewReceipts(fixture);
    assertReviewReceiptKeys(receipt, { plan: true });
  });
});

describe('the fence home links the real Codex skill root — spec:jev-every-run/S15', () => {
  it('a profile run: .agents/skills links to the real root when it exists, no link when it does not, and the review runs', () => {
    const fixture = makeReviewFixture();
    const linkedExecution = runReviewJev(fixture, { argumentsList: REVIEW_PLAN_ARGUMENTS });
    assertProfile(linkedExecution);
    assert.equal(linkedExecution.skillState, formatSkillLink(fixture));
    const rootlessExecution = runReviewJev(makeReviewFixture({ includeSkill: false }), { argumentsList: REVIEW_PLAN_ARGUMENTS });
    assertProfile(rootlessExecution);
    assert.equal(rootlessExecution.skillState, ABSENT_MARKER);
    assert.equal(rootlessExecution.prompt.includes(SKILLS_DIRECTORY), false);
  });
});

describe('the three fence directives — spec:jev-every-run/S16', () => {
  it('each directive admits the linked skill and names the two hosts on a profile run, and still forbids every write', () => {
    for (const { argumentsList, environment: environmentOverrides } of REVIEW_DIRECTIVES) {
      const [mode] = argumentsList;
      const execution = runReviewJev(makeReviewFixture(), { argumentsList, environment: environmentOverrides });
      assertProfile(execution);
      for (const text of [SKILLS_DIRECTORY, formatReviewHostFence(JEV_HOST_LIST), WRITE_PROHIBITION]) assert.ok(execution.prompt.includes(text), `${mode} ${text}`);
    }
  });
  it('a fallback run names no host, and no skill is admitted when no link is made', () => {
    const fixture = makeReviewFixture();
    const environment = { [FAKE_UNAME_ENV]: NON_LINUX_SYSTEM };
    const fallback = runReviewJev(fixture, { argumentsList: REVIEW_PLAN_ARGUMENTS, environment });
    assertFallback(fallback, { role: REVIEW_ROLE });
    assert.doesNotMatch(fallback.prompt, SHIPPED_HOST_DIAGNOSTIC);
    assert.equal(fallback.skillState, formatSkillLink(fixture));
    assert.ok(fallback.prompt.includes(SKILLS_DIRECTORY), FALLBACK_SKILL_DIAGNOSTIC);
    const rootlessExecution = runReviewJev(makeReviewFixture({ includeSkill: false }), { argumentsList: REVIEW_PLAN_ARGUMENTS, environment });
    assertFallback(rootlessExecution, { role: REVIEW_ROLE });
    assert.equal(rootlessExecution.skillState, ABSENT_MARKER);
    assert.doesNotMatch(rootlessExecution.prompt, SHIPPED_HOST_DIAGNOSTIC);
    assert.equal(rootlessExecution.prompt.includes(SKILLS_DIRECTORY), false);
  });
});

describe('injected facts through a symlink', () => {
  it('renders only the injected hosts in domains, banner and every fence directive and passes the listed variables', () => {
    const fixture = copyLinkedWrapper(makeReviewFixture(), { wrapper: reviewWrapperPath, transformFacts: injectJevFacts });
    for (const { argumentsList, environment: environmentOverrides } of REVIEW_DIRECTIVES) {
      const execution = runReviewJev(fixture, { argumentsList, environment: { ...JEV_KEYS, [BAR_API_KEY]: EMPTY, ...environmentOverrides } });
      assertInjectedJevFacts(execution, { role: REVIEW_ROLE });
      assert.ok(execution.prompt.includes(formatReviewHostFence(INJECTED_JEV_HOST_LIST)), execution.prompt);
    }
  });
});
