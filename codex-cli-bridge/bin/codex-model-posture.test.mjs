import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  escapeByte, openSuiteScopes, NEWLINE,
} from './codex-fixtures-harness.test.mjs';
import { composeBashSource, extractFunction, extractHereDocument, readWrapperSource, runExtractedBash, runExtractedNode } from './codex-source-extract.test.mjs';
import {
  EXEC_NAME, NONCE_OPTION, PLAN_MODE, PLAN_FILE, PROBE_ENVIRONMENT, REVIEW_NAME, STANDARD_INPUT,
  HIGH_EFFORT, MEDIUM_EFFORT, LOW_EFFORT, LUNA_MODEL, PROBE_NONCE, TASK_FILE, PROBE_SETTING,
  EFFORT_SETTING, MODEL_SETTING, REVIEW_ROLE, EXEC_ROLE, CATALOG_SUBCOMMAND, CATALOG_TARGET,
  TEMPORARY_DIRECTORY_ENV,
  CODEX, PROBE_NOTICE, uncappedExecBanner, REFUSED_EXIT, FORCED_KILL_EXIT, HOST_PROFILE_MODEL,
  CODEX_HOME_ENV, CODEX_HOME_DIRECTORY, MODEL_PROVIDER_KEY, BUILT_IN_PROVIDER_OVERRIDE, MODEL_KEY, STRING_TYPE, SETTINGS_FILE_FUNCTION, READ_POSTURE_FUNCTION, CONFIGURATION_FLAG,
  DISPATCH_NONCE_ENV, CODEX_FAKE_CATALOG_ENV, CODEX_FAKE_CATALOG_EXIT_ENV, CODEX_FAKE_CATALOG_LOG_ENV, CODEX_FAKE_TIMEOUT_PHASE_ENV,
  CODEX_FAKE_USER_CATALOG_ENV, CODEX_CONFIGURATION_FILE,
  MODEL_FLAG, VERSION_FLAG, KILL_AFTER_FLAG, MODEL_REASONING_EFFORT_KEY, DEFAULT_POSTURE_SOURCE, SETTING_POSTURE_SOURCE, SOURCE_PREFIX, TIMEOUT_PREFIX, MODEL_PREFIX, EFFORT_PREFIX,
} from './codex-wrapper-vocabulary.test.mjs';
import { JEV_HOST_LIST, PROFILE_SANDBOX } from './codex-jev-harness.test.mjs';
import {
  EMPTY, ENCODING,
  REVIEW_PLAN_ARGUMENTS, SUCCESS,
  buildFixtureEnvironment, codexManifest, createWrapperSuite, escapeRegex, execWrapperPath,
  formatExecReceiptName, readExecReceipt, readOptionalFile, readPostureBanner, resolveSettingsFile,
  resolveTimeoutCalls, reviewWrapperPath, runExec, runReview, writeApprovedProbeTask, writeSettings,
  BILLING_KEYS, BILLING_CAPTURE_KEYS, KEY_UNSET, CATALOG_PHASE, GIT_DIRECTORY, REMOVE_FILE, formatPostureBanner, readReviewReceipts,
  formatCatalogLog,
  formatCatalogEntry, CATALOG_LIST_VISIBILITY, DEFAULT_REASONING_LEVEL_KEY, SUPPORTED_REASONING_LEVELS_KEY,
} from './codex-wrapper-harness.test.mjs';

const UNKNOWN_SETTING_DIAGNOSTIC = /unknown key/;
const ONE_OFF_REFUSAL = /one-off/;
const NONCED_PROBE_REFUSAL = /cannot carry a dispatch nonce/;

