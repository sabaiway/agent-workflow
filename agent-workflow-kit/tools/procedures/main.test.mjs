import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { CONFIG_REL } from '../orchestration-config.mjs';
import { READY, NEEDS_SKILL, KNOWN_BACKENDS } from '../detect-backends.mjs';
import { PLANS_REL, readPlanEntries } from '../plan-files.mjs';
import { escapeForDisplay, shellQuoteArg } from '../repo-lex.mjs';
import { makeEngine } from '../inject-methodology.test/engine-harness.test.mjs';
import { AUTHORING, CODEX_REVIEW, CONFIG_ERROR, DISCOVERY_PREFIX, EXECUTION, GROUNDING_ACTION, JSON_FLAG, LINE_END, MALFORMED_JSON, NO_PLAN_ACTION, OVERRIDE, PLAN_FLAG, PLAN_PLACEHOLDER, SOLO_REVIEW, SUCCESS, WARNING_PREFIX, buildContext, buildProject, buildThrowingReadSeams, codexBridge, composeExpectedCaveats, councilOverride, kitRoot, makePlanEntry, refusedPlanNames, run } from './harness.test.mjs';

const EMPTY = '';
const EMPTY_JSON = '{}';
const soloReviewArgument = `${OVERRIDE}=${SOLO_REVIEW}`;
const councilReviewArgument = councilOverride.join('=');
const GROUNDING_PLACEHOLDER = '<path>';
const HOME_PREFIX_LENGTH = 2;
const FIXTURE_BIN = 'fixture-bin';
const FIXTURE_CREDENTIALS = 'fixture-credentials';
const FIXTURE_SCRIPT = '#!/bin/sh\nexit 1\n';
const EXECUTABLE_MODE = 0o755;
const LISTING_FAILURE = 'fixture listing failure (EACCES)';

