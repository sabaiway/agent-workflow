import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  GIT, NEWLINE, SUCCESS,
} from './codex-fixtures-harness.test.mjs';
import { readWrapperSource, runPassthrough } from './codex-source-extract.test.mjs';
import {
  anyTierArgument, ARGUMENT_SEPARATOR, cleanOutputArgument, colorArgument, FLAG_ENABLED, NETWORK_ACCESS_KEY, NETWORK_ACCESS_OFF,
  HARD_TIMEOUT_FOR_TEST, HELP, IGNORE_RULES_FLAG, ignoreUserConfiguration, jsonArgument, MISSING_FINAL_MESSAGE,
  PROBE_ENVIRONMENT, RESUME, RESUME_LAST, sessionLineDiagnostic, SHORT_HELP, STANDARD_INPUT,
  THREAD_STARTED, TURN_COMPLETED, USAGE_DIAGNOSTIC, LUNA_MODEL,
  TASK_FILE, COMMAND_NOT_FOUND_EXIT, hideReasoningArgument,
  HARD_TIMEOUT_SETTING, HIGH_EFFORT, WORKSPACE_WRITE_SANDBOX, PROBE_SETTING, PROBE_RELAXABLE,
  uncappedExecBanner, REFUSED_EXIT, FORCED_KILL_EXIT, EXEC_ROLE, SESSION_SIDECAR, AGENTS_FILE, NESTED_WARNING, MODEL_FLAG, SKIP_GIT_REPO_CHECK_FLAG,
  SANDBOX_FLAG, READ_ONLY_SANDBOX, approvalPolicyArgument, CONFIGURATION_FLAG, LONG_CONFIGURATION_FLAG, LONG_MODEL_FLAG, OUTPUT_SCHEMA_FLAG, EPHEMERAL_FLAG,
  LAST_FLAG, ENABLE_FLAG, DISABLE_FLAG, SANDBOX_BYPASS_FLAG, HOOK_TRUST_BYPASS_FLAG, IGNORE_USER_CONFIGURATION_FLAG, PROBE_DIRECTORY_OPERAND, SPACED_IDENTIFIER, commonPreflightRows,
  JSON_FLAG, COLOR_FLAG, OUTPUT_LAST_MESSAGE_FLAG, CODEX_FAKE_EXIT_ENV, CODEX_FAKE_GIT_PROBE_ENV, CODEX_FAKE_GIT_RESULT_ENV, CODEX_FAKE_NO_OUT_ENV, CODEX_FAKE_NO_THREAD_ENV, EXEC_FAILURE_TEXT, OUTPUT_FLAG, SANDBOX_MODE_KEY, JEV_PREFIX, formatUnreachableJev,
  formatArgumentLinePattern, RESUME_SUBCOMMAND, MODEL_REASONING_EFFORT_KEY, MODEL_REASONING_SUMMARY_CONFIGURATION,
  formatRepositoryFallbackReason, formatMissingCommandPattern, SOURCE_PREFIX,
  formatUnexpectedArgumentPattern,
} from './codex-wrapper-vocabulary.test.mjs';
import {
  DEFAULT_SESSION, EMPTY, EXPLICIT_RESUME_ARGUMENTS,
  formatResumeSessionPattern, RESUME_SESSION, serviceTierArgument,
  SIDECAR_SESSION, assertDelegationTimeout, assertForcedKill, assertSuccess, buildSandboxPath, codexManifest,
  configureDelegationTimeout, createWrapperSuite, execWrapperPath, finalMessagePattern, PRIORITY_ENVIRONMENT,
  describeTemporaryFallback, joinPath, readOptionalFile, resolveHostBinary, runExec, writeExecutable, formatExecShim,
  escapeRegex,
  BILLING_CAPTURE_KEYS, BILLING_KEYS, captureKeyUnset, KEY_UNSET, FAKE_DELEGATION_FAILURE_EXIT, assertPreSpendRefusal, PREFLIGHT_KIND, SHELL_HEAD, STANDARD_INPUT_TASK, writeSettings,
  sessionDiagnostic, GIT_STATUS_PROBE, GIT_DIFF_PROBE, GIT_DIRECTORY_READ_PROBE, GIT_CONFIGURATION_READ_PROBE, GIT_BARE_PROBE, GIT_COMMIT_PROBE, GIT_ADD_PROBE, GIT_CHECKOUT_PROBE, GIT_UNKNOWN_PROBE, GIT_CONFIG_READ_PROBE, GIT_CONFIG_LIST_PROBE, GIT_CONFIG_BARE_PROBE, GIT_CONFIG_WRITE_PROBE, GIT_CONFIG_BYPASS_PROBE, GIT_SYMBOLIC_REFERENCE_WRITE_PROBE, GIT_REFLOG_WRITE_PROBE, CD_AWAY_PROBE, REAL_GIT_PROBE,
  formatDelegationFailurePattern, writeSession,
} from './codex-wrapper-harness.test.mjs';