const EXPECTED_DEFAULT_MODEL = 'gpt-6.2-sol';
const builtInModel = codexManifest.posture.model;
const UNKNOWN_MODEL = 'gpt-unknown';
const HIDDEN_MODEL = 'gpt-secret';
const CATALOG_HIDDEN_VISIBILITY = 'hide';
const CATALOG_COMMAND = `${CATALOG_SUBCOMMAND} ${CATALOG_TARGET}`;
const catalogArgumentsText = [CATALOG_COMMAND, CONFIGURATION_FLAG, BUILT_IN_PROVIDER_OVERRIDE].join(' ');
const formatDefaultPosture = (setting) => `${setting} default${NEWLINE}`;
const MODEL_AND_EFFORT_ENVIRONMENT = 'model:environment,effort:environment';
const XHIGH_EFFORT = 'xhigh';
const CATALOG_EFFORTS = [LOW_EFFORT, MEDIUM_EFFORT, HIGH_EFFORT, XHIGH_EFFORT];
const CATALOG_KILL_GRACE_SECONDS = 5;
const CATALOG_TIMEOUT_SECONDS = 15;
const USER_CATALOG_MODEL = 'their-model';
const USER_CATALOG_PROVIDER = 'their-proxy';

const CATALOG_FILE = 'catalog.json';
const USER_CATALOG_FILE = 'user-catalog.json';
const CATALOG_LOG_FILE = 'catalog-log';
const CATALOG_SOURCE_BLOCK = 'CATALOG_JS';
const CATALOG_UNREADABLE = 'unreadable';
const MODEL_NOT_OFFERED = 'not a model the installed codex offers';
const formatModelArgumentPattern = (model) => new RegExp(`(^| )${MODEL_FLAG} ${escapeRegex(model)}( |$)`);
const formatEffortArgumentPattern = (effort) => new RegExp(`${MODEL_REASONING_EFFORT_KEY}=${escapeRegex(effort)}( |$)`);
const formatBannerSourcePattern = (source) => new RegExp(SOURCE_PREFIX + escapeRegex(source) + TIMEOUT_PREFIX);
const defaultPostureSourcePattern = formatBannerSourcePattern(DEFAULT_POSTURE_SOURCE);
const hostSettingBanner = new RegExp(` ${MODEL_PREFIX}${escapeRegex(LUNA_MODEL)}${EFFORT_PREFIX}${MEDIUM_EFFORT} .*${SOURCE_PREFIX.trimStart()}${SETTING_POSTURE_SOURCE}${TIMEOUT_PREFIX}`);
const unknownModelDiagnostic = new RegExp(`${MODEL_SETTING}='${escapeRegex(UNKNOWN_MODEL)}' .*${MODEL_NOT_OFFERED}`);
const dashLeadingModelDiagnostic = new RegExp(String.raw`${MODEL_SETTING}='${VERSION_FLAG}' \(setting\) is ${MODEL_NOT_OFFERED}`);
const unofferedEffortDiagnostic = new RegExp(String.raw`${EFFORT_SETTING}='${XHIGH_EFFORT}' \(setting\) is not an effort the installed codex offers for ${escapeRegex(LUNA_MODEL)}`);
const formatOfferedLine = (entries) => 'offered: ' + entries.join(', ');
const offeredModelsLine = formatOfferedLine([builtInModel, HOST_PROFILE_MODEL, LUNA_MODEL]);
const offeredEffortsLine = formatOfferedLine([LOW_EFFORT, MEDIUM_EFFORT, HIGH_EFFORT]);
const formatUnreadableCatalogWarning = (reason) => `warning: the codex model catalog is unreadable (${reason}) — the run proceeds unchecked; codex itself refuses a model it does not serve.`;
const catalogInvocationPart = [EMPTY, CODEX, CATALOG_COMMAND].join(' ');
const catalogInvocation = `${KILL_AFTER_FLAG}=${CATALOG_KILL_GRACE_SECONDS}s ${CATALOG_TIMEOUT_SECONDS} ${CODEX} ${catalogArgumentsText}`;
const catalogPhasePattern = new RegExp(`^${CATALOG_PHASE} `, 'm');
const formatInvalidPostureWarning = (setting) => new RegExp(`warning: ${setting} in bridge settings file .* built-in default`);
const invalidModelFallbackWarning = formatInvalidPostureWarning(MODEL_SETTING);
const invalidEffortFallbackWarning = formatInvalidPostureWarning(EFFORT_SETTING);

