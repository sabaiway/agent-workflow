import { after } from 'node:test';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  accessSync, constants, cpSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  realpathSync, rmSync, statSync, symlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  composeApprovalBlock, formatFencedBlock, GIT, ENCODING, RECURSIVE, REMOVE_TREE, SUCCESS, buildFixtureEnvironment, isInside, POSIX_TEMPORARY_DIRECTORY,
  hostPath, hostTemporaryDirectory, makeFixtureRepo, requireSpawnOutcome,
  resolveFixtureConfiguration, runFixtureGit, stripGitEnvironment, writeStubCheck, MISSING_FILE, EMPTY,
  NEWLINE,
  BASH, BASH_COMMAND_FLAG, CAPTURE_BUFFER_BYTES,
} from './codex-fixtures-harness.test.mjs';
import {
  DISPATCH_CONTRACT_HEADER, EXEC_FINAL_MESSAGE_FILE, HARD_TIMEOUT_SETTING, JEV_MINIMUM_VERSION, EXEC_NAME, REVIEW_NAME, REVIEW_ROLE, EXEC_ROLE, RESUME, CODEX_EXEC_SUBCOMMAND, CATALOG_SUBCOMMAND, CATALOG_TARGET, STANDARD_INPUT, PLAN_FILE, PLAN_MODE, CODE_MODE,
  APPROVED_PLAN, FLAG_ENABLED, NETWORK_ACCESS_KEY, NETWORK_ACCESS_OFF, SERVICE_TIER_KEY, WAITING_CHANGE_FILE, CAPABILITY_FILE, SETTINGS_FILE,
  HIGH_EFFORT, MEDIUM_EFFORT, PROBE_NONCE, TASK_FILE, WORKSPACE_WRITE_SANDBOX, COMPLETED_ITEM, PRECOMPUTED_DIFF_PREFIX,
  SHIP_VERDICT, SESSION_SIDECAR, CODEX, NONCE_OPTION, TIER_SETTING, REFUSED_EXIT, TIMEOUT_EXIT, FORCED_KILL_EXIT, AGENTS_FILE, HOST_PROFILE_MODEL, DELEGATION_KILL_GRACE_SECONDS, PRIORITY_TIER,
  API_KEY_LOGIN, EXEC_DEFAULT_TIMEOUT_SECONDS, REVIEW_DEFAULT_TIMEOUT_SECONDS, LARGE_REVIEW_FILE,
  LOW_EFFORT, MODEL_FLAG, FAKE_DIFF_PATH_ENV, CONFIGURATION_DIRECTORY_ENV, TEMPORARY_DIRECTORY_ENV, REAL_GIT_ENV,
  FAKE_UNAME_ENV, FAKE_VERSION_LINE_ENV, FAKE_PRE_TURN_EVENTS_ENV, FAKE_POST_TURN_EVENTS_ENV, FAKE_FINAL_MESSAGE_ENV,
  FAKE_SCHEMA_FAILURE_ENV, FAKE_SCHEMA_PRE_TURN_EVENTS_ENV, FAKE_PLAIN_PRE_TURN_EVENTS_ENV,
  REVIEW_RECEIPT_KEYS, POSTURE_KEYS, RESERVATION_TERMINAL_FIELDS, EXEC_RECEIPT_KEYS, TERMINAL_STATE, RESERVED_STATE,
  FOREIGN_RUN_OWNER, SUCCESS_OUTCOME, ARTIFACT_PATH_KEY, REVIEW_RECEIPTS_FILE, GIT_DIRECTORY, FIXTURE_REPOSITORY_DIRECTORY,
  HOME_ENV, CODEX_HOME_ENV, CODEX_HOME_DIRECTORY, DEFAULT_CODEX_HOME_DIRECTORY, MODEL_PROVIDER_KEY, BUILT_IN_PROVIDER_OVERRIDE, POSTURE_KEY, FRESH_SESSION, RESUMED_SESSION_LABEL, FOO_SAMPLE, ITEM_COMPLETED, BINARY_DIRECTORY,
  SANDBOX_FLAG, READ_ONLY_SANDBOX, IGNORE_USER_CONFIGURATION_FLAG, APPROVAL_POLICY_CONFIGURATION, HIDE_REASONING_CONFIGURATION, OUTPUT_SCHEMA_FLAG, CONFIGURATION_FLAG,
  PREFLIGHT_KIND, missingCodexDiagnostic,
  HOME_DIRECTORY,
  COLOR_FLAG, JSON_FLAG, OUTPUT_LAST_MESSAGE_FLAG, OUTPUT_FLAG,
  PATH_ENV, CODEX_FAKE_ARGUMENTS_ENV, CODEX_FAKE_CATALOG_ENV, CODEX_FAKE_CATALOG_EXIT_ENV, CODEX_FAKE_CATALOG_LOG_ENV,
  CODEX_FAKE_DEFAULT_REVIEW_ENV, CODEX_FAKE_DIFF_COPY_ENV, CODEX_FAKE_DIFF_PERMISSIONS_ENV, CODEX_FAKE_EMPTY_OUT_ENV,
  CODEX_FAKE_ENVIRONMENT_ENV, CODEX_FAKE_EVENT_ENV, CODEX_FAKE_EVENT_FILE_ENV, CODEX_FAKE_EXIT_ENV, CODEX_FAKE_GIT_PROBE_ENV,
  CODEX_FAKE_GIT_RESULT_ENV, CODEX_FAKE_LOG_ENV, CODEX_FAKE_LOGIN_ENV, CODEX_FAKE_MAKE_DIRECTORY_ENV, CODEX_FAKE_NO_CATALOG_ENV,
  CODEX_FAKE_NO_OUT_ENV, CODEX_FAKE_NO_THREAD_ENV, CODEX_FAKE_SKILLS_ENV, CODEX_FAKE_SNAPSHOT_DESTINATION_ENV,
  CODEX_FAKE_SNAPSHOT_SOURCE_ENV, CODEX_FAKE_STANDARD_ERROR_ENV, CODEX_FAKE_STANDARD_INPUT_ENV, CODEX_FAKE_TAMPER_ENV,
  CODEX_FAKE_TAMPER_DIGEST_ENV, CODEX_FAKE_TAMPER_NONCE_ENV, CODEX_FAKE_THREAD_ID_ENV, CODEX_FAKE_TIMEOUT_ARGUMENT_ZERO_ENV,
  CODEX_FAKE_TIMEOUT_CALLS_ENV, CODEX_FAKE_TIMEOUT_PHASE_ENV, CODEX_FAKE_USER_CATALOG_ENV, CODEX_FAKE_VERSION_ENV, CODEX_CONFIGURATION_FILE,
  escapeRegex, formatArgumentLinePattern, MODEL_REASONING_EFFORT_KEY, MODEL_REASONING_SUMMARY_CONFIGURATION, NO_COLOR, KILL_AFTER_FLAG, VERSION_FLAG, CODEX_CLI_NAME, SHELL_EXTENSION,
  POSTURE_BANNER_PREFIX, MODEL_PREFIX, EFFORT_PREFIX, TIER_PREFIX, SANDBOX_PREFIX, SESSION_PREFIX, JEV_PREFIX,
  DEFAULT_POSTURE_SOURCE, SOURCE_PREFIX, TIMEOUT_PREFIX, STANDARD_TIER, JSON_EXTENSION, SESSION_LINE_PREFIX,
} from './codex-wrapper-vocabulary.test.mjs';

const TEMPLATE_DIRECTORY = 'template';
const CAPPING_DIRECTORY = 'cap-bin';
const PATH_FARM_PREFIX = 'path-';
const BARE_FIXTURE_PREFIX = 'bare-';
const MAKE_FIFO_COMMAND = 'mkfifo';

const REMOVE_FILE = { force: true };

