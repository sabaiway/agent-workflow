import assert from 'node:assert/strict';
import { cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { ENCODING, RECURSIVE, NEWLINE } from './codex-fixtures-harness.test.mjs';
import {
  CAPABILITY_FILE, FALLBACK_CODEX_VERSION, JEV_MINIMUM_VERSION, NON_LINUX_SYSTEM, REVIEW_ROLE, EXEC_ROLE,
  NETWORK_ACCESS_KEY, NETWORK_ACCESS_OFF, SERVICE_FACTS_FILE, WORKSPACE_WRITE_SANDBOX,
  BINARY_DIRECTORY, CONFIGURATION_FLAG, SANDBOX_FLAG, READ_ONLY_SANDBOX,
  ERROR_LABEL, JEV_PREFIX, formatUnreachableJev, formatBelowMinimumCodexReason,
  CODEX_FAKE_SKILLS_ENV, OUTPUT_FLAG, SANDBOX_MODE_KEY,
  CODEX, CODEX_CLI_NAME,
  NODE_MODULES_DIRECTORY,
  RESUME_SUBCOMMAND,
} from './codex-wrapper-vocabulary.test.mjs';
import {
  EMPTY, SUCCESS, escapeRegex, formatCommandItem, readOptionalFile, runExec, runReview, REMOVE_FILE, BASH,
  BILLING_KEYS, KEY_LABELS, KEY_UNSET, TYPESAFE_API_KEY, CODEX_API_KEY,
  CATALOG_PHASE, LOGIN_PHASE, RUN_PHASE, VERSION_PHASE, SHA256_HEX_LENGTH, SHA256_HEX_BODY, assertSuccess, bridgeRoot, formatPostureBanner, readPostureBanner,
} from './codex-wrapper-harness.test.mjs';

const PROFILE_REFUSED_EXIT = 72;
const FAILED_PROFILE_COMMAND_EXIT = 1;
const NEWER_CODEX_VERSION = '0.161.0';
const UPDATE_CODEX_DIAGNOSTIC = /update codex/i;
const TEMPORARY_ROOT_DIRECTORY = 'tmproot';
const ROOT_PERMISSION = ':root';
const READ_PERMISSION = 'read';
const profileRefusalBannerPrefix = JEV_PREFIX.trimStart() + formatUnreachableJev(`profile not recognized by ${CODEX} ${JEV_MINIMUM_VERSION}`).slice(0, -1);
const ALTERNATE_DIGEST_CHARACTER = 'a';
const alternateProfileRefusal = `${JEV_MINIMUM_VERSION} ${ALTERNATE_DIGEST_CHARACTER.repeat(SHA256_HEX_LENGTH)}`;
const JEV_HOST_LIST = 'api.typesafe.ai,docs.typesafe.ai';
const HOST_SEPARATOR = ',';
const NETWORK_ALLOW = 'allow';
const JEV_SPAWN_PHASES = [CATALOG_PHASE, LOGIN_PHASE, RUN_PHASE, VERSION_PHASE];
const NON_LINUX_REASON = 'not linux (' + NON_LINUX_SYSTEM + ')';
const FALLBACK_VERSION_LINE = CODEX_CLI_NAME + ' ' + FALLBACK_CODEX_VERSION;
const fallbackVersionReason = formatBelowMinimumCodexReason(FALLBACK_CODEX_VERSION);
const jevRefusalRecord = new RegExp(`^${escapeRegex(JEV_MINIMUM_VERSION)} ${SHA256_HEX_BODY}$`);
const formatJevCommand = (output, { exitCode, status }) => formatCommandItem({ command: BASH + ' -lc ls', output, exitCode, status });

const LINKED_BRIDGE_DIRECTORY = 'bridge';
const LINKED_WRAPPER_FILE = 'linked-wrapper';
const JEV_SKILLS_FILE = 'jev-skills';
const MODEL_REPORT_SCRIPT = 'codex-model-report.sh';

const copyLinkedWrapper = (fixture, { wrapper, transformFacts }) => {
  const directory = join(fixture.root, LINKED_BRIDGE_DIRECTORY);
  const binaryDirectory = join(directory, BINARY_DIRECTORY);
  const sourceFacts = readFileSync(join(bridgeRoot, SERVICE_FACTS_FILE), ENCODING).trimEnd().split(NEWLINE);
  mkdirSync(binaryDirectory, RECURSIVE);
  cpSync(wrapper, join(binaryDirectory, basename(wrapper)));
  cpSync(join(bridgeRoot, BINARY_DIRECTORY, MODEL_REPORT_SCRIPT), join(binaryDirectory, MODEL_REPORT_SCRIPT));
  cpSync(join(bridgeRoot, CAPABILITY_FILE), join(directory, CAPABILITY_FILE));
  writeFileSync(join(directory, SERVICE_FACTS_FILE), [...transformFacts(sourceFacts), EMPTY].join(NEWLINE));
  const link = join(binaryDirectory, LINKED_WRAPPER_FILE);
  symlinkSync(basename(wrapper), link);
  return { ...fixture, wrapper: link };
};

const OVERRIDE_SEPARATOR = '=';
const readOverrideKey = (argument) => argument.split(OVERRIDE_SEPARATOR, 1)[0];
const splitOverride = (argument) => {
  const separatorIndex = argument.indexOf(OVERRIDE_SEPARATOR);
  if (separatorIndex < 0) throw new Error(`a ${CONFIGURATION_FLAG} operand has no ${OVERRIDE_SEPARATOR}: ${argument}`);
  return [argument.slice(0, separatorIndex), argument.slice(separatorIndex + 1)];
};
const readArgumentOverrides = (argumentsList) => Object.fromEntries(argumentsList.flatMap((argument, index) => (argumentsList[index - 1] === CONFIGURATION_FLAG
  ? [splitOverride(argument)] : [])));
const readInlineTable = (text) => {
  const parseCursor = { at: 0 };
  const consumeToken = (pattern) => {
    const match = pattern.exec(text.slice(parseCursor.at));
    assert.ok(match, `an inline table: ${text}`);
    parseCursor.at += match[0].length;
    return match;
  };
  const readValue = () => {
    if (consumeToken(/^\s*(\{?)/)[1] === EMPTY) return consumeToken(/^"([^"]*)"|^([\w.:-]+)/).slice(1).find((tokenPart) => tokenPart !== undefined);
    const table = {};
    while (consumeToken(/^\s*(\}?)/)[1] === EMPTY) {
      const permissionKey = readValue();
      consumeToken(/^\s*=/);
      table[permissionKey] = readValue();
      consumeToken(/^\s*,?/);
    }
    return table;
  };
  const parsedPermissions = readValue();
  assert.equal(text.slice(parseCursor.at).trim(), EMPTY, `nothing after the inline table: ${text}`);
  return parsedPermissions;
};
const JEV_PROFILE_NAME = 'jev';
const DEFAULT_PERMISSIONS_KEY = 'default_permissions';
const JEV_FILESYSTEM_KEY = 'permissions.jev.filesystem';
const JEV_NETWORK_DOMAINS_KEY = 'permissions.jev.network.domains';
const JEV_NETWORK_ENABLED_KEY = 'permissions.jev.network.enabled';
const PROFILE_KEYS = [DEFAULT_PERMISSIONS_KEY, JEV_FILESYSTEM_KEY, JEV_NETWORK_DOMAINS_KEY, JEV_NETWORK_ENABLED_KEY];
const PERMISSIONS_PREFIX = 'permissions.';
const isProfileKey = (permissionKey) => permissionKey === DEFAULT_PERMISSIONS_KEY || permissionKey.startsWith(PERMISSIONS_PREFIX);
const readProfileKeys = (configuration) => Object.keys(configuration).filter(isProfileKey).sort();
const formatHostList = (commaList) => commaList.replace(/,\s*/g, HOST_SEPARATOR + ' ');
const buildNetworkDomains = (commaList) => Object.fromEntries(commaList.split(HOST_SEPARATOR).map((host) => [host.trim(), NETWORK_ALLOW]));
const formatNetworkDomains = (commaList) => {
  const entries = Object.entries(buildNetworkDomains(commaList)).map(([host, access]) => `"${host}"="${access}"`);
  return `{${entries.join(HOST_SEPARATOR)}}`;
};
const formatExecHostEscalation = (commaList) => `the reachable host list is ${formatHostList(commaList)}; network access to any other host is an escalation: STOP and report.`;
const assertJevProfile = (execution, filesystem) => {
  assert.equal(execution.status, SUCCESS, execution.stderr);
  const configuration = readArgumentOverrides(execution.capturedArguments);
  const argumentsText = execution.capturedArguments.join(' ');
  assert.deepEqual(readProfileKeys(configuration), PROFILE_KEYS, argumentsText);
  assert.equal(configuration[DEFAULT_PERMISSIONS_KEY].replace(/^"(.*)"$/, '$1'), JEV_PROFILE_NAME);
  assert.equal(configuration[JEV_NETWORK_ENABLED_KEY], String(true));
  assert.deepEqual(readInlineTable(configuration[JEV_NETWORK_DOMAINS_KEY]), buildNetworkDomains(JEV_HOST_LIST));
  assert.deepEqual(readInlineTable(configuration[JEV_FILESYSTEM_KEY]), filesystem);
  assert.equal(execution.capturedArguments.includes(SANDBOX_FLAG) || SANDBOX_MODE_KEY in configuration, false, 'profile permissions are used alone');
};
const JEV_KEYS = { ...BILLING_KEYS, [TYPESAFE_API_KEY]: 'jev-key', [CODEX_API_KEY]: 'ck' };
const jevApiKeyInputs = [JEV_KEYS[TYPESAFE_API_KEY], EMPTY, undefined];
const formatKeyState = (keyValue) => keyValue === undefined ? KEY_UNSET : '[' + keyValue + ']';
const formatKeyEntry = (label, keyValue) => label + '=' + formatKeyState(keyValue);
const formatJevKeyReport = (environment = {}) => Object.entries(KEY_LABELS).map(([label, variable]) =>
  formatKeyEntry(label, environment[variable])).join(' ');