const freshExec = { run: runExec, argumentsList: [STANDARD_INPUT], label: EXEC_NAME, role: EXEC_ROLE, wrapperSource: readWrapperSource(execWrapperPath) };
const planReview = { run: runReview, argumentsList: REVIEW_PLAN_ARGUMENTS, label: REVIEW_NAME, role: REVIEW_ROLE, wrapperSource: readWrapperSource(reviewWrapperPath) };
const wrapperModes = [freshExec, planReview];
const FRESH_EXEC_PARENT = 'exec';
const RESUME_EXEC_PARENT = 'exec.resume';
const RESUME_LAST_EXEC_PARENT = 'exec.resume-last';
const CODE_REVIEW_PARENT = 'review.code';
const PLAN_REVIEW_PARENT = 'review.plan';
const probeParents = { [FRESH_EXEC_PARENT]: freshExec, [PLAN_REVIEW_PARENT]: planReview };
const standardCatalog = { models: [
  formatCatalogEntry({ slug: builtInModel, priority: 1, efforts: CATALOG_EFFORTS, level: LOW_EFFORT }),
  formatCatalogEntry({ slug: HOST_PROFILE_MODEL, priority: 2, efforts: CATALOG_EFFORTS }),
  formatCatalogEntry({ slug: LUNA_MODEL, priority: 3, efforts: [LOW_EFFORT, MEDIUM_EFFORT, HIGH_EFFORT] }),
] };
const HOST_SETTING = `${MODEL_SETTING}=${LUNA_MODEL}\n${EFFORT_SETTING}=${MEDIUM_EFFORT}\n`;
const { repositoryScope, temporaryDirectory, profileSkip } = await openSuiteScopes('codex-model-posture');
const { buildUncappedPath, makeBareSandbox, makeSandbox } = createWrapperSuite();

const makeCatalogFixture = ({ settings, catalog = standardCatalog, userCatalog, root } = {}) => {
  const fixture = makeSandbox({ directory: root ?? temporaryDirectory, isolatedHome: true });
  const catalogPath = join(fixture.root, CATALOG_FILE);
  const userCatalogPath = join(fixture.root, USER_CATALOG_FILE);
  writeFileSync(catalogPath, JSON.stringify(catalog));
  if (userCatalog) writeFileSync(userCatalogPath, JSON.stringify(userCatalog));
  if (settings !== undefined) writeSettings(fixture, settings);
  return { ...fixture, catalogPath, userCatalogPath, settingsFile: resolveSettingsFile(fixture) };
};
const runWithCatalog = (fixture, { parent: wrapperMode, environment: environmentOverrides, path }) => {
  const catalogLogFile = join(fixture.root, CATALOG_LOG_FILE);
  rmSync(catalogLogFile, REMOVE_FILE);
  const execution = wrapperMode.run(fixture, { argumentsList: wrapperMode.argumentsList, path, environment: {
    [TEMPORARY_DIRECTORY_ENV]: temporaryDirectory,
    [CODEX_FAKE_CATALOG_ENV]: fixture.catalogPath,
    [CODEX_FAKE_USER_CATALOG_ENV]: existsSync(fixture.userCatalogPath) ? fixture.userCatalogPath : undefined,
    [CODEX_FAKE_CATALOG_LOG_ENV]: catalogLogFile, ...environmentOverrides,
  } });
  return { ...execution, log: readOptionalFile(catalogLogFile), ran: execution.capturedArgumentText.length > 0,
    runArgumentsText: execution.capturedArgumentText.trimEnd().replaceAll(NEWLINE, ' ') };
};
const assertCatalogAnswer = ({ wrapperSource }, { input, model = builtInModel, fields }) => {
  const execution = runExtractedNode({
    source: extractHereDocument(wrapperSource, CATALOG_SOURCE_BLOCK), argumentsList: [model, HIGH_EFFORT, builtInModel, HIGH_EFFORT], input,
  });
  assert.equal(execution.status, SUCCESS, execution.stderr);
  assert.equal(execution.stderr, EMPTY);
  assert.deepEqual(execution.stdout.split('\t'), fields);
};

const formatRemedyPattern = (fixture, { model, effort }) => new RegExp(
  `remedy: set these lines in ${escapeRegex(fixture.settingsFile)}:\\s+${MODEL_SETTING}=${escapeRegex(model)}\\s+${EFFORT_SETTING}=${escapeRegex(effort)}\\s+and unset ${MODEL_SETTING} and ${EFFORT_SETTING} in the environment`);