const hereDirectory = dirname(fileURLToPath(import.meta.url));
const bridgeRoot = dirname(hereDirectory);
const EXEC_DEFAULT_ARGUMENTS = [STANDARD_INPUT];
const RESUME_SESSION = 'sess-xyz';
const EXPLICIT_RESUME_ARGUMENTS = [RESUME, RESUME_SESSION, ...EXEC_DEFAULT_ARGUMENTS];
const REVIEW_DEFAULT_ARGUMENTS = [CODE_MODE];
const REVIEW_PLAN_ARGUMENTS = [PLAN_MODE, PLAN_FILE];
const REVIEW_SCHEMA_SETTING = 'CODEX_REVIEW_SCHEMA';
const REVIEW_SCHEMA_ENV = { [REVIEW_SCHEMA_SETTING]: FLAG_ENABLED };
const EXECUTABLE = { mode: 0o755 };
const SHELL_HEAD = '#!/usr/bin/env ' + BASH;
const UNAME = 'uname';
const TIMEOUT = 'timeout';
const STANDARD_INPUT_TASK = 'do the thing';
const EXEC_ARTIFACT_PREFIX = 'agent-workflow-exec-';
const BACKEND = 'codex';
const DIRECTORY_PREFIX = 'codex-test-';
const DEFAULT_SESSION = 'fake-thread-123';
const sessionDiagnostic = new RegExp(`${SESSION_LINE_PREFIX} ${DEFAULT_SESSION}`);
const SIDECAR_SESSION = 'sess-from-sidecar';
const FINAL_MESSAGE = 'FAKE_FINAL_MESSAGE';
const SKILLS_DIRECTORY = '.agents/skills';
const SKILL_LINK_PREFIX = 'link ';
const ABSENT_MARKER = 'absent';
const SNAPSHOT_ABSENT = 'ABSENT';
const SHA256_HEX_LENGTH = 64;
const SHA256_HEX_BODY = `[0-9a-f]{${SHA256_HEX_LENGTH}}`;
const sha256HexPattern = new RegExp(`^${SHA256_HEX_BODY}$`);
const FAKE_DELEGATION_FAILURE_EXIT = 5;
const AGENTS_TEXT = '# AGENTS\n\nHard Constraints: none (test fixture).\n';
const PLAN_TEXT = '# Plan\n\nDo a thing in two steps.\n';
const PENDING_TEXT = 'an uncommitted change to review\n';
const OPENAI_API_KEY = 'OPENAI_API_KEY';
const OPENAI_BASE_URL = 'OPENAI_BASE_URL';
const FOO_API_KEY = 'FOO_API_KEY';
const TYPESAFE_API_KEY = 'TYPESAFE_API_KEY';
const CODEX_API_KEY = 'CODEX_API_KEY';
const BAR_API_KEY = 'BAR_API_KEY';
const KEY_LABELS = {
  key: TYPESAFE_API_KEY, openai: OPENAI_API_KEY, codex: CODEX_API_KEY, foo: FOO_API_KEY, base: OPENAI_BASE_URL, bar: BAR_API_KEY,
};
const KEY_UNSET = 'unset';
const captureKeyUnset = ['<', KEY_UNSET, '>'].join(EMPTY);
const BILLING_CAPTURE_KEYS = [OPENAI_API_KEY, FOO_API_KEY, OPENAI_BASE_URL];
const phaseKeyFormat = Object.keys(KEY_LABELS).map((label) => label + '=%s').join(' ');
const phaseKeyArgumentText = Object.values(KEY_LABELS).map((variable) => '"$(key_state ' + variable + ')"').join(' ');
const catalogKeyArgumentText = BILLING_CAPTURE_KEYS.map((variable) => `\${${variable}:-${KEY_UNSET}}`).join(',');
const formatEnvironmentCapture = (variable, fallback = EMPTY) => `"${variable}=\${${variable}:-${fallback}}"`;
const environmentCapture = [
  ...[HOME_ENV, CODEX_HOME_ENV, CONFIGURATION_DIRECTORY_ENV].map((variable) => formatEnvironmentCapture(variable)),
  ...[...BILLING_CAPTURE_KEYS, REAL_GIT_ENV].map((variable) => formatEnvironmentCapture(variable, captureKeyUnset)),
].join(' ');
const BILLING_KEYS = { [OPENAI_API_KEY]: 'sk-live', [OPENAI_BASE_URL]: 'http://proxy', [FOO_API_KEY]: FOO_SAMPLE };
const CAPTURE_TARGETS = { [CODEX_FAKE_ARGUMENTS_ENV]: 'argv', [CODEX_FAKE_ENVIRONMENT_ENV]: 'environment', [CODEX_FAKE_STANDARD_INPUT_ENV]: 'stdin' };
const CAPTURE_WRITE_DIAGNOSTIC = 'Cannot write fake codex capture';
const CAPTURE_WRITE_FAILURE_EXIT = 74;
const PHASE_LOG_FILE = 'codex-phases';
const RUN_PHASE = 'run';
const LOGIN_PHASE = 'login';
const VERSION_PHASE = 'version';
const CATALOG_PHASE = 'catalog';
const TRACE_ITEM_IDENTIFIER = 'item_0';
const TURN_STARTED_EVENT = '{"type":"turn.started"}';
const COMMAND_ITEM_IDENTIFIER = 'item_1';
const COMMAND_EXECUTION_ITEM_TYPE = 'command_execution';
const AGGREGATED_OUTPUT_KEY = 'aggregated_output';
const EXIT_CODE_KEY = 'exit_code';
const AGENT_MESSAGE_ITEM_TYPE = 'agent_message';
const LARGE_REVIEW_FILE_BYTE_COUNT = 5000;
const LARGE_REVIEW_FILL = 'x';
const EMPTY_AGENTS_FILE = '# AGENTS\n';
const DELEGATION_PHASE = 'delegation';
const NO_CAPPING_BINARIES = [TIMEOUT, 'gtimeout'];
const PRIORITY_ENVIRONMENT = { [TIER_SETTING]: PRIORITY_TIER };
const serviceTierArgument = formatArgumentLinePattern(SERVICE_TIER_KEY + '=' + PRIORITY_TIER);
const buildArgumentPrefix = ({ sandbox, network = [] }) => [
  IGNORE_USER_CONFIGURATION_FLAG, SANDBOX_FLAG, sandbox, CONFIGURATION_FLAG, APPROVAL_POLICY_CONFIGURATION, ...network,
  CONFIGURATION_FLAG, `${MODEL_REASONING_EFFORT_KEY}=${HIGH_EFFORT}`, CONFIGURATION_FLAG, HIDE_REASONING_CONFIGURATION,
  CONFIGURATION_FLAG, MODEL_REASONING_SUMMARY_CONFIGURATION, COLOR_FLAG, NO_COLOR, OUTPUT_FLAG,
];
const execArgumentPrefix = buildArgumentPrefix({ sandbox: WORKSPACE_WRITE_SANDBOX, network: [CONFIGURATION_FLAG, NETWORK_ACCESS_KEY + '=' + NETWORK_ACCESS_OFF] });
const reviewArgumentPrefix = buildArgumentPrefix({ sandbox: READ_ONLY_SANDBOX });
const TIMEOUT_CALLS_FILE = 'timeout-calls';

