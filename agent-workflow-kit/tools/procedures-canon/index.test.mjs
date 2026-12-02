import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import filesystem, { existsSync, mkdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeEngine, tempDir, NO_ENGINE, LF } from '../inject-methodology.test/engine-harness.test.mjs';
import { ENGINE_ENV, PROCEDURES_FRAGMENT_REL, resolveEngineDir, readEngineFragment } from '../engine-source.mjs';

const AUTHORING = 'plan-authoring';
const EXECUTION = 'plan-execution';
const ENGINE_ERROR = 1;
const fixture = [
  '# Title', '', '## plan-authoring', '', 'Slots: review', '', 'step one', '',
  '## feedback-triage', '', 'Slots: review', '', '1. Record', '2. Verify', '3. Check',
  '4. review {recipe}', '5. Rows', '6. Fold', '', '## plan-execution', '', 'Slots: execute, review', '', 'step two', '',
].join(LF);
const ABSENT_ACTIVITY = 'plan-nope';
const UPGRADE_LINE = '  (the activity-procedures canon needs agent-workflow-engine shipping references/procedures.md — upgrade the engine if it is installed but older.)';
const CANON = '## plan-authoring\n\nA fixture.\n';
const HOME_CANON = '## plan-authoring\n\nHome fixture.\n';
const HOME_PREFIX = 'procedures-canon-home-';
const ENGINE_HOME_RELATIVE = '.claude/skills/agent-workflow-engine';
const doorPath = new URL('./index.mjs', import.meta.url);
const expectedExports = ['extractSection', 'readProceduresCanon'];
const expectedImports = ['../../references/scripts/shared/index.mjs', '../engine-source.mjs'];
const importPattern = /(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"`]([^'"`\n]+)['"`]/gu;