const assertRan = (execution, { model, effort }) => {
  assert.equal(execution.status, SUCCESS, execution.stderr);
  assert.match(execution.runArgumentsText, formatModelArgumentPattern(model), execution.log);
  assert.match(execution.runArgumentsText, formatEffortArgumentPattern(effort), execution.log);
};
const assertRefusedUnspent = (execution) => {
  assert.equal(execution.status, REFUSED_EXIT, execution.stderr);
  assert.equal(execution.ran, false, 'refused before any run is spent');
};

describe('a fresh host runs the built-in default — spec:bridge-model/S1', () => {
  it('codex-exec runs the built-in model and effort and the banner names source default', { skip: profileSkip }, () => {
    const execution = runWithCatalog(makeCatalogFixture({ root: repositoryScope }), { parent: freshExec });
    assertRan(execution, { model: builtInModel, effort: HIGH_EFFORT });
    assert.equal(readPostureBanner(execution), formatPostureBanner({ role: EXEC_ROLE, sandbox: PROFILE_SANDBOX, jev: JEV_HOST_LIST }));
  });
  it('codex-review runs the built-in model and effort', () => {
    const execution = runWithCatalog(makeCatalogFixture(), { parent: planReview });
    assert.equal(builtInModel, EXPECTED_DEFAULT_MODEL);
    assertRan(execution, { model: builtInModel, effort: HIGH_EFFORT });
  });
});

describe('the setting is the host posture of every codex wrapper — spec:bridge-model/S2', () => {
  for (const [label, wrapperMode] of [[EXEC_NAME, freshExec], [REVIEW_NAME, planReview]]) {
    it(`${label} runs the set model and effort without a probe flag, the banner naming source setting`, () => {
      const execution = runWithCatalog(makeCatalogFixture({ settings: HOST_SETTING }), { parent: wrapperMode });
      assertRan(execution, { model: LUNA_MODEL, effort: MEDIUM_EFFORT });
      assert.match(readPostureBanner(execution, { role: wrapperMode.role }), hostSettingBanner);
      assert.doesNotMatch(execution.stderr, UNKNOWN_SETTING_DIAGNOSTIC, 'the model keys are recognised beside the registry');
    });
  }
});

describe('an environment value equal to the host posture is no one-off — spec:bridge-model/S3', () => {
  const sourceRows = [
    ['the setting restated in the env', HOST_SETTING, { [MODEL_SETTING]: LUNA_MODEL, [EFFORT_SETTING]: MEDIUM_EFFORT }, LUNA_MODEL, MEDIUM_EFFORT, MODEL_AND_EFFORT_ENVIRONMENT],
    [`env ${builtInModel} on a fresh host`, undefined, { [MODEL_SETTING]: builtInModel }, builtInModel, HIGH_EFFORT, 'model:environment,effort:default'],
    ['explicitly empty env keys on a fresh host', undefined, { [MODEL_SETTING]: EMPTY, [EFFORT_SETTING]: EMPTY }, builtInModel, HIGH_EFFORT, MODEL_AND_EFFORT_ENVIRONMENT],
  ];
  for (const [label, settings, environmentOverrides, model, effort, source] of sourceRows) {
    for (const wrapperMode of wrapperModes) {
      it(`${label}: ${wrapperMode.label} runs without a probe flag with source=${source}`, () => {
        const execution = runWithCatalog(makeCatalogFixture({ settings }), { parent: wrapperMode, environment: environmentOverrides });
        assertRan(execution, { model, effort });
        assert.match(readPostureBanner(execution, { role: wrapperMode.role }), formatBannerSourcePattern(source));
      });
    }
  }
});

const MODEL_ENVIRONMENT_EFFORT_SETTING = 'model:environment,effort:setting';
const MODEL_SETTING_EFFORT_ENVIRONMENT = 'model:setting,effort:environment';
const formatExplicitlyEmptySetting = (setting) => `an explicitly empty ${setting}=`;
const oneOffRows = [
  [`env ${builtInModel}`, { [MODEL_SETTING]: builtInModel }, builtInModel, MEDIUM_EFFORT, MODEL_ENVIRONMENT_EFFORT_SETTING, [FRESH_EXEC_PARENT]],
  [`env ${EFFORT_SETTING}=${HIGH_EFFORT} alone`, { [EFFORT_SETTING]: HIGH_EFFORT }, LUNA_MODEL, HIGH_EFFORT, MODEL_SETTING_EFFORT_ENVIRONMENT, []],
  [formatExplicitlyEmptySetting(MODEL_SETTING), { [MODEL_SETTING]: EMPTY }, builtInModel, MEDIUM_EFFORT, MODEL_ENVIRONMENT_EFFORT_SETTING, []],
  [formatExplicitlyEmptySetting(EFFORT_SETTING), { [EFFORT_SETTING]: EMPTY }, LUNA_MODEL, HIGH_EFFORT, MODEL_SETTING_EFFORT_ENVIRONMENT, []],
];

