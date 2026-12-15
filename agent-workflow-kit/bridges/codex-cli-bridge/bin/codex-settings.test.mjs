import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import {
  NEWLINE, RECURSIVE,
} from './codex-fixtures-harness.test.mjs';
import { composeBashSource, extractAssignment, extractFunction, readWrapperSource, runExtractedBash } from './codex-source-extract.test.mjs';
import {
  anyTierArgument, EXEC_NAME, HARD_TIMEOUT_FOR_TEST, INVALID_TIER_DIAGNOSTIC, REVIEW_NAME,
  HARD_TIMEOUT_SETTING, PAYLOAD_LIMIT_SETTING, TIER_SETTING, HIGH_EFFORT, INLINE_CHANGE_SET,
  SMALL_REVIEW_PAYLOAD_LIMIT, INVALID_TIER_VALUE, EXEC_ROLE, REVIEW_ROLE,
  EXEC_DEFAULT_TIMEOUT_SECONDS, PRIORITY_TIER, CONFIGURATION_DIRECTORY_ENV, SETTINGS_FILE, FLAG_ENABLED,
  POSTURE_KEY, SETTINGS_FILE_FUNCTION, READ_POSTURE_FUNCTION,
  INVALID_VALUE_WARNING, formatInvalidSettingPattern, POSTURE_BANNER_PREFIX, MODEL_PREFIX, EFFORT_PREFIX, TIER_PREFIX, formatExecTimeoutBannerPattern,
} from './codex-wrapper-vocabulary.test.mjs';
import {
  EMPTY, precomputedDiffPattern, serviceTierArgument, SUCCESS, assertDelegationTimeout,
  assertSameMembers, buildFixtureEnvironment, codexManifest, configureDelegationTimeout, createWrapperSuite,
  escapeRegex, execWrapperPath, readManifest, readReviewReceipts, resolveSettingsFile, reviewWrapperPath, runExec,
  runReview, writeFifo, writeLargeReviewFile, writeSettings,
} from './codex-wrapper-harness.test.mjs';

