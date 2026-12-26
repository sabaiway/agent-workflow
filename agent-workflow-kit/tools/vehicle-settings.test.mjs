import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, readFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEXT_ENCODING } from '../../scripts/testing/process-text/index.mjs';
import { makeTemporaryDirectory } from '../../scripts/testing/repository-builders/index.mjs';
import { snapshotTree } from '../../scripts/testing/tree-snapshot/index.mjs';
import { writeFixtureJson, writeFixtureText } from '../references/scripts/test-support/index.mjs';
import { OWN_IMPLEMENTATIONS, ensureVehicles } from './ensure-ops.mjs';
import { ENSURE_OPS } from './ensure-vocabulary.mjs';
import { EXECUTOR_DEFAULTS, VEHICLES_REL, loadVehicles, readVehicles, resolveExecutor, validateVehicles } from './vehicle-settings.mjs';

const SETTINGS_FILE = 'docs/ai/vehicles.json';
const SETTINGS_DIRECTORY = 'docs/ai';
const LINK_TARGET_FILE = 'target.json';
const kitRoot = fileURLToPath(new URL('..', import.meta.url));
const templatePath = join(kitRoot, 'references/templates/vehicles.json');

const PRESENT = 'present';
const ABSENT = 'absent';
const UNREADABLE = 'unreadable';
const FILE_SOURCE = 'file';
const DEFAULT_SOURCE = 'default';
const REFUSED_EXIT = 1;
const ERROR_NAME = 'Error';
const PERMISSION_CODE = 'EACCES';
const STRING_TYPE = 'string';

const README_KEY = '_README';
const README = 'Hand edited project settings.';
const EXECUTOR_KEY = 'executor';
const LENS_KEY = 'review-lens';
const AUTHOR_KEY = 'author';
const CHEAP_KEY = 'cheap';
const FALLBACK_KEY = 'fallback';
const REPORT_KEY = 'agent-model-report';
const DIFFERENCES = 'differences';
const EVERY_RUN = 'every-run';
const REPORT_VALUES = Object.freeze([DIFFERENCES, EVERY_RUN]);
const UNKNOWN_KEY = 'surprise';
const EXACT_MODEL = 'claude-opus-5-6';
const EXECUTOR = Object.freeze({ model: 'primary.v2', effort: 'medium', fallback: 'backup-model_1' });
const LENS = Object.freeze({ model: 'lens.v3', effort: 'low' });
const AUTHOR = Object.freeze({ model: EXACT_MODEL, effort: 'max' });
const CHEAP = Object.freeze({ model: 'Cheap2', effort: 'minimal' });
const FULL_SETTINGS = Object.freeze({ executor: EXECUTOR, [LENS_KEY]: LENS, author: AUTHOR, cheap: CHEAP });

const EXECUTOR_DEFAULT_VALUES = Object.freeze({ model: 'opus', effort: 'high', fallback: 'sonnet' });
const OPUS_DEFAULT_VALUES = Object.freeze({ model: 'opus', effort: 'high' });
const HAIKU_DEFAULT_VALUES = Object.freeze({ model: 'haiku', effort: 'low' });
const EXPORT_NAMES = Object.freeze([
  'AUTHOR_DEFAULTS', 'CHEAP_DEFAULTS', 'EXECUTOR_DEFAULTS', 'REVIEW_LENS_DEFAULTS', 'VEHICLES_REL',
  'loadVehicles', 'readVehicles', 'resolveAuthor', 'resolveCheap', 'resolveExecutor', 'resolveReviewLens', 'validateVehicles',
]);
const OPTIONAL_SECTIONS = Object.freeze([
  Object.freeze({ section: LENS_KEY, sectionSettings: LENS, resolverName: 'resolveReviewLens', defaultsName: 'REVIEW_LENS_DEFAULTS', defaults: OPUS_DEFAULT_VALUES }),
  Object.freeze({ section: AUTHOR_KEY, sectionSettings: AUTHOR, resolverName: 'resolveAuthor', defaultsName: 'AUTHOR_DEFAULTS', defaults: OPUS_DEFAULT_VALUES }),
  Object.freeze({ section: CHEAP_KEY, sectionSettings: CHEAP, resolverName: 'resolveCheap', defaultsName: 'CHEAP_DEFAULTS', defaults: HAIKU_DEFAULT_VALUES }),
]);
const NOTE_PIECES = Object.freeze([
  "The executor vehicle's model, effort and fallback as a project setting, read by the kit's vehicle-settings readers into one posture, which the placed executor's body follows: the agents writer derives it from model and effort, the upgrade reports a differing body as pending, and fallback names the model of the one retry; seeded once and never clobbered, hand-edited as three bare tokens.",
  'Three sections are optional, each with a model and an effort: review-lens and author, opus and high by default, and cheap, haiku and low by default, for mechanical-sweep, changelog-skeleton and gate-triage.',
  "A model is a family name or an exact id: a family, such as opus, is the version Claude Code gives, which is the session's own version when the session runs that family, and it moves with Claude Code; an exact id, such as claude-opus-5-6, stays until it retires, and you then name another.",
  "A change takes effect after the agents step writes the agent's file: Claude Code picks the file up within seconds, and a session that does not watch the folder picks it up at its next start.",
  'fallback is any model, a family name or an exact id: the agents step writes it into executor-fallback.md, the executor for the one retry after a quota limit.',
  'Any one run can take another model as a parameter of its call, which takes a family name; an exact id is set in this file.',
  'agent-model-report, an optional key, says when you see the line on which model an agent ran: differences, the default, or every-run; it acts from the next agent run, with no agents step, once the agent model report hook is wired.',
]);