const { makeSandbox, buildUncappedPath, preparePreflight } = createWrapperSuite();
const execFailureDiagnostic = formatDelegationFailurePattern(EXEC_FAILURE_TEXT);
const agentsContextDirective = new RegExp(String.raw`Obey EVERY Hard Constraint declared in the project's root ${escapeRegex(AGENTS_FILE)} \(already`);
const readAgentsDirective = new RegExp(`Read the target project's root ${escapeRegex(AGENTS_FILE)}`);
const standardInputTaskPattern = new RegExp(escapeRegex(STANDARD_INPUT_TASK));
const formatTemporaryFallbackBannerPart = (path) => JEV_PREFIX + formatUnreachableJev(formatRepositoryFallbackReason(path)) + SOURCE_PREFIX;
const FLAG_PREFIX = '-';
const SIDECAR_BLOCKER_FILE = 'blocker';
const SIDECAR_BLOCKER_CONTENT = 'x';
const SIDECAR_NAME = 'session';
const RESUME_TASK = 'continue please';
const SAMPLE_PASSTHROUGH_VALUE = 'val';

const SESSION_FILE_ENV = 'CODEX_SESSION_FILE';
const SAMPLE_CONFIGURATION = 'k=v';
const SAMPLE_PROFILE = 'prof';
const BLOCKED_MODEL = 'gpt-5.5';
const DEFAULT_SIDECAR = 'default';
const CUSTOM_SIDECAR = 'custom';
const ZERO_DIGIT_SIDECAR = 'digit-zero';
const ALWAYS_BLOCKED = [
  ['-s', READ_ONLY_SANDBOX],
  [SANDBOX_FLAG, 'danger-full-access'],
  [CONFIGURATION_FLAG, SAMPLE_CONFIGURATION],
  [LONG_CONFIGURATION_FLAG, SAMPLE_CONFIGURATION],
  ['--full-auto'],
  [SANDBOX_BYPASS_FLAG],
  [HOOK_TRUST_BYPASS_FLAG],
  ['--oss'],
  ['--local-provider', 'x'],
  ['-p', SAMPLE_PROFILE],
  ['--profile', SAMPLE_PROFILE],
  [MODEL_FLAG, BLOCKED_MODEL],
  [LONG_MODEL_FLAG, BLOCKED_MODEL],
  [`${LONG_MODEL_FLAG}=${LUNA_MODEL}`],
  [OUTPUT_FLAG, PROBE_DIRECTORY_OPERAND],
  [OUTPUT_LAST_MESSAGE_FLAG, PROBE_DIRECTORY_OPERAND],
  [JSON_FLAG],
  [COLOR_FLAG, 'always'],
  [OUTPUT_SCHEMA_FLAG, PROBE_DIRECTORY_OPERAND],
  [EPHEMERAL_FLAG],
];
const SIDECAR_WRITE_FAILURE = /could not write the session sidecar/;
const UNCAPPED_WARNING = /WITHOUT a hard wall-clock cap/;
const HARD_TIMEOUT_FILE_VALUE = '9';
const REFUSED_FLAG = /is not allowed/;
const blockedInProbe = new RegExp(`blocked even under ${PROBE_SETTING}=${FLAG_ENABLED}`);
const wireTierRows = [
  { title: 'a model flag refuses before delegation', tokens: ALWAYS_BLOCKED.find(([flag]) => flag === MODEL_FLAG), environment: {}, diagnostic: REFUSED_FLAG },
  { title: 'an always-blocked sandbox flag stays blocked in a probe', tokens: ALWAYS_BLOCKED[0], environment: PROBE_ENVIRONMENT, diagnostic: blockedInProbe },
  { title: 'a context flag refuses without a probe', tokens: PROBE_RELAXABLE[0], environment: {}, diagnostic: REFUSED_FLAG },
];
const RESUME_LAST_ARGUMENTS = [RESUME_LAST, STANDARD_INPUT];
const resumePositional = formatArgumentLinePattern(RESUME_SESSION);
const CUSTOM_SESSION = 'mysess';
const CUSTOM_SESSION_IDENTIFIER = 'sess-custom';
const SESSION_FORBIDDEN = /session id/i;
const ZERO_DIGIT_SESSION_IDENTIFIER = 'sess-01';
const SIDECAR_RUNS = [
  { title: '--resume-last reads the session id from the sidecar', kind: DEFAULT_SIDECAR, sessionIdentifier: SIDECAR_SESSION },
  { title: '--resume-last honours CODEX_SESSION_FILE', kind: CUSTOM_SIDECAR, sessionIdentifier: CUSTOM_SESSION_IDENTIFIER },
  { title: 'a valid id containing the ASCII digit 0 gets no false NUL refusal', kind: ZERO_DIGIT_SIDECAR, sessionIdentifier: ZERO_DIGIT_SESSION_IDENTIFIER },
];
const cleanCaptureFlags = [cleanOutputArgument, jsonArgument, colorArgument, hideReasoningArgument, new RegExp(MODEL_REASONING_SUMMARY_CONFIGURATION)];
const highEffortArgument = new RegExp(`${MODEL_REASONING_EFFORT_KEY}=${HIGH_EFFORT}`);
const workspaceSandboxArgument = new RegExp(`${SANDBOX_MODE_KEY}=${WORKSPACE_WRITE_SANDBOX}`);

