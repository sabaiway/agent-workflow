import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync, existsSync, chmodSync, cpSync, rmSync } from 'node:fs';
import { basename, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { makeSandbox, farmFor, readReceipts, FED_CAP, seedFedChangeSet, run, runWithTimedOutAgyProbe, REMOVE_SANDBOX } from './agy-review-harness.test.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const BRIDGE = join(HERE, '..');
const REVIEW = join(HERE, 'agy-review.sh');
const AGY_RUN = join(HERE, 'agy.sh');
const MANIFEST = JSON.parse(readFileSync(join(BRIDGE, 'capability.json'), 'utf8'));
const ESC = String.fromCharCode(27);
const DEFAULT = MANIFEST.posture.model;
const SET = 'Claude Opus 4.6 (Thinking)';
const SECOND = 'Gemini 3.7 Flash (Low)';
const FACTS = ['code', '--facts', 'a verified fact'];

const DEFAULT_DISPLAY = 'Gemini Helium (Medium)';
const SET_ID = 'claude-opus-4-6-thinking';
const SECOND_ID = 'gemini-3.7-flash-low';
const SET_ENTRY = [SET_ID, SET];
const SECOND_ENTRY = [SECOND_ID, SECOND];
const EDGE_SPACE_ENTRY = [` ${SET_ID}`, SET];
const DEFAULT_DISPLAY_ALIAS = ['renamed-model', DEFAULT];
const STALE_MODEL = 'Gemini 9 Ultra';
const SETTINGS_COMMAND = '/agent-workflow-kit bridge-settings';
const REFRESH_COMMAND = '/agent-workflow-kit setup --refresh-placed';
const CATALOG_SCRIPT = 'agy-catalog.sh';
const NO_FILE_ACCESS = 0o000;
const UNAVAILABLE_SCRIPT = 127;
const OFFERED_PREFIX = 'offered: ';
const HELP_ARGUMENTS = ['--help'];
const WRAPPERS = [
  { name: 'agy-review', script: REVIEW, args: FACTS },
  { name: 'agy-run', script: AGY_RUN, args: ['a probe prompt'] },
];

const formatCatalog = (...entries) => entries.map(([identifier, display]) => `${identifier}\t${display}\n`).join('');
const formatOffered = (entries) => entries.map(([identifier, display]) => `${identifier} (${display})`).join(', ');
const formatModelSetting = (model) => `AGY_MODEL=${model}\n`;

const sandbox = ({ settings } = {}) => {
  const sb = makeSandbox();
  sb.settingsFile = join(sb.home, '.config', 'agent-workflow', 'bridge-settings.conf');
  if (settings !== undefined) {
    mkdirSync(dirname(sb.settingsFile), { recursive: true });
    writeFileSync(sb.settingsFile, settings);
  }
  writeFileSync(join(sb.repo, 'plan.md'), '# a plan under review\n');
  writeFileSync(join(sb.repo, 'change.diff'), '--- a/x\n+++ b/x\n@@ -1 +1 @@\n-a\n+b\n');
  return sb;
};

let sequence = 0;
const drive = (sb, args, env = {}, wrapper = REVIEW) => {
  const tag = join(sb.home, `posture-${++sequence}`);
  const r = spawnSync('bash', [wrapper, ...args], {
    cwd: sb.repo, input: '', encoding: 'utf8', timeout: 60000,
    env: {
      HOME: sb.home, PATH: `${sb.bin}:${farmFor(['agy', 'agy-run'])}`, TMPDIR: process.env.TMPDIR ?? '/tmp',
      AGY_FAKE_MODELS_LOG: `${tag}-models`, AGY_FAKE_SENTINEL: `${tag}-sentinel`, AGY_FAKE_ARGV: `${tag}-argv`,
      AGY_FAKE_PROMPT: `${tag}-prompt`, AGY_FAKE_TURNS: `${tag}-turns`, ...env,
    },
  });
  const read = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : '');
  const modelsLog = read(`${tag}-models`);
  return {
    status: r.status, stderr: r.stderr, invoked: existsSync(`${tag}-sentinel`), argv: read(`${tag}-argv`),
    turns: Number(read(`${tag}-turns`) || 0), modelsLog, modelsCalls: modelsLog.split('\n').filter(Boolean).length,
  };
};
const runDirect = (sb, env = {}, extra = []) => drive(sb, ['a probe prompt', ...extra], env, AGY_RUN);