describe('a one-off is refused pre-spend unless it is a probe — spec:bridge-model/S4', () => {
  it('the probe hook names all five parent modes', () => {
    const hook = codexManifest.modeCatalog.find((mode) => mode.key === PROBE_SETTING);
    assert.deepEqual([...hook.parents].sort(), [FRESH_EXEC_PARENT, RESUME_EXEC_PARENT, RESUME_LAST_EXEC_PARENT, CODE_REVIEW_PARENT, PLAN_REVIEW_PARENT]);
  });
  for (const [label, environmentOverrides, model, effort, source, noticeModes] of oneOffRows) {
    for (const [mode, wrapperMode] of Object.entries(probeParents)) {
      it(`${label} on ${mode}: refused with the remedy, run under CODEX_PROBE=1`, () => {
        const refusedFixture = makeCatalogFixture({ settings: HOST_SETTING });
        const refusedExecution = runWithCatalog(refusedFixture, { parent: wrapperMode, environment: environmentOverrides });
        assertRefusedUnspent(refusedExecution);
        assert.match(refusedExecution.stderr, ONE_OFF_REFUSAL);
        assert.match(refusedExecution.stderr, formatRemedyPattern(refusedFixture, { model, effort }));
        const probeFixture = makeCatalogFixture({ settings: HOST_SETTING });
        const probeExecution = runWithCatalog(probeFixture, { parent: wrapperMode, environment: { ...environmentOverrides, ...PROBE_ENVIRONMENT } });
        assertRan(probeExecution, { model, effort });
        if (noticeModes.includes(mode)) assert.match(probeExecution.stderr, PROBE_NOTICE);
        assert.match(readPostureBanner(probeExecution, { role: wrapperMode.role }), formatBannerSourcePattern(source));
      });
    }
  }
});

describe('a nonced probe one-off is refused; a probe review keeps its nonce — spec:bridge-model/S6', () => {
  it('AW_DISPATCH_NONCE: a probe one-off is refused before any reservation', () => {
    const fixture = makeCatalogFixture({ settings: HOST_SETTING });
    writeApprovedProbeTask(fixture);
    const execution = runWithCatalog(fixture, { parent: { ...freshExec, argumentsList: [TASK_FILE] },
      environment: { [DISPATCH_NONCE_ENV]: PROBE_NONCE, ...PROBE_ENVIRONMENT, [MODEL_SETTING]: builtInModel } });
    assertRefusedUnspent(execution);
    assert.match(execution.stderr, NONCED_PROBE_REFUSAL);
    assert.equal(existsSync(join(fixture.repository, GIT_DIRECTORY, formatExecReceiptName(PROBE_NONCE))), false);
  });
  it('a nonced probe on the host posture runs and mints its receipt', () => {
    const fixture = makeCatalogFixture({ settings: HOST_SETTING });
    writeApprovedProbeTask(fixture);
    const execution = runWithCatalog(fixture, { parent: { ...freshExec, argumentsList: [NONCE_OPTION, PROBE_NONCE, TASK_FILE] }, environment: PROBE_ENVIRONMENT });
    assertRan(execution, { model: LUNA_MODEL, effort: MEDIUM_EFFORT });
    const receipt = readExecReceipt(join(fixture.repository, GIT_DIRECTORY), PROBE_NONCE);
    assert.deepEqual(receipt.posture, { model: LUNA_MODEL, effort: MEDIUM_EFFORT, tier: null });
  });
  it('a probe review one-off keeps its --nonce', () => {
    const fixture = makeCatalogFixture({ settings: HOST_SETTING });
    const execution = runWithCatalog(fixture, { parent: { ...planReview, argumentsList: [PLAN_MODE, PLAN_FILE, NONCE_OPTION, PROBE_NONCE] }, environment: { ...PROBE_ENVIRONMENT, [MODEL_SETTING]: builtInModel } });
    assertRan(execution, { model: builtInModel, effort: MEDIUM_EFFORT });
    assert.equal(readReviewReceipts(fixture)[0].nonce, PROBE_NONCE);
  });
});