const EQUAL_FALLBACK_SETTINGS = Object.freeze({ executor: Object.freeze({ model: EXACT_MODEL, effort: 'high', fallback: EXACT_MODEL }) });
const CHEAP_SETTINGS = Object.freeze({ executor: EXECUTOR, cheap: CHEAP });
const wellFormedRows = Object.freeze([
  Object.freeze({ wrongReader: 'hands the note out as a setting', body: Object.freeze({ [README_KEY]: README, executor: EXECUTOR }), settings: Object.freeze({ executor: EXECUTOR }) }),
  Object.freeze({ wrongReader: 'refuses an exact id as the fallback, or a fallback equal to the model', body: EQUAL_FALLBACK_SETTINGS, settings: EQUAL_FALLBACK_SETTINGS }),
  Object.freeze({ wrongReader: 'drops an optional section', body: Object.freeze({ [README_KEY]: README, ...FULL_SETTINGS }), settings: FULL_SETTINGS }),
  Object.freeze({
    wrongReader: 'stops at the first optional section the file lacks',
    body: CHEAP_SETTINGS, settings: CHEAP_SETTINGS,
  }),
  ...REPORT_VALUES.map((reportValue) => Object.freeze({
    wrongReader: `refuses ${REPORT_KEY} set to ${reportValue}, leaves it out or hands it out as a section`,
    body: Object.freeze({ [README_KEY]: README, ...FULL_SETTINGS, [REPORT_KEY]: reportValue }),
    settings: Object.freeze({ ...FULL_SETTINGS, [REPORT_KEY]: reportValue }),
  })),
]);

const INVALID_JSON = '{"executor":';
const NON_OBJECTS = Object.freeze([Object.freeze([]), null, 'scalar', 42]);
const BAD_TOKENS = Object.freeze([false, '', 'two words', '-leading', 'bad/token', 'opus\ntools: Bash']);
const WRONG_REPORT_VALUES = Object.freeze([
  Object.freeze({ wrongReader: 'takes any bare token, or a value in another letter case,', reportValue: 'Every-Run' }),
  Object.freeze({ wrongReader: 'takes an empty text for no value', reportValue: '' }),
  Object.freeze({ wrongReader: 'takes null for no value', reportValue: null }),
  Object.freeze({ wrongReader: 'turns a list into its text', reportValue: Object.freeze([EVERY_RUN]) }),
]);
const PARSE_REASON = /\b(?:JSON|parse|Unexpected|unexpected|Expected|expected)\b/;
const NON_OBJECT_REASON = /\b(?:object|array|null|string|number|scalar|42)\b/;
const DIRECTORY_REASON = /\bdirectory\b/;
const OTHER_REASON = /\bnot a regular file\b/;
const SYMLINK_REASON = /\bsymlink\b/;
const PERMISSION_REASON = /\bEACCES\b/;
const WRONG_KIND_CAUSE = /^wrong-node-kind\b/;
const TEMPLATE_CAUSE = /^template-unreadable\b/;
const REGEX_SPECIAL = /[.*+?^${}()|[\]\\]/g;
const REGEX_ESCAPE = '\\$&';
const UNREADABLE_REASON = `${SETTINGS_FILE}: directory`;
const UNKNOWN_ANSWER = Object.freeze({ state: 'unexpected' });
const UNKNOWN_STATE_REASON = /\bunexpected\b/;