const quote = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const remedyRe = (sb, model) => (model === ''
  ? /remedy: unset AGY_MODEL in the environment/
  : new RegExp(`remedy: set this line in ${quote(sb.settingsFile)}:\\s+AGY_MODEL=${quote(model)}\\s+and unset AGY_MODEL in the environment`));
const bannerOf = (stderr) => stderr.split('\n').find((line) => line.startsWith('review posture: ')) ?? '';
const modelArg = (r) => (r.argv.match(/(?:^|\n)--model\n(.*)\n/) ?? [])[1] ?? null;
const assertRan = (r, model) => {
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.invoked, true, 'the CLI ran');
  assert.equal(modelArg(r), model, r.argv);
};
const assertRefusedUnspent = (r) => {
  assert.equal(r.status, 2, r.stderr);
  assert.equal(r.invoked, false, 'refused before any run is spent');
};

const PARENTS = {
  'review.code': FACTS,
  'review.plan': ['plan', 'plan.md'],
  'review.diff': ['diff', 'change.diff'],
  'review.continue': ['--continue'],
  'review.conversation': ['--conversation', 'conv-1'],
};

describe('agy runs the host posture on both wrappers, with no advisory', () => {
  describe('both wrappers pass the catalog id or display string exactly — spec:bridge-model/S22', () => {
    for (const wrapper of WRAPPERS) {
      for (const model of SET_ENTRY) {
        it(`${wrapper.name} runs the setting ${model}`, (context) => {
          const fixture = sandbox({ settings: formatModelSetting(model) });
          context.after(() => rmSync(fixture.home, REMOVE_SANDBOX));
          const review = drive(fixture, wrapper.args, { AGY_FAKE_MODELS: formatCatalog(SET_ENTRY) }, wrapper.script);
          assertRan(review, model);
          const banner = bannerOf(review.stderr);
          const expectedBanner = wrapper.script === REVIEW ? `review posture: model=${model} source=model:setting timeout=30m` : '';
          assert.equal(banner, expectedBanner);
          assert.doesNotMatch(review.stderr, /unknown key|frontier/i);
        });
      }
    }
  });
  for (const [label, settings, env, model] of [
    ['the setting restated in the env', `AGY_MODEL=${SET}\n`, { AGY_MODEL: SET }, SET],
    ['the default model in the env on a fresh host', undefined, { AGY_MODEL: DEFAULT }, DEFAULT],
  ]) {
    it(`${label} is no one-off: agy-review runs it, source environment`, () => {
      const r = drive(sandbox({ settings }), FACTS, env);
      assertRan(r, model);
      assert.equal(bannerOf(r.stderr), `review posture: model=${model} source=model:environment timeout=30m`);
    });
  }
});

describe('an agy one-off is refused pre-spend unless AGY_PROBE=1 — spec:bridge-model/S5', () => {
  it('the probe hook names exactly the parents driven here', () => {
    const hook = MANIFEST.modeCatalog.find((mode) => mode.key === 'AGY_PROBE');
    assert.deepEqual([...hook.parents].sort(), Object.keys(PARENTS).sort());
  });
  const forms = [['the default model in the env', DEFAULT], ['a second offered non-default model', SECOND], ['an explicitly empty AGY_MODEL=', '']];
  for (const [label, model] of forms) {
    for (const [parent, args] of Object.entries(PARENTS)) {
      it(`${label} on ${parent}: refused with the remedy, run under AGY_PROBE=1`, () => {
        const refusedSb = sandbox({ settings: `AGY_MODEL=${SET}\n` });
        const refused = drive(refusedSb, args, { AGY_MODEL: model });
        assertRefusedUnspent(refused);
        assert.match(refused.stderr, /is a one-off/);
        assert.match(refused.stderr, remedyRe(refusedSb, model));
        const probed = drive(sandbox({ settings: `AGY_MODEL=${SET}\n` }), args, { AGY_MODEL: model, AGY_PROBE: '1' });
        assertRan(probed, model === '' ? null : model);
      });
    }
    it(`${label}: agy-run, the probe role, runs it`, () => {
      assertRan(runDirect(sandbox({ settings: `AGY_MODEL=${SET}\n` }), { AGY_MODEL: model }), model === '' ? null : model);
    });
  }
});