describe('a model the catalog does not offer is refused with the offered list — spec:bridge-model/S8', () => {
  const modelSettingSources = [['the setting', { settings: `${MODEL_SETTING}=${UNKNOWN_MODEL}${NEWLINE}` }, {}], ['the environment', {}, { [MODEL_SETTING]: UNKNOWN_MODEL }]];
  for (const [label, options, environmentOverrides] of modelSettingSources) {
    for (const wrapperMode of wrapperModes) {
      it(`a model from ${label} on ${wrapperMode.label}: the built-in default lines, whatever was refused`, () => {
        const fixture = makeCatalogFixture(options);
        const execution = runWithCatalog(fixture, { parent: wrapperMode, environment: environmentOverrides });
        assertRefusedUnspent(execution);
        assert.match(execution.stderr, unknownModelDiagnostic);
        assert.ok(execution.stderr.includes(offeredModelsLine), execution.stderr);
        assert.match(execution.stderr, formatRemedyPattern(fixture, { model: builtInModel, effort: HIGH_EFFORT }));
      });
    }
  }
  for (const wrapperMode of wrapperModes) {
    it(`a dash-leading model on ${wrapperMode.label} is refused as not offered, never read as a node option`, () => {
      const execution = runWithCatalog(makeCatalogFixture({ settings: MODEL_SETTING + `=${VERSION_FLAG}${NEWLINE}` }), { parent: wrapperMode });
      assertRefusedUnspent(execution);
      assert.match(execution.stderr, dashLeadingModelDiagnostic);
    });
  }
  const catalogOrderCases = [
    { label: 'the built-in default still wins after an earlier entry', model: UNKNOWN_MODEL,
      models: [formatCatalogEntry({ slug: LUNA_MODEL, priority: 0, efforts: CATALOG_EFFORTS }), formatCatalogEntry({ slug: builtInModel, priority: 1, efforts: CATALOG_EFFORTS, level: LOW_EFFORT })],
      offered: [LUNA_MODEL, builtInModel], remedy: [builtInModel, HIGH_EFFORT] },
    { label: 'the smallest-priority entry supplies the remedy when the default is absent', model: builtInModel,
      models: [formatCatalogEntry({ slug: HOST_PROFILE_MODEL, priority: 5, efforts: CATALOG_EFFORTS }), formatCatalogEntry({ slug: LUNA_MODEL, priority: 2, efforts: [LOW_EFFORT, MEDIUM_EFFORT], level: LOW_EFFORT })],
      offered: [HOST_PROFILE_MODEL, LUNA_MODEL], remedy: [LUNA_MODEL, LOW_EFFORT] },
    { label: 'a hidden model is absent from the offered list and remedy', model: HIDDEN_MODEL,
      models: [formatCatalogEntry({ slug: HIDDEN_MODEL, priority: 0, efforts: CATALOG_EFFORTS, level: XHIGH_EFFORT, visibility: CATALOG_HIDDEN_VISIBILITY }), formatCatalogEntry({ slug: LUNA_MODEL, priority: 2, efforts: CATALOG_EFFORTS }), formatCatalogEntry({ slug: builtInModel, priority: 3, efforts: [LOW_EFFORT, MEDIUM_EFFORT], level: LOW_EFFORT })],
      offered: [LUNA_MODEL, builtInModel], remedy: [LUNA_MODEL, MEDIUM_EFFORT] },
  ];
  for (const wrapperMode of wrapperModes) {
    for (const { label, model, models, offered: modelList, remedy: remedySettings } of catalogOrderCases) {
      it(wrapperMode.label + ' catalog: ' + label, () => {
        assertCatalogAnswer(wrapperMode, { input: JSON.stringify({ models }), model,
          fields: [MODEL_KEY, modelList.join(', '), ...remedySettings] });
      });
    }
  }
});

