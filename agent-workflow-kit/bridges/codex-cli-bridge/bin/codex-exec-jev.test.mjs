import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  GIT, RECURSIVE, openSuiteScopes, NEWLINE,
  GIT_QUIET_FLAG,
} from './codex-fixtures-harness.test.mjs';
import { readWrapperSource, runPassthrough } from './codex-source-extract.test.mjs';
import {
  ADD_DIR_FLAG, IGNORE_RULES_FLAG, SKIP_GIT_REPO_CHECK_FLAG, MODEL_FLAG, ARGUMENT_SEPARATOR, COMPLETED_ITEM, FAILED_ITEM, HELP, JEV_MINIMUM_VERSION,
  NONCE_OPTION, NON_LINUX_SYSTEM, PLAN_MODE,
  PROBE_ENVIRONMENT, RESUME, RESUME_SUBCOMMAND, CODEX_EXEC_SUBCOMMAND, STANDARD_INPUT, HIGH_EFFORT, PRIVATE_DIRECTORY_MODE, PROBE_NONCE, TASK_FILE,
  TRANSPORT_FAILURE, WORKSPACE_WRITE_SANDBOX, PROBE_RELAXABLE, PROBE_NOTICE, SERVICE_FACTS_FILE,
  REVIEW_ROLE, EXEC_ROLE,
  REFUSED_EXIT,
  TEMPORARY_DIRECTORY_ENV, FAKE_UNAME_ENV, FAKE_VERSION_LINE_ENV, FAKE_PRE_TURN_EVENTS_ENV, FAKE_POST_TURN_EVENTS_ENV, FAKE_FINAL_MESSAGE_ENV,
  CONFIGURATION_FLAG, formatUnreachableJev, formatBelowMinimumCodexReason,
  MODEL_REASONING_EFFORT_KEY, CODEX_CLI_NAME, formatRepositoryFallbackReason,
} from './codex-wrapper-vocabulary.test.mjs';
import {
  EMPTY, BAR_API_KEY, TYPESAFE_API_KEY, EXEC_RECEIPT_KEYS, POSTURE_KEYS, probeContract, SUCCESS, SUCCESS_OUTCOME, TRACE_ITEM_IDENTIFIER, assertSuccess, codexManifest,
  createWrapperSuite, describeTemporaryFallback, execWrapperPath, formatItem, formatResumedSession,formatPostureBanner, readExecReceipt,
  readPostureBanner, resolveHostBinary, reviewWrapperPath, runFixtureGit, writeApprovedProbeTask,
  writeExecutable, SHELL_HEAD, GIT_DIRECTORY, FIXTURE_REPOSITORY_DIRECTORY,
  finalMessagePattern,
} from './codex-wrapper-harness.test.mjs';
import {
  bwrapFailure, JEV_HOST_LIST, JEV_KEYS, jevRefusalRecord, JEV_SPAWN_PHASES, JEV_STATE_FILE,
  PROFILE_REFUSED_EXIT, PROFILE_SANDBOX, FAILED_PROFILE_COMMAND_EXIT, assertJevProfile,
  copyLinkedWrapper, formatExecHostEscalation, formatJevCommand, formatNetworkDomains, injectJevFacts, readArgumentOverrides, readJevState, readRunKeys, runJev,
  FALLBACK_VERSION_LINE, fallbackVersionReason, injectedHostText, INJECTED_JEV_HOST_LIST,
  PROFILE_ERROR_ITEM, UPDATE_CODEX_DIAGNOSTIC, TEMPORARY_ROOT_DIRECTORY, ROOT_PERMISSION, READ_PERMISSION, profileRefusalBannerPrefix, alternateProfileRefusal,
  assertFallback, assertInjectedJevFacts, assertJevKeyInputs, assertNoShippedJevHosts, clearedKeyReport, formatUnrecognizedFilesystemPath, NEWER_CODEX_VERSION, NON_LINUX_REASON, jevApiKeyInputs, jevKeyReport,
  DEFAULT_PERMISSIONS_KEY, JEV_FILESYSTEM_KEY, JEV_NETWORK_DOMAINS_KEY, JEV_NETWORK_ENABLED_KEY, isProfileKey, readOverrideKey, PROFILE_REFUSAL_STATE_DIAGNOSTIC, PASSED_VARIABLE_PREFIX, RUN_HOST_PREFIX, SHIPPED_HOST_DIAGNOSTIC,
  BWRAP_EXEC_FAILURE_PREFIX,
} from './codex-jev-harness.test.mjs';