describe('agy-run refuses a model or effort flag after -- on the host posture', () => {
  for (const flag of [['--model', SET], [`--model=${SET}`], ['--effort', 'high'], ['--effort=low']]) {
    it(`refuses ${flag[0]}`, () => {
      const r = runDirect(sandbox(), {}, ['--', ...flag]);
      assertRefusedUnspent(r);
      assert.match(r.stderr, /is not allowed/);
    });
  }
});

describe('opposite spellings of the same model are a one-off — spec:bridge-model/S24', () => {
  for (const [setting, environment] of [SET_ENTRY, [SET, SET_ID]]) {
    it(`refuses review but runs directly with setting ${setting} and environment ${environment}`, (context) => {
      const fixture = sandbox({ settings: formatModelSetting(setting) });
      context.after(() => rmSync(fixture.home, REMOVE_SANDBOX));
      const env = { AGY_MODEL: environment, AGY_FAKE_MODELS: formatCatalog(SET_ENTRY) };
      const review = drive(fixture, FACTS, env);
      assertRefusedUnspent(review);
      assert.match(review.stderr, /one-off/);
      assert.match(review.stderr, remedyRe(fixture, environment));
      assertRan(runDirect(fixture, env), environment);
    });
  }
});

const assertCatalogRemedy = (review, { fixture, entries, remedy }) => {
  const offered = review.stderr.split('\n').map((line) => line.trim()).find((line) => line.startsWith(OFFERED_PREFIX));
  assert.equal(offered, `${OFFERED_PREFIX}${formatOffered(entries)}`, review.stderr);
  assert.ok(review.stderr.includes(SETTINGS_COMMAND), review.stderr);
  if (remedy === undefined) {
    assert.doesNotMatch(review.stderr, /^\s*AGY_MODEL=/m);
    assert.match(review.stderr, /unset AGY_MODEL/);
    return;
  }
  assert.match(review.stderr, remedyRe(fixture, remedy));
};

describe('an agy model the catalog does not offer is refused with the offered list — spec:bridge-model/S23', () => {
  const catalogCases = [
    { label: 'the default id stands on a later line', entries: [SECOND_ENTRY, [DEFAULT, DEFAULT_DISPLAY]], remedy: DEFAULT },
    { label: 'only a later display string equals the default', entries: [SET_ENTRY, DEFAULT_DISPLAY_ALIAS], remedy: SET_ID },
    { label: 'the first id has an edge space', entries: [EDGE_SPACE_ENTRY, SECOND_ENTRY], remedy: SECOND_ID },
    { label: 'no id is admitted by the value kind', entries: [EDGE_SPACE_ENTRY] },
  ];
  const setting = { label: 'the setting', settings: formatModelSetting(STALE_MODEL), env: {} };
  const environment = { label: 'the environment', env: { AGY_MODEL: STALE_MODEL, AGY_PROBE: '1' } };
  const [reviewWrapper, directWrapper] = WRAPPERS;
  const [firstCatalog] = catalogCases;
  const refusals = [
    ...catalogCases.map((catalog) => ({ wrapper: reviewWrapper, source: setting, catalog })),
    { wrapper: reviewWrapper, source: environment, catalog: firstCatalog },
    { wrapper: directWrapper, source: setting, catalog: firstCatalog },
  ];
  for (const { wrapper, source, catalog } of refusals) {
    it(`${wrapper.name} refuses a stale name from ${source.label} when ${catalog.label}`, (context) => {
      const fixture = sandbox({ settings: source.settings });
      context.after(() => rmSync(fixture.home, REMOVE_SANDBOX));
      const env = { ...source.env, AGY_FAKE_MODELS: formatCatalog(...catalog.entries) };
      const review = drive(fixture, wrapper.args, env, wrapper.script);
      assertRefusedUnspent(review);
      assert.ok(review.stderr.includes(STALE_MODEL), review.stderr);
      assertCatalogRemedy(review, { fixture, ...catalog });
    });
  }
});

describe('the default itself is refused when its id is missing — spec:bridge-model/S27', () => {
  const entries = [SET_ENTRY, DEFAULT_DISPLAY_ALIAS];
  for (const wrapper of WRAPPERS) {
    it(`${wrapper.name} refuses the default when only a display string equals it`, (context) => {
      const fixture = sandbox();
      context.after(() => rmSync(fixture.home, REMOVE_SANDBOX));
      const review = drive(fixture, wrapper.args, { AGY_FAKE_MODELS: `Fetching...\n${formatCatalog(...entries)}` }, wrapper.script);
      assertRefusedUnspent(review);
      assert.match(review.stderr, new RegExp(`AGY_MODEL='${quote(DEFAULT)}' \\(default\\)`));
      assertCatalogRemedy(review, { fixture, entries, remedy: SET_ID });
    });
  }
});

