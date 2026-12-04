// The command line over the check and the record writer: one mode per run, --check exit codes with no
// byte moved, --record over the writer. Contract: docs/ai/specs/kit/project-rules/rules-cli.md.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  LAYOUT_EFFECTIVE_FILE, LAYOUT_KIT_FILE, KIT_TEXT, LAYOUT_LOCAL_FILE, LOCAL_TEXT, MERGED_FATES, MERGED_TEXT, ONE_THEME, RECORD_FILE, THEME_NAMES, UNKNOWN_THEMES, UPGRADE_ADVICE,
  addUnknownThemes, makeKitCopyProject, composeEntry, composeLegacyEntry, kitRoot, makeProject, makeMergedProject, requireExport, readKitUnits, composeRecordText, removeProject, digestOf, snapshotTree,
} from './rules-harness.test.mjs';

const CLI = fileURLToPath(new URL('./rules-cli.mjs', import.meta.url));
const NOTE = 'move your edit to local/, a rebuild drops it';
const h = digestOf(KIT_TEXT);
const ONE = { themes: ONE_THEME };
const FORMS = ['K<n> replaced-by L<m>', 'K<n> rewritten-as E<m> because-of L<k>', 'L<n> folded-into E<m>'];
const FOUR = ['--theme', 'project-layout', '--kit', h, '--local', 'absent', '--effective', h];

const loadMain = async () => requireExport('./rules-cli.mjs', 'main');

// A project whose kit and effective files moved after a merge was recorded.
const driftProject = () => {
  const root = makeMergedProject();
  writeFileSync(join(root, LAYOUT_KIT_FILE), `${KIT_TEXT}Kit edited.\n`);
  writeFileSync(join(root, LAYOUT_EFFECTIVE_FILE), `${MERGED_TEXT}Effective edited.\n`);
  return root;
};

// The three ways a run names its project: ctx.cwd alone, --cwd absolute, --cwd relative to ctx.cwd.
const checkRuns = (main, root) => [
  ['ctx.cwd', () => main(['--check'], { cwd: root, deps: ONE })],
  ['--cwd absolute', () => main(['--check', '--cwd', root], { deps: ONE })],
  ['--cwd relative', () => main(['--check', '--cwd', basename(root)], { cwd: dirname(root), deps: ONE })],
];

describe('spec:project-rules/S12 exactly one mode with exactly its options, help alone, else usage reading no file', () => {
  let root;
  before(() => { root = makeProject(); });
  after(() => removeProject(root));

  for (const flag of ['--help', '-h']) {
    it(`${flag} alone prints the usage and exits 0`, async () => {
      const main = await loadMain();
      const out = main([flag]);
      assert.equal(out.code, 0);
      assert.equal(out.stderr, '');
      assert.match(out.stdout, /--check/);
      assert.match(out.stdout, /--record/);
      assert.match(out.stdout, /--fate/);
      for (const form of FORMS) assert.ok(out.stdout.includes(form), out.stdout);
    });
  }

  const usage = [
    [],
    ['--check', '--record'],
    ['--bogus'],
    ['--check', '--cwd'],
    ['--check', '--cwd', '--record'],
    ['--check', '--check'],
    ['--check', '--cwd', 'a', '--cwd', 'b'],
    ['--check', '--theme', 'project-layout'],
    ['--check', '--fate', 'x'],
    ['--record', ...FOUR, '--fate'],
    ['--record', '--theme', 'project-layout', '--kit', h, '--local', 'absent'],
    ['--record', '--theme', 'project-layout', '--theme', 'project-layout', '--kit', h, '--local', 'absent', '--effective', h],
    ['--help', '--check'],
    ['-h', '-h'],
    ['--record', ...FOUR, '--extra'],
    ['toString'],
  ];
  for (const argv of usage) {
    const title = JSON.stringify(argv).replaceAll(h, '<h>');
    it(`${title} is usage: exit 2, nothing on stdout, nothing read`, async () => {
      const main = await loadMain();
      let touched = 0;
      const refuse = (path) => {
        touched += 1;
        throw new Error(`read ${path} during usage`);
      };
      const out = main(argv, { cwd: root, deps: { read: refuse, lstat: refuse } });
      assert.equal(out.code, 2);
      assert.equal(out.stdout, '');
      assert.ok(out.stderr.startsWith('project-rules: '), out.stderr);
      assert.equal(touched, 0);
    });
  }

  it('--record accepts repeated --fate values rather than usage', async () => {
    const main = await loadMain();
    const out = main(['--record', ...FOUR, ...MERGED_FATES.flatMap((fate) => ['--fate', fate])], { cwd: root, deps: ONE });
    assert.equal(out.code, 1);
    assert.match(out.stderr, /^project-rules: --record refused/);
  });

  it('--check with only --cwd over an empty project is accepted and exits 1', async () => {
    const main = await loadMain();
    const out = main(['--check', '--cwd', root], { deps: ONE });
    assert.equal(out.code, 1);
    assert.match(out.stdout, /^project-layout: record \(not-laid\) — .+ — run \/agent-workflow-kit upgrade\n$/);
    assert.equal(out.stderr, '');
  });
});