const { makeSandbox, makeBareSandbox, makeReviewSandbox } = createWrapperSuite();
const APPLIED = 'AW_SETTINGS_APPLIED';
const SETTINGS_WARNING = /bridge settings/;
const UNREADABLE = /unreadable or not a regular file/;
const EFFECTIVE_TIMEOUT_FUNCTION = 'aw_effective_timeout';
const TIMEOUT_LABEL_FUNCTION = 'aw_timeout_label';
const TIMEOUT_CALL = `${TIMEOUT_LABEL_FUNCTION} /fake/timeout "$(${EFFECTIVE_TIMEOUT_FUNCTION} ${HARD_TIMEOUT_SETTING} ${EXEC_DEFAULT_TIMEOUT_SECONDS})"`;
const KNOWN_SETTINGS_FUNCTION = 'aw_settings_known';
const VALIDATE_SETTINGS_FUNCTION = 'aw_settings_valid';
const APPLY_SETTINGS_FUNCTION = 'aw_apply_settings';
const RANGE_VALIDATION_FUNCTION = 'aw_int_in_range';
const SETTINGS_CALL = APPLY_SETTINGS_FUNCTION + NEWLINE + 'printf "%s" "$' + `{${TIER_SETTING}-}"`;
const rangeValidationPrefix = String.raw`${RANGE_VALIDATION_FUNCTION} "\$v" `;
const SETTINGS_FUNCTIONS = [
  SETTINGS_FILE_FUNCTION, KNOWN_SETTINGS_FUNCTION, RANGE_VALIDATION_FUNCTION, VALIDATE_SETTINGS_FUNCTION, APPLY_SETTINGS_FUNCTION,
  READ_POSTURE_FUNCTION, EFFECTIVE_TIMEOUT_FUNCTION, TIMEOUT_LABEL_FUNCTION,
];
const INVALID_TIMEOUT_VALUES = ['abc', '0', '999999999'];
const UNKNOWN_SETTING_TEXT = 'TOTALLY_UNKNOWN=1\nTOTALLY_UNKNOWN=2\n';
const MALFORMED_SETTING_TEXT = '# a comment\n\nNOT A KEY VALUE LINE\n';
const OWNER_UNREADABLE = 0o000;
const UNKNOWN_WARNING = /unknown key 'TOTALLY_UNKNOWN'/g;
const MALFORMED_WARNING = /malformed line/g;
const appliedSettingsPattern = new RegExp(`^${APPLIED}="([^"]*)"$`);
const knownSettingsPattern = new RegExp(String.raw`${KNOWN_SETTINGS_FUNCTION}\(\) \{\n  case " ([^"]+) " in`);
const VALIDATION_ARM = /^    ([A-Z][A-Z0-9_]*)\)/gm;
const JEV_MODEL_SETTING = 'JEV_MODEL';
const OTHER_SETTING_TEXT = `${PAYLOAD_LIMIT_SETTING}=${SMALL_REVIEW_PAYLOAD_LIMIT}\nAGY_HARD_TIMEOUT=30m\nAGY_REVIEW_ALLOW_ADDDIR=1\n`;
const LARGE_PAYLOAD_LIMIT = '5000000';
const ROOT_USER_ID = 0;
const AGY_BRIDGE_PATH = '../antigravity-cli-bridge';
const JEV_BRIDGE_PATH = '../typesafe-jev-bridge';
const SUBSTITUTION_FILE = 'substitution';
const BACKTICKS_FILE = 'backticks';
const INERT_SETTING_KEY = 'EVIL_KEY';
const RELOCATED_CONFIGURATION_DIRECTORY = 'relocated';
const DIRECTORY_ERROR = /Is a directory/;
const SINGLE_WARNING = 1;
const SECONDS_SUFFIX = 's';
const FLAG_DISABLED = '0';
const ZERO_SETTING_KEYS = 0;
const DOUBLE_QUOTE = '"';
const RANGE_VALIDATION_SUFFIX = '\\b';
const DURATION_PATTERN_VARIABLE = '$dur_re';
const ZERO_DURATION_PATTERN_VARIABLE = '$zero_re';
const MULTILINE = 'm';
const SETTING_KEY_SEPARATOR = /\s+/;
const INERT_SETTINGS_DIAGNOSTIC = 'file content must be parsed, never evaluated';
const MISSING_REGISTRY_DIAGNOSTIC = KNOWN_SETTINGS_FUNCTION + ' registry case not found';
const settingsFilenamePattern = new RegExp(escapeRegex(basename(SETTINGS_FILE)));

const execWrapperSource = readWrapperSource(execWrapperPath);
const appliedAssignment = extractAssignment(execWrapperSource, APPLIED);
const settingsSource = composeBashSource(execWrapperSource, [
  appliedAssignment, ...SETTINGS_FUNCTIONS.map((name) => extractFunction(execWrapperSource, name)),
]);
const isRoot = typeof process.getuid === 'function' && process.getuid() === ROOT_USER_ID;
const allSettings = [codexManifest, readManifest(AGY_BRIDGE_PATH), readManifest(JEV_BRIDGE_PATH)]
  .flatMap((manifest) => manifest.settings ?? []);
const validatedSettings = allSettings.filter((setting) => setting.kind !== POSTURE_KEY);
const formatSetting = (key, setting) => `${key}=${setting}${NEWLINE}`;
const formatTier = (tier) => formatSetting(TIER_SETTING, tier);
const prioritySetting = formatTier(PRIORITY_TIER);

const assertOneWarning = (execution, pattern) => assert.equal((execution.stderr.match(pattern) ?? []).length, SINGLE_WARNING, execution.stderr);
const assertQuiet = (execution) => assert.equal(execution.stderr, EMPTY);
const assertDefault = (execution) => assert.equal(execution.stdout, EMPTY);
const assertPriority = (execution) => assert.equal(execution.stdout, PRIORITY_TIER);

const applySettings = (fixture, overrides = {}) => runExtractedBash({
  source: settingsSource, call: SETTINGS_CALL, environment: { ...buildFixtureEnvironment(fixture), ...overrides }, workingDirectory: fixture.repository,
});

const writeInertSettings = (fixture) => {
  const substitution = join(fixture.root, SUBSTITUTION_FILE);
  const backticks = join(fixture.root, BACKTICKS_FILE);
  writeSettings(fixture, formatTier(`$(touch "${substitution}")`) + formatSetting(INERT_SETTING_KEY, `\x60touch "${backticks}"\x60`));
  return [substitution, backticks];
};

