import assert from 'node:assert/strict';
import { rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { LINE_FEED, SUCCESS_EXIT } from '../../scripts/testing/process-text/index.mjs';
import { makeTemporaryDirectory } from '../../scripts/testing/repository-builders/index.mjs';
import { snapshotTree } from '../../scripts/testing/tree-snapshot/index.mjs';
import { writeFixtureText } from '../references/scripts/test-support/index.mjs';
import { WORKFLOW_STAMP, formatResult, parseArgs, readBundledAgents, surveyExecutorVehicle, writeCheapAgents } from './cheap-agents.mjs';
import {
  AGENTS_ENTRY, APPLY_FLAG, AUTHOR_FILE, BUNDLED_FILES, BUNDLE_CODE, CHANGELOG_FILE, CLAUDE_ENTRY, CLAUDE_LINK_REFUSAL, CURRENT, CUSTOMIZED, DIRECTORY_KIND, DRY_RUN_FLAG, EXECUTOR_ENTRY,
  EXECUTOR_FILE, FALLBACK_FILE, HELP_FLAG, KIT_FILES, LENS_FILE, LINK_CODE, LINK_KIND, PLACE, REDERIVE, REFUSED_EXIT, RUN_MODES, SWEEP_FILE, TRIAGE_FILE,
  UNREADABLE_KIND, UNUSABLE, USAGE_EXIT, WORKING_DIRECTORY_FLAG,
  composeAgentPath, composePlannedBody, fillComponent, makeProject, makeStopDependencies, mapActions, placeEntry, readAgentBody, readAgentFiles,
  readBundledBody, runMain, runWriter, writeAgentFile,
} from './cheap-agents.test/harness.test.mjs';
import { shellQuoteArg } from './repo-lex.mjs';

const STAMP_CODE = 'CHEAP_AGENTS_STAMP';
const OTHER_STAMP = '9.9.9';

const assertStatements = (text, statements) => {
  for (const { statement, pattern } of statements) assert.match(text, pattern, statement);
};

const VEHICLE_ROWS = Object.freeze([
  Object.freeze({
    file: AUTHOR_FILE, grant: 'the five authoring tools and no shell on a frontier model',
    frontmatterLines: Object.freeze(['name: author', 'model: opus', 'effort: high', 'tools: Read, Grep, Glob, Write, Edit']),
  }),
  Object.freeze({
    file: CHANGELOG_FILE, grant: 'read-only tools and no shell on the cheap model',
    frontmatterLines: Object.freeze(['name: changelog-skeleton', 'model: haiku', 'effort: low', 'tools: Read, Grep, Glob']),
  }),
  Object.freeze({
    file: EXECUTOR_FILE, grant: 'every tool, by no tools line, on a frontier model',
    frontmatterLines: Object.freeze(['name: executor', 'model: opus', 'effort: high']),
  }),
  Object.freeze({
    file: TRIAGE_FILE, grant: 'read-only tools and no shell on the cheap model',
    frontmatterLines: Object.freeze(['name: gate-triage', 'model: haiku', 'effort: low', 'tools: Read, Grep, Glob']),
  }),
  Object.freeze({
    file: SWEEP_FILE, grant: 'read-only tools and no shell on the cheap model',
    frontmatterLines: Object.freeze(['name: mechanical-sweep', 'model: haiku', 'effort: low', 'tools: Read, Grep, Glob']),
  }),
  Object.freeze({
    file: LENS_FILE, grant: 'read-only tools and no shell, never on the cheap model or an inherited one',
    frontmatterLines: Object.freeze(['name: review-lens', 'model: opus', 'effort: high', 'tools: Read, Grep, Glob']),
  }),
]);
const VEHICLE_PATTERN = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/u;
const DESCRIPTION_LEAD = 'description: ';
const ROUTING_DESCRIPTION_PATTERN = /^description: .{40,}$/u;
const MINIMUM_PROMPT_LENGTH = 200;
const splitVehicle = (file) => {
  const [, frontmatter, prompt] = readBundledBody(file).match(VEHICLE_PATTERN) ?? assert.fail(`${file} has no frontmatter`);
  return { frontmatterLines: frontmatter.split(LINE_FEED), prompt };
};

const READ_ONLY_FILES = Object.freeze([CHANGELOG_FILE, TRIAGE_FILE, SWEEP_FILE, LENS_FILE]);
const READ_ONLY_STATEMENTS = Object.freeze([
  Object.freeze({ statement: 'it never changes a file', pattern: /never (?:modify|edit) files/u }),
  Object.freeze({ statement: 'it is granted no Bash', pattern: /no `Bash`/u }),
  Object.freeze({ statement: 'a missing Grep or Glob falls back to the Read tool', pattern: /fall back to the `Read` tool/u }),
  Object.freeze({ statement: 'a read a harness sends through Bash is one plain command', pattern: /plain single read-only command/u }),
  Object.freeze({ statement: 'node -e is never used', pattern: /never `node -e`/u }),
  Object.freeze({ statement: 'the read-lane keeps such reads promptless', pattern: /read-lane/u }),
]);
const AUTHOR_WORDS = Object.freeze([
  'one authoring slice', 'plan', 'contract', 'epic', 'fold', 'brief', 'red line', 'stop', 'report', 'approval', 'network', 'credential', 'project rules',
]);
const AUTHOR_STATEMENTS = Object.freeze([
  Object.freeze({ statement: 'it writes no code', pattern: /\b(?:no|never)\b[^.]*\bcode\b/iu }),
  Object.freeze({ statement: 'it writes no test', pattern: /\b(?:no|never)\b[^.]*\btest\b/iu }),
  Object.freeze({ statement: 'it writes only the files its brief names', pattern: /\b(?:only|no other)\b[^.]*\bfiles?\b[^.]*\bbrief\b|\bfiles?\b[^.]*\bbrief\b[^.]*\b(?:only|no other)\b/iu }),
  Object.freeze({ statement: 'it never commits', pattern: /\b(?:no|never)\b[^.]*\bcommit\b/iu }),
  Object.freeze({ statement: 'it runs no git command', pattern: /\b(?:no|never)\b[^.]*\bgit\b[^.]*\bcommands?\b/iu }),
  Object.freeze({ statement: 'it has no shell', pattern: /\b(?:no|never)\b[^.]*\bshell\b/iu }),
  Object.freeze({ statement: 'it reads first', pattern: /\bread\b[^.]*\bfirst\b/iu }),
  Object.freeze({ statement: 'it returns the paths it wrote', pattern: /\bpaths\b[^.]*\bwrote\b|\bwritten\b[^.]*\bpaths\b/iu }),
  Object.freeze({ statement: 'it returns what is undone with the reason', pattern: /\bundone\b[^.]*\breason\b/iu }),
]);
const EXECUTOR_STATEMENTS = Object.freeze([
  Object.freeze({ statement: 'it is never dispatched for read-only work', pattern: /never dispatched for read-only work/iu }),
  Object.freeze({ statement: 'it never commits', pattern: /You never commit/u }),
  Object.freeze({ statement: 'no implementation file goes to node --test', pattern: /never hand an implementation file to `node --test`/u }),
  Object.freeze({ statement: 'a regenerated document of a routine slice is its one named deliverable', pattern: /\bregenerated document\b[^.]*\broutine slice\b[^.]*\b(?:named file|deliverable)\b|\bregenerated document\b[^.]*\bdeliverable\b[^.]*\broutine slice\b/iu }),
  Object.freeze({ statement: 'the contracts stay the orchestrator\'s', pattern: /docs\/ai\/specs\//u }),
  Object.freeze({ statement: 'language and encoding are the project\'s, never this repository\'s', pattern: /language and encoding rules come from its `AGENTS\.md` and the brief/u }),
]);
const EXECUTOR_REFUSED_STATEMENTS = Object.freeze([
  Object.freeze({ statement: 'no authoring slice is offered to it', pattern: /\bauthoring\b|\b(?:plan|contract) draft\b/iu }),
  Object.freeze({ statement: 'no language rule of this repository is baked in', pattern: /English only|ASCII letters only/u }),
]);
const REFUSED_GIT_PATTERN = /No git write at all:[^.]+/u;
const REFUSED_GIT_WRITES = Object.freeze(['add', 'commit', 'push', 'stash', 'reset', 'checkout', 'tag', 'worktree']);

describe('the bundled vehicles (spec:carriers/S8)', () => {
  it('exactly the documented files are bundled', () => {
    assert.deepEqual(readBundledAgents().map(({ name }) => name), BUNDLED_FILES);
  });

  for (const { file, grant, frontmatterLines } of VEHICLE_ROWS) {
    it(`${file} is granted ${grant}, beside a routing description and a real prompt`, () => {
      const { frontmatterLines: bundledLines, prompt } = splitVehicle(file);
      assert.deepEqual(bundledLines.filter((line) => !line.startsWith(DESCRIPTION_LEAD)), frontmatterLines);
      assert.deepEqual(bundledLines.filter((line) => line.startsWith(DESCRIPTION_LEAD)).map((line) => ROUTING_DESCRIPTION_PATTERN.test(line)), [true]);
      assert.ok(prompt.trim().length > MINIMUM_PROMPT_LENGTH, `the prompt of ${file} is ${prompt.trim().length} characters long`);
    });
  }

  for (const file of READ_ONLY_FILES) {
    it(`${file} says it changes nothing and reads with no shell, the fallback of a poorer harness included`, () => {
      assertStatements(readBundledBody(file), READ_ONLY_STATEMENTS);
    });
  }

  it('the author carries one named authoring slice, with no code, test, shell or git command', () => {
    const { prompt } = splitVehicle(AUTHOR_FILE);
    for (const word of AUTHOR_WORDS) assert.match(prompt, new RegExp(`\\b${word}\\b`, 'iu'));
    assertStatements(prompt, AUTHOR_STATEMENTS);
  });

  it('the executor names each write it refuses and carries no authoring slice', () => {
    const body = readBundledBody(EXECUTOR_FILE);
    assertStatements(body, EXECUTOR_STATEMENTS);
    for (const { statement, pattern } of EXECUTOR_REFUSED_STATEMENTS) assert.doesNotMatch(body, pattern, statement);
    const [refusedWrites] = body.match(REFUSED_GIT_PATTERN) ?? assert.fail('the executor refuses no git write');
    assert.deepEqual(REFUSED_GIT_WRITES.filter((gitWrite) => !refusedWrites.includes(`\`${gitWrite}\``)), []);
  });
});

const CUSTOMIZED_SURVEY = Object.freeze({ state: CUSTOMIZED, reason: null, rel: EXECUTOR_ENTRY });
const OTHER_NAME_REASON = 'frontmatter does not declare `name: executor`';
const REPEATED_NAME_REASON = 'duplicate `name:` key in the frontmatter';
const REPEATED_TOOLS_REASON = 'duplicate `tools:` key in the frontmatter';
const EMPTY_TOOLS_REASON = 'tools: is empty — grant a list that includes Bash, or drop the line';
const READ_ONLY_REASON = 'tools: Read is read-only';
const TWO_READ_ONLY_REASON = 'tools: Read, Grep is read-only';
const CUSTOMIZED_ROWS = Object.freeze([
  Object.freeze({ form: 'a ---junk line that never closes the frontmatter early', body: '---\nname: executor\n---junk\ntools: Read, Bash\n---\nmine\n' }),
  Object.freeze({ form: 'a quoted name with trailing blanks and a commented tools value', body: '---\nname: "executor"  \ntools: Read, Bash # note\n---\nmine\n' }),
  Object.freeze({ form: 'a commented block list with a quoted item', body: '---\nname: executor\ntools: # list\n  - Read # r\n  - "Bash"\n---\nmine\n' }),
  Object.freeze({ form: 'a flow sequence holding Bash', body: '---\nname: executor\ntools: [Read, Bash]\n---\nmine\n' }),
  Object.freeze({ form: 'CRLF line ends', body: '---\r\nname: executor\r\ntools: Read, Edit, Bash\r\n---\r\nmine\r\n' }),
  Object.freeze({ form: 'a double-quoted list ending with Bash', body: '---\nname: executor\ntools: "Read, Edit, Bash"\n---\nmine\n' }),
  Object.freeze({ form: 'a single-quoted list opening with Bash', body: '---\nname: executor\ntools: \'Bash, Read\'\n---\nmine\n' }),
  Object.freeze({ form: 'a nested tools key alone, which leaves every tool', body: '---\nname: executor\nmetadata:\n  tools: [Bash]\n---\nmine\n' }),
  Object.freeze({ form: 'a block list with a comment and a blank line between items', body: '---\nname: executor\ntools:\n  - Read\n  # a comment\n\n  - Bash\n---\nmine\n' }),
]);
const UNUSABLE_ROWS = Object.freeze([
  Object.freeze({ form: 'no whole closing line, so no frontmatter', body: '---\nname: executor\n---junk\ntools: Read, Bash\nmine\n', reason: OTHER_NAME_REASON }),
  Object.freeze({ form: 'the name of another vehicle', body: '---\nname: review-lens\ntools: Read, Bash\n---\nmine\n', reason: OTHER_NAME_REASON }),
  Object.freeze({ form: 'a repeated name, the right one first', body: '---\nname: executor\nname: other\ntools: Bash\n---\nmine\n', reason: REPEATED_NAME_REASON }),
  Object.freeze({ form: 'a repeated name, the right one last', body: '---\nname: other\nname: executor\ntools: Bash\n---\nmine\n', reason: REPEATED_NAME_REASON }),
  Object.freeze({ form: 'repeated tools, Bash first', body: '---\nname: executor\ntools: Bash\ntools: Read\n---\nmine\n', reason: REPEATED_TOOLS_REASON }),
  Object.freeze({ form: 'repeated tools, Bash last', body: '---\nname: executor\ntools: Read\ntools: Bash\n---\nmine\n', reason: REPEATED_TOOLS_REASON }),
  Object.freeze({ form: 'a quoted read-only tool with a comment', body: '---\nname: executor\ntools: \'Read\'  # ro\n---\nmine\n', reason: READ_ONLY_REASON }),
  Object.freeze({ form: 'a read-only flow sequence', body: '---\nname: executor\ntools: ["Read", "Grep"]\n---\nmine\n', reason: TWO_READ_ONLY_REASON }),
  Object.freeze({ form: 'a nested Bash beside a read-only root list', body: '---\nname: executor\nmetadata:\n  tools:\n    - Bash\ntools:\n  - Read\n---\nmine\n', reason: READ_ONLY_REASON }),
  Object.freeze({ form: 'a Bash item after the next key', body: '---\nname: executor\ntools:\n  - Read\nmodel: opus\n  - Bash\n---\nmine\n', reason: READ_ONLY_REASON }),
  Object.freeze({ form: 'a Bash item no deeper than its key', body: '---\nname: executor\ntools:\n- Bash\n---\nmine\n', reason: EMPTY_TOOLS_REASON }),
  Object.freeze({ form: 'a read-only block list', body: '---\nname: executor\ntools:\n  - Read\n  - Grep\n---\nmine\n', reason: TWO_READ_ONLY_REASON }),
  Object.freeze({ form: 'a read-only list', body: '---\nname: executor\ntools: Read, Grep, Glob\n---\nmine\n', reason: 'tools: Read, Grep, Glob is read-only' }),
  Object.freeze({ form: 'an empty tools line', body: '---\nname: executor\ntools:\n---\nmine\n', reason: EMPTY_TOOLS_REASON }),
  Object.freeze({ form: 'a blank tools line', body: '---\nname: executor\ntools:   \n---\nmine\n', reason: EMPTY_TOOLS_REASON }),
]);
const NOT_A_FILE_REASON = '[agent-workflow-kit] .claude/agents/executor.md exists but is not a regular file — refusing to touch it';
const refusedNodeRows = Object.freeze([
  { kind: LINK_KIND, composeReason: () => NOT_A_FILE_REASON },
  { kind: DIRECTORY_KIND, composeReason: () => NOT_A_FILE_REASON },
  { kind: UNREADABLE_KIND, composeReason: (path) => `EACCES: permission denied, open '${path}'` },
].map(Object.freeze));

describe('the frontmatter of an executor of the user\'s own', () => {
  for (const { form, body } of CUSTOMIZED_ROWS) {
    it(`${form} is customized, never unusable`, (context) => {
      const root = makeProject(context);
      writeAgentFile(root, { file: EXECUTOR_FILE, body });
      assert.deepEqual(surveyExecutorVehicle(root), CUSTOMIZED_SURVEY);
    });
  }

  for (const { form, body, reason } of UNUSABLE_ROWS) {
    it(`${form} is unusable with its reason, never customized`, (context) => {
      const root = makeProject(context);
      writeAgentFile(root, { file: EXECUTOR_FILE, body });
      assert.deepEqual(surveyExecutorVehicle(root), { state: UNUSABLE, reason, rel: EXECUTOR_ENTRY });
    });
  }

  for (const { kind, composeReason } of refusedNodeRows) {
    it(`${kind} is unusable with the refusal, never an exception`, (context) => {
      const root = makeProject(context);
      placeEntry(root, { file: EXECUTOR_FILE, kind });
      const target = composeAgentPath(root, EXECUTOR_FILE);
      assert.deepEqual(surveyExecutorVehicle(root, makeStopDependencies({ target, kind })), { state: UNUSABLE, reason: composeReason(target), rel: EXECUTOR_ENTRY });
    });
  }
});

const writerPath = join(import.meta.dirname, 'cheap-agents.mjs');
const composeApplyLine = (root) => `to apply, run exactly: node ${shellQuoteArg(writerPath)} --apply --cwd ${shellQuoteArg(root)}`;
const listApplyLines = (placement) => formatResult(placement).split(LINE_FEED).filter((line) => line.includes(APPLY_FLAG));

describe('writeCheapAgents previews, then writes', () => {
  it('a dry run plans every file as placed, the fallback included, and writes nothing', (context) => {
    const root = makeProject(context);
    const tree = snapshotTree(root);
    const { wrote, plan } = runWriter(root, true);
    assert.deepEqual([wrote, mapActions(plan)], [false, KIT_FILES.map((file) => [file, PLACE])]);
    assert.deepEqual(snapshotTree(root), tree);
  });

  it('a preview with a file to place prints the one runnable apply command of its own project, never a vague hint', (context) => {
    const root = makeProject(context);
    assert.deepEqual(listApplyLines(runWriter(root, true)), [composeApplyLine(root)]);
  });

  it('a preview with nothing to place prints no apply command', (context) => {
    const root = makeProject(context);
    runWriter(root, false);
    assert.deepEqual(listApplyLines(runWriter(root, true)), []);
  });

  it('an apply places the bundled set byte-identical and the fallback with its own body, and no other file', (context) => {
    const root = makeProject(context);
    assert.equal(runWriter(root, false).wrote, true);
    assert.deepEqual(readAgentFiles(root), KIT_FILES.toSorted());
    assert.deepEqual(BUNDLED_FILES.map((file) => readAgentBody(root, file)), BUNDLED_FILES.map(readBundledBody));
    assert.equal(readAgentBody(root, FALLBACK_FILE), composePlannedBody(FALLBACK_FILE));
  });

  it('every write lands in .claude/agents, never beside it in a settings file', (context) => {
    const root = makeProject(context);
    const writtenDirectories = [];
    const writeFile = (path, ...options) => {
      writtenDirectories.push(dirname(path));
      return writeFileSync(path, ...options);
    };
    writeCheapAgents({ cwd: root, dryRun: false }, { writeFile });
    assert.deepEqual(writtenDirectories, KIT_FILES.map(() => join(root, AGENTS_ENTRY)));
  });
});

const stampRows = Object.freeze([
  {
    stampState: 'an absent stamp', stamp: null,
    breakStamp: (root) => {
      rmSync(join(root, WORKFLOW_STAMP));
      return {};
    },
  },
  { stampState: 'an unreadable stamp', stamp: null, breakStamp: (root) => makeStopDependencies({ target: join(root, WORKFLOW_STAMP), kind: UNREADABLE_KIND }) },
  {
    stampState: 'a stamp of another lineage', stamp: OTHER_STAMP,
    breakStamp: (root) => {
      writeFixtureText(root, { relativePath: WORKFLOW_STAMP, text: `${OTHER_STAMP}${LINE_FEED}` });
      return {};
    },
  },
].map(Object.freeze));

describe('writeCheapAgents stops on a project it may not write', () => {
  for (const { stampState, stamp, breakStamp } of stampRows) {
    it(`${stampState} is reported by a dry run and stops an apply with nothing written`, (context) => {
      const root = makeProject(context);
      const dependencies = breakStamp(root);
      const tree = snapshotTree(root);
      const preview = writeCheapAgents({ cwd: root, dryRun: true }, dependencies);
      assert.deepEqual([preview.stamp, preview.stampOk], [stamp, false]);
      assert.throws(() => writeCheapAgents({ cwd: root, dryRun: false }, dependencies), { code: STAMP_CODE, exitCode: REFUSED_EXIT });
      assert.deepEqual(snapshotTree(root), tree);
    });
  }

  for (const { mode, dryRun } of RUN_MODES) {
    it(`${mode}: a symlinked .claude stops the run, never written through`, (context) => {
      const root = makeProject(context);
      const linkedDirectory = makeTemporaryDirectory(context);
      symlinkSync(linkedDirectory, join(root, CLAUDE_ENTRY));
      assert.throws(() => runWriter(root, dryRun), { code: LINK_CODE, message: CLAUDE_LINK_REFUSAL });
      assert.deepEqual(snapshotTree(linkedDirectory), []);
    });

  }

  it('an empty bundle is refused in its own words, never a silent run that places nothing', (context) => {
    const dependencies = { bundleDir: makeTemporaryDirectory(context) };
    assert.throws(() => writeCheapAgents({ cwd: makeProject(context), dryRun: true }, dependencies), { code: BUNDLE_CODE, message: /no bundled agent templates/u });
  });
});

const ARGUMENT_ROWS = Object.freeze([
  Object.freeze({ reading: 'no argument is a dry run, never an apply', argumentsList: Object.freeze([]), dryRun: true }),
  Object.freeze({ reading: '--apply is an apply, never a dry run', argumentsList: Object.freeze([APPLY_FLAG]), dryRun: false }),
]);
const USAGE_ROWS = Object.freeze([
  Object.freeze({
    misuse: '--dry-run beside --apply is refused, neither one picked', argumentsList: Object.freeze([DRY_RUN_FLAG, APPLY_FLAG]),
    message: '--dry-run and --apply cannot be used together',
  }),
  Object.freeze({ misuse: 'an unknown argument is refused, never skipped', argumentsList: Object.freeze(['--frobnicate']), message: 'unknown argument: --frobnicate' }),
]);
const HELP_STATEMENTS = Object.freeze([
  Object.freeze({ statement: 'the executor takes a bounded execution or a write-capable routine slice', pattern: /bounded execution\s*,?\s+or write-capable routine slice/u }),
  Object.freeze({ statement: 'the author takes authoring', pattern: /\bauthor\b[^.]*\bauthoring\b/iu }),
]);
const EXECUTOR_AUTHORING_PATTERN = /execution,\s+authoring, or write-capable/u;

describe('the command line of the agents writer', () => {
  for (const { reading, argumentsList, dryRun } of ARGUMENT_ROWS) {
    it(reading, () => assert.deepEqual(parseArgs(argumentsList), { help: false, dryRun, cwd: undefined }));
  }

  for (const { misuse, argumentsList, message } of USAGE_ROWS) {
    it(misuse, () => assert.throws(() => parseArgs(argumentsList), { exitCode: USAGE_EXIT, message }));
  }

  it('--help gives authoring to the author and never to the executor', () => {
    const { exit, output, errors } = runMain([HELP_FLAG]);
    const help = output.join(LINE_FEED);
    assert.deepEqual([exit, errors], [SUCCESS_EXIT, []]);
    assertStatements(help, HELP_STATEMENTS);
    assert.doesNotMatch(help, EXECUTOR_AUTHORING_PATTERN);
  });

  it('main prints the whole report of the named project in one emission, a placed and a re-derived file in it', (context) => {
    const root = makeProject(context);
    fillComponent(root, { differingFiles: [TRIAGE_FILE], currentFiles: KIT_FILES.filter((file) => ![TRIAGE_FILE, SWEEP_FILE].includes(file)) });
    const placement = runWriter(root, true);
    assert.deepEqual(mapActions(placement.plan.filter(({ action }) => action !== CURRENT)), [[TRIAGE_FILE, REDERIVE], [SWEEP_FILE, PLACE]]);
    assert.deepEqual(runMain([WORKING_DIRECTORY_FLAG, root]), { exit: SUCCESS_EXIT, output: [formatResult(placement)], errors: [] });
  });
});