describe('spec:project-rules/S13 --check exits 0 only on current or absent, names every stop, moves no byte, also spawned', () => {
  const roots = [];
  const project = (make) => {
    const root = make();
    roots.push(root);
    return root;
  };
  after(() => roots.forEach(removeProject));

  // Each way of naming the project gives the same exit and stdout, stderr '' and no byte moved.
  const runEach = (main, root, expect) => {
    for (const [how, run] of checkRuns(main, root)) {
      const prior = snapshotTree(root);
      const out = run();
      assert.equal(out.code, expect.code, `${how}: ${out.stdout}`);
      assert.equal(out.stderr, '', how);
      expect.stdout(out.stdout, how);
      assert.deepEqual(snapshotTree(root), prior, how);
    }
  };

  it('an empty project is not-laid and exits 1', async () => {
    const main = await loadMain();
    runEach(main, project(() => makeProject()), {
      code: 1, stdout: (s, how) => assert.match(s, /^project-layout: record \(not-laid\) — .+ — run \/agent-workflow-kit upgrade\n$/, how),
    });
  });

  it('a recorded kit copy is current and exits 0', async () => {
    const main = await loadMain();
    runEach(main, project(makeKitCopyProject), {
      code: 0, stdout: (s, how) => assert.equal(s, 'project-layout: current\n', how),
    });
  });

  it('a merge with its kit and effective files moved is drift naming both, exits 1', async () => {
    const main = await loadMain();
    runEach(main, project(driftProject), {
      code: 1,
      stdout: (s, how) => {
        assert.ok(s.endsWith('\n') && s.split('\n').length === 2, `${how}: ${s}`);
        assert.ok(s.startsWith('project-layout: drift'), `${how}: ${s}`);
        for (const part of [LAYOUT_KIT_FILE, LAYOUT_EFFECTIVE_FILE, NOTE, UPGRADE_ADVICE]) assert.ok(s.includes(part), `${how}: ${part} in ${s}`);
        assert.ok(!s.includes(LAYOUT_LOCAL_FILE), `${how}: the unmoved local file is named in ${s}`);
      },
    });
  });

  it('a kit file with no record entry is a record stop naming no-entry, exits 1', async () => {
    const main = await loadMain();
    runEach(main, project(() => makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT })), {
      code: 1,
      stdout: (s, how) => {
        assert.ok(s.endsWith('\n') && s.split('\n').length === 2, `${how}: ${s}`);
        for (const part of ['project-layout: record', '(no-entry)', UPGRADE_ADVICE]) assert.ok(s.includes(part), `${how}: ${part} in ${s}`);
      },
    });
  });

  it('spawned directly, a drift project and an empty one exit 1', async () => {
    await loadMain();
    const spawn = (root) => spawnSync(process.execPath, [CLI, '--check', '--cwd', root], { encoding: 'utf8' });
    const drift = project(driftProject);
    const driftBefore = snapshotTree(drift);
    const stopped = spawn(drift);
    assert.equal(stopped.status, 1, stopped.stderr);
    assert.ok(stopped.stdout.includes(LAYOUT_KIT_FILE), stopped.stdout);
    assert.ok(stopped.stdout.includes(UPGRADE_ADVICE), stopped.stdout);
    assert.equal(stopped.stderr, '');
    assert.deepEqual(snapshotTree(drift), driftBefore);
    const empty = project(() => makeProject());
    const accepted = spawn(empty);
    assert.equal(accepted.status, 1, accepted.stderr);
    const lines = accepted.stdout.split('\n').filter(Boolean);
    assert.equal(lines.length, THEME_NAMES.length);
    for (const [i, name] of THEME_NAMES.entries()) {
      if (name === 'lens') assert.equal(lines[i], 'lens: absent');
      else assert.ok(lines[i].startsWith(name + ': record (not-laid) — ') && lines[i].endsWith(' — ' + UPGRADE_ADVICE), lines[i]);
    }
    assert.equal(accepted.stderr, '');
  });
});