const writeUnreadableSettings = (fixture) => chmodSync(writeSettings(fixture, prioritySetting), OWNER_UNREADABLE);
const writeSettingsDirectory = (fixture) => mkdirSync(resolveSettingsFile(fixture), RECURSIVE);
const writeSettingsFifo = (fixture) => {
  const file = resolveSettingsFile(fixture);
  mkdirSync(dirname(file), RECURSIVE);
  writeFifo(fixture, file);
};

const prepareRelocatedSettings = (fixture) => {
  const configurationDirectory = join(fixture.root, RELOCATED_CONFIGURATION_DIRECTORY);
  writeSettings({ configurationDirectory }, prioritySetting);
  return { [CONFIGURATION_DIRECTORY_ENV]: configurationDirectory };
};

const assertUnknownWarning = (execution) => {
  assertOneWarning(execution, UNKNOWN_WARNING);
  assert.match(execution.stderr, settingsFilenamePattern);
  assertDefault(execution);
};
const assertMalformedWarning = (execution) => {
  assertOneWarning(execution, MALFORMED_WARNING);
  assertPriority(execution);
};
const assertUnreadableWarning = (execution) => {
  assert.match(execution.stderr, UNREADABLE);
  assert.doesNotMatch(execution.stderr, DIRECTORY_ERROR);
  assertDefault(execution);
};

const SETTINGS_FILE_TEXT = 'file-text';
const SETTINGS_PREPARED = 'prepared';
const SETTINGS_RELOCATED = 'relocated-settings';
const invalidTierPattern = new RegExp(`${INVALID_VALUE_WARNING} '${INVALID_TIER_VALUE}'`);
const execFileTimeoutPattern = formatExecTimeoutBannerPattern(HARD_TIMEOUT_FOR_TEST + SECONDS_SUFFIX);
const settingsRows = [
  { kind: SETTINGS_FILE_TEXT, skip: false, title: "another wrapper's / another bridge's valid key is skipped silently", text: OTHER_SETTING_TEXT, check: (execution) => { assertQuiet(execution); assertDefault(execution); } },
  { kind: SETTINGS_FILE_TEXT, skip: false, title: 'a truly unknown key warns ONCE naming the file; the run is unaffected', text: UNKNOWN_SETTING_TEXT, check: assertUnknownWarning },
  { kind: SETTINGS_FILE_TEXT, skip: false, title: 'duplicate key → the LAST occurrence wins (invalid then valid → applied, no warning)', text: formatTier(INVALID_TIER_VALUE) + prioritySetting, check: (execution) => { assertPriority(execution); assertQuiet(execution); } },
  { kind: SETTINGS_FILE_TEXT, skip: false, title: 'duplicate key → the LAST occurrence wins (valid then invalid → warned + default)', text: prioritySetting + formatTier(INVALID_TIER_VALUE), check: (execution) => {
    assert.match(execution.stderr, invalidTierPattern);
    assertDefault(execution);
  } },
  { kind: SETTINGS_FILE_TEXT, skip: false, title: 'malformed lines warn and are ignored; comments and blank lines are silent', text: MALFORMED_SETTING_TEXT + prioritySetting, check: assertMalformedWarning },
  { kind: SETTINGS_PREPARED, title: 'an existing-but-unreadable file warns loudly and falls back to built-ins', prepare: writeUnreadableSettings, check: assertUnreadableWarning, skip: isRoot },
  { kind: SETTINGS_PREPARED, skip: false, title: 'a settings line can NEVER execute code (command-substitution payload inert)', prepare: writeInertSettings, check: (execution, paths) => {
    assert.equal(paths.some((file) => existsSync(file)), false, INERT_SETTINGS_DIAGNOSTIC);
    assertDefault(execution);
  } },
  { kind: SETTINGS_PREPARED, skip: false, title: 'a DIRECTORY at the settings path warns loudly and falls back to built-ins (no crash)', prepare: writeSettingsDirectory, check: assertUnreadableWarning },
  { kind: SETTINGS_PREPARED, skip: false, title: 'a FIFO at the settings path warns and falls back (never opened — no pre-timeout hang)', prepare: writeSettingsFifo, check: assertUnreadableWarning },
  { kind: SETTINGS_RELOCATED, skip: false, title: 'XDG_CONFIG_HOME relocates the settings file', relocate: prepareRelocatedSettings, check: assertPriority },
];