const happyCases = [
  ['plan-authoring prints the canon section + the resolved review recipe, exit 0', AUTHORING, [/## plan-authoring/, /Slots: author, fold, review/, /resolved recipes for "plan-authoring"/, /fold: solo — computed default/, /review: reviewed — computed default/]],
  ['plan-execution resolves BOTH slots (execute then review)', EXECUTION, [/## plan-execution/, /Slots: execute, review/, /execute: solo — computed default/, /review: reviewed — computed default/]],
];

for (const [name, activity, patterns] of happyCases) {
  it(name, async (testContext) => {
    const project = buildProject(testContext);
    const answer = await run([activity], { ...project, codex: READY, agy: NEEDS_SKILL });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    for (const pattern of patterns) assert.match(answer.stdout, pattern);
  });
}

it('section extraction is scoped to the requested activity (no sibling section bleeds in)', async (testContext) => {
  const project = buildProject(testContext);
  const answer = await run([EXECUTION], project);
  assert.ok(answer.stdout.includes('## plan-execution'));
  assert.ok(!answer.stdout.includes('## plan-authoring'), 'only the requested activity section is printed');
});

it('absent config → computed defaults, stated as configSource:none', async (testContext) => {
  const project = buildProject(testContext);
  const answer = await run([AUTHORING, JSON_FLAG], { ...project, codex: NEEDS_SKILL, agy: NEEDS_SKILL });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  const envelope = JSON.parse(answer.stdout);
  assert.equal(envelope.configSource, 'none');
  assert.equal(envelope.slots.review.source, 'default');
  assert.equal(envelope.slots.review.recipe, 'solo', 'no ready backend → review defaults to solo');
});

it('a valid config drives the slot (execute=delegated honoured when codex is ready)', async (testContext) => {
  const project = buildProject(testContext);
  project.writeConfig({ _README: 'composition-root config', [EXECUTION]: { execute: 'delegated' } });
  const answer = await run([EXECUTION, JSON_FLAG], { ...project, codex: READY, agy: NEEDS_SKILL });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  const envelope = JSON.parse(answer.stdout);
  assert.equal(envelope.configSource, CONFIG_REL);
  assert.equal(envelope.slots.execute.recipe, 'delegated');
  assert.equal(envelope.slots.execute.source, 'config');
});

const configFailures = [
  ['malformed JSON → loud path: malformed JSON, exit 1', (project) => project.writeConfig(MALFORMED_JSON), new RegExp(`${CONFIG_REL}: malformed JSON`)],
  ['schema-invalid (recipe not allowed for the slot) → loud path: invalid value, exit 1', (project) => project.writeConfig({ [AUTHORING]: { review: 'delegated' } }), /invalid value "delegated" for review slot of "plan-authoring"/],
  ['schema-invalid (unknown activity) → exit 1', (project) => project.writeConfig({ 'plan-foo': { review: 'reviewed' } }), /unknown activity "plan-foo"/],
  ['schema-invalid (unknown slot) → exit 1', (project) => project.writeConfig({ [AUTHORING]: { execute: 'solo' } }), /unknown slot "execute" for activity "plan-authoring"/],
  ['unreadable config (a directory in its place → EISDIR) → loud path: unreadable, exit 1', (project) => mkdirSync(join(project.workingDirectory, CONFIG_REL)), new RegExp(`${CONFIG_REL}: unreadable`)],
  ['a DANGLING symlink at the config path is unreadable (exit 1), NOT silently treated as absent', (project) => symlinkSync(join(project.workingDirectory, 'nowhere.json'), join(project.workingDirectory, CONFIG_REL)), new RegExp(`${CONFIG_REL}: unreadable`)],
];
for (const [name, prepare, message] of configFailures) {
  it(name, async (testContext) => {
    const project = buildProject(testContext);
    prepare(project);
    const answer = await run([AUTHORING], project);
    assert.equal(answer.code, CONFIG_ERROR);
    assert.match(answer.stderr, message);
    assert.equal(answer.stdout, EMPTY);
  });
}

const refuseDetection = () => { throw Object.assign(new Error('corrupt bridge manifest (EISDIR)'), { code: 'EISDIR' }); };
it('detect() throwing → exit 0, a warning, and every slot floors at solo', async (testContext) => {
  const project = buildProject(testContext);
  const answer = await run([EXECUTION, JSON_FLAG], { ...project, seams: { detectBackends: refuseDetection } });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  const envelope = JSON.parse(answer.stdout);
  assert.equal(envelope.slots.execute.recipe, 'solo');
  assert.equal(envelope.slots.review.recipe, 'solo');
  assert.ok(envelope.warnings.some((warning) => /backend detection failed/.test(warning)), 'the detection failure is surfaced as a warning');
  assert.equal(envelope.warnings.length, 1);
  assert.match(envelope.warnings[0], /corrupt bridge manifest \(EISDIR\)/);
  assert.deepEqual(envelope.slots.execute.backends, []);
  assert.deepEqual(envelope.slots.review.backends, []);
});

it('a detection failure with an empty message still names the error', async (testContext) => {
  const project = buildProject(testContext);
  const answer = await run([EXECUTION, JSON_FLAG], { ...project, seams: { detectBackends: () => { throw new Error(EMPTY); } } });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  const { warnings } = JSON.parse(answer.stdout);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /backend detection failed \(Error\)/);
});

it('the same failure in human mode prints a ⚠ warning, still exit 0', async (testContext) => {
  const project = buildProject(testContext);
  const answer = await run([AUTHORING], { ...project, seams: { detectBackends: refuseDetection } });
  assert.equal(answer.code, SUCCESS);
  assert.match(answer.stdout, /backend detection failed/);
  assert.match(answer.stdout, /review: solo/);
  assert.equal(answer.stdout.split(LINE_END).filter((line) => line.startsWith(WARNING_PREFIX)).length, 1);
});

it('exits 1 with an upgrade-the-engine message (not a cryptic fs error)', async (testContext) => {
  const project = buildProject(testContext);
  const engine = makeEngine();
  testContext.after(() => rmSync(engine, { recursive: true, force: true }));
  const answer = await run([AUTHORING], { ...project, engine });
  assert.equal(answer.code, CONFIG_ERROR);
  assert.equal(answer.stdout, EMPTY);
  assert.match(answer.stderr, /procedures\.md/, 'the error names the missing fragment');
  assert.match(answer.stderr, /upgrade the engine|@latest init/i, 'the error tells the user to upgrade the engine');
});

describe('spec:procedures/S10 — required context, exit codes and backend detection', () => {
  const contextCases = [
    ['absent context', () => undefined, 'context'],
    ['null context', () => null, 'context'],
    ['non-object context', () => 'invalid', 'context'],
    ...['workingDirectory', 'environment', 'home'].map((field) => [`missing ${field}`, (context) => Object.fromEntries(Object.entries(context).filter(([key]) => key !== field)), field]),
  ];
  for (const [name, prepare, field] of contextCases) {
    it(name, async (testContext) => {
      const { runProcedures } = await import('./index.mjs');
      const project = buildProject(testContext);
      const { calls, seams } = buildThrowingReadSeams();
      const context = prepare(buildContext({ ...project, seams }));
      const answer = runProcedures([AUTHORING], context);
      assert.equal(answer.code, CONFIG_ERROR);
      assert.equal(answer.stdout, EMPTY);
      assert.match(answer.stderr, new RegExp(field, 'i'));
      assert.deepEqual(calls, []);
    });
  }

  it('unsatisfiable override returns success with a degradation warning', async (testContext) => {
    const project = buildProject(testContext);
    const answer = await run([AUTHORING, councilReviewArgument, JSON_FLAG], { ...project, codex: READY, agy: NEEDS_SKILL });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    const envelope = JSON.parse(answer.stdout);
    assert.equal(envelope.slots.review.recipe, 'reviewed');
    assert.equal(envelope.slots.review.degradedFrom, 'council');
    assert.equal(envelope.slots.review.source, 'override');
    assert.equal(envelope.warnings.length, 1);
    assert.match(envelope.warnings[0], /could not be satisfied/);
  });

  it('malformed autonomy still prints the render in both formats', async (testContext) => {
    const project = buildProject(testContext);
    project.writeAutonomy(MALFORMED_JSON);
    const human = await run([EXECUTION], project);
    const json = await run([EXECUTION, JSON_FLAG], project);
    for (const answer of [human, json]) {
      assert.equal(answer.code, CONFIG_ERROR);
      assert.match(answer.stderr, /malformed docs\/ai\/autonomy\.json/);
    }
    assert.match(human.stdout, /resolved recipes for "plan-execution"/);
    assert.match(human.stdout, /Autonomy \(docs\/ai\/autonomy\.json\): MALFORMED — .*STOP and fix the policy file, never guess/);
    const envelope = JSON.parse(json.stdout);
    assert.equal(envelope.activity, EXECUTION);
    assert.ok(envelope.slots.review.contracts.length > 0);
    assert.equal(envelope.autonomy.length, 1);
    assert.ok(human.stdout.includes(envelope.autonomy[0]));
  });

  it('default detector sees a bridge installed only under context home and the context PATH', async (testContext) => {
    const project = buildProject(testContext);
    const { runProcedures } = await import('./index.mjs');
    const context = buildContext(project);
    const defaultContext = Object.fromEntries(Object.entries(context).filter(([name]) => name !== 'detectBackends'));
    assert.notEqual(context.home, homedir());
    const bridge = KNOWN_BACKENDS.find((entry) => entry.name === codexBridge);
    assert.ok(bridge);
    const skillPath = join(context.home, bridge.installed.default.slice(HOME_PREFIX_LENGTH));
    cpSync(join(kitRoot, '..', bridge.name), skillPath, { recursive: true });
    const binDirectory = join(context.home, FIXTURE_BIN);
    const credentialDirectory = join(context.home, FIXTURE_CREDENTIALS);
    mkdirSync(binDirectory);
    mkdirSync(credentialDirectory);
    writeFileSync(join(credentialDirectory, bridge.credential.file), EMPTY_JSON);
    for (const command of [bridge.bin, ...bridge.wrapperCmds]) writeFileSync(join(binDirectory, command), FIXTURE_SCRIPT, { mode: EXECUTABLE_MODE });
    const environment = { ...context.environment, PATH: binDirectory, CODEX_HOME: credentialDirectory };
    const answer = runProcedures([EXECUTION, JSON_FLAG], { ...defaultContext, environment });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.deepEqual(JSON.parse(answer.stdout).slots.review.backends, [CODEX_REVIEW]);
    const withoutPath = runProcedures([EXECUTION, JSON_FLAG], { ...defaultContext, environment: { ...environment, PATH: EMPTY } });
    assert.equal(withoutPath.code, SUCCESS, withoutPath.stderr);
    assert.deepEqual(JSON.parse(withoutPath.stdout).slots.review.backends, []);
  });
});

const planBlocks = [
  ['groundingPreStep', GROUNDING_PLACEHOLDER, GROUNDING_ACTION],
  ['foldScope', shellQuoteArg(PLAN_PLACEHOLDER), undefined],
  ['robustnessBrief', PLAN_PLACEHOLDER, NO_PLAN_ACTION],
];
const collectCaveats = (lines) => lines.filter((line) => line.startsWith(DISCOVERY_PREFIX));
const assertBlock = ({ envelope, human }, { key, operand, caveats }) => {
  const block = envelope[key];
  assert.ok(block.length > 0, key);
  const commands = block.filter((line) => line.includes(` ${PLAN_FLAG} `) && line.includes('node '));
  assert.equal(commands.length, 1, key);
  const [command] = commands;
  assert.ok(command.includes(`${PLAN_FLAG} ${operand}`) && (command.endsWith(operand) || command.includes(`${PLAN_FLAG} ${operand} `)), command);
  assert.deepEqual(collectCaveats(block), caveats, key);
  assert.ok(human.includes(block.join(LINE_END)), key);
};
const readView = async (commandArguments, inputs) => {
  const reader = inputs.seams?.readPlanEntries;
  if (!reader) return run(commandArguments, inputs);
  const calls = [];
  const answer = await run(commandArguments, {
    ...inputs, seams: { ...inputs.seams, readPlanEntries: (directory) => { calls.push(directory); return reader(directory); } },
  });
  assert.deepEqual(calls, [inputs.workingDirectory]);
  return answer;
};
const readViews = async (commandArguments, inputs) => {
  const human = await readView(commandArguments, inputs);
  const json = await readView([...commandArguments, JSON_FLAG], inputs);
  assert.equal(human.code, SUCCESS, human.stderr);
  assert.equal(json.code, SUCCESS, json.stderr);
  assert.equal(human.stderr, EMPTY);
  assert.equal(json.stderr, EMPTY);
  return { human: human.stdout, envelope: JSON.parse(json.stdout) };
};

describe('spec:procedures/S5 — plan names and plan-discovery caveats in every operand block', () => {
  for (const name of refusedPlanNames) {
    it(`refused plan name ${escapeForDisplay(name)}`, async (testContext) => {
      const project = buildProject(testContext);
      const views = await readViews([EXECUTION, councilReviewArgument], { ...project, seams: { readPlanEntries: () => [makePlanEntry(name)] } });
      for (const [key, operand] of planBlocks) {
        const caveats = collectCaveats(views.envelope[key]);
        assert.equal(caveats.length, 1, key);
        assert.ok(caveats[0].includes(escapeForDisplay(name)), key);
        assert.ok(caveats[0].includes(PLAN_FLAG), key);
        assert.ok(!views.envelope[key].join(LINE_END).includes(name), key);
        assertBlock(views, { key, operand, caveats });
      }
      assert.equal(collectCaveats(views.human.split(LINE_END)).length, planBlocks.length);
      assert.ok(!views.human.includes(name));
    });
  }
  const listingCases = [
    ['zero', []],
    ['one plain', ['plain.md']],
    ['one quoted', ["owner's plan.md"]],
    ['several', ['z.md', 'a.md']],
  ];
  for (const [name, plans] of listingCases) {
    it(`preserved rendering: ${name}`, async (testContext) => {
      const project = buildProject(testContext);
      for (const plan of plans) project.addPlan(plan);
      const views = await readViews([EXECUTION, councilReviewArgument], project);
      for (const [key, placeholder, action] of planBlocks) {
        const operand = plans.length === 1 ? shellQuoteArg(`${PLANS_REL}/${plans[0]}`) : placeholder;
        const caveats = composeExpectedCaveats(plans, action);
        assertBlock(views, { key, operand, caveats });
      }
    });
  }
});

const assertListingFailure = async (commandArguments, { project, reader, failure }) => {
  const inputs = reader ? { ...project, seams: { readPlanEntries: reader } } : project;
  const views = await readViews(commandArguments, inputs);
  assert.equal(views.envelope.warnings.length, 1);
  const warning = views.envelope.warnings[0];
  assert.ok(warning.includes(PLANS_REL));
  assert.ok(warning.includes(failure));
  assert.deepEqual(views.human.split(LINE_END).filter((line) => line.startsWith(WARNING_PREFIX)), [`${WARNING_PREFIX}${warning}`]);
  assert.equal(collectCaveats(views.human.split(LINE_END)).length, 0);
  for (const [key, operand] of planBlocks) {
    if (commandArguments[0] === AUTHORING) assert.deepEqual(views.envelope[key], []);
    else assertBlock(views, { key, operand, caveats: [] });
  }
};

describe('spec:procedures/S6 — once-per-run listing, absence and loud listing failures', () => {
  const failureCases = [
    ['regular file at docs/plans', (project) => writeFileSync(join(project.workingDirectory, PLANS_REL), EMPTY), readPlanEntries, `${PLANS_REL} could not be read (ENOTDIR)`],
    ['throwing listing seam', () => undefined, () => { throw new Error(LISTING_FAILURE); }, LISTING_FAILURE],
  ];
  for (const [name, prepare, reader, failure] of failureCases) {
    it(name, async (testContext) => {
      const project = buildProject(testContext);
      prepare(project);
      await assertListingFailure([AUTHORING, soloReviewArgument], { project, reader, failure });
      await assertListingFailure([EXECUTION, councilReviewArgument], { project, reader, failure });
      if (reader === readPlanEntries) await assertListingFailure([EXECUTION, councilReviewArgument], { project, failure });
    });
  }
  for (const plans of [[], ['one.md']]) {
    it(plans.length ? 'successful listing called once per run' : 'absent directory called once per run and stays no plan in flight', async (testContext) => {
      const project = buildProject(testContext);
      for (const name of plans) project.addPlan(name);
      const views = await readViews([EXECUTION, councilReviewArgument], { ...project, seams: { readPlanEntries } });
      assert.deepEqual(views.envelope.warnings, []);
      for (const [key, placeholder, action] of planBlocks) {
        const operand = plans.length ? shellQuoteArg(`${PLANS_REL}/${plans[0]}`) : placeholder;
        const caveats = composeExpectedCaveats(plans, action);
        assertBlock(views, { key, operand, caveats });
      }
    });
  }
});