const resumePolicy = [
  formatArgumentLinePattern(RESUME_SUBCOMMAND), ignoreUserConfiguration, highEffortArgument, workspaceSandboxArgument,
  approvalPolicyArgument, new RegExp(escapeRegex(NETWORK_ACCESS_KEY) + '=' + NETWORK_ACCESS_OFF),
];
const RESUME_ACCEPTED_FLAGS = [
  LAST_FLAG, '--all', CONFIGURATION_FLAG, LONG_CONFIGURATION_FLAG, ENABLE_FLAG, '-i', '--image', '--strict-config', DISABLE_FLAG,
  MODEL_FLAG, LONG_MODEL_FLAG, SANDBOX_BYPASS_FLAG, HOOK_TRUST_BYPASS_FLAG,
  SKIP_GIT_REPO_CHECK_FLAG, EPHEMERAL_FLAG, IGNORE_USER_CONFIGURATION_FLAG, IGNORE_RULES_FLAG,
  OUTPUT_SCHEMA_FLAG, JSON_FLAG, OUTPUT_FLAG, OUTPUT_LAST_MESSAGE_FLAG, SHORT_HELP, HELP,
];
const SHADOWED_DIRNAME_ENV = 'BASH_FUNC_dirname%%';
const SHADOWED_BASENAME_ENV = 'BASH_FUNC_basename%%';
const SHADOWED_DIRNAME_SCRIPT = '() { echo /shadowed; }';
const SHADOWED_BASENAME_SCRIPT = '() { echo shadowed; }';

const GIT_PROBE_CAPTURE_FILE = 'git-probe-result';
const RELATIVE_GIT = 'relgit';
const GIT_BARE_READ_EXIT = 1;
const GIT_CONFIG_USAGE_EXIT = 129;
const GIT_WRITE_REFUSED_EXIT = 13;
const GIT_READ_OUTCOMES = [
  [GIT_STATUS_PROBE, SUCCESS], [GIT_DIFF_PROBE, SUCCESS], [GIT_DIRECTORY_READ_PROBE, SUCCESS], [GIT_CONFIGURATION_READ_PROBE, SUCCESS], [GIT_BARE_PROBE, GIT_BARE_READ_EXIT],
  [GIT_CONFIG_READ_PROBE, SUCCESS], [GIT_CONFIG_LIST_PROBE, SUCCESS], [GIT_CONFIG_BARE_PROBE, GIT_CONFIG_USAGE_EXIT],
];
const GIT_WRITE_OUTCOMES = [
  [GIT_COMMIT_PROBE, GIT_WRITE_REFUSED_EXIT], [GIT_ADD_PROBE, GIT_WRITE_REFUSED_EXIT], [GIT_CHECKOUT_PROBE, GIT_WRITE_REFUSED_EXIT], [GIT_UNKNOWN_PROBE, GIT_WRITE_REFUSED_EXIT], [GIT_CONFIG_WRITE_PROBE, GIT_WRITE_REFUSED_EXIT],
  [GIT_CONFIG_BYPASS_PROBE, GIT_WRITE_REFUSED_EXIT], [GIT_SYMBOLIC_REFERENCE_WRITE_PROBE, GIT_WRITE_REFUSED_EXIT], [GIT_REFLOG_WRITE_PROBE, GIT_WRITE_REFUSED_EXIT],
];
const PROMPT_MARKER = 'PROMPT_FROM_FILE_MARKER';
const BLANK_TASK = '   \n';
const EMPTY_INSTRUCTION_DIAGNOSTIC = /empty plan\/instruction/;
const RESUMED_DIAGNOSTIC = /resumed/;

