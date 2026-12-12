import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { composeLintBody } from '../gate.mjs';
import { execCmdFor } from '../../gates-init.mjs';
import { GIT_MAX_BUFFER } from '../../git-env.mjs';
import { TSCONFIG } from '../../../references/scripts/shared/index.mjs';
import { RULE_LAYERS } from '../../../references/scripts/kit-lint/index.mjs';
import { DIRECTIVE, PARSE_ERROR, RUN_IDENTIFIERS, SUPPRESSIONS_PATH, createFileSystemError, createRoot, deploy, linkModules, createModuleTest, write, ACCESS_ERROR, DEFAULT_SOURCE, BAD_SOURCE_BODY, INVALID_JSON, NPM, UTF8, noVarIdentifier, quoteShellArgument, INSTALL_COMMANDS, REAL_ESLINT_TIMEOUT, noLetIdentifier, TYPESCRIPT_LAYER, BAD_SOURCE, SECOND_SOURCE, SUCCESS_EXIT, ESLINT_VIOLATIONS_EXIT, EMPTY_COMMAND_PART,
  EMPTY_JSON_OBJECT, FIRST_INDEX, SIGNAL_LABEL, SPAWN_ERROR_LABEL, accessErrorPattern
} from '../project-harness.test.mjs';
import { spawnFailures, createEslintMessage, createEslintResult, recordSpawn, createSpawnAnswer, modeCases, COUNT_MODE, GATE_MODE, PRUNE_MODE, SHELL, SHELL_COMMAND_FLAG, WARNING_SEVERITY, gateBody, REFUSED_RUN, FAILED_RUN, JSON_ANSWER } from '../spawn-harness.test.mjs';

const PASS_SHAPE_PATTERN = /passes|pass/i;