describe('spec:project-rules/S14 --record exits 0 on a write printing what changed, 1 naming the failed condition while writing nothing', () => {
  const roots = [];
  const unrecorded = () => {
    const root = makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT });
    roots.push(root);
    return root;
  };
  after(() => roots.forEach(removeProject));

  it('a kit copy with no record prints the recorded line then the word-for-word line, exit 0', async () => {
    const main = await loadMain();
    const root = unrecorded();
    const out = main(['--record', ...FOUR, '--cwd', root]);
    assert.equal(out.code, 0, out.stderr);
    const lines = out.stdout.trimEnd().split('\n');
    assert.equal(lines[0], `project-rules: recorded project-layout in ${RECORD_FILE}`);
    assert.equal(lines.length, 2);
    assert.match(lines[1], /the kit file word for word/);
    assert.equal(out.stderr, '');
    const expected = composeRecordText({ 'project-layout': composeEntry({ kit: KIT_TEXT, effective: KIT_TEXT }) });
    assert.equal(readFileSync(join(root, RECORD_FILE), 'utf8'), expected);
  });

  const refusals = [
    ['a wrong --kit', ['--theme', 'project-layout', '--kit', digestOf('another kit'), '--local', 'absent', '--effective', h], 'kit-moved'],
    ['a theme outside the registry', ['--theme', 'no-such-theme', '--kit', h, '--local', 'absent', '--effective', h], 'theme'],
  ];
  for (const [what, four, condition] of refusals) {
    it(`${what} is refused naming (${condition}), exit 1, nothing written`, async () => {
      const main = await loadMain();
      const root = unrecorded();
      const prior = snapshotTree(root);
      const out = main(['--record', ...four, '--cwd', root]);
      assert.equal(out.code, 1, out.stdout);
      assert.equal(out.stdout, '');
      assert.ok(out.stderr.startsWith('project-rules: --record refused'), out.stderr);
      assert.ok(out.stderr.includes(`(${condition})`), out.stderr);
      assert.ok(out.stderr.includes('nothing written'), out.stderr);
      assert.deepEqual(snapshotTree(root), prior);
      assert.equal(existsSync(join(root, RECORD_FILE)), false);
    });
  }
});