const execWrapperSource = readWrapperSource(execWrapperPath);
const formatPassthrough = (tokens) => [STANDARD_INPUT, ARGUMENT_SEPARATOR, ...tokens];
const assertResumePolicy = (capturedArgumentText) => {
  assert.ok(capturedArgumentText.split(NEWLINE).includes(codexManifest.posture.model), capturedArgumentText);
  for (const pattern of resumePolicy) assert.match(capturedArgumentText, pattern);
};

const passthroughRows = [
  ...ALWAYS_BLOCKED.flatMap((tokens) => [
    [`always rejects ${tokens[0]} (no probe)`, tokens, {}, REFUSED_FLAG],
    [`still rejects ${tokens[0]} even under CODEX_PROBE=1`, tokens, PROBE_ENVIRONMENT, blockedInProbe],
  ]),
  ...PROBE_RELAXABLE.map((tokens) => [`rejects ${tokens[0]} for a real run (no probe)`, tokens, {}, REFUSED_FLAG]),
];

describe('codex-exec.sh — passthrough guard, two tiers (1.1) — spec:bridge-model/S7', () => {
  for (const [title, tokens, environmentOverrides, diagnostic] of passthroughRows) {
    it(title, () => {
      const execution = runPassthrough(execWrapperSource, { argumentsList: tokens, environment: environmentOverrides });
      assert.equal(execution.status, REFUSED_EXIT, execution.stderr);
      assert.match(execution.stderr, diagnostic);
    });
  }

  for (const { title, tokens, environment: environmentOverrides, diagnostic } of wireTierRows) {
    it(title, () => assertPreSpendRefusal(runExec(makeSandbox(), { argumentsList: formatPassthrough(tokens), environment: environmentOverrides }), { diagnostic }));
  }

});

describe('codex-exec.sh — subscription / config isolation (invariant)', () => {
  it('clears every *_API_KEY + OPENAI_BASE_URL and passes --ignore-user-config', () => {
    const execution = runExec(makeSandbox(), { environment: BILLING_KEYS });
    assertSuccess(execution);
    for (const key of BILLING_CAPTURE_KEYS) assert.match(execution.capturedEnvironment, formatArgumentLinePattern(`${key}=${captureKeyUnset}`));
    assert.match(execution.capturedArgumentText, ignoreUserConfiguration);
  });
});