const copyPlacedBridge = (fixture) => {
  const bridge = join(fixture.home, 'placed');
  mkdirSync(bridge);
  cpSync(HERE, join(bridge, 'bin'), { recursive: true });
  cpSync(join(BRIDGE, 'service-facts.txt'), join(bridge, 'service-facts.txt'));
  return join(bridge, 'bin');
};

describe('both wrappers refuse an unavailable catalog script and still answer help — spec:bridge-model/S25', () => {
  const rootCanReadModeZero = process.getuid?.() === 0;
  const scriptCases = [
    { label: 'absent', answersHelp: true, prepare: (file) => rmSync(file, { force: true }) },
    { label: 'a folder', prepare: (file) => {
      rmSync(file, { force: true });
      mkdirSync(file);
    } },
    { label: 'unreadable', skip: rootCanReadModeZero, prepare: (file) => {
      writeFileSync(file, '', { flag: 'a' });
      chmodSync(file, NO_FILE_ACCESS);
    } },
  ];
  for (const wrapper of WRAPPERS) {
    for (const { label, prepare, skip, answersHelp = false } of scriptCases) {
      it(`${wrapper.name} with ${CATALOG_SCRIPT} ${label}`, { skip }, async (context) => {
        const fixture = sandbox();
        context.after(() => rmSync(fixture.home, REMOVE_SANDBOX));
        const placedBin = copyPlacedBridge(fixture);
        const catalog = join(placedBin, CATALOG_SCRIPT);
        prepare(catalog);
        const script = join(placedBin, basename(wrapper.script));
        const review = await run(fixture, {
          args: wrapper.script === REVIEW ? PARENTS['review.plan'] : wrapper.args,
          wrapper: script,
        });
        assert.equal(review.status, UNAVAILABLE_SCRIPT, review.stderr);
        assert.equal(review.invoked, false);
        assert.ok(review.stderr.includes(CATALOG_SCRIPT), review.stderr);
        assert.ok(review.stderr.includes(REFRESH_COMMAND), review.stderr);
        if (!answersHelp) return;
        const help = await run(fixture, { args: HELP_ARGUMENTS, wrapper: script });
        assert.equal(help.status, 0, help.stderr);
        assert.match(help.stdout, /^Usage:/m);
        assert.equal(help.invoked, false);
      });
    }
  }
});

const NO_OFFERED_MODEL = 'it offers no model';

describe('an unreadable agy catalog is one stderr line, one read, and the run proceeds', () => {
  const unreadable = [
    { label: 'a failing read', env: { AGY_FAKE_MODELS_STATUS: '124' }, cause: "the 'agy models' probe failed (exit 124)" },
    { label: 'output without a TAB line', env: { AGY_FAKE_MODELS: 'Fetching available models...\nno model here\n' }, cause: NO_OFFERED_MODEL },
    { label: 'an empty output', env: { AGY_FAKE_MODELS: '' }, cause: NO_OFFERED_MODEL },
  ];
  for (const { label, env, cause } of unreadable) {
    for (const [wrapper, args] of [[REVIEW, FACTS], [AGY_RUN, ['a probe prompt']]]) {
      it(`${label} on ${wrapper === REVIEW ? 'agy-review' : 'agy-run'}`, () => {
        const r = drive(sandbox(), args, env, wrapper);
        assertRan(r, DEFAULT);
        assert.equal(r.modelsCalls, 1);
        assert.equal(r.stderr.split('\n').filter((line) => /catalog/.test(line)).length, 1, r.stderr);
        assert.ok(r.stderr.includes(`warning: the agy model catalog is unreadable (${cause}) — the run proceeds`), r.stderr);
      });
    }
  }
  describe('both wrappers proceed while a timed-out catalog child holds its output — spec:bridge-model/S26', () => {
    for (const wrapper of WRAPPERS) {
      it(`${wrapper.name} warns and dispatches with the output holder still alive`, async (context) => {
        const fixture = sandbox();
        context.after(() => rmSync(fixture.home, REMOVE_SANDBOX));
        const review = await runWithTimedOutAgyProbe(fixture, {
          argument: 'models',
          dispatch: (env) => run(fixture, { args: wrapper.args, env, wrapper: wrapper.script }),
        });
        assertRan(review, DEFAULT);
        const warnings = review.stderr.split('\n').filter((line) => /catalog/i.test(line));
        assert.equal(warnings.length, 1, review.stderr);
        assert.match(warnings[0], /unreadable/i);
        assert.match(warnings[0], /unchecked/i);
      });
    }
  });

  it('agy-review calls agy models without any of the caller\'s *_API_KEY values', () => {
    const r = drive(sandbox(), FACTS, { FOO_API_KEY: 'foo-key', ANTIGRAVITY_API_KEY: 'agy-key' });
    assertRan(r, DEFAULT);
    assert.equal(r.modelsLog, 'models unset unset\n');
  });
});