const runSettingsRow = (fixture, settingsScenario) => {
  switch (settingsScenario.kind) {
    case SETTINGS_FILE_TEXT:
      writeSettings(fixture, settingsScenario.text);
      return { execution: applySettings(fixture) };
    case SETTINGS_PREPARED: {
      const preparationDetails = settingsScenario.prepare(fixture);
      return { execution: applySettings(fixture), prepared: preparationDetails };
    }
    case SETTINGS_RELOCATED:
      return { execution: applySettings(fixture, settingsScenario.relocate(fixture)) };
    default:
      return assert.fail(`unknown settings fixture kind: ${settingsScenario.kind}`);
  }
};

describe('codex-exec.sh — bridge settings file semantics (bridges 2.3.0)', () => {
  for (const settingsScenario of settingsRows) {
    it(`reader: ${settingsScenario.title}`, { skip: settingsScenario.skip }, () => {
      const fixture = makeBareSandbox();
      const { execution, prepared: preparationDetails } = runSettingsRow(fixture, settingsScenario);
      assert.equal(execution.status, SUCCESS, execution.stderr);
      settingsScenario.check(execution, preparationDetails);
    });
  }

  it('passes the file-set cap to exec delegation and reports exit 124', () => {
    const fixture = makeSandbox();
    writeSettings(fixture, formatSetting(HARD_TIMEOUT_SETTING, HARD_TIMEOUT_FOR_TEST));
    const environment = configureDelegationTimeout(fixture);
    const execution = runExec(fixture, { environment });
    assertDelegationTimeout(execution, { environment, duration: HARD_TIMEOUT_FOR_TEST });
    assert.match(execution.stderr, execFileTimeoutPattern);
  });

  for (const configuredTimeout of INVALID_TIMEOUT_VALUES) {
    it(`effective timeout refuses ${configuredTimeout} and renders the default`, () => {
      const execution = runExtractedBash({
        source: settingsSource, call: TIMEOUT_CALL, environment: { [HARD_TIMEOUT_SETTING]: configuredTimeout },
      });
      assert.equal(execution.status, SUCCESS, execution.stderr);
      assert.match(execution.stderr, formatInvalidSettingPattern(configuredTimeout, HARD_TIMEOUT_SETTING));
      assert.equal(execution.stdout, `${EXEC_DEFAULT_TIMEOUT_SECONDS}${SECONDS_SUFFIX}`);
    });
  }
});

const assertPriorityArgument = (argumentsText) => assert.match(argumentsText, serviceTierArgument);
const assertNoTierArgument = (argumentsText) => assert.doesNotMatch(argumentsText, anyTierArgument);
const PRIORITY_ENVIRONMENT = { [TIER_SETTING]: PRIORITY_TIER };
const EMPTY_TIER_ENVIRONMENT = { [TIER_SETTING]: EMPTY };
const execPriorityBanner = new RegExp(`^${EXEC_ROLE}${POSTURE_BANNER_PREFIX}.*${TIER_PREFIX}${PRIORITY_TIER} .*$`, MULTILINE);
const reviewPriorityBanner = new RegExp(`^${REVIEW_ROLE}${POSTURE_BANNER_PREFIX}${MODEL_PREFIX}${escapeRegex(codexManifest.posture.model)}${EFFORT_PREFIX}${HIGH_EFFORT}${TIER_PREFIX}${PRIORITY_TIER}\\b`, MULTILINE);
const DEFAULT_TIER_TITLE = 'default: no env, no file → NO service_tier flag in codex argv';
const FILE_TIER_TITLE = 'a file-set tier lands (file wins over the built-in default)';