describe('codex-exec.sh — clean output + session capture (1.2)', () => {
  const freshCapture = { fixture: undefined, execution: undefined };
  before(() => {
    freshCapture.fixture = makeSandbox();
    freshCapture.execution = runExec(freshCapture.fixture);
    assertSuccess(freshCapture.execution);
  });
  it('prints ONLY the final message, not the JSON event stream', () => {
    assert.match(freshCapture.execution.stdout, finalMessagePattern);
    assert.doesNotMatch(freshCapture.execution.stdout, THREAD_STARTED);
  });

  it('passes the clean-capture flags to codex', () => {
    for (const flag of cleanCaptureFlags) assert.match(freshCapture.execution.capturedArgumentText, flag);
  });

  it('captures the session id to the default sidecar and stderr', () => {
    assert.equal(readOptionalFile(join(freshCapture.fixture.repository, SESSION_SIDECAR)).trim(), DEFAULT_SESSION);
    assert.match(freshCapture.execution.stderr, sessionDiagnostic);
  });

  it('honours CODEX_SESSION_FILE and leaves the default sidecar untouched', () => {
    const fixture = makeSandbox();
    const customSidecarPath = join(fixture.repository, CUSTOM_SESSION);
    assertSuccess(runExec(fixture, { environment: { [SESSION_FILE_ENV]: customSidecarPath } }));
    assert.equal(readOptionalFile(customSidecarPath).trim(), DEFAULT_SESSION);
    assert.equal(existsSync(join(fixture.repository, SESSION_SIDECAR)), false);
  });

  it('falls back to the trace tail when the final-message file is missing', () => {
    const execution = runExec(makeSandbox(), { environment: { [CODEX_FAKE_NO_OUT_ENV]: FLAG_ENABLED } });
    assertSuccess(execution);
    assert.match(execution.stderr, MISSING_FINAL_MESSAGE);
    assert.match(execution.stdout, TURN_COMPLETED);
  });

  it('on a codex failure, prints the trace tail to stderr and exits codex code', () => {
    const execution = runExec(makeSandbox(), { environment: { [CODEX_FAKE_EXIT_ENV]: String(FAKE_DELEGATION_FAILURE_EXIT) } });
    assert.equal(execution.status, FAKE_DELEGATION_FAILURE_EXIT, execution.stderr);
    assert.match(execution.stderr, execFailureDiagnostic);
    assert.match(execution.stderr, THREAD_STARTED);
    assert.doesNotMatch(execution.stderr, NESTED_WARNING);
  });

  it('warns (never silently) when the session sidecar cannot be written', () => {
    const fixture = makeSandbox();
    const blocker = join(fixture.repository, SIDECAR_BLOCKER_FILE);
    writeFileSync(blocker, SIDECAR_BLOCKER_CONTENT);
    const execution = runExec(fixture, { environment: { [SESSION_FILE_ENV]: join(blocker, SIDECAR_NAME) } });
    assertSuccess(execution);
    assert.match(execution.stderr, SIDECAR_WRITE_FAILURE);
    assert.match(execution.stderr, sessionDiagnostic);
  });
});

describe('codex-exec.sh — leaner prompt (1.4)', () => {
  it('directive obeys AGENTS.md from context without a read-AGENTS action', () => {
    const execution = runExec(makeSandbox());
    assertSuccess(execution);
    assert.match(execution.capturedInput, agentsContextDirective);
    assert.doesNotMatch(execution.capturedInput, readAgentsDirective);
    assert.match(execution.capturedInput, standardInputTaskPattern);
  });
});

describe('codex-exec.sh — hard timeout (1.3)', () => {
  it('passes the environment cap to delegation over the file cap and reports exit 124', () => {
    const fixture = makeSandbox();
    writeSettings(fixture, `${HARD_TIMEOUT_SETTING}=${HARD_TIMEOUT_FILE_VALUE}\n`);
    const environment = configureDelegationTimeout(fixture);
    const execution = runExec(fixture, { environment: { ...environment, [HARD_TIMEOUT_SETTING]: HARD_TIMEOUT_FOR_TEST } });
    assertDelegationTimeout(execution, { environment, duration: HARD_TIMEOUT_FOR_TEST });
  });

  it('a codex that ends with 137 keeps 137 and prints only the forced-kill lines: a wrapper that still names the cap is caught', () => {
    const execution = runExec(makeSandbox(), { environment: { [CODEX_FAKE_EXIT_ENV]: String(FORCED_KILL_EXIT) } });
    assertForcedKill(execution, EXEC_ROLE);
  });

  it('warns and runs uncapped when neither timeout nor gtimeout is on PATH', () => {
    const fixture = makeSandbox();
    const execution = runExec(fixture, { path: buildUncappedPath(fixture) });
    assertSuccess(execution);
    assert.match(execution.stderr, UNCAPPED_WARNING);
    assert.match(execution.stderr, uncappedExecBanner);
    assert.match(execution.stdout, finalMessagePattern);
  });
});

