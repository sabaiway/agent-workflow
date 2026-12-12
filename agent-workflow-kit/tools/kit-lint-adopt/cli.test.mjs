import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { GATES, PACKAGE_JSON, WORKFLOW_STAMP, KIT_LINT_SETTINGS, KIT_FOLDER, NODE_MODULES } from '../../references/scripts/shared/index.mjs';
import { STATE_PATH, SUPPRESSIONS_PATH, lintCommandLinePath, deploy, createRoot, createDocsRoot, createProjectCopies, createRunFiles, write,
  DEFAULT_SOURCE, LINKED, NONE, REFRESH_FLAG, SOURCE_BODY, UTF8, placeRecord, createModuleTest, APPLY_FLAG, PRUNE_FLAG,
  MIGRATE_FLAG, WORKING_DIRECTORY_FLAG, recordReads, refuseAccess, ABSENT_STATE, LINE_SEPARATOR, SUCCESS_EXIT, STOP_EXIT, COMMAND_SEPARATOR,
  FIRST_INDEX, MAIN_WORK_TREE_PATTERN, REFRESH_APPLY_FLAGS, accessErrorPattern, INSTALL_PATTERN_INSENSITIVE, NOT_ADOPTED, EMPTY_COMMAND_PART
} from './project-harness.test.mjs';
import { recordSpawn, selectEslintModes, GATE_MODE, PRUNE_MODE } from './spawn-harness.test.mjs';
import { createGitEnvironment, readNoWorkTree, createNoRepositoryAnswer, createLinkedTree } from './git-harness.test.mjs';

