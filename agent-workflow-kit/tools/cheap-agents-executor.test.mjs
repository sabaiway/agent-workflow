import assert from 'node:assert/strict';
import { existsSync, linkSync, lstatSync, mkdirSync, readFileSync, symlinkSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { describe, it } from 'node:test';
import { LINE_FEED, SPACE, SUCCESS_EXIT, TEXT_ENCODING } from '../../scripts/testing/process-text/index.mjs';
import { makeTemporaryDirectory } from '../../scripts/testing/repository-builders/index.mjs';
import { snapshotTree } from '../../scripts/testing/tree-snapshot/index.mjs';
import { ORCHESTRATION, VEHICLES } from '../references/scripts/shared/index.mjs';
import { writeFixtureText } from '../references/scripts/test-support/index.mjs';
import { normalizeWhitespace } from '../test/mode-doc-harness.test.mjs';
import { BUNDLED_AGENTS_DIR, formatResult, preflightCheapAgents, surveyExecutorVehicle, writeCheapAgents } from './cheap-agents.mjs';
import { executorTemplate, readExecutorPosture } from './cheap-agents-read.mjs';
import {
  AGENTS_ENTRY, AGENTS_FILE_REFUSAL, AGENTS_LINK_REFUSAL, BUNDLE_CODE, CLAUDE_ENTRY, CLAUDE_FILE_REFUSAL, CLAUDE_LINK_REFUSAL, CURRENT, CUSTOMIZED, DERIVED_DRY_TAIL, DERIVED_REVIEW, DERIVED_TAIL, EARLIER_BODY,
  EXECUTOR_ENTRY, EXECUTOR_FILE, EXECUTOR_POSTURE_LINE, EXECUTOR_SECTION, EXECUTOR_SETTINGS, FALLBACK_FILE, HELP_FLAG, ITEM_LEAD, KIT_FILES, LINK_CODE, MISSING, PLACE,
  PLACED, PLANNED_FILES, REDERIVE, REFUSED_EXIT, RUN_MODES, SECTION_DEFAULTS, UNPROBED_KIND, UNREADABLE_KIND, UNUSABLE, USAGE_EXIT, WORKING_DIRECTORY_FLAG,
  composeAgentPath, composePlannedBody, fillComponent, makeProject, makeSingleFileBundle, makeStopDependencies, mapActions, readAgentBody, readBundledBody, runMain,
  runWriter, writeAgentFile,
} from './cheap-agents.test/harness.test.mjs';

const EXECUTOR_LEAD = `${ITEM_LEAD}${EXECUTOR_ENTRY}: `;
const DERIVED_LINE = `${ITEM_LEAD}${EXECUTOR_ENTRY}:${DERIVED_TAIL}`;
const DERIVED_DRY_LINE = `${ITEM_LEAD}${EXECUTOR_ENTRY}:${DERIVED_DRY_TAIL}`;
const WOULD_PLACE_LINE = `${EXECUTOR_LEAD}would place`;
const NO_THROW_MESSAGE = 'the call was expected to throw';
const APPLY_LEAD = 'to apply, run exactly: node ';
const ATTRIBUTION_PATTERN = /hand edit|\b(?:you|user) edited\b/iu;
const DRY_RUN_HEADING = 'agent-workflow subagent vehicles — DRY RUN (no changes)';
const SETTINGS_CODE = 'CHEAP_AGENTS_VEHICLES';
const EXECUTOR_FLAG = '--executor';
const UNKNOWN_FLAG_LINE = 'unknown argument: --executor';
const { executor: configuredPosture } = EXECUTOR_SETTINGS;
const LSTAT_EVENT = 'lstat';
const READ_EVENT = 'read';
const BUNDLE_EVENT = 'read the bundle';
const CLAUDE_PROBE = `${LSTAT_EVENT} ${CLAUDE_ENTRY}`;
const AGENTS_PROBE = `${LSTAT_EVENT} ${AGENTS_ENTRY}`;
const SETTINGS_PROBE = `${LSTAT_EVENT} ${VEHICLES}`;
const SETTINGS_READ = `${READ_EVENT} ${VEHICLES}`;
const EXECUTOR_PROBE = `${LSTAT_EVENT} ${EXECUTOR_ENTRY}`;
const EXECUTOR_READ = `${READ_EVENT} ${EXECUTOR_ENTRY}`;
const PROBED_EVENTS = Object.freeze([CLAUDE_PROBE, AGENTS_PROBE, SETTINGS_PROBE]);
const READ_EVENTS = Object.freeze([...PROBED_EVENTS, SETTINGS_READ]);
const postureRows = Object.freeze([
  Object.freeze({
    situation: 'with no settings file', settingsReads: Object.freeze([]),
    posture: Object.freeze({ ...SECTION_DEFAULTS[EXECUTOR_SECTION], source: 'default' }),
    postureLine: 'executor posture: model=opus effort=high fallback=sonnet (source: default) — set in docs/ai/vehicles.json',
  }),
  Object.freeze({
    situation: 'with a settings file', vehicles: EXECUTOR_SETTINGS, settingsReads: Object.freeze([SETTINGS_READ]),
    posture: Object.freeze({ ...configuredPosture, source: 'file' }),
    postureLine: EXECUTOR_POSTURE_LINE,
  }),
]);
const OWN_EXECUTOR_BODY = '---\nname: executor\ntools: Read, Bash\n---\nHand edit\n';
const OWN_EXECUTOR_BODY_WITHOUT_TOOLS = '---\nname: executor\n---\nHand edit\n';
const OWN_BODY_ROWS = Object.freeze([
  Object.freeze({ grant: 'a tools line holding Bash', body: OWN_EXECUTOR_BODY }),
  Object.freeze({ grant: 'no tools line', body: OWN_EXECUTOR_BODY_WITHOUT_TOOLS }),
]);
const MALFORMED_DOCUMENT = '{ not json';

const composeOwnBody = (file) => `Customized ${file}\n`;
const captureError = (run) => {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error(NO_THROW_MESSAGE);
};
const { message: parseMessage } = captureError(() => JSON.parse(MALFORMED_DOCUMENT));

const makeReadTrace = (dependencies = {}) => {
  const events = [];
  const { lstat = lstatSync, readFile = readFileSync } = dependencies;
  return {
    events,
    tracedDependencies: {
      lstat: (path) => {
        events.push({ kind: LSTAT_EVENT, path });
        return lstat(path);
      },
      readFile: (path, ...options) => {
        events.push({ kind: READ_EVENT, path });
        return readFile(path, ...options);
      },
    },
  };
};
const nameEvents = (root, events) => events.map(({ kind, path }) => (path.startsWith(BUNDLED_AGENTS_DIR) ? BUNDLE_EVENT : `${kind} ${relative(root, path)}`));
const nameFirstEvents = (root, events) => [...new Set(nameEvents(root, events))];

const makeWriteTrace = () => {
  const writes = [];
  const recordWrite = (...argumentsList) => writes.push(argumentsList);
  return { writes, writeDependencies: { mkdir: recordWrite, writeFile: recordWrite } };
};
const runWriterForFile = (root, { file, dryRun }) => {
  const placement = runWriter(root, dryRun);
  const planned = placement.plan.find(({ name }) => name === file);
  const body = existsSync(composeAgentPath(root, file)) ? readAgentBody(root, file) : undefined;
  return { placement, outcome: { wrote: placement.wrote, action: planned?.action, body } };
};
const listReportLines = (placement) => formatResult(placement).split(LINE_FEED);

const EXECUTOR_LINE_LEAD = 'executor ';
const EXECUTOR_DESCRIPTION_LEAD = 'executor is the one FULL-TOOL vehicle';
const assertPostureReport = (placement, postureLine) => {
  const [descriptionLine, ...postureLines] = listReportLines(placement).filter((line) => line.startsWith(EXECUTOR_LINE_LEAD));
  assert.ok(descriptionLine.startsWith(EXECUTOR_DESCRIPTION_LEAD), descriptionLine);
  assert.deepEqual(postureLines, [postureLine]);
};

describe('the derived executor body (spec:executor-vehicle/S1)', () => {
  for (const { situation, vehicles, posture } of postureRows) {
    it(`${situation}: only the model and effort lines take the resolved posture, never the fallback`, (context) => {
      const content = composePlannedBody(EXECUTOR_FILE, vehicles);
      assert.deepEqual(readExecutorPosture(makeProject(context, { vehicles })), { posture, reason: null });
      const { name, content: templateContent } = executorTemplate(posture);
      assert.deepEqual([name, templateContent], [EXECUTOR_FILE, content]);
    });
  }

  it('a bundle with no executor template is refused, never answered with another template', (context) => {
    assert.throws(() => executorTemplate(configuredPosture, { bundleDir: makeSingleFileBundle(context) }), { code: BUNDLE_CODE });
  });
});

const BLOCKED_ROWS = Object.freeze([
  Object.freeze({
    blockage: 'a symlinked .claude', ancestor: CLAUDE_ENTRY, isLink: true, expectedEvents: Object.freeze([CLAUDE_PROBE]),
    reason: CLAUDE_LINK_REFUSAL,
  }),
  Object.freeze({
    blockage: 'a regular file at .claude', ancestor: CLAUDE_ENTRY, isLink: false, expectedEvents: Object.freeze([CLAUDE_PROBE]),
    reason: CLAUDE_FILE_REFUSAL,
  }),
  Object.freeze({
    blockage: 'a symlinked .claude/agents', ancestor: AGENTS_ENTRY, isLink: true, expectedEvents: Object.freeze([CLAUDE_PROBE, AGENTS_PROBE]),
    reason: AGENTS_LINK_REFUSAL,
  }),
  Object.freeze({
    blockage: 'a regular file at .claude/agents', ancestor: AGENTS_ENTRY, isLink: false, expectedEvents: Object.freeze([CLAUDE_PROBE, AGENTS_PROBE]),
    reason: AGENTS_FILE_REFUSAL,
  }),
]);
const LINKED_DIRECTORY = 'linked';
const NOT_A_DIRECTORY_TEXT = 'Not a directory\n';
const blockAncestor = (root, { ancestor, isLink }) => {
  if (!isLink) return writeFixtureText(root, { relativePath: ancestor, text: NOT_A_DIRECTORY_TEXT });
  const linkedDirectory = join(root, LINKED_DIRECTORY);
  mkdirSync(linkedDirectory);
  mkdirSync(dirname(join(root, ancestor)), { recursive: true });
  return symlinkSync(linkedDirectory, join(root, ancestor));
};

const DENIED_SETTINGS_REASON = 'docs/ai/vehicles.json: unreadable (EACCES)';
const NO_EXECUTOR = Object.freeze({ neighbour: 'no placed executor', placedFiles: Object.freeze([]) });
const PLACED_EXECUTOR = Object.freeze({ neighbour: 'a placed executor', placedFiles: Object.freeze([EXECUTOR_FILE]) });
const settingsFailureRows = Object.freeze([
  {
    ...PLACED_EXECUTOR, failure: 'malformed settings', reason: `docs/ai/vehicles.json: unreadable (${parseMessage})`,
    expectedEvents: READ_EVENTS,
    breakSettings: (root) => {
      writeFixtureText(root, { relativePath: VEHICLES, text: MALFORMED_DOCUMENT });
      return {};
    },
  },
  {
    ...NO_EXECUTOR, failure: 'settings whose read is denied', reason: DENIED_SETTINGS_REASON,
    expectedEvents: READ_EVENTS,
    breakSettings: (root) => makeStopDependencies({ target: join(root, VEHICLES), kind: UNREADABLE_KIND }),
  },
  {
    ...PLACED_EXECUTOR, failure: 'settings whose probe is denied', reason: DENIED_SETTINGS_REASON,
    expectedEvents: PROBED_EVENTS,
    breakSettings: (root) => makeStopDependencies({ target: join(root, VEHICLES), kind: UNPROBED_KIND }),
  },
].map(Object.freeze));

describe('the executor survey (spec:executor-vehicle/S2)', () => {
  for (const { situation, vehicles, posture, settingsReads } of postureRows) {
    it(`${situation}: an absent file answers missing and the derived bytes answer placed, never customized and never judged before the directories, the settings and the bundle`, (context) => {
      const root = makeProject(context, { vehicles });
      assert.deepEqual(surveyExecutorVehicle(root), { state: MISSING, reason: null, rel: EXECUTOR_ENTRY });
      writeAgentFile(root, { file: EXECUTOR_FILE, body: composePlannedBody(EXECUTOR_FILE, vehicles) });
      const { events, tracedDependencies } = makeReadTrace();
      assert.deepEqual(surveyExecutorVehicle(root, tracedDependencies), { state: PLACED, reason: null, rel: EXECUTOR_ENTRY });
      assert.deepEqual(nameFirstEvents(root, events), [
        ...PROBED_EVENTS, ...settingsReads, BUNDLE_EVENT,
        EXECUTOR_PROBE, EXECUTOR_READ,
      ]);
    });

    for (const { grant, body } of OWN_BODY_ROWS) {
      it(`${situation}: differing bytes that name executor with ${grant} are customized, never missing or unusable`, (context) => {
        const root = makeProject(context, { vehicles });
        writeAgentFile(root, { file: EXECUTOR_FILE, body });
        assert.deepEqual(surveyExecutorVehicle(root), { state: CUSTOMIZED, reason: null, rel: EXECUTOR_ENTRY });
      });
    }
  }

  for (const { blockage, ancestor, isLink, expectedEvents, reason } of BLOCKED_ROWS) {
    it(`${blockage} is unusable by the writer's own refusal before the broken settings are read`, (context) => {
      const root = makeProject(context);
      writeFixtureText(root, { relativePath: VEHICLES, text: MALFORMED_DOCUMENT });
      blockAncestor(root, { ancestor, isLink });
      const { events, tracedDependencies } = makeReadTrace();
      assert.deepEqual(surveyExecutorVehicle(root, tracedDependencies), { state: UNUSABLE, reason, rel: EXECUTOR_ENTRY });
      assert.deepEqual(nameEvents(root, events), expectedEvents);
      assert.throws(() => preflightCheapAgents({ cwd: root }), { code: LINK_CODE, message: reason });
    });
  }

  for (const { failure, neighbour, placedFiles, reason, expectedEvents, breakSettings } of settingsFailureRows) {
    it(`${failure} beside ${neighbour} are unusable by the reader's own reason, never missing, customized or a default`, (context) => {
      const root = makeProject(context, { vehicles: EXECUTOR_SETTINGS });
      for (const file of placedFiles) writeAgentFile(root, { file, body: OWN_EXECUTOR_BODY });
      const { events, tracedDependencies } = makeReadTrace(breakSettings(root));
      assert.deepEqual(surveyExecutorVehicle(root, tracedDependencies), { state: UNUSABLE, reason, rel: VEHICLES });
      assert.deepEqual(nameEvents(root, events), expectedEvents);
    });
  }
});

const SHARED_FILE = 'shared.md';
const neighbourFiles = Object.freeze(KIT_FILES.filter((file) => file !== EXECUTOR_FILE));
const REPLACED_ROWS = Object.freeze([
  Object.freeze({ edit: 'a hand edit that still names executor', replacedBody: OWN_EXECUTOR_BODY }),
  Object.freeze({ edit: 'a hand edit with no frontmatter', replacedBody: 'Hand edit without frontmatter\n' }),
]);

describe('the executor beside every other kit agent file (spec:executor-vehicle/S3)', () => {
  for (const { situation, vehicles, postureLine } of postureRows) {
    it(`${situation}: an absent executor is planned, placed with the derived body and then left, never written by the dry run or a second apply, its posture and source reported`, (context) => {
      const root = makeProject(context, { vehicles });
      const body = composePlannedBody(EXECUTOR_FILE, vehicles);
      const tree = snapshotTree(root);
      const preview = runWriterForFile(root, { file: EXECUTOR_FILE, dryRun: true });
      assert.deepEqual(preview.outcome, { wrote: false, action: PLACE, body: undefined });
      assert.deepEqual(snapshotTree(root), tree);
      assertPostureReport(preview.placement, postureLine);
      const applied = runWriterForFile(root, { file: EXECUTOR_FILE, dryRun: false });
      assert.deepEqual(applied.outcome, { wrote: true, action: PLACE, body });
      assertPostureReport(applied.placement, postureLine);
      assert.deepEqual(runWriterForFile(root, { file: EXECUTOR_FILE, dryRun: false }).outcome, { wrote: false, action: CURRENT, body });
    });

    for (const { edit, replacedBody } of REPLACED_ROWS) {
      it(`${situation}: ${edit} is kept by a dry run alone and re-derived by an apply, no line laying it on the user`, (context) => {
        const root = makeProject(context, { vehicles });
        const body = composePlannedBody(EXECUTOR_FILE, vehicles);
        fillComponent(root, { vehicles, currentFiles: neighbourFiles });
        writeAgentFile(root, { file: EXECUTOR_FILE, body: replacedBody });
        const planned = preflightCheapAgents({ cwd: root, derived: [{ name: EXECUTOR_FILE, content: body }] }).plan.find(({ name }) => name === EXECUTOR_FILE);
        assert.deepEqual([planned.action, planned.existing, planned.content], [REDERIVE, replacedBody, body]);
        const preview = runWriterForFile(root, { file: EXECUTOR_FILE, dryRun: true });
        assert.deepEqual(preview.outcome, { wrote: false, action: REDERIVE, body: replacedBody });
        const neighbours = preview.placement.plan.filter(({ name }) => name !== EXECUTOR_FILE);
        assert.deepEqual(new Set(neighbours.map(({ action }) => action)), new Set([CURRENT]));
        const previewLines = listReportLines(preview.placement);
        assert.deepEqual(previewLines.filter((line) => line.startsWith(EXECUTOR_LEAD)), [DERIVED_DRY_LINE]);
        assert.equal(previewLines.some((line) => line.startsWith(APPLY_LEAD)), true);
        const applied = runWriterForFile(root, { file: EXECUTOR_FILE, dryRun: false });
        assert.deepEqual(applied.outcome, { wrote: true, action: REDERIVE, body });
        const appliedLines = listReportLines(applied.placement);
        assert.deepEqual(appliedLines.filter((line) => line.startsWith(EXECUTOR_LEAD)), [DERIVED_LINE]);
        assert.deepEqual([...previewLines, ...appliedLines].filter((line) => ATTRIBUTION_PATTERN.test(line)), []);
      });
    }
  }

  it('every differing kit file is kept by a dry run and re-derived by an apply, never one skipped, repeated or out of the plan\'s order', (context) => {
    const root = makeProject(context, { review: DERIVED_REVIEW, vehicles: EXECUTOR_SETTINGS });
    for (const file of PLANNED_FILES) writeAgentFile(root, { file, body: composeOwnBody(file) });
    const plannedActions = PLANNED_FILES.map((file) => [file, REDERIVE]);
    const readBodies = () => PLANNED_FILES.map((file) => readAgentBody(root, file));
    assert.deepEqual(mapActions(runWriter(root, true).plan), plannedActions);
    assert.deepEqual(readBodies(), PLANNED_FILES.map(composeOwnBody));
    assert.deepEqual(mapActions(runWriter(root, false).plan), plannedActions);
    assert.deepEqual(readBodies(), PLANNED_FILES.map((file) => composePlannedBody(file, EXECUTOR_SETTINGS)));
  });

  it('a hard-linked executor is replaced, never written through to the shared file', (context) => {
    const root = makeProject(context, { vehicles: EXECUTOR_SETTINGS });
    const target = composeAgentPath(root, EXECUTOR_FILE);
    writeFixtureText(root, { relativePath: SHARED_FILE, text: OWN_EXECUTOR_BODY });
    mkdirSync(dirname(target), { recursive: true });
    linkSync(join(root, SHARED_FILE), target);
    assert.deepEqual(runWriterForFile(root, { file: EXECUTOR_FILE, dryRun: false }).outcome, {
      wrote: true, action: REDERIVE, body: composePlannedBody(EXECUTOR_FILE, EXECUTOR_SETTINGS),
    });
    assert.equal(readFileSync(join(root, SHARED_FILE), TEXT_ENCODING), OWN_EXECUTOR_BODY);
  });

  it('--executor is an unknown argument with nothing read, and the help never offers it', (context) => {
    const root = makeProject(context, { vehicles: EXECUTOR_SETTINGS });
    const { events, tracedDependencies } = makeReadTrace();
    const { exit, output, errors: [firstError] } = runMain([EXECUTOR_FLAG, WORKING_DIRECTORY_FLAG, root], tracedDependencies);
    assert.deepEqual([exit, output, firstError, events], [USAGE_EXIT, [], UNKNOWN_FLAG_LINE, []]);
    assert.equal(runMain([HELP_FLAG]).output.join(LINE_FEED).includes(EXECUTOR_FLAG), false);
  });
});

const fallbackRows = Object.freeze([
  Object.freeze({ token: 'a family', vehicles: Object.freeze({ executor: Object.freeze({ ...configuredPosture, fallback: 'fable' }) }) }),
  Object.freeze({ token: 'an exact id', vehicles: Object.freeze({ executor: Object.freeze({ ...configuredPosture, fallback: 'claude-opus-5-6' }) }) }),
  Object.freeze({ token: 'the model itself', vehicles: Object.freeze({ executor: Object.freeze({ ...configuredPosture, fallback: 'sonnet' }) }) }),
]);
const earlierSettings = Object.freeze({ executor: Object.freeze({ ...configuredPosture, fallback: 'haiku' }) });

describe('the executor on its fallback model (spec:executor-vehicle/S11)', () => {
  for (const { token, vehicles } of fallbackRows) {
    it(`${token} as the fallback: placed under its own name, description and model with the executor's effort, never given the executor's own body, never rewritten when current and never kept from an earlier fallback`, (context) => {
      const root = makeProject(context, { vehicles });
      const body = composePlannedBody(FALLBACK_FILE, vehicles);
      const applyFallback = () => runWriterForFile(root, { file: FALLBACK_FILE, dryRun: false }).outcome;
      assert.deepEqual(applyFallback(), { wrote: true, action: PLACE, body });
      assert.deepEqual(applyFallback(), { wrote: false, action: CURRENT, body });
      writeAgentFile(root, { file: FALLBACK_FILE, body: composePlannedBody(FALLBACK_FILE, earlierSettings) });
      assert.deepEqual(applyFallback(), { wrote: true, action: REDERIVE, body });
    });
  }
});

describe('unreadable settings stop the agents writer (spec:executor-vehicle/S4)', () => {
  for (const { mode, dryRun, flag } of RUN_MODES) {
    for (const { failure, reason, breakSettings } of settingsFailureRows) {
      it(`${mode}: ${failure} beside a malformed orchestration config, never named first, quoted with nothing placed`, (context) => {
        const root = makeProject(context, { vehicles: EXECUTOR_SETTINGS });
        writeFixtureText(root, { relativePath: ORCHESTRATION, text: MALFORMED_DOCUMENT });
        const { writes, writeDependencies } = makeWriteTrace();
        const dependencies = { ...writeDependencies, ...breakSettings(root) };
        const tree = snapshotTree(root);
        const message = `[agent-workflow-kit] ${reason} — the agents writer cannot derive the kit agent files — nothing is placed`;
        assert.throws(() => writeCheapAgents({ cwd: root, dryRun }, dependencies), { code: SETTINGS_CODE, exitCode: REFUSED_EXIT, message });
        assert.deepEqual(runMain([flag, WORKING_DIRECTORY_FLAG, root], dependencies), { exit: REFUSED_EXIT, output: [], errors: [message] });
        assert.deepEqual([writes, snapshotTree(root)], [[], tree]);
      });
    }
  }
});

const ROOT_LINK = 'link';
const LINK_ENDINGS = Object.freeze(['', '/', '/.']);
const linkProject = (context, root) => {
  const link = join(makeTemporaryDirectory(context), ROOT_LINK);
  symlinkSync(root, link);
  return link;
};
const composeRootRefusal = (link) => `[agent-workflow-kit] the project root ${link} is a symlink — refusing to write through it`;

describe('a symlinked project root (spec:executor-vehicle/S8)', () => {
  for (const { mode, dryRun, flag } of RUN_MODES) {
    for (const ending of LINK_ENDINGS) {
      it(`${mode} of <link>${ending} is refused by the root's own status alone, nothing behind it read or written`, (context) => {
        const root = makeProject(context, { vehicles: EXECUTOR_SETTINGS });
        writeAgentFile(root, { file: EXECUTOR_FILE, body: EARLIER_BODY });
        const link = linkProject(context, root);
        const workingDirectory = `${link}${ending}`;
        const tree = snapshotTree(root);
        const message = composeRootRefusal(link);
        const refusal = { code: LINK_CODE, exitCode: REFUSED_EXIT, message };
        const { events, tracedDependencies } = makeReadTrace();
        assert.throws(() => writeCheapAgents({ cwd: workingDirectory, dryRun }, tracedDependencies), refusal);
        assert.throws(() => preflightCheapAgents({ cwd: workingDirectory }, tracedDependencies), refusal);
        assert.deepEqual(runMain([flag, WORKING_DIRECTORY_FLAG, workingDirectory], tracedDependencies), { exit: REFUSED_EXIT, output: [], errors: [message] });
        assert.deepEqual(nameFirstEvents(dirname(link), events), [`${LSTAT_EVENT} ${ROOT_LINK}`]);
        assert.deepEqual(snapshotTree(root), tree);
      });
    }
  }
});

const FILE_ROOT = 'file';
const ABSENT_ROOT = 'absent';
const FILE_ROOT_ROWS = Object.freeze([
  Object.freeze({ place: 'a regular file as the project root', relativePath: FILE_ROOT }),
  Object.freeze({ place: 'a project root under a regular file', relativePath: 'file/project' }),
]);
const UNREACHABLE_SETTINGS_REASON = 'docs/ai/vehicles.json: unreadable (ENOTDIR)';
const previewRows = Object.freeze([
  { place: 'an absent project root', composeRoot: (context) => join(makeTemporaryDirectory(context), ABSENT_ROOT) },
  {
    place: 'a project root under a symlinked parent',
    composeRoot: (context) => {
      const root = makeProject(context, { vehicles: EXECUTOR_SETTINGS });
      return join(linkProject(context, dirname(root)), basename(root));
    },
  },
].map(Object.freeze));

describe('a project root that is no symlink', () => {
  for (const { place, relativePath } of FILE_ROOT_ROWS) {
    it(`${place} is stopped by the settings read naming its file, never taken for an absent project`, (context) => {
      const directory = makeTemporaryDirectory(context);
      writeFixtureText(directory, { relativePath: FILE_ROOT, text: NOT_A_DIRECTORY_TEXT });
      const { exit, output, errors } = runMain([WORKING_DIRECTORY_FLAG, join(directory, relativePath)]);
      assert.deepEqual([exit, output, errors.map((line) => line.includes(UNREACHABLE_SETTINGS_REASON))], [REFUSED_EXIT, [], [true]], errors.join(LINE_FEED));
    });
  }

  for (const { place, composeRoot } of previewRows) {
    it(`${place} is previewed, never refused`, (context) => {
      const { exit, output, errors } = runMain([WORKING_DIRECTORY_FLAG, composeRoot(context)]);
      const [heading, ...lines] = output.join(LINE_FEED).split(LINE_FEED);
      assert.deepEqual([exit, errors, heading], [SUCCESS_EXIT, [], DRY_RUN_HEADING]);
      assert.deepEqual(lines.filter((line) => line.startsWith(EXECUTOR_LEAD)), [WOULD_PLACE_LINE]);
    });
  }
});

const APPROVAL_BULLET = /^- \*\*A code or test slice runs only on an approved plan[^\n]*(?:\n {2}[^\n]*)*/mu;
const SUITES_BULLET = /^- \*\*You run the suites[^\n]*(?:\n {2}[^\n]*)*/mu;
const RETURN_BULLET = /^[^\n]*\bfinal\s+message[\s\S]*\S/imu;
const BULLET_LINE_WRAP = /\n {2}/gu;
const RETURN_BULLET_TEXT = "- **Your final message IS the return value.** The exact paths you changed, each touched code file you report as unchecked, the commands you ran with their results, each break the code rules' check *Before the work is handed on* found and you could not fix, with its `file:line`, the rule or sentence it breaks or the input and the wrong outcome, and the reason, and anything left undone with the reason."
  + ' Resumed for that check, you return this whole result again, with each break you fixed and each you left, its `file:line`, the rule or sentence it breaks or the input and the wrong outcome and, for one you left, the reason, and with each match you found in another out row\'s Files; none is a normal answer.'
  + ' Nothing else: the orchestrator verifies every returned slice by running its suites again.';
const RUN_RULE_PATTERN = /\b(?:re-run|rerun|run again|final run|no known red)\b/i;
const GATES_STEP_POINTER_PATTERN = /failing (?:suite or gate|gate or suite).*plan-execution.*(?:step 6|gates step)|plan-execution.*(?:step 6|gates step).*failing (?:suite or gate|gate or suite)/i;
const SENTENCE_BREAK = /(?<=\.)(?:\*\*)? /u;
const PROJECT_RULES_PATTERN = /\bproject's rules\b(?! (?:that )?the brief names)/i;
const RULES_DUTY_SENTENCES = Object.freeze([
  Object.freeze(['everything the slice writes keeps the project\'s rules', Object.freeze([/\b(?:everything|all)\b.*\bwrites?\b.*\b(?:keeps?|follows?|obeys?)\b/i, PROJECT_RULES_PATTERN])]),
  Object.freeze(['the rules are read before the first edit', Object.freeze([PROJECT_RULES_PATTERN, /\breads?\b/i, /\bbefore\b.*\bfirst edit\b/i])]),
]);
const SUITES_DUTY_SENTENCES = Object.freeze([
  Object.freeze(['only the suites and gate commands the brief names run', Object.freeze([/\bonly the suites and (?:the )?gate commands (?:that )?(?:the|your|its) brief names\b/i])]),
  Object.freeze(['a touched code file with no mapped suite is reported unchecked', Object.freeze([/\breport/i, /\b(?:each|every|any)\b.*\bcode file\b/i, /\btouch/i, /\bno (?:mapped )?suite\b|\bwithout an? (?:mapped )?suite\b/i, /\bbrief\b/i, /\bunchecked\b/i])]),
  Object.freeze(['an implementation file is never handed to node --test', Object.freeze([/\bnever\b.*\bimplementation file\b.*`node --test`/i])]),
]);
const PAIRED_SUITE_CHOICE_PATTERN = /(?<!\bnever )\b(?:run|pick|choose|take) (?:the|its|a) paired\b/i;
const EXACT_SENTENCE_ROWS = Object.freeze([
  Object.freeze({
    duty: 'the approval-record stop judges a scratch copy by the path in the repository, never by the path of the copy', bullet: APPROVAL_BULLET,
    sentence: 'A file in a scratch copy of the tree is judged by its path in the repository.',
  }),
  Object.freeze({
    duty: 'the suites bullet has a test found wrong returned with the sentence it breaks, never edited by the run', bullet: SUITES_BULLET,
    sentence: 'A test you find wrong while you write code is not yours to edit: finish what it does not decide, stop, and return the scenario or contract sentence it breaks.',
  }),
]);
const readFlattenedBullet = (body, pattern) => {
  const match = body.match(pattern);
  assert.ok(match, `missing bundled executor bullet: ${pattern}`);
  return normalizeWhitespace(match[0]);
};
const assertSentences = (text, duties) => {
  const sentences = text.split(SENTENCE_BREAK);
  for (const [duty, patterns] of duties) {
    assert.ok(sentences.some((sentence) => patterns.every((pattern) => pattern.test(sentence))), `no sentence says that ${duty}: ${text}`);
  }
};

it('spec:executor-vehicle/S9 the suites bullet points a failed run to the gates step, never to a run rule of its own', () => {
  const suitesBullet = readFlattenedBullet(readBundledBody(EXECUTOR_FILE), SUITES_BULLET);
  assert.doesNotMatch(suitesBullet, RUN_RULE_PATTERN);
  assert.match(suitesBullet, GATES_STEP_POINTER_PATTERN);
});

it('spec:executor-vehicle/S10 the slice keeps the project rules, not only the ones its brief names, and runs no suite of its own choosing', () => {
  const body = readBundledBody(EXECUTOR_FILE);
  const suitesBullet = readFlattenedBullet(body, SUITES_BULLET);
  assert.doesNotMatch(suitesBullet, PAIRED_SUITE_CHOICE_PATTERN);
  assertSentences(suitesBullet, SUITES_DUTY_SENTENCES);
  assertSentences(normalizeWhitespace(body), RULES_DUTY_SENTENCES);
});

describe('the bundled body on a scratch copy and on a test found wrong (spec:executor-vehicle/S12)', () => {
  for (const { duty, bullet, sentence } of EXACT_SENTENCE_ROWS) {
    it(`${duty}, said once and in no other bullet`, () => {
      const body = readBundledBody(EXECUTOR_FILE);
      const selectSentence = (text) => text.split(SENTENCE_BREAK).filter((candidate) => candidate === sentence);
      assert.deepEqual([readFlattenedBullet(body, bullet), normalizeWhitespace(body)].map(selectSentence), [[sentence], [sentence]]);
    });
  }
});

it('spec:executor-vehicle/S13 the return bullet names each break the closing check left and has a run resumed for that check return its whole result again with each break fixed or left and each match in another out row\'s Files, never the old text with no word on a resumed run, a paragraph or a list item inside the bullet, a second rule naming the final message or any text after the bullet', () => {
  assert.equal(readBundledBody(EXECUTOR_FILE).replaceAll(BULLET_LINE_WRAP, SPACE).match(RETURN_BULLET)?.[0], RETURN_BULLET_TEXT);
});