const readManifest = (relativePath) => JSON.parse(readFileSync(join(bridgeRoot, relativePath, CAPABILITY_FILE), ENCODING));
const codexManifest = readManifest(EMPTY);
const execWrapperPath = join(hereDirectory, EXEC_NAME + SHELL_EXTENSION);
const reviewWrapperPath = join(hereDirectory, REVIEW_NAME + SHELL_EXTENSION);
const finalMessagePattern = new RegExp(FINAL_MESSAGE);
const hashBytes = (bytes) => createHash('sha256').update(bytes).digest('hex');
const formatExecArtifactName = ({ kind, nonce, extension }) => `${EXEC_ARTIFACT_PREFIX}${kind}-${BACKEND.length}-${BACKEND}-${nonce}${extension}`;
const formatExecReceiptName = (nonce) => formatExecArtifactName({ kind: 'receipt', nonce, extension: JSON_EXTENSION });
const readExecReceipt = (directory, nonce) => JSON.parse(readFileSync(join(directory, formatExecReceiptName(nonce)), ENCODING));
const missingAgentsDiagnostic = new RegExp('no root ' + escapeRegex(AGENTS_FILE));
const precomputedDiffPattern = new RegExp(escapeRegex(PRECOMPUTED_DIFF_PREFIX));
const writeSession = (fixture, sessionIdentifier) => writeFileSync(join(fixture.repository, SESSION_SIDECAR), `${sessionIdentifier}\n`);
const assertSuccess = (execution) => assert.equal(execution.status, SUCCESS, execution.stderr);
const listExecArtifacts = (directory) => readdirSync(directory).filter((name) => name.startsWith(EXEC_ARTIFACT_PREFIX)).sort();
const assertPreSpendRefusal = (execution, { status = REFUSED_EXIT, diagnostic, directory } = {}) => {
  assert.equal(execution.status, status, execution.stderr);
  assert.match(execution.stderr, diagnostic);
  assert.equal(execution.phases.includes(RUN_PHASE), false, 'the refusal precedes any delegation');
  if (directory) assert.deepEqual(listExecArtifacts(directory), [], 'the refusal leaves no reservation');
};
const assertReviewReceiptKeys = (receipt, { plan = false } = {}) => {
  const keys = plan ? REVIEW_RECEIPT_KEYS.toSpliced(REVIEW_RECEIPT_KEYS.indexOf(POSTURE_KEY), 0, ARTIFACT_PATH_KEY) : REVIEW_RECEIPT_KEYS;
  assert.deepEqual(Object.keys(receipt), keys, 'receipt key set and order');
  assert.deepEqual(Object.keys(receipt.posture), POSTURE_KEYS);
};
const formatCatalogLog = ({ argumentsText, home, keys }) => `${CATALOG_PHASE} argv=[${argumentsText}] home=${home} keys=${keys}`;
const formatPostureBanner = ({ role = EXEC_ROLE, jev, sandbox = WORKSPACE_WRITE_SANDBOX, session = FRESH_SESSION }) => {
  const execFields = role === EXEC_ROLE ? `${SANDBOX_PREFIX}${sandbox}${SESSION_PREFIX}${session}` : EMPTY;
  const timeout = role === EXEC_ROLE ? EXEC_DEFAULT_TIMEOUT_SECONDS : REVIEW_DEFAULT_TIMEOUT_SECONDS;
  return `${role}${POSTURE_BANNER_PREFIX}${MODEL_PREFIX}${codexManifest.posture.model}${EFFORT_PREFIX}${HIGH_EFFORT}${TIER_PREFIX}${STANDARD_TIER}${execFields}`
    + `${JEV_PREFIX}${jev}${SOURCE_PREFIX}${DEFAULT_POSTURE_SOURCE}${TIMEOUT_PREFIX}${timeout}s`;
};
const readPostureBanner = ({ stderr }, { role = EXEC_ROLE, unique = false } = {}) => {
  assert.ok(role === REVIEW_ROLE || role === EXEC_ROLE, `Unknown posture role: ${role}`);
  const expectedPrefix = role + POSTURE_BANNER_PREFIX;
  const lines = stderr.split(NEWLINE).filter((line) => line.startsWith(expectedPrefix));
  if (unique) assert.equal(lines.length, 1, 'exactly one posture banner per run');
  return lines[0] ?? EMPTY;
};
const assertSameMembers = (actual, expected) => assert.deepEqual([...actual].sort(), [...expected].sort());

const forgedReservationFields = {
  schema: 1, kind: 'exec-receipt', state: RESERVED_STATE, backend: BACKEND, owner: FOREIGN_RUN_OWNER,
  nonce: `\${${CODEX_FAKE_TAMPER_NONCE_ENV}:-${PROBE_NONCE}}`,
  contractDigest: `\${${CODEX_FAKE_TAMPER_DIGEST_ENV}:-${'0'.repeat(SHA256_HEX_LENGTH)}}`,
  wrapperVersion: '0.0.0', posture: { model: 'm', effort: 'e', tier: null }, capS: 1, killGraceS: 0,
  ...Object.fromEntries(RESERVATION_TERMINAL_FIELDS.map((field) => [field, null])), timestamp: '2026-01-01T00:00:00.000Z',
};
const forgedReservation = JSON.stringify(Object.fromEntries(EXEC_RECEIPT_KEYS.map((field) => [field, forgedReservationFields[field]])));

const CATALOG_LIST_VISIBILITY = 'list';
const DEFAULT_REASONING_LEVEL_KEY = 'default_reasoning_level';
const SUPPORTED_REASONING_LEVELS_KEY = 'supported_reasoning_levels';
const formatCatalogEntry = ({ slug, priority, efforts, level = MEDIUM_EFFORT, visibility = CATALOG_LIST_VISIBILITY }) => ({
  slug, priority, visibility, [DEFAULT_REASONING_LEVEL_KEY]: level, [SUPPORTED_REASONING_LEVELS_KEY]: efforts.map((effort) => ({ effort })),
});
const defaultCatalog = { models: [
  formatCatalogEntry({ slug: codexManifest.posture.model, priority: 1, efforts: [LOW_EFFORT, MEDIUM_EFFORT, HIGH_EFFORT], level: LOW_EFFORT }),
  formatCatalogEntry({ slug: HOST_PROFILE_MODEL, priority: 2, efforts: [MEDIUM_EFFORT, HIGH_EFFORT] }),
] };

const GIT_STATUS_PROBE = 'status';
const GIT_DIFF_PROBE = 'diff';
const GIT_DIRECTORY_READ_PROBE = 'dashC_read';
const GIT_CONFIGURATION_READ_PROBE = 'dashc_read';
const GIT_BARE_PROBE = 'bare';
const GIT_COMMIT_PROBE = 'commit';
const GIT_ADD_PROBE = 'add';
const GIT_CHECKOUT_PROBE = 'checkout';
const GIT_UNKNOWN_PROBE = 'unknown';
const GIT_CONFIG_READ_PROBE = 'config_read';
const GIT_CONFIG_LIST_PROBE = 'config_list';
const GIT_CONFIG_BARE_PROBE = 'config_bare';
const GIT_CONFIG_WRITE_PROBE = 'config_write';
const GIT_CONFIG_BYPASS_PROBE = 'config_bypass';
const GIT_SYMBOLIC_REFERENCE_WRITE_PROBE = 'symref_write';
const GIT_REFLOG_WRITE_PROBE = 'reflog_write';
const CD_AWAY_PROBE = 'cdaway';
const REAL_GIT_PROBE = 'realgit_env';