const formatReviewTitle = (title) => `${REVIEW_ROLE}: ${title}`;
const serviceTierRows = [
  {
    execTitle: DEFAULT_TIER_TITLE, reviewTitle: formatReviewTitle(DEFAULT_TIER_TITLE),
    settings: [], environment: {}, checkArguments: assertNoTierArgument, requiredDiagnostics: [], excludedDiagnostics: [SETTINGS_WARNING],
  },
  {
    execTitle: FILE_TIER_TITLE, reviewTitle: formatReviewTitle(FILE_TIER_TITLE),
    settings: [prioritySetting], environment: {}, checkArguments: assertPriorityArgument, requiredDiagnostics: [], excludedDiagnostics: [],
  },
  {
    execTitle: 'an invalid env tier warns and runs on the standard tier (never passed to codex)',
    reviewTitle: 'an invalid env tier warns and reviews on the standard tier (never passed to codex)',
    settings: [], environment: { [TIER_SETTING]: INVALID_TIER_VALUE }, checkArguments: assertNoTierArgument,
    requiredDiagnostics: [INVALID_TIER_DIAGNOSTIC], excludedDiagnostics: [],
  },
];

const assertServiceTier = (execution, checkArguments) => {
  assert.equal(execution.status, SUCCESS, execution.stderr);
  checkArguments(execution.capturedArgumentText);
};

const checkServiceTierRow = ({ makeFixture, run }, { settings, environment, checkArguments, requiredDiagnostics, excludedDiagnostics }) => {
  const fixture = makeFixture();
  for (const text of settings) writeSettings(fixture, text);
  const execution = run(fixture, { environment });
  assertServiceTier(execution, checkArguments);
  for (const diagnostic of requiredDiagnostics) assert.match(execution.stderr, diagnostic);
  for (const diagnostic of excludedDiagnostics) assert.doesNotMatch(execution.stderr, diagnostic);
};

describe('codex-exec.sh — service tier knob (bridges 2.3.0)', () => {
  for (const row of serviceTierRows) {
    it(row.execTitle, () => checkServiceTierRow({ makeFixture: makeSandbox, run: runExec }, row));
  }

  it('env CODEX_SERVICE_TIER=priority → -c service_tier=priority reaches codex argv', () => {
    const execution = runExec(makeSandbox(), { environment: PRIORITY_ENVIRONMENT });
    assertServiceTier(execution, assertPriorityArgument);
    assert.match(execution.stderr, execPriorityBanner);
  });

  it('an EXPLICITLY EMPTY env (CODEX_SERVICE_TIER=) disables a file-set tier for one run', () => {
    const fixture = makeSandbox();
    writeSettings(fixture, prioritySetting);
    assertServiceTier(runExec(fixture, { environment: EMPTY_TIER_ENVIRONMENT }), assertNoTierArgument);
  });
});

const formatQuotedValue = (choice) => DOUBLE_QUOTE + choice + DOUBLE_QUOTE;
const validationChecks = {
  enum: (arm, { key, values }) => assert.ok(values.every((choice) => arm.includes(formatQuotedValue(choice))), key),
  integer: (arm, { key, min: minimum, max: maximum }) => assert.match(arm, new RegExp(`${rangeValidationPrefix}${minimum} ${maximum}${RANGE_VALIDATION_SUFFIX}`), key),
  boolean: (arm, { key }) => assert.ok(arm.includes(formatQuotedValue(FLAG_DISABLED)) && arm.includes(formatQuotedValue(FLAG_ENABLED)), key),
  duration: (arm, { key }) => assert.ok(arm.includes(DURATION_PATTERN_VARIABLE) && arm.includes(ZERO_DURATION_PATTERN_VARIABLE), key),
};
const assertTypedArm = (arm, setting) => {
  if (!Object.hasOwn(validationChecks, setting.kind)) assert.fail(`unknown settings kind: ${setting.kind}`);
  validationChecks[setting.kind](arm, setting);
};

const assertAppliedSettings = (assignment, wrapperName) => {
  const match = assignment.match(appliedSettingsPattern);
  assert.ok(match, `${APPLIED} not found`);
  const expectedKeys = validatedSettings.filter((setting) => setting.appliesTo.includes(wrapperName)).map((setting) => setting.key);
  assert.ok(expectedKeys.length > ZERO_SETTING_KEYS);
  const [, appliedKeys] = match;
  assertSameMembers(appliedKeys.trim().split(SETTING_KEY_SEPARATOR), expectedKeys);
};

