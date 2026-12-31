import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { EMPTY_TEXT, TEXT_TYPE } from '../../../scripts/testing/process-text/index.mjs';
import { CONFIG_REL } from '../orchestration-config.mjs';
import { ENGINE_ENV, PROCEDURES_FRAGMENT_REL, resolveEngineDir } from '../engine-source.mjs';
import { ACTIVITIES, SLOT_RECIPES, isSwitchSlot } from '../recipes.mjs';
import { READY, NEEDS_SKILL, KNOWN_BACKENDS } from '../detect-backends.mjs';
import { PLANS_REL, readPlanEntries } from '../plan-files.mjs';
import { escapeForDisplay, shellQuoteArg } from '../repo-lex.mjs';
import { composeDocument, listUnfollowableReferences, makeEngine, makeTemporaryFolder } from '../inject-methodology.test/engine-harness.test.mjs';
import { RENDER_FLAGS, collectWarnings, composeExpectedLocationsLine } from './expected-lines.test.mjs';
import { AUTHORING, CODEX_REVIEW, CONFIG_ERROR, DISCOVERY_PREFIX, EXECUTION, GROUNDING_ACTION, GROUNDING_BLOCK, JSON_FLAG, LINE_END, MALFORMED_JSON, NO_PLAN_ACTION, OVERRIDE, PLAN_FLAG, PLAN_PLACEHOLDER, SOLO_REVIEW, SUCCESS, WARNING_PREFIX, buildContext, buildProject, buildThrowingReadSeams, codexBridge, composeExpectedCaveats, councilOverride, kitRoot, makePlanEntry, refusedPlanNames, repositoryEngine, run } from './harness.test.mjs';

const EMPTY_JSON = '{}';
const SOLO_REVIEW_ARGUMENT = `${OVERRIDE}=${SOLO_REVIEW}`;
const councilReviewArgument = councilOverride.join('=');
const GROUNDING_PLACEHOLDER = '<path>';
const HOME_PREFIX_LENGTH = 2;
const FIXTURE_COMMANDS = 'fixture-commands';
const FIXTURE_CREDENTIALS = 'fixture-credentials';
const FIXTURE_SCRIPT = '#!/bin/sh\nexit 1\n';
const EXECUTABLE_MODE = 0o755;
const LISTING_FAILURE = 'fixture listing failure (EACCES)';

for (const activity of [AUTHORING, EXECUTION]) {
  it(`${activity} computes the reviewed default over the one ready bridge`, async (testContext) => {
    const answer = await run([activity], { ...buildProject(testContext), codex: READY, agy: NEEDS_SKILL });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.match(answer.stdout, /review: reviewed — computed default/);
  });
}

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
    assert.equal(answer.stdout, EMPTY_TEXT);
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
  const answer = await run([EXECUTION, JSON_FLAG], { ...project, seams: { detectBackends: () => { throw new Error(EMPTY_TEXT); } } });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  const { warnings } = JSON.parse(answer.stdout);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /backend detection failed \(Error\)/);
});

it('the same failure in the human render of plan-authoring prints its one warning, exit 0', async (testContext) => {
  const answer = await run([AUTHORING], { ...buildProject(testContext), seams: { detectBackends: refuseDetection } });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  assert.match(answer.stdout, /review: solo/);
  assert.deepEqual(collectWarnings(answer.stdout),
    [`${WARNING_PREFIX}backend detection failed (corrupt bridge manifest (EISDIR)) — treating every bridge as not ready; recipes needing a bridge degrade to solo (the executor vehicle is unaffected).`]);
});