const typesafeKeyLabel = Object.keys(KEY_LABELS).find((label) => KEY_LABELS[label] === TYPESAFE_API_KEY);
const jevKeyReports = jevApiKeyInputs.map((keyValue) => formatKeyEntry(typesafeKeyLabel, keyValue));
const jevKeyReport = formatJevKeyReport({ [TYPESAFE_API_KEY]: JEV_KEYS[TYPESAFE_API_KEY] });
const formatUnrecognizedFilesystemPath = (path) =>
  'Configured filesystem path `' + path + '` is not recognized by this version of Codex and will be ignored. Upgrade Codex if this path is required.';
const assertFallback = (execution, { role = EXEC_ROLE } = {}) => {
  assertSuccess(execution);
  const { capturedArguments } = execution;
  const configuration = readArgumentOverrides(capturedArguments);
  const argumentsText = capturedArguments.join(' ');
  assert.deepEqual(readProfileKeys(configuration), [], argumentsText);
  const sandboxIndex = capturedArguments.indexOf(SANDBOX_FLAG);
  const resumesExec = role === EXEC_ROLE && capturedArguments[1] === RESUME_SUBCOMMAND;
  assert.ok(sandboxIndex >= 0 || resumesExec, `Missing ${SANDBOX_FLAG}: ${argumentsText}`);
  const sandbox = sandboxIndex >= 0 ? capturedArguments[sandboxIndex + 1] : undefined;
  if (role === REVIEW_ROLE) {
    assert.equal(sandbox, READ_ONLY_SANDBOX, argumentsText);
    return;
  }
  assert.ok(sandbox === WORKSPACE_WRITE_SANDBOX || configuration[SANDBOX_MODE_KEY] === WORKSPACE_WRITE_SANDBOX, argumentsText);
  assert.equal(configuration[NETWORK_ACCESS_KEY], NETWORK_ACCESS_OFF);
};
const normalizeJevArguments = ({ capturedArguments: argumentsList }) => argumentsList.map((argument, index) => (argumentsList[index - 1] === OUTPUT_FLAG ? '<out>' : argument)).join(' ');
const BWRAP_EXEC_FAILURE_PREFIX = 'bwrap: execvp';
const BWRAP_CODEX_PATH_SUFFIX = '@openai/codex/vendor/x86_64-unknown-linux-musl/bin/codex';
const bwrapCodexPath = join('/usr/lib', NODE_MODULES_DIRECTORY, BWRAP_CODEX_PATH_SUFFIX);
const bwrapFailure = `${BWRAP_EXEC_FAILURE_PREFIX} ${bwrapCodexPath}: No such file or directory${NEWLINE}`;
const JEV_STATE_FILE = '.local/state/agent-workflow/codex-jev-profile-refused';
const readJevState = ({ home }) => readOptionalFile(join(home, JEV_STATE_FILE)).split(NEWLINE).filter(Boolean);
const readRunKeys = ({ spawns: spawnReports }) => spawnReports.find(([kind]) => kind === RUN_PHASE)?.[1];
const FIRST_INJECTED_HOST = 'a.example';
const SECOND_INJECTED_HOST = 'b.example';
const INJECTED_JEV_HOST_LIST = FIRST_INJECTED_HOST + HOST_SEPARATOR + SECOND_INJECTED_HOST;
const injectedHostText = formatHostList(INJECTED_JEV_HOST_LIST);
const injectedNetworkDomains = formatNetworkDomains(INJECTED_JEV_HOST_LIST);
const SHIPPED_HOST_DIAGNOSTIC = /typesafe\.ai/i;
const PROFILE_SANDBOX = 'jev-profile';
const assertNoShippedJevHosts = (execution) => {
  const { capturedArguments, prompt, stderr, stdout } = execution;
  assert.doesNotMatch([capturedArguments.join(' '), prompt, stderr, stdout].join(NEWLINE), SHIPPED_HOST_DIAGNOSTIC);
};
const formatReviewHostFence = (commaList) => ` The reachable host list is ${formatHostList(commaList)}; every other host is refused, and still no file may be edited, created or deleted.`;
const injectedKeyReport = formatJevKeyReport({ [KEY_LABELS.foo]: JEV_KEYS[KEY_LABELS.foo], [KEY_LABELS.bar]: EMPTY });
const clearedKeyReport = formatJevKeyReport();