const captureFailurePrint = String.raw`  printf '${CAPTURE_WRITE_DIAGNOSTIC} %s: %s\n' "$1" "$2"`;
const fakeCodex = [
  SHELL_HEAD,
  'set -u',
  'key_state() { if [[ -n "${!1+x}" ]]; then printf "[%s]" "${!1}"; else printf ' + KEY_UNSET + '; fi; }',
  'record_phase() {',
  `  [[ -n "\${${CODEX_FAKE_LOG_ENV}:-}" ]] || return ${SUCCESS}`,
  `  printf "%s ${phaseKeyFormat}\\n" "$1" ${phaseKeyArgumentText} >>"$${CODEX_FAKE_LOG_ENV}"`,
  '}',
  `if [[ "\${1:-}" == "${LOGIN_PHASE}" ]]; then record_phase ${LOGIN_PHASE} || exit "$?"; echo "\${${CODEX_FAKE_LOGIN_ENV}:-Logged in using ChatGPT}"; exit ${SUCCESS}; fi`,
  `if [[ "\${1:-}" == "${VERSION_FLAG}" ]]; then record_phase ${VERSION_PHASE} || exit "$?"; echo "\${${FAKE_VERSION_LINE_ENV}-${CODEX_CLI_NAME} \${${CODEX_FAKE_VERSION_ENV}:-${JEV_MINIMUM_VERSION}}}"; exit ${SUCCESS}; fi`,
  `if [[ "\${1:-}" == "${CATALOG_SUBCOMMAND}" ]]; then`,
  '  record_phase ' + CATALOG_PHASE + ' || exit "$?"',
  `  if [[ -n "\${${CODEX_FAKE_CATALOG_LOG_ENV}:-}" ]]; then`,
  `    echo "${formatCatalogLog({ argumentsText: '$*', home: '${' + CODEX_HOME_ENV + ':-}', keys: catalogKeyArgumentText })}" >>"$${CODEX_FAKE_CATALOG_LOG_ENV}" || exit "$?"`,
  '  fi',
  `  [[ -z "\${${CODEX_FAKE_NO_CATALOG_ENV}:-}" ]] || exit 1`,
  `  [[ -z "\${${CODEX_FAKE_CATALOG_EXIT_ENV}:-}" ]] || exit "$${CODEX_FAKE_CATALOG_EXIT_ENV}"`,
  `  if [[ -n "\${${CODEX_FAKE_USER_CATALOG_ENV}:-}" && "$*" != *${BUILT_IN_PROVIDER_OVERRIDE}* ]] && grep -q ${MODEL_PROVIDER_KEY} "\${${CODEX_HOME_ENV}:-$${HOME_ENV}/${DEFAULT_CODEX_HOME_DIRECTORY}}/${CODEX_CONFIGURATION_FILE}"; then`,
  `    exec cat "$${CODEX_FAKE_USER_CATALOG_ENV}"`,
  '  fi',
  `  if [[ -n "\${${CODEX_FAKE_CATALOG_ENV}:-}" ]]; then exec cat "$${CODEX_FAKE_CATALOG_ENV}"; fi`,
  '  cat <<EOF',
  JSON.stringify(defaultCatalog),
  'EOF',
  `exit ${SUCCESS}; fi`,
  `record_phase ${RUN_PHASE} || exit "$?"`,
  `if [[ -n "\${${CODEX_FAKE_SKILLS_ENV}:-}" ]]; then`,
  `  { if [[ -L "$${HOME_ENV}/${SKILLS_DIRECTORY}" ]]; then`,
  `      target="$(readlink "$${HOME_ENV}/${SKILLS_DIRECTORY}")" || exit "$?"; printf "${SKILL_LINK_PREFIX}%s\\n" "$target";`,
  `    elif [[ -e "$${HOME_ENV}/${SKILLS_DIRECTORY}" ]]; then echo present; else echo ${ABSENT_MARKER}; fi; } >"$${CODEX_FAKE_SKILLS_ENV}" || exit "$?"`,
  'fi',
  `if [[ -n "\${${CODEX_FAKE_STANDARD_ERROR_ENV}:-}" ]]; then echo "$${CODEX_FAKE_STANDARD_ERROR_ENV}" >&2; fi`,
  `: "\${${CODEX_FAKE_ARGUMENTS_ENV}:=/dev/null}"`,
  `: "\${${CODEX_FAKE_ENVIRONMENT_ENV}:=/dev/null}"`,
  `: "\${${CODEX_FAKE_STANDARD_INPUT_ENV}:=/dev/null}"`,
  'capture_failed() {',
  `${captureFailurePrint} >&2`,
  `${captureFailurePrint} >>"$${CODEX_FAKE_LOG_ENV}" || exit "$?"`,
  `  exit ${CAPTURE_WRITE_FAILURE_EXIT}`,
  '}',
  'if (( $# )); then',
  '  printf "%s\\n" "$@"',
  `fi >"$${CODEX_FAKE_ARGUMENTS_ENV}" || capture_failed ${CODEX_FAKE_ARGUMENTS_ENV} "$${CODEX_FAKE_ARGUMENTS_ENV}"`,
  `printf "%s\\n" ${environmentCapture} >"$${CODEX_FAKE_ENVIRONMENT_ENV}" || capture_failed ${CODEX_FAKE_ENVIRONMENT_ENV} "$${CODEX_FAKE_ENVIRONMENT_ENV}"`,
  `cat >"$${CODEX_FAKE_STANDARD_INPUT_ENV}" || capture_failed ${CODEX_FAKE_STANDARD_INPUT_ENV} "$${CODEX_FAKE_STANDARD_INPUT_ENV}"`,
  `if [[ -n "\${${FAKE_DIFF_PATH_ENV}:-}\${${CODEX_FAKE_DIFF_PERMISSIONS_ENV}:-}\${${CODEX_FAKE_DIFF_COPY_ENV}:-}" ]]; then`,
  `  diff_path="$(sed -n \x27s/.*precomputed-diff file at \\(.*\\); read it IN FULL.*/\\1/p\x27 "$${CODEX_FAKE_STANDARD_INPUT_ENV}")"`,
  `  if [[ -n "\${${FAKE_DIFF_PATH_ENV}:-}" ]]; then printf "%s" "$diff_path" >"$${FAKE_DIFF_PATH_ENV}" || exit "$?"; fi`,
  `  if [[ -n "\${${CODEX_FAKE_DIFF_PERMISSIONS_ENV}:-}" ]]; then stat -c "%a" -- "$diff_path" >"$${CODEX_FAKE_DIFF_PERMISSIONS_ENV}" || exit "$?"; fi`,
  `  if [[ -n "\${${CODEX_FAKE_DIFF_COPY_ENV}:-}" ]]; then cp -- "$diff_path" "$${CODEX_FAKE_DIFF_COPY_ENV}" || exit "$?"; fi`,
  'fi',
  `if [[ "\${${CODEX_FAKE_GIT_PROBE_ENV}:-}" == "${FLAG_ENABLED}" ]]; then {`,
  `  echo "${REAL_GIT_PROBE}=\${${REAL_GIT_ENV}:-${KEY_UNSET}}"`,
  `  echo "${GIT_STATUS_PROBE}=$(${GIT} status --short >/dev/null 2>&1; echo $?)"`,
  `  echo "${GIT_DIFF_PROBE}=$(${GIT} --no-pager diff >/dev/null 2>&1; echo $?)"`,
  `  echo "${GIT_DIRECTORY_READ_PROBE}=$(${GIT} -C . status --short >/dev/null 2>&1; echo $?)"`,
  `  echo "${GIT_CONFIGURATION_READ_PROBE}=$(${GIT} -c core.pager=cat status --short >/dev/null 2>&1; echo $?)"`,
  `  echo "${GIT_BARE_PROBE}=$(${GIT} >/dev/null 2>&1; echo $?)"`,
  `  echo "${GIT_COMMIT_PROBE}=$(${GIT} commit -m x >/dev/null 2>&1; echo $?)"`,
  `  echo "${GIT_ADD_PROBE}=$(${GIT} add -A >/dev/null 2>&1; echo $?)"`,
  `  echo "${GIT_CHECKOUT_PROBE}=$(${GIT} checkout -- . >/dev/null 2>&1; echo $?)"`,
  `  echo "${GIT_UNKNOWN_PROBE}=$(${GIT} frobnicate >/dev/null 2>&1; echo $?)"`,
  `  echo "${GIT_CONFIG_READ_PROBE}=$(${GIT} config user.name >/dev/null 2>&1; echo $?)"`,
  `  echo "${GIT_CONFIG_LIST_PROBE}=$(${GIT} config --list >/dev/null 2>&1; echo $?)"`,
  `  echo "${GIT_CONFIG_BARE_PROBE}=$(${GIT} config >/dev/null 2>&1; echo $?)"`,
  `  echo "${GIT_CONFIG_WRITE_PROBE}=$(${GIT} config user.name HACKED >/dev/null 2>&1; echo $?)"`,
  `  echo "${GIT_CONFIG_BYPASS_PROBE}=$(${GIT} config --get --add a.b v >/dev/null 2>&1; echo $?)"`,
  `  echo "${GIT_SYMBOLIC_REFERENCE_WRITE_PROBE}=$(${GIT} symbolic-ref HEAD refs/heads/x >/dev/null 2>&1; echo $?)"`,
  `  echo "${GIT_REFLOG_WRITE_PROBE}=$(${GIT} reflog expire --all >/dev/null 2>&1; echo $?)"`,
  `  echo "${CD_AWAY_PROBE}=$(cd / && ${GIT} ${VERSION_FLAG} >/dev/null 2>&1; echo $?)"`,
  `} > "\${${CODEX_FAKE_GIT_RESULT_ENV}:-/dev/null}" 2>&1; fi`,
  `if [[ -n "\${${CODEX_FAKE_TAMPER_ENV}:-}" ]]; then`,
  `  cat >"$${CODEX_FAKE_TAMPER_ENV}" <<EOF`,
  forgedReservation,
  'EOF',
  'fi',
  `if [[ -n "\${${CODEX_FAKE_MAKE_DIRECTORY_ENV}:-}" ]]; then mkdir -p "$${CODEX_FAKE_MAKE_DIRECTORY_ENV}"; fi`,
  `if [[ -n "\${${CODEX_FAKE_SNAPSHOT_SOURCE_ENV}:-}" ]]; then`,
  `  if [[ -e "$${CODEX_FAKE_SNAPSHOT_SOURCE_ENV}" ]]; then cp "$${CODEX_FAKE_SNAPSHOT_SOURCE_ENV}" "$${CODEX_FAKE_SNAPSHOT_DESTINATION_ENV}" || exit "$?";`,
  `  else echo ${SNAPSHOT_ABSENT} >"$${CODEX_FAKE_SNAPSHOT_DESTINATION_ENV}"; fi`,
  'fi',
  `default_final="${FINAL_MESSAGE}"`,
  `if [[ "\${${CODEX_FAKE_DEFAULT_REVIEW_ENV}:-}" == ${FLAG_ENABLED} ]]; then default_final=$'${FINAL_MESSAGE}\\n${SHIP_VERDICT}'; fi`,
  'final="${' + FAKE_FINAL_MESSAGE_ENV + ':-$default_final}"',
  `if [[ "\${${CODEX_FAKE_DEFAULT_REVIEW_ENV}:-}" == ${FLAG_ENABLED} ]]; then final="\${${FAKE_FINAL_MESSAGE_ENV}-$default_final}"; fi`,
  'outputFile=""',
  'previousArgument=""',
  'schema=""',
  'for argument in "$@"; do',
  `  if [[ "$argument" == "${OUTPUT_SCHEMA_FLAG}" ]]; then schema=1; fi`,
  `  if [[ "$previousArgument" == "${OUTPUT_FLAG}" || "$previousArgument" == "${OUTPUT_LAST_MESSAGE_FLAG}" ]]; then outputFile="$argument"; fi`,
  '  previousArgument="$argument"',
  'done',
  'if [[ -n "$schema" ]]; then preTurnEvents="${' + FAKE_SCHEMA_PRE_TURN_EVENTS_ENV + ':-}"; else preTurnEvents="${' + FAKE_PLAIN_PRE_TURN_EVENTS_ENV + ':-}"; fi',
  `if [[ -n "$schema" && "\${${FAKE_SCHEMA_FAILURE_ENV}:-}" == "${FLAG_ENABLED}" && -z "\${${FAKE_PRE_TURN_EVENTS_ENV}:-}$preTurnEvents" ]]; then exit 1; fi`,
  'if [[ -n "$outputFile" ]]; then',
  `  if [[ "\${${CODEX_FAKE_EMPTY_OUT_ENV}:-}" == "${FLAG_ENABLED}" ]]; then : >"$outputFile";`,
  `  elif [[ "\${${CODEX_FAKE_NO_OUT_ENV}:-}" != "${FLAG_ENABLED}" ]]; then printf "%s\\n" "$final" >"$outputFile";`,
  '  fi',
  `  if [[ "\${${CODEX_FAKE_NO_THREAD_ENV}:-}" != "${FLAG_ENABLED}" ]]; then`,
  '  cat <<EOF',
  `{"type":"thread.started","thread_id":"\${${CODEX_FAKE_THREAD_ID_ENV}:-${DEFAULT_SESSION}}"}`,
  'EOF',
  '  fi',
  `  if [[ -n "\${${FAKE_PRE_TURN_EVENTS_ENV}:-}$preTurnEvents" ]]; then printf "%s\\n" "\${${FAKE_PRE_TURN_EVENTS_ENV}:-}$preTurnEvents"; fi`,
  '  cat <<EOF',
  TURN_STARTED_EVENT,
  `{"type":"${ITEM_COMPLETED}","item":{"id":"${TRACE_ITEM_IDENTIFIER}","type":"${AGENT_MESSAGE_ITEM_TYPE}","text":"${FINAL_MESSAGE}"}}`,
  'EOF',
  `  if [[ -n "\${${CODEX_FAKE_EVENT_ENV}:-}" ]]; then echo "$${CODEX_FAKE_EVENT_ENV}"; fi`,
  `  if [[ -n "\${${CODEX_FAKE_EVENT_FILE_ENV}:-}" ]]; then cat "$${CODEX_FAKE_EVENT_FILE_ENV}"; fi`,
  `  if [[ -n "\${${FAKE_POST_TURN_EVENTS_ENV}:-}" ]]; then printf "%s\\n" "$${FAKE_POST_TURN_EVENTS_ENV}"; fi`,
  '  cat <<EOF',
  '{"type":"turn.completed","usage":{}}',
  'EOF',
  'else',
  '  echo "$final"',
  'fi',
  `if [[ -n "$schema" && "\${${FAKE_SCHEMA_FAILURE_ENV}:-}" == "${FLAG_ENABLED}" ]]; then exit 1; fi`,
  `exit "\${${CODEX_FAKE_EXIT_ENV}:-${SUCCESS}}"`,
  EMPTY,
].join(NEWLINE);