const { repositoryScope, temporaryDirectory, profileSkip } = await openSuiteScopes('codex-exec-jev');
const { makeSandbox } = createWrapperSuite();
const JEV_RESUME_SESSION = 'sess-1';
const RESUME_ARGUMENT_COUNT = 3;
const SLASH_TEMPORARY_PERMISSION = ':slash_tmp';
const TEMPORARY_DIRECTORY_PERMISSION = ':tmpdir';
const WORKSPACE_ROOTS_PERMISSION = ':workspace_roots';
const CURRENT_DIRECTORY = '.';
const WRITE_PERMISSION = 'write';
const EXEC_FILESYSTEM = {
  [ROOT_PERMISSION]: READ_PERMISSION,
  [TEMPORARY_DIRECTORY_PERMISSION]: WRITE_PERMISSION,
  [SLASH_TEMPORARY_PERMISSION]: WRITE_PERMISSION,
  [WORKSPACE_ROOTS_PERMISSION]: { [CURRENT_DIRECTORY]: WRITE_PERMISSION },
};
const NETWORK_OFF_HELP = /network off/;
const makeExecFixture = (directory = temporaryDirectory) => {
  const fixture = makeSandbox({ directory, isolatedHome: true });
  writeFileSync(join(fixture.repository, TASK_FILE), probeContract);
  return { ...fixture, state: join(fixture.home, JEV_STATE_FILE) };
};
const approveFixtureTask = (fixture) => {
  writeApprovedProbeTask(fixture);
  return fixture;
};
const runExecJev = (fixture, { argumentsList, environment: environmentOverrides, workingDirectory }) => runJev(fixture, { argumentsList, environment: { [TEMPORARY_DIRECTORY_ENV]: temporaryDirectory, ...environmentOverrides }, workingDirectory });
const assertProfile = (execution) => assertJevProfile(execution, EXEC_FILESYSTEM);
const POST_RELEASE_CODEX_VERSION = '1.0.0';
const PRERELEASE_SUFFIX = '-alpha.1';
const PASSED_BAR_KEY = 'bar';

const PREFIX_TEMPORARY_DIRECTORY = 'pfx';
const LINKED_WORKTREE_DIRECTORY = 'wt';
const GIT_WORKTREE_SUBCOMMAND = 'worktree';
const GIT_ADD_SUBCOMMAND = 'add';
const formatMissingRunHostReason = (file) => 'no run host in ' + file;
const injectedNetworkHelpText = `network where the profile runs (the reachable host list is ${injectedHostText}) and off elsewhere`;