const testCli = createModuleTest(() => import('./cli.mjs'));
const USAGE_EXIT = 2;
const UNKNOWN_FLAG = '--unknown';
const POSITIONAL_ARGUMENT = 'positional';
const MISSING_DIRECTORY_VALUE_LABEL = `${WORKING_DIRECTORY_FLAG} with no value`;
const EMPTY_DIRECTORY_VALUE_LABEL = `${WORKING_DIRECTORY_FLAG} with an empty value`;
const USAGE_PATTERN = /usage/i;
const DEPLOYMENT_PATTERN = /deployment|docs\/ai/i;
const NO_FLAGS_LABEL = 'no flags';
const applyFlagPattern = new RegExp(APPLY_FLAG);
const MOVE_PATTERN = /move/i;
const ADOPT_PREVIEW_LABEL = 'adopt preview';
const notAdoptedPattern = new RegExp(NOT_ADOPTED);
const CHANGED_PATTERN = /changed/;
const STOPPED_PATTERN = /stopped/;
const PRUNED_PATTERN = /pruned/;
const PASSING_GATE_PATTERN = /gate.*pass/i;
const refreshApplyPattern = new RegExp(REFRESH_APPLY_FLAGS.join(COMMAND_SEPARATOR));
const HELP_FLAG = '--help';
const PLACEMENTS = Object.freeze({ NONE, FIRST: 'first', MIDDLE: 'middle', LAST: 'last' });
const DEFAULT_FLAGS = Object.freeze([]);
const FLAGS_AFTER_FIRST_INDEX = 1;
const PREVIOUS_EVENT_OFFSET = 1;
const captureStreams = () => {
  const stdout = [];
  const stderr = [];
  return { stdout, stderr, log: (line) => stdout.push(String(line)), error: (line) => stderr.push(String(line)) };
};
const assertStream = ({ stdout, stderr }, code) => {
  const lines = code === SUCCESS_EXIT ? stdout : stderr;
  assert.deepEqual(code === SUCCESS_EXIT ? stderr : stdout, []);
  assert.ok(lines.length);
  return lines.join(LINE_SEPARATOR);
};
const prepareProject = (root) => {
  deploy(root);
  write(root, { path: DEFAULT_SOURCE, body: SOURCE_BODY });
};
const writeAdoptedFiles = (root) => {
  placeRecord(root);
  write(root, { path: SUPPRESSIONS_PATH, body: {} });
};
const createModeSeams = (root, streams) => {
  const { calls, spawnSync } = recordSpawn();
  return { calls, seams: { ...streams, spawnSync, env: createGitEnvironment(root),
    gitSpawn: createNoRepositoryAnswer,
    readWorkTree: readNoWorkTree, readProjectRunFiles: () => createRunFiles([DEFAULT_SOURCE]) } };
};
const dispatchModes = Object.freeze([
  { name: ADOPT_PREVIEW_LABEL, flags: DEFAULT_FLAGS, code: SUCCESS_EXIT, pattern: applyFlagPattern },
  { name: 'adopt apply', flags: [APPLY_FLAG], code: STOP_EXIT, pattern: INSTALL_PATTERN_INSENSITIVE },
  { name: 'refresh preview', flags: [REFRESH_FLAG], code: SUCCESS_EXIT, pattern: notAdoptedPattern },
  { name: 'refresh apply', flags: REFRESH_APPLY_FLAGS, code: SUCCESS_EXIT, pattern: notAdoptedPattern },
  { name: PRUNE_MODE, flags: [PRUNE_FLAG], code: SUCCESS_EXIT, pattern: notAdoptedPattern },
  { name: 'migrate preview', flags: [MIGRATE_FLAG], code: SUCCESS_EXIT, pattern: MOVE_PATTERN },
]);
const composeArguments = (flags, { root, placement }) => {
  const directoryArguments = [WORKING_DIRECTORY_FLAG, root];
  if (placement === NONE) return flags;
  if (placement === PLACEMENTS.FIRST) return [...directoryArguments, ...flags];
  if (placement === PLACEMENTS.MIDDLE) return [flags[FIRST_INDEX], ...directoryArguments, ...flags.slice(FLAGS_AFTER_FIRST_INDEX)];
  return [...flags, ...directoryArguments];
};
const runFromDirectory = (root, check) => {
  const previous = process.cwd();
  process.chdir(root);
  try { return check(); } finally { process.chdir(previous); }
};
const refreshApplyMode = dispatchModes.find(({ flags }) => flags === REFRESH_APPLY_FLAGS);
const dispatchCases = [
  ...dispatchModes.flatMap((mode) => [
    { mode, flags: mode.flags, placement: PLACEMENTS.LAST },
    { mode, flags: mode.flags, placement: PLACEMENTS.NONE },
  ]),
  { mode: refreshApplyMode, flags: REFRESH_APPLY_FLAGS, placement: PLACEMENTS.FIRST },
  { mode: refreshApplyMode, flags: REFRESH_APPLY_FLAGS, placement: PLACEMENTS.MIDDLE },
  { mode: refreshApplyMode, flags: [...REFRESH_APPLY_FLAGS].reverse(), placement: PLACEMENTS.LAST },
];
const assertDispatch = ({ main, root, mode, flags, placement }) => {
  const streams = captureStreams();
  const { calls, seams } = createModeSeams(root, streams);
  const commandArguments = composeArguments(flags, { root, placement });
  const code = placement === NONE ? runFromDirectory(root, () => main(commandArguments, seams)) : main(commandArguments, seams);
  assert.equal(code, mode.code, `flags ${flags.join(COMMAND_SEPARATOR)}, cwd ${placement}`);
  assert.match(assertStream(streams, code), mode.pattern);
  assert.deepEqual(calls, []);
  for (const path of [STATE_PATH, SUPPRESSIONS_PATH, GATES]) assert.equal(existsSync(join(root, path)), false);
};
const observeCommand = () => {
  const streams = captureStreams();
  const { reads, ...readSeams } = recordReads();
  const { calls, spawnSync } = recordSpawn();
  return { streams, reads, calls, seams: { ...streams, ...readSeams, spawnSync, gitSpawn: spawnSync } };
};