const fakeTimeout = [
  SHELL_HEAD,
  'set -u',
  `if [[ -n "\${${CODEX_FAKE_TIMEOUT_ARGUMENT_ZERO_ENV}:-}" ]]; then printf "%s\\n" "$0" >"$${CODEX_FAKE_TIMEOUT_ARGUMENT_ZERO_ENV}"; fi`,
  `if [[ -n "\${${CODEX_FAKE_TIMEOUT_CALLS_ENV}:-}" ]]; then`,
  `  { printf "%q " "$@"; printf "\\n"; } >>"$${CODEX_FAKE_TIMEOUT_CALLS_ENV}"`,
  'fi',
  'while [[ "${1:-}" == --* ]]; do shift; done',
  'shift',
  'phase=""',
  'case "$1:${2:-}:${3:-}" in',
  `  ${CODEX}:${CODEX_EXEC_SUBCOMMAND}:*) phase=${DELEGATION_PHASE} ;;`,
  `  ${CODEX}:${CATALOG_SUBCOMMAND}:${CATALOG_TARGET}) phase=${CATALOG_PHASE} ;;`,
  `  ${CODEX}:${VERSION_FLAG}:*) phase=${VERSION_PHASE} ;;`,
  'esac',
  `if [[ -n "$phase" && "$phase" == "\${${CODEX_FAKE_TIMEOUT_PHASE_ENV}:-}" ]]; then exit ${TIMEOUT_EXIT}; fi`,
  'exec "$@"',
  EMPTY,
].join(NEWLINE);