const formatFallbackBanner = (reason) => formatPostureBanner({ role: EXEC_ROLE, sandbox: WORKSPACE_WRITE_SANDBOX, jev: formatUnreachableJev(reason) });
const unrecognizedPathMessage = formatUnrecognizedFilesystemPath(SLASH_TEMPORARY_PERMISSION);
const FILE_PERMISSION_MASK = 0o777;
const PREFIX_REPOSITORY_DIRECTORY = 'pfx-repo';
const MAIN_WORKTREE_DIRECTORY = 'main';
const EXEC_PROFILE_DIGEST = 'f693ef134a9c6d5b41042b91260726d4179d99ccadc149270f1ddba09cdc99e8';
const REVIEW_PROFILE_DIGEST = 'c68a3f5f7be241f7cecf5328a3541063e1f25365f216798aff42b719164f9159';
const pathErrorItem = formatItem({ id: TRACE_ITEM_IDENTIFIER, type: PROFILE_ERROR_ITEM, message: unrecognizedPathMessage });
const permissionsErrorItem = formatItem({ id: TRACE_ITEM_IDENTIFIER, type: PROFILE_ERROR_ITEM, message: 'Permissions profile `jev` does not define any recognized filesystem entries for this version of Codex. Filesystem access will remain restricted.' });
const unrelatedErrorItem = formatItem({ id: TRACE_ITEM_IDENTIFIER, type: PROFILE_ERROR_ITEM, message: 'Unknown configuration key `permissions.jev.network.mode`.' });
const readFixtureReceipt = ({ repository }) => readExecReceipt(join(repository, GIT_DIRECTORY), PROBE_NONCE);
const FRESH_NETWORK_PREFIX = '5. Do NOT commit. Network: ';
const RESUME_NETWORK_PREFIX = 'Network, as of this run (it replaces any earlier statement): ';
const FRESH_FALLBACK_ESCALATION = 'escalation (network access, writes outside the repo';
const FALLBACK_NETWORK_ESCALATION = 'network access is an escalation: STOP and report.';
describe('the key rule on codex-exec — spec:jev-every-run/S1', () => {
  it('a fresh run hands codex only TYPESAFE_API_KEY of the keys, and the login, version and catalog spawns see the same env', () => {
    const execution = runExecJev(makeExecFixture(), { argumentsList: [STANDARD_INPUT], environment: JEV_KEYS });
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.deepEqual([...new Set(execution.spawns.map(([kind]) => kind))].sort(), JEV_SPAWN_PHASES, execution.log);
    for (const [kind, keyReport] of execution.spawns) assert.equal(keyReport, jevKeyReport, `${kind} spawn`);
  });
});
describe('a resumed run — spec:jev-every-run/S2', () => {
  it('keeps the key rule and carries the profile overrides with no sandbox_mode', { skip: profileSkip }, () => {
    const execution = runExecJev(makeExecFixture(repositoryScope), { argumentsList: [RESUME, JEV_RESUME_SESSION, STANDARD_INPUT], environment: JEV_KEYS });
    assertProfile(execution);
    assert.deepEqual(execution.capturedArguments.slice(0, RESUME_ARGUMENT_COUNT), [CODEX_EXEC_SUBCOMMAND, RESUME_SUBCOMMAND, JEV_RESUME_SESSION]);
    for (const [kind, keyReport] of execution.spawns) assert.equal(keyReport, jevKeyReport, `${kind} spawn`);
  });
});
describe('an empty key and an unset key — spec:jev-every-run/S5', () => {
  it('an empty TYPESAFE_API_KEY reaches codex empty, an unset one stays unset, and the argv is the same with the key set', { skip: profileSkip }, () => {
    const executions = jevApiKeyInputs.map((apiKey) => runExecJev(makeExecFixture(repositoryScope), { argumentsList: [STANDARD_INPUT], environment: { [TYPESAFE_API_KEY]: apiKey } }));
    assertJevKeyInputs(executions);
    assertProfile(executions[0]);
  });
});
describe('the exec profile on Linux from codex-cli 0.160.0 — spec:jev-every-run/S7', () => {
  for (const version of [NEWER_CODEX_VERSION, POST_RELEASE_CODEX_VERSION]) {
    it(`codex-cli ${version}: the exec profile exactly, neither --sandbox nor sandbox_mode`, { skip: profileSkip }, () => {
      assertProfile(runExecJev(makeExecFixture(repositoryScope), { argumentsList: [STANDARD_INPUT], environment: { [FAKE_VERSION_LINE_ENV]: `${CODEX_CLI_NAME} ${version}` } }));
    });
  }
});
describe('the fallback by OS and by temp root — spec:jev-every-run/S9', () => {
  it('a uname other than Linux runs today\'s flags with the key passed and names the reason', () => {
    const execution = runExecJev(makeExecFixture(), { argumentsList: [STANDARD_INPUT], environment: { ...JEV_KEYS, [FAKE_UNAME_ENV]: NON_LINUX_SYSTEM } });
    assertFallback(execution);
    assert.equal(readRunKeys(execution), jevKeyReport);
    assert.equal(readPostureBanner(execution), formatFallbackBanner(NON_LINUX_REASON));
  });
  it('a repository root under the realpath of TMPDIR falls back; a sibling sharing its name prefix does not', { skip: profileSkip }, () => {
    const fixture = makeExecFixture(repositoryScope);
    const root = join(fixture.root, PREFIX_TEMPORARY_DIRECTORY);
    cpSync(fixture.repository, join(root, FIXTURE_REPOSITORY_DIRECTORY), RECURSIVE);
    const temporaryRepositoryExecution = runExecJev(fixture, { argumentsList: [STANDARD_INPUT], environment: { ...JEV_KEYS, [TEMPORARY_DIRECTORY_ENV]: root }, workingDirectory: join(root, FIXTURE_REPOSITORY_DIRECTORY) });
    assertFallback(temporaryRepositoryExecution);
    assert.equal(readRunKeys(temporaryRepositoryExecution), jevKeyReport);
    assert.equal(readPostureBanner(temporaryRepositoryExecution), formatFallbackBanner(formatRepositoryFallbackReason(realpathSync(root))));
    cpSync(fixture.repository, join(fixture.root, PREFIX_REPOSITORY_DIRECTORY), RECURSIVE);
    assertProfile(runExecJev(fixture, { argumentsList: [STANDARD_INPUT], environment: { [TEMPORARY_DIRECTORY_ENV]: root }, workingDirectory: join(fixture.root, PREFIX_REPOSITORY_DIRECTORY) }));
  });
  it('a worktree whose git common dir is under TMPDIR falls back', { skip: profileSkip }, () => {
    const fixture = makeExecFixture(repositoryScope);
    const root = join(fixture.root, TEMPORARY_ROOT_DIRECTORY);
    cpSync(fixture.repository, join(root, MAIN_WORKTREE_DIRECTORY), RECURSIVE);
    runFixtureGit({ ...fixture, repository: join(root, MAIN_WORKTREE_DIRECTORY) }, [GIT_WORKTREE_SUBCOMMAND, GIT_ADD_SUBCOMMAND, GIT_QUIET_FLAG, join(fixture.root, LINKED_WORKTREE_DIRECTORY)]);
    writeFileSync(join(fixture.root, LINKED_WORKTREE_DIRECTORY, TASK_FILE), probeContract);
    const execution = runExecJev(fixture, { argumentsList: [STANDARD_INPUT], environment: { [TEMPORARY_DIRECTORY_ENV]: root }, workingDirectory: join(fixture.root, LINKED_WORKTREE_DIRECTORY) });
    assertFallback(execution);
    assert.equal(readPostureBanner(execution), formatFallbackBanner(formatRepositoryFallbackReason(realpathSync(root))));
    // A git older than 2.31 echoes an unknown --path-format=… as its own line before the answer.
    const gitExecutable = resolveHostBinary(GIT);
    writeExecutable(join(fixture.binaryDirectory, GIT), [SHELL_HEAD, 'arguments=()', 'for argument in "$@"; do',
      '  if [[ "$argument" == --path-format=* ]]; then echo "$argument"; else arguments+=("$argument"); fi',
      'done', `exec ${gitExecutable} "\${arguments[@]}"`, EMPTY].join(NEWLINE));
    const legacyGitExecution = runExecJev(fixture, { argumentsList: [STANDARD_INPUT], environment: { [TEMPORARY_DIRECTORY_ENV]: root }, workingDirectory: join(fixture.root, LINKED_WORKTREE_DIRECTORY) });
    assertFallback(legacyGitExecution);
    assert.equal(readPostureBanner(legacyGitExecution), formatFallbackBanner(formatRepositoryFallbackReason(realpathSync(root))));
  });
  it('a repository under /tmp falls back naming /tmp', () => {
    const fixture = makeExecFixture();
    const { bannerRoot, environment } = describeTemporaryFallback(fixture, temporaryDirectory);
    const execution = runExecJev(fixture, { argumentsList: [STANDARD_INPUT], environment });
    assertFallback(execution);
    assert.equal(readPostureBanner(execution, { unique: true }), formatFallbackBanner(formatRepositoryFallbackReason(bannerRoot)));
  });
});
describe('the fallback by version and by the refused record — spec:jev-every-run/S10', () => {
  const prereleaseVersion = JEV_MINIMUM_VERSION + PRERELEASE_SUFFIX;
  const versionFallbackRows = [
    [FALLBACK_VERSION_LINE, fallbackVersionReason],
    [`${CODEX_CLI_NAME} ${prereleaseVersion}`, formatBelowMinimumCodexReason(prereleaseVersion)],
    [CODEX_CLI_NAME, 'codex version unreadable'],
  ];
  for (const [versionLine, reason] of versionFallbackRows) {
    it(`a version line '${versionLine}' runs today's flags with the key passed: ${reason}`, () => {
      const execution = runExecJev(makeExecFixture(), { argumentsList: [STANDARD_INPUT], environment: { ...JEV_KEYS, [FAKE_VERSION_LINE_ENV]: versionLine } });
      assertFallback(execution);
      assert.equal(readRunKeys(execution), jevKeyReport);
      assert.equal(readPostureBanner(execution), formatFallbackBanner(reason));
      assert.equal(execution.capturedArguments[execution.capturedArguments.indexOf(MODEL_FLAG) + 1], codexManifest.posture.model);
      assert.equal(readArgumentOverrides(execution.capturedArguments)[MODEL_REASONING_EFFORT_KEY], HIGH_EFFORT);
    });
  }
  it('a listed version with this run\'s digest falls back naming the file; another digest or another version runs the profile', { skip: profileSkip }, () => {
    const fixture = makeExecFixture(repositoryScope);
    assert.equal(runExecJev(fixture, { argumentsList: [STANDARD_INPUT], environment: { [FAKE_PRE_TURN_EVENTS_ENV]: pathErrorItem } }).status, PROFILE_REFUSED_EXIT);
    const [refusalRecord] = readJevState(fixture);
    assert.match(refusalRecord ?? EMPTY, jevRefusalRecord);
    const refused = runExecJev(fixture, { argumentsList: [STANDARD_INPUT], environment: JEV_KEYS });
    assertFallback(refused);
    assert.equal(readRunKeys(refused), jevKeyReport);
    assert.ok(readPostureBanner(refused).includes(profileRefusalBannerPrefix), readPostureBanner(refused));
    assert.ok(readPostureBanner(refused).includes(fixture.state), PROFILE_REFUSAL_STATE_DIAGNOSTIC);
    for (const alternateRefusalRecord of [alternateProfileRefusal, `${NEWER_CODEX_VERSION} ${refusalRecord.split(' ')[1]}`]) {
      writeFileSync(fixture.state, `${alternateRefusalRecord}\n`);
      assertProfile(runExecJev(fixture, { argumentsList: [STANDARD_INPUT] }));
    }
  });
});
describe('the profile error item before the turn — spec:jev-every-run/S11', () => {
  for (const [label, errorItem] of [['the P13 shape', pathErrorItem], ['the P1 shape', permissionsErrorItem]]) {
    it(`${label}, printed twice before turn.started: exit 72, one entry appended, a transport-failure receipt`, { skip: profileSkip }, () => {
      const fixture = approveFixtureTask(makeExecFixture(repositoryScope));
      const execution = runExecJev(fixture, { argumentsList: [NONCE_OPTION, PROBE_NONCE, TASK_FILE], environment: { [FAKE_PRE_TURN_EVENTS_ENV]: `${errorItem}\n${errorItem}` } });
      assert.equal(execution.status, PROFILE_REFUSED_EXIT, execution.stderr);
      assert.ok(execution.stderr.includes(JSON.parse(errorItem).item.message), 'the matched message is printed');
      assert.doesNotMatch(execution.stderr, UPDATE_CODEX_DIAGNOSTIC);
      assert.doesNotMatch(execution.stdout, finalMessagePattern, 'no final message is printed');
      assert.equal(readJevState(fixture).length, 1);
      assert.match(readJevState(fixture)[0], jevRefusalRecord);
      assert.equal(statSync(dirname(fixture.state)).mode & FILE_PERMISSION_MASK, PRIVATE_DIRECTORY_MODE);
      assert.equal(readFixtureReceipt(fixture).outcome, TRANSPORT_FAILURE);
    });
  }
  for (const [label, environmentOverrides] of [['after turn.started', { [FAKE_POST_TURN_EVENTS_ENV]: pathErrorItem }], ['in another shape', { [FAKE_PRE_TURN_EVENTS_ENV]: unrelatedErrorItem }]]) {
    it(`${label}: the run ends as today and nothing is appended`, { skip: profileSkip }, () => {
      const fixture = makeExecFixture(repositoryScope);
      const execution = runExecJev(fixture, { argumentsList: [STANDARD_INPUT], environment: environmentOverrides });
      assertProfile(execution);
      assert.equal(existsSync(fixture.state), false);
    });
  }
  it('a failed write warns once naming the path and still exits 72 with its receipt', { skip: profileSkip }, () => {
    const fixture = approveFixtureTask(makeExecFixture(repositoryScope));
    mkdirSync(dirname(dirname(fixture.state)), RECURSIVE);
    const stateBlockerText = 'a file where the state directory belongs\n';
    writeFileSync(dirname(fixture.state), stateBlockerText);
    const execution = runExecJev(fixture, { argumentsList: [NONCE_OPTION, PROBE_NONCE, TASK_FILE], environment: { [FAKE_PRE_TURN_EVENTS_ENV]: pathErrorItem } });
    assert.equal(execution.status, PROFILE_REFUSED_EXIT, execution.stderr);
    assert.equal(execution.stderr.split(NEWLINE).filter((stderrLine) => stderrLine.includes(fixture.state)).length, 1, execution.stderr);
    assert.equal(readFixtureReceipt(fixture).outcome, TRANSPORT_FAILURE);
  });
});
describe('bwrap: execvp in a failed command — spec:jev-every-run/S12', () => {
  it('exits 72 without touching the state file', { skip: profileSkip }, () => {
    const fixture = approveFixtureTask(makeExecFixture(repositoryScope));
    const execution = runExecJev(fixture, { argumentsList: [NONCE_OPTION, PROBE_NONCE, TASK_FILE], environment: { [FAKE_POST_TURN_EVENTS_ENV]: formatJevCommand(bwrapFailure, { exitCode: FAILED_PROFILE_COMMAND_EXIT, status: FAILED_ITEM }) } });
    assert.equal(execution.status, PROFILE_REFUSED_EXIT, execution.stderr);
    assert.ok(execution.stderr.includes(BWRAP_EXEC_FAILURE_PREFIX), execution.stderr);
    assert.equal(existsSync(fixture.state), false);
    assert.equal(readFixtureReceipt(fixture).outcome, TRANSPORT_FAILURE);
  });
});
describe('the same strings where they never fire — spec:jev-every-run/S13', () => {
  it('inside a successful command\'s output and in the final message: exit 0, a success receipt, no state file', { skip: profileSkip }, () => {
    const fixture = approveFixtureTask(makeExecFixture(repositoryScope));
    const execution = runExecJev(fixture, { argumentsList: [NONCE_OPTION, PROBE_NONCE, TASK_FILE], environment: { [FAKE_POST_TURN_EVENTS_ENV]: formatJevCommand(`${unrecognizedPathMessage}\n${bwrapFailure}`, { exitCode: SUCCESS, status: COMPLETED_ITEM }),
      [FAKE_FINAL_MESSAGE_ENV]: `${unrecognizedPathMessage} ${bwrapFailure}` } });
    assertProfile(execution);
    assert.ok(execution.stdout.includes(unrecognizedPathMessage));
    assert.equal(readFixtureReceipt(fixture).outcome, SUCCESS_OUTCOME);
    assert.equal(existsSync(fixture.state), false);
  });
});
describe('the exec banner and the receipt — spec:jev-every-run/S14', () => {
  it('a profile run reads sandbox=jev-profile and the two hosts before source=, the receipt keys unchanged', { skip: profileSkip }, () => {
    const fixture = approveFixtureTask(makeExecFixture(repositoryScope));
    const execution = runExecJev(fixture, { argumentsList: [NONCE_OPTION, PROBE_NONCE, TASK_FILE] });
    assertProfile(execution);
    assert.equal(readPostureBanner(execution), formatPostureBanner({ role: EXEC_ROLE, sandbox: PROFILE_SANDBOX, jev: JEV_HOST_LIST }));
    assert.deepEqual(Object.keys(readFixtureReceipt(fixture)), EXEC_RECEIPT_KEYS);
    assert.deepEqual(Object.keys(readFixtureReceipt(fixture).posture), POSTURE_KEYS);
  });
});
describe('the execution directive and the resume reminder — spec:jev-every-run/S17', () => {
  const hostEscalation = formatExecHostEscalation(JEV_HOST_LIST);
  it('a fresh profile run names the two hosts and the other-host escalation; a fallback run keeps network access whole', { skip: profileSkip }, () => {
    const profile = runExecJev(makeExecFixture(repositoryScope), { argumentsList: [STANDARD_INPUT] });
    assertProfile(profile);
    assert.ok(profile.prompt.includes(FRESH_NETWORK_PREFIX + hostEscalation), profile.prompt);
    const fallback = runExecJev(makeExecFixture(), { argumentsList: [STANDARD_INPUT], environment: { [FAKE_UNAME_ENV]: NON_LINUX_SYSTEM } });
    assertFallback(fallback);
    assert.ok(fallback.prompt.includes(FRESH_FALLBACK_ESCALATION), fallback.prompt);
    assert.doesNotMatch(fallback.prompt, SHIPPED_HOST_DIAGNOSTIC);
  });
  it('a resume states its current posture: the hosts on a profile run, network access on the next run of the same session that falls back', { skip: profileSkip }, () => {
    const fixture = makeExecFixture(repositoryScope);
    const profile = runExecJev(fixture, { argumentsList: [RESUME, JEV_RESUME_SESSION, STANDARD_INPUT] });
    assertProfile(profile);
    assert.ok(profile.prompt.includes(RESUME_NETWORK_PREFIX + hostEscalation), profile.prompt);
    const fallback = runExecJev(fixture, { argumentsList: [RESUME, JEV_RESUME_SESSION, STANDARD_INPUT], environment: { [FAKE_UNAME_ENV]: NON_LINUX_SYSTEM } });
    assertFallback(fallback);
    assert.ok(fallback.prompt.includes(RESUME_NETWORK_PREFIX + FALLBACK_NETWORK_ESCALATION), fallback.prompt);
    assert.doesNotMatch(fallback.prompt, SHIPPED_HOST_DIAGNOSTIC);
  });
});
describe('injected facts through a symlink — spec:jev-every-run/S26', () => {
  it('renders only the injected hosts and passes exactly the listed variables, including empty values', { skip: profileSkip }, () => {
    const fixture = copyLinkedWrapper(makeExecFixture(repositoryScope), { wrapper: execWrapperPath, transformFacts: injectJevFacts });
    const environment = { ...JEV_KEYS, [BAR_API_KEY]: EMPTY };
    const freshExecution = runExecJev(fixture, { argumentsList: [STANDARD_INPUT], environment });
    const resumedExecution = runExecJev(fixture, { argumentsList: [RESUME, JEV_RESUME_SESSION, STANDARD_INPUT], environment });
    const helpExecution = runExecJev(fixture, { argumentsList: [HELP], environment });
    assertInjectedJevFacts(freshExecution, { role: EXEC_ROLE });
    assertInjectedJevFacts(resumedExecution, { role: EXEC_ROLE, session: formatResumedSession(JEV_RESUME_SESSION) });
    assertSuccess(helpExecution);
    assertNoShippedJevHosts(helpExecution);
    const hostEscalation = formatExecHostEscalation(INJECTED_JEV_HOST_LIST);
    assert.ok(freshExecution.prompt.includes(FRESH_NETWORK_PREFIX + hostEscalation), freshExecution.prompt);
    assert.ok(resumedExecution.prompt.includes(RESUME_NETWORK_PREFIX + hostEscalation), resumedExecution.prompt);
    assert.ok(helpExecution.stdout.includes(injectedNetworkHelpText), helpExecution.stdout);
  });
  it('an empty passed-variable list unsets every billing key and OPENAI_BASE_URL', () => {
    const execution = runExecJev(copyLinkedWrapper(makeExecFixture(), { wrapper: execWrapperPath, transformFacts: (lines) => lines.filter((factLine) => !factLine.startsWith(PASSED_VARIABLE_PREFIX)) }), { argumentsList: [STANDARD_INPUT], environment: { ...JEV_KEYS, [BAR_API_KEY]: PASSED_BAR_KEY } });
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.ok(execution.spawns.length > 0, execution.log);
    for (const [kind, keyReport] of execution.spawns) assert.equal(keyReport, clearedKeyReport, kind);
  });
});
describe('run hosts choose posture and preserve the shipped profile — spec:jev-every-run/S27', () => {
  it('no RUN_HOST takes fallback before the OS reason and makes help say network off', () => {
    const fixture = copyLinkedWrapper(makeExecFixture(), { wrapper: execWrapperPath, transformFacts: (lines) => lines.filter((factLine) => !factLine.startsWith(RUN_HOST_PREFIX)) });
    for (const environment of [{}, { [FAKE_UNAME_ENV]: NON_LINUX_SYSTEM }]) {
      const execution = runExecJev(fixture, { argumentsList: [STANDARD_INPUT], environment });
      assertFallback(execution);
      assert.equal(readPostureBanner(execution), formatFallbackBanner(formatMissingRunHostReason(SERVICE_FACTS_FILE)));
    }
    const help = runExecJev(fixture, { argumentsList: [HELP] });
    assert.equal(help.status, SUCCESS, help.stderr);
    assert.match(help.stdout.split(NEWLINE)[0], NETWORK_OFF_HELP);
  });
  it('characterize-first: both shipped profiles retain the exact overrides and recorded refusal digest', { skip: profileSkip }, () => {
    const commonOverrides = [
      DEFAULT_PERMISSIONS_KEY + '=jev',
      JEV_NETWORK_ENABLED_KEY + '=true',
      JEV_NETWORK_DOMAINS_KEY + '=' + formatNetworkDomains(JEV_HOST_LIST),
    ];
    const shippedProfileRows = [
      { role: EXEC_ROLE, argumentsList: [STANDARD_INPUT], digest: EXEC_PROFILE_DIGEST,
        filesystem: JEV_FILESYSTEM_KEY + '={":root"="read",":tmpdir"="write",":slash_tmp"="write",":workspace_roots"={"."="write"}}' },
      { role: REVIEW_ROLE, argumentsList: [PLAN_MODE, TASK_FILE], digest: REVIEW_PROFILE_DIGEST,
        filesystem: JEV_FILESYSTEM_KEY + '={":root"="read"}' },
    ];
    for (const { role, argumentsList, filesystem, digest } of shippedProfileRows) {
      const fixture = makeExecFixture(repositoryScope);
      const execution = runJev(fixture, { argumentsList, environment: { [TEMPORARY_DIRECTORY_ENV]: temporaryDirectory, [FAKE_PRE_TURN_EVENTS_ENV]: pathErrorItem }, role });
      assert.equal(execution.status, PROFILE_REFUSED_EXIT, execution.stderr);
      assert.deepEqual(execution.capturedArguments.flatMap((argument, index) => execution.capturedArguments[index - 1] === CONFIGURATION_FLAG && isProfileKey(readOverrideKey(argument)) ? [CONFIGURATION_FLAG, argument] : []), [...commonOverrides, filesystem].flatMap((argument) => [CONFIGURATION_FLAG, argument]));
      assert.deepEqual(readJevState(fixture), [`${JEV_MINIMUM_VERSION} ${digest}`]);
    }
  });
});