const assertJevKeyInputs = (executions) => {
  assert.deepEqual(executions.map((execution) => readRunKeys(execution)?.split(' ')[0]), jevKeyReports);
  const [keySetArguments, keyEmptyArguments, keyUnsetArguments] = executions.map(normalizeJevArguments);
  assert.deepEqual([keyEmptyArguments, keyUnsetArguments], [keySetArguments, keySetArguments]);
};

const assertInjectedJevFacts = (execution, { role = EXEC_ROLE, session } = {}) => {
  assertSuccess(execution);
  assertNoShippedJevHosts(execution);
  assert.equal(readArgumentOverrides(execution.capturedArguments)[JEV_NETWORK_DOMAINS_KEY], injectedNetworkDomains);
  assert.equal(readPostureBanner(execution, { role }), formatPostureBanner({
    role, sandbox: PROFILE_SANDBOX, jev: INJECTED_JEV_HOST_LIST, session,
  }));
  assert.ok(execution.spawns.length > 0, execution.log);
  for (const [phase, keyReport] of execution.spawns) assert.equal(keyReport, injectedKeyReport, phase);
};
const PROFILE_REFUSAL_STATE_DIAGNOSTIC = 'the banner reason names the file';
const HOST_PREFIX = 'HOST=';
const RUN_HOST_PREFIX = 'RUN_HOST=';
const PASSED_VARIABLE_PREFIX = 'PASSED_VARIABLE=';
const WRITABLE_DIRECTORY_PREFIX = 'WRITABLE_DIR=';
const injectJevFacts = (lines) => {
  const writableDirectory = lines.find((line) => line.startsWith(WRITABLE_DIRECTORY_PREFIX));
  if (writableDirectory === undefined) throw new Error(`Missing service fact with prefix ${WRITABLE_DIRECTORY_PREFIX}`);
  return [
    lines[0],
    ...[FIRST_INJECTED_HOST, SECOND_INJECTED_HOST].map((host) => HOST_PREFIX + host),
    ...[FIRST_INJECTED_HOST, SECOND_INJECTED_HOST].map((host) => RUN_HOST_PREFIX + host),
    writableDirectory, PASSED_VARIABLE_PREFIX + KEY_LABELS.foo, PASSED_VARIABLE_PREFIX + KEY_LABELS.bar,
  ];
};