describe('spec:project-rules/S46 record prints the proof refusal or what changed and keeps other legacy entries', () => {
  const roots = [];
  after(() => roots.forEach(removeProject));
  const project = (kit, local, effective, extra = {}) => {
    const root = makeProject({ [LAYOUT_KIT_FILE]: kit, [LAYOUT_LOCAL_FILE]: local, [LAYOUT_EFFECTIVE_FILE]: effective, ...extra });
    roots.push(root);
    return root;
  };
  const argv = (root, kit, local, effective, fates) => ['--record', '--theme', 'project-layout', '--kit', digestOf(kit), '--local', digestOf(local), '--effective', digestOf(effective), '--cwd', root, ...fates.flatMap((fate) => ['--fate', fate])];
  const recorded = (out, count) => {
    assert.equal(out.code, 0, out.stderr);
    assert.equal(out.stderr, '');
    const lines = out.stdout.trimEnd().split('\n');
    assert.equal(lines[0], `project-rules: recorded project-layout in ${RECORD_FILE}`);
    assert.equal(lines.length, count + 1);
    return lines.slice(1);
  };
  for (const [name, kit, local, effective, fates, words] of [
    ['rewritten and folded rules', KIT_TEXT, LOCAL_TEXT, MERGED_TEXT, MERGED_FATES, [
      ['K1', 'A module is a directory.', 'E1', 'A module is a directory. Tests live in', 'L1', 'Tests live in test/.'],
      ['L1', 'Tests live in test/.', 'E1', 'A module is a directory. Tests live in'],
    ]],
    ['grouped replacements', KIT_TEXT + '\nAnother rule.\n', LOCAL_TEXT, LOCAL_TEXT, ['K1 replaced-by L1', 'K2 replaced-by L1'], [
      ['K1', 'A module is a directory.', 'K2', 'Another rule.', 'L1', 'Tests live in test/.'],
    ]],
    ['no fates', KIT_TEXT, LOCAL_TEXT, KIT_TEXT + '\nTests live in test/.\n', [], [['every kit and local rule stands word for word']]],
  ]) {
    it('prints what changed for ' + name, async () => {
      const main = await loadMain();
      const root = project(kit, local, effective);
      const lines = recorded(main(argv(root, kit, local, effective, fates), { deps: ONE }), words.length);
      for (const [i, parts] of words.entries()) for (const part of parts) assert.ok(lines[i].includes(part), lines[i]);
      assert.equal(readFileSync(join(root, LAYOUT_EFFECTIVE_FILE), 'utf8'), effective);
      assert.deepEqual(JSON.parse(readFileSync(join(root, RECORD_FILE), 'utf8')), { schema: 2, themes: { 'project-layout': composeEntry({ kit, local, effective, fates }) } });
    });
  }
  it('prints every proof refusal line on stderr with nothing written', async () => {
    const main = await loadMain();
    const root = project(KIT_TEXT, LOCAL_TEXT, MERGED_TEXT);
    const before = snapshotTree(root);
    const out = main(argv(root, KIT_TEXT, LOCAL_TEXT, MERGED_TEXT, []), { deps: ONE });
    assert.equal(out.code, 1);
    assert.equal(out.stdout, '');
    assert.ok(out.stderr.startsWith('project-rules: --record refused (unproved-merge)'), out.stderr);
    const proveMerge = await requireExport('./rules-check.mjs', 'proveMerge');
    const proof = proveMerge({ kit: KIT_TEXT, local: LOCAL_TEXT, effective: MERGED_TEXT, fates: [] });
    assert.equal(proof.ok, false);
    for (const line of proof.lines) assert.ok(out.stderr.includes(line), line);
    for (const part of ['kit order:', 'local:', 'accounted:', 'KH1', 'K1', 'L1', 'E1', ...FORMS]) assert.ok(out.stderr.includes(part), out.stderr);
    assert.doesNotMatch(out.stderr, /\b(should|try|fix|consider|instead|suggest|perhaps|maybe|add)\b/i);
    assert.deepEqual(snapshotTree(root), before);
  });
  it('carries every other schema 1 entry unchanged as legacy', async () => {
    const main = await loadMain();
    const others = Object.fromEntries(THEME_NAMES.slice(1).map((name) => [name, composeLegacyEntry(composeEntry({ kit: name, effective: name }))]));
    const root = project(KIT_TEXT, LOCAL_TEXT, MERGED_TEXT, { [RECORD_FILE]: composeRecordText(others, 1) });
    recorded(main(argv(root, KIT_TEXT, LOCAL_TEXT, MERGED_TEXT, MERGED_FATES)), 2);
    assert.deepEqual(JSON.parse(readFileSync(join(root, RECORD_FILE), 'utf8')), {
      schema: 2, themes: { ...others, 'project-layout': composeEntry({ kit: KIT_TEXT, local: LOCAL_TEXT, effective: MERGED_TEXT, fates: MERGED_FATES }) },
    });
  });
});

describe('spec:project-rules/S51 a whole kit theme dropped by one local rule records', () => {
  const roots = [];
  after(() => roots.forEach(removeProject));

  it('records every kit rule except the precedence line as replaced by one local rule, with the full heading skeleton unchanged', async () => {
    const theme = 'code-rules';
    const kit = readFileSync(join(kitRoot, 'references', 'rules', `${theme}.md`), 'utf8');
    const { units, headings, ok, reason } = await readKitUnits(kit);
    assert.equal(ok, true, reason);
    const paths = (await requireExport('./themes.mjs', 'deriveThemePaths'))(theme);
    const precedence = await requireExport('./themes.mjs', 'PRECEDENCE_LINE');
    const frontmatter = kit.match(/^---\n[\s\S]*?\n---/)?.[0];
    assert.ok(frontmatter);
    const title = headings.find(({ level }) => level === 1).text;
    const sentence = 'The kit code rules do not apply to this project.';
    const local = ['---\ntype: rules\n---', title, sentence].join('\n\n') + '\n';
    const effective = [frontmatter, title, precedence, sentence, ...headings.filter(({ level }) => level === 2).map(({ text }) => text)].join('\n\n') + '\n';
    const labels = units.slice(1).map(({ label }) => label);
    const fates = labels.map((label) => `${label} replaced-by L1`);
    const root = makeProject({ [paths.kit]: kit, [paths.local]: local, [paths.effective]: effective });
    roots.push(root);
    const main = await loadMain();
    const out = main(['--record', '--theme', theme, '--kit', digestOf(kit), '--local', digestOf(local), '--effective', digestOf(effective), '--cwd', root, ...fates.flatMap((fate) => ['--fate', fate])]);
    assert.equal(out.code, 0, out.stderr);
    assert.equal(out.stderr, '');
    const lines = out.stdout.replace(/\n$/, '').split('\n');
    assert.equal(lines.length, 2);
    assert.equal(lines[0], `project-rules: recorded ${theme} in ${RECORD_FILE}`);
    for (const label of [...labels, 'L1']) assert.match(lines[1], new RegExp(`\\b${label}\\b`));
    assert.deepEqual(JSON.parse(readFileSync(join(root, RECORD_FILE), 'utf8')).themes[theme], composeEntry({ kit, local, effective, fates }));
    assert.equal(readFileSync(join(root, paths.effective), 'utf8'), effective);
  });
});