const omitKey = (record, omittedKey) => Object.fromEntries(Object.entries(record).filter(([key]) => key !== omittedKey));
const matchWords = (words) => new RegExp(`\\b${words.replace(REGEX_SPECIAL, REGEX_ESCAPE)}\\b`);
const matchEveryWord = (everyWord) => new RegExp(`^${everyWord.map((words) => `(?=.*${matchWords(words).source})`).join('')}`);
const composeSectionRows = ({ section, sectionSettings, foreignKeys }) => {
  const composeRow = (wrongReader, { sectionValue, reason }) => Object.freeze({
    wrongReader, body: Object.freeze({ executor: EXECUTOR, [section]: sectionValue }), reason: matchWords(reason),
  });
  return [
    ...NON_OBJECTS.map((nonObject) => composeRow(`takes ${JSON.stringify(nonObject)} as the section ${section}`, { sectionValue: nonObject, reason: `${section} must be a plain object` })),
    ...foreignKeys.map((key) => composeRow(`takes the key ${section}.${key}`, { sectionValue: Object.freeze({ ...sectionSettings, [key]: EXACT_MODEL }), reason: `${section}.${key}` })),
    ...Object.keys(sectionSettings).flatMap((key) => [
      composeRow(`does without ${section}.${key}`, { sectionValue: Object.freeze(omitKey(sectionSettings, key)), reason: `${section}.${key}` }),
      ...BAD_TOKENS.map((badToken) => composeRow(`takes ${JSON.stringify(badToken)} as ${section}.${key}`, { sectionValue: Object.freeze({ ...sectionSettings, [key]: badToken }), reason: `${section}.${key}` })),
    ]),
  ];
};
const malformedRows = Object.freeze([
  ...NON_OBJECTS.map((nonObject) => Object.freeze({ wrongReader: `takes ${JSON.stringify(nonObject)} as the body`, body: nonObject, reason: NON_OBJECT_REASON })),
  Object.freeze({ wrongReader: 'takes an unknown top-level key', body: Object.freeze({ executor: EXECUTOR, [UNKNOWN_KEY]: true }), reason: matchWords(UNKNOWN_KEY) }),
  Object.freeze({ wrongReader: 'takes a note that is no string', body: Object.freeze({ [README_KEY]: false, executor: EXECUTOR }), reason: matchWords(README_KEY) }),
  Object.freeze({ wrongReader: 'does without the executor in an empty body', body: Object.freeze({}), reason: matchWords(EXECUTOR_KEY) }),
  ...composeSectionRows({ section: EXECUTOR_KEY, sectionSettings: EXECUTOR, foreignKeys: [UNKNOWN_KEY] }),
  ...OPTIONAL_SECTIONS.flatMap(({ section, sectionSettings }) => [
    Object.freeze({ wrongReader: `does without the executor beside ${section}`, body: Object.freeze({ [section]: sectionSettings }), reason: matchWords(EXECUTOR_KEY) }),
    ...composeSectionRows({ section, sectionSettings, foreignKeys: [UNKNOWN_KEY, FALLBACK_KEY] }),
  ]),
  Object.freeze({ wrongReader: `does without the executor beside ${REPORT_KEY}`, body: Object.freeze({ [REPORT_KEY]: EVERY_RUN }), reason: matchWords(EXECUTOR_KEY) }),
  ...WRONG_REPORT_VALUES.map(({ wrongReader, reportValue }) => Object.freeze({
    wrongReader: `${wrongReader} under ${REPORT_KEY}`,
    body: Object.freeze({ executor: EXECUTOR, [REPORT_KEY]: reportValue }),
    reason: matchEveryWord([REPORT_KEY, ...REPORT_VALUES]),
  })),
]);

const LSTAT_CALL = 'lstat';
const READ_CALL = 'readFile';
const AUTHORED_TEXT = '  {"executor": "keep this malformed declaration"}\n';
const PRESERVED_FILE = `${SETTINGS_FILE}/preserved.txt`;
const FAILED = 'failed';
const WOULD_SEED = 'would-seed';
const SEEDED = 'seeded';
const ALREADY_PRESENT = 'already-present';
const AUTONOMY_OPERATION = 'autonomy';
const VEHICLES_OPERATION = 'vehicles';
const AUTONOMY_INDEX = 2;
const VEHICLES_INDEX = 3;