const resumeArgumentRefusals = [
  { title: '--resume-last with no sidecar STOPs (never guesses)', argumentsList: RESUME_LAST_ARGUMENTS, input: STANDARD_INPUT_TASK, diagnostic: /no session sidecar/ },
  { title: '--resume with no id STOPs', argumentsList: [RESUME, STANDARD_INPUT], input: STANDARD_INPUT_TASK, diagnostic: new RegExp(`${RESUME} needs a <session-id>`) },
  { title: 'rejects an empty resumed instruction', argumentsList: EXPLICIT_RESUME_ARGUMENTS, input: BLANK_TASK, diagnostic: /empty resumed/ },
  { title: 'resume takes no passthrough flags', argumentsList: [...EXPLICIT_RESUME_ARGUMENTS, ARGUMENT_SEPARATOR, ...PROBE_RELAXABLE[0]], input: STANDARD_INPUT_TASK, diagnostic: /resume modes take no extra flags/ },
];
const SIDECAR_IDENTIFIER_REFUSALS = [
  { title: '--resume-last with an EMPTY sidecar STOPs (no blank id)', sessionIdentifiers: ['   '], diagnostic: /sidecar.*is empty/ },
  { title: 'a HOSTILE SIDECAR-READ session id refuses pre-spend the same way', sessionIdentifiers: ['evil$(touch pwned)'], diagnostic: SESSION_FORBIDDEN },
  { title: 'a FLAG-SHAPED sidecar id (leading dash) refuses at the grammar — never reaches codex as an option', sessionIdentifiers: [LAST_FLAG, '-x'], diagnostic: SESSION_FORBIDDEN },
  { title: 'a sidecar carrying a NUL byte refuses pre-spend — bash would silently repair it into a valid id', sessionIdentifiers: ['sess-\0target'], diagnostic: /NUL/i },
  { title: 'a sidecar id with inner WHITESPACE refuses — never silently repaired into a different id', sessionIdentifiers: ['sess bad', 'sess\tbad'], diagnostic: SESSION_FORBIDDEN },
];

const runResumeRefusal = (fixture, { argumentsList = RESUME_LAST_ARGUMENTS, input = STANDARD_INPUT_TASK, diagnostic }) => {
  const execution = runExec(fixture, { argumentsList, input });
  assertPreSpendRefusal(execution, { diagnostic });
};

const runSidecar = (fixture, { file, sessionIdentifier, environment: environmentOverrides }) => {
  writeFileSync(file, `${sessionIdentifier}\n`);
  const execution = runExec(fixture, { argumentsList: RESUME_LAST_ARGUMENTS, environment: environmentOverrides });
  assertSuccess(execution);
  return execution;
};

const assertSidecarRun = ({ kind, sessionIdentifier }) => {
  const fixture = makeSandbox();
  const file = join(fixture.repository, SESSION_SIDECAR);
  const sessionBannerPattern = formatResumeSessionPattern(sessionIdentifier);
  switch (kind) {
    case DEFAULT_SIDECAR: {
      const execution = runSidecar(fixture, { file, sessionIdentifier });
      assert.ok(execution.capturedArgumentText.split(NEWLINE).includes(sessionIdentifier));
      return assert.match(execution.stderr, sessionBannerPattern);
    }
    case CUSTOM_SIDECAR: {
      const customFile = join(fixture.repository, CUSTOM_SESSION);
      const execution = runSidecar(fixture, { file: customFile, sessionIdentifier, environment: { [SESSION_FILE_ENV]: customFile } });
      return assert.ok(execution.capturedArgumentText.split(NEWLINE).includes(sessionIdentifier));
    }
    case ZERO_DIGIT_SIDECAR:
      return assert.match(runSidecar(fixture, { file, sessionIdentifier }).stderr, sessionBannerPattern);
    default:
      return assert.fail(`unknown sidecar run kind: ${kind}`);
  }
};