describe('an effort the model does not offer is refused the same way — spec:bridge-model/S9', () => {
  for (const wrapperMode of wrapperModes) {
    it(`${wrapperMode.label} names the model's efforts and the built-in default lines`, () => {
      const fixture = makeCatalogFixture({ settings: `${MODEL_SETTING}=${LUNA_MODEL}\n${EFFORT_SETTING}=${XHIGH_EFFORT}\n` });
      const execution = runWithCatalog(fixture, { parent: wrapperMode });
      assertRefusedUnspent(execution);
      assert.match(execution.stderr, unofferedEffortDiagnostic);
      assert.ok(execution.stderr.includes(offeredEffortsLine), execution.stderr);
      assert.match(execution.stderr, formatRemedyPattern(fixture, { model: builtInModel, effort: HIGH_EFFORT }));
    });
  }
});

describe('an unreadable catalog is one stderr line and the run proceeds — spec:bridge-model/S10', () => {
  const invalidCatalogCases = [
    ['output that is not JSON', 'not json at all', 'its output is not JSON'],
    ['JSON without models[]', { data: [] }, 'it carries no models[]'],
    ['a catalog that offers no model', { models: [formatCatalogEntry({ slug: builtInModel, priority: 1, efforts: CATALOG_EFFORTS, visibility: CATALOG_HIDDEN_VISIBILITY })] }, 'it offers no model'],
    ['an offered entry without a slug', { models: [formatCatalogEntry({ priority: 1, efforts: CATALOG_EFFORTS }), formatCatalogEntry({ slug: LUNA_MODEL, priority: 2, efforts: CATALOG_EFFORTS })] }, 'an offered entry carries no usable slug'],
    [`the effective entry without ${SUPPORTED_REASONING_LEVELS_KEY}`, { models: [{ slug: builtInModel, priority: 1, visibility: CATALOG_LIST_VISIBILITY, [DEFAULT_REASONING_LEVEL_KEY]: LOW_EFFORT }] },
      `the entry for ${builtInModel} carries no ${SUPPORTED_REASONING_LEVELS_KEY}`],
  ];
  for (const wrapperMode of wrapperModes) {
    for (const [label, catalog, reason] of invalidCatalogCases) {
      it(label + ' on ' + wrapperMode.label, () => {
        const catalogPayload = typeof catalog === STRING_TYPE ? catalog : JSON.stringify(catalog);
        assertCatalogAnswer(wrapperMode, { input: catalogPayload, fields: [CATALOG_UNREADABLE, reason] });
      });
    }
  }
  const catalogFailures = [
    { label: 'a failing read', environment: { [CODEX_FAKE_CATALOG_EXIT_ENV]: '3' }, reason: `${CODEX} ${CATALOG_COMMAND} exited 3` },
    { label: 'a timed-out read', environment: { [CODEX_FAKE_TIMEOUT_PHASE_ENV]: CATALOG_PHASE }, reason: `it exceeded ${CATALOG_TIMEOUT_SECONDS}s` },
    { label: 'a read killed by force, not called a timeout,', environment: { [CODEX_FAKE_CATALOG_EXIT_ENV]: String(FORCED_KILL_EXIT) },
      reason: `it was killed by force (exit ${FORCED_KILL_EXIT}): by its time limit, where it had one, or by the system; the exit code does not tell which` },
  ];
  for (const wrapperMode of wrapperModes) {
    for (const { label, environment, reason } of catalogFailures) {
      it(label + ' on ' + wrapperMode.label, () => {
        const fixture = makeCatalogFixture();
        const callsFile = resolveTimeoutCalls(fixture);
        const execution = runWithCatalog(fixture, { parent: wrapperMode, environment });
        assertRan(execution, { model: builtInModel, effort: HIGH_EFFORT });
        const warnings = execution.stderr.split(NEWLINE).filter((line) => line.includes(CATALOG_PHASE));
        assert.deepEqual(warnings, [formatUnreadableCatalogWarning(reason)]);
        const timeoutCalls = readFileSync(callsFile, ENCODING).trimEnd().split(NEWLINE).map((line) => line.trimEnd());
        assert.deepEqual(timeoutCalls.filter((line) => line.includes(catalogInvocationPart)), [catalogInvocation]);
      });
    }
  }
  it('without a timeout binary the nonce-less codex-exec still reads the catalog, unbounded', () => {
    const fixture = makeCatalogFixture();
    const execution = runWithCatalog(fixture, { parent: freshExec, path: buildUncappedPath(fixture) });
    assertRan(execution, { model: builtInModel, effort: HIGH_EFFORT });
    assert.match(execution.log, catalogPhasePattern);
    assert.match(execution.stderr, uncappedExecBanner);
  });
});