const importSettingsModule = () => import('./vehicle-settings.mjs');
const makeProject = (context) => {
  const root = makeTemporaryDirectory(context);
  mkdirSync(join(root, SETTINGS_DIRECTORY), { recursive: true });
  return root;
};
const writeSettings = (root, document) => writeFixtureJson(root, { relativePath: SETTINGS_FILE, document });
const throwPermission = () => { throw Object.assign(new Error(PERMISSION_CODE), { code: PERMISSION_CODE }); };
const assertUnreadable = (answer, reasonPattern) => {
  assert.deepEqual(answer, { state: UNREADABLE, reason: answer.reason });
  assert.match(answer.reason, reasonPattern);
  assert.ok(answer.reason.includes(SETTINGS_FILE), answer.reason);
  assert.deepEqual(resolveExecutor(answer), { posture: null, reason: answer.reason });
};
const placeNothing = () => {};
const placeSettings = (root) => writeSettings(root, { executor: EXECUTOR });
const placeDirectory = (root) => writeFixtureText(root, { relativePath: PRESERVED_FILE, text: AUTHORED_TEXT });
const placeDanglingLink = (root) => symlinkSync(join(root, LINK_TARGET_FILE), join(root, SETTINGS_FILE));
const placeLink = (root) => {
  writeFixtureJson(root, { relativePath: LINK_TARGET_FILE, document: { executor: EXECUTOR } });
  placeDanglingLink(root);
};
const answerOtherEntry = () => ({ isSymbolicLink: () => false, isDirectory: () => false, isFile: () => false });
const entryRows = Object.freeze([
  Object.freeze({ wrongReader: 'reads a directory', placeEntry: placeDirectory, reason: DIRECTORY_REASON, calls: Object.freeze([LSTAT_CALL]) }),
  Object.freeze({ wrongReader: 'reads an entry of another kind', placeEntry: placeSettings, lstat: answerOtherEntry, reason: OTHER_REASON, calls: Object.freeze([LSTAT_CALL]) }),
  Object.freeze({ wrongReader: 'takes a dangling link for an absent file', placeEntry: placeDanglingLink, reason: SYMLINK_REASON, calls: Object.freeze([LSTAT_CALL]) }),
  Object.freeze({ wrongReader: 'follows a link to a well-formed file', placeEntry: placeLink, reason: SYMLINK_REASON, calls: Object.freeze([LSTAT_CALL]) }),
  Object.freeze({ wrongReader: 'takes a refused read for an absent file', placeEntry: placeSettings, readFile: throwPermission, reason: PERMISSION_REASON, calls: Object.freeze([LSTAT_CALL, READ_CALL]) }),
  Object.freeze({ wrongReader: 'takes a refused probe for an absent file', placeEntry: placeSettings, lstat: throwPermission, reason: PERMISSION_REASON, calls: Object.freeze([LSTAT_CALL]) }),
]);
const unwrittenRows = Object.freeze([
  Object.freeze({ wrongEnsure: 'takes a directory for a present file', placeEntry: placeDirectory, token: FAILED, failed: true, cause: WRONG_KIND_CAUSE }),
  Object.freeze({ wrongEnsure: 'writes in a dry run', placeEntry: placeNothing, options: Object.freeze({ dryRun: true }), token: WOULD_SEED, failed: false, cause: matchWords(SETTINGS_FILE) }),
  Object.freeze({ wrongEnsure: 'seeds from a template it could not read', placeEntry: placeNothing, options: Object.freeze({ deps: Object.freeze({ readFile: throwPermission }) }), token: FAILED, failed: true, cause: TEMPLATE_CAUSE }),
]);
const runEnsure = (root, options) => ensureVehicles({ cwd: root, kitRoot, ...options });
const assertOutcome = ({ lines, ...outcome }, { token, failed }) => {
  assert.deepEqual(outcome, { op: VEHICLES_OPERATION, token, failed });
  assert.deepEqual(lines.map((line) => typeof line), [STRING_TYPE]);
};
const composeResolutionRows = ({ section, sectionSettings, defaults }) => {
  const defaultResolution = { posture: { ...defaults, source: DEFAULT_SOURCE }, reason: null };
  return [
    { wrongResolver: 'reads another section or a default over its own', answer: { state: PRESENT, settings: FULL_SETTINGS }, expected: { posture: { ...sectionSettings, source: FILE_SOURCE }, reason: null } },
    { wrongResolver: 'reads another section where its own is absent', answer: { state: PRESENT, settings: omitKey(FULL_SETTINGS, section) }, expected: defaultResolution },
    { wrongResolver: 'takes other defaults for an absent file', answer: { state: ABSENT }, expected: defaultResolution },
    { wrongResolver: 'takes an unreadable file for a default', answer: { state: UNREADABLE, reason: UNREADABLE_REASON }, expected: { posture: null, reason: UNREADABLE_REASON } },
  ];
};
const assertRefusal = (load, reason) => assert.throws(load, { name: ERROR_NAME, exitCode: REFUSED_EXIT, message: reason });