describe('codex-exec.sh — settings surface ⟷ manifest (D6, manifest-pinned)', () => {
  it('aw_settings_known carries exactly the UNION of three bridges settings keys — spec:bridge-model/S18', () => {
    const match = extractFunction(execWrapperSource, KNOWN_SETTINGS_FUNCTION).match(knownSettingsPattern);
    assert.ok(match, MISSING_REGISTRY_DIAGNOSTIC);
    assert.ok(allSettings.some((setting) => setting.key === JEV_MODEL_SETTING));
    const [, knownKeys] = match;
    assertSameMembers(knownKeys.trim().split(SETTING_KEY_SEPARATOR), allSettings.map((setting) => setting.key));
  });

  it('AW_SETTINGS_APPLIED equals the manifest appliesTo subset for this wrapper', () => {
    assertAppliedSettings(appliedAssignment, EXEC_NAME);
  });

  it('aw_settings_valid arms carry the manifest typed constants per key', () => {
    const validationSource = extractFunction(execWrapperSource, VALIDATE_SETTINGS_FUNCTION);
    const armKeys = [...validationSource.matchAll(VALIDATION_ARM)].map(([, key]) => key);
    assertSameMembers(armKeys, validatedSettings.map((setting) => setting.key));
    for (const setting of validatedSettings) {
      const arm = validationSource.match(new RegExp(`^    ${setting.key}\\) (.*) ;;$`, MULTILINE));
      assert.ok(arm, `no validation arm for ${setting.key}`);
      const [, armBody] = arm;
      assertTypedArm(armBody, setting);
    }
  });
});

describe('codex-review.sh — service tier knob (bridges 2.3.0)', () => {
  for (const row of serviceTierRows) {
    it(row.reviewTitle, () => checkServiceTierRow({ makeFixture: makeReviewSandbox, run: runReview }, row));
  }

  it('review: env CODEX_SERVICE_TIER=priority → -c service_tier=priority reaches codex argv', () => {
    const fixture = makeReviewSandbox();
    const execution = runReview(fixture, { environment: PRIORITY_ENVIRONMENT });
    assertServiceTier(execution, assertPriorityArgument);
    assert.match(execution.stderr, reviewPriorityBanner);
    const [receipt] = readReviewReceipts(fixture);
    assert.equal(receipt.posture.tier, PRIORITY_TIER);
  });
});

const smallPayloadSetting = formatSetting(PAYLOAD_LIMIT_SETTING, SMALL_REVIEW_PAYLOAD_LIMIT);
const reviewDeliveryRows = [
  {
    title: 'a file-set CODEX_REVIEW_MAX_TOTAL_BYTES is effective (switches to the temp-file path)',
    text: smallPayloadSetting, environment: {}, expected: precomputedDiffPattern, excluded: INLINE_CHANGE_SET, excludedArguments: [],
  },
  {
    title: 'env overrides file: a large env cap keeps the payload inline',
    text: smallPayloadSetting + prioritySetting, environment: { [PAYLOAD_LIMIT_SETTING]: LARGE_PAYLOAD_LIMIT, ...EMPTY_TIER_ENVIRONMENT },
    expected: INLINE_CHANGE_SET, excluded: precomputedDiffPattern, excludedArguments: [anyTierArgument],
  },
];

const assertReviewDelivery = (settingsScenario) => {
  const fixture = makeReviewSandbox();
  writeLargeReviewFile(fixture);
  writeSettings(fixture, settingsScenario.text);
  const execution = runReview(fixture, { environment: settingsScenario.environment });
  assert.equal(execution.status, SUCCESS, execution.stderr);
  assert.match(execution.capturedInput, settingsScenario.expected);
  assert.doesNotMatch(execution.capturedInput, settingsScenario.excluded);
  for (const pattern of settingsScenario.excludedArguments) assert.doesNotMatch(execution.capturedArgumentText, pattern);
};

describe('codex-review.sh — bridge settings file semantics (bridges 2.3.0)', () => {
  for (const settingsScenario of reviewDeliveryRows) it(settingsScenario.title, () => assertReviewDelivery(settingsScenario));
});

describe('codex-review.sh — settings surface ⟷ manifest (D6, manifest-pinned)', () => {
  it('review AW_SETTINGS_APPLIED equals the manifest appliesTo subset for this wrapper', () => {
    const reviewWrapperSource = readWrapperSource(reviewWrapperPath);
    assertAppliedSettings(extractAssignment(reviewWrapperSource, APPLIED), REVIEW_NAME);
  });
});