describe('the catalog read follows the subscription guard and ignores a user config — spec:bridge-model/S11', () => {
  for (const wrapperMode of wrapperModes) {
    it(wrapperMode.label + ' reads the run\'s CODEX_HOME catalog with the built-in provider, keys cleared', () => {
      const fixture = makeCatalogFixture({ userCatalog: { models: [formatCatalogEntry({ slug: USER_CATALOG_MODEL, priority: 1, efforts: CATALOG_EFFORTS })] } });
      const codexHome = join(fixture.home, CODEX_HOME_DIRECTORY);
      mkdirSync(codexHome);
      writeFileSync(join(codexHome, CODEX_CONFIGURATION_FILE), `${MODEL_PROVIDER_KEY} = "${USER_CATALOG_PROVIDER}"\n`);
      const execution = runWithCatalog(fixture, { parent: wrapperMode, environment: { [CODEX_HOME_ENV]: codexHome,
        ...BILLING_KEYS } });
      assertRan(execution, { model: builtInModel, effort: HIGH_EFFORT });
      const clearedBillingKeyStateText = BILLING_CAPTURE_KEYS.map(() => KEY_UNSET).join(',');
      assert.equal(execution.log.trimEnd(), formatCatalogLog({ argumentsText: catalogArgumentsText, home: codexHome, keys: clearedBillingKeyStateText }));
    });
  }
});

const PRINT_RUN_POSTURE = 'printf "%s %s\\n" "$AW_RUN_VALUE" "$AW_RUN_SOURCE"';
const formatReadPosture = (setting, argument) => `${READ_POSTURE_FUNCTION} ${setting} "${argument}" "${argument}"`;
const assertSafePostureWarnings = (stderr) => {
  assert.equal(stderr.includes(escapeByte), false, 'no raw control byte reaches stderr');
  assert.match(stderr, invalidModelFallbackWarning);
  assert.match(stderr, invalidEffortFallbackWarning);
};
describe('a settings-file model value with a control byte or an empty one falls back — spec:bridge-model/S17', () => {
  it('a control byte: each key warns without the raw byte and the run takes the built-in default', () => {
    const fixture = makeCatalogFixture({ settings: `${MODEL_SETTING}=${LUNA_MODEL}${escapeByte}[31m\n${EFFORT_SETTING}=${MEDIUM_EFFORT}${escapeByte}\n` });
    const execution = runWithCatalog(fixture, { parent: freshExec });
    assertRan(execution, { model: builtInModel, effort: HIGH_EFFORT });
    assertSafePostureWarnings(execution.stderr);
    assert.match(readPostureBanner(execution), defaultPostureSourcePattern);
  });
  it('an empty value: the posture reader warns for each key and reports the built-in defaults', () => {
    const fixture = makeBareSandbox();
    writeSettings(fixture, `${MODEL_SETTING}=\n${EFFORT_SETTING}=\n`);
    const { wrapperSource } = freshExec;
    const source = composeBashSource(wrapperSource, [SETTINGS_FILE_FUNCTION, READ_POSTURE_FUNCTION].map((name) => extractFunction(wrapperSource, name)));
    const execution = runExtractedBash({
      source, environment: buildFixtureEnvironment(fixture), argumentsList: [builtInModel, HIGH_EFFORT],
      call: [MODEL_SETTING, EFFORT_SETTING].flatMap((setting, index) =>
        [formatReadPosture(setting, '$' + (index + 1)), PRINT_RUN_POSTURE]).join(NEWLINE),
    });
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assertSafePostureWarnings(execution.stderr);
    assert.equal(execution.stdout, [builtInModel, HIGH_EFFORT].map(formatDefaultPosture).join(EMPTY));
  });
});