const runJev = (fixture, { argumentsList, workingDirectory, environment: environmentOverrides, role = EXEC_ROLE }) => {
  const skillsFile = join(fixture.root, JEV_SKILLS_FILE);
  rmSync(skillsFile, REMOVE_FILE);
  const runWrapper = role === REVIEW_ROLE ? runReview : runExec;
  const execution = runWrapper(fixture, {
    argumentsList, workingDirectory, wrapper: fixture.wrapper,
    environment: { [CODEX_FAKE_SKILLS_ENV]: skillsFile, ...environmentOverrides },
  });
  const { phaseLog } = execution;
  const spawnReports = phaseLog.split(NEWLINE).filter(Boolean).map((line) => {
    const separator = line.indexOf(' ');
    if (separator < 0) throw new Error(`a phase-log line has no space: ${line}`);
    return [line.slice(0, separator), line.slice(separator + 1)];
  });
  return {
    ...execution, log: phaseLog, spawns: spawnReports, runCount: spawnReports.filter(([kind]) => kind === RUN_PHASE).length,
    capturedArguments: execution.capturedArgumentText.split(NEWLINE).slice(0, -1), prompt: execution.capturedInput.replace(/\s+/g, ' '),
    skillState: readOptionalFile(skillsFile).trim(),
  };
};