describe('a well-formed settings file (spec:vehicle-settings/S1)', () => {
  for (const { wrongReader, body, settings } of wellFormedRows) {
    it(`never a reader that ${wrongReader}`, (context) => {
      const root = makeProject(context);
      writeSettings(root, body);
      const answer = readVehicles(root);
      assert.deepEqual(answer, { state: PRESENT, settings });
      assert.deepEqual(loadVehicles(root), answer);
      assert.deepEqual(validateVehicles(body), { ok: true, settings });
      assert.deepEqual(resolveExecutor(answer), { posture: { ...settings.executor, source: FILE_SOURCE }, reason: null });
    });
  }

  it('stands at the one path the module exports', () => {
    assert.equal(VEHICLES_REL, SETTINGS_FILE);
  });
});

describe('no settings file, and its seed (spec:vehicle-settings/S2)', () => {
  it('an absent entry is absent and takes the frozen defaults, and no reader writes it', (context) => {
    const root = makeProject(context);
    const answer = readVehicles(root);
    assert.deepEqual(answer, { state: ABSENT });
    assert.deepEqual(loadVehicles(root), answer);
    assert.deepEqual(resolveExecutor(answer), { posture: { ...EXECUTOR_DEFAULT_VALUES, source: DEFAULT_SOURCE }, reason: null });
    assert.equal(existsSync(join(root, SETTINGS_FILE)), false);
    assert.deepEqual(EXECUTOR_DEFAULTS, EXECUTOR_DEFAULT_VALUES);
    assert.equal(Object.isFrozen(EXECUTOR_DEFAULTS), true);
  });

  it('the seed gains no section and moves no value', () => {
    const seed = JSON.parse(readFileSync(templatePath, TEXT_ENCODING));
    assert.deepEqual(Object.keys(seed), [README_KEY, EXECUTOR_KEY, LENS_KEY]);
    assert.deepEqual(omitKey(seed, README_KEY), { executor: EXECUTOR_DEFAULT_VALUES, [LENS_KEY]: OPUS_DEFAULT_VALUES });
  });

  it('the seed note leaves out no sentence on what a value may be', () => {
    const { [README_KEY]: note } = JSON.parse(readFileSync(templatePath, TEXT_ENCODING));
    assert.equal(typeof note, STRING_TYPE);
    assert.deepEqual(NOTE_PIECES.filter((piece) => !note.includes(piece)), []);
  });
});

describe('a malformed settings file (spec:vehicle-settings/S3)', () => {
  for (const { wrongReader, body, reason } of malformedRows) {
    it(`never a reader that ${wrongReader}`, (context) => {
      const root = makeProject(context);
      writeSettings(root, body);
      const answer = readVehicles(root);
      assertUnreadable(answer, reason);
      assertRefusal(() => loadVehicles(root), answer.reason);
      assert.deepEqual(validateVehicles(body), { ok: false, reason: answer.reason });
    });
  }

  it('never a reader that throws on a body that is no JSON', (context) => {
    const root = makeProject(context);
    writeFixtureText(root, { relativePath: SETTINGS_FILE, text: INVALID_JSON });
    const answer = readVehicles(root);
    assertUnreadable(answer, PARSE_REASON);
    assertRefusal(() => loadVehicles(root), answer.reason);
  });

  it('resolveExecutor never takes an answer of no known state for a posture', () => {
    assertRefusal(() => resolveExecutor(UNKNOWN_ANSWER), UNKNOWN_STATE_REASON);
  });
});