describe('spec:kit-lint-adopt/S1 dispatch, usage, streams and linked work tree order', () => {
  const copyProject = createProjectCopies({ after }, prepareProject);
  for (const { mode, flags, placement } of dispatchCases) {
    it(`dispatches ${mode.name} (${flags.join(COMMAND_SEPARATOR) || NO_FLAGS_LABEL}, cwd ${placement})`, testCli(({ main }, context) => {
      assertDispatch({ main, root: copyProject(context), mode, flags, placement });
    }));
  }

  for (const { flags, code, patterns, modes } of [
    { flags: [REFRESH_FLAG], code: SUCCESS_EXIT, patterns: [CHANGED_PATTERN, INSTALL_PATTERN_INSENSITIVE, refreshApplyPattern], modes: [] },
    { flags: REFRESH_APPLY_FLAGS, code: STOP_EXIT, patterns: [STOPPED_PATTERN, INSTALL_PATTERN_INSENSITIVE], modes: [] },
    { flags: [PRUNE_FLAG], code: SUCCESS_EXIT, patterns: [PRUNED_PATTERN, PASSING_GATE_PATTERN], modes: [PRUNE_MODE, GATE_MODE] },
  ]) {
    it(`distinguishes ${flags.join(COMMAND_SEPARATOR)} on a recorded project needing installation`, testCli(({ main }, context) => {
      const root = copyProject(context);
      writeAdoptedFiles(root);
      const streams = captureStreams();
      const { calls, seams } = createModeSeams(root, streams);
      assert.equal(main([...flags, WORKING_DIRECTORY_FLAG, root], seams), code);
      const text = assertStream(streams, code);
      for (const pattern of patterns) assert.match(text, pattern);
      assert.deepEqual(selectEslintModes(calls), modes);
      assert.equal(calls.length, modes.length);
    }));
  }

  it('returns 0 for help without reading or spawning', testCli(({ main }) => {
    const { streams, reads, calls, seams } = observeCommand();
    assert.equal(main([HELP_FLAG], seams), SUCCESS_EXIT);
    assert.match(assertStream(streams, SUCCESS_EXIT), USAGE_PATTERN);
    assert.deepEqual(reads, []);
    assert.deepEqual(calls, []);
  }));

  for (const { flags, label } of [
    [UNKNOWN_FLAG], [MIGRATE_FLAG, APPLY_FLAG], [MIGRATE_FLAG, REFRESH_FLAG], [MIGRATE_FLAG, PRUNE_FLAG],
    [MIGRATE_FLAG, MIGRATE_FLAG], [APPLY_FLAG, APPLY_FLAG], [REFRESH_FLAG, REFRESH_FLAG], [PRUNE_FLAG, PRUNE_FLAG], [HELP_FLAG, HELP_FLAG],
    [PRUNE_FLAG, APPLY_FLAG], [PRUNE_FLAG, REFRESH_FLAG], [REFRESH_FLAG, PRUNE_FLAG, APPLY_FLAG],
    [HELP_FLAG, APPLY_FLAG], [REFRESH_FLAG, HELP_FLAG], [POSITIONAL_ARGUMENT],
  ].map((flags) => ({ flags, label: flags.join(COMMAND_SEPARATOR) })).concat([
    { flags: [WORKING_DIRECTORY_FLAG], label: MISSING_DIRECTORY_VALUE_LABEL },
    { flags: [WORKING_DIRECTORY_FLAG, EMPTY_COMMAND_PART], label: EMPTY_DIRECTORY_VALUE_LABEL },
  ])) {
    it(`rejects ${label} before reading the project`, testCli(({ main }) => {
      const { streams, reads, calls, seams } = observeCommand();
      assert.equal(main(flags, seams), USAGE_EXIT);
      assertStream(streams, USAGE_EXIT);
      assert.deepEqual(reads, []);
      assert.deepEqual(calls, []);
    }));
  }

  for (const { label, composeCaseArguments } of [
    { label: 'missing directory', composeCaseArguments: ({ absent }) => [WORKING_DIRECTORY_FLAG, absent] },
    { label: 'regular file', composeCaseArguments: ({ manifest }) => [WORKING_DIRECTORY_FLAG, manifest] },
    { label: 'duplicate cwd', composeCaseArguments: ({ root }) => [WORKING_DIRECTORY_FLAG, root, WORKING_DIRECTORY_FLAG, root] },
    { label: 'help with a cwd', composeCaseArguments: ({ root }) => [HELP_FLAG, WORKING_DIRECTORY_FLAG, root] },
  ]) {
    it(`rejects ${label} before reading the project`, testCli(({ main }, context) => {
      const root = copyProject(context);
      const manifest = join(root, PACKAGE_JSON);
      const absent = join(root, ABSENT_STATE);
      const { streams, reads, calls, seams } = observeCommand();
      assert.equal(main(composeCaseArguments({ root, manifest, absent }), seams), USAGE_EXIT);
      assertStream(streams, USAGE_EXIT);
      assert.ok(reads.every((path) => [root, manifest, absent].includes(path)));
      assert.deepEqual(calls, []);
    }));
  }

  for (const mode of dispatchModes) {
    it(`stops ${mode.name} in a non-deployment before reading project inputs`, testCli(({ main }, context) => {
      const root = createRoot(context);
      const { streams, reads, calls, seams } = observeCommand();
      assert.equal(main([...mode.flags, WORKING_DIRECTORY_FLAG, root], seams), STOP_EXIT);
      assert.match(assertStream(streams, STOP_EXIT), DEPLOYMENT_PATTERN);
      assert.ok(!reads.includes(join(root, PACKAGE_JSON)));
      assert.deepEqual(calls, []);
    }));
  }

  it('names the unreadable --cwd and its cause at exit 2', testCli(({ main }, context) => {
    const root = createRoot(context);
    const streams = captureStreams();
    assert.equal(main([WORKING_DIRECTORY_FLAG, root], { ...streams, stat: refuseAccess, readdir: refuseAccess }), USAGE_EXIT);
    const text = assertStream(streams, USAGE_EXIT);
    assert.ok(text.includes(root), text);
    assert.match(text, accessErrorPattern);
  }));

  for (const { flags, recorded, expected } of [
    { flags: DEFAULT_FLAGS, recorded: false, expected: STOP_EXIT },
    { flags: [APPLY_FLAG], recorded: false, expected: STOP_EXIT },
    { flags: [MIGRATE_FLAG], recorded: false, expected: STOP_EXIT },
    { flags: [REFRESH_FLAG], recorded: true, expected: STOP_EXIT },
    { flags: REFRESH_APPLY_FLAGS, recorded: true, expected: STOP_EXIT },
    { flags: [REFRESH_FLAG], recorded: false, expected: SUCCESS_EXIT },
  ]) {
    it(`linked work tree: ${flags.join(COMMAND_SEPARATOR) || ADOPT_PREVIEW_LABEL} (record: ${recorded})`, testCli(({ main }, context) => {
      const root = copyProject(context);
      const mainRoot = createRoot(context);
      if (recorded) writeAdoptedFiles(root);
      const streams = captureStreams();
      const { calls, seams } = createModeSeams(root, streams);
      const observedEvents = [];
      const preconditionPaths = [STATE_PATH, SUPPRESSIONS_PATH, PACKAGE_JSON, GATES, WORKFLOW_STAMP, KIT_LINT_SETTINGS, KIT_FOLDER, NODE_MODULES];
      const { reads, ...readSeams } = recordReads({ reads: observedEvents, include: (path) => preconditionPaths.some((file) => String(path).startsWith(join(root, file))) });
      const readWorkTree = () => {
        observedEvents.push(LINKED);
        return createLinkedTree(mainRoot);
      };
      const readProjectRunFiles = () => {
        observedEvents.push(DEFAULT_SOURCE);
        return createRunFiles([DEFAULT_SOURCE]);
      };
      const code = main([...flags, WORKING_DIRECTORY_FLAG, root], { ...seams, readWorkTree, readProjectRunFiles,
        ...readSeams });
      assert.equal(code, expected);
      const text = assertStream(streams, code);
      const events = reads.filter((event, index) => event !== reads[index - PREVIOUS_EVENT_OFFSET]);
      const unrecordedOrder = flags.includes(REFRESH_FLAG) ? [join(root, STATE_PATH)] : [LINKED];
      const expectedOrder = recorded ? [join(root, STATE_PATH), join(root, SUPPRESSIONS_PATH), LINKED] : unrecordedOrder;
      assert.deepEqual(events, expectedOrder);
      assert.deepEqual(calls, []);
      if (expected === SUCCESS_EXIT) return assert.match(text, notAdoptedPattern);
      assert.ok(text.includes(mainRoot), text);
      assert.match(text, MAIN_WORK_TREE_PATTERN);
    }));
  }

  for (const { flags, code, pattern } of [
    { flags: [HELP_FLAG], code: SUCCESS_EXIT, pattern: USAGE_PATTERN },
    { flags: [REFRESH_FLAG], code: STOP_EXIT, pattern: DEPLOYMENT_PATTERN },
    { flags: [UNKNOWN_FLAG], code: USAGE_EXIT, pattern: USAGE_PATTERN },
  ]) {
    it(`entry wires exit ${code} to its stream`, (context) => {
      const root = createRoot(context);
      const commandArguments = code === STOP_EXIT ? [...flags, WORKING_DIRECTORY_FLAG, root] : flags;
      const childDirectory = code === STOP_EXIT ? createDocsRoot(context) : createRoot(context);
      const child = spawnSync(process.execPath, [lintCommandLinePath, ...commandArguments], { cwd: childDirectory, env: createGitEnvironment(root), encoding: UTF8 });
      assert.ifError(child.error);
      assert.equal(child.status, code, child.stderr);
      const text = assertStream({ stdout: child.stdout.trim() ? [child.stdout] : [], stderr: child.stderr.trim() ? [child.stderr] : [] }, code);
      assert.match(text, pattern);
    });
  }
});