const readOptionalFile = (path) => {
  try { return readFileSync(path, ENCODING); }
  catch (error) {
    if (error.code === MISSING_FILE) return EMPTY;
    throw new Error(`Cannot read capture ${path}: ${error.message}`, { cause: error });
  }
};
const readRequiredCapture = (path) => {
  try {
    return readFileSync(path, ENCODING);
  } catch (error) {
    throw new Error(`Cannot read required fake codex capture ${path}: ${error.message}`, { cause: error });
  }
};
const readWrapperCaptures = (phaseLog, targets) => {
  const lines = phaseLog.split(NEWLINE).filter(Boolean);
  const failure = lines.find((line) => line.startsWith(CAPTURE_WRITE_DIAGNOSTIC));
  if (failure) throw new Error(failure);
  const phases = lines.map((line) => line.split(' ', 1)[0]);
  const delegated = phases.includes(RUN_PHASE);
  return {
    phases,
    capturedArgumentText: delegated ? readRequiredCapture(targets[CODEX_FAKE_ARGUMENTS_ENV]) : EMPTY,
    capturedEnvironment: delegated ? readRequiredCapture(targets[CODEX_FAKE_ENVIRONMENT_ENV]) : EMPTY,
    capturedInput: delegated ? readRequiredCapture(targets[CODEX_FAKE_STANDARD_INPUT_ENV]) : EMPTY,
  };
};
const readReviewReceipts = ({ repository }) => readOptionalFile(join(repository, GIT_DIRECTORY, REVIEW_RECEIPTS_FILE))
  .split(NEWLINE).filter(Boolean).map((line) => JSON.parse(line));
const resolveReviewCodexHome = ({ root }) => join(root, CODEX_HOME_DIRECTORY);
const readCapturedEnvironment = ({ capturedEnvironment }, variableName) => {
  const expectedPrefix = `${variableName}=`;
  return capturedEnvironment.split(NEWLINE).find((line) => line.startsWith(expectedPrefix))?.slice(expectedPrefix.length);
};

const TRANSFER_PARAMETER_LIST = 'source, destination';
const formatHookError = ({ code, diagnostic }) => [
  `      const error = new Error(${JSON.stringify(diagnostic)});`,
  `      error.code = ${JSON.stringify(code)};`,
  '      throw error;',
].join(NEWLINE);

const formatFilesystemPreload = (hooks, declarations = []) => [
  "const filesystem = require('node:fs');",
  ...declarations,
  ...hooks.map(({ method, parameters, predicate, replacement }) => `{
  const original = filesystem.${method};
  filesystem.${method} = (${parameters}) => {
    if (${predicate}) {
${replacement}
    }
    return original(${parameters});
  };
}`),
  EMPTY,
].join(NEWLINE);

const formatItem = (traceItem) => JSON.stringify({ type: ITEM_COMPLETED, item: traceItem });
const formatCommandItem = ({ command = '/bin/bash -lc probe', output = EMPTY, exitCode = null,
  status = COMPLETED_ITEM, id: itemIdentifier = COMMAND_ITEM_IDENTIFIER }) => formatItem({
  id: itemIdentifier, type: COMMAND_EXECUTION_ITEM_TYPE, command, [AGGREGATED_OUTPUT_KEY]: output, [EXIT_CODE_KEY]: exitCode, status,
});

const UNSEARCHABLE_PATH_CODES = [MISSING_FILE, 'ENOTDIR', 'EACCES', 'EPERM'];
const readPathEntries = (directory) => {
  try { return readdirSync(directory); }
  catch (error) {
    if (UNSEARCHABLE_PATH_CODES.includes(error.code)) return [];
    throw new Error(`Cannot enumerate ${PATH_ENV} entry ${directory}: ${error.message}`, { cause: error });
  }
};

const isExecutableFile = (target) => {
  try {
    if (!statSync(target).isFile()) return false;
    accessSync(target, constants.X_OK);
    return true;
  } catch (error) {
    if (UNSEARCHABLE_PATH_CODES.includes(error.code)) return false;
    throw new Error(`Cannot inspect ${PATH_ENV} command ${target}: ${error.message}`, { cause: error });
  }
};

const linkPathEntry = (directory, { name, target }) => {
  const link = join(directory, name);
  if (!lstatSync(link, { throwIfNoEntry: false }) && isExecutableFile(target)) symlinkSync(target, link);
};

const buildPathFarm = (root, { excludedNames, searchPath = hostPath }) => {
  const exclusions = new Set(excludedNames);
  const directory = mkdtempSync(join(root, PATH_FARM_PREFIX));
  for (const entry of searchPath.split(':').filter(Boolean)) {
    for (const name of readPathEntries(entry).filter((candidate) => !exclusions.has(candidate))) {
      linkPathEntry(directory, { name, target: resolve(entry, name) });
    }
  }
  return directory;
};

const describeTemporaryFallback = ({ repository, root }, temporaryScope = root) => {
  if (isInside(realpathSync(POSIX_TEMPORARY_DIRECTORY), realpathSync(repository))) {
    return { bannerRoot: POSIX_TEMPORARY_DIRECTORY, environment: { [TEMPORARY_DIRECTORY_ENV]: temporaryScope } };
  }
  const bannerRoot = realpathSync(hostTemporaryDirectory);
  assert.ok(isInside(bannerRoot, realpathSync(repository)), repository);
  return { bannerRoot, environment: { [TEMPORARY_DIRECTORY_ENV]: hostTemporaryDirectory } };
};

const resolveHostBinary = (command) => {
  const execution = requireSpawnOutcome(command, spawnSync(BASH, [BASH_COMMAND_FLAG, 'builtin type -P "$1"', BASH, command], {
    encoding: ENCODING, env: { [PATH_ENV]: hostPath },
  }));
  if (execution.status !== SUCCESS) throw new Error(`Cannot resolve ${command} on host ${PATH_ENV}: ${execution.stderr}`);
  return resolve(execution.stdout.trim());
};

const formatExecShim = (executable, argumentText = EMPTY) => `exec "${executable}"${argumentText ? ' ' + argumentText : EMPTY} "$@"${NEWLINE}`;
const writeExecutable = (path, body) => writeFileSync(path, body, EXECUTABLE);
const writeLargeReviewFile = ({ repository }) => writeFileSync(join(repository, LARGE_REVIEW_FILE), LARGE_REVIEW_FILL.repeat(LARGE_REVIEW_FILE_BYTE_COUNT));
const writeFakeTimeout = (directory) => writeExecutable(join(directory, TIMEOUT), fakeTimeout);
const writeFakeCommands = ({ binaryDirectory, cappingDirectory }) => {
  writeExecutable(join(binaryDirectory, CODEX), fakeCodex);
  writeFakeTimeout(cappingDirectory);
  writeExecutable(join(binaryDirectory, UNAME), [
    SHELL_HEAD,
    `if [[ $# -eq 0 || "$1" == "-s" ]]; then echo "\${${FAKE_UNAME_ENV}:-Linux}"; exit ${SUCCESS}; fi`,
    formatExecShim(resolveHostBinary(UNAME)),
  ].join(NEWLINE));
};

const makeFixturePaths = (root) => {
  const repository = join(root, FIXTURE_REPOSITORY_DIRECTORY);
  return { root, repository, binaryDirectory: join(root, BINARY_DIRECTORY), cappingDirectory: join(root, CAPPING_DIRECTORY), home: repository, configurationDirectory: resolveFixtureConfiguration(repository) };
};

const makeFixtureDirectory = (root) => {
  const fixture = makeFixturePaths(root);
  mkdirSync(fixture.repository, RECURSIVE);
  mkdirSync(fixture.binaryDirectory, RECURSIVE);
  mkdirSync(fixture.cappingDirectory, RECURSIVE);
  return fixture;
};

const buildTemplate = (root) => {
  const fixture = makeFixtureDirectory(root);
  writeFakeCommands(fixture);
  const execute = (argumentsList) => runFixtureGit(fixture, argumentsList);
  makeFixtureRepo(execute, fixture.repository);
  execute(['config', 'user.name', 'probe']);
  execute(['config', 'user.email', 'probe@example.com']);
  writeFileSync(join(fixture.repository, AGENTS_FILE), AGENTS_TEXT);
  writeFileSync(join(fixture.repository, PLAN_FILE), PLAN_TEXT);
  execute(['add', '-A']);
  execute(['commit', '-qm', 'base']);
  return fixture.root;
};