it('exits 1 with an upgrade-the-engine message (not a cryptic fs error)', async (testContext) => {
  const project = buildProject(testContext);
  const engine = makeEngine();
  const answer = await run([AUTHORING], { ...project, engine });
  assert.equal(answer.code, CONFIG_ERROR);
  assert.equal(answer.stdout, EMPTY_TEXT);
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
      assert.equal(answer.stdout, EMPTY_TEXT);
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
    const humanAnswer = await run([EXECUTION], project);
    const jsonAnswer = await run([EXECUTION, JSON_FLAG], project);
    for (const answer of [humanAnswer, jsonAnswer]) {
      assert.equal(answer.code, CONFIG_ERROR);
      assert.match(answer.stderr, /malformed docs\/ai\/autonomy\.json/);
    }
    assert.match(humanAnswer.stdout, /resolved recipes for "plan-execution"/);
    assert.match(humanAnswer.stdout, /Autonomy \(docs\/ai\/autonomy\.json\): MALFORMED — .*STOP and fix the policy file, never guess/);
    const envelope = JSON.parse(jsonAnswer.stdout);
    assert.equal(envelope.activity, EXECUTION);
    assert.ok(envelope.slots.review.contracts.length > 0);
    assert.equal(envelope.autonomy.length, 1);
    assert.ok(humanAnswer.stdout.includes(envelope.autonomy[0]));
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
    const commandDirectory = join(context.home, FIXTURE_COMMANDS);
    const credentialDirectory = join(context.home, FIXTURE_CREDENTIALS);
    mkdirSync(commandDirectory);
    mkdirSync(credentialDirectory);
    writeFileSync(join(credentialDirectory, bridge.credential.file), EMPTY_JSON);
    for (const command of [bridge.bin, ...bridge.wrapperCmds]) writeFileSync(join(commandDirectory, command), FIXTURE_SCRIPT, { mode: EXECUTABLE_MODE });
    const environment = { ...context.environment, PATH: commandDirectory, CODEX_HOME: credentialDirectory };
    const answer = runProcedures([EXECUTION, JSON_FLAG], { ...defaultContext, environment });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.deepEqual(JSON.parse(answer.stdout).slots.review.backends, [CODEX_REVIEW]);
    const pathlessAnswer = runProcedures([EXECUTION, JSON_FLAG], { ...defaultContext, environment: { ...environment, PATH: EMPTY_TEXT } });
    assert.equal(pathlessAnswer.code, SUCCESS, pathlessAnswer.stderr);
    assert.deepEqual(JSON.parse(pathlessAnswer.stdout).slots.review.backends, []);
  });
});