describe('the probe passthrough under the profile — spec:jev-every-run/S18', () => {
  const flags = PROBE_RELAXABLE.filter(([flag]) => flag !== SKIP_GIT_REPO_CHECK_FLAG && flag !== IGNORE_RULES_FLAG);
  const execWrapperSource = readWrapperSource(execWrapperPath);
  for (const [passthroughFlag, flagOperand] of flags) {
    it('CODEX_PROBE=1 admits ' + passthroughFlag + ' in the fallback passthrough', () => {
      const admitted = runPassthrough(execWrapperSource, { argumentsList: [passthroughFlag, flagOperand], environment: PROBE_ENVIRONMENT });
      assert.equal(admitted.status, SUCCESS, admitted.stderr);
      assert.equal(admitted.stderr, EMPTY);
    });
    it('CODEX_PROBE=1 refuses ' + passthroughFlag + ' pre-spend under the profile', { skip: profileSkip }, () => {
      const refused = runExecJev(makeExecFixture(repositoryScope), { argumentsList: [STANDARD_INPUT, ARGUMENT_SEPARATOR, passthroughFlag, flagOperand], environment: PROBE_ENVIRONMENT });
      assert.equal(refused.status, REFUSED_EXIT, refused.stderr);
      assert.equal(refused.runCount, 0, 'no run is spent');
    });
  }
  it(`a fallback probe warns and forwards the admitted ${ADD_DIR_FLAG} and its exact value to codex`, () => {
    const passthroughArguments = flags.find(([flag]) => flag === ADD_DIR_FLAG);
    assert.ok(passthroughArguments, `the fixture supplies ${ADD_DIR_FLAG} and its operand`);
    const admitted = runExecJev(makeExecFixture(), { argumentsList: [STANDARD_INPUT, ARGUMENT_SEPARATOR, ...passthroughArguments], environment: { ...PROBE_ENVIRONMENT, [FAKE_UNAME_ENV]: NON_LINUX_SYSTEM } });
    assertFallback(admitted);
    assert.match(admitted.stderr, PROBE_NOTICE);
    const addDirectoryIndex = admitted.capturedArguments.indexOf(ADD_DIR_FLAG);
    assert.ok(addDirectoryIndex >= 0, `the capture includes ${ADD_DIR_FLAG}`);
    assert.deepEqual(admitted.capturedArguments.slice(addDirectoryIndex, addDirectoryIndex + passthroughArguments.length), passthroughArguments);
  });
  it(`exactly these five: ${IGNORE_RULES_FLAG} stays admitted under the profile`, { skip: profileSkip }, () => {
    const execution = runExecJev(makeExecFixture(repositoryScope), { argumentsList: [STANDARD_INPUT, ARGUMENT_SEPARATOR, IGNORE_RULES_FLAG], environment: PROBE_ENVIRONMENT });
    assertProfile(execution);
    assert.ok(execution.capturedArguments.includes(IGNORE_RULES_FLAG));
  });
});