describe('codex-exec.sh — resume entrypoint restates every invariant (3.1)', () => {
  const capture = { resume: undefined };
  before(() => {
    const fixture = makeSandbox();
    const { environment, bannerRoot } = describeTemporaryFallback(fixture);
    const execution = runExec(fixture, { argumentsList: EXPLICIT_RESUME_ARGUMENTS, input: RESUME_TASK, environment });
    assertSuccess(execution);
    capture.resume = { execution, bannerRoot };
  });
  it('every flag the resume lane sends is one the REAL `codex exec resume` accepts', () => {
    const flags = capture.resume.execution.capturedArgumentText.split(NEWLINE).filter((argument) => argument.startsWith(FLAG_PREFIX) && argument !== STANDARD_INPUT);
    assert.ok(flags.length > 0);
    for (const flag of flags) assert.ok(RESUME_ACCEPTED_FLAGS.includes(flag), `unsupported resume flag ${flag}`);
  });

  it('--resume <id> on a fallback run: composes `exec resume <id>` with the full restated policy', () => {
    const { execution, bannerRoot } = capture.resume;
    assert.match(execution.capturedArgumentText, resumePositional);
    assertResumePolicy(execution.capturedArgumentText);
    assert.ok(execution.stderr.includes(formatTemporaryFallbackBannerPart(bannerRoot)), execution.stderr);
    assert.match(execution.stdout, finalMessagePattern);
  });

  it('resume composes the unified capture — -o and --json, and NOT --color (which it rejects)', () => {
    const { execution } = capture.resume;
    assert.match(execution.capturedArgumentText, cleanOutputArgument);
    assert.match(execution.capturedArgumentText, jsonArgument);
    assert.doesNotMatch(execution.capturedArgumentText, colorArgument);
    assert.match(execution.stdout, finalMessagePattern);
  });

  for (const row of SIDECAR_RUNS) it(row.title, () => assertSidecarRun(row));
  for (const row of resumeArgumentRefusals) it(row.title, () => runResumeRefusal(makeSandbox(), row));
  it('a HOSTILE/malformed EXPLICIT session id refuses pre-spend (no codex invocation)', () => {
    for (const sessionIdentifier of ['evil;rm -rf /', SPACED_IDENTIFIER, 'x\u0001y']) {
      runResumeRefusal(makeSandbox(), { argumentsList: [RESUME, sessionIdentifier, STANDARD_INPUT], diagnostic: SESSION_FORBIDDEN });
    }
  });
  for (const { title, sessionIdentifiers, diagnostic } of SIDECAR_IDENTIFIER_REFUSALS) {
    it(title, () => {
      for (const sessionIdentifier of sessionIdentifiers) {
        const fixture = makeSandbox();
        writeSession(fixture, sessionIdentifier);
        runResumeRefusal(fixture, { diagnostic });
      }
    });
  }

  it('resume never sets --ephemeral', () => {
    assert.doesNotMatch(capture.resume.execution.capturedArgumentText, new RegExp(EPHEMERAL_FLAG));
  });

  it('resume keeps the FULL restated policy plus the tier when set (2.3.0)', () => {
    const execution = runExec(makeSandbox(), { argumentsList: EXPLICIT_RESUME_ARGUMENTS, environment: PRIORITY_ENVIRONMENT });
    assertSuccess(execution);
    assertResumePolicy(execution.capturedArgumentText);
    assert.match(execution.capturedArgumentText, serviceTierArgument);
  });

  it('resume without the tier carries no service_tier flag (2.3.0)', () => {
    assert.doesNotMatch(capture.resume.execution.capturedArgumentText, anyTierArgument);
  });

});

const formatProbeLinePattern = (probe, status) => formatArgumentLinePattern(`${probe}=${status}`);
const probeGit = (fixture, options) => {
  const gitProbeCapture = join(fixture.root, GIT_PROBE_CAPTURE_FILE);
  const execution = runExec(fixture, { ...options, environment: {
    ...options?.environment, [CODEX_FAKE_GIT_PROBE_ENV]: FLAG_ENABLED, [CODEX_FAKE_GIT_RESULT_ENV]: gitProbeCapture,
  } });
  assertSuccess(execution);
  return readOptionalFile(gitProbeCapture);
};

describe('codex-exec.sh — enforced git-write boundary shim (3.2)', () => {
  it('passes read-only verbs, blocks writes/unknown/config-writes; no env bypass', () => {
    const gitProbeOutput = probeGit(makeSandbox());
    assert.match(gitProbeOutput, formatProbeLinePattern(REAL_GIT_PROBE, KEY_UNSET));
    for (const [command, status] of [...GIT_READ_OUTCOMES, ...GIT_WRITE_OUTCOMES]) {
      assert.match(gitProbeOutput, formatProbeLinePattern(command, status));
    }
  });

  it('a RELATIVE first PATH git entry + shadowed dirname/basename still bakes an ABSOLUTE real git into the shim', () => {
    const fixture = makeSandbox();
    const gitExecutable = resolveHostBinary(GIT);
    const relativeBinaryDirectory = join(fixture.repository, RELATIVE_GIT);
    mkdirSync(relativeBinaryDirectory);
    writeExecutable(join(relativeBinaryDirectory, GIT), `${SHELL_HEAD}\n` + formatExecShim(gitExecutable));
    const gitProbeOutput = probeGit(fixture, {
      path: joinPath(RELATIVE_GIT, buildSandboxPath(fixture)),
      environment: { [SHADOWED_DIRNAME_ENV]: SHADOWED_DIRNAME_SCRIPT, [SHADOWED_BASENAME_ENV]: SHADOWED_BASENAME_SCRIPT },
    });
    assert.match(gitProbeOutput, formatProbeLinePattern(CD_AWAY_PROBE, SUCCESS));
  });
});