const LAID_ENGINE = 'laid/engine';
const LAID_HOME = 'laid/home';
const HOME_FOLDER_PREFIX = 'procedures-home-';
const LAID_SECTION = '## plan-authoring\n\nSlots: author, fold, review\n\nThe steps of the engine the context names.';
const WRONG_SECTION = '## plan-authoring\n\nSlots: author, fold, review\n\nThe steps of an engine a wrong reading finds.';
const locateDefaultEngine = (home) => resolveEngineDir({ env: {}, home }).dir;
// Each row lays the wrong engine where a reading that ignores the value, or takes it from the other folder, looks.
const enginePlaces = [
  {
    name: 'a relative engine folder in the environment, against the working directory and not the home',
    composePlaces: ({ workingDirectory, home }) => ({
      environment: { [ENGINE_ENV]: LAID_ENGINE }, home, enginePlace: join(workingDirectory, LAID_ENGINE), wrongPlaces: [join(home, LAID_ENGINE), locateDefaultEngine(home)],
    }),
  },
  {
    name: 'an absolute engine folder spelled through a parent step, named as the folder the canon is read from',
    composePlaces: ({ workingDirectory, home }) => ({
      environment: { [ENGINE_ENV]: `${workingDirectory}/${LAID_ENGINE}/../../${LAID_ENGINE}` }, home, enginePlace: join(workingDirectory, LAID_ENGINE), wrongPlaces: [locateDefaultEngine(home)],
    }),
  },
  {
    name: 'an empty engine folder in the environment, as none and not as the working directory',
    composePlaces: ({ workingDirectory, home }) => ({
      environment: { [ENGINE_ENV]: EMPTY_TEXT }, home, enginePlace: locateDefaultEngine(home), wrongPlaces: [workingDirectory],
    }),
  },
  {
    name: 'the default under an absolute home, not under the working directory',
    composePlaces: ({ workingDirectory, home }) => ({
      environment: {}, home, enginePlace: locateDefaultEngine(home), wrongPlaces: [locateDefaultEngine(workingDirectory)],
    }),
  },
  {
    name: 'the default under a relative home, itself against the working directory',
    composePlaces: ({ workingDirectory }) => ({
      environment: {}, home: LAID_HOME, enginePlace: locateDefaultEngine(join(workingDirectory, LAID_HOME)), wrongPlaces: [locateDefaultEngine(workingDirectory)],
    }),
  },
];
describe('the absolute folders of S10 — the canon comes from the absolute folder the locations line names', () => {
  const buildSectionEngine = (section) => makeEngine({ files: { [PROCEDURES_FRAGMENT_REL]: composeDocument(section) } });
  const laidEngine = buildSectionEngine(LAID_SECTION);
  const wrongEngine = buildSectionEngine(WRONG_SECTION);
  for (const { name, composePlaces } of enginePlaces) {
    it(name, async (testContext) => {
      const { workingDirectory } = buildProject(testContext);
      const { environment, home, enginePlace, wrongPlaces } = composePlaces({ workingDirectory, home: makeTemporaryFolder(HOME_FOLDER_PREFIX) });
      cpSync(laidEngine, enginePlace, { recursive: true });
      for (const place of wrongPlaces) cpSync(wrongEngine, place, { recursive: true });
      const answer = await run([AUTHORING, JSON_FLAG], { workingDirectory, seams: { environment, home } });
      assert.equal(answer.code, SUCCESS, answer.stderr);
      const { section, locations } = JSON.parse(answer.stdout);
      assert.equal(section, LAID_SECTION);
      assert.deepEqual(locations, [composeExpectedLocationsLine({ kitFolder: kitRoot, engineFolder: enginePlace })]);
    });
  }

  it('an absent default engine under a relative home is named by its absolute folder, never as one the environment set', async (testContext) => {
    const { workingDirectory } = buildProject(testContext);
    const answer = await run([AUTHORING], { workingDirectory, seams: { environment: {}, home: LAID_HOME } });
    assert.deepEqual([answer.code, answer.stdout], [CONFIG_ERROR, EMPTY_TEXT]);
    assert.ok(answer.stderr.includes(`engine not installed at ${locateDefaultEngine(join(workingDirectory, LAID_HOME))})`), answer.stderr);
  });
});

const listTexts = (node) => {
  if (typeof node === TEXT_TYPE) return [node];
  return Object.values(node ?? {}).flatMap(listTexts);
};
const readText = (stdout, renderFlags) => {
  if (!renderFlags.includes(JSON_FLAG)) return stdout;
  const [, ...followingTexts] = listTexts(JSON.parse(stdout));
  return followingTexts.join(LINE_END);
};
const NO_BRIDGE = { codex: NEEDS_SKILL, agy: NEEDS_SKILL };
// The strongest recipe of every slot that holds one: with no bridge and no placed vehicle none can be satisfied.
const listUnsatisfiableOverrides = (activity) => Object.entries(ACTIVITIES[activity].slots)
  .filter(([, slotType]) => !isSwitchSlot(slotType))
  .map(([slot, slotType]) => `${slot}=${SLOT_RECIPES[slotType].at(-1)}`);
const readinessCases = [
  { state: 'both bridges ready', readiness: { codex: READY, agy: READY }, listOverrides: () => [] },
  { state: 'no bridge ready', readiness: NO_BRIDGE, listOverrides: () => [] },
  { state: 'an override that cannot be satisfied', readiness: NO_BRIDGE, listOverrides: listUnsatisfiableOverrides },
];
const followableCases = Object.keys(ACTIVITIES).flatMap((activity) => RENDER_FLAGS.flatMap((renderFlags) =>
  readinessCases.map((readinessCase) => ({ activity, renderFlags, ...readinessCase }))));