describe('agy-review reads the catalog once and its children skip the read — spec:bridge-model/S12', () => {
  for (const [label, env] of [['a readable catalog', {}], ['a failing catalog read', { AGY_FAKE_MODELS_STATUS: '1' }]]) {
    it(`a fed review over ${label} makes exactly one agy models call`, () => {
      const sb = sandbox();
      seedFedChangeSet(sb);
      const r = drive(sb, FACTS, { AGY_MAX_PROMPT_BYTES: String(FED_CAP), ...env });
      assert.equal(r.status, 0, r.stderr);
      assert.ok(r.turns > 1, 'the change set was fed over several agy-run turns');
      assert.equal(r.modelsCalls, 1);
    });
  }
});

describe('an explicitly empty AGY_MODEL reads no catalog and drops --model — spec:bridge-model/S13', () => {
  it('a probe agy-review runs without --model, records model null, and makes no agy models call', () => {
    const sb = sandbox({ settings: `AGY_MODEL=${SET}\n` });
    const r = drive(sb, FACTS, { AGY_MODEL: '', AGY_PROBE: '1' });
    assertRan(r, null);
    assert.equal(r.modelsCalls, 0);
    assert.equal(bannerOf(r.stderr), 'review posture: model=<agy settings default> source=model:environment timeout=30m');
    assert.deepEqual(readReceipts(sb.repo).at(-1).posture, { model: null });
  });
  it('a direct agy-run runs without --model and makes no agy models call', () => {
    const r = runDirect(sandbox(), { AGY_MODEL: '' });
    assertRan(r, null);
    assert.equal(r.modelsCalls, 0);
  });
});

describe('no frontier list and no off-frontier warning for any offered model — spec:bridge-model/S14', () => {
  it('agy-review.sh carries no frontier list', () => {
    assert.doesNotMatch(readFileSync(REVIEW, 'utf8'), /frontier/i);
  });
  for (const model of [SECOND, SET]) {
    it(`a host posture of ${model} reviews without a warning`, () => {
      const r = drive(sandbox({ settings: `AGY_MODEL=${model}\n` }), FACTS);
      assertRan(r, model);
      assert.doesNotMatch(r.stderr, /warning/i);
    });
  }
});

describe('the shipped agy text names no 3.5 Flash model or family — spec:bridge-model/S15', () => {
  for (const rel of ['SKILL.md', 'references/models-and-flags.md', 'references/driving-agy.md', 'bin/agy.sh']) {
    it(rel, () => {
      assert.doesNotMatch(readFileSync(join(BRIDGE, rel), 'utf8'), /3[ ._-]?5[\s_-]*flash|flash[\s_-]*3[ ._-]?5/i);
    });
  }
});

describe('a settings-file AGY_MODEL with a control byte or an empty value falls back to the default', () => {
  for (const [label, settings] of [['a control byte', `AGY_MODEL=${SET}${ESC}[0m\n`], ['an empty value', 'AGY_MODEL=\n']]) {
    for (const [wrapper, args] of [[REVIEW, FACTS], [AGY_RUN, ['a probe prompt']]]) {
      it(`${label} on ${wrapper === REVIEW ? 'agy-review' : 'agy-run'} warns without the raw byte`, () => {
        const r = drive(sandbox({ settings }), args, {}, wrapper);
        assertRan(r, DEFAULT);
        assert.equal(r.stderr.includes(ESC), false, 'no raw control byte reaches stderr');
        assert.match(r.stderr, /warning: AGY_MODEL in bridge settings file .* built-in default/);
      });
    }
  }
});