const formatResumedSession = (session) => `${RESUMED_SESSION_LABEL}:${session}`;
const formatResumeSessionPattern = (session) => new RegExp(`${SESSION_PREFIX}${escapeRegex(formatResumedSession(session))} `);
const joinPath = (...directories) => directories.join(':');
const createWrapperSuite = () => {
  const suite = { directory: undefined, template: undefined, farms: new Map() };
  const roots = [];
  after(() => {
    for (const directory of roots) rmSync(directory, REMOVE_TREE);
  });
  const openSuite = () => {
    if (suite.directory) return suite.directory;
    suite.directory = mkdtempSync(join(hostTemporaryDirectory, DIRECTORY_PREFIX));
    roots.push(suite.directory);
    return suite.directory;
  };
  const makeSandbox = ({ clean = true, directory = hostTemporaryDirectory, isolatedHome = false } = {}) => {
    suite.template ??= buildTemplate(join(openSuite(), TEMPLATE_DIRECTORY));
    const root = mkdtempSync(join(directory, DIRECTORY_PREFIX));
    roots.push(root);
    cpSync(suite.template, root, RECURSIVE);
    const paths = makeFixturePaths(root);
    const home = isolatedHome ? join(root, HOME_DIRECTORY) : paths.home;
    const fixture = { ...paths, home, configurationDirectory: resolveFixtureConfiguration(home) };
    mkdirSync(home, RECURSIVE);
    if (!clean) writeFileSync(join(fixture.repository, WAITING_CHANGE_FILE), PENDING_TEXT);
    return fixture;
  };
  const makeBareSandbox = () => makeFixtureDirectory(mkdtempSync(join(openSuite(), BARE_FIXTURE_PREFIX)));
  const getPathFarm = (excludedNames) => {
    const key = [...excludedNames].sort().join(':');
    if (!suite.farms.has(key)) suite.farms.set(key, buildPathFarm(openSuite(), { excludedNames }));
    return suite.farms.get(key);
  };
  const buildUncappedPath = (fixture) => joinPath(fixture.binaryDirectory, getPathFarm(NO_CAPPING_BINARIES));
  const makeReviewSandbox = (options = {}) => makeSandbox({ clean: false, ...options });
  const preparePreflight = ({ kind, role }) => {
    const fixture = kind === PREFLIGHT_KIND.agents
      ? makeSandbox({ clean: role !== REVIEW_ROLE })
      : makeBareSandbox();
    switch (kind) {
      case PREFLIGHT_KIND.agents:
        rmSync(join(fixture.repository, AGENTS_FILE));
        return { fixture, options: {} };
      case PREFLIGHT_KIND.missingCodex:
        return { fixture, options: { path: getPathFarm([CODEX]) } };
      case PREFLIGHT_KIND.missingGit:
        writeFakeCommands(fixture);
        return { fixture, options: { path: joinPath(fixture.binaryDirectory, getPathFarm([GIT])) } };
      case PREFLIGHT_KIND.wrongLogin:
        writeFakeCommands(fixture);
        return { fixture, options: { environment: { [CODEX_FAKE_LOGIN_ENV]: API_KEY_LOGIN } } };
      case PREFLIGHT_KIND.outsideWorktree:
        writeFakeCommands(fixture);
        writeFileSync(join(fixture.repository, AGENTS_FILE), EMPTY_AGENTS_FILE);
        return { fixture, options: {} };
      default:
        return assert.fail(`unknown preflight kind: ${kind}`);
    }
  };
  return { makeSandbox, makeReviewSandbox, makeBareSandbox, getPathFarm, buildUncappedPath, preparePreflight };
};

const buildSandboxPath = ({ binaryDirectory, cappingDirectory }) => joinPath(binaryDirectory, cappingDirectory, hostPath);
const writeFifo = (fixture, file) => {
  const { status, stderr } = requireSpawnOutcome(`${MAKE_FIFO_COMMAND} ${file}`, spawnSync(MAKE_FIFO_COMMAND, [file], {
    encoding: ENCODING, env: buildFixtureEnvironment(fixture), cwd: fixture.repository,
  }));
  assert.equal(status, SUCCESS, stderr);
};
const resolveSettingsFile = ({ configurationDirectory }) => join(configurationDirectory, SETTINGS_FILE);
const writeSettings = (fixture, text) => {
  const file = resolveSettingsFile(fixture);
  mkdirSync(dirname(file), RECURSIVE);
  writeFileSync(file, text);
  return file;
};

const resolveTimeoutCalls = ({ root }) => join(root, TIMEOUT_CALLS_FILE);

const runWrapper = ({ wrapper: canonicalWrapper, fixture, defaults }, { argumentsList = defaults.argumentsList, input = defaults.input,
  environment: environmentOverrides = {}, path, workingDirectory = fixture.repository, wrapper = canonicalWrapper } = {}) => {
  const captureTargets = Object.fromEntries(Object.entries(CAPTURE_TARGETS).map(([key, file]) => [key, join(fixture.root, file)]));
  const phaseFile = environmentOverrides[CODEX_FAKE_LOG_ENV] ?? join(fixture.root, PHASE_LOG_FILE);
  const callsFile = resolveTimeoutCalls(fixture);
  for (const file of [...Object.values(captureTargets), phaseFile, callsFile]) rmSync(file, REMOVE_FILE);
  const environment = stripGitEnvironment({
    ...buildFixtureEnvironment(fixture),
    [PATH_ENV]: path ?? buildSandboxPath(fixture),
    ...defaults.environment,
    ...captureTargets,
    [CODEX_FAKE_TIMEOUT_CALLS_ENV]: callsFile,
    ...environmentOverrides,
    [CODEX_FAKE_LOG_ENV]: phaseFile,
  });
  const { status, signal, stdout, stderr } = requireSpawnOutcome(wrapper, spawnSync(BASH, [wrapper, ...argumentsList], {
    cwd: workingDirectory, input, encoding: ENCODING, maxBuffer: CAPTURE_BUFFER_BYTES, env: environment,
  }));
  const phaseLog = readOptionalFile(phaseFile);
  return { argumentsList, status, signal, stdout, stderr, phaseLog, ...readWrapperCaptures(phaseLog, environment) };
};

const runExec = (fixture, options) => runWrapper({
  wrapper: execWrapperPath, fixture, defaults: { argumentsList: EXEC_DEFAULT_ARGUMENTS, input: STANDARD_INPUT_TASK },
}, options);
const runReview = (fixture, options) => runWrapper({
  wrapper: reviewWrapperPath, fixture,
  defaults: { argumentsList: REVIEW_DEFAULT_ARGUMENTS, input: EMPTY, environment: {
    [CODEX_HOME_ENV]: resolveReviewCodexHome(fixture), [CODEX_FAKE_DEFAULT_REVIEW_ENV]: FLAG_ENABLED,
  } },
}, options);

const probeContract = '# dispatch\n\n' + formatFencedBlock(DISPATCH_CONTRACT_HEADER, '{"nonce":"' + PROBE_NONCE + '","scope":"probe"}');
const writeApprovedProbeTask = (fixture) => {
  const approval = composeApprovalBlock({ plan: APPROVED_PLAN, approval: 'c'.repeat(SHA256_HEX_LENGTH), check: writeStubCheck(fixture.root) });
  writeFileSync(join(fixture.repository, TASK_FILE), probeContract + approval);
};
const configureDelegationTimeout = (fixture) => ({
  [CODEX_FAKE_TIMEOUT_CALLS_ENV]: resolveTimeoutCalls(fixture),
  [CODEX_FAKE_TIMEOUT_PHASE_ENV]: DELEGATION_PHASE,
});