describe('spec:procedures/S14 — an agent can follow every command and path of the render over the real engine canon', () => {
  for (const { activity, renderFlags, state, readiness, listOverrides } of followableCases) {
    it(`${[activity, ...renderFlags].join(' ')}, ${state}: no command or path that leads nowhere, both real folders named first`, async (testContext) => {
      const { workingDirectory } = buildProject(testContext);
      const overrides = listOverrides(activity);
      const answer = await run([activity, ...overrides.map((override) => `${OVERRIDE}=${override}`), ...renderFlags], { workingDirectory, ...readiness });
      assert.equal(answer.code, SUCCESS, answer.stderr);
      const text = readText(answer.stdout, renderFlags);
      assert.deepEqual(overrides.filter((override) => !text.includes(`override "${override}" could not be satisfied here`)), []);
      assert.deepEqual(listUnfollowableReferences(text), []);
      const [firstLine] = text.split(LINE_END);
      assert.equal(firstLine, composeExpectedLocationsLine({ kitFolder: kitRoot, engineFolder: repositoryEngine }));
    });
  }
});

const planBlocks = [
  [GROUNDING_BLOCK, GROUNDING_PLACEHOLDER, GROUNDING_ACTION],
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
  const readEntries = inputs.seams?.readPlanEntries;
  if (!readEntries) return run(commandArguments, inputs);
  const calls = [];
  const answer = await run(commandArguments, {
    ...inputs, seams: { ...inputs.seams, readPlanEntries: (directory) => { calls.push(directory); return readEntries(directory); } },
  });
  assert.deepEqual(calls, [inputs.workingDirectory]);
  return answer;
};
const readViews = async (commandArguments, inputs) => {
  const humanAnswer = await readView(commandArguments, inputs);
  const jsonAnswer = await readView([...commandArguments, JSON_FLAG], inputs);
  for (const answer of [humanAnswer, jsonAnswer]) {
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.equal(answer.stderr, EMPTY_TEXT);
  }
  return { human: humanAnswer.stdout, envelope: JSON.parse(jsonAnswer.stdout) };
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

const assertListingFailure = async (commandArguments, { project, readEntries, failure }) => {
  const inputs = readEntries ? { ...project, seams: { readPlanEntries: readEntries } } : project;
  const views = await readViews(commandArguments, inputs);
  assert.equal(views.envelope.warnings.length, 1);
  const warning = views.envelope.warnings[0];
  assert.ok(warning.includes(PLANS_REL));
  assert.ok(warning.includes(failure));
  assert.ok(views.human.endsWith(`${LINE_END}warnings:${LINE_END}${WARNING_PREFIX}${warning}`), views.human);
  assert.deepEqual(collectWarnings(views.human), [`${WARNING_PREFIX}${warning}`]);
  assert.equal(collectCaveats(views.human.split(LINE_END)).length, 0);
  for (const [key, operand] of planBlocks) {
    if (commandArguments[0] === AUTHORING) assert.deepEqual(views.envelope[key], []);
    else assertBlock(views, { key, operand, caveats: [] });
  }
};

describe('spec:procedures/S6 — once-per-run listing, absence and loud listing failures', () => {
  const failureCases = [
    ['regular file at docs/plans', (project) => writeFileSync(join(project.workingDirectory, PLANS_REL), EMPTY_TEXT), readPlanEntries, `${PLANS_REL} could not be read (ENOTDIR)`],
    ['throwing listing seam', () => undefined, () => { throw new Error(LISTING_FAILURE); }, LISTING_FAILURE],
  ];
  for (const [name, prepare, readEntries, failure] of failureCases) {
    it(name, async (testContext) => {
      const project = buildProject(testContext);
      prepare(project);
      await assertListingFailure([AUTHORING, SOLO_REVIEW_ARGUMENT], { project, readEntries, failure });
      await assertListingFailure([EXECUTION, councilReviewArgument], { project, readEntries, failure });
      if (readEntries === readPlanEntries) await assertListingFailure([EXECUTION, councilReviewArgument], { project, failure });
    });
  }
  for (const plans of [[], ['one.md']]) {
    it(plans.length ? 'successful listing called once per run' : 'absent directory called once per run and raises no warning', async (testContext) => {
      const project = buildProject(testContext);
      for (const name of plans) project.addPlan(name);
      const views = await readViews([EXECUTION, councilReviewArgument], { ...project, seams: { readPlanEntries } });
      assert.deepEqual(views.envelope.warnings, []);
    });
  }
});