const testEslint = createModuleTest(() => import('./eslint.mjs'));
const RAN = 'ran';
const writingModes = modeCases.filter(({ mode }) => ![COUNT_MODE, GATE_MODE].includes(mode)).map(({ mode }) => mode);
const EXPECTED_REPORT_COUNTS = Object.freeze({ repeatedRule: 2, singleRule: 1, directive: 1, noDirective: 0 });
const EMPTY_REPORT_ENTRY = '[{}]';
const TERMINATION_SIGNAL = 'SIGTERM';
const TYPESCRIPT_LOADER_FAILURE = "Error: The 'jiti' library is required for loading TypeScript configuration files.";
const SINGLE_ESLINT_INVOCATION = 1;
const CONFIGURATION_FAILURE_EXIT = 2;
const EXIT_CLASSES = Object.freeze([SUCCESS_EXIT, ESLINT_VIOLATIONS_EXIT, CONFIGURATION_FAILURE_EXIT]);
const REFUSED_EXIT = 3;
const UNVERIFIED_MANAGER = 'unverified';
const TYPED_LAYER = 'typed';
const FIRST_STDERR = 'ESLint failed';
const SECOND_STDERR = 'second line';
const TYPED_IDENTIFIER = '@typescript-eslint/no-floating-promises';
const CLEAN_SOURCE_BODY = 'export const VALUE = 1;';
const TYPED_SOURCE = 'src/in/three.ts';
const UNTYPED_SOURCE = 'src/four.ts';
const DEFAULT_EXPORT_IDENTIFIER = 'agent-workflow/no-default-export';
const invokeRun = (runEslint, { root, mode, packageManager = NPM, reply = () => createSpawnAnswer({ stdout: JSON_ANSWER }) }) => {
  const { calls, spawnSync } = recordSpawn(reply);
  return { runAnswer: runEslint({ root, packageManager, mode, ids: RUN_IDENTIFIERS, seams: { spawnSync } }), calls };
};
const assertSpawnCall = (call, { root, command }) => {
  assert.equal(call.file, SHELL);
  assert.deepEqual(call.commandArguments, [SHELL_COMMAND_FLAG, command]);
  assert.equal(call.options.cwd, root);
  assert.equal(call.options.encoding, UTF8);
  assert.equal(call.options.maxBuffer, GIT_MAX_BUFFER);
};
const createCountFixture = (root) => {
  const typedLayer = RULE_LAYERS.find(({ name }) => name === TYPED_LAYER);
  const typescriptLayer = RULE_LAYERS.find(({ name }) => name === TYPESCRIPT_LAYER);
  return [
    createEslintResult({ root, path: BAD_SOURCE, messages: [createEslintMessage(null, { fatal: true, message: PARSE_ERROR, file: join(root, DEFAULT_SOURCE) })] }),
    createEslintResult({ root, path: DEFAULT_SOURCE, messages: [
      createEslintMessage(noVarIdentifier), createEslintMessage(noLetIdentifier), createEslintMessage(null, { severity: WARNING_SEVERITY, message: DIRECTIVE }),
      createEslintMessage(noVarIdentifier), createEslintMessage(DEFAULT_EXPORT_IDENTIFIER),
    ], identifiers: [...RUN_IDENTIFIERS, DEFAULT_EXPORT_IDENTIFIER] }),
    createEslintResult({ root, path: SECOND_SOURCE, identifiers: RUN_IDENTIFIERS }),
    createEslintResult({ root, path: TYPED_SOURCE, messages: [createEslintMessage(TYPED_IDENTIFIER)], identifiers: Object.keys(typedLayer.rules) }),
    createEslintResult({ root, path: UNTYPED_SOURCE, identifiers: Object.keys(typescriptLayer.rules) }),
  ];
};
const createExpectedCounts = (root) => ({
  countByIdentifier: { [noVarIdentifier]: EXPECTED_REPORT_COUNTS.repeatedRule, [noLetIdentifier]: EXPECTED_REPORT_COUNTS.singleRule, [DEFAULT_EXPORT_IDENTIFIER]: EXPECTED_REPORT_COUNTS.singleRule, [TYPED_IDENTIFIER]: EXPECTED_REPORT_COUNTS.singleRule },
  unparsed: [{ file: join(root, BAD_SOURCE), message: PARSE_ERROR }],
  directiveCount: EXPECTED_REPORT_COUNTS.directive, typedFiles: [join(root, TYPED_SOURCE)],
});
const writingExitCases = writingModes.flatMap((mode) => [
  ...EXIT_CLASSES.map((status) => ({ label: `takes exit ${status} from ${mode}, leaving judgment to the gate`, mode, reply: () => createSpawnAnswer({ status }), state: RAN, status })),
  { label: `fails ${mode} on exit ${REFUSED_EXIT}`, mode, reply: () => createSpawnAnswer({ status: REFUSED_EXIT }), state: REFUSED_RUN, cause: new RegExp(String(REFUSED_EXIT)) },
]);
const failedExitCases = spawnFailures.map(([label, reply, cause, state]) => ({ label: `fails prune on ${label}`, mode: PRUNE_MODE, reply, state, cause }));
const gateExitCases = EXIT_CLASSES.map((status) => ({
  label: `judges the plain gate by exit ${status}`, mode: GATE_MODE, reply: () => createSpawnAnswer({ status }), state: status === SUCCESS_EXIT ? RAN : REFUSED_RUN, status,
}));
const INVALID_FATAL = 'yes';
const EXPECTED_REPORTS = /expected an ESLint JSON array/;
const invalidFatalReport = JSON.stringify([{
  filePath: DEFAULT_SOURCE, messages: [createEslintMessage(noVarIdentifier, { fatal: INVALID_FATAL })],
}]);
const countExitCases = [
  [SUCCESS_EXIT, INVALID_JSON], [SUCCESS_EXIT, EMPTY_COMMAND_PART], [SUCCESS_EXIT, EMPTY_JSON_OBJECT], [SUCCESS_EXIT, EMPTY_REPORT_ENTRY],
  [ESLINT_VIOLATIONS_EXIT, INVALID_JSON], [CONFIGURATION_FAILURE_EXIT, JSON_ANSWER],
  [SUCCESS_EXIT, invalidFatalReport, EXPECTED_REPORTS],
];
const STATS_CASES = [
  ['stats has no times.passes', {}, /times|passes/i],
  ['passes is not a list', { times: { passes: {} } }, PASS_SHAPE_PATTERN],
  ['a pass is not an object', { times: { passes: [null] } }, PASS_SHAPE_PATTERN],
  ['a pass is an array', { times: { passes: [[]] } }, PASS_SHAPE_PATTERN],
  ['a pass has non-object rules', { times: { passes: [{ rules: [] }] } }, /rules/i],
];
const FIRST_VIOLATION_LINE = '  one violation';
const SECOND_VIOLATION_LINE = '  another violation';
const PARTIAL_LINES = Object.freeze([FIRST_VIOLATION_LINE, SECOND_VIOLATION_LINE]);
const PARTIAL_STDOUT = `${FIRST_VIOLATION_LINE}\n\n${SECOND_VIOLATION_LINE}\n`;
const PARTIAL_STDERR = 'partial stderr';
const failureCases = [
  [SIGNAL_LABEL, { status: null, signal: TERMINATION_SIGNAL, stdout: PARTIAL_STDOUT, stderr: PARTIAL_STDERR }, new RegExp(TERMINATION_SIGNAL)],
  [SPAWN_ERROR_LABEL, { status: ESLINT_VIOLATIONS_EXIT, error: createFileSystemError(ACCESS_ERROR), stdout: PARTIAL_STDOUT, stderr: PARTIAL_STDERR }, accessErrorPattern],
];