export {
  bwrapFailure, BWRAP_EXEC_FAILURE_PREFIX, JEV_HOST_LIST, JEV_KEYS, jevRefusalRecord, JEV_SPAWN_PHASES, JEV_STATE_FILE, PROFILE_REFUSED_EXIT, PROFILE_SANDBOX, FAILED_PROFILE_COMMAND_EXIT,
  ERROR_LABEL as PROFILE_ERROR_ITEM, UPDATE_CODEX_DIAGNOSTIC, TEMPORARY_ROOT_DIRECTORY, ROOT_PERMISSION, READ_PERMISSION, profileRefusalBannerPrefix, alternateProfileRefusal,
  FALLBACK_VERSION_LINE, fallbackVersionReason, injectedHostText, INJECTED_JEV_HOST_LIST,
  NEWER_CODEX_VERSION, NON_LINUX_REASON, jevApiKeyInputs, jevKeyReport,
  assertFallback, assertInjectedJevFacts, assertJevKeyInputs, assertJevProfile, assertNoShippedJevHosts, clearedKeyReport, copyLinkedWrapper, formatUnrecognizedFilesystemPath, formatExecHostEscalation, formatJevCommand, formatNetworkDomains, formatReviewHostFence, injectJevFacts, readArgumentOverrides, readJevState, readProfileKeys,
  readRunKeys, runJev, MODEL_REPORT_SCRIPT,
  DEFAULT_PERMISSIONS_KEY, JEV_PROFILE_NAME, JEV_FILESYSTEM_KEY, JEV_NETWORK_DOMAINS_KEY, JEV_NETWORK_ENABLED_KEY, isProfileKey, readOverrideKey,
  PROFILE_REFUSAL_STATE_DIAGNOSTIC, PASSED_VARIABLE_PREFIX, RUN_HOST_PREFIX, SHIPPED_HOST_DIAGNOSTIC,
};