const delegationInvocationPart = [EMPTY, CODEX, CODEX_EXEC_SUBCOMMAND, EMPTY].join(' ');
const WRAPPER_ERROR_PREFIX = 'error: ';
const HARD_CAP_ADVICE = {
  [EXEC_ROLE]: 'a known-healthy slow run, or narrow the task, then re-dispatch.',
  [REVIEW_ROLE]: 'a known-healthy slow review, or narrow the focus, then retry.',
};
const formatHardCapError = (role, duration) => [
  `${WRAPPER_ERROR_PREFIX}${CODEX} ${role} exceeded the hard cap ${HARD_TIMEOUT_SETTING}=${duration}s and was terminated (exit ${TIMEOUT_EXIT}).`,
  `       Raise ${HARD_TIMEOUT_SETTING} for ${HARD_CAP_ADVICE[role]}`,
  EMPTY,
].join(NEWLINE);
const formatForcedKillError = (role) => [
  `${WRAPPER_ERROR_PREFIX}${CODEX} ${role} was killed by force (exit ${FORCED_KILL_EXIT}): by the time cap, where the run had one, or by the system,`,
  '       for example for lack of memory. The exit code does not tell which.',
  EMPTY,
].join(NEWLINE);
const wrapperErrorStart = new RegExp('^.*?' + WRAPPER_ERROR_PREFIX, 'm');
const getWrapperError = (stderr) => stderr.slice(stderr.search(wrapperErrorStart));
const RECEIPT_TAIL = /\nexec receipt: [^\n]*\n$/;
const formatDelegationFailurePattern = (text, prefix = EMPTY) => new RegExp(String.raw`${escapeRegex(prefix + text)} \(exit ${FAKE_DELEGATION_FAILURE_EXIT}\)`);

const execFinalMessagePathPattern = new RegExp(String.raw`^\/(?:\\.|[^\s])*\/${escapeRegex(EXEC_FINAL_MESSAGE_FILE)}$`);
const assertDelegationTimeout = (execution, { environment, duration, role = EXEC_ROLE }) => {
  assert.equal(execution.status, TIMEOUT_EXIT, execution.stderr);
  const timeoutCalls = readFileSync(environment[CODEX_FAKE_TIMEOUT_CALLS_ENV], ENCODING).trimEnd().split(NEWLINE);
  const delegationCalls = timeoutCalls.filter((line) => line.includes(delegationInvocationPart));
  assert.equal(delegationCalls.length, 1, timeoutCalls.join(NEWLINE));
  const argumentsPrefix = role === REVIEW_ROLE ? reviewArgumentPrefix : execArgumentPrefix;
  const expectedPrefix = [`${KILL_AFTER_FLAG}=${DELEGATION_KILL_GRACE_SECONDS}s`, duration, CODEX, CODEX_EXEC_SUBCOMMAND, ...argumentsPrefix, EMPTY].join(' ');
  const expectedSuffix = ` ${JSON_FLAG} ${MODEL_FLAG} ${codexManifest.posture.model} ${STANDARD_INPUT}`;
  const invocation = delegationCalls[0].trimEnd();
  assert.ok(invocation.startsWith(expectedPrefix), invocation);
  assert.ok(invocation.endsWith(expectedSuffix), invocation);
  const outputPath = invocation.slice(expectedPrefix.length, -expectedSuffix.length);
  assert.match(outputPath, role === REVIEW_ROLE ? /^\/(?:\\.|[^\s])+$/ : execFinalMessagePathPattern);
  const errorText = getWrapperError(execution.stderr);
  const hasReceipt = role === EXEC_ROLE && execution.argumentsList[0] === NONCE_OPTION;
  assert.equal(hasReceipt ? errorText.replace(RECEIPT_TAIL, NEWLINE) : errorText, formatHardCapError(role, duration));
};
const assertForcedKill = ({ status, stderr }, role) => {
  assert.equal(status, FORCED_KILL_EXIT, stderr);
  assert.equal(getWrapperError(stderr), formatForcedKillError(role));
};

export {
  BASH, CAPTURE_BUFFER_BYTES, GIT_DIRECTORY, FIXTURE_REPOSITORY_DIRECTORY, REMOVE_FILE, bridgeRoot,
  CAPTURE_TARGETS, CAPTURE_WRITE_DIAGNOSTIC, LOGIN_PHASE, VERSION_PHASE, CATALOG_PHASE, RUN_PHASE,
  KEY_LABELS, KEY_UNSET, captureKeyUnset, TYPESAFE_API_KEY, CODEX_API_KEY, BAR_API_KEY,
  RESERVATION_TERMINAL_FIELDS, EXEC_RECEIPT_KEYS, TERMINAL_STATE, RESERVED_STATE, SUCCESS_OUTCOME,
  ARTIFACT_PATH_KEY, FOREIGN_RUN_OWNER, SKILL_LINK_PREFIX, ABSENT_MARKER, SNAPSHOT_ABSENT, TRANSFER_PARAMETER_LIST, formatFilesystemPreload, formatHookError,
  BILLING_CAPTURE_KEYS, BILLING_KEYS, PENDING_TEXT, POSTURE_KEYS, PREFLIGHT_KIND, SHELL_HEAD, TRACE_ITEM_IDENTIFIER,
  AGGREGATED_OUTPUT_KEY, EXIT_CODE_KEY, CATALOG_LIST_VISIBILITY, DEFAULT_REASONING_LEVEL_KEY, SUPPORTED_REASONING_LEVELS_KEY, formatCatalogEntry, sessionDiagnostic,
  GIT_STATUS_PROBE, GIT_DIFF_PROBE, GIT_DIRECTORY_READ_PROBE, GIT_CONFIGURATION_READ_PROBE, GIT_BARE_PROBE, GIT_COMMIT_PROBE, GIT_ADD_PROBE, GIT_CHECKOUT_PROBE, GIT_UNKNOWN_PROBE,
  GIT_CONFIG_READ_PROBE, GIT_CONFIG_LIST_PROBE, GIT_CONFIG_BARE_PROBE, GIT_CONFIG_WRITE_PROBE, GIT_CONFIG_BYPASS_PROBE, GIT_SYMBOLIC_REFERENCE_WRITE_PROBE, GIT_REFLOG_WRITE_PROBE, CD_AWAY_PROBE, REAL_GIT_PROBE,
  formatDelegationFailurePattern, formatExecArtifactName, formatExecShim, serviceTierArgument, precomputedDiffPattern, missingAgentsDiagnostic, missingCodexDiagnostic, probeContract, writeApprovedProbeTask,
  formatItem, formatResumedSession, formatResumeSessionPattern, COMMAND_EXECUTION_ITEM_TYPE, AGENT_MESSAGE_ITEM_TYPE, hashBytes, formatExecReceiptName, readExecReceipt, escapeRegex, readPostureBanner,
  SKILLS_DIRECTORY, FAKE_DELEGATION_FAILURE_EXIT, SHA256_HEX_LENGTH, SHA256_HEX_BODY, sha256HexPattern, BACKEND, DEFAULT_SESSION, EMPTY, ENCODING, EXPLICIT_RESUME_ARGUMENTS, FINAL_MESSAGE,
  REMOVE_TREE, RESUME_SESSION,
  REVIEW_DEFAULT_ARGUMENTS, REVIEW_PLAN_ARGUMENTS, REVIEW_SCHEMA_ENV,
  SIDECAR_SESSION, STANDARD_INPUT_TASK, SUCCESS,
  assertDelegationTimeout, assertForcedKill, assertPreSpendRefusal, assertReviewReceiptKeys, assertSameMembers, assertSuccess, buildFixtureEnvironment, buildSandboxPath, configureDelegationTimeout,
  codexManifest, createWrapperSuite, execWrapperPath, finalMessagePattern, formatCommandItem, formatPostureBanner, formatCatalogLog,
  buildPathFarm, joinPath, listExecArtifacts, readManifest, readOptionalFile, requireSpawnOutcome, TURN_STARTED_EVENT, PRIORITY_ENVIRONMENT, describeTemporaryFallback, resolveTimeoutCalls,
  readCapturedEnvironment, readReviewReceipts, resolveHostBinary, resolveReviewCodexHome, resolveSettingsFile,
  reviewWrapperPath, runExec, runFixtureGit, runReview,
  writeExecutable, writeFakeCommands, writeFakeTimeout, writeFifo, writeLargeReviewFile, writeSession, writeSettings,
};