const REAL_FIXTURES = {
  [DEFAULT_SOURCE]: 'var a = 1; let b = 2; b = 3;\n// eslint-disable-next-line no-var\nvar c = a + b;\nexport default c;',
  [SECOND_SOURCE]: CLEAN_SOURCE_BODY,
  [BAD_SOURCE]: BAD_SOURCE_BODY,
  [TYPED_SOURCE]: 'Promise.resolve(1);',
  [UNTYPED_SOURCE]: CLEAN_SOURCE_BODY,
  [TSCONFIG]: { compilerOptions: { strict: true, target: 'ES2022', module: 'NodeNext' }, include: ['src/in/**/*'] },
};

describe('spec:kit-lint-adopt/S7 the ESLint launcher, tagged runs, checked counts and one real count', () => {
  it('holds frozen ESLint mode records', testEslint(({ ESLINT_MODES: modes }) => {
    for (const record of Object.values(modes)) assert.ok(Object.isFrozen(record), record.name);
  }));

  for (const packageManager of Object.keys(INSTALL_COMMANDS)) {
    it(`spawns exactly the ${packageManager} exec form for the body`, testEslint(({ runEslintBody }, context) => {
      const root = createRoot(context);
      const { calls, spawnSync } = recordSpawn(() => createSpawnAnswer({ stdout: JSON_ANSWER }));
      const runAnswer = runEslintBody({ root, packageManager, body: gateBody, seams: { spawnSync } });
      assert.equal(runAnswer.state, RAN, runAnswer.cause);
      assert.equal(runAnswer.status, SUCCESS_EXIT);
      assert.equal(runAnswer.cause, undefined);
      assert.equal(runAnswer.stdout, JSON_ANSWER);
      assert.equal(runAnswer.stderr, EMPTY_COMMAND_PART);
      assert.equal(calls.length, SINGLE_ESLINT_INVOCATION);
      assertSpawnCall(calls[FIRST_INDEX], { root, command: execCmdFor(packageManager, gateBody).cmd });
    }));
  }

  for (const { mode, packageManager, arguments: modeArguments, suppressionsPath } of modeCases) {
    it(`passes the gate composer body to the launcher for ${mode} with ${packageManager}`, testEslint(({ runEslint }, context) => {
      const root = createRoot(context);
      const { runAnswer, calls } = invokeRun(runEslint, { root, mode, packageManager });
      const body = composeLintBody({ mode, suppressionsPath: quoteShellArgument(suppressionsPath), arguments: modeArguments });
      assert.equal(runAnswer.state, RAN, runAnswer.cause);
      assert.equal(calls.length, SINGLE_ESLINT_INVOCATION);
      assertSpawnCall(calls[FIRST_INDEX], { root, command: execCmdFor(packageManager, body).cmd });
    }));
  }

  for (const { label, mode, reply, state, status, cause } of [...writingExitCases, ...gateExitCases, ...failedExitCases]) {
    it(label, testEslint(({ runEslint }, context) => {
      const { runAnswer } = invokeRun(runEslint, { root: createRoot(context), mode, reply });
      assert.equal(runAnswer.state, state, runAnswer.cause);
      if (status !== undefined) assert.equal(runAnswer.status, status);
      if (cause) assert.match(runAnswer.cause, cause);
    }));
  }

  it('withholds an unverified exec form with its note and spawns nothing', testEslint(({ runEslint }, context) => {
    const packageManager = UNVERIFIED_MANAGER;
    const { runAnswer, calls } = invokeRun(runEslint, { root: createRoot(context), mode: COUNT_MODE, packageManager });
    assert.equal(runAnswer.state, FAILED_RUN);
    assert.equal(runAnswer.cause, execCmdFor(packageManager, EMPTY_COMMAND_PART).note);
    assert.deepEqual(calls, []);
  }));

  for (const [status, stdout, cause] of countExitCases) {
    it(`rejects count stdout ${JSON.stringify(stdout)} at exit ${status}`, testEslint(({ runEslint }, context) => {
      const stderr = `${FIRST_STDERR}\n${SECOND_STDERR}`;
      const { runAnswer } = invokeRun(runEslint, { root: createRoot(context), mode: COUNT_MODE, reply: () => createSpawnAnswer({ status, stdout, stderr }) });
      assert.equal(runAnswer.state, REFUSED_RUN);
      assert.equal(runAnswer.status, status);
      assert.ok(runAnswer.cause.includes(String(status)));
      assert.ok(runAnswer.cause.includes(FIRST_STDERR));
      assert.ok(!runAnswer.cause.includes(SECOND_STDERR));
      if (cause) assert.match(runAnswer.cause, cause);
    }));
  }

  for (const [label, stats, cause] of STATS_CASES) {
    it(`refuses a count when ${label}`, testEslint(({ runEslint }, context) => {
      const root = createRoot(context);
      const report = { ...createEslintResult({ root, path: DEFAULT_SOURCE }), stats };
      const stdout = JSON.stringify([report]);
      const { runAnswer } = invokeRun(runEslint, { root, mode: COUNT_MODE, reply: () => createSpawnAnswer({ stdout }) });
      assert.equal(runAnswer.state, REFUSED_RUN);
      assert.match(runAnswer.cause, /stats|statistics/i);
      assert.match(runAnswer.cause, cause);
    }));
  }

  for (const [label, patch, cause] of failureCases) {
    it(`keeps status and streams when the gate run fails on ${label}`, testEslint(({ runEslint, readGateRed }, context) => {
      const { runAnswer } = invokeRun(runEslint, { root: createRoot(context), mode: GATE_MODE, reply: () => createSpawnAnswer(patch) });
      assert.equal(runAnswer.state, FAILED_RUN);
      assert.equal(runAnswer.status, patch.status);
      assert.equal(runAnswer.stdout, PARTIAL_STDOUT);
      assert.equal(runAnswer.stderr, PARTIAL_STDERR);
      assert.match(runAnswer.cause, cause);
      assert.deepEqual(readGateRed(runAnswer), PARTIAL_LINES);
    }));
  }

  it('reads the partial standard output of a refused gate', testEslint(({ readGateRed }) => {
    assert.deepEqual(readGateRed({ state: REFUSED_RUN, stdout: PARTIAL_STDOUT }), PARTIAL_LINES);
  }));

  it('names the error below ESLint\'s crash banner as the cause of a failed run', testEslint(({ describeExit }) => {
    const cause = TYPESCRIPT_LOADER_FAILURE;
    const stderr = `\nOops! Something went wrong! :(\n\nESLint: 10.16.0\n\n${cause}\n    at loadConfigFile (config-loader.js:265:11)\n`;
    assert.ok(describeExit({ status: CONFIGURATION_FAILURE_EXIT, stderr }).includes(cause));
  }));

  it('accepts count exit 1 and returns the parsed array', testEslint(({ runEslint }, context) => {
    const root = createRoot(context);
    const fileReports = createCountFixture(root);
    const { runAnswer } = invokeRun(runEslint, { root, mode: COUNT_MODE, reply: () => createSpawnAnswer({ status: ESLINT_VIOLATIONS_EXIT, stdout: JSON.stringify(fileReports) }) });
    assert.equal(runAnswer.state, RAN, runAnswer.cause);
    assert.deepEqual(runAnswer.fileReports, fileReports);
  }));

  it('accepts a count report with no statistics and counts no typed run', testEslint(({ runEslint, readCount }, context) => {
    const root = createRoot(context);
    const report = { ...createEslintResult({ root, path: DEFAULT_SOURCE }), stats: undefined };
    const { runAnswer } = invokeRun(runEslint, { root, mode: COUNT_MODE, reply: () => createSpawnAnswer({ stdout: JSON.stringify([report]) }) });
    assert.equal(runAnswer.state, RAN, runAnswer.cause);
    assert.deepEqual(readCount(runAnswer.fileReports), { countByIdentifier: {}, unparsed: [], directiveCount: EXPECTED_REPORT_COUNTS.noDirective, typedFiles: [] });
  }));

  it('reads each recorded violation, fatal message, directive and typed file', testEslint(({ readCount }, context) => {
    const root = createRoot(context);
    assert.deepEqual(readCount(createCountFixture(root)), createExpectedCounts(root));
  }));

  it('includes a clean file where typed rule statistics show the typed layer ran', testEslint(({ readCount }, context) => {
    const root = createRoot(context);
    const fileReports = [createEslintResult({ root, path: TYPED_SOURCE, identifiers: [TYPED_IDENTIFIER] })];
    assert.deepEqual(readCount(fileReports), { countByIdentifier: {}, unparsed: [], directiveCount: EXPECTED_REPORT_COUNTS.noDirective, typedFiles: [join(root, TYPED_SOURCE)] });
  }));

  it('counts every violation in one real ESLint run over its own fixtures', { timeout: REAL_ESLINT_TIMEOUT }, testEslint(({ runEslint, readCount }, context) => {
    const root = deploy(createRoot(context));
    linkModules(root);
    for (const [path, body] of Object.entries(REAL_FIXTURES)) write(root, { path, body });
    const runAnswer = runEslint({ root, packageManager: NPM, mode: COUNT_MODE });
    assert.equal(runAnswer.state, RAN, runAnswer.cause);
    assert.equal(runAnswer.status, ESLINT_VIOLATIONS_EXIT);
    assert.deepEqual(readCount(runAnswer.fileReports), createExpectedCounts(root));
    assert.equal(existsSync(join(root, SUPPRESSIONS_PATH)), false);
  }));
});