describe('spec:project-rules/S52 entries of two unknown themes are named apart and carried', () => {
  const roots = [];
  after(() => roots.forEach(removeProject));
  const makeFixture = (build) => {
    const root = build();
    roots.push(root);
    return root;
  };
  const UNKNOWN_NOTE = 'unknown to this kit';
  const check = (main, root) => main(['--check'], { cwd: root, deps: ONE });
  const readLines = (out) => out.stdout.replace(/\n$/, '').split('\n');
  const assertCarried = (root, kit) => {
    const { schema, themes } = JSON.parse(readFileSync(join(root, RECORD_FILE), 'utf8'));
    assert.equal(schema, 2);
    assert.deepEqual(themes, { ...UNKNOWN_THEMES, [ONE_THEME[0].name]: composeEntry({ kit, effective: kit }) });
  };

  for (const [name, build, code] of [['current', makeKitCopyProject, 0], ['drift', driftProject, 1]]) {
    it(`checkRules keeps exactly the same registry verdict with two unknown themes when ${name}`, async () => {
      const checkRules = await requireExport('./rules-check.mjs', 'checkRules');
      const root = makeFixture(build);
      const before = [...checkRules(root, ONE)];
      assert.equal(before.length, 1);
      assert.equal(before[0].verdict, name);
      addUnknownThemes(root);
      assert.deepEqual([...checkRules(root, ONE)], before);
    });

    it(`--check keeps the exit and registry lines and names both unknown themes apart when ${name}`, async () => {
      const main = await loadMain();
      const root = makeFixture(build);
      const before = check(main, root);
      assert.equal(before.code, code);
      addUnknownThemes(root);
      const out = check(main, root);
      assert.equal(out.code, code, out.stdout);
      assert.equal(out.stderr, '');
      const lines = readLines(out);
      assert.deepEqual(lines.filter((line) => !line.includes(UNKNOWN_NOTE)), readLines(before));
      const unknown = lines.filter((line) => line.includes(UNKNOWN_NOTE));
      const names = Object.keys(UNKNOWN_THEMES);
      assert.deepEqual(unknown.map((line) => names.filter((name) => line.match(/[\w-]+/g)?.includes(name))).sort(), names.sort().map((name) => [name]));
    });
  }

  for (const schema of [1, 2]) {
    it(`--record carries both unknown entries unchanged from schema ${schema}`, async () => {
      const main = await loadMain();
      const root = makeFixture(() => makeProject({ [LAYOUT_KIT_FILE]: KIT_TEXT, [LAYOUT_EFFECTIVE_FILE]: KIT_TEXT, [RECORD_FILE]: composeRecordText(UNKNOWN_THEMES, schema) }));
      const out = main(['--record', ...FOUR, '--cwd', root], { deps: ONE });
      assert.equal(out.code, 0, out.stderr);
      assertCarried(root, KIT_TEXT);
    });

    it(`ensureRules seeds the registry theme and carries both unknown entries unchanged from schema ${schema}`, async () => {
      const ensureRules = await requireExport('./index.mjs', 'ensureRules');
      const root = makeFixture(() => makeProject({ [RECORD_FILE]: composeRecordText(UNKNOWN_THEMES, schema) }));
      const result = ensureRules({ cwd: root, kitRoot, deps: ONE });
      assert.equal(result.token, 'seeded', result.lines.join('\n'));
      const kit = readFileSync(join(kitRoot, ONE_THEME[0].template), 'utf8');
      assert.equal(readFileSync(join(root, LAYOUT_KIT_FILE), 'utf8'), kit);
      assert.equal(readFileSync(join(root, LAYOUT_EFFECTIVE_FILE), 'utf8'), kit);
      assertCarried(root, kit);
    });
  }
});