const MISSING_GIT_PREFLIGHT_INDEX = 1;
const preflightRows = commonPreflightRows.toSpliced(MISSING_GIT_PREFLIGHT_INDEX, 0,
  { kind: PREFLIGHT_KIND.missingGit, title: 'STOPs with 127 when git is not on PATH', status: COMMAND_NOT_FOUND_EXIT, diagnostic: formatMissingCommandPattern(GIT) }
);
const runPreflight = (row) => {
  const { fixture, options } = preparePreflight({ kind: row.kind });
  assertPreSpendRefusal(runExec(fixture, options), row);
};

describe('codex-exec.sh — environment preflight (fail fast, before a run)', () => {
  for (const row of preflightRows) it(row.title, () => runPreflight(row));
});

const STRAY_ARGUMENT = 'stray';
const MISSING_TASK_FILE = 'no-such-file.md';
const SAMPLE_PASSTHROUGH_FLAG = '--foobar';
const argumentRefusals = [
  { title: 'prints usage and STOPs (exit 2) with no arguments', argumentsList: [], input: STANDARD_INPUT_TASK, diagnostic: USAGE_DIAGNOSTIC },
  { title: 'STOPs on a stray extra argument without the -- separator', argumentsList: [STANDARD_INPUT, STRAY_ARGUMENT], input: STANDARD_INPUT_TASK, diagnostic: formatUnexpectedArgumentPattern(STRAY_ARGUMENT) },
  { title: 'STOPs (exit 2) when the prompt path is neither - nor a file', argumentsList: [MISSING_TASK_FILE], input: EMPTY, diagnostic: new RegExp(`'${escapeRegex(MISSING_TASK_FILE)}' is not a file`) },
  { title: '--resume-last with no prompt argument STOPs (missing <plan-file>)', argumentsList: [RESUME_LAST], input: EMPTY, diagnostic: /missing <plan-file/ },
];

describe('codex-exec.sh — argument & prompt-source dispatch', () => {
  for (const { title, argumentsList, input, diagnostic } of argumentRefusals) {
    it(title, () => {
      const execution = runExec(makeSandbox(), { argumentsList, input });
      assertPreSpendRefusal(execution, { diagnostic });
    });
  }

  it('STOPs on an empty task in normal mode (no "resumed" wording)', () => {
    const execution = runExec(makeSandbox(), { argumentsList: [STANDARD_INPUT], input: BLANK_TASK });
    assertPreSpendRefusal(execution, { diagnostic: EMPTY_INSTRUCTION_DIAGNOSTIC });
    assert.doesNotMatch(execution.stderr, RESUMED_DIAGNOSTIC);
  });

  it('passes an allowed (non-blocked) passthrough flag through to codex', () => {
    const execution = runExec(makeSandbox(), { argumentsList: formatPassthrough([SAMPLE_PASSTHROUGH_FLAG, SAMPLE_PASSTHROUGH_VALUE]), input: STANDARD_INPUT_TASK });
    assertSuccess(execution);
    assert.match(execution.capturedArgumentText, formatArgumentLinePattern(SAMPLE_PASSTHROUGH_FLAG));
  });

  it('reads the task from a prompt FILE (not just stdin)', () => {
    const fixture = makeSandbox();
    writeFileSync(join(fixture.repository, TASK_FILE), `${PROMPT_MARKER}\n`);
    const execution = runExec(fixture, { argumentsList: [TASK_FILE], input: EMPTY });
    assertSuccess(execution);
    assert.ok(execution.capturedInput.includes(PROMPT_MARKER));
  });
});

describe('codex-exec.sh — session id absent', () => {
  it('writes no sidecar and no session line when codex emits no thread id', () => {
    const fixture = makeSandbox();
    const execution = runExec(fixture, { environment: { [CODEX_FAKE_NO_THREAD_ENV]: FLAG_ENABLED } });
    assertSuccess(execution);
    assert.equal(existsSync(join(fixture.repository, SESSION_SIDECAR)), false);
    assert.doesNotMatch(execution.stderr, sessionLineDiagnostic);
    assert.match(execution.stdout, finalMessagePattern);
  });
});