describe('an entry that is no readable regular file (spec:vehicle-settings/S4)', () => {
  for (const { wrongReader, placeEntry, lstat = lstatSync, readFile = readFileSync, reason, calls } of entryRows) {
    it(`never a reader that ${wrongReader}`, (context) => {
      const root = makeProject(context);
      placeEntry(root);
      const recorded = [];
      const dependencies = {
        lstat: (path) => {
          recorded.push([LSTAT_CALL, path]);
          return lstat(path);
        },
        readFile: (path, encoding) => {
          recorded.push([READ_CALL, path]);
          return readFile(path, encoding);
        },
      };
      const expectedCalls = calls.map((call) => [call, join(root, SETTINGS_FILE)]);
      const answer = readVehicles(root, dependencies);
      assertUnreadable(answer, reason);
      assert.deepEqual(recorded, expectedCalls);
      assertRefusal(() => loadVehicles(root, dependencies), answer.reason);
      assert.deepEqual(recorded, [...expectedCalls, ...expectedCalls]);
    });
  }
});

describe('the ensure that seeds the settings file (spec:vehicle-settings/S5)', () => {
  it('an absent file is seeded byte for byte, and a second run leaves it', (context) => {
    const root = makeProject(context);
    assertOutcome(runEnsure(root), { token: SEEDED, failed: false });
    const seededBytes = readFileSync(join(root, SETTINGS_FILE));
    assert.deepEqual(seededBytes, readFileSync(templatePath));
    assertOutcome(runEnsure(root), { token: ALREADY_PRESENT, failed: false });
    assert.deepEqual(readFileSync(join(root, SETTINGS_FILE)), seededBytes);
  });

  it('a malformed present file is neither read nor repaired', (context) => {
    const root = makeProject(context);
    writeFixtureText(root, { relativePath: SETTINGS_FILE, text: AUTHORED_TEXT });
    const readPaths = [];
    const readFile = (path, encoding) => {
      readPaths.push(path);
      return readFileSync(path, encoding);
    };
    assertOutcome(runEnsure(root, { deps: { readFile } }), { token: ALREADY_PRESENT, failed: false });
    assert.deepEqual(readPaths, []);
    assert.equal(readFileSync(join(root, SETTINGS_FILE), TEXT_ENCODING), AUTHORED_TEXT);
  });

  for (const { wrongEnsure, placeEntry, options, token, failed, cause } of unwrittenRows) {
    it(`never an ensure that ${wrongEnsure}`, (context) => {
      const root = makeProject(context);
      placeEntry(root);
      const tree = snapshotTree(root);
      const outcome = runEnsure(root, options);
      assertOutcome(outcome, { token, failed });
      assert.match(outcome.lines[0], cause);
      assert.deepEqual(snapshotTree(root), tree);
    });
  }

  it('the operation is fourth, right after autonomy, and runs this ensure', () => {
    assert.deepEqual([ENSURE_OPS[AUTONOMY_INDEX], ENSURE_OPS[VEHICLES_INDEX]], [AUTONOMY_OPERATION, VEHICLES_OPERATION]);
    assert.equal(OWN_IMPLEMENTATIONS.vehicles, ensureVehicles);
  });
});

describe('the optional sections, each with its own resolver (spec:vehicle-settings/S6)', () => {
  for (const { section, sectionSettings, resolverName, defaultsName, defaults } of OPTIONAL_SECTIONS) {
    for (const { wrongResolver, answer, expected } of composeResolutionRows({ section, sectionSettings, defaults })) {
      it(`${resolverName} never ${wrongResolver}`, async () => {
        const settingsModule = await importSettingsModule();
        assert.deepEqual(settingsModule[resolverName](answer), expected);
      });
    }

    it(`${resolverName} never answers for an answer of no known state`, async () => {
      const settingsModule = await importSettingsModule();
      for (const answer of [UNKNOWN_ANSWER, null]) {
        assert.throws(() => settingsModule[resolverName](answer), { name: ERROR_NAME, exitCode: REFUSED_EXIT });
      }
    });

    it(`${defaultsName} holds the defaults of ${section}, frozen`, async () => {
      const { [defaultsName]: exportedDefaults } = await importSettingsModule();
      assert.deepEqual(exportedDefaults, defaults);
      assert.equal(Object.isFrozen(exportedDefaults), true);
    });
  }

  it('the module exports the four defaults, the four resolvers and nothing new beside them', async () => {
    assert.deepEqual(Object.keys(await importSettingsModule()), EXPORT_NAMES);
  });
});