const forbidEffects = (testContext) => {
  const calls = [];
  const forbid = (name) => () => {
    calls.push(name);
    throw new Error(`import used ${name}`);
  };
  const effects = [
    [console, ['log', 'error', 'warn', 'info']],
    [filesystem, ['writeFileSync', 'appendFileSync', 'mkdirSync', 'rmSync']],
    [childProcess, ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']],
  ];
  effects.flatMap(([target, names]) => names.map((name) => testContext.mock.method(target, name, forbid(name))));
  const read = filesystem.readFileSync;
  testContext.mock.method(filesystem, 'readFileSync', (path, options) => {
    if (String(path) === doorPath.href || path === fileURLToPath(doorPath)) return read(path, options);
    return forbid('readFileSync')();
  });
  syncBuiltinESMExports();
  return calls;
};

it('spec:procedures-canon/S4 the door exports exactly two names, imports only the two kit readers and has no import effect', async (testContext) => {
  assert.ok(existsSync(doorPath), 'the canon door exists');
  const source = readFileSync(doorPath, 'utf8');
  await import('../../references/scripts/shared/index.mjs');
  const calls = forbidEffects(testContext);
  try {
    const canon = await import('./index.mjs');
    assert.deepEqual(Object.keys(canon).sort(), expectedExports);
    assert.deepEqual(calls, []);
  } finally {
    testContext.mock.restoreAll();
    syncBuiltinESMExports();
  }
  const imports = [...source.matchAll(importPattern)].map((match) => match[1]);
  assert.deepEqual(imports.filter((specifier) => specifier.startsWith('.')).sort(), expectedImports);
  assert.doesNotMatch(source, /\bprocess\b/u);
  assert.ok(!imports.some((specifier) => /^(?:node:)?os$/u.test(specifier)));
});

const sections = [
  {
    name: 'returns the requested section, heading-to-next-heading', text: fixture, activity: AUTHORING,
    expected: '## plan-authoring\n\nSlots: review\n\nstep one',
    matches: [/## plan-authoring/, /Slots: review/, /step one/], excluded: EXECUTION,
  },
  {
    name: 'extracts the LAST section to EOF', text: fixture, activity: EXECUTION,
    expected: '## plan-execution\n\nSlots: execute, review\n\nstep two', matches: [/step two/], excluded: AUTHORING,
  },
  {
    name: 'keeps nested headings', text: '## plan-authoring\n### Detail\nstep\n## sibling\nother',
    activity: AUTHORING, expected: '## plan-authoring\n### Detail\nstep',
  },
  {
    name: 'matches a space-padded heading verbatim', text: '  ## plan-authoring  \nstep\n## sibling',
    activity: AUTHORING, expected: '  ## plan-authoring  \nstep',
  },
  {
    name: 'takes the first of two equal headings', text: '## plan-authoring\nfirst\n## plan-authoring\nsecond',
    activity: AUTHORING, expected: '## plan-authoring\nfirst',
  },
  {
    name: 'a section with no body is its heading alone', text: '## plan-authoring\n## sibling\nstep',
    activity: AUTHORING, expected: '## plan-authoring',
  },
  {
    name: 'does not match a prefix-similar sibling', text: '## plan-authoring-extra\nother\n## plan-authoring\nstep',
    activity: AUTHORING, expected: '## plan-authoring\nstep',
  },
  {
    name: 'keeps inner CRLF and trims trailing LF and CRLF', text: '## plan-authoring\r\n\r\nstep\r\n\r\n\n',
    activity: AUTHORING, expected: '## plan-authoring\r\n\r\nstep',
  },
];

describe('spec:procedures-canon/S1 extractSection — boundary and verbatim', () => {
  for (const section of sections) {
    it(section.name, async () => {
      const { extractSection } = await import('./index.mjs');
      const extracted = extractSection(section.text, section.activity);
      assert.equal(extracted, section.expected);
      for (const pattern of section.matches ?? []) assert.match(extracted, pattern);
      if (section.excluded) assert.ok(!extracted.includes(section.excluded), 'stops before the next ## heading');
    });
  }
});

it('spec:procedures-canon/S2 throws (engine-too-old) when the activity section is absent', async () => {
  const { extractSection } = await import('./index.mjs');
  assert.throws(() => extractSection(fixture, ABSENT_ACTIVITY), (error) => {
    assert.equal(error.exitCode, ENGINE_ERROR);
    assert.equal(error.message, `the installed engine's procedures.md has no "## ${ABSENT_ACTIVITY}" section — upgrade the engine (it predates this activity).`);
    return true;
  });
});

const removeAfter = (testContext, directory) => {
  testContext.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
};
const buildEngine = (testContext, options = {}) => removeAfter(testContext, makeEngine({ files: { [PROCEDURES_FRAGMENT_REL]: CANON }, ...options }));
const buildEngineContext = (testContext, engine) => ({
  environment: { [ENGINE_ENV]: engine }, home: removeAfter(testContext, tempDir(HOME_PREFIX)),
});
const buildHomeContext = (testContext, text) => {
  const home = removeAfter(testContext, tempDir(HOME_PREFIX));
  const location = join(home, ENGINE_HOME_RELATIVE);
  mkdirSync(dirname(location), { recursive: true });
  const engine = buildEngine(testContext, { files: { [PROCEDURES_FRAGMENT_REL]: text } });
  symlinkSync(engine, location, 'dir');
  return { environment: {}, home };
};

const readExpectedError = ({ environment, home }) => {
  try {
    const { dir: directory, source } = resolveEngineDir({ env: environment, home });
    readEngineFragment(directory, { source, rel: PROCEDURES_FRAGMENT_REL });
  } catch (error) {
    return error.message;
  }
  assert.fail('the engine fixture must fail through engine-source');
};

const buildMissingField = (field) => ({
  kind: 'missing-field', field,
  buildContext: (testContext) => Object.fromEntries(Object.entries(buildEngineContext(testContext, buildEngine(testContext))).filter(([name]) => name !== field)),
});

const engineCases = [
  { name: 'missing environment', ...buildMissingField('environment') },
  { name: 'missing home', ...buildMissingField('home') },
  { name: 'environment override wins over a valid home engine', kind: 'text', expected: CANON,
    buildContext: (testContext) => ({ ...buildHomeContext(testContext, HOME_CANON), environment: { [ENGINE_ENV]: buildEngine(testContext) } }) },
  { name: 'valid home engine answers its fragment', kind: 'text', expected: HOME_CANON, buildContext: (testContext) => buildHomeContext(testContext, HOME_CANON) },
  { name: 'absent engine', kind: 'engine-error', buildContext: (testContext) => buildEngineContext(testContext, NO_ENGINE) },
  { name: 'invalid manifest', kind: 'engine-error', buildContext: (testContext) => buildEngineContext(testContext, buildEngine(testContext, { kind: 'invalid' })) },
  { name: 'missing fragment', kind: 'engine-error', buildContext: (testContext) => buildEngineContext(testContext, buildEngine(testContext, { omit: [PROCEDURES_FRAGMENT_REL] })) },
  { name: 'blank fragment', kind: 'engine-error', buildContext: (testContext) => buildEngineContext(testContext, buildEngine(testContext, { files: { [PROCEDURES_FRAGMENT_REL]: '\n \n' } })) },
  { name: 'unreadable fragment', kind: 'engine-error', buildContext: (testContext) => buildEngineContext(testContext, buildEngine(testContext, { unreadable: [PROCEDURES_FRAGMENT_REL] })) },
];

const assertEngineCase = (entry, { readProceduresCanon, testContext }) => {
  const context = entry.buildContext(testContext);
  if (entry.kind === 'text') {
    assert.equal(readProceduresCanon(context), entry.expected);
    return;
  }
  if (entry.kind === 'missing-field') {
    assert.throws(() => readProceduresCanon(context), { exitCode: ENGINE_ERROR, message: new RegExp(entry.field, 'i') });
    return;
  }
  assert.equal(entry.kind, 'engine-error');
  const message = readExpectedError(context);
  assert.throws(() => readProceduresCanon(context), { exitCode: ENGINE_ERROR, message: `${message}\n${UPGRADE_LINE}` });
};

describe('spec:procedures-canon/S3 reads the installed canon or surfaces the engine-source failure', () => {
  for (const entry of engineCases) {
    it(entry.name, async (testContext) => {
      const { readProceduresCanon } = await import('./index.mjs');
      assertEngineCase(entry, { readProceduresCanon, testContext });
    });
  }
});
